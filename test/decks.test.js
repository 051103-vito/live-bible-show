// Tests for the PowerPoint export helper, using a pretend PowerShell (a small Node script) so no PowerPoint is needed.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const Decks = require('../decks.js');
let n = 0; const ok = (c, m) => { assert(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };

const o = Decks.parseOutput('PROGRESS 1 3\r\nPROGRESS 2 3\nnoise\nRESULT {"count":3,"w":1920,"h":1080,"notes":["a","","c"]}\n');
eq(o.progress, [[1, 3], [2, 3]]); eq(o.result.count, 3); eq(o.result.notes, ['a', '', 'c']); eq(o.error, null);
eq(Decks.parseOutput('ERROR NOAPP boom').error, { kind: 'NOAPP', message: 'boom' });
ok(/not installed/.test(Decks.friendlyError('NOAPP', 'x')), 'no PowerPoint is explained');
ok(/not installed/.test(Decks.friendlyError('FAIL', 'Retrieving the COM class factory for component with CLSID failed due to the following error: 80040154 Class not registered.')), 'COM "class not registered" is explained');
ok(/could not open this file: bad/.test(Decks.friendlyError('FAIL', 'bad')), 'other errors keep the reason');
ok(/PDF/.test(Decks.friendlyError('WINDOWS')) && /too long/.test(Decks.friendlyError('TIMEOUT')));
ok(['Presentations.Open', "Export($f, 'JPG'", 'POWERPNT', 'wasRunning', 'NotesPage', 'ConvertTo-Json'].every((s) => Decks.SCRIPT.includes(s)), 'the PowerShell script asks PowerPoint to open, export, read notes, and leaves a PowerPoint that was already open alone');
ok(!/`/.test(Decks.SCRIPT), 'no backtick escapes that could be mangled');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-')), fake = path.join(dir, 'fake.js');
fs.writeFileSync(fake, `
const mode = process.argv[2];
if (mode === 'ok') { console.log('PROGRESS 1 2'); setTimeout(() => { console.log('PROGRESS 2 2'); console.log('RESULT {"count":2,"w":1920,"h":1080,"notes":["n1","n2"]}'); }, 50); }
else if (mode === 'noapp') { console.log('ERROR NOAPP Retrieving the COM class factory 80040154'); process.exit(2); }
else if (mode === 'fail') { console.log('ERROR FAIL The file is damaged'); process.exit(3); }
else if (mode === 'slow') { setInterval(() => {}, 1000); }
else if (mode === 'stderr') { console.error('Something went wrong'); process.exit(1); }
`);
(async () => {
  const seen = [];
  let r = await Decks.run({ command: process.execPath, args: [fake, 'ok'], onProgress: (i, t) => seen.push([i, t]) }).promise;
  ok(r.ok && r.count === 2 && r.notes[1] === 'n2', 'a good run returns the slide count and notes'); eq(seen, [[1, 2], [2, 2]], 'progress is reported once per slide');
  r = await Decks.run({ command: process.execPath, args: [fake, 'noapp'] }).promise; ok(!r.ok && /not installed/.test(r.error), 'a computer without PowerPoint gets a clear message');
  r = await Decks.run({ command: process.execPath, args: [fake, 'fail'] }).promise; ok(!r.ok && /damaged/.test(r.error), 'a file PowerPoint cannot open reports why');
  r = await Decks.run({ command: process.execPath, args: [fake, 'stderr'] }).promise; ok(!r.ok, 'a crash without an answer is an error');
  r = await Decks.run({ command: process.execPath, args: [fake, 'slow'], timeoutMs: 250 }).promise; ok(!r.ok && /too long/.test(r.error), 'a stuck PowerPoint times out with advice');
  const job = Decks.run({ command: process.execPath, args: [fake, 'slow'], timeoutMs: 5000 }); setTimeout(() => job.cancel(), 150); r = await job.promise; ok(!r.ok && r.cancelled === true, 'Cancel stops the export');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('deck helper tests passed: ' + n + ' checks');
})().catch((e) => { console.error(e); process.exit(1); });
