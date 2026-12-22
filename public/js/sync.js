'use strict';
/* Local device, plain-markdown files, text merge and GitHub sync.
   Repo layout:  <Notebook>/_notebook.json   <Notebook>/<Title>.md   <Notebook>/<Title>.html   attachments/<hash>.<ext>
   An HTML page keeps the same details (id, ord…) in a comment at the top, so the file still opens in a browser.
   A note file is: front matter (id, ord, pin, state), "# Title", the markdown body, and an invisible comments block. */
const SETTINGS_KEY='notes.settings';
const loadSettings=()=>{try{return JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}')}catch(e){return {}}};
const saveSettings=s=>localStorage.setItem(SETTINGS_KEY,JSON.stringify(s));
const FLAVOR=window.__FLAVOR||'web';
function mkDevice(id,name){
  return {id,name,online:navigator.onLine!==false,auto:true,status:'synced',last:0,dirtyAt:0,error:null,gh:null,
    store:{nbs:{},notes:{},files:{},base:{head:'',paths:{},notes:{},nbs:{}}}};
}
const DEV={local:mkDevice('local','This device')};

/* ============ files <-> notes ============ */
function fmParse(t){
  const m=t.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)||t.match(/^<!--notes-app\r?\n([\s\S]*?)\r?\n-->\r?\n?/),fm={};let body=t;
  if(m){m[1].split(/\r?\n/).forEach(l=>{const k=l.match(/^([A-Za-z_]+):\s*(.*)$/);if(k)fm[k[1]]=k[2].trim()});body=t.slice(m[0].length)}
  return {fm,body};
}
const CMT_RE=/\n?<!--notes-app:comments (\[[\s\S]*?\]) -->\s*$/;
function splitFile(t){
  const {fm,body}=fmParse(t||'');let comments=[],b=body;
  const m=b.match(CMT_RE);if(m){try{comments=JSON.parse(m[1])}catch(e){}b=b.slice(0,m.index)}
  return {fm,body:b.replace(/\s+$/,'')+'\n',comments};
}
function joinFile(fm,body,comments){
  const keys=Object.keys(fm).filter(k=>fm[k]!==undefined&&fm[k]!==''&&fm[k]!==null);
  const html=fm.kind==='html';
  let s=keys.length?(html?'<!--notes-app\n':'---\n')+keys.map(k=>k+': '+(html?String(fm[k]).replace(/[\r\n]+/g,' ').replace(/--+>?/g,'-'):fm[k])).join('\n')+(html?'\n-->\n':'\n---\n'):'';
  s+=body.replace(/\s+$/,'')+'\n';
  if(comments&&comments.length)s+='\n<!--notes-app:comments '+JSON.stringify(comments).replace(/-->/g,'--\\u003e')+' -->\n';
  return s;
}
const isHtmlNote=n=>!!n&&n.kind==='html';
function noteToFile(n){
  if(isHtmlNote(n)){const fm={id:n.id,kind:'html',title:n.title||undefined};if(n.mod)fm.mod=Math.round(n.mod);if(n.ord!=null)fm.ord=n.ord;if(n.pin)fm.pin='true';if(n.state)fm.state=n.state;return joinFile(fm,n.html||'',[])}
  const fm={id:n.id};if(n.mod)fm.mod=Math.round(n.mod);if(n.ord!=null)fm.ord=n.ord;if(n.pin)fm.pin='true';if(n.state)fm.state=n.state;
  return joinFile(fm,noteMd(n),n.comments);
}
const htmlTitle=(h,path)=>{const m=String(h||'').match(/<title[^>]*>([\s\S]*?)<\/title>/i);const t=m?m[1].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim():'';return t||(path?path.split('/').pop().replace(/\.html?$/i,''):'')};
function fileToNote(t,nbId,path){
  const {fm,body,comments}=splitFile(t),lines=body.split('\n');let title='';
  if(fm.kind==='html'||(path&&/\.html?$/i.test(path))){
    return {id:fm.id||uid('n'),nb:nbId,kind:'html',title:fm.title||htmlTitle(body,path)||'Untitled page',html:body,blocks:[],comments:[],rev:0,mod:fm.mod?+fm.mod:Date.now(),
      ord:fm.ord!==undefined&&fm.ord!==''?+fm.ord:undefined,pin:fm.pin==='true'?1:0,state:fm.state||undefined};
  }
  const idx=lines.findIndex(l=>l.trim()!=='');
  if(idx>=0&&/^# /.test(lines[idx])){title=lines[idx].slice(2).trim();lines.splice(idx,1)}
  const blocks=mdToBlocks(lines.join('\n'));
  return {id:fm.id||uid('n'),nb:nbId,title,blocks:blocks.length?blocks:[{id:uid('b'),k:'p',x:''}],comments,rev:0,mod:fm.mod?+fm.mod:Date.now(),
    ord:fm.ord!==undefined&&fm.ord!==''?+fm.ord:undefined,pin:fm.pin==='true'?1:0,state:fm.state||undefined};
}
const nbToFile=nb=>JSON.stringify({id:nb.id,name:nb.name,sym:nb.sym,short:nb.short||'',cidx:nb.cidx==null?null:nb.cidx,seq:nb.seq,state:nb.state||''},null,2)+'\n';
function fileToNb(t){
  const o=JSON.parse(t);
  return {id:o.id,name:o.name,sym:o.sym,short:o.short||undefined,cidx:o.cidx==null?undefined:o.cidx,seq:o.seq,state:o.state||undefined};
}
const sane=s=>String(s||'').replace(/[\\/:*?"<>|#^\[\]]/g,'').replace(/\s+/g,' ').trim().slice(0,80);
function layoutPaths(S){
  const used=new Set(),dir={},note={};
  Object.values(S.nbs).filter(n=>!n.gone).sort((a,b)=>a.seq-b.seq).forEach(nb=>{
    const b0=sane(nb.name)||'Untitled notebook';let d=b0,k=2;
    while(used.has(d.toLowerCase()))d=b0+' '+(k++);
    used.add(d.toLowerCase());dir[nb.id]=d;
  });
  const usedF=new Set();
  Object.values(S.notes).filter(n=>!n.gone&&dir[n.nb]!==undefined).sort((a,b)=>String(a.id).localeCompare(String(b.id))).forEach(n=>{
    const name=sane(n.title)||'Untitled note',ext=isHtmlNote(n)?'.html':'.md';let p=dir[n.nb]+'/'+name+ext,k=2;
    while(usedF.has(p.toLowerCase()))p=dir[n.nb]+'/'+name+' ('+(k++)+')'+ext;
    usedF.add(p.toLowerCase());note[n.id]=p;
  });
  return {dir,note};
}

/* ============ text merge (line-based three-way, like Git) ============ */
function lcsPairs(x,y){
  const n=x.length,m=y.length;
  if(n*m>9e6)return [];
  const dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=x[i]===y[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const r=[];let i=0,j=0;
  while(i<n&&j<m){if(x[i]===y[j]){r.push([i,j]);i++;j++}else if(dp[i+1][j]>=dp[i][j+1])i++;else j++}
  return r;
}
const sameLines=(p,q)=>p.length===q.length&&p.every((v,i)=>v===q[i]);
/* a true conflict never writes markers into the note: words are merged, and if the same words were
   changed on both sides the preferred side wins (the other is kept in Recover) */
function mergeWords(B,A,C){
  const tok=l=>l.join('\n').split(/(\s+)/);
  const m=merge3(tok(B),tok(A),tok(C),null,null,true);
  return m.conflicts?null:m.lines.join('').split('\n');
}
function merge3(base,a,b,who,preferA,words){
  const ma=new Map(lcsPairs(base,a)),mb=new Map(lcsPairs(base,b)),sync=[];
  for(let i=0;i<base.length;i++)if(ma.has(i)&&mb.has(i))sync.push([i,ma.get(i),mb.get(i)]);
  sync.push([base.length,a.length,b.length]);
  const out=[];let conflicts=0,bi=0,ai=0,bj=0;
  for(const [i,ja,jb] of sync){
    const B=base.slice(bi,i),A=a.slice(ai,ja),C=b.slice(bj,jb);
    if(sameLines(A,B))out.push(...C);
    else if(sameLines(C,B))out.push(...A);
    else if(sameLines(A,C))out.push(...A);
    else{
      const blank=x=>x.every(l=>!l.trim());
      /* one side deleted text the other side changed: the text always stays, whichever side is newer */
      if(!words&&blank(A)!==blank(C)){out.push(...(blank(A)?C:A))}
      else{
      const w=words?null:mergeWords(B,A,C);
      if(w)out.push(...w);
      else{conflicts++;out.push(...(words||preferA!==false?A:C))}
      }
    }
    if(i<base.length)out.push(base[i]);
    bi=i+1;ai=ja+1;bj=jb+1;
  }
  return {lines:out,conflicts};
}
function mergeFile(baseT,localT,remoteT,who,preferLocal){
  const b=splitFile(baseT),l=splitFile(localT),r=splitFile(remoteT),fm={};
  new Set([...Object.keys(b.fm),...Object.keys(l.fm),...Object.keys(r.fm)]).forEach(k=>{fm[k]=l.fm[k]!==b.fm[k]?l.fm[k]:r.fm[k]});
  fm.id=l.fm.id||r.fm.id;
  const m=merge3(b.body.split('\n'),l.body.split('\n'),r.body.split('\n'),who,preferLocal!==false);
  const bc=new Map(b.comments.map(c=>[c.id,c])),lc=new Map(l.comments.map(c=>[c.id,c])),rc=new Map(r.comments.map(c=>[c.id,c])),cm=[];
  for(const id of new Set([...lc.keys(),...rc.keys()])){if(bc.has(id)&&(!lc.has(id)||!rc.has(id)))continue;cm.push(lc.get(id)||rc.get(id))}
  return {text:joinFile(fm,m.lines.join('\n'),cm),conflicts:m.conflicts};
}

/* ============ GitHub client (REST, from the browser) ============ */
class GH{
  constructor(cfg){this.owner=cfg.owner;this.repo=cfg.repo;this.branch=cfg.branch||'main';this.token=cfg.token;this.etag=null;this.lastHead=null}
  async api(path,opt={}){
    /* never let the browser answer from its cache: a stale branch head makes new notes look deleted */
    const r=await fetch('https://api.github.com/repos/'+this.owner+'/'+this.repo+path,Object.assign({cache:'no-store'},opt,{headers:Object.assign({Authorization:'Bearer '+this.token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},opt.headers||{},opt.body?{'Content-Type':'application/json'}:{})}));
    if(r.status===304)return {status:304};
    let data=null;try{data=await r.json()}catch(e){}
    if(!r.ok){const e=new Error((data&&data.message)||('GitHub '+r.status));e.status=r.status;throw e}
    return {status:r.status,data,etag:r.headers.get('ETag')};
  }
  /* current branch head, or null for an empty repository */
  async head(){
    try{
      const r=await this.api('/git/ref/heads/'+this.branch);
      if(this.lastHead&&this.lastHead.commit===r.data.object.sha)return this.lastHead;
      const c=await this.api('/git/commits/'+r.data.object.sha);
      this.lastHead={commit:r.data.object.sha,tree:c.data.tree.sha};
      return this.lastHead;
    }catch(e){
      if(e.status===404||e.status===409){this.etag=null;this.lastHead=null;return null}
      throw e;
    }
  }
  /* 'ahead' | 'identical' | 'behind' | 'diverged' (or null when GitHub cannot say) */
  async compare(base,head){try{const r=await this.api('/compare/'+base+'...'+head);return r.data&&r.data.status||null}catch(e){return null}}
  async bootstrap(){
    await this.api('/contents/.notes-app/README.md',{method:'PUT',body:JSON.stringify({message:'Start notes repository',content:btoa('Notes app data. Edit notes in the app or any markdown editor.\n'),branch:this.branch})});
    this.etag=null;return this.head();
  }
  async tree(sha){const r=await this.api('/git/trees/'+sha+'?recursive=1');return r.data.tree}
  async blob(sha){const r=await this.api('/git/blobs/'+sha);return r.data.content.replace(/\n/g,'')}
  async text(sha){const b=await this.blob(sha);return new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)))}
  async commit(head,entries,message){
    const tree=[];
    for(const e of entries){
      if(e.del){tree.push({path:e.path,mode:'100644',type:'blob',sha:null});continue}
      if(e.sha){tree.push({path:e.path,mode:'100644',type:'blob',sha:e.sha});continue}
      const bl=await this.api('/git/blobs',{method:'POST',body:JSON.stringify(e.b64!==undefined?{content:e.b64,encoding:'base64'}:{content:e.text,encoding:'utf-8'})});
      tree.push({path:e.path,mode:'100644',type:'blob',sha:bl.data.sha});
    }
    const t=await this.api('/git/trees',{method:'POST',body:JSON.stringify({base_tree:head.tree,tree})});
    const c=await this.api('/git/commits',{method:'POST',body:JSON.stringify({message,tree:t.data.sha,parents:[head.commit]})});
    await this.api('/git/refs/heads/'+this.branch,{method:'PATCH',body:JSON.stringify({sha:c.data.sha,force:false})});
    this.etag=null;this.lastHead={commit:c.data.sha,tree:t.data.sha};
    return this.lastHead;
  }
}

/* ============ sync ============ */
const ATT_EXT={'image/png':'png','image/jpeg':'jpg'};
const isNbPath=p=>/^[^/.][^/]*\/_notebook\.json$/.test(p);
const isNotePath=p=>/^[^/.][^/]*\/[^/]+\.(md|html?)$/i.test(p)&&!p.startsWith('attachments/');
const isAttPath=p=>/^attachments\/[^/]+$/.test(p);
const hasDirty=dev=>Object.values(dev.store.notes).some(n=>n.dirty)||!!dev.store.nbsDirty||Object.keys(dev.store.files).some(h=>!dev.store.base.paths['attachments/'+h+'.'+(ATT_EXT[dev.store.files[h].mime]||'png')]);
function nbChanged(dev){const S=dev.store,B=S.base;return Object.values(S.nbs).some(nb=>nb.gone?!!B.nbs[nb.id]:nbToFile(nb)!==B.nbs[nb.id])}

async function githubSync(dev){
  const S=dev.store,gh=dev.gh,res={pushed:0,pulled:0,merged:0,conflicts:0,touched:[],filesPulled:false};
  for(let attempt=0;attempt<3;attempt++){
    let head=await gh.head();
    if(!head)head=await gh.bootstrap();
    const B=S.base;
    /* a head older than the one we last synced is a stale answer: never act on it (it would look like deletions) */
    if(B.head&&head.commit!==B.head){
      const rel=await gh.compare(B.head,head.commit);
      if(rel==='behind'){if(attempt<2){await new Promise(r=>setTimeout(r,1500));continue}throw new Error('GitHub returned an older version; will retry')}
    }
    const remote={};
    (await gh.tree(head.tree)).forEach(e=>{if(e.type==='blob')remote[e.path]=e.sha});
    /* ---- pull: read changed files ---- */
    const remNb={},remNote={},dirNb={};
    for(const p of Object.keys(remote)){
      if(!isNbPath(p)&&!isNotePath(p))continue;
      const known=B.paths[p];
      let text=null,id=null;
      if(known&&known.sha===remote[p]){id=known.id;text=known.kind==='nb'?B.nbs[id]:B.notes[id];if(text===undefined)text=null}
      if(text===null){text=await gh.text(remote[p])}
      if(isNbPath(p)){try{const o=fileToNb(text);remNb[o.id]={obj:o,path:p,sha:remote[p],text};dirNb[p.split('/')[0]]=o.id}catch(e){}}
      else{const dir=p.split('/')[0];remNote[p]={dir,path:p,sha:remote[p],text}}
    }
    /* notebooks: folders with notes but no _notebook.json become notebooks */
    Object.values(remNote).forEach(r=>{
      if(dirNb[r.dir])return;
      /* reuse a notebook already made for this folder (a retried sync must not make a second one) */
      const have=Object.values(S.nbs).find(n=>!n.gone&&!remNb[n.id]&&(sane(n.name)||'Untitled notebook')===r.dir);
      if(have){dirNb[r.dir]=have.id;return}
      const id=uid('nb'),seqMax=Math.max(0,...Object.values(S.nbs).map(n=>n.seq||0))+1;
      S.nbs[id]={id,name:r.dir,sym:'circle',seq:seqMax};dirNb[r.dir]=id;S.nbsDirty=true;
    });
    for(const id of Object.keys(remNb)){
      const R=remNb[id].obj,L=S.nbs[id],B0=B.nbs[id]?(()=>{try{return fileToNb(B.nbs[id])}catch(e){return null}})():null;
      if(!L){S.nbs[id]=Object.assign({},R);res.pulled++;continue}
      if(L.gone)continue;
      const base=B0||R;
      for(const f of ['name','sym','short','seq','state','cidx']){const lc=L[f]!==base[f],rc=R[f]!==base[f];if(!lc&&rc){L[f]=R[f];res.pulled++}}
    }
    /* notes */
    const seen=new Set();
    for(const p of Object.keys(remNote)){
      const r=remNote[p],nbId=dirNb[r.dir];let rn;
      try{rn=fileToNote(r.text,nbId,p)}catch(e){continue}
      seen.add(rn.id);
      const L=S.notes[rn.id],base=B.notes[rn.id];
      const remoteChanged=base===undefined||r.text!==base;
      if(!L){if(base!==undefined&&!remoteChanged)continue;S.notes[rn.id]=Object.assign(rn,{dirty:false});res.pulled++;res.touched.push(rn.id);continue}
      if(L.gone){continue}
      if(!remoteChanged)continue;
      if(!L.dirty){
        const words=t=>splitFile(t).body.replace(/^# [^\n]*\n/,'').replace(/<!--[^]*?-->/g,'').trim(),lt=noteToFile(L);
        if(words(lt)&&!words(r.text))await recoverSave({id:L.id,title:L.title||'Untitled note',text:lt,why:'Its text here before another device emptied it'});
        S.notes[rn.id]=Object.assign(rn,{dirty:false});res.pulled++;res.touched.push(rn.id);continue}
      const localText=noteToFile(L),preferLocal=(L.mod||0)>=(rn.mod||0);
      const m=mergeFile(base||r.text,localText,r.text,'other device',preferLocal),mn=fileToNote(m.text,nbId,p);
      if(m.conflicts)await recoverSave({id:rn.id,title:(preferLocal?rn.title:L.title)||'Untitled note',text:preferLocal?r.text:localText,why:'Same words edited on two devices; this is the version that was not kept'});
      mn.mod=Math.max(mn.mod,L.mod||0);S.notes[rn.id]=Object.assign(mn,{dirty:m.text!==r.text});
      res.merged++;res.conflicts+=m.conflicts;res.touched.push(rn.id);
    }
    /* old app versions (before 1.2) wrote 'Conflicting edit from other device' copies into notes. Tidy them up
       without ever losing text: a marked copy that repeats text already in the note is removed, any other
       marked copy just loses its mark and stays as normal text. The note as it was goes to Recover first. */
    for(const n of Object.values(S.notes)){
      if(n.gone||!(n.blocks||[]).some(b=>b.cf||(b.rows&&b.rows.some(r=>r.cf))))continue;
      await recoverSave({id:n.id,title:n.title||'Untitled note',text:noteToFile(n),why:'Before tidying the duplicate copies an old app version made'});
      const key=b=>sigB(b),seen=new Set(n.blocks.filter(b=>!b.cf).map(key)),out=[];
      for(const b of n.blocks){
        if(b.rows){const rs=new Set(b.rows.filter(r=>!r.cf).map(r=>JSON.stringify(r.c)));b.rows=b.rows.filter(r=>{if(!r.cf)return true;const k=JSON.stringify(r.c);delete r.cf;if(rs.has(k))return false;rs.add(k);return true})}
        if(b.cf){const k=key(Object.assign({},b,{cf:undefined}));delete b.cf;if(seen.has(k))continue;seen.add(k)}
        out.push(b);
      }
      n.blocks=out.length?out:[{id:uid('b'),k:'p',x:''}];
      n.dirty=true;res.touched.push(n.id);res.cleaned=(res.cleaned||0)+1;
    }
    /* notes deleted on the other side */
    {
      const gone=Object.keys(B.notes).filter(id=>{if(seen.has(id))return false;const L=S.notes[id];return L&&!L.gone&&!L.dirty});
      const total=Object.keys(B.notes).length;
      /* a sudden mass deletion is far more likely a bad read than a real one: keep the notes and re-upload them */
      if(gone.length>3&&gone.length>total/2){res.heldBack=gone.length}
      else for(const id of gone){
        await recoverSave({id,title:S.notes[id].title||'Untitled note',text:noteToFile(S.notes[id]),why:'Removed here because it was deleted on another device'});
        delete S.notes[id];res.pulled++;res.touched.push(id);
      }
    }
    /* images */
    for(const p of Object.keys(remote)){
      if(!isAttPath(p))continue;
      const hash=p.slice(12).replace(/\.\w+$/,'');
      if(S.files[hash])continue;
      const b64=await gh.blob(remote[p]),ext=(p.match(/\.(\w+)$/)||[])[1]||'png',mime=ext==='jpg'?'image/jpeg':'image/png';
      S.files[hash]={mime,data:'data:'+mime+';base64,'+b64};res.pulled++;res.filesPulled=true;
    }
    /* a note that had text and is about to be uploaded empty: keep the text in Recover first, whatever the reason */
    for(const n of Object.values(S.notes)){
      const was=B.notes[n.id];if(n.gone||!n.dirty||!was)continue;
      const words=t=>splitFile(t).body.replace(/^# [^\n]*\n/,'').replace(/<!--[^]*?-->/g,'').trim();
      if(words(was)&&!words(noteToFile(n)))await recoverSave({id:n.id,title:n.title||'Untitled note',text:was,why:'Its text before this device saved it empty'});
    }
    /* ---- push: everything that differs from what the repo has ---- */
    const lay=layoutPaths(S),entries=[],want={},newPaths={};
    const addEntry=(path,text,id,kind)=>{
      const old=Object.keys(B.paths).find(k=>B.paths[k].id===id&&B.paths[k].kind===kind);
      const same=old&&B.paths[old].sha===remote[old]&&(kind==='nb'?B.nbs[id]:B.notes[id])===text;
      want[path]={id,kind,text};
      if(same&&old===path)return;
      if(same)entries.push({path,sha:B.paths[old].sha});else entries.push({path,text});
      newPaths[path]={id,kind,text};
    };
    Object.values(S.nbs).forEach(nb=>{if(nb.gone||lay.dir[nb.id]===undefined)return;addEntry(lay.dir[nb.id]+'/_notebook.json',nbToFile(nb),nb.id,'nb')});
    Object.values(S.notes).forEach(n=>{
      if(n.gone||lay.note[n.id]===undefined)return;
      const text=noteToFile(n);
      if(!n.dirty&&B.notes[n.id]===text&&Object.keys(B.paths).some(k=>B.paths[k].id===n.id&&k===lay.note[n.id])){want[lay.note[n.id]]={id:n.id,kind:'note',text};return}
      addEntry(lay.note[n.id],text,n.id,'note');
    });
    Object.keys(S.files).forEach(h=>{
      const f=S.files[h],ext=ATT_EXT[f.mime]||'png',path='attachments/'+h+'.'+ext;
      want[path]={id:h,kind:'att'};
      if(remote[path])return;
      entries.push({path,b64:f.data.slice(f.data.indexOf(',')+1)});newPaths[path]={id:h,kind:'att'};
    });
    /* delete a file in the repo only when this device knows it and its note or notebook is really gone
       (deleted, or moved to a new path). Files this device never loaded are left alone. */
    Object.keys(remote).forEach(p=>{
      if(!(isNbPath(p)||isNotePath(p)))return;
      if(want[p])return;
      const k=B.paths[p];if(!k)return;
      if(k.kind==='note'){const L=S.notes[k.id];if(L&&!L.gone&&lay.note[k.id]===undefined)return;if(L&&!L.gone&&lay.note[k.id]===p)return}
      else if(k.kind==='nb'){const L=S.nbs[k.id];if(L&&!L.gone&&lay.dir[k.id]===undefined)return}
      entries.push({path:p,del:true});
    });
    if(!entries.length){S.nbsDirty=false;B.head=head.commit;finishLocal(S,remote,want);return res}
    try{
      const nh=await gh.commit(head,entries,'Sync from '+dev.name+(typeof APP_VERSION!=='undefined'?' (app '+APP_VERSION+')':'')+' '+new Date().toISOString().slice(0,19).replace('T',' '));
      const nt={};(await gh.tree(nh.tree)).forEach(e=>{if(e.type==='blob')nt[e.path]=e.sha});
      B.head=nh.commit;res.pushed+=entries.filter(e=>!e.del).length;
      S.nbsDirty=false;
      finishLocal(S,nt,want);
      return res;
    }catch(e){
      if((e.status===422||e.status===409)&&attempt<2){gh.etag=null;continue}
      throw e;
    }
  }
  throw new Error('Could not sync after 3 tries');
}
/* remember what the repo now holds, and drop things deleted for good */
function finishLocal(S,remote,want){
  const B=S.base;B.paths={};B.notes={};B.nbs={};
  Object.keys(want).forEach(p=>{
    const w=want[p];if(!remote[p])return;
    B.paths[p]={sha:remote[p],id:w.id,kind:w.kind};
    if(w.kind==='note'){B.notes[w.id]=w.text;const n=S.notes[w.id];if(n&&noteToFile(n)===w.text)n.dirty=false}
    else if(w.kind==='nb'){B.nbs[w.id]=w.text}
  });
  Object.keys(S.notes).forEach(id=>{if(S.notes[id].gone)delete S.notes[id]});
  Object.keys(S.nbs).forEach(id=>{if(S.nbs[id].gone)delete S.nbs[id]});
}

/* ============ drivers ============ */
/* a failed background sync retries quietly (growing delay); the problem is only shown after 3 misses in a row,
   or at once when you pressed sync yourself */
function explainError(e){
  const m=String(e&&e.message||e),st=e&&e.status;
  if(st===401)return 'GitHub rejected the token (wrong, expired or revoked). Make a new one in Settings.';
  if(st===403)return 'GitHub refused (token lacks Contents read and write, or rate limit). '+m.slice(0,80);
  if(st===404)return 'Repository or branch not found, or the token cannot see it.';
  if(st===422||st===409)return 'GitHub says the repository changed during sync; will retry.';
  if(/failed to fetch|networkerror|load failed|network request failed/i.test(m))return 'Cannot reach GitHub (no internet, or blocked on this network).';
  return m.slice(0,160);
}
function syncFail(dev,e,manual){
  dev.fails=(dev.fails||0)+1;dev.error=explainError(e);
  dev.backoffUntil=Date.now()+Math.min(300000,15000*Math.pow(2,dev.fails-1));
  dev.status=(manual||dev.fails>=3)?'offline':'synced';
  bus.emit('status',dev);return null;
}
async function runSync(dev,manual=true){
  if(!dev.gh){dev.status='offline';dev.error='Not connected to GitHub';bus.emit('status',dev);return null}
  /* navigator.onLine is unreliable (e-ink Wi-Fi, WebViews): just try, and let the request say if it failed */
  if(dev.status==='syncing')return null;
  if(!manual&&dev.backoffUntil&&Date.now()<dev.backoffUntil)return null;
  /* only one tab per browser syncs at a time */
  if(navigator.locks&&navigator.locks.request){
    return navigator.locks.request('notes-app-sync',{ifAvailable:true},lock=>lock?runSyncLocked(dev,manual):null);
  }
  return runSyncLocked(dev,manual);
}
async function runSyncLocked(dev,manual){
  if(typeof apps!=='undefined')apps.forEach(x=>{if(x.dev===dev&&x.flushForSync)x.flushForSync()});
  if(!manual&&!hasDirty(dev)&&!nbChanged(dev)){
    try{const h=await dev.gh.head();if(h&&h.commit===dev.store.base.head){dev.last=Date.now();dev.fails=0;if(dev.status==='offline'){dev.status='synced';dev.error=null;bus.emit('status',dev)}return null}}
    catch(e){return syncFail(dev,e,false)}
  }
  dev.status='syncing';bus.emit('status',dev);
  try{
    const res=await githubSync(dev);
    dev.status='synced';dev.error=null;dev.fails=0;dev.backoffUntil=0;dev.last=Date.now();
    if(typeof persistNow==='function')await persistNow();
    recoverPrune();
    bus.emit('status',dev);bus.emit('synced',{dev,res});bus.emit('log');
    return res;
  }catch(e){
    return syncFail(dev,e,manual);
  }
}

/* ============ local storage (IndexedDB) ============ */
let _db=null,_persistTimer=null,_persistedFiles=new Set();const _savedNotes=new Map(),_savedNbs=new Map();
function dbOpen(){return new Promise((ok,no)=>{const r=indexedDB.open('notes-app',1);r.onupgradeneeded=()=>{['notes','nbs','files','meta'].forEach(s=>r.result.createObjectStore(s))};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function dbAll(db,store){return new Promise(ok=>{const out={},c=db.transaction(store,'readonly').objectStore(store).openCursor();c.onsuccess=()=>{const cur=c.result;if(cur){out[cur.key]=cur.value;cur.continue()}else ok(out)};c.onerror=()=>ok(out)})}
async function loadLocal(dev){
  try{
    _db=await dbOpen();
    dev.store.notes=await dbAll(_db,'notes');dev.store.nbs=await dbAll(_db,'nbs');dev.store.files=await dbAll(_db,'files');
    const m=await dbAll(_db,'meta');
    if(m.base)dev.store.base=m.base;
    dev.last=m.last||0;
    Object.keys(dev.store.files).forEach(h=>_persistedFiles.add(h));
    Object.values(dev.store.notes).forEach(n=>_savedNotes.set(n.id,JSON.stringify(n)));
    Object.values(dev.store.nbs).forEach(n=>_savedNbs.set(n.id,JSON.stringify(n)));
  }catch(e){console.warn('local storage unavailable',e)}
}
function persistSoon(){clearTimeout(_persistTimer);_persistTimer=setTimeout(persistNow,400)}
function persistNow(){
  const dev=DEV.local;
  return new Promise(ok=>{
    if(!_db)return ok();
    try{
      const tx=_db.transaction(['notes','nbs','files','meta'],'readwrite');
      const ns=tx.objectStore('notes'),bs=tx.objectStore('nbs'),fs=tx.objectStore('files'),ms=tx.objectStore('meta');
      /* write only what changed since the last save (light on slow storage) */
      const put=(store,map,cache)=>{
        const seen=new Set();
        Object.values(map).forEach(o=>{seen.add(o.id);const j=JSON.stringify(o);if(cache.get(o.id)!==j){store.put(o,o.id);cache.set(o.id,j)}});
        [...cache.keys()].forEach(id=>{if(!seen.has(id)){store.delete(id);cache.delete(id)}});
      };
      put(ns,dev.store.notes,_savedNotes);put(bs,dev.store.nbs,_savedNbs);
      Object.keys(dev.store.files).forEach(h=>{if(!_persistedFiles.has(h)){fs.put(dev.store.files[h],h);_persistedFiles.add(h)}});
      ms.put(dev.store.base,'base');ms.put(dev.last,'last');
      tx.oncomplete=()=>ok();tx.onerror=()=>ok();
    }catch(e){ok()}
  });
}

/* ============ recovery copies ============
   Before sync removes or overrides anything, the old version is kept here for 60 days (own database, so it
   never touches the notes store). Settings > Recover lists them. */
let _rdb=null;
function recoverOpen(){
  if(_rdb)return Promise.resolve(_rdb);
  return new Promise(ok=>{setTimeout(()=>ok(null),2500);try{const r=indexedDB.open('notes-app-recover',1);r.onupgradeneeded=()=>{r.result.createObjectStore('snap',{autoIncrement:true})};r.onsuccess=()=>{_rdb=r.result;ok(_rdb)};r.onerror=()=>ok(null)}catch(e){ok(null)}});
}
async function recoverSave(rec){
  const db=await recoverOpen();if(!db)return;
  return new Promise(ok=>{try{const tx=db.transaction('snap','readwrite');tx.objectStore('snap').add(Object.assign({at:Date.now()},rec));tx.oncomplete=()=>ok();tx.onerror=()=>ok()}catch(e){ok()}});
}
async function recoverList(){
  const db=await recoverOpen();if(!db)return [];
  return new Promise(ok=>{const out=[];try{const c=db.transaction('snap','readonly').objectStore('snap').openCursor();c.onsuccess=()=>{const cur=c.result;if(cur){out.push(Object.assign({key:cur.key},cur.value));cur.continue()}else ok(out.sort((a,b)=>b.at-a.at))};c.onerror=()=>ok(out)}catch(e){ok(out)}});
}
async function recoverPrune(){
  const db=await recoverOpen();if(!db)return;const cut=Date.now()-60*864e5;
  (await recoverList()).forEach(r=>{if(r.at<cut)try{db.transaction('snap','readwrite').objectStore('snap').delete(r.key)}catch(e){}});
}
/* put a recovered version back as a new note in the notebook the user is in (never overwrites anything) */
function recoverRestore(rec,nbId){
  const S=DEV.local.store,n=fileToNote(rec.text,nbId);
  n.id=uid('n');n.mod=Date.now();n.dirty=true;n.state=undefined;n.title=(n.title||rec.title||'Recovered note')+' (recovered)';
  S.notes[n.id]=n;persistSoon();return n;
}
