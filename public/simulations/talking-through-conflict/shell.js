// TALKING THROUGH CONFLICT (AA-255, TC1): what is saved, what is sent, and the link to each level.
// model.js holds every word; index.html draws it. tests/talking-through-conflict*.test.mjs hold all three.
const MOD='talking-through-conflict';
const SLUG={'ask-first':1,'called-a-name':2,'speak-up':3,'ask-for-it':4,'take-feedback':5};
const SLUGS=Object.keys(SLUG),linked=()=>SLUG[new URLSearchParams(location.search).get('level')]||0;
/* ---------- what counts ----------
   COUNTS: the six answers that prove a skill (the registry's `items`). Each is sent as sim_check with match 1 or 0, and
   only the first one ever, on any device, has firstTry true. The other questions are practice, sent as sim_predict.
   JUST: level 3's two questions have no right answer, so they never carry a match: that they were answered is all there is. */
const COUNTS=['l1-know','l1-new','l2-new','l4-new','l5-sort','l5-new'],JUST=['l3-cost','l3-new'];
/* ---------- events ---------- first-party, no sign-in, stream 'talk' (docs/data-dictionary.md): ids and numbers, never a
   word a student saw. Present mode is a class at a projector: it sends present_mode and nothing else. */
const TEL={ready:false,q:[]};let PRESENT=false,TEACHER=null;
function send(kind,name,meta){if(PRESENT&&name!='present_mode')return;const e={kind,name,meta:meta||{}};(window.__events=window.__events||[]).push({ev:name||kind,meta:e.meta});TEL.ready?dispatch(e):TEL.q.push(e)}
function dispatch(e){const T=window.Telemetry;try{e.kind=='track'?T.track(e.name,e.meta):e.kind=='step'?T.step(e.meta.step):T.complete(e.meta)}catch(err){/* never stops the lesson */}}
const ev=(name,meta)=>send('track',name,{sim:MOD,v:'1',...meta});
/* ---------- the student's own record ---------- the way The Dig keeps it (AA-180): module_progress, so it follows them to
   another device. state: { done: { level: 'Done' }, first: { item: [1 or 0, when] } }. A level is saved at its wrap; leaving
   in the middle saves no place in it. Nothing is read or saved for a teacher, a teacher's preview or Present mode. */
const REC={done:{},first:{}},PL={ready:false,known:false,q:[],drawn:()=>{}};let completed=false;
function save(){if(PRESENT||!PL.ready)return;const n=Object.keys(REC.done).length;
 window.AuthCore.saveModuleProgress(MOD,{v:'1',step:n,stepsTotal:5,state:JSON.stringify({done:REC.done,first:REC.first}),...(n?{completed:true}:{})})}
function readRecord(d){const o={done:{},first:{}};try{if(d&&d.v==='1'){const s=JSON.parse(d.state)||{};
  for(const n of Object.values(SLUG))if((s.done||{})[n]==='Done')o.done[n]='Done';
  for(const k of COUNTS){const f=(s.first||{})[k];if(Array.isArray(f)&&(f[0]===0||f[0]===1)&&Number(f[1])>0)o.first[k]=[f[0],Number(f[1])]}}}catch(e){/* unreadable: as if new */}return o}
// Their record has been read. What it says is older than anything done on this page, so its first tries stand.
function found(d){if(PRESENT){settled();return}const o=readRecord(d),more=Object.keys(REC.done).some(n=>!o.done[n])||Object.keys(REC.first).some(k=>!o.first[k]);
 Object.assign(REC.done,o.done);Object.assign(REC.first,o.first);PL.ready=true;settled();if(more)save();PL.drawn()}
// A counted answer waits here until we know whether it is the first one.
function settled(){PL.known=true;PL.q.splice(0).forEach(f=>f())}
const whenKnown=f=>PL.known?f():PL.q.push(f);
/* One answer. `ok` true or false; level 3's two never pass one on. */
function answered(item,choice,ok,level){if(PRESENT)return;
 if(JUST.includes(item))return ev('sim_predict',{item,choice,level});
 if(!COUNTS.includes(item))return ev('sim_predict',{item,choice,match:ok?1:0,level});
 whenKnown(()=>{const one=!(item in REC.first);if(one)REC.first[item]=[ok?1:0,Date.now()];ev('sim_check',{item,choice,match:ok?1:0,firstTry:one,level});if(one)save()})}
/* A level played to its wrap. One is enough to finish the lesson. */
function finishedLevel(n,takes){ev('sim_finish',{level:n,try:takes});if(PRESENT)return;
 whenKnown(()=>{REC.done[n]='Done';send('step',null,{step:Object.keys(REC.done).length});if(!completed){completed=true;send('complete',null,{})}save()})}
function previewing(){try{return localStorage.getItem('ag_role')==='teacher'&&localStorage.getItem('ag_account')!=='1'}catch(e){return false}}
/* Read here, not with loadModuleProgress: a failed read must not look like "nothing saved" and be written over, so it is
   tried again until it works, and nothing is saved until then. (In a live class LabLive reads it.) */
async function attach(){const slow=setTimeout(settled,10000);
 for(;;){try{const c=window.AuthCore;await c.anonymousSessionOnly();const u=c.auth.currentUser,a=u&&!u.isAnonymous?await c.getAccount(u.uid):null;
   if(!u||previewing()||(a&&a.role==='teacher')){settled();break}
   const fs=await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'),s=await fs.getDoc(fs.doc(c.db,'artifacts',c.appId,'users',u.uid,'module_progress',MOD));found(s.exists()?s.data():null);break}
  catch(e){console.warn('['+MOD+'] saved levels not read yet',e&&e.code);await new Promise(r=>setTimeout(r,4000))}}
 clearTimeout(slow)}
(function up(n){if(window.Telemetry&&window.AuthCore){TEL.ready=true;try{window.Telemetry.init({ module:'talking-through-conflict', gameName:'Talking Through Conflict', stepsTotal:5, stream:'talk' })}catch(e){/* the lesson plays on */}TEL.q.splice(0).forEach(dispatch);if(!window.LabLive.joined)attach();return}if(n<300)setTimeout(()=>up(n+1),50)})(0);
