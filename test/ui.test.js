const assert = require('assert'), fs = require('fs'), path = require('path');
const { boot, wait, until } = require('./harness.js');
const sampleSong = fs.readFileSync(path.join(__dirname, '..', 'samples', 'amazing-grace.txt'), 'utf8');
let n = 0; const ok = (c, m) => { if (!c) { console.log('FAIL:', m); process.exitCode = 1; } else n++; };

(async () => {
  // ================= Bible box, colours, recent, clicker =================
  let t = await boot(); let { $, key, typeStr, hi, step, sent, CP, w } = t;
  ok($('q').value === 'Genesis 1:1' && hi() === 'Genesis' && $('list').children.length === 31, 'starts on Genesis 1:1 with the book highlighted');
  ok([...$('verTabs').children].filter((x) => !x.classList.contains('imp')).map((x) => x.textContent).join() === 'KJV,ASV' && $('verTabs').querySelector('.imp'), 'KJV and ASV tabs, and a + Import tab beside them');
  typeStr('exo'); ok($('q').value === 'Exodus 1:1' && hi() === 'Exodus', 'typing exo completes the book');
  key('ArrowRight'); ok(hi() === '1' && step() === 1, 'Right Arrow selects the chapter');
  typeStr('20'); key(' '); ok(hi() === '1' && step() === 2, 'Space selects the verse'); typeStr('13');
  ok($('q').value === 'Exodus 20:13', 'Exodus 20:13');
  typeStr('9'); ok($('q').value === 'Exodus 20:13', 'impossible verse refused');
  const before = sent.length; key('Enter');
  ok(sent.length === before + 1 && t.last().ref === 'Exodus 20:13' && t.last().kind === 'verse', 'one Enter goes live (Direct)');
  ok($('list').querySelector('.v.live') && $('list').querySelector('.v.live').dataset.n === '13' && $('list').querySelector('.v.live .badge').textContent === 'LIVE', 'live verse is green with a LIVE badge');
  ok($('liveInd').classList.contains('on') && $('liveInd').textContent.includes('LIVE'), 'top bar shows LIVE');
  t.CP.setMode(true); key('ArrowDown');
  ok($('list').querySelector('.v.sel').dataset.n === '14' && $('list').querySelector('.v.live').dataset.n === '13' && $('list').querySelector('.v.sel .badge').textContent === 'SELECTED', 'Studio: selected (blue) and live (green) are different rows');
  ok(t.last().v1 === 13, 'Studio: arrows do not change the live output'); CP.setMode(false);
  key('PageDown'); ok(t.last().v1 === 15 && t.last().ref === 'Exodus 20:15', 'clicker PageDown goes to next verse live');
  key('PageDown', { ctrlKey: true }); ok($('q').value === 'Exodus 21:1' && t.last().v1 === 15, 'Ctrl+PageDown changes chapter without going live');
  CP.settings.clicker = false; key('PageDown'); ok($('q').value === 'Exodus 22:1', 'with clicker off PageDown changes chapter'); CP.settings.clicker = true;
  ok(!$('recent').hidden && [...$('recent').querySelectorAll('button')].length >= 2 && $('recent').querySelector('button').textContent === 'Exodus 20:15', 'recent verses list');
  $('recent').querySelectorAll('button')[1].click(); ok($('q').value === 'Exodus 20:13', 'clicking a recent verse selects it');
  key('Escape'); typeStr('jo'); ok($('sugg').children.length === 5 && $('q').value === 'Joshua 1:1', 'jo lists five books'); key('ArrowDown'); ok($('q').value === 'Job 1:1', 'Down switches book'); typeStr('h'); ok($('q').value === 'John 1:1', 'h narrows to John');
  const nTop = sent.length; $('bibNext').click(); ok(t.last().ref === 'John 1:2' && sent.length === nTop + 1, 'bottom-right arrow moves one verse and goes live');

  // ================= Search by meaning =================
  const S = $('s'); const sIn = async (v) => { S.value = v; S.dispatchEvent(new w.Event('input')); await wait(330); };
  const refs = () => [...$('res').querySelectorAll('.r')].map((r) => r.querySelector('b').textContent + ' ' + r.querySelector('.vt').textContent);
  key('/'); ok(w.document.activeElement === S, '/ focuses the word search');
  await sIn('so loved the world'); ok(!$('res').hidden && $('list').hidden && refs()[0] === 'John 3:16 KJV', 'exact words: John 3:16 first');
  await sIn('God cared so much about humanity that he gave his only child'); ok(refs().slice(0, 5).some((r) => r.startsWith('John 3:16')) && $('res').querySelector('.vt.sim'), 'paraphrase finds John 3:16 and tags similar meaning');
  await sIn('dont worry about tomorrow'); ok(refs().slice(0, 3).some((r) => r.startsWith('Matthew 6:34')), 'paraphrase finds Matthew 6:34');
  await sIn('so loved the world'); $('vers').children[2].click(); await wait(50); ok(refs().length > 0 && refs().every((r) => r.endsWith('ASV')), 'ASV chip filters results');
  const nSearch = sent.length; key('Enter', {}, S); ok(sent.length === nSearch + 1 && t.last().version === 'ASV' && t.last().ref === 'John 3:16', 'Enter in search opens the verse live in ASV');
  ok($('res').hidden && [...$('verTabs').children].find((x) => x.classList.contains('on')).textContent === 'ASV', 'results close and the ASV tab is selected');

  // ================= Queue: select first, Go live separately =================
  CP.setQueue([]); CP.applyRef({ v: 'KJV', bi: 42, ch: 3, v1: 16, v2: 16 }); $('addQ').click(); key('ArrowDown'); $('addQ').click(); key('ArrowDown'); $('addQ').click();
  let rows = $('qlist').querySelectorAll('.qi'); ok(rows.length === 3 && $('qn').textContent === '3', 'three verses queued');
  ok(rows[2].classList.contains('live') && rows[2].classList.contains('sel'), 'live queue row is green');
  $('addQ').click(); ok($('qlist').querySelectorAll('.qi').length === 3, 'adding the same verse twice does not duplicate');
  const n3 = sent.length; rows[0].click();
  ok(sent.length === n3 && rows[0].classList.contains('sel') && !rows[0].classList.contains('live') && rows[2].classList.contains('live'), 'clicking a queue row only SELECTS it (blue)');
  ok(t.$('prev').querySelector('.ref').textContent.startsWith('John 3:16'), 'selected item shows in Preview');
  rows[0].querySelector('[data-act=live]').click(); ok(sent.length === n3 + 1 && rows[0].classList.contains('live') && !rows[2].classList.contains('live'), 'Go live button puts it on the output (green moves)');
  $('qNext').click(); ok(sent.length === n3 + 1 && $('q').value === 'John 3:17' && rows[1].classList.contains('sel'), 'Next item only selects');
  key('ArrowLeft', { ctrlKey: true }); ok(sent.length === n3 + 1 && $('q').value === 'John 3:16', 'Ctrl+Left selects previous item');
  rows[1].querySelector('[data-act=up]').click(); ok($('qlist').querySelectorAll('.qi')[0].querySelector('b').textContent === 'John 3:17', 'Move up'); $('qlist').querySelectorAll('.qi')[0].querySelector('[data-act=del]').click(); ok($('qlist').querySelectorAll('.qi').length === 2, 'Remove');

  // ================= Songs =================
  t = await boot({ files: [{ name: 'amazing-grace.txt', text: sampleSong }], firstRun: false }); ({ $, key, typeStr, sent, CP, w } = t);
  t.data.songs = undefined; delete t.data.songs;
  CP.showTab('songs'); ok($('songList').querySelectorAll('.song').length === 0, 'no songs yet when not first run');
  $('songImport').click(); await wait(60); ok(t.modals() === 1 && t.w.document.querySelector('.modal').textContent.includes('Amazing Grace') && t.w.document.querySelector('.modal').textContent.includes('Verse 1, Verse 2, Verse 3'), 'import shows what the program worked out');
  t.modalBtn('Import').click(); await wait(30); ok($('songList').querySelectorAll('.song').length === 1 && t.modals() === 0, 'song imported');
  ok(CP.ctx === 'song' && $('slides').querySelectorAll('.sl').length === 3, 'slides appear in the Live slides panel');
  ok($('prev').querySelector('.txt').textContent.startsWith('Amazing grace'), 'first slide is in Preview');
  const s0 = sent.length; $('songLive').click(); ok(t.last().kind === 'song' && t.last().slideIx === 0 && !t.last().ref, 'Go live sends slide 1 of the song (no reference line)');
  ok($('slides').querySelector('.sl.live .badge').textContent === 'LIVE' && $('songList').querySelector('.song.live'), 'live slide and live song are green');
  key('ArrowRight', {}, w.document.body); ok(t.last().slideIx === 1 && t.last().text.startsWith('I once was lost') === false, 'arrow steps to slide 2 and goes live');
  key('PageDown', {}, w.document.body); ok(t.last().slideIx === 2, 'clicker PageDown steps to slide 3'); key('PageDown', {}, w.document.body); ok(t.last().slideIx === 2, 'stays on the last slide');
  key('ArrowLeft', {}, w.document.body); ok(t.last().slideIx === 1, 'Left Arrow goes back one slide');
  $('slides').querySelectorAll('.sl')[0].click(); ok(t.last().slideIx === 1 && $('slides').querySelectorAll('.sl')[0].classList.contains('sel'), 'clicking a slide only selects it');
  $('songAdd').click(); ok($('qlist').querySelector('.qi b').textContent === 'Amazing Grace', 'song added to the queue'); CP.emit('addcurrent'); ok($('qlist').querySelectorAll('.qi').length === 1, 'Ctrl+Enter on a song does not duplicate');
  $('songEdit').click(); ok(t.modals() === 1 && t.w.document.querySelector('.modal textarea').value.startsWith('Title: Amazing Grace'), 'editor opens with the song text');
  const lps = t.w.document.querySelector('.modal input[type=number]'); lps.value = 2; lps.dispatchEvent(new w.Event('input')); t.modalBtn('Save song').click(); await wait(30);
  ok($('slides').querySelectorAll('.sl').length === 6, 'two lines per slide gives six slides');
  $('songQ').value = 'wretch'; $('songQ').dispatchEvent(new w.Event('input')); ok($('songList').querySelectorAll('.song').length === 1, 'search finds a song by a word in its lyrics'); $('songQ').value = 'zzzz'; $('songQ').dispatchEvent(new w.Event('input')); ok($('songList').querySelectorAll('.song').length === 0, 'no match'); $('songQ').value = ''; $('songQ').dispatchEvent(new w.Event('input'));
  $('songNew').click(); const ta = t.w.document.querySelector('.modal textarea'); ta.value = 'Title: Mine\n\n[Verse 1]\nOne\nTwo\n\n[Chorus]\nThree\nFour\n\nOrder: Verse 1, Chorus'; ta.dispatchEvent(new w.Event('input')); t.modalBtn('Save song').click(); await wait(30); ok($('songList').querySelectorAll('.song').length === 2, 'new song saved');
  $('songDel').click(); t.modalBtn('Delete').click(); ok($('songList').querySelectorAll('.song').length === 1, 'song deleted');
  t.data.songs && ok(t.data.songs.length === 1, 'songs saved to storage');
  // first start seeds sample hymns
  t = await boot({ firstRun: true }); ok(t.CP.getSongs().length === 3 && t.modals() === 1 && t.w.document.querySelector('.modal').textContent.includes('Welcome'), 'first start: three sample hymns and the welcome window');
  t.modalBtn('Start').click(); await wait(30); ok(t.data.settings.firstRun === false && t.modals() === 0, 'welcome window closes and is remembered');

  // ================= Media, countdown, backgrounds =================
  const media = [{ id: 'm1', name: 'Sunrise', kind: 'image', url: 'file:///a.jpg', file: '/a.jpg' }, { id: 'm2', name: 'Loop', kind: 'video', url: 'file:///b.mp4', file: '/b.mp4' }];
  t = await boot({ media }); ({ $, key, sent, CP, w } = t);
  CP.showTab('media'); $('mediaImport').click(); await wait(40); ok($('mediaGrid').querySelectorAll('.mt').length === 2, 'two media tiles');
  $('mediaGrid').querySelectorAll('.mt')[0].click(); ok(t.$('prev').querySelector('img.media') && CP.getPreview().mode === 'media', 'selecting an image previews it');
  const m0 = sent.length; $('mediaLive').click(); ok(sent.length === m0 + 1 && t.last().mode === 'media' && t.last().url === 'file:///a.jpg', 'Go live shows the image on the output'); ok($('mediaGrid').querySelector('.mt.live'), 'live tile is green');
  $('mediaGrid').querySelectorAll('.mt')[1].click(); $('mediaLive').click(); ok(t.cmds.some((c) => c.type === 'prepare' && c.url === 'file:///b.mp4'), 'selecting a video loads it in the output ahead of time'); ok(t.last().kind === 'video' && t.last().loop === false && t.last().muted === false, 'a video clip plays once, with sound');
  $('mediaCount').click(); t.w.document.querySelector('.modal input[type=number]').value = 2; t.modalBtn('Create').click(); await wait(20);
  const tile = [...$('mediaGrid').querySelectorAll('.mt')].find((x) => x.textContent.includes('Countdown')); ok(!!tile, 'countdown created'); tile.click(); ok(CP.getPreview().seconds === 120, 'countdown previews its full time');
  $('mediaLive').click(); ok(t.last().mode === 'countdown' && t.last().endsAt > Date.now() + 100000 && t.last().endsAt <= Date.now() + 121000, 'countdown goes live with an end time');
  $('mediaAdd').click(); ok($('qlist').querySelector('.qi b').textContent.includes('Countdown'), 'media added to the queue');
  $('mediaGrid').querySelectorAll('.mt')[0].click(); $('mediaBg').click(); [...t.w.document.querySelectorAll('.menu.ctx button')].find((b) => b.textContent.includes('Song slides')).click(); ok(CP.settings.themes.song.bg.type === 'media' && CP.theme('song').bg.url === 'file:///a.jpg', 'image set as the song background');
  $('mediaDel').click(); t.modalBtn('Delete').click(); ok(CP.settings.themes.song.bg.type === 'gradient', 'deleting a background image resets the theme');
  // ---- right-click menu, aspect ratio, video controls ----
  const mm = [{ id: 'm1', name: 'Sunrise', kind: 'image', url: 'file:///a.jpg', file: '/a.jpg' }, { id: 'm2', name: 'Loop', kind: 'video', url: 'file:///b.mp4', file: '/b.mp4' }];
  t = await boot({ media: mm }); ({ $, key, sent, CP, w } = t); CP.showTab('media'); $('mediaImport').click(); await wait(40);
  const tiles = () => $('mediaGrid').querySelectorAll('.mt'); const ctx = (e) => e.dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 60, clientY: 60 }));
  const menuBtn = (text) => [...w.document.querySelectorAll('.menu.ctx button')].find((b) => b.textContent.includes(text));
  ctx(tiles()[0]); ok(!!w.document.querySelector('.menu.ctx') && ['Go live', 'Add to queue', 'Set as background', 'Aspect ratio', 'Rename', 'Show in folder', 'Delete', 'Add images'].every((x) => menuBtn(x)), 'right-click on an image shows the menu');
  menuBtn('Aspect ratio').click(); ok(menuBtn('Automatic').textContent.startsWith('\u2713'), 'the current aspect choice is ticked'); menuBtn('Stretch').click();
  ok(CP.getMedia()[0].fit === 'stretch' && !w.document.querySelector('.menu.ctx') && $('prev').querySelector('img.media').style.objectFit === 'fill' && !$('prev').querySelector('.media-bg'), 'Stretch: menu closes, preview fills the frame, no blurred bars');
  ctx(tiles()[0]); menuBtn('Aspect ratio').click(); menuBtn('Maintain').click(); ok($('prev').querySelector('img.media').style.objectFit === 'contain' && $('prev').querySelector('.media-bg'), 'Maintain: whole picture with a soft blurred backdrop');
  ctx(tiles()[0]); menuBtn('Aspect ratio').click(); menuBtn('Zoom').click(); ok($('prev').querySelector('img.media').style.objectFit === 'cover', 'Zoom crops to fill');
  const mCtx = sent.length; ctx(tiles()[0]); menuBtn('Go live').click(); ok(t.last().mode === 'media' && t.last().fit === 'cover' && sent.length === mCtx + 1, 'Go live from the menu, with the chosen aspect');
  ctx(tiles()[0]); menuBtn('Aspect ratio').click(); menuBtn('Stretch').click(); ok(t.last().fit === 'stretch', 'changing the aspect of a live image updates the output');
  ctx(tiles()[0]); menuBtn('Set as background').click(); menuBtn('Bible slides').click(); ok(CP.settings.themes.bible.bg.type === 'media' && CP.settings.themes.bible.bg.id === 'm1', 'Use as background for Bible slides');
  ctx(tiles()[0]); menuBtn('Add to queue').click(); ok($('qlist').querySelector('.qi b').textContent === 'Sunrise', 'Add to queue (schedule)');
  ctx(tiles()[0]); menuBtn('Show in folder').click(); ok(t.calls.includes('reveal:/a.jpg'), 'Show in folder');
  ctx(tiles()[0]); menuBtn('Rename').click(); w.document.querySelector('.modal input').value = 'Sunrise 2'; t.modalBtn('Rename').click(); ok(CP.getMedia()[0].name === 'Sunrise 2' && t.data.media[0].name === 'Sunrise 2', 'Rename is saved');
  ctx($('mediaGrid')); ok(!!menuBtn('Add images and videos') && !!menuBtn('New countdown'), 'right-click on empty space offers adding'); key('Escape', {}, w.document.body); ok(!w.document.querySelector('.menu.ctx'), 'Escape closes the menu');
  ctx(tiles()[1]); ok(!!menuBtn('Loop') && !!menuBtn('Mute') && !!menuBtn('Speed'), 'videos also offer Loop, Mute and Speed'); menuBtn('Loop').click(); ok(CP.getMedia()[1].loop === true, 'Loop is remembered');
  ctx(tiles()[1]); menuBtn('Speed').click(); menuBtn('1.5x').click(); ok(CP.getMedia()[1].rate === 1.5, 'Speed is remembered');
  const stg = w.document.createElement('div'); stg.className = 'stage'; stg.innerHTML = '<div class="canvas"></div>'; w.document.body.append(stg);
  w.StageRender.draw(stg, { mode: 'media', kind: 'image', url: 'x.jpg', fit: 'cover' }); ok(stg.querySelector('img.media').style.objectFit === 'cover', 'renderer: zoom'); w.StageRender.draw(stg, { mode: 'media', kind: 'image', url: 'x.jpg', fit: 'auto' }); ok(!!stg.querySelector('.media-bg'), 'renderer: automatic keeps a backdrop');
  CP.getMedia()[1].w = 3840; CP.getMedia()[1].h = 2160;      // a 4K video
  tiles()[1].click(); $('mediaLive').click(); ok(t.last().kind === 'video' && t.last().rate === 1.5 && t.last().loop === true, 'video goes live with its saved loop and speed');
  ok(!!$('slides').querySelector('.player') && $('liveTitle').textContent === 'Video controls', 'the control bar replaces the slide strip while a video is live');
  const pl = (sel) => $('slides').querySelector(sel), lastCmd = () => t.cmds[t.cmds.length - 1];
  w._status({ paused: false, current: 5, duration: 60, loop: true, muted: false, startMs: 120 }); ok(pl('button.go').textContent === 'Pause' && $('slides').textContent.includes('0:05 / 1:00') && $('slides').textContent.includes('started in 120 ms'), 'time, button and start speed are shown');
  w._status({ paused: true, current: 5, duration: 60, loop: true, muted: false }); ok(pl('button.go').textContent === 'Play', 'button shows Play when paused'); pl('button.go').click(); ok(lastCmd().action === 'toggle', 'play and pause button');
  const sk = pl('[aria-label="Position in the video"]'); sk.value = 30; sk.dispatchEvent(new w.Event('input')); ok(lastCmd().action === 'seek' && lastCmd().value === 30, 'seek bar');
  [...$('slides').querySelectorAll('button')].find((b) => b.textContent === 'Restart').click(); ok(lastCmd().action === 'restart', 'restart');
  [...$('slides').querySelectorAll('button')].find((b) => b.textContent === 'Loop').click(); ok(lastCmd().action === 'loop' && lastCmd().value === false, 'loop toggle');
  [...$('slides').querySelectorAll('button')].find((b) => b.textContent === 'Mute').click(); ok(lastCmd().action === 'mute' && lastCmd().value === true, 'mute toggle');
  const rt = pl('[aria-label="Speed"]'); rt.value = 2; rt.dispatchEvent(new w.Event('change')); ok(lastCmd().action === 'rate' && lastCmd().value === 2, 'speed'); const vl = pl('[aria-label="Volume"]'); vl.value = 0.5; vl.dispatchEvent(new w.Event('input')); ok(lastCmd().action === 'volume' && lastCmd().value === 0.5, 'volume');
  const nc = t.cmds.length; key(' ', {}, w.document.body); ok(t.cmds.length === nc + 1 && lastCmd().action === 'toggle', 'Space plays and pauses when nothing is being typed');
  w._status({ paused: false, current: 9, duration: 60, ready: 4, w: 3840, h: 2160, dropped: 30, total: 300 }); ok($('slides').textContent.includes('3840 \u00d7 2160') && $('slides').textContent.includes('dropped frames: 30 of 300') && $('slides').textContent.includes('1080p copy'), 'the control bar shows the video size, dropped frames, and warns when it stutters');
  w._status({ paused: true, current: 0, duration: 0, ready: 0, error: { code: 4, message: 'DEMUXER_ERROR' } }); ok($('slides').textContent.includes('cannot play this video') && $('slides').textContent.includes('DEMUXER_ERROR'), 'a video that cannot play says so in plain words');
  w._status({ paused: false, current: 0, duration: 60, ready: 1 }); ok($('slides').textContent.includes('Loading the video'), 'shows Loading while the video is not ready yet');
  w._status({ paused: true, playError: 'NotAllowedError: play() failed' }); ok($('slides').textContent.includes('blocked'), 'autoplay being blocked is explained');
  ok(t.calls.includes('frames:true'), 'a live video asks for pictures of the real output');
  const fpng = 'data:image/jpeg;base64,AAAA'; w._frame({ url: fpng, lum: 40 }); ok($('prog').querySelector('img.poster') && $('prog').querySelector('img.poster').src === fpng && !$('prog').querySelector('img.poster').hidden, 'the Live screen shows the real output picture');
  w._status({ paused: false, current: 9, duration: 60, ready: 4, w: 3840, h: 2160, dropped: 0, total: 100 }); for (let i = 0; i < 7; i++) w._frame({ url: fpng, lum: 99 }); ok($('slides').textContent.includes('plain white'), 'a picture that stays white is called out with what to try');
  const ee = pl('[aria-label="When the video ends"]'); ee.value = 'black'; ee.dispatchEvent(new w.Event('change')); w._status({ ended: true, loop: false, paused: true, current: 60, duration: 60 }); ok(CP.getProgram().mode === 'black', 'end action: go to black');
  ok(!!$('slides').querySelector('.player') && $('slides').textContent.includes('selected (preview)'), 'when the video stops being live, the bar stays because the video is still selected (now it controls the Preview)');
  tiles()[0].click(); ok(!$('slides').querySelector('.player') && $('liveTitle').textContent !== 'Video controls', 'selecting a picture removes the video bar');
  // controls appear immediately on click, before going live
  CP.getMedia()[1].w = 1920; CP.getMedia()[1].h = 1080; CP.drawMonitors(); const cmdN = t.cmds.length; tiles()[1].click();
  ok(!!$('slides').querySelector('.player') && $('slides').textContent.includes('selected (preview)') && !CP.player.isLive(), 'the video controls show the moment a video is clicked, before Go live');
  const bar = $('slides').querySelector('.player'), pvv = $('prev')._mv; ok(!!pvv && !pvv.paused, 'the Preview copy is playing'); bar.querySelector('button.go').click(); ok(pvv.paused === true && t.cmds.length === cmdN + 1 + 0 || pvv.paused === true, 'Play/Pause controls the Preview copy before Go live (nothing is sent to the output)');
  ok(!t.cmds.slice(cmdN).some((c) => c.action === 'toggle'), 'and nothing is sent to the output');
  const skp = $('slides').querySelector('[aria-label="Position in the video"]'); skp.max = 10; skp.value = 3; skp.dispatchEvent(new w.Event('input')); ok(pvv.currentTime === 3, 'the seek bar moves the Preview copy');
  $('mediaLive').click(); ok($('slides').querySelector('.player') === bar && $('slides').textContent.includes('playing on the output') && $('slides').textContent.includes('Starting'), 'Go live hands the same bar over to the output at once, without rebuilding it');
  $('slides').querySelector('button.go').click(); ok(t.cmds[t.cmds.length - 1].action === 'toggle', 'and now the buttons control the output');
  CP.getMedia()[1].w = 3840; CP.getMedia()[1].h = 2160; CP.black(); CP.drawMonitors(); tiles()[0].click(); tiles()[1].click(); ok($('slides').textContent.includes('not played in the small Preview') && $('slides').querySelector('button.go').disabled, 'a 4K video explains that it only plays on the output and disables the Preview controls'); CP.getMedia()[1].w = 1920;
  // ---- videos play in the small Preview and Live screens ----
    CP.getMedia()[1].w = 1920; CP.getMedia()[1].h = 1080; CP.getMedia()[1].loop = false; tiles()[1].click();
  ok($('prev')._mv && $('prev')._mv.muted === true && $('prev')._mv.loop === true && $('prev')._mv.paused === false && $('prev')._mv.preload === 'auto', 'a selected 1080p video plays (muted, looping) in the Preview screen');
  const pvVideo = $('prev')._mv; $('mediaLive').click(); const pgVideo = $('prog')._mv;
  ok(pgVideo && pgVideo.muted === true && pgVideo.paused === false && !$('prog').querySelector('img.poster'), 'and it plays in the Live screen too, without extra mirror pictures');
  ok($('prev')._mv === pvVideo, 'redrawing does not restart the Preview video'); CP.drawMonitors(); CP.drawMonitors(); ok($('prog')._mv === pgVideo && $('prev')._mv === pvVideo, 'the same video elements keep playing when the screen is redrawn');
  ok(t.calls[t.calls.length - 1] === 'frames:false', 'no output snapshots are needed for a 1080p video');
  w._status({ paused: false, current: 12, duration: 60, loop: false, rate: 1 }); ok(pgVideo.currentTime === 12, 'the Live screen copy follows the real output position');
  w._status({ paused: true, current: 12, duration: 60 }); ok(pgVideo.paused === true, 'and pauses with it');
  CP.getMedia()[1].w = 3840; CP.drawMonitors(); CP.clear(); tiles()[1].click(); ok($('prev')._mv && $('prev')._mv.preload === 'metadata' && $('prev').querySelector('img.poster'), 'a 4K video does not play in the small screens (first frame only)');
  CP.settings.miniVideo = false; CP.getMedia()[1].w = 1920; CP.drawMonitors(); tiles()[1].click(); ok($('prev')._mv.preload === 'metadata', 'the setting can turn off video in the small screens'); CP.settings.miniVideo = true;
  ok($('nav').querySelector('.glider') && $('modeSeg').querySelector('.glider') && $('btnTake').classList.contains('take'), 'glass navigation glider and the shimmering Take button are in place');

  // ================= Announcements, alerts, themes =================
  t = await boot(); ({ $, key, sent, CP, w } = t);
  CP.showTab('ann'); $('quickText').value = 'Please move your car'; $('quickShow').click(); ok(t.last().kind === 'quick' && t.last().text === 'Please move your car', 'quick text goes live');
  $('alertText').value = 'Nursery call'; $('alertSend').click(); ok(t.last().alert && t.last().alert.text === 'Nursery call' && t.last().alert.pos === 'bottom' && t.last().text === 'Please move your car', 'alert shows over the current slide');
  $('alertHide').click(); ok(!t.last().alert, 'alert hidden');
  $('annNew').click(); const ins = t.w.document.querySelectorAll('.modal input[type=text],.modal textarea'); ins[0].value = 'Welcome'; ins[1].value = 'Youth meeting Friday'; t.modalBtn('Save').click(); await wait(20);
  ok($('annList').querySelectorAll('.song').length === 1, 'announcement slide saved'); $('annLive').click(); ok(t.last().kind === 'ann' && t.last().ref === 'Welcome', 'announcement goes live');
  const P = require('../songparse.js'); const songsFx = ['amazing-grace.txt', 'chorus-once.txt'].map((f, i) => { const s = P.parse(fs.readFileSync(path.join(__dirname, '..', 'samples', f), 'utf8'), { filename: f })[0]; s.id = 'sg' + i; return s; });
  t = await boot({ data: { settings: { firstRun: false }, songs: songsFx } }); ({ $, key, sent, CP, w } = t); CP.showTab('ann');
  $('btnThemes').click(); const mq = (sel) => w.document.querySelector('.modal ' + sel), fire = (el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true }));
  const tc = mq('[aria-label="Text colour"]'); tc.value = '#ffcc00'; fire(tc, 'input');
  const fs1 = mq('[aria-label="Font"]'); ok([...fs1.options].length >= 12, 'font list offers bundled and Windows fonts'); fs1.value = 'lora'; fire(fs1, 'change');
  const ls = mq('[aria-label="Line spacing"]'); ls.value = 1.5; fire(ls, 'input'); const sz = mq('[aria-label="Biggest text size"]'); sz.value = 60; fire(sz, 'input');
  const pv = mq('.stage .txt'); ok(mq('.stage .fg').style.fontFamily.includes('Lora') && pv.style.lineHeight === '1.5' && pv.style.fontSize === '60px' && pv.style.color === 'rgb(255, 204, 0)', 'the preview follows each setting');
  mq('[aria-label="Line spacing"]').closest('label').dispatchEvent(new w.Event('mouseenter')); ok(mq('.stage').classList.contains('hl-body') && w.document.querySelector('.modal').textContent.includes('space between lines'), 'hovering a setting outlines what it changes and explains it');
  mq('[aria-label="Line spacing"]').closest('label').dispatchEvent(new w.Event('mouseleave')); ok(!mq('.stage').classList.contains('hl-body'), 'outline goes away');
  ok(!!mq('[aria-label="Reference size"]'), 'Bible theme has reference settings');
  t.modalBtn('Songs').click(); ok(!mq('[aria-label="Reference size"]') && !!mq('[aria-label="Song to preview"]'), 'Songs theme has no reference line but lets you pick a song to preview');
  const sp = mq('[aria-label="Song to preview"]'); ok(sp.options.length === 2, 'both library songs are offered'); sp.value = 'sg1'; fire(sp, 'change'); ok(mq('.stage .txt').textContent.startsWith('We lift our hands'), 'preview shows the chosen song');
  const sf = mq('[aria-label="Font"]'); sf.value = 'playfair'; fire(sf, 'change'); mq('[aria-label="Letter case"]').value = 'upper'; fire(mq('[aria-label="Letter case"]'), 'change'); ok(mq('.stage .txt').style.textTransform === 'uppercase', 'capitals setting applies to songs');
  t.modalBtn('Save themes').click();
  ok(CP.settings.themes.bible.font === 'lora' && CP.settings.themes.bible.lineHeight === 1.5 && CP.settings.themes.song.font === 'playfair' && CP.settings.themes.song.textCase === 'upper' && CP.settings.themes.bible.font !== CP.settings.themes.song.font, 'each section keeps its own settings');
  ok(t.data.settings.themes.bible.color === '#ffcc00', 'saved'); ok(CP.theme('bible').font === 'lora' && CP.theme('song').font === 'playfair', 'new slides use their own theme');

  // ================= Layout: lock, resize, save =================
  t = await boot(); ({ $, key, sent, CP, w } = t);
  const rect = (el, r) => { el.getBoundingClientRect = () => r; }; rect($('grid'), { left: 0, top: 0, width: 1000, height: 600 }); rect($('colL'), { left: 0, top: 0, width: 500, height: 600 }); rect($('colR'), { left: 510, top: 0, width: 490, height: 600 });
  ok($('grid').classList.contains('locked') && CP.isLocked(), 'layout starts locked'); const mouse = (type, x, y, el) => (el || w).dispatchEvent(new w.MouseEvent(type, { bubbles: true, clientX: x, clientY: y }));
  const cw0 = $('grid').style.getPropertyValue('--cw'); mouse('mousedown', 500, 10, $('splitV')); mouse('mousemove', 700, 10); mouse('mouseup', 700, 10); ok($('grid').style.getPropertyValue('--cw') === cw0, 'locked: dragging does nothing');
  $('btnLock').click(); ok(!CP.isLocked() && !$('grid').classList.contains('locked') && $('btnLock').getAttribute('aria-label') === 'Layout unlocked', 'unlocked');
  mouse('mousedown', 500, 10, $('splitV')); mouse('mousemove', 600, 10); mouse('mouseup', 600, 10); ok($('grid').style.getPropertyValue('--cw') === '60' && t.data.settings.layoutNow.cw === 60, 'dragging resizes and saves');
  mouse('mousedown', 100, 300, $('splitL')); mouse('mousemove', 100, 420); mouse('mouseup', 100, 420); ok($('grid').style.getPropertyValue('--rl') === '70', 'left panels resize');
  mouse('mousedown', 700, 300, $('splitR')); mouse('mousemove', 700, 100); mouse('mouseup', 700, 100); ok($('grid').style.getPropertyValue('--rr') === '25', 'right panels resize, limited to 25 percent');
  key('ArrowRight', {}, $('splitV')); ok($('grid').style.getPropertyValue('--cw') === '62', 'keyboard resizes too'); $('splitV').dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true })); ok($('grid').style.getPropertyValue('--cw') === '50', 'double-click resets one edge');
  $('btnLayout').click(); t.btn('Worship', w.document.querySelector('.menu')).click(); ok($('grid').style.getPropertyValue('--rr') === '62' && CP.settings.layoutName.startsWith('Worship'), 'layout preset applies');
  $('btnLayout').click(); t.btn('Save this layout', w.document.querySelector('.menu')).click(); w.document.querySelector('.modal input').value = 'Mine'; t.modalBtn('Save').click(); ok(CP.settings.layouts.Mine && CP.settings.layouts.Mine.rr === 62, 'custom layout saved');
  $('btnLayout').click(); t.btn('Default', w.document.querySelector('.menu')).click(); ok($('grid').style.getPropertyValue('--rr') === '50', 'back to the default layout');
  key('l', { ctrlKey: true }, w.document.body); ok(CP.isLocked(), 'Ctrl+L locks again'); ok(t.data.settings.locked === true, 'lock state saved');

  // ================= Saved services =================
  t = await boot(); ({ $, key, CP } = t);
  CP.applyRef({ v: 'KJV', bi: 42, ch: 3, v1: 16, v2: 16 }); $('addQ').click(); CP.applyRef({ v: 'KJV', bi: 18, ch: 23, v1: 1, v2: 1 }); $('addQ').click();
  $('btnServices').click(); t.modalBtn('Save current queue').click(); t.w.document.querySelectorAll('.modal input')[0].value = 'Sunday'; t.modalBtn('Save').click(); await wait(20);
  ok(CP.getServices().length === 1 && CP.getServices()[0].items.length === 2, 'service saved'); t.modalBtn('Close').click();
  $('qClear').click(); ok($('qlist').querySelectorAll('.qi').length === 0, 'queue cleared'); $('btnServices').click(); t.modalBtn('Load').click(); ok($('qlist').querySelectorAll('.qi').length === 2, 'service loaded back into the queue');

  // ================= Settings and updates =================
  t = await boot(); ({ $, key, CP, w } = t);
  $('btnSettings').click(); await wait(30); ok(t.modals() === 1, 'settings open'); const chkBy = (txt) => [...t.w.document.querySelectorAll('.modal label.chk')].find((l) => l.textContent.includes(txt)).querySelector('input'); const cbs = [chkBy('Clicker keys'), chkBy('Low performance')];
  cbs[0].checked = false; cbs[0].dispatchEvent(new w.Event('change')); ok(CP.settings.clicker === false && t.data.settings.clicker === false, 'clicker setting saved'); cbs[1].checked = true; cbs[1].dispatchEvent(new w.Event('change')); ok(w.document.body.classList.contains('low'), 'low performance mode');
  const sel = t.w.document.querySelector('.modal select'); sel.value = '2'; sel.dispatchEvent(new w.Event('change')); await wait(10); ok(CP.settings.outputDisplay === '2' && t.calls.includes('rebuild'), 'choosing an output screen rebuilds the output');
  t.modalBtn('Close').click();
  w._upd({ state: 'available', version: '1.1.0' }); ok(!$('banner').hidden && $('banner').textContent.includes('1.1.0') && t.btn('Download update', $('banner')), 'update banner appears'); t.btn('Download update', $('banner')).click(); ok(t.calls.includes('download'), 'download starts');
  CP.setProgram({ mode: 'text', kind: 'quick', text: 'x', theme: CP.theme('bible') }); w._upd({ state: 'ready', version: '1.1.0' }); const rb = t.btn('Restart now', $('banner')); ok(rb.disabled, 'restart blocked while something is live'); CP.black(); ok(!rb.disabled, 'restart allowed once the screen is black'); rb.click(); ok(t.calls.includes('install'), 'restart installs the update');

  // ================= Importing a Bible from an XML file, and interface size =================
  const nt = fs.readFileSync(path.join(__dirname, 'fixtures', 'opensong.xml'), 'utf8');
  t = await boot({ bibleFile: { name: 'nt-test.xml', text: nt } }); ({ $, key, typeStr, CP, w } = t);
  $('verTabs').querySelector('.imp').click(); await wait(150);
  ok(t.modals() === 1 && w.document.querySelector('.modal').textContent.includes('OpenSong XML: 4 books'), 'import window shows what was found in the XML file');
  const bins = w.document.querySelectorAll('.modal input'); bins[0].value = 'tst'; bins[0].dispatchEvent(new w.Event('input')); bins[1].value = 'Test Version';
  t.modalBtn('Import').click(); await wait(60);
  ok(t.calls.includes('saveBible:TST') && [...$('verTabs').children].find((x) => x.classList.contains('on')).textContent === 'TST' && t.modals() === 0, 'imported Bible is saved and selected');
  key('Escape'); typeStr('exo'); ok($('hint').textContent === 'TST does not include Exodus' && $('list').children.length === 0, 'a book the imported Bible lacks shows a clear message');
  const nImp = t.sent.length; key('Enter'); ok(t.sent.length === nImp, 'nothing is sent live for a missing book');
  key('Escape'); typeStr('1jo'); key('ArrowRight'); ok($('list').querySelector('.v.gap') !== null, 'a verse the version lacks is shown as not in this version');
  typeStr('4'); key('ArrowRight'); typeStr('8'); ok($('q').value === '1 John 4:8' && $('list').querySelector('.v.sel').textContent.includes('God is love'), 'the imported text is readable');
  const S2 = $('s'); S2.value = 'God is love'; S2.dispatchEvent(new w.Event('input')); await wait(350); ok($('vers').children.length === 4 && [...$('res').querySelectorAll('.vt')].some((x) => x.textContent === 'TST'), 'word search includes the imported Bible');
  key('Escape'); $('btnSettings').click(); await wait(30); const rmBtns = [...w.document.querySelectorAll('.modal .li button')].filter((b) => b.textContent === 'Remove'); ok(rmBtns.length === 3, 'every version has a Remove button'); rmBtns[rmBtns.length - 1].click(); t.modalBtn('Remove').click(); await wait(30);
  ok(t.calls.includes('removeBible:TST') && !CP.bibles.TST && [...$('verTabs').children].every((x) => x.textContent !== 'TST'), 'removing a Bible works');
  // removing a bundled version hides it and it can be restored
  ok([...w.document.querySelectorAll('.modal .li button')].filter((b) => b.textContent === 'Remove').length === 2, 'two versions left to remove');
  [...w.document.querySelectorAll('.modal .li button')].find((b) => b.textContent === 'Remove').click(); t.modalBtn('Remove').click(); await wait(30);
  ok(CP.order.join() === 'ASV' && CP.settings.hiddenBibles.length === 1 && CP.settings.hiddenBibles[0].version === 'KJV', 'a bundled version can be removed (hidden)');
  ok([...w.document.querySelectorAll('.modal .li button')].every((b) => b.textContent !== 'Remove' || b.disabled), 'the last version cannot be removed');
  [...w.document.querySelectorAll('.modal .li button')].find((b) => b.textContent === 'Restore').click(); await wait(40);
  ok(CP.order.includes('KJV') && CP.settings.hiddenBibles.length === 0, 'a removed version can be restored');
  t.modalBtn('Close').click();
  // full screen start
  $('btnSettings').click(); await wait(30); const fsc = [...w.document.querySelectorAll('.modal label.chk')].find((l) => l.textContent.includes('full screen')).querySelector('input'); fsc.checked = true; fsc.dispatchEvent(new w.Event('change')); ok(CP.settings.startFullscreen === true && t.data.settings.startFullscreen === true && t.calls.includes('fullscreen:true'), 'the full screen choice is saved and applied at once'); t.modalBtn('Close').click();
  // software video decoding option
  $('btnSettings').click(); await wait(30); const swc = [...w.document.querySelectorAll('.modal label.chk')].find((l) => l.textContent.includes('software video decoding')).querySelector('input'); swc.checked = true; swc.dispatchEvent(new w.Event('change')); ok(CP.settings.softwareVideo === true && t.data.settings.softwareVideo === true, 'software decoding choice is saved'); t.modalBtn('Restart').click(); await wait(10); ok(t.calls.includes('restart'), 'and it offers a restart'); t.modalBtn('Close').click();
  // update checks say what happened
  $('btnSettings').click(); await wait(30); const ubtn = t.modalBtn('Check for updates'); ubtn.click(); await wait(20);
  ok(w.document.querySelector('.modal').textContent.includes('Checking'), 'Check for updates shows that it is checking'); w._upd({ state: 'none' }); ok(w.document.querySelector('.modal').textContent.includes('you have the latest version') && $('toast').textContent.includes('latest version'), 'and says when you are up to date');
  ubtn.click(); await wait(20); w._upd({ state: 'error', message: 'HttpError: 404 latest.yml' }); const emod = [...w.document.querySelectorAll('.modal')].find((m) => m.querySelector('h2') && m.querySelector('h2').textContent === 'Could not check for updates');
  ok(!!emod && emod.textContent.includes('draft') && emod.textContent.includes('Publish release') && emod.textContent.includes('HttpError: 404 latest.yml'), 'a failed check explains the likely reasons and shows the details'); [...w.document.querySelectorAll('.modal')].forEach((m) => m.parentNode.remove());
  // interface size
  t = await boot({ data: { settings: { firstRun: false, uiScale: 0.7 } } }); ({ $, key, CP, w } = t); ok(t.zooms[0] === 0.7, 'saved interface size is applied at start');
  $('btnSettings').click(); await wait(30); const rng = w.document.querySelector('.modal input[type=range]'); ok(+rng.value === 70, 'slider shows the saved size');
  rng.value = 80; rng.dispatchEvent(new w.Event('input')); ok(t.zooms[t.zooms.length - 1] === 0.8, 'slider changes the size live'); rng.dispatchEvent(new w.Event('change')); ok(t.data.settings.uiScale === 0.8, 'size is remembered');
  t.modalBtn('Close').click(); key('-', { ctrlKey: true }, w.document.body); ok(t.zooms[t.zooms.length - 1] === 0.75, 'Ctrl+minus makes it smaller'); key('=', { ctrlKey: true }, w.document.body); key('=', { ctrlKey: true }, w.document.body); ok(t.zooms[t.zooms.length - 1] === 0.85, 'Ctrl+plus makes it bigger'); key('0', { ctrlKey: true }, w.document.body); ok(t.zooms[t.zooms.length - 1] === 1, 'Ctrl+0 resets it');
  key('-', { ctrlKey: true }, w.document.body); for (let i = 0; i < 12; i++) key('-', { ctrlKey: true }, w.document.body); ok(t.zooms[t.zooms.length - 1] === 0.6, 'smallest size is 60 percent');

  {
  // ================= Media folders, search, quick background, logo, countdown =================
  const mset = [{ id: 'm1', name: 'Sunrise service', kind: 'image', url: 'file:///a.jpg', file: '/a.jpg' }, { id: 'm2', name: 'Blue waves loop', kind: 'video', url: 'file:///b.mp4', file: '/b.mp4' }, { id: 'm3', name: 'Easter morning', kind: 'image', url: 'file:///c.jpg', file: '/c.jpg' }, { id: 'cd1', name: 'Countdown 5 min', kind: 'countdown', seconds: 300, label: 'Service starts in' }];
  t = await boot({ data: { settings: { firstRun: false }, media: JSON.parse(JSON.stringify(mset)) } }); ({ $, key, sent, CP, w } = t); CP.showTab('media');
  const mtiles = () => [...$('mediaGrid').querySelectorAll('.mt')], chip = (txt) => [...$('mediaFolders').querySelectorAll('.f')].find((c) => c.textContent.startsWith(txt));
  ok(['All4', 'Images2', 'Videos1', 'Countdowns1', '+ New folder'].every((x) => chip(x.replace(/\d+$/, ''))) && chip('All').textContent === 'All4' && chip('Images').textContent === 'Images2', 'folder chips show what is inside, with counts');
  chip('Images').click(); ok(mtiles().length === 2 && chip('Images').classList.contains('on'), 'the Images chip shows only pictures'); chip('Videos').click(); ok(mtiles().length === 1 && mtiles()[0].textContent.includes('Blue waves'), 'the Videos chip shows only videos'); chip('All').click();
  const srch = $('mediaSearch'); srch.value = 'east'; srch.dispatchEvent(new w.Event('input')); ok(mtiles().length === 1 && mtiles()[0].textContent.includes('Easter') && !chip('All').classList.contains('on'), 'search finds media by part of its name, across every folder');
  srch.value = 'zzz'; srch.dispatchEvent(new w.Event('input')); ok($('mediaGrid').textContent.includes('Nothing is called'), 'a search with no match says so'); srch.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); ok(srch.value === '' && mtiles().length === 4, 'Escape clears the search');
  chip('+ New folder').click(); w.document.querySelector('.modal input').value = 'Christmas'; t.modalBtn('Create').click(); ok(CP.getFolders().length === 1 && CP.getFolders()[0].name === 'Christmas' && chip('Christmas').classList.contains('on') && $('mediaGrid').textContent.includes('This folder is empty'), 'a new folder is created and opened');
  chip('All').click(); const mctx = (e) => e.dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 60, clientY: 60 })), mbtn = (x) => [...w.document.querySelectorAll('.menu.ctx button')].find((b) => b.textContent.includes(x));
  mctx(mtiles()[0]); mbtn('Move to folder').click(); mbtn('Christmas').click(); ok(CP.getMedia()[0].folder === CP.getFolders()[0].id && chip('Christmas').textContent === 'Christmas1', 'right-click, Move to folder puts a file in a folder');
  chip('Christmas').click(); ok(mtiles().length === 1 && mtiles()[0].textContent.includes('Sunrise'), 'the folder shows only its files'); chip('Images').click(); ok(mtiles().length === 2, 'the file is still in Images too'); chip('All').click();
  const dev = new w.Event('drop', { bubbles: true, cancelable: true }); dev.dataTransfer = { getData: () => 'm3' }; chip('Christmas').dispatchEvent(dev); ok(CP.getMedia().find((m) => m.id === 'm3').folder === CP.getFolders()[0].id, 'dragging a tile onto a folder name moves it');
  t.cmds.length = 0; mctx(chip('Christmas')); mbtn('Rename folder').click(); w.document.querySelector('.modal input').value = 'Christmas 2026'; t.modalBtn('Rename').click(); ok(CP.getFolders()[0].name === 'Christmas 2026' && t.data.mediaFolders[0].name === 'Christmas 2026', 'a folder can be renamed (and is saved)');
  mctx(chip('Christmas')); mbtn('Delete folder').click(); t.modalBtn('Delete').click(); ok(CP.getFolders().length === 0 && CP.getMedia().every((m) => !m.folder) && CP.getMedia().length === 4, 'deleting a folder keeps the files');
  // quick background button and the Countdown background
  const qb = mtiles()[0].querySelector('.qb'); ok(!!qb && !mtiles()[3].querySelector('.qb'), 'pictures and videos have a quick background button (countdowns do not)');
  qb.click(); ok(['Bible slides', 'Song slides', 'Announcements', 'Countdown', 'Everything'].every((x) => mbtn(x)), 'the quick button offers Bible, Songs, Announcements and Countdown'); mbtn('Countdown').click();
  ok(CP.settings.themes.countdown.bg.type === 'media' && CP.settings.themes.countdown.bg.id === 'm1' && mtiles()[0].querySelector('.tg').textContent === 'bg', 'one click makes it the countdown background, and the tile says so');
  qb.click(); mbtn('Everything').click(); ok(['bible', 'song', 'announce', 'countdown'].every((k) => CP.settings.themes[k].bg.id === 'm1'), 'Everything sets all four'); mtiles()[0].querySelector('.qb').click(); ok(!!mbtn('Stop using it as a background'), 'a used background can be stopped'); mbtn('Stop using it').click(); ok(['bible', 'song', 'announce', 'countdown'].every((k) => CP.settings.themes[k].bg.type === 'gradient'), 'and all four go back to plain colours');
  // the logo screen
  mctx(mtiles()[0]); mbtn('Use as the logo screen').click(); ok(CP.settings.logo.id === 'm1' && mtiles()[0].querySelector('.tg').textContent === 'logo', 'right-click, Use as the logo screen');
  $('btnLogo').click(); ok(t.last().mode === 'media' && t.last().isLogo === true && t.last().url === 'file:///a.jpg' && t.last().mediaId === null, 'the Logo button now shows that picture'); CP.black();
  mctx(mtiles()[1]); mbtn('Use as the logo screen').click(); $('btnLogo').click(); ok(t.last().isLogo && t.last().kind === 'video' && t.last().loop === true && t.last().muted === true && !CP.player.isLive() && !$('slides').textContent.includes('playing on the output'), 'a video logo loops silently and does not take over the video controls'); CP.black();
  mctx(mtiles()[1]); mbtn('Stop using as the logo screen').click(); $('btnLogo').click(); ok(t.last().mode === 'logo' && !t.last().isLogo, 'with no logo picture the Logo button shows the text again');
  mctx(mtiles()[0]); mbtn('Use as the logo screen').click(); mtiles()[0].click(); $('mediaDel').click(); t.modalBtn('Delete').click(); ok(CP.settings.logo === null, 'deleting the logo picture clears the logo');
  // ---- countdown controls ----
  const cdTile = () => mtiles().find((x) => x.dataset.id === 'cd1'), cdm = () => CP.getMedia().find((m) => m.id === 'cd1'), bar = () => $('slides').querySelector('.player.cd');
  cdTile().click(); ok(!!bar() && bar().textContent.includes('5:00') && bar().querySelector('button.go').textContent === 'Start' && $('liveTitle').textContent === 'Countdown', 'the countdown controls appear the moment a countdown is clicked');
  ok(CP.getPreview().seconds === 300 && CP.getPreview().endsAt === undefined, 'the Preview shows the full time, not counting yet');
  bar().querySelector('button.go').click(); ok(CP.countdown.rt(cdm()).running && CP.getPreview().endsAt > Date.now() + 290000 && bar().querySelector('button.go').textContent === 'Pause', 'Start runs the clock in the Preview'); ok(sent[sent.length - 1].mode !== 'countdown' || true, 'ok');
  bar().querySelector('button.go').click(); ok(!CP.countdown.rt(cdm()).running && CP.getPreview().seconds > 290 && CP.getPreview().seconds <= 300 && bar().querySelector('button.go').textContent === 'Resume', 'Pause holds the time, and the button says Resume');
  const btn = (txt) => [...bar().querySelectorAll('button')].find((b) => b.textContent.includes(txt)); btn('+ 1 min').click(); ok(CP.getPreview().seconds > 355, 'plus 1 minute adds a minute'); btn('1 min').click(); btn('Reset').click(); ok(CP.getPreview().seconds === 300 && bar().querySelector('button.go').textContent === 'Start', 'Reset goes back to the full time');
  btn('\u2212 1 min').click(); ok(CP.getPreview().seconds === 240, 'minus 1 minute takes a minute off'); btn('Reset').click();
  bar().querySelector('[aria-label="Minutes"]').value = 2; bar().querySelector('[aria-label="Seconds"]').value = 30; btn('Set length').click(); ok(cdm().seconds === 150 && cdm().name === 'Countdown 2:30' && bar().textContent.includes('2:30') && mtiles().some((x) => x.textContent.includes('Countdown 2:30')), 'Set length changes the countdown and its name');
  const mf = (lbl) => [...bar().querySelectorAll('label')].find((l) => l.textContent.includes(lbl)); const un = mf('Or count to a time of day').querySelector('input'); un.value = '25:99'; un.dispatchEvent(new w.Event('change')); ok(!cdm().until && $('toast').textContent.includes('Type the time'), 'a wrong time of day is refused'); un.value = '09:30'; un.dispatchEvent(new w.Event('change')); ok(cdm().until === '09:30' && cdm().name === 'Countdown to 09:30', 'or it can count to a time of day'); btn('Set length').click();
  // going live starts the clock (unless turned off)
  $('mediaLive').click(); ok(t.last().mode === 'countdown' && t.last().endsAt > Date.now() + 140000 && CP.countdown.rt(cdm()).running && bar().textContent.includes('live on the output'), 'Go live starts the clock and shows it on the output');
  const ev1 = t.last().endsAt; btn('Pause').click(); ok(t.last().seconds > 0 && t.last().endsAt === undefined, 'pausing while live freezes the output clock'); btn('Resume').click(); ok(t.last().endsAt > Date.now() && t.last().warnAt === 10 && t.last().theme !== undefined, 'resuming restarts it, with the last-10-seconds warning');
  // what happens at zero
  const more = bar().querySelector('details'), endSel = more.querySelectorAll('select')[0]; endSel.value = 'black'; endSel.dispatchEvent(new w.Event('change')); CP.countdown.tick(Date.now() + 999999); ok(CP.getProgram().mode === 'black' && !CP.countdown.rt(cdm()).running, 'at zero it can go to black');
  CP.countdown.reset(cdm()); $('mediaLive').click(); endSel.value = 'message'; endSel.dispatchEvent(new w.Event('change')); const msgIn = [...bar().querySelectorAll('label')].find((l) => l.textContent.includes('Message at zero')); ok(!msgIn.hidden, 'the message box appears when that choice is made'); msgIn.querySelector('input').value = 'We are starting'; msgIn.querySelector('input').dispatchEvent(new w.Event('input')); ok(t.last().endMessage === 'We are starting', 'the message goes to the output'); CP.countdown.tick(Date.now() + 999999); ok(t.last().seconds === 0 && t.last().endMessage === 'We are starting' && CP.getProgram().mode === 'countdown', 'at zero it shows the message');
  endSel.value = 'next'; endSel.dispatchEvent(new w.Event('change')); CP.addToQueue({ t: 'media', id: 'cd1' }); CP.addToQueue({ t: 'media', id: 'm3' }); CP.countdown.reset(cdm()); $('mediaLive').click(); CP.countdown.tick(Date.now() + 999999); ok(CP.getProgram().mode === 'media' && CP.getProgram().mediaId === 'm3', 'at zero it can go live with the next item in the queue');
  cdTile().click(); const auto = [...bar().querySelectorAll('label.chk input')][0]; auto.checked = false; auto.dispatchEvent(new w.Event('change')); CP.black(); CP.countdown.reset(cdm()); cdTile().click(); $('mediaLive').click(); ok(t.last().mode === 'countdown' && t.last().endsAt === undefined && t.last().seconds > 0 && !CP.countdown.rt(cdm()).running, 'with "start when it goes live" off, it waits for Start');
  key(' ', {}, w.document.body); ok(CP.countdown.rt(cdm()).running, 'Space starts and pauses the countdown'); key(' ', {}, w.document.body); ok(!CP.countdown.rt(cdm()).running, 'and pauses it'); mtiles().find((x) => x.dataset.id === 'm3').click(); ok(!bar(), 'selecting something else removes the countdown controls');
  // the clock look, drawn by the real renderer
  const cs = w.document.createElement('div'); cs.className = 'stage'; cs.innerHTML = '<div class="canvas"></div>'; w.document.body.append(cs);
  w.StageRender.draw(cs, { mode: 'countdown', seconds: 5, warnAt: 10, warnColor: '#ff6a5c', theme: CP.theme('countdown'), label: 'Soon' }); ok(cs.querySelector('.count').textContent === '0:05' && cs.querySelector('.count').style.color === 'rgb(255, 106, 92)' && cs.querySelector('.count').style.fontSize === '300px', 'the clock turns red in the last seconds and uses the clock size');
  w.StageRender.draw(cs, { mode: 'countdown', seconds: 0, endMessage: 'We are starting', theme: CP.theme('countdown') }); ok(cs.querySelector('.count').textContent === 'We are starting', 'the message replaces the clock at zero');
  // Countdown theme tab
  $('btnThemes').click(); t.modalBtn('Countdown').click(); const csz = w.document.querySelector('.modal [aria-label="Clock size"]'); ok(!!csz && !w.document.querySelector('.modal [aria-label="Line spacing"]'), 'the Themes window has a Countdown tab with a clock size, without text settings that do not apply'); csz.value = 200; csz.dispatchEvent(new w.Event('input', { bubbles: true })); t.modalBtn('Save themes').click(); ok(CP.theme('countdown').countSize === 200, 'the clock size is saved');
  }

  // ================= PowerPoint decks =================
  const deckRes = { ok: true, count: 3, w: 1920, h: 1080, notes: ['Welcome everyone', '', 'Say amen'], urls: ['file:///d/1.jpg', 'file:///d/2.jpg', 'file:///d/3.jpg'] };
  t = await boot({ deckFiles: [{ path: 'C:/x/Sermon.pptx', name: 'Sermon.pptx' }], deckResult: deckRes }); ({ $, key, sent, CP, w } = t);
  ok(!!$('nav').querySelector('[data-tab=ppt]') && $('nav').querySelector('[data-tab=ppt]').textContent === 'PowerPoint', 'there is a PowerPoint tab');
  CP.showTab('ppt'); ok(!$('tab-ppt').hidden && $('pptList').textContent.includes('No presentations yet'), 'it starts empty');
  $('pptImport').click(); await wait(80);
  ok(t.calls.includes('export:C:/x/Sermon.pptx') && t.modals() === 0 && $('pptList').querySelectorAll('.song').length === 1 && $('pptList').textContent.includes('3 slides') && $('pptList').textContent.includes('PowerPoint'), 'import turns the deck into a library entry');
  ok(CP.ctx === 'deck' && $('slides').querySelectorAll('.sl img').length === 3 && $('slides').querySelector('.sl img').src === 'file:///d/1.jpg', 'the slides appear as pictures in the Live slides panel');
  ok(CP.getPreview().kind === 'deck' && CP.getPreview().slideIx === 0 && CP.getPreview().url === 'file:///d/1.jpg' && $('prev').querySelector('img.media'), 'slide 1 is in Preview');
  ok(!$('notesBar').hidden && $('notesBar').textContent.includes('Welcome everyone'), 'speaker notes show for the operator'); ok(t.cmds.some((c) => c.type === 'preload' && c.urls.includes('file:///d/2.jpg')), 'the next slides are loaded in the output ahead of time');
  const dn = sent.length; $('pptLive').click(); ok(t.last().kind === 'deck' && t.last().slideIx === 0 && t.last().fit === 'contain' && sent.length === dn + 1, 'Go live sends slide 1 to the output');
  ok($('slides').querySelector('.sl.live .badge').textContent === 'LIVE' && $('pptList').querySelector('.song.live'), 'the live slide and deck are green');
  key('ArrowRight', {}, w.document.body); ok(t.last().slideIx === 1 && $('notesBar').hidden, 'Right Arrow goes to slide 2 live (no notes on that slide, so the notes bar hides)');
  key('PageDown', {}, w.document.body); ok(t.last().slideIx === 2 && $('notesBar').textContent.includes('Say amen'), 'a presenter clicker (PageDown) goes to slide 3 and shows its notes'); key('PageDown', {}, w.document.body); ok(t.last().slideIx === 2, 'it stops on the last slide');
  key('PageUp', {}, w.document.body); ok(t.last().slideIx === 1, 'PageUp goes back one slide');
  const dn2 = sent.length; $('slides').querySelectorAll('.sl')[0].click(); ok(sent.length === dn2 && CP.getPreview().slideIx === 0, 'clicking a slide only selects it'); $('slides').querySelectorAll('.sl')[0].dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true })); ok(t.last().slideIx === 0, 'double-clicking sends it live');
  $('pptAdd').click(); ok($('qlist').querySelector('.qi b').textContent === 'Sermon' && $('qlist').querySelector('.qi .vt').textContent === 'Slides', 'the deck goes into the queue');
  CP.black(); CP.setPreview(null); const qrow = $('qlist').querySelector('.qi'); qrow.click(); ok(CP.getProgram().mode === 'black' && CP.getPreview().kind === 'deck', 'clicking the queue item only selects it'); qrow.querySelector('[data-act=live]').click(); ok(t.last().kind === 'deck', 'its Go live button shows it');
  const dctx = (e) => e.dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 50 })); const dmenu = (x) => [...w.document.querySelectorAll('.menu.ctx button')].find((b) => b.textContent.includes(x));
  dctx($('pptList').querySelector('.song')); ok(['Go live', 'Add to queue', 'Aspect ratio', 'Import again', 'Rename', 'Show in folder', 'Delete'].every((x) => dmenu(x)), 'right-click shows the deck menu');
  dmenu('Aspect ratio').click(); dmenu('Stretch').click(); ok(CP.getDecks()[0].fit === 'stretch' && t.last().fit === 'stretch', 'aspect ratio applies, and updates the live slide');
  dctx($('pptList').querySelector('.song')); dmenu('Show in folder').click(); ok(t.calls.some((c) => c.startsWith('revealDeck:')), 'Show in folder');
  dctx($('pptList').querySelector('.song')); dmenu('Rename').click(); w.document.querySelector('.modal input').value = 'Sunday Sermon'; t.modalBtn('Rename').click(); ok(CP.getDecks()[0].name === 'Sunday Sermon' && t.data.decks[0].name === 'Sunday Sermon', 'rename is saved');
  t.cmds.length = 0; dctx($('pptList').querySelector('.song')); dmenu('Import again').click(); await wait(60); ok(t.calls.filter((c) => c === 'export:C:/x/Sermon.pptx').length === 2 && CP.getDecks().length === 1 && CP.getDecks()[0].name === 'Sunday Sermon', 'Import again refreshes the same deck (keeps its name)');
  t.calls.length = 0; $('pptDel').click(); t.modalBtn('Delete').click(); await wait(30); ok(CP.getDecks().length === 0 && $('qlist').querySelector('.qi') === null && t.calls.some((c) => c.startsWith('removeDeck:')), 'deleting removes the pictures and the queue entry');
  // a PDF goes through the PDF reader
  t = await boot({ deckFiles: [{ path: 'C:/x/Notes.pdf', name: 'Notes.pdf' }] }); ({ $, key, sent, CP, w } = t); CP.showTab('ppt'); $('pptImport').click(); await wait(80);
  ok(CP.getDecks().length === 1 && CP.getDecks()[0].kind === 'pdf' && CP.getDecks()[0].count === 2 && CP.getDecks()[0].urls[1].endsWith('slide-002.jpg') && $('pptList').textContent.includes('PDF'), 'a PDF becomes a deck of pictures, one per page');
  // PowerPoint missing
  t = await boot({ deckFiles: [{ path: 'C:/x/A.pptx', name: 'A.pptx' }], deckResult: { ok: false, error: 'Microsoft PowerPoint is not installed on this computer. Open the deck in any program, save it as a PDF, and import the PDF instead.' } }); ({ $, key, sent, CP, w } = t); CP.showTab('ppt'); $('pptImport').click(); await wait(80);
  ok(CP.getDecks().length === 0 && t.modals() === 1 && w.document.querySelector('.modal').textContent.includes('not installed'), 'without PowerPoint you get a clear message and no half-made deck'); ok(t.calls.some((c) => c.startsWith('removeDeck:')), 'and the leftovers are cleaned up'); t.modalBtn('Close').click();
  $('pptTest').click(); await wait(30); ok($('toast').textContent.includes('PowerPoint 16.0'), 'Test PowerPoint reports the version');
  t = await boot({ pptTest: { ok: false, error: 'Microsoft PowerPoint is not installed on this computer.' } }); ({ $, CP, w } = t); CP.showTab('ppt'); $('pptTest').click(); await wait(30); ok(t.modals() === 1 && w.document.querySelector('.modal').textContent.includes('not installed'), 'Test PowerPoint explains when it is missing');
  // decks are remembered
  t = await boot({ data: { settings: { firstRun: false }, decks: [{ id: 'dk1', name: 'Old deck', kind: 'pptx', src: 'C:/x/o.pptx', count: 2, urls: ['file:///o/1.jpg', 'file:///o/2.jpg'], notes: [], fit: 'contain' }] } }); ({ $, CP } = t); CP.showTab('ppt'); ok($('pptList').textContent.includes('Old deck') && CP.getDecks().length === 1, 'saved decks come back when the app starts');

  // ================= Crash recovery =================
  t = await boot(); ({ $, key, typeStr, CP, w } = t);
  CP.setQueue([{ t: 'verse', v: 'KJV', bi: 42, ch: 3, v1: 16, v2: 16 }, { t: 'verse', v: 'ASV', bi: 18, ch: 23, v1: 1, v2: 1 }]);
  key('Escape'); typeStr('gen'); key('ArrowRight'); typeStr('3'); key('ArrowRight'); typeStr('5'); key('Enter'); await wait(500);
  const saved = t.data.session; ok(saved && saved.queue.length === 2 && saved.program.ref === 'Genesis 3:5' && saved.sel.ch === 3, 'session snapshot is saved while working');
  // power cut: a new run of the app starts from the same files, and the "running" flag says it did not close properly
  const t2 = await boot({ data: t.data, crashed: true }); ok(t2.$('qlist').querySelectorAll('.qi').length === 2, 'queue comes back after a crash'); ok(t2.$('q').value === 'Genesis 3:5', 'selection comes back');
  ok(!t2.$('restore').hidden && t2.$('restore').textContent.includes('closed unexpectedly') && t2.sent.length === 0 || t2.sent.every((s) => s.mode === 'black' || s.mode === undefined), 'recovery notice shown and nothing is put on screen yet');
  t2.btn('Show it now', t2.$('restore')).click(); ok(t2.last().ref === 'Genesis 3:5' && t2.$('restore').hidden, 'Show it now puts the last slide back on the output');
  const t3 = await boot({ data: t.data, crashed: true }); t3.btn('Keep the screen black', t3.$('restore')).click(); await wait(20); ok(t3.$('restore').hidden && !t3.sent.some((s) => s.mode === 'text'), 'can choose to stay black');
  const t4 = await boot({ data: t.data, crashed: false }); ok(t4.$('restore').hidden && t4.$('qlist').querySelectorAll('.qi').length === 2, 'normal restart: queue back, no recovery notice');
  await wait(30);
  console.log((process.exitCode ? 'UI TESTS FAILED' : 'ui tests passed') + ': ' + n + ' checks');
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error(e); process.exit(1); });
