'use strict';
/* The editor shared by web, phone and Boox: native contenteditable on semantic HTML, mapped to and from the note's blocks. */
const ICON_ALIAS={back:'cl',chev:'cr',down:'cd',refresh:'sync',pen:'edit'};
/* phone only: system haptics through the app's own Android bridge (follows the phone's touch-feedback setting) */
function haptic(t){try{if(typeof APP==='undefined'||!APP||APP.k!=='phone')return;const n=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.NotesNative;if(n)n.haptic({type:t||'tick'}).catch(()=>{})}catch(e){}}
const ICON=(n,c)=>`<svg class="i ${c||''}"><use href="#i-${ICON_ALIAS[n]||n}"/></svg>`;
const BLOCK_SEL='p,li,h1,h2,h3,blockquote,pre';
const elOf=n=>n&&(n.nodeType===1?n:n.parentElement);
function unwrap(el){while(el.firstChild)el.parentNode.insertBefore(el.firstChild,el);el.remove()}
function wrapIn(rg,tag,props){
  const blk=n=>{const e=elOf(n);return e&&e.closest(BLOCK_SEL)};
  const b1=blk(rg.startContainer),b2=blk(rg.endContainer);
  rg=rg.cloneRange();
  if(b1&&b1!==b2)rg.setEnd(b1,b1.childNodes.length);
  if(rg.collapsed)return null;
  const el=document.createElement(tag);Object.assign(el,props);
  el.appendChild(rg.extractContents());rg.insertNode(el);
  return el;
}
function caretAt(node,off){const s=getSelection(),r=document.createRange();r.setStart(node,off);r.collapse(true);s.removeAllRanges();s.addRange(r)}
function caretStart(el){const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement&&n.parentElement.closest('[data-ui],[contenteditable=false]')!==null&&el.contains(n.parentElement.closest('[data-ui],[contenteditable=false]'))?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});const t=w.nextNode();t?caretAt(t,0):caretAt(el,0)}
function caretEnd(el){const r=document.createRange();r.selectNodeContents(el);const ui=el.lastElementChild;if(ui&&ui.dataset&&ui.dataset.ui!==undefined)r.setEndBefore(ui);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}
const zwEmpty=el=>!el.textContent.replace(/[\u200B\u2060]/g,'').trim()&&!el.querySelector('img,.math,figure');
const UNDO_SVG='<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
const REDO_SVG='<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>';
const COPYSVG='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="11" height="12" rx="1.5"/><path d="M5 16V5.5A1.5 1.5 0 0 1 6.5 4H15"/></svg>';
const KB_STYLES=[...LIST_STYLES];
const mmCache=new Map();let mmReady=null,mmId=0;

/* clean a pasted/scaled image into a small, hashed attachment */
async function processImage(file){
  const url=URL.createObjectURL(file);
  const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url});
  const MAX=1600,k=Math.min(1,MAX/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.round(img.naturalWidth*k),h=Math.round(img.naturalHeight*k);
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';
  const png=/png|gif|webp/.test(file.type)||!file.type;
  if(!png)x.fillRect(0,0,w,h);
  x.drawImage(img,0,0,w,h);URL.revokeObjectURL(url);
  const mime=png?'image/png':'image/jpeg',data=c.toDataURL(mime,.85),ext=png?'png':'jpg';
  let hash;
  try{const buf=new TextEncoder().encode(data),d=await crypto.subtle.digest('SHA-256',buf);hash=[...new Uint8Array(d)].slice(0,12).map(b=>b.toString(16).padStart(2,'0')).join('')}
  catch(e){let a=5381;for(let i=0;i<data.length;i++)a=((a<<5)+a+data.charCodeAt(i))|0;hash='h'+(a>>>0).toString(16)+data.length.toString(16)}
  return {hash,mime,data,ext,w,h};
}


