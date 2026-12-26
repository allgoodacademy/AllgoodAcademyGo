/* THE WHOLE COMPUTER (AA-220, WC1), the site around the lesson: what is sent, what is saved, and Jodi's voice.
   Loaded after model.js and before shell.js. The lesson itself is model.js (every tap), screens.js, shell.js and play.js.

   Nothing a student types is read, saved or sent: any key fills in the next letter (model.js 'type' and 'ek').

   EVENTS (first-party, no sign-in, stream 'computer'): sim_start, sim_predict, sim_check, sim_finish and audio_mode, with
   ids and choices only (docs/data-dictionary.md). A skill's evidence is `sim_check` with an item `<level>:<skill>` and
   firstTry true, from the second job in each level and the big job. The first job (tags on), the scenes and the quick
   check (items `check:<level>`) never count toward a skill. */
const MOD='the-whole-computer',TEL={ready:false,q:[]},LOG=[];
function send(kind,name,meta){const e={kind,name,meta:meta||{}};LOG.push({ev:name||kind,...e.meta});TEL.ready?dispatch(e):TEL.q.push(e)}
function dispatch(e){const T=window.Telemetry;try{e.kind=='track'?T.track(e.name,e.meta):e.kind=='step'?T.step(e.meta.step):T.complete(e.meta)}catch(err){/* never stops the lesson */}}
const track=(name,meta)=>send('track',name,{sim:MOD,v:'1',...meta});

/* HER PLACE. Stickers follow a student to another device in their own module_progress document, the way The Dig saves
   (AA-180), with a copy on this device so the lid is right before that answers.
     done   { level: 'A of N' | 'Q' }   a sticker, and how it was earned ('Q': the quick check, "You knew it")
     q      { level: 1 | 0 }            the first quick check: knew it or not. Its own line for a teacher, never a finish
     first  { '<level>:<skill>': [1 | 0, when] }   each skill's first try, once. Written the moment it's decided, so
                                        leaving a job and starting it again is not a second first try
     fin    1                           the big job is done, which is what finished means
   Nothing is read or saved for a teacher, signed in or looking around as a student. */
const KEY='aa_whole_computer',LEVELS=[1,2,3,5,6,8,4],SCORED={j2:1,c2:2,f2:3,m2:5,s2:6,x2:8,big:4};
const PL={ready:false,off:false,cloud:false,uid:'',known:false},S={done:{},q:{},first:{},qc:0,fin:0},NEW={done:{},q:{},first:{}};let OLD=null;
const okItem=k=>{const[l,s]=String(k).split(':');return!!(LV[l]&&LV[l].includes(s))};
function tidy(d){const o={done:{},q:{},first:{},qc:0,fin:0};if(!d||typeof d!='object')return o;
 for(const l of LEVELS){const v=(d.done||{})[l];if(typeof v=='string'&&(v=='Q'&&l!=4||/^\d{1,2} of \d{1,2}$/.test(v)))o.done[l]=v;const q=(d.q||{})[l];if(q===0||q===1)o.q[l]=q}
 for(const k in d.first||{}){const f=d.first[k];if(okItem(k)&&Array.isArray(f)&&(f[0]===0||f[0]===1)&&Number(f[1])>0)o.first[k]=[f[0],Number(f[1])]}
 o.qc=d.qc?1:0;o.fin=d.fin?1:0;return o}
// Two copies into one: a finished level beats a quick-check sticker, the newer finish wins, and the earliest first try stands.
function join(a,b){for(const l in b.done)if(b.done[l]!='Q'||!a.done[l])a.done[l]=b.done[l];for(const l in b.q)if(!(l in a.q))a.q[l]=b.q[l];
 for(const k in b.first)if(!a.first[k]||b.first[k][1]<a.first[k][1])a.first[k]=b.first[k];a.qc=a.qc||b.qc||0;a.fin=a.fin||b.fin||0;return a}
const local=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}};
const real=()=>LEVELS.filter(l=>S.done[l]&&S.done[l]!='Q').length;
function save(){if(PL.off||!PL.ready)return;const st={done:S.done,q:S.q,first:S.first,qc:S.qc,fin:S.fin};
 try{localStorage.setItem(KEY,JSON.stringify({u:PL.uid,...st}))}catch(e){/* storage blocked: the account still has it */}
 if(PL.cloud)window.AuthCore.saveModuleProgress(MOD,{v:'1',step:S.fin?LEVELS.length:real(),stepsTotal:LEVELS.length,state:JSON.stringify(st),...(S.fin?{completed:true}:{})})}
