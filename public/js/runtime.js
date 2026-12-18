'use strict';
/* globals shared by every screen: auto-sync, event fan-out, lazy libraries, Boox pressed state and sync icon */
const apps=[];
const LIGHT=FLAVOR==='boox';
/* how long after you stop typing a change is uploaded, and how often other devices are checked */
const PUSH_AFTER=LIGHT?45000:FLAVOR==='phone'?20000:8000;
const POLL_EVERY=LIGHT?600000:FLAVOR==='phone'?180000:30000;
function scheduleAuto(dev){
  persistSoon();
  clearTimeout(dev.timer);
  dev.lastEdit=Date.now();
  dev.timer=setTimeout(()=>{if(dev.auto&&dev.gh)runSync(dev,false)},PUSH_AFTER);
  /* the sync dot shows that a change is waiting to upload */
  if(!dev._pendShown){dev._pendShown=true;bus.emit('status',dev)}
}
/* poll for changes on other devices; the Boox build checks rarely and never in the background */
setInterval(()=>{const d=DEV.local;if(document.hidden)return;if(Date.now()-(d.lastEdit||0)<10000)return;if(d.auto&&d.gh&&d.status!=='syncing')runSync(d,false)},POLL_EVERY);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&DEV.local.gh)runSync(DEV.local,false);if(document.hidden){persistNow();if(DEV.local.gh&&DEV.local.auto&&hasDirty(DEV.local))runSync(DEV.local,false)}});
window.addEventListener('online',()=>{DEV.local.online=true;if(DEV.local.gh)runSync(DEV.local,false)});
/* the browser's offline flag is not trusted; the next sync attempt finds out for real */
window.addEventListener('offline',()=>{});
window.addEventListener('pagehide',()=>{persistNow()});
document.addEventListener('selectionchange',()=>apps.forEach(a=>a.onSel&&a.onSel()));
bus.on('status',d=>apps.forEach(a=>{if(a.dev===d)a.updateStatus()}));
bus.on('synced',({dev,res})=>apps.forEach(a=>{if(a.dev===dev)a.afterSync(res)}));
const sysDark=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
if(sysDark&&sysDark.addEventListener)sysDark.addEventListener('change',()=>apps.forEach(a=>a.applyTheme&&a.applyTheme()));

/* math and diagram libraries load only when a note needs them (the Boox build stays light) */
const libTried={},libDone={};
function loadLib(name){
  if(libTried[name])return libTried[name];
  libTried[name]=new Promise(ok=>{
    const add=src=>new Promise(r=>{const s=document.createElement('script');s.src=src;s.onload=()=>r();s.onerror=()=>r();document.head.appendChild(s)});
    const done=()=>{libDone[name]=true;ok()};
    if(name==='katex'){const l=document.createElement('link');l.rel='stylesheet';l.href='vendor/katex.css';document.head.appendChild(l);add('vendor/katex.min.js').then(done)}
    else add('vendor/mermaid.min.js').then(done);
  });
  return libTried[name];
}

/* e-ink: an instant pressed state, no animation */
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('.eink button:not(.k):not(.tz):not(.grip)');if(b){b.classList.add('pr');const off=()=>{b.classList.remove('pr');document.removeEventListener('pointerup',off);document.removeEventListener('pointercancel',off)};document.addEventListener('pointerup',off);document.addEventListener('pointercancel',off)}});

/* E-ink morph sync. Two superellipses orbit and dock. Pixel-snapped, 2 fps, stops when synced. set('synced') snaps to the docked pose. */
function einkMorph(cv, opt = {}) {
  const N = 32, FRAMES = 8, DOCK = 5, ctx = cv.getContext('2d'), img = ctx.createImageData(N, N);
  const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const inside = (x, y, cx, cy, a, n) => Math.pow(Math.abs(x - cx) / a, n) + Math.pow(Math.abs(y - cy) / a, n) <= 1;
  function pose(f, d) {
    const th = (f / FRAMES) * Math.PI, m = 0.5 - 0.5 * Math.cos(th);
    let p = { ax: 16 + 8 * Math.cos(th), ay: 16 + 3.5 * Math.sin(th), na: 2 + 10 * m, nb: 2 + 10 * (1 - m), a: 7 };
    p.bx = 32 - p.ax; p.by = 32 - p.ay;
    if (d > 0) { const t = ease(d / DOCK);
      p = { ax: lerp(p.ax, 21, t), ay: lerp(p.ay, 16, t), bx: lerp(p.bx, 11, t), by: lerp(p.by, 16, t),
            na: 2, nb: lerp(p.nb, 2, t), a: lerp(7, 8, t) }; }
    return p;
  }
  function draw(f, d) {
    const p = pose(f, d);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = x + .5, py = y + .5;
      const on = inside(px, py, p.ax, p.ay, p.a, p.na) !== inside(px, py, p.bx, p.by, p.a, p.nb);
      const i = (y * N + x) * 4, v = on ? 0 : 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  function fit() {
    if (!opt.size) return;
    const dpr = window.devicePixelRatio || 1, k = Math.max(1, Math.floor(opt.size * dpr / N));
    cv.style.width = cv.style.height = (N * k / dpr) + 'px';
  }
  let f = opt.frame || 0, d = opt.dock || 0, fps = opt.fps || 2, target = 'syncing', timer = null;
  function step() {
    if (target === 'syncing') { if (d > 0) d--; else f = (f + 1) % FRAMES; return true; }
    return false;
  }
  function loop() {
    clearTimeout(timer); timer = null;
    if (document.hidden) return;
    if (target !== 'syncing') return;
    timer = setTimeout(() => { if (step()) draw(f, d); loop(); }, 1000 / fps);
  }
  fit(); draw(f, d);
  return {
    set(s) {
      target = s;
      if (s === 'synced') { f = 0; d = DOCK; draw(f, d); }
      loop();
    },
    stop(){clearTimeout(timer);timer=null}
  };
}
