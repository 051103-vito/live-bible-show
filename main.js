const { app, BrowserWindow, screen, ipcMain, dialog, Menu, session, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const info = require('./app-info.json');
const { createStore, decodeText } = require('./store.js');
const faststart = require('./faststart.js');
const decks = require('./decks.js');

// The data folder name never changes, even if the app is renamed, so renaming never loses anyone's songs.
app.setPath('userData', path.join(app.getPath('appData'), info.dataFolder || 'lectern'));
const userDir = app.getPath('userData');
const store = createStore(path.join(userDir, 'data'));
const mediaDir = path.join(userDir, 'media'), bibleDir = path.join(userDir, 'bibles'), logFile = path.join(userDir, 'log.txt');
const decksDir = path.join(userDir, 'decks');
[mediaDir, bibleDir, decksDir].forEach((d) => fs.mkdirSync(d, { recursive: true }));
const log = (m) => { try { fs.appendFileSync(logFile, new Date().toISOString() + ' ' + m + '\n'); } catch (e) { /* no log */ } };
process.on('uncaughtException', (e) => log('uncaught ' + (e && e.stack || e)));

// If videos show a white or green picture on some graphics cards, Settings can switch to software video decoding.
{ const early = store.get('settings', {}) || {}; if (early.softwareVideo) app.commandLine.appendSwitch('disable-accelerated-video-decode'); }
// Keep drawing smoothly even when another window is on top (stops video from freezing or stuttering)
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
let control = null, output = null, state = { mode: 'black' }, rebuildTimer = null, autoUpdater = null;
const settings = () => store.get('settings', {}) || {};

// ---------- displays ----------
function displays() { const p = screen.getPrimaryDisplay(); return screen.getAllDisplays().map((d) => ({ id: String(d.id), primary: d.id === p.id, w: Math.round(d.size.width * d.scaleFactor), h: Math.round(d.size.height * d.scaleFactor), label: (d.id === p.id ? 'Main screen' : 'Screen') + ' ' + Math.round(d.size.width * d.scaleFactor) + ' \u00d7 ' + Math.round(d.size.height * d.scaleFactor) })); }
function findOutputDisplay() {
  const all = screen.getAllDisplays(), primary = screen.getPrimaryDisplay(), want = settings().outputDisplay;
  if (want && want !== 'auto') { const d = all.find((x) => String(x.id) === String(want)); if (d && d.id !== primary.id) return d; }
  return all.find((d) => d.id !== primary.id) || null;      // the HDMI splitter shows up as one extra screen
}
function outputInfo() { const d = findOutputDisplay(); return d ? { external: true, width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) } : { external: false, width: 960, height: 540 }; }
function send(ch, payload) { if (control && !control.isDestroyed()) control.webContents.send(ch, payload); }

function createOutput() {
  if (output && !output.isDestroyed()) output.destroy();
  const d = findOutputDisplay();
  output = new BrowserWindow({ width: 960, height: 540, backgroundColor: '#000000', autoHideMenuBar: true, title: info.name + ' output', frame: !d, webPreferences: { preload: path.join(__dirname, 'preload.js'), autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false } });
  if (d) { output.setBounds(d.bounds); output.setFullScreen(true); }
  output.loadFile('output.html');
  output.webContents.on('did-finish-load', () => output.webContents.send('state', state));
  output.webContents.on('render-process-gone', () => { log('output process gone'); setTimeout(createOutput, 500); });
  send('output-info', outputInfo());
}
// Cables get unplugged and splitters power on late: rebuild the output whenever the screens change.
function scheduleRebuild() { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(createOutput, 600); }

function createControl() {
  control = new BrowserWindow({ width: 1440, height: 900, minWidth: 1100, minHeight: 680, show: false, backgroundColor: '#0a0908', autoHideMenuBar: true, title: info.name, webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false } });
  // Always open big: maximized (or true full screen if chosen in Settings). Never minimized.
  let shown = false;
  const showBig = () => { if (shown || !control || control.isDestroyed()) return; shown = true; const s = store.get('settings', {}) || {}; if (s.startFullscreen) control.setFullScreen(true); else control.maximize(); control.show(); control.focus(); };
  control.once('ready-to-show', showBig); setTimeout(showBig, 5000);
  control.loadFile('control.html');
  control.webContents.on('did-finish-load', () => send('output-info', outputInfo()));
  control.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F12') control.webContents.toggleDevTools(); if (i.type === 'keyDown' && i.key === 'F11') { control.setFullScreen(!control.isFullScreen()); e.preventDefault(); } });   // F12 shows the developer tools if something needs investigating
  control.webContents.on('render-process-gone', (_e, d) => { log('control process gone: ' + d.reason); setTimeout(() => { if (control && !control.isDestroyed()) control.reload(); }, 400); });
  control.on('closed', () => app.quit());
}

