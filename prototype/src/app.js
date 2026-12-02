'use strict';
/* ============ icons ============ */
const IC={
 back:'<path d="M15 5l-7 7 7 7"/>',chev:'<path d="M9 5l7 7-7 7"/>',down:'<path d="M6 9l6 6 6-6"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',plus:'<path d="M12 5v14M5 12h14"/>',
 refresh:'<path d="M20 12a8 8 0 1 0-2.4 5.7"/><path d="M20 4.5V12h-7.5"/>',
 comment:'<path d="M4 5.5h16v11H9.5L4.5 20.5v-4H4z"/>',
 hl:'<path d="M5 19l1-4 9-9 3 3-9 9z"/><path d="M4 21.5h9"/>',
 grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/>',
 more:'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
 code:'<path d="M8 8l-4 4 4 4M16 8l4 4-4 4"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
 expand:'<path d="M7 9l5-5 5 5M7 15l5 5 5-5"/>',copy:'<rect x="8" y="8" width="11" height="12" rx="1.5"/><path d="M5 16V5.5A1.5 1.5 0 0 1 6.5 4H15"/>',
 cloud:'<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9a4.8 4.8 0 0 1-.2 9.5z"/>',
 pen:'<path d="M4 20l1-4L16 5l3 3L8 19z"/>'
};
const ic=(n,s=22)=>`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const CLOUD_D='M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9a4.8 4.8 0 0 1-.2 9.5z';

/* ============ keyboard (functional, for phone & Boox previews) ============ */
const KB_ABC=[[...'qwertyuiop'],[...'asdfghjkl'],['shift',...'zxcvbnm','back'],['sym',',','space','.','enter']];
const KB_SYM=[[...'1234567890'],[...'#*-_>[]=~`'],['abc',...'()/:;"!?','back'],['abc',',','space','.','enter']];
const KB_LABEL={shift:'⇧',back:'⌫',sym:'?123',abc:'abc',enter:'↵',space:' '};

