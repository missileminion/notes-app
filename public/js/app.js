'use strict';
const APP_VERSION="1.5.10-web";
/* Boot: load the local store, first-run notebook, choose the skin, settings sheet, Android back button, keyboard and status bar. */
let APP=null;
const SET=()=>loadSettings();
const PLUG=n=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins[n];
function pickSkin(){
  if(FLAVOR==='boox')return 'eink';
  if(FLAVOR==='phone')return 'phone';
  const s=SET().skin;
  if(s==='web'||s==='phone')return s;
  return window.innerWidth<760?'phone':'web';
}
function firstRun(){
  const S=DEV.local.store;
  if(Object.values(S.nbs).some(isLiveNb))return;
  const nb={id:uid('nb'),name:'Notes',sym:'circle',seq:1};
  S.nbs[nb.id]=nb;
  const id=uid('n'),mod=Date.now();
  S.notes[id]={id,nb:nb.id,title:'Welcome',blocks:[
    {id:uid('b'),k:'h2',x:'Your notes are plain markdown'},
    {id:uid('b'),k:'p',x:'Every note is a .md file in a folder per notebook, so any markdown editor can open them. To sync, open Settings and choose Sync and device settings, then connect your private GitHub notes repository.'},
    {id:uid('b'),k:'p',x:'Try a math block or a table from the insert menu, or start a line with # for a heading, - for a list, or ``` for code. Delete this note whenever you like.'}],
    comments:[],rev:0,mod,dirty:true,ord:0};
  const s=SET();s.seed={nb:nb.id,note:id,mod};saveSettings(s);
  persistSoon();
}
/* the first time a repository is connected, an untouched welcome note is not pushed into it */
function dropPristineSeed(){
  const s=SET(),sd=s.seed;if(!sd)return;
  const S=DEV.local.store,n=S.notes[sd.note];
  if(n&&n.mod===sd.mod&&n.title==='Welcome'&&!S.base.head){
    delete S.notes[sd.note];
    if(S.nbs[sd.nb]&&!Object.values(S.notes).some(x=>x.nb===sd.nb))delete S.nbs[sd.nb];
  }
  delete s.seed;saveSettings(s);
}
function connect(){
  const s=SET();
  DEV.local.gh=(s.owner&&s.repo&&s.token)?new GH({owner:s.owner,repo:s.repo,branch:s.branch||'main',token:s.token}):null;
  if(DEV.local.gh)dropPristineSeed();
}

/* ---------- status bar (Android) ---------- */
function paintStatusBar(){
  const sb=PLUG('StatusBar');if(!sb)return;
  const dark=APP&&APP.k!=='eink'&&APP.themeNow&&APP.themeNow()==='dark';
  const bg=APP&&APP.k==='eink'?'#FFFFFF':dark?'#000000':'#F7F6F3';
  try{sb.setOverlaysWebView({overlay:false});sb.setBackgroundColor({color:bg});sb.setStyle({style:dark?'DARK':'LIGHT'})}catch(e){}
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=bg;
}

/* ---------- visible area: follows the on-screen keyboard ---------- */
function fitViewport(){
  const vv=window.visualViewport,h=vv?vv.height:window.innerHeight;
  document.documentElement.style.setProperty('--vvh',Math.round(h)+'px');
  if(APP&&APP.layout)APP.layout();
  const a=document.activeElement;
  if(a&&(a.isContentEditable||/^(INPUT|TEXTAREA)$/.test(a.tagName))){
    setTimeout(()=>{
      const s=getSelection();let r=null;
      if(s.rangeCount&&a.isContentEditable){const rg=s.getRangeAt(0).cloneRange();rg.collapse(true);r=rg.getClientRects()[0]||null}
      if(!r)r=a.getBoundingClientRect();
      const vh=vv?vv.height:window.innerHeight;
      if(r&&(r.bottom>vh-90||r.top<60)){const el=a.isContentEditable?elOf(s.anchorNode):a;if(el&&el.scrollIntoView)el.scrollIntoView({block:'center'})}
    },60);
  }
}

