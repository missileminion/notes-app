'use strict';
/* Export: one page (markdown file, clipboard, PDF via the print dialog) or whole notebooks (a folder of
   markdown or HTML files, or a zip when the browser cannot write to a folder). Comments go in the same file. */

const extSafe=s=>sane(s)||'Untitled';

/* ---------- markdown with comments ---------- */
function noteExportMd(n,imgPrefix){
  if(n.kind==='html')return n.html||'';
  const cm=n.comments||[],used=[];
  let md=noteMd(n);
  md=md.replace(/<!--(c\w+)-->([\s\S]*?)<!--\/\1-->/g,(m,id,t)=>{
    const c=cm.find(x=>x.id===id);if(!c)return t;
    used.push(c);return t+'[^'+used.length+']';
  });
  md=md.replace(/<!--\/?c\w+-->/g,'').replace(/<!--list-style:\w+-->\n?/g,'');
  const line=c=>c.text.replace(/\s*\n\s*/g,' ')+(c.replies||[]).map(r=>' (Reply: '+String(r.text).replace(/\s*\n\s*/g,' ')+')').join('');
  const loose=cm.filter(c=>!used.includes(c));
  if(used.length||loose.length){
    md=md.replace(/\s+$/,'')+'\n\n---\n\n## Comments\n\n';
    md+=used.map((c,i)=>'[^'+(i+1)+']: '+line(c)).join('\n');
    if(loose.length)md+=(used.length?'\n\n':'')+loose.map(c=>'- '+line(c)).join('\n');
    md+='\n';
  }
  return imgPrefix===undefined?md:md.replace(/\]\(attachments\//g,'](' +imgPrefix+'attachments/');
}

/* ---------- HTML ---------- */
const EXP_CSS_BASE=`body{font:11pt/1.55 'IBM Plex Sans',Georgia,'Times New Roman',serif;color:#111;background:#fff;margin:0}
.doc{max-width:46em;margin:0 auto;padding:1.2em}
h1{font-size:1.9em;line-height:1.2;margin:.2em 0 .6em}h2{font-size:1.4em;margin:1.2em 0 .4em}h3{font-size:1.15em;margin:1em 0 .3em}
p{margin:.55em 0}blockquote{margin:.8em 0;padding:.1em 1em;border-left:3px solid #999;color:#333}
pre{background:#f3f3f3;padding:.7em .9em;border-radius:6px;font:9.5pt/1.45 'IBM Plex Mono',Consolas,monospace;overflow:auto}
code{font-family:'IBM Plex Mono',Consolas,monospace;font-size:.92em}
table{border-collapse:collapse;margin:.8em 0}th,td{border:1px solid #888;padding:.35em .6em;text-align:left;vertical-align:top}th{background:#eee}
img{display:block;margin:.8em auto}figure{margin:1em 0;text-align:center}figcaption{font-size:.85em;color:#444}
mark.cm{background:#ffe9a8}sup.cref{font-size:.7em;color:#333;font-weight:700}
p.task::before{content:'\\2610\\00a0'}p.task[data-done="1"]::before{content:'\\2611\\00a0'}
.cmts{margin-top:2em;border-top:1px solid #888;padding-top:.6em;font-size:.92em}.cmts ol{padding-left:1.4em}.cmts .rp{margin-left:1em;color:#444}
.math{display:inline-block}.mathb{text-align:center;margin:.8em 0}ul.ls-num,ol{margin:.4em 0}`;
const EXP_CSS_FIT=`img,svg,video{max-width:100%!important;height:auto!important}
table{width:100%;table-layout:fixed}td,th{overflow-wrap:anywhere;word-break:break-word}
pre{white-space:pre-wrap;word-break:break-word;overflow:visible}
.mathb{max-width:100%;overflow:hidden}.dgm svg{max-width:100%}
h1,h2,h3{break-after:avoid}figure,pre,tr,.mathb,.dgm,blockquote{break-inside:avoid}p{orphans:3;widows:3}`;

async function noteExportHtmlBody(n,files){
  if(n.kind==='html')return '<p>(HTML page: export it as a file to keep its layout.)</p>';
  const holder=document.createElement('div');
  holder.innerHTML=blocksToHtml({blocks:n.blocks},files);
  const cm=n.comments||[],used=[];
  holder.querySelectorAll('[contenteditable]').forEach(e=>e.removeAttribute('contenteditable'));
  holder.querySelectorAll('[data-id]').forEach(e=>e.removeAttribute('data-id'));
  holder.querySelectorAll('.itools,[data-ui],.cpy').forEach(e=>e.remove());
  holder.querySelectorAll('figcaption').forEach(f=>{if(!f.textContent.trim())f.remove()});
  holder.querySelectorAll('.cmk').forEach(sp=>{
    const c=cm.find(x=>x.id===sp.dataset.c);if(!c){sp.replaceWith(...sp.childNodes);return}
    used.push(c);const m=document.createElement('mark');m.className='cm';while(sp.firstChild)m.appendChild(sp.firstChild);
    const s=document.createElement('sup');s.className='cref';s.textContent='['+used.length+']';sp.replaceWith(m,s);
  });
  /* math to MathML (no fonts needed) and diagrams to inline SVG, so the file stands alone */
  const needMath=holder.querySelector('[data-tex]'),needDg=holder.querySelector('.dgm:not([data-lang="svg"])');
  if(needMath&&!window.katex)await loadLib('katex');
  if(needDg&&!window.mermaid)await loadLib('mermaid');
  holder.querySelectorAll('[data-tex]').forEach(el=>{
    try{el.innerHTML=window.katex.renderToString(el.dataset.tex,{output:'mathml',displayMode:el.classList.contains('mathb'),throwOnError:false});}catch(e){el.textContent=el.dataset.tex}
    el.removeAttribute('data-tex');
  });
  let k=0;
  for(const el of holder.querySelectorAll('.dgm')){
    const src=el.dataset.src||'';
    if(el.dataset.lang==='svg'){const r=svgToImg(src,'light');if(r.err){const pre=document.createElement('pre');pre.textContent=src;el.replaceChildren(pre)}else el.innerHTML='<img alt="" src="'+r.url+'" style="width:'+r.w+'px;max-width:100%;height:auto">';el.removeAttribute('data-src');el.removeAttribute('data-lang');continue}
    try{
      window.mermaid.initialize({startOnLoad:false,theme:'default',securityLevel:'strict'});
      const r=await window.mermaid.render('exp'+Date.now()+'_'+(k++),src);el.innerHTML=r.svg;
    }catch(e){const pre=document.createElement('pre');pre.textContent=src;el.replaceChildren(pre)}
    el.removeAttribute('data-src');
  }
  let html='<h1>'+esc(n.title||'Untitled')+'</h1>'+holder.innerHTML;
  const loose=cm.filter(c=>!used.includes(c)),all=used.concat(loose);
  if(all.length){
    html+='<div class="cmts"><b>Comments</b><ol>'+all.map(c=>'<li>'+esc(c.text)+(c.replies||[]).map(r=>'<div class="rp">Reply: '+esc(r.text)+'</div>').join('')+'</li>').join('')+'</ol></div>';
  }
  return html;
}
async function noteExportHtmlDoc(n,files,opt){
  if(n.kind==='html')return n.html||'';
  opt=opt||{};
  const body=await noteExportHtmlBody(n,files);
  /* zero page margins stop the browser printing its own header and footer (title, address, page number, date);
     the margins are put back as padding on the text, repeated on every page */
  const pm=opt.paper==='a4'?'18mm':'0.7in';
  const page=opt.paper?`@page{size:${opt.paper==='a4'?'A4':'letter'};margin:0}`:'';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(n.title||'Untitled')+'</title>'
    +(opt.fonts?'<link rel="stylesheet" href="css/fonts.css">':'')
    +'<style>'+EXP_CSS_BASE+(opt.fit?EXP_CSS_FIT:'')+page+(opt.paper?'.doc{max-width:none;margin:0;padding:'+pm+';box-decoration-break:clone;-webkit-box-decoration-break:clone}':'')+'</style></head><body><div class="doc">'+body+'</div></body></html>';
}

/* ---------- downloads, clipboard, print ---------- */
function expDownload(name,blob){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
}
async function expPrint(n,paper,fit){
  if(n.kind==='html'){
    const fr=document.createElement('iframe');fr.setAttribute('sandbox','allow-scripts allow-modals');
    fr.style.cssText='position:fixed;right:0;bottom:0;width:800px;height:600px;border:0;visibility:hidden';
    const go='<script>addEventListener("load",function(){setTimeout(function(){print()},400)})<\/script>';
    fr.srcdoc=/<\/body>/i.test(n.html||'')?n.html.replace(/<\/body>(?![\s\S]*<\/body>)/i,go+'</body>'):(n.html||'')+go;
    document.body.appendChild(fr);setTimeout(()=>fr.remove(),120000);return;
  }
  const files=DEV.local.store.files;
  const doc=await noteExportHtmlDoc(n,files,{paper,fit,fonts:true});
  const fr=document.createElement('iframe');
  fr.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  fr.srcdoc=doc;document.body.appendChild(fr);
  await new Promise(r=>{fr.onload=r;setTimeout(r,4000)});
  try{await fr.contentWindow.document.fonts.ready}catch(e){}
  fr.contentWindow.focus();fr.contentWindow.print();
  setTimeout(()=>fr.remove(),60000);
}

/* ---------- zip (stored, no compression) ---------- */
const _crcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=_crcT[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0};
function makeZip(entries){
  const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  const d=new Date(),dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1)),dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate());
  for(const e of entries){
    const nm=enc.encode(e.name),crc=crc32(e.data),sz=e.data.length;
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(8,0,true);lh.setUint16(10,dt,true);lh.setUint16(12,dd,true);lh.setUint32(14,crc,true);lh.setUint32(18,sz,true);lh.setUint32(22,sz,true);lh.setUint16(26,nm.length,true);lh.setUint16(28,0,true);
    parts.push(new Uint8Array(lh.buffer),nm,e.data);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(10,0,true);ch.setUint16(12,dt,true);ch.setUint16(14,dd,true);ch.setUint32(16,crc,true);ch.setUint32(20,sz,true);ch.setUint32(24,sz,true);ch.setUint16(28,nm.length,true);ch.setUint32(42,off,true);
    cen.push(new Uint8Array(ch.buffer),nm);
    off+=30+nm.length+sz;
  }
  const cl=cen.reduce((a,b)=>a+b.length,0),end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,entries.length,true);end.setUint16(10,entries.length,true);end.setUint32(12,cl,true);end.setUint32(16,off,true);
  return new Blob([...parts,...cen,new Uint8Array(end.buffer)],{type:'application/zip'});
}

