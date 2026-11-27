// Video controls: when a video is live they replace the slide strip in the bottom-left panel.
(() => {
  const CP = window.CP, $ = CP.$, el = CP.el;
  let box = null, ui = null, seeking = false;
  const live = () => { const p = CP.getProgram(); return p.mode === 'media' && p.kind === 'video'; };
  const cmd = (c) => presenter.outputCmd(Object.assign({ type: 'video' }, c));
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  CP.player = { toggle: () => cmd({ action: 'toggle' }), isLive: live };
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
  const setPressed = (b, v) => { b.setAttribute('aria-pressed', String(v)); b.style.borderColor = v ? 'var(--accent)' : ''; b.style.boxShadow = v ? '0 0 12px rgba(255,106,43,.3)' : ''; };

  function build() {
    const p = CP.getProgram(); ui = {};
    const root = el('div', 'player'); root.style.cssText = 'grid-column:1/-1;display:flex;flex-direction:column;gap:12px;padding:6px 4px';
    const title = el('div', '', ''); title.append(el('b', '', p.name || 'Video'), el('span', 'dim', '  playing on the output')); ui.start = el('small', 'dim', ''); title.append(el('span', '', ' '), ui.start);
    const row1 = el('div', 'row-btns'); row1.style.padding = '0';
    ui.play = el('button', 'go', 'Pause'); ui.play.setAttribute('aria-label', 'Play or pause'); ui.play.onclick = () => cmd({ action: 'toggle' });
    const restart = el('button', '', 'Restart'); restart.onclick = () => cmd({ action: 'restart' });
    ui.loop = el('button', '', 'Loop'); ui.loop.onclick = () => { const v = !(ui.loop.getAttribute('aria-pressed') === 'true'); cmd({ action: 'loop', value: v }); setPressed(ui.loop, v); const m = CP.mediaItem && CP.mediaItem(p.mediaId); if (m) { m.loop = v; presenter.storeSet('media', CP.getMedia()); } };
    ui.mute = el('button', '', 'Mute'); ui.mute.onclick = () => { const v = !(ui.mute.getAttribute('aria-pressed') === 'true'); cmd({ action: 'mute', value: v }); setPressed(ui.mute, v); };
    row1.append(ui.play, restart, ui.loop, ui.mute);
    const row2 = el('div'); row2.style.cssText = 'display:flex;gap:12px;align-items:center';
    ui.time = el('span', 'dim', '0:00 / 0:00'); ui.time.style.minWidth = '90px';
    ui.seek = el('input'); ui.seek.type = 'range'; ui.seek.min = 0; ui.seek.max = 1; ui.seek.step = 0.1; ui.seek.value = 0; ui.seek.style.flex = '1'; ui.seek.setAttribute('aria-label', 'Position in the video');
    ui.seek.addEventListener('pointerdown', () => { seeking = true; }); ui.seek.addEventListener('pointerup', () => { seeking = false; });
    ui.seek.addEventListener('input', () => cmd({ action: 'seek', value: +ui.seek.value })); row2.append(ui.time, ui.seek);
    const row3 = el('div'); row3.style.cssText = 'display:flex;gap:16px;align-items:center;flex-wrap:wrap';
    ui.vol = el('input'); ui.vol.type = 'range'; ui.vol.min = 0; ui.vol.max = 1; ui.vol.step = 0.05; ui.vol.value = 1; ui.vol.setAttribute('aria-label', 'Volume'); ui.vol.oninput = () => cmd({ action: 'volume', value: +ui.vol.value });
    const lv = el('label', '', 'Volume'); lv.style.cssText = 'flex-direction:row;align-items:center;gap:8px;color:var(--dim)'; lv.append(ui.vol);
    ui.rate = el('select'); [0.5, 0.75, 1, 1.25, 1.5, 2].forEach((r) => { const o = el('option', '', r + 'x'); o.value = r; ui.rate.append(o); }); ui.rate.value = p.rate || 1; ui.rate.setAttribute('aria-label', 'Speed'); ui.rate.onchange = () => cmd({ action: 'rate', value: +ui.rate.value });
    const ls = el('label', '', 'Speed'); ls.style.cssText = 'flex-direction:row;align-items:center;gap:8px;color:var(--dim)'; ls.append(ui.rate);
    ui.end = el('select'); [['stay', 'Stay on the last frame'], ['black', 'Go to black'], ['clear', 'Clear the screen']].forEach(([v, n]) => { const o = el('option', '', n); o.value = v; ui.end.append(o); }); ui.end.value = CP.settings.videoEnd || 'stay'; ui.end.setAttribute('aria-label', 'When the video ends'); ui.end.onchange = () => { CP.settings.videoEnd = ui.end.value; CP.saveSettings(); };
    const le = el('label', '', 'When it ends'); le.style.cssText = 'flex-direction:row;align-items:center;gap:8px;color:var(--dim)'; le.append(ui.end);
    row3.append(lv, ls, le);
    ui.info = el('div', 'dim', 'Loading the video...'); ui.info.setAttribute('role', 'status'); ui.info.style.lineHeight = '1.4';
    root.append(title, ui.info, row1, row2, row3);
    setPressed(ui.loop, !!p.loop); setPressed(ui.mute, !!p.muted);
    return root;
  }
  function mount() { box = $('slides'); box.textContent = ''; box.append(build()); $('liveTitle').textContent = 'Video controls'; $('slInfo').textContent = ''; }
  function unmount() { if (!ui) return; ui = null; CP.renderSlides(); }

  // The Live screen here is a picture of the real output, so what you see is what the congregation sees.
  let whiteRun = 0, lum = null;
  presenter.onFrame((f) => {
    const poster = $('prog').querySelector('img.poster'); if (poster) { poster.src = f.url; poster.hidden = false; }
    lum = f.lum; whiteRun = f.lum >= 96 ? whiteRun + 1 : 0; paintWhite();
  });
  function paintWhite() { if (ui && whiteRun >= 6 && ui.info && !ui.info.dataset.bad) { ui.info.style.color = '#f5c542'; ui.info.textContent += '   The output picture has been plain white for a few seconds. Either the video is white at this point, or this computer cannot show it. Try the 1080p copy, or turn on software video decoding in Settings.'; ui.info.dataset.bad = '1'; } }
  CP.on('program', () => { if (live()) { if (!ui) { mount(); whiteRun = 0; } presenter.framesOn(!(CP.settings.miniVideo !== false && !(CP.getProgram().w > 1920))); } else { presenter.framesOn(false); unmount(); } });
  // Keep the small Live screen's own muted copy in step with the real output.
  function syncMini(st) {
    const v = $('prog')._mv; if (!v || !v.dataset.url) return;
    if (st.paused && !v.paused) v.pause(); else if (!st.paused && v.paused) v.play().catch(() => {});
    if (st.current != null && Math.abs(v.currentTime - st.current) > 0.4) v.currentTime = st.current;
    if (st.rate) v.playbackRate = st.rate; if (st.loop !== undefined) v.loop = !!st.loop;
  }
  function onStatus(st) {
    syncMini(st);
    if (st.startMs != null && ui) ui.start.textContent = 'started in ' + st.startMs + ' ms';
    if (!ui) return;
    ui.play.textContent = st.paused ? 'Play' : 'Pause'; ui.time.textContent = fmt(st.current) + ' / ' + fmt(st.duration);
    if (st.duration && +ui.seek.max !== st.duration) ui.seek.max = st.duration; if (!seeking) ui.seek.value = st.current;
    ui.info.style.color = ''; ui.info.dataset.bad = ''; const bad = st.error || st.playError;
    if (bad) { ui.info.style.color = '#ff8a8a'; ui.info.textContent = explain(st); }
    else if (st.ready !== undefined && st.ready < 3 && !st.ended) ui.info.textContent = 'Loading the video...';
    else { const parts = []; if (st.w) parts.push(st.w + ' \u00d7 ' + st.h); if (st.total) parts.push('dropped frames: ' + st.dropped + ' of ' + st.total); ui.info.textContent = parts.join('   '); if (st.total > 60 && st.dropped / st.total > 0.05) { ui.info.style.color = '#f5c542'; ui.info.textContent += '   (stuttering: this video is heavy for this computer. A 1080p copy will play smoother.)'; } }
    if (st.loop !== undefined) setPressed(ui.loop, !!st.loop); if (st.muted !== undefined) setPressed(ui.mute, !!st.muted);
    if (st.ended && !st.loop) { const a = CP.settings.videoEnd || 'stay'; if (a === 'black') CP.black(); else if (a === 'clear') CP.clear(); }
  }
  presenter.onMediaStatus(onStatus);
  addEventListener('keydown', (e) => {
    if (e.key !== ' ' || !live() || CP.modalOpen()) return; const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.tagName === 'BUTTON')) return;
    e.preventDefault(); CP.player.toggle();
  });
})();
