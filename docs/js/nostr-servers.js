var serverManager = {
  _metaSubIds: new Map(),

  loadServers: function() {
    try {
      var raw = localStorage.getItem('zn_servers');
      state.servers = raw ? JSON.parse(raw) : [];
    } catch (e) { state.servers = []; }

    if (state.nostrPubkey) {
      nostrNet.subscribe(
        'my-servers',
        [{ kinds: [34550], authors: [state.nostrPubkey] }],
        function(event) { serverManager._handleServerEvent(event); },
        function() {}
      );
    }

    try {
      var joined = localStorage.getItem('zn_joined_servers');
      var joinedIds = joined ? JSON.parse(joined) : [];
      joinedIds.forEach(function(sid) {
        if (!state.servers.find(function(s) { return s.id === sid; })) {
          state.servers = state.servers.concat([{ id: sid, name: sid.slice(0, 8), iconColor: '#5865F2' }]);
        }
        serverManager._fetchServerMeta(sid);
      });
    } catch (e) {}
  },

  _fetchServerMeta: function(serverId) {
    var parts = serverId.split(':');
    if (parts.length < 2) return;
    var ownerPubkey = parts[0];
    var dTag = parts[1];
    if (serverManager._metaSubIds.has(serverId)) return;
    var subId = 'srv-meta-' + serverId.slice(0, 40);
    serverManager._metaSubIds.set(serverId, subId);
    nostrNet.subscribe(
      subId,
      [{ kinds: [34550], authors: [ownerPubkey], '#d': [dTag] }],
      function(event) { serverManager._handleServerEvent(event); },
      function() {}
    );
  },

  _handleServerEvent: function(event) {
    var nameTag = event.tags.find(function(t) { return t[0] === 'name'; });
    var colorTag = event.tags.find(function(t) { return t[0] === 'color'; });
    var dTag = event.tags.find(function(t) { return t[0] === 'd'; });
    if (!dTag) return;
    var serverId = event.pubkey + ':' + dTag[1];
    var name = nameTag ? nameTag[1] : serverId.slice(0, 8);
    var iconColor = colorTag ? colorTag[1] : '#5865F2';
    var existing = state.servers.find(function(s) { return s.id === serverId; });
    if (existing) {
      existing.name = name;
      existing.iconColor = iconColor;
      existing.ownerId = event.pubkey;
      state.servers = state.servers.slice();
    } else {
      state.servers = state.servers.concat([{ id: serverId, name: name, iconColor: iconColor, ownerId: event.pubkey }]);
    }
    serverManager._persistServers();
    ui.render.all();
  },

  create: async function(name, iconColor) {
    var dTag = Math.random().toString(36).slice(2, 10);
    var serverId = state.nostrPubkey + ':' + dTag;
    var template = {
      kind: 34550,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['d', dTag], ['name', name], ['color', iconColor || '#5865F2']],
      content: ''
    };
    var signed = await auth.sign(template);
    await nostrNet.publish(signed);
    var server = { id: serverId, name: name, iconColor: iconColor || '#5865F2', ownerId: state.nostrPubkey };
    state.servers = state.servers.concat([server]);
    serverManager._persistServers();
    serverManager.switchTo(serverId);
  },

  join: async function(serverId) {
    try {
      var joined = JSON.parse(localStorage.getItem('zn_joined_servers') || '[]');
      if (!joined.includes(serverId)) {
        joined.push(serverId);
        localStorage.setItem('zn_joined_servers', JSON.stringify(joined));
      }
    } catch (e) {}
    if (!state.servers.find(function(s) { return s.id === serverId; })) {
      state.servers = state.servers.concat([{ id: serverId, name: serverId.slice(0, 8), iconColor: '#5865F2' }]);
      serverManager._persistServers();
    }
    serverManager._fetchServerMeta(serverId);
    serverManager.switchTo(serverId);
  },

  switchTo: async function(serverId) {
    state.currentServerId = serverId;
    state.chatMessages = [];
    state.channels = [];
    state.categories = [];
    if (serverId) localStorage.setItem('zn_lastServer', serverId);
    else localStorage.removeItem('zn_lastServer');
    if (window.channelManager && serverId) {
      await nostrNet.waitForConnection(5000);
      await new Promise(function(resolve) {
        var done = false;
        var finish = function() {
          if (done) return;
          done = true;
          if (!(state.channels || []).length) channelManager._setDefaults();
          resolve();
        };
        channelManager.loadChannels(serverId, finish);
        setTimeout(finish, 5000);
      });
    }
    var firstText = (state.channels || []).find(function(c) { return c.type === 'text'; });
    if (firstText && state.currentChannelId !== firstText.id) {
      state.currentChannelId = firstText.id;
      state.currentChannel = firstText;
      if (window.chat) chat.loadHistory(firstText.id);
    }
    ui.render.all();
  },

  leave: function(serverId) {
    try {
      var joined = JSON.parse(localStorage.getItem('zn_joined_servers') || '[]');
      joined = joined.filter(function(id) { return id !== serverId; });
      localStorage.setItem('zn_joined_servers', JSON.stringify(joined));
    } catch (e) {}
    state.servers = state.servers.filter(function(s) { return s.id !== serverId; });
    serverManager._persistServers();
    var subId = serverManager._metaSubIds.get(serverId);
    if (subId) { nostrNet.unsubscribe(subId); serverManager._metaSubIds.delete(serverId); }
    if (state.currentServerId === serverId) {
      var remaining = state.servers[0];
      serverManager.switchTo(remaining ? remaining.id : null);
    }
    ui.render.all();
  },

  _persistServers: function() {
    localStorage.setItem('zn_servers', JSON.stringify(state.servers));
  },

  init: function() {
    serverManager.loadServers();
    var lastServer = localStorage.getItem('zn_lastServer');
    if (lastServer && state.servers.find(function(s) { return s.id === lastServer; })) {
      serverManager.switchTo(lastServer);
    } else if (state.servers.length) {
      serverManager.switchTo(state.servers[0].id);
    }
  },

  _getOrder: function() {
    try { return JSON.parse(localStorage.getItem('zn_serverOrder') || '[]'); } catch (e) { return []; }
  },

  _saveOrder: function(ids) {
    localStorage.setItem('zn_serverOrder', JSON.stringify(ids));
  },

  _sortedServers: function() {
    var srvs = state.servers || [];
    var order = serverManager._getOrder();
    if (!order.length) return srvs;
    var indexed = {};
    order.forEach(function(id, i) { indexed[id] = i; });
    return srvs.slice().sort(function(a, b) {
      var ai = indexed[a.id] !== undefined ? indexed[a.id] : Infinity;
      var bi = indexed[b.id] !== undefined ? indexed[b.id] : Infinity;
      return ai - bi;
    });
  },

  renderList: function() {
    var container = document.getElementById('serverIcons');
    if (!container) return;
    var srvs = serverManager._sortedServers();
    var current = state.currentServerId;
    var currentServer = current && srvs.find(function(s) { return s.id === current; });
    var headerEl = document.getElementById('serverHeaderName');
    if (headerEl) headerEl.textContent = currentServer ? currentServer.name : 'Zellous';
    var colors = ['#5865f2', '#57f287', '#feb347', '#fe7168', '#9b59b6', '#1abc9c', '#e67e22', '#e74c3c'];
    var html = '';
    srvs.forEach(function(s) {
      var active = s.id === current ? ' active' : '';
      var color = s.iconColor || colors[s.name.length % colors.length];
      var initial = (s.name || '?')[0].toUpperCase();
      html += '<div class="server-icon' + active + '" draggable="true" data-server="' + s.id + '" title="' + s.name + '" style="background:' + (active ? '' : color) + '">' +
        '<div class="server-pill"></div>' + initial + '</div>';
    });
    html += '<div class="server-separator" id="serverSeparator"></div>' +
      '<div class="server-icon add-server" id="addServerBtn" title="Add a Server"><div class="server-pill"></div>+</div>';
    container.innerHTML = html;

    var homeIcon = document.getElementById('homeServer');
    if (homeIcon) {
      homeIcon.classList.toggle('active', !current);
      homeIcon.addEventListener('click', function() { serverManager.switchTo(null); });
    }

    container.querySelectorAll('[data-server]').forEach(function(el) {
      el.addEventListener('click', function() { serverManager.switchTo(el.dataset.server); });
      el.addEventListener('contextmenu', function(e) {
        e.preventDefault();
        serverManager._showServerContextMenu(el.dataset.server, e.clientX, e.clientY);
      });
    });
    var addBtn = document.getElementById('addServerBtn');
    if (addBtn) addBtn.addEventListener('click', function() { serverManager.showAddServerModal(); });
    serverManager._initDragDrop(container);
    serverManager._bindServerHeader(currentServer);
  },

  _bindServerHeader: function(currentServer) {
    var headerDropdown = document.querySelector('.server-header-dropdown');
    if (headerDropdown) {
      headerDropdown.style.cursor = 'pointer';
      headerDropdown.onclick = function(e) {
        e.stopPropagation();
        if (!currentServer) return;
        var r = headerDropdown.getBoundingClientRect();
        serverManager._showServerContextMenu(currentServer.id, r.left, r.bottom + 4);
      };
    }
    var inviteBtn = document.getElementById('invitePeopleBtn');
    if (inviteBtn) {
      inviteBtn.style.display = currentServer ? '' : 'none';
      inviteBtn.onclick = function(e) {
        e.stopPropagation();
        if (currentServer) serverManager.showInviteModal(currentServer.id);
      };
    }
  },

  _showServerContextMenu: function(serverId, x, y) {
    document.getElementById('serverCtxMenu')?.remove();
    var srvs = state.servers || [];
    var server = srvs.find(function(s) { return s.id === serverId; });
    if (!server) return;
    var isOwner = state.nostrPubkey && serverId.startsWith(state.nostrPubkey + ':');
    var menu = document.createElement('div');
    menu.id = 'serverCtxMenu';
    menu.className = 'context-menu';
    menu.style.cssText = 'position:fixed;top:' + y + 'px;left:' + x + 'px;z-index:2500;min-width:180px';
    var items = '<div class="ctx-item ctx-invite" data-action="invite">&#128279; Invite People</div>' +
      '<div class="ctx-separator"></div>';
    if (isOwner) {
      items += '<div class="ctx-item" data-action="rename">&#9998; Edit Server</div>';
    }
    items += '<div class="ctx-item ctx-danger" data-action="leave">&#10006; Leave Server</div>';
    menu.innerHTML = items;
    document.body.appendChild(menu);
    var r = menu.getBoundingClientRect();
    if (r.right > window.innerWidth) menu.style.left = (window.innerWidth - r.width - 8) + 'px';
    if (r.bottom > window.innerHeight) menu.style.top = (window.innerHeight - r.height - 8) + 'px';
    menu.addEventListener('click', function(e) {
      var action = e.target.dataset.action;
      menu.remove();
      if (action === 'invite') serverManager.showInviteModal(serverId);
      else if (action === 'rename') serverManager.showRenameModal(serverId, server.name);
      else if (action === 'leave') serverManager.leave(serverId);
    });
    var closeMenu = function(e) { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', closeMenu); } };
    setTimeout(function() { document.addEventListener('click', closeMenu); }, 0);
  },

  showInviteModal: function(serverId) {
    document.getElementById('serverInviteModal')?.remove();
    var base = location.origin + location.pathname.replace(/\/?$/, '/').replace(/\/nostr-chat\/.*$/, '/nostr-chat/');
    var url = base + '?room=' + encodeURIComponent(serverId);
    var modal = document.createElement('div');
    modal.id = 'serverInviteModal';
    modal.className = 'modal-overlay open';
    modal.innerHTML = '<div class="modal-box" style="max-width:440px">' +
      '<div class="modal-title">&#128279; Invite People</div>' +
      '<div class="modal-subtitle">Share this link to invite others to your server</div>' +
      '<div class="invite-link-row" style="display:flex;gap:8px;margin:16px 0">' +
        '<input type="text" class="modal-input" id="inviteLinkInput" value="' + url + '" readonly style="flex:1;font-size:12px;cursor:text">' +
        '<button class="modal-btn" id="copyInviteBtn" style="min-width:80px;flex-shrink:0">Copy</button>' +
      '</div>' +
      '<div class="modal-subtitle" style="font-size:11px;color:#72767d">Anyone with this link can join and view channels on this server.</div>' +
      '<button type="button" class="modal-btn secondary" id="closeInviteBtn" style="margin-top:12px">Close</button>' +
    '</div>';
    document.body.appendChild(modal);
    var input = modal.querySelector('#inviteLinkInput');
    input.addEventListener('click', function() { input.select(); });
    modal.querySelector('#copyInviteBtn').addEventListener('click', function() {
      serverManager._copyToClipboard(url, function(ok) {
        modal.querySelector('#copyInviteBtn').textContent = ok ? 'Copied!' : 'Failed';
        setTimeout(function() { modal.querySelector('#copyInviteBtn').textContent = 'Copy'; }, 2000);
        if (ok && window.ui?.showToast) ui.showToast('Invite link copied!');
      });
    });
    modal.querySelector('#closeInviteBtn').addEventListener('click', function() { modal.remove(); });
    modal.addEventListener('click', function(e) { if (e.target === modal) modal.remove(); });
    input.select();
  },

  _copyToClipboard: function(text, cb) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function() { cb(true); }).catch(function() { serverManager._fallbackCopy(text, cb); });
    } else {
      serverManager._fallbackCopy(text, cb);
    }
  },

  _fallbackCopy: function(text, cb) {
    var el = document.createElement('textarea');
    el.value = text;
    el.style.cssText = 'position:fixed;opacity:0;top:-9999px;left:-9999px';
    document.body.appendChild(el);
    el.focus();
    el.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (_) {}
    el.remove();
    cb(ok);
  },

  showAddServerModal: function() {
    document.getElementById('serverAddModal')?.remove();
    var modal = document.createElement('div');
    modal.id = 'serverAddModal';
    modal.className = 'modal-overlay open';
    modal.innerHTML = '<div class="modal-box" style="max-width:420px">' +
      '<div class="modal-title">Add a Server</div>' +
      '<div class="modal-subtitle">Join an existing server or create your own</div>' +
      '<div style="display:flex;flex-direction:column;gap:10px;margin:16px 0">' +
        '<button class="modal-btn" id="createServerBtn">&#10010; Create a Server</button>' +
        '<button class="modal-btn secondary" id="joinServerBtn">&#128279; Join via Invite Link</button>' +
      '</div>' +
      '<button class="modal-btn secondary" id="cancelAddServer">Cancel</button>' +
    '</div>';
    document.body.appendChild(modal);
    modal.querySelector('#createServerBtn').addEventListener('click', function() { modal.remove(); serverManager.showCreateModal(); });
    modal.querySelector('#joinServerBtn').addEventListener('click', function() { modal.remove(); serverManager.showJoinModal(); });
    modal.querySelector('#cancelAddServer').addEventListener('click', function() { modal.remove(); });
    modal.addEventListener('click', function(e) { if (e.target === modal) modal.remove(); });
  },

  showJoinModal: function() {
    document.getElementById('serverJoinModal')?.remove();
    var modal = document.createElement('div');
    modal.id = 'serverJoinModal';
    modal.className = 'modal-overlay open';
    modal.innerHTML = '<div class="modal-box" style="max-width:420px">' +
      '<div class="modal-title">Join a Server</div>' +
      '<div class="modal-subtitle">Paste an invite link or a server ID to join</div>' +
      '<form id="joinServerForm" onsubmit="return false">' +
        '<div class="modal-field"><label class="modal-label">Invite Link or Server ID</label>' +
          '<input type="text" class="modal-input" id="joinServerInput" placeholder="https://... or pubkey:dTag" autofocus></div>' +
        '<div class="modal-error" id="joinServerErr" style="display:none"></div>' +
        '<button type="submit" class="modal-btn" id="joinServerSubmit">Join Server</button>' +
        '<button type="button" class="modal-btn secondary" id="cancelJoinServer">Cancel</button>' +
      '</form></div>';
    document.body.appendChild(modal);
    modal.querySelector('#joinServerForm').addEventListener('submit', async function() {
      var val = modal.querySelector('#joinServerInput').value.trim();
      var errEl = modal.querySelector('#joinServerErr');
      errEl.style.display = 'none';
      var serverId = serverManager._parseInviteInput(val);
      if (!serverId) {
        errEl.textContent = 'Invalid invite link or server ID';
        errEl.style.display = 'block';
        return;
      }
      var btn = modal.querySelector('#joinServerSubmit');
      btn.disabled = true; btn.textContent = 'Joining...';
      try {
        await serverManager.join(serverId);
        modal.remove();
        if (window.ui?.showToast) ui.showToast('Joined server!');
      } catch (e) {
        errEl.textContent = e.message || 'Failed to join server';
        errEl.style.display = 'block';
        btn.disabled = false; btn.textContent = 'Join Server';
      }
    });
    modal.querySelector('#cancelJoinServer').addEventListener('click', function() { modal.remove(); });
    modal.addEventListener('click', function(e) { if (e.target === modal) modal.remove(); });
  },

  _parseInviteInput: function(val) {
    if (!val) return null;
    if (val.includes('?room=')) {
      try {
        var u = new URL(val);
        var room = u.searchParams.get('room');
        if (room && room.includes(':')) return room;
      } catch (_) {}
    }
    if (/^[0-9a-f]{64}:[a-z0-9]+$/i.test(val)) return val;
    return null;
  },

  showRenameModal: function(serverId, currentName) {
    document.getElementById('serverRenameModal')?.remove();
    var modal = document.createElement('div');
    modal.id = 'serverRenameModal';
    modal.className = 'modal-overlay open';
    modal.innerHTML = '<div class="modal-box" style="max-width:380px">' +
      '<div class="modal-title">Edit Server</div>' +
      '<form id="renameServerForm" onsubmit="return false">' +
        '<div class="modal-field"><label class="modal-label">Server Name</label>' +
          '<input type="text" class="modal-input" id="renameServerInput" value="' + currentName + '" maxlength="40" autofocus></div>' +
        '<button type="submit" class="modal-btn">Save</button>' +
        '<button type="button" class="modal-btn secondary" id="cancelRename">Cancel</button>' +
      '</form></div>';
    document.body.appendChild(modal);
    modal.querySelector('#renameServerForm').addEventListener('submit', async function() {
      var name = modal.querySelector('#renameServerInput').value.trim();
      if (!name) return;
      var srvs = state.servers || [];
      var server = srvs.find(function(s) { return s.id === serverId; });
      if (!server) { modal.remove(); return; }
      var dTag = serverId.split(':')[1];
      var template = {
        kind: 34550,
        created_at: Math.floor(Date.now() / 1000),
        tags: [['d', dTag], ['name', name], ['color', server.iconColor || '#5865F2']],
        content: ''
      };
      try {
        var signed = await auth.sign(template);
        await nostrNet.publish(signed);
        server.name = name;
        state.servers = state.servers.slice();
        serverManager._persistServers();
        ui.render.all();
        modal.remove();
      } catch (e) { console.warn('[Server] Rename failed:', e.message); }
    });
    modal.querySelector('#cancelRename').addEventListener('click', function() { modal.remove(); });
    modal.addEventListener('click', function(e) { if (e.target === modal) modal.remove(); });
  },

  showCreateModal: function() {
    var existing = document.getElementById('serverCreateModal');
    if (existing) existing.remove();
    var modal = document.createElement('div');
    modal.id = 'serverCreateModal';
    modal.className = 'modal-overlay open';
    modal.innerHTML = '<div class="modal-box" style="max-width:400px">' +
      '<div class="modal-title">Create a Server</div>' +
      '<div class="modal-subtitle">Give your server a name</div>' +
      '<form id="createServerForm" onsubmit="return false">' +
        '<div class="modal-field"><label class="modal-label">Server Name</label>' +
          '<input type="text" class="modal-input" id="newServerName" placeholder="My Server" maxlength="40" autofocus></div>' +
        '<div class="modal-field"><label class="modal-label">Icon Color</label>' +
          '<div class="color-picker" id="serverColorPicker" style="display:flex;gap:6px;flex-wrap:wrap"></div></div>' +
        '<button type="submit" class="modal-btn">Create</button>' +
        '<button type="button" class="modal-btn secondary" id="cancelCreateServer">Cancel</button>' +
      '</form></div>';
    document.body.appendChild(modal);
    var colors = ['#5865f2', '#57f287', '#feb347', '#fe7168', '#9b59b6', '#1abc9c', '#e67e22', '#e74c3c'];
    var selectedColor = colors[0];
    var picker = modal.querySelector('#serverColorPicker');
    colors.forEach(function(c) {
      var dot = document.createElement('div');
      dot.style.cssText = 'width:28px;height:28px;border-radius:50%;background:' + c + ';cursor:pointer;border:3px solid ' + (c === selectedColor ? '#fff' : 'transparent') + ';transition:border 0.15s';
      dot.addEventListener('click', function() {
        selectedColor = c;
        picker.querySelectorAll('div').forEach(function(d) { d.style.borderColor = 'transparent'; });
        dot.style.borderColor = '#fff';
      });
      picker.appendChild(dot);
    });
    modal.querySelector('#newServerName').focus();
    modal.querySelector('#createServerForm').addEventListener('submit', async function() {
      var name = document.getElementById('newServerName').value.trim();
      if (!name) return;
      try {
        await serverManager.create(name, selectedColor);
        modal.remove();
        if (window.ui?.showToast) ui.showToast('Server created! Share an invite link to get others in.');
      } catch (e) { console.warn('[Server] Create failed:', e.message); }
    });
    modal.querySelector('#cancelCreateServer').addEventListener('click', function() { modal.remove(); });
    modal.addEventListener('click', function(e) { if (e.target === modal) modal.remove(); });
  },

  _initDragDrop: function(container) {
    var dragId = null;
    container.addEventListener('dragstart', function(e) {
      var el = e.target.closest('[data-server]');
      if (!el) return;
      dragId = el.dataset.server;
      e.dataTransfer.effectAllowed = 'move';
      setTimeout(function() { el.classList.add('dragging'); }, 0);
    });
    container.addEventListener('dragend', function() {
      container.querySelectorAll('.dragging').forEach(function(el) { el.classList.remove('dragging'); });
      container.querySelectorAll('.drag-over').forEach(function(el) { el.classList.remove('drag-over'); });
      dragId = null;
    });
    container.addEventListener('dragover', function(e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      var target = e.target.closest('[data-server]');
      container.querySelectorAll('.drag-over').forEach(function(el) { el.classList.remove('drag-over'); });
      if (target && target.dataset.server !== dragId) target.classList.add('drag-over');
    });
    container.addEventListener('drop', function(e) {
      e.preventDefault();
      var target = e.target.closest('[data-server]');
      if (!target || !dragId || target.dataset.server === dragId) return;
      var srvs = serverManager._sortedServers();
      var ids = srvs.map(function(s) { return s.id; });
      var fromIdx = ids.indexOf(dragId);
      var toIdx = ids.indexOf(target.dataset.server);
      if (fromIdx === -1 || toIdx === -1) return;
      ids.splice(fromIdx, 1);
      ids.splice(toIdx, 0, dragId);
      serverManager._saveOrder(ids);
      serverManager.renderList();
    });
  }
};

window.serverManager = serverManager;