/* ---------- MATLAB-style code colouring (CSS Highlight API: no DOM changes, typing and copying are untouched) ---------- */
const MAT_KW=new Set('break case catch classdef continue else elseif end for function global if otherwise parfor persistent return spmd switch try while enumeration events methods properties'.split(' '));
function matTokens(src){
  const out=[],n=src.length;let i=0,depth=0;
  while(i<n){
    const c=src[i];
    if(c==='%'||(c==='.'&&src.startsWith('...',i))){let j=src.indexOf('\n',i);if(j<0)j=n;out.push(['cmt',i,j]);i=j;continue}
    if(c==='!'&&/^[ \t]*$/.test(src.slice(src.lastIndexOf('\n',i-1)+1,i))){let j=src.indexOf('\n',i);if(j<0)j=n;out.push(['sys',i,j]);i=j;continue}
    if(c==='"'){let j=i+1;while(j<n&&src[j]!=='\n'){if(src[j]==='"'){if(src[j+1]==='"'){j+=2;continue}break}j++}j=Math.min(j+1,n);out.push(['str',i,j]);i=j;continue}
    if(c==="'"){
      const prev=i?src[i-1]:'';
      if(/[A-Za-z0-9_)\]}'.]/.test(prev)){i++;continue}              /* transpose */
      let j=i+1;while(j<n&&src[j]!=='\n'){if(src[j]==="'"){if(src[j+1]==="'"){j+=2;continue}break}j++}
      j=Math.min(j+1,n);out.push(['str',i,j]);i=j;continue;
    }
    if('([{'.includes(c)){depth++;i++;continue}
    if(')]}'.includes(c)){depth=Math.max(0,depth-1);i++;continue}
    if(/[A-Za-z_]/.test(c)){
      let j=i+1;while(j<n&&/\w/.test(src[j]))j++;
      const w=src.slice(i,j);
      if(MAT_KW.has(w)&&src[i-1]!=='.'&&!(w==='end'&&depth>0))out.push(['kw',i,j]);
      i=j;continue;
    }
    i++;
  }
  return out;
}
/* the other languages: one scanner, told what comments, strings and keywords look like. A block with no language uses MATLAB. */
const W=s=>new Set(s.split(' '));
const C_LIKE={line:['//'],block:[['/*','*/']],q:'"\''};
const JS_KW='async await break case catch class const continue debugger default delete do else export extends false finally for from function get if import in instanceof let new null of return set static super switch this throw true try typeof undefined var void while with yield';
const LANGS={
  python:{line:['#'],triple:true,q:'"\'',pre:/[rbfu]{1,2}(?=["'])/iy,sys:/@[\w.]+/y,kw:W('and as assert async await break case class continue def del elif else except False finally for from global if import in is lambda match None nonlocal not or pass raise return True try while with yield')},
  javascript:{...C_LIKE,q:'"\'`',multi:'`',kw:W(JS_KW)},
  typescript:{...C_LIKE,q:'"\'`',multi:'`',sys:/@\w+/y,kw:W(JS_KW+' abstract any as boolean declare enum implements interface keyof namespace never number private protected public readonly string type unknown')},
  c:{...C_LIKE,hash:true,kw:W('auto bool break case char const continue default do double else enum extern false float for goto if inline int long NULL register return short signed sizeof static struct switch true typedef union unsigned void volatile while')},
  cpp:{...C_LIKE,hash:true,kw:W('alignas auto bool break case catch char class const constexpr const_cast continue decltype default delete do double dynamic_cast else enum explicit extern false final float for friend goto if inline int long mutable namespace new noexcept nullptr operator override private protected public register reinterpret_cast return short signed sizeof static static_cast struct switch template this throw true try typedef typename union unsigned using virtual void volatile while')},
  csharp:{...C_LIKE,hash:true,kw:W('abstract as async await base bool break byte case catch char class const continue decimal default delegate do double else enum event false finally float for foreach get if in int interface internal is lock long namespace new null object out override params private protected public readonly ref return sealed set short static string struct switch this throw true try typeof using var virtual void while yield')},
  java:{...C_LIKE,sys:/@\w+/y,kw:W('abstract assert boolean break byte case catch char class const continue default do double else enum extends false final finally float for if implements import instanceof int interface long native new null package private protected public record return short static super switch synchronized this throw throws transient true try var void volatile while')},
  kotlin:{...C_LIKE,triple:true,sys:/@\w+/y,kw:W('as break by class companion constructor continue data do else enum false final finally for fun if import in init interface internal is lateinit null object open override package private protected public return sealed super suspend this throw true try typealias val var when while')},
  swift:{...C_LIKE,q:'"',triple:true,sys:/[@#]\w+/y,kw:W('as associatedtype async await break case catch class continue default defer deinit do else enum extension fallthrough false fileprivate for func guard if import in init inout internal is let nil open operator override private protocol public repeat return self Self static struct subscript super switch throw throws true try var where while')},
  go:{...C_LIKE,q:'"\'`',multi:'`',kw:W('break case chan const continue default defer else fallthrough false for func go goto if import interface iota map nil package range return select struct switch true type var')},
  rust:{...C_LIKE,q:'"',ch:true,sys:/#!?\[[^\]\n]*\]|\w+!(?=[\s([{])/y,kw:W('as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while')},
  php:{line:['//','#'],block:[['/*','*/']],q:'"\'',sys:/<\?(?:php|=)?|\?>/y,kw:W('abstract and array as break case catch class clone const continue declare default do echo else elseif extends false final finally fn for foreach function global if implements include include_once interface isset match namespace new null or private protected public require require_once return static switch this throw trait true try unset use var while')},
  ruby:{line:['#'],q:'"\'`',sys:/:[A-Za-z_]\w*/y,kw:W('alias and begin break case class def defined? do else elsif end ensure false for if in module next nil not or redo rescue retry return self super then true undef unless until when while yield')},
  bash:{line:['#'],wordCmt:true,q:'"\'`',multi:'"\'',sys:/\$(?:\{[^}\n]*\}|\w+|[@#?*!$-])/y,kw:W('break case continue do done elif else esac exit export fi for function if in local readonly return select set shift source then trap unset until while')},
  powershell:{line:['#'],block:[['<#','#>']],q:'"\'',esc:'`',ci:true,sys:/\$(?:\{[^}\n]*\}|[\w:]+)/y,word:/[A-Za-z_][\w-]*/y,kw:W('begin break catch class continue data do dynamicparam else elseif end exit filter finally for foreach from function if in param process return switch throw trap try until using while')},
  sql:{line:['--'],block:[['/*','*/']],q:'"\'',esc:'',ci:true,kw:W('add all alter and as asc avg begin between by case cast check column commit constraint count create cross database default delete desc distinct drop else end exists foreign from full group having if in index inner insert into is join key left like limit max min not null offset on or order outer primary references right rollback select set sum table then transaction union unique update values view when where with')},
  r:{line:['#'],q:'"\'`',word:/[A-Za-z.][\w.]*/y,kw:W('break else FALSE for function if in Inf NA NaN next NULL repeat return TRUE while library require')},
  lua:{block:[['--[[',']]']],line:['--'],q:'"\'',kw:W('and break do else elseif end false for function goto if in local nil not or repeat return then true until while')},
  css:{block:[['/*','*/']],q:'"\'',word:/[-A-Za-z_][\w-]*/y,sys:/[@!][\w-]+|#[0-9a-fA-F]{3,8}\b/y,isKw:(w,s,j)=>/^\s*:[^:{}]*(?:;|\}|\n|$)/.test(s.slice(j,j+400))},
  json:{line:['//'],q:'"',kw:W('true false null'),key:true},
  yaml:{line:['#'],wordCmt:true,q:'"\'',word:/[A-Za-z_][\w.-]*/y,isKw:(w,s,j)=>/^:(?:\s|$)/.test(s.slice(j,j+2))||/^(?:true|false|null|yes|no)$/i.test(w)},
  toml:{line:['#'],q:'"\'',triple:true,sys:/\[\[?[\w."' -]+\]\]?(?=\s*(?:#|\n|$))/y,word:/[A-Za-z_][\w.-]*/y,isKw:(w,s,j)=>/^[ \t]*=/.test(s.slice(j,j+20))||w==='true'||w==='false'}
};
const LANG_ALIAS={py:'python',python3:'python',js:'javascript',jsx:'javascript',mjs:'javascript',node:'javascript',ts:'typescript',tsx:'typescript',h:'c','c++':'cpp',cc:'cpp',cxx:'cpp',hpp:'cpp',arduino:'cpp',ino:'cpp','c#':'csharp',cs:'csharp',kt:'kotlin',golang:'go',rs:'rust',rb:'ruby',sh:'bash',shell:'bash',zsh:'bash',console:'bash',ps1:'powershell',ps:'powershell',pwsh:'powershell',mysql:'sql',postgres:'sql',sqlite:'sql',scss:'css',less:'css',jsonc:'json',yml:'yaml',ini:'toml'};
const NUM=/(?:0[xX][\da-fA-F_]+|0[bB][01_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)\w*/y;
function codeTokens(s,L){
  const out=[],n=s.length;let i=0;
  const at=re=>{re.lastIndex=i;const m=re.exec(s);return m&&m[0]?m[0]:null};
  const word=L.word||/[A-Za-z_$][\w$]*\??/y;
  scan:while(i<n){
    const c=s[i];
    if(/\s/.test(c)){i++;continue}
    for(const [o,z] of L.block||[])if(s.startsWith(o,i)){let j=s.indexOf(z,i+o.length);j=j<0?n:j+z.length;out.push(['cmt',i,j]);i=j;continue scan}
    if((L.line||[]).some(p=>s.startsWith(p,i))&&!(L.wordCmt&&i&&!/[\s;(]/.test(s[i-1]))){let j=s.indexOf('\n',i);if(j<0)j=n;out.push(['cmt',i,j]);i=j;continue}
    if(L.hash&&c==='#'&&/^[ \t]*$/.test(s.slice(s.lastIndexOf('\n',i-1)+1,i))){const m=at(/#\s*\w+/y);if(m){out.push(['sys',i,i+m.length]);i+=m.length;
      const inc=/include/.test(m)&&at(/[ \t]*<[^>\n]+>/y);if(inc){out.push(['str',i,i+inc.length]);i+=inc.length}continue}}
    let q=i;if(L.pre){const m=at(L.pre);if(m&&!/\w/.test(s[i-1]||''))q=i+m.length}
    if(L.ch&&c==="'"){const m=at(/'(?:\\[^\n]+?|[^\\'\n])'/y);if(m){out.push(['str',i,i+m.length]);i+=m.length}else i++;continue}
    if((L.q||'').includes(s[q])&&s[q]){
      const ch=s[q],t3=L.triple&&s.startsWith(ch.repeat(3),q),end=t3?ch.repeat(3):ch,many=t3||(L.multi||'').includes(ch),esc=L.esc===undefined?'\\':L.esc;
      let j=q+end.length;while(j<n){if(esc&&s[j]===esc){j+=2;continue}if(s.startsWith(end,j)){j+=end.length;break}if(s[j]==='\n'&&!many)break;j++}
      j=Math.min(j,n);out.push([L.key&&/^\s*:/.test(s.slice(j,j+40))?'kw':'str',i,j]);i=j;continue}
    if(L.sys){const m=at(L.sys);if(m){out.push(['sys',i,i+m.length]);i+=m.length;continue}}
    if(/[\d.]/.test(c)){const m=at(NUM);if(m){out.push(['num',i,i+m.length]);i+=m.length;continue}}
    const w=at(word);
    if(w){const j=i+w.length,k=L.ci?w.toLowerCase():w;if(s[i-1]!=='.'&&(L.isKw?L.isKw(w,s,j):L.kw.has(k)))out.push(['kw',i,j]);i=j;continue}
    i++;
  }
  return out;
}
/* HTML and XML: comments, tag names, quoted attribute values */
function tagTokens(s){
  const out=[],re=/<!--[\s\S]*?(?:-->|$)|<!?\/?[A-Za-z][\w:-]*|"[^"\n]*"|'[^'\n]*'|\/?>/g;let m,inTag=false;
  while(m=re.exec(s)){const t=m[0],a=m.index,b=a+t.length;
    if(t.startsWith('<!--'))out.push(['cmt',a,b]);
    else if(t[0]==='<'){out.push(['kw',a,b]);inTag=true}
    else if(t.endsWith('>')){if(inTag)out.push(['kw',a,b]);inTag=false}
    else if(inTag)out.push(['str',a,b]);else re.lastIndex=a+1}
  return out;
}
function texTokens(s){const out=[],r2=/\\[A-Za-z@]+\*?|\\.|%.*|\$[^$\n]*\$/g;let m;while(m=r2.exec(s)){const t=m[0];out.push([t[0]==='%'?'cmt':t[0]==='$'?'str':'kw',m.index,m.index+t.length])}return out}
function tokenizerFor(lang){
  if(!lang||['matlab','m','octave'].includes(lang))return matTokens;
  if(['html','xml','htm','vue','svelte'].includes(lang))return tagTokens;
  if(['tex','latex'].includes(lang))return texTokens;
  const L=LANGS[LANG_ALIAS[lang]||lang];return L?s=>codeTokens(s,L):null;
}
let hlTimer=null;
/* spell check is on for note text, but code, inline code and maths are left alone */
function noSpell(){document.querySelectorAll('.napp .body pre:not([spellcheck]),.napp .body code:not([spellcheck]),.napp .body .math:not([spellcheck]),.napp .body .mathb:not([spellcheck])').forEach(e=>e.spellcheck=false)}
function scheduleCodeHL(){clearTimeout(hlTimer);hlTimer=setTimeout(()=>{noSpell();applyCodeHL();applyCodeLines()},90)}
addEventListener('resize',()=>scheduleCodeHL());
/* measure again whenever a code block changes size or first appears on screen, and once fonts have loaded
   (a block measured before it was laid out would put every number at the top) */
const lnumRO=window.ResizeObserver?new ResizeObserver(()=>scheduleCodeHL()):null;
try{document.fonts&&document.fonts.addEventListener&&document.fonts.addEventListener('loadingdone',()=>scheduleCodeHL());document.fonts&&document.fonts.ready.then(()=>scheduleCodeHL())}catch(e){}
/* small line numbers beside code blocks. Long lines wrap, so each number is placed where its line really starts.
   The numbers are drawn with CSS (data-n), so they are never part of the text, the caret position or a copy. */
function applyCodeLines(){
  document.querySelectorAll('.napp .body pre').forEach(pre=>{
    let g=pre.querySelector(':scope>.lnum');
    if(!pre._lnObs&&lnumRO){lnumRO.observe(pre);pre._lnObs=true}
    if(!g){g=document.createElement('span');g.className='lnum';g.dataset.ui='1';g.contentEditable='false';g.setAttribute('aria-hidden','true');pre.appendChild(g)}
    /* line breaks can be newline characters or <br> elements (typing Enter may add either) */
    const nodes=[],w=document.createTreeWalker(pre,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{acceptNode:n=>{const el=n.nodeType===1?n:n.parentElement;if(el&&el.closest('.cpy,.lnum'))return NodeFilter.FILTER_REJECT;return n.nodeType===3||(n.tagName==='BR'&&n.dataset.ui===undefined)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP}});
    let t,text='';while(t=w.nextNode()){if(t.nodeType===3){nodes.push([t,text.length]);text+=t.data}else text+='\n'}
    const loc=p=>{for(let k=nodes.length-1;k>=0;k--)if(p>=nodes[k][1])return [nodes[k][0],p-nodes[k][1]];return null};
    const starts=[0];for(let i=0;i<text.length;i++)if(text[i]==='\n')starts.push(i+1);
    if(starts.length>1&&starts[starts.length-1]===text.length&&!pre.querySelector('br[data-ui]'))starts.pop();
    const box=pre.getBoundingClientRect();if(!box.height||!pre.getClientRects().length)return;
    const lh=parseFloat(getComputedStyle(pre).lineHeight)||20,pt=parseFloat(getComputedStyle(pre).paddingTop)||0;
    let prev=null;const tops=starts.map(p=>{
      let y=null;
      if(p<text.length){const a=loc(p);if(a&&a[1]<a[0].data.length){const r=new Range();r.setStart(a[0],a[1]);r.setEnd(a[0],a[1]+1);const rs=r.getClientRects();if(rs.length)y=rs[0].top-box.top}}
      if(y==null)y=prev==null?pt:prev+lh;
      prev=y;return y;
    });
    const html=tops.map((y,i)=>'<i data-n="'+(i+1)+'" style="top:'+Math.round(y)+'px;height:'+lh+'px"></i>').join('');
    /* rewrite when the lines moved, or when anything has stripped the positions off the numbers */
    if(g._h!==html||g.childElementCount!==tops.length||[...g.children].some(x=>!x.style.top)){g.innerHTML=html;g._h=html}
  });
}
function applyCodeHL(){
  if(!(window.CSS&&CSS.highlights&&window.Highlight))return;
  const sets={kw:[],str:[],cmt:[],sys:[],num:[]};
  document.querySelectorAll('.napp .body pre').forEach(pre=>{
    const lang=(pre.dataset.lang||'').toLowerCase();
    const tokens=tokenizerFor(lang);if(!tokens)return;
    /* a line break can be a <br>: it counts as a newline, or a comment would colour the next line too */
    const nodes=[],w=document.createTreeWalker(pre,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{acceptNode:n=>{const el=n.nodeType===1?n:n.parentElement;if(el&&el.closest('.cpy,.lnum'))return NodeFilter.FILTER_REJECT;return n.nodeType===3||(n.tagName==='BR'&&n.dataset.ui===undefined)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP}});
    let t,text='';while(t=w.nextNode()){if(t.nodeType===3){nodes.push([t,text.length]);text+=t.data}else text+='\n'}
    if(!text)return;
    const loc=p=>{for(let k=nodes.length-1;k>=0;k--)if(p>=nodes[k][1])return [nodes[k][0],p-nodes[k][1]];return null};
    tokens(text).forEach(([type,s,e])=>{
      const a=loc(s),b=loc(e-1);if(!a||!b)return;
      const r=new Range();r.setStart(a[0],a[1]);r.setEnd(b[0],Math.min(b[1]+1,b[0].data.length));sets[type].push(r);
    });
  });
  for(const k in sets)CSS.highlights.set('mat-'+k,new Highlight(...sets[k]));
}
class EditorBase{
 /* ---------- basics ---------- */
 get S(){return this.dev.store}
 nbs(){return Object.values(this.S.nbs).filter(isLiveNb).sort((a,b)=>a.seq-b.seq)}
 notesOf(id){return Object.values(this.S.notes).filter(n=>n.nb===id&&!n.gone&&!n.state).sort((a,b)=>(b.pin||0)-(a.pin||0)||(a.ord!=null&&b.ord!=null?a.ord-b.ord:(a.ord!=null?-1:b.ord!=null?1:b.mod-a.mod)))}
 note(){return this.st.note?this.S.notes[this.st.note]:null}
 touch(n){n.mod=Date.now();n.dirty=true;this.dev.dirtyAt=Date.now();scheduleAuto(this.dev)}
 touchMeta(n){n.dirty=true;this.dev.dirtyAt=Date.now();scheduleAuto(this.dev)}
 /* pinned notes stay at the top of their notebook; the pin is saved in the note file, so it syncs */
 togglePin(id){const n=this.S.notes[id];if(!n)return;if(this.saveNote&&id===this.domNote)this.saveNote();n.pin=n.pin?0:1;this.touchMeta(n);haptic(n.pin?'confirm':'tick');if(this.renderPages)this.renderPages();if(this.k==='eink')this.render()}
 body(){return this.r('body')}
 titleEl(){return this.r('title')}
 mode(){return this.wrap.dataset.mode||'read'}
 setMode(m){const was=this.wrap.dataset.mode;this.wrap.dataset.mode=m;this.updateBar();if(m==='edit'&&was!=='edit'){haptic('click');if(this.setFs)this.setFs(false,true)}else if(was==='edit'&&m==='read')haptic('tick')}
 layout(){}
 /* keep an open menu inside the app: shift it left or up when it would run past an edge */
 fitMenu(m){
  const host=m.offsetParent||this.wrap;if(!host)return;
  const hr=host.getBoundingClientRect(),k=hr.width/host.offsetWidth||1,pad=8;
  let r=m.getBoundingClientRect();
  if(r.right>hr.right-pad){m.style.left=Math.max(pad,m.offsetLeft-(r.right-(hr.right-pad))/k)+'px';m.style.right='auto'}
  r=m.getBoundingClientRect();
  if(r.left<hr.left+pad){m.style.left=pad+'px';m.style.right='auto'}
  r=m.getBoundingClientRect();
  if(r.bottom>hr.bottom-pad){m.style.top=Math.max(pad,m.offsetTop-(r.bottom-(hr.bottom-pad))/k)+'px';m.style.bottom='auto'}
  r=m.getBoundingClientRect();
  if(r.top<hr.top+pad){m.style.top=pad+'px';m.style.bottom='auto'}
 }
 /* ---------- archive, trash, delete forever (nothing is removed unless you remove it from Trash) ---------- */
 setState(kind,id,state){
  const it=(kind==='nb'?this.S.nbs:this.S.notes)[id];if(!it||it.gone)return;
  if(state)it.state=state;else delete it.state;
  it.stateAt=Date.now();
  if(kind==='note')this.touchMeta(it);else scheduleAuto(this.dev);
  this.afterStructure();
 }
 purge(kind,id){
  if(kind==='nb'){
   const nb=this.S.nbs[id];if(!nb)return;
   Object.values(this.S.notes).filter(n=>n.nb===id&&!n.gone).forEach(n=>this.tomb(n));
   nb.gone=true;nb.name='';scheduleAuto(this.dev);
  }else{const n=this.S.notes[id];if(n)this.tomb(n)}
  this.afterStructure();
 }
 tomb(n){n.gone=true;n.title='';n.blocks=[];n.comments=[];delete n.state;this.touchMeta(n)}
 vaultList(state){
  const nbs=Object.values(this.S.nbs).filter(n=>!n.gone&&n.state===state).sort((a,b)=>(b.stateAt||0)-(a.stateAt||0)).map(n=>({kind:'nb',id:n.id,t:n.name||'Untitled notebook',sub:Object.values(this.S.notes).filter(x=>x.nb===n.id&&!x.gone).length+' notes',nb:n,at:n.stateAt||0}));
  const notes=Object.values(this.S.notes).filter(n=>!n.gone&&n.state===state&&isLiveNb(this.S.nbs[n.nb])).sort((a,b)=>(b.stateAt||0)-(a.stateAt||0)).map(n=>({kind:'note',id:n.id,t:n.title||'Untitled note',sub:(this.S.nbs[n.nb]?nbCode(this.S.nbs[n.nb])+' · ':'')+'moved '+dayLabel(n.stateAt||n.mod).toLowerCase(),nb:this.S.nbs[n.nb],at:n.stateAt||0}));
  return [...nbs,...notes];
 }
 vaultCount(){return this.vaultList('archived').length+this.vaultList('trashed').length}
 emptyTrash(){this.vaultList('trashed').forEach(i=>this.purge(i.kind,i.id))}
 toast(msg,undo){
  let t=this.r('toast');if(!t){t=document.createElement('div');t.className='toast r-toast';t.setAttribute('role','status');this.wrap.appendChild(t)}
  t.innerHTML=`<span>${esc(msg)}</span>${undo?'<button type="button" class="tun">Undo</button>':''}`;t.classList.add('on');
  const b=t.querySelector('.tun');if(b)b.onclick=()=>{t.classList.remove('on');undo()};
  clearTimeout(this._tt);this._tt=setTimeout(()=>t.classList.remove('on'),7000);
 }
 afterStructure(){} /* ---------- note <-> DOM ---------- */
 renderNote(n){
  this.domNote=n.id;
  this.titleEl().textContent=n.title;
  const was=this.wrap.dataset.kind==='html',isH=n.kind==='html';this.wrap.dataset.kind=isH?'html':'';
  if(isH){this.body().contentEditable='false';this.renderHtmlPage(n);this._drawnId=n.id;this._drawnFile=noteToFile(n);this._drawnKey=noteKey(n);this._drawnDom=null;return}
  if(was)this.body().contentEditable=(this.k==='web'||(this.mode&&this.mode()==='edit'))?'true':'false';
  this.body().innerHTML=blocksToHtml(n,this.S.files);
  this.decorate();this.renderRich();
  this.markDrawn(n);
  if(!this._histBusy)this.histOpen(n);
 }
 /* the screen remembers which version of the note it shows. Saving compares against that, so a screen that
    fell behind a sync can never be written over the newer version: only what was actually changed on this
    screen is saved, merged into the newer version. */
 markDrawn(n){this._drawnId=n.id;this._drawnFile=noteToFile(n);this._drawnKey=noteKey(n);this._drawnDom=this.body()?this.domFile():null}
 normalize(body){
  const s=getSelection();
  const keep=(fn)=>{const an=s.anchorNode,ao=s.anchorOffset,had=s.rangeCount&&body.contains(an);fn();if(had&&an.isConnected)caretAt(an,Math.min(ao,an.nodeType===3?an.data.length:an.childNodes.length))};
  keep(()=>{
   /* browsers copy computed styles into new lines (font, styled spans); notes are plain markdown, so drop them */
   body.querySelectorAll('font').forEach(unwrap);
   /* never inside rendered math or diagrams: KaTeX builds fractions and scripts from plain spans */
   body.querySelectorAll('span').forEach(sp=>{if(!sp.className&&!sp.dataset.c&&!sp.dataset.tex&&!sp.closest('.math,.mathb,.dgm,.katex,[data-ui]'))unwrap(sp)});
   body.querySelectorAll('p[style],li[style],h1[style],h2[style],h3[style],blockquote[style],pre[style],b[style],i[style],strong[style],em[style]').forEach(x=>{if(!x.closest('[data-ui]'))x.removeAttribute('style')});   /* the app's own parts keep theirs: code line numbers are placed with it */
   [...body.querySelectorAll('ul>ul,ul>ol,ol>ul,ol>ol')].forEach(l=>{const p=l.previousElementSibling;if(p&&p.tagName==='LI')p.appendChild(l);else{const li=document.createElement('li');l.before(li);li.appendChild(l)}});
   [...body.children].forEach(el=>{
    if(el.tagName==='P'&&el.querySelector('ul,ol,h1,h2,h3,blockquote,pre,p,div,figure'))unwrap(el);
   });
   [...body.children].forEach(d=>{
    if(d.tagName==='DIV'&&!d.className&&d.dataset.ui===undefined){const p=document.createElement('p');[...d.attributes].forEach(a=>p.setAttribute(a.name,a.value));while(d.firstChild)p.appendChild(d.firstChild);d.replaceWith(p)}
   });
   /* images are always top-level blocks of their own: nothing may sit on the same line */
   [...body.querySelectorAll('figure.img')].forEach(f=>{
    if(f.parentElement!==body){const top=this.topBlock(f);if(top&&top!==f)top.after(f)}
    const stray=[...f.childNodes].filter(n=>!(n.nodeType===1&&(n.tagName==='IMG'||n.tagName==='FIGCAPTION'||n.dataset.ui!==undefined))&&(n.nodeType===1||n.data.trim()));
    if(stray.length){const p=document.createElement('p');stray.forEach(n=>p.appendChild(n));f.after(p)}
   });
   [...body.querySelectorAll('ul,ol')].forEach(l=>{if(!l.children.length)l.remove()});
   [...body.children].forEach(el=>{
    if(el.tagName==='PRE'&&el.nextElementSibling&&el.nextElementSibling.tagName==='PRE'&&(el.dataset.lang||'')===(el.nextElementSibling.dataset.lang||'')&&(!el.nextElementSibling.dataset.id||el.nextElementSibling.dataset.id===el.dataset.id)){
     const n=el.nextElementSibling;$$('.cpy,.lnum',el).forEach(x=>x.remove());$$('.cpy,.lnum',n).forEach(x=>x.remove());
     el.appendChild(document.createTextNode('\n'+n.textContent));n.remove();
    }
   });
  });
 }
 saveNote(){
  const n=this.S.notes[this.domNote],body=this.body();if(!n||!body||this.r('doc').hidden)return;
  if(n.kind==='html'){const t=this.titleEl().textContent.replace(/\n/g,' ');if(t!==n.title){n.title=t;this.touch(n);this.afterSave(n)}return}
  this.normalize(body);
  const blocks=htmlToBlocks(body),title=this.titleEl().textContent.replace(/\n/g,' ');
  const comments=n.comments.filter(c=>blocks.some(b=>(b.x||'').includes('<!--'+c.id+'-->')||(b.rows&&b.rows.some(r=>r.c.some(t=>t.includes('<!--'+c.id+'-->'))))));
  const sig=a=>JSON.stringify(a.map(b=>[b.id,sigB(b),b.cf||'']));
  const drawn=this._drawnId===n.id&&this._drawnFile!=null;
  const screenChanged=!drawn||this.domFile()!==this._drawnDom;
  const modelMoved=drawn&&noteKey(n)!==this._drawnKey;
  if(modelMoved){
   this.st.stale=false;
   /* nothing changed on this screen: it is only behind, so show the newer version and save nothing */
   if(!screenChanged){const k=this.caretOff();this.refreshDom();if(k!=null)this.caretTo(k);return}
   /* changed here and elsewhere: keep both. Base is the version this screen was drawn from. */
   const localT=noteToFile(Object.assign({},n,{blocks,title,comments})),remoteT=noteToFile(n);
   const m=mergeFile(this._drawnFile,localT,remoteT,'this device',true),mn=fileToNote(m.text,n.nb);
   if(m.conflicts)recoverSave({id:n.id,title:n.title||'Untitled note',text:remoteT,why:'The version from your other device, before what you typed here was merged in'});
   if(m.text!==remoteT){n.blocks=mn.blocks;n.title=mn.title;n.comments=mn.comments;this.touch(n);this.afterSave(n)}
   const k=this.caretOff();this.refreshDom();if(k!=null)this.caretTo(k);return;
  }
  if(sig(blocks)===sig(n.blocks)&&title===n.title&&comments.length===n.comments.length)return;
  n.blocks=blocks;n.title=title;n.comments=comments;this.touch(n);
  this._drawnFile=noteToFile(n);this._drawnKey=noteKey(n);this._drawnDom=this.domFile();
  this.histPush(n,!!this._typingIn);
  this.afterSave(n);
 }
 /* ---------- undo / redo ----------
    The app tidies the page as you type (markdown shortcuts, images, code blocks), and every such change wipes the
    browser's own undo list. So the app keeps its own: one entry per saved change, with quick typing grouped. */
 caretOff(){const b=this.body(),s=getSelection();if(!b||!s.rangeCount||!b.contains(s.anchorNode))return null;const r=document.createRange();r.selectNodeContents(b);try{r.setEnd(s.anchorNode,s.anchorOffset)}catch(e){return null}return r.toString().length}
 caretTo(off){
  const b=this.body();if(!b)return;
  if(this.k!=='phone'||this.mode()==='edit'){try{b.focus({preventScroll:true})}catch(e){}}
  if(off==null)return;
  const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);let t,left=off,last=null;
  while(t=w.nextNode()){if(t.parentElement&&t.parentElement.closest('[data-ui],.katex,.dgm'))continue;last=t;if(left<=t.data.length){caretAt(t,left);this.caretShow(t);return}left-=t.data.length}
  if(last){caretAt(last,last.data.length);this.caretShow(last)}
 }
 caretShow(t){const el=t.parentElement;if(el&&el.scrollIntoView){const r=el.getBoundingClientRect();if(r.top<60||r.bottom>innerHeight-60)el.scrollIntoView({block:'center'})}}
 histSnap(n){return {b:JSON.stringify(n.blocks),t:n.title,c:JSON.stringify(n.comments),k:this.caretOff()}}
 histSame(a,b){return a.b===b.b&&a.t===b.t&&a.c===b.c}
 histPush(n,typing){
  const h=this._hist;
  if(!h||h.id!==n.id){this._hist={id:n.id,list:[this.histSnap(n)],i:0};this.histPaint();return}
  const s=this.histSnap(n),cur=h.list[h.i];
  if(this.histSame(cur,s)){cur.k=s.k;return}
  h.list.length=h.i+1;
  const now=Date.now();
  /* typing is grouped: a pause of over a second, a space, Enter or any other kind of change starts a new step */
  if(typing&&h.typing&&now-h.at<1000&&now-h.start<4000&&h.i>0)h.list[h.i]=s;
  else{h.list.push(s);h.i++;h.start=now;if(h.list.length>300){h.list.shift();h.i--}}
  h.typing=typing;h.at=now;this.histPaint();
 }
 /* opening a note, or a sync changing the open note, starts a fresh list: undo never brings back an older synced version */
 histOpen(n){
  const h=this._hist;
  if(h&&h.id===n.id&&this.histSame(h.list[h.i],this.histSnap(n)))return;
  this._hist={id:n.id,list:[this.histSnap(n)],i:0};this.histPaint();
 }
 histGo(d){
  haptic('tick');
  {const hn=this.note();if(hn&&hn.kind==='html')return false}
  const n=this.note();if(!n||n.id!==this.domNote)return false;
  this._typingIn=false;this.saveNote();
  const h=this._hist;if(!h||h.id!==n.id)return false;
  const j=h.i+d;if(j<0||j>=h.list.length)return false;
  /* undo puts the cursor where the undone change was made; redo where the redone change ended */
  const s=h.list[j],k=d<0?h.list[h.i].k:s.k;h.i=j;h.typing=false;
  n.blocks=JSON.parse(s.b);n.title=s.t;n.comments=JSON.parse(s.c);this.touch(n);
  this._histBusy=true;try{this.renderNote(n)}finally{this._histBusy=false}
  this.layout();this.caretTo(k);this.afterSave(n);
  if(this.onSel)try{this.onSel()}catch(e){}
  this.histPaint();return true;
 }
 histPaint(){
  const h=this._hist;if(!this.root)return;
  this.root.querySelectorAll('[data-a=undo]').forEach(b=>b.disabled=!h||h.i<=0);
  this.root.querySelectorAll('[data-a=redo]').forEach(b=>b.disabled=!h||h.i>=h.list.length-1);
 }
 refreshDom(){if(this.k==='eink'){this.domNote=null;this.render()}else this.loadNote(true)}
 /* called right before every sync: put what is on screen into the note, and remember that state as the base */
 flushForSync(){
  this._syncFlushAt=Date.now();
  try{this.saveNote()}catch(e){}
 }
 /* what the screen shows, written the same way every time (so 'did anything change on screen?' compares like with like) */
 domFile(){const b=this.body();return JSON.stringify([this.titleEl().textContent.replace(/\n/g,' '),htmlToBlocks(b).map(x=>[sigB(x),x.cf||''])])}
 afterSave(n){}
 /* the screen is behind a sync because typing was going on: bring it up to date once typing pauses */
 staleWatch(){clearTimeout(this._staleT);this._staleT=setTimeout(()=>{if(!this.st.stale)return;if(Date.now()-(this.dev.lastEdit||0)<2500||this.st.comp||['compose','rich'].includes(this.mode()))return this.staleWatch();const k=this.caretOff();this.saveNote();if(!this.st.stale&&k!=null)this.caretTo(k)},1500)}
 /* ---------- rich blocks: math, diagrams, code ---------- */
 renderRich(scope){
  scope=scope||this.body();if(!scope)return;
  if(!window.katex&&!libDone.katex&&$$('.math,.mathb',scope).length)loadLib('katex').then(()=>{if(scope.isConnected)this.renderRich(scope)});
  $$('.math,.mathb',scope).forEach(el=>{
   const tex=el.dataset.tex||'';
   if(window.katex){try{katex.render(tex||'\\square',el,{throwOnError:true,displayMode:el.classList.contains('mathb'),output:'html'});el.classList.remove('err')}catch(e){el.textContent=(el.classList.contains('mathb')?'$$ ':'$')+tex+(el.classList.contains('mathb')?' $$':'$');el.classList.add('err');el.title=String(e.message).slice(0,120)}}
   if(el.classList.contains('mathb')&&!tex.trim())el.classList.add('empty-r');else el.classList.remove('empty-r');
  });
  $$('.dgm',scope).forEach(el=>this.renderDiagram(el));
  $$('figure.img',scope).forEach(f=>this.addExpand(f));
  scheduleCodeHL();
  $$('pre',scope).forEach(pre=>{
   if(!pre.querySelector('.cpy')){const b=document.createElement('button');b.className='cpy';b.dataset.ui='1';b.contentEditable='false';b.type='button';b.setAttribute('aria-label','Copy code');b.innerHTML=COPYSVG+'<span>Copy</span>';pre.appendChild(b)}
  });
 }
 themeKey(){const t=this.root.dataset.theme;return this.k==='eink'?'eink':(t==='light'?'light':'dark')}
 mmInit(){
  if(!window.mermaid)return null;
  const T=this.themeKey(),V={
   dark:{background:'transparent',primaryColor:'#1b212c',primaryTextColor:'#e7ebf3',primaryBorderColor:'#45c8b6',lineColor:'#8b94a6',secondaryColor:'#141820',tertiaryColor:'#0e1116',textColor:'#e7ebf3',fontSize:'16px'},
   light:{background:'transparent',primaryColor:'#eef3f2',primaryTextColor:'#1b1f27',primaryBorderColor:'#0b7c6e',lineColor:'#566070',secondaryColor:'#f2f0ec',tertiaryColor:'#fff',textColor:'#1b1f27',fontSize:'16px'},
   eink:{background:'#ffffff',primaryColor:'#ffffff',primaryTextColor:'#000000',primaryBorderColor:'#000000',lineColor:'#000000',secondaryColor:'#cccccc',tertiaryColor:'#ffffff',textColor:'#000000',fontSize:'16px'}
  }[T];
  mermaid.initialize({startOnLoad:false,theme:'base',securityLevel:'strict',fontFamily:T==='eink'?'Cambria,Georgia,serif':'IBM Plex Sans,system-ui,sans-serif',themeVariables:V,flowchart:{useMaxWidth:true,htmlLabels:true,padding:10,nodeSpacing:30,rankSpacing:38},sequence:{useMaxWidth:true},er:{useMaxWidth:true},gantt:{useMaxWidth:true}});
  return T;
 }
 renderDiagram(el){
  const src=(el.dataset.src||'').trim();delete el.dataset.td;
  if(el.dataset.lang==='svg'){
   if(!src){el.innerHTML='<div class="dg-empty">Empty SVG image. Tap to paste SVG code.</div>';return}
   const r=svgToImg(src,this.themeKey()==='dark'?'dark':'light');
   if(r.err){el.classList.add('err');el.innerHTML='<pre class="dg-src"></pre><div class="dg-err"></div>';el.querySelector('.dg-src').textContent=src;el.querySelector('.dg-err').textContent='SVG error: '+r.err;return}
   el.classList.remove('err');
   el.innerHTML='<div class="dg-in"><img class="svgimg" alt="" draggable="false"></div>';
   const im=el.querySelector('img');im.src=r.url;im.dataset.w=r.w;im.dataset.h=r.h;im.classList.toggle('own-bg',!!r.own);im.style.width=r.w+'px';
   el.dataset.nat=r.w;this.checkDiagramScale(el);return;
  }
  if(!src){el.innerHTML='<div class="dg-empty">Empty diagram. Tap to write Mermaid.</div>';return}
  if(!window.mermaid&&!libDone.mermaid){el.innerHTML='<div class="dg-empty">Loading diagram…</div>';loadLib('mermaid').then(()=>{if(el.isConnected)this.renderDiagram(el)});return}
  if(!window.mermaid){el.innerHTML='<div class="dg-err">Diagram engine did not load'+(window.__vendorError?' ('+esc(window.__vendorError)+')':'')+'. Open this page in Chrome, Edge or Safari. Source:</div><pre class="dg-src"></pre>';el.querySelector('.dg-src').textContent=src;return}
  const T=this.mmInit(),key=T+'|'+src;
  const put=(svg)=>{
   el.innerHTML='<div class="dg-in">'+svg+'</div>';el.classList.remove('err');
   const s=el.querySelector('svg');if(!s)return;
   const vb=(s.getAttribute('viewBox')||'').split(/\s+/).map(Number),nat=vb[2]||parseFloat(s.style.maxWidth)||s.getBoundingClientRect().width;
   s.removeAttribute('height');s.style.maxWidth='100%';s.style.height='auto';s.style.width=nat?Math.min(nat,9999)+'px':'';s.dataset.nat=nat;
   el.dataset.nat=nat||0;
   this.checkDiagramScale(el);tryTD();if(this.lbar)this.updateListBar();
  };
  /* narrow screens: a left-to-right flowchart that would have to shrink is drawn top-to-bottom instead (display only) */
  const tryTD=()=>{
   if(el.dataset.td||!/^\s*(flowchart|graph)\s+(LR|RL)\b/i.test(src))return;
   const nat=+el.dataset.nat||0,w=el.clientWidth;if(!nat||!w||w/nat>=.8)return;
   el.dataset.td='1';
   const alt=src.replace(/^(\s*(?:flowchart|graph)\s+)(LR|RL)\b/i,'$1TD'),k2=T+'|td|'+src;
   const use=svg=>{const h=document.createElement('div');h.innerHTML=svg;const s=h.querySelector('svg');if(!s)return;const n2=(s.getAttribute('viewBox')||'').split(/\s+/).map(Number)[2]||0;if(n2&&Math.min(1,w/n2)>w/nat+.1)put(svg)};
   if(mmCache.has(k2)){use(mmCache.get(k2));return}
   mermaid.render('mm'+(++mmId),alt).then(r=>{mmCache.set(k2,r.svg);use(r.svg)}).catch(()=>{});
  };
  if(mmCache.has(key)){put(mmCache.get(key));return}
  el.classList.add('loading');
  mermaid.render('mm'+(++mmId),src).then(r=>{mmCache.set(key,r.svg);put(r.svg);el.classList.remove('loading')}).catch(e=>{
   el.classList.remove('loading');el.classList.add('err');
   const raw=String((e&&e.message)||e).split('\n')[0].slice(0,140),m=/pars|syntax|lexical|expect|unknown diagram|no diagram/i.test(raw)?raw:'check the syntax (is it complete?)';
   el.innerHTML='<pre class="dg-src"></pre><div class="dg-err"></div>';el.querySelector('.dg-src').textContent=src;el.querySelector('.dg-err').textContent='Diagram error: '+m;
   document.querySelectorAll('[id^="dmm"]').forEach(x=>x.remove());
  });
 }
  checkDiagramScale(el){
  const s=el.querySelector('.dg-in>svg,.dg-in>img');if(!s)return;
  const nat=+el.dataset.nat||0,w=el.clientWidth||nat;
  const k=nat?Math.min(1,w/nat):1;
  el.classList.toggle('small',k<.85);
  this.addExpand(el);
 }
 addExpand(el){
  if(el.querySelector(':scope>.dg-exp')||!el.closest('.body'))return;
  const b=document.createElement('button');b.className='dg-exp';b.dataset.ui='1';b.type='button';b.contentEditable='false';
  b.setAttribute('aria-label','Full screen');b.title='Full screen';b.innerHTML=ICON('full','s');el.appendChild(b);
 }
 /* ---------- HTML pages: shown seamlessly, but sealed off from the app ----------
    The page runs in a sandboxed frame with no access to the app's storage, notes or GitHub token.
    A small script added to the page reports its height so the frame grows with it and scrolls with the note. */
 renderHtmlPage(n){
  const b=this.body();b.innerHTML='';
  const f=document.createElement('iframe');f.className='hp-frame';f.title=n.title||'HTML page';
  f.setAttribute('sandbox','allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals');
  f.setAttribute('referrerpolicy','no-referrer');f.setAttribute('scrolling','no');
  const tok=uid('hp');f.dataset.tok=tok;f.dataset.h='0';
  f.srcdoc=htmlFrameDoc(n.html||'',tok,this.themeKey());
  b.appendChild(f);this.fitHtmlFrame();setTimeout(()=>this.fitHtmlFrame(),450);
  if(!this._hpRO&&window.ResizeObserver){const sc=this.r('scroll')||this.r('frame');if(sc){this._hpRO=new ResizeObserver(()=>this.fitHtmlFrame());this._hpRO.observe(sc)}}
 }
 /* the page always fills the visible note area; a page longer than that makes the frame taller and the note scrolls */
 fitHtmlFrame(){
  const f=this.body()&&this.body().querySelector('iframe.hp-frame');if(!f)return;
  const sc=this.r('scroll')||this.r('frame'),d=this.r('doc');if(!sc||!d)return;
  const cs=getComputedStyle(d),min=Math.max(200,sc.clientHeight-parseFloat(cs.paddingTop||0)-parseFloat(cs.paddingBottom||0));
  f.style.height=Math.max(min,+f.dataset.h||0)+'px';
 }
 openHtmlCode(){
  const n=this.note();if(!n||n.kind!=='html')return;
  if(this.hcode)this.hcode.remove();
  const ov=document.createElement('div');ov.className='hcode';ov.dataset.ui='1';
  ov.innerHTML='<div class="sh"><span class="sht">HTML code</span><span class="sp"></span><button type="button" class="btn" data-hc="cancel">Cancel</button><button type="button" class="btn soft" data-hc="save">Save</button></div><textarea spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="HTML code"></textarea>';
  const t=ov.querySelector('textarea');t.value=n.html||'';
  this.wrap.appendChild(ov);this.hcode=ov;haptic('click');
  const close=save=>{
   if(save&&t.value!==(n.html||'')){n.html=t.value.replace(/\s+$/,'')+'\n';{const tt=htmlTitle(n.html);if(tt)n.title=tt}this.touch(n);this.renderNote(n);this.afterSave(n);haptic('confirm')}
   ov.remove();this.hcode=null;
  };
  ov.addEventListener('click',e=>{const x=e.target.closest('[data-hc]');if(x)close(x.dataset.hc==='save')});
  t.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(false)}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();close(true)}else if(e.key==='Tab'){e.preventDefault();document.execCommand('insertText',false,'  ')}});
  setTimeout(()=>{try{t.focus({preventScroll:true})}catch(e){}t.setSelectionRange(0,0);t.scrollTop=0},40);
 }
 closeHtmlCode(){if(this.hcode){this.hcode.remove();this.hcode=null;return true}return false}
 /* Open HTML file: pick a .html file, it becomes a page in this notebook */
 openHtmlFile(){
  const nbId=this.st.nb;if(!nbId)return;
  const inp=document.createElement('input');inp.type='file';inp.accept='.html,.htm,text/html';inp.style.display='none';document.body.appendChild(inp);
  inp.addEventListener('change',async()=>{
   const f=inp.files&&inp.files[0];inp.remove();if(!f)return;
   let text='';try{text=await f.text()}catch(e){return}
   if(this.saveNote)this.saveNote();
   const id=uid('n'),ns=this.notesOf(nbId).filter(x=>x.ord!=null);
   this.S.notes[id]={id,nb:nbId,kind:'html',title:htmlTitle(text,f.name)||'Untitled page',html:text.replace(/\s+$/,'')+'\n',blocks:[],comments:[],rev:0,mod:Date.now(),dirty:true,ord:ns.length?Math.min(...ns.map(x=>x.ord))-1:undefined};
   scheduleAuto(this.dev);haptic('confirm');
   if(this.k==='eink')this.go('note',nbId,id);
   else{this.st.note=id;this.st.q='';this.renderPages();this.loadNote();if(this.touchy)this.setPages(false)}
  });
  inp.click();
 }
 /* full-screen viewer for an image, diagram or SVG */
 viewFull(el){
  if(!el)return;
  if(el.tagName==='FIGURE'){const im=el.querySelector('img');if(!im||!im.src)return;const fc=el.querySelector('figcaption');openViewer({img:im.src,w:im.naturalWidth,h:im.naturalHeight,raster:true,cap:fc?fc.textContent.trim():''},this.k);return}
  const im=el.querySelector('.dg-in>img');if(im){openViewer({img:im.src,w:+im.dataset.w,h:+im.dataset.h,own:im.classList.contains('own-bg')},this.k);return}
  const sv=el.querySelector('.dg-in>svg');if(!sv)return;
  const vb=(sv.getAttribute('viewBox')||'').split(/[\s,]+/).map(Number);let w=vb[2],h=vb[3];
  if(!(w>0&&h>0)){const r=sv.getBoundingClientRect();w=r.width;h=r.height}
  openViewer({svg:sv.outerHTML,w,h},this.k);
 }
 /* edit math / diagram source in a small sheet */
 ensureRich(){
  if(this.rich)return this.rich;
  const w=this.wrap,sc=document.createElement('div');sc.className='scrim2 r-rscrim';sc.hidden=true;sc.dataset.ui='1';
  const ov=document.createElement('div');ov.className='richov r-rich';ov.hidden=true;ov.dataset.ui='1';
  ov.innerHTML=`<div class="sh"><span class="sht r-rtitle">Math</span><span class="sp"></span><button class="btn r-rdel" type="button">Delete</button><button class="btn soft r-rdone" type="button">Done</button></div><div class="rv-prev r-rprev"></div><textarea class="r-rtext" rows="4" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea><div class="rv-hint r-rhint"></div>`;
  w.appendChild(sc);w.appendChild(ov);this.rich={sc,ov};
  const t=ov.querySelector('.r-rtext');
  let tm=null;t.addEventListener('input',()=>{clearTimeout(tm);tm=setTimeout(()=>this.richPreview(),180)});
  ov.querySelector('.r-rdone').addEventListener('click',()=>this.closeRich(true));
  ov.querySelector('.r-rdel').addEventListener('click',()=>this.closeRich(false,true));
  sc.addEventListener('click',()=>this.closeRich(true));
  ov.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault()});
  return this.rich;
 }
 openRich(el,view){
  const {sc,ov}=this.ensureRich(),isD=el.classList.contains('dgm'),isB=el.classList.contains('mathb');
  this.st.rich={el,kind:isD?'diagram':'math',view:!!view};
  const t=ov.querySelector('.r-rtext');
  ov.dataset.kind=view?'view':(isD?'diagram':'math');
  const isS=isD&&el.dataset.lang==='svg';
  ov.querySelector('.r-rtitle').textContent=view?'Diagram':isS?'SVG image':isD?'Diagram (Mermaid)':isB?'Equation':'Inline math';
  t.value=isD?(el.dataset.src||''):(el.dataset.tex||'');t.hidden=!!view;
  ov.querySelector('.r-rdel').hidden=!!view;
  ov.querySelector('.r-rhint').textContent=view?'':isS?'Paste or edit SVG code. Scripts and links to other files are blocked.':isD?'flowchart, sequenceDiagram, stateDiagram, gantt, classDiagram …':'LaTeX math, for example \\frac{a}{b}, \\int_0^L, \\sum, \\vec{F}';
  sc.hidden=false;ov.hidden=false;this.setMode('rich');
  this.richPreview();
  if(!view)setTimeout(()=>{t.focus();t.setSelectionRange(t.value.length,t.value.length)},30);
 }
 richPreview(){
  const R=this.st.rich;if(!R)return;
  const pv=this.rich.ov.querySelector('.r-rprev'),t=this.rich.ov.querySelector('.r-rtext');
  if(R.kind==='math'){
   const isB=R.el.classList.contains('mathb');pv.className='rv-prev r-rprev';
   if(!window.katex){if(!libDone.katex){pv.textContent='Loading math…';loadLib('katex').then(()=>this.richPreview())}else{pv.textContent='Math engine did not load.';pv.classList.add('err')}return}
   try{katex.render(t.value||'\\square',pv,{throwOnError:true,displayMode:isB});pv.classList.remove('err')}catch(e){pv.textContent=String(e.message).replace(/^KaTeX parse error: /,'');pv.classList.add('err')}
  }else{
   const clone=document.createElement('div');clone.className='dgm';clone.dataset.src=R.view?R.el.dataset.src:t.value;if(R.el.dataset.lang)clone.dataset.lang=R.el.dataset.lang;
   pv.className='rv-prev r-rprev dgm-pv';pv.innerHTML='';pv.appendChild(clone);
   if(R.view){const s=R.el.querySelector('svg');pv.classList.add('full');pv.innerHTML=s?'<div class="dg-in">'+s.outerHTML+'</div>':'';const sv=pv.querySelector('svg');if(sv){sv.style.maxWidth='none';sv.style.width=(R.el.dataset.nat||sv.getBoundingClientRect().width)+'px';if(this.k==='eink'){sv.style.maxWidth='100%';sv.style.width='100%'}}}
   else this.renderDiagram(clone);
  }
 }
 closeRich(apply,del){
  const R=this.st.rich;if(!R)return;
  const {sc,ov}=this.rich,t=ov.querySelector('.r-rtext');
  if(!R.view){
   if(del){const isInline=R.el.classList.contains('math');R.el.remove();if(!isInline)this.afterStructural()}
   else if(apply){
    const v=t.value;
    if(R.kind==='diagram')R.el.dataset.src=v;else R.el.dataset.tex=v.trim();
    if(R.kind==='math'&&!R.el.dataset.tex&&R.el.classList.contains('math'))R.el.remove();
    else this.renderRich(R.el.parentElement||this.body());
   }
  }
  sc.hidden=true;ov.hidden=true;this.st.rich=null;
  if(this.mode()==='rich')this.setMode('read');
  this.saveNote();this.layout();
 }
 afterStructural(){this.saveNote();this.layout()}
 /* ---------- comments (chips, threads, review) ---------- */
 threads(){return $$('.thr',this.body())}
 threadEl(c){
  const sec=document.createElement('section');sec.className='thr';sec.dataset.c=c.id;sec.dataset.ui='1';sec.contentEditable='false';
  const web=this.k==='web',btn=(a,l,i)=>`<button class="ib${web?' sm':''}" data-act="${a}" aria-label="${l}"${web?` data-tip="${l}"`:''}>${ICON(i)}</button>`;
  sec.innerHTML=`<div class="thr-w"><div class="thr-c"><div class="h"><span class="av">G</span><b>You</b>${relTime(c.mod)}<span class="sp"></span>${btn('resolve','Resolve','check')}${btn('fold','Fold','x')}</div><div class="msg">${esc(c.text)}</div>${(c.replies||[]).map(r=>`<div class="msg" style="margin-top:10px"><span style="color:var(--mute);font-size:12.5px"><b style="color:var(--text);font-weight:600">You</b> · ${relTime(r.mod)}</span><br>${esc(r.text)}</div>`).join('')}<div class="rep"><input aria-label="Reply" placeholder="Reply…"></div></div></div>`;
  return sec;
 }
 decorate(){
  const body=this.body(),n=this.note();if(!body||!n)return;
  $$('.chip,.thr',body).forEach(e=>e.remove());
  const anchors=new Map();let i=0;
  $$('.cmk',body).forEach(m=>{
   const c=n.comments.find(x=>x.id===m.dataset.c);if(!c)return;i++;
   const chip=document.createElement('button');chip.className='chip';chip.dataset.c=c.id;chip.dataset.ui='1';chip.contentEditable='false';chip.setAttribute('aria-label','Comment '+i);chip.innerHTML=ICON('cmt','s')+i;m.after(chip);chip.after(document.createTextNode('\u2060'));
   let h=m;while(h.parentElement&&h.parentElement!==body)h=h.parentElement;
   const sec=this.threadEl(c);(anchors.get(h)||h).after(sec);anchors.set(h,sec);
  });
  this.paint();
 }
 paint(){
  const body=this.body(),st=this.st,ths=this.threads(),n=ths.length,q=x=>this.r(x);
  ths.forEach(t=>t.classList.toggle('open',st.expandAll||st.openThr.has(t.dataset.c)));
  $$('.cmk',body).forEach(m=>{const t=ths.find(x=>x.dataset.c===m.dataset.c);m.classList.toggle('act',!!(t&&t.classList.contains('open')))});
  $$('.chip',body).forEach(c=>{const t=ths.find(x=>x.dataset.c===c.dataset.c);c.classList.toggle('open',!!(t&&t.classList.contains('open')))});
  const oi=ths.findIndex(t=>t.classList.contains('open'));if(oi>=0)st.rvIndex=oi;st.rvIndex=Math.max(0,Math.min(st.rvIndex,n-1));
  const lab=q('rvl');if(lab)lab.textContent=!n?'No comments':(this.k==='web'?`Comment ${st.rvIndex+1} of ${n}`:`${st.rvIndex+1} of ${n}`);
  ['rvp','rvn'].forEach(x=>{const e=q(x);if(e)e.disabled=n<2});
  const ra=q('rva');if(ra){ra.disabled=!n;if(this.k==='web')ra.textContent=st.expandAll?'Collapse all':'Expand all';else ra.innerHTML=ICON(st.expandAll?'collapse':'expand')}
  const rc=q('rc');if(rc)rc.textContent='· '+n;
  const rb=q('rbtn');if(rb&&rb.querySelector('.cn'))rb.querySelector('.cn').textContent=n?n:'';
  this.updateBar();this.layout();
 }
 setReview(on){
  const st=this.st;
  if(on&&this.touchy&&this.mode()!=='read')return;
  st.review=on;this.wrap.dataset.review=on?'on':'off';const rb=this.r('rbtn');if(rb)rb.setAttribute('aria-pressed',on);
  const ths=this.threads();
  if(on){st.openThr=new Set(ths.length?[ths[0].dataset.c]:[]);st.expandAll=false;st.rvIndex=0;if(this.touchy&&this.setPages)this.setPages(false)}
  else{st.openThr=new Set();st.expandAll=false}
  this.paint();
 }
 step(d){const ths=this.threads();if(ths.length<2)return;const st=this.st;st.rvIndex=(st.rvIndex+d+ths.length)%ths.length;st.openThr=new Set([ths[st.rvIndex].dataset.c]);this.paint();const c=$('.chip[data-c="'+ths[st.rvIndex].dataset.c+'"]',this.body());if(c&&c.scrollIntoView)c.scrollIntoView({behavior:'smooth',block:'center'})}
 selInBody(){const s=getSelection(),b=this.body();return !!(s.rangeCount&&!s.isCollapsed&&b&&b.contains(s.anchorNode)&&b.contains(s.focusNode)&&!(elOf(s.anchorNode)&&elOf(s.anchorNode).closest('.thr,.chip,.tw,.mathb,.dgm,figure>img')))}
 openComposer(){
  if(!this.selInBody()&&!this.st.comp)return;
  const s=getSelection(),st=this.st;
  if(this.touchy){
   const r=s.getRangeAt(0).cloneRange(),span=document.createElement('span');span.className='seltmp';
   span.appendChild(r.extractContents());r.insertNode(span);st.comp={span};
   const q=span.textContent;this.r('cq').textContent='“'+(q.length>44?q.slice(0,44)+'…':q)+'”';
   this.wrap.dataset.sel='0';if(this.hideSel)this.hideSel();getSelection().removeAllRanges();this.setMode('compose');
   const t=this.r('ctext');t.value='';setTimeout(()=>{t.focus();span.scrollIntoView({behavior:'smooth',block:'center'})},60);
  }else{
   const saved=s.getRangeAt(0).cloneRange();st.comp={range:saved};
   const rr=saved.getBoundingClientRect(),ed=this.r('ed').getBoundingClientRect(),k=ed.width/this.r('ed').offsetWidth;
   const comp=this.r('comp');
   comp.style.left=Math.max(16,Math.min((rr.left-ed.left)/k-16,this.r('ed').offsetWidth-420))+'px';comp.style.top=((rr.bottom-ed.top)/k+12)+'px';
   const q=saved.toString();this.r('cq').textContent='on “'+(q.length>56?q.slice(0,56)+'…':q)+'”';
   const t=this.r('ctext');t.value='';comp.classList.add('open');setTimeout(()=>t.focus(),30);
  }
 }
 closeComposer(){
  const st=this.st;
  if(this.touchy){if(st.comp&&st.comp.span&&st.comp.span.parentNode){const p=st.comp.span.parentNode;unwrap(st.comp.span);p.normalize()}st.comp=null;this.setMode('read')}
  else{this.r('comp').classList.remove('open');st.comp=null}
  this.updateBar();
 }
 addComment(text){
  const st=this.st,n=this.S.notes[this.domNote];if(!st.comp||!text.trim()||!n)return;
  const id=uid('c');let span;
  if(this.touchy){span=st.comp.span;span.className='cmk';span.dataset.c=id}
  else{span=wrapIn(st.comp.range,'span',{className:'cmk'});if(!span){this.closeComposer();return}span.dataset.c=id;this.r('comp').classList.remove('open')}
  st.comp=null;
  n.comments.push({id,text:text.trim(),mod:Date.now(),replies:[]});
  if(this.touchy){this.body().contentEditable='false';this.titleEl().contentEditable='false';this.wrap.dataset.mode='read'}
  this.saveNote();this.touch(n);
  st.review=true;this.wrap.dataset.review='on';const rb=this.r('rbtn');if(rb)rb.setAttribute('aria-pressed','true');
  st.openThr=new Set();st.expandAll=false;this.decorate();
  setTimeout(()=>{st.openThr=new Set([id]);this.paint();const c=$('.chip[data-c="'+id+'"]',this.body());if(c&&c.scrollIntoView)c.scrollIntoView({behavior:'smooth',block:'center'})},60);
  this.updateBar();
 }
 reply(id,text){const n=this.S.notes[this.domNote],c=n&&n.comments.find(x=>x.id===id);if(!c||!text.trim())return;(c.replies=c.replies||[]).push({text:text.trim(),mod:Date.now()});this.touch(n);const old=$('.thr[data-c="'+id+'"]',this.body()),nw=this.threadEl(c);old.replaceWith(nw);this.paint()}
 resolve(id){
  const st=this.st;st.openThr.delete(id);this.paint();
  setTimeout(()=>{
   const n=this.S.notes[this.domNote],b=this.body(),m=$('.cmk[data-c="'+id+'"]',b);
   if(m){const p=m.parentNode;unwrap(m);p.normalize()}
   if(n)n.comments=n.comments.filter(c=>c.id!==id);
   this.saveNote();if(n)this.touch(n);this.decorate();
  },380);
 }
 /* ---------- typing rules ---------- */
 inlineRules(){
  const s=getSelection(),tn=s.anchorNode,o=s.anchorOffset;
  if(!tn||tn.nodeType!==3)return false;
  const ph=elOf(tn).closest('pre');if(ph)return false;
  const before=tn.data.slice(0,o);
  const rules=[[/\*\*([^*]+)\*\*$/,'strong'],[/~~([^~]+)~~$/,'s'],[/==([^=]+)==$/,'mark'],[/`([^`]+)`$/,'code'],[/(^|[^\\$])\$(?!\s)([^$\n]*[^\s$])\$$/,'math',1],[/(^|[^*])\*([^*\s][^*]*)\*$/,'em',1],[/(^|[^_\w])_([^_\s][^_]*)_$/,'em',1],[/(^|[^\^\\])\^([^\^\s](?:[^\^]*[^\^\s])?)\^$/,'sup',1],[/(^|[^~\\])~([^~\s](?:[^~]*[^~\s])?)~$/,'sub',1]];
  for(const [re,tag,lead] of rules){
   const m=before.match(re);if(!m)continue;
   const ld=lead?m[1].length:0,inner=lead?m[2]:m[1],start=before.length-(m[0].length-ld);
   const rg=document.createRange();rg.setStart(tn,start);rg.setEnd(tn,o);rg.deleteContents();
   const el=document.createElement(tag==='math'?'span':tag);
   if(tag==='mark')el.className='hl';
   if(tag==='math'){el.className='math';el.contentEditable='false';el.dataset.tex=inner;rg.insertNode(el);this.renderRich(el.parentElement)}
   else{el.textContent=inner;rg.insertNode(el)}
   const z=document.createTextNode('\u200B');el.after(z);caretAt(z,1);return true;
  }
  return false;
 }
 blockRules(){
  this.normalize(this.body());
  const s=getSelection(),tn=s.anchorNode;if(!tn||tn.nodeType!==3||!s.isCollapsed)return;
  const blk=elOf(tn).closest('p,li,h1,h2,h3,blockquote,pre,td,th,figcaption');if(!blk||blk.tagName!=='P'||blk.parentElement!==this.body()||blk.classList.contains('task'))return;
  const lead=document.createRange();lead.setStart(blk,0);lead.setEnd(tn,s.anchorOffset);
  const before=lead.toString().replace(/[\u200B\u2060]/g,'').replace(/\u00A0/g,' ');
  let cmd=null,arg=null,m,ls=null;
  if(m=before.match(/^(#{1,3}) $/)){cmd='formatBlock';arg='<h'+m[1].length+'>'}
  else if(/^[-*] $/.test(before))cmd='insertUnorderedList';
  else if(/^\d+\. $/.test(before))cmd='insertOrderedList';
  else if(/^[a-z]\. $/.test(before)){cmd='insertOrderedList';ls='alpha'}
  else if(/^(i|ii|iii|iv|v|vi|vii|viii|ix|x)\. $/.test(before)&&before!=='i. '||before==='i. '){cmd='insertOrderedList';ls='roman'}
  else if(/^1\.1 $/.test(before)){cmd='insertOrderedList';ls='legal'}
  else if(/^> $/.test(before)){cmd='formatBlock';arg='<blockquote>'}
  else if(/^\[ ?\] $/.test(before))cmd='task';
  if(!cmd)return;
  lead.deleteContents();
  if(zwEmpty(blk))blk.innerHTML='<br>';
  const r=document.createRange();r.setStart(blk,0);r.collapse(true);s.removeAllRanges();s.addRange(r);
  if(cmd==='task'){blk.classList.add('task');blk.dataset.done='0';blk.dataset.lv='0'}
  else{
   document.execCommand(cmd,false,arg);
   if(ls){const li=elOf(getSelection().anchorNode).closest('li');if(li)this.setListStyleOf(li,ls)}
  }
 }
 /* Firefox can put the caret beside the paragraphs instead of in one; text typed there goes into a paragraph so the shortcuts work on it */
 wrapLoose(){
  const s=getSelection(),n=s.anchorNode,body=this.body();if(!n||n.nodeType!==3||n.parentElement!==body||!s.isCollapsed)return;
  const off=s.anchorOffset,inl=x=>x&&(x.nodeType===3||(x.nodeType===1&&x.dataset.ui===undefined&&/^(B|I|STRONG|EM|S|DEL|U|CODE|A|MARK|SUB|SUP|SPAN|BR)$/.test(x.tagName)));
  let a=n;while(inl(a.previousSibling))a=a.previousSibling;
  const prev=a.previousElementSibling,p=document.createElement('p');a.before(p);
  while(inl(p.nextSibling))p.appendChild(p.nextSibling);
  if(prev&&prev.tagName==='P'&&!prev.className&&zwEmpty(prev)){if(prev.dataset.id)p.dataset.id=prev.dataset.id;prev.remove()}
  caretAt(n,off);
 }
 curBlock(){const e=elOf(getSelection().anchorNode);return e&&this.body().contains(e)?e:null}
 onEnterKey(e){
  const s=getSelection(),el=this.curBlock();if(!el||!s.isCollapsed)return false;
  const body=this.body();
  const cap=el.closest('figcaption');
  if(cap){e.preventDefault();const f=cap.closest('figure');let nx=f.nextElementSibling;while(nx&&nx.dataset.ui!==undefined)nx=nx.nextElementSibling;if(!nx||nx.tagName!=='P'){const p=document.createElement('p');p.innerHTML='<br>';f.after(p);nx=p}caretStart(nx);return true}
  if(el.closest('td,th'))return this.onCellEnter(e,el.closest('td,th'));
  const bq=el.closest('blockquote');
  if(bq&&zwEmpty(bq)){e.preventDefault();document.execCommand('formatBlock',false,'<p>');return true}
  const blk=el.closest('p,pre,h1,h2,h3');if(!blk||blk.parentElement!==body&&!blk.closest('li'))return false;
  const txt=blk.textContent.replace(/[\u200B\u2060]/g,'');
  const mk=(h)=>{blk.replaceWith(h);const p=document.createElement('p');p.innerHTML='<br>';h.after(p);return p};
  if(blk.tagName==='P'){
   if(txt==='---'){e.preventDefault();const hr=document.createElement('hr');const p=mk(hr);caretStart(p);return true}
   let m;
   if(m=txt.match(/^```\s*([\w+#.-]*)\s*$/)){
    e.preventDefault();const lang=m[1].toLowerCase();
    if(lang==='mermaid'||lang==='svg'){const d=document.createElement('div');d.className='dgm';if(lang==='svg')d.dataset.lang='svg';d.dataset.src='';d.contentEditable='false';const p=mk(d);this.renderRich(d);this.openRich(d);return true}
    if(lang==='math'||lang==='latex'||lang==='tex'){const d=document.createElement('div');d.className='mathb';d.dataset.tex='';d.contentEditable='false';mk(d);this.renderRich(d);this.openRich(d);return true}
    const pre=document.createElement('pre');pre.dataset.lang=m[1];pre.spellcheck=false;pre.innerHTML='<br data-ui="1">';blk.replaceWith(pre);this.renderRich();caretStart(pre);return true;
   }
   if(txt==='$$'){e.preventDefault();const d=document.createElement('div');d.className='mathb';d.dataset.tex='';d.contentEditable='false';mk(d);this.renderRich(d);this.openRich(d);return true}
   if(/^\|.+\|$/.test(txt)&&txt.split('|').length>=3){e.preventDefault();const cells=splitRow(txt);blk.innerHTML='<br>';this.insertBlocks([{k:'table',align:cells.map(()=>''),rows:[{id:uid('r'),c:cells},{id:uid('r'),c:cells.map(()=>'')}]}],blk);return true}
   if(blk.classList.contains('task')){
    if(!txt){e.preventDefault();blk.classList.remove('task');delete blk.dataset.done;delete blk.dataset.lv;return true}
    return false;
   }
   return false;
  }
  if(blk.tagName==='PRE'){
   e.preventDefault();
   const r=s.getRangeAt(0),post=document.createRange();post.selectNodeContents(blk);post.setStart(r.endContainer,r.endOffset);
   const pre=document.createRange();pre.selectNodeContents(blk);pre.setEnd(r.endContainer,r.endOffset);
   const before=domInlineToMd(pre.cloneContents(),true),after=domInlineToMd(post.cloneContents(),true);
   if(!after.trim()&&(/\n$/.test(before)||!before.trim())){
    $$('.cpy,.lnum,br[data-ui]',blk).forEach(x=>x.remove());
    const t=domInlineToMd(blk,true).replace(/\n+$/,'');blk.textContent=t;if(!t)blk.innerHTML='<br>';
    const p=document.createElement('p');p.innerHTML='<br>';blk.after(p);this.renderRich(blk.parentElement);caretStart(p);return true;
   }
   document.execCommand('insertText',false,'\n');this.fixPre(blk);return true;
  }
  if(/^H[1-3]$/.test(blk.tagName)){
   e.preventDefault();
   if(!txt){document.execCommand('formatBlock',false,'<p>');return true}
   const r=s.getRangeAt(0);if(!r.collapsed)r.deleteContents();
   const post=document.createRange();post.selectNodeContents(blk);post.setStart(r.endContainer,r.endOffset);
   const frag=post.extractContents(),nh=document.createElement(blk.tagName);nh.appendChild(frag);
   if(zwEmpty(nh))nh.innerHTML='<br>';if(zwEmpty(blk))blk.innerHTML='<br>';
   blk.after(nh);caretStart(nh);return true;
  }
  return false;
 }
 /* keep a visible empty last line in a code block (placeholder is never saved) */
 fixPre(pre){
  $$('br[data-ui]',pre).forEach(x=>x.remove());
  /* a closing newline character needs a <br> after it to show; a closing <br> from the browser already does that job */
  let z=pre.lastChild;while(z&&(z.nodeType===1?z.dataset.ui!==undefined:!z.data))z=z.previousSibling;
  if(z&&z.nodeName==='BR')return;
  if(/\n$/.test(domInlineToMd(pre,true))){const b=document.createElement('br');b.dataset.ui='1';const cpy=pre.querySelector('.cpy');pre.insertBefore(b,cpy||null)}
 }
 /* ---------- tab, indent, lists ---------- */
 onTabKey(e){
  const el=this.curBlock();if(!el)return false;
  e.preventDefault();
  const cell=el.closest('td,th');
  if(cell){this.moveCell(cell,e.shiftKey?-1:1);return true}
  const li=el.closest('li');
  if(li){e.shiftKey?this.outdentLi(li):this.indentLi(li);return true}
  const tk=el.closest('p.task');
  if(tk){this.taskIndent(tk,e.shiftKey?-1:1);return true}
  if(el.closest('pre')&&!e.shiftKey){document.execCommand('insertText',false,'  ');return true}
  return true;
 }
 keepSel(fn){const s=getSelection(),an=s.anchorNode,ao=s.anchorOffset;fn();if(an&&an.isConnected)caretAt(an,ao)}
 indentLi(li){
  const prev=li.previousElementSibling;if(!prev||prev.tagName!=='LI')return;
  this.keepSel(()=>{
   const list=li.parentElement;let sub=[...prev.children].reverse().find(c=>c.tagName==='UL'||c.tagName==='OL');
   if(!sub){sub=document.createElement(list.tagName.toLowerCase());prev.appendChild(sub)}
   sub.appendChild(li);
  });
  this.saveNote();this.updateListBar();
 }
 outdentLi(li){
  const list=li.parentElement,parentLi=list.parentElement;
  if(!parentLi||parentLi.tagName!=='LI')return;
  this.keepSel(()=>{
   const rest=[];let n=li.nextElementSibling;while(n){rest.push(n);n=n.nextElementSibling}
   if(rest.length){let sub=[...li.children].find(c=>c.tagName==='UL'||c.tagName==='OL');if(!sub){sub=document.createElement(list.tagName.toLowerCase());li.appendChild(sub)}rest.forEach(r=>sub.appendChild(r))}
   parentLi.after(li);if(!list.children.length)list.remove();
  });
  this.saveNote();this.updateListBar();
 }
 moveLi(li,d){
  const sib=d<0?li.previousElementSibling:li.nextElementSibling;if(!sib||sib.tagName!=='LI')return;
  this.keepSel(()=>{d<0?sib.before(li):sib.after(li)});this.saveNote();this.updateListBar();
 }
 taskIndent(p,d){const v=Math.max(0,Math.min(4,(+p.dataset.lv||0)+d));p.dataset.lv=v;this.saveNote();this.updateListBar()}
 outerList(li){let l=li.parentElement;while(l.parentElement&&l.parentElement.closest('li'))l=l.parentElement.closest('li').parentElement;return l}
 convertList(list,tag){
  if(list.tagName.toLowerCase()===tag)return list;
  const n=document.createElement(tag);[...list.attributes].forEach(a=>n.setAttribute(a.name,a.value));
  this.keepSel(()=>{while(list.firstChild)n.appendChild(list.firstChild);list.replaceWith(n)});return n;
 }
 setListStyleOf(li,style){
  let list=this.outerList(li);
  if(style==='bullet'){list=this.convertList(list,'ul');list.className=''}
  else{list=this.convertList(list,'ol');list.className='ls-'+style}
  this.saveNote();this.updateListBar();
 }
 /* checklist button: paragraph or heading becomes a checklist item, a list becomes a checklist, a checklist item goes back to a paragraph */
 toggleTask(){
  const el=this.curBlock(),b=this.body();if(!el||!b||!b.contains(el))return;
  const tk=el.closest('p.task');
  if(tk){this.keepSel(()=>{tk.classList.remove('task');delete tk.dataset.done;delete tk.dataset.lv});this.saveNote();this.onSel();return}
  const li=el.closest('li');
  if(li){const list=this.outerList(li),out=[];
   const walk=(l,lv)=>{for(const it of [...l.children]){if(it.tagName!=='LI')continue;const p=document.createElement('p');p.className='task';p.dataset.done='0';p.dataset.lv=String(Math.min(4,lv));
     const subs=[...it.children].filter(x=>x.tagName==='UL'||x.tagName==='OL');subs.forEach(x=>x.remove());p.innerHTML=it.innerHTML.trim()||'<br>';out.push(p);if(it===li)this._tkFocus=p;subs.forEach(x=>walk(x,lv+1))}};
   walk(list,0);list.replaceWith(...out);const p=this._tkFocus||out[0];this._tkFocus=null;if(p)caretEnd(p);this.saveNote();this.onSel();return}
  let blk=el;while(blk.parentElement&&blk.parentElement!==b)blk=blk.parentElement;
  if(!/^(P|H[1-6]|BLOCKQUOTE|DIV)$/.test(blk.tagName))return;
  let p=blk;if(blk.tagName!=='P'){p=document.createElement('p');p.innerHTML=blk.innerHTML||'<br>';blk.replaceWith(p)}
  this.keepSel(()=>{p.classList.add('task');p.dataset.done='0';p.dataset.lv='0'});if(!p.contains(getSelection().anchorNode))caretEnd(p);this.saveNote();this.onSel();
 }
 toggleListKind(kind){
  const el=this.curBlock();if(!el)return;
  const li=el.closest('li');
  if(li){const list=li.parentElement;this.convertList(list,kind==='ol'?'ol':'ul');this.saveNote();return}
  this.exec(kind==='ol'?'insertOrderedList':'insertUnorderedList');
 }
 ensureListBar(){
  if(this.lbar)return this.lbar;
  const b=document.createElement('div');b.className='lbar';b.dataset.ui='1';b.contentEditable='false';b.hidden=true;
  b.innerHTML=`<button type="button" data-la="out" aria-label="Outdent">${ICON('outdent','s')}</button><button type="button" data-la="in" aria-label="Indent">${ICON('indent','s')}</button><button type="button" data-la="up" aria-label="Move up">${ICON('up','s')}</button><button type="button" data-la="down" aria-label="Move down">${ICON('cd','s')}</button><span class="lsep"></span><button type="button" data-la="style" class="lsty" aria-label="List style">${ICON('ol','s')}<span class="r-lsl">1. 2. 3.</span></button>`;
  (this.r('lbhost')||this.r('doc')).appendChild(b);this.lbar=b;
  b.addEventListener('mousedown',e=>e.preventDefault());
  b.addEventListener('click',e=>{
   const a=e.target.closest('[data-la]');if(!a)return;e.stopPropagation();
   const act=a.dataset.la;if(act==='style'){this.openListStyleMenu(a);return}
   this.listAct(act);
  });
  return b;
 }
 listAct(act){
  {const el=this.curBlock(),li=el&&el.closest('li'),tk=el&&el.closest('p.task');
   if(li){act==='in'?this.indentLi(li):act==='out'?this.outdentLi(li):this.moveLi(li,act==='up'?-1:1)}
   else if(tk){if(act==='in')this.taskIndent(tk,1);else if(act==='out')this.taskIndent(tk,-1);else{const sib=act==='up'?tk.previousElementSibling:tk.nextElementSibling;if(sib&&sib.classList.contains('task')){this.keepSel(()=>act==='up'?sib.before(tk):sib.after(tk));this.saveNote()}}}
  }
  this.updateListBar();
 }
 dockListBar(b){
  if(this.k==='web'){const tl=this.root.querySelector('.r-tl');if(tl&&b.parentElement!==tl){tl.insertBefore(b,tl.querySelector('.sp'));b.classList.add('lb-in')}return}
  const be=this.root.querySelector('.bar-edit'),par=be&&be.offsetParent;if(!par)return;
  if(b.parentElement!==par){par.appendChild(b);b.classList.add('lb-dock')}
  b.style.top='';b.style.right='';b.style.bottom=(par.clientHeight-be.offsetTop+8)+'px';b.style.left=Math.max(8,(par.clientWidth-b.offsetWidth)/2)+'px';
 }
 updateListBar(){
  const bar=this.lbar;if(!bar&&!this.curBlock())return;
  const el=this.curBlock(),li=el&&el.closest('li'),tk=el&&el.closest('p.task'),host=li||tk;
  const doc=this.r('doc');
  if(this.k!=='web'){
   const on=!!host&&this.mode()==='edit'&&!this.st.review;this.wrap.dataset.inlist=on?'1':'0';if(bar)bar.hidden=true;
   if(on){const q=c=>this.root.querySelector('.bar-edit [data-cmd='+c+']');const i=q('lin'),o=q('lout');
    if(i)i.disabled=li?!(li.previousElementSibling&&li.previousElementSibling.tagName==='LI'):(+host.dataset.lv||0)>=4;
    if(o)o.disabled=li?!(li.parentElement.parentElement&&li.parentElement.parentElement.tagName==='LI'):(+host.dataset.lv||0)<=0}
   return;
  }
  if(!host||(this.touchy&&this.mode()!=='edit')||this.st.review||!doc||doc.hidden){if(bar)bar.hidden=true;return}
  const b=this.ensureListBar();b.hidden=false;
  const list=li?this.outerList(li):null;
  const lsb=b.querySelector('.lsty');lsb.hidden=!li;b.querySelector('.lsep').hidden=!li;
  if(list){const cls=(list.className.match(/ls-(\w+)/)||[])[1];b.querySelector('.r-lsl').textContent=list.tagName==='UL'?'• Bullets':(LIST_STYLES.find(x=>x[0]===(cls||'num'))||LIST_STYLES[0])[1]}
  this.dockListBar(b);
  const upd=(a,dis)=>{const x=b.querySelector('[data-la='+a+']');if(x)x.disabled=dis};
  upd('in',li?!(li.previousElementSibling&&li.previousElementSibling.tagName==='LI'):(+host.dataset.lv||0)>=4);
  upd('out',li?!(li.parentElement.parentElement&&li.parentElement.parentElement.tagName==='LI'):(+host.dataset.lv||0)<=0);
  upd('up',li?!(li.previousElementSibling&&li.previousElementSibling.tagName==='LI'):!(host.previousElementSibling&&host.previousElementSibling.classList.contains('task')));
  upd('down',li?!(li.nextElementSibling&&li.nextElementSibling.tagName==='LI'):!(host.nextElementSibling&&host.nextElementSibling.classList.contains('task')));
 }
 openListStyleMenu(btn){
  let m=this.r('lsmenu');
  if(!m){m=document.createElement('div');m.className='menu lsmenu r-lsmenu';m.dataset.ui='1';m.contentEditable='false';this.wrap.appendChild(m);
   m.addEventListener('mousedown',e=>e.preventDefault());
   m.addEventListener('click',e=>{const b=e.target.closest('[data-ls]');if(!b)return;const el=this.curBlock(),li=el&&el.closest('li');m.classList.remove('open');if(li)this.setListStyleOf(li,b.dataset.ls)});}
  m.innerHTML='<div class="lbl" style="padding:6px 10px 4px">List style</div><button class="mi" role="menuitem" data-ls="bullet"><span class="pv">• Bullets</span><span class="pre">•  ◦  ▪</span></button>'+LIST_STYLES.map(s=>`<button class="mi" role="menuitem" data-ls="${s[0]}"><span class="pv">${s[1]}</span><span class="pre">${s[2]}</span></button>`).join('');
  const br=btn.getBoundingClientRect(),hr=this.wrap.getBoundingClientRect(),k=hr.width/this.wrap.offsetWidth||1;
  m.style.left=Math.max(8,Math.min((br.left-hr.left)/k-80,this.wrap.offsetWidth-240))+'px';m.style.top=((br.bottom-hr.top)/k+6)+'px';m.style.bottom='auto';
  m.classList.add('open');this.fitMenu(m);
 }
 /* ---------- tables ---------- */
 cellInfo(cell){const tr=cell.parentElement,tb=tr.closest('table');return {tr,tb,ri:[...tb.rows].indexOf(tr),ci:[...tr.cells].indexOf(cell)}}
 moveCell(cell,d){
  const {tr,tb,ri,ci}=this.cellInfo(cell);let nr=ri,nc=ci+d;
  if(nc>=tr.cells.length){nc=0;nr++}
  if(nc<0){nr--;nc=tb.rows[0].cells.length-1}
  if(nr<0)return;
  if(nr>=tb.rows.length){this.tableOp('rowBelow',cell);nr=tb.rows.length-1;nc=0}
  const c=tb.rows[nr].cells[nc];if(c)caretStart(c);
 }
 onCellEnter(e,cell){
  e.preventDefault();const {tb,ri,ci}=this.cellInfo(cell);
  if(ri+1>=tb.rows.length)this.tableOp('rowBelow',cell);
  const c=tb.rows[ri+1]&&tb.rows[ri+1].cells[ci];if(c)caretStart(c);return true;
 }
 tableOp(op,cell){
  const {tr,tb,ri,ci}=this.cellInfo(cell),w=tr.cells.length;
  const mkCell=(head,al)=>{const c=document.createElement(head?'th':'td');c.contentEditable='true';c.innerHTML='<br>';if(al)c.style.textAlign=al;return c};
  const al=(tb.dataset.align||'').split(',');
  const setAl=a=>{tb.dataset.align=a.join(',');[...tb.rows].forEach(r=>[...r.cells].forEach((c,i)=>{c.style.textAlign=a[i]==='c'?'center':a[i]==='r'?'right':a[i]==='l'?'left':''}))};
  if(op==='rowAbove'||op==='rowBelow'){
   const nr=document.createElement('tr');nr.dataset.id=uid('r');for(let i=0;i<w;i++)nr.appendChild(mkCell(false,al[i]==='c'?'center':al[i]==='r'?'right':al[i]==='l'?'left':''));
   if(op==='rowAbove'&&ri===0)tr.after(nr);else op==='rowAbove'?tr.before(nr):tr.after(nr);
   if(op==='rowAbove'&&ri===0){/* header stays on top */}
  }
  else if(op==='delRow'){if(tb.rows.length>2&&ri>0){const nx=tb.rows[ri+1]||tb.rows[ri-1];tr.remove();caretStart(nx.cells[ci])}}
  else if(op==='colLeft'||op==='colRight'){
   const at=op==='colLeft'?ci:ci+1;[...tb.rows].forEach((r,i)=>{const c=mkCell(i===0);r.insertBefore(c,r.cells[at]||null)});
   const a=al.slice();a.splice(at,0,'');setAl(a);
  }
  else if(op==='delCol'){if(w>1){[...tb.rows].forEach(r=>r.cells[ci].remove());const a=al.slice();a.splice(ci,1);setAl(a);caretStart(tb.rows[ri].cells[Math.min(ci,w-2)])}}
  else if(op==='alL'||op==='alC'||op==='alR'){const a=al.slice();while(a.length<w)a.push('');a[ci]=op==='alL'?'l':op==='alC'?'c':'r';setAl(a)}
  else if(op==='delTable'){const tw=tb.closest('.tw'),p=document.createElement('p');p.innerHTML='<br>';tw.replaceWith(p);caretStart(p)}
  this.saveNote();this.layout();
 }
 ensureTableTools(tw){
  if(tw.querySelector('.ttools'))return;
  const t=document.createElement('div');t.className='ttools';t.dataset.ui='1';t.contentEditable='false';
  const B=(a,l,i)=>`<button type="button" data-ta="${a}" aria-label="${l}" title="${l}">${i}</button>`;
  t.innerHTML=B('rowAbove','Row above','↑＋')+B('rowBelow','Row below','↓＋')+B('delRow','Delete row','↕✕')+'<i></i>'+B('colLeft','Column left','←＋')+B('colRight','Column right','→＋')+B('delCol','Delete column','↔✕')+'<i></i>'+B('alL','Align left','⇤')+B('alC','Align centre','↔')+B('alR','Align right','⇥')+'<i></i>'+B('delTable','Delete table','🗑');
  tw.appendChild(t);
  t.addEventListener('mousedown',e=>e.preventDefault());
 }
 /* ---------- inserting blocks ---------- */
 topBlock(el){const b=this.body();while(el&&el.parentElement!==b)el=el.parentElement;return el}
 insertBlocks(blocks,after){
  const body=this.body();let at=after||this.topBlock(this.curBlock());
  const holder=document.createElement('div');holder.innerHTML=blocksToHtml({blocks},this.S.files);
  const nodes=[...holder.childNodes];
  if(!at||!at.isConnected)at=body.lastElementChild;
  const replace=at&&at.tagName==='P'&&zwEmpty(at)&&!at.classList.contains('task');
  let ref=at;nodes.forEach(n=>{if(!ref)body.appendChild(n);else{ref.after(n)}ref=n});
  if(replace)at.remove();
  if(ref&&(ref.classList&&(ref.classList.contains('tw')||ref.classList.contains('mathb')||ref.classList.contains('dgm')||ref.tagName==='FIGURE'||ref.tagName==='HR'||ref.tagName==='PRE')||(ref.tagName==='UL'||ref.tagName==='OL'))&&!ref.nextElementSibling){const p=document.createElement('p');p.innerHTML='<br>';ref.after(p)}
  this.renderRich();this.saveNote();this.layout();
  const first=nodes.find(n=>n.nodeType===1);
  if(first){const c=first.querySelector&&first.querySelector('td,th,figcaption');if(first.classList&&first.classList.contains('tw'))caretStart(first.querySelector('td,th'));else if(first.tagName==='FIGURE'){}else if(first.classList&&(first.classList.contains('mathb')||first.classList.contains('dgm'))){}else{const last=nodes.filter(n=>n.nodeType===1).pop();caretEnd(last)}}
  return nodes;
 }
 insertTable(r=3,c=3){
  const row=()=>({id:uid('r'),c:Array.from({length:c},()=>'')});
  this.insertBlocks([{k:'table',align:Array(c).fill(''),rows:Array.from({length:r},row)}]);
 }
 insertMath(){const n=this.insertBlocks([{k:'math',x:''}]);const el=n.find(x=>x.classList&&x.classList.contains('mathb'));if(el)this.openRich(el)}
 insertDiagram(){const n=this.insertBlocks([{k:'diagram',x:'flowchart LR\n  A[Start] --> B[End]'}]);const el=n.find(x=>x.classList&&x.classList.contains('dgm'));if(el)setTimeout(()=>this.openRich(el),50)}
 insertCode(){this.insertBlocks([{k:'code',lang:'',x:''}])}
 async insertImage(file){
  try{
   const f=await processImage(file);
   this.S.files[f.hash]={mime:f.mime,data:f.data,w:f.w,h:f.h};
   /* an image is always its own block: split the current line at the caret, image in the middle, empty line after */
   const blk=this.topBlock(this.curBlock());let tail=null;
   const sel=getSelection();
   if(blk&&blk.isConnected&&/^(P|H1|H2|H3|BLOCKQUOTE)$/.test(blk.tagName)&&sel.rangeCount&&blk.contains(sel.anchorNode)){
    const r=document.createRange();r.setStart(sel.anchorNode,sel.anchorOffset);r.setEnd(blk,blk.childNodes.length);
    if(r.toString().length){const t=document.createElement('p');t.appendChild(r.extractContents());tail=t}
   }
   const nodes=this.insertBlocks([{k:'img',src:f.hash,ext:f.ext,w:'full',cap:''}],blk&&blk.isConnected?blk:undefined);
   const fig=nodes.find(n=>n.tagName==='FIGURE');
   if(fig){
    if(tail&&tail.textContent.length){fig.after(tail)}
    else if(!fig.nextElementSibling||fig.nextElementSibling.tagName==='FIGURE'||!zwEmpty(fig.nextElementSibling)){const e=document.createElement('p');e.innerHTML='<br>';fig.after(e);tail=e}
    else tail=fig.nextElementSibling;
    this.saveNote();this.layout();
    if(tail)caretStart(tail);
   }
   scheduleAuto(this.dev);bus.emit('log');
  }catch(e){console.warn('image failed',e)}
 }
 pickImage(){
  let i=this._file;if(!i){i=this._file=document.createElement('input');i.type='file';i.accept='image/*';i.style.display='none';i.addEventListener('change',()=>{const f=i.files&&i.files[0];if(f)this.insertImage(f);i.value=''});document.body.appendChild(i)}
  i.click();
 }
 imgOp(op,fig){
  if(op==='del'){haptic('heavy');const nx=fig.nextElementSibling||fig.previousElementSibling;fig.remove();if(!this.body().children.length||!this.body().querySelector('p')){const p=document.createElement('p');p.innerHTML='<br>';this.body().appendChild(p)}this.saveNote();this.layout()}
  else if(op==='view')this.viewFull(fig);
  else if(op==='caption'){const fc=fig.querySelector('figcaption');if(fc){fc.focus();caretEnd(fc)}}
  else{
   const img=fig.querySelector('img');let cur=parseInt(fig.dataset.w,10);
   if(isNaN(cur))cur=fig.dataset.w==='small'?34:fig.dataset.w==='medium'?62:100;
   let nw=op==='smaller'?cur-10:op==='larger'?cur+10:null;
   if(nw===null){fig.dataset.w=op;if(img)img.style.width=''}
   else{nw=Math.max(10,Math.min(100,nw));fig.dataset.w=nw>=100?'full':String(nw);if(img)img.style.width=nw>=100?'':nw+'%'}
   this.saveNote();this.layout();
  }
 }
 ensureImgTools(fig){
  if(fig.querySelector('.itools'))return;
  const t=document.createElement('div');t.className='itools';t.dataset.ui='1';t.contentEditable='false';
  t.innerHTML='<button type="button" data-ia="small">S</button><button type="button" data-ia="medium">M</button><button type="button" data-ia="full">L</button><button type="button" data-ia="smaller" aria-label="Smaller">−</button><button type="button" data-ia="larger" aria-label="Larger">+</button><i></i><button type="button" data-ia="view">Full screen</button><button type="button" data-ia="caption">Caption</button><button type="button" data-ia="del" aria-label="Remove image">Remove</button>';
  fig.appendChild(t);t.addEventListener('mousedown',e=>e.preventDefault());
 }
 /* ---------- paste, drop ---------- */
 looksLikeMd(t){return /\n/.test(t)||/^(#{1,3} |[-*+] |\d+[.)] |> |```|\$\$|\||!\[)/.test(t)||/\$[^$\s][^$]*\$|\*\*[^*]+\*\*|`[^`]+`|==[^=]+==|~~[^~]+~~/.test(t)||/^\s*\\begin\{/.test(t)}
 htmlTableToBlock(html){
  const d=document.createElement('div');d.innerHTML=html;const tb=d.querySelector('table');if(!tb)return null;
  const rows=[...tb.rows].map(tr=>({id:uid('r'),c:[...tr.cells].map(c=>c.textContent.replace(/\s+/g,' ').trim().replace(/\|/g,'\\|'))}));
  const w=Math.max(...rows.map(r=>r.c.length));rows.forEach(r=>{while(r.c.length<w)r.c.push('')});
  return {k:'table',align:Array(w).fill(''),rows};
 }
 paste(e){
  const cd=e.clipboardData;if(!cd)return;
  const it=[...(cd.items||[])].find(i=>i.kind==='file'&&/^image\//.test(i.type));
  if(it){e.preventDefault();this.insertImage(it.getAsFile());return}
  const cell=elOf(getSelection().anchorNode)&&elOf(getSelection().anchorNode).closest('td,th');
  const html=cd.getData('text/html'),t=cd.getData('text/plain');
  if(cell){e.preventDefault();document.execCommand('insertText',false,(t||'').replace(/\s*\n\s*/g,' '));return}
  if(/<table/i.test(html)){const b=this.htmlTableToBlock(html);if(b){e.preventDefault();this.insertBlocks([b]);return}}
  if(!t)return;
  const inPre=elOf(getSelection().anchorNode)&&elOf(getSelection().anchorNode).closest('pre');
  if(inPre){e.preventDefault();document.execCommand('insertText',false,t);return}
  if(isSvgCode(t)){e.preventDefault();this.insertBlocks([{k:'diagram',lang:'svg',x:t.trim()}]);return}
  e.preventDefault();
  if(!this.looksLikeMd(t)){document.execCommand('insertText',false,t);return}
  if(!/\n/.test(t)&&!/^(#{1,3} |[-*+] |\d+[.)] |> |```|\$\$|\||!\[)/.test(t)){document.execCommand('insertHTML',false,mdInline(t));this.renderRich(this.body());this.saveNote();return}
  this.insertBlocks(mdToBlocks(t));
 }
 /* ---------- format commands ---------- */
 exec(c,v){const b=this.body();if(!b.contains(getSelection().anchorNode))b.focus();document.execCommand(c,false,v);this.saveNote();this.onSel()}
 block(tag){this.exec('formatBlock','<'+tag+'>')}
 hlNode(){const n=elOf(getSelection().anchorNode);return n&&n.closest?n.closest('.hl'):null}
 toggleHighlight(){
  if(!this.selInBody())return;
  const s=getSelection(),ex=this.hlNode();
  if(ex){unwrap(ex);this.saveNote();this.onSel();return}
  const m=wrapIn(s.getRangeAt(0),'mark',{className:'hl'});
  if(m){s.removeAllRanges();const nr=document.createRange();nr.selectNodeContents(m);s.addRange(nr)}
  this.saveNote();this.onSel();
 }
 toolCmd(c){
  haptic('tap');
  if(c==='lin'||c==='lout')return this.listAct(c==='lin'?'in':'out');
  if(c==='highlight')return this.toggleHighlight();
  if(c==='code'){if(!this.selInBody())return;const s=getSelection(),el=wrapIn(s.getRangeAt(0),'code');if(el){s.removeAllRanges();const nr=document.createRange();nr.selectNodeContents(el);s.addRange(nr)}return this.saveNote()}
  if(c==='link'){const s=getSelection(),a=elOf(s.anchorNode);if(a&&a.closest('a'))this.exec('unlink');else if(this.selInBody())this.exec('createLink','#');return}
  if(c==='superscript'||c==='subscript'){const other=c==='superscript'?'subscript':'superscript';try{if(document.queryCommandState(other))document.execCommand(other)}catch(err){}return this.exec(c)}
  if(c==='task')return this.toggleTask();
  if(c==='insertOrderedList')return this.toggleListKind('ol');
  if(c==='insertUnorderedList')return this.toggleListKind('ul');
  this.exec(c);
 }
 /* ---------- selection state, list bar, block grip ---------- */
 onSel(){
  if(!this.wrap)return;
  const s=getSelection(),b=this.body(),inb=!!(s.rangeCount&&b&&b.contains(s.anchorNode)),sel=this.selInBody();
  if(this.touchy&&this.mode()==='read'){this.onReadSel(inb&&sel&&!this.st.review&&!this.st.pagesOpen);return}
  if(this.touchy&&this.mode()!=='edit')return;
  this.root.querySelectorAll('.r-tl [data-cmd]').forEach(btn=>{
   const c=btn.dataset.cmd;if(c==='code')return;
   let on=false;try{if(inb){if(c==='link'){const a=elOf(s.anchorNode);on=!!(a&&a.closest('a'))}else if(c==='highlight')on=!!this.hlNode();else if(c==='task'){const e2=elOf(s.anchorNode);on=!!(e2&&e2.closest('p.task'))}else on=document.queryCommandState(c)}}catch(err){}
   btn.setAttribute('aria-pressed',on?'true':'false');
   if(c==='highlight')btn.disabled=!sel;
  });
  const cb=this.r('cbtn');if(cb)cb.disabled=!sel;
  this.updateStyleLabel(inb);
  if(inb){this.updateListBar();this.placeGrip()}
  if(this.k==='eink'&&this.mode()==='edit')this.trackCaret&&this.trackCaret();
 }
 onReadSel(has){this.wrap.dataset.sel=has?'1':'0';this.updateBar()}
 updateStyleLabel(){}
 placeGrip(blk){
  if(this.k==='eink'||!this.r('doc'))return;
  const body=this.body();
  if(!blk){const e=this.curBlock();blk=e&&this.topBlock(e)}
  if(!blk||blk.dataset.ui!==undefined){if(this.grip)this.grip.hidden=true;return}
  if(!this.grip){
   const g=document.createElement('button');g.className='grip';g.type='button';g.dataset.ui='1';g.contentEditable='false';g.setAttribute('aria-label','Drag to move');g.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
   this.r('doc').appendChild(g);this.grip=g;
   g.addEventListener('pointerdown',e=>this.startBlockDrag(e));
   g.addEventListener('mousedown',e=>e.preventDefault());
  }
  const doc=this.r('doc'),dr=doc.getBoundingClientRect(),br=blk.getBoundingClientRect(),k=dr.width/doc.offsetWidth||1;
  this.gripBlk=blk;this.grip.hidden=false;
  this.grip.style.top=((br.top-dr.top)/k+2)+'px';
 }
 startBlockDrag(e){
  const blk=this.gripBlk;if(!blk)return;
  e.preventDefault();const body=this.body(),doc=this.r('doc');
  const g=this.grip;try{g.setPointerCapture(e.pointerId)}catch(err){}
  const dr=()=>doc.getBoundingClientRect(),K=dr().width/doc.offsetWidth||1;
  const line=document.createElement('div');line.className='dropline';line.dataset.ui='1';doc.appendChild(line);
  blk.classList.add('dragging');
  let target=null,before=true;
  const kids=()=>[...body.children].filter(c=>c.dataset.ui===undefined&&!c.classList.contains('thr')&&c!==blk);
  const move=ev=>{
   const ks=kids(),y=ev.clientY;target=null;
   for(const c of ks){const r=c.getBoundingClientRect();if(y<r.top+r.height/2){target=c;before=true;break}}
   let ly;
   if(target){ly=target.getBoundingClientRect().top}else{const last=ks[ks.length-1];target=last||null;before=false;ly=last?last.getBoundingClientRect().bottom:dr().top}
   line.style.top=((ly-dr().top)/K-2)+'px';
  };
  const up=ev=>{
   g.removeEventListener('pointermove',move);g.removeEventListener('pointerup',up);g.removeEventListener('pointercancel',up);
   try{g.releasePointerCapture(ev.pointerId)}catch(err){}
   line.remove();blk.classList.remove('dragging');
   if(target&&target!==blk){
    const owned=[];let n=blk.nextElementSibling;while(n&&n.classList.contains('thr')){owned.push(n);n=n.nextElementSibling}
    if(before)target.before(blk);else{let after=target;while(after.nextElementSibling&&after.nextElementSibling.classList.contains('thr'))after=after.nextElementSibling;after.after(blk)}
    let ref=blk;owned.forEach(o=>{ref.after(o);ref=o});
    this.saveNote();this.decorate();this.layout();this.placeGrip(blk);
   }
  };
  g.addEventListener('pointermove',move);g.addEventListener('pointerup',up);g.addEventListener('pointercancel',up);
  move(e);
 }
 /* generic pointer drag for notebooks, pages and library items.
    Mouse: drag after a few pixels, or hold still for 450 ms (onHold). Touch: hold 320 ms to lift, then drag; release without moving = hold. */
 dragSort(e,el,cfg){
  if(e.button>0)return;
  const touch=e.pointerType==='touch'||e.pointerType==='pen',sx=e.clientX,sy=e.clientY;
  let started=false,moved=false,timer=null,hold=null,ghost=null,over=null,held=false;
  const w=this.wrap,k=()=>w.getBoundingClientRect().width/w.offsetWidth||1;
  const place=(cx,cy)=>{const wr=w.getBoundingClientRect(),K=k();ghost.style.left=((cx-wr.left)/K-ghost.offsetWidth/2)+'px';ghost.style.top=((cy-wr.top)/K-ghost.offsetHeight/2)+'px'};
  const begin=ev=>{
   started=true;this.dragging=true;
   ghost=el.cloneNode(true);ghost.classList.add('dragghost');ghost.style.width=(el.getBoundingClientRect().width/k())+'px';w.appendChild(ghost);place(ev.clientX,ev.clientY);
   el.classList.add('dragsrc');
  };
  const clear=()=>{$$('.dragover',w).forEach(x=>x.classList.remove('dragover'));if(this.dropbar)this.dropbar.hidden=true};
  const mv=ev=>{
   const dist=Math.hypot(ev.clientX-sx,ev.clientY-sy);
   if(!started){
    if(touch){if(dist>8){clearTimeout(timer);cleanup()}return}
    if(dist<5)return;clearTimeout(hold);begin(ev);
   }
   if(dist>8)moved=true;
   if(!moved&&touch)return;
   ev.preventDefault();place(ev.clientX,ev.clientY);clear();
   ghost.style.display='none';const hit=document.elementFromPoint(ev.clientX,ev.clientY);ghost.style.display='';
   over=cfg.resolve(hit,ev);
   if(over&&over.kind==='target'){over.el.classList.add('dragover')}
   else if(over&&over.kind==='gap'){
    if(!this.dropbar){const b=document.createElement('div');b.className='dropbar';w.appendChild(b);this.dropbar=b}
    const wr=w.getBoundingClientRect(),K=k(),r=over.el.getBoundingClientRect(),vert=cfg.axis==='x';
    this.dropbar.hidden=false;this.dropbar.classList.toggle('vert',vert);
    if(vert){this.dropbar.style.left=(((over.before?r.left:r.right)-wr.left)/K-1.5)+'px';this.dropbar.style.top=((r.top-wr.top)/K)+'px';this.dropbar.style.height=(r.height/K)+'px';this.dropbar.style.width='3px'}
    else{this.dropbar.style.top=(((over.before?r.top:r.bottom)-wr.top)/K-1.5)+'px';this.dropbar.style.left=((r.left-wr.left)/K+8)+'px';this.dropbar.style.width=(r.width/K-16)+'px';this.dropbar.style.height='3px'}
   }
  };
  const cleanup=()=>{
   clearTimeout(timer);clearTimeout(hold);
   document.removeEventListener('pointermove',mv,true);document.removeEventListener('pointerup',up,true);document.removeEventListener('pointercancel',up,true);
   if(ghost)ghost.remove();el.classList.remove('dragsrc');clear();
   if(started||held){this.dragging=false;this.suppressClick=Date.now()+350}
  };
  const up=ev=>{const was=started,o=over,mvd=moved;cleanup();if(was&&mvd&&o&&cfg.onDrop)cfg.onDrop(o);else if(was&&!mvd&&touch&&cfg.onHold)cfg.onHold()};
  document.addEventListener('pointermove',mv,true);document.addEventListener('pointerup',up,true);document.addEventListener('pointercancel',up,true);
  if(touch)timer=setTimeout(()=>{begin({clientX:sx,clientY:sy});if(navigator.vibrate)navigator.vibrate(10)},320);
  else if(cfg.onHold)hold=setTimeout(()=>{if(!started){held=true;cfg.onHold();cleanup()}},450);
 } /* ---------- typing events (shared by every device) ---------- */
 bindEditor(){
  const root=this.root;
  root.addEventListener('mousedown',e=>{
   if(e.target.closest('.chip,.hist,.r-tl,.kb,.selbar,.menu,.ttools,.itools,.lbar,[data-a=comment],[data-a=sel-hl]')&&!e.target.closest('input,textarea'))e.preventDefault();
  });
  root.addEventListener('input',e=>{
   const t=e.target;
   if(t.matches&&t.matches('.title')){this.saveNote();return}
   if(t.closest&&t.closest('.body')&&!t.closest('.thr')){
    let later=false;if(!e.isComposing)this.wrapLoose();
    if(e.inputType==='insertText'&&e.data!=null){
     if(/[*~=`_$^]/.test(e.data)&&this.inlineRules()){}
     else if(e.data===' '){later=true;setTimeout(()=>{this.blockRules();this.saveNote();this.onSel()},0)}
    }
    const pre=elOf(getSelection().anchorNode)&&elOf(getSelection().anchorNode).closest('pre');if(pre){this.fixPre(pre);scheduleCodeHL()}
    this._typingIn=/^(insertText|insertCompositionText|deleteContentBackward|deleteContentForward)$/.test(e.inputType||'')&&e.data!==' ';
    this.saveNote();this._typingIn=false;if(!later)this.onSel();this.layout();return;
   }
  });
  root.addEventListener('keydown',e=>{
   const t=e.target;
   if(t.matches('.rep input')&&e.key==='Enter'){const v=t.value.trim();if(!v)return;e.preventDefault();this.reply(t.closest('.thr').dataset.c,v);return}
   if(t.matches('.r-ctext')){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();this.addComment(t.value)}if(e.key==='Escape')this.closeComposer();return}
   if(t.matches('.r-rtext')){if(e.key==='Escape'){this.closeRich(true)}if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();this.closeRich(true)}return}
   if((t.matches('.title,.body')||t.closest&&t.closest('.body'))&&!(t.closest&&t.closest('.thr'))&&(e.ctrlKey||e.metaKey)&&!e.altKey&&/^[zy]$/i.test(e.key)){
    e.preventDefault();this.histGo(/^z$/i.test(e.key)&&!e.shiftKey?-1:1);return;
   }
   if(t.matches('.title')&&e.key==='Enter'){e.preventDefault();this.body().focus();return}
   if(!(t.matches('.body')||t.closest&&t.closest('.body')))return;
   if(e.key==='Tab'){if(this.onTabKey(e))return}
   if(e.key==='Enter'&&!e.shiftKey){
    this._kdEnter=Date.now();
    if(this.onEnterKey(e)){this.saveNote();return}
    setTimeout(()=>{const el=this.curBlock(),p=el&&el.closest('p.task');if(p&&p.previousElementSibling&&p.previousElementSibling.classList.contains('task'))p.dataset.done='0';this.saveNote();this.updateListBar();this.placeGrip()},0);
   }
   if(e.key==='Backspace'||e.key==='Delete'){
    const sf=root.querySelector('figure.sel');
    if(sf&&!e.target.closest('figcaption')){e.preventDefault();this.imgOp('del',sf);return}
    if(e.key==='Backspace'){
     const s=getSelection(),el=elOf(s.anchorNode),tk=el&&el.closest('p.task');
     if(tk&&s.isCollapsed){const r=document.createRange();r.selectNodeContents(tk);r.setEnd(s.anchorNode,s.anchorOffset);if(!r.toString().replace(/[\u200B\u2060]/g,'')){e.preventDefault();tk.classList.remove('task');delete tk.dataset.done;delete tk.dataset.lv}}
     const li=el&&el.closest('li');
     if(li&&s.isCollapsed){const r=document.createRange();r.selectNodeContents(li);r.setEnd(s.anchorNode,s.anchorOffset);const lead=!r.toString().replace(/[\u200B\u2060]/g,'');if(lead&&li.parentElement.parentElement&&li.parentElement.parentElement.tagName==='LI'){e.preventDefault();this.outdentLi(li)}}
    }
   }
   const mod=e.ctrlKey||e.metaKey;
   if(mod&&!e.shiftKey&&/^[bi]$/i.test(e.key)){e.preventDefault();this.exec(e.key.toLowerCase()==='b'?'bold':'italic')}
   else if(mod&&e.shiftKey&&/^x$/i.test(e.key)){e.preventDefault();this.exec('strikeThrough')}
   else if(mod&&e.shiftKey&&/^h$/i.test(e.key)){e.preventDefault();this.toggleHighlight()}
   else if(mod&&!e.altKey&&(e.key==='.'||(e.shiftKey&&(e.key==='+'||e.key==='=')))){e.preventDefault();this.toolCmd('superscript')}
   else if(mod&&!e.altKey&&!e.shiftKey&&(e.key===','||e.key==='=')){e.preventDefault();this.toolCmd('subscript')}
   else if(mod&&e.altKey&&/^[0-3]$/.test(e.key)){e.preventDefault();this.block(e.key==='0'?'p':'h'+e.key)}
  });
  /* Android keyboards often send Enter without a usable keydown: catch it as an input event instead */
  root.addEventListener('beforeinput',e=>{
   /* undo/redo from the browser's Edit menu or a phone keyboard's undo key */
   if(e.inputType==='historyUndo'||e.inputType==='historyRedo'){const t=e.target;if(t.closest&&t.closest('.body,.title')&&!t.closest('.thr')){e.preventDefault();this.histGo(e.inputType==='historyUndo'?-1:1)}return}
   if(e.inputType!=='insertParagraph'||Date.now()-(this._kdEnter||0)<300)return;
   const t=e.target;if(!(t.closest&&t.closest('.body'))||t.closest('.thr'))return;
   if(this.onEnterKey({preventDefault:()=>e.preventDefault(),shiftKey:false})){e.preventDefault();this.saveNote();return}
   setTimeout(()=>{const el=this.curBlock(),p=el&&el.closest('p.task');if(p&&p.previousElementSibling&&p.previousElementSibling.classList.contains('task'))p.dataset.done='0';this.saveNote();this.updateListBar();this.placeGrip()},0);
  });
  /* copy and cut: one line break between paragraphs (browsers put a blank line between every paragraph),
     a real blank line only where the note has one; buttons, line numbers and comment chips are left out */
  const copyOut=(e,cut)=>{const sel=getSelection();if(!sel.rangeCount||sel.isCollapsed)return;const r=sel.getRangeAt(0),b=this.body();
    if(!b||!b.contains(r.commonAncestorContainer)||!e.clipboardData)return;
    const d=document.createElement('div');d.appendChild(r.cloneContents());
    d.querySelectorAll('[data-ui],.lnum,.cpy,.chip,.thr').forEach(x=>x.remove());
    const pre=r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer.closest('pre'):r.commonAncestorContainer.parentElement&&r.commonAncestorContainer.parentElement.closest('pre');
    e.clipboardData.setData('text/plain',copyPlain(d,!!pre));e.clipboardData.setData('text/html',d.innerHTML);e.preventDefault();
    if(cut&&b.isContentEditable)document.execCommand('delete')};
  root.addEventListener('copy',e=>{if(e.target.closest&&e.target.closest('.body')||e.target.parentElement&&e.target.parentElement.closest('.body'))copyOut(e,false)});
  root.addEventListener('cut',e=>{if(e.target.closest&&e.target.closest('.body')||e.target.parentElement&&e.target.parentElement.closest('.body'))copyOut(e,true)});
  root.addEventListener('paste',e=>{if(e.target.matches&&e.target.matches('.body,.body *')&&!e.target.matches('.r-rtext'))this.paste(e)});
  root.addEventListener('dragover',e=>{if([...(e.dataTransfer&&e.dataTransfer.types||[])].includes('Files'))e.preventDefault()});
  root.addEventListener('drop',e=>{
   const f=e.dataTransfer&&[...e.dataTransfer.files].find(x=>/^image\//.test(x.type));
   if(f&&e.target.closest&&e.target.closest('.body')){e.preventDefault();this.insertImage(f)}
  });
  root.addEventListener('click',e=>{
   if(this.suppressClick&&Date.now()<this.suppressClick)return;
   const t=e.target;
   /* links: open while reading; on the web a click opens it too, unless you're selecting text or hold Alt to place the cursor */
   const lk=t.closest('.body a[href]');
   if(lk){
    e.preventDefault();
    const editing=this.k==='web'?(e.altKey||!getSelection().isCollapsed):this.mode()==='edit';
    if(!editing&&linkOk(lk.getAttribute('href'))){openLink(lk.getAttribute('href'));haptic('tap');return}
   }
   const cpy=t.closest('.cpy');if(cpy){e.preventDefault();const pre=cpy.closest('pre'),txt=domInlineToMd(pre,true).replace(/\n+$/,'');const done=()=>{const sp=cpy.querySelector('span');sp.textContent='Copied';setTimeout(()=>sp.textContent='Copy',1200)};try{navigator.clipboard.writeText(txt).then(done,done)}catch(err){done()}return}
   const ex=t.closest('.dg-exp');if(ex){e.preventDefault();this.viewFull(ex.closest('.dgm,figure.img'));return}
   const vw=t.closest('.dgm,figure.img');if(vw&&this.touchy&&this.mode()==='read'&&vw.closest('.body')&&!t.closest('figcaption')){e.preventDefault();this.viewFull(vw);return}
   const ta=t.closest('[data-ta]');if(ta){const c=elOf(getSelection().anchorNode),cell=c&&c.closest('td,th');if(cell)this.tableOp(ta.dataset.ta,cell);return}
   const ia=t.closest('[data-ia]');if(ia){this.imgOp(ia.dataset.ia,ia.closest('figure'));return}
   const m=t.closest('.math,.mathb,.dgm');
   if(m&&m.closest('.body')&&!t.closest('.dg-exp')&&!this.st.review){e.preventDefault();this.openRich(m);return}
   const fig=t.closest('figure.img');
   $$('figure.sel',root).forEach(f=>{if(f!==fig)f.classList.remove('sel')});
   if(fig&&!t.closest('figcaption')&&!t.closest('.itools')){fig.classList.add('sel');this.ensureImgTools(fig)}
  });
  root.addEventListener('dblclick',e=>{const t=e.target;if(t.closest('figcaption,.itools,.dg-exp'))return;const v=t.closest('.body figure.img');if(v){e.preventDefault();this.viewFull(v)}});
  root.addEventListener('focusin',e=>{
   const t=e.target;
   if(t.matches&&t.matches('.body,.title,td,th,figcaption')){try{document.execCommand('defaultParagraphSeparator',false,'p')}catch(err){}}
   const tw=t.closest&&t.closest('.tw');if(tw)this.ensureTableTools(tw);
   const f=t.closest&&t.closest('figure.img');if(f){this.ensureImgTools(f)}
  });
 }
}
/* plain text of copied note content: each paragraph, heading or list item on its own line */
function copyPlain(root,inPre){
  const BLK=/^(P|DIV|LI|H[1-6]|BLOCKQUOTE|PRE|FIGURE|FIGCAPTION|TR|UL|OL|TABLE|SECTION)$/;let s='';
  const nl=()=>{if(s&&!s.endsWith('\n'))s+='\n'};
  const walk=(n,pre)=>{for(const c of n.childNodes){
    if(c.nodeType===3){s+=c.nodeValue;continue}if(c.nodeType!==1)continue;
    if(c.tagName==='BR'){s+='\n';continue}
    if(c.dataset&&c.dataset.tex!=null){s+=c.classList.contains('mathb')?'$$'+c.dataset.tex+'$$':'$'+c.dataset.tex+'$';continue}
    if(c.tagName==='TD'||c.tagName==='TH'){if(c.previousElementSibling)s+='\t';walk(c,pre);continue}
    if(BLK.test(c.tagName)){nl();const L=s.length;walk(c,pre||c.tagName==='PRE');if(s.length===L&&c.tagName==='P')s+='\n';nl();continue}
    walk(c,pre)}};
  walk(root,inPre);
  return s.split('\n').map(l=>/^[\s ]*$/.test(l)?'':l.replace(/ /g,' ')).join('\n').replace(/^\n+|\n+$/g,'');
}

/* ---------- SVG code blocks: drawn as an <img>, so scripts and outside files never run or load ---------- */
function isSvgCode(t){return /^\s*(<\?xml[\s\S]*?\?>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<svg[\s>][\s\S]*<\/svg>\s*$/i.test(t||'')}
function svgToImg(src,target){
  let x=String(src||'').trim();
  const open=x.match(/<svg\b[^>]*>/i);if(!open)return {err:'no <svg> tag found'};
  let tag=open[0];
  if(!/\sxmlns\s*=/.test(tag))tag=tag.replace(/^<svg/i,'<svg xmlns="http://www.w3.org/2000/svg"');
  if(/xlink:/.test(x)&&!/xmlns:xlink\s*=/.test(tag))tag=tag.replace(/^<svg/i,'<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  x=x.replace(open[0],tag);
  let doc;try{doc=new DOMParser().parseFromString(x,'image/svg+xml')}catch(e){return {err:'could not read the code'}}
  const pe=doc.querySelector('parsererror');
  if(pe){const tx=(pe.textContent||'').replace(/\s+/g,' ').replace(/\{[^}]*\}/g,''),lc=tx.match(/line\D{0,12}(\d+)\D{1,14}column\D{0,3}(\d+)/i);let why=(tx.match(/column \d+:\s*(.*?)(Below is|$)/i)||tx.match(/Error:\s*(.*?)(Location|$)/i)||[])[1]||'the code is not valid SVG';why=why.trim().replace(/\.$/,'');return {err:why.slice(0,110)+(lc?' (line '+lc[1]+', column '+lc[2]+')':'')}}
  const root=doc.documentElement;if(!root||root.localName!=='svg')return {err:'the code is not valid SVG'};
  root.querySelectorAll('script,foreignObject').forEach(n=>n.remove());
  const num=v=>{const m=String(v||'').match(/^\s*([\d.]+)\s*(px)?\s*$/);return m?parseFloat(m[1]):0};
  const vb=(root.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number);
  let w=num(root.getAttribute('width')),h=num(root.getAttribute('height'));
  const vw=vb.length===4&&vb[2]>0?vb[2]:0,vh=vb.length===4&&vb[3]>0?vb[3]:0;
  if(!w&&!h){w=vw||300;h=vh||150}
  else if(!w)w=vw&&vh?h*vw/vh:h;
  else if(!h)h=vw&&vh?w*vh/vw:w;
  if(!vw&&w&&h)root.setAttribute('viewBox','0 0 '+w+' '+h);
  root.setAttribute('width',w);root.setAttribute('height',h);
  /* does it paint its own background? (a first shape that fills the picture, or a background style) */
  let own=/background(-color)?\s*:\s*(?!none|transparent)/i.test(root.getAttribute('style')||'');
  if(!own){const first=root.querySelector('rect,path,circle,ellipse,polygon,polyline,line,text,image,use');
   if(first&&first.localName==='rect'){const fill=(first.getAttribute('fill')||(first.getAttribute('style')||'').match(/fill\s*:\s*([^;]+)/i)?.[1]||'black').trim().toLowerCase();
    const ox=vw?vb[0]:0,oy=vh?vb[1]:0,W=vw||w,H=vh||h,pc=v=>/%$/.test(v||'')?parseFloat(v)/100:null;
    const rw=pc(first.getAttribute('width'))!=null?pc(first.getAttribute('width'))*W:parseFloat(first.getAttribute('width'))||0,rh=pc(first.getAttribute('height'))!=null?pc(first.getAttribute('height'))*H:parseFloat(first.getAttribute('height'))||0;
    const rx=parseFloat(first.getAttribute('x'))||0,ry=parseFloat(first.getAttribute('y'))||0;
    own=fill!=='none'&&fill!=='transparent'&&!/rgba\([^)]*,\s*0\s*\)/.test(fill)&&rw>=W*.9&&rh>=H*.9&&rx-ox<=W*.05&&ry-oy<=H*.05}}
  const flipped=target?svgRecolor(root,target,own):false;
  const out=new XMLSerializer().serializeToString(root);
  return {flipped,url:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(out),w:Math.round(w*100)/100,h:Math.round(h*100)/100,own};
}
/* ---------- full-screen viewer: fit, zoom (wheel, pinch, buttons, double-tap), drag to pan ---------- */
let VIEWER=null;
function closeViewer(){if(VIEWER){VIEWER.close();return true}return false}
function openViewer(o,k){
  closeViewer();
  const ov=document.createElement('div');ov.className='viewer vw-'+(k||'web');ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Full screen view');
  ov.innerHTML='<div class="vw-stage"><div class="vw-item"></div></div><div class="vw-bar"><button type="button" class="vw-b" data-v="out" aria-label="Zoom out">'+ICON('minus','s')+'</button><button type="button" class="vw-b vw-pct" data-v="fit" title="Fit to screen">Fit</button><button type="button" class="vw-b" data-v="in" aria-label="Zoom in">'+ICON('plus','s')+'</button><span class="vw-cap"></span><button type="button" class="vw-b vw-x" data-v="close" aria-label="Close">'+ICON('x','s')+'</button></div>';
  const stage=ov.querySelector('.vw-stage'),item=ov.querySelector('.vw-item'),pct=ov.querySelector('.vw-pct');
  if(o.cap)ov.querySelector('.vw-cap').textContent=o.cap;
  let W=o.w||0,H=o.h||0;
  if(o.svg){item.innerHTML=o.svg;const s=item.querySelector('svg');s.removeAttribute('style');s.setAttribute('width','100%');s.setAttribute('height','100%');s.setAttribute('preserveAspectRatio','xMidYMid meet')}
  else{const im=document.createElement('img');im.alt='';im.draggable=false;im.src=o.img;item.appendChild(im);}
  (document.querySelector('.napp')||document.body).appendChild(ov);
  const prevFocus=document.activeElement;
  let sc=1,x=0,y=0,fitS=1,atFit=true;
  const box=()=>stage.getBoundingClientRect();
  const lim=()=>{const lo=Math.min(fitS,1)*.5,hi=Math.max(fitS*6,o.raster?4:8);return [lo,hi]};
  const clamp=()=>{
    const r=box(),cw=W*sc,ch=H*sc;
    x=cw<=r.width?(r.width-cw)/2:Math.min(0,Math.max(r.width-cw,x));
    y=ch<=r.height?(r.height-ch)/2:Math.min(0,Math.max(r.height-ch,y));
  };
  const draw=()=>{clamp();item.style.width=W*sc+'px';item.style.height=H*sc+'px';item.style.transform='translate('+x+'px,'+y+'px)';pct.textContent=atFit?'Fit':Math.round(sc/fitS*100)+'%'};
  const fit=()=>{const r=box(),pad=k==='eink'?8:24;fitS=Math.min((r.width-pad*2)/W,(r.height-pad*2)/H);if(o.raster)fitS=Math.min(fitS,1);if(!(fitS>0))fitS=1;sc=fitS;atFit=true;draw()};
  const zoomAt=(f,cx,cy)=>{const [lo,hi]=lim(),ns=Math.max(lo,Math.min(hi,sc*f));if(ns===sc)return;const r=box();cx=cx==null?r.width/2:cx-r.left;cy=cy==null?r.height/2:cy-r.top;x=cx-(cx-x)*ns/sc;y=cy-(cy-y)*ns/sc;sc=ns;atFit=Math.abs(sc-fitS)<1e-3;draw()};
  const toggle=(cx,cy)=>{haptic('tick');if(atFit||sc<=fitS*1.01)zoomAt(Math.max(2.5,1/fitS)*fitS/sc,cx,cy);else fit()};
  const start=()=>{if(!W||!H){const im=item.querySelector('img');W=im&&im.naturalWidth||600;H=im&&im.naturalHeight||400}fit()};
  const im0=item.querySelector('img');
  if(im0&&(!W||!H)&&!im0.complete)im0.addEventListener('load',start,{once:true});else start();
  /* pointers: one finger or mouse pans, two fingers pinch */
  const pts=new Map();let last=null,tapT=0,tapX=0,tapY=0,moved=false;
  stage.addEventListener('pointerdown',e=>{if(e.button>0)return;try{stage.setPointerCapture(e.pointerId)}catch(err){}pts.set(e.pointerId,{x:e.clientX,y:e.clientY});last=null;moved=pts.size>1;if(pts.size===2){const [p1,p2]=[...pts.values()];last={d:Math.hypot(p1.x-p2.x,p1.y-p2.y),mx:(p1.x+p2.x)/2,my:(p1.y+p2.y)/2}}e.preventDefault()});
  stage.addEventListener('pointermove',e=>{
    if(!pts.has(e.pointerId))return;const pv=pts.get(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===1){const dx=e.clientX-pv.x,dy=e.clientY-pv.y;if(Math.abs(dx)+Math.abs(dy)>0){x+=dx;y+=dy;if(Math.abs(dx)+Math.abs(dy)>2)moved=true;atFit=false;draw()}}
    else if(pts.size===2){
      const [a,b]=[...pts.values()],d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;moved=true;
      if(last){x+=mx-last.mx;y+=my-last.my;zoomAt(d/last.d,mx,my);draw()}
      last={d,mx,my};
    }
  });
  const up=e=>{
    if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);last=null;
    if(pts.size===0&&!moved&&e.type==='pointerup'){const now=Date.now();if(now-tapT<350&&Math.hypot(e.clientX-tapX,e.clientY-tapY)<30){tapT=0;toggle(e.clientX,e.clientY)}else{tapT=now;tapX=e.clientX;tapY=e.clientY}}
  };
  stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
  stage.addEventListener('wheel',e=>{e.preventDefault();const d=e.deltaMode===1?e.deltaY*16:e.deltaY;zoomAt(Math.exp(-d*(e.ctrlKey?.01:.0018)),e.clientX,e.clientY)},{passive:false});
  ov.querySelector('.vw-bar').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;const v=b.dataset.v;if(v==='close')close();else if(v==='fit')fit();else zoomAt(v==='in'?1.4:1/1.4)});
  const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}else if(e.key==='+'||e.key==='='){e.preventDefault();zoomAt(1.4)}else if(e.key==='-'){e.preventDefault();zoomAt(1/1.4)}else if(e.key==='0'){e.preventDefault();fit()}};
  document.addEventListener('keydown',key,true);
  const rs=()=>{if(atFit)fit();else draw()};window.addEventListener('resize',rs);
  function close(){document.removeEventListener('keydown',key,true);window.removeEventListener('resize',rs);ov.remove();VIEWER=null;try{prevFocus&&prevFocus.focus&&prevFocus.focus({preventScroll:true})}catch(e){}}
  VIEWER={close,el:ov};haptic('click');
  ov.querySelector('.vw-x').focus({preventScroll:true});
  return VIEWER;
}

/* ---------- SVG colours that suit the theme: a picture drawn for a dark page gets its lightness flipped on a
   light page (and the other way round). Hues stay; saturated colours are kept readable on the new background. ---------- */
const COLOR_PROPS=['fill','stroke','stop-color','flood-color','lighting-color','color'];
let _cctx=null;const _ccache=new Map();
function parseColor(c){
  c=String(c||'').trim();if(!c||/^(none|transparent|currentcolor|inherit|initial|unset)$/i.test(c)||/^url\(/i.test(c))return null;
  if(_ccache.has(c))return _ccache.get(c);
  if(!_cctx)_cctx=document.createElement('canvas').getContext('2d');
  _cctx.fillStyle='#010203';_cctx.fillStyle=c;const v=_cctx.fillStyle;let out=null;
  if(v!=='#010203'||/^#010203$/i.test(c)){
    let m;if(m=v.match(/^#([0-9a-f]{6})$/i))out={r:parseInt(m[1].slice(0,2),16),g:parseInt(m[1].slice(2,4),16),b:parseInt(m[1].slice(4),16),a:1};
    else if(m=v.match(/rgba?\(([^)]+)\)/))
    {const q=m[1].split(',').map(Number);out={r:q[0],g:q[1],b:q[2],a:q.length>3?q[3]:1}}
  }
  _ccache.set(c,out);return out;
}
const lum=c=>(0.2126*c.r+0.7152*c.g+0.0722*c.b)/255;
function flipColor(c,target){
  const r=c.r/255,g=c.g/255,b=c.b/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),L=(mx+mn)/2,d=mx-mn;
  let h=0,sa=0;if(d){sa=L>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?((g-b)/d+(g<b?6:0)):mx===g?(b-r)/d+2:(r-g)/d+4;h/=6}
  let L2=1-L;if(sa>.35)L2=target==='light'?Math.min(L2,.42):Math.max(L2,.6);
  const q=L2<.5?L2*(1+sa):L2+sa-L2*sa,p=2*L2-q,f=t=>{t=(t+1)%1;return t<1/6?p+(q-p)*6*t:t<.5?q:t<2/3?p+(q-p)*(2/3-t)*6:p};
  const hx=v=>Math.round(v*255).toString(16).padStart(2,'0');
  const rgb='#'+hx(f(h+1/3))+hx(f(h))+hx(f(h-1/3));
  return c.a<1?'rgba('+parseInt(rgb.slice(1,3),16)+','+parseInt(rgb.slice(3,5),16)+','+parseInt(rgb.slice(5),16)+','+c.a+')':rgb;
}
const COLOR_TOKEN=/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi;
function svgRecolor(root,target,ownBg){
  /* which page was it drawn for? its own background decides; without one, the average ink colour */
  let bg=null;const first=root.querySelector('rect,path,circle,ellipse,polygon,polyline,line,text,image,use');
  if(ownBg&&first&&first.localName==='rect')bg=parseColor(first.getAttribute('fill')||((first.getAttribute('style')||'').match(/fill\s*:\s*([^;]+)/i)||[])[1]);
  if(!bg){const m=(root.getAttribute('style')||'').match(/background(?:-color)?\s*:\s*([^;]+)/i);if(m)bg=parseColor(m[1])}
  let drawnDark;
  if(bg)drawnDark=lum(bg)<.5;
  else{
    const ink=[];const hasStyle=!!root.querySelector('style');
    root.querySelectorAll('*').forEach(el=>{COLOR_PROPS.forEach(a=>{const c=parseColor(el.getAttribute(a));if(c&&c.a>.15)ink.push(lum(c))});
      const st=el.getAttribute('style');if(st)(st.match(COLOR_TOKEN)||[]).forEach(t=>{const c=parseColor(t);if(c&&c.a>.15)ink.push(lum(c))});
      if(!hasStyle&&/^(path|circle|ellipse|polygon|rect|text|tspan)$/.test(el.localName)&&!el.getAttribute('fill')&&!/fill\s*:/.test(st||'')&&!(el.closest('[fill]')&&el.closest('[fill]')!==el))ink.push(0)});
    root.querySelectorAll('style').forEach(x=>(x.textContent.match(COLOR_TOKEN)||[]).forEach(t=>{const c=parseColor(t);if(c&&c.a>.15)ink.push(lum(c))}));
    if(!ink.length)return false;
    drawnDark=ink.reduce((a,b)=>a+b,0)/ink.length>.55;
  }
  if(drawnDark===(target==='dark'))return false;
  const fx=v=>{const c=parseColor(v);return c?flipColor(c,target):v};
  const fxText=t=>t.replace(COLOR_TOKEN,m=>fx(m)).replace(/((?:fill|stroke|stop-color|flood-color|lighting-color|color)\s*:\s*)([a-z]+)\b/gi,(m,k,n)=>k+fx(n));
  root.querySelectorAll('*').forEach(el=>{
    COLOR_PROPS.forEach(a=>{const v=el.getAttribute(a);if(v)el.setAttribute(a,fx(v))});
    const st=el.getAttribute('style');if(st)el.setAttribute('style',fxText(st));
    if(el.localName==='style')el.textContent=fxText(el.textContent);
  });
  COLOR_PROPS.forEach(a=>{const v=root.getAttribute(a);if(v)root.setAttribute(a,fx(v))});
  const rs=root.getAttribute('style');if(rs)root.setAttribute('style',fxText(rs));
  /* unpainted shapes default to black ink: give them the flipped default */
  if(!root.getAttribute('fill'))root.setAttribute('fill',fx('#000'));
  if(!root.getAttribute('color'))root.setAttribute('color',fx('#000'));
  return true;
}

/* the page as the sandboxed frame gets it: a theme hint (pages with their own colours keep them),
   links opening outside the app, and a height report so the frame fits the page */
function htmlFrameDoc(html,tok,theme){
  const dark=theme==='dark';
  const head='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html{color-scheme:'+(dark?'dark':'light')+'}html,body{background:transparent}body{margin:0}</style>';
  const tail='<script>(function(){var T='+JSON.stringify(tok)+',last=0,n=0,t0=Date.now();function h(){var d=document.documentElement,b=document.body;return Math.ceil(Math.max(d.scrollHeight,b?b.scrollHeight:0,b?b.getBoundingClientRect().bottom:0))}function s(){var v=h();if(v<=innerHeight+1)return;if(Math.abs(v-last)<2)return;if(v>last){n++;if(n>40&&Date.now()-t0<4000)return}last=v;parent.postMessage({hp:T,h:v},"*")}addEventListener("load",function(){s();setTimeout(s,300);setTimeout(s,1200)});document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(a&&(a.getAttribute("href")||"").charAt(0)!=="#")a.target="_blank"},true);try{new ResizeObserver(s).observe(document.documentElement);if(document.body)new ResizeObserver(s).observe(document.body)}catch(e){}s()})();<\/script>';
  let x=String(html||'');
  if(/<head[^>]*>/i.test(x))x=x.replace(/<head[^>]*>/i,m=>m+head);
  else if(/<html[^>]*>/i.test(x))x=x.replace(/<html[^>]*>/i,m=>m+'<head>'+head+'</head>');
  else x=head+x;
  if(/<\/body>/i.test(x))x=x.replace(/<\/body>(?![\s\S]*<\/body>)/i,tail+'</body>');else x+=tail;
  return x;
}
window.addEventListener('message',e=>{
  const d=e.data;if(!d||typeof d.hp!=='string'||typeof d.h!=='number')return;
  const f=[...document.querySelectorAll('iframe.hp-frame')].find(x=>x.dataset.tok===d.hp&&x.contentWindow===e.source);if(!f)return;
  f.dataset.h=String(Math.min(d.h,60000));if(typeof APP!=='undefined'&&APP&&APP.fitHtmlFrame)APP.fitHtmlFrame();
});
