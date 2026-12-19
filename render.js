// Slides are designed on a fixed 1920x1080 canvas and scaled to the real size, so they stay sharp at 1080p and 4K.
window.StageRender = (() => {
  const DEF_BG = { type: 'gradient', from: '#14307a', to: '#0a1a4a' };
  // Fonts a theme can use. "local:Name" is any font installed on this computer.
  const FONT_LIST = [['inter', 'Inter (modern sans)', 'Inter, "Segoe UI", sans-serif'], ['montserrat', 'Montserrat (rounded sans)', 'Montserrat, "Segoe UI", sans-serif'], ['lora', 'Lora (classic serif)', 'Lora, Georgia, serif'],
    ['source', 'Source Serif (book serif)', '"Source Serif 4", Georgia, serif'], ['playfair', 'Playfair Display (elegant serif)', '"Playfair Display", Georgia, serif'], ['georgia', 'Georgia', 'Georgia, serif'],
    ['times', 'Times New Roman', '"Times New Roman", Times, serif'], ['arial', 'Arial', 'Arial, Helvetica, sans-serif'], ['segoe', 'Segoe UI', '"Segoe UI", sans-serif'], ['calibri', 'Calibri', 'Calibri, "Segoe UI", sans-serif'],
    ['verdana', 'Verdana', 'Verdana, sans-serif'], ['tahoma', 'Tahoma', 'Tahoma, sans-serif'], ['trebuchet', 'Trebuchet MS', '"Trebuchet MS", sans-serif']];
  const fontStack = (k) => { const f = FONT_LIST.find((x) => x[0] === k); if (f) return f[2]; if (String(k).startsWith('local:')) return '"' + k.slice(6).replace(/"/g, '') + '", sans-serif'; return FONT_LIST[0][2]; };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  const mmss = (sec) => { sec = Math.max(0, Math.ceil(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };

  function background(c, theme, mini) {
    const bg = el('div', 'bg'), b = (theme && theme.bg) || DEF_BG;
    if (b.type === 'color') bg.style.background = b.color;
    else if (b.type === 'media' && b.url) {
      if (b.kind === 'video') { const v = el('video'); v.src = b.url; v.muted = true; v.loop = b.loop !== false; v.playsInline = true; if (!mini) v.autoplay = true; else v.preload = 'metadata'; bg.append(v); if (!mini) v.play().catch(() => {}); }
      else { const i = el('img'); i.src = b.url; bg.append(i); }
      bg.style.background = '#000';
    } else bg.style.background = 'linear-gradient(180deg,' + (b.from || DEF_BG.from) + ',' + (b.to || DEF_BG.to) + ')';
    c.append(bg);
  }

  let prepared = null, liveVideo = null, warmImages = [];
  // Load the next slides' pictures ahead of time so moving to them is instant.
  function preloadImages(urls) { warmImages = (urls || []).filter(Boolean).map((u) => { const i = new Image(); i.src = u; return i; }); }
  // Load a video in the output ahead of time so Go live starts it at once.
  function prepare(url) { if (!url || (prepared && prepared.url === url)) return; const v = el('video', 'media'); v.preload = 'auto'; v.src = url; v.muted = true; v.load(); prepared = { url, el: v }; }
  function draw(stage, s, opts) {
    const mini = !!(opts && opts.mini), play = !!(opts && opts.play), c = stage.querySelector('.canvas');
    // a small screen that is already showing this same video keeps it (so it keeps playing instead of restarting)
    const reuse = mini && s.mode === 'media' && s.kind === 'video' && stage._mv && stage._mv.dataset.url === s.url ? stage._mv : null;
    if (stage._tick) { clearInterval(stage._tick); stage._tick = null; }
    c.querySelectorAll('video').forEach((v) => { if (v === reuse) return; try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { /* ignore */ } });
    const mode = s.mode || 'clear', t = s.theme || { bg: DEF_BG };
    c.className = 'canvas mode-' + mode; [...c.childNodes].forEach((n) => { if (n !== reuse) n.remove(); }); if (!reuse) stage._mv = null;
    if (mode === 'black') { c.append(el('div', 'bg')); }
    else if (mode === 'media') {
      const fit = s.fit || 'auto', css = (f) => (f === 'stretch' ? 'fill' : f);
      let m, poster = null;
      if (s.kind === 'video') {
        if (mini) {
          m = reuse || el('video', 'media'); if (!reuse) { m.src = s.url; m.dataset.url = s.url; }
          m.className = 'media'; m.muted = true; m.loop = opts && opts.preview ? true : !!s.loop; m.playbackRate = s.rate || 1; m.style.objectFit = css(fit === 'auto' ? 'contain' : fit);
          if (play) { m.preload = 'auto'; if (m.paused) m.play().catch(() => {}); } else { m.preload = 'metadata'; m.pause(); poster = el('img', 'media poster'); poster.hidden = true; }
          stage._mv = m;
        } else {
          m = prepared && prepared.url === s.url ? prepared.el : el('video', 'media'); prepared = null; m.className = 'media'; if (m.src !== s.url) m.src = s.url;
          m.loop = !!s.loop; m.muted = !!s.muted; m.defaultPlaybackRate = s.rate || 1; m.playbackRate = s.rate || 1; m.style.objectFit = css(fit === 'auto' ? 'contain' : fit);
          m.currentTime = 0; const t0 = performance.now(); m.addEventListener('playing', () => { m._startMs = Math.round(performance.now() - t0); if (StageRender.onVideoStart) StageRender.onVideoStart(m); }, { once: true });
          m.play().catch((e) => { if (StageRender.onVideoError) StageRender.onVideoError(m, e); }); liveVideo = m; if (StageRender.onVideo) StageRender.onVideo(m);
        }
      } else {
        m = el('img', 'media'); m.src = s.url;
        const setFit = () => { let f = fit; if (f === 'auto') { const ar = m.naturalWidth / m.naturalHeight; f = Math.abs(ar - 16 / 9) < 0.16 * (16 / 9) ? 'cover' : 'contain'; } m.style.objectFit = css(f); m.dataset.fit = f; };
        m.addEventListener('load', setFit); setFit();
        if (fit === 'auto' || fit === 'contain') { const back = el('img', 'media-bg'); back.src = s.url; c.append(back); }          // soft blurred copy fills the bars
      }
      if (m.parentNode !== c) c.append(m); if (poster) c.append(poster);
    } else if (mode === 'test') {
      const bars = el('div', 'bars'); ['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f', '#000'].forEach((x) => { const i = el('i'); i.style.background = x; bars.append(i); }); c.append(bars);
      c.append(el('div', 'tp', 'Test pattern ' + (s.info || '')));
    } else {
      background(c, t, mini);
      const align = t.align || 'center', padX = Math.round(((t.padX == null ? 9 : t.padX) / 100) * 1920), padY = Math.round(((t.padY == null ? 10 : t.padY) / 100) * 1080);
      const fg = el('div', 'fg'); fg.style.justifyContent = t.pos === 'top' ? 'flex-start' : t.pos === 'bottom' ? 'flex-end' : 'center';
      fg.style.padding = padY + 'px ' + padX + 'px'; fg.style.fontFamily = fontStack(t.font); fg.style.textAlign = align;
      fg.style.alignItems = align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';
      if (mode === 'text') {
        let r = null;
        if (s.ref) {
          r = el('div', 'ref', s.ref + (s.version ? ' (' + s.version + ')' : '')); r.style.color = t.refColor || '#f5c542'; r.style.fontSize = (t.refSize || 54) + 'px'; r.style.fontWeight = 600;
          if (t.shadow !== false) r.style.textShadow = '0 2px 10px rgba(0,0,0,.55)';
        }
        const x = el('div', 'txt', s.text || ''), txt = s.text || '';
        let size = Math.min(BibleLogic.fitSize(txt), t.maxSize || 100);
        if (txt.includes('\n')) { const ls = txt.split('\n'), longest = Math.max.apply(null, ls.map((l) => l.length)); size = Math.max(40, Math.min(size, Math.floor(1580 / (0.6 * Math.max(longest, 1))), Math.floor(820 / ((t.lineHeight || 1.25) * ls.length)))); }   // song lines: keep each line on one row where possible
        x.style.fontSize = size + 'px'; x.style.fontWeight = t.weight || 600; x.style.color = t.color || '#fff'; x.style.lineHeight = String(t.lineHeight || 1.25);
        x.style.letterSpacing = (t.letterSpacing || 0) + 'em'; x.style.textTransform = t.textCase === 'upper' ? 'uppercase' : 'none';
        if (t.outline > 0) { x.style.webkitTextStroke = t.outline + 'px ' + (t.outlineColor || '#000'); x.style.paintOrder = 'stroke fill'; }
        if (t.shadow !== false) x.style.textShadow = '0 3px 14px rgba(0,0,0,.6)';
        if (r && t.refPos === 'bottom') fg.append(x, r); else { if (r) fg.append(r); fg.append(x); }
      } else if (mode === 'logo') fg.append(el('div', 'logo', s.text || 'Welcome'));
      else if (mode === 'countdown') {
        const num = el('div', 'count'), left = () => s.endsAt ? (s.endsAt - Date.now()) / 1000 : (s.seconds || 0), big = t.countSize || 300;
        num.style.fontSize = big + 'px'; if (t.weight) num.style.fontWeight = t.weight; if (t.outline > 0) { num.style.webkitTextStroke = t.outline + 'px ' + (t.outlineColor || '#000'); num.style.paintOrder = 'stroke fill'; }
        if (s.label) { const lab = el('div', 'clabel', s.label); lab.style.color = t.color || '#fff'; fg.append(lab); }
        const paint = () => { const l = left(); if (l <= 0 && s.endMessage) { num.textContent = s.endMessage; num.style.fontSize = Math.round(big * 0.42) + 'px'; } else num.textContent = mmss(l); num.style.color = s.warnAt && l > 0 && l <= s.warnAt ? (s.warnColor || '#ff6a5c') : (t.color || '#fff'); };
        paint(); fg.append(num); if (s.endsAt) stage._tick = setInterval(paint, 250);
        if (t.shadow !== false) fg.style.textShadow = '0 3px 14px rgba(0,0,0,.6)';
      }
      c.append(fg);
    }
    if (s.alert && s.alert.text) c.append(el('div', 'alert ' + (s.alert.pos === 'top' ? 'top' : 'bottom'), s.alert.text));
  }
  function fit(stage) {
    const c = stage.querySelector('.canvas'), k = Math.min(stage.clientWidth / 1920, stage.clientHeight / 1080);
    c.style.transform = 'scale(' + k + ')'; c.style.left = (stage.clientWidth - 1920 * k) / 2 + 'px'; c.style.top = (stage.clientHeight - 1080 * k) / 2 + 'px';
  }
  return { W: 1920, H: 1080, draw, fit, mmss, FONT_LIST, fontStack, prepare, preloadImages, liveVideo: () => liveVideo };
})();