// ---------- updates (GitHub Releases) ----------
function setupUpdater() {
  try { autoUpdater = require('electron-updater').autoUpdater; } catch (e) { return; }
  autoUpdater.autoDownload = false; autoUpdater.autoInstallOnAppQuit = true; autoUpdater.logger = null;
  autoUpdater.on('update-available', (i) => send('update', { state: 'available', version: i.version }));
  autoUpdater.on('update-not-available', () => send('update', { state: 'none' }));
  autoUpdater.on('download-progress', (p) => send('update', { state: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (i) => send('update', { state: 'ready', version: i.version }));
  autoUpdater.on('checking-for-update', () => send('update', { state: 'checking' }));
  autoUpdater.on('error', (e) => { log('updater ' + e); send('update', { state: 'error', message: String((e && e.message) || e).split('\n')[0].slice(0, 300) }); });
}
const canUpdate = () => !!autoUpdater && app.isPackaged;

// ---------- IPC ----------
// The control window sends play, pause and seek commands to the output; the output reports progress back.
ipcMain.on('output-cmd', (_e, c) => { if (output && !output.isDestroyed()) output.webContents.send('cmd', c); });
ipcMain.on('media-status', (_e, s) => send('media-status', s));
// While a video is live, take a small picture of what the output window really shows twice a second and send it to the control window.
let frameTimer = null;
function framesOn(on) {
  clearInterval(frameTimer); frameTimer = null; if (!on) return;
  frameTimer = setInterval(() => {
    if (!output || output.isDestroyed()) return;
    output.webContents.capturePage().then((img) => {
      if (img.isEmpty()) return; const small = img.resize({ width: 320 }), bmp = small.toBitmap(); let sum = 0, n = 0;
      for (let i = 0; i < bmp.length; i += 16) { sum += bmp[i] * 0.11 + bmp[i + 1] * 0.59 + bmp[i + 2] * 0.3; n++; }
      send('output-frame', { url: small.toDataURL(), lum: Math.round(sum / n / 2.55) });
    }).catch(() => {});
  }, 500);
}
ipcMain.on('frames', (_e, on) => framesOn(!!on));
ipcMain.handle('win:fullscreen', (_e, on) => { if (control && !control.isDestroyed()) { control.setFullScreen(!!on); if (!on) control.maximize(); } return true; });
ipcMain.handle('app:restart', () => { app.relaunch(); app.exit(0); return true; });
ipcMain.on('set-state', (_e, next) => { state = next; if (output && !output.isDestroyed()) output.webContents.send('state', state); });
ipcMain.handle('get-info', () => outputInfo());
ipcMain.handle('app:info', () => ({ name: info.name, tagline: info.tagline, version: app.getVersion(), packaged: app.isPackaged, repo: info.owner + '/' + info.repo }));
ipcMain.handle('displays:list', () => displays());
ipcMain.handle('output:rebuild', () => { createOutput(); return outputInfo(); });
ipcMain.handle('store:get', (_e, k, d) => store.get(k, d));
ipcMain.handle('store:set', (_e, k, v) => store.set(k, v));
ipcMain.handle('session:begin', () => store.begin());
ipcMain.handle('bible:load', () => {
  const read = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => { try { return JSON.parse(decodeText(fs.readFileSync(path.join(dir, f)))); } catch (e) { log('bible ' + f + ' ' + e); return null; } }).filter(Boolean) : [];
  const bundled = read(path.join(__dirname, 'data')).sort((a, b) => (a.version === 'KJV' ? -1 : b.version === 'KJV' ? 1 : a.version.localeCompare(b.version)));
  const mine = read(bibleDir).map((b) => Object.assign(b, { user: true }));
  return bundled.concat(mine);
});
ipcMain.handle('lang:load', () => JSON.parse(fs.readFileSync(path.join(__dirname, 'lang', 'thesaurus.json'), 'utf8')));

ipcMain.handle('songs:pickFiles', async () => {
  const r = await dialog.showOpenDialog(control, { title: 'Import songs', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Text files', extensions: ['txt'] }, { name: 'All files', extensions: ['*'] }] });
  if (r.canceled) return [];
  return r.filePaths.map((p) => ({ name: path.basename(p), text: decodeText(fs.readFileSync(p)) }));
});
ipcMain.handle('songs:pickFolder', async () => {
  const r = await dialog.showOpenDialog(control, { title: 'Import every .txt in a folder', properties: ['openDirectory'] });
  if (r.canceled) return [];
  return fs.readdirSync(r.filePaths[0]).filter((f) => /\.txt$/i.test(f)).map((f) => ({ name: f, text: decodeText(fs.readFileSync(path.join(r.filePaths[0], f))) }));
});
const KIND = { '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.gif': 'image', '.webp': 'image', '.bmp': 'image', '.mp4': 'video', '.webm': 'video', '.mov': 'video', '.m4v': 'video', '.ogv': 'video' };
ipcMain.handle('media:import', async () => {
  const r = await dialog.showOpenDialog(control, { title: 'Import images and videos', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Images and videos', extensions: Object.keys(KIND).map((k) => k.slice(1)) }] });
  if (r.canceled) return [];
  return r.filePaths.filter((p) => KIND[path.extname(p).toLowerCase()]).map((p) => {
    const ext = path.extname(p).toLowerCase(), id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), dest = path.join(mediaDir, id + ext);
    let fast = false;
    if (KIND[ext] === 'video' && /\.(mp4|m4v|mov)$/.test(ext)) { try { fast = faststart.convert(p, dest).changed; } catch (e) { log('faststart ' + e); fs.copyFileSync(p, dest); } } else fs.copyFileSync(p, dest);      // videos get their index moved to the front so they start at once
    return { id, name: path.basename(p, path.extname(p)), kind: KIND[ext], url: pathToFileURL(dest).href, file: dest, fast };
  });
});
// ---- PowerPoint decks: each slide becomes one picture ----
const deckId = (id) => (/^[A-Za-z0-9]{3,40}$/.test(id || '') ? id : null);
const slideFile = (id, i) => path.join(decksDir, id, 'slide-' + String(i).padStart(3, '0') + '.jpg');
const slideUrls = (id, count) => Array.from({ length: count }, (_, k) => k + 1).filter((i) => fs.existsSync(slideFile(id, i))).map((i) => pathToFileURL(slideFile(id, i)).href);
let deckJob = null;
ipcMain.handle('deck:pick', async () => {
  const r = await dialog.showOpenDialog(control, { title: 'Import a PowerPoint or PDF', properties: ['openFile', 'multiSelections'], filters: [{ name: 'PowerPoint or PDF', extensions: ['pptx', 'ppt', 'pps', 'ppsx', 'pdf'] }, { name: 'All files', extensions: ['*'] }] });
  if (r.canceled) return [];
  return r.filePaths.map((p) => ({ path: p, name: path.basename(p) }));
});
ipcMain.handle('deck:begin', (_e, id) => { id = deckId(id); if (!id) return false; fs.rmSync(path.join(decksDir, id), { recursive: true, force: true }); fs.mkdirSync(path.join(decksDir, id), { recursive: true }); return true; });
ipcMain.handle('deck:export', async (_e, id, src) => {
  id = deckId(id); if (!id || !/\.(pptx?|pps|ppsx)$/i.test(src || '') || !fs.existsSync(src)) return { ok: false, error: 'That PowerPoint file could not be found.' };
  if (process.platform !== 'win32') return { ok: false, error: decks.friendlyError('WINDOWS') };
  const out = path.join(decksDir, id); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  deckJob = decks.run({ src, out, width: 1920, onProgress: (i, n) => send('deck-progress', { i, n }) });
  const r = await deckJob.promise; deckJob = null; if (!r.ok) return r;
  const urls = slideUrls(id, r.count); if (!urls.length) return { ok: false, error: 'PowerPoint did not produce any slide pictures.' };
  return { ok: true, count: urls.length, w: r.w, h: r.h, notes: r.notes || [], urls };
});
ipcMain.handle('deck:readFile', (_e, p) => { if (!/\.pdf$/i.test(p || '') || !fs.existsSync(p)) return null; return fs.readFileSync(p); });
ipcMain.handle('deck:saveImage', (_e, id, index, dataUrl) => {
  id = deckId(id); const m = /^data:image\/jpeg;base64,(.+)$/.exec(dataUrl || ''); if (!id || !m || !(index >= 1 && index <= 2000)) return null;
  fs.mkdirSync(path.join(decksDir, id), { recursive: true }); fs.writeFileSync(slideFile(id, index), Buffer.from(m[1], 'base64')); return pathToFileURL(slideFile(id, index)).href;
});
ipcMain.handle('deck:remove', (_e, id) => { id = deckId(id); if (id) fs.rmSync(path.join(decksDir, id), { recursive: true, force: true }); return true; });
ipcMain.handle('deck:reveal', (_e, id) => { id = deckId(id); if (id && fs.existsSync(path.join(decksDir, id))) shell.openPath(path.join(decksDir, id)); return true; });
ipcMain.handle('deck:cancel', () => { if (deckJob) deckJob.cancel(); return true; });
ipcMain.handle('deck:test', async () => { if (process.platform !== 'win32') return { ok: false, error: decks.friendlyError('WINDOWS') }; return decks.run({ test: true, timeoutMs: 60000 }).promise; });
ipcMain.handle('media:reveal', (_e, file) => { if (file && path.dirname(file) === mediaDir) shell.showItemInFolder(file); return true; });
ipcMain.handle('media:remove', (_e, file) => { try { if (file && path.dirname(file) === mediaDir) fs.unlinkSync(file); } catch (e) { /* already gone */ } return true; });
// Adding a Bible: the system file window opens, the chosen file is read here and parsed on screen (XML or JSON).
ipcMain.handle('bible:pick', async () => {
  const r = await dialog.showOpenDialog(control, { title: 'Import a Bible', properties: ['openFile'], filters: [{ name: 'Bible files (XML or JSON)', extensions: ['xml', 'json'] }, { name: 'All files', extensions: ['*'] }] });
  if (r.canceled || !r.filePaths.length) return null;
  try { return { name: path.basename(r.filePaths[0]), text: decodeText(fs.readFileSync(r.filePaths[0])) }; } catch (e) { return { name: path.basename(r.filePaths[0]), error: String(e.message || e) }; }
});
ipcMain.handle('bible:save', (_e, b) => {
  try {
    if (!b || !/^[A-Z0-9]{2,8}$/.test(b.version || '') || !Array.isArray(b.books) || b.books.length !== 66) return { ok: false, error: 'That Bible could not be saved.' };
    const bundled = fs.readdirSync(path.join(__dirname, 'data')).filter((f) => f.endsWith('.json')).map((f) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'data', f), 'utf8')).version; } catch (e) { return ''; } });
    if (bundled.includes(b.version)) return { ok: false, error: b.version + ' is already included. Choose another short name.' };
    fs.writeFileSync(path.join(bibleDir, b.version + '.json'), JSON.stringify({ version: b.version, name: b.name, books: b.books }));
    return { ok: true };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
});
ipcMain.handle('bible:remove', (_e, version) => { try { if (/^[A-Z0-9]{2,8}$/.test(version || '')) fs.unlinkSync(path.join(bibleDir, version + '.json')); return true; } catch (e) { return false; } });
ipcMain.handle('backup:export', async () => {
  const r = await dialog.showSaveDialog(control, { title: 'Save a backup', defaultPath: info.name + '-backup-' + new Date().toISOString().slice(0, 10) + '.json', filters: [{ name: 'Backup', extensions: ['json'] }] });
  if (r.canceled) return { ok: false, canceled: true };
  const bundle = { app: info.name, made: new Date().toISOString(), data: {} };
  store.keys().filter((k) => k !== 'session').forEach((k) => { bundle.data[k] = store.get(k); });
  fs.writeFileSync(r.filePath, JSON.stringify(bundle));
  return { ok: true, path: r.filePath };
});
ipcMain.handle('backup:import', async () => {
  const r = await dialog.showOpenDialog(control, { title: 'Restore a backup', properties: ['openFile'], filters: [{ name: 'Backup', extensions: ['json'] }] });
  if (r.canceled) return { ok: false, canceled: true };
  try {
    const b = JSON.parse(decodeText(fs.readFileSync(r.filePaths[0])));
    if (!b || !b.data || typeof b.data !== 'object') throw new Error('This is not a backup file.');
    Object.keys(b.data).forEach((k) => store.set(k, b.data[k]));
    return { ok: true };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
});
ipcMain.handle('update:check', () => { if (!canUpdate()) return { ok: false }; autoUpdater.checkForUpdates().catch((e) => log('check ' + e)); return { ok: true }; });
ipcMain.handle('update:download', () => { if (canUpdate()) autoUpdater.downloadUpdate().catch((e) => log('download ' + e)); return true; });
ipcMain.handle('update:install', () => { if (canUpdate()) autoUpdater.quitAndInstall(false, true); return true; });
ipcMain.handle('app:reload', () => { if (control) control.reload(); return true; });

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'local-fonts'));      // lets the theme editor list installed fonts
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'local-fonts');
  Menu.setApplicationMenu(null);          // no built-in menu: keeps its zoom keys from fighting the size slider
  createControl(); createOutput(); setupUpdater();
  screen.on('display-added', scheduleRebuild); screen.on('display-removed', scheduleRebuild); screen.on('display-metrics-changed', scheduleRebuild);
  if (settings().updates !== false) setTimeout(() => { if (canUpdate()) autoUpdater.checkForUpdates().catch((e) => log('check ' + e)); }, 8000);
});
app.on('before-quit', () => store.end());          // a clean exit removes the "running" flag
app.on('window-all-closed', () => app.quit());