const apps=[];
class App{
 constructor(kind,root,dev){
  this.k=kind;this.root=root;this.dev=dev;
  this.st={view:'lib',nb:null,note:null,review:false,q:'',page:0,pages:1,symFor:null,comp:null,src:false,openThr:new Set(),allOpen:false,colOpen:true,kb:false,shift:false,layer:'abc',theme:'dark',stale:false};
  this._sel=false;
  root.classList.add('napp',kind);
  this.bindEvents();
  this.render();
  apps.push(this);
 }
 /* ---------- model access ---------- */
 get S(){return this.dev.store}
 refresh(){this.render()}
 nbs(){return Object.values(this.S.nbs).sort((a,b)=>a.seq-b.seq)}
 notesOf(nb){return Object.values(this.S.notes).filter(n=>n.nb===nb).sort((a,b)=>b.mod-a.mod)}
 note(){return this.st.note?this.S.notes[this.st.note]:null}
 recent(){return Object.values(this.S.notes).sort((a,b)=>b.mod-a.mod)}
 search(q){q=q.trim().toLowerCase();return q?this.recent().filter(n=>noteText(n).toLowerCase().includes(q)):[]}
 touch(n){n.mod=Date.now();n.dirty=true;this.dev.dirtyAt=Date.now();scheduleAuto(this.dev)}
 /* ---------- html pieces ---------- */
 tile(nb){const ns=this.notesOf(nb.id);return `<button class="tile" data-a="open-nb" data-id="${nb.id}"><span class="ts">${symSvg(nb.sym,this.k==='phone'?26:30)}</span><span class="tn">${esc(nb.name)}</span><span class="tm">${ns.length} note${ns.length===1?'':'s'}${ns[0]?' · '+dayLabel(ns[0].mod):''}</span></button>`}
 cont(){const n=this.recent()[0];if(!n)return '';const nb=this.S.nbs[n.nb];return `<button class="tile cont" data-a="open-note" data-id="${n.id}"><span class="tm cl">Continue</span><span class="tn">${esc(n.title||'Untitled note')}</span><span class="tm">${esc(nb.name)} · ${dayLabel(n.mod)}${n.comments.length?' · '+n.comments.length+' comment'+(n.comments.length>1?'s':''):''}</span></button>`}
 row(n,withNb){const nb=this.S.nbs[n.nb];return `<button class="nrow" data-a="open-note" data-id="${n.id}">${withNb?`<span class="rs">${symSvg(nb.sym,18)}</span>`:''}<span class="tt"><b>${esc(n.title||'Untitled note')}</b><span class="pv">${esc(notePreview(n))}</span></span><span class="tm">${withNb?esc(nb.name):dayLabel(n.mod)}</span></button>`}
 resultsHtml(){const r=this.search(this.st.q);return r.length?r.map(n=>this.row(n,true)).join(''):`<p class="none">No notes match “${esc(this.st.q)}”.</p>`}
 syncHtml(){
  if(this.k==='eink')return `<button class="sync" data-a="sync" aria-label="Sync now"><svg class="cl" width="28" height="28" viewBox="0 0 24 24"><defs><clipPath id="cc"><path d="${CLOUD_D}"/></clipPath></defs><g clip-path="url(#cc)"><rect class="bd" x="0" y="15" width="24" height="6"/><rect class="bd" x="0" y="11" width="24" height="4"/><rect class="bd" x="0" y="7" width="24" height="4"/><rect class="bd" x="0" y="3" width="24" height="4"/></g><path class="ol" d="${CLOUD_D}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path class="ck" d="M9 12.5l2.6 2.6 4.6-5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path class="sl" d="M4 4l16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg><span class="lbl"></span></button>`;
  return `<button class="sync" data-a="sync" aria-label="Sync now"><span class="cw">${ic('cloud',20)}<span class="ar">${ic('refresh',11)}</span></span><span class="lbl"></span></button>`;
 }
 symOverlay(){
  const nb=this.S.nbs[this.st.symFor];if(!nb)return '';
  return `<div class="symov"><div class="sh"><span class="sht">Notebook</span><button class="btn pill" data-a="sym-done">Done</button></div>
  <label class="fld"><span class="fl">Name</span><input class="nbname" value="${esc(nb.name)}" spellcheck="false" autocomplete="off"></label>
  <div class="fl" style="margin:18px 0 8px">Symbol <em class="symcur">${symName(nb.sym)}</em></div>
  <div class="symgrid">${SYMS.map(s=>`<button class="sg ${s[0]===nb.sym?'on':''}" data-a="set-sym" data-id="${s[0]}" aria-label="${s[1]}" aria-pressed="${s[0]===nb.sym}">${symSvg(s[0],28)}</button>`).join('')}</div></div>`;
 }
 blocksHtml(n){
  return n.blocks.map(b=>{
   const a=` class="blk" data-id="${b.id}" data-k="${b.k}"${b.k==='task'?` data-done="${b.done?1:0}"`:''}${b.cf?` data-cf="${esc(b.cf)}"`:''}`;
   if(b.k==='hr')return `<div${a} contenteditable="false"><hr></div>`;
   if(b.k==='code')return `<div${a}>${esc(b.x).replace(/\n/g,'<br>')||'<br>'}</div>`;
   return `<div${a}>${mdInline(b.x)||'<br>'}</div>`;
  }).join('');
 }
 editorHtml(n){
  const nb=this.S.nbs[n.nb],cf=n.blocks.filter(b=>b.cf).length,ed=this.k==='web'&&!this.st.review;
  return `<div class="doc"><h1 class="title" contenteditable="${ed?'plaintext-only':'false'}" data-ph="Untitled note" spellcheck="false">${esc(n.title)}</h1>
  <div class="meta"><span class="mnb">${symSvg(nb.sym,14)}${esc(nb.name)}</span><span class="med">Edited ${dayLabel(n.mod)}, ${clock(n.mod)}</span></div>
  ${cf?`<div class="cfb" contenteditable="false"><span>Merged · ${cf} conflicting edit${cf>1?'s':''} kept both versions</span><button data-a="cf-dismiss">Dismiss</button></div>`:''}
  <div class="body" contenteditable="${ed?'true':'false'}" spellcheck="false">${this.blocksHtml(n)}</div></div>`;
 }
 kbHtml(){
  const rows=(this.st.layer==='sym'?KB_SYM:KB_ABC);
  return `<div class="kb"><div class="kbh"><span>${this.k==='eink'?'':'Gboard'}</span><button class="k hide" data-k="hide" aria-label="Hide keyboard">${ic('down',20)}</button></div>${rows.map(r=>`<div class="kr">${r.map(k=>`<button class="k k-${KB_LABEL[k]&&k.length>1?k:'c'}" data-k="${k}">${KB_LABEL[k]||(this.st.shift&&k.length===1?k.toUpperCase():k)}</button>`).join('')}</div>`).join('')}</div>`;
 }
 toolsHtml(){
  return `<button class="tb" data-a="fmt" data-f="bold" aria-label="Bold"><b>B</b><span>Bold</span></button><button class="tb" data-a="fmt" data-f="italic" aria-label="Italic"><i>I</i><span>Italic</span></button><button class="tb" data-a="fmt" data-f="strike" aria-label="Strikethrough"><s>S</s><span>Strike</span></button><button class="tb needsel" data-a="fmt" data-f="hl" aria-label="Highlight">${ic('hl',20)}<span>Highlight</span></button><button class="tb needsel" data-a="fmt" data-f="comment" aria-label="Comment">${ic('comment',20)}<span>Comment</span></button>`;
 }
 compHtml(){return `<div class="compbox"><textarea class="ctext" rows="3" placeholder="Write a comment…" spellcheck="false"></textarea><div class="cact"><button class="btn" data-a="comp-cancel">Cancel</button><button class="btn pill" data-a="comp-add">Add comment</button></div></div>`}
 /* ---------- pages ---------- */
 html(){return this['html_'+this.k]()}
 html_web(){
  const st=this.st,nbs=this.nbs(),n=this.note(),nb=this.S.nbs[st.nb];
  const rail=`<nav class="rail"><button class="rb ${st.view==='lib'?'on':''}" data-a="lib" aria-label="Library" title="Library">${ic('grid',22)}</button><i class="rsep"></i>${nbs.map(b=>`<button class="rb ${st.view!=='lib'&&st.nb===b.id?'on':''}" data-a="open-nb" data-id="${b.id}" title="${esc(b.name)}" aria-label="${esc(b.name)}">${symSvg(b.sym,22)}</button>`).join('')}<button class="rb add" data-a="new-nb" title="New notebook" aria-label="New notebook">${ic('plus',22)}</button></nav>`;
  const search=`<label class="search">${ic('search',16)}<input class="q" placeholder="Search all notes" value="${esc(st.q)}" spellcheck="false" autocomplete="off"></label>`;
  let col='',main='';
  if(st.view==='lib'){
   main=`<div class="mainsc"><div class="libw"><div class="libh"><h2>Library</h2><div class="libs">${search}<button class="btn pill" data-a="new-nb">${ic('plus',16)} New notebook</button></div></div>
   <div class="res">${st.q.trim()?this.resultsHtml():`<div class="tiles">${nbs.map(b=>this.tile(b)).join('')}</div><h3 class="sec">Recent notes</h3>${this.recent().slice(0,5).map(x=>this.row(x,true)).join('')}`}</div></div></div>`;
  }else{
   if(st.colOpen&&nb)col=`<aside class="col"><div class="colh"><span class="cs">${symSvg(nb.sym,20)}</span><b>${esc(nb.name)}</b><button class="ib" data-a="nb-edit" aria-label="Notebook settings" title="Notebook settings">${ic('more',20)}</button></div>${search}<button class="btn pill wide" data-a="new-note">${ic('plus',16)} New note</button><div class="res">${st.q.trim()?this.resultsHtml():this.notesOf(nb.id).map(x=>this.row(x)).join('')}</div></aside>`;
   if(n){
    const cmt=n.comments.length;
    main=`<div class="mtop"><div class="crumb">${ic('back',16)}<span>${esc(nb.name)}</span><i>/</i><b>${esc(n.title||'Untitled note')}</b></div><div class="tools">${this.toolsHtml()}</div><div class="mright"><button class="tg ${st.review?'on':''}" data-a="review" aria-pressed="${st.review}">${ic('comment',18)}Comments${cmt?` <em>${cmt}</em>`:''}</button><button class="tg ${st.src?'on':''}" data-a="src" aria-pressed="${st.src}" title="Show Markdown source">${ic('code',18)}Markdown</button>${this.syncHtml()}</div></div>
    ${st.review?`<div class="rvbar"><span>Review mode · read-only</span><button class="btn" data-a="expand">${this.openAll()?'Collapse all':'Expand all'}</button><button class="btn pill" data-a="review">Done</button></div>`:''}
    <div class="comp">${this.compHtml()}</div>
    <div class="mainsc">${st.src?`<pre class="srcv">${esc(noteMd(n))}\n<span class="dim">&lt;!-- ${n.id}.comments.json --&gt;\n${esc(JSON.stringify(n.comments,null,1))}</span></pre>`:`<div class="page">${this.editorHtml(n)}</div>`}</div>`;
   }else main=`<div class="empty"><div>${nb?symSvg(nb.sym,40):''}</div><h2>${nb?esc(nb.name):''}</h2><p>Pick a note on the left, or press <b>New note</b>.</p></div>`;
   if(!n)main=`<div class="mtop"><div class="crumb"><span>${nb?esc(nb.name):''}</span></div><div class="mright">${this.syncHtml()}</div></div>${main}`;
  }
  const ov=st.symFor?`<div class="scrim" data-a="sym-done"></div>${this.symOverlay()}`:'';
  return `<div class="scr" ${this.attrs()}><div class="winb">${rail}${col}<section class="main">${main}</section></div>${ov}</div>`;
 }
 attrs(){const st=this.st;return `data-view="${st.view}" data-review="${st.review?'on':'off'}" data-sel="${this._sel?1:0}" data-kb="${st.kb?1:0}" data-edit="0" data-comp="${st.comp?1:0}" data-theme="${st.theme}"`}
 openAll(){return this.st.allOpen}
 html_phone(){
  const st=this.st,n=this.note(),nb=this.S.nbs[st.nb],nbs=this.nbs();
  let hd='',sc='',bars='';
  const sync=this.syncHtml();
  const search=`<label class="search">${ic('search',18)}<input class="q" placeholder="Search notes" value="${esc(st.q)}" spellcheck="false" autocomplete="off"></label>`;
  if(st.view==='lib'){
   hd=`<header class="hd"><h1 class="big">Library</h1>${sync}</header>`;
   sc=`<div class="sc"><div class="pad">${search}<div class="res">${st.q.trim()?this.resultsHtml():`${this.cont()}<div class="tiles">${nbs.map(b=>this.tile(b)).join('')}</div>`}</div></div></div>`;
  }else if(st.view==='nb'&&nb){
   hd=`<header class="hd"><button class="back" data-a="back">${ic('back',22)}<span>Library</span></button><span class="sp"></span>${sync}<button class="ib" data-a="nb-edit" aria-label="Notebook settings">${ic('more',22)}</button></header>`;
   sc=`<div class="sc"><div class="pad"><div class="nbt"><span class="cs">${symSvg(nb.sym,28)}</span><h1>${esc(nb.name)}</h1></div><div class="meta">${this.notesOf(nb.id).length} notes · newest first</div><div class="res">${this.notesOf(nb.id).map(x=>this.row(x)).join('')}</div></div></div>`;
  }else if(n){
   hd=`<header class="hd"><button class="back" data-a="back">${ic('back',22)}<span>${esc(nb.name)}</span></button><span class="sp"></span>${sync}<button class="ib ${st.review?'on':''}" data-a="review" aria-label="Comments" aria-pressed="${st.review}">${ic('comment',22)}${n.comments.length?`<em>${n.comments.length}</em>`:''}</button></header>`;
   sc=`<div class="sc"><div class="pad">${this.editorHtml(n)}</div></div>`;
  }
  bars=`<div class="bars">
   <div class="gl bar-lib"><button class="btn pill" data-a="new-nb">${ic('plus',18)} New notebook</button></div>
   <div class="gl bar-nb"><button class="btn pill" data-a="new-note">${ic('plus',18)} New note</button></div>
   <div class="gl bar-read"><button class="btn" data-a="review" aria-pressed="${st.review}">${ic('comment',18)} Comments${n&&n.comments.length?` <em>${n.comments.length}</em>`:''}</button></div>
   <div class="gl bar-rev"><span class="rl">Review mode</span><button class="ib" data-a="expand" aria-label="Expand all">${ic('expand',20)}</button><button class="btn pill" data-a="review">Done</button></div>
   <div class="gl bar-sel"><button class="tb" data-a="fmt" data-f="hl">${ic('hl',20)}<span>Highlight</span></button><button class="tb" data-a="fmt" data-f="comment">${ic('comment',20)}<span>Comment</span></button><button class="tb" data-a="copy">${ic('copy',20)}<span>Copy</span></button></div>
   <div class="gl bar-edit">${this.toolsHtml()}</div>
   <div class="gl bar-comp">${this.compHtml()}</div></div>`;
  const ov=st.symFor?`<div class="scrim" data-a="sym-done"></div>${this.symOverlay()}`:'';
  return `<div class="scr" ${this.attrs()} data-bar="lib"><div class="stat"><span>9:41</span><span>5G ▮▮▮</span></div>${hd}<i class="fadeT"></i>${sc}<i class="fadeB"></i>${bars}${ov}${this.kbHtml()}</div>`;
 }
 html_eink(){
  const st=this.st,n=this.note(),nb=this.S.nbs[st.nb],nbs=this.nbs();
  let left='',body='';
  const q=`<label class="search">${ic('search',20)}<input class="q" placeholder="Search notes" value="${esc(st.q)}" spellcheck="false" autocomplete="off"></label>`;
  if(st.view==='sym'||st.symFor){left=`<span class="ht">Notebook</span>`}
  else if(st.view==='lib'){left=`<span class="ht">Library</span>`;
   body=`${q}<div class="lstv" data-rh="168"><div class="lst ${st.q.trim()?'rows':'grid'}" data-rh="${st.q.trim()?72:168}">${st.q.trim()?this.resultsHtml():this.cont()+nbs.map(b=>this.tile(b)).join('')}</div></div>`;
  }else if(st.view==='nb'&&nb){left=`<button class="back" data-a="back">${ic('back',22)}<span>Library</span></button>`;
   body=`<div class="nbh"><span class="cs">${symSvg(nb.sym,30)}</span><div><h1>${esc(nb.name)}</h1><div class="meta">${this.notesOf(nb.id).length} notes · newest first</div></div><button class="ib" data-a="nb-edit" aria-label="Notebook settings"><span>Edit</span>${ic('pen',20)}</button></div><div class="lstv"><div class="lst rows" data-rh="72">${this.notesOf(nb.id).map(x=>this.row(x)).join('')}</div></div>`;
  }else if(n){left=`<button class="back" data-a="back">${ic('back',22)}<span>${esc(nb.name)}</span></button>`;
   body=`<div class="frame">${this.editorHtml(n)}</div>`;
  }
  const hasPager=st.view!=='sym'&&!st.symFor;
  const pager=`<div class="pager"><button class="pb" data-a="pg" data-d="-1" aria-label="Previous page">${ic('back',22)}</button><span class="pgn">1 / 1</span><button class="pb" data-a="pg" data-d="1" aria-label="Next page">${ic('chev',22)}</button></div>`;
  const bars=`<div class="bars">
   <div class="bar bar-lib">${pager}<button class="btn pill" data-a="new-nb">${ic('plus',18)} New notebook</button></div>
   <div class="bar bar-nb">${pager}<button class="btn pill" data-a="new-note">${ic('plus',18)} New note</button></div>
   <div class="bar bar-read">${pager}<button class="btn" data-a="review" aria-pressed="${st.review}">Comments${n&&n.comments.length?` <em>${n.comments.length}</em>`:''}</button></div>
   <div class="bar bar-rev">${pager}<button class="ib" data-a="expand" aria-label="Expand all">${ic('expand',20)}</button><button class="btn pill" data-a="review">Done</button></div>
   <div class="bar bar-sel"><button class="tb" data-a="fmt" data-f="hl">${ic('hl',20)}<span>Highlight</span></button><button class="tb" data-a="fmt" data-f="comment">${ic('comment',20)}<span>Comment</span></button><button class="tb" data-a="copy">${ic('copy',20)}<span>Copy</span></button></div>
   <div class="bar bar-edit">${this.toolsHtml()}</div>
   <div class="bar bar-comp">${this.compHtml()}</div></div>`;
  const ov=st.symFor?this.symOverlay():'';
  return `<div class="scr" ${this.attrs()} data-bar="lib"><div class="hd">${left}<span class="sp"></span>${this.syncHtml()}<button class="rf" data-a="refresh" aria-label="Refresh screen">${ic('refresh',22)}<span>Refresh</span></button></div>${body}${hasPager?`<button class="tz l" data-a="pg" data-d="-1" tabindex="-1" aria-hidden="true"></button><button class="tz r" data-a="pg" data-d="1" tabindex="-1" aria-hidden="true"></button>`:''}${bars}${ov}${this.kbHtml()}<div class="flash"></div></div>`;
 }
 /* ---------- render ---------- */
 render(){
  const sc0=$('.sc,.mainsc',this.root),top=sc0?sc0.scrollTop:0;
  this.root.innerHTML=this.html();
  this.scr=this.root.firstElementChild;
  this.root.dataset.theme=this.st.theme;
  if(this.st.review)this.decorate();
  const sc=$('.sc,.mainsc',this.root);if(sc)sc.scrollTop=top;
  this.updateBar();this.updateStatus();this.layout();
 }
 body(){return $('.body',this.root)}
 titleEl(){return $('.title',this.root)}
 isEdit(){const a=document.activeElement;return !!(a&&this.root.contains(a)&&a.matches&&a.matches('.body,.title')&&a.isContentEditable)}
 updateBar(){
  if(this.k==='web'||!this.scr)return;
  const st=this.st;let bar;
  if(st.symFor)bar='sym';else if(st.view==='lib')bar='lib';else if(st.view==='nb')bar='nb';
  else if(st.comp)bar='comp';else if(this.isEdit())bar='edit';else if(this._sel)bar='sel';else bar=st.review?'rev':'read';
  this.scr.dataset.bar=bar;
 }
 updateStatus(){
  const d=this.dev,el=$('.sync',this.root);if(!el)return;
  el.dataset.st=d.status;
  const lbl=$('.lbl',el);
  if(this.k==='eink'){
   lbl.textContent=d.status==='syncing'?'Syncing':d.status==='offline'?'Offline':'Synced '+clock(d.last);
   this.drawStep();
  }else lbl.textContent=d.status==='syncing'?'Syncing…':d.status==='offline'?'Offline':'Synced '+ago(d.last);
  if(this.k==='eink'&&d.status==='syncing'&&!this._tk){this._step=0;this._tk=setInterval(()=>{this._step=(this._step+1)%5;this.drawStep()},520)}
  if(this.k==='eink'&&d.status!=='syncing'&&this._tk){clearInterval(this._tk);this._tk=null}
 }
 drawStep(){
  const el=$('.sync',this.root);if(!el)return;
  const bd=$$('.bd',el),d=this.dev;
  const n=d.status==='syncing'?(this._step||0):(d.status==='done'?4:0);
  bd.forEach((r,i)=>r.style.display=i<n?'':'none');
  $('.ck',el).style.display=d.status==='synced'?'':'none';
  $('.sl',el).style.display=d.status==='offline'?'':'none';
 }
 /* ---------- layout / paging (Boox) ---------- */
 layout(){
  if(this.k!=='eink'||!this.scr)return;
  const st=this.st;
  if(st.view==='note'&&this.note()&&!st.symFor){
   const fr=$('.frame',this.root),doc=$('.doc',this.root);if(!fr||!doc)return;
   const pw=fr.clientWidth;doc.style.width=pw+'px';doc.style.height=fr.clientHeight+'px';doc.style.columnWidth=pw+'px';
   st.pages=Math.max(1,Math.round((doc.scrollWidth+96)/(pw+96)));st.page=Math.max(0,Math.min(st.page,st.pages-1));
   doc.style.transform=`translateX(${-st.page*(pw+96)}px)`;
  }else{
   const v=$('.lstv',this.root),l=$('.lst',this.root);
   if(v&&l){
    v.style.flex='1';v.style.height='';
    const rh=+l.dataset.rh,avail=v.clientHeight;
    const rows=Math.max(1,Math.floor(avail/rh)),ph=rows*rh;v.style.flex='none';v.style.height=ph+'px';
    st.pages=Math.max(1,Math.ceil(l.scrollHeight/ph));st.page=Math.max(0,Math.min(st.page,st.pages-1));
    l.style.transform=`translateY(${-st.page*ph}px)`;
   }else st.pages=1;
  }
  $$('.pgn',this.root).forEach(e=>e.textContent=(st.page+1)+' / '+st.pages);
  $$('.pb',this.root).forEach(b=>b.disabled=(b.dataset.d==='-1'?st.page<=0:st.page>=st.pages-1));
 }
 barH(){return this.scr.dataset.bar==='comp'?176:48}
 kbH(){return this.st.kb?330:0}
 goPage(d){const st=this.st;st.page=Math.max(0,Math.min(st.pages-1,st.page+d));this.layout()}
 trackCaret(){
  if(this.k!=='eink'||this.st.view!=='note')return;
  const s=getSelection();if(!s.rangeCount)return;
  const fr=$('.frame',this.root);if(!fr)return;
  let r=s.getRangeAt(0).cloneRange();r.collapse(true);
  let rc=r.getClientRects()[0];
  if(!rc){const e=s.anchorNode&&(s.anchorNode.nodeType===3?s.anchorNode.parentElement:s.anchorNode);if(e&&e.getBoundingClientRect)rc=e.getBoundingClientRect()}
  if(!rc)return;
  const fb=fr.getBoundingClientRect(),k=fb.width/fr.clientWidth,pw=fr.clientWidth,x=(rc.left-fb.left)/k+this.st.page*(pw+96);
  const p=Math.max(0,Math.min(this.st.pages-1,Math.floor((x+2)/(pw+96))));
  if(p!==this.st.page){this.st.page=p;this.layout()}
 }
 /* ---------- navigation ---------- */
 go(view,nb,note){const st=this.st;st.view=view;if(nb!==undefined)st.nb=nb;if(note!==undefined)st.note=note;st.page=0;st.q='';st.comp=null;st.review=false;st.src=false;st.openThr=new Set();st.allOpen=false;st.kb=false;this._sel=false;this.render()}
 back(){
  const st=this.st;
  if(st.symFor)return this.symDone();
  if(st.comp)return this.compCancel();
  if(this.isEdit()){document.activeElement.blur();return}
  if(st.review)return this.setReview(false);
  if(st.q){st.q='';return this.render()}
  if(st.view==='note'){this.commit();return this.go('nb',st.nb,null)}
  if(st.view==='nb')return this.go('lib',null,null);
 }
 newNb(){
  const used=new Set(this.nbs().map(b=>b.sym)),id=uid('nb'),sym=(SYMS.find(s=>!used.has(s[0]))||SYMS[0])[0];
  this.S.nbs[id]={id,name:'Untitled notebook',sym,seq:Math.max(0,...this.nbs().map(b=>b.seq))+1};
  scheduleAuto(this.dev);
  const st=this.st;st.nb=id;st.note=null;st.view=this.k==='web'?'nb':'nb';st.symFor=id;st.q='';this.render();
  const i=$('.nbname',this.root);if(i&&this.k==='web'){i.focus();i.select()}
 }
 newNote(){
  const st=this.st;if(!st.nb)return;
  const id=uid('n'),n={id,nb:st.nb,title:'',blocks:[{id:uid('b'),k:'p',x:''}],comments:[],rev:0,mod:Date.now(),dirty:true};
  this.S.notes[id]=n;scheduleAuto(this.dev);this.go('note',st.nb,id);
  if(this.k==='web')this.focusBody(true);else this.editOn(true,true);
 }
 focusBody(title){const e=title?this.titleEl():this.body();if(!e)return;e.focus();setCaret(e,0)}
 symDone(){const st=this.st,nb=this.S.nbs[st.symFor];if(nb&&!nb.name.trim())nb.name='Untitled notebook';st.symFor=null;st.kb=false;this.render()}
 setSym(id){const nb=this.S.nbs[this.st.symFor];if(!nb)return;nb.sym=id;scheduleAuto(this.dev);$$('.sg',this.root).forEach(b=>{const on=b.dataset.id===id;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});const sc=$('.symcur',this.root);if(sc)sc.textContent=symName(id);bus.emit('nbchange',this)}
 /* ---------- review & comments ---------- */
 setReview(on){this.commit();const st=this.st;st.review=on;st.comp=null;st.openThr=new Set();st.allOpen=false;this._sel=false;this.render()}
 decorate(){
  const body=this.body(),n=this.note();if(!body||!n)return;
  $$('.thr',body).forEach(e=>e.remove());
  let i=0;
  $$('.blk',body).forEach(b=>{
   const marks=$$('.cmk',b);let anchor=b;
   marks.forEach(m=>{
    i++;m.dataset.n=i;
    if(this.st.allOpen||this.st.openThr.has(m.dataset.c)){
     const c=n.comments.find(x=>x.id===m.dataset.c);if(!c)return;
     const t=document.createElement('div');t.className='thr';t.contentEditable='false';t.dataset.c=c.id;
     t.innerHTML=`<span class="thn">${i}</span><span class="tx">${esc(c.text)}</span><button class="tdel" data-a="del-c" data-id="${c.id}">Delete</button>`;
     anchor.after(t);anchor=t;
    }
   });
  });
 }
 toggleThr(id){const s=this.st.openThr;s.has(id)?s.delete(id):s.add(id);this.decorate();this.layout()}
 expandAll(){const st=this.st;st.allOpen=!st.allOpen;st.openThr=new Set();this.decorate();this.layout();const b=$('[data-a=expand]',this.root);if(b&&this.k==='web')b.textContent=st.allOpen?'Collapse all':'Expand all'}
 openCompose(){
  const s=getSelection(),body=this.body();
  const rg=(s.rangeCount&&!s.isCollapsed&&body&&body.contains(s.anchorNode))?s.getRangeAt(0).cloneRange():this.selRange;
  if(!rg||rg.collapsed)return;
  this.st.comp={range:rg};
  if(window.CSS&&CSS.highlights&&window.Highlight)CSS.highlights.set('seltmp',new Highlight(rg));
  this.scr.dataset.comp='1';this.updateBar();this.layout();
  const t=$('.ctext',this.root);if(t){t.value='';t.focus()}
 }
 clearComp(){this.st.comp=null;if(window.CSS&&CSS.highlights)CSS.highlights.delete('seltmp');if(this.scr)this.scr.dataset.comp='0'}
 compCancel(){this.clearComp();this.st.kb=false;this.scr.dataset.kb='0';const t=$('.ctext',this.root);if(t)t.blur();this.updateBar();this.layout()}
 compAdd(){
  const t=$('.ctext',this.root),txt=t&&t.value.trim(),c=this.st.comp,n=this.note();
  if(!txt||!c||!n)return;
  const id=uid('c');
  const el=wrapRange(c.range,'span',{className:'cmk'});
  if(!el){this.compCancel();return}
  el.dataset.c=id;n.comments.push({id,text:txt,mod:Date.now()});
  this.clearComp();this.commit(true);
  const st=this.st;st.review=true;st.openThr=new Set([id]);st.kb=false;this._sel=false;getSelection().removeAllRanges();this.render();
 }
 delComment(id){
  const n=this.note(),body=this.body();if(!n||!body)return;
  $$('.cmk',body).filter(m=>m.dataset.c===id).forEach(m=>{const p=m.parentNode;while(m.firstChild)p.insertBefore(m.firstChild,m);m.remove();p.normalize()});
  n.comments=n.comments.filter(c=>c.id!==id);this.commit(true);this.st.openThr.delete(id);this.render();
 }
 /* ---------- editing ---------- */
 editOn(on,title){
  const b=this.body(),t=this.titleEl();if(!b)return;
  if(this.k!=='web'){const v=on?'true':'false';b.contentEditable=v;t.contentEditable=on?'plaintext-only':'false'}
  if(on)(title?t:b).focus();
 }
 commit(force){
  const n=this.note(),body=this.body();if(!n||!body)return;
  const old=new Map(n.blocks.map(b=>[b.id,b]));
  const blocks=[...body.children].filter(e=>e.classList.contains('blk')).map(e=>{
   if(!e.dataset.id)e.dataset.id=uid('b');
   const k=e.dataset.k;let x='';
   if(k==='code')x=domInlineToMd(e,true).replace(/\n+$/,'');else if(k!=='hr')x=domInlineToMd(e);
   const b={id:e.dataset.id,k,x};if(k==='task')b.done=e.dataset.done==='1';
   const o=old.get(b.id);if(o&&o.cf&&!e.dataset.cfx)b.cf=o.cf;
   return b;
  });
  if(!blocks.length)blocks.push({id:uid('b'),k:'p',x:''});
  const title=this.titleEl()?this.titleEl().textContent.replace(/\n/g,' '):n.title;
  const comments=n.comments.filter(c=>blocks.some(b=>b.x.includes('<!--'+c.id+'-->')));
  const changed=force||title!==n.title||comments.length!==n.comments.length||JSON.stringify(blocks)!==JSON.stringify(n.blocks);
  if(!changed)return;
  n.blocks=blocks;n.title=title;n.comments=comments;this.touch(n);
  const me=$('.med',this.root);if(me)me.textContent='Edited '+dayLabel(n.mod)+', '+clock(n.mod);
 }
 curBlock(){const s=getSelection();if(!s.rangeCount)return null;let n=s.anchorNode;if(!n)return null;if(n.nodeType===3)n=n.parentNode;const b=n.closest&&n.closest('.blk');return b&&this.root.contains(b)?b:null}
 mkBlock(k,id){const d=document.createElement('div');d.className='blk';d.dataset.k=k;d.dataset.id=id||uid('b');if(k==='task')d.dataset.done='0';return d}
 enter(e){
  const b=this.curBlock();if(!b)return false;
  e&&e.preventDefault&&e.preventDefault();
  const s=getSelection(),r=s.getRangeAt(0);if(!r.collapsed)r.deleteContents();
  const k=b.dataset.k,txt=bt(b);
  if(k==='p'&&txt==='---'){b.dataset.k='hr';b.innerHTML='<hr>';b.contentEditable='false';const nb=this.mkBlock('p');nb.innerHTML='<br>';b.after(nb);setCaret(nb,0);this.commit();return true}
  if(k==='p'&&/^```/.test(txt)){b.dataset.k='code';b.textContent=txt.replace(/^```/,'');if(!b.textContent)b.innerHTML='<br>';setCaret(b,0);this.commit();return true}
  if(k==='code'){
   const pre=document.createRange();pre.selectNodeContents(b);pre.setEnd(r.endContainer,r.endOffset);
   const before=domInlineToMd(pre.cloneContents(),true);
   if(before.endsWith('\n')||!before){
    // exit the code block
    while(b.lastChild&&b.lastChild.nodeName==='BR')b.lastChild.remove();
    const nb=this.mkBlock('p');nb.innerHTML='<br>';b.after(nb);setCaret(nb,0);this.commit();return true;
   }
   document.execCommand('insertLineBreak');this.afterEdit();return true;
  }
  if(!txt&&['ul','ol','task','q'].includes(k)){b.dataset.k='p';delete b.dataset.done;b.innerHTML='<br>';setCaret(b,0);this.commit();return true}
  const nk=/^h\d$/.test(k)?'p':k;
  const post=document.createRange();post.selectNodeContents(b);post.setStart(r.endContainer,r.endOffset);
  const frag=post.extractContents(),nb=this.mkBlock(nk);nb.appendChild(frag);
  if(!bt(nb)&&!nb.querySelector('br'))nb.innerHTML='<br>';
  if(!bt(b)&&!b.querySelector('br'))b.innerHTML='<br>';
  b.after(nb);setCaret(nb,0);this.afterEdit();return true;
 }
 backspace(e){
  const b=this.curBlock(),s=getSelection();
  if(!b||!s.isCollapsed||caretOffset(b)!==0)return false;
  e&&e.preventDefault&&e.preventDefault();
  const k=b.dataset.k;
  if(k!=='p'){b.dataset.k='p';delete b.dataset.done;this.afterEdit();return true}
  const prev=b.previousElementSibling;if(!prev||!prev.classList.contains('blk'))return true;
  if(prev.dataset.k==='hr'){prev.remove();this.afterEdit();return true}
  const len=bt(prev).length;
  if(prev.childNodes.length===1&&prev.firstChild.nodeName==='BR')prev.innerHTML='';
  if(!(b.childNodes.length===1&&b.firstChild.nodeName==='BR'))while(b.firstChild)prev.appendChild(b.firstChild);
  b.remove();if(!prev.firstChild)prev.innerHTML='<br>';
  setCaretText(prev,len);this.afterEdit();return true;
 }
 afterEdit(){this.commit();this.layout();this.trackCaret()}
 onInput(e){
  const t=e.target;
  if(t.matches&&t.matches('.title')){this.commit();return}
  const b=this.curBlock();if(!b)return;
  if(e.inputType==='insertText'&&e.data!=null&&!(this.inlineRules(b,e.data)))this.blockRules(b,e.data);
  this.afterEdit();
 }
 blockRules(b,ch){
  if(ch!==' ')return;
  const k=b.dataset.k,s=getSelection(),tn=s.anchorNode;
  if(!tn||tn.nodeType!==3||tn.parentNode!==b)return;
  const before=tn.data.slice(0,s.anchorOffset).replace(/ /g,' ');
  let m,nk=null,done;
  if(k==='p'&&before===tn.data.replace(/ /g,' ').slice(0,s.anchorOffset)){
   if(m=before.match(/^(#{1,3}) $/))nk='h'+m[1].length;
   else if(/^[-*] $/.test(before))nk='ul';
   else if(/^\d+\. $/.test(before))nk='ol';
   else if(/^> $/.test(before))nk='q';
   else if(/^\[ ?\] $/.test(before))nk='task';
  }else if(k==='ul'&&/^\[( |x)?\] $/.test(before)){nk='task';done=/x/.test(before)}
  if(!nk||s.anchorOffset!==before.length||before.length!==tn.data.length&&tn.data.length>before.length&&false)return;
  tn.deleteData(0,before.length);
  b.dataset.k=nk;if(nk==='task')b.dataset.done=done?'1':'0';
  if(!bt(b))b.innerHTML='<br>';
  setCaret(b,0);
 }
 inlineRules(b,ch){
  if(b.dataset.k==='code'||!/[*~=`_]/.test(ch))return false;
  const s=getSelection(),tn=s.anchorNode,o=s.anchorOffset;
  if(!tn||tn.nodeType!==3)return false;
  const before=tn.data.slice(0,o);
  const rules=[[/\*\*([^*]+)\*\*$/,'strong'],[/~~([^~]+)~~$/,'s'],[/==([^=]+)==$/,'mark'],[/`([^`]+)`$/,'code'],[/(^|[^*])\*([^*\s][^*]*)\*$/,'em',1],[/(^|[^_\w])_([^_\s][^_]*)_$/,'em',1]];
  for(const [re,tag,lead] of rules){
   const m=before.match(re);if(!m)continue;
   const ld=lead?m[1].length:0,inner=lead?m[2]:m[1],start=before.length-(m[0].length-ld);
   const rg=document.createRange();rg.setStart(tn,start);rg.setEnd(tn,o);rg.deleteContents();
   const el=document.createElement(tag);if(tag==='mark')el.className='hl';el.textContent=inner;rg.insertNode(el);
   const z=document.createTextNode('​');el.after(z);setCaret(z,1);return true;
  }
  return false;
 }
 fmt(f){
  const body=this.body();if(!body)return;
  if(f==='comment')return this.openCompose();
  const s=getSelection();
  if(f==='hl'){
   if(!s.rangeCount||s.isCollapsed||!body.contains(s.anchorNode))return;
   const rg=s.getRangeAt(0),a=closestTag(rg.startContainer,'MARK'),z=closestTag(rg.endContainer,'MARK');
   if(a&&a===z){const p=a.parentNode;while(a.firstChild)p.insertBefore(a.firstChild,a);a.remove();p.normalize()}
   else{const el=wrapRange(rg,'mark',{className:'hl'});if(el){s.removeAllRanges();const r2=document.createRange();r2.selectNodeContents(el);s.addRange(r2)}}
   this.commit(true);return;
  }
  if(!this.isEdit())return;
  document.execCommand(f==='bold'?'bold':f==='italic'?'italic':'strikeThrough');
  this.commit();
 }
 paste(e){
  const t=(e.clipboardData||window.clipboardData).getData('text/plain');
  if(!t)return;
  e.preventDefault();
  if(!/\n/.test(t)&&!/^(#{1,3} |[-*] |\d+\. |> |```)/.test(t)){document.execCommand('insertText',false,t);return}
  const blocks=mdToBlocks(t),b=this.curBlock();if(!b||!blocks.length)return;
  let at=b;const empty=!bt(b);
  blocks.forEach(x=>{const el=this.mkBlock(x.k,x.id);if(x.done)el.dataset.done='1';if(x.k==='hr'){el.contentEditable='false';el.innerHTML='<hr>'}else if(x.k==='code')el.innerHTML=esc(x.x).replace(/\n/g,'<br>')||'<br>';else el.innerHTML=mdInline(x.x)||'<br>';at.after(el);at=el});
  if(empty)b.remove();setCaretText(at,bt(at).length);this.afterEdit();
 }
 /* ---------- faux keyboard ---------- */
 key(k){
  const a=document.activeElement;if(!a||!this.root.contains(a)){return}
  const isBody=a.matches('.body'),st=this.st;
  if(k==='hide'){a.blur();return}
  if(k==='shift'){st.shift=!st.shift;return this.refreshKb()}
  if(k==='sym'||k==='abc'){st.layer=k==='sym'?'sym':'abc';return this.refreshKb()}
  if(k==='back'){if(isBody&&this.backspace())return;document.execCommand('delete');return}
  if(k==='enter'){
   if(isBody){this.enter();return}
   if(a.matches('.title')){this.focusBody();return}
   if(a.matches('textarea')){document.execCommand('insertText',false,'\n');return}
   a.blur();return;
  }
  const ch=k==='space'?' ':(st.shift?k.toUpperCase():k);
  document.execCommand('insertText',false,ch);
  if(st.shift){st.shift=false;this.refreshKb()}
 }
 refreshKb(){const kb=$('.kb',this.root);if(kb){const t=document.createElement('div');t.innerHTML=this.kbHtml();kb.replaceWith(t.firstChild)}}
 setKb(on){if(this.k==='web')return;this.st.kb=on;if(this.scr)this.scr.dataset.kb=on?'1':'0';this.layout()}
 /* ---------- events ---------- */
 bindEvents(){
  const r=this.root;
  r.addEventListener('mousedown',e=>{if(e.target.closest('[data-a=fmt],[data-a=copy],.k,.tb,.tz,.pb'))e.preventDefault()});
  r.addEventListener('click',e=>this.onClick(e));
  r.addEventListener('keydown',e=>{
   const t=e.target;
   if(t.matches('.title')){if(e.key==='Enter'){e.preventDefault();this.focusBody()}return}
   if(t.matches('.q')&&e.key==='Enter'){t.blur();return}
   if(t.matches('.nbname')&&e.key==='Enter'){t.blur();return}
   if(t.matches('.ctext')&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){this.compAdd();return}
   if(!t.matches('.body'))return;
   const mod=e.ctrlKey||e.metaKey;
   if(e.key==='Enter'&&!e.shiftKey){this.enter(e);return}
   if(e.key==='Backspace'){this.backspace(e);return}
   if(e.key==='Escape'){t.blur();return}
   if(mod&&!e.shiftKey&&e.key.toLowerCase()==='b'){e.preventDefault();this.fmt('bold')}
   else if(mod&&!e.shiftKey&&e.key.toLowerCase()==='i'){e.preventDefault();this.fmt('italic')}
   else if(mod&&e.shiftKey&&e.key.toLowerCase()==='x'){e.preventDefault();this.fmt('strike')}
   else if(mod&&e.shiftKey&&e.key.toLowerCase()==='h'){e.preventDefault();this.fmt('hl')}
  });
  r.addEventListener('input',e=>{
   const t=e.target;
   if(t.matches('.q')){this.st.q=t.value;this.st.page=0;const res=$('.res,.lst',r);if(this.k==='eink'||this.st.view==='lib'||this.st.view==='nb'||this.k==='web')this.redrawResults();return}
   if(t.matches('.nbname')){const nb=this.S.nbs[this.st.symFor];if(nb){nb.name=t.value;scheduleAuto(this.dev)}return}
   if(t.matches('.body,.title'))this.onInput(e);
  });
  r.addEventListener('paste',e=>{if(e.target.matches('.body'))this.paste(e)});
  r.addEventListener('focusin',e=>{
   const t=e.target;
   if(t.matches('.body,.title')){this.scr.dataset.edit='1';this.updateBar()}
   if(this.k!=='web'&&t.matches('.body,.title,.q,.nbname,.ctext')){this.setKb(true);this.updateBar()}
  });
  r.addEventListener('focusout',e=>{
   const t=e.target;
   setTimeout(()=>{
    if(!this.scr)return;
    const a=document.activeElement,inside=a&&r.contains(a)&&a.matches&&a.matches('.body,.title,.q,.nbname,.ctext');
    if(!inside){
     if(this.k!=='web'&&this.st.kb){this.setKb(false)}
     if(t.matches&&t.matches('.body,.title')){
      this.scr.dataset.edit='0';this.commit();
      if(this.k!=='web'&&!this.st.comp){this.editOn(false)}
      if(this.st.stale){this.st.stale=false;this.render()}
     }
     this.updateBar();this.layout();
    }
   },60);
  });
 }
 redrawResults(){
  const st=this.st,res=$('.res',this.root);
  if(this.k==='eink'){
   const l=$('.lst',this.root);if(!l)return;
   const q=st.q.trim();
   if(st.view==='lib'){l.className='lst '+(q?'rows':'grid');l.dataset.rh=q?72:168;l.innerHTML=q?this.resultsHtml():this.cont()+this.nbs().map(b=>this.tile(b)).join('')}
   this.layout();return;
  }
  if(!res)return;
  const q=st.q.trim();
  if(st.view==='lib'){res.innerHTML=q?this.resultsHtml():(this.k==='web'?`<div class="tiles">${this.nbs().map(b=>this.tile(b)).join('')}</div><h3 class="sec">Recent notes</h3>${this.recent().slice(0,5).map(x=>this.row(x,true)).join('')}`:`${this.cont()}<div class="tiles">${this.nbs().map(b=>this.tile(b)).join('')}</div>`)}
  else res.innerHTML=q?this.resultsHtml():this.notesOf(st.nb).map(x=>this.row(x)).join('');
 }
 onClick(e){
  const t=e.target,st=this.st;
  const kk=t.closest('.k');if(kk){this.key(kk.dataset.k);return}
  const cm=t.closest('.cmk');
  if(cm&&st.review){this.toggleThr(cm.dataset.c);return}
  const blk=t.closest('.blk[data-k=task]');
  if(blk&&t===blk&&e.offsetX<34&&!st.review){blk.dataset.done=blk.dataset.done==='1'?'0':'1';this.commit(true);return}
  const a=t.closest('[data-a]');
  if(!a){
   if(this.k!=='web'&&!st.review&&!st.symFor&&!st.comp&&(t.closest('.body')||t.closest('.title'))&&!this.isEdit()){this.startEdit(e)}
   return;
  }
  const act=a.dataset.a,id=a.dataset.id;
  switch(act){
   case 'lib':return this.go('lib',null,null);
   case 'open-nb':{
    if(this.k==='web'&&st.view!=='lib'&&st.nb===id&&!st.symFor){st.colOpen=!st.colOpen;return this.render()}
    st.colOpen=true;const keep=st.note&&this.S.notes[st.note]&&this.S.notes[st.note].nb===id&&this.k==='web';
    if(keep){this.commit();st.view='note';st.nb=id;st.q='';this.render();return}
    return this.go('nb',id,null)}
   case 'open-note':{const n=this.S.notes[id];if(!n)return;this.go('note',n.nb,id);return}
   case 'back':return this.back();
   case 'new-nb':return this.newNb();
   case 'new-note':return this.newNote();
   case 'nb-edit':st.symFor=st.nb;st.kb=false;this.render();return;
   case 'set-sym':return this.setSym(id);
   case 'sym-done':return this.symDone();
   case 'sync':return runSync(this.dev);
   case 'refresh':return this.refreshScreen();
   case 'review':return this.setReview(!st.review);
   case 'expand':return this.expandAll();
   case 'fmt':return this.fmt(a.dataset.f);
   case 'copy':{const s=getSelection().toString();if(s&&navigator.clipboard)navigator.clipboard.writeText(s).catch(()=>{});return}
   case 'comp-add':return this.compAdd();
   case 'comp-cancel':return this.compCancel();
   case 'del-c':return this.delComment(id);
   case 'src':this.commit();st.src=!st.src;return this.render();
   case 'cf-dismiss':{const n=this.note();if(n){n.blocks.forEach(b=>delete b.cf);this.touch(n)}this.render();return}
   case 'pg':return this.goPage(+a.dataset.d);
  }
 }
 startEdit(e){
  const t=e.target;let rg=null;
  if(document.caretRangeFromPoint)rg=document.caretRangeFromPoint(e.clientX,e.clientY);
  else if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(e.clientX,e.clientY);if(p){rg=document.createRange();rg.setStart(p.offsetNode,p.offset)}}
  const isTitle=!!t.closest('.title');
  this.editOn(true,isTitle);
  if(rg){const s=getSelection();s.removeAllRanges();rg.collapse(true);s.addRange(rg)}
  this.updateBar();this.layout();this.trackCaret();
 }
 refreshScreen(){const f=$('.flash',this.root);if(!f)return;f.classList.remove('go');void f.offsetWidth;f.classList.add('go')}
 onSel(){
  if(!this.scr)return;
  const s=getSelection(),b=this.body();
  const has=!!(b&&s.rangeCount&&!s.isCollapsed&&b.contains(s.anchorNode)&&b.contains(s.focusNode));
  if(has)this.selRange=s.getRangeAt(0).cloneRange();
  if(has!==this._sel){this._sel=has;this.scr.dataset.sel=has?'1':'0';this.updateBar()}
  if(this.isEdit())this.trackCaret();
 }
 afterSync(res){
  if(!(res&&(res.pulled||res.merged)))return;
  const st=this.st;
  if(st.symFor&&$('.nbname',this.root)===document.activeElement)return;
  if(st.view==='note'&&(!this.note()))return this.go('lib',null,null);
  if(st.nb&&!this.S.nbs[st.nb]){return this.go('lib',null,null)}
  if(st.view==='note'&&res.touched.includes(st.note)){
   if(this.isEdit()||st.comp){st.stale=true;return}
  }
  this.render();
 }
}
/* ============ DOM helpers ============ */
const bt=el=>el.textContent.replace(/​/g,'');
function closestTag(n,tag){while(n&&n.nodeType!==1)n=n.parentNode;while(n){if(n.tagName===tag)return n;if(n.classList&&n.classList.contains('body'))return null;n=n.parentNode}return null}
function blockOf(n){while(n&&n.nodeType!==1)n=n.parentNode;return n&&n.closest?n.closest('.blk'):null}
function caretOffset(el){const s=getSelection(),r=s.getRangeAt(0),p=document.createRange();p.selectNodeContents(el);p.setEnd(r.endContainer,r.endOffset);return p.toString().replace(/​/g,'').length}
function setCaret(el,off){const r=document.createRange(),s=getSelection();if(el.nodeType===3){r.setStart(el,off)}else{r.setStart(el,Math.min(off,el.childNodes.length))}r.collapse(true);s.removeAllRanges();s.addRange(r)}
function setCaretText(el,off){
  const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n,acc=0;
  while(n=w.nextNode()){const l=n.data.replace(/​/g,'').length;if(acc+l>=off){return setCaret(n,Math.min(n.data.length,off-acc))}acc+=l}
  setCaret(el,el.childNodes.length);
}
function wrapRange(rg,tag,props){
  const b1=blockOf(rg.startContainer),b2=blockOf(rg.endContainer);if(!b1)return null;
  rg=rg.cloneRange();
  if(b1!==b2){rg.setEnd(b1,b1.childNodes.length)}
  if(rg.collapsed)return null;
  const el=document.createElement(tag);Object.assign(el,props);
  el.appendChild(rg.extractContents());rg.insertNode(el);
  return el;
}
/* ============ auto-sync ============ */
function scheduleAuto(dev){clearTimeout(dev.timer);dev.timer=setTimeout(()=>{if(dev.auto&&dev.online)runSync(dev)},3000)}
setInterval(()=>{Object.values(DEV).forEach(d=>{if(d.auto&&d.online&&d.status!=='syncing')runSync(d)})},9000);
document.addEventListener('selectionchange',()=>apps.forEach(a=>a.onSel()));
/* e-ink: instant pressed state, no animation */
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('.eink button:not(.k):not(.tz)');if(b){b.classList.add('pr');const off=()=>{b.classList.remove('pr');document.removeEventListener('pointerup',off);document.removeEventListener('pointercancel',off)};document.addEventListener('pointerup',off);document.addEventListener('pointercancel',off)}});
bus.on('status',d=>apps.forEach(a=>{if(a.dev===d){a.updateStatus()}}));
bus.on('synced',({dev,res})=>apps.forEach(a=>{if(a.dev===dev){
  if(a.k==='eink'){dev.status='done';a.updateStatus();setTimeout(()=>{if(dev.status==='done'){dev.status='synced';a.updateStatus()}},520)}
  a.afterSync(res)}}));
setInterval(()=>apps.forEach(a=>{if(a.k!=='eink'&&a.dev.status==='synced')a.updateStatus()}),15000);
