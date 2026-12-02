'use strict';
/* ============ helpers ============ */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const escA=s=>esc(s).replace(/"/g,'&quot;');
const uid=p=>p+Math.random().toString(36).slice(2,8);
const clone=o=>JSON.parse(JSON.stringify(o));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const NOW=Date.now(), H=3600e3, D=24*H;
const bus={h:{},on(e,f){(this.h[e]=this.h[e]||[]).push(f)},emit(e,a){(this.h[e]||[]).forEach(f=>f(a))}};

/* ============ symbol library: geometry + engineering ============ */
const poly=(n,r,rot=-90)=>Array.from({length:n},(_,i)=>{const a=(rot+i*360/n)*Math.PI/180;return (12+r*Math.cos(a)).toFixed(2)+','+(12+r*Math.sin(a)).toFixed(2)}).join(' ');
const star=(n,ro,ri)=>{const p=[];for(let i=0;i<n*2;i++){const r=i%2?ri:ro,a=(-90+i*180/n)*Math.PI/180;p.push((12+r*Math.cos(a)).toFixed(2)+','+(12+r*Math.sin(a)).toFixed(2))}return p.join(' ')};
const gearPts=(n,ro,ri)=>{const s=2*Math.PI/n,p=[];for(let i=0;i<n;i++){const b=i*s;[[ri,0],[ro,.16],[ro,.4],[ri,.56]].forEach(([r,f])=>{const a=b+f*s-Math.PI/2;p.push((12+r*Math.cos(a)).toFixed(2)+','+(12+r*Math.sin(a)).toFixed(2))})}return p.join(' ')};
const O='fill="none" stroke-width="2.4"';
const E=s=>'<g fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+s+'</g>';
const SYMS=[
 ['circle','Circle','<circle cx="12" cy="12" r="9.5"/>','Shapes'],
 ['ring','Ring','<circle cx="12" cy="12" r="8.3" '+O+'/>','Shapes'],
 ['square','Square','<rect x="3" y="3" width="18" height="18" rx="2.5"/>','Shapes'],
 ['square-o','Square outline','<rect x="4.2" y="4.2" width="15.6" height="15.6" rx="2" '+O+'/>','Shapes'],
 ['diamond','Diamond','<polygon points="12,1.5 22.5,12 12,22.5 1.5,12"/>','Shapes'],
 ['diamond-o','Diamond outline','<polygon points="12,3.6 20.4,12 12,20.4 3.6,12" '+O+'/>','Shapes'],
 ['tri','Triangle','<polygon points="12,2.5 22.5,21 1.5,21"/>','Shapes'],
 ['tri-o','Triangle outline','<polygon points="12,4.6 20.4,19.4 3.6,19.4" '+O+'/>','Shapes'],
 ['tri-d','Triangle down','<polygon points="1.5,3 22.5,3 12,21.5"/>','Shapes'],
 ['pent','Pentagon','<polygon points="'+poly(5,10.5)+'"/>','Shapes'],
 ['hex','Hexagon','<polygon points="'+poly(6,10.5)+'"/>','Shapes'],
 ['hex-o','Hexagon outline','<polygon points="'+poly(6,8.4)+'" '+O+'/>','Shapes'],
 ['oct','Octagon','<polygon points="'+poly(8,10.8,-67.5)+'"/>','Shapes'],
 ['star','Star','<polygon points="'+star(5,11,4.7)+'"/>','Shapes'],
 ['spark','Sparkle','<polygon points="'+star(4,11.5,3.2)+'"/>','Shapes'],
 ['plus','Plus','<path d="M9 2.5h6V9h6.5v6H15v6.5H9V15H2.5V9H9z"/>','Shapes'],
 ['cross','Cross','<path transform="rotate(45 12 12)" d="M9 2.5h6V9h6.5v6H15v6.5H9V15H2.5V9H9z"/>','Shapes'],
 ['half','Half circle','<path d="M12 3a9 9 0 0 0 0 18z"/><circle cx="12" cy="12" r="9" fill="none" stroke-width="2"/>','Shapes'],
 ['quarter','Quarter','<path d="M12 12V3a9 9 0 0 1 9 9z"/><circle cx="12" cy="12" r="9" fill="none" stroke-width="2"/>','Shapes'],
 ['moon','Crescent','<path d="M15.5 3A9.5 9.5 0 1 0 21 15.5 7.6 7.6 0 0 1 15.5 3z"/>','Shapes'],
 ['target','Target','<circle cx="12" cy="12" r="8.8" '+O+'/><circle cx="12" cy="12" r="3.8"/>','Shapes'],
 ['stripes','Stripes','<rect x="3" y="3.5" width="18" height="4" rx="1"/><rect x="3" y="10" width="18" height="4" rx="1"/><rect x="3" y="16.5" width="18" height="4" rx="1"/>','Shapes'],
 ['dots','Four dots','<circle cx="7.2" cy="7.2" r="3.8"/><circle cx="16.8" cy="7.2" r="3.8"/><circle cx="7.2" cy="16.8" r="3.8"/><circle cx="16.8" cy="16.8" r="3.8"/>','Shapes'],
 ['bowtie','Bowtie','<path d="M2.5 4h19L2.5 20h19z"/>','Shapes'],
 /* electrical */
 ['resistor','Resistor',E('<path d="M2 12h3l2-5 3 10 3-10 3 10 2-5h4"/>'),'Electrical'],
 ['capacitor','Capacitor',E('<path d="M2 12h8M14 12h8M10 5v14M14 5v14"/>'),'Electrical'],
 ['inductor','Inductor',E('<path d="M2 16h2a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0h2"/>'),'Electrical'],
 ['ground','Ground',E('<path d="M12 3v8M5 11h14M8 15h8M10.5 19h3"/>'),'Electrical'],
 ['battery','Battery',E('<path d="M2.5 8h16.5v8H2.5zM21.5 10.5v3M7 12h4M9 10v4"/>'),'Electrical'],
 ['diode','Diode',E('<path d="M2 12h6M16 12h6M8 6l8 6-8 6zM16 6v12"/>'),'Electrical'],
 ['opamp','Op-amp',E('<path d="M5 4v16l15-8zM1.5 8.5H5M1.5 15.5H5M20 12h2.5M7 9.5h3M8.5 8v3M7 15h3"/>'),'Electrical'],
 ['switch','Switch',E('<path d="M2 15h5M17 15h5M7 15l9-7"/><circle cx="7" cy="15" r="1"/><circle cx="17" cy="15" r="1"/>'),'Electrical'],
 ['zap','Power',E('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),'Electrical'],
 ['sine','AC signal',E('<path d="M2 12c3-9 6-9 10 0s7 9 10 0"/>'),'Electrical'],
 ['chip','Chip',E('<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="10" y="10" width="4" height="4"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>'),'Electrical'],
 ['bulb','Light bulb',E('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3z"/>'),'Electrical'],
 ['antenna','Antenna',E('<path d="M12 11v10M8 21h8M7 9a7 7 0 0 1 10 0M4.5 6.5a11 11 0 0 1 15 0"/><circle cx="12" cy="10" r="1.4"/>'),'Electrical'],
 ['pcb','Circuit trace',E('<circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h10M5 8v6l4 4h8"/>'),'Electrical'],
 /* mechanical */
 ['gear','Gear',E('<polygon points="'+gearPts(8,10.5,7.6)+'"/><circle cx="12" cy="12" r="3"/>'),'Mechanical'],
 ['nut','Hex nut',E('<polygon points="'+poly(6,9.8)+'"/><circle cx="12" cy="12" r="3.6"/>'),'Mechanical'],
 ['spring','Spring',E('<path d="M12 2v3l-6 2.5 12 3-12 3 12 3-6 2.5v3"/>'),'Mechanical'],
 ['pulley','Pulley',E('<circle cx="12" cy="10" r="5"/><circle cx="12" cy="10" r="1.4"/><path d="M7 10v10M17 10v6"/><path d="M15 16h4v4h-4z"/>'),'Mechanical'],
 ['piston','Piston',E('<path d="M3 6h13v12H3zM9 6v12M9 12h13"/>'),'Mechanical'],
 ['rocket','Rocket',E('<path d="M12 2c4 3 6 7 6 11l-3 3H9l-3-3c0-4 2-8 6-11zM9 16l-3 4M15 16l3 4"/><circle cx="12" cy="9.5" r="1.4"/>'),'Mechanical'],
 ['flame','Heat',E('<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 2 1.5 2.5 2 2.5-1-3 0-6 1-9.5z"/>'),'Mechanical'],
 ['thermo','Thermometer',E('<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/>'),'Mechanical'],
 ['droplet','Fluids',E('<path d="M12 3l6 9a6.5 6.5 0 1 1-12 0z"/>'),'Mechanical'],
 ['feedback','Control loop',E('<rect x="8" y="8" width="8" height="8" rx="1"/><path d="M2 12h6M16 12h6M19 12v7H5v-5"/>'),'Mechanical'],
 /* structural */
 ['ibeam','I-beam',E('<path d="M5 4h14M5 20h14M12 4v16"/>'),'Structural'],
 ['truss','Truss',E('<path d="M3 17h18M3 17l9-11 9 11M12 6v11M7.5 17L12 6M16.5 17L12 6"/>'),'Structural'],
 ['pinsup','Pin support',E('<path d="M12 6l6 9H6zM3 15h18M5 19l-2 2M10 19l-2 2M15 19l-2 2M20 19l-2 2"/><circle cx="12" cy="4.6" r="1.5"/>'),'Structural'],
 ['fixsup','Fixed support',E('<path d="M7 3v18M7 7l-4 3M7 12l-4 3M7 17l-4 3M7 12h15"/>'),'Structural'],
 ['bridge','Bridge',E('<path d="M2 15h20M5 15V8M19 15V8M5 8c2 5 5 7 7 7s5-2 7-7M2 19h20"/>'),'Structural'],
 ['arch','Arch',E('<path d="M3 20V12a9 9 0 0 1 18 0v8M8 20v-8a4 4 0 0 1 8 0v8"/>'),'Structural'],
 ['cube','3D',E('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>'),'Structural'],
 ['ruler','Ruler',E('<path d="M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l2 2M13 6l2 2"/>'),'Structural'],
 ['setsq','Set square',E('<path d="M4 4v16h16zM4 15h5v5"/>'),'Structural'],
 ['compass','Compass',E('<circle cx="12" cy="4" r="1.5"/><path d="M12 5.5L6 21M12 5.5L18 21M8.5 15h7"/>'),'Structural'],
 /* math & physics */
 ['sigma','Sigma',E('<path d="M18 5H6l6 7-6 7h12"/>'),'Math & physics'],
 ['integral','Integral',E('<path d="M15.5 3.5c-2.3-1-3.8.2-3.8 2.5v12c0 2.3-1.5 3.5-3.7 2.5"/>'),'Math & physics'],
 ['pi','Pi',E('<path d="M4 7h16M8 7v12M16 7v10c0 1.5 1 2 2.5 2"/>'),'Math & physics'],
 ['lambda','Lambda',E('<path d="M8 4h3l7 16M12.5 12.5L6.5 20"/>'),'Math & physics'],
 ['omega','Omega',E('<path d="M3 19h5c-3-2-4-4-4-7a8 8 0 0 1 16 0c0 3-1 5-4 7h5"/>'),'Math & physics'],
 ['vector','Vector',E('<path d="M4 20L19 5M11 5h8v8"/>'),'Math & physics'],
 ['infinity','Infinity',E('<path d="M12 12c-2-3-3.5-4-5.5-4a4 4 0 0 0 0 8c2 0 3.5-1 5.5-4s3.5-4 5.5-4a4 4 0 0 1 0 8c-2 0-3.5-1-5.5-4z"/>'),'Math & physics'],
 ['atom','Atom',E('<ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/><circle cx="12" cy="12" r="1.3"/>'),'Math & physics'],
 ['plot','Plot',E('<path d="M4 3v17h17M7 17c2-1 3-8 6-8s4 5 7 4"/>'),'Math & physics'],
 ['matrix','Matrix',E('<path d="M8 4H5v16h3M16 4h3v16h-3M10 9h4M10 15h4"/>'),'Math & physics'],
 ['magnet','Magnet',E('<path d="M5 3v9a7 7 0 0 0 14 0V3h-4v9a3 3 0 0 1-6 0V3z"/>'),'Math & physics'],
 ['lens','Optics',E('<path d="M12 3c4 3 4 15 0 18-4-3-4-15 0-18zM3 12h18"/>'),'Math & physics'],
 ['bars','Bar chart',E('<path d="M4 3v17h17M8 16v-5M12 16V8M16 16v-8"/>'),'Math & physics'],
 /* other */
 ['flask','Chemistry',E('<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 14h9"/>'),'Other'],
 ['code','Code',E('<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>'),'Other'],
 ['database','Database',E('<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'),'Other']
];
const SYM_GROUPS=['Shapes','Electrical','Mechanical','Structural','Math & physics','Other'];
const symSvg=(id,px=24)=>{const s=SYMS.find(x=>x[0]===id)||SYMS[0];return `<svg class="sym" width="${px}" height="${px}" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="0" stroke-linejoin="round" aria-hidden="true">${s[2]}</svg>`};
const symName=id=>(SYMS.find(x=>x[0]===id)||SYMS[0])[1];

/* ============ notebook identity ============ */
const NB_COLORS=10;
const nbColor=nb=>'var(--nc'+((Math.round(nb.cidx!=null?nb.cidx:(nb.seq||0)))%NB_COLORS)+')';
const isLiveNb=n=>!!n&&!n.gone&&!n.state;
const liveNotes=S=>Object.values(S.notes).filter(n=>!n.gone&&!n.state&&isLiveNb(S.nbs[n.nb]));
const autoShort=name=>(name||'').replace(/[^A-Za-z0-9]/g,'').slice(0,3).toUpperCase();
const nbCode=nb=>(nb.short&&nb.short.trim())?nb.short.trim().toUpperCase().slice(0,4):(autoShort(nb.name)||'NEW');
const relTime=ms=>{const s=(Date.now()-ms)/1000;return s<60?'just now':s<3600?Math.round(s/60)+' min ago':s<86400?Math.round(s/3600)+' h ago':dayLabel(ms).toLowerCase()};

/* ============ markdown <-> blocks ============ */
const LIST_STYLES=[['num','Numbers','1.  2.  3.'],['legal','Legal','1.  1.1  1.1.1'],['outline','Outline','1.  a.  i.'],['alpha','Letters','a.  b.  c.'],['roman','Roman','i.  ii.  iii.']];
const TBL_SEP=/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const splitRow=s=>s.trim().replace(/^\|/,'').replace(/\|$/,'').split(/(?<!\\)\|/).map(c=>c.trim().replace(/\\\|/g,'|'));
function parseBlockMd(t){
  let m;
  if(t==='---'||t==='***') return {k:'hr',x:''};
  if(m=t.match(/^(#{1,3}) (.*)$/s)) return {k:'h'+m[1].length,x:m[2]};
  if(m=t.match(/^> ?(.*)$/s)) return {k:'q',x:m[1]};
  return {k:'p',x:t};
}
function mergeCode(bl){
  const out=[];
  bl.forEach(b=>{const p=out[out.length-1];if(b.k==='code'&&p&&p.k==='code'&&(p.lang||'')===(b.lang||''))p.x+='\n'+b.x;else out.push(b)});
  return out;
}
function mdToBlocks(md){
  const L=md.replace(/\r/g,'').split('\n'),out=[];let i=0,pendLs=null,unit=0;
  const push=b=>{b.id=uid('b');out.push(b);return b};
  while(i<L.length){
    const l=L[i];let m;
    if(/^\s*$/.test(l)){i++;unit=0;continue}
    if(m=l.match(/^<!--list-style:(\w+)-->\s*$/)){pendLs=m[1];i++;continue}
    if(m=l.match(/^```\s*([\w+#.-]*)/)){
      let j=i+1;const buf=[];while(j<L.length&&!/^```/.test(L[j]))buf.push(L[j++]);
      const lang=(m[1]||'').toLowerCase(),src=buf.join('\n');
      if(lang==='mermaid')push({k:'diagram',x:src});
      else if(lang==='math'||lang==='latex'||lang==='tex')push({k:'math',x:src});
      else push({k:'code',lang:m[1]||'',x:src});
      i=j+1;continue;
    }
    if(/^\s*\$\$/.test(l)){
      const one=l.match(/^\s*\$\$(.+)\$\$\s*$/);if(one){push({k:'math',x:one[1].trim()});i++;continue}
      let j=i+1;const buf=[l.replace(/^\s*\$\$/,'')];
      while(j<L.length&&!/\$\$\s*$/.test(L[j]))buf.push(L[j++]);
      if(j<L.length)buf.push(L[j].replace(/\$\$\s*$/,''));
      push({k:'math',x:buf.join('\n').trim()});i=j+1;continue;
    }
    if(m=l.match(/^\s*\\begin\{([a-zA-Z*]+)\}/)){
      let j=i;const buf=[];
      while(j<L.length){buf.push(L[j]);if(L[j].includes('\\end{'+m[1]+'}')){j++;break}j++}
      push({k:'math',x:buf.join('\n').trim()});i=j;continue;
    }
    if(/^\s*\|/.test(l)&&i+1<L.length&&TBL_SEP.test(L[i+1])){
      const head=splitRow(l),al=splitRow(L[i+1]).map(c=>/^:-+:$/.test(c)?'c':/-:$/.test(c)?'r':/^:-/.test(c)?'l':'');
      const rows=[head];let j=i+2;
      while(j<L.length&&/\|/.test(L[j])&&L[j].trim())rows.push(splitRow(L[j++]));
      const w=Math.max(...rows.map(r=>r.length));
      push({k:'table',align:Array.from({length:w},(_,c)=>al[c]||''),rows:rows.map(r=>({id:uid('r'),c:Array.from({length:w},(_,c)=>r[c]||'')}))});
      i=j;continue;
    }
    if(m=l.match(/^!\[(.*?)\]\(attachments\/([^\s).]+)\.?(\w*)(?:\s+"([^"]*)")?\)\s*$/)){
      push({k:'img',cap:m[1],src:m[2],ext:m[3]||'png',w:m[4]||'full'});i++;continue;
    }
    if(m=l.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/)){
      const ind=m[1].replace(/\t/g,'    ').length;
      if(ind>0&&!unit)unit=ind;
      const lv=ind?Math.min(5,Math.floor(ind/(unit||2))):0,ord=/\d/.test(m[2]);
      let task=m[3].match(/^\[( |x|X)\] (.*)$/);
      if(task&&!ord)push({k:'task',x:task[2],done:task[1]!==' ',lv});
      else{const b=push({k:ord?'ol':'ul',x:m[3],lv});if(lv===0&&ord&&pendLs){b.ls=pendLs}}
      pendLs=null;i++;continue;
    }
    const b=push(parseBlockMd(l));i++;unit=0;
  }
  return mergeCode(out);
}
const PRE={p:'',h1:'# ',h2:'## ',h3:'### ',q:'> '};
const tblMd=b=>{
  const w=Math.max(1,...b.rows.map(r=>r.c.length)),cell=c=>String(c||'').replace(/\|/g,'\\|');
  const line=r=>'| '+Array.from({length:w},(_,i)=>cell(r.c[i])).join(' | ')+' |';
  const sep='| '+Array.from({length:w},(_,i)=>({c:':---:',r:'---:',l:':---'}[b.align&&b.align[i]]||'---')).join(' | ')+' |';
  return [line(b.rows[0]),sep,...b.rows.slice(1).map(line)].join('\n');
};
function blockMd(b){
  const ind=' '.repeat(4*(b.lv||0));
  switch(b.k){
   case 'hr':return '---';
   case 'code':return '```'+(b.lang||'')+'\n'+b.x+'\n```';
   case 'diagram':return '```mermaid\n'+b.x+'\n```';
   case 'math':return '$$\n'+b.x+'\n$$';
   case 'table':return tblMd(b);
   case 'img':return '!['+(b.cap||'')+'](attachments/'+b.src+'.'+(b.ext||'png')+(b.w&&b.w!=='full'?' "'+b.w+'"':'')+')';
   case 'task':return ind+'- ['+(b.done?'x':' ')+'] '+b.x;
   case 'ul':return ind+'- '+b.x;
   case 'ol':return ind+'1. '+b.x;
   default:return PRE[b.k]+b.x;
  }
}
const isList=b=>b&&(b.k==='ul'||b.k==='ol'||b.k==='task');
function noteMd(n){
  let out='# '+n.title+'\n\n',prev=null;
  n.blocks.forEach((b,i)=>{
    let pre='';
    if(b.k==='ol'&&b.ls&&b.ls!=='num'&&(!prev||!isList(prev)||(b.lv||0)===0&&prev.k!=='ol'))pre='<!--list-style:'+b.ls+'-->\n';
    out+=(i?(prev&&isList(prev)&&isList(b)?'\n':'\n\n'):'')+pre+blockMd(b);prev=b;
  });
  return out+'\n';
}
function mdInline(s){
  const st=[],lit=[],mt=[];
  s=s.replace(/`([^`]+)`/g,(m,a)=>{st.push(a);return '\u0001'+(st.length-1)+'\u0002'});
  s=s.replace(/(^|[^\\$])\$(?!\s)((?:[^$\\\n]|\\.)*?[^\s\\$])\$(?!\d)/g,(m,pre,tex)=>{mt.push(tex);return pre+'\u0005'+(mt.length-1)+'\u0006'});
  s=s.replace(/\\([\\*`~=<>_$])/g,(m,a)=>{lit.push(a);return '\u0003'+(lit.length-1)+'\u0004'});
  s=esc(s);
  s=s.replace(/&lt;!--(c\w+)--&gt;([\s\S]*?)&lt;!--\/\1--&gt;/g,'<span class="cmk" data-c="$1">$2</span>');
  s=s.replace(/\[([^\]]+)\]\(([^)\s]*)\)/g,'<a class="wl" href="$2" onclick="return false">$1</a>');
  s=s.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/~~(.+?)~~/g,'<s>$1</s>').replace(/==(.+?)==/g,'<mark class="hl">$1</mark>');
  s=s.replace(/(^|[^*\w])\*([^*\s](?:[^*]*[^*\s])?)\*(?!\*)/g,'$1<em>$2</em>').replace(/(^|[^\w])_([^_\s](?:[^_]*[^_\s])?)_(?!\w)/g,'$1<em>$2</em>');
  s=s.replace(/\u0003(\d+)\u0004/g,(m,i)=>esc(lit[i])).replace(/\u0001(\d+)\u0002/g,(m,i)=>'<code>'+esc(st[i])+'</code>');
  s=s.replace(/\u0005(\d+)\u0006/g,(m,i)=>'<span class="math" data-tex="'+escA(mt[i])+'" contenteditable="false">$'+esc(mt[i])+'$</span>');
  return s;
}
const SKIP_UI=c=>c.classList&&(c.classList.contains('chip')||c.classList.contains('thr')||c.classList.contains('cpy'))||(c.dataset&&c.dataset.ui!==undefined);
function domInlineToMd(n,raw){
  let s='';
  n.childNodes.forEach(c=>{
    if(c.nodeType===3){let t=c.nodeValue.replace(/[\u200B\u2060]/g,'').replace(/\u00A0/g,' ');if(!raw)t=t.replace(/\\/g,'\\\\').replace(/\*/g,'\\*').replace(/`/g,'\\`').replace(/\$/g,'\\$').replace(/~~/g,'\\~\\~').replace(/==/g,'\\=\\=').replace(/<!--/g,'\\<!--');s+=t;return}
    if(c.nodeType!==1)return;
    const t=c.tagName;
    if(SKIP_UI(c))return;
    if(t==='BR'){s+=raw?'\n':' ';return}
    if(t==='CODE'){s+='`'+c.textContent.replace(/[\u200B\u2060]/g,'')+'`';return}
    if(t==='SPAN'&&c.classList.contains('math')){s+='$'+(c.dataset.tex||'')+'$';return}
    const i=domInlineToMd(c,raw);
    if(t==='A')s+='['+i+']('+(c.getAttribute('href')||'#')+')';
    else if(t==='STRONG'||t==='B')s+='**'+i+'**';
    else if(t==='EM'||t==='I')s+='*'+i+'*';
    else if(t==='S'||t==='STRIKE'||t==='DEL')s+='~~'+i+'~~';
    else if(t==='MARK')s+='=='+i+'==';
    else if(t==='SPAN'&&c.dataset.c)s+='<!--'+c.dataset.c+'-->'+i+'<!--/'+c.dataset.c+'-->';
    else s+=i;
  });
  return s;
}
const plain=md=>String(md||'').replace(/<!--\/?c\w+-->/g,'').replace(/[*_~=`$]/g,'');
const blockText=b=>b.rows?b.rows.map(r=>r.c.map(plain).join(' ')).join(' '):plain(b.x||'')+' '+plain(b.cap||'');
const noteText=n=>n.title+' '+n.blocks.map(blockText).join(' ');
const notePreview=n=>{const b=n.blocks.find(b=>(b.x||b.rows)&&b.k!=='code'&&b.k!=='math'&&b.k!=='diagram');return b?(b.rows?'Table: '+plain(b.rows[0].c.join(', ')):plain(b.x)):'Empty note'};
const outlineOf=n=>n.blocks.filter(b=>/^h[1-3]$/.test(b.k)&&plain(b.x).trim()).map(b=>({id:b.id,lv:+b.k[1],t:plain(b.x)}));

/* ============ semantic HTML <-> blocks (all three editors) ============ */
const listTag=k=>k==='ol'?'ol':'ul';
function blocksToHtml(n,files){
  let h='';const open=[];
  const attrs=b=>` data-id="${b.id}"${b.cf?` data-cf="${esc(b.cf)}"`:''}`;
  const lopen=(b,lv)=>lv===0&&b.k==='ol'?`<ol class="ls-${b.ls||'num'}">`:`<${listTag(b.k)}>`;
  const closeAll=()=>{while(open.length){h+='</li></'+listTag(open.pop())+'>'}};
  n.blocks.forEach(b=>{
    if(b.k==='ul'||b.k==='ol'){
      const lv=Math.min(b.lv||0,open.length);
      if(!open.length||lv>=open.length){open.push(b.k);h+=lopen(b,open.length-1)+`<li${attrs(b)}>`}
      else{
        while(open.length-1>lv){h+='</li></'+listTag(open.pop())+'>'}
        if(listTag(open[lv])!==listTag(b.k)){h+='</li></'+listTag(open[lv])+'>';open[lv]=b.k;h+=lopen(b,lv)+`<li${attrs(b)}>`}
        else h+=`</li><li${attrs(b)}>`;
      }
      h+=mdInline(b.x)||'<br>';return;
    }
    closeAll();
    const a=attrs(b);
    switch(b.k){
     case 'hr':h+=`<hr${a}>`;break;
     case 'code':h+=`<pre${a} data-lang="${escA(b.lang||'')}">${esc(b.x)||'<br>'}</pre>`;break;
     case 'q':h+=`<blockquote${a}>${mdInline(b.x)||'<br>'}</blockquote>`;break;
     case 'task':h+=`<p class="task" data-done="${b.done?1:0}" data-lv="${b.lv||0}"${a}>${mdInline(b.x)||'<br>'}</p>`;break;
     case 'math':h+=`<div class="mathb"${a} data-tex="${escA(b.x)}" contenteditable="false"></div>`;break;
     case 'diagram':h+=`<div class="dgm"${a} data-src="${escA(b.x)}" contenteditable="false"></div>`;break;
     case 'img':{
       const f=files&&files[b.src];
       h+=`<figure class="img"${a} data-src="${b.src}" data-ext="${b.ext||'png'}" data-w="${b.w||'full'}" contenteditable="false">${f?`<img src="${f.data}" alt="">`:'<div class="img-missing">Image not downloaded yet</div>'}<figcaption contenteditable="true" data-ph="Add a caption">${mdInline(b.cap||'')}</figcaption></figure>`;break}
     case 'table':{
       const w=Math.max(1,...b.rows.map(r=>r.c.length));
       h+=`<div class="tw"${a} contenteditable="false"><table class="mdt" data-align="${(b.align||[]).join(',')}">`+b.rows.map((r,ri)=>`<tr data-id="${r.id||uid('r')}"${r.cf?` data-cf="${esc(r.cf)}"`:''}>`+Array.from({length:w},(_,c)=>{const al=(b.align||[])[c];return `<${ri?'td':'th'} contenteditable="true"${al?` style="text-align:${al==='c'?'center':al==='r'?'right':'left'}"`:''}>${mdInline(r.c[c]||'')||'<br>'}</${ri?'td':'th'}>`}).join('')+'</tr>').join('')+'</table></div>';break}
     case 'h1':case 'h2':case 'h3':h+=`<${b.k}${a}>${mdInline(b.x)||'<br>'}</${b.k}>`;break;
     default:h+=`<p${a}>${mdInline(b.x)||'<br>'}</p>`;
    }
  });
  closeAll();
  return h;
}
function htmlToBlocks(body){
  const seen=new Set(),out=[];
  const idOf=el=>{let id=el.dataset&&el.dataset.id;if(!id||seen.has(id)){id=uid(el.tagName==='TR'?'r':'b');if(el.dataset)el.dataset.id=id}seen.add(id);return id};
  const inl=el=>{const c=el.cloneNode(true);c.querySelectorAll('ul,ol,[data-ui]').forEach(x=>x.remove());return domInlineToMd(c).replace(/\s+$/,'')};
  const cf=(el,b)=>{if(el.dataset&&el.dataset.cf)b.cf=el.dataset.cf;return b};
  const listBlocks=(list,lv)=>{
    const k=list.tagName==='UL'?'ul':'ol';
    [...list.children].forEach((li,i)=>{
      if(li.tagName==='UL'||li.tagName==='OL'){listBlocks(li,lv+1);return}   // browsers may nest a list straight inside a list
      if(li.tagName!=='LI')return;
      const b={id:idOf(li),k,lv,x:inl(li)};
      if(lv===0&&i===0&&k==='ol'){const m=list.className.match(/ls-(\w+)/);if(m&&m[1]!=='num')b.ls=m[1]}
      out.push(cf(li,b));
      [...li.children].forEach(c=>{if(c.tagName==='UL'||c.tagName==='OL')listBlocks(c,lv+1)});
    });
  };
  [...body.children].forEach(el=>{
    const t=el.tagName,cl=el.classList;
    if(cl.contains('thr')||el.dataset.ui!==undefined)return;
    if(t==='UL'||t==='OL'){listBlocks(el,0);return}
    if(t==='HR'){out.push({id:idOf(el),k:'hr',x:''});return}
    if(t==='PRE'){out.push({id:idOf(el),k:'code',lang:el.dataset.lang||'',x:domInlineToMd(el,true).replace(/\n+$/,'')});return}
    if(t==='BLOCKQUOTE'){out.push(cf(el,{id:idOf(el),k:'q',x:inl(el)}));return}
    if(/^H[1-3]$/.test(t)){out.push(cf(el,{id:idOf(el),k:t.toLowerCase(),x:inl(el)}));return}
    if(cl.contains('mathb')){out.push({id:idOf(el),k:'math',x:el.dataset.tex||''});return}
    if(cl.contains('dgm')){out.push({id:idOf(el),k:'diagram',x:el.dataset.src||''});return}
    if(t==='FIGURE'){const fc=el.querySelector('figcaption');out.push({id:idOf(el),k:'img',src:el.dataset.src,ext:el.dataset.ext||'png',w:el.dataset.w||'full',cap:fc?inl(fc):''});return}
    if(cl.contains('tw')){
      const tb=el.querySelector('table'),rows=[...tb.rows].map(tr=>cf(tr,{id:idOf(tr),c:[...tr.cells].map(c=>inl(c))}));
      out.push({id:idOf(el),k:'table',align:(tb.dataset.align||'').split(','),rows});return}
    if(cl.contains('task')){out.push(cf(el,{id:idOf(el),k:'task',x:inl(el),done:el.dataset.done==='1',lv:+(el.dataset.lv||0)}));return}
    out.push(cf(el,{id:idOf(el),k:'p',x:inl(el)}));
  });
  if(!out.length)out.push({id:uid('b'),k:'p',x:''});
  return mergeCode(out);
}

/* ============ time labels ============ */
function dayLabel(ms){
  const d=new Date(ms),n=new Date(),sod=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime();
  const diff=Math.round((sod(n)-sod(d))/D);
  if(diff<=0)return 'Today';if(diff===1)return 'Yesterday';
  if(diff<7)return d.toLocaleDateString('en-US',{weekday:'short'});
  return 'Last week';
}
const clock=ms=>new Date(ms).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
const ago=ms=>{const s=Math.round((Date.now()-ms)/1000);return s<5?'just now':s<60?s+' s ago':Math.round(s/60)+' min ago'};

/* ============ seed data ============ */
const DRIVE={nbs:{},notes:{},files:{},log:[]};
let seq=0;
function NB(id,name,sym){DRIVE.nbs[id]={id,name,sym,seq:seq++}}
function NT(id,nb,title,age,md,comments){
  DRIVE.notes[id]={id,nb,title,blocks:mdToBlocks(md),comments:comments||[],rev:1,mod:NOW-age};
}
NB('sta','Statics','circle');NB('cal','Calculus','square');NB('cir','Circuits','resistor');NB('phy','Physics','atom');
NT('fbd','sta','Free body diagrams',2*H,
`Draw the body alone, then replace every contact with the force it exerts.
## Steps
1. Isolate the body and sketch its outline.
2. Draw every **external** force: weight, applied loads, <!--c1-->one force at each contact point<!--/c1-->.
3. Choose axes and label every dimension.
4. Write ΣF = 0 and ΣM = 0.
> A support that blocks motion in a direction supplies a ==reaction force== in that direction.
## Common supports
- Roller: one reaction force, perpendicular to the surface.
- Pin: two reaction components, no moment.
- Fixed: two components **and** a moment.
## Worked check
A beam rests on a pin at A and a roller at B <!--c2-->with a 200 N load at the midpoint<!--/c2-->. Take moments about A to find the roller reaction, then sum forces for the pin.
\`\`\`
ΣM_A = 0:  B·L − 200·(L/2) = 0
B = 100 N
\`\`\`
## Two-force members
A member loaded at only two points carries force along the line joining them. Spotting these early removes unknowns and often turns a hard frame problem into a short one.
## To do
- [x] Read section 5.2
- [ ] Redo the pin example from lecture
- [ ] Ask about distributed loads`,
[{id:'c1',text:'Roller direction is the one I always forget.',mod:NOW-H,replies:[]},{id:'c2',text:'Check units: the load is in newtons, the length is in metres.',mod:NOW-H,replies:[]}]);
NT('bea','sta','Beam deflection (demo)',1*H,
`Everything here is plain markdown. Paste it anywhere and it renders: inline math like $\\delta = \\frac{5wL^4}{384EI}$, a display equation, a table and a diagram.
## Equation
$$
\\delta_{max} = \\frac{5 w L^4}{384\\,E I}
$$
## Support reactions
| Support | Reactions | Moment |
| :--- | :---: | ---: |
| Roller | 1 | 0 |
| Pin | 2 | 0 |
| Fixed | 2 | $M$ |
## Method
1. Draw the free body diagram
2. Write equilibrium
<!--list-style:legal-->
1. Draw the free body diagram
    1. Isolate the beam
    1. Add the loads
2. Solve
    1. Moments first
    1. Then forces
## Flow
\`\`\`mermaid
flowchart LR
  A[Loads] --> B[Reactions]
  B --> C[Shear diagram]
  C --> D[Moment diagram]
  D --> E{Deflection ok?}
  E -- no --> A
  E -- yes --> F[Done]
\`\`\`
## Check in MATLAB
\`\`\`matlab
w = 5; L = 4; E = 200e9; I = 8e-6;
delta = 5*w*L^4/(384*E*I)
\`\`\``);
NT('equ','sta','Equilibrium',5*H,`A rigid body is in equilibrium when **ΣF = 0** and **ΣM = 0**.
- Two dimensions give three equations.
- Three dimensions give six equations.
> Pick the moment point that removes the most unknowns.`);
NT('tru','sta','Trusses and frames',26*H,`Method of joints versus method of sections.
## Joints
Start at a joint with at most two unknown members.
## Sections
Cut through three members at most, then take moments.`);
NT('fri','sta','Friction',30*H,`Static friction is a *limit*, not a fixed value: $F \\le \\mu N$.
- [ ] Tipping versus slipping examples`);
NT('cen','sta','Centroids',3*D,`Composite areas: split, measure, sum.
\`x̄ = Σ(Aᵢxᵢ) / ΣAᵢ\``,[{id:'c3',text:'Hole counts as negative area.',mod:NOW-3*D,replies:[]}]);
NT('mom','sta','Moments',3*D,`Moment = force × perpendicular distance.
## Sign convention
Counter-clockwise is positive.`);
NT('lim','cal','Limits',3*D,`A limit asks what a function approaches, not what it equals.
- Substitute first.
- Factor if you get 0/0.`);
NT('der','cal','Derivatives',3*D,`## Rules
- Power: d/dx xⁿ = n xⁿ⁻¹
- Product and quotient
- Chain rule`);
NT('ibp','cal','Integration by parts',9*D,`$$\\int u\\,dv = uv - \\int v\\,du$$
> Choose u by LIATE.`);
NT('kir','cir','Kirchhoff’s laws',4*D,`**KCL:** currents into a node sum to zero.
**KVL:** voltages around a loop sum to zero.`);
NT('opa','cir','Op-amps',8*D,`Ideal op-amp: infinite gain, no input current.
- [ ] Inverting amplifier example`);
NT('kin','phy','Kinematics',6*D,`v = v₀ + at
x = x₀ + v₀t + ½at²`);
NT('ene','phy','Energy and work',10*D,`Work is force along the displacement: W = F·d·cosθ.`);
DRIVE.notes.fbd.pin=1;DRIVE.notes.equ.pin=1;

/* ============ devices & sync ============ */
function mkDevice(id,name){
  return {id,name,online:true,auto:true,status:'synced',last:Date.now(),dirtyAt:0,store:{nbs:clone(DRIVE.nbs),notes:clone(DRIVE.notes),files:{},base:{nbs:clone(DRIVE.nbs),notes:clone(DRIVE.notes)}}};
}
const DEV={web:mkDevice('web','Web'),phone:mkDevice('phone','Phone'),eink:mkDevice('eink','Boox')};
const sigB=b=>b?JSON.stringify([b.k,b.x,!!b.done,b.lang||'',b.lv||0,b.ls||'',b.cap||'',b.src||'',b.w||'',b.ext||'',(b.align||[]).join(''),b.rows?b.rows.map(r=>r.c):null]):null;
function mergeRows(B,L,R,other){
  const bm=new Map(B.rows.map(r=>[r.id,r])),lm=new Map(L.rows.map(r=>[r.id,r])),rm=new Map(R.rows.map(r=>[r.id,r]));
  const sg=r=>r?JSON.stringify(r.c):null,res=new Map();let conflicts=0;
  for(const id of new Set([...bm.keys(),...lm.keys(),...rm.keys()])){
    const b=bm.get(id),l=lm.get(id),r=rm.get(id),sb=sg(b),sl=sg(l),sr=sg(r);
    if(sl===sr)res.set(id,l||null);else if(sl===sb)res.set(id,r||null);else if(sr===sb)res.set(id,l||null);
    else if(!l)res.set(id,r);else if(!r)res.set(id,l);
    else{res.set(id,l);res.set('cf:'+id,{...clone(r),id:uid('r'),cf:other});conflicts++}
  }
  const order=R.rows.map(r=>r.id);
  L.rows.forEach((r,i)=>{if(order.includes(r.id))return;let p=i-1;while(p>=0&&!order.includes(L.rows[p].id))p--;order.splice(p<0?0:order.indexOf(L.rows[p].id)+1,0,r.id)});
  const rows=[];order.forEach(id=>{const r=res.get(id);if(r){rows.push(clone(r));const c=res.get('cf:'+id);if(c)rows.push(c)}});
  const w=Math.max(L.align.length,R.align.length);
  return {rows,conflicts,align:(sigB(L)!==sigB(B)&&L.align.join()!==B.align.join()?L.align:R.align).slice(0,w)};
}
function mergeNote(B,L,R,other){
  const bm=new Map(B.blocks.map(b=>[b.id,b])),lm=new Map(L.blocks.map(b=>[b.id,b])),rm=new Map(R.blocks.map(b=>[b.id,b]));
  const res=new Map();let conflicts=0;
  for(const id of new Set([...bm.keys(),...lm.keys(),...rm.keys()])){
    const b=bm.get(id),l=lm.get(id),r=rm.get(id),sb=sigB(b),sl=sigB(l),sr=sigB(r);
    if(sl===sr)res.set(id,l||null);
    else if(sl===sb)res.set(id,r||null);
    else if(sr===sb)res.set(id,l||null);
    else if(!l)res.set(id,r);
    else if(!r)res.set(id,l);
    else if(l.k==='table'&&r.k==='table'&&b&&b.k==='table'){const m=mergeRows(b,l,r,other);conflicts+=m.conflicts;res.set(id,{...clone(l),rows:m.rows,align:m.align})}
    else{res.set(id,l);res.set('cf:'+id,{...clone(r),id:uid('b'),cf:other});conflicts++}
  }
  const order=R.blocks.map(b=>b.id);
  L.blocks.forEach((b,i)=>{
    if(order.includes(b.id))return;
    let p=i-1;while(p>=0&&!order.includes(L.blocks[p].id))p--;
    order.splice(p<0?0:order.indexOf(L.blocks[p].id)+1,0,b.id);
  });
  const blocks=[];
  order.forEach(id=>{const b=res.get(id);if(b){blocks.push(clone(b));const c=res.get('cf:'+id);if(c)blocks.push(c)}});
  const bc=new Map((B.comments||[]).map(c=>[c.id,c])),lc=new Map(L.comments.map(c=>[c.id,c])),rc=new Map(R.comments.map(c=>[c.id,c]));
  const comments=[];
  for(const id of new Set([...lc.keys(),...rc.keys()])){
    if(bc.has(id)&&(!lc.has(id)||!rc.has(id)))continue;
    comments.push(clone(lc.get(id)||rc.get(id)));
  }
  const title=L.title!==B.title?L.title:R.title;
  const meta={};['nb','ord','pin','state','stateAt','gone'].forEach(f=>{meta[f]=L[f]!==B[f]?L[f]:R[f]});
  return {note:{...clone(R),...meta,title,blocks,comments,mod:Date.now()},conflicts};
}
function needsSync(dev){
  const S=dev.store;
  for(const id in S.notes){const L=S.notes[id],R=DRIVE.notes[id],B=S.base.notes[id];if(L.dirty||!R||!B||R.rev!==B.rev)return true}
  for(const id in DRIVE.notes)if(!S.notes[id])return true;
  for(const id in S.nbs){const L=S.nbs[id],R=DRIVE.nbs[id],B=S.base.nbs[id];if(!R||!B||JSON.stringify(L)!==JSON.stringify(B)||JSON.stringify(R)!==JSON.stringify(B))return true}
  for(const id in DRIVE.nbs)if(!S.nbs[id])return true;
  for(const h in S.files)if(!DRIVE.files[h])return true;
  for(const h in DRIVE.files)if(!S.files[h])return true;
  return false;
}
function syncDevice(dev){
  const S=dev.store,res={pushed:0,pulled:0,merged:0,conflicts:0,touched:[],filesPulled:false},say=m=>DRIVE.log.push({t:Date.now(),dev:dev.name,m});
  for(const h of Object.keys(S.files))if(!DRIVE.files[h]){DRIVE.files[h]=S.files[h];res.pushed++;say('uploaded image attachments/'+h.slice(0,8)+'…')}
  for(const h of Object.keys(DRIVE.files))if(!S.files[h]){S.files[h]=DRIVE.files[h];res.pulled++;res.filesPulled=true;say('downloaded image attachments/'+h.slice(0,8)+'…')}
  for(const id of new Set([...Object.keys(S.nbs),...Object.keys(DRIVE.nbs)])){
    const L=S.nbs[id],R=DRIVE.nbs[id],B=S.base.nbs[id]||R;
    if(L&&!R){DRIVE.nbs[id]=clone(L);S.base.nbs[id]=clone(L);res.pushed++;say('pushed new notebook “'+L.name+'”');continue}
    if(!L&&R){S.nbs[id]=clone(R);S.base.nbs[id]=clone(R);res.pulled++;say('pulled notebook “'+R.name+'”');continue}
    const m=clone(R);let lch=false,rch=false;
    for(const f of ['name','sym','short','seq','state','stateAt','cidx','gone']){const lc=L[f]!==B[f],rc=R[f]!==B[f];if(lc){m[f]=L[f];lch=true}else if(rc){m[f]=R[f];rch=true}}
    if(lch||rch){DRIVE.nbs[id]=clone(m);S.nbs[id]=clone(m);S.base.nbs[id]=clone(m);if(lch)res.pushed++;if(rch)res.pulled++;say((lch?'pushed':'pulled')+' notebook settings “'+m.name+'”')}
  }
  for(const id of new Set([...Object.keys(S.notes),...Object.keys(DRIVE.notes)])){
    const L=S.notes[id],R=DRIVE.notes[id],B=S.base.notes[id];
    if(L&&!R){const n=clone(L);delete n.dirty;n.by=dev.name;DRIVE.notes[id]=n;S.base.notes[id]=clone(n);L.dirty=false;res.pushed++;res.touched.push(id);say('pushed new note “'+(L.title||'Untitled note')+'”');continue}
    if(!L&&R){S.notes[id]=clone(R);S.base.notes[id]=clone(R);res.pulled++;res.touched.push(id);say('pulled new note “'+(R.title||'Untitled note')+'”');continue}
    const lc=!!L.dirty,rc=R.rev!==(B?B.rev:-1);
    if(!lc&&!rc)continue;
    res.touched.push(id);
    if(lc&&!rc){const n=clone(L);delete n.dirty;n.rev=R.rev+1;n.by=dev.name;DRIVE.notes[id]=n;S.base.notes[id]=clone(n);L.rev=n.rev;L.dirty=false;res.pushed++;say('pushed “'+L.title+'” → rev '+n.rev)}
    else if(!lc&&rc){S.notes[id]=clone(R);S.base.notes[id]=clone(R);res.pulled++;say('pulled “'+R.title+'” rev '+R.rev)}
    else{
      const other=R.by||'another device';
      const {note,conflicts}=mergeNote(B||R,L,R,other);
      note.rev=R.rev+1;note.by=dev.name;delete note.dirty;DRIVE.notes[id]=clone(note);S.notes[id]=clone(note);S.base.notes[id]=clone(note);
      res.merged++;res.conflicts+=conflicts;say('merged “'+note.title+'” rev '+note.rev+(conflicts?' · '+conflicts+' conflicting edit'+(conflicts>1?'s':'')+' kept both':' · no conflicts'));
    }
  }
  if(!res.pushed&&!res.pulled&&!res.merged)say('already up to date');
  return res;
}
async function runSync(dev,manual=true){
  if(!dev.online){dev.status='offline';bus.emit('status',dev);return null}
  if(dev.status==='syncing')return null;
  if(!manual&&!needsSync(dev)){dev.last=Date.now();return null}
  dev.status='syncing';bus.emit('status',dev);
  await delay(dev.id==='eink'?2400:1000);
  if(!dev.online){dev.status='offline';bus.emit('status',dev);return null}
  const res=syncDevice(dev);
  dev.status='synced';dev.last=Date.now();
  bus.emit('status',dev);bus.emit('synced',{dev,res});bus.emit('log');
  return res;
}
