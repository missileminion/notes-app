'use strict';
const SZ={web:[1120,700],phone:[414,868],eink:[600,800]};
const PAD={web:[0,36],phone:[0,0],eink:[36,36]}; // frame padding (x, y incl. title bar for web)
let mode='all';
const A={};
function boot(){
  A.web=new SemApp('web',$('#appWeb'),DEV.web);
  A.phone=new SemApp('phone',$('#appPhone'),DEV.phone);
  A.eink=new EinkApp($('#appEink'),DEV.eink);
  
  wireControls();fit();renderDrive();
  window.addEventListener('resize',fit);
  window.__a=A;
}
function nat(k){const [w,h]=SZ[k],[px,py]=PAD[k];return k==='web'?[w,h+py]:[w+px*2,h+py*2]}
function fit(){
  const vw=document.documentElement.clientWidth-48,vh=window.innerHeight;
  const slots=$$('.slot'),sc={};
  if(mode==='all'){
    const w=nat('web')[0],p=nat('phone')[0],e=nat('eink')[0];
    sc.web=Math.min(1,vw/w);
    sc.phone=sc.eink=Math.min(1,(vw-40)/(p+e));
  }else{
    const [w,h]=nat(mode);
    sc[mode]=Math.max(.3,Math.min(1.3,vw/w,(vh-190)/h));
  }
  slots.forEach(s=>{
    const k=s.dataset.d,on=mode==='all'||mode===k;
    s.style.display=on?'':'none';
    if(!on)return;
    const [w,h]=nat(k),f=sc[k];
    const fi=$('.fit',s);fi.style.width=Math.round(w*f)+'px';fi.style.height=Math.round(h*f)+'px';
    $('.frame',s).style.transform=`scale(${f})`;
    $('.ctl',s).style.maxWidth=Math.max(Math.round(w*f),360)+'px';
  });
  $('#stage').dataset.mode=mode;
  A.eink&&A.eink.layout();
}
function wireControls(){
  $$('.modes button').forEach(b=>b.onclick=()=>{mode=b.dataset.m;$$('.modes button').forEach(x=>x.classList.toggle('on',x===b));fit()});
  $$('.slot').forEach(s=>{
    const k=s.dataset.d,dev=DEV[k],app=A[k];
    $('.c-off',s).onchange=e=>{dev.online=!e.target.checked;dev.status=dev.online?'synced':'offline';bus.emit('status',dev);if(dev.online)runSync(dev,true);$('.cstat',s).textContent=dev.online?'Online':'Offline: edits stay on this device'};
    $('.c-auto',s).onchange=e=>{dev.auto=e.target.checked};
    const th=$('.c-theme',s);
    if(th){th.onchange=e=>app.setThemePref(e.target.value);bus.on('theme',a=>{if(a===app)th.value=a.st.themePref})}
  });
  $('#syncAll').onclick=()=>Object.values(DEV).forEach(d=>runSync(d,true));
  $('#reset').onclick=()=>location.reload();
  $('#demo').onclick=conflictDemo;
  bus.on('log',renderDrive);bus.on('nbchange',renderDrive);
  $('#driveSel').onchange=renderDrive;
}
/* scripted scenario: same note edited offline on two devices */
function conflictDemo(){
  const id='equ';
  [['phone','Phone'],['eink','Boox']].forEach(([k])=>{const c=$('.slot[data-d='+k+'] .c-off');c.checked=true;c.onchange({target:c})});
  const P=DEV.phone.store.notes[id],B=DEV.eink.store.notes[id];
  P.blocks[0].x+=' Phone edit: also check units.';
  P.blocks.push({id:uid('b'),k:'p',x:'Added on the phone: sketch the reaction arrows first.'});
  B.blocks[0].x+=' Boox edit: moments first.';
  B.blocks[1].x+=' (Boox)';
  [DEV.phone,DEV.eink].forEach((d,i)=>{const n=d.store.notes[id];n.mod=Date.now();n.dirty=true});
  Object.values(A).forEach(a=>a.refresh());
  $('#demoMsg').textContent='Phone and Boox are offline and both edited “Equilibrium”: the same first line, plus different lines elsewhere. Untick Offline on both to watch them merge.';
}
function renderDrive(){
  const sel=$('#driveSel');
  const ids=Object.keys(DRIVE.notes).filter(i=>!DRIVE.notes[i].gone);
  const cur=sel.value||'fbd';
  sel.innerHTML=ids.map(i=>`<option value="${i}">${esc(DRIVE.notes[i].title||'Untitled note')} · rev ${DRIVE.notes[i].rev}</option>`).join('');
  sel.value=ids.includes(cur)?cur:ids[0];
  const n=DRIVE.notes[sel.value];
  $('#driveFiles').innerHTML=Object.values(DRIVE.nbs).filter(nb=>!nb.gone).sort((a,b)=>a.seq-b.seq).map(nb=>`<div class="df"><div class="dfh">${symSvg(nb.sym,16)}<b>${esc(nb.name)}</b>/</div>${Object.values(DRIVE.notes).filter(x=>x.nb===nb.id&&!x.gone).map(x=>`<div class="dfn">${esc((x.title||'Untitled note').replace(/[\\/:*?"<>|]/g,''))}.md <span>rev ${x.rev}</span></div>`).join('')}</div>`).join('');
  const refs={};Object.values(DRIVE.notes).forEach(n=>n.blocks.forEach(b=>{if(b.k==='img')refs[b.src]=(refs[b.src]||0)+1}));
  const fl=Object.keys(DRIVE.files);
  $('#driveFiles').innerHTML+="<div class=\"df\"><div class=\"dfh\"><b>attachments/</b></div>"+(fl.length?fl.map(h=>`<div class=\"dfn\">${h.slice(0,10)}…${DRIVE.files[h].mime==='image/jpeg'?'.jpg':'.png'} <span>${refs[h]?'used by '+refs[h]+' note':'unreferenced, cleaned after 30 days'}</span></div>`).join(''):'<div class=\"dfn\"><span>no images yet</span></div>')+'</div>';
  $('#driveMd').textContent=n?noteMd(n)+'\n'+(n.comments.length?'/* '+n.id+'.comments.json */\n'+JSON.stringify(n.comments.map(c=>({id:c.id,text:c.text})),null,1):''):'';
  $('#driveLog').innerHTML=DRIVE.log.slice(-40).reverse().map(l=>`<div class="lg"><span>${clock(l.t)}</span><b>${l.dev}</b> ${esc(l.m)}</div>`).join('')||'<div class="lg dim">Nothing synced yet. Edit a note and wait three seconds, or press Sync.</div>';
}
Promise.resolve(window.__vendorReady).then(boot);
