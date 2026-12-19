// Countdown timers. One timer per countdown: the Preview, the Live screen and the output all show the same clock.
// Start, pause, reset, add or take a minute, set the length, and choose what happens at zero.
(() => {
  const CP = window.CP, $ = CP.$, el = CP.el, mmss = (s) => StageRender.mmss(s);
  const rts = {}; let ui = null, cur = null;
  const isLive = (m) => { const p = CP.getProgram(); return p.mode === 'countdown' && p.mediaId === m.id; };
  function total(m) {
    if (m.until) { const [h, mi] = m.until.split(':').map(Number), d = new Date(); d.setHours(h, mi, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); return Math.max(0, Math.round((d - new Date()) / 1000)); }
    return m.seconds || 300;
  }
  const rt = (m) => rts[m.id] || (rts[m.id] = { running: false, remaining: total(m), endsAt: 0 });
  const left = (m, now) => { const r = rt(m); return r.running ? Math.max(0, (r.endsAt - (now || Date.now())) / 1000) : r.remaining; };
  function stateFor(m) {
    const r = rt(m);
    const st = { mode: 'countdown', kind: 'countdown', mediaId: m.id, label: m.label || '', theme: CP.theme('countdown'), warnAt: m.warnAt == null ? 10 : m.warnAt, warnColor: '#ff6a5c', endMessage: m.endAction === 'message' ? (m.endMessage || 'Starting now') : '' };
    if (r.running) st.endsAt = r.endsAt; else st.seconds = r.remaining;
    return st;
  }
  // push the timer's new state to every screen that shows it
  function changed(m) {
    if (CP.selectedMediaId() === m.id) CP.setPreview(stateFor(m));
    if (isLive(m)) CP.setProgram(stateFor(m));
    paint();
  }
  const api = CP.countdown = { stateFor, rt, left };
  api.start = (m) => { const r = rt(m); if (r.running) return; if (r.remaining <= 0) r.remaining = total(m); r.endsAt = Date.now() + r.remaining * 1000; r.running = true; r.touched = true; changed(m); };
  api.pause = (m) => { const r = rt(m); if (!r.running) return; r.remaining = Math.max(0, (r.endsAt - Date.now()) / 1000); r.running = false; changed(m); };
  api.reset = (m) => { const r = rt(m); r.running = false; r.touched = false; r.remaining = total(m); changed(m); };
  api.adjust = (m, d) => { const r = rt(m); if (r.running) r.endsAt = Math.max(Date.now(), r.endsAt + d * 1000); else r.remaining = Math.max(0, r.remaining + d); changed(m); };
  api.toggle = (m) => { if (rt(m).running) api.pause(m); else api.start(m); };
  const autoName = (m) => /^Countdown( |$)/.test(m.name || 'Countdown');
  api.setLength = (m, sec) => { m.seconds = Math.max(1, Math.round(sec)); delete m.until; if (autoName(m)) m.name = 'Countdown ' + (m.seconds % 60 ? mmss(m.seconds) : m.seconds / 60 + ' min'); CP.mediaChanged(); api.reset(m); };
  api.setUntil = (m, hhmm) => { const t = String(hhmm).trim(); const k = /^(\d{1,2}):(\d{2})$/.exec(t); if (!k || +k[1] > 23 || +k[2] > 59) return false; m.until = t.padStart(5, '0'); if (autoName(m)) m.name = 'Countdown to ' + m.until; CP.mediaChanged(); api.reset(m); return true; };
  // Go live: starts the clock unless you turned that off, then shows it
  api.goLive = (m) => { const r = rt(m); if (m.autoStart !== false && !r.running && r.remaining > 0) { r.endsAt = Date.now() + r.remaining * 1000; r.running = true; r.touched = true; } CP.setProgram(stateFor(m)); if (cur && cur.id === m.id) paint(); };
  function finish(id) {
    const m = CP.mediaItem(id), r = rts[id]; r.running = false; r.remaining = 0; if (!m) return;
    const liveNow = isLive(m); changed(m);                       // freezes at 0:00 (or the message) on every screen
    if (liveNow) { const a = m.endAction || 'hold'; if (a === 'black') CP.black(); else if (a === 'next') CP.qStep(1, true); }
  }
  api.tick = (now) => { Object.keys(rts).forEach((id) => { if (rts[id].running && rts[id].endsAt <= now) finish(id); }); paint(now); };
  setInterval(() => { if (Object.keys(rts).some((id) => rts[id].running) || ui) api.tick(Date.now()); }, 250);

  // ----- the control bar -----
  function build(m) {
    const u = { id: m.id }, root = el('div', 'player cd'); root.style.cssText = 'grid-column:1/-1;display:flex;flex-direction:column;gap:10px;padding:4px 4px'; u.root = root;
    const head = el('div'); head.style.cssText = 'display:flex;gap:6px 14px;flex-wrap:wrap;align-items:baseline'; u.name = el('b', '', m.name); u.where = el('span', 'dim', ''); u.clock = el('span', 'clk', '0:00'); u.clock.setAttribute('role', 'timer'); u.clock.style.cssText = 'margin-left:auto;font:700 22px Inter,sans-serif;font-variant-numeric:tabular-nums';
    head.append(u.name, u.where, u.clock);
    const row1 = el('div', 'row-btns'); row1.style.cssText = 'padding:0;flex-wrap:wrap;align-items:center';
    u.go = el('button', 'go', 'Start'); u.go.onclick = () => api.toggle(m);
    const reset = el('button', '', 'Reset'); reset.onclick = () => api.reset(m);
    const minus = el('button', '', '\u2212 1 min'); minus.onclick = () => api.adjust(m, -60); const plus = el('button', '', '+ 1 min'); plus.onclick = () => api.adjust(m, 60);
    const mm = el('input'); mm.type = 'number'; mm.min = 0; mm.max = 999; mm.setAttribute('aria-label', 'Minutes'); mm.style.cssText = 'width:64px'; const ss = el('input'); ss.type = 'number'; ss.min = 0; ss.max = 59; ss.setAttribute('aria-label', 'Seconds'); ss.style.cssText = 'width:56px';
    u.mm = mm; u.ss = ss; const setBtn = el('button', '', 'Set length'); setBtn.onclick = () => { const s = (+mm.value || 0) * 60 + (+ss.value || 0); if (s < 1) { CP.toast('Type a length, like 5 : 00.'); return; } api.setLength(m, s); };
    const lenBox = el('div'); lenBox.style.cssText = 'display:flex;gap:6px;align-items:center;margin-left:auto'; lenBox.append(mm, el('span', 'dim', ':'), ss, setBtn);
    row1.append(u.go, reset, minus, plus, lenBox);
    const more = el('details'); more.style.cssText = 'color:var(--dim)'; const sum = el('summary', '', 'More settings'); sum.style.cssText = 'cursor:pointer;padding:2px 0;font-weight:600'; more.append(sum);
    const grid = el('div'); grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px 16px;padding:10px 0 2px';
    const field = (label, node) => { const l = el('label', '', label); l.style.cssText = 'display:flex;flex-direction:column;gap:4px'; l.append(node); return l; };
    const lab = el('input'); lab.type = 'text'; lab.value = m.label || ''; lab.placeholder = 'Service starts in'; lab.oninput = () => { m.label = lab.value; CP.mediaChanged(); changed(m); };
    const until = el('input'); until.type = 'text'; until.placeholder = 'HH:MM, like 09:00'; until.value = m.until || ''; until.onchange = () => { if (!until.value.trim()) return; if (!api.setUntil(m, until.value)) CP.toast('Type the time like 09:00'); };
    const end = el('select'); [['hold', 'Stay at 0:00'], ['black', 'Go to black'], ['next', 'Go live with the next queue item'], ['message', 'Show a message']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; end.append(o); }); end.value = m.endAction || 'hold';
    const msg = el('input'); msg.type = 'text'; msg.value = m.endMessage || ''; msg.placeholder = 'Starting now'; const msgF = field('Message at zero', msg); msgF.hidden = end.value !== 'message';
    end.onchange = () => { m.endAction = end.value; msgF.hidden = end.value !== 'message'; CP.mediaChanged(); changed(m); }; msg.oninput = () => { m.endMessage = msg.value; CP.mediaChanged(); changed(m); };
    const warn = el('input'); warn.type = 'number'; warn.min = 0; warn.max = 600; warn.value = m.warnAt == null ? 10 : m.warnAt; warn.onchange = () => { m.warnAt = Math.max(0, Math.min(600, Math.round(+warn.value || 0))); CP.mediaChanged(); changed(m); };
    const auto = el('input'); auto.type = 'checkbox'; auto.checked = m.autoStart !== false; auto.onchange = () => { m.autoStart = auto.checked; CP.mediaChanged(); }; const autoL = el('label', 'chk', ''); autoL.append(auto, document.createTextNode('Start the clock when it goes live'));
    grid.append(field('Message above the clock', lab), field('Or count to a time of day', until), field('When it reaches zero', end), msgF, field('Turn the numbers red in the last (seconds, 0 is off)', warn), autoL);
    more.append(grid); root.append(head, row1, more); u.end = end;
    return u;
  }
  function showFor(m) {
    cur = m;
    if (!(ui && ui.root.isConnected && ui.id === m.id)) {
      ui = build(m); const box = $('slides'); box.textContent = ''; box.append(ui.root); box.closest('.pn').classList.add('playing'); $('liveTitle').textContent = 'Countdown'; $('slInfo').textContent = ''; $('notesBar').hidden = true;
      const t = m.until ? 0 : (m.seconds || 300); ui.mm.value = Math.floor(t / 60); ui.ss.value = t % 60;
    }
    paint();
  }
  function paint(now) {
    if (!ui || !ui.root.isConnected || !cur) return; const m = cur, r = rt(m), l = left(m, now);
    ui.clock.textContent = mmss(l); ui.go.textContent = r.running ? 'Pause' : (r.touched && r.remaining > 0 ? 'Resume' : 'Start');
    ui.where.textContent = isLive(m) ? '  live on the output' + (r.running ? ', counting' : ', paused') : '  selected (preview)' + (r.running ? ', counting' : '');
    ui.clock.style.color = m.warnAt !== 0 && l > 0 && l <= (m.warnAt == null ? 10 : m.warnAt) && r.running ? '#ff8a7a' : '';
  }
  api.showFor = showFor; api.clear = () => { cur = null; ui = null; };
  CP.on('program', () => {
    const p = CP.getProgram();
    if (p.mode === 'countdown') { const m = CP.mediaItem(p.mediaId); if (m && !(ui && ui.root.isConnected && ui.id === m.id)) showFor(m); else paint(); }
    else if (ui && ui.root.isConnected) { if (CP.selectedMediaId() && cur && CP.selectedMediaId() === cur.id) paint(); else { api.clear(); CP.renderSlides(); } }
  });
  addEventListener('keydown', (e) => {
    if (e.key !== ' ' || !ui || !ui.root.isConnected || CP.modalOpen()) return; const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.tagName === 'BUTTON' || t.tagName === 'SUMMARY')) return;
    e.preventDefault(); api.toggle(cur);
  });
  // countdowns used to follow the announcement look; keep that for people who already had one
  CP.onInit(async () => {
    const th = CP.settings.themes; if (!th.countdown || !th.countdown.countSize) { th.countdown = Object.assign(JSON.parse(JSON.stringify(th.announce || th.bible)), th.countdown && th.countdown.countSize ? th.countdown : {}, { countSize: (th.countdown && th.countdown.countSize) || 300 }); CP.saveSettings(); }
  });
})();
