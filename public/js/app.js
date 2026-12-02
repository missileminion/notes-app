'use strict';
/* Boot: load the local store, first-run notebook, choose the skin, settings sheet, Android back button. */
let APP=null;
const SET=()=>loadSettings();
function pickSkin(){
  if(FLAVOR==='boox')return 'eink';
  const s=SET().skin;
  if(s==='web'||s==='phone')return s;
  return Math.min(window.innerWidth,window.innerHeight)<700||window.innerWidth<760?'phone':'web';
}
function firstRun(){
  const S=DEV.local.store;
  if(Object.values(S.nbs).some(isLiveNb))return;
  const nb={id:uid('nb'),name:'Notes',sym:'circle',short:'',cidx:null,seq:1,state:''};
  S.nbs[nb.id]=nb;S.nbsDirty=true;
  const id=uid('n'),mod=Date.now();
  S.notes[id]={id,nb:nb.id,title:'Welcome',blocks:[
    {id:uid('b'),k:'h2',x:'Your notes are plain markdown'},
    {id:uid('b'),k:'p',x:'Every note is a .md file in a folder per notebook, so any markdown editor can open them. Open the menu and choose Sync and device settings to connect your private GitHub notes repository.'},
    {id:uid('b'),k:'p',x:'Try a math block from the + menu, or type a table, a list or code. Delete this note whenever you like.'}],
    comments:[],rev:0,mod,dirty:true,ord:0};
  const s=SET();s.seed={nb:nb.id,note:id,mod};saveSettings(s);
}
/* when the repository is connected for the first time, an untouched welcome note must not be pushed into the user's data */
function dropPristineSeed(){
  const s=SET(),sd=s.seed;if(!sd)return false;
  const S=DEV.local.store,n=S.notes[sd.note];
  if(n&&n.mod===sd.mod&&n.title==='Welcome'&&!S.base.head){delete S.notes[sd.note];if(S.nbs[sd.nb]&&!Object.values(S.notes).some(x=>x.nb===sd.nb))delete S.nbs[sd.nb];S.nbsDirty=false}
  delete s.seed;saveSettings(s);return true;
}
function connect(){
  const s=SET();
  DEV.local.gh=(s.owner&&s.repo&&s.token)?new GH({owner:s.owner,repo:s.repo,branch:s.branch||'main',token:s.token}):null;
  if(DEV.local.gh&&dropPristineSeed()){/* nothing else to do */}
}
function mount(){
  const root=document.getElementById('app');root.innerHTML='';
  const kind=pickSkin(),h=document.createElement('div');h.className='host';root.appendChild(h);
  APP=kind==='eink'?new EinkApp(h,DEV.local):new SemApp(kind,h,DEV.local);
  const s=SET();
  if(kind!=='eink'){APP.st.themePref=s.theme||'system';if(s.ig)APP.st.ig=s.ig;if(s.isp)APP.st.isp=s.isp;APP.applyTheme();APP.applySettings()}
  else if(s.theme)h.dataset.theme='light';
  if(kind==='eink')document.addEventListener('focusin',e=>{const t=e.target;if(t&&t.isContentEditable)t.setAttribute('inputmode','none')});
  bus.on('theme',a=>{const x=SET();x.theme=a.st.themePref;saveSettings(x);if(overlay())overlay().dataset.theme=a.themeNow()});
  window.__app=APP;
}
async function boot(){
  await loadLocal(DEV.local);
  firstRun();connect();mount();
  APP.updateStatus&&APP.updateStatus();
  if(DEV.local.gh)runSync(DEV.local,true);
  const cap=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
  if(cap&&cap.addListener)cap.addListener('backButton',hardBack);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay()){closeSettings()}});
}

/* ---------- Android back button ---------- */
function hardBack(){
  if(overlay()){closeSettings();return}
  const cands=['[data-a="sym-done"]','[data-a="vault-close"]','[data-a="back"]'];
  for(const c of cands){const b=[...document.querySelectorAll(c)].find(x=>x.offsetParent!==null&&!x.hidden);if(b){b.click();return}}
  const cap=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
  if(cap&&cap.minimizeApp)cap.minimizeApp();
}

