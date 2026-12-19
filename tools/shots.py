"""Screenshots of the real control screen in a real browser, plus a check for text that spills out of its box.
Usage: python3 tools/shots.py OUTDIR [WIDTHxHEIGHT ...]   (serve this folder first: python3 -m http.server 8765)"""
import sys, os, json
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8765/'
OUT = sys.argv[1]; SIZES = sys.argv[2:] or ['1440x900']
os.makedirs(OUT, exist_ok=True)
STUB = """
window.__store = {}; window.__sent = [];
const mk = (c1, c2, label) => { const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 640, 360); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, 640, 360); x.fillStyle = '#fff'; x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.fillText(label || '', 320, 200); return c.toDataURL('image/jpeg', .8); };
const MEDIA = [
 {id:'m1',name:'Sunrise service',kind:'image',url:mk('#f59e0b','#7c2d12'),file:'/a'},
 {id:'m2',name:'Blue waves loop',kind:'video',url:'_t/clip.mp4',file:'/b'},
 {id:'m3',name:'Opening Vid',kind:'video',url:'_t/clip.mp4',file:'/c',w:3840,h:2160},
 {id:'m4',name:'New background for Easter morning',kind:'image',url:mk('#7c1d4f','#1a0a0a'),file:'/d'},
 {id:'m5',name:'Green hills',kind:'image',url:mk('#22c55e','#14532d'),file:'/e'},
 {id:'m6',name:'Render 1080p',kind:'video',url:'_t/clip.mp4',file:'/f'},
 {id:'cd1',name:'Countdown 5 min',kind:'countdown',seconds:300}
];
const DECK = {ok:true,count:3,w:1920,h:1080,notes:['Greet the church and welcome visitors.','Read Matthew 17:20 slowly.','Close in prayer.'],urls:[mk('#14307a','#0a1a4a','Welcome'),mk('#7a1430','#2a0a14',"Today's Message"),mk('#14703a','#08301a','Key Verse')]};
window.presenter = {
  setState(s){ window.__sent.push(s); }, getInfo: async()=>({external:true,width:1920,height:1080}), onInfo(){}, onState(){}, onUpdate(){}, onUpd(){}, outputCmd(){}, mediaStatus(){}, onMediaStatus(f){ window.__status=f; }, revealFile: async()=>true, setZoom(){}, framesOn(){}, onFrame(){},
  appInfo: async()=>({name:'Live Bible Show',version:'1.4.0',packaged:true}), displays: async()=>[{id:'1',primary:true,label:'Main'},{id:'2',primary:false,label:'Screen 2'}], rebuildOutput: async()=>({}),
  storeGet: async(k,d)=> (k in window.__store ? JSON.parse(JSON.stringify(window.__store[k])) : d), storeSet: async(k,v)=>{ window.__store[k]=JSON.parse(JSON.stringify(v)); return true; },
  sessionBegin: async()=>({crashed:false,snapshot:null}),
  loadBible: async()=> Promise.all(['kjv','asv','web'].map(n=>fetch('data/'+n+'.json').then(r=>r.json()))), loadThesaurus: ()=>fetch('lang/thesaurus.json').then(r=>r.json()),
  pickBible: async()=>null, saveBible: async()=>({ok:true}), removeBible: async()=>true, pickSongFiles: async()=>[], pickSongFolder: async()=>[],
  importMedia: async()=>MEDIA, removeMedia: async()=>true,
  pickDecks: async()=>[{path:'C:/Church/Sunday Sermon.pptx',name:'Sunday Sermon.pptx'}], beginDeck: async()=>true, onDeckProgress(){}, cancelDeck: async()=>true, removeDeck: async()=>true, revealDeck: async()=>true, testPowerPoint: async()=>({ok:true,version:'16.0'}), readDeckFile: async()=>null, saveDeckImage: async()=>null, exportDeck: async()=>DECK,
  backupExport: async()=>({ok:true}), backupImport: async()=>({ok:true}), reload: async()=>true, updateCheck: async()=>({ok:true}), updateDownload: async()=>true, updateInstall: async()=>true, restartApp: async()=>true, setFullscreen: async()=>true
};
"""
SCAN = """() => { const bad = [];
 document.querySelectorAll('body *').forEach((e) => {
  const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || e.closest('[hidden]')) return;
  if (e.classList.contains('take')) return;
  if (!['BUTTON','SPAN','B','SMALL','LABEL','DIV','H2','A','P','KBD','I','OPTION','SELECT'].includes(e.tagName)) return;
  const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) return;
  const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
  const clip = cs.textOverflow === 'ellipsis' || cs.overflow === 'auto' || cs.overflow === 'scroll';
  if (!clip && e.scrollWidth > e.clientWidth + 1 && cs.display !== 'inline') bad.push('wider than its box: ' + e.tagName + '#' + (e.id || e.className) + ' "' + e.textContent.trim().slice(0, 40) + '" ' + e.scrollWidth + '>' + e.clientWidth);
  const p = e.closest('.pn,.modal,.top'); if (p && cs.position !== 'fixed') { const pr = p.getBoundingClientRect(); if (r.right > pr.right + 1 || r.left < pr.left - 1) bad.push('outside its panel: ' + e.tagName + '#' + (e.id || e.className) + ' "' + e.textContent.trim().slice(0, 40) + '"'); }
 });
 if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('the page scrolls sideways');
 return bad.slice(0, 25); }"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for size in SIZES:
        w, h = map(int, size.split('x')); pg = b.new_page(viewport={'width': w, 'height': h}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script(STUB + "window.__store.settings = {firstRun:false, locked:true};")
        pg.goto(BASE + 'control.html'); pg.wait_for_function('window.CP && window.CP.ready', timeout=20000); pg.wait_for_timeout(700)
        def shot(name, scan=True):
            pg.wait_for_timeout(350); pg.screenshot(path=f'{OUT}/{name}-{size}.png')
            if scan:
                bad = pg.evaluate(SCAN); print(size, name, 'OK' if not bad else bad)
        k = pg.keyboard
        for c in 'joh': k.press(c)
        k.press('ArrowRight'); k.type('3'); k.press('ArrowRight'); k.type('16'); k.press('Enter'); pg.wait_for_timeout(500); shot('bible')
        pg.click('#nav button[data-tab=songs]'); pg.wait_for_timeout(300)
        if pg.query_selector('.song'): pg.click('.song >> nth=0'); pg.wait_for_timeout(300)
        shot('songs')
        pg.click('#nav button[data-tab=media]'); pg.click('#mediaImport'); pg.wait_for_timeout(700); pg.click('.mt >> nth=1'); pg.wait_for_timeout(600); shot('media-video-selected')
        pg.click('.mt >> nth=0', button='right'); pg.wait_for_timeout(250); shot('media-menu', scan=False); k.press('Escape')
        pg.click('#mediaFolders .f.add'); pg.fill('.modal input', 'Christmas'); pg.click('.modal button:has-text("Create")'); pg.wait_for_timeout(250)
        pg.click('#mediaFolders .f >> nth=0'); pg.click('.mt >> nth=0', button='right'); pg.click('.menu.ctx button:has-text("Move to folder")'); pg.click('.menu.ctx button:has-text("Christmas")'); pg.wait_for_timeout(250); shot('media-folders')
        pg.click('.mt >> nth=3', button='right'); pg.click('.menu.ctx button:has-text("Set as background")'); pg.wait_for_timeout(250); shot('media-menu-background', scan=False); k.press('Escape')
        pg.fill('#mediaSearch', 'easter'); pg.wait_for_timeout(250); shot('media-search'); pg.fill('#mediaSearch', ''); pg.dispatch_event('#mediaSearch', 'input')
        pg.click('.mt:has-text("Countdown")'); pg.wait_for_timeout(400); shot('media-countdown'); pg.click('.player.cd summary'); pg.wait_for_timeout(300); shot('media-countdown-more')
        pg.click('#nav button[data-tab=ppt]'); pg.click('#pptImport'); pg.wait_for_timeout(800); pg.click('#pptLive'); pg.wait_for_timeout(300); shot('powerpoint')
        pg.click('#nav button[data-tab=ann]'); pg.wait_for_timeout(300); shot('announce')
        pg.click('#btnThemes'); pg.wait_for_timeout(500); shot('themes-window'); pg.click('.modal button:has-text("Countdown")'); pg.wait_for_timeout(400); shot('themes-countdown'); pg.click('.modal button:has-text("Cancel")')
        pg.click('#btnSettings'); pg.wait_for_timeout(500); shot('settings-window'); k.press('Escape')
        print(size, 'page errors:', errs[:3]); pg.close()
    b.close()