/* ---------- whole notebooks ---------- */
function expNotes(scope){
  const S=DEV.local.store,nbIds=scope==='all'?Object.values(S.nbs).filter(b=>!b.gone&&b.state!=='trashed').map(b=>b.id):[APP.st.nb];
  const keep=new Set(nbIds);
  const notes=Object.values(S.notes).filter(n=>!n.gone&&n.state!=='trashed'&&keep.has(n.nb));
  const sub={nbs:{},notes:{}};nbIds.forEach(id=>{if(S.nbs[id])sub.nbs[id]=S.nbs[id]});notes.forEach(n=>sub.notes[n.id]=n);
  return {notes,lay:layoutPaths(sub)};
}
function b64ToU8(d){const b=atob(d.slice(d.indexOf(',')+1)),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
async function expCollect(scope,kind){
  const S=DEV.local.store,{notes,lay}=expNotes(scope),enc=new TextEncoder(),out=[],att=new Set();
  for(const n of notes){
    const p=lay.note[n.id];if(!p)continue;
    n.blocks.forEach(b=>{if(b.k==='img'&&S.files[b.src])att.add(b.src)});
    if(kind==='md')out.push({name:p,data:enc.encode(noteExportMd(n,'../'))});
    else out.push({name:p.replace(/\.md$/i,'.html'),data:enc.encode(await noteExportHtmlDoc(n,S.files,{fit:false}))});
  }
  if(kind==='md')att.forEach(h=>{const f=S.files[h];out.push({name:'attachments/'+h+'.'+(ATT_EXT[f.mime]||'png'),data:b64ToU8(f.data)})});
  return out;
}
async function expFolder(scope,kind,msg){
  msg('Preparing files…');
  const files=await expCollect(scope,kind);
  if(!files.length){msg('Nothing to export.');return}
  if(window.showDirectoryPicker){
    let root;try{root=await window.showDirectoryPicker({mode:'readwrite'})}catch(e){msg('Cancelled.');return}
    for(const f of files){
      const parts=f.name.split('/');let dir=root;
      for(const d of parts.slice(0,-1))dir=await dir.getDirectoryHandle(d,{create:true});
      const fh=await dir.getFileHandle(parts[parts.length-1],{create:true}),w=await fh.createWritable();await w.write(f.data);await w.close();
    }
    msg('Saved '+files.length+' files to the folder you chose.');
  }else{
    expDownload('Notes export ('+(kind==='md'?'markdown':'html')+').zip',makeZip(files));
    msg('Downloaded a zip with '+files.length+' files. Unzip it to get the folders.');
  }
}

/* ---------- dialog ---------- */
function openExport(){
  if(document.getElementById('setov'))return;
  if(APP&&APP.closeMenus)APP.closeMenus();
  const S=DEV.local.store,n=APP&&S.notes[APP.st.note],nb=APP&&S.nbs[APP.st.nb],kind=APP&&APP.k;
  const o=document.createElement('div');o.id='setov';o.dataset.theme=kind==='eink'?'light':(APP&&APP.themeNow?APP.themeNow():'dark');if(kind==='eink')o.className='eink';
  const btn=(id,t,d)=>`<button class="setb" id="${id}" type="button" style="text-align:left;height:auto;min-height:40px;padding:8px 12px;width:100%;margin:0 0 6px"><b>${t}</b>${d?`<br><small style="font-weight:400;opacity:.75">${d}</small>`:''}</button>`;
  o.innerHTML=`<div class="setbox" role="dialog" aria-modal="true" aria-label="Export"><div class="seth"><b>Export</b><button class="setx" id="set-x" type="button">Close</button></div>
<p class="setn">Comments are included in the same file. Trash is never exported.</p>
<div class="lbl" style="font-weight:700;margin:6px 0">This page${n?': '+esc(n.title||'Untitled'):''}</div>
${n?btn('ex-md','Markdown file','.md, comments as footnotes')+btn('ex-cp','Copy to clipboard','markdown text')
+btn('ex-lf','PDF, US Letter, auto-fit','scaled so nothing is cut off')+btn('ex-lp','PDF, US Letter, plain','as it is, no scaling')
+btn('ex-af','PDF, A4, auto-fit','scaled so nothing is cut off')+btn('ex-ap','PDF, A4, plain','as it is, no scaling')
+btn('ex-html','Single HTML file','opens in any browser'):'<p class="setn">Open a page to export it.</p>'}
<div class="lbl" style="font-weight:700;margin:12px 0 6px">Many pages</div>
<div class="setr" style="margin-bottom:8px"><span>Which</span><select id="ex-scope"><option value="nb">This notebook${nb?': '+esc(nb.name):''}</option><option value="all">All notebooks</option></select></div>
${btn('ex-fmd','Folder of markdown files',window.showDirectoryPicker?'you choose the folder; images in attachments/':'downloads a zip, unzip for folders')+btn('ex-fhtml','Folder of HTML files',window.showDirectoryPicker?'you choose the folder':'downloads a zip, unzip for folders')}
<div class="setm" id="ex-msg" role="status">${window.showDirectoryPicker?'':'This browser cannot write to a folder directly, so folders come as a zip. PDF opens the print dialog: choose Save as PDF.'}</div></div>`;
  document.body.appendChild(o);
  const msg=t=>{o.querySelector('#ex-msg').textContent=t};
  o.addEventListener('click',e=>{if(e.target===o)closeSettings()});
  o.querySelector('#set-x').onclick=closeSettings;
  const on=(id,fn)=>{const b=o.querySelector('#'+id);if(b)b.onclick=async()=>{try{await fn()}catch(e){msg('Export failed: '+String(e.message||e).slice(0,140))}}};
  if(n){
    const base=extSafe(n.title);
    on('ex-md',()=>{expDownload(base+'.md',new Blob([noteExportMd(n,'')],{type:'text/markdown'}));msg('Downloaded '+base+'.md (images stay out; use Folder export to get them).')});
    on('ex-cp',async()=>{await navigator.clipboard.writeText(noteExportMd(n,''));msg('Copied to the clipboard.')});
    on('ex-lf',async()=>{msg('Opening print dialog…');await expPrint(n,'letter',true)});
    on('ex-lp',async()=>{msg('Opening print dialog…');await expPrint(n,'letter',false)});
    on('ex-af',async()=>{msg('Opening print dialog…');await expPrint(n,'a4',true)});
    on('ex-ap',async()=>{msg('Opening print dialog…');await expPrint(n,'a4',false)});
    on('ex-html',async()=>{expDownload(base+'.html',new Blob([await noteExportHtmlDoc(n,S.files,{fit:true})],{type:'text/html'}));msg('Downloaded '+base+'.html.')});
  }
  const sc=()=>o.querySelector('#ex-scope').value;
  on('ex-fmd',()=>expFolder(sc(),'md',msg));
  on('ex-fhtml',()=>expFolder(sc(),'html',msg));
}