/* ---------- settings sheet ---------- */
const overlay=()=>document.getElementById('setov');
function closeSettings(){const o=overlay();if(o)o.remove()}
function openSettings(){
  if(overlay())return;
  const s=SET(),d=DEV.local,connected=!!d.gh,kind=APP&&APP.k;
  const o=document.createElement('div');o.id='setov';o.dataset.theme=APP&&APP.themeNow?APP.themeNow():'light';o.className=kind==='eink'?'eink':'';
  const f=(id,l,v,t,ph)=>`<label class="sf"><span>${l}</span><input id="${id}" type="${t||'text'}" value="${esc(v||'')}" placeholder="${ph||''}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
  o.innerHTML=`<div class="setbox" role="dialog" aria-label="Sync and device settings"><div class="seth"><b>Sync and device settings</b><button class="setx" id="set-x" aria-label="Close">Close</button></div>
<p class="setn">Notes sync as plain markdown files to a private GitHub repository. Create a repository (private, with a first commit or empty) and a fine-grained token with <b>Contents: read and write</b> for only that repository. The token is kept on this device only.</p>
${f('set-owner','GitHub user',s.owner,'text','your-user-name')}${f('set-repo','Repository',s.repo,'text','notes-data')}${f('set-branch','Branch',s.branch||'main')}${f('set-token','Token',s.token,'password',connected?'saved on this device':'github_pat_…')}
<div class="setm" id="set-msg" role="status">${connected?(d.status==='offline'&&d.error?'Last sync problem: '+esc(d.error):'Connected. Last sync '+(d.last?ago(d.last):'not yet')):'Not connected. Notes stay on this device until you connect.'}</div>
<div class="setr"><button class="setb pri" id="set-save">${connected?'Save and sync':'Connect and sync'}</button>${connected?'<button class="setb" id="set-off">Disconnect</button>':''}</div>
${FLAVOR==='boox'?'':`<div class="setr sk"><span>Layout</span><select id="set-skin"><option value="auto">Automatic</option><option value="web">Desktop</option><option value="phone">Phone</option></select></div>`}
</div>`;
  document.body.appendChild(o);
  const sel=o.querySelector('#set-skin');if(sel)sel.value=s.skin||'auto';
  const msg=t=>{o.querySelector('#set-msg').textContent=t};
  o.addEventListener('click',e=>{if(e.target===o)closeSettings()});
  o.querySelector('#set-x').onclick=closeSettings;
  const off=o.querySelector('#set-off');
  if(off)off.onclick=()=>{const x=SET();delete x.token;saveSettings(x);DEV.local.gh=null;DEV.local.store.base={head:'',paths:{},notes:{},nbs:{}};DEV.local.status='synced';bus.emit('status',DEV.local);persistNow();closeSettings()};
  if(sel)sel.onchange=()=>{const x=SET();x.skin=sel.value==='auto'?undefined:sel.value;saveSettings(x);location.reload()};
  o.querySelector('#set-save').onclick=async()=>{
    const v=id=>o.querySelector('#'+id).value.trim();
    const x=SET(),cfg={owner:v('set-owner'),repo:v('set-repo'),branch:v('set-branch')||'main',token:v('set-token')||x.token||''};
    if(!cfg.owner||!cfg.repo||!cfg.token){msg('Fill in the user, repository and token.');return}
    msg('Checking the repository…');
    try{
      const gh=new GH(cfg);await gh.api('');
      Object.assign(x,cfg);saveSettings(x);
      const same=DEV.local.gh&&DEV.local.gh.owner===cfg.owner&&DEV.local.gh.repo===cfg.repo&&DEV.local.gh.branch===cfg.branch;
      if(!same){DEV.local.store.base={head:'',paths:{},notes:{},nbs:{}}}
      connect();
      msg('Connected. Syncing…');
      const r=await runSync(DEV.local,true);
      if(DEV.local.status==='offline'&&DEV.local.error){msg('Connected, but the first sync failed: '+DEV.local.error)}
      else{closeSettings();if(APP&&APP.refresh)APP.refresh()}
    }catch(e){msg('Could not reach that repository: '+String(e.message||e).slice(0,140)+'. Check the names and that the token has Contents read and write for it.')}
  };
}

document.addEventListener('DOMContentLoaded',boot);
