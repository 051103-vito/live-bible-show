// Runs the real screens in a simulated browser so keystrokes and clicks can be tested.
const { JSDOM } = require('jsdom'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const kjv = JSON.parse(read('data/kjv.json')), asv = JSON.parse(read('data/asv.json')), th = JSON.parse(read('lang/thesaurus.json'));
const FILES = ['bible.js', 'bible-import.js', 'search.js', 'songparse.js', 'sample-songs.js', 'pdfslides.js', 'render.js', 'control.js', 'ui-songs.js', 'ui-media.js', 'ui-countdown.js', 'ui-decks.js', 'ui-announce.js', 'ui-themes.js', 'ui-layout.js', 'ui-services.js', 'ui-bibleimport.js', 'ui-settings.js', 'ui-player.js', 'ui-nav.js', 'ui-context.js', 'ui-boot.js'];
process.on('unhandledRejection', (e) => console.log('UNHANDLED:', e && e.stack || e));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms) { const t = Date.now(); while (Date.now() - t < (ms || 15000)) { if (fn()) return true; await wait(10); } throw new Error('timed out waiting'); }

const openDoms = [];
async function boot(opts) {
  opts = opts || {};
  openDoms.splice(0).forEach((d) => { try { d.window.close(); } catch (e) { /* closed */ } });   // stop the previous page's timers
  const html = read('control.html').replace(/<script src="[^"]+"><\/script>/g, '').replace(/<link[^>]*>/g, '');
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true }), w = dom.window;
  openDoms.push(dom);
  w.Element.prototype.scrollIntoView = () => {};
  const MP = w.HTMLMediaElement.prototype;
  MP.play = function () { this._paused = false; return Promise.resolve(); }; MP.pause = function () { this._paused = true; }; MP.load = function () {};
  Object.defineProperty(MP, 'paused', { configurable: true, get() { return this._paused !== false; } });
  Object.defineProperty(MP, 'currentTime', { configurable: true, get() { return this._ct || 0; }, set(v) { this._ct = v; } });
  const data = opts.data || {}; if (!('settings' in data) && opts.firstRun !== true) data.settings = { firstRun: false };
  const sent = [], calls = [], zooms = [], cmds = [];
  w.presenter = {
    setState: (s) => sent.push(JSON.parse(JSON.stringify(s))), getInfo: async () => ({ external: true, width: 3840, height: 2160 }), onInfo() {}, onState() {}, onUpdate: (f) => { w._upd = f; },
    appInfo: async () => ({ name: 'Live Bible Show', version: '1.0.0', packaged: false }), displays: async () => [{ id: '1', primary: true, label: 'Main 1920x1080' }, { id: '2', primary: false, label: 'Screen 3840 x 2160' }], rebuildOutput: async () => { calls.push('rebuild'); return {}; },
    storeGet: async (k, d) => (k in data ? JSON.parse(JSON.stringify(data[k])) : d), storeSet: async (k, v) => { data[k] = JSON.parse(JSON.stringify(v)); return true; },
    sessionBegin: async () => ({ crashed: !!opts.crashed, snapshot: data.session || null }),
    loadBible: async () => [kjv, asv], loadThesaurus: async () => th, pickBible: async () => opts.bibleFile || null, saveBible: async (b) => { calls.push('saveBible:' + b.version); return { ok: true }; }, removeBible: async (v) => { calls.push('removeBible:' + v); return true; }, setZoom: (f) => { zooms.push(f); }, pickDecks: async () => opts.deckFiles || [], beginDeck: async () => true, exportDeck: async (id, src) => { calls.push('export:' + src); return opts.deckResult || { ok: false, error: 'no result' }; },
    readDeckFile: async () => new Uint8Array([1, 2, 3]), saveDeckImage: async (id, n) => 'file:///decks/' + id + '/slide-' + String(n).padStart(3, '0') + '.jpg',
    removeDeck: async (id) => { calls.push('removeDeck:' + id); return true; }, revealDeck: async (id) => { calls.push('revealDeck:' + id); return true; }, cancelDeck: async () => { calls.push('cancelDeck'); return true; },
    testPowerPoint: async () => opts.pptTest || { ok: true, version: '16.0' }, onDeckProgress: (f) => { w._deckProg = f; },
    outputCmd: (c) => { cmds.push(c); }, framesOn: (on) => { calls.push('frames:' + on); }, onFrame: (f) => { w._frame = f; }, restartApp: async () => { calls.push('restart'); }, setFullscreen: async (v) => { calls.push('fullscreen:' + v); }, mediaStatus() {}, onMediaStatus: (f) => { w._status = f; }, revealFile: async (f) => { calls.push('reveal:' + f); return true; },
    pickSongFiles: async () => opts.files || [], pickSongFolder: async () => opts.files || [], importMedia: async () => opts.media || [], removeMedia: async () => true,
    backupExport: async () => ({ ok: true }), backupImport: async () => ({ ok: true }), reload: async () => { calls.push('reload'); },
    updateCheck: async () => ({ ok: opts.canUpdate !== false }), updateDownload: async () => { calls.push('download'); }, updateInstall: async () => { calls.push('install'); }
  };
  w.addEventListener('error', (e) => console.log('PAGE ERROR:', e.message));
  // a pretend PDF reader and canvas, so PDF import can be tested without a real browser
  w.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.resolve({ numPages: 2, getPage: async () => ({ getViewport: ({ scale }) => ({ width: 612 * scale, height: 792 * scale }), render: () => ({ promise: Promise.resolve() }), cleanup() {} }) }) }) };
  w.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, fillStyle: '' }); w.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,AAAA';
  FILES.forEach((f) => w.eval(read(f)));
  await until(() => w.CP && w.CP.ready);
  const $ = (id) => w.document.getElementById(id), CP = w.CP;
  const key = (k, o, el) => { const t = el || w.document.activeElement || w.document.body; const e = new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})); t.dispatchEvent(e); return e; };
  const typeStr = (s) => [...s].forEach((c) => key(c));
  const btn = (text, scope) => [...(scope || w.document).querySelectorAll('button')].find((b) => b.textContent.trim().includes(text));
  const modalBtn = (text) => { const m = $('modalRoot').lastElementChild; const all = m ? [...m.querySelectorAll('button')] : []; return all.find((b) => b.textContent.trim() === text) || all.find((b) => b.textContent.includes(text)); };
  const modals = () => $('modalRoot').children.length;
  const last = () => sent[sent.length - 1];
  const hi = () => { const q = $('q'); return q.value.slice(q.selectionStart, q.selectionEnd); };
  const step = () => [...$('steps').children].findIndex((s) => s.classList.contains('on'));
  return { w, dom, CP, $, data, sent, calls, zooms, cmds, key, typeStr, btn, modalBtn, modals, last, hi, step, wait, until };
}
module.exports = { boot, wait, until, kjv, asv };
