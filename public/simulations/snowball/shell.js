// THE SNOWBALL v2.1 (AA-291, SB2): what is saved, what is sent, and Present mode's switch.
// play.js plays the lesson and tells this file what happened; nothing here changes a word or a number a student sees.
const MOD='snowball', PARTS=5;
/* ---------- what counts ----------
   COUNTS: the three answers that prove a skill (the registry's `items`). Each event carries match 1 or 0, and only the first
   one ever, on any device, has firstTry true. Every other answer is practice. */
const COUNTS=['grow-curve','early-or-more-30','debt-payment'];
/* ---------- events ---------- first-party, no sign-in, stream 'snowball' (docs/data-dictionary.md): item ids and numbers,
   never a word a student saw. Present mode is a class at a projector: it sends present_mode and nothing else. */
const TEL={ready:false,q:[]};let PRESENT=false,TEACHER=null;
function send(kind,name,meta){if(PRESENT&&name!=='present_mode')return;const e={kind,name,meta:meta||{}};(window.__events=window.__events||[]).push({ev:name||kind,meta:e.meta});TEL.ready?dispatch(e):TEL.q.push(e);}
function dispatch(e){const T=window.Telemetry;try{e.kind==='track'?T.track(e.name,e.meta):e.kind==='step'?T.step(e.meta.step):T.complete(e.meta);}catch(err){/* never stops the lesson */}}
const track=(name,meta)=>send('track',name,{sim:MOD,v:'2.1',...meta});
/* ---------- the student's own record ---------- module_progress, so it follows them to another device.
   state: { part, did: the numbers the last screen shows, first: { item: [1 or 0, when] } }. Coming back starts the part they
   were in. A record from the first version ({ completed: true }, no v) still means done, and nothing here ever un-does it. */
const REC={part:1,did:{},first:{}},PL={ready:false,known:false,q:[]};let completed=false,started=false;
const num=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi;
function save(){if(PRESENT||!PL.ready)return;
 const at=completed?PARTS:REC.part,state=JSON.stringify({part:at,did:completed?{}:REC.did,first:REC.first});
 window.AuthCore.saveModuleProgress(MOD,{v:'2.1',step:at,stepsTotal:PARTS,state,...(completed?{completed:true}:{})});}
// What the record says, checked: a part opens only with the numbers the parts before it left.
function readRecord(d){const o={part:1,did:{},first:{},done:!!(d&&d.completed===true)};try{if(d&&d.v==='2.1'){const s=JSON.parse(d.state)||{},w=s.did||{};
  for(const k of COUNTS){const f=(s.first||{})[k];if(Array.isArray(f)&&(f[0]===0||f[0]===1)&&Number(f[1])>0)o.first[k]=[f[0],Number(f[1])];}
  if(!o.done&&num(s.part,1,4)){const has=[num(w.guess,1,99999),num(w.at40,600,7200),num(w.at30,600,4500)];
   let p=1;while(p<s.part&&has[p-1])p++;o.part=p;if(p>1)o.did.guess=w.guess;if(p>2)o.did.at40=w.at40;if(p>3)o.did.at30=w.at30;}}}catch(e){/* unreadable: as if new */}return o;}
// Their record has been read. What it says is older than anything done on this page, so its first tries stand.
function found(d){if(PRESENT){settled();return;}const o=readRecord(d),mine=Object.keys(REC.first).some(k=>!o.first[k])||completed&&!o.done;
 Object.assign(REC.first,o.first);if(o.done)completed=true;if(!started&&!completed){REC.part=o.part;REC.did=o.did;}PL.ready=true;settled();if(mine||(started&&REC.part>1))save();}
// A counted answer waits here until we know whether it is the first one.
function settled(){PL.known=true;PL.q.splice(0).forEach(f=>f());}
const whenKnown=f=>PL.known?f():PL.q.push(f);

// One thing that happened (play.js calls it). The three counted answers also say whether it was the first try ever.
const ev=(name,meta)=>{if(PRESENT)return;
 if(name==='sim_retry_result'||!COUNTS.includes(meta.item)||!('match' in meta))return track(name,meta);
 whenKnown(()=>{const one=!(meta.item in REC.first);if(one)REC.first[meta.item]=[meta.match,Date.now()];track(name,{...meta,firstTry:one});if(one)save();});};
const SnowShell={
 // Start: the part to open, and what the parts before it left. A finished student, or a teacher, starts at the first.
 begin(){started=true;return completed||PRESENT||REC.part<2?null:{part:REC.part,did:{...REC.did}};},
 // A part has opened. `did` is what the student has done so far.
 part(n,did){if(PRESENT)return;REC.part=n;REC.did=did;send('step',null,{step:n});if(n>1)save();},
 finish(){if(PRESENT)return;whenKnown(()=>{send('step',null,{step:PARTS});if(!TOLD){TOLD=true;send('complete',null,{});}completed=true;save();});},
 get present(){return PRESENT;},onPresent(){}
};
let TOLD=false;
function previewing(){try{return localStorage.getItem('ag_role')==='teacher'&&localStorage.getItem('ag_account')!=='1';}catch(e){return false;}}
/* Read here, not with loadModuleProgress: a failed read must not look like "nothing saved" and be written over, so it is
   tried again until it works, and nothing is saved until then. Nothing is read or saved for a teacher or their preview. */
async function attach(){const slow=setTimeout(settled,10000);
 for(;;){try{const c=window.AuthCore;await c.anonymousSessionOnly();const u=c.auth.currentUser,a=u&&!u.isAnonymous?await c.getAccount(u.uid):null;
   if(!u||previewing()||(a&&a.role==='teacher')){settled();break;}
   const fs=await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'),s=await fs.getDoc(fs.doc(c.db,'artifacts',c.appId,'users',u.uid,'module_progress',MOD));found(s.exists()?s.data():null);break;}
  catch(e){console.warn('['+MOD+'] saved place not read yet',e&&e.code);await new Promise(r=>setTimeout(r,4000));}}
 clearTimeout(slow);}
(function up(n){if(window.Telemetry&&window.AuthCore){TEL.ready=true;try{window.Telemetry.init({ module:'snowball', gameName:'The Snowball', stepsTotal:5, stream:'snowball' });}catch(e){/* the lesson plays on */}TEL.q.splice(0).forEach(dispatch);attach();return;}if(n<300)setTimeout(()=>up(n+1),50);})(0);
/* ---------- Present ---------- for a signed-in teacher only (/js/present-mode.js); the button is the lesson row's. */
function setPresent(on){if(on===PRESENT||(on&&!TEACHER))return;PRESENT=on;send('track','present_mode',{on});document.body.classList.toggle('present',on);window.LessonBar.present(on,pressed);SnowShell.onPresent();}
function pressed(on){setPresent(on);window.AgPresent.remember(TEACHER.uid,PRESENT);}
window.AgPresent.whenTeacher(t=>{TEACHER=t;window.LessonBar.present(false,pressed);if(window.AgPresent.decide(t.uid))setPresent(true);});