const stick=(l,v)=>{S.done[l]=NEW.done[l]=v},knew=(l,v)=>{if(!(l in S.q))S.q[l]=NEW.q[l]=v};
/* One skill's result in a scored job. True only when this is its first try. */
function tried(l,k,ok){const id=l+':'+k,one=!S.first[id];if(one)S.first[id]=NEW.first[id]=[ok?1:0,Date.now()];track('sim_check',{item:id,match:ok?1:0,firstTry:one});return one}
/* After every tap in a scored job: a wrong step or a hint settles that skill's first try there and then. */
function settle(L){const l=SCORED[L.w.id];if(!l)return;let n=0;for(const k of LV[l])if(!clean(L,k)&&!S.first[l+':'+k]){tried(l,k,0);L.told=L.told||{};L.told[k]=1;n++}if(n)save()}
// "Not you? Start over", for a shared laptop with nobody signed in. The stickers go; a first try already made never counts again.
// Pressed before the saved copy has arrived, it still holds: found() leaves those stickers out.
function startOver(){S.done={};NEW.done={};S.qc=0;PL.wiped=!PL.ready;save()}
function previewing(){try{return localStorage.getItem('ag_role')==='teacher'&&localStorage.getItem('ag_account')!=='1'}catch(e){return false}}
/* Read here, not with loadModuleProgress: a failed read must not look like "nothing saved" and be written over. */
async function attach(){const c=window.AuthCore;try{await c.anonymousSessionOnly();const u=c.auth.currentUser;if(!u)return found(null,'');const a=await c.getAccount(u.uid);
  if(previewing()||a.role==='teacher'){PL.off=true;OLD=null;Object.assign(S,join(tidy(null),{...NEW,qc:0,fin:0}));return changed()}
  PL.known=!u.isAnonymous||!!a.classroomCode;
  const fs=await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'),s=await fs.getDoc(fs.doc(c.db,'artifacts',c.appId,'users',u.uid,'module_progress',MOD));
  let d=null;if(s.exists())try{d=JSON.parse(s.data().state)}catch(e){/* unreadable: this device's copy stands */}
  PL.cloud=true;found(d,u.uid,s.exists()&&s.data().completed===true)}catch(e){console.warn('['+MOD+'] saved place not read',e&&e.code);found(null,PL.uid)}}
/* This device's copy belongs to whoever saved it. Another student's is dropped; one saved with no session is kept. */
function found(d,uid,fin){const mine=OLD&&(!OLD.u||!uid||OLD.u==uid),o=join(tidy(d),tidy(mine?OLD:null));join(o,{...NEW,qc:S.qc&&Object.keys(NEW.q).length?1:0,fin:NEW.fin||0});if(fin)o.fin=1;if(PL.wiped){o.done={};o.qc=0}
 for(const l in NEW.done)o.done[l]=NEW.done[l];Object.assign(S,o);PL.uid=uid||(OLD&&OLD.u)||'';PL.ready=true;if(Object.keys(S.done).length||Object.keys(S.first).length||S.qc)save();changed()}
OLD=local();if(OLD){PL.uid=OLD.u||'';Object.assign(S,tidy(OLD))}
// play.js says what is on the screen: the cover and the lid are drawn again when the saved stickers arrive.
let redraw=null;const changed=()=>{if(redraw)redraw()};
(function up(n){if(window.Telemetry&&window.AuthCore){TEL.ready=true;try{window.Telemetry.init({ module:'the-whole-computer', gameName:'The Whole Computer', stepsTotal:7, stream:'computer' })}catch(e){/* the lesson plays on */}TEL.q.splice(0).forEach(dispatch);attach();return}
 if(n<300)setTimeout(()=>up(n+1),50);else found(null,PL.uid)})(0);

/* JODI'S VOICE (docs/the-whole-computer-audio.md): The Dig's pattern. Listen or Read, one choice per device shared with
   the labs (aa_jodi_voice). Recorded clips are looked up by the words on the screen: manifest.json maps a line to its clip,
   and a caption made of two lines plays both. The words are always on the screen. No clips, no buttons.
   The pages inside the practice laptop are silent. */
