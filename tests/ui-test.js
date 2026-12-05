/* UI flow test. Load into the built app (copy to dist/ and inject), then: await runUiTest()  ->  array of PASS/FAIL lines.
   Works on the web, phone and Boox skins; it drives the app the way taps and typing do. */
(function(){
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const type=async t=>{for(const ch of t){document.execCommand('insertText',false,ch);await wait(4)}};
const enter=async()=>{const b=document.activeElement;const e=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});b.dispatchEvent(e);if(!e.defaultPrevented)document.execCommand('insertParagraph');await wait(30)};
const inView=el=>{const r=el.getBoundingClientRect(),W=innerWidth,H=(window.visualViewport?visualViewport.height:innerHeight);return r.width>0&&r.left>=-1&&r.top>=-1&&r.right<=W+1&&r.bottom<=H+1};
const click=el=>{el.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));el.click()};
window.runUiTest=async function(){
  const errs=[];const onE=e=>errs.push((e.message||e.reason)+'');window.addEventListener('error',onE);window.addEventListener('unhandledrejection',onE);
  const A=APP,S=DEV.local.store,R=[],ok=(n,c,x)=>R.push((c?'PASS ':'FAIL ')+A.k+': '+n+(c?'':' :: '+String(x===undefined?'':x).slice(0,300)));
  const eink=A.k==='eink';
  try{
  ok('boots with a notebook',A.nbs().length>=1);
  /* notebook */
  if(eink){A.newNb();await wait(60)}else{A.newNb();await wait(60)}
  const nbId=A.st.nb||A.st.symFor;const nm=A.root.querySelector('.r-nbname');nm.value='Statics';nm.dispatchEvent(new Event('input',{bubbles:true}));A.symDone();await wait(60);
  ok('new notebook named',S.nbs[nbId]&&S.nbs[nbId].name==='Statics',S.nbs[nbId]&&S.nbs[nbId].name);
  /* note and typing */
  A.newNote();await wait(250);const nid=A.st.note;
  if(A.touchy&&A.mode()!=='edit')A.enterEditKeepFocus();
  const t=A.titleEl();t.focus();await type('Beam test');t.dispatchEvent(new Event('input',{bubbles:true}));
  const b=A.body();b.focus();caretEnd(b);
  await type('# Heading');await enter();A.block('p');await wait(20);
  await type('Plain **bold** text and $x^2$ math ');await enter();
  await type('- item one');await enter();await type('item two');await enter();await enter();
  await type('1. first');await enter();await type('second');await enter();await enter();
  await type('[] task a');await enter();await enter();
  await type('```matlab');await enter();await type('x = 1; % c');await enter();await enter();await enter();
  await type('|a|b|');await enter();await wait(60);
  /* subscript and superscript: typing shortcuts and the toolbar button */
  caretEnd(A.body());await type('Water is H~2~O and area is m^2^ ok');await wait(40);
  {const tn=getSelection().anchorNode;const rg=document.createRange();const off=tn.data.lastIndexOf('ok');rg.setStart(tn,off);rg.setEnd(tn,off+2);getSelection().removeAllRanges();getSelection().addRange(rg);A.toolCmd('superscript');await wait(40);caretEnd(A.body());}
  await enter();
  A.saveNote();await wait(1500);
  let md=noteMd(S.notes[nid]);
  ok('title saved',S.notes[nid].title==='Beam test',S.notes[nid].title);
  ok('heading shortcut',/\n# Heading\n/.test(md),md);
  ok('bold shortcut',/\*\*bold\*\*/.test(md),md);
  ok('inline math shortcut',/\$x\^2\$/.test(md),md);
  ok('math fractions and scripts survive the cleanup (plain spans kept)',(()=>{const v=[...A.body().querySelectorAll('.katex .vlist > span')];return v.length>0&&v.every(x=>getComputedStyle(x).position==='relative')})(),A.body().querySelectorAll('.katex .vlist > span').length);
  ok('math engine loads and renders',!!window.katex&&!!A.body().querySelector('.math .katex'));
  ok('bullet list shortcut',/\n- item one\n- item two\n/.test(md),md);
  ok('numbered list shortcut, numbered 1 2',/\n1\. first\n2\. second\n/.test(md),md);
  ok('task shortcut',/- \[ \] task a/.test(md),md);
  ok('code block shortcut keeps typed code',/```matlab\nx = 1; % c\n```/.test(md),md);
  ok('table shortcut',/\| a \| b \|\n\| --- \| --- \|/.test(md),md);
  ok('no browser styling junk saved',!/font|style=|<span/.test(md),md);
  ok('subscript shortcut ~2~',/H<sub>2<\/sub>O/.test(md),md);
  ok('superscript shortcut ^2^',/m<sup>2<\/sup>/.test(md),md);
  ok('superscript toolbar button',/<sup>ok<\/sup>/.test(md),md);
  ok('sub/sup render back from markdown',/<sub>2<\/sub>/.test(blocksToHtml({blocks:mdToBlocks('H<sub>2</sub>O')}))&&/<sup>2<\/sup>/.test(blocksToHtml({blocks:mdToBlocks('x<sup>2</sup>')})));
  ok('typed literal <sub> text stays text',/&lt;sub&gt;/.test(mdInline(domInlineToMd((()=>{const d=document.createElement('p');d.textContent='a <sub>b</sub>';return d})()))));
  ok('superscript button shows on',(()=>{const bt=A.root.querySelector('.r-tl [data-cmd=superscript]');return !!bt})());
  /* rich blocks */
  caretEnd(A.body());A.doInsert('math');await wait(eink?250:120);
  if(A.st.rich){const ta=A.rich.ov.querySelector('.r-rtext');ta.value='E=mc^2';ta.dispatchEvent(new Event('input',{bubbles:true}));await wait(300);ok('math editor preview',/katex/.test(A.rich.ov.querySelector('.r-rprev').innerHTML),A.rich.ov.querySelector('.r-rprev').textContent);A.closeRich(true)}else ok('math editor opens',false);
  await wait(120);
  caretEnd(A.body());A.doInsert('diagram');await wait(eink?300:200);
  if(A.st.rich)A.closeRich(true);else ok('diagram editor opens',false);
  for(let i=0;i<40&&!A.body().querySelector('.dgm svg');i++)await wait(150);
  ok('diagram renders (lazy engine)',!!A.body().querySelector('.dgm svg'),A.body().querySelector('.dgm')&&A.body().querySelector('.dgm').textContent);
  caretEnd(A.body());A.doInsert('table');await wait(eink?250:120);A.saveNote();
  md=noteMd(S.notes[nid]);
  ok('math block saved',/\$\$\nE=mc\^2\n\$\$/.test(md),md);
  ok('diagram saved',/```mermaid\nflowchart LR/.test(md),md);
  ok('inserted table saved',(md.match(/\|  \|  \|  \|/g)||[]).length>=2,md);
  /* markdown round trip */
  const again=noteMd({title:S.notes[nid].title,blocks:mdToBlocks(md.replace(/^# .*\n/,''))});
  ok('markdown round trip is stable',again===md,again);
  /* a sync replaces the open note while you are NOT typing: the screen shows the pulled text and nothing is written back */
  {const n=S.notes[nid];A.flushForSync();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
   n.blocks=n.blocks.filter(b=>!(b.k==='h1'&&b.x==='Heading'));n.mod=n.mod+3000;n.dirty=false;
   A.afterSync({pulled:1,merged:0,touched:[nid],filesPulled:false});await wait(300);A.saveNote();await wait(150);
   ok('pulled change stays after the screen refreshes',!/\n# Heading\n/.test(noteMd(S.notes[nid]))&&n.dirty===false,noteMd(n).slice(0,120));}
  /* a sync pulled a newer version while this screen showed the old one: the screen must not write the old text back */
  {const n=S.notes[nid];A.flushForSync();const wasMod=n.mod;
   n.blocks=n.blocks.filter(b=>!/Water is/.test(b.x||''));n.mod=wasMod+5000;n.dirty=false;
   A.st.stale=true;A.saveNote();await wait(250);
   ok('stale screen does not overwrite a pulled change',!/Water is/.test(noteMd(S.notes[nid]))&&n.dirty===false,noteMd(n).slice(-200));
   ok('screen reloads to the pulled version',!/Water is/.test(A.body().textContent));}
  /* comment */
  if(A.touchy&&A.mode()==='edit')A.exitEdit();
  await wait(80);
  const p=[...A.body().querySelectorAll('p')].find(x=>/Plain/.test(x.textContent));
  if(p){const tn=[...p.childNodes].find(n=>n.nodeType===3&&/Plain/.test(n.data));const rg=document.createRange();rg.setStart(tn,0);rg.setEnd(tn,5);getSelection().removeAllRanges();getSelection().addRange(rg);
    A.openComposer();await wait(100);const ct=A.r('ctext');if(ct){ct.value='Check units';A.addComment(ct.value)}await wait(200);
    ok('comment added',S.notes[nid].comments.length===1&&/<!--c\w+-->Plain<!--\/c\w+-->/.test(noteMd(S.notes[nid])),JSON.stringify(S.notes[nid].comments)+noteMd(S.notes[nid]).slice(0,200));
    A.setReview(false);
  }else ok('comment target found',false);
  /* menus stay on screen */
  if(!eink){
    const tries=[['[data-a=gear]','.r-gearm'],[A.k==='web'?'[data-a=notemenu]':'[data-a=more]',A.k==='web'?'.r-notem':'.r-morem'],['[data-a=rowmenu]','.r-rowm']];
    if(A.k==='web')tries.push(['[data-a=ins]','.r-insm'],['[data-a=sty]','.r-stym']);
    for(const [btn,menu] of tries){
      if(A.touchy&&btn==='[data-a=rowmenu]')A.setPages(true);
      await wait(380);const bt=A.root.querySelector(btn);if(!bt){ok('menu button '+btn,false,'missing');continue}
      click(bt);await wait(300);const m=A.root.querySelector(menu+'.open');
      ok('menu '+menu+' opens fully on screen',m&&inView(m),m?JSON.stringify(m.getBoundingClientRect()):'not open');
      A.closeMenus();await wait(50);
      if(A.touchy)A.setPages(false);
    }
  }
  /* archive, trash, restore, delete forever */
  A.noteAct(nid,'archived');await wait(50);
  ok('archive hides the note',!A.notesOf(nbId).some(n=>n.id===nid)&&S.notes[nid].state==='archived');
  A.setState('note',nid,undefined);await wait(50);
  ok('restore brings it back',A.notesOf(nbId).some(n=>n.id===nid));
  A.newNote();await wait(150);const tmp=A.st.note;if(A.touchy&&A.mode()==='edit')A.exitEdit();
  A.noteAct(tmp,'trashed');await wait(50);ok('trash',S.notes[tmp].state==='trashed');
  A.purge('note',tmp);await wait(50);ok('delete forever',!S.notes[tmp]||S.notes[tmp].gone);
  /* search */
  if(eink){A.go('lib',null,null);await wait(60);const q=A.root.querySelector('.r-q');q.value='bold';q.dispatchEvent(new Event('input',{bubbles:true}));await wait(60);ok('search finds the note',/Beam test/.test(A.root.querySelector('.lst').textContent));A.st.q='';A.render()}
  else{if(A.touchy)A.setPages(true);await wait(50);const q=A.r('q');q.value='bold';q.dispatchEvent(new Event('input',{bubbles:true}));await wait(60);ok('search finds the note',/Beam test/.test(A.r('plist').textContent));q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));q.blur();if(A.touchy){A.setMode('read');A.setPages(false)}}
  /* persistence */
  await persistNow();
  const db=await new Promise(ok2=>{const q=indexedDB.open('notes-app',1);q.onsuccess=()=>{const c=q.result.transaction('notes').objectStore('notes').getAll();c.onsuccess=()=>{ok2(c.result);q.result.close()}}});
  ok('saved on the device',db.some(n=>n.id===nid&&n.title==='Beam test'));
  /* back button walks out without errors */
  for(let i=0;i<5;i++){hardBack();await wait(60)}
  ok('back button',true);
  /* settings sheet opens and closes */
  openSettings();await wait(50);ok('settings opens',!!document.getElementById('setov')&&inView(document.querySelector('#setov .setbox')));closeSettings();
  }catch(e){ok('no exception',false,e.stack)}
  window.removeEventListener('error',onE);window.removeEventListener('unhandledrejection',onE);
  ok('no page errors',!errs.length,errs.join(' | '));
  return R;
};
})();