function mount(){
  const root=document.getElementById('app');root.innerHTML='';
  const kind=pickSkin(),h=document.createElement('div');h.className='host';root.appendChild(h);
  const s=SET();
  APP=kind==='eink'?new EinkApp(h,DEV.local):new SemApp(kind,h,DEV.local);
  if(kind!=='eink'){APP.st.themePref=s.theme||'system';if(s.ig)APP.st.ig=s.ig;if(s.isp)APP.st.isp=s.isp;APP.applyTheme();APP.applySettings()}
  bus.on('theme',a=>{const x=SET();x.theme=a.st.themePref;saveSettings(x);const o=overlay();if(o)o.dataset.theme=a.themeNow();paintStatusBar()});
  bus.on('prefs',a=>{const x=SET();x.ig=a.st.ig;x.isp=a.st.isp;saveSettings(x)});
  if(sysDark&&sysDark.addEventListener)sysDark.addEventListener('change',paintStatusBar);
  window.__app=APP;
}
async function boot(){
  await loadLocal(DEV.local);
  firstRun();connect();mount();showVersionTag();
  fitViewport();paintStatusBar();
  if(window.visualViewport)visualViewport.addEventListener('resize',fitViewport);
  window.addEventListener('resize',fitViewport);
  APP.updateStatus&&APP.updateStatus();
  if(DEV.local.gh)runSync(DEV.local,true);
  const cap=PLUG('App');
  if(cap&&cap.addListener)cap.addListener('backButton',hardBack);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay()){e.stopPropagation();closeSettings()}},true);
}

/* ---------- Android back button: close the top layer, then go up one level, then leave the app ---------- */
function hardBack(){
  if(closeViewer())return;
  if(APP&&APP.closeHtmlCode&&APP.closeHtmlCode())return;
  if(APP&&APP.wrap&&APP.wrap.dataset.fs==='1'&&APP.setFs)APP.setFs(false,true);
  if(overlay()){closeSettings();return}
  const a=APP;if(!a)return;
  const st=a.st,leave=()=>{const c=PLUG('App');if(c&&c.minimizeApp)c.minimizeApp()};
  const openMenu=a.root.querySelector('.menu.open');if(openMenu){a.closeMenus&&a.closeMenus();openMenu.classList.remove('open');return}
  if(a.k==='eink'){
    if(st.rich||st.symFor||st.comp||a.mode()!=='read'||st.review||st.q||st.view!=='lib'){a.back();return}
    return leave();
  }
  if(a.r('vault')&&!a.r('vault').hidden)return a.closeVault();
  if(st.rich)return a.closeRich(true);
  if(st.symFor)return a.symDone();
  if(st.comp)return a.closeComposer();
  if(a.k==='phone'){
    const m=a.mode();
    if(m==='edit')return a.exitEdit();
    if(m==='search'||m==='namekb'){const el=document.activeElement;if(el&&el.blur)el.blur();a.setMode('read');return}
    if(st.review)return a.setReview(false);
    if(!st.pagesOpen)return a.setPages(true);
    return leave();
  }
  if(st.review)return a.setReview(false);
  leave();
}

