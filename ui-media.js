// Media: images, videos and countdown timers, kept in folders you can search.
(() => {
  const CP = window.CP, $ = CP.$, el = CP.el;
  let items = [], folders = [], curId = null, view = 'all', query = '';
  const byId = (id) => items.find((m) => m.id === id);
  const save = () => presenter.storeSet('media', items), saveFolders = () => presenter.storeSet('mediaFolders', folders);
  CP.mediaItem = (id) => byId(id); CP.selectedMediaId = () => (CP.ctx === 'media' ? curId : null);
  CP.mediaChanged = () => { save(); render(); };
  const isLive = (id) => { const p = CP.getProgram(); return (p.mode === 'media' || p.mode === 'countdown') && p.mediaId === id; };
  const THEME_KEYS = ['bible', 'song', 'announce', 'countdown'], PLAIN = { type: 'gradient', from: '#14307a', to: '#0a1a4a' };

  function stateFor(m) {
    if (m.kind === 'countdown') return CP.countdown.stateFor(m);
    return { mode: 'media', kind: m.kind, mediaId: m.id, url: m.url, fit: m.fit || 'auto', w: m.w || 0, h: m.h || 0, loop: !!m.loop, muted: !!m.muted, rate: m.rate || 1, name: m.name };
  }
  // the picture or video that the Logo button (F4) shows
  CP.logoState = (m) => Object.assign(stateFor(m), { mediaId: null, isLogo: true, loop: true, muted: true, name: 'Logo' });
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  function metaOf(m) {
    if (m.kind === 'countdown') return 'countdown \u00b7 ' + (m.until ? 'until ' + m.until : mmss(m.seconds || 300));
    return m.kind + (m.w ? ' \u00b7 ' + m.w + '\u00d7' + m.h + (m.w >= 3000 ? ' (4K)' : '') : '');
  }

  // ----- folders and search -----
  const isFolder = (v) => !['all', 'image', 'video', 'countdown'].includes(v);
  const inView = (m, v) => (v === 'all' ? true : isFolder(v) ? m.folder === v : m.kind === v);
  const visible = (m) => (query ? m.name.toLowerCase().includes(query) : inView(m, view));
  function renderChips() {
    const box = $('mediaFolders'); box.textContent = '';
    const add = (id, label, n) => {
      const b = el('button', 'f' + (view === id && !query ? ' on' : '')); b.type = 'button'; b.dataset.view = id; b.append(document.createTextNode(label));
      if (n != null) b.append(el('small', '', String(n)));
      b.onclick = () => { $('mediaSearch').value = ''; query = ''; view = id; render(); }; box.append(b); return b;
    };
    add('all', 'All', items.length); add('image', 'Images', items.filter((m) => m.kind === 'image').length); add('video', 'Videos', items.filter((m) => m.kind === 'video').length); add('countdown', 'Countdowns', items.filter((m) => m.kind === 'countdown').length);
    folders.forEach((f) => {
      const b = add(f.id, f.name, items.filter((m) => m.folder === f.id).length); b.title = 'Right-click to rename or delete this folder';
      b.addEventListener('contextmenu', (e) => { e.preventDefault(); CP.contextMenu(e.clientX, e.clientY, [{ label: 'Rename folder\u2026', onClick: () => CP.ask('Rename folder', 'Name', f.name, (v) => { v = v.trim(); if (!v) return false; f.name = v; saveFolders(); render(); }, 'Rename') }, { label: 'Delete folder (the files stay)', onClick: () => deleteFolder(f) }]); });
      b.addEventListener('dragover', (e) => { e.preventDefault(); b.classList.add('drop'); }); b.addEventListener('dragleave', () => b.classList.remove('drop'));
      b.addEventListener('drop', (e) => { e.preventDefault(); b.classList.remove('drop'); const m = byId(e.dataTransfer.getData('text/plain')); if (m) moveTo(m, f.id); });
    });
    const nf = el('button', 'f add', '+ New folder'); nf.type = 'button'; nf.onclick = () => newFolder(); box.append(nf);
  }
  function newFolder(thenMove) {
    CP.ask('New folder', 'Folder name', '', (v) => {
      v = v.trim(); if (!v) return false; if (folders.some((f) => f.name.toLowerCase() === v.toLowerCase())) { CP.toast('A folder with that name already exists.'); return false; }
      const f = { id: CP.uid('f'), name: v }; folders.push(f); saveFolders(); if (thenMove) { thenMove.folder = f.id; save(); } query = ''; $('mediaSearch').value = ''; view = f.id; render();
    }, 'Create');
  }
  function deleteFolder(f) {
    CP.confirm('Delete folder', 'Delete the folder "' + f.name + '"? The pictures and videos in it are kept.', () => { items.forEach((m) => { if (m.folder === f.id) delete m.folder; }); folders = folders.filter((x) => x.id !== f.id); if (view === f.id) view = 'all'; save(); saveFolders(); render(); }, 'Delete');
  }
  function moveTo(m, id) { if (id) m.folder = id; else delete m.folder; save(); render(); const f = folders.find((x) => x.id === id); CP.toast(f ? 'Moved to ' + f.name + '.' : 'Taken out of its folder.'); }
  $('mediaSearch').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); render(); });
  $('mediaSearch').addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.value) { e.stopPropagation(); e.target.value = ''; query = ''; render(); } });

  // ----- backgrounds and logo -----
  const BG_TARGETS = [['Bible slides', ['bible']], ['Song slides', ['song']], ['Announcements', ['announce']], ['Countdown', ['countdown']], ['Everything', THEME_KEYS]];
  const usedBy = (m, k) => { const t = CP.settings.themes[k]; return !!(t && t.bg && t.bg.type === 'media' && t.bg.id === m.id); };
  const ensureTheme = (k) => { if (!CP.settings.themes[k]) CP.settings.themes[k] = JSON.parse(JSON.stringify(CP.settings.themes.announce)); return CP.settings.themes[k]; };
  function setBackground(m, keys) { keys.forEach((k) => { ensureTheme(k).bg = { type: 'media', id: m.id }; }); CP.saveSettings(); CP.emit('themes'); render(); CP.toast('Background set.'); }
  function clearBackground(m) { THEME_KEYS.forEach((k) => { if (usedBy(m, k)) CP.settings.themes[k].bg = Object.assign({}, PLAIN); }); CP.saveSettings(); CP.emit('themes'); render(); CP.toast('That background was removed.'); }
  const bgItems = (m) => BG_TARGETS.map(([lab, keys]) => ({ label: lab, checked: keys.every((k) => usedBy(m, k)), onClick: () => setBackground(m, keys) }))
    .concat(THEME_KEYS.some((k) => usedBy(m, k)) ? [{ sep: true }, { label: 'Stop using it as a background', onClick: () => clearBackground(m) }] : []);
  const isLogo = (m) => !!(CP.settings.logo && CP.settings.logo.id === m.id);
  function toggleLogo(m) { if (isLogo(m)) { CP.settings.logo = null; CP.toast('The Logo button shows the text again.'); } else { CP.settings.logo = { id: m.id }; CP.toast('Done. The Logo button (F4) now shows this.'); } CP.saveSettings(); render(); }

  // ----- tiles -----
  function render() {
    renderChips();
    const g = $('mediaGrid'); g.textContent = '';
    const shown = items.filter(visible);
    if (!shown.length) { g.append(el('div', 'empty', !items.length ? 'No media yet. Import images or videos, or make a countdown.' : query ? 'Nothing is called "' + query + '". Press Esc to clear the search.' : isFolder(view) ? 'This folder is empty. Drag a tile onto its name above, or right-click a tile and choose Move to folder.' : 'Nothing here yet.')); mark(); return; }
    shown.forEach((m) => {
      const b = el('button', 'mt'); b.dataset.id = m.id; b.draggable = true; const th = el('div', 'th'), meta = el('small', 'meta', metaOf(m));
      const upd = (w, h) => { if (w && !m.w) { m.w = w; m.h = h; save(); } meta.textContent = metaOf(m); };
      if (m.kind === 'image') { const i = el('img'); i.src = m.url; i.alt = ''; th.append(i); i.addEventListener('load', () => upd(i.naturalWidth, i.naturalHeight)); }
      else if (m.kind === 'video') { const v = el('video'); v.src = m.url + '#t=0.5'; v.muted = true; v.preload = 'metadata'; th.append(v); v.addEventListener('loadedmetadata', () => upd(v.videoWidth, v.videoHeight)); }
      else th.textContent = '\u23f1 ' + (m.until ? m.until : Math.round((m.seconds || 300) / 60) + ' min');
      const nm = el('b', 'nm', m.name); nm.title = m.name; b.append(th, nm, meta);
      if (m.kind !== 'countdown') {
        const q = el('span', 'qb', '\u2605'); q.setAttribute('role', 'button'); q.tabIndex = 0; q.title = 'Use as a background'; q.setAttribute('aria-label', 'Use ' + m.name + ' as a background');
        const open = (e) => { e.preventDefault(); e.stopPropagation(); const r = q.getBoundingClientRect(); select(m.id); CP.contextMenu(r.left, r.bottom + 4, bgItems(m)); };
        q.addEventListener('click', open); q.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); }); th.append(q);
      }
      const tags = []; if (THEME_KEYS.some((k) => usedBy(m, k))) tags.push('bg'); if (isLogo(m)) tags.push('logo');
      if (tags.length) { const t = el('span', 'tg', tags.join(' + ')); th.append(t); }
      b.onclick = () => select(m.id); b.ondblclick = () => { select(m.id); live(); };
      b.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', m.id); e.dataTransfer.effectAllowed = 'move'; });
      g.append(b);
    });
    mark();
  }
  function mark() { [...$('mediaGrid').children].forEach((b) => { if (!b.dataset.id) return; b.classList.toggle('sel', CP.ctx === 'media' && b.dataset.id === curId); b.classList.toggle('live', isLive(b.dataset.id)); }); if (CP.markQueue) CP.markQueue(); }
  function select(id) {
    const m = byId(id); if (!m) return; curId = id; CP.ctx = 'media'; if (m.kind === 'video') presenter.outputCmd({ type: 'prepare', url: m.url });      // load it in the output now so Go live starts at once
    CP.slides = { title: m.name, items: [], isSel: () => false, isLive: () => false }; CP.renderSlides(); CP.setPreview(stateFor(m));
    if (m.kind === 'video') CP.player.showFor(m); else CP.player.clear(); if (m.kind === 'countdown') CP.countdown.showFor(m); else CP.countdown.clear();
    mark(); CP.saveSoon();
  }
  function live() { const m = byId(curId); if (!m) return; if (m.kind === 'countdown') CP.countdown.goLive(m); else CP.setProgram(stateFor(m)); }
  CP.on('program', mark); CP.on('themes', () => render());
  CP.types.media = {
    label: (it) => (byId(it.id) || { name: '(deleted media)' }).name, tag: (it) => (byId(it.id) || {}).kind || 'media', sub: () => '',
    isSel: (it) => CP.ctx === 'media' && curId === it.id, isLive: (it) => isLive(it.id),
    open: (it, lv) => { select(it.id); if (lv) live(); }
  };
  CP.addCurrentMedia = () => { if (curId) CP.addToQueue({ t: 'media', id: curId }); };
  CP.parts.media = { snap: () => ({ id: curId }), restore: (p) => { if (p && p.id && byId(p.id)) curId = p.id; } };

  $('mediaImport').onclick = async () => {
    const got = await presenter.importMedia(); if (!got.length) return;
    got.forEach((m) => { if (isFolder(view) && folders.some((f) => f.id === view)) m.folder = view; items.push(m); });       // into the folder you are looking at
    save(); render(); select(got[got.length - 1].id); CP.toast(got.length + ' file(s) imported.');
  };
  $('mediaLive').onclick = () => { if (!curId) { CP.toast('Select something first.'); return; } live(); };
  $('mediaAdd').onclick = () => { if (!curId) { CP.toast('Select something first.'); return; } CP.addCurrentMedia(); };
  function deleteMedia(m) {
    CP.confirm('Delete media', 'Delete "' + m.name + '"?', () => {
      items = items.filter((x) => x.id !== m.id); if (m.file) presenter.removeMedia(m.file); if (curId === m.id) curId = null;
      THEME_KEYS.forEach((k) => { const t = CP.settings.themes[k]; if (t && t.bg && t.bg.type === 'media' && t.bg.id === m.id) t.bg = Object.assign({}, PLAIN); });
      if (isLogo(m)) CP.settings.logo = null; CP.saveSettings(); save(); render();
    }, 'Delete');
  }
  $('mediaDel').onclick = () => { const m = byId(curId); if (m) deleteMedia(m); };
  $('mediaBg').onclick = () => {
    const m = byId(curId); if (!m || m.kind === 'countdown') { CP.toast('Select an image or video first.'); return; }
    const r = $('mediaBg').getBoundingClientRect(); CP.contextMenu(r.left, r.top - 8 - 36 * (bgItems(m).length + 1), bgItems(m));
  };
  // ----- right-click menu -----
  const FITS = [['auto', 'Automatic (fits the whole picture, fills if it is close to screen shape)'], ['contain', 'Maintain (whole picture, bars if needed)'], ['stretch', 'Stretch (fills the screen, may distort)'], ['cover', 'Zoom (fills the screen, crops the edges)']];
  function refresh(m) { save(); render(); if (curId === m.id) { select(m.id); } if (isLive(m.id) && m.kind === 'image') CP.setProgram(stateFor(m)); }
  function menuFor(m) {
    const live1 = () => { select(m.id); live(); };
    const common = [{ label: 'Go live', onClick: live1 }, { label: 'Add to queue (schedule)', onClick: () => { select(m.id); CP.addCurrentMedia(); } }];
    const folder = { label: 'Move to folder', items: [{ label: 'No folder', checked: !m.folder, onClick: () => moveTo(m, null) }].concat(folders.map((f) => ({ label: f.name, checked: m.folder === f.id, onClick: () => moveTo(m, f.id) })), [{ sep: true }, { label: 'New folder\u2026', onClick: () => newFolder(m) }]) };
    const tail = [{ sep: true }, folder, { label: 'Rename\u2026', onClick: () => CP.ask('Rename', 'Name', m.name, (v) => { m.name = v; refresh(m); }, 'Rename') },
      { label: 'Show in folder', disabled: !m.file, onClick: () => presenter.revealFile(m.file) }, { label: 'Delete', onClick: () => deleteMedia(m) }, { sep: true }, { label: 'Add images and videos\u2026', onClick: () => $('mediaImport').click() }];
    if (m.kind === 'countdown') return common.concat(tail);
    const bg = { label: 'Set as background', items: bgItems(m) };
    const logo = { label: isLogo(m) ? 'Stop using as the logo screen' : 'Use as the logo screen', onClick: () => toggleLogo(m) };
    const fit = { label: 'Aspect ratio', items: FITS.map(([v, lab]) => ({ label: lab, checked: (m.fit || 'auto') === v, onClick: () => { m.fit = v; refresh(m); } })) };
    const vid = m.kind === 'video' ? [{ label: 'Loop', checked: !!m.loop, onClick: () => { m.loop = !m.loop; save(); if (isLive(m.id)) presenter.outputCmd({ type: 'video', action: 'loop', value: m.loop }); } },
      { label: 'Mute', checked: !!m.muted, onClick: () => { m.muted = !m.muted; save(); if (isLive(m.id)) presenter.outputCmd({ type: 'video', action: 'mute', value: m.muted }); } },
      { label: 'Speed', items: [0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => ({ label: r + 'x', checked: (m.rate || 1) === r, onClick: () => { m.rate = r; save(); if (isLive(m.id)) presenter.outputCmd({ type: 'video', action: 'rate', value: r }); } })) }] : [];
    return common.concat([{ sep: true }, bg, logo, fit], vid, tail);
  }
  $('mediaGrid').addEventListener('contextmenu', (e) => {
    e.preventDefault(); const tile = e.target.closest('.mt'), m = tile && byId(tile.dataset.id);
    if (m) { select(m.id); CP.contextMenu(e.clientX, e.clientY, menuFor(m)); }
    else CP.contextMenu(e.clientX, e.clientY, [{ label: 'Add images and videos\u2026', onClick: () => $('mediaImport').click() }, { label: 'New countdown\u2026', onClick: () => $('mediaCount').click() }, { label: 'New folder\u2026', onClick: () => newFolder() }]);
  });
  $('mediaCount').onclick = () => {
    const name = el('input'); name.type = 'text'; name.value = 'Service starts in'; const lab = el('label', '', 'Message above the clock'); lab.append(name);
    const mode = el('select'); [['dur', 'Count down a number of minutes'], ['until', 'Count down to a time of day']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; mode.append(o); });
    const mins = el('input'); mins.type = 'number'; mins.min = 1; mins.max = 180; mins.value = 5; const l2 = el('label', '', 'Minutes'); l2.append(mins);
    const tm = el('input'); tm.type = 'text'; tm.value = '09:00'; tm.placeholder = 'HH:MM (24 hour)'; const l3 = el('label', '', 'Time of day (24 hour, like 09:00)'); l3.append(tm); l3.hidden = true;
    mode.onchange = () => { l2.hidden = mode.value !== 'dur'; l3.hidden = mode.value !== 'until'; };
    const body = el('div'); body.style.cssText = 'display:flex;flex-direction:column;gap:10px'; const l0 = el('label', '', 'How it counts'); l0.append(mode); body.append(lab, l0, l2, l3);
    CP.modal({ title: 'New countdown', body, buttons: [{ label: 'Cancel' }, { label: 'Create', cls: 'go', onClick: () => {
      const m = { id: CP.uid('c'), kind: 'countdown', label: name.value.trim() };
      if (mode.value === 'dur') { m.seconds = Math.max(1, Math.round(+mins.value || 5)) * 60; m.name = 'Countdown ' + Math.round(m.seconds / 60) + ' min'; }
      else { if (!/^\d{1,2}:\d{2}$/.test(tm.value.trim())) { CP.toast('Type the time like 09:00'); return false; } m.until = tm.value.trim().padStart(5, '0'); m.name = 'Countdown to ' + m.until; }
      if (isFolder(view) && folders.some((f) => f.id === view)) m.folder = view;
      items.push(m); save(); render(); select(m.id); } }] });
  };
  CP.onInit(async () => { items = (await presenter.storeGet('media', [])) || []; folders = (await presenter.storeGet('mediaFolders', [])) || []; render(); });
  CP.getMedia = () => items; CP.getFolders = () => folders;
})();
