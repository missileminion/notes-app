'use strict';
/* Web and phone skins: the approved prototypes' markup and CSS on the shared editor and note model. */
const STYLES=[['p','Paragraph','Ctrl Alt 0','font-weight:400'],['h1','Heading 1','Ctrl Alt 1','font-size:20px'],['h2','Heading 2','Ctrl Alt 2','font-size:17px'],['h3','Heading 3','Ctrl Alt 3','font-size:15px'],['blockquote','Quote','','font-style:italic'],['pre','Code block','','font-family:var(--mono);font-size:12.5px']];
const INS_ITEMS=[['table','Table'],['image','Image…'],['code','Code block'],['math','Math block (LaTeX)'],['diagram','Diagram (Mermaid)'],['quote','Quote'],['hr','Divider']];
const SSX={sup:'<span class="ssx" aria-hidden="true">x<sup>2</sup></span>',sub:'<span class="ssx" aria-hidden="true">x<sub>2</sub></span>'};
const insMenuHtml=()=>INS_ITEMS.map(i=>`<button class="mi" role="menuitem" data-ins="${i[0]}">${i[1]}</button>`).join('');
const gearMenuHtml=(phone)=>`<button class="mi" role="menuitem" data-a="settings"><span class="pv">Sync and device settings…</span></button><button class="mi" role="menuitem" data-a="export"><span class="pv">Export…</span></button>${phone?'':'<button class="mi r-npin2" role="menuitem" data-a="note-pin"><span class="pv">Pin to top</span></button><button class="mi" role="menuitem" data-a="open-html"><span class="pv">Open HTML file as a page…</span></button>'}<div class="lbl" style="padding:10px 10px 4px">Appearance</div>
<button class="mi" role="menuitemradio" aria-checked="false" data-theme="system"><span class="pv">System</span></button>
<button class="mi" role="menuitemradio" aria-checked="false" data-theme="light"><span class="pv">Light</span></button>
<button class="mi" role="menuitemradio" aria-checked="false" data-theme="dark"><span class="pv">${phone?'Dark (AMOLED)':'Dark'}</span></button>
<div class="lbl" style="padding:10px 10px 4px">Indent guides</div>
<button class="mi" role="menuitemradio" aria-checked="false" data-ig="none"><span class="pv">Plain</span></button>
<button class="mi" role="menuitemradio" aria-checked="false" data-ig="lines"><span class="pv">Lines</span></button>
<button class="mi" role="menuitemradio" aria-checked="false" data-ig="rail"><span class="pv">Rail</span></button>
<div class="lbl" style="padding:10px 10px 4px">List spacing</div>
<button class="mi" role="menuitemradio" aria-checked="false" data-isp="compact"><span class="pv">Compact</span></button>
<button class="mi" role="menuitemradio" aria-checked="false" data-isp="standard"><span class="pv">Standard</span></button>
<button class="mi" role="menuitemradio" aria-checked="false" data-isp="roomy"><span class="pv">Roomy</span></button>`;

