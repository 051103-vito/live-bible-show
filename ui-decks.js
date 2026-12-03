// PowerPoint decks (and PDFs): every slide becomes a picture that is shown like any other slide.
(() => {
  const CP = window.CP, $ = CP.$, el = CP.el, clamp = CP.clamp;
  let decks = [], curId = null, ix = 0, onProg = null;
  const byId = (id) => decks.find((d) => d.id === id);
  const save = () => presenter.storeSet('decks', decks);
  const isLive = (id) => { const p = CP.getProgram(); return p.mode === 'media' && p.kind === 'deck' && p.deckId === id; };
  const stateOf = (d, i) => ({ mode: 'media', kind: 'deck', deckId: d.id, slideIx: i, url: d.urls[i], fit: d.fit || 'contain', name: d.name + ' \u00b7 slide ' + (i + 1) });
  presenter.onDeckProgress((p) => { if (onProg) onProg(p.i, p.n); });

  // ----- list -----
  function renderList() {
    const box = $('pptList'); box.textContent = '';
    if (!decks.length) { box.append(el('div', 'empty', 'No presentations yet. Use Import PowerPoint or PDF.')); return; }
    decks.forEach((d) => {
      const b = el('button', 'song'); b.dataset.id = d.id; const t = el('div', 't');
      t.append(el('b', '', d.name), el('small', '', d.count + ' slides \u00b7 ' + (d.kind === 'pdf' ? 'PDF' : 'PowerPoint')));
      b.append(t); b.onclick = () => selectDeck(d.id); b.ondblclick = () => { selectDeck(d.id); goLive(); };
      b.addEventListener('contextmenu', (e) => { e.preventDefault(); selectDeck(d.id); CP.contextMenu(e.clientX, e.clientY, menuFor(d)); });
      box.append(b);
    });
    mark();
  }
  function mark() {
    [...$('pptList').children].forEach((b) => { if (!b.dataset.id) return; b.classList.toggle('sel', CP.ctx === 'deck' && b.dataset.id === curId); b.classList.toggle('live', isLive(b.dataset.id)); });
    if (CP.markSlides) CP.markSlides(); if (CP.markQueue) CP.markQueue();
  }
  function showNotes(d) {
    const nb = $('notesBar'), t = d && (d.notes || [])[ix]; nb.textContent = ''; nb.hidden = !(t && t.trim());
    if (!nb.hidden) nb.append(el('b', '', 'Speaker notes'), document.createTextNode(t));
  }
  function preload(d) {
    const urls = [d.urls[ix + 1], d.urls[ix + 2]].filter(Boolean); urls.forEach((u) => { const i = new Image(); i.src = u; });
    presenter.outputCmd({ type: 'preload', urls });                // the output window warms them up too
  }
  function showSlides(d) {
    CP.slides = {
      title: d.name, items: d.urls.map((u, i) => ({ label: 'Slide ' + (i + 1), img: u, text: '' })),
      isSel: (i) => CP.ctx === 'deck' && curId === d.id && i === ix, isLive: (i) => { const p = CP.getProgram(); return isLive(d.id) && p.slideIx === i; },
      pick: (i) => selectSlide(i), live: (i) => { selectSlide(i); goLive(); }
    };
    CP.renderSlides(); showNotes(d);
  }
  function selectDeck(id, at) {
    const d = byId(id); if (!d || !d.urls.length) return;
    curId = id; CP.ctx = 'deck'; ix = clamp(at || 0, 0, d.urls.length - 1); showSlides(d); CP.setPreview(stateOf(d, ix)); preload(d); mark(); CP.saveSoon();
  }
  function selectSlide(i) {
    const d = byId(curId); if (!d) return; CP.ctx = 'deck'; ix = clamp(i, 0, d.urls.length - 1);
    CP.setPreview(stateOf(d, ix)); CP.markSlides(); showNotes(d); preload(d); mark(); CP.saveSoon();
  }
  function goLive() { const d = byId(curId); if (d) CP.setProgram(stateOf(d, ix)); }
  CP.stepFns.deck = (dir) => { selectSlide(ix + dir); if (!CP.studio) goLive(); };
  CP.on('program', mark);
  CP.on('tab', (t) => { if (t === 'ppt' && curId) { CP.ctx = 'deck'; showSlides(byId(curId)); mark(); } });
  CP.types.deck = {
    label: (it) => (byId(it.id) || { name: '(deleted presentation)' }).name, tag: () => 'Slides', sub: (it) => { const d = byId(it.id); return d ? d.count + ' slides' : ''; },
    isSel: (it) => CP.ctx === 'deck' && curId === it.id, isLive: (it) => isLive(it.id),
    open: (it, live) => { selectDeck(it.id, it.ix || 0); if (live) goLive(); }
  };
  CP.parts.decks = { snap: () => ({ id: curId, ix }), restore: (p) => { if (p && p.id && byId(p.id)) { curId = p.id; ix = clamp(p.ix || 0, 0, byId(p.id).urls.length - 1); } } };
  CP.on('addcurrent2', () => { if (CP.ctx === 'deck' && curId) CP.addToQueue({ t: 'deck', id: curId }); });

  // ----- importing -----
  async function importPdf(file, id, prog, cancelled) {
    const bytes = await presenter.readDeckFile(file.path); if (!bytes) throw new Error('The PDF could not be read.');
    await presenter.beginDeck(id); const urls = [];
    const r = await PdfSlides.render(bytes, 1920, async (n, dataUrl, total) => { if (cancelled()) throw new Error('Cancelled.'); urls[n - 1] = await presenter.saveDeckImage(id, n, dataUrl); prog(n, total); });
    return { ok: true, count: r.count, w: r.w, h: r.h, urls, notes: [] };
  }
  async function importOne(file, existing) {
    const id = existing ? existing.id : CP.uid('d'), isPdf = /\.pdf$/i.test(file.name); let cancelled = false;
    const msg = el('div', '', 'Starting...'), bar = el('progress'); bar.max = 100; bar.value = 0; bar.style.width = '100%';
    const body = el('div'); body.style.cssText = 'display:flex;flex-direction:column;gap:10px'; body.append(msg, bar);
    const dlg = CP.modal({ title: 'Importing ' + file.name, body, buttons: [{ label: 'Cancel', onClick: () => { cancelled = true; presenter.cancelDeck(); } }] });
    onProg = (i, n) => { msg.textContent = 'Slide ' + i + ' of ' + n; bar.max = n; bar.value = i; }; let r;
    try { r = isPdf ? await importPdf(file, id, onProg, () => cancelled) : await presenter.exportDeck(id, file.path); } catch (e) { r = { ok: false, error: String((e && e.message) || e) }; }
    onProg = null; dlg.close();
    if (!r.ok) { if (!cancelled && !r.cancelled) CP.modal({ title: 'This file could not be imported', body: r.error }); if (!existing) presenter.removeDeck(id); return null; }
    const rec = Object.assign(existing || {}, { id, name: existing ? existing.name : file.name.replace(/\.[^.]+$/, ''), kind: isPdf ? 'pdf' : 'pptx', src: file.path, count: r.count, w: r.w, h: r.h, urls: r.urls, notes: r.notes || [], fit: existing ? existing.fit : 'contain', added: Date.now() });
    if (!existing) decks.push(rec); save(); renderList(); selectDeck(id, existing ? Math.min(ix, rec.urls.length - 1) : 0); CP.toast(rec.count + ' slides imported.'); return rec;
  }
  $('pptImport').onclick = async () => { const files = await presenter.pickDecks(); for (const f of files) await importOne(f); };
  $('pptTest').onclick = async () => { const r = await presenter.testPowerPoint(); if (r.ok) CP.toast('PowerPoint ' + r.version + ' is ready to use.'); else CP.modal({ title: 'PowerPoint is not available', body: r.error }); };
  $('pptLive').onclick = () => { if (!curId) { CP.toast('Select a presentation first.'); return; } goLive(); };
  $('pptAdd').onclick = () => { if (!curId) { CP.toast('Select a presentation first.'); return; } CP.addToQueue({ t: 'deck', id: curId }); };
  function remove(d) {
    CP.confirm('Delete presentation', 'Delete "' + d.name + '" from the app? The original file is not touched.', async () => {
      await presenter.removeDeck(d.id); decks = decks.filter((x) => x.id !== d.id); CP.setQueue(CP.getQueue().filter((it) => !(it.t === 'deck' && it.id === d.id)));
      if (curId === d.id) { curId = null; CP.slides = { items: [], isSel: () => false, isLive: () => false }; CP.renderSlides(); } save(); renderList();
    }, 'Delete');
  }
  $('pptDel').onclick = () => { const d = byId(curId); if (d) remove(d); };
  const FITS = [['contain', 'Maintain (whole slide, bars if needed)'], ['auto', 'Automatic'], ['stretch', 'Stretch (fills the screen, may distort)'], ['cover', 'Zoom (fills the screen, crops the edges)']];
  function menuFor(d) {
    return [{ label: 'Go live', onClick: () => { selectDeck(d.id); goLive(); } }, { label: 'Add to queue (schedule)', onClick: () => CP.addToQueue({ t: 'deck', id: d.id }) },
      { label: 'Aspect ratio', items: FITS.map(([v, lab]) => ({ label: lab, checked: (d.fit || 'contain') === v, onClick: () => { d.fit = v; save(); if (curId === d.id) selectSlide(ix); if (isLive(d.id)) CP.setProgram(stateOf(d, CP.getProgram().slideIx)); } })) },
      { sep: true }, { label: 'Import again (after you changed the file)', disabled: !d.src, onClick: () => importOne({ path: d.src, name: d.src.split(/[\\/]/).pop() }, d) },
      { label: 'Rename\u2026', onClick: () => CP.ask('Rename', 'Name', d.name, (v) => { d.name = v; save(); renderList(); if (curId === d.id) showSlides(d); }, 'Rename') },
      { label: 'Show in folder', onClick: () => presenter.revealDeck(d.id) }, { label: 'Delete', onClick: () => remove(d) }];
  }
  CP.onInit(async () => { decks = ((await presenter.storeGet('decks', [])) || []).filter((d) => Array.isArray(d.urls) && d.urls.length); renderList(); });
  CP.getDecks = () => decks;
})();
