'use strict';
/* Boox skin: library, notebook and note screens, paged. The editing itself is the shared editor. */
const SYM_SHORT=['Shapes','Electrical','Mechanical','Structural','Math','Other'];
class EinkApp extends EditorBase{
 constructor(root,dev){
  super();
  this.k='eink';this.root=root;this.dev=dev;this.touchy=true;
  this.st={view:'lib',nb:null,note:null,review:false,q:'',page:0,pages:1,symFor:null,symGroup:0,comp:null,rich:null,shift:false,layer:'abc',stale:false,openThr:new Set(),expandAll:false,rvIndex:0,idx:new Set(),pagesOpen:false};
  root.classList.add('napp','eink');root.dataset.theme='light';
  this.bind();this.bindEditor();this.render();
  apps.push(this);
 }
 r(n){return this.root.querySelector('.r-'+n)}
 /* ---------- html pieces ---------- */
 tile(nb){const ns=this.notesOf(nb.id);return `<button class="tile" data-a="open-nb" data-id="${nb.id}"><span class="ts">${symSvg(nb.sym,30)}</span><span class="tn">${esc(nb.name)}</span><span class="tm">${ns.length} note${ns.length===1?'':'s'}${ns[0]?' · '+dayLabel(ns[0].mod):''}</span></button>`}
 libInner(){return this.st.q.trim()?this.resultsHtml():this.cont()+this.nbs().map(b=>this.tile(b)).join('')+this.vaultTile()}
 vaultTile(){const c=this.vaultCount();return `<button class="tile vlt" data-a="vault"><span class="ts">${ICON('trash','l')}</span><span class="tn">Archive &amp; Trash</span><span class="tm">${c?c+' item'+(c>1?'s':''):'Empty'}</span></button>`}
 cont(){const n=liveNotes(this.S).sort((a,b)=>b.mod-a.mod)[0];if(!n)return '';const nb=this.S.nbs[n.nb];return `<button class="tile cont" data-a="open-note" data-id="${n.id}"><span class="tm cl">Continue</span><span class="tn">${esc(n.title||'Untitled note')}</span><span class="tm">${esc(nb.name)} · ${dayLabel(n.mod)}${n.comments.length?' · '+n.comments.length+' comment'+(n.comments.length>1?'s':''):''}</span></button>`}
 row(n,withNb){const nb=this.S.nbs[n.nb];return `<button class="nrow" data-a="open-note" data-id="${n.id}"${withNb?'':` data-id2="${n.id}"`}>${withNb?`<span class="rs">${symSvg(nb.sym,18)}</span>`:''}<span class="tt"><b>${esc(n.title||'Untitled note')}</b><span class="pv">${esc(notePreview(n))}</span></span><span class="tm">${withNb?esc(nb.name):(n.pin?'<b>Pinned</b> · ':'')+dayLabel(n.mod)}</span></button>`}
 resultsHtml(){const q=this.st.q.trim().toLowerCase(),r=liveNotes(this.S).filter(n=>noteText(n).toLowerCase().includes(q)).sort((a,b)=>b.mod-a.mod);return r.length?r.map(n=>this.row(n,true)).join(''):`<p class="none">No notes match “${esc(this.st.q)}”.</p>`}
 plainRow(label,sub,attrs){return `<button class="nrow" ${attrs}><span class="tt"><b>${label}</b>${sub?`<span class="pv">${sub}</span>`:''}</span><span class="tm">${ICON('cr','s')}</span></button>`}
 toolsHtml(){
  return `<button class="tb" data-cmd="bold" aria-label="Bold"><b>B</b><span>Bold</span></button><button class="tb" data-cmd="italic" aria-label="Italic"><i>I</i><span>Italic</span></button><button class="tb" data-cmd="strikeThrough" aria-label="Strikethrough"><s>S</s><span>Strike</span></button><button class="tb" data-cmd="superscript" aria-label="Superscript">${SSX.sup}<span>Super</span></button><button class="tb" data-cmd="subscript" aria-label="Subscript">${SSX.sub}<span>Sub</span></button><button class="tb lstb" data-cmd="lout" aria-label="Outdent">${ICON('outdent')}<span>Outdent</span></button><button class="tb lstb" data-cmd="lin" aria-label="Indent">${ICON('indent')}<span>Indent</span></button><button class="tb" data-cmd="task" aria-label="Checklist">${ICON('task')}<span>Checklist</span></button><button class="tb needsel" data-cmd="highlight" aria-label="Highlight">${ICON('hl')}<span>Highlight</span></button><button class="tb needsel r-cbtn" data-a="comment" aria-label="Comment">${ICON('cmt')}<span>Comment</span></button>`;
 }
 symHtml(){
  const nb=this.S.nbs[this.st.symFor];if(!nb)return '';const g=SYM_GROUPS[this.st.symGroup];
  return `<div class="symov r-symov"><div class="flds"><label class="fld fn"><span class="fl">Name</span><input class="nbname r-nbname" value="${escA(nb.name)}" spellcheck="false" autocomplete="off"></label><label class="fld fs"><span class="fl">Short name</span><input class="nbname r-nbshort" value="${escA(nb.short||'')}" placeholder="${escA(autoShort(nb.name)||'NEW')}" maxlength="4" spellcheck="false" autocomplete="off"></label></div>
  <div class="fl symh">Symbol <em class="symcur">${symName(nb.sym)}</em></div><div class="symtabs">${SYM_GROUPS.map((n,i)=>`<button class="vtb${i===this.st.symGroup?' on':''}" data-a="sym-grp" data-g="${i}">${SYM_SHORT[i]}</button>`).join('')}</div>
  <div class="symgrid">${SYMS.filter(s=>s[3]===g).map(s=>`<button class="sg ${s[0]===nb.sym?'on':''}" data-a="set-sym" data-id="${s[0]}" aria-label="${s[1]}" aria-pressed="${s[0]===nb.sym}">${symSvg(s[0],28)}</button>`).join('')}</div></div>`;
 }
 html(){
  const st=this.st,n=this.note(),nb=this.S.nbs[st.nb],nbs=this.nbs();
  let left='',body='',more='';
  const q=`<label class="search">${ICON('search','s')}<input class="q r-q" placeholder="Search notes" value="${escA(st.q)}" spellcheck="false" autocomplete="off"><button type="button" class="qclr r-qclr" data-a="qclr" aria-label="Clear search"${st.q?'':' hidden'}>${ICON('x','s')}</button></label>`;
  if(st.symFor){left=`<button class="back" data-a="sym-done">${ICON('back','l')}<span>Notebook</span></button>`}
  else if(st.view==='lib'){left=`<span class="ht">Library</span>`;
   body=`${q}<div class="lstv"><div class="lst ${st.q.trim()?'rows':'grid'}" data-rh="${st.q.trim()?72:168}">${this.libInner()}</div></div>`;
  }else if(st.view==='nb'&&nb){left=`<button class="back" data-a="back">${ICON('back','l')}<span>Library</span></button>`;
   body=`<div class="nbh"><span class="cs">${symSvg(nb.sym,30)}</span><div><h1>${esc(nb.name)}</h1><div class="meta">${this.notesOf(nb.id).length} notes</div></div><button class="ib" data-a="nb-edit" aria-label="Notebook settings"><span>Edit</span>${ICON('pen','s')}</button></div><div class="lstv"><div class="lst rows" data-rh="72">${this.notesOf(nb.id).map(x=>this.row(x)).join('')}</div></div>`;
  }else if(st.view==='more'){left=`<button class="back" data-a="back">${ICON('back','l')}<span>Note</span></button>`;
   body=`<div class="nbh"><div><h1>More</h1><div class="meta">Insert into this note, or jump around it</div></div></div><div class="lstv"><div class="lst rows" data-rh="72">${n&&n.kind==='html'?this.plainRow('Edit HTML code','Change the page itself','data-a="html-code"'):INS_ITEMS.map(i=>this.plainRow(i[1],'',`data-a="ins" data-ins="${i[0]}"`)).join('')+this.plainRow('Index','Headings in this note','data-a="idx-view"')}${n?this.plainRow(n.pin?'Unpin':'Pin to top',n.pin?'Back to its usual place in the list':'Keep it first in this notebook','data-a="note-pin"'):''}${this.plainRow('Archive this note','Hide it, never delete','data-a="note-arch"')}${this.plainRow('Move to trash','Stays in Trash until you delete it','data-a="note-trash"')}</div></div>`;
  }else if(st.view==='vault'){left=`<button class="back" data-a="back">${ICON('back','l')}<span>Library</span></button>`;
   const tab=st.vtab||'archived',A=this.vaultList('archived'),T=this.vaultList('trashed'),list=tab==='trashed'?T:A;
   const vrow=i=>`<div class="nrow vrow"><span class="tt"><b>${esc(i.t)}</b><span class="pv">${esc(i.sub)}</span></span><button class="btn" data-a="restore" data-k="${i.kind}" data-id="${i.id}">Restore</button>${tab==='trashed'?`<button class="btn" data-a="purge" data-k="${i.kind}" data-id="${i.id}">Delete forever</button>`:''}</div>`;
   body=`<div class="nbh"><div><h1>Archive &amp; Trash</h1><div class="meta">${tab==='trashed'?'Stays here until you delete it. Nothing is removed automatically.':'Hidden from your lists, never deleted.'}</div></div></div><div class="symtabs vt"><button class="vtb${tab==='archived'?' on':''}" data-a="vtab" data-v="archived">Archive (${A.length})</button><button class="vtb${tab==='trashed'?' on':''}" data-a="vtab" data-v="trashed">Trash (${T.length})</button></div><div class="lstv"><div class="lst rows" data-rh="72">${list.length?list.map(vrow).join(''):`<p class="none">${tab==='trashed'?'Trash is empty.':'Nothing archived.'}</p>`}</div></div>`;
  }else if(st.view==='idx'&&n){left=`<button class="back" data-a="back">${ICON('back','l')}<span>Note</span></button>`;
   const ol=outlineOf(n);
   body=`<div class="nbh"><div><h1>Index</h1><div class="meta">${esc(n.title||'Untitled note')}</div></div></div><div class="lstv"><div class="lst rows" data-rh="72">${ol.length?ol.map(h=>`<button class="nrow ixr l${h.lv}" data-a="goto-h" data-b="${h.id}"><span class="tt"><b>${esc(h.t)}</b></span><span class="tm">${ICON('cr','s')}</span></button>`).join(''):'<p class="none">This note has no headings yet.</p>'}</div></div>`;
  }else if(n){left=`<button class="back" data-a="back">${ICON('back','l')}<span>${esc(nb.name)}</span></button>`;
   body=`<div class="frame r-frame r-lbhost"><article class="doc r-doc"><h1 class="title r-title" contenteditable="false" spellcheck="true" data-ph="Untitled note"></h1><div class="meta"><span class="mnb r-pill"></span><span class="r-med"></span></div><div class="cfb r-cfb" hidden contenteditable="false"><span></span><button data-a="cf-dismiss">Dismiss</button></div><div class="body r-body" contenteditable="false" spellcheck="true"></div></article></div>`;
  }
  const pager=`<div class="pager"><button class="pb" data-a="pg" data-d="-1" aria-label="Previous page">${ICON('back','l')}</button><span class="pgn">1 / 1</span><button class="pb" data-a="pg" data-d="1" aria-label="Next page">${ICON('cr','l')}</button></div>`;
  const grpPager=`<div class="pager"><button class="pb" data-a="sym-grp" data-d="-1" aria-label="Previous group">${ICON('back','l')}</button><span class="pgn wide">${SYM_GROUPS[st.symGroup]} ${st.symGroup+1}/${SYM_GROUPS.length}</span><button class="pb" data-a="sym-grp" data-d="1" aria-label="Next group">${ICON('cr','l')}</button></div>`;
  const hasPager=!st.symFor&&!st.rich;
  const bars=`<div class="bars">
   <div class="bar bar-lib">${pager}<button class="btn pill" data-a="new-nb">${ICON('plus','s')} New notebook</button></div>
   <div class="bar bar-nb">${pager}<button class="btn pill" data-a="open-html">${ICON('doc','s')} Open HTML</button><button class="btn pill" data-a="new-note">${ICON('plus','s')} New note</button></div>
   <div class="bar bar-list">${pager}<span></span></div>
   <div class="bar bar-read">${pager}<button class="btn r-rbtn" data-a="review" aria-pressed="${st.review}">Comments<em class="cn r-cn"></em></button></div>
   <div class="bar bar-rev">${pager}<button class="ib r-rva" data-a="rv-all" aria-label="Expand all">${ICON('expand')}</button><button class="btn pill" data-a="rv-done">Done</button></div>
   <div class="bar bar-sel"><button class="tb" data-a="sel-hl">${ICON('hl')}<span>Highlight</span></button><button class="tb" data-a="comment">${ICON('cmt')}<span>Comment</span></button><button class="tb" data-a="sel-copy">${ICON('copy')}<span>Copy</span></button></div>
   <div class="bar bar-edit r-tl">${this.toolsHtml()}</div>
   <div class="bar bar-comp"><div class="q">${ICON('cmt','s')}<span class="r-cq"></span></div><div class="row"><textarea class="r-ctext" aria-label="Comment" placeholder="Write a comment…"></textarea></div><div class="cact"><button class="btn" data-a="comp-cancel">Cancel</button><button class="btn pill" data-a="comp-add">Add comment</button></div></div>
   <div class="bar bar-vault">${pager}${st.vtab==='trashed'&&this.vaultList('trashed').length?'<button class="btn" data-a="empty-trash">Empty trash…</button>':'<span></span>'}</div>
   <div class="bar bar-sym"><button class="btn" data-a="nb-arch">Archive notebook</button><button class="btn" data-a="nb-trash">Move to trash</button><button class="btn pill" data-a="sym-done">Done</button></div></div>`;
  return `<div class="scr r-scr" data-view="${st.view}" data-review="${st.review?'on':'off'}" data-sel="0" data-mode="read" data-bar="lib" data-kb="0"><div class="hd">${left}<span class="sp"></span><button class="sync r-sync" data-a="sync" aria-label="Sync now"><span class="mc"><canvas class="r-mc" width="32" height="32"></canvas></span><span class="lbl"></span></button><button class="rf" data-a="refresh" aria-label="Refresh screen">${ICON('refresh','l')}<span>Refresh</span></button>${st.view==='note'?`<button class="ib mr" data-a="more" aria-label="More">${ICON('more')}<span>More</span></button>`:''}</div>${body}${hasPager?`<button class="tz l" data-a="pg" data-d="-1" tabindex="-1" aria-hidden="true"></button><button class="tz r" data-a="pg" data-d="1" tabindex="-1" aria-hidden="true"></button>`:''}${bars}${this.symHtml()}<div class="kb r-kb"></div><div class="flash"></div></div>`;
 }
 /* ---------- render ---------- */
 render(){
  if(this.domNote&&this.r('body'))this.saveNote();
  this.root.innerHTML=this.html();
  this.scr=this.wrap=this.r('scr');
  const st=this.st,n=this.note();
  this.domNote=null;
  if(st.view==='note'&&n&&!st.symFor){
   const nb=this.S.nbs[n.nb];
   this.renderNote(n);
   this.r('pill').innerHTML=symSvg(nb.sym,14)+esc(nb.name);
   this.r('med').textContent='Edited '+dayLabel(n.mod)+', '+clock(n.mod);
   const cf=n.blocks.filter(b=>b.cf||(b.rows&&b.rows.some(r=>r.cf))).length,cb=this.r('cfb');cb.hidden=!cf;if(cf)cb.firstElementChild.textContent=`Merged · ${cf} conflicting edit${cf>1?'s':''} kept both versions`;
   $$('.tw',this.body()).forEach(tw=>this.ensureTableTools(tw));
   this.titleEl().textContent=n.title;
   const rb=this.r('rbtn');if(rb)rb.setAttribute('aria-pressed',st.review);
   if(st.review){this.wrap.dataset.review='on'}
  }
  this.buildKb();this.initMorph();this.updateStatus();this.updateBar();this.layout();
 }
 /* ---------- sync icon (the morph animation) ---------- */
 initMorph(){
  const cv=this.r('mc');if(!cv)return;
  if(this.morph)this.morph.stop();
  this.morph=einkMorph(cv,{size:30,fps:2,static:false});this.morphState=null;
 }
 updateStatus(){
  const d=this.dev,el=this.r('sync');if(!el||!this.morph)return;
  const lbl=$('.lbl',el),mc=$('.mc',el);
  const s=d.status==='syncing'?'syncing':'synced';
  if(this.morphState!==s){this.morphState=s;this.morph.set(s)}
  mc.classList.toggle('off',d.status==='offline');
  lbl.textContent=!d.gh?'Set up sync':d.status==='syncing'?'Syncing':d.status==='offline'?'Sync problem':'Synced '+clock(d.last);
  el.dataset.st=d.status;
 }
 /* ---------- modes and bars ---------- */
 setPages(){}
 hideSel(){}
 updateBar(){
  if(!this.wrap)return;
  const st=this.st,m=this.mode();let bar;
  if(st.symFor)bar='sym';
  else if(m==='rich')bar='list';
  else if(st.view==='vault')bar='vault';
  else if(st.view==='lib')bar='lib';else if(st.view==='nb')bar='nb';else if(st.view==='more'||st.view==='idx')bar='list';
  else if(st.comp||m==='compose')bar='comp';else if(m==='edit')bar='edit';
  else if(this.wrap.dataset.sel==='1')bar='sel';else bar=st.review?'rev':'read';
  this.wrap.dataset.bar=bar;
  this.wrap.dataset.kb=['edit','compose','search','namekb','rich'].includes(m)?'1':'0';
  this.layout();
 }
 onReadSel(has){this.wrap.dataset.sel=has?'1':'0';this.updateBar()}
 /* ---------- paging ---------- */
 layout(){
  if(!this.wrap)return;
  const st=this.st;
  if(st.view==='note'&&this.note()&&!st.symFor){
   const fr=this.r('frame'),doc=this.r('doc');if(!fr||!doc)return;
   const pw=fr.clientWidth;doc.style.width=pw+'px';doc.style.height=fr.clientHeight+'px';doc.style.columnWidth=pw+'px';
   st.pages=Math.max(1,Math.round((doc.scrollWidth+96)/(pw+96)));st.page=Math.max(0,Math.min(st.page,st.pages-1));
   doc.style.transform=`translateX(${-st.page*(pw+96)}px)`;
  }else{
   const v=$('.lstv',this.root),l=$('.lst',this.root);
   if(v&&l){
    v.style.flex='1';v.style.height='';
    const rh=+l.dataset.rh,avail=v.clientHeight,rows=Math.max(1,Math.floor(avail/rh)),ph=rows*rh;v.style.flex='none';v.style.height=ph+'px';
    st.pages=Math.max(1,Math.ceil(l.scrollHeight/ph));st.page=Math.max(0,Math.min(st.page,st.pages-1));
    l.style.transform=`translateY(${-st.page*ph}px)`;
   }else st.pages=1;
  }
  $$('.pgn',this.root).forEach(e=>{if(!e.classList.contains('wide'))e.textContent=(st.page+1)+' / '+st.pages});
  $$('.pb[data-a=pg]',this.root).forEach(b=>b.disabled=(b.dataset.d==='-1'?st.page<=0:st.page>=st.pages-1));
 }
 goPage(d){const st=this.st;st.page=Math.max(0,Math.min(st.pages-1,st.page+d));this.layout()}
 pageOfEl(el){const fr=this.r('frame'),pw=fr.clientWidth;return Math.max(0,Math.floor((el.offsetLeft+2)/(pw+96)))}
 trackCaret(){
  if(this.st.view!=='note')return;
  const s=getSelection();if(!s.rangeCount)return;
  const fr=this.r('frame');if(!fr)return;
  let r=s.getRangeAt(0).cloneRange();r.collapse(true);
  let rc=r.getClientRects()[0];
  if(!rc){const e=elOf(s.anchorNode);if(e&&e.getBoundingClientRect)rc=e.getBoundingClientRect()}
  if(!rc)return;
  const fb=fr.getBoundingClientRect(),k=fb.width/fr.clientWidth,pw=fr.clientWidth,x=(rc.left-fb.left)/k+this.st.page*(pw+96);
  const p=Math.max(0,Math.min(this.st.pages-1,Math.floor((x+2)/(pw+96))));
  if(p!==this.st.page){this.st.page=p;this.layout()}
 }
 /* ---------- navigation ---------- */
 go(view,nb,note){const st=this.st;this.saveNoteIfLoaded();st.view=view;if(nb!==undefined)st.nb=nb;if(note!==undefined)st.note=note;st.page=0;st.q='';st.comp=null;st.review=false;st.openThr=new Set();st.expandAll=false;this.render()}
 saveNoteIfLoaded(){if(this.domNote&&this.r('body'))this.saveNote()}
 afterSave(n){}
 back(){
  const st=this.st;
  if(st.rich)return this.closeRich(true);
  if(st.symFor)return this.symDone();
  if(st.comp)return this.closeComposer();
  if(this.mode()==='edit')return this.exitEdit();
  if(st.review)return this.setReview(false);
  if(st.q){st.q='';return this.render()}
  if(st.view==='vault')return this.go('lib',null,null);
  if(st.view==='more'||st.view==='idx'){st.view='note';return this.render()}
  if(st.view==='note')return this.go('nb',st.nb,null);
  if(st.view==='nb')return this.go('lib',null,null);
 }
 newNb(){
  this.saveNoteIfLoaded();
  const used=new Set(this.nbs().map(b=>b.sym)),id=uid('nb'),sym=(SYMS.find(s=>!used.has(s[0]))||SYMS[0])[0];
  this.S.nbs[id]={id,name:'Untitled notebook',sym,seq:Math.max(0,...this.nbs().map(b=>b.seq))+1};scheduleAuto(this.dev);
  const st=this.st;st.nb=id;st.note=null;st.view='nb';st.symFor=id;st.symGroup=0;st.q='';this.render();
 }
 newNote(){
  const st=this.st;if(!st.nb)return;this.saveNoteIfLoaded();
  const id=uid('n'),ns=this.notesOf(st.nb).filter(n=>n.ord!=null);
  this.S.notes[id]={id,nb:st.nb,title:'',blocks:[{id:uid('b'),k:'p',x:''}],comments:[],rev:0,mod:Date.now(),dirty:true,ord:ns.length?Math.min(...ns.map(n=>n.ord))-1:undefined};scheduleAuto(this.dev);
  this.go('note',st.nb,id);setTimeout(()=>this.enterEdit(null),40);
 }
 setSym(id){const nb=this.S.nbs[this.st.symFor];if(!nb)return;nb.sym=id;scheduleAuto(this.dev);$$('.sg',this.root).forEach(b=>{const on=b.dataset.id===id;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});$('.symcur',this.root).textContent=symName(id);bus.emit('nbchange',this)}
 symDone(){
  const nb=this.S.nbs[this.st.symFor];if(nb&&!nb.name.trim())nb.name='Untitled notebook';
  this.st.symFor=null;this.setMode('read');this.render();bus.emit('nbchange',this);
 }
 moveNb(id,refId,before){
  const list=this.nbs().filter(n=>n.id!==id),i=list.findIndex(n=>n.id===refId),at=before?i:i+1,prev=list[at-1],next=list[at];
  this.S.nbs[id].seq=prev&&next?(prev.seq+next.seq)/2:next?next.seq-1:prev?prev.seq+1:0;scheduleAuto(this.dev);this.render();bus.emit('nbchange',this);
 }
 reorderNote(id,refId,before){
  const nbId=this.S.notes[id].nb,list=this.notesOf(nbId);
  list.forEach((n,i)=>{if(n.ord==null){n.ord=i*10;this.touchMeta(n)}});
  const rest=list.filter(n=>n.id!==id),i=rest.findIndex(n=>n.id===refId);if(i<0)return;
  const at=before?i:i+1,prev=rest[at-1],next=rest[at],n=this.S.notes[id];
  n.ord=prev&&next?(prev.ord+next.ord)/2:next?next.ord-1:prev.ord+1;this.touchMeta(n);this.render();
 }
 wireDrags(e){
  const tile=e.target.closest('.tile[data-id]:not(.cont)'),row=e.target.closest('.nrow[data-id2]');
  if(this.st.q)return;
  if(tile){const id=tile.dataset.id;this.dragSort(e,tile,{axis:'x',resolve:(hit,ev)=>{const t=hit&&hit.closest('.tile[data-id]:not(.cont)');if(!t||t===tile)return null;const r=t.getBoundingClientRect();return {kind:'gap',el:t,before:ev.clientX<r.left+r.width/2,id:t.dataset.id}},onDrop:o=>this.moveNb(id,o.id,o.before)})}
  else if(row){const id=row.dataset.id2;this.dragSort(e,row,{axis:'y',resolve:(hit,ev)=>{const t=hit&&hit.closest('.nrow[data-id2]');if(!t||t===row)return null;const r=t.getBoundingClientRect();return {kind:'gap',el:t,before:ev.clientY<r.top+r.height/2,id:t.dataset.id2}},onDrop:o=>this.reorderNote(id,o.id,o.before)})}
 }
 refreshScreen(){const f=$('.flash',this.root);if(!f)return;f.classList.remove('go');void f.offsetWidth;f.classList.add('go')}
 doInsert(v){
  const st=this.st;st.view='note';this.render();
  setTimeout(()=>{
   this.enterEditKeepFocus();const b=this.body();b.contentEditable='true';b.focus();caretEnd(b);
   if(v==='table')this.insertTable();
   else if(v==='image')this.pickImage();
   else if(v==='code')this.insertCode();
   else if(v==='math')this.insertMath();
   else if(v==='diagram')this.insertDiagram();
   else if(v==='quote')this.block('blockquote');
   else if(v==='hr')this.exec('insertHorizontalRule');
   this.updateBar();
  },60);
 }
 afterSync(res){
  if(!(res&&(res.pulled||res.merged||(res.touched&&res.touched.length))))return;
  const st=this.st;
  if(st.symFor||this.dragging)return;
  if(st.nb&&!isLiveNb(this.S.nbs[st.nb])){return this.go('lib',null,null)}
  const cn=this.S.notes[st.note];if(st.note&&(!cn||cn.gone||cn.state)){return this.go(st.nb?'nb':'lib',st.nb,null)}
  if(st.view==='note'&&(res.touched.includes(st.note)||res.filesPulled)){
   const a=document.activeElement,editing=a&&this.root.contains(a)&&a.matches&&a.matches('.body,.title,.r-ctext,td,th,figcaption');
   if(editing||st.comp||['compose','rich','edit'].includes(this.mode())){st.stale=true;return}
  }
  /* the screen shows the old text of a note this sync replaced: drop it, never save it back */
  if(res.touched&&res.touched.includes(this.domNote))this.domNote=null;
  this.render();
 }
  refresh(){this.render()}
 loadNote(){this.render()}
 afterStructure(){
  const st=this.st;
  if(st.nb&&!isLiveNb(this.S.nbs[st.nb])){st.nb=null;if(['nb','note','more','idx'].includes(st.view))st.view='lib'}
  const cur=this.S.notes[st.note];if(st.note&&(!cur||cur.gone||cur.state)){st.note=null;if(['note','more','idx'].includes(st.view))st.view=st.nb?'nb':'lib'}
  this.render();
 }
 noteAct(id,state){if(!id)return;this.saveNoteIfLoaded();this.setState('note',id,state);this.toast(state==='trashed'?'Moved to Trash':'Archived',()=>this.setState('note',id,undefined))}
 nbAct(state){const id=this.st.symFor;if(!id)return;this.st.symFor=null;this.setState('nb',id,state);this.toast(state==='trashed'?'Notebook moved to Trash':'Notebook archived',()=>this.setState('nb',id,undefined))}
 /* ---------- events ---------- */
 bind(){
  const root=this.root;
  root.addEventListener('pointerdown',e=>{if(e.target.closest('.lstv'))this.wireDrags(e)});
  root.addEventListener('input',e=>{
   const t=e.target;
   if(t.matches('.r-q')){const st=this.st;st.q=t.value;st.page=0;const l=$('.lst',root);if(l&&st.view==='lib'){const q=st.q.trim();l.className='lst '+(q?'rows':'grid');l.dataset.rh=q?72:168;l.innerHTML=this.libInner();const cl=this.r('qclr');if(cl)cl.hidden=!st.q;this.layout()}return}
   if(t.matches('.r-nbname')){const nb=this.S.nbs[this.st.symFor];if(nb){nb.name=t.value;scheduleAuto(this.dev);this.r('nbshort').placeholder=autoShort(nb.name)||'NEW'}return}
   if(t.matches('.r-nbshort')){const nb=this.S.nbs[this.st.symFor];if(nb){nb.short=t.value.trim().toUpperCase().slice(0,4);if(!nb.short)delete nb.short;scheduleAuto(this.dev)}return}
  });
  root.addEventListener('keydown',e=>{
   const t=e.target;
   if((t.matches('.r-nbname,.r-nbshort,.r-q'))&&e.key==='Enter'){t.blur();return}
   if(e.key==='Escape'){if(this.st.rich){this.closeRich(true);return}if(this.st.comp){this.closeComposer();return}if(this.mode()==='edit'){this.exitEdit()}}
  });
  root.addEventListener('focusin',e=>{
   const t=e.target;
   if(t.matches('.r-q')&&this.mode()==='read')this.setMode('search');
   if(t.matches('.r-nbname,.r-nbshort'))this.setMode('namekb');
   if(t.matches('td,th,figcaption'))this.enterEditKeepFocus();
  });
  root.addEventListener('focusout',e=>{
   const t=e.target;
   setTimeout(()=>{
    if(!this.wrap)return;
    if(t.matches&&t.matches('.body,.title,td,th,figcaption')){this.saveNote();if(this.st.stale&&!this.st.comp&&!this.st.rich&&this.mode()==='read'){this.st.stale=false;this.render()}}
    if(t.matches&&t.matches('.r-q,.r-nbname,.r-nbshort')){const a=document.activeElement;if(!(a&&root.contains(a)&&a.matches('input,textarea,[contenteditable=true]'))&&['search','namekb'].includes(this.mode()))this.setMode('read')}
   },80);
  });
  root.addEventListener('click',e=>{
   if(this.suppressClick&&Date.now()<this.suppressClick){e.stopPropagation();e.preventDefault();return}
   const t=e.target,st=this.st;
   const k=t.closest('.k,.hidekb');if(k){this.key(k.dataset.k);return}
   const chip=t.closest('.chip');if(chip){e.preventDefault();const id=chip.dataset.c;if(st.expandAll){st.expandAll=false;st.openThr=new Set(this.threads().map(x=>x.dataset.c))}st.openThr.has(id)?st.openThr.delete(id):st.openThr.add(id);this.paint();return}
   const act=t.closest('[data-act]');if(act&&act.closest('.thr')){const th=act.closest('.thr');if(act.dataset.act==='fold'){st.openThr.delete(th.dataset.c);st.expandAll=false;this.paint()}else this.resolve(th.dataset.c);return}
   const task=t.closest('p.task');if(task&&t===task&&e.offsetX<34&&!st.review){task.dataset.done=task.dataset.done==='1'?'0':'1';this.saveNote();return}
   const cmd=t.closest('[data-cmd]');if(cmd&&cmd.closest('.r-tl')){this.toolCmd(cmd.dataset.cmd);return}
   const ins=t.closest('[data-ins]');if(ins){this.doInsert(ins.dataset.ins);return}
   const a=t.closest('[data-a]');
   if(!a){
    if(this.mode()==='read'&&!st.review&&!st.symFor&&!st.comp&&st.view==='note'&&(t.closest('.body')||t.closest('.title'))&&!t.closest('a,button,input,.chip,.thr,.math,.mathb,.dgm,figure,.tw,.meta,.cfb')){
     const s=getSelection();if(s&&!s.isCollapsed)return;
     let rg=null;if(document.caretRangeFromPoint)rg=document.caretRangeFromPoint(e.clientX,e.clientY);
     if(rg&&!(this.body().contains(rg.startContainer)||this.titleEl().contains(rg.startContainer)))rg=null;
     this.enterEdit(rg);
    }
    return;
   }
   const id=a.dataset.id;
   switch(a.dataset.a){
    case 'open-nb':return this.go('nb',id,null);
    case 'open-note':{const n=this.S.notes[id];if(!n)return;this.go('note',n.nb,id);return}
    case 'back':return this.back();
    case 'new-nb':return this.newNb();
    case 'new-note':return this.newNote();
    case 'open-html':return this.openHtmlFile();
    case 'note-pin':{const id=st.note;st.view='note';this.togglePin(id);return}
    case 'html-code':st.view='note';this.render();setTimeout(()=>this.openHtmlCode(),60);return;
    case 'nb-edit':st.symFor=st.nb;st.symGroup=0;this.render();return;
    case 'set-sym':return this.setSym(id);
    case 'sym-done':return this.symDone();
    case 'sym-grp':st.symGroup=+a.dataset.g;this.render();return;
    case 'vault':st.view='vault';st.vtab=st.vtab||'archived';st.page=0;st.q='';this.render();return;
    case 'vtab':st.vtab=a.dataset.v;st.page=0;this.render();return;
    case 'restore':return this.setState(a.dataset.k,id,undefined);
    case 'purge':return this.arm(a,'Tap again',()=>this.purge(a.dataset.k,id));
    case 'empty-trash':return this.arm(a,'Tap again: empty Trash',()=>this.emptyTrash());
    case 'note-arch':return this.noteAct(st.note,'archived');
    case 'note-trash':return this.noteAct(st.note,'trashed');
    case 'nb-arch':return this.nbAct('archived');
    case 'nb-trash':return this.nbAct('trashed');
    case 'qclr':{st.q='';this.render();return}
    case 'sync':{if(!this.dev.gh)return openSettings();return runSync(this.dev,true).then(r=>{if(this.dev.status==='offline')this.toast('Sync problem: '+(this.dev.error||'unknown'));return r})}
    case 'refresh':return this.refreshScreen();
    case 'review':return this.setReview(!st.review);
    case 'rv-all':{st.expandAll=!st.expandAll;if(!st.expandAll){const ths=this.threads();st.openThr=new Set(ths.length?[ths[st.rvIndex].dataset.c]:[])}this.paint();return}
    case 'rv-done':return this.setReview(false);
    case 'comment':return this.openComposer();
    case 'comp-add':return this.addComment(this.r('ctext').value);
    case 'comp-cancel':return this.closeComposer();
    case 'sel-hl':return this.toggleHighlight();
    case 'sel-copy':{try{document.execCommand('copy')}catch(err){}getSelection().removeAllRanges();this.wrap.dataset.sel='0';this.updateBar();return}
    case 'more':this.saveNoteIfLoaded();st.view='more';st.page=0;this.render();return;
    case 'idx-view':st.view='idx';st.page=0;this.render();return;
    case 'goto-h':{const bid=a.dataset.b;st.view='note';this.render();setTimeout(()=>{const b=$('[data-id="'+bid+'"]',this.body());if(b){st.page=this.pageOfEl(b);this.layout()}},60);return}
    case 'pg':return this.goPage(+a.dataset.d);
    case 'cf-dismiss':{this.body().querySelectorAll('[data-cf]').forEach(x=>x.removeAttribute('data-cf'));this.saveNote();this.r('cfb').hidden=true;return}
   }
  });
 }
}
/* the keyboard and the edit-mode entry points are the same as on the phone */
['buildKb','key','enterEdit','enterEditKeepFocus','exitEdit','placeCaretEnd'].forEach(m=>{EinkApp.prototype[m]=SemApp.prototype[m]});
EinkApp.prototype.placeCaretEnd=function(){caretEnd(this.body())};
EinkApp.prototype.arm=SemApp.prototype.arm;
