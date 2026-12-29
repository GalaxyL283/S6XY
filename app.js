(() => {
  'use strict';

  const CFG = window.SEXYSIX_CONFIG || {};
  // Public entry gate with browser-local social content. Firebase is used only for shared DMs, group chat, notifications, and presence when configured.
  const PREVIEW = true;
  const db = null;
  const isLive = false;
  const LOCAL_KEY = 'sexysix-members-club-v2';
  const SESSION_KEY = 'sexysix-entry-session-v1';
  const PRESENCE_KEY = 'sexysix-local-presence-v1';
  const PRESENCE_TTL = 45000;
  // Browser-only convenience gate. This value is visible in shipped client code; it is not secure authentication.
  const ENTRY_PASSWORD = 'SEXYSIX1';
  // Optional Firebase Realtime Database connection for cross-device messaging.
  let firebaseDb = null;
  let firebaseReady = false;
  let firebaseInitPromise = null;
  let remoteChatQuery = null;
  let remoteChatHandler = null;
  let remoteChatPathActive = '';
  let remoteNotificationsQuery = null;
  let remoteNotificationsHandler = null;
  let firebaseIssue = 'Firebase project details are not configured in config.js.';
  let firebaseNetworkOnline = false;
  let remotePresenceQuery = null;
  let remotePresenceHandler = null;
  let connectedQuery = null;
  let connectedHandler = null;
  let presenceConnectionRefs = [];
  let remotePresenceMap = {};
  let localPresenceMap = {};

  const sessionFallback = new Map();
  function getSessionValue(key) { try { return window.sessionStorage.getItem(key); } catch { return sessionFallback.get(key) || null; } }
  function setSessionValue(key,value) { try { window.sessionStorage.setItem(key,value); } catch { sessionFallback.set(key,value); } }
  function removeSessionValue(key) { try { window.sessionStorage.removeItem(key); } catch { sessionFallback.delete(key); } }

  const seedMembers = [
    { id:'anirudh', username:'anirudh', display_name:'Anirudh', initials:'AN', side:'boys', bio:'Professional overthinker. Unprofessional friend.', colour:'#61383b', active_seconds:0 },
    { id:'rishit', username:'rishit', display_name:'Rishit', initials:'RI', side:'boys', bio:'Currently typing something questionable…', colour:'#40434a', active_seconds:0 },
    { id:'adhita', username:'adhita', display_name:'Adhita', initials:'AD', side:'boys', bio:'Main character energy. Background character decisions.', colour:'#59433d', active_seconds:0 },
    { id:'anisha', username:'anisha', display_name:'Anisha', initials:'AS', side:'girls', bio:'I have screenshots. Be careful.', colour:'#71383d', active_seconds:0 },
    { id:'maya', username:'maya', display_name:'Maya', initials:'MY', side:'girls', bio:'Here for the plot.', colour:'#46504a', active_seconds:0 },
    { id:'dhivi', username:'dhivi', display_name:'Dhivi', initials:'DH', side:'girls', bio:'Online, but emotionally on airplane mode.', colour:'#554247', active_seconds:0 }
  ];

  const seedPosts = [];
  const sampleMessages = { group: [] };
  const EMOJIS = ['😂','😭','💀','❤️','🫶','✨','😎','🤡','🙃','😶‍🌫️','👀','🔥','💅','🥲','😈','🤨','🫡','🤝','🧠','🫠','🥳','😴','🤯','😤','😍','🤌','🦋','🌚','🍿','🧃','🧍','🧎','🚩','⭐','💀','🐸','🫣','🤭','😏','🥹','💗','🎀','🪩','📸','🗣️','💬','🫥','🤠','🙄','😵‍💫','🍉','🧸','🧨','🛸','👑','🧋','🪄','🫧','🤍','💜','💛','🖤','🩷','🩵'];

  let members = seedMembers.map(m => ({...m}));
  let currentMember = null;
  let currentView = 'home';
  let activeChat = 'group';
  let profileTab = 'posted';
  let profileTarget = null;
  let posts = seedPosts.map(p => ({...p}));
  let basePosts = seedPosts.map(p => ({...p}));
  let demoLikes = new Set();
  let demoReposts = new Set();
  let liveLikedIds = new Set();
  let liveRepostedIds = new Set();
  let commentsByPost = {p1:['Anirudh: this is slander','Maya: factual though'],p2:['Adhita: lost it','Dhivi: check under the sofa','Anisha: found it. it is broken.'],p3:['Rishit: delete this immediately']};
  let galleryPhotos = [];
  let broCodeEntries = [];
  let presenceMap = {};
  let presenceTimer = null;
  let chatMessages = {};
  let messageNotifications = [];
  let snakeInterval = null;
  let snakeGameState = null;
  let cropEditorState = null;
  let selectedGif = null;
  let realtimeChannel = null;
  let activeTicker = null;
  let istClockTimer = null;
  let lastActivityTick = Date.now();
  let pendingImage = null;

  function restoreLocalState() {
    try {
      const saved = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}');
      if (Array.isArray(saved.members)) members = seedMembers.map(seed => ({...seed, ...(saved.members.find(m => m.id === seed.id) || {})}));
      if (Array.isArray(saved.posts)) posts = saved.posts.filter(p => !['p1','p2','p3'].includes(String(p.id))); 
      if (saved.demoLikes) demoLikes = new Set(saved.demoLikes);
      if (saved.demoReposts) demoReposts = new Set(saved.demoReposts);
      if (saved.commentsByPost) commentsByPost = saved.commentsByPost;
      if (Array.isArray(saved.galleryPhotos)) galleryPhotos = saved.galleryPhotos;
      if (Array.isArray(saved.broCodeEntries)) broCodeEntries = saved.broCodeEntries;
      if (saved.chatMessages) { chatMessages = saved.chatMessages; if (Array.isArray(chatMessages.group)) chatMessages.group = chatMessages.group.filter(m => !['m1','m2','m3'].includes(String(m.id))); }
      if (Array.isArray(saved.messageNotifications)) messageNotifications = saved.messageNotifications;
      return saved.currentMemberId || 'anirudh';
    } catch (error) {
      console.warn('Could not restore local SEXYSIX data:', error);
      return 'anirudh';
    }
  }

  function saveLocalState() {
    try {
      const without = (item, key) => { const copy={...item}; delete copy[key]; return copy; };
      localStorage.setItem(LOCAL_KEY, JSON.stringify({
        members: members.map(m => without(m, 'avatar_url')),
        posts: posts.map(p => without(p, 'photo_url')),
        demoLikes: [...demoLikes], demoReposts: [...demoReposts], commentsByPost,
        galleryPhotos: galleryPhotos.map(p => without(p, 'url')),
        broCodeEntries,
        chatMessages,
        messageNotifications,
        currentMemberId: currentMember?.id || 'anirudh'
      }));
    } catch (error) {
      console.warn('Local save failed (browser storage may be full):', error);
      toast('Could not save this change in this browser. Remove a few large photos and try again.');
    }
  }

  function hasFirebaseConfig() {
    const c = CFG.FIREBASE_CONFIG || {};
    return ['apiKey','authDomain','databaseURL','projectId','appId'].every(key =>
      typeof c[key] === 'string' && c[key].trim() && !/PASTE_|YOUR_|REPLACE_/i.test(c[key])
    );
  }

  function explainFirebaseError(error) {
    const code = String(error?.code || '').toLowerCase();
    if (code.includes('operation-not-allowed')) return 'Enable Anonymous sign-in in Firebase Authentication.';
    if (code.includes('permission_denied') || code.includes('permission-denied')) return 'Firebase Database rules rejected access. Publish firebase-database.rules.json.';
    if (code.includes('network') || code.includes('unavailable')) return 'Network connection failed. Check the connection and reload.';
    if (code.includes('invalid-api-key')) return 'The Firebase API key in config.js is incorrect.';
    if (code.includes('app/duplicate-app')) return 'Firebase was initialized twice. Reload the page.';
    return error?.message || 'Firebase could not connect. Check config.js, Authentication, and Database rules.';
  }

  async function connectFirebase() {
    if (firebaseReady) return true;
    if (firebaseInitPromise) return firebaseInitPromise;
    firebaseInitPromise = (async () => {
      if (!hasFirebaseConfig()) {
        firebaseIssue = 'Firebase project details are missing. Add the real Web App config to config.js.';
        return false;
      }
      if (!window.firebase || !window.firebase.auth || !window.firebase.database) {
        firebaseIssue = 'Firebase SDK did not load. Check the internet connection and Firebase script tags.';
        console.warn(firebaseIssue);
        return false;
      }
      try {
        if (!firebase.apps.length) firebase.initializeApp(CFG.FIREBASE_CONFIG);
        if (!firebase.auth().currentUser) await firebase.auth().signInAnonymously();
        firebaseDb = firebase.database();
        firebaseReady = true;
        firebaseIssue = '';
        return true;
      } catch (error) {
        firebaseIssue = explainFirebaseError(error);
        console.error('Firebase connection failed:', error);
        return false;
      }
    })();
    const result = await firebaseInitPromise;
    if (!result) firebaseInitPromise = null;
    return result;
  }

  function startFirebasePresence() {
    if (!firebaseReady || !currentMember) return;
    if (remotePresenceQuery && connectedQuery) return;
    remotePresenceQuery = firebaseDb.ref('sexysix/presence');
    remotePresenceHandler = snapshot => {
      const raw = snapshot.val() || {};
      remotePresenceMap = {};
      Object.entries(raw).forEach(([memberId, node]) => {
        const connections = node && node.connections ? node.connections : {};
        if (Object.keys(connections).length) remotePresenceMap[memberId] = true;
      });
      mergePresenceMaps();
    };
    remotePresenceQuery.on('value', remotePresenceHandler, error => {
      console.error('Presence listener failed:', error);
      firebaseIssue = explainFirebaseError(error);
      firebaseNetworkOnline = false;
      toast(`Online status could not sync: ${firebaseIssue}`);
      if (currentView === 'chat' && activeChat !== 'notes') renderChat();
    });

    connectedQuery = firebaseDb.ref('.info/connected');
    connectedHandler = async snapshot => {
      const wasConnected = firebaseNetworkOnline;
      firebaseNetworkOnline = snapshot.val() === true;
      if (!firebaseNetworkOnline) {
        firebaseIssue = 'Firebase Realtime Database is not connected. Check the database URL, network connection, and project status.';
      } else if (firebaseIssue.startsWith('Firebase Realtime Database is not connected')) {
        firebaseIssue = '';
      }
      if (wasConnected !== firebaseNetworkOnline && currentView === 'chat' && activeChat !== 'notes') renderChat();
      if (!firebaseNetworkOnline || !currentMember) { mergePresenceMaps(); return; }
      const connectionsRef = firebaseDb.ref(`sexysix/presence/${currentMember.id}/connections`);
      const connectionRef = connectionsRef.push();
      const lastSeenRef = firebaseDb.ref(`sexysix/presence/${currentMember.id}/last_seen`);
      try {
        await connectionRef.onDisconnect().remove();
        await lastSeenRef.onDisconnect().set(firebase.database.ServerValue.TIMESTAMP);
        await connectionRef.set({ connected_at: firebase.database.ServerValue.TIMESTAMP });
        presenceConnectionRefs.push(connectionRef);
        remotePresenceMap[currentMember.id] = true;
        mergePresenceMaps();
        if (currentView === 'chat' && activeChat !== 'notes' && document.querySelector('.chat-sync-note')) renderChat();
      } catch (error) {
        console.error('Could not publish presence:', error);
        firebaseIssue = explainFirebaseError(error);
        toast(`Your online status could not be published: ${firebaseIssue}`);
        if (currentView === 'chat' && activeChat !== 'notes') renderChat();
      }
    };
    connectedQuery.on('value', connectedHandler);
  }

  function stopFirebasePresence() {
    if (connectedQuery && connectedHandler) connectedQuery.off('value', connectedHandler);
    if (remotePresenceQuery && remotePresenceHandler) remotePresenceQuery.off('value', remotePresenceHandler);
    connectedQuery = null; connectedHandler = null; remotePresenceQuery = null; remotePresenceHandler = null;
    const refs = presenceConnectionRefs.splice(0);
    refs.forEach(ref => ref.remove().catch(() => {}));
    remotePresenceMap = {};
    firebaseNetworkOnline = false;
    mergePresenceMaps();
  }

  function mergePresenceMaps() {
    presenceMap = { ...localPresenceMap, ...remotePresenceMap };
    refreshPresenceMarkers();
  }

  function remoteConversationId(chatId) {
    if (chatId === 'group') return 'group';
    if (chatId === 'notes') return null;
    const participants = [String(currentMember.id), String(chatId)].map(value => value.toLowerCase().trim()).sort();
    return `dm_${participants[0]}__${participants[1]}`;
  }

  function remoteConversationPath(chatId) {
    const id = remoteConversationId(chatId);
    return id ? `sexysix/messages/${id}` : null;
  }

  function stopRemoteChatListener() {
    if (remoteChatQuery && remoteChatHandler) remoteChatQuery.off('value', remoteChatHandler);
    remoteChatQuery = null;
    remoteChatHandler = null;
    remoteChatPathActive = '';
  }

  function setupRemoteChatListener(chatId = activeChat) {
    if (!firebaseReady || !currentMember || chatId === 'notes') {
      stopRemoteChatListener();
      return;
    }
    const path = remoteConversationPath(chatId);
    if (remoteChatPathActive === path && remoteChatQuery) return;
    stopRemoteChatListener();
    remoteChatPathActive = path;
    remoteChatQuery = firebaseDb.ref(path).orderByChild('created_at').limitToLast(250);
    remoteChatHandler = snapshot => {
      const raw = snapshot.val() || {};
      const messages = Object.entries(raw).map(([id, value]) => ({ ...value, id }))
        .sort((a,b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
      const localKey = chatId === 'group' ? 'group' : dmConversationKey(currentMember.id, chatId);
      chatMessages[localKey] = messages;
      if (currentView === 'chat' && String(activeChat) === String(chatId)) {
        const area = $('chatMessages');
        if (area) {
          const wasNearBottom = area.scrollHeight - area.scrollTop - area.clientHeight < 120;
          area.innerHTML = messages.map(renderMessage).join('') || '<div class="empty-state"><b>No messages yet.</b> Say something.</div>';
          if (wasNearBottom) area.scrollTop = area.scrollHeight;
        }
        markChatNotificationsRead(chatId);
      }
    };
    remoteChatQuery.on('value', remoteChatHandler, error => {
      console.error('Realtime chat listener error:', error);
      firebaseIssue = explainFirebaseError(error);
      firebaseNetworkOnline = false;
      if (currentView === 'chat' && String(activeChat) === String(chatId)) renderChat();
      toast(`Chat could not load: ${firebaseIssue}`);
    });
  }

  function stopRemoteNotificationsListener() {
    if (remoteNotificationsQuery && remoteNotificationsHandler) remoteNotificationsQuery.off('value', remoteNotificationsHandler);
    remoteNotificationsQuery = null;
    remoteNotificationsHandler = null;
  }

  function setupRemoteNotificationsListener() {
    stopRemoteNotificationsListener();
    if (!firebaseReady || !currentMember) return;
    remoteNotificationsQuery = firebaseDb.ref(`sexysix/notifications/${currentMember.id}`).orderByChild('created_at').limitToLast(150);
    remoteNotificationsHandler = snapshot => {
      const raw = snapshot.val() || {};
      messageNotifications = Object.entries(raw).map(([id, value]) => ({ ...value, id, recipient_id: currentMember.id }))
        .sort((a,b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
      refreshNotificationBadge();
      if (currentView === 'chat' && activeChat !== 'notes') markChatNotificationsRead(activeChat);
    };
    remoteNotificationsQuery.on('value', remoteNotificationsHandler, error => {
      console.error('Realtime notification listener error:', error);
      firebaseIssue = explainFirebaseError(error);
      firebaseNetworkOnline = false;
      if (currentView === 'chat' && activeChat !== 'notes') renderChat();
      toast(`Message alerts could not load: ${firebaseIssue}`);
    });
  }

  async function sendRemoteNotifications(chatId, message) {
    if (!firebaseReady || !currentMember || chatId === 'notes') return { ok: false, skipped: true };
    const recipientIds = chatId === 'group'
      ? members.filter(member => member.id !== currentMember.id).map(member => member.id)
      : [String(chatId)];
    const recipientChatId = chatId === 'group' ? 'group' : String(currentMember.id);
    const preview = message.body || (message.gif_url ? 'Sent a GIF' : 'Sent a photo');
    const writes = recipientIds.map(recipientId => {
      const ref = firebaseDb.ref(`sexysix/notifications/${recipientId}`).push();
      return ref.set({ sender_id: currentMember.id, chat_id: recipientChatId, body: String(preview).slice(0, 100), created_at: message.created_at, read: false });
    });
    const results = await Promise.allSettled(writes);
    const failed = results.filter(result => result.status === 'rejected');
    if (failed.length) {
      console.warn('Some message notifications could not be delivered:', failed.map(item => item.reason));
      return { ok: false, failed: failed.length };
    }
    return { ok: true };
  }

  let mediaDbPromise;
  function getMediaDb() {
    if (!('indexedDB' in window)) return Promise.reject(new Error('This browser does not support local photo storage.'));
    if (!mediaDbPromise) mediaDbPromise = new Promise((resolve,reject)=>{
      const request=indexedDB.open('sexysix-media-v2',1);
      request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('photos'))db.createObjectStore('photos');};
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error('Could not open photo storage.'));
    });
    return mediaDbPromise;
  }
  async function storePhoto(file) {
    if (!file || !file.type.startsWith('image/')) throw new Error('Please choose an image file.');
    const bitmap=await createImageBitmap(file);
    const max=1600, scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not process this image.')),'image/jpeg',0.82));
    const key='photo-'+Date.now()+'-'+Math.random().toString(36).slice(2,9);
    const idb=await getMediaDb();
    await new Promise((resolve,reject)=>{const tx=idb.transaction('photos','readwrite');tx.objectStore('photos').put(blob,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('Could not save the photo.'));});
    return {key,url:URL.createObjectURL(blob)};
  }
  async function readStoredPhoto(key) {
    if(!key)return null;const idb=await getMediaDb();
    const blob=await new Promise((resolve,reject)=>{const tx=idb.transaction('photos','readonly');const req=tx.objectStore('photos').get(key);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
    return blob?URL.createObjectURL(blob):null;
  }
  async function hydrateStoredPhotos() {
    try {
      for (const m of members) if(m.avatar_key) m.avatar_url=await readStoredPhoto(m.avatar_key);
      for (const p of posts) if(p.image_key) p.photo_url=await readStoredPhoto(p.image_key);
      for (const p of galleryPhotos) if(p.image_key) p.url=await readStoredPhoto(p.image_key);
    } catch(error) { console.warn('Some saved photos could not be loaded:',error); }
  }

  const $ = (id) => document.getElementById(id);
  const escapeHtml = (v='') => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const initials = (name='') => name.split(/\s+/).map(x=>x[0]||'').join('').slice(0,2).toUpperCase();
  const getMember = id => members.find(m => String(m.id) === String(id)) || seedMembers.find(m => m.id === id) || {id,display_name:'Member',username:'member',initials:'??',colour:'#57405f'};
  const fmtTime = date => { try { return new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(new Date(date)); } catch { return ''; } };
  const timeAgo = date => { const mins=Math.max(0,Math.floor((Date.now()-new Date(date).getTime())/60000)); if(mins<1)return 'just now'; if(mins<60)return `${mins}m ago`; const h=Math.floor(mins/60);if(h<24)return `${h}h ago`;return `${Math.floor(h/24)}d ago`; };
  const statHours = seconds => { const n = Math.max(0, Number(seconds||0))/3600; return n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString(); };
  const isMemberOnline = id => {
    const value = presenceMap[String(id)];
    return value === true || (Number(value) > 0 && (Date.now() - Number(value)) < PRESENCE_TTL);
  };
  const avatar = (m, cls='') => {
    const online = isMemberOnline(m.id);
    const status = online ? 'Online' : 'Offline';
    return `<div class="avatar ${cls} ${online?'is-online':'is-offline'}" data-member-id="${escapeHtml(m.id)}" data-presence="${online?'online':'offline'}" title="${escapeHtml(m.display_name)} · ${status}" aria-label="${escapeHtml(m.display_name)} · ${status}" style="--avatar-bg:${escapeHtml(m.colour||'#4b3450')}">${m.avatar_url ? `<img src="${escapeHtml(m.avatar_url)}" alt="">` : escapeHtml(m.initials || initials(m.display_name))}</div>`;
  };

  function readPresenceMap() {
    try { localPresenceMap = JSON.parse(localStorage.getItem(PRESENCE_KEY) || '{}') || {}; }
    catch { localPresenceMap = {}; }
    mergePresenceMaps();
    return presenceMap;
  }
  function refreshPresenceMarkers() {
    document.querySelectorAll('.avatar[data-member-id]').forEach(node => {
      const online = isMemberOnline(node.dataset.memberId);
      node.classList.toggle('is-online', online);
      node.classList.toggle('is-offline', !online);
      node.dataset.presence = online ? 'online' : 'offline';
      const name = getMember(node.dataset.memberId).display_name;
      node.title = `${name} · ${online ? 'Online' : 'Offline'}`;
      node.setAttribute('aria-label', `${name} · ${online ? 'Online' : 'Offline'}`);
    });
    const topbar = $('topbarAvatar');
    if (topbar && currentMember) {
      const online = isMemberOnline(currentMember.id);
      topbar.classList.toggle('is-online', online);
      topbar.classList.toggle('is-offline', !online);
      topbar.title = `My profile · ${online ? 'Online' : 'Offline'}`;
      topbar.setAttribute('aria-label', `My profile · ${online ? 'Online' : 'Offline'}`);
    }
  }
  function pulsePresence() {
    if (!currentMember) return;
    readPresenceMap();
    const now = Date.now();
    Object.keys(localPresenceMap).forEach(id => { if (!Number(localPresenceMap[id]) || now - Number(localPresenceMap[id]) > PRESENCE_TTL) delete localPresenceMap[id]; });
    if (document.visibilityState === 'visible') localPresenceMap[currentMember.id] = now;
    try { localStorage.setItem(PRESENCE_KEY, JSON.stringify(localPresenceMap)); } catch {}
    mergePresenceMaps();
    if (firebaseReady) startFirebasePresence();
  }
  function startPresenceTicker() {
    if (presenceTimer) clearInterval(presenceTimer);
    pulsePresence();
    if (firebaseReady) startFirebasePresence();
    presenceTimer = window.setInterval(pulsePresence, 15000);
  }
  function stopPresenceTicker() {
    if (presenceTimer) clearInterval(presenceTimer);
    presenceTimer = null;
    if (currentMember) {
      readPresenceMap();
      delete localPresenceMap[currentMember.id];
      try { localStorage.setItem(PRESENCE_KEY, JSON.stringify(localPresenceMap)); } catch {}
    }
    stopFirebasePresence();
    mergePresenceMaps();
  }
  const toast = (message) => { const root=$('toastRoot'); if(!root)return; const el=document.createElement('div');el.className='toast';el.textContent=message;root.appendChild(el);setTimeout(()=>el.remove(),2800); };
  function unreadNotifications(memberId=currentMember?.id) {
    return messageNotifications.filter(n=>String(n.recipient_id)===String(memberId) && !n.read);
  }
  function refreshNotificationBadge() {
    if(!currentMember)return;
    const badge=$('notificationBadge');
    if(!badge)return;
    const count=unreadNotifications().length;
    badge.textContent=count>99?'99+':String(count);
    badge.classList.toggle('hidden',count===0);
    const button=$('notificationsButton');
    if(button)button.setAttribute('aria-label',count?`${count} unread message notifications`:'Notifications');
  }
  function markChatNotificationsRead(chatId) {
    if(!currentMember)return;
    let changed=false;
    messageNotifications.forEach(n=>{
      if(String(n.recipient_id)===String(currentMember.id) && String(n.chat_id)===String(chatId) && !n.read){
        n.read=true;changed=true;
        if(firebaseReady && n.id && !String(n.id).startsWith('notif-')) {
          firebaseDb.ref(`sexysix/notifications/${currentMember.id}/${n.id}`).update({read:true}).catch(error=>console.warn('Could not mark notification read:',error));
        }
      }
    });
    if(changed && !firebaseReady)saveLocalState();
    refreshNotificationBadge();
  }
  function addMessageNotifications(chatId, message) {
    if(!currentMember || chatId==='notes')return;
    const recipients=chatId==='group'
      ? members.filter(m=>String(m.id)!==String(currentMember.id)).map(m=>m.id)
      : [chatId];
    const snippet=message.body || (message.gif_url?'Sent a GIF':'Sent a photo');
    recipients.forEach(recipientId=>messageNotifications.unshift({
      id:'notif-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),
      recipient_id:recipientId, sender_id:currentMember.id, chat_id:chatId==='group'?'group':currentMember.id,
      body:String(snippet).slice(0,100), created_at:message.created_at||new Date().toISOString(), read:false
    }));
    if(messageNotifications.length>300)messageNotifications=messageNotifications.slice(0,300);
    refreshNotificationBadge();
  }
  function openNotifications() {
    const items=messageNotifications.filter(n=>String(n.recipient_id)===String(currentMember.id)).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,40);
    const content=items.length?items.map(n=>{
      const sender=getMember(n.sender_id);
      const label=n.chat_id==='group'?'Group Chat':sender.display_name;
      return `<button type="button" class="notification-item ${n.read?'is-read':'is-unread'}" data-open-notification="${escapeHtml(n.id)}"><span class="notification-item-avatar">${escapeHtml(sender.initials||initials(sender.display_name))}</span><span class="notification-item-copy"><b>${escapeHtml(label)}</b><span>${escapeHtml(n.body||'New message')}</span><small>${escapeHtml(timeAgo(n.created_at))}</small></span>${n.read?'':'<i class="notification-unread-mark"></i>'}</button>`;
    }).join(''):'<div class="empty-state"><b>No messages yet.</b> New messages will show up here.</div>';
    showModal('Message notifications',`<div class="notifications-list">${content}</div>`);
  }
  const showModal = (title, body, actions='') => { $('modalRoot').innerHTML=`<div class="modal-backdrop"><section class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h2>${title}</h2><button class="modal-close" data-close-modal aria-label="Close">×</button></div>${body}${actions}</section></div>`; };
  const closeModal = () => { $('modalRoot').innerHTML=''; pendingImage=null; if(cropEditorState?.objectUrl)URL.revokeObjectURL(cropEditorState.objectUrl); cropEditorState=null; };

  function showEntry(selected='') {
    $('entryScreen').classList.remove('hidden');
    $('mainApp').classList.add('hidden');
    if($('entryName')) $('entryName').value=selected || '';
    if($('entryPassword')) $('entryPassword').value='';
    if($('entryError')) $('entryError').textContent='';
  }

  function showApp() {
    $('entryScreen').classList.add('hidden');
    $('mainApp').classList.remove('hidden');
    $('myDisplayName').textContent=currentMember.display_name; $('myUsername').textContent='@'+currentMember.username;
    $('topbarMemberLabel').textContent=currentMember.display_name;
    $('myAvatar').innerHTML=currentMember.avatar_url?`<img src="${escapeHtml(currentMember.avatar_url)}" alt="">`:escapeHtml(currentMember.initials||initials(currentMember.display_name));
    $('myAvatar').style.setProperty('--avatar-bg',currentMember.colour||'#3a3030');
    $('topbarAvatar').textContent=currentMember.avatar_url?'':(currentMember.initials||initials(currentMember.display_name));
    $('topbarAvatar').style.backgroundColor=currentMember.colour||'#3a3030';
    $('topbarAvatar').style.backgroundImage=currentMember.avatar_url?`url("${currentMember.avatar_url}")`:'none';
    $('topbarAvatar').style.backgroundSize='cover';
    $('topbarAvatar').style.backgroundPosition='center';
    $('yearNow').textContent=new Date().getFullYear();
    document.body.dataset.memberId=currentMember.id;
    $('myAvatar').dataset.memberId=currentMember.id;
    startPresenceTicker();
    renderSidebar(); renderRail(); renderView(); refreshNotificationBadge(); startActivityTicker();
  }

  function signOut() {
    const previous=currentMember?.id||'';
    stopPresenceTicker();
    stopRemoteChatListener();
    stopRemoteNotificationsListener();
    removeSessionValue(SESSION_KEY);
    if(activeTicker){clearInterval(activeTicker);activeTicker=null;}
    currentMember=null;
    delete document.body.dataset.memberId;
    window.history.replaceState({},'',window.location.pathname+window.location.search);
    showEntry(previous);
  }

  function renderSidebar() {
    $('dmList').innerHTML = members.filter(m => String(m.id) !== String(currentMember.id)).map(m =>
      `<button class="dm-link" data-dm="${escapeHtml(m.id)}" title="Message ${escapeHtml(m.display_name)}">${avatar(m,'dm-avatar')}<span class="dm-name">${escapeHtml(m.display_name)}</span></button>`
    ).join('');
  }

  function renderRail() {
    const railRoster = $('railRoster');
    if (!railRoster) return;
    railRoster.innerHTML=members.map(m=>`<button class="rail-person" data-profile="${escapeHtml(m.id)}" title="Open ${escapeHtml(m.display_name)} profile">${avatar(m)}<span class="rail-person-copy"><b>${escapeHtml(m.display_name)}</b><small>@${escapeHtml(m.username)}</small></span></button>`).join('');
  }

  function currentRouteHash() {
    if (currentView === 'profile') return `#/profile/${encodeURIComponent(profileTarget || currentMember?.id || 'anirudh')}/${profileTab || 'posted'}`;
    if (currentView === 'chat') return `#/chat/${encodeURIComponent(activeChat || 'group')}`;
    if (currentView === 'brocode') return '#/bro-code';
    if (currentView === 'snake') return '#/snake';
    if (currentView === 'blockblast') return '#/block-blast';
    if (currentView === 'gallery') return '#/memory-wall';
    return '#/home';
  }

  function writeRouteState(mode = 'push') {
    const nextHash = currentRouteHash();
    if (window.location.hash === nextHash) return;
    const state = { sexysix: true, view: currentView, profileTarget, profileTab, activeChat };
    if (mode === 'replace') window.history.replaceState(state, '', nextHash);
    else window.history.pushState(state, '', nextHash);
  }

  function applyRouteFromLocation() {
    const parts = decodeURIComponent((window.location.hash || '').replace(/^#\/?/, '')).split('/').filter(Boolean);
    const section = parts[0] || 'home';
    if (section === 'profile') {
      const candidate = parts[1] || currentMember.id;
      profileTarget = seedMembers.some(m => m.id === candidate) ? candidate : currentMember.id;
      profileTab = parts[2] === 'reposted' ? 'reposted' : 'posted';
      setView('profile', getMember(profileTarget).display_name, {skipHistory:true});
      return;
    }
    if (section === 'bro-code' || section === 'brocode') { setView('brocode', 'The Bro Code', {skipHistory:true}); return; }
    if (section === 'snake') { setView('snake', 'Snake', {skipHistory:true}); return; }
    if (section === 'block-blast' || section === 'blockblast') { setView('blockblast', 'Block Blast', {skipHistory:true}); return; }
    if (section === 'chat') {
      const candidate = parts[1] || 'group';
      activeChat = candidate === 'notes' || candidate === 'group' || seedMembers.some(m => m.id === candidate) ? candidate : 'group';
      if (activeChat === currentMember.id) {
        profileTarget = currentMember.id;
        profileTab = 'posted';
        setView('profile', 'My profile', {skipHistory:true});
      } else setView('chat', activeChat==='notes'?'Personal Notes':'Messages', {skipHistory:true});
      return;
    }
    if (section === 'memory-wall' || section === 'gallery') { setView('gallery', 'Memory wall', {skipHistory:true}); return; }
    setView('home', 'Home', {skipHistory:true});
  }

  function setView(view, title, options = {}) {
    if(currentView==='snake' && view!=='snake') stopSnakeLoop();
    if(currentView==='blockblast' && view!=='blockblast') window.SexySixBlockBlast?.destroy();
    currentView=view;
    document.querySelectorAll('.nav-item[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
    $('topbarTitle').textContent=title || ({home:'Home',gallery:'Memory wall',brocode:'The Bro Code',snake:'Snake',blockblast:'Block Blast',chat:'Messages',profile:'Profile'}[view]||'Home');
    if (!options.skipHistory) writeRouteState('push');
    renderView();
    if(view==='chat' && firebaseReady && activeChat!=='notes') setupRemoteChatListener(activeChat);
    else if(view!=='chat') stopRemoteChatListener();
    if(view==='chat' && isLive) setupRealtime();
    else if(realtimeChannel && isLive){db.removeChannel(realtimeChannel);realtimeChannel=null;}
  }

  function renderView() {
    if(currentView==='home') renderHome();
    else if(currentView==='gallery') renderGallery();
    else if(currentView==='brocode') renderBroCode();
    else if(currentView==='snake') renderSnakeGame();
    else if(currentView==='blockblast') window.SexySixBlockBlast?.render();
    else if(currentView==='chat') renderChat();
    else if(currentView==='profile') renderProfile(profileTarget || currentMember.id);
  }

  function renderHome() {
    const feed=posts.slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    const faceHotspots = [
      {id:'anisha', name:'Anisha', x:'50.5%', y:'20.5%'},
      {id:'dhivi', name:'Dhivi', x:'61.7%', y:'25.5%'},
      {id:'maya', name:'Maya', x:'79.5%', y:'39%'},
      {id:'adhita', name:'Adhita', x:'29.7%', y:'69.5%'},
      {id:'anirudh', name:'Anirudh', x:'53.5%', y:'67%'},
      {id:'rishit', name:'Rishit', x:'64.7%', y:'63.5%'}
    ];
    const cx=180, cy=180;
    const clockTicks = Array.from({length:60},(_,i)=>{
      const angle=(i/60)*Math.PI*2;
      const outer=151, inner=i%5===0?137:144;
      const x1=cx+Math.sin(angle)*inner, y1=cy-Math.cos(angle)*inner;
      const x2=cx+Math.sin(angle)*outer, y2=cy-Math.cos(angle)*outer;
      return `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#F9F9F9" stroke-width="${i%5===0?2.9:1.25}" stroke-linecap="round" opacity="${i%5===0?'.98':'.68'}"/>`;
    }).join('');
    const numeralList=[12,1,2,4,5,7,8,10,11];
    const clockNumerals = numeralList.map(n=>{
      const angle=(n/12)*Math.PI*2, radius=n===12?119:123;
      const x=cx+Math.sin(angle)*radius, y=cy-Math.cos(angle)*radius;
      return `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="middle" dominant-baseline="central" fill="#F9F9F9" font-family="Arial,sans-serif" font-size="${n===12?22:17}" font-weight="800">${n}</text>`;
    }).join('');
    const subdial=(sx,sy,label,handId,handColor)=>{
      const ticks=Array.from({length:12},(_,i)=>{
        const a=i*Math.PI/6, r1=25, r2=(i%3===0?30:27);
        return `<line x1="${(sx+Math.sin(a)*r1).toFixed(2)}" y1="${(sy-Math.cos(a)*r1).toFixed(2)}" x2="${(sx+Math.sin(a)*r2).toFixed(2)}" y2="${(sy-Math.cos(a)*r2).toFixed(2)}" stroke="#F9F9F9" stroke-width="${i%3===0?1.8:1}" stroke-linecap="round"/>`;
      }).join('');
      return `<g class="chronograph-subdial"><circle cx="${sx}" cy="${sy}" r="35" fill="#050505" stroke="#D8D8D8" stroke-width="2.2"/><circle cx="${sx}" cy="${sy}" r="29" fill="#090909" stroke="#707070" stroke-width="1.5"/>${ticks}<text x="${sx}" y="${sy+19}" text-anchor="middle" fill="#F9F9F9" font-size="7.5" font-weight="800" letter-spacing=".6">${label}</text><line id="${handId}" x1="${sx}" y1="${sy+3}" x2="${sx}" y2="${sy-21}" stroke="${handColor}" stroke-width="2.1" stroke-linecap="round"/><circle cx="${sx}" cy="${sy}" r="3.1" fill="#E94560"/></g>`;
    };
    $('viewRoot').innerHTML=`
      <section class="home-hero home-hero-casual">
        <div class="home-hero-heading"><img class="home-logo-mark" src="./sexysix-favicon.png" alt=""><h1 class="hero-title">SEXY SIX</h1></div>
        <div class="group-description">
          <span class="group-description-label">The Group Anthem</span>
          <a href="https://www.youtube.com/watch?v=rp-Ob1lPF9o" target="_blank" rel="noopener noreferrer">Listen on YouTube ↗</a>
        </div>
        <div class="home-showcase-row">
          <figure class="group-photo-card">
            <div class="group-photo-stage">
              <img id="groupPhotoImage" class="group-photo-image" src="./sexysix-group-photo.webp" alt="The six SEXYSIX friends together" loading="eager" decoding="async" fetchpriority="high">
              ${faceHotspots.map(f=>`<button type="button" class="face-hotspot face-${f.id}" style="left:${f.x};top:${f.y}" data-profile="${f.id}" title="Open ${f.name}'s profile" aria-label="Open ${f.name}'s profile"></button>`).join('')}
            </div>
          </figure>
          <section class="ist-clock-card" aria-label="Chronograph showing current India Standard Time">
            <div class="ist-clock-kicker">INDIA STANDARD TIME</div>
            <svg class="ist-analog-clock" viewBox="0 0 360 360" role="img" aria-label="Chronograph clock with three working sub-dials showing India Standard Time">
              <circle cx="180" cy="180" r="176" fill="#BFC0C2" stroke="#ECEDEF" stroke-width="5"/>
              <circle cx="180" cy="180" r="166" fill="#6E7074" stroke="#D9DADD" stroke-width="3"/>
              <circle cx="180" cy="180" r="157" fill="#050505" stroke="#D9DADD" stroke-width="1.5"/>
              <circle cx="180" cy="180" r="151" fill="none" stroke="#BFC0C2" stroke-width="1.5"/>
              <g>${clockTicks}</g>
              ${clockNumerals}
              <text x="180" y="77" text-anchor="middle" fill="#F9F9F9" font-family="Arial,sans-serif" font-size="9" font-weight="800" letter-spacing="2">SEXY SIX</text>
              ${subdial(111,180,'24H','istHourSubHand','#D7D8DA')}
              ${subdial(249,180,'MIN','istMinuteSubHand','#D7D8DA')}
              ${subdial(180,251,'SEC','istSecondSubHand','#E94560')}
              <line id="istHourHand" x1="180" y1="186" x2="180" y2="118" stroke="#F9F9F9" stroke-width="8" stroke-linecap="round"/>
              <line id="istMinuteHand" x1="180" y1="186" x2="180" y2="83" stroke="#D7D8DA" stroke-width="5" stroke-linecap="round"/>
              <line id="istSecondHand" x1="180" y1="195" x2="180" y2="55" stroke="#E94560" stroke-width="2" stroke-linecap="round"/>
              <circle cx="180" cy="180" r="9" fill="#F9F9F9" stroke="#777777" stroke-width="2"/>
              <circle cx="180" cy="180" r="3.5" fill="#E94560"/>
            </svg>
            <div class="ist-digital-time" id="istDigitalTime">--:--:--</div>
            <div class="ist-clock-date" id="istClockDate">INDIA STANDARD TIME</div>
            <div class="ist-clock-zone">UTC +05:30 · ASIA/KOLKATA</div>
          </section>
        </div>
      </section>
      <div class="section-top home-feed-heading"><div><h2 class="section-heading">Posts</h2></div><button class="button button-secondary" id="composePostButton">＋ New post</button></div>
      <div class="composer-card">${avatar(currentMember)}<button class="composer-trigger" id="composerTrigger">What's new?</button></div>
      <div class="feed-list">${feed.length?feed.map(renderPost).join(''):'<div class="empty-state"><b>No posts yet.</b> Add the first one.</div>'}</div>`;
    $('composePostButton').addEventListener('click',openPostComposer);
    $('composerTrigger').addEventListener('click',openPostComposer);
    const photo = $('groupPhotoImage');
    photo.addEventListener('error', () => {
      const stage = photo.closest('.group-photo-stage');
      if (stage) {
        stage.classList.add('photo-unavailable');
        stage.insertAdjacentHTML('beforeend','<div class="photo-error-note">Group photo not found. Keep <b>sexysix-group-photo.webp</b> beside index.html.</div>');
      }
    }, {once:true});
    startISTClock();
  }

  function startISTClock() {
    const update = () => {
      const now = new Date();
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone:'Asia/Kolkata', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
      }).formatToParts(now);
      const value = key => Number(parts.find(part=>part.type===key)?.value || 0);
      const hour=value('hour'), minute=value('minute'), second=value('second');
      const hourAngle=((hour%12)+minute/60+second/3600)*30;
      const minuteAngle=(minute+second/60)*6;
      const secondAngle=second*6;
      const setHand=(id,angle,cx=180,cy=180)=>{const node=$(id);if(node)node.setAttribute('transform',`rotate(${angle} ${cx} ${cy})`);};
      setHand('istHourHand',hourAngle);
      setHand('istMinuteHand',minuteAngle);
      setHand('istSecondHand',secondAngle);
      setHand('istHourSubHand',(hour+minute/60+second/3600)*15,111,180);
      setHand('istMinuteSubHand',minuteAngle,249,180);
      setHand('istSecondSubHand',secondAngle,180,251);
      const digital=$('istDigitalTime'), date=$('istClockDate');
      if(digital) digital.textContent=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true}).format(now);
      if(date) date.textContent=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'2-digit',month:'short',year:'numeric'}).format(now).toUpperCase();
    };
    update();
    if(!istClockTimer) istClockTimer=window.setInterval(update,1000);
  }

  function renderPost(p) {
    const m=getMember(p.author_id); const targetPostId=p.original_id||p.id; const liked=isLive?liveLikedIds.has(String(targetPostId)):demoLikes.has(`${currentMember.id}:${targetPostId}`);
    const reposted=isLive?liveRepostedIds.has(String(targetPostId)):demoReposts.has(`${currentMember.id}:${targetPostId}`);
    const likeCount=Number(p.like_count ?? p.likes ?? 0) + (demoLikes.has(`${currentMember.id}:${targetPostId}`)&&!isLive?1:0);
    const commentCount=commentsByPost[targetPostId] ? commentsByPost[targetPostId].length : Number(p.comment_count ?? p.comments ?? 0);
    const repostCount=Number(p.repost_count ?? p.reposts ?? 0) + (demoReposts.has(`${currentMember.id}:${targetPostId}`)&&!isLive?1:0);
    const canDelete=String(p.author_id)===String(currentMember.id) && !p.is_repost;
    return `<article class="post-card" data-post-card="${escapeHtml(p.id)}">
      ${p.reposted_by?`<div class="repost-label">↻ ${escapeHtml(getMember(p.reposted_by).display_name)} reposted</div>`:''}
      <div class="post-head">${avatar(m)}<div class="post-author"><b>${escapeHtml(m.display_name)}</b><small>@${escapeHtml(m.username)} · ${escapeHtml(timeAgo(p.created_at))}</small></div>${canDelete?`<button class="post-menu" data-post-menu="${escapeHtml(p.id)}" aria-label="Post options">···</button>`:''}</div>
      ${p.body?`<div class="post-copy">${escapeHtml(p.body)}</div>`:''}
      ${p.photo_url?`<img class="post-photo" src="${escapeHtml(p.photo_url)}" alt="Post attachment">`:''}
      <div class="post-actions"><button class="post-action ${liked?'liked':''}" data-like="${escapeHtml(targetPostId)}"><span>${liked?'♥':'♡'}</span> Like <i class="post-action-count">${likeCount}</i></button><button class="post-action" data-comments="${escapeHtml(targetPostId)}"><span>☷</span> Comment <i class="post-action-count">${commentCount}</i></button><button class="post-action ${reposted?'reposted':''}" data-repost="${escapeHtml(targetPostId)}"><span>↻</span> Repost <i class="post-action-count">${repostCount}</i></button></div>
    </article>`;
  }

  const IMAGE_FILTERS = {
    standard:'none', vivid:'saturate(1.28) contrast(1.08)', monochrome:'grayscale(1) contrast(1.14)',
    warm:'sepia(.22) saturate(1.18) brightness(1.06)', cool:'hue-rotate(190deg) saturate(1.14) contrast(1.08)'
  };
  function cropEditorMarkup(kind) {
    return `<section id="cropEditor" class="crop-editor hidden" aria-label="Image crop controls">
      <div class="crop-editor-heading"><b>Crop Image</b><small>${kind==='avatar'?'Square profile picture':'Post image · 4:3'}</small></div>
      <div id="cropStage" class="crop-stage ${kind==='avatar'?'crop-stage-square':'crop-stage-post'}"><img id="cropPreviewImage" alt="Crop preview"></div>
      <div class="crop-slider-grid">
        <label>Zoom <input id="cropZoom" type="range" min="1" max="3" step="0.01" value="1"></label>
        <label>Horizontal <input id="cropPanX" type="range" min="0" max="100" value="50"></label>
        <label>Vertical <input id="cropPanY" type="range" min="0" max="100" value="50"></label>
      </div>
      ${kind==='post'?`<div class="crop-filter-area"><span>POST FILTERS</span><div class="crop-filter-buttons">${[['standard','Standard'],['vivid','Vivid'],['monochrome','Monochrome'],['warm','Warm'],['cool','Cool']].map(([key,label])=>`<button type="button" class="crop-filter-button ${key==='standard'?'active':''}" data-crop-filter="${key}">${label}</button>`).join('')}</div></div>`:''}
    </section>`;
  }
  function hideCropEditor(){if(cropEditorState?.objectUrl)URL.revokeObjectURL(cropEditorState.objectUrl);cropEditorState=null;$('cropEditor')?.classList.add('hidden');}
  function setupCropEditor(file,kind) {
    hideCropEditor();
    const editor=$('cropEditor'),stage=$('cropStage'),preview=$('cropPreviewImage');
    if(!editor||!stage||!preview)return;
    const objectUrl=URL.createObjectURL(file),img=new Image();
    cropEditorState={kind,file,img,objectUrl,zoom:1,panX:50,panY:50,filter:'standard',ready:null};
    cropEditorState.ready=new Promise((resolve,reject)=>{
      img.onload=()=>{preview.src=objectUrl;editor.classList.remove('hidden');updateCropPreview();resolve(true);};
      img.onerror=()=>reject(new Error('This image could not be opened. Please choose another image.'));
    });
    img.src=objectUrl;
    $('cropZoom').oninput=e=>{if(cropEditorState){cropEditorState.zoom=Number(e.target.value);updateCropPreview();}};
    $('cropPanX').oninput=e=>{if(cropEditorState){cropEditorState.panX=Number(e.target.value);updateCropPreview();}};
    $('cropPanY').oninput=e=>{if(cropEditorState){cropEditorState.panY=Number(e.target.value);updateCropPreview();}};
    document.querySelectorAll('[data-crop-filter]').forEach(button=>button.onclick=()=>{
      if(!cropEditorState||cropEditorState.kind!=='post')return;
      cropEditorState.filter=button.dataset.cropFilter;
      document.querySelectorAll('[data-crop-filter]').forEach(b=>b.classList.toggle('active',b===button));
      updateCropPreview();
    });
  }
  function updateCropPreview() {
    if(!cropEditorState)return;
    const stage=$('cropStage'),preview=$('cropPreviewImage');if(!stage||!preview)return;
    const rect=stage.getBoundingClientRect();if(!rect.width||!rect.height||!cropEditorState.img.naturalWidth)return;
    const state=cropEditorState;
    const base=Math.max(rect.width/state.img.naturalWidth,rect.height/state.img.naturalHeight);
    const scale=base*state.zoom,w=state.img.naturalWidth*scale,h=state.img.naturalHeight*scale;
    const left=(rect.width-w)*(state.panX/100),top=(rect.height-h)*(state.panY/100);
    preview.style.width=`${w}px`;preview.style.height=`${h}px`;preview.style.left=`${left}px`;preview.style.top=`${top}px`;
    preview.style.filter=state.kind==='post'?IMAGE_FILTERS[state.filter]:'none';
    state.metrics={width:rect.width,height:rect.height,scale,left,top};
  }
  async function createCroppedImageBlob() {
    if(!cropEditorState)return null;
    const state=cropEditorState;await state.ready;
    updateCropPreview();
    const m=state.metrics;if(!m)throw new Error('Crop preview is not ready.');
    const sx=Math.max(0,-m.left/m.scale),sy=Math.max(0,-m.top/m.scale);
    const sw=Math.min(state.img.naturalWidth-sx,m.width/m.scale),sh=Math.min(state.img.naturalHeight-sy,m.height/m.scale);
    const canvas=document.createElement('canvas');canvas.width=state.kind==='avatar'?900:1200;canvas.height=state.kind==='avatar'?900:900;
    const ctx=canvas.getContext('2d');ctx.filter=state.kind==='post'?IMAGE_FILTERS[state.filter]:'none';
    ctx.drawImage(state.img,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
    return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not create the cropped image.')),'image/jpeg',.9));
  }

  async function openPostComposer() {
    showModal('Create a post', `<form id="postForm" class="edit-form"><label>What is happening?<textarea id="postBody" maxlength="1200" placeholder="Say something iconic…"></textarea></label><label class="file-drop">＋ Add a photo (optional)<input id="postPhoto" type="file" accept="image/*"></label><div id="postPhotoName" class="bio-count"></div>${cropEditorMarkup('post')}<div class="bio-count">Filters apply to post photos only.</div><div class="modal-actions"><button type="button" class="button button-quiet" data-close-modal>Cancel</button><button class="button button-primary" type="submit">POST IT ↗</button></div></form>`);
    $('postPhoto').addEventListener('change',e=>{
      const file=e.target.files[0];$('postPhotoName').textContent=file?.name||'';
      if(file)setupCropEditor(file,'post');else hideCropEditor();
    });
    $('postForm').addEventListener('submit',async e=>{
      e.preventDefault();
      const body=$('postBody').value.trim();const file=$('postPhoto').files[0];
      if(!body&&!file){toast('Add some text or a photo first.');return;}
      let photo_url=null,image_key=null;
      if(file){try{const cropped=await createCroppedImageBlob();const stored=await storePhoto(cropped||file);photo_url=stored.url;image_key=stored.key;}catch(err){toast(err.message);return;}}
      posts.unshift({id:'local-'+Date.now(),author_id:currentMember.id,body,photo_url,image_key,created_at:new Date().toISOString(),likes:0,comments:0,reposts:0});
      saveLocalState();closeModal();renderHome();toast('Post published.');
    });
  }

  function renderProfile(memberId) {
    const m=getMember(memberId); profileTarget=m.id;
    const own=String(m.id)===String(currentMember.id);
    const originals=posts.filter(p=>String(p.author_id)===String(m.id) && !p.is_repost);
    const reposts=posts.filter(p=>String(p.reposted_by)===String(m.id) && p.is_repost);
    const chosen=profileTab==='reposted'?reposts:originals;
    $('viewRoot').innerHTML=`<div class="eyebrow">THE PEOPLE BEHIND THE NONSENSE</div><h1 class="page-title">${escapeHtml(m.display_name)}'s profile</h1><p class="page-subtitle">One of the six main characters.</p>
      <div class="profile-cover"></div><section class="profile-main-card"><div class="profile-top-row">${avatar(m,'profile-large-avatar')}<div>${own?'<button class="button button-secondary" id="editProfileButton">Edit profile ✎</button>':`<button class="button button-primary" id="openMemberChat">Message ↗</button>`}</div></div>
      <div class="profile-detail"><h2 class="profile-display">${escapeHtml(m.display_name)}</h2><div class="profile-handle">@${escapeHtml(m.username)}</div></div>
      <p class="profile-bio ${m.bio?'':'profile-bio-empty'}">${escapeHtml(m.bio|| (own?'Add a bio that captures your brand of chaos.':'This member has not written a bio yet.'))}</p>
      <div class="profile-stat-grid"><div class="profile-stat"><strong>${originals.length}</strong><span>Total posts</span></div><div class="profile-stat"><strong>${reposts.length}</strong><span>Reposts</span></div><div class="profile-stat"><strong>${statHours(m.active_seconds||0)}h</strong><span>Hours online*</span></div></div>
      <div class="bio-count" style="text-align:left;margin-top:9px">*Approximate active time. Hidden tabs are paused; demo figures are not real activity.</div>
      <div class="profile-tabs"><button class="profile-tab ${profileTab==='posted'?'active':''}" data-profile-tab="posted">▤ Posted</button><button class="profile-tab ${profileTab==='reposted'?'active':''}" data-profile-tab="reposted">↻ Reposted</button></div>
      <div class="feed-list">${chosen.length?chosen.map(renderPost).join(''):`<div class="empty-state"><b>${profileTab==='posted'?'No posts yet.':'Nothing reposted yet.'}</b>${own?'Your next iconic moment belongs here.':'Check back when this member makes internet history.'}</div>`}</div></section>`;
    if(own)$('editProfileButton').addEventListener('click',()=>openEditProfile(m)); else $('openMemberChat').addEventListener('click',()=>openChat(m.id));
  }

  function openEditProfile(m) {
    showModal('Edit your profile',`<form id="profileForm" class="edit-form"><label>Display name<input id="editDisplayName" maxlength="40" value="${escapeHtml(m.display_name)}" required></label><label>Username<input id="editUsername" maxlength="24" value="${escapeHtml(m.username)}" required></label><label>Bio<textarea id="editBio" maxlength="167" placeholder="Your tiny corner of the internet…">${escapeHtml(m.bio||'')}</textarea></label><div class="bio-count"><span id="bioCount">${(m.bio||'').length}</span> / 167 characters</div><label class="file-drop">＋ Change profile picture<input id="avatarFile" type="file" accept="image/*"></label><div id="avatarFileName" class="bio-count"></div>${cropEditorMarkup('avatar')}<div class="modal-actions"><button type="button" class="button button-quiet" data-close-modal>Cancel</button><button type="submit" class="button button-primary">SAVE PROFILE</button></div></form>`);
    $('editBio').addEventListener('input',()=>{$('bioCount').textContent=$('editBio').value.length;});
    $('avatarFile').addEventListener('change',e=>{const file=e.target.files[0];$('avatarFileName').textContent=file?.name||'';if(file)setupCropEditor(file,'avatar');else hideCropEditor();});
    $('profileForm').addEventListener('submit',async e=>{
      e.preventDefault();
      const updates={display_name:$('editDisplayName').value.trim(),username:$('editUsername').value.trim().replace(/^@/,''),bio:$('editBio').value.trim()};
      if(updates.bio.length>167){toast('Bio must be 167 characters or fewer.');return;}
      const file=$('avatarFile').files[0];
      if(file){try{const cropped=await createCroppedImageBlob();const stored=await storePhoto(cropped||file);updates.avatar_key=stored.key;updates.avatar_url=stored.url;}catch(err){toast(err.message);return;}}
      Object.assign(m,updates);Object.assign(currentMember,updates);
      saveLocalState();closeModal();showApp();setView('profile','Profile');toast('Profile updated. Looking official.');
    });
  }

  function renderGallery() {
    const bundled=(Array.isArray(window.SEXYSIX_MEMORY_PHOTOS)?window.SEXYSIX_MEMORY_PHOTOS:[]).map((p,i)=>({url:p.src,caption:p.caption||`MEMORY ${String(i+1).padStart(2,'0')}`}));
    const allPhotos=[...bundled,...galleryPhotos.map(p=>({url:p.url,caption:p.caption||'A SIX MEMORY'}))];
    const tiles=allPhotos.map((p,i)=>`<button class="gallery-tile" data-gallery-photo="${escapeHtml(p.url)}" aria-label="Open memory ${i+1}"><img src="${escapeHtml(p.url)}" alt="Shared memory ${i+1}" loading="eager" decoding="async"><small>${escapeHtml(p.caption)}</small></button>`).join('');
    $('viewRoot').innerHTML=`<div class="eyebrow">THE SIX PHOTO ARCHIVE</div><h1 class="page-title">Memory wall.</h1><div class="section-top"><div><h2 class="section-heading">${allPhotos.length} photos</h2></div><button class="button button-primary" id="uploadGalleryButton">＋ Add photos</button></div><div class="gallery-grid">${tiles||'<div class="empty-state">No photos yet.</div>'}</div>`;
    $('viewRoot').querySelectorAll('.gallery-tile img').forEach(img=>{
      img.addEventListener('error',()=>{
        const tile=img.closest('.gallery-tile');
        img.remove();
        if(tile){tile.classList.add('gallery-image-error');const fallback=document.createElement('span');fallback.className='gallery-fallback';fallback.textContent='Photo unavailable';tile.appendChild(fallback);}
      },{once:true});
    });
    $('uploadGalleryButton').addEventListener('click',openGalleryUpload);
  }

  function openGalleryUpload() {
    showModal('Add to the memory wall',`<form id="galleryForm" class="edit-form"><label class="file-drop">＋ Choose photos<input id="galleryFiles" type="file" accept="image/*" multiple></label><div id="galleryFilesName" class="bio-count"></div><label>Caption (optional)<input id="galleryCaption" maxlength="100" placeholder="The lore behind this photo…"></label><div class="bio-count">This is a public page. Upload only photos every identifiable person has agreed to share publicly.</div><div class="modal-actions"><button type="button" class="button button-quiet" data-close-modal>Cancel</button><button type="submit" class="button button-primary">ADD TO WALL</button></div></form>`);
    $('galleryFiles').addEventListener('change',e=>{$('galleryFilesName').textContent=`${e.target.files.length} photo(s) selected`;});
    $('galleryForm').addEventListener('submit',async e=>{e.preventDefault();const files=[...$('galleryFiles').files];if(!files.length){toast('Choose at least one photo.');return;}for(const file of files){try{const stored=await storePhoto(file);galleryPhotos.push({image_key:stored.key,url:stored.url,caption:$('galleryCaption').value.trim()});}catch(err){toast(err.message);}}saveLocalState();closeModal();renderGallery();toast(`${files.length} photo(s) added to the wall.`);});
  }

  function renderBroCode() {
    const entries=broCodeEntries.slice().sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
    $('viewRoot').innerHTML=`
      <div class="eyebrow">THE UNOFFICIAL RULEBOOK</div>
      <h1 class="page-title">The Bro Code</h1>
      <section class="brocode-compose-card">
        <form id="broCodeForm" class="edit-form">
          <label for="broCodeWord">CODE<input id="broCodeWord" maxlength="40" placeholder="Enter A Code Word" required></label>
          <label for="broCodeFunction">Function<textarea id="broCodeFunction" maxlength="600" placeholder="Where, how and when should this code be used?" required></textarea></label>
          <div class="brocode-form-footer"><span class="bio-count">Add A Code And Explain Its Use.</span><button class="button button-primary" type="submit">ADD TO THE CODE ↗</button></div>
        </form>
      </section>
      <div class="brocode-list">${entries.length?entries.map(item=>`<article class="brocode-entry"><div class="brocode-entry-head"><span class="brocode-entry-label">CODE</span><button class="brocode-delete" type="button" data-delete-brocode="${escapeHtml(item.id)}" aria-label="Delete code">×</button></div><h2>${escapeHtml(item.code)}</h2><div class="brocode-function-label">FUNCTION</div><p>${escapeHtml(item.function)}</p></article>`).join(''):'<div class="empty-state"><b>No Bro Code entries yet.</b>Add The First One Above.</div>'}</div>`;
    $('broCodeForm').addEventListener('submit',e=>{
      e.preventDefault();
      const code=$('broCodeWord').value.trim();
      const fn=$('broCodeFunction').value.trim();
      if(!code||!fn){toast('Enter Both The Code And Its Function.');return;}
      broCodeEntries.unshift({id:'bc-'+Date.now(),code,function:fn,created_at:new Date().toISOString(),created_by:currentMember.id});
      saveLocalState();
      renderBroCode();
      toast('Added To The Bro Code.');
    });
  }

  function renderSnakeGame() {
    stopSnakeLoop();
    $('viewRoot').innerHTML=`<section class="snake-page"><div class="snake-heading-row"><div><div class="eyebrow">ARCADE</div><h1 class="page-title">Snake.</h1><p class="page-subtitle">Eat, grow, and try not to run into yourself.</p></div><div class="snake-score-card"><span>SCORE</span><b id="snakeScore">0</b></div></div><div class="snake-game-card"><canvas id="snakeCanvas" width="420" height="300" aria-label="Snake game board"></canvas><div class="snake-game-overlay" id="snakeOverlay"><b>Ready?</b><span>Use arrow keys or WASD.</span></div></div><div class="snake-controls-row"><button class="button button-primary" id="snakeStart">START GAME</button><button class="button button-secondary" id="snakePause" disabled>PAUSE</button><button class="button button-quiet" id="snakeRestart">RESTART</button><div class="snake-best">BEST <b id="snakeBest">0</b></div></div><div class="snake-mobile-controls"><button data-snake-dir="up" aria-label="Up">↑</button><div><button data-snake-dir="left" aria-label="Left">←</button><button data-snake-dir="down" aria-label="Down">↓</button><button data-snake-dir="right" aria-label="Right">→</button></div></div></section>`;
    const canvas=$('snakeCanvas'),ctx=canvas.getContext('2d');
    snakeGameState={canvas,ctx,cols:21,rows:15,cell:20,snake:[{x:6,y:7},{x:5,y:7},{x:4,y:7}],direction:{x:1,y:0},nextDirection:{x:1,y:0},food:{x:14,y:7},score:0,running:false,over:false};
    $('snakeBest').textContent=String(getSnakeBest());
    drawSnakeGame();
    $('snakeStart').addEventListener('click',startSnakeLoop);
    $('snakePause').addEventListener('click',()=>{if(!snakeGameState)return;if(snakeGameState.running){stopSnakeLoop();$('snakePause').textContent='RESUME';}else startSnakeLoop();});
    $('snakeRestart').addEventListener('click',resetSnakeGame);
    document.querySelectorAll('[data-snake-dir]').forEach(button=>button.addEventListener('click',()=>setSnakeDirection(button.dataset.snakeDir)));
  }
  function getSnakeBest(){try{return Number(localStorage.getItem('sexysix-snake-best')||0);}catch{return 0;}}
  function setSnakeBest(value){try{localStorage.setItem('sexysix-snake-best',String(value));}catch{}}
  function drawSnakeGame(){
    const g=snakeGameState;if(!g)return;const {ctx,cols,rows,cell}=g;
    ctx.clearRect(0,0,g.canvas.width,g.canvas.height);ctx.fillStyle='#1A1A2E';ctx.fillRect(0,0,g.canvas.width,g.canvas.height);
    ctx.strokeStyle='rgba(249,249,249,.055)';ctx.lineWidth=1;
    for(let x=0;x<=cols;x++){ctx.beginPath();ctx.moveTo(x*cell,0);ctx.lineTo(x*cell,rows*cell);ctx.stroke();}
    for(let y=0;y<=rows;y++){ctx.beginPath();ctx.moveTo(0,y*cell);ctx.lineTo(cols*cell,y*cell);ctx.stroke();}
    ctx.fillStyle='#E94560';ctx.beginPath();ctx.roundRect(g.food.x*cell+4,g.food.y*cell+4,cell-8,cell-8,6);ctx.fill();
    g.snake.forEach((part,i)=>{ctx.fillStyle=i===0?'#F9F9F9':'#0F3460';ctx.strokeStyle=i===0?'#E94560':'rgba(249,249,249,.55)';ctx.lineWidth=i===0?2:1;ctx.beginPath();ctx.roundRect(part.x*cell+1.5,part.y*cell+1.5,cell-3,cell-3,5);ctx.fill();ctx.stroke();});
    $('snakeScore').textContent=String(g.score);
  }
  function setSnakeDirection(direction){
    const g=snakeGameState;if(!g)return;const dirs={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};const next=dirs[direction];if(!next)return;
    if(next.x===-g.direction.x&&next.y===-g.direction.y)return;g.nextDirection=next;
  }
  function placeSnakeFood(g){let candidate;do{candidate={x:Math.floor(Math.random()*g.cols),y:Math.floor(Math.random()*g.rows)};}while(g.snake.some(p=>p.x===candidate.x&&p.y===candidate.y));g.food=candidate;}
  function snakeTick(){
    const g=snakeGameState;if(!g||!g.running)return;g.direction=g.nextDirection;const head={x:g.snake[0].x+g.direction.x,y:g.snake[0].y+g.direction.y};
    const ate=head.x===g.food.x&&head.y===g.food.y;const body=ate?g.snake:g.snake.slice(0,-1);
    if(head.x<0||head.y<0||head.x>=g.cols||head.y>=g.rows||body.some(p=>p.x===head.x&&p.y===head.y)){endSnakeGame();return;}
    g.snake.unshift(head);if(ate){g.score+=10;placeSnakeFood(g);if(g.score>getSnakeBest()){setSnakeBest(g.score);$('snakeBest').textContent=String(g.score);}}else g.snake.pop();drawSnakeGame();
  }
  function startSnakeLoop(){const g=snakeGameState;if(!g||g.running)return;if(g.over)resetSnakeGame();g.running=true;$('snakeOverlay')?.classList.add('hidden');$('snakeStart').disabled=true;$('snakePause').disabled=false;$('snakePause').textContent='PAUSE';snakeInterval=window.setInterval(snakeTick,115);}
  function stopSnakeLoop(){if(snakeInterval){clearInterval(snakeInterval);snakeInterval=null;}if(snakeGameState)snakeGameState.running=false;}
  function endSnakeGame(){const g=snakeGameState;if(!g)return;stopSnakeLoop();g.over=true;$('snakeOverlay').innerHTML=`<b>Game Over</b><span>You scored ${g.score}. Press Restart to go again.</span>`;$('snakeOverlay').classList.remove('hidden');$('snakeStart').disabled=false;$('snakeStart').textContent='PLAY AGAIN';$('snakePause').disabled=true;}
  function resetSnakeGame(){const g=snakeGameState;if(!g)return;stopSnakeLoop();g.snake=[{x:6,y:7},{x:5,y:7},{x:4,y:7}];g.direction={x:1,y:0};g.nextDirection={x:1,y:0};g.score=0;g.over=false;placeSnakeFood(g);$('snakeOverlay').innerHTML='<b>Ready?</b><span>Use arrow keys or WASD.</span>';$('snakeOverlay').classList.remove('hidden');$('snakeStart').disabled=false;$('snakeStart').textContent='START GAME';$('snakePause').disabled=true;$('snakePause').textContent='PAUSE';drawSnakeGame();}

  function dmConversationKey(a,b){return `dm:${[String(a),String(b)].sort().join(':')}`;}

  function renderChat() {
    markChatNotificationsRead(activeChat);
    const isGroup=activeChat==='group';
    const isNotes=activeChat==='notes';
    const target=isGroup?null:(isNotes?currentMember:getMember(activeChat));
    const contacts=members.filter(m=>String(m.id)!==String(currentMember.id)).map(m=>
      `<button class="chat-list-person ${activeChat===m.id?'active':''}" data-chat="${escapeHtml(m.id)}">${avatar(m)}<span><b>${escapeHtml(m.display_name)}</b><small>Direct Message</small></span></button>`
    ).join('');
    const chatStorageKey=isNotes?`notes:${currentMember.id}`:(isGroup?'group':dmConversationKey(currentMember.id,activeChat));
    if(!isNotes&&!isGroup&&!chatMessages[chatStorageKey]){
      const legacyA=Array.isArray(chatMessages[String(currentMember.id)])?chatMessages[String(currentMember.id)]:[];
      const legacyB=Array.isArray(chatMessages[String(activeChat)])?chatMessages[String(activeChat)]:[];
      if(legacyA.length||legacyB.length){
        const seen=new Set();chatMessages[chatStorageKey]=[...legacyA,...legacyB].filter(m=>{const key=String(m.id||`${m.sender_id}-${m.created_at}-${m.body}`);if(seen.has(key))return false;seen.add(key);return true;}).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
        delete chatMessages[String(currentMember.id)];delete chatMessages[String(activeChat)];
        saveLocalState();
      }
    }
    const msgs=chatMessages[chatStorageKey] || (isGroup?sampleMessages.group:[]);
    const groupNames=members.map(m=>m.display_name).join(' · ');
    $('viewRoot').innerHTML=`<h1 class="page-title">Messages</h1><div class="chat-layout"><aside class="chat-list-panel"><div class="chat-list-title">CHATS</div>
      <button class="chat-list-person ${isNotes?'active':''}" data-chat="notes">${avatar(currentMember)}<span><b>Personal Notes</b><small>Only You</small></span></button>
      ${contacts}
      <button class="chat-list-person ${isGroup?'active':''}" data-chat="group"><div class="group-chat-icon">✳</div><span><b>Group Chat</b><small>Six Members</small></span></button>
      </aside><section class="chat-window"><header class="chat-window-head">${isGroup?'<div class="group-chat-icon">✳</div>':avatar(target)}<div><b>${isGroup?'Group Chat':(isNotes?'Personal Notes':escapeHtml(target.display_name))}</b>${isGroup?`<small class="group-participants">${escapeHtml(groupNames)}</small>`:(isNotes?'<small>Your Private Notes</small>':'<small>Direct Message</small>')}</div></header>
      ${!isNotes?((!firebaseReady || !firebaseNetworkOnline)?`<div class="chat-sync-note"><b>Live messaging is offline.</b> ${escapeHtml(firebaseIssue || (firebaseReady ? 'Waiting for Firebase Realtime Database connection.' : 'Configure Firebase to enable shared chats.'))} <span>DMs and Group Chat will only send when this status is connected.</span><button type="button" id="retryFirebase" class="chat-sync-retry">RETRY CONNECTION</button></div>`:'<div class="chat-sync-ready"><i></i> Live messages connected</div>'):''}
      <div id="chatMessages" class="chat-messages">${msgs.map(renderMessage).join('') || '<div class="empty-state"><b>No messages yet.</b> Say something.</div>'}</div>
      <form id="chatForm" class="chat-composer"><button class="chat-tool-button" type="button" id="emojiButton" title="Emoji">☺</button><button class="chat-tool-button" type="button" id="gifButton" title="GIFs">GIF</button><input id="chatInput" class="chat-input" placeholder="${isNotes?'Write A Note To Yourself…':'Write A Message…'}" autocomplete="off"><button class="send-button" type="submit">SEND ↗</button>
      <div id="emojiPanel" class="emoji-panel hidden"><div class="emoji-grid">${EMOJIS.map(em=>`<button class="emoji-choice" type="button" data-emoji="${em}">${em}</button>`).join('')}</div></div>
      <div id="gifPanel" class="gif-panel hidden"><input id="gifSearch" class="search-input" placeholder="Search GIFs…"><div class="gif-results" id="gifResults"></div><div class="gif-attribution">GIF search powered by GIPHY</div></div></form></section></div>`;
    $('chatForm').addEventListener('submit',sendMessage);
    $('retryFirebase')?.addEventListener('click', async () => {
      const button = $('retryFirebase'); button.disabled = true; button.textContent = 'CONNECTING…';
      const connected = await connectFirebase();
      if (connected) { setupRemoteNotificationsListener(); startFirebasePresence(); toast('Live messaging connected.'); }
      else toast(firebaseIssue);
      renderChat();
    });
    $('chatInput').addEventListener('input',e=>{
      const input=e.target,start=input.selectionStart,end=input.selectionEnd;
      const changed=titleCaseWords(input.value);
      if(changed!==input.value){input.value=changed;input.setSelectionRange(start,end);}
    });
    $('emojiButton').addEventListener('click',()=>togglePanel('emojiPanel'));
    $('gifButton').addEventListener('click',()=>togglePanel('gifPanel'));
    $('gifSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchGifs(e.target.value);}});
    const msgArea=$('chatMessages');msgArea.scrollTop=msgArea.scrollHeight;
    if (firebaseReady && !isNotes) setupRemoteChatListener(activeChat);
    else if (isNotes) stopRemoteChatListener();
  }

  function titleCaseWords(value='') {
    return String(value).replace(/(^|[\s.,!?;:\/\-–—])([a-z])/gi,(_,prefix,letter)=>prefix+letter.toLocaleUpperCase());
  }

  function renderMessage(msg) {
    const m=getMember(msg.sender_id);const mine=String(msg.sender_id)===String(currentMember.id);
    const body=msg.body?titleCaseWords(msg.body):'';
    return `<div class="message-row ${mine?'mine':''}">${avatar(m)}<div class="message-bubble">${!mine?`<span class="message-sender">${escapeHtml(m.display_name)}</span>`:''}<div class="message-text">${msg.gif_url?`<img src="${escapeHtml(msg.gif_url)}" alt="GIF">`:escapeHtml(body)}</div><div class="message-time">${escapeHtml(fmtTime(msg.created_at))}</div></div></div>`;
  }

  async function openChat(id) {
    if(String(id)===String(currentMember.id)){profileTarget=currentMember.id;profileTab='posted';setView('profile','Profile');return;}
    activeChat=id;setView('chat',id==='notes'?'Personal Notes':'Messages');
  }


  function setupRealtime(){
    if(!isLive)return;
    if(realtimeChannel){db.removeChannel(realtimeChannel);realtimeChannel=null;}
    realtimeChannel=db.channel('sexysix-messages-'+String(activeChat))
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},async payload=>{
        const row=payload.new||{};const matches=activeChat==='group'?row.is_group===true:row.is_group===false&&((String(row.sender_id)===String(currentMember.id)&&String(row.recipient_id)===String(activeChat))||(String(row.sender_id)===String(activeChat)&&String(row.recipient_id)===String(currentMember.id)));
        if(matches&&currentView==='chat'){await loadMessages();renderChat();}
      }).subscribe();
  }

  async function sendMessage(e) {
    e.preventDefault();
    const text = titleCaseWords($('chatInput').value.trim());
    if (!text && !selectedGif) return;
    const isNotes = activeChat === 'notes';
    if (!isNotes && (!firebaseReady || !firebaseNetworkOnline)) {
      toast(firebaseReady ? 'Message not sent. Waiting for the shared database connection.' : 'Message not sent. Live messaging needs Firebase setup first.');
      const notice = document.querySelector('.chat-sync-note');
      if (notice) notice.classList.add('is-attention');
      return;
    }

    const message = { id: 'local-' + Date.now(), sender_id: currentMember.id, body: text, gif_url: selectedGif, created_at: new Date().toISOString() };
    const storageKey = isNotes ? `notes:${currentMember.id}` : (activeChat === 'group' ? 'group' : dmConversationKey(currentMember.id, activeChat));

    if (isNotes) {
      const list = chatMessages[storageKey] || (chatMessages[storageKey] = []);
      list.push(message);
    } else {
      try {
        const path = remoteConversationPath(activeChat);
        if (!path) throw new Error('Conversation path could not be resolved.');
        const ref = firebaseDb.ref(path).push();
        const remoteMessage = {
          sender_id: currentMember.id,
          sender_name: currentMember.display_name,
          body: text || '',
          gif_url: selectedGif || '',
          created_at: firebase.database.ServerValue.TIMESTAMP,
          client_created_at: message.created_at
        };
        await ref.set(remoteMessage);
        message.id = ref.key;
        message.created_at = message.created_at;
        const list = chatMessages[storageKey] || (chatMessages[storageKey] = []);
        list.push(message);
        sendRemoteNotifications(activeChat, message).then(result => {
          if (result && result.ok === false && !result.skipped) console.warn('Message was sent, but a notification could not be delivered.');
        }).catch(error => console.warn('Message was sent, but notification writing failed:', error));
      } catch (error) {
        console.error('Message send failed:', error);
        firebaseIssue = explainFirebaseError(error);
        if (String(error?.code || '').toLowerCase().includes('permission')) firebaseNetworkOnline = false;
        toast(`Message not sent: ${firebaseIssue}`);
        renderChat();
        return;
      }
    }

    saveLocalState();
    selectedGif = null;
    $('chatInput').value = '';
    $('emojiPanel').classList.add('hidden');
    $('gifPanel').classList.add('hidden');
    renderChat();
    if (!isNotes && firebaseReady) setupRemoteChatListener(activeChat);
  }

  function togglePanel(id){const other=id==='emojiPanel'?'gifPanel':'emojiPanel';$(other).classList.add('hidden');$(id).classList.toggle('hidden');}
  function searchGifs(query){const key=CFG.GIPHY_API_KEY;if(!key||String(key).includes('YOUR_')){toast('Add your GIPHY API key in config.js to enable GIF search.');return;}if(!query.trim())return;fetch(`https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}&limit=12&rating=pg`).then(r=>r.json()).then(data=>{$('gifResults').innerHTML=(data.data||[]).map(g=>`<img src="${escapeHtml(g.images.fixed_width_small.url)}" data-gif-url="${escapeHtml(g.images.fixed_width.url)}" alt="GIF result">`).join('')||'<small class="muted">No results. Try another search.</small>';}).catch(()=>toast('GIF search is unavailable right now.'));}

  async function handleLike(postId) {
    if(isLive){const existing=await db.from('likes').select('id').eq('post_id',postId).eq('user_id',currentMember.id).maybeSingle();if(existing.data){const {error}=await db.from('likes').delete().eq('post_id',postId).eq('user_id',currentMember.id);if(error)toast(error.message);}else{const {error}=await db.from('likes').insert({post_id:postId,user_id:currentMember.id});if(error)toast(error.message);}await loadPosts();}else{const key=`${currentMember.id}:${postId}`;demoLikes.has(key)?demoLikes.delete(key):demoLikes.add(key);}saveLocalState();renderView();
  }
  async function handleRepost(postId) {
    if(isLive){const existing=await db.from('reposts').select('id').eq('post_id',postId).eq('user_id',currentMember.id).maybeSingle();if(existing.data){const {error}=await db.from('reposts').delete().eq('post_id',postId).eq('user_id',currentMember.id);if(error)toast(error.message);}else{const {error}=await db.from('reposts').insert({post_id:postId,user_id:currentMember.id});if(error)toast(error.message);}await loadPosts();}else{const key=`${currentMember.id}:${postId}`;if(demoReposts.has(key)){demoReposts.delete(key);posts=posts.filter(p=>!(p.is_repost&&String(p.reposted_by)===String(currentMember.id)&&String(p.original_id||p.id)===String(postId)));}else{demoReposts.add(key);const original=posts.find(p=>String(p.id)===String(postId));if(original)posts.unshift({...original,id:'rp-'+Date.now(),original_id:original.original_id||original.id,is_repost:true,reposted_by:currentMember.id,created_at:new Date().toISOString()});}}saveLocalState();renderView();toast('Repost updated.');
  }
  async function openComments(postId) {
    let comments=commentsByPost[postId]||[];
    if(isLive){const {data,error}=await db.from('comments').select('id,body,created_at,profiles(display_name)').eq('post_id',postId).order('created_at');if(error){toast(error.message);return;}comments=(data||[]).map(c=>`${c.profiles?.display_name||'Member'}: ${c.body}`);}
    showModal('Comments',`<div id="commentList" class="comment-list">${comments.length?comments.map(c=>`<div class="comment-row" style="padding:9px 0;border-bottom:1px solid var(--line);font-size:11px">${escapeHtml(c)}</div>`).join(''):'<div class="empty-state">No comments yet.</div>'}</div><form id="commentForm" class="edit-form" style="margin-top:14px"><label>Add a comment<input id="commentInput" maxlength="400" placeholder="Keep it iconic…" required></label><div class="modal-actions"><button class="button button-primary" type="submit">COMMENT</button></div></form>`);
    $('commentForm').addEventListener('submit',async e=>{e.preventDefault();const body=$('commentInput').value.trim();if(isLive){const {error}=await db.from('comments').insert({post_id:postId,user_id:currentMember.id,body});if(error){toast(error.message);return;}await loadPosts();}else{(commentsByPost[postId]||(commentsByPost[postId]=[])).push(`${currentMember.display_name}: ${body}`);}saveLocalState();closeModal();renderView();toast('Comment added.');});
  }

  async function uploadImage(file,folder) {
    if(!file||!isLive)return null;
    if(!file.type.startsWith('image/')){toast('Please choose an image file.');return null;}
    if(file.size>12*1024*1024){toast('Please keep images under 12 MB.');return null;}
    const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'');const path=`${folder}/${currentMember.id}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
    const {error}=await db.storage.from('sexysix-private').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});
    if(error){toast('Upload failed: '+error.message);return null;}
    const {data:signData,error:signErr}=await db.storage.from('sexysix-private').createSignedUrl(path,60*60*24*3);
    if(signErr){toast(signErr.message);return null;}return {path,url:signData.signedUrl};
  }

  async function loadProfiles(){
    if(!isLive)return;
    const {data,error}=await db.from('profiles').select('*').order('display_name');if(error){toast('Could not load members: '+error.message);return;}
    const order=['anirudh','rishit','adhita','anisha','maya','dhivi'];
    members=await Promise.all((data||[]).map(async p=>{let avatar_url=null;if(p.avatar_path){const {data:signed}=await db.storage.from('sexysix-private').createSignedUrl(p.avatar_path,60*60*24);avatar_url=signed?.signedUrl||null;}return {...p,avatar_url,initials:initials(p.display_name),colour:p.avatar_colour||'#4b3450'};}));
    members.sort((a,b)=>order.indexOf(a.username)-order.indexOf(b.username));
    if(currentMember){currentMember=getMember(currentMember.id);}
  }
  async function loadPosts(){
    if(!isLive)return;
    const {data,error}=await db.from('posts').select('id,author_id,body,photo_path,created_at,profiles(display_name,username,avatar_path,avatar_colour),likes(count),comments(count),reposts(count)').order('created_at',{ascending:false}).limit(70);
    if(error){toast('Could not load feed: '+error.message);return;}
    basePosts=await Promise.all((data||[]).map(async p=>{let photo_url=null;if(p.photo_path){const {data:signed}=await db.storage.from('sexysix-private').createSignedUrl(p.photo_path,60*60*24);photo_url=signed?.signedUrl||null;}return {...p,photo_url,like_count:p.likes?.[0]?.count||0,comment_count:p.comments?.[0]?.count||0,repost_count:p.reposts?.[0]?.count||0};}));
    const {data:rpData,error:rpErr}=await db.from('reposts').select('id,user_id,created_at,posts(id,author_id,body,photo_path,created_at,likes(count),comments(count),reposts(count))').order('created_at',{ascending:false}).limit(100);
    if(rpErr){console.warn('Could not load reposts:',rpErr.message);}
    const repostRows=await Promise.all((rpData||[]).filter(r=>r.posts).map(async r=>{const p=r.posts;let photo_url=null;if(p.photo_path){const {data:signed}=await db.storage.from('sexysix-private').createSignedUrl(p.photo_path,60*60*24);photo_url=signed?.signedUrl||null;}return {...p,id:'repost-'+r.id,photo_url,is_repost:true,reposted_by:r.user_id,created_at:r.created_at,like_count:p.likes?.[0]?.count||0,comment_count:p.comments?.[0]?.count||0,repost_count:p.reposts?.[0]?.count||0};}));
    posts=[...basePosts,...repostRows].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    const [{data:likes},{data:mineReposts}]=await Promise.all([db.from('likes').select('post_id').eq('user_id',currentMember.id),db.from('reposts').select('post_id').eq('user_id',currentMember.id)]);
    liveLikedIds=new Set((likes||[]).map(x=>String(x.post_id)));liveRepostedIds=new Set((mineReposts||[]).map(x=>String(x.post_id)));
  }
  async function loadGallery(){
    if(!isLive)return;const {data,error}=await db.from('gallery_photos').select('*').order('created_at',{ascending:false});if(error){toast(error.message);return;}
    galleryPhotos=await Promise.all((data||[]).map(async p=>{const {data:signed}=await db.storage.from('sexysix-private').createSignedUrl(p.photo_path,60*60*24);return {...p,url:signed?.signedUrl||''};}));
  }
  async function loadMessages(){
    if(!isLive)return;let query=db.from('messages').select('*').order('created_at',{ascending:true}).limit(150);
    if(activeChat==='group')query=query.eq('is_group',true);else query=query.eq('is_group',false).or(`and(sender_id.eq.${currentMember.id},recipient_id.eq.${activeChat}),and(sender_id.eq.${activeChat},recipient_id.eq.${currentMember.id})`);
    const {data,error}=await query;if(error){toast('Could not load messages: '+error.message);return;}chatMessages[activeChat]=data||[];
  }
  function startActivityTicker(){
    if(activeTicker)clearInterval(activeTicker);lastActivityTick=Date.now();
    activeTicker=setInterval(async()=>{if(document.visibilityState!=='visible')return;const elapsed=Math.round((Date.now()-lastActivityTick)/1000);lastActivityTick=Date.now();if(elapsed<1||elapsed>90)return;currentMember.active_seconds=(Number(currentMember.active_seconds)||0)+elapsed;saveLocalState();if(isLive&&elapsed>=45){const {error}=await db.from('profiles').update({active_seconds:currentMember.active_seconds}).eq('id',currentMember.id);if(error)console.warn('Activity time was not saved',error.message);}},60000);
    document.addEventListener('visibilitychange',()=>{lastActivityTick=Date.now();});
  }

  function bindGlobalEvents() {
    document.addEventListener('click', async (event) => {
      const close = event.target.closest('[data-close-modal]');
      if (close || event.target.classList?.contains('modal-backdrop')) { closeModal(); return; }

      const viewButton = event.target.closest('[data-view]');
      if (viewButton) { profileTarget=currentMember.id; setView(viewButton.dataset.view); return; }

      if (event.target.closest('#messagesToggle')) {
        if(window.matchMedia('(max-width: 760px)').matches){activeChat='group';setView('chat','Messages');return;}
        const panel=$('messageDropdown');panel.classList.toggle('collapsed');
        $('messagesToggle').setAttribute('aria-expanded',String(!panel.classList.contains('collapsed')));return;
      }
      if (event.target.closest('#myProfileButton') || event.target.closest('#topbarAvatar')) {
        profileTarget=currentMember.id;profileTab='posted';setView('profile','My profile');return;
      }
      if (event.target.closest('#signOutButton')) { signOut(); return; }
      if (event.target.closest('#notificationsButton')) { openNotifications(); return; }
      const notification=event.target.closest('[data-open-notification]');
      if(notification){const item=messageNotifications.find(n=>String(n.id)===String(notification.dataset.openNotification));if(item){const chatId=item.chat_id;markChatNotificationsRead(chatId);closeModal();activeChat=chatId;setView('chat',chatId==='group'?'Group Chat':'Messages');}return;}

      const dm = event.target.closest('[data-dm]');
      if (dm) { const id=dm.dataset.dm;if(String(id)===String(currentMember.id)){profileTarget=id;profileTab='posted';setView('profile','My profile');}else openChat(id);return; }
      const chat = event.target.closest('[data-chat]');
      if (chat) { activeChat=chat.dataset.chat;if(activeChat===currentMember.id){profileTarget=currentMember.id;setView('profile','My profile');}else setView('chat',activeChat==='notes'?'Personal Notes':'Messages');return; }
      const deleteCode = event.target.closest('[data-delete-brocode]');
      if(deleteCode){broCodeEntries=broCodeEntries.filter(item=>String(item.id)!==String(deleteCode.dataset.deleteBrocode));saveLocalState();renderBroCode();toast('Code Removed.');return;}
      const profile = event.target.closest('[data-profile]');
      if (profile) { profileTarget=profile.dataset.profile;profileTab='posted';setView('profile',getMember(profileTarget).display_name);return; }
      const tab = event.target.closest('[data-profile-tab]');
      if (tab) { profileTab=tab.dataset.profileTab;writeRouteState('push');renderProfile(profileTarget||currentMember.id);return; }
      const like = event.target.closest('[data-like]');
      if (like) { await handleLike(like.dataset.like);return; }
      const comment = event.target.closest('[data-comments]');
      if (comment) { await openComments(comment.dataset.comments);return; }
      const repost = event.target.closest('[data-repost]');
      if (repost) { await handleRepost(repost.dataset.repost);return; }
      const galleryPhoto = event.target.closest('[data-gallery-photo]');
      if (galleryPhoto) { showModal('A six memory',`<img class="lightbox-photo" src="${escapeHtml(galleryPhoto.dataset.galleryPhoto)}" alt="Shared memory"><p class="lightbox-caption">THE SIX · MEMORY WALL</p>`);return; }
      const emoji = event.target.closest('[data-emoji]');
      if (emoji) { const input=$('chatInput');if(input){input.value+=emoji.dataset.emoji;input.focus();}return; }
      const gif = event.target.closest('[data-gif-url]');
      if (gif) { selectedGif=gif.dataset.gifUrl;toast('GIF attached. Add a message or press Send.');return; }
      const postMenu = event.target.closest('[data-post-menu]');
      if (postMenu) { const id=postMenu.dataset.postMenu;const post=posts.find(p=>String(p.id)===String(id));if(post&&String(post.author_id)===String(currentMember.id)&&window.confirm('Delete this post?')){posts=posts.filter(p=>String(p.id)!==String(id));saveLocalState();renderView();toast('Post deleted.');}return; }
    });

    document.addEventListener('keydown', event => {
      if(event.key==='Escape' && $('modalRoot').innerHTML){closeModal();return;}
      if(currentView==='snake' && snakeGameState){const map={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'};const dir=map[event.key];if(dir){event.preventDefault();setSnakeDirection(dir);}}
    });
    window.addEventListener('popstate',()=>{ if(currentMember) applyRouteFromLocation(); });
    window.addEventListener('storage',event=>{if(event.key===PRESENCE_KEY){readPresenceMap();refreshPresenceMarkers();}});
    document.addEventListener('visibilitychange',()=>{if(currentMember)pulsePresence();});
    $('entryForm').addEventListener('submit',async event=>{
      event.preventDefault();
      const name=$('entryName').value;const password=$('entryPassword').value;
      if(!name){$('entryError').textContent='Choose your name first.';return;}
      if(password!==ENTRY_PASSWORD){$('entryError').textContent='That password does not match. Try again.';$('entryPassword').focus();return;}
      currentMember=getMember(name);profileTarget=currentMember.id;profileTab='posted';currentView='home';activeChat='group';
      $('entryError').textContent='';$('entryPassword').value='';
      const connected=await connectFirebase();
      setSessionValue(SESSION_KEY,currentMember.id);
      showApp();
      if(connected){setupRemoteNotificationsListener();toast('Firebase configured — connecting shared messages…');}
      else toast('Live messages are not configured yet.');
      writeRouteState('replace');
    });
    $('togglePassword').addEventListener('click',()=>{
      const input=$('entryPassword');const revealing=input.type==='password';input.type=revealing?'text':'password';$('togglePassword').textContent=revealing?'HIDE':'SHOW';
    });
  }

  async function init() {
    bindGlobalEvents();
    restoreLocalState();
    await hydrateStoredPhotos();
    const sessionId=getSessionValue(SESSION_KEY);
    if(sessionId && seedMembers.some(m=>m.id===sessionId)) {
      currentMember=getMember(sessionId);
      await connectFirebase();
      profileTarget=currentMember.id;showApp();
      if(firebaseReady) setupRemoteNotificationsListener();
      applyRouteFromLocation();if(!window.location.hash)writeRouteState('replace');
    } else {
      showEntry();
    }
  }

  init();
})();
