// Turning a PowerPoint deck into one picture per slide, by asking PowerPoint itself to export them (Windows).
const { spawn } = require('child_process');

const SCRIPT = [
  'param([string]$Src, [string]$Out, [int]$Width = 1920, [switch]$Test)',
  "$ErrorActionPreference = 'Stop'",
  '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
  '$wasRunning = [bool](Get-Process -Name POWERPNT -ErrorAction SilentlyContinue)',
  '$code = 0',
  'try { $app = New-Object -ComObject PowerPoint.Application } catch { Write-Output ("ERROR NOAPP " + $_.Exception.Message); exit 2 }',
  'try {',
  '  if ($Test) { Write-Output ("RESULT " + (@{ version = [string]$app.Version } | ConvertTo-Json -Compress)) }',
  '  else {',
  '    $pres = $app.Presentations.Open($Src, -1, 0, 0)',
  '    $sw = $pres.PageSetup.SlideWidth; $sh = $pres.PageSetup.SlideHeight',
  '    $h = [int][math]::Round($Width * $sh / $sw)',
  '    $n = $pres.Slides.Count',
  '    $notes = New-Object System.Collections.ArrayList',
  '    for ($i = 1; $i -le $n; $i++) {',
  '      $s = $pres.Slides.Item($i)',
  "      $f = Join-Path $Out ('slide-{0:D3}.jpg' -f $i)",
  "      $s.Export($f, 'JPG', $Width, $h)",
  "      $t = ''",
  '      try { foreach ($sp in $s.NotesPage.Shapes) { if ($sp.Type -eq 14 -and $sp.PlaceholderFormat.Type -eq 2) { $t = $sp.TextFrame.TextRange.Text } } } catch {}',
  '      [void]$notes.Add($t)',
  '      Write-Output ("PROGRESS " + $i + " " + $n)',
  '    }',
  '    $pres.Close()',
  '    Write-Output ("RESULT " + (@{ count = $n; w = $Width; h = $h; notes = $notes } | ConvertTo-Json -Compress -Depth 4))',
  '  }',
  '} catch { Write-Output ("ERROR FAIL " + $_.Exception.Message); $code = 3 }',
  'finally { if (-not $wasRunning) { try { $app.Quit() } catch {} } }',
  'exit $code'
].join('\r\n');

function friendlyError(kind, message) {
  const m = String(message || '');
  if (kind === 'NOAPP' || /80040154|class not registered|REGDB_E_CLASSNOTREG|retrieving the COM class factory/i.test(m)) {
    return 'Microsoft PowerPoint is not installed on this computer. Open the deck in any program, save it as a PDF, and import the PDF instead.';
  }
  if (kind === 'TIMEOUT') return 'PowerPoint took too long. Close any PowerPoint windows that are waiting for an answer and try again.';
  if (kind === 'WINDOWS') return 'Reading PowerPoint files works on Windows. Save the deck as a PDF and import the PDF instead.';
  return 'PowerPoint could not open this file' + (m ? ': ' + m : '.');
}

// Reads the lines the script prints. Returns { progress: [[i, n]...], result, error }
function parseOutput(text) {
  const out = { progress: [], result: null, error: null };
  String(text).split(/\r?\n/).forEach((line) => {
    let m;
    if ((m = line.match(/^PROGRESS (\d+) (\d+)/))) out.progress.push([+m[1], +m[2]]);
    else if ((m = line.match(/^RESULT (.+)$/))) { try { out.result = JSON.parse(m[1]); } catch (e) { out.error = { kind: 'FAIL', message: 'unreadable answer' }; } }
    else if ((m = line.match(/^ERROR (\w+) ?(.*)$/))) out.error = { kind: m[1], message: m[2] };
  });
  return out;
}

// Runs the export. `command` and `args` can be replaced (used by the tests).
function run({ src, out, width, test, onProgress, command, args, timeoutMs, script }) {
  let child = null, cancelled = false, buf = '';
  const promise = new Promise((resolve) => {
    const fs = require('fs'), os = require('os'), path = require('path');
    let file = null;
    const done = (r) => { try { if (file) fs.unlinkSync(file); } catch (e) { /* ignore */ } resolve(r); };
    try {
      let cmd = command, a = args;
      if (!cmd) {
        file = path.join(os.tmpdir(), 'lbs-export-' + Date.now() + '.ps1'); fs.writeFileSync(file, '\ufeff' + (script || SCRIPT), 'utf8');
        cmd = 'powershell.exe'; a = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file].concat(test ? ['-Test'] : ['-Src', src, '-Out', out, '-Width', String(width || 1920)]);
      }
      child = spawn(cmd, a, { windowsHide: true });
    } catch (e) { done({ ok: false, error: friendlyError('FAIL', e.message) }); return; }
    const timer = setTimeout(() => { try { child.kill(); } catch (e) { /* gone */ } done({ ok: false, error: friendlyError('TIMEOUT') }); }, timeoutMs || 10 * 60 * 1000);
    let seen = 0;
    child.stdout.on('data', (d) => { buf += d.toString('utf8'); const p = parseOutput(buf).progress; for (; seen < p.length; seen++) if (onProgress) onProgress(p[seen][0], p[seen][1]); });
    child.stderr.on('data', (d) => { buf += '\nERROR STDERR ' + d.toString('utf8').replace(/\r?\n/g, ' '); });
    child.on('error', (e) => { clearTimeout(timer); done({ ok: false, error: friendlyError('FAIL', e.message) }); });
    child.on('close', () => {
      clearTimeout(timer); if (cancelled) { done({ ok: false, cancelled: true, error: 'Cancelled.' }); return; }
      const p = parseOutput(buf);
      if (p.result && !(p.error && p.error.kind !== 'STDERR')) done(Object.assign({ ok: true }, p.result));
      else done({ ok: false, error: friendlyError(p.error && p.error.kind, p.error && p.error.message) });
    });
  });
  return { promise, cancel: () => { cancelled = true; try { if (child) child.kill(); } catch (e) { /* gone */ } } };
}
module.exports = { SCRIPT, run, parseOutput, friendlyError };
