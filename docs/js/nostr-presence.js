var presenceManager = {
  _subId: null,
  _interval: null,
  _presenceMap: new Map(),
  TIMEOUT_MS: 90000,

  start: function() {
    presenceManager.stop();
    if (!state.nostrPubkey || !state.currentServerId) return;
    presenceManager._publish();
    presenceManager._interval = setInterval(function() { presenceManager._publish(); }, 60000);
    presenceManager._subscribe();
  },

  stop: function() {
    if (presenceManager._interval) { clearInterval(presenceManager._interval); presenceManager._interval = null; }
    if (presenceManager._subId) { nostrNet.unsubscribe(presenceManager._subId); presenceManager._subId = null; }
  },

  _publish: async function() {
    if (!state.nostrPubkey || !state.currentServerId || !window.auth?.sign) return;
    var serverId = state.currentServerId;
    var channel = state.currentChannelId || '';
    var template = {
      kind: 10312,
      created_at: Math.floor(Date.now() / 1000),
      tags: [
        ['d', 'presence:' + serverId],
        ['server', serverId],
        ['channel', channel],
        ['status', 'online']
      ],
      content: ''
    };
    try {
      var signed = await auth.sign(template);
      nostrNet.publish(signed);
    } catch (_) {}
  },

  _subscribe: function() {
    if (!state.currentServerId) return;
    var subId = 'presence-' + state.currentServerId.slice(0, 40);
    presenceManager._subId = subId;
    nostrNet.subscribe(
      subId,
      [{ kinds: [10312], '#server': [state.currentServerId], since: Math.floor(Date.now() / 1000) - 120 }],
      function(event) { presenceManager._handle(event); },
      function() {}
    );
  },

  _handle: function(event) {
    var statusTag = event.tags.find(function(t) { return t[0] === 'status'; });
    var channelTag = event.tags.find(function(t) { return t[0] === 'channel'; });
    presenceManager._presenceMap.set(event.pubkey, {
      pubkey: event.pubkey,
      status: statusTag ? statusTag[1] : 'online',
      channel: channelTag ? channelTag[1] : '',
      lastSeen: event.created_at * 1000
    });
    presenceManager._prune();
    if (window.memberList) memberList.render();
  },

  _prune: function() {
    var cutoff = Date.now() - presenceManager.TIMEOUT_MS;
    presenceManager._presenceMap.forEach(function(p, pk) {
      if (p.lastSeen < cutoff) presenceManager._presenceMap.delete(pk);
    });
  },

  getOnlineUsers: function() {
    presenceManager._prune();
    return Array.from(presenceManager._presenceMap.values());
  },

  isOnline: function(pubkey) {
    var p = presenceManager._presenceMap.get(pubkey);
    if (!p) return false;
    return Date.now() - p.lastSeen < presenceManager.TIMEOUT_MS;
  },

  onChannelSwitch: function() {
    presenceManager._publish();
  }
};

window.presenceManager = presenceManager;
