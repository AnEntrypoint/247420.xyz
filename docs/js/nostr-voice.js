var nostrVoice = {
  _localStream: null, _peers: new Map(), _channelName: '', _roomId: '',
  _presenceInterval: null, _participants: new Map(),

  async _deriveRoomId(n) {
    var h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode((state.currentServerId||'default')+':voice:'+n));
    return 'zellous'+Array.from(new Uint8Array(h)).map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,16);
  },
  _displayName() { return state.nostrProfile?.name||(state.nostrPubkey?auth.npubShort(state.nostrPubkey):'Guest'); },

  async connect(channelName) {
    if (nostrVoice._localStream) await nostrVoice.disconnect();
    nostrVoice._channelName = channelName;
    state.voiceConnectionState = 'connecting';
    try {
      nostrVoice._roomId = await nostrVoice._deriveRoomId(channelName);
      nostrVoice._localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      nostrVoice._participants.clear();
      nostrVoice._participants.set('local', { identity: nostrVoice._displayName(), isSpeaking: false, isMuted: false, isLocal: true, hasVideo: false, connectionQuality: 'good' });
      Object.assign(state, { voiceConnected: true, voiceConnectionState: 'connected', voiceConnectionQuality: 'good', voiceChannelName: channelName, voiceReconnectAttempts: 0, dataChannelAvailable: false });
      nostrVoice._subscribeSignaling(); nostrVoice._subscribePresence();
      nostrVoice._publishPresence('join'); nostrVoice._startHeartbeat(); nostrVoice.updateParticipants();
      if (ui.voicePanel) ui.voicePanel.classList.add('visible');
      if (ui.voicePanelChannel) ui.voicePanelChannel.textContent = channelName;
      message.add('Voice connected');
    } catch (e) {
      console.warn('[nostr-voice] Connect failed:', e.message);
      Object.assign(state, { voiceConnected: false, voiceConnectionState: 'disconnected' });
      message.add('Voice connection failed: ' + e.message);
    }
  },

  async disconnect() {
    nostrVoice._publishPresence('leave'); nostrVoice._stopHeartbeat();
    nostrVoice._peers.forEach(({ pc, audioEl }) => { pc.close(); if (audioEl) { audioEl.srcObject=null; audioEl.remove(); } });
    nostrVoice._peers.clear();
    if (nostrVoice._localStream) { nostrVoice._localStream.getTracks().forEach(t=>t.stop()); nostrVoice._localStream=null; }
    if (nostrVoice._roomId) { nostrNet.unsubscribe('voice-presence-'+nostrVoice._roomId); nostrNet.unsubscribe('voice-signal-'+nostrVoice._roomId); }
    nostrVoice._participants.clear(); nostrVoice._roomId=''; nostrVoice._channelName='';
    Object.assign(state, { voiceConnected:false, voiceConnectionState:'disconnected', voiceConnectionQuality:'unknown', voiceChannelName:'', voiceParticipants:[], voiceReconnectAttempts:0, micMuted:false, voiceDeafened:false, activeSpeakers:new Set() });
    if (ui.voicePanel) ui.voicePanel.classList.remove('visible');
    nostrVoice.updateParticipants();
  },

  toggleMic() {
    if (!nostrVoice._localStream) return;
    state.micMuted = !state.micMuted;
    nostrVoice._localStream.getAudioTracks().forEach(t => { t.enabled = !state.micMuted; });
    var local = nostrVoice._participants.get('local');
    if (local) local.isMuted = state.micMuted;
    nostrVoice.updateParticipants();
    document.getElementById('micToggleBtn')?.classList.toggle('muted', state.micMuted);
    document.getElementById('voiceMicBtn')?.classList.toggle('active', !state.micMuted);
  },

  toggleDeafen() {
    state.voiceDeafened = !state.voiceDeafened;
    nostrVoice._peers.forEach(({ audioEl }) => { if (audioEl) audioEl.muted = state.voiceDeafened; });
    document.getElementById('deafenToggleBtn')?.classList.toggle('muted', state.voiceDeafened);
    document.getElementById('voiceDeafenBtn')?.classList.toggle('active', state.voiceDeafened);
    nostrVoice.updateParticipants();
  },

  toggleCamera() { message.add('Camera not available in audio-only voice mode'); },

  async _getPeer(remotePubkey, isInitiator) {
    if (nostrVoice._peers.has(remotePubkey)) return nostrVoice._peers.get(remotePubkey);
    var pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] });
    var peerObj = { pc, audioEl: null };
    nostrVoice._peers.set(remotePubkey, peerObj);
    if (nostrVoice._localStream) nostrVoice._localStream.getTracks().forEach(t => pc.addTrack(t, nostrVoice._localStream));
    pc.ontrack = (ev) => {
      if (!ev.streams[0]) return;
      if (!peerObj.audioEl) { var el = document.createElement('audio'); el.autoplay=true; el.id='voice-audio-'+remotePubkey.slice(0,12); document.body.appendChild(el); peerObj.audioEl=el; }
      peerObj.audioEl.srcObject = ev.streams[0]; peerObj.audioEl.muted = state.voiceDeafened;
    };
    pc.onicecandidate = async (ev) => {
      if (!ev.candidate) return;
      nostrNet.publish(await auth.sign({ kind:30078, created_at:Math.floor(Date.now()/1000),
        tags:[['d','zellous-rtc:'+nostrVoice._roomId],['to',remotePubkey],['type','ice']], content:JSON.stringify({ candidate:ev.candidate.toJSON() }) }));
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState==='connected') { var p=nostrVoice._participants.get(remotePubkey); if(p) p.connectionQuality='good'; nostrVoice.updateParticipants(); }
      else if (pc.connectionState==='failed') nostrVoice._removePeer(remotePubkey);
    };
    if (isInitiator) {
      var offer = await pc.createOffer(); await pc.setLocalDescription(offer);
      nostrNet.publish(await auth.sign({ kind:30078, created_at:Math.floor(Date.now()/1000),
        tags:[['d','zellous-rtc:'+nostrVoice._roomId],['to',remotePubkey],['type','offer']], content:JSON.stringify({ sdp:offer.sdp, type:offer.type }) }));
    }
    return peerObj;
  },

  _removePeer(pubkey) {
    var peer = nostrVoice._peers.get(pubkey);
    if (peer) { peer.pc.close(); if (peer.audioEl) { peer.audioEl.srcObject=null; peer.audioEl.remove(); } nostrVoice._peers.delete(pubkey); }
    nostrVoice._participants.delete(pubkey); nostrVoice.updateParticipants();
  },

  _subscribeSignaling() {
    if (!nostrVoice._roomId) return;
    nostrNet.subscribe('voice-signal-'+nostrVoice._roomId,
      [{ kinds:[30078], '#d':['zellous-rtc:'+nostrVoice._roomId], since:Math.floor(Date.now()/1000)-5 }],
      async (event) => {
        if (event.pubkey===state.nostrPubkey) return;
        var toTag=event.tags.find(t=>t[0]==='to'), typeTag=event.tags.find(t=>t[0]==='type');
        if (!toTag||toTag[1]!==state.nostrPubkey||!typeTag) return;
        try {
          var data=JSON.parse(event.content), rp=event.pubkey;
          if (typeTag[1]==='offer') {
            var peer=await nostrVoice._getPeer(rp,false);
            await peer.pc.setRemoteDescription(new RTCSessionDescription({ type:data.type, sdp:data.sdp }));
            var answer=await peer.pc.createAnswer(); await peer.pc.setLocalDescription(answer);
            nostrNet.publish(await auth.sign({ kind:30078, created_at:Math.floor(Date.now()/1000),
              tags:[['d','zellous-rtc:'+nostrVoice._roomId],['to',rp],['type','answer']], content:JSON.stringify({ sdp:answer.sdp, type:answer.type }) }));
          } else if (typeTag[1]==='answer') {
            var peer=nostrVoice._peers.get(rp);
            if (peer) await peer.pc.setRemoteDescription(new RTCSessionDescription({ type:data.type, sdp:data.sdp }));
          } else if (typeTag[1]==='ice') {
            var peer=nostrVoice._peers.get(rp);
            if (peer&&peer.pc.remoteDescription&&data.candidate) await peer.pc.addIceCandidate(new RTCIceCandidate(data.candidate));
          }
        } catch(e) { console.warn('[nostr-voice] signal error:',e); }
      }, ()=>{});
  },

  async _publishPresence(action) {
    if (!auth.isLoggedIn()||!nostrVoice._roomId) return;
    nostrNet.publish(await auth.sign({ kind:30078, created_at:Math.floor(Date.now()/1000),
      tags:[['d','zellous-voice:'+nostrVoice._roomId],['action',action],['channel',nostrVoice._channelName],['server',state.currentServerId||'']],
      content:JSON.stringify({ action, name:nostrVoice._displayName(), channel:nostrVoice._channelName, ts:Date.now() }) }));
  },

  _startHeartbeat() {
    nostrVoice._stopHeartbeat();
    nostrVoice._presenceInterval = setInterval(()=>{ if(state.voiceConnected) nostrVoice._publishPresence('heartbeat'); }, 30000);
  },
  _stopHeartbeat() { if (nostrVoice._presenceInterval) { clearInterval(nostrVoice._presenceInterval); nostrVoice._presenceInterval=null; } },

  _subscribePresence() {
    if (!nostrVoice._roomId) return;
    nostrNet.subscribe('voice-presence-'+nostrVoice._roomId,
      [{ kinds:[30078], '#d':['zellous-voice:'+nostrVoice._roomId], since:Math.floor(Date.now()/1000)-60 }],
      async (event) => {
        if (event.pubkey===state.nostrPubkey) return;
        try {
          var data=JSON.parse(event.content), peerId=event.pubkey;
          if (Date.now()-(data.ts||0)>90000) return;
          if (data.action==='leave') { nostrVoice._removePeer(peerId); return; }
          if (!nostrVoice._participants.has(peerId)) {
            nostrVoice._participants.set(peerId, { identity:data.name||auth.npubShort(event.pubkey), isSpeaking:false, isMuted:false, isLocal:false, hasVideo:false, connectionQuality:'connecting' });
            if (state.nostrPubkey>peerId) await nostrVoice._getPeer(peerId,true);
            nostrVoice.updateParticipants();
          }
        } catch(e) {}
      }, ()=>{});
  },

  updateParticipants() {
    var list=[]; nostrVoice._participants.forEach(p=>list.push(p)); state.voiceParticipants=list;
    if (window.uiVoice) { uiVoice.renderGrid(); uiVoice.renderPanel(); }
    if (window.uiChannels) uiChannels.render();
  },

  isDataChannelReady() { return false; },
  updateVoiceGrid() { nostrVoice.updateParticipants(); }
};

window.lk = nostrVoice;
window.nostrVoice = nostrVoice;