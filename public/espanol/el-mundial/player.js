/* EL MUNDIAL V2, the player. The same player as La Habana's (AA-267) and La selva's (AA-286), with this story's own
   stop: the VAR, the video replay. story.js is every word, art.js every drawing, live.js the class part.

   HOW IT RUNS. One loop walks the chapters' beats. RUN is this playing's number: stop() adds one, and every wait,
   tap and clip of the old number then never finishes, so nothing from it can happen later.

   ANSWERS. The first answer to anything is the only one kept. The four stops keep the item ids they are reported
   under: hostel 6, train 7, stadium 8, the end 9. Ids are never renamed or reused: 1 to 5 belong to the first version
   of this story, and its Embarque and Aduana ask different questions. So everything this page keeps or sends says
   version 2 (`v`), and Mission Control never mixes the two (report.json and checks.json, `older`).

   A STUDENT'S PLACE is their own module_progress/el-mundial, read before anything is written:
     nothing there           a new one
     version 2               carry on from the same chapter
     version 1, finished     left exactly as it is; this playing is not saved
     version 1, not finished moved whole into `v1`, and version 2 starts fresh
   Item ids and 0/1 only. Nothing is typed anywhere in this story. */
(function () {
'use strict';
const $=id=>document.getElementById(id),S=window.STORY,A=window.ART,ST=window.StoryTrack,html=document.documentElement;
const SLUG='el-mundial',V=2,AUDIO='/assets/audio/espanol/el-mundial-v2/',IMG='/assets/espanol/el-mundial-v2/';
const RM=()=>!!window.AG_REDUCED_MOTION;
const GATE={p1:6,p2:7,p3:8,p4:9},LIVE_ID={p1:'hostal',p2:'tren',p3:'estadio',p4:'final'},ORDER=['p1','p2','p3','p4'];
const KEY=['pret','imp'];   // a stop's two options, it happened then and it was already so, in story.js's order: report.json's option order
const NAMES={facu:'Facu',lucia:'Lucía',rosa:'Rosa',olga:'Olga'};
/* What each picture shows, for a student who can't see it. The meaning, never "right" or "wrong". */
const ALT={conoci:'Two frames. Before: William and Facu are strangers. At the hostel: they say hello for the first time. A dot on the line of time',
 conocia:'Two frames. Before: William and Facu are already friends at school. At the hostel: still friends. A bar that starts before and keeps going',
 tuvo:'Two frames. Before: Mateo has no tickets. On the train: someone hands him the tickets. A dot on the line of time',
 tenia:'Two frames. Before: the tickets are in Mateo\'s backpack. On the train: still in his backpack. A bar that starts before and keeps going',
 supe:'Two frames. Before: William has a question mark. At the stadium: he finds out, 36 years. A dot on the line of time',
 sabia:'Two frames. Before: William is already thinking, 36 years. At the stadium: the same thought. A bar that starts before and keeps going',
 noconoci:'Two frames. Before: William alone among strangers. At the end of the day: still alone among strangers. A dot on the line of time',
 noconocia:'Two frames. Before: William alone among strangers. Today: he is with Rosa and Mateo. A bar that ends today',
 w_conoci:'Two frames. Before: William and Facu are strangers. At the hostel: they say hello for the first time',
 w_tenia:'Two frames. The tickets are in Mateo\'s backpack before the train and on the train',
 w_supe:'Two frames. Before: William has a question mark. At the stadium: he finds out, 36 years',
 w_nadie:'Two frames. Before: William alone among strangers. Today: he is with Rosa and Mateo'};
const still=k=>`<div role="img" aria-label="${ALT[k]}">${A.PICS[k]()}</div>`,plain=s=>s.replace(/\{([^|}]+)\|[^}]+\}/g,'$1').replace(/\*/g,'');
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const shuffle=a=>Math.random()<.5?a.slice():a.slice().reverse();
const sum=a=>a.reduce((x,y)=>x+y,0),TAP='<button class="enb2" type="button">¿En inglés?</button>',NEXT='<button class="go" type="button">Seguir →</button>';

/* ---------- what this student has done ---------- */
const blank=()=>({done:{},choice:{},emb:[],adu:[],tr:[],live:[],at:0});
let R=blank(),RUN=0,ch=-1,paused=false,PRESENT=false,TEACHER=null,fin=false,started=false,onStop=null;
/* ready: the saved place has been read, so writing is safe. keep: false when it must be left alone. */
const PL={ready:false,keep:true,wrote:false};

/* ---------- events and saving ----------
   Present mode, and the film on a class's board, send and save nothing: that is a class, not a student. */
const quiet=()=>PRESENT||html.classList.contains('lk-live');
const TM=ST.TM;
const ev=(name,meta)=>{if(!quiet())TM.track(name,meta)};
const gates=()=>{const g={};for(const n in R.done)g[n]=R.done[n];return g},alone=()=>ORDER.filter(p=>R.done[GATE[p]]!=null);
const checks=()=>({v:V,form:'A',emb:R.emb,adu:R.adu,tr:R.tr,embDone:R.emb.length>=4,aduDone:R.adu.length>=4,trDone:R.tr.length>=2});
const summary=()=>({v:V,gates:gates(),mode:R.live.length?'live':'solo',checks:checks()});
function save(){
 if(quiet())return;
 TM.summary(summary());
 if(!PL.ready||!PL.keep)return;
 const old=PL.v1;PL.v1=null;
 ST.saveProgress(SLUG,{v:'2.0',finished:fin,step:fin?6:R.at+1,state:JSON.stringify({done:R.done,choice:R.choice,conf:R.done,live:R.live,at:R.at}),checks:checks(),...(old?{v1:old}:{})});
}
/* A saved place, checked: an id or a number that isn't one of ours is dropped. */
function readPlace(d){
 const o=blank(),bits=(a,n)=>(Array.isArray(a)?a:[]).slice(0,n).filter(x=>x===0||x===1);
 let s={};try{s=JSON.parse(d.state)||{}}catch(e){/* start over */}
 for(const p of ORDER){const n=GATE[p],r=(s.done||{})[n];if(r===0||r===1){o.done[n]=r;o.choice[n]=(s.choice||{})[n]==='imp'?'imp':'pret'}}
 const c=d.checks||{};o.emb=bits(c.emb,4);o.adu=bits(c.adu,4);o.tr=bits(c.tr,2);
 o.live=(Array.isArray(s.live)?s.live:[]).filter(id=>Object.values(LIVE_ID).includes(id));
 o.at=Math.max(0,Math.min(S.chapters.length-1,Math.floor(Number(s.at)||0)));return o}
/* Their place has arrived (d is null when there is none). What they did meanwhile stands. */
function place(d){
 if(PL.ready)return;PL.ready=true;
 const isV2=d&&String(d.v||'')[0]==='2',isV1=d&&!isV2&&(typeof d.state==='string'||d.checks);
 if(isV1&&d.finished===true)PL.keep=false;
 else if(isV1){const old={};for(const k of ['v','state','checks','step','stepsTotal','finished'])if(d[k]!==undefined)old[k]=d[k];PL.v1=old}
 else if(isV2){const o=readPlace(d);
  if(d.finished===true){PL.keep=false;PL.done=true}
  else{for(const n in o.done)if(R.done[n]==null){R.done[n]=o.done[n];R.choice[n]=o.choice[n]}
   for(const k of ['emb','adu','tr'])if(o[k].length>R[k].length)R[k]=o[k];
   for(const id of o.live)if(!R.live.includes(id))R.live.push(id);R.at=Math.max(R.at,o.at)}}
 if(started&&PL.keep)save();else if(!started&&$('start'))opener();jump();
}
/* Read here, not with loadProgress: a failed read must not look like "nothing saved" and be written over. */
async function attach(){
 const core=await ST.ready;if(!core||!core.auth.currentUser||await ST.presentar)return;
 for(let n=0;n<20&&!PL.ready;n++){
  try{const fs=await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
   const s=await fs.getDoc(fs.doc(core.db,'artifacts',core.appId,'users',core.auth.currentUser.uid,'module_progress',SLUG));place(s.exists()?s.data():null)}
  catch(e){console.warn('[el-mundial] saved place not read yet',e&&e.code);await new Promise(r=>setTimeout(r,3000))}}
}

/* ---------- fitting the picture ---------- */
let flow=null;
function fit(){
 const st=$('stage'),onBoard=!!st.closest('.ll-board'),full=document.fullscreenElement===$('wrap');
 // Measured from the window and the two rows, not from the stage: on a phone the stage grows with its words.
 const rows=[...document.querySelectorAll('.ab-bar,.lr-row')].reduce((n,e)=>n+e.offsetHeight,0);
 const w=full?innerWidth:onBoard?st.clientWidth:html.clientWidth,h=full?innerHeight:onBoard?(innerWidth>820?st.clientHeight:1e4):innerHeight-rows;if(!w||h<=0)return;
 let k=Math.min(w/1280,h/720);
 const f=!full&&!onBoard&&k<.5,side=f&&innerWidth>innerHeight;
 html.classList.toggle('is-flow',f);html.classList.toggle('is-side',side);
 if(f)k=(side?w*.5:w)/1280;
 html.style.setProperty('--k',k.toFixed(4));
 $('wrap').style.width=1280*k+'px';$('wrap').style.height=720*k+'px';$('f').style.transform=`scale(${k})`;
 if(f!==flow){flow=f;const b=$('below');if(f){$('bar2').append($('hud'),$('bulb'));b.appendChild($('ov'))}else{$('f').append($('ov'),$('bulb'),$('hud'))}
  const n=document.querySelector('.note-c,.gcard');if(n)n.remove(),resume()}
}
addEventListener('resize',fit);document.addEventListener('fullscreenchange',fit);
if(window.ResizeObserver){let was='';new ResizeObserver(()=>{const s=innerWidth+'x'+innerHeight+html.style.getPropertyValue('--site-h');if(s!==was){was=s;fit()}}).observe(document.querySelector('.ab-bar')||document.body)}

/* ---------- the clock: waits that honor pause and skip ---------- */
let skipNow=null;
function wait(ms){const id=RUN;return new Promise(res=>{let left=ms,last=performance.now();skipNow=()=>{left=0};
 (function tick(){if(id!==RUN)return;const now=performance.now();if(!paused)left-=Math.min(now-last,120);last=now;if(left<=0){skipNow=null;res()}else requestAnimationFrame(tick)})()})}
const tap=el=>new Promise(r=>{const id=RUN;el.addEventListener('click',()=>{if(id===RUN)r()},{once:true})});
const pickOne=(p)=>new Promise(r=>{const id=RUN;p.querySelectorAll('.opt').forEach(b=>{b.onclick=()=>{if(id===RUN)r(+b.dataset.k)}})});

/* ---------- the voices: recorded clips only ----------
   Every line has its clip, looked up by its exact words. One that won't play is read instead: the words stay up long
   enough to read, then the story goes on. There is never a browser voice. window.AUDIO_READY: the clips are listed. */
const AUD={m:null,el:null,word:null,ok:0};
const SILENT='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const manifest=fetch(AUDIO+'manifest.json').then(r=>r.ok?r.json():{}).catch(()=>({})).then(m=>{AUD.m=m||{};if(Object.keys(AUD.m).length)window.AUDIO_READY=true;return AUD.m});
if(typeof Audio==='function'){AUD.el=new Audio();AUD.word=new Audio();AUD.el.preload=AUD.word.preload='none'}
function unlock(){if(AUD.ok||!AUD.el)return;AUD.ok=1;try{const a=AUD.el;a.muted=true;a.src=SILENT;const q=a.play(),end=()=>{if(a.src===SILENT){a.pause();a.muted=false}};if(q&&q.then)q.then(end,end);else end()}catch(e){/* words still show */}}
addEventListener('pointerdown',unlock,{capture:true,once:true});addEventListener('keydown',unlock,{capture:true,once:true});
const audKey=t=>plain(t).replace(/\s+/g,' ').trim();
/* true once the clip is playing, false when it can't be heard */
async function play(t,el){const a=el||AUD.el,m=AUD.m||await manifest,u=m[audKey(t)];if(!a||!u)return false;
 try{a.muted=false;a.src=u;await a.play();return true}catch(e){return false}}
function hush(){for(const a of [AUD.el,AUD.word])if(a)try{a.pause()}catch(e){/* nothing playing */}}
/* One line: its words, its voice, and a short breath. A tap or Space goes on. */
async function say(b){const id=RUN;if(b.mood)mood(b.mood);cap(b);
 const read=1500+plain(b.es).split(/\s+/).length*380;
 const heard=await play(b.es);if(id!==RUN){hush();return new Promise(()=>{})}
 if(!heard)return wait(read);
 const a=AUD.el;let skipped=false,over=false;
 await new Promise(r=>{let ran=0,last=performance.now();const cap=Math.max(read*2,((a.duration||0)+3)*1000);
  skipNow=()=>{skipped=true};a.onended=()=>{over=true};a.onerror=()=>{over=true};
  (function t(){if(id!==RUN){a.pause();return}
   const now=performance.now();if(!paused)ran+=now-last;last=now;
   if(skipped||over||ran>cap){a.pause();r();return}
   if(paused&&!a.paused)a.pause();else if(!paused&&a.paused&&!a.ended)a.play().catch(()=>{over=true});
   setTimeout(t,80)})()});
 skipNow=null;if(!skipped)await wait(420)}

/* ---------- the picture ---------- */
let front='bgA';
/* A place, or `r_` and a replay. Drawn places are in art.js, the rest are photos. fast: behind the VAR's screen. */
const place$=n=>A.SCENES[n]?A.SCENES[n]():`<img src="${IMG}${n}.jpg" alt="">`;
async function setBg(name,fast){
 const back=front==='bgA'?'bgB':'bgA',el=$(back);
 el.innerHTML=place$(name);
 el.classList.remove('settle');void el.offsetWidth;if(!RM()&&!fast)el.classList.add('settle');
 el.style.opacity=1;$(front).style.opacity=0;front=back;
 await wait(RM()?200:fast?750:1400)}
/* The VAR's screen. It comes in and stays still while there are words to read; it opens once, on the replay of exactly
   what the student said. */
async function fog(x){const f=$('var');if(f.classList.contains('in')===!!x)return;
 f.classList.toggle('in',!!x);tell(x?'El VAR revisa la frase.':'Repetición.');await wait(RM()?200:x?1000:900)}
