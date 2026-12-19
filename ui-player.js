// Video controls. They appear the moment a video is clicked and control the Preview copy; after Go live the same bar controls the real output.
(() => {
  const CP = window.CP, $ = CP.$, el = CP.el;
  let ui = null, cur = null, seeking = false, whiteRun = 0, poll = null;
  const liveProg = () => { const p = CP.getProgram(); return p.mode === 'media' && p.kind === 'video' && !p.isLogo ? p : null; };
  const isLiveCur = () => { const p = liveProg(); return !!(p && cur && p.mediaId === cur.id); };
  const pv = () => { const v = $('prev')._mv; return v && v.dataset && v.dataset.url && v.preload === 'auto' ? v : null; };      // the small Preview screen's own muted copy (only when it is really playing)
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const setPressed = (b, v) => { b.setAttribute('aria-pressed', String(v)); b.style.borderColor = v ? 'var(--o2)' : ''; b.style.boxShadow = v ? '0 0 12px rgba(255,157,92,.3)' : ''; };
  const store = (fn) => { const m = cur && CP.mediaItem(cur.id); if (m) { fn(m); presenter.storeSet('media', CP.getMedia()); } };

  // one command, sent to the output when this video is live, otherwise to the Preview copy
  function act(c) {
    if (isLiveCur()) { presenter.outputCmd(Object.assign({ type: 'video' }, c)); return; }
    const v = pv(); if (!v) return;
    if (c.action === 'toggle') { if (v.paused) v.play().catch(() => {}); else v.pause(); }
    else if (c.action === 'play') v.play().catch(() => {}); else if (c.action === 'pause') v.pause();
    else if (c.action === 'seek') v.currentTime = Math.max(0, +c.value || 0);
    else if (c.action === 'restart') { v.currentTime = 0; v.play().catch(() => {}); }
    else if (c.action === 'loop') v.loop = !!c.value; else if (c.action === 'rate') v.playbackRate = +c.value || 1;
  }
  CP.player = { toggle: () => act({ action: 'toggle' }), isLive: () => !!liveProg(), visible: () => !!(ui && ui.root.isConnected), showFor, clear };

  function build(m) {
    const u = { id: m.id }; const root = el('div', 'player'); root.style.cssText = 'grid-column:1/-1;display:flex;flex-direction:column;gap:10px;padding:4px 4px'; u.root = root;
    u.title = el('div'); u.name = el('b', '', m.name || 'Video'); u.where = el('span', 'dim', ''); u.start = el('small', 'dim', ''); u.title.append(u.name, u.where, el('span', '', ' '), u.start);
    u.info = el('div', 'dim', ''); u.info.setAttribute('role', 'status'); u.info.style.lineHeight = '1.4';
    const row1 = el('div', 'row-btns'); row1.style.padding = '0'; row1.style.flexWrap = 'wrap';
    u.play = el('button', 'go', 'Play'); u.play.setAttribute('aria-label', 'Play or pause'); u.play.onclick = () => act({ action: 'toggle' });
    u.restart = el('button', '', 'Restart'); u.restart.onclick = () => act({ action: 'restart' });
    u.loop = el('button', '', 'Loop'); u.loop.onclick = () => { const v = !(u.loop.getAttribute('aria-pressed') === 'true'); act({ action: 'loop', value: v }); setPressed(u.loop, v); store((x) => { x.loop = v; }); };
    u.mute = el('button', '', 'Mute'); u.mute.title = 'Sound only plays on the output screen'; u.mute.onclick = () => { const v = !(u.mute.getAttribute('aria-pressed') === 'true'); if (isLiveCur()) act({ action: 'mute', value: v }); setPressed(u.mute, v); store((x) => { x.muted = v; }); };
    u.time = el('span', 'dim', '0:00 / 0:00'); u.time.style.cssText = 'min-width:84px;white-space:nowrap';
    u.seek = el('input'); u.seek.type = 'range'; u.seek.min = 0; u.seek.max = 1; u.seek.step = 0.1; u.seek.value = 0; u.seek.style.cssText = 'flex:1 1 140px;min-width:120px'; u.seek.setAttribute('aria-label', 'Position in the video');
    u.seek.addEventListener('pointerdown', () => { seeking = true; }); u.seek.addEventListener('pointerup', () => { seeking = false; });
    u.seek.addEventListener('input', () => act({ action: 'seek', value: +u.seek.value }));
    row1.append(u.play, u.restart, u.loop, u.mute, u.time, u.seek);
    const row3 = el('div'); row3.style.cssText = 'display:flex;gap:14px;align-items:center;flex-wrap:wrap;font-size:12.5px';
    u.vol = el('input'); u.vol.type = 'range'; u.vol.min = 0; u.vol.max = 1; u.vol.step = 0.05; u.vol.value = 1; u.vol.style.width = '90px'; u.vol.setAttribute('aria-label', 'Volume'); u.vol.oninput = () => { if (isLiveCur()) act({ action: 'volume', value: +u.vol.value }); };
    const lv = el('label', '', 'Volume'); lv.style.cssText = 'flex-direction:row;align-items:center;gap:6px;color:var(--dim)'; lv.append(u.vol);
    u.rate = el('select'); [0.5, 0.75, 1, 1.25, 1.5, 2].forEach((r) => { const o = el('option', '', r + 'x'); o.value = r; u.rate.append(o); }); u.rate.value = m.rate || 1; u.rate.setAttribute('aria-label', 'Speed'); u.rate.onchange = () => { act({ action: 'rate', value: +u.rate.value }); store((x) => { x.rate = +u.rate.value; }); };
    const ls = el('label', '', 'Speed'); ls.style.cssText = 'flex-direction:row;align-items:center;gap:6px;color:var(--dim)'; ls.append(u.rate);
    u.end = el('select'); [['stay', 'Hold last frame'], ['black', 'Go to black'], ['clear', 'Clear screen']].forEach(([v, n]) => { const o = el('option', '', n); o.value = v; u.end.append(o); }); u.end.value = CP.settings.videoEnd || 'stay'; u.end.setAttribute('aria-label', 'When the video ends'); u.end.onchange = () => { CP.settings.videoEnd = u.end.value; CP.saveSettings(); };
    const le = el('label', '', 'When it ends'); le.style.cssText = 'flex-direction:row;align-items:center;gap:6px;color:var(--dim)'; le.append(u.end);
    row3.append(lv, ls, le);
    const head = el('div'); head.style.cssText = 'display:flex;gap:6px 14px;flex-wrap:wrap;align-items:baseline'; u.info.style.fontSize = '12px'; head.append(u.title, u.info);
    root.append(head, row1, row3); setPressed(u.loop, !!m.loop); setPressed(u.mute, !!m.muted);
    return u;
  }
  function showFor(m) {
    cur = m;
    if (!(ui && ui.root.isConnected && ui.id === m.id)) {
      ui = build(m); const box = $('slides'); box.textContent = ''; box.append(ui.root); box.closest('.pn').classList.add('playing'); $('liveTitle').textContent = 'Video controls'; $('slInfo').textContent = ''; $('notesBar').hidden = true;
      if (!poll) poll = setInterval(tick, 250);
    }
    refresh();
  }
  function clear() { cur = null; ui = null; if (poll) { clearInterval(poll); poll = null; } }
  function refresh() {
    if (!ui || !ui.root.isConnected) return;
    ui.where.textContent = isLiveCur() ? '  playing on the output' : '  selected (preview)';
    if (isLiveCur()) { ui.info.style.color = ''; ui.info.dataset.bad = ''; ui.info.textContent = 'Starting...'; ui.start.textContent = ''; setEnabled(true); } else tick();
  }
  function setEnabled(on) { [ui.play, ui.restart, ui.seek, ui.rate].forEach((x) => { x.disabled = !on; }); }
  // the Preview copy has no events of its own to report, so look at it a few times a second
  function tick() {
    if (!ui || !ui.root.isConnected) { clear(); return; }
    if (isLiveCur()) return;
    const v = pv();
    if (!v) { setEnabled(false); ui.info.style.color = ''; ui.info.textContent = 'This video is not played in the small Preview screen (it is large, or video in the small screens is turned off). Press Go live to play it.'; ui.play.textContent = 'Play'; return; }
    setEnabled(true); show({ paused: v.paused, current: v.currentTime, duration: isFinite(v.duration) ? v.duration : 0, ready: v.readyState, w: v.videoWidth, h: v.videoHeight, loop: v.loop, preview: true });
  }
  function show(st) {
    ui.play.textContent = st.paused ? 'Play' : 'Pause'; ui.time.textContent = fmt(st.current) + ' / ' + fmt(st.duration);
    if (st.duration && +ui.seek.max !== st.duration) ui.seek.max = st.duration; if (!seeking) ui.seek.value = st.current;
    if (st.loop !== undefined && !st.preview) setPressed(ui.loop, !!st.loop); if (st.muted !== undefined && !st.preview) setPressed(ui.mute, !!st.muted);
    ui.info.style.color = ''; ui.info.dataset.bad = ''; const bad = st.error || st.playError;
    if (bad) { ui.info.style.color = '#ff8a8a'; ui.info.textContent = explain(st); return; }
    if (st.ready !== undefined && st.ready < 3 && !st.ended && !st.paused) { ui.info.textContent = 'Loading the video...'; return; }
    const parts = []; if (st.preview) parts.push('Preview: plays here without sound'); if (st.w) parts.push(st.w + ' \u00d7 ' + st.h);
    if (st.total) parts.push('dropped frames: ' + st.dropped + ' of ' + st.total); ui.info.textContent = parts.join('   ');
    if (st.total > 60 && st.dropped / st.total > 0.05) { ui.info.style.color = '#f5c542'; ui.info.textContent += '   (stuttering: this video is heavy for this computer. A 1080p copy will play smoother.)'; }
  }
  // Plain-language reasons when a video will not play.
  function explain(st) {
    const code = st.error && st.error.code, raw = (st.error && st.error.message) || st.playError || '';
    let why = 'The video stopped with a problem.';
    if (code === 4 || /NotSupported/i.test(st.playError || '')) why = 'This computer cannot play this video. Convert it to MP4 (H.264 video, AAC audio), 1080p, and import it again.';
    else if (code === 3) why = 'The video could not be decoded. It may be too heavy for this computer (for example 4K). Try a 1080p copy.';
    else if (code === 2) why = 'The video file could not be read. Check that the file still exists.';
    else if (/NotAllowed/i.test(st.playError || '')) why = 'The output window blocked the video from starting by itself.';
    return why + (raw ? ' (' + raw + ')' : '');
  }

  // The Live screen here is a picture of the real output, so what you see is what the congregation sees.
  presenter.onFrame((f) => {
    const poster = $('prog').querySelector('img.poster'); if (poster) { poster.src = f.url; poster.hidden = false; }
    whiteRun = f.lum >= 96 ? whiteRun + 1 : 0;
    if (ui && isLiveCur() && whiteRun >= 6 && !ui.info.dataset.bad) { ui.info.style.color = '#f5c542'; ui.info.textContent += '   The output picture has been plain white for a few seconds. Either the video is white at this point, or this computer cannot show it. Try the 1080p copy, or turn on software video decoding in Settings.'; ui.info.dataset.bad = '1'; }
  });
  CP.on('program', () => {
    const p = liveProg();
    if (p) {
      const m = CP.mediaItem(p.mediaId) || { id: p.mediaId, name: p.name, loop: p.loop, muted: p.muted, rate: p.rate };
      if (!(ui && ui.root.isConnected && ui.id === m.id)) showFor(m); else { cur = m; refresh(); }
      whiteRun = 0; presenter.framesOn(!(CP.settings.miniVideo !== false && !(p.w > 1920)));
    } else {
      presenter.framesOn(false);
      if (ui && ui.root.isConnected) { if (CP.selectedMediaId() && cur && CP.selectedMediaId() === cur.id) refresh(); else { clear(); CP.renderSlides(); } }
    }
  });
  // Keep the small Live screen's own muted copy in step with the real output.
  function syncMini(st) {
    const v = $('prog')._mv; if (!v || !v.dataset.url) return;
    if (st.paused && !v.paused) v.pause(); else if (!st.paused && v.paused) v.play().catch(() => {});
    if (st.current != null && Math.abs(v.currentTime - st.current) > 0.4) v.currentTime = st.current;
    if (st.rate) v.playbackRate = st.rate; if (st.loop !== undefined) v.loop = !!st.loop;
  }
  presenter.onMediaStatus((st) => {
    syncMini(st);
    if (st.ended && !st.loop) { const a = CP.settings.videoEnd || 'stay'; if (a === 'black') CP.black(); else if (a === 'clear') CP.clear(); }
    if (!ui || !ui.root.isConnected || !isLiveCur()) return;
    if (st.startMs != null) ui.start.textContent = 'started in ' + st.startMs + ' ms';
    show(st);
  });
  addEventListener('keydown', (e) => {
    if (e.key !== ' ' || !CP.player.visible() || CP.modalOpen()) return; const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.tagName === 'BUTTON')) return;
    e.preventDefault(); CP.player.toggle();
  });
})();