class SemApp extends EditorBase{
 constructor(kind,root,dev){
  super();
  this.k=kind;this.root=root;this.dev=dev;this.touchy=kind==='phone';
  const first=this.nbs()[0];
  this.st={nb:first.id,note:null,pagesOpen:kind==='web',review:false,themePref:'dark',q:'',symFor:null,openThr:new Set(),expandAll:false,rvIndex:0,comp:null,rich:null,shift:false,layer:'abc',stale:false,idx:new Set(),ig:'lines',isp:'standard'};
  root.classList.add('napp',kind);
  root.innerHTML=kind==='web'?this.shellWeb():this.shellPhone();
  this.wrap=kind==='web'?root.querySelector('.wapp'):this.r('scr');
  this.scr=this.wrap;
    this.applyTheme();this.applySettings();
  this.bindEditor();this.bind();
  const ns=this.notesOf(first.id);this.st.note=ns[0]?ns[0].id:null;
  this.renderRail();this.renderPages();this.loadNote();this.updateStatus();
  setTimeout(()=>this.wrap.classList.remove('nt'),80);
  apps.push(this);
 }
 r(n){return this.root.querySelector('.r-'+n)}
 /* ---------- shells ---------- */
 shellWeb(){return `<div class="wapp nt" tabindex="-1" data-pages="open" data-review="off" data-sel="0" data-mode="read">
<nav class="rail r-rail" aria-label="Notebooks"></nav>
<aside class="pages" aria-label="Pages"><div class="pages-in r-pagesIn"></div></aside>
<main class="ed r-ed">
<header class="hd"><button class="crc r-crc" data-a="crumb" type="button" title="Go to this notebook's pages"></button>${ICON('cr','s')}<b class="r-crp"></b><span class="sp"></span><span class="slab r-slab"></span><button class="sdot r-sdot" data-a="sync" data-st="synced" aria-label="Sync now"><i></i></button><button class="rbtn r-rbtn" data-a="review" aria-pressed="false" data-tip="Review comments  R"><span class="lab"></span><span class="r-rc" style="opacity:.8">· 0</span><kbd>R</kbd></button><button class="ib r-moreb" data-a="notemenu" aria-label="More" data-tip="More">${ICON('more')}</button></header>
<div class="tbw">
<div class="tbar tl-edit r-tl" role="toolbar" aria-label="Formatting">
<button class="sty r-styb" data-a="sty" aria-haspopup="menu" aria-expanded="false" data-tip="Text style"><span class="r-styl">Paragraph</span>${ICON('cd','s')}</button><span class="sep"></span>
<button class="ib" data-cmd="bold" aria-label="Bold" aria-pressed="false" data-tip="Bold  Ctrl B">${ICON('bold')}</button>
<button class="ib" data-cmd="italic" aria-label="Italic" aria-pressed="false" data-tip="Italic  Ctrl I">${ICON('ital')}</button>
<button class="ib" data-cmd="strikeThrough" aria-label="Strikethrough" aria-pressed="false" data-tip="Strikethrough">${ICON('strike')}</button><button class="ib" data-cmd="superscript" aria-label="Superscript" aria-pressed="false" data-tip="Superscript  Ctrl .">${SSX.sup}</button><button class="ib" data-cmd="subscript" aria-label="Subscript" aria-pressed="false" data-tip="Subscript  Ctrl ,">${SSX.sub}</button>
<button class="ib" data-cmd="code" aria-label="Inline code" data-tip="Inline code">${ICON('code')}</button><span class="sep"></span>
<button class="ib" data-cmd="link" aria-label="Link" aria-pressed="false" data-tip="Link">${ICON('link')}</button><span class="sep"></span>
<button class="ib" data-cmd="insertUnorderedList" aria-label="Bulleted list" aria-pressed="false" data-tip="Bulleted list">${ICON('ul')}</button>
<button class="ib" data-cmd="insertOrderedList" aria-label="Numbered list" aria-pressed="false" data-tip="Numbered list">${ICON('ol')}</button><button class="ib" data-cmd="task" aria-label="Checklist" aria-pressed="false" data-tip="Checklist">${ICON('task')}</button><span class="sep"></span>
<button class="ib r-insb" data-a="ins" aria-haspopup="menu" aria-expanded="false" aria-label="Insert" data-tip="Insert">${ICON('plus')}</button>
<span class="sp"></span><button class="cbtn2 r-cbtn" data-a="comment" disabled data-tip="Select text first">${ICON('cmt','s')}Comment</button></div>
<div class="tbar tl-rev" role="toolbar" aria-label="Review comments">
<button class="ib r-rvp" data-a="rv-prev" aria-label="Previous comment" data-tip="Previous  [">${ICON('cl')}</button><span class="rlab r-rvl">No comments</span><button class="ib r-rvn" data-a="rv-next" aria-label="Next comment" data-tip="Next  ]">${ICON('cr')}</button><span class="sep"></span>
<button class="txb r-rva" data-a="rv-all">Expand all</button><span class="sp"></span><button class="txb" data-a="rv-done">Done<kbd>Esc</kbd></button></div>
</div>
<div class="scroll r-scroll"><article class="doc r-doc"><h1 class="title r-title" contenteditable="plaintext-only" spellcheck="true" data-ph="Untitled note"></h1><div class="meta"><span class="pill r-pill"></span><span class="r-med"></span></div><div class="cfb r-cfb" hidden contenteditable="false"><span></span><button data-a="cf-dismiss">Dismiss</button></div><div class="body r-body" contenteditable="true" spellcheck="true" aria-label="Note text"></div></article><div class="empty r-empty" hidden><div class="r-emi"></div><b class="r-emt"></b><span>No pages yet. Press <b>New</b> in the page list.</span></div></div>
<div class="menu r-stym" role="menu" aria-label="Text style">${STYLES.map(s=>`<button class="mi" role="menuitemradio" aria-checked="false" data-blk="${s[0]}"><span class="pv" style="${s[3]}">${s[1]}</span>${s[2]?'<kbd>'+s[2]+'</kbd>':''}</button>`).join('')}</div>
<div class="menu r-insm" role="menu" aria-label="Insert">${insMenuHtml()}</div>
<div class="menu gearm r-gearm" role="menu" aria-label="Settings">${gearMenuHtml(false)}</div>
<div class="menu notem r-notem" role="menu" aria-label="Note"><button class="mi hp-only" role="menuitem" data-a="html-code">Edit HTML code</button><button class="mi r-npin" role="menuitem" data-a="note-pin">Pin to top</button><button class="mi" role="menuitem" data-a="export">Export this note…</button><button class="mi" role="menuitem" data-a="note-arch">Archive this note</button><button class="mi danger" role="menuitem" data-a="note-trash">Move to trash</button></div>
<div class="comp r-comp" role="dialog" aria-label="New comment"><div class="q r-cq"></div><textarea class="r-ctext" aria-label="Comment" placeholder="Write a comment…"></textarea><div class="row"><span style="font-size:11.5px;color:var(--mute)"><kbd>Enter</kbd> to send</span><span class="sp"></span><button class="txb" data-a="comp-cancel">Cancel</button><button class="pr" data-a="comp-add">Comment</button></div></div>
</main>
<div class="scrim2" data-a="sym-done" hidden></div><div class="symov r-symov" hidden></div><div class="scrim2 r-vscrim" data-a="vault-close" hidden></div><div class="vault r-vault" hidden></div>
</div>`}
 shellPhone(){return `<div class="scr nt r-scr" tabindex="-1" data-pages="closed" data-mode="read" data-review="off" data-sel="0" data-bar="none">
<div class="app">
<nav class="rail r-rail" aria-label="Notebooks"></nav>
<main class="main">
<header class="hd"><button class="ib" data-a="back" aria-label="Back to pages">${ICON('cl','l')}</button><div class="t"><b class="r-crp"></b><span class="r-crc"></span></div><button class="ib editb r-editb" data-a="edit" aria-label="Edit">${ICON('edit')}</button><button class="ib hist" data-a="undo" aria-label="Undo" disabled>${UNDO_SVG}</button><button class="ib hist" data-a="redo" aria-label="Redo" disabled>${REDO_SVG}</button><button class="ib rbtn r-rbtn" data-a="review" aria-pressed="false" aria-label="Review comments">${ICON('cmt')}<span class="cn"></span></button><button class="sdot r-sdot" data-a="sync" data-st="synced" aria-label="Sync now"><i></i></button><button class="ib r-moreb" data-a="more" aria-label="More">${ICON('more')}</button></header>
<div class="scroll r-scroll"><article class="doc r-doc"><h1 class="title r-title" contenteditable="false" spellcheck="true" data-ph="Untitled note"></h1><div class="meta"><span class="pill r-pill"></span><span class="r-med"></span></div><div class="cfb r-cfb" hidden contenteditable="false"><span></span><button data-a="cf-dismiss">Dismiss</button></div><div class="body r-body" contenteditable="false" spellcheck="true" aria-label="Note text"></div></article><div class="empty r-empty" hidden><div class="r-emi"></div><b class="r-emt"></b><span>No pages yet. Open the page list and press <b>New</b>.</span></div></div>
<div class="bar bar-rev" role="toolbar" aria-label="Review comments"><button class="ib r-rvp" data-a="rv-prev" aria-label="Previous comment">${ICON('cl')}</button><span class="rlab r-rvl">No comments</span><button class="ib r-rvn" data-a="rv-next" aria-label="Next comment">${ICON('cr')}</button><button class="ib r-rva" data-a="rv-all" aria-label="Expand all">${ICON('expand')}</button><span class="sp"></span><button class="txb done" data-a="rv-done">Done</button></div>
<div class="bar bar-edit r-tl" role="toolbar" aria-label="Formatting"><button class="ib" data-cmd="bold" aria-label="Bold" aria-pressed="false">${ICON('bold','l')}</button><button class="ib" data-cmd="italic" aria-label="Italic" aria-pressed="false">${ICON('ital','l')}</button><button class="ib" data-cmd="strikeThrough" aria-label="Strikethrough" aria-pressed="false">${ICON('strike','l')}</button><button class="ib" data-cmd="superscript" aria-label="Superscript" aria-pressed="false">${SSX.sup}</button><button class="ib" data-cmd="subscript" aria-label="Subscript" aria-pressed="false">${SSX.sub}</button><button class="ib lstb" data-cmd="lout" aria-label="Outdent">${ICON('outdent','l')}</button><button class="ib lstb" data-cmd="lin" aria-label="Indent">${ICON('indent','l')}</button><button class="ib" data-cmd="task" aria-label="Checklist" aria-pressed="false">${ICON('task','l')}</button><button class="ib" data-cmd="highlight" aria-label="Highlight" aria-pressed="false" disabled>${ICON('hl','l')}</button><button class="ib c r-cbtn" data-a="comment" aria-label="Comment on selection" disabled>${ICON('cmt','l')}</button></div>
<div class="bar bar-comp" role="dialog" aria-label="New comment"><div class="q">${ICON('cmt','s')}<span class="r-cq"></span><button class="ib" data-a="comp-cancel" aria-label="Cancel" style="width:34px;height:34px;margin:-6px -6px -6px 0">${ICON('x','s')}</button></div><div class="row"><textarea class="r-ctext" aria-label="Comment" placeholder="Write a comment…"></textarea><button class="send" data-a="comp-add" aria-label="Add comment">${ICON('send')}</button></div></div>
</main>
<div class="scrim" data-a="scrim"></div>
<aside class="pages" aria-label="Pages"><div class="pages-in r-pagesIn"></div></aside>
</div>
<div class="selbar r-selbar" role="toolbar" aria-label="Selection"><button class="tx hlb" data-a="sel-hl" aria-pressed="false">${ICON('hl','s')}Highlight</button><button class="go" data-a="comment">${ICON('cmt','s')}Comment</button><button class="tx" data-a="sel-copy">Copy</button></div>
<div class="menu gearm r-gearm" role="menu" aria-label="Settings">${gearMenuHtml(true)}</div>
<div class="menu morem r-morem" role="menu" aria-label="More"><div class="lbl" style="padding:6px 10px 4px">Insert</div>${insMenuHtml()}<button class="mi r-npin2" role="menuitem" data-a="note-pin"><span class="pv">Pin to top</span></button><button class="mi" role="menuitem" data-a="open-html"><span class="pv">Open HTML file as a page…</span></button><div class="lbl" style="padding:10px 10px 4px">This note</div><button class="mi r-npin" role="menuitem" data-a="note-pin">Pin to top</button><button class="mi" role="menuitem" data-a="export">Export this note…</button><button class="mi" role="menuitem" data-a="note-arch">Archive this note</button><button class="mi danger" role="menuitem" data-a="note-trash">Move to trash</button></div>
<div class="scrim2" data-a="sym-done" hidden></div><div class="symov r-symov" hidden></div><div class="scrim2 r-vscrim" data-a="vault-close" hidden></div><div class="vault r-vault" hidden></div>

</div>`}
 /* ---------- theme and list settings ---------- */
 themeNow(){const p=this.st.themePref;return p==='system'?(sysDark&&sysDark.matches?'dark':'light'):p}
 applyTheme(){
  this.root.dataset.theme=this.themeNow();
  $$('[data-theme]',this.r('gearm')).forEach(b=>b.setAttribute('aria-checked',b.dataset.theme===this.st.themePref?'true':'false'));
  if(this.body()&&this.note())this.renderRich();
 }
 setThemePref(p){this.st.themePref=p;this.applyTheme();bus.emit('theme',this)}
 applySettings(){
  this.root.dataset.ig=this.st.ig;this.root.dataset.isp=this.st.isp;
  $$('[data-ig]',this.r('gearm')).forEach(b=>b.setAttribute('aria-checked',b.dataset.ig===this.st.ig?'true':'false'));
  $$('[data-isp]',this.r('gearm')).forEach(b=>b.setAttribute('aria-checked',b.dataset.isp===this.st.isp?'true':'false'));
 }
 /* ---------- rail ---------- */
 shp(nb,px){return `<span class="shp" style="--c:${nbColor(nb)}">${symSvg(nb.sym,px||14)}</span>`}
 renderRail(){
  const st=this.st,tabs=this.nbs().map(nb=>`<button class="tab ${nb.id===st.nb?'on':''}" data-a="tab" data-id="${nb.id}" ${nb.id===st.nb?`aria-expanded="${st.pagesOpen}"`:''} ${this.k==='web'?`data-tip="${escA(nb.name)}"`:''} style="--c:${nbColor(nb)}">${this.shp(nb,15)}${esc(nbCode(nb))}</button>`).join('');
  const vc=this.vaultCount();
  if(this.k==='web')this.r('rail').innerHTML=tabs+`<button class="tab add" data-a="new-nb" aria-label="New notebook" data-tip="New notebook">${ICON('plus','l')}</button><button class="tab add vbtn" data-a="vault" style="margin-top:auto" aria-label="Archive and trash" data-tip="Archive &amp; Trash">${ICON('trash','l')}${vc?`<em class="vcn">${vc}</em>`:''}</button><button class="tab add" data-a="gear" style="height:48px" aria-label="Settings" data-tip="Settings">${ICON('settings','l')}</button>`;
  else this.r('rail').innerHTML=`<div class="tabs">${tabs}<button class="ib railadd" data-a="new-nb" aria-label="New notebook">${ICON('plus')}</button></div><div class="bot"><button class="ib vbtn" data-a="vault" aria-label="Archive and trash">${ICON('trash')}${vc?`<em class="vcn">${vc}</em>`:''}</button><button class="ib" data-a="gear" aria-label="Settings">${ICON('settings')}</button></div>`;
 }
 /* ---------- pages list with outline ---------- */
 pageMeta(n){return n.comments.length?`${n.comments.length} comment${n.comments.length>1?'s':''}`:'Edited '+dayLabel(n.mod).toLowerCase()}
 pageItem(n,showNb){
  const nb=this.S.nbs[n.nb],ol=outlineOf(n),open=this.st.idx.has(n.id);
  return `<div class="pgw${open?' idx':''}"><a class="pg${n.id===this.st.note?' on':''}" data-a="pg" data-id="${n.id}" tabindex="0"><span class="pgt"><b>${esc(n.title||'Untitled note')}</b><small${n.comments.length?' class="cm"':''}>${showNb?esc(nbCode(nb))+' · ':''}${this.pageMeta(n)}</small></span>${ol.length?`<button class="ixb" data-a="idx" data-id="${n.id}" aria-label="${open?'Hide':'Show'} index" aria-expanded="${open}">${ICON('cr','s')}</button>`:''}<button class="ixb rowmb" data-a="rowmenu" data-id="${n.id}" aria-label="More for this page">${ICON('more','s')}</button></a>${open&&ol.length?`<div class="outline">${ol.map(h=>`<a class="ol l${h.lv}" data-a="goto" data-id="${n.id}" data-b="${h.id}">${esc(h.t)}</a>`).join('')}</div>`:''}</div>`;
 }
 renderPages(){
  const st=this.st,nb=this.S.nbs[st.nb];if(!nb)return;
  let h=`<div class="phd"><h2>${this.shp(nb,13)}<span class="nbn">${esc(nb.name)}</span></h2><span class="sp"></span><button class="ib sm" data-a="nb-edit" aria-label="Notebook settings" data-tip="Notebook settings">${ICON('more')}</button><button class="btn soft newb" data-a="new" aria-label="New page" data-tip="New page">${ICON('plus','s')}<span class="nl">New</span></button></div>`;
  h+=`<label class="flt">${ICON('search','s')}<input class="r-q" placeholder="Search or jump to…" value="${escA(st.q)}" spellcheck="false" autocomplete="off">${this.k==='web'?'<kbd class="r-qk"'+(st.q?' hidden':'')+'>Ctrl K</kbd>':''}<button type="button" class="qclr r-qclr" data-a="qclr" aria-label="Clear search"${st.q?'':' hidden'}>${ICON('x','s')}</button></label>`;
  h+=`<div class="r-plist">${this.pageList()}</div>`;
  this.r('pagesIn').innerHTML=h;
 }
 pageList(){
  const st=this.st;
  if(st.q.trim()){const q=st.q.trim().toLowerCase(),res=liveNotes(this.S).filter(n=>noteText(n).toLowerCase().includes(q)).sort((a,b)=>b.mod-a.mod);return `<div class="lbl">Results</div>`+(res.length?res.map(n=>this.pageItem(n,true)).join(''):`<div class="pg"><small>No pages match “${esc(st.q)}”.</small></div>`)}
  const ns=this.notesOf(st.nb),pin=ns.filter(n=>n.pin),rest=ns.filter(n=>!n.pin);let h='';
  if(pin.length)h+='<div class="lbl">Pinned</div>'+pin.map(n=>this.pageItem(n)).join('');
  if(rest.length)h+=`<div class="lbl">${pin.length?'All pages':'Pages'}</div>`+rest.map(n=>this.pageItem(n)).join('');
  if(!ns.length)h+='<div class="pg"><small>No pages yet.</small></div>';
  return h;
 }
 setPages(open){
  if(open&&this.wrap.dataset.fs==='1'&&this.setFs)this.setFs(false,true);
  this.st.pagesOpen=open;this.wrap.dataset.pages=open?'open':'closed';
  const t=this.root.querySelector('.tab.on');if(t)t.setAttribute('aria-expanded',open);
 }
 /* ---------- loading and saving ---------- */
 loadNote(keepScroll){
  const n=this.note(),nb=this.S.nbs[this.st.nb],sc=this.r('scroll'),top=sc.scrollTop;
  const empty=!n;this.domNote=n?n.id:null;
  this.r('empty').hidden=!empty;this.r('doc').hidden=empty;
  if(empty){this.r('emi').innerHTML=nb?symSvg(nb.sym,36):'';this.r('emt').textContent=nb?nb.name:''}
  else{
   this.st.openThr=new Set();this.st.expandAll=false;this.st.rvIndex=0;
   this.renderNote(n);
   this.r('pill').innerHTML=this.shp(this.S.nbs[n.nb]||nb,11)+esc(nbCode(this.S.nbs[n.nb]||nb));this.r('pill').style.setProperty('--c',nbColor(this.S.nbs[n.nb]||nb));
   this.r('med').textContent='Edited '+dayLabel(n.mod).toLowerCase()+', '+clock(n.mod);
   const cf=n.blocks.filter(b=>b.cf||(b.rows&&b.rows.some(r=>r.cf))).length,cb=this.r('cfb');cb.hidden=!cf;if(cf)cb.firstElementChild.textContent=`Merged · ${cf} conflicting edit${cf>1?'s':''} kept both versions`;
   $$('.tw',this.body()).forEach(tw=>this.ensureTableTools(tw));
  }
  const c=this.r('crc'),p=this.r('crp');if(c)c.textContent=nb?nb.name:'';if(p)p.textContent=n?(n.title||'Untitled note'):'';
  if(empty)this.paint();
  sc.scrollTop=keepScroll?top:0;if(this.touchy)this.fadeTop();
  this.updateListBar();
 }
 afterSave(n){
  const p=this.r('crp');if(p)p.textContent=n.title||'Untitled note';
  const m=this.r('med');if(m)m.textContent='Edited today, '+clock(n.mod);
  const cur=this.root.querySelector('.pg.on b');if(cur)cur.textContent=n.title||'Untitled note';
 }
 updateStyleLabel(inb){
  if(this.k!=='web')return;
  const s=getSelection();let lab='Paragraph',cur='p';
  if(inb){const el=elOf(s.anchorNode).closest('h1,h2,h3,blockquote,pre,p,li');if(el){let t=el.tagName.toLowerCase();if(t==='li')t='p';cur=t;const f=STYLES.find(x=>x[0]===t);if(f)lab=f[1]}}
  this.r('styl').textContent=lab;$$('[data-blk]',this.r('stym')).forEach(mi=>mi.setAttribute('aria-checked',mi.dataset.blk===cur?'true':'false'));
 }
 /* ---------- phone: reading, editing, selection bubble ---------- */
 onReadSel(has){
  if(has){this.wrap.dataset.sel='1';this.positionSel();const hb=this.r('selbar').querySelector('.hlb');hb.setAttribute('aria-pressed',this.hlNode()?'true':'false')}else{this.wrap.dataset.sel='0';this.hideSel()}
 }
 hideSel(){const sb=this.r('selbar');if(sb)sb.classList.remove('show')}
 positionSel(){
  const s=getSelection();if(!s.rangeCount)return this.hideSel();
  const sb=this.r('selbar'),r=s.getRangeAt(0).getBoundingClientRect(),sr=this.scr.getBoundingClientRect(),k=sr.width/this.scr.offsetWidth;
  const w=sb.offsetWidth||190,cx=((r.left+r.right)/2-sr.left)/k;let top=(r.top-sr.top)/k-56;
  if(top<44)top=(r.bottom-sr.top)/k+10;
  sb.style.left=Math.max(10,Math.min(this.scr.offsetWidth-10-w,cx-w/2))+'px';sb.style.top=top+'px';sb.classList.add('show');
 }
 fadeTop(){const sc=this.r('scroll');sc.style.setProperty('--tf',Math.min(86,Math.max(0,sc.scrollTop*1.4))+'px')}
 placeCaretEnd(){caretEnd(this.body())}
 enterEdit(range){
  if(!this.touchy||this.st.review||this.mode()!=='read')return;
  {const hn=this.note();if(hn&&hn.kind==='html'){this.openHtmlCode();return}}
  this.setPages(false);this.hideSel();this.wrap.dataset.sel='0';
  const b=this.body(),t=this.titleEl();b.contentEditable='true';t.contentEditable='plaintext-only';this.setMode('edit');
  setTimeout(()=>{
   const host=(range&&t.contains(range.startContainer))?t:b;host.focus();
   const s=getSelection();s.removeAllRanges();if(range)s.addRange(range);else this.placeCaretEnd();
   const n=elOf(range&&range.startContainer);if(n)setTimeout(()=>n.scrollIntoView({behavior:'smooth',block:'center'}),380);
   this.onSel();
  },60);
 }
 /* phone full-screen reading: hides the app's top bar and Android's status and navigation bars */
 setFs(on,quiet){
  on=!!on;if((this.wrap.dataset.fs==='1')===on)return;
  this.wrap.dataset.fs=on?'1':'0';if(!quiet)haptic('tick');
 }
 editHere(){
  if(this.mode()!=='read'||this.st.review)return;
  {const hn=this.note();if(hn&&hn.kind==='html'){this.openHtmlCode();return}}
  const sc=this.r('scroll'),top=sc?sc.getBoundingClientRect().top:0;
  const blk=[...this.body().children].find(c=>c.getBoundingClientRect().bottom>top+40&&!c.dataset.ui);
  let rg=null;if(blk&&!/^(FIGURE|HR)$/.test(blk.tagName)&&!(blk.classList&&(blk.classList.contains('dgm')||blk.classList.contains('mathb')||blk.classList.contains('tw')))){rg=document.createRange();const w=document.createTreeWalker(blk,NodeFilter.SHOW_TEXT);const tn=w.nextNode();if(tn)rg.setStart(tn,0);else rg.setStart(blk,0);rg.collapse(true)}
  const y=sc?sc.scrollTop:0;
  this.setPages(false);this.hideSel();this.wrap.dataset.sel='0';
  const b=this.body();b.contentEditable='true';this.titleEl().contentEditable='plaintext-only';this.setMode('edit');
  setTimeout(()=>{try{b.focus({preventScroll:true})}catch(e){b.focus()}const s=getSelection();s.removeAllRanges();if(rg)s.addRange(rg);else caretStart(b.firstElementChild||b);if(sc)sc.scrollTop=y;this.onSel()},60);
 }
 enterEditKeepFocus(){
  if(!this.touchy||this.st.review||this.mode()!=='read')return;
  {const hn=this.note();if(hn&&hn.kind==='html')return}
  this.setPages(false);this.body().contentEditable='true';this.titleEl().contentEditable='plaintext-only';this.setMode('edit');
 }
 exitEdit(){
  this.saveNote();this.body().contentEditable='false';this.titleEl().contentEditable='false';
  if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
  getSelection().removeAllRanges();this.setMode('read');this.updateBar();this.paint();
  if(this.lbar)this.lbar.hidden=true;if(this.grip)this.grip.hidden=true;
  if(this.st.stale){this.st.stale=false;this.loadNote(true)}
 }
 updateBar(){
  if(!this.touchy)return;
  const m=this.mode();let b='none';
  if(m==='compose')b='comp';else if(m==='edit')b='edit';else if(this.wrap.dataset.review==='on'&&m==='read')b='rev';
  this.wrap.dataset.bar=b;
 }
 /* ---------- notebook sheet ---------- */
 openSym(id){
  this.st.symFor=id;const nb=this.S.nbs[id];if(!nb)return;
  this.saveNote();
  const ov=this.r('symov');
  ov.innerHTML=`<div class="sh"><span class="sht">Notebook</span><button class="btn soft" data-a="sym-done">Done</button></div>
  <div class="flds"><label class="fld fn"><span class="fl">Name</span><input class="nbname r-nbname" value="${escA(nb.name)}" spellcheck="false" autocomplete="off"></label>
  <label class="fld fs"><span class="fl">Short name</span><input class="nbname r-nbshort" value="${escA(nb.short||'')}" placeholder="${escA(autoShort(nb.name)||'NEW')}" maxlength="4" spellcheck="false" autocomplete="off"></label></div>
  <div class="fl symh">Colour</div><div class="swatches">${this.swatchesHtml(nb)}</div>
  <div class="fl symh">Symbol <em class="symcur">${symName(nb.sym)}</em></div>
  <div class="symscroll">${SYM_GROUPS.map(g=>`<div class="fl sg-h">${g}</div><div class="symgrid">${SYMS.filter(s=>s[3]===g).map(s=>`<button class="sg ${s[0]===nb.sym?'on':''}" data-a="set-sym" data-id="${s[0]}" aria-label="${s[1]}" title="${s[1]}" aria-pressed="${s[0]===nb.sym}" style="--c:${nbColor(nb)}">${symSvg(s[0],26)}</button>`).join('')}</div>`).join('')}</div>
  <div class="sheetacts"><button class="btn" data-a="nb-arch">Archive notebook</button><button class="btn danger" data-a="nb-trash">Move to trash</button></div>`;
  ov.hidden=false;$('.scrim2',this.root).hidden=false;this.closeMenus();
  if(this.k==='web')setTimeout(()=>{const i=this.r('nbname');i.focus();i.select()},30);
 }
 setSym(id){const nb=this.S.nbs[this.st.symFor];if(!nb)return;nb.sym=id;scheduleAuto(this.dev);$$('.sg',this.r('symov')).forEach(b=>{const on=b.dataset.id===id;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});$('.symcur',this.r('symov')).textContent=symName(id);this.renderRail();this.renderPages();bus.emit('nbchange',this)}
 symDone(){
  const nb=this.S.nbs[this.st.symFor];if(nb&&!nb.name.trim())nb.name='Untitled notebook';
  this.st.symFor=null;this.r('symov').hidden=true;$('.scrim2',this.root).hidden=true;
  if(this.touchy&&['namekb','rich'].includes(this.mode()))this.setMode('read');
  this.renderRail();this.renderPages();this.loadNote(true);bus.emit('nbchange',this);
 }
 newNb(){
  this.saveNote();
  const used=new Set(this.nbs().map(b=>b.sym)),id=uid('nb'),sym=(SYMS.find(s=>!used.has(s[0]))||SYMS[0])[0];
  this.S.nbs[id]={id,name:'Untitled notebook',sym,seq:Math.max(0,...this.nbs().map(b=>b.seq))+1};scheduleAuto(this.dev);
  this.st.nb=id;this.st.note=null;this.st.q='';this.setPages(true);
  this.renderRail();this.renderPages();this.loadNote();this.openSym(id);
 }
 newNote(){
  this.saveNote();
  const st=this.st,id=uid('n'),ns=this.notesOf(st.nb).filter(n=>n.ord!=null);
  this.S.notes[id]={id,nb:st.nb,title:'',blocks:[{id:uid('b'),k:'p',x:''}],comments:[],rev:0,mod:Date.now(),dirty:true,ord:ns.length?Math.min(...ns.map(n=>n.ord))-1:undefined};scheduleAuto(this.dev);
  st.note=id;st.q='';
  this.renderPages();this.loadNote();
  if(this.touchy){this.setPages(false);this.setMode('read');setTimeout(()=>this.enterEdit(null),30);setTimeout(()=>this.titleEl().focus(),120)}
  else setTimeout(()=>this.titleEl().focus(),30);
 }
 openNote(id,blockId){
  if(this.setFs)this.setFs(false,true);
  this.saveNote();const n=this.S.notes[id];if(!n)return;
  if(this.st.nb!==n.nb){this.st.nb=n.nb;this.renderRail()}
  const same=this.st.note===id;
  this.st.note=id;if(!blockId)this.st.q='';
  if(this.st.review)this.setReview(false);
  this.renderPages();if(!same||true)this.loadNote();
  if(this.touchy)this.setPages(false);
  if(this.k==='phone'&&n.kind==='html'&&this.setFs)this.setFs(true,true);
  if(blockId)setTimeout(()=>{const b=$('[data-id="'+blockId+'"]',this.body());if(b)b.scrollIntoView({behavior:'smooth',block:'start'})},120);
 }
 /* ---------- organising: drag notebooks and pages, move pages between notebooks ---------- */
 seqBetween(prev,next){return prev&&next?(prev.seq+next.seq)/2:next?next.seq-1:prev?prev.seq+1:0}
 moveNb(id,refId,before){
  const list=this.nbs().filter(n=>n.id!==id),i=list.findIndex(n=>n.id===refId),at=before?i:i+1;
  const prev=list[at-1],next=list[at];this.S.nbs[id].seq=this.seqBetween(prev,next);scheduleAuto(this.dev);
  this.renderRail();bus.emit('nbchange',this);
 }
 moveNoteTo(id,nbId){
  const n=this.S.notes[id];if(!n||n.nb===nbId)return;
  const ords=this.notesOf(nbId).filter(x=>x.ord!=null).map(x=>x.ord);
  n.nb=nbId;n.ord=ords.length?Math.min(...ords)-1:undefined;n.pin=0;this.touchMeta(n);
  if(this.st.note===id){const ns=this.notesOf(this.st.nb);this.st.note=ns[0]?ns[0].id:null;this.loadNote()}
  this.renderPages();
 }
 reorderNote(id,refId,before){
  const nbId=this.S.notes[id].nb,list=this.notesOf(nbId).filter(n=>!n.pin===!this.S.notes[id].pin);
  list.forEach((n,i)=>{if(n.ord==null||this.needOrd){n.ord=i*10;this.touchMeta(n)}});
  const rest=list.filter(n=>n.id!==id),i=rest.findIndex(n=>n.id===refId);if(i<0)return;
  const at=before?i:i+1,prev=rest[at-1],next=rest[at],n=this.S.notes[id];
  n.ord=prev&&next?(prev.ord+next.ord)/2:next?next.ord-1:prev.ord+1;this.touchMeta(n);
  this.renderPages();
 }
 wireDrags(e){
  const tab=e.target.closest('.tab[data-id]'),pg=e.target.closest('.pg[data-id]');
  if(e.target.closest('.ixb,input,[data-a=nb-edit],[data-a=new]'))return;
  if(tab){
   const id=tab.dataset.id;
   this.dragSort(e,tab,{axis:'y',resolve:(hit,ev)=>{
    const t=hit&&hit.closest('.tab[data-id]');if(!t||t===tab)return null;const r=t.getBoundingClientRect();
    return {kind:'gap',el:t,before:ev.clientY<r.top+r.height/2,id:t.dataset.id};
   },onDrop:o=>this.moveNb(id,o.id,o.before)});
  }else if(pg){
   const id=pg.dataset.id;
   this.dragSort(e,pg.closest('.pgw')||pg,{axis:'y',
    onHold:()=>this.toggleIdx(id),
    resolve:(hit,ev)=>{
     const t=hit&&hit.closest('.tab[data-id]');if(t)return t.dataset.id!==this.st.nb?{kind:'target',el:t,id:t.dataset.id,tab:true}:null;
     const p=hit&&hit.closest('.pg[data-id]');if(!p||p.dataset.id===id||this.st.q)return null;const r=p.getBoundingClientRect();
     const a=this.S.notes[id],b=this.S.notes[p.dataset.id];if(!b||!a||!!a.pin!==!!b.pin)return null;
     return {kind:'gap',el:p,before:ev.clientY<r.top+r.height/2,id:p.dataset.id};
    },
    onDrop:o=>{o.tab?this.moveNoteTo(id,o.id):this.reorderNote(id,o.id,o.before)}});
  }
 }
 toggleIdx(id){const s=this.st.idx;s.has(id)?s.delete(id):s.add(id);const pl=this.r('plist');if(pl)pl.innerHTML=this.pageList()}
 /* ---------- colours ---------- */
 swatchesHtml(nb){const cur=Math.round(nb.cidx!=null?nb.cidx:(nb.seq||0))%NB_COLORS;return Array.from({length:NB_COLORS},(_,i)=>`<button type="button" class="sw${i===cur?' on':''}" data-a="set-color" data-i="${i}" style="--c:var(--nc${i})" aria-label="Colour ${i+1}" aria-pressed="${i===cur}"></button>`).join('')}
 setColor(i){
  const nb=this.S.nbs[this.st.symFor];if(!nb)return;nb.cidx=i;scheduleAuto(this.dev);
  $$('.sw',this.r('symov')).forEach((b,j)=>{b.classList.toggle('on',j===i);b.setAttribute('aria-pressed',j===i)});
  $$('.sg',this.r('symov')).forEach(b=>b.style.setProperty('--c',nbColor(nb)));
  this.renderRail();this.renderPages();this.loadNote(true);bus.emit('nbchange',this);
 }
 /* ---------- archive and trash ---------- */
 afterStructure(){
  const st=this.st;
  if(!isLiveNb(this.S.nbs[st.nb])){const f=this.nbs()[0];st.nb=f?f.id:null}
  const cur=this.S.notes[st.note];
  if(!cur||cur.gone||cur.state||cur.nb!==st.nb){const ns=st.nb?this.notesOf(st.nb):[];st.note=ns[0]?ns[0].id:null}
  this.renderRail();this.renderPages();this.loadNote();
  if(!this.r('vault').hidden)this.renderVault();
 }
 noteAct(id,state){
  if(!id)return;this.saveNote();this.closeMenus();
  this.setState('note',id,state);
  this.toast(state==='trashed'?'Moved to Trash':'Archived',()=>this.setState('note',id,undefined));
 }
 nbAct(state){
  const id=this.st.symFor;if(!id)return;
  this.symDone();this.setState('nb',id,state);
  this.toast(state==='trashed'?'Notebook moved to Trash':'Notebook archived',()=>this.setState('nb',id,undefined));
 }
 openRowMenu(id,btn){
  let m=this.r('rowm');if(!m){m=document.createElement('div');m.className='menu r-rowm';m.setAttribute('role','menu');this.wrap.appendChild(m)}
  const pn=this.S.notes[id]&&this.S.notes[id].pin;
  m.innerHTML=`<button class="mi" role="menuitem" data-a="row-pin" data-id="${id}">${pn?'Unpin':'Pin to top'}</button><button class="mi" role="menuitem" data-a="row-arch" data-id="${id}">Archive</button><button class="mi danger" role="menuitem" data-a="row-trash" data-id="${id}">Move to trash</button>`;
  this.toggleMenu(m,btn,'row');
 }
 openVault(){
  this.saveNote();this.closeMenus();this.st.vtab=this.st.vtab||'archived';
  this.r('vault').hidden=false;this.r('vscrim').hidden=false;this.renderVault();
 }
 closeVault(){this.r('vault').hidden=true;this.r('vscrim').hidden=true}
 renderVault(){
  const tab=this.st.vtab,A=this.vaultList('archived'),T=this.vaultList('trashed'),list=tab==='trashed'?T:A,v=this.r('vault');
  const row=i=>`<div class="vrow"><span class="vs" style="--c:${i.kind==='nb'?nbColor(i.nb):'var(--mute)'}">${i.kind==='nb'?symSvg(i.nb.sym,20):ICON('doc')}</span><span class="vtx"><b>${esc(i.t)}</b><small>${esc(i.sub)}</small></span><button class="btn" data-a="restore" data-k="${i.kind}" data-id="${i.id}">Restore</button>${tab==='trashed'?`<button class="btn danger" data-a="purge" data-k="${i.kind}" data-id="${i.id}">Delete forever</button>`:''}</div>`;
  v.innerHTML=`<div class="sh"><span class="sht">Archive &amp; Trash</span><button class="btn soft" data-a="vault-close">Done</button></div>
  <div class="vtabs"><button class="vtb${tab==='archived'?' on':''}" data-a="vtab" data-v="archived">Archive<em>${A.length}</em></button><button class="vtb${tab==='trashed'?' on':''}" data-a="vtab" data-v="trashed">Trash<em>${T.length}</em></button></div>
  <p class="vnote">${tab==='trashed'?'Items stay here until you delete them yourself. Nothing is removed automatically.':'Archived items are hidden from your lists but never deleted.'}</p>
  <div class="vlist">${list.length?list.map(row).join(''):`<p class="vempty">${tab==='trashed'?'Trash is empty.':'Nothing archived.'}</p>`}</div>
  ${tab==='trashed'&&T.length?'<div class="vfoot"><button class="btn danger" data-a="empty-trash">Empty trash…</button></div>':''}`;
 }
 arm(btn,label,fn){
  if(btn.dataset.armed){clearTimeout(btn._t);fn();return}
  btn.dataset.armed='1';const old=btn.textContent;btn.textContent=label;btn.classList.add('armed');
  btn._t=setTimeout(()=>{delete btn.dataset.armed;btn.textContent=old;btn.classList.remove('armed')},3500);
 } /* ---------- status: one small dot ---------- */
 updateStatus(){
  const d=this.dev,dot=this.r('sdot');if(!dot)return;
  const bad=d.status==='offline',pend=!!d.gh&&hasDirty(d);d._pendShown=pend;
  /* four states: synced (solid), changes waiting to upload (ring), syncing (pulsing), failed or not set up (red) */
  dot.dataset.st=(bad||!d.gh)?'bad':d.status==='syncing'?'sync':pend?'wait':'ok';
  dot.title=!d.gh?'Not connected: tap to set up sync':d.status==='syncing'?'Syncing…':bad?'Not synced'+(d.error?': '+d.error:''):pend?'Changes not uploaded yet':'Synced '+ago(d.last);
  dot.setAttribute('aria-label',dot.title+'. Tap to sync now');
  this.paintSyncLabel();
 }
 paintSyncLabel(){
  const lab=this.r('slab');if(!lab)return;const d=this.dev;
  const txt=!d.gh?'Not connected':d.status==='syncing'?'Syncing…':d.status==='offline'?'Sync failed':hasDirty(d)?'Not uploaded yet':d.last?'Synced '+ago(d.last):'Not synced yet';
  lab.textContent=txt;lab.dataset.st=(!d.gh||d.status==='offline')?'bad':'ok';
  if(!this._slt){this._slt=setInterval(()=>{if(this.root.isConnected)this.paintSyncLabel();else{clearInterval(this._slt);this._slt=0}},15000)}
 }
 afterSync(res){
  if(!(res&&(res.pulled||res.merged||(res.touched&&res.touched.length))))return;
  const st=this.st;
  const prevNote=st.note;
  if(!isLiveNb(this.S.nbs[st.nb])){const f=this.nbs()[0];st.nb=f?f.id:null}
  const cn=this.S.notes[st.note];if(st.note&&(!cn||cn.gone||cn.state||cn.nb!==st.nb)){const ns=st.nb?this.notesOf(st.nb):[];st.note=ns[0]?ns[0].id:null}
  if(st.note!==prevNote){this.renderRail();this.renderPages();this.loadNote();if(!this.r('vault').hidden)this.renderVault();return}
  if(!this.r('vault').hidden)this.renderVault();
  this.renderRail();
  if(!st.symFor&&!this.dragging)this.renderPages();
  if(st.note&&(res.touched.includes(st.note)||res.filesPulled)){
   const a=document.activeElement,editing=a&&this.root.contains(a)&&a.matches&&a.matches('.body,.title,.r-ctext,.rep input,td,th,figcaption');
   /* only hold the old screen if something was typed while the sync ran; then merge as soon as typing pauses */
   const typedDuring=(this.dev.lastEdit||0)>(this._syncFlushAt||0);
   if(st.comp||['compose','rich'].includes(this.mode())||(editing&&typedDuring)){st.stale=true;this.staleWatch();return}
   const k=editing?this.caretOff():null;this.loadNote(true);if(editing)this.caretTo(k);
  }
 }
 refresh(){this.renderRail();this.renderPages();if(this.st.note&&!this.st.comp)this.loadNote(true)}
 /* ---------- menus ---------- */
 closeMenus(){$$('.menu',this.root).forEach(m=>m.classList.remove('open'));['styb','insb'].forEach(n=>{const b=this.r(n);if(b)b.setAttribute('aria-expanded','false')})}
 toggleMenu(menu,btn,place){
  const was=menu.classList.contains('open');this.closeMenus();
  if(!was){
   const host=menu.offsetParent||this.root,br=btn.getBoundingClientRect(),hr=host.getBoundingClientRect(),k=hr.width/host.offsetWidth;
   if(place==='right'){menu.style.right='auto';menu.style.left=((br.right-hr.left)/k+8)+'px';menu.style.top=Math.max(8,(br.top-hr.top)/k-120)+'px';menu.style.bottom='auto'}
   else if(place==='left'){menu.style.left='auto';menu.style.right='10px';menu.style.top=((br.bottom-hr.top)/k+6)+'px';menu.style.bottom='auto'}
   else{menu.style.left=Math.max(8,(br.left-hr.left)/k)+'px';menu.style.right='auto';menu.style.top=((br.bottom-hr.top)/k+6)+'px';menu.style.bottom='auto'}
   menu.classList.add('open');btn.setAttribute('aria-expanded','true');this.fitMenu(menu);
  }
 }
 doInsert(v){
  this.closeMenus();
  if(this.touchy&&this.mode()==='read')this.enterEditKeepFocus();
  const b=this.body();if(!b.contains(getSelection().anchorNode)){b.focus();caretEnd(b)}
  if(v==='table')this.insertTable();
  else if(v==='image')this.pickImage();
  else if(v==='code')this.insertCode();
  else if(v==='math')this.insertMath();
  else if(v==='diagram')this.insertDiagram();
  else if(v==='quote')this.block('blockquote');
  else if(v==='hr')this.exec('insertHorizontalRule');
 }
 /* ---------- phone keyboard (the approved faux Android keyboard, typing for real) ---------- */
 buildKb(){}
 key(k){
  const a=document.activeElement,st=this.st;
  if(k==='hide'){if(this.mode()==='edit')this.exitEdit();else if(this.mode()==='compose')this.closeComposer();else if(this.mode()==='rich')this.closeRich(true);else{this.setMode('read');if(a&&a.blur)a.blur()}return}
  if(k==='shift'){st.shift=!st.shift;return this.buildKb()}
  if(k==='sym'||k==='abc'||k==='sym2'){st.layer=k;return this.buildKb()}
  if(!a||!this.root.contains(a))return;
  if(k==='bs'){document.execCommand('delete');return}
  if(k==='go'){
   if(a.matches('.r-ctext')){this.addComment(a.value);return}
   if(a.matches('.r-rtext')){document.execCommand('insertText',false,'\n');return}
   if(a.matches('.body')){const e=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});a.dispatchEvent(e);if(!e.defaultPrevented)document.execCommand('insertParagraph');this.saveNote();return}
   if(a.matches('td,th,figcaption')){const e=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});a.dispatchEvent(e);return}
   if(a.matches('.title')){this.body().focus();return}
   if(a.matches('input')){a.blur();this.setMode('read');return}
   return;
  }
  const c=k==='space'?' ':(st.shift&&st.layer==='abc'?k.toUpperCase():k);
  document.execCommand('insertText',false,c);
  if(st.shift){st.shift=false;this.buildKb()}
 }
 /* ---------- navigation events ---------- */
 bind(){
  const root=this.root;
  root.addEventListener('mousedown',e=>{
   if(!e.target.closest('.menu,.r-styb,.r-insb,[data-a=gear],[data-a=more]'))this.closeMenus();
   if(this.k==='web'&&this.st.comp&&!e.target.closest('.r-comp,.r-cbtn'))this.closeComposer();
  });
  root.addEventListener('pointerdown',e=>{if(e.target.closest('.rail,.pages-in'))this.wireDrags(e)});
  root.addEventListener('click',e=>{if(this.suppressClick&&Date.now()<this.suppressClick){e.stopPropagation();e.preventDefault();return}this.onClick(e)},true);
  root.addEventListener('input',e=>{
   const t=e.target;
   if(t.matches('.r-q')){this.st.q=t.value;this.r('plist').innerHTML=this.pageList();const cl=this.r('qclr'),kk=this.r('qk');if(cl)cl.hidden=!t.value;if(kk)kk.hidden=!!t.value;return}
   if(t.matches('.r-nbname')){const nb=this.S.nbs[this.st.symFor];if(nb){nb.name=t.value;scheduleAuto(this.dev);const h=this.r('pagesIn').querySelector('.nbn');if(h)h.textContent=nb.name||'';this.r('nbshort').placeholder=autoShort(nb.name)||'NEW';this.renderRail()}return}
   if(t.matches('.r-nbshort')){const nb=this.S.nbs[this.st.symFor];if(nb){nb.short=t.value.trim().toUpperCase().slice(0,4);if(!nb.short)delete nb.short;scheduleAuto(this.dev);this.renderRail()}return}
  });
  root.addEventListener('keydown',e=>{
   const t=e.target;
   if((t.matches('.r-nbname')||t.matches('.r-nbshort'))&&e.key==='Enter'){t.blur();return}
   if(t.matches('.r-q')&&e.key==='Enter'){t.blur();return}
   if(this.k==='web'){
    const mod=e.ctrlKey||e.metaKey;
    if(mod&&e.key==='\\'){e.preventDefault();this.setPages(!this.st.pagesOpen);return}
    if(mod&&e.altKey&&/^m$/i.test(e.key)){e.preventDefault();this.openComposer();return}
    if(mod&&e.key.toLowerCase()==='k'){e.preventDefault();this.setPages(true);const q=this.r('q');if(q)q.focus();return}
   }
   if(e.key==='Escape'){
    if(!this.r('vault').hidden){this.closeVault();return}
    if(this.st.rich){this.closeRich(true);return}
    if(this.st.comp){this.closeComposer();return}
    if(this.st.symFor){this.symDone();return}
    if(root.querySelector('.menu.open')){this.closeMenus();return}
    if(this.touchy){
     if(this.mode()==='edit'){this.exitEdit();return}
     if(this.st.review){this.setReview(false);return}
     if(this.st.pagesOpen){this.setPages(false)}
     return;
    }
    const a=document.activeElement;if(a&&(/^(INPUT|TEXTAREA)$/.test(a.tagName)||a.isContentEditable)){a.blur();return}
    if(this.st.review)this.setReview(false);
    return;
   }
   const a=document.activeElement,typing=a&&(a.isContentEditable||/^(INPUT|TEXTAREA)$/.test(a.tagName));
   if(this.k==='web'&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    if(/^r$/i.test(e.key)){e.preventDefault();this.setReview(!this.st.review)}
    else if(this.st.review&&e.key===']')this.step(1);
    else if(this.st.review&&e.key==='[')this.step(-1);
   }
  });
  root.addEventListener('focusin',e=>{
   const t=e.target;
   if(this.touchy){
    if(t.matches('.r-q')&&this.mode()==='read')this.setMode('search');
    if(t.matches('.r-nbname,.r-nbshort'))this.setMode('namekb');
    if(t.matches('td,th,figcaption'))this.enterEditKeepFocus();
   }
  });
  root.addEventListener('focusout',e=>{
   const t=e.target;
   setTimeout(()=>{
    if(!this.wrap)return;
    if(t.matches&&t.matches('.body,.title,td,th,figcaption')){
     this.saveNote();
     if(this.st.stale&&!this.st.comp&&!this.st.rich&&!(this.touchy&&this.mode()!=='read')){this.st.stale=false;this.loadNote(true)}
    }
    if(this.touchy&&(t.matches('.r-q,.r-nbname,.r-nbshort'))){
     const a=document.activeElement;
     if(!(a&&this.root.contains(a)&&a.matches('input,textarea,[contenteditable=true]'))&&['search','namekb'].includes(this.mode()))this.setMode('read');
    }
   },80);
  });
  this.r('scroll').addEventListener('scroll',()=>{if(this.touchy){this.fadeTop();if(this.wrap.dataset.sel==='1')this.positionSel()}else{this.closeMenus();if(this.st.comp)this.closeComposer()}});
  root.addEventListener('click',e=>{
   if(this.k==='phone'){
    if(this.suppressClick&&Date.now()<this.suppressClick)return;
    const t=e.target;if(this.mode()!=='read'||this.st.review||this.st.pagesOpen)return;
    if(!t.closest('.doc')||t.closest('a,button,input,.chip,.thr,.meta,.cfb,.math,.mathb,.dgm,figure,.tw,.lbar'))return;
    const tk=t.closest('p.task');if(tk&&t===tk&&e.offsetX<30)return;
    const s=getSelection();if(s&&!s.isCollapsed)return;
    this.setFs(this.wrap.dataset.fs!=='1');return;
   }
   if(!this.touchy)return;
   if(this.suppressClick&&Date.now()<this.suppressClick)return;
   const t=e.target;
   if(this.mode()!=='read'||this.st.review||this.st.pagesOpen)return;
   if(!t.closest('.doc')||t.closest('a,button,input,.chip,.thr,.meta,.cfb,.math,.mathb,.dgm,figure,.tw'))return;
   const s=getSelection();if(s&&!s.isCollapsed)return;
   let rg=null;
   if(document.caretRangeFromPoint)rg=document.caretRangeFromPoint(e.clientX,e.clientY);
   else if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(e.clientX,e.clientY);if(p){rg=document.createRange();rg.setStart(p.offsetNode,p.offset);rg.collapse(true)}}
   if(rg&&!(this.body().contains(rg.startContainer)||this.titleEl().contains(rg.startContainer)))rg=null;
   this.enterEdit(rg);
  });
 }
 onClick(e){
  const t=e.target,st=this.st;
  const k=t.closest('.k,.hidekb');if(k){this.key(k.dataset.k);return}
  const chip=t.closest('.chip');if(chip){e.preventDefault();const id=chip.dataset.c;if(st.expandAll){st.expandAll=false;st.openThr=new Set(this.threads().map(x=>x.dataset.c))}st.openThr.has(id)?st.openThr.delete(id):st.openThr.add(id);this.paint();return}
  const act=t.closest('[data-act]');if(act&&act.closest('.thr')){const th=act.closest('.thr');if(act.dataset.act==='fold'){st.openThr.delete(th.dataset.c);st.expandAll=false;this.paint()}else this.resolve(th.dataset.c);return}
  const task=t.closest('p.task');if(task&&t===task&&e.offsetX<30){task.dataset.done=task.dataset.done==='1'?'0':'1';haptic(task.dataset.done==='1'?'confirm':'tick');this.saveNote();return}
  const th=t.closest('[data-theme]');if(th&&th.closest('.r-gearm')){this.setThemePref(th.dataset.theme);return}
  const ig=t.closest('.r-gearm [data-ig]');if(ig){st.ig=ig.dataset.ig;this.applySettings();bus.emit('prefs',this);return}
  const isp=t.closest('.r-gearm [data-isp]');if(isp){st.isp=isp.dataset.isp;this.applySettings();bus.emit('prefs',this);return}
  const sty=t.closest('[data-blk]');if(sty){this.block(sty.dataset.blk);this.closeMenus();return}
  const ins=t.closest('[data-ins]');if(ins){this.doInsert(ins.dataset.ins);return}
  const cmd=t.closest('[data-cmd]');if(cmd&&cmd.closest('.r-tl')){this.toolCmd(cmd.dataset.cmd);return}
  const a=t.closest('[data-a]');if(!a)return;
  const id=a.dataset.id;
  switch(a.dataset.a){
   case 'tab':{
    if(id===st.nb){this.setPages(!st.pagesOpen);return}
    this.saveNote();st.nb=id;const ns=this.notesOf(id);st.note=ns[0]?ns[0].id:null;st.q='';
    if(st.review)this.setReview(false);
    this.renderRail();this.renderPages();this.setPages(true);this.loadNote();return}
   case 'pg':return this.openNote(id);
   case 'idx':e.stopPropagation();e.preventDefault();return this.toggleIdx(id);
   case 'vault':return this.openVault();
   case 'vault-close':return this.closeVault();
   case 'vtab':st.vtab=a.dataset.v;return this.renderVault();
   case 'restore':return this.setState(a.dataset.k,id,undefined);
   case 'purge':return this.arm(a,'Tap again to delete forever',()=>this.purge(a.dataset.k,id));
   case 'empty-trash':return this.arm(a,'Tap again: delete everything in Trash',()=>this.emptyTrash());
   case 'rowmenu':e.stopPropagation();e.preventDefault();return this.openRowMenu(id,a);
   case 'row-pin':this.closeMenus();return this.togglePin(id);
   case 'note-pin':this.closeMenus();return this.togglePin(st.note);
   case 'row-arch':return this.noteAct(id,'archived');
   case 'row-trash':return this.noteAct(id,'trashed');
   case 'notemenu':{const m=this.r('notem'),was=m.classList.contains('open');{const pi=m.querySelector('.r-npin'),cn=this.note();if(pi)pi.textContent=cn&&cn.pin?'Unpin':'Pin to top'}this.closeMenus();if(!was)this.toggleMenu(m,a,'left');return}
   case 'note-arch':return this.noteAct(st.note,'archived');
   case 'note-trash':return this.noteAct(st.note,'trashed');
   case 'nb-arch':return this.nbAct('archived');
   case 'nb-trash':return this.nbAct('trashed');
   case 'set-color':return this.setColor(+a.dataset.i);
   case 'qclr':{st.q='';const q=this.r('q');if(q){q.value='';q.focus()}this.r('plist').innerHTML=this.pageList();this.r('qclr').hidden=true;const qk=this.r('qk');if(qk)qk.hidden=false;return}
   case 'goto':return this.openNote(id,a.dataset.b);
   case 'new':return this.newNote();
   case 'html-code':this.closeMenus&&this.closeMenus();return this.openHtmlCode();
   case 'open-html':this.closeMenus&&this.closeMenus();return this.openHtmlFile();
   case 'new-nb':return this.newNb();
   case 'nb-edit':return this.openSym(st.nb);
   case 'set-sym':return this.setSym(id);
   case 'sym-done':return this.symDone();
   case 'gear':{const m=this.r('gearm'),was=m.classList.contains('open');this.closeMenus();if(!was){if(this.k==='web'){m.style.left='78px';m.style.top='auto';m.style.bottom='12px';m.classList.add('open')}else{m.style.left='64px';m.style.right='auto';m.style.top='auto';m.style.bottom='16px';m.classList.add('open')}this.fitMenu(m)}return}
   case 'more':{const m=this.r('morem'),was=m.classList.contains('open');{const pi=m.querySelector('.r-npin2 .pv'),cn=this.note();if(pi)pi.textContent=cn&&cn.pin?'Unpin this note':'Pin this note to top'}this.closeMenus();if(!was){m.style.left='auto';m.style.right='12px';m.style.top='64px';m.style.bottom='auto';m.classList.add('open');this.fitMenu(m)}return}
   case 'sty':return this.toggleMenu(this.r('stym'),a);
   case 'ins':return this.toggleMenu(this.r('insm'),a);
   case 'crumb':{this.st.q='';this.closeMenus();const sc=this.r('plist');if(this.k==='web'){this.renderPages();if(sc)sc.scrollTop=0;const on=this.root.querySelector('.rail .on,.rail [aria-current]');if(on&&on.scrollIntoView)on.scrollIntoView({block:'nearest'})}else this.setPages(true);return}
   case 'sync':if(!this.dev.gh)return openSettings();haptic('tap');return runSync(this.dev,true).then(r=>{haptic(this.dev.status==='offline'?'reject':'confirm');return r});
   case 'export':this.closeMenus();return openExport();
   case 'settings':this.closeMenus();return openSettings();
   case 'review':return this.setReview(!st.review);
   case 'rv-prev':return this.step(-1);
   case 'rv-next':return this.step(1);
   case 'rv-all':{st.expandAll=!st.expandAll;if(!st.expandAll){const ths=this.threads();st.openThr=new Set(ths.length?[ths[st.rvIndex].dataset.c]:[])}this.paint();return}
   case 'rv-done':return this.setReview(false);
   case 'comment':return this.openComposer();
   case 'comp-add':haptic('confirm');return this.addComment(this.r('ctext').value);
   case 'comp-cancel':return this.closeComposer();
   case 'sel-hl':return this.toggleHighlight();
   case 'edit':return this.editHere();
   case 'undo':return this.histGo(-1);
   case 'redo':return this.histGo(1);
   case 'sel-copy':{try{document.execCommand('copy')}catch(err){}getSelection().removeAllRanges();this.wrap.dataset.sel='0';this.hideSel();return}
   case 'scrim':return this.setPages(false);
   case 'back':{
    const m=this.mode();if(this.wrap.dataset.fs==='1')this.setFs(false);
    if(!this.r('vault').hidden)return this.closeVault();
    if(st.rich)return this.closeRich(true);
    if(st.symFor)return this.symDone();
    if(m==='compose')return this.closeComposer();
    if(m==='edit')return this.exitEdit();
    if(st.review)return this.setReview(false);
    return this.setPages(!st.pagesOpen)}
   case 'cf-dismiss':{this.body().querySelectorAll('[data-cf]').forEach(x=>x.removeAttribute('data-cf'));this.saveNote();this.r('cfb').hidden=true;return}
  }
 }
}