const on={};
function show(b){let d=$('c-'+b.show);if(!d){d=document.createElement('div');d.className='ch off';d.id='c-'+b.show;$('chars').appendChild(d)}
 on[b.show]={x:b.x,mood:b.mood||'smile',bag:b.bag,phone:b.phone};draw(b.show);requestAnimationFrame(()=>{if(on[b.show])d.classList.remove('off')})}
function draw(w){const d=$('c-'+w),o=on[w];if(!d||!o)return;d.style.left=o.x+'px';d.innerHTML=A.person(w,{mood:o.mood,bag:o.bag,phone:o.phone,k:'c'})+`<div class="nm">${NAMES[w]}</div>`}
function hide(w){const d=$('c-'+w);if(d)d.classList.add('off');delete on[w]}
function mood(m){for(const k in m)if(on[k]){on[k].mood=m[k];draw(k)}}

/* ---------- words ---------- */
const gl=s=>s.replace(/\{([^|}]+)\|([^}]+)\}/g,(m,a,b)=>`<button class="g" type="button" data-w="${a}" data-e="${b.replace(/"/g,'&quot;')}" aria-haspopup="dialog">${a}</button>`);
/* While exploring, the verb that says what it was like is picked out: *era*, *había*. */
const mark=(s,v)=>gl(s.replace(/\*([^*]+)\*/g,'\u0001$1\u0002')).replace(/\u0001/g,`<b class="v-${v}">`).replace(/\u0002/g,'</b>');
const capEl=document.createElement('div');capEl.className='cap';capEl.innerHTML='<div class="who"></div><div class="es"></div><div class="en" lang="en"></div>';
capEl.addEventListener('click',e=>{if(!e.target.closest('.g')&&skipNow)skipNow()});
const tell=t=>{$('sr').textContent=t};
function cap(b){if(!capEl.parentNode)$('ov').appendChild(capEl);capEl.hidden=false;
 capEl.querySelector('.who').textContent=b.w==='voz'?'William':NAMES[b.w]||'';capEl.querySelector('.es').innerHTML=gl(b.es);
 const en=capEl.querySelector('.en');en.textContent=b.en||'';en.hidden=!html.classList.contains('en');
 document.querySelectorAll('.ch').forEach(c=>c.classList.toggle('talk',c.id==='c-'+b.w));tell(plain(b.es))}
function noCap(){capEl.hidden=true;document.querySelectorAll('.ch').forEach(c=>c.classList.remove('talk'))}
function panel(inner,cls){const p=document.createElement('section');p.className=cls||'panel';p.tabIndex=-1;p.innerHTML=inner;$('ov').appendChild(p);
 const h=p.querySelector('.q,.t,.h');if(h)p.setAttribute('aria-label',h.textContent);
 if(started||cls)p.focus({preventScroll:true});if(flow&&!p.closest('.lk-lobby'))scrollTo(0,0);return p}
/* A pop-up holds the story; closing it lets go, unless the student had paused. */
let held=false;
function hold(){if(!document.querySelector('.gcard,.note-c'))held=paused;setPaused(true)}
function resume(){AUD.word&&AUD.word.pause();if(!held)setPaused(false)}
function closeUp(){const c=document.querySelector('.gcard,.note-c');if(!c)return;const back=c._from;c.remove();resume();if(back&&back.isConnected)back.focus({preventScroll:true})}
/* A dotted word: the picture and its voice first, English on a second tap. */
function openG(b){closeUp();hold();const w=b.dataset.w,c=document.createElement('div');c.className='gcard';c._from=b;c.setAttribute('role','dialog');c.setAttribute('aria-label',w);
 c.innerHTML=`<div class="ga">${A.GL[w]?A.GL[w]():''}</div><div class="gw">${w}</div><div class="ge" lang="en" hidden>${b.dataset.e}</div><div class="gb">${TAP}${NEXT}</div>`;
 (flow?$('below'):$('f')).appendChild(c);ev('historia_gloss_tap',{part:chapId(),item:slug(w)});play(w,AUD.word);
 c.querySelector('.enb2').onclick=e=>{e.stopPropagation();c.querySelector('.ge').hidden=false;e.currentTarget.remove();c.querySelector('.go').focus({preventScroll:true})};
 c.querySelector('.go').onclick=closeUp;c.querySelector('.go').focus({preventScroll:true})}
/* The light bulb: the culture note and its sources, in place. No link leaves the page. */
let bulb=null;
function setBulb(k){bulb=k;$('bulb').hidden=!k}
$('bulb').onclick=()=>{if(document.querySelector('.note-c')){closeUp();return}const b=S.bulbs[bulb];if(!b)return;closeUp();hold();
 const d=document.createElement('div');d.className='note-c';d._from=$('bulb');d.setAttribute('role','dialog');d.setAttribute('aria-label',b.t);
 d.innerHTML=`<figure>${b.draw?A.SCENES[b.draw]():`<img src="${IMG}${b.img}.jpg" alt="${b.cap}">`}<figcaption>${b.draw?'':'Foto de William · '}${b.cap}</figcaption></figure><div class="nb"><h2>${b.t}</h2>${b.es.map(t=>`<p>${t}</p>`).join('')}<div class="enl" lang="en"><p class="pe">${b.p}</p><p class="src">Sources: ${b.s}</p></div>${TAP}</div><button class="x" type="button" aria-label="Cerrar">×</button>`;
 (flow?$('below'):$('f')).appendChild(d);d.querySelector('.x').onclick=closeUp;d.querySelector('.x').focus({preventScroll:true});if(flow)d.scrollIntoView({block:'center'});
 ev('historia_gloss_tap',{part:chapId(),item:'bulb-'+bulb});const id=RUN;(async()=>{for(const t of b.es){if(id!==RUN||!d.isConnected)return;if(await play(t,AUD.word))await new Promise(r=>{AUD.word.onended=r})}})()};
document.addEventListener('click',e=>{const g=e.target.closest('.g');if(g){e.stopPropagation();openG(g);return}
 const n=e.target.closest('.enb2');if(n&&!n.closest('.gcard')){const p=n.closest('.panel,.lens,.note-c,.card');if(p){p.classList.add('showen');const go=p.querySelector('.opt,.go,.x');if(go)go.focus({preventScroll:true})}}},true);
document.addEventListener('keydown',e=>{
 const box=document.querySelector('.gcard,.note-c');
 if(e.key==='Escape'){closeUp();return}
 if(e.key==='Tab'&&box){const all=[...box.querySelectorAll('button')],i=all.indexOf(document.activeElement);e.preventDefault();all[(i+(e.shiftKey?-1:1)+all.length)%all.length].focus();return}
 if((e.key===' '||e.key==='ArrowRight')&&skipNow&&!e.target.closest('button,a,input,select')){e.preventDefault();skipNow()}});

/* ---------- the picture's own buttons ---------- */
function setPaused(p){paused=p;$('pp').textContent=p?'▶':'❚❚';$('pp').setAttribute('aria-label',p?'Seguir':'Pausa')}
$('pp').onclick=()=>setPaused(!paused);
$('enb').onclick=()=>{const x=html.classList.toggle('en');$('enb').setAttribute('aria-pressed',x);capEl.querySelector('.en').hidden=!x};
$('fs').hidden=!$('wrap').requestFullscreen;$('fs').onclick=()=>{document.fullscreenElement?document.exitFullscreen():$('wrap').requestFullscreen().catch(()=>{})};
let hudT;function wake(){$('hud').classList.remove('quiet');clearTimeout(hudT);hudT=setTimeout(()=>{if(!paused&&started)$('hud').classList.add('quiet')},2500)}
['mousemove','keydown','touchstart'].forEach(e=>addEventListener(e,wake,{passive:true}));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started&&!paused)setPaused(true)});

/* ---------- pieces ---------- */
const chapId=()=>ch<0?'c0':S.chapters[ch].id;
async function title(c){noCap();const t=panel(`<div class="k">${c.k}</div><div class="t">${c.t}</div>`,'ttl');tell(`${c.k}: ${c.t}`);await wait(2200);t.remove()}
/* Things to tap in the picture. Each one says its sentence with the verb picked out. Never scored. */
async function explore(x){noCap();const chip=panel(`${x.prompt}<span class="enl" lang="en">${x.en}</span> <small>0 / ${x.need}</small><span class="key"><b class="v-imp">así era</b></span>`,'chip');let n=0;
 const line=document.createElement('div');line.className='tagline';line.hidden=true;$('ov').appendChild(line);tell(x.prompt);
 await new Promise(done=>{const id=RUN;x.spots.forEach((s,i)=>{const b=document.createElement('button'),r=Math.max(s.r*2,44/(flow?$('wrap').clientWidth/1280:1));b.type='button';b.className='hot';b.style.cssText=`left:${s.x}px;top:${s.y}px;width:${r}px;height:${r}px`;
  b.setAttribute('aria-label',plain(s.es));
  b.onclick=()=>{if(id!==RUN)return;const said=mark(s.es,s.v);line.hidden=false;line.innerHTML=said;tell(plain(s.es));play(s.es);
   if(b.classList.contains('found'))return;b.classList.add('found');n++;chip.querySelector('small').textContent=`${n} / ${x.need}`;
   const t=document.createElement('div');t.className='tag';t.style.left=s.x+'px';t.style.top=(s.y-s.r*.35)+'px';t.innerHTML=said+`<span class="enl" lang="en">${s.en}</span>`;$('hs').appendChild(t);
   ev('historia_scene_explore',{part:chapId(),item:`${chapId()}-${i+1}`});if(n===x.need)setTimeout(()=>{if(id===RUN)done()},900)};
  $('hs').appendChild(b)})});
 chip.innerHTML='¡Muy bien!'+NEXT;if(document.activeElement===document.body||document.activeElement.classList.contains('hot'))chip.querySelector('.go').focus({preventScroll:true});
 await tap(chip.querySelector('.go'));hush();chip.remove();line.remove();$('hs').innerHTML=''}

/* The passport: Embarque before the story, Aduana after it, alone. Embarque never says which was right. */
async function check(form,host){noCap();const F=S.checks[form],mine=form==='A'?R.emb:R.adu,note=phase=>form==='A'?ev('ev_embarque',{phase,form}):ev('ev_aduana',{phase,form});
 const again=mine.length>=4,from=again?0:mine.length;if(again&&form==='A')return;   // the "before" is asked once
 if(!again)note('start');
 for(let i=from;i<F.items.length;i++){const it=F.items[i],first=i===from,order=shuffle([0,1]);
  const p=panel(`<div class="row top"><div class="h">${F.label} · ${i+1} de 4</div><div class="stamps" aria-hidden="true">${F.items.map((_,j)=>`<i class="${j<i?'on':j===i?'cur':''}"></i>`).join('')}</div></div>
   ${first?`<div class="hint">${F.introEs}<span class="enl" lang="en">${F.intro}</span></div>`:''}<div class="row top"><div class="q">${it.q}</div>${first?TAP:''}</div>
   <div class="opts">${order.map(k=>`<button type="button" class="opt" data-k="${k}">${it.o[k]}</button>`).join('')}</div>${form==='B'?'<div class="row"><div class="fb" role="status"></div></div>':''}`);
  if(host){host.appendChild(p);p.focus({preventScroll:true})}
  const k=await pickOne(p),ok=k===0?1:0;if(!again&&!quiet()){mine.push(ok);save()}
  p.querySelectorAll('.opt').forEach(b=>{b.disabled=true;b.classList.add(+b.dataset.k===k?'pick':'dim')});
  if(form==='B'){const r=p.querySelector('.opt[data-k="0"]');r.classList.remove('dim');r.classList.add('ok');await answer(p,ok,it)}else await wait(700);
  p.remove()}
 if(!again)note('done')}
async function answer(p,ok,it){const fb=p.querySelector('.fb');fb.classList.add(ok?'ok':'no');fb.innerHTML=(ok?'¡Sí! ':'Mira: ')+it.why+`<span class="enl" lang="en">${it.whyEn}</span>`;fb.insertAdjacentHTML('afterend',`<span>${html.classList.contains('en')||p.classList.contains('showen')?'':TAP} ${NEXT}</span>`);
 const go=p.querySelector('.go');go.focus({preventScroll:true});if(flow)go.scrollIntoView({block:'nearest'});await tap(go)}
async function transfer(){noCap();const again=R.tr.length>=2,from=again?0:R.tr.length;if(!again)ev('ev_transfer',{phase:'start'});
 for(let i=from;i<S.transfer.length;i++){const it=S.transfer[i];
  const p=panel(`<div class="h">Pasaporte · Aduana · las palabras</div>${i===from?`<div class="hint">Toca la palabra correcta.<span class="enl" lang="en">Last two. Tap the word that fits.</span></div>`:''}<div class="q">${it.q}</div><div class="opts">${it.o.map((o,k)=>`<button type="button" class="opt" data-k="${k}">${o}</button>`).join('')}</div><div class="row"><div class="fb" role="status"></div></div>`);
  const k=await pickOne(p),ok=k===it.a?1:0;if(!again&&!quiet()){R.tr.push(ok);TM.track('transfer',{item:i,choice:it.o[k],score:ok});save()}
  p.querySelectorAll('.opt').forEach(b=>{b.disabled=true;b.classList.add(+b.dataset.k===it.a?'ok':+b.dataset.k===k?'no':'dim')});
  await answer(p,ok,it);p.remove()}
 if(!again)ev('ev_transfer',{phase:'done'})}

/* A stop: someone asks William something. Pick what he says; the VAR replays exactly what the verb said; someone
   answers. If it wasn't what he meant, he says it again and the VAR replays that. Then both meanings, side by side. */
const right=P=>P.opts[P.ok];
const want=P=>`<div class="want"><div class="wp">${still(P.want)}</div><div class="wt">Esto pasó.<span class="enl" lang="en">${P.hint}</span></div>${TAP}</div>`;
/* The replay fills the left of the picture, so the person who answers stands on the right, alone. */
function seat(id){const w=S.puertas[id].who;for(const k in on)if(k!==w)hide(k);show({show:w,x:1064,mood:w==='olga'?'flat':'smile',phone:w==='facu'})}
async function puerta(id){noCap();await fog(1);await wait(300);const P=S.puertas[id],n=GATE[id];
 if(onStop&&await onStop(id))return;   // on a class's board the vote takes over here (live.js)
 ev('historia_stop_open',{part:chapId(),itemType:'puerta'});$('chars').style.opacity=0;
 const order=shuffle([0,1]),p=panel(`<div class="h">Tú decides</div><div class="q">${P.q}</div>${want(P)}<div class="opts">${order.map((k,i)=>`<button type="button" class="opt" data-k="${k}"><span class="l">${'AB'[i]}</span>${P.opts[k].es}</button>`).join('')}</div>`);
 tell(P.q);const k=await pickOne(p),o=P.opts[k],hit=k===P.ok?1:0;p.remove();$('chars').style.opacity=1;
 if(R.done[n]==null&&!quiet()){R.done[n]=hit;R.choice[n]=KEY[k];TM.choice({v:V,scenarioIndex:n,choiceIndex:k,score:hit,category:'gate',choice:`p${n}:${KEY[k]}`});save()}
 said[id]=k;
 await say({w:'voz',es:o.es,en:''});noCap();
 seat(id);await setBg('r_'+o.pic,1);tell(ALT[o.pic]);await fog(0);await wait(600);
 for(const b of (hit?P.yes:P.no))await say(b);
 noCap();if(!hit){await fog(1);await setBg('r_'+right(P).pic,1);await fog(0);await wait(500)}
 $('chars').style.opacity=0;
 const el=panel(both(P,k)+`<div class="row mid">${TAP}${NEXT}</div>`,'lens');await tap(el.querySelector('.go'));el.remove();$('chars').style.opacity=1;
 ev('historia_stop_done',{part:chapId(),itemType:'puerta'})}
const said={};
/* Both meanings side by side, it happened then on the left and it was already so on the right; k marks the one that was said (on a
   class's board: what William wanted). */
function both(P,k,tag){const m=tag||'DIJISTE';
 const side=(i,cls,d)=>{const o=P.opts[i];return `<div class="side ${cls} ${i===k?'you':''}"><div class="v">${o.cap}${i===k?`<span class="you-t">${m}</span>`:''}</div><div class="d">${d}</div>${still(o.pic)}<div class="m">${o.es}</div><div class="enl" lang="en">${o.mean}</div></div>`};
 return `<div class="pair">${side(0,'sPret','● Pasó en ese momento')}${side(1,'sImp','▬ Ya era así')}</div><div class="note">${P.note}<span class="enl" lang="en">${P.noteEn}</span></div>`}

/* ---------- the opening and the ending ---------- */
function clear(){RUN++;skipNow=null;hush();closeUp();$('rate').hidden=true;$('stage').appendChild($('rate'));$('ov').innerHTML=$('hs').innerHTML=$('chars').innerHTML='';$('chars').style.opacity=1;$('var').classList.remove('in');for(const k in on)delete on[k]}
const spot=document.createElement('div');spot.setAttribute('data-teach-spot','');   // kept, so the teacher's button survives a new card
function opener(){clear();started=false;ch=-1;setBulb(null);setPaused(false);wake();$('hud').hidden=true;
 const c=R.at>0&&S.chapters[R.at],p=panel(`<div class="h">${S.kicker}</div><h2 class="t">${S.title}</h2>
 <p lang="en">I'm William. This story is based on my real trip to the 2018 World Cup in Russia. The photos are mine, and the people you'll meet are made up. Four times, you choose what I say. Then the VAR, the video replay, shows exactly what you said.</p>
 <div class="can" lang="en"><small>In this story you'll practice</small>${S.skills[0].name}</div>
 <p class="fine" lang="en">About 10 to 12 minutes. Tap a dotted word to see a picture of it. Tap the words at the bottom to skip ahead.</p>
 <div class="row"><i></i>${c?'<button class="go alt" id="b-again" type="button">Desde el principio</button>':''}<button class="go" id="b-start" type="button">${c?`Seguir: ${c.k} →`:'Empezar →'}</button></div>`,'card');
 p.id='start';p.querySelector('i').replaceWith(spot);if(front==='bgA'&&!$('bgA').innerHTML){$('bgA').innerHTML=place$('basilio')}
 $('b-start').onclick=()=>go(c?R.at:-1);if(c)$('b-again').onclick=()=>go(-1);
 jump()}
async function wrap(){noCap();setBulb(null);const mine=alone(),okN=mine.filter(p=>R.done[GATE[p]]).length,e=sum(R.emb),d=sum(R.adu),t=sum(R.tr),did=[];
 if(!quiet()){if(mine.length)did.push(`In the story, you said what happened on your first try ${okN} of ${mine.length} ${mine.length>1?'times':'time'}.`);
  if(R.emb.length>=4)did.push(`Pasaporte: Embarque ${e} of 4, Aduana ${d} of 4.`);else if(R.adu.length>=4)did.push(`Pasaporte: Aduana ${d} of 4.`);if(R.tr.length>=2)did.push(`The last two words: ${t} of 2.`)}
 const p=panel(`<div class="h">Las repeticiones · Rusia 2018</div><h2 class="t">¡Fin!</h2>
 <div class="album">${ORDER.map(id=>{const P=S.puertas[id],n=GATE[id],k=said[id]!=null?said[id]:R.choice[n]?KEY.indexOf(R.choice[n]):P.ok,o=P.opts[k];return `<div class="it">${still(o.pic)}<b class="${k===P.ok?'ok':'no'}">“${o.es}”</b><span class="enl" lang="en">${o.mean}</span></div>`}).join('')}</div>
 <div class="can" lang="en"><small>I can</small>${S.skills[0].canDo}</div>${did.length?`<p lang="en">${did.join(' ')}</p>`:''}
 <div class="row"><button class="go alt" id="b-otra" type="button">Otra vez</button>${TAP}<a class="go" href="/espanol/">Más historias →</a></div>`,'card end');
 p.insertBefore($('rate'),p.lastElementChild);$('rate').hidden=false;
 $('b-otra').onclick=()=>{TM.restart();fin=false;logged=false;R=blank();for(const k in said)delete said[k];if(PL.keep){PL.keep=false;PL.done=true}opener()};
 finish(okN,mine.length)}
