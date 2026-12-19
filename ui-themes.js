// Slide themes: how Bible, song and announcement slides look. Every section has its own settings.
// Hover or focus any setting and the part of the preview it changes is outlined.
(() => {
  const CP = window.CP, $ = CP.$, el = CP.el, SR = StageRender, B = CP.B;
  const KEYS = [['bible', 'Bible'], ['song', 'Songs'], ['announce', 'Announcements'], ['countdown', 'Countdown']];
  const kindToKey = { verse: 'bible', song: 'song', ann: 'announce', quick: 'announce', countdown: 'countdown' };
  const GRAD = { type: 'gradient', from: '#14307a', to: '#0a1a4a' };
  const resolve = (t) => { const c = JSON.parse(JSON.stringify(t)); if (c.bg.type === 'media') { const m = CP.mediaItem(c.bg.id); c.bg = m ? { type: 'media', kind: m.kind, url: m.url, loop: true } : GRAD; } return c; };

  function bibleSamples() {
    const b = CP.bibles[CP.cur]; if (!b) return [];
    return [[42, 3, 16], [0, 1, 1], [16, 8, 9]].map(([bi, c, v], i) => ({ mode: 'text', ref: B.formatRef(B.NAMES[bi], c, v, v), version: CP.cur, text: ((b.books[bi].chapters[c - 1]) || [])[v - 1] || '', cap: ['Medium', 'Short', 'Long'][i] })).filter((x) => x.text);
  }
  const FALLBACK_SONG = [['Short', 'Amazing grace,\nhow sweet the sound'], ['Four lines', 'Amazing grace, how sweet the sound\nThat saved a wretch like me\nI once was lost, but now am found\nWas blind, but now I see'], ['Long lines', "Through many dangers, toils and snares\nI have already come\n'Tis grace hath brought me safe thus far\nAnd grace will lead me home"]];
  function songSamples(id) {
    const song = CP.getSongs().find((s) => s.id === id);
    if (song) { const sl = SongParse.slidesOf(song, { lines: song.linesPerSlide || CP.settings.linesPerSlide || 4 }); const pick = sl.length <= 3 ? sl : [sl[0], sl[Math.floor(sl.length / 2)], sl[sl.length - 1]]; return pick.map((x) => ({ mode: 'text', text: x.text, cap: x.label })); }
    return FALLBACK_SONG.map(([cap, text]) => ({ mode: 'text', text, cap }));
  }
  const annSamples = () => [{ mode: 'text', ref: 'Welcome', text: 'Please silence your phones', cap: 'Short' }, { mode: 'text', ref: 'Youth meeting', text: 'Friday at 5 pm in the hall. Everyone between 13 and 19 is welcome. Bring a friend.', cap: 'Long' }];

  const cdSamples = () => [{ mode: 'countdown', label: 'Service starts in', seconds: 272, cap: 'Counting' }, { mode: 'countdown', label: 'Service starts in', seconds: 7, warnAt: 10, warnColor: '#ff6a5c', cap: 'Last seconds' }];
  const FOR_REF = ['bible', 'announce'];
  const CONTROLS = [
    { g: 'Text' },
    { k: 'font', label: 'Font', type: 'font', a: 'body', hint: 'The letter style of the main text.' },
    { k: 'weight', label: 'Boldness', type: 'select', opts: [[400, 'Regular'], [500, 'Medium'], [600, 'Semi-bold'], [700, 'Bold'], [800, 'Extra bold']], a: 'body', hint: 'How heavy the letters look.' },
    { k: 'maxSize', label: 'Biggest text size', type: 'range', min: 50, max: 130, step: 2, a: 'body', hint: 'Short text can grow up to this size. Long text still shrinks to fit the screen.', not: ['countdown'] },
    { k: 'lineHeight', label: 'Line spacing', type: 'range', min: 1, max: 1.8, step: 0.05, a: 'body', hint: 'The space between lines of text.', not: ['countdown'] },
    { k: 'letterSpacing', label: 'Letter spacing', type: 'range', min: -0.02, max: 0.1, step: 0.005, a: 'body', hint: 'The space between letters.', not: ['countdown'] },
    { k: 'align', label: 'Alignment', type: 'select', opts: [['center', 'Centre'], ['left', 'Left'], ['right', 'Right']], a: 'body', hint: 'Where the text sits across the screen.', not: ['countdown'] },
    { k: 'textCase', label: 'Letter case', type: 'select', opts: [['none', 'As typed'], ['upper', 'CAPITALS']], a: 'body', hint: 'Show the text as typed or in capitals.', not: ['countdown'] },
    { k: 'countSize', label: 'Clock size', type: 'range', min: 120, max: 420, step: 10, a: 'body', hint: 'How big the countdown numbers are.', only: ['countdown'] },
    { g: 'Reference (the book, chapter and verse line)', only: FOR_REF },
    { k: 'refSize', label: 'Reference size', type: 'range', min: 30, max: 90, step: 2, a: 'ref', hint: 'The size of the line that shows the verse reference.', only: FOR_REF },
    { k: 'refPos', label: 'Reference position', type: 'select', opts: [['top', 'Above the text'], ['bottom', 'Below the text']], a: 'ref', hint: 'Show the reference above or below the verse.', only: FOR_REF },
    { k: 'refColor', label: 'Reference colour', type: 'color', a: 'ref', hint: 'The colour of the reference line.', only: FOR_REF },
    { g: 'Position and margins' },
    { k: 'pos', label: 'Text position', type: 'select', opts: [['center', 'Middle'], ['top', 'Top'], ['bottom', 'Bottom']], a: 'all', hint: 'Where the whole block of text sits up and down.' },
    { k: 'padX', label: 'Side margins', type: 'range', min: 3, max: 20, step: 1, a: 'all', hint: 'Empty space left and right. Bigger margins make the lines shorter.' },
    { k: 'padY', label: 'Top and bottom margins', type: 'range', min: 3, max: 20, step: 1, a: 'all', hint: 'Empty space above and below.' },
    { g: 'Colour and effects' },
    { k: 'color', label: 'Text colour', type: 'color', a: 'body', hint: 'The colour of the main text.' },
    { k: 'shadow', label: 'Soft shadow behind the text', type: 'check', a: 'body', hint: 'Helps the text stand out from the background.' },
    { k: 'outline', label: 'Outline thickness', type: 'range', min: 0, max: 8, step: 0.5, a: 'body', hint: 'A line around each letter. 0 means none.' },
    { k: 'outlineColor', label: 'Outline colour', type: 'color', a: 'body', hint: 'The colour of the outline.' },
    { g: 'Background' }
  ];

  function open() {
    let key = 'bible', idx = 0, songId = (CP.getSongs()[0] || {}).id; const work = JSON.parse(JSON.stringify(CP.settings.themes));
    KEYS.forEach(([k]) => { work[k] = Object.assign(CP.defaults().themes[k], work[k]); });
    const body = el('div'); body.style.cssText = 'display:grid;grid-template-columns:1.05fr 1fr;gap:20px';
    const form = el('div'); form.style.cssText = 'display:flex;flex-direction:column;gap:10px;max-height:62vh;overflow:auto;padding-right:8px';
    const right = el('div'); right.style.cssText = 'display:flex;flex-direction:column;gap:10px';
    const big = el('div', 'stage'); big.style.cssText = 'width:100%;aspect-ratio:16/9;border-radius:8px'; big.append(el('div', 'canvas'));
    const hintBar = el('div', 'dim', 'Hover over a setting to see what it changes.'); hintBar.style.minHeight = '2.6em';
    const thumbs = el('div'); thumbs.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px';
    const thumbStages = [0, 1, 2].map((i) => { const wrap = el('button', 'sl'); const st = el('div', 'stage'); st.style.cssText = 'width:100%;aspect-ratio:16/9;border-radius:4px'; st.append(el('div', 'canvas')); const cap = el('small'); wrap.append(st, cap); wrap.onclick = () => { idx = i; draw(); }; thumbs.append(wrap); return { wrap, st, cap }; });
    const pick = el('div'); pick.style.cssText = 'display:flex;gap:8px;align-items:center';
    right.append(pick, big, hintBar, thumbs);
    const tabs = el('div', 'row-btns'); tabs.style.padding = '0';
    body.append(form, right);

    const samples = () => (key === 'bible' ? bibleSamples() : key === 'song' ? songSamples(songId) : key === 'countdown' ? cdSamples() : annSamples());
    function draw() {
      const list = samples(), th = resolve(work[key]); idx = Math.min(idx, Math.max(0, list.length - 1));
      if (list[idx]) { SR.draw(big, Object.assign({}, list[idx], { theme: th }), { mini: true }); SR.fit(big); }
      thumbStages.forEach((t, i) => { t.wrap.hidden = !list[i]; if (!list[i]) return; SR.draw(t.st, Object.assign({}, list[i], { theme: th }), { mini: true }); SR.fit(t.st); t.cap.textContent = list[i].cap || ''; t.wrap.classList.toggle('sel', i === idx); });
    }
    const hl = (a, hint) => { big.classList.remove('hl-body', 'hl-ref', 'hl-bg', 'hl-all'); if (a) big.classList.add('hl-' + a); hintBar.textContent = hint || 'Hover over a setting to see what it changes.'; };
    function buildPick() {
      pick.textContent = '';
      if (key === 'song') {
        const songs = CP.getSongs(); if (!songs.length) { pick.append(el('span', 'dim', 'No songs yet, showing sample lyrics. Import a song to preview it here.')); return; }
        const s = el('select'); s.setAttribute('aria-label', 'Song to preview'); songs.forEach((x) => { const o = el('option', '', x.title); o.value = x.id; s.append(o); }); s.value = songId; s.onchange = () => { songId = s.value; idx = 0; draw(); };
        pick.append(el('span', 'dim', 'Preview song:'), s); s.style.flex = '1';
      } else pick.append(el('span', 'dim', key === 'bible' ? 'Preview: a medium, a short and a long verse from ' + CP.cur : 'Preview: a short and a long announcement'));
    }
    function control(c, t) {
      const wrap = el('label'); const set = (v) => { t[c.k] = v; draw(); };
      wrap.append(document.createTextNode(c.label)); let inp, val;
      if (c.type === 'select') { inp = el('select'); c.opts.forEach(([v, n]) => { const o = el('option', '', n); o.value = v; inp.append(o); }); inp.value = String(t[c.k]); inp.onchange = () => set(typeof c.opts[0][0] === 'number' ? +inp.value : inp.value); }
      else if (c.type === 'range') { inp = el('input'); inp.type = 'range'; inp.min = c.min; inp.max = c.max; inp.step = c.step; inp.value = t[c.k]; val = el('b', '', ''); const showV = () => { val.textContent = c.k === 'letterSpacing' ? (+inp.value).toFixed(3) : String(+inp.value); }; showV(); inp.oninput = () => { showV(); set(+inp.value); }; }
      else if (c.type === 'color') { inp = el('input'); inp.type = 'color'; inp.value = t[c.k]; inp.style.cssText = 'height:40px;padding:2px'; inp.oninput = () => set(inp.value); }
      else if (c.type === 'check') { wrap.className = 'chk'; inp = el('input'); inp.type = 'checkbox'; inp.checked = t[c.k] !== false; inp.onchange = () => set(inp.checked); wrap.textContent = ''; wrap.append(inp, document.createTextNode(c.label)); }
      else if (c.type === 'font') {
        inp = el('select'); const add = (v, n) => { const o = el('option', '', n); o.value = v; inp.append(o); };
        SR.FONT_LIST.forEach(([v, n]) => add(v, n)); if (String(t.font).startsWith('local:')) add(t.font, t.font.slice(6) + ' (installed)'); inp.value = t.font; inp.onchange = () => set(inp.value);
        if (typeof window.queryLocalFonts === 'function') { const b = el('button', 'mini', 'Use an installed font\u2026'); b.type = 'button'; b.onclick = async (ev) => { ev.preventDefault(); try { const fs = await window.queryLocalFonts(); const fam = [...new Set(fs.map((f) => f.family))].sort(); const s2 = el('select'); fam.forEach((f) => { const o = el('option', '', f); o.value = f; s2.append(o); }); CP.modal({ title: 'Installed fonts', body: s2, buttons: [{ label: 'Cancel' }, { label: 'Use this font', cls: 'go', onClick: () => { add('local:' + s2.value, s2.value + ' (installed)'); inp.value = 'local:' + s2.value; set(inp.value); } }] }); } catch (e) { CP.toast('This computer would not list its fonts.'); } }; wrap.append(inp, b); }
      }
      if (inp) { inp.setAttribute('aria-label', c.label); if (!wrap.contains(inp)) wrap.append(val ? (() => { const r = el('div', 'slider'); r.append(inp, val); return r; })() : inp); }
      const on = () => hl(c.a, c.hint), off = () => hl(null);
      wrap.addEventListener('mouseenter', on); wrap.addEventListener('mouseleave', off); wrap.addEventListener('focusin', on); wrap.addEventListener('focusout', off);
      return wrap;
    }
    function build() {
      form.textContent = ''; tabs.textContent = '';
      KEYS.forEach(([k, n]) => { const b = el('button', k === key ? 'on' : '', n); b.style.minHeight = '36px'; if (k === key) b.style.borderColor = 'var(--accent)'; b.onclick = () => { key = k; idx = 0; build(); buildPick(); draw(); }; tabs.append(b); });
      form.append(tabs); const t = work[key];
      CONTROLS.forEach((c) => {
        if (c.only && !c.only.includes(key)) return; if (c.not && c.not.includes(key)) return;
        if (c.g) { const g = el('b', '', c.g); g.style.cssText = 'margin-top:8px;font-size:13px'; form.append(g); return; }
        form.append(control(c, t));
      });
      const media = CP.getMedia().filter((m) => m.kind !== 'countdown');
      const sel = (opts, val, cb, label) => { const l = el('label', '', label); const s = el('select'); s.setAttribute('aria-label', label); opts.forEach(([v, n]) => { const o = el('option', '', n); o.value = v; s.append(o); }); s.value = val; s.onchange = () => cb(s.value); l.append(s); return l; };
      const col = (val, cb, label) => { const l = el('label', '', label); const i = el('input'); i.type = 'color'; i.value = val; i.setAttribute('aria-label', label); i.style.cssText = 'height:40px;padding:2px'; i.oninput = () => cb(i.value); l.append(i); return l; };
      const bgBox = el('div'); bgBox.style.cssText = 'display:flex;flex-direction:column;gap:10px'; form.append(bgBox);
      const bgHL = (n) => { n.addEventListener('mouseenter', () => hl('bg', 'The picture or colour behind the text.')); n.addEventListener('mouseleave', () => hl(null)); n.addEventListener('focusin', () => hl('bg', 'The picture or colour behind the text.')); n.addEventListener('focusout', () => hl(null)); return n; };
      const type = sel([['gradient', 'Colour fade'], ['color', 'One colour'], ['media', 'Image or video']], t.bg.type, (v) => {
        if (v === 'media' && !media.length) { CP.toast('Import an image or video in Media first.'); t.bg = { type: 'gradient', from: '#14307a', to: '#0a1a4a' }; }
        else t.bg = v === 'gradient' ? { type: 'gradient', from: '#14307a', to: '#0a1a4a' } : v === 'color' ? { type: 'color', color: '#0a1a4a' } : { type: 'media', id: media[0].id };
        build(); draw(); }, 'Background');
      bgBox.append(bgHL(type));
      if (t.bg.type === 'gradient') { const two = el('div', 'two'); two.append(bgHL(col(t.bg.from, (v) => { t.bg.from = v; draw(); }, 'Top colour')), bgHL(col(t.bg.to, (v) => { t.bg.to = v; draw(); }, 'Bottom colour'))); bgBox.append(two); }
      else if (t.bg.type === 'color') bgBox.append(bgHL(col(t.bg.color, (v) => { t.bg.color = v; draw(); }, 'Background colour')));
      else bgBox.append(bgHL(sel(media.map((m) => [m.id, m.name]), t.bg.id, (v) => { t.bg.id = v; draw(); }, 'Image or video')));
      const row = el('div', 'row-btns'); row.style.padding = '0';
      const reset = el('button', '', 'Reset this theme'); reset.onclick = () => { work[key] = CP.defaults().themes[key]; build(); draw(); };
      const all = el('button', '', 'Copy to all themes'); all.onclick = () => { KEYS.forEach(([k]) => { work[k] = JSON.parse(JSON.stringify(work[key])); }); CP.toast('Copied to all three.'); };
      row.append(reset, all); form.append(row);
    }
    build(); buildPick();
    CP.modal({ title: 'Slide themes', body, wide: true, buttons: [{ label: 'Cancel' }, { label: 'Save themes', cls: 'go', onClick: () => { CP.settings.themes = work; CP.saveSettings(); CP.emit('themes'); CP.toast('Themes saved.'); } }] });
    draw();
  }
  $('btnThemes').onclick = open;
  CP.on('themes', () => { const p = CP.getPreview(); if (p && p.theme && kindToKey[p.kind]) { p.theme = CP.theme(kindToKey[p.kind]); CP.setPreview(p); } });
})();
