// THE DRAG SIMULATIONS' SHARED PART (AA-292, RS2): The Snowball, Reasons for the Seasons and Wolves & Deer run on this one file, and on
// /assets/css/sim-kit.css. Load order: the simulation's shell.js (its SIM settings), this, then its play.js.
//
//   SIM (each simulation's shell.js)
//     id, sim, v, parts   its registry id, the name on its events, its version, how many parts
//     counts              the answers that prove a skill (the registry's `items`)
//     needs, ok           { part: [what the parts before it must have left] } and { name: is this saved value a real one? }
//     init()              its Telemetry.init call, written out there so scripts/check-modules.js can read it
//   SimShell, ev()        what is saved, what is sent, and Present mode's switch
//   SimPlay(o)            the one thing to drag, the dial, the picks, the buttons, Jodi's lines and the words on the canvas
//
// Nothing here changes a word or a number a student sees: those are in the simulation's own play.js and model.js.
/* ---------- events ---------- first-party, no sign-in, the simulation's own stream (docs/data-dictionary.md): item ids and
   numbers, never a word a student saw. Present mode is a class at a projector: it sends present_mode and nothing else. */
const TEL={ready:false,q:[]};let PRESENT=false,TEACHER=null;
function send(kind,name,meta){if(PRESENT&&name!=='present_mode')return;const e={kind,name,meta:meta||{}};(window.__events=window.__events||[]).push({ev:name||kind,meta:e.meta});TEL.ready?dispatch(e):TEL.q.push(e);}
function dispatch(e){const T=window.Telemetry;try{e.kind==='track'?T.track(e.name,e.meta):e.kind==='step'?T.step(e.meta.step):T.complete(e.meta);}catch(err){/* never stops the lesson */}}
const track=(name,meta)=>send('track',name,{sim:SIM.sim,v:SIM.v,...meta});
/* ---------- the student's own record ---------- module_progress, so it follows them to another device.
   state: { part, did: what the last screen shows, first: { item: [1 or 0, when] } }. Coming back starts the part they were in.
   A record from a first version ({ completed: true }, another v or none) still means done, and nothing here ever un-does it. */
const REC={part:1,did:{},first:{}},PL={ready:false,known:false,q:[]};let completed=false,started=false;
const num=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi;
function save(){if(PRESENT||!PL.ready)return;
 const at=completed?SIM.parts:REC.part,state=JSON.stringify({part:at,did:completed?{}:REC.did,first:REC.first});
 window.AuthCore.saveModuleProgress(SIM.id,{v:SIM.v,step:at,stepsTotal:SIM.parts,state,...(completed?{completed:true}:{})});}
// What the record says, checked: a part opens only with what the parts before it left.
function readRecord(d){const o={part:1,did:{},first:{},done:!!(d&&d.completed===true)};try{if(d&&d.v===SIM.v){const s=JSON.parse(d.state)||{},w=s.did||{};
  for(const k of SIM.counts){const f=(s.first||{})[k];if(Array.isArray(f)&&(f[0]===0||f[0]===1)&&Number(f[1])>0)o.first[k]=[f[0],Number(f[1])];}
  if(!o.done&&num(s.part,1,SIM.parts-1))while(o.part<s.part&&(SIM.needs[o.part+1]||[]).every(k=>SIM.ok[k](w[k])))for(const k of SIM.needs[++o.part]||[])o.did[k]=w[k];}}catch(e){/* unreadable: as if new */}return o;}
// Their record has been read. What it says is older than anything done on this page, so its first tries stand.
function found(d){if(PRESENT){settled();return;}const o=readRecord(d),mine=Object.keys(REC.first).some(k=>!o.first[k])||completed&&!o.done;
 Object.assign(REC.first,o.first);if(o.done)completed=true;if(!started&&!completed){REC.part=o.part;REC.did=o.did;}PL.ready=true;settled();if(mine||(started&&REC.part>1))save();}
// A counted answer waits here until we know whether it is the first one.
function settled(){PL.known=true;PL.q.splice(0).forEach(f=>f());}
const whenKnown=f=>PL.known?f():PL.q.push(f);