/* The finish. firstTryPuertas is what the mastery rule reads (3 of the 4 stops), so it is there only when all four
   were this student's own: a stop the class voted on together is not one student's answer. */
let logged=false;
function finish(okN,n){if(quiet()||logged)return;logged=true;fin=true;LabLive.at(3,2);
 const score=n?{finalScore:okN,percentage:Math.round(okN/n*100)}:{};
 TM.complete({...score,summary:{...summary(),...(n?{score:okN}:{})}});
 ST.logCompletion('El Mundial',{v:V,...(n?{score:okN,finalScore:okN,maxScore:n}:{}),...(n===4?{firstTryPuertas:okN}:{})});save();
 if(PL.keep){PL.keep=false;PL.done=true}}

/* ---------- the loop ---------- */
/* from: a chapter, or -1 for the very beginning (Embarque first). after: start just past this stop (live.js). */
async function go(from,after){clear();const id=RUN;started=true;setPaused(false);$('hud').hidden=false;wake();
 if(from<0){setBg('basilio');await check('A');if(id!==RUN)return;from=0}
 for(let i=from;i<S.chapters.length;i++){const c=S.chapters[i];ch=i;setBulb(null);LessonBar.progress(i+1,S.chapters.length);
  if(!quiet()){TM.step(i+1);if(i>R.at){R.at=i;save()}}jump();
  let beats=c.beats;$('var').classList.remove('in');await setBg(c.bg);
  if(after&&i===from){const at=beats.findIndex(b=>b.puerta===after);beats.slice(0,at).forEach(b=>{if(b.show)show(b);else if(b.hide)hide(b.hide);else if(b.mood)mood(b.mood)});
   await setBg('r_'+right(S.puertas[after]).pic);seat(after);setBulb(c.bulb||null);
   for(const b of S.puertas[after].yes)await say(b);beats=beats.slice(at+1)}
  else{await title(c);setBulb(c.bulb||null)}
  for(const b of beats){
   if(b.w)await say(b);else if(b.bg)await setBg(b.bg);else if(b.fog)await fog(1);else if(b.show)show(b);else if(b.hide)hide(b.hide);else if(b.mood)mood(b.mood);
   else if(b.explore)await explore(b.explore);else if(b.puerta)await puerta(b.puerta);else if(b.check){LabLive.at(2,2);await check(b.check)}else if(b.transfer)await transfer();else if(b.wrap)await wrap()}
  ev('historia_chapter_done',{part:c.id,step:i+1})}}
/* Jump to: a chapter you have reached (a teacher presenting: any of them). */
function jump(){const far=PRESENT||PL.done?9:Math.max(R.at,ch,0);LessonBar.jump(S.chapters.map((c,i)=>({name:`${i+1}. ${c.t}`,open:i<=far,here:i===ch})),i=>go(i))}

/* ---------- Present mode: a signed-in teacher only (/js/present-mode.js) ---------- */
function setPresent(x){if(x===PRESENT||(x&&!TEACHER))return;TM.track('present_mode',{on:x});PRESENT=x;document.body.classList.toggle('present',x);jump();fit()}

/* ---------- on the page ---------- */
TM.init({module:'el-mundial',gameName:'El Mundial',stream:'espanol',stepsTotal:6});
ST.holdSteps(true);   // save() writes the step with everything else, once their place has been read
window.ElMundial={right,GATE,LIVE_ID,ORDER,S,A,R:()=>R,PL,check,go,clear,opener,both,want,still,place,save,fit,setPaused,skipTo:()=>skipNow&&skipNow(),onStop:f=>{onStop=f},chapterOf:p=>S.chapters.findIndex(c=>c.beats.some(b=>b.puerta===p)),
 begin(){fit();opener()},attach,flow:()=>flow};
window.AgPresent.whenTeacher(t=>{TEACHER=t;const x=!LabLive.holds()&&window.AgPresent.decide(t.uid);LessonBar.present(x,o=>{setPresent(o);window.AgPresent.remember(t.uid,o)});if(x)setPresent(true)});
fit();
})();