const HEARD={now:null};
const Voice={available:false,on:false,m:{},keys:[],q:[],src:null,n:0,blocked:null,el:document.getElementById('jodi-audio'),
 saved(){try{return localStorage.getItem('aa_jodi_voice')}catch(e){return null}},
 words(h){const d=document.createElement('template');d.innerHTML=h;return d.content.textContent.replace(/\s+/g,' ').trim()},
 parts(h){return voiceParts(this.words(h),this.keys).hit},   // model.js. A changing number or file type has no clip ("You can skip 2 of 6.")
 has(h){return this.available&&this.parts(h).length>0},
 set(on,how){this.on=!!on;if(how){try{localStorage.setItem('aa_jodi_voice',on?'listen':'read')}catch(e){/* storage blocked: not remembered */}}send('track','audio_mode',{mode:on?'listen':'read'});if(!on)this.stop();this.draw()},
 draw(){document.querySelectorAll('[data-hear]').forEach(b=>{b.hidden=!this.has(spoken(b.dataset.hear));b.setAttribute('aria-pressed',this.src==b.dataset.hear)});
  document.querySelectorAll('.snd').forEach(b=>{b.hidden=!this.available;b.setAttribute('aria-pressed',this.on)});
  const v=document.getElementById('vrow');if(v)v.hidden=!this.available;document.querySelectorAll('[data-vv]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.vv=='listen')==this.on))},
 play(src,also){this.stop();if(!this.available)return;this.q=this.parts(spoken(src));if(also)this.q.push(...this.parts(spoken(also)));if(!this.q.length)return;this.src=src;HEARD.now=this.q.slice();this.next();if(src=='cap')talk()},
 next(){const k=this.q.shift();if(!k)return this.stop();const n=++this.n,src=this.src;this.el.src=this.m[k];this.draw();const p=this.el.play();
  if(p&&p.catch)p.catch(e=>{if(this.n!=n)return;this.stop();if(e&&e.name=='NotAllowedError')this.blocked=src})},   // no tap yet: it plays on the first one
 stop(){this.n++;this.q=[];this.blocked=null;this.el.pause();this.src=null;this.draw()},
 say(src,also){if(this.on)this.play(src,also);else this.stop()},
 async load(){let m=null;try{const r=await fetch('/assets/audio/the-whole-computer/manifest.json',{cache:'no-cache'});if(r.ok)m=await r.json()}catch(e){/* no clips: she's read, not heard */}
  if(!m||!Object.keys(m).length)return;this.m=m;this.keys=Object.keys(m).sort((a,b)=>b.length-a.length);this.available=true;this.set(this.saved()!='read');
  if(this.on&&!this.src){if(document.getElementById('say')&&!document.getElementById('cap').hidden)this.play('cap')}}};
// The words on the screen for each Hear button: her caption, the step in the yellow bar, or the note beside it.
function spoken(k){const e=document.querySelector({cap:'#say',job:'#job .jt > b',note:'#note .sy'}[k]);return e?e.innerHTML:''}
Voice.el.addEventListener('ended',()=>Voice.next());Voice.el.addEventListener('error',()=>{if(Voice.src)Voice.next()});
for(const t of['pointerdown','keydown'])document.addEventListener(t,e=>{const b=Voice.blocked;if(b&&Voice.on&&!(e.target.closest&&e.target.closest('[data-hear],.snd')))Voice.play(b)},true);
document.addEventListener('click',e=>{const h=e.target.closest('[data-hear]'),s=e.target.closest('.snd'),v=e.target.closest('[data-vv]');
 if(h)Voice.src==h.dataset.hear?Voice.stop():Voice.play(h.dataset.hear);
 if(s){Voice.set(!Voice.on,1);if(Voice.on)Voice.play(document.getElementById('cap').hidden?'job':'cap')}
 if(v)Voice.set(v.dataset.vv=='listen',1)});
const hearBtn=(k,what)=>`<button type="button" class="hear" data-hear="${k}" aria-label="Hear ${what}" title="Hear ${what}" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500v15l12-7.500z" fill="currentColor"/></svg><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></button>`;
const SND='<button type="button" class="snd" aria-pressed="false" aria-label="Jodi\'s voice" title="Jodi\'s voice" hidden><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.250" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor"/><g class="on"><path d="M15.500 8.500a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></g><g class="off"><path d="m22 9-6 6M16 9l6 6"/></g></svg></button>';