// One thing that happened (play.js calls it). The counted answers also say whether it was the first try ever.
const ev=(name,meta)=>{if(PRESENT)return;
 if(name==='sim_retry_result'||!SIM.counts.includes(meta.item)||!('match' in meta))return track(name,meta);
 whenKnown(()=>{const one=!(meta.item in REC.first);if(one)REC.first[meta.item]=[meta.match,Date.now()];track(name,{...meta,firstTry:one});if(one)save();});};
let TOLD=false;
const SimShell={
 // Start: the part to open, and what the parts before it left. A finished student, or a teacher, starts at the first.
 begin(){started=true;return completed||PRESENT||REC.part<2?null:{part:REC.part,did:{...REC.did}};},
 // A part has opened. `did` is what the student has done so far.
 part(n,did){if(PRESENT)return;REC.part=n;REC.did=did;send('step',null,{step:n});if(n>1)save();},
 finish(){if(PRESENT)return;whenKnown(()=>{send('step',null,{step:SIM.parts});if(!TOLD){TOLD=true;send('complete',null,{});}completed=true;save();});},
 get present(){return PRESENT;},onPresent(){}
};
function previewing(){try{return localStorage.getItem('ag_role')==='teacher'&&localStorage.getItem('ag_account')!=='1';}catch(e){return false;}}
/* Read here, not with loadModuleProgress: a failed read must not look like "nothing saved" and be written over, so it is
   tried again until it works, and nothing is saved until then. Nothing is read or saved for a teacher or their preview. */