/* ---------- settings sheet ---------- */
const overlay=()=>document.getElementById('setov');
/* small version tag, bottom left of the desktop layout */
function showVersionTag(){if(window.__FLAVOR!=='web'||document.getElementById('vtag'))return;const v=document.createElement('div');v.id='vtag';v.textContent='v'+APP_VERSION.replace('-web','');v.title='Version '+APP_VERSION;document.body.appendChild(v)}
function closeSettings(){const o=overlay();if(o)o.remove()}
function openSettings(){
  if(overlay())return;
  if(APP&&APP.closeMenus)APP.closeMenus();
  const s=SET(),d=DEV.local,connected=!!d.gh,kind=APP&&APP.k;
  const o=document.createElement('div');o.id='setov';o.dataset.theme=kind==='eink'?'light':(APP&&APP.themeNow?APP.themeNow():'dark');if(kind==='eink')o.className='eink';
  const f=(id,l,v,t,ph)=>`<label class="sf"><span>${l}</span><input id="${id}" type="${t||'text'}" value="${escA(v||'')}" placeholder="${escA(ph||'')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label>`;
  const status=connected?(d.status==='offline'&&d.error?'Last sync problem: '+esc(d.error):'Connected. Last sync '+(d.last?ago(d.last):'not yet')+'.'):'Not connected. Notes stay on this device until you connect.';
  o.innerHTML=`<div class="setbox" role="dialog" aria-modal="true" aria-label="Sync and device settings"><div class="seth"><b>Sync and device settings</b><button class="setx" id="set-x" type="button">Close</button></div>
<p class="setn" style="margin-top:-4px;opacity:.6">Version ${APP_VERSION} (${esc(window.__FLAVOR||'web')}). See CHANGELOG.md in the repository.</p>
<p class="setn">Notes sync as plain markdown files to a private GitHub repository. Create a fine-grained token with <b>Contents: read and write</b> for only that repository. The token is kept on this device only.</p>
${f('set-owner','GitHub user',s.owner,'text','your-user-name')}${f('set-repo','Repository',s.repo,'text','notes-data')}${f('set-branch','Branch',s.branch||'main')}${f('set-token','Token','','password',connected?'saved on this device (leave empty to keep)':'github_pat_…')}
<div class="setm" id="set-msg" role="status">${status}</div>
<div class="setr"><button class="setb pri" id="set-save" type="button">${connected?'Save and sync':'Connect and sync'}</button>${connected?'<button class="setb" id="set-off" type="button">Disconnect</button>':''}</div>
<div class="setr sk"><span>Recover notes</span><button class="setb" id="set-rec" type="button">Show saved copies</button></div><div id="set-reclist" class="setn"></div>
${FLAVOR==='web'?`<div class="setr sk"><span>Layout</span><select id="set-skin"><option value="auto">Automatic</option><option value="web">Desktop</option><option value="phone">Phone</option></select></div>`:''}
</div>`;
  document.body.appendChild(o);
  const sel=o.querySelector('#set-skin');if(sel)sel.value=s.skin||'auto';
  const msg=t=>{o.querySelector('#set-msg').textContent=t};
  o.addEventListener('click',e=>{if(e.target===o)closeSettings()});
  o.querySelector('#set-x').onclick=closeSettings;
  const off=o.querySelector('#set-off');
  if(off)off.onclick=()=>{
    if(!off.dataset.armed){off.dataset.armed='1';off.textContent='Tap again to disconnect';setTimeout(()=>{if(off.isConnected){delete off.dataset.armed;off.textContent='Disconnect'}},3500);return}
    const x=SET();delete x.token;saveSettings(x);DEV.local.gh=null;DEV.local.status='synced';DEV.local.error=null;
    bus.emit('status',DEV.local);persistNow();closeSettings();
  };
  if(sel)sel.onchange=()=>{const x=SET();if(sel.value==='auto')delete x.skin;else x.skin=sel.value;saveSettings(x);persistNow().then(()=>location.reload())};
  const rb=o.querySelector('#set-rec');
  rb.onclick=async()=>{
    const box=o.querySelector('#set-reclist'),list=await recoverList();
    if(!list.length){box.textContent='Nothing to recover. Sync keeps a copy here, for 60 days, of anything it removes or does not keep.';return}
    box.innerHTML=list.slice(0,40).map((r,i)=>'<div class="setr" style="justify-content:space-between;margin:6px 0"><span><b>'+esc(r.title||'Untitled')+'</b><br><small>'+esc(new Date(r.at).toLocaleString())+' · '+esc(r.why||'')+'</small></span><button class="setb" data-rec="'+i+'" type="button">Restore</button></div>').join('');
    box.querySelectorAll('[data-rec]').forEach(b=>b.onclick=()=>{
      const nb=(APP.st&&APP.st.nb)||(APP.nbs&&APP.nbs()[0]&&APP.nbs()[0].id);if(!nb){b.textContent='No notebook';return}
      recoverRestore(list[+b.dataset.rec],nb);scheduleAuto(DEV.local);b.textContent='Restored as a new note';b.disabled=true;
      if(APP.afterStructure)APP.afterStructure();else APP.refresh();
    });
  };
  const save=o.querySelector('#set-save');
  save.onclick=async()=>{
    const v=id=>o.querySelector('#'+id).value.trim();
    const x=SET(),cfg={owner:v('set-owner'),repo:v('set-repo').replace(/\.git$/,''),branch:v('set-branch')||'main',token:v('set-token')||x.token||''};
    const gm=cfg.repo.match(/github\.com\/([^/]+)\/([^/]+)/);if(gm){cfg.owner=gm[1];cfg.repo=gm[2].replace(/\.git$/,'')}
    if(!cfg.owner||!cfg.repo||!cfg.token){msg('Fill in the user, repository and token.');return}
    if(!navigator.onLine){msg('No network connection. Try again when you are online.');return}
    save.disabled=true;msg('Checking the repository…');
    try{
      const gh=new GH(cfg);const info=await gh.api('');
      if(info.data&&info.data.permissions&&!info.data.permissions.push){msg('That token can read the repository but not write to it. Give it Contents: read and write.');save.disabled=false;return}
      /* a different repository starts from nothing; the same one keeps what this device knows it holds */
      const same=x.owner===cfg.owner&&x.repo===cfg.repo&&(x.branch||'main')===cfg.branch;
      Object.assign(x,cfg);saveSettings(x);
      if(!same)DEV.local.store.base={head:'',paths:{},notes:{},nbs:{}};
      connect();
      msg('Connected. Syncing…');
      await runSync(DEV.local,true);
      save.disabled=false;
      if(DEV.local.status==='offline'&&DEV.local.error){msg('Connected, but the sync failed: '+DEV.local.error)}
      else{closeSettings();if(APP){if(APP.afterStructure)APP.afterStructure();else APP.refresh()}}
    }catch(e){save.disabled=false;msg('Could not reach that repository ('+String(e.message||e).slice(0,120)+'). Check the user and repository names, and that the token has Contents: read and write for it.')}
  };
}

document.addEventListener('DOMContentLoaded',boot);