async function attach(){const slow=setTimeout(settled,10000);
 for(;;){try{const c=window.AuthCore;await c.anonymousSessionOnly();const u=c.auth.currentUser,a=u&&!u.isAnonymous?await c.getAccount(u.uid):null;
   if(!u||previewing()||(a&&a.role==='teacher')){settled();break;}
   const fs=await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'),s=await fs.getDoc(fs.doc(c.db,'artifacts',c.appId,'users',u.uid,'module_progress',SIM.id));found(s.exists()?s.data():null);break;}
  catch(e){console.warn('['+SIM.id+'] saved place not read yet',e&&e.code);await new Promise(r=>setTimeout(r,4000));}}
 clearTimeout(slow);}
(function up(n){if(window.Telemetry&&window.AuthCore){TEL.ready=true;try{SIM.init();}catch(e){/* the lesson plays on */}TEL.q.splice(0).forEach(dispatch);attach();return;}if(n<300)setTimeout(()=>up(n+1),50);})(0);
/* ---------- Present ---------- for a signed-in teacher only (/js/present-mode.js); the button is the lesson row's. */
function setPresent(on){if(on===PRESENT||(on&&!TEACHER))return;PRESENT=on;send('track','present_mode',{on});document.body.classList.toggle('present',on);window.LessonBar.present(on,pressed);SimShell.onPresent();}
function pressed(on){setPresent(on);window.AgPresent.remember(TEACHER.uid,PRESENT);}
window.AgPresent.whenTeacher(t=>{TEACHER=t;window.LessonBar.present(false,pressed);if(window.AgPresent.decide(t.uid))setPresent(true);});

/* ---------- playing it ----------
   o: draw()          draws the whole picture (it calls K.size() first)
      at(e)           where the pointer is, in the units of view.u (years, months, days)
      say(u)          view.u in words, for a screen reader
      keys [1,5]      how far an arrow key and Page Up move it;  near, slack: how close counts as there (a number, or a function when the scale changes), how far counts as moved
      leap            a jump this big in one pointer move is ignored (a circle has two ways round)
      ms()            how long "Move it for me" takes from here
      stops [...]     the parts, in order;  did(): what is saved with a part;  opened(name): anything else a new part resets
      fresh           what view starts with on every new screen
      ink             the canvas words' usual colour
   view is one object for good: K.show empties and refills it. view.u is where the thing is now. */
function SimPlay(o){
"use strict";
const $=q=>document.querySelector(q),cv=$("#field"),c=cv.getContext("2d",{alpha:false}),G=$("#grab"),A=$("#auto"),fam=getComputedStyle(document.documentElement);
const view={},words=[],tags=[];   // words, tags: what is written on the canvas right now, and where. The walk tests read them.
let anim=null,drag=null;
const still=()=>window.AG_REDUCED_MOTION===true,stop=()=>{anim=null;};
const K={$,cv,c,view,words,tags,W:0,H:0,small:false,T:1,still,get busy(){return !!anim;},
  // T is how much bigger the words on the canvas are: 1 for a student, up to 1.7 in Present mode, for the back of a room.
  size(){words.length=tags.length=0;const s=$("#stage").getBoundingClientRect();K.W=s.width;K.H=s.height;K.small=s.width<760;K.T=SimShell.present&&!K.small?Math.max(1.15,Math.min(1.7,s.width/1130,s.height/560)):1;$("#stage").style.setProperty("--p",K.T);return s;},
  // The canvas is as big as the screen's own pixels, up to two for one.
  canvas(){const dpr=Math.min(2,window.devicePixelRatio||1),w=Math.round(K.W*dpr),h=Math.round(K.H*dpr);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}c.setTransform(dpr,0,0,dpr,0,0);return dpr;},
  font:(px,disp)=>"700 "+px*K.T+"px "+(disp?fam.getPropertyValue("--font-display"):fam.getPropertyValue("--font-ui")),
  text(s,x,y,px,p){p=p||{};c.font=K.font(px,p.disp);c.textAlign=p.a||"center";c.textBaseline="middle";if("fontVariantCaps" in c)c.fontKerning="normal";
    if(p.halo){c.lineWidth=4;c.lineJoin="round";c.strokeStyle=p.halo;c.strokeText(s,x,y);}c.fillStyle=p.c||o.ink;c.fillText(s,x,y);
    const w=c.measureText(s).width;words.push({s,px:px*K.T,w,h:px*K.T,x:x-(p.a==="left"?0:p.a==="right"?w:w/2),y:y-px*K.T/2});},
  box(x,y,w,h,r,fill,stroke){tags.push({x,y,w,h});K.panel(x,y,w,h,r,fill,stroke);},
  panel(x,y,w,h,r,fill,stroke){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=2.5;c.stroke();}},
  /* the one thing you drag */
  grab(x,y,d){if(!view.live){G.hidden=true;return;}G.hidden=false;G.style.cssText=`left:${x}px;top:${y}px;width:${d}px;height:${d}px`;G.setAttribute("aria-valuemin",view.start);G.setAttribute("aria-valuemax",view.end);G.setAttribute("aria-valuenow",Math.round(view.u));G.setAttribute("aria-valuetext",o.say(view.u));},
  ready(start,end,done){Object.assign(view,{start,end,u:start,done,live:true});G.classList.remove("moved");A.hidden=false;o.draw();},
  // Something that plays by itself for ms, then rests. Not at all with reduced motion.
  roll(ms,step){if(still())return;const s=performance.now(),me=anim={};(function f(n){if(anim!==me)return;const t=Math.max(0,Math.min(1,(n-s)/ms));if(t>=1)anim=null;step(t);if(t<1)requestAnimationFrame(f);})(s);},
  /* parts of the screen: every one says two things, what's going on and then what to do */
  put(what,todo){$("#line").innerHTML=what;$("#todo").innerHTML=todo||"";$("#todo").hidden=!todo;},
  say(what,todo){K.put(what,todo);$("#line").focus({preventScroll:true});o.draw();},
  show(name,v){for(const k of Object.keys(view))delete view[k];Object.assign(view,o.fresh,v);stop();drag=null;A.hidden=true;K.dial(null);K.buttons([]);$("#cover").hidden=name!=="cover";$("#wrap").hidden=name!=="wrap";$("#say").hidden=name==="cover"||name==="wrap";if(o.opened)o.opened(name);
    const n=o.stops.indexOf(name),last=o.stops.length-1;if(n>=0)LessonBar.progress(n+1,last+1);if(n>=0&&n<last)SimShell.part(n+1,o.did());window.scrollTo(0,0);},
  buttons(list){const a=$("#acts");a.textContent="";a.hidden=!list.length;list.forEach(([label,fn,ghost])=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.className=ghost?"ghost":"go";b.addEventListener("click",fn);a.appendChild(b);});},
  // d: { label, less, more, value, min, max, step, by, fmt(v), say(v) for a screen reader if it differs, change(v) }. The buttons move it by `by`, the slider by `step`.
  dial(d){const el=$("#dock");el.textContent="";el.className="";el.hidden=!d;el.setValue=null;if(!d)return;el.className="dial";let v=d.value;const by=d.by||d.step;
    const mk=(t,l,n)=>{const b=document.createElement("button");b.type="button";b.textContent=t;b.setAttribute("aria-label",l);b.addEventListener("click",()=>set(v+n));return b;},m=mk("−",d.less||"Less",-by),p=mk("+",d.more||"More",by),sl=document.createElement("input"),out=document.createElement("div"),name=document.createElement("label");
    name.textContent=d.label;name.htmlFor="slider";name.className="name";sl.type="range";sl.id="slider";sl.min=d.min;sl.max=d.max;sl.step=d.step;sl.addEventListener("input",()=>set(+sl.value));out.className="val";out.setAttribute("aria-live","polite");out.innerHTML="<b></b>";
    function set(n,quiet){v=Math.max(d.min,Math.min(d.max,+(Math.round(n/d.step)*d.step).toFixed(2)));sl.value=v;sl.setAttribute("aria-valuetext",(d.say||d.fmt)(v));out.firstChild.textContent=d.fmt(v);m.disabled=v<=d.min;p.disabled=v>=d.max;if(!quiet)d.change(v);}
    el.append(name,m,sl,p,out);el.setValue=set;set(v,true);},
  // list: [value, html], one button each
  picks(list,fn,look){const el=$("#dock");el.textContent="";el.className="picks"+(look?" "+look:"");el.hidden=false;list.forEach(([v,html])=>{const b=document.createElement("button");b.type="button";b.innerHTML=html;b.addEventListener("click",()=>fn(v));el.appendChild(b);});},
  // the last screen: [what, their first try, what it was], and the words over that third one
  rows(list,was="What it was"){$("#rows").innerHTML=list.map(([t,a,b])=>`<li><b>${t}</b><span class="g"><small>Your first try</small>${a}</span><span><small>${was}</small>${b}</span></li>`).join("");o.draw();$("#wrap h2").focus({preventScroll:true});}
};
function push(u){if(!view.live)return;view.u=Math.max(view.start,Math.min(view.end,u));if(view.u>view.start+(o.slack||0)){G.classList.add("moved");$("#dock").classList.add("busy");}
  if(view.end-view.u<(typeof o.near==="function"?o.near():o.near)){view.u=view.end;view.live=false;drag=null;stop();A.hidden=true;$("#dock").classList.remove("busy");o.draw();const f=view.done;f();return;}o.draw();}
G.addEventListener("pointerdown",e=>{stop();drag=o.at(e)-view.u;G.setPointerCapture(e.pointerId);e.preventDefault();G.focus({preventScroll:true});});
G.addEventListener("pointermove",e=>{if(drag==null)return;const u=o.at(e)-drag;if(Math.abs(u-view.u)<(o.leap||Infinity))push(u);});
["pointerup","pointercancel"].forEach(n=>G.addEventListener(n,()=>{drag=null;}));
G.addEventListener("keydown",e=>{const[a,b]=o.keys,n={ArrowRight:a,ArrowUp:a,ArrowLeft:-a,ArrowDown:-a,PageUp:b,PageDown:-b,End:999}[e.key];if(n){e.preventDefault();stop();push(view.u+n);}});
// for anyone who can't or doesn't want to drag
A.addEventListener("click",()=>{if(anim)return;if(still())return push(view.end);const u0=view.u,end=view.end,ms=o.ms();A.hidden=true;K.roll(ms,t=>push(u0+(end-u0)*t));});
window.__kit=K;   // the walk tests read what is on the canvas from here
return K;
}
