// TALKING THROUGH CONFLICT (AA-255, TC1): the approved build, v2.1, on the site. Talk, look back, try a different line.
// Every word is in model.js; what is saved and sent is in shell.js; nothing here moves until a tap.
// Teach it live is the shared kit (docs/live-kit.md), with LabLive between the two: the cfg is at the end.
(async()=>{
const LabLive=window.LabLive,$=s=>document.querySelector(s),IMG='/assets/simulations/talking-through-conflict/',BULB='/assets/brand/allgood-lightbulb.svg',NAME={sarah:'Sarah',marcus:'Marcus',jodi:'Jodi'};
/* Sarah, Marcus and Jodi are the repo's own art, never redrawn. Theirs has a tan square behind it, which the photos replace,
   so each is read once and drawn without it. If one can't be read, it shows with its square. */
const ART={};
await Promise.all([...['sarah','marcus'].flatMap(p=>['','-happy','-upset','-worried'].map(f=>[p+f,`/assets/cast/${p}${f}-v1.svg`])),...['listening','proud'].map(f=>['jodi-'+f,`/assets/jodi/jodi-${f}-v2.svg`])].map(async([k,u])=>{
 ART[k]=`<img src="${u}" alt="">`;
 try{const r=await fetch(u);if(!r.ok)return;const t=await r.text();if(/^\s*<svg/.test(t))ART[k]=t.replace('<rect width="200" height="200" fill="#F5E6D3"/>','').replace(/ role="img"/,'').replace(/ aria-label="[^"]*"/,'').replace('<svg ','<svg aria-hidden="true" ')}catch(e){/* the picture above */}}));
const face=(w,f='neutral')=>ART[f==='neutral'&&w!=='jodi'?w:w+'-'+f],photo=b=>`background-image:url(${IMG}${b}.jpg)`;
const mix=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---------- the stage and the tray ---------- */
const S={};let who='sarah';
const cast=(w,f)=>{who=w;$('#who').hidden=false;$('#who').innerHTML=face(w,f);$('#who').setAttribute('aria-label',NAME[w])};
const setup=t=>{$('#setup').textContent=t},bg=b=>{$('#bg').style.cssText=photo(b)};
const him=(m,c='',w=who)=>`<p class="b m ${c}"><small>${NAME[w]}</small>${m}</p>`,me=t=>`<p class="b y"><small>You</small>${t}</p>`;
const stage=h=>{$('#say').innerHTML=h};
const tray=h=>{$('#tray').innerHTML=h;const q=$('#tray h1');q.tabIndex=-1;q.focus({preventScroll:true})};
const btn=(id,t,c='go')=>`<button type="button" class="${c}" id="${id}">${t}</button>`;
// One question, two to four answers: each is [text, id, note under it]
function choose(h,o,fn){tray(`<h1>${h}</h1><div class="r">${mix(o).map(x=>`<button type="button" data-id="${x[1]}" class="${x[2]?'was':''}">${x[0]}${x[2]?`<small>${x[2]}</small>`:''}</button>`).join('')}</div>`);$('#app .r').onclick=e=>{const b=e.target.closest('button');if(b)fn(b.dataset.id)}}
function told(t,next,label='Keep going'){tray(`<h1>${t}</h1><div class="row">${btn('go',label)}</div>`);$('#go').onclick=next}

/* ---------- the five levels ---------- */
const doneTag=i=>REC.done[i+1]?'<em><span aria-hidden="true">✓ </span>Done</em>':'';
function home(){S.L=null;$('#app').classList.add('home');$('#who').innerHTML='';$('#who').hidden=true;bg('school');stage('');$('#home').hidden=false;
 $('#home .lv').innerHTML=LEVELS.map((l,i)=>`<button type="button" data-i="${i}"><b>${i+1}</b><strong>${l.title}</strong><span>${l.tag}</span>${doneTag(i)}</button>`).join('')}
// Their levels can arrive a moment after the page: add the marks and leave the focus alone.
PL.drawn=()=>{if(!S.L)document.querySelectorAll('#home [data-i]').forEach(b=>{if(!b.querySelector('em'))b.insertAdjacentHTML('beforeend',doneTag(+b.dataset.i))})};
$('#home .lv').onclick=e=>{const b=e.target.closest('button');if(b)start(+b.dataset.i)};
function start(i){const L=LEVELS[i];Object.assign(S,{L,i,path:[],tried:{},takes:1,end:null});$('#app').classList.remove('home');$('#home').hidden=true;S.var=L.vars?L.vars[Math.random()*L.vars.length|0]:'';
 ev('sim_start',{level:i+1,mode:LabLive.joined?'live':'solo'});LabLive.at(1,2);bg(L.bg);setup(L.setup);cast(L.who);L.pre?pre():show('hi')}
function pre(){const p=S.L.pre;stage('');if(p.prop)$('#say').insertAdjacentHTML('beforeend',`<div id="file" role="img" aria-label="The shared file. Your four slides are done and Sarah’s four are blank.">Our project<div>${'<i class="d"></i>'.repeat(4)}${'<i>blank</i>'.repeat(4)}</div></div>`);
 choose(p.ask,p.o.map((x,i)=>[x[0],i]),i=>{const x=p.o[i];answered(p.id,+i,!!x[1],S.i+1);told(x[2],()=>show('hi'),'Talk to her')})}

// 1 · Talk: only the latest exchange is on screen
const nodeOf=(L,k,v)=>L.n[k]?k:k+'-'+v,line=([k,i])=>S.L.n[k].r[i];
function show(k){k=nodeOf(S.L,k,S.var);const x=S.L.n[k],last=S.path[S.path.length-1];cast(S.L.who,x.f);stage((last?me(line(last)[0]):'')+him(x.m,'new'));
 if(x.end){S.end=k;ev('sim_run',{item:S.L.id+'-end',choice:k,try:S.takes,level:S.i+1});told(x.end,()=>back(Math.max(0,S.path.findIndex(p=>line(p)[3]))),'Look back at what you said');return}
 const t=S.tried[k]||[];choose('What do you say?',x.r.map((r,i)=>[r[0],i,t.includes(i)?'You said this before':'']),i=>{i=+i;if(!t.includes(i))S.tried[k]=[...t,i];ev('sim_run',{item:S.L.id+'-'+k,choice:i,match:x.r[i][3]?0:1,try:S.takes,level:S.i+1});S.path.push([k,i]);show(x.r[i][1])})}
// 2 · Look back, one moment at a time   3 · Try a different line, from any of them
function back(j){const[k,i]=S.path[j];cast(S.L.who,S.L.n[k].f);stage(him(S.L.n[k].m)+me(line(S.path[j])[0]));
 tray(`<h1>Look back</h1><div class="row"><div class="dots">${S.path.map((p,x)=>`<button type="button" data-j="${x}" aria-pressed="${x===j}" aria-label="Line ${x+1} of ${S.path.length}">${x+1}</button>`).join('')}</div><p>${line(S.path[j])[2]}</p></div><div class="row">${btn('re','Try a different line here')}${btn('nx','I’m done with this one','lite')}</div>`);
 $('.dots').onclick=e=>{const b=e.target.closest('button');if(b)back(+b.dataset.j)};
 $('#re').onclick=()=>{ev('sim_retry',{item:S.L.id+'-'+k,choice:i,try:S.takes,level:S.i+1});S.takes++;S.path=S.path.slice(0,j);show(k)};$('#nx').onclick=after}
// Then: what it cost or what they wanted, another version of them, and a new scene
function after(){const L=S.L,steps=[];cast(L.who,L.n[S.end].f);stage(him(L.n[S.end].m));const said=(id,choice,ok)=>answered(id,choice,ok,S.i+1);
 if(L.cost)steps.push(n=>{const c=L.cost,x=L.n[S.end].cost;choose(c.ask,[[x,'cost'],[c.bad[0],'free'],[c.bad[1],'huge']],id=>{said(c.id,id);told(id==='cost'?c.yes:c.no+x[0].toLowerCase()+x.slice(1),n)})});
 if(L.post)steps.push(n=>{const p=L.post,kn=S.path.some(q=>q[0]===p.knows);choose(p.ask,p.o.map((t,i)=>[t,i]),i=>{const ok=kn?+i===0:+i===2;said(p.id,+i,ok);told(kn?(ok?p.yes:p.no):(ok?p.dk:p.dkNo),n)})});
 if(L.post2)steps.push(n=>ask2(L.post2,n));
 if(L.more)steps.push(n=>{const rest=L.vars.filter(v=>v!==S.var),one=q=>{const x=L.n['why-'+rest[q]];cast(L.who,x.f);stage(me(L.more.you)+him(x.m,'new'));told(L.more.h[q],q?n:()=>one(1),q?'New scene':'And another?')};one(0)});
 if(L.other)steps.push(n=>{const o=L.other;cast(L.who,o.f);stage(me(o.you)+him(o.m,'new'));told(o.h,n,'New scene')});
 steps.push(fresh);if(L.stop)steps.push(n=>{setup('One more.');cast('jodi','listening');stage('');ask2(L.stop,n)});
 const run=q=>steps[q]?steps[q](()=>run(q+1)):wrap();run(0)}
const ask2=(p,n)=>choose(p.ask,p.o.map((x,i)=>[x[0],i]),i=>{const ok=!!p.o[i][1];answered(p.id,+i,ok,S.i+1);told(ok?p.yes:p.no,n)});
function fresh(n){const x=S.L.next;LabLive.at(2,2);bg(x.bg);setup(x.setup);cast(x.who,x.f);stage(him(x.m,'new'));
 choose('What do you say?',x.o.map((o,i)=>[o[0],i]),i=>{const o=x.o[i];answered(x.id,+i,!!o[1],S.i+1);cast(x.who,o[2]);stage(me(o[0])+him(o[3],'new'));told(o[4],n)})}
function wrap(){const L=S.L;setup(L.title);bg(L.bg);cast('jodi','proud');stage(`<div id="jl">${him(L.close)}</div><div data-skill-finish hidden></div>`);
 tray(`<h1>That’s a wrap.</h1><ul class="can">${L.skills.map(s=>`<li>${s.can}</li>`).join('')}</ul><div class="row">${S.i<4?btn('go',`Level ${S.i+2}: ${LEVELS[S.i+1].title}`):btn('go','Back to the levels')}${btn('ag','Play it again','lite')}${L.src?`<button type="button" class="src" id="src" aria-pressed="false"><img src="${BULB}" alt="">How do we know?</button>`:''}</div>`);
 $('#go').onclick=()=>S.i<4?start(S.i+1):home();$('#ag').onclick=()=>start(S.i);
 if(L.src)$('#src').onclick=()=>{const on=$('#src').getAttribute('aria-pressed')!=='true';$('#src').setAttribute('aria-pressed',on);$('#jl').innerHTML=him(on?L.src:L.close)};
 finishedLevel(S.i+1,S.takes);LabLive.at(3,2)}
$('#lev').onclick=()=>{home();$('#home button').focus({preventScroll:true})};
/* Present mode, for a signed-in teacher only (/js/present-mode.js): bigger words, nothing saved or counted. */
function setPresent(on){if(on===PRESENT||(on&&!TEACHER))return;PRESENT=on;send('track','present_mode',{on});document.body.classList.toggle('present',on);document.querySelectorAll('[data-present]').forEach(b=>{b.setAttribute('aria-pressed',on);if(b.id)b.textContent=on?'Exit present':'Present'})}
document.addEventListener('click',e=>{if(!e.target.closest('[data-present]'))return;setPresent(!PRESENT);window.AgPresent.remember(TEACHER.uid,PRESENT)});

/* ---------- Teach it live (docs/live-kit.md) ----------
   The kit's groups are the five levels. Each has one vote, its opening line, and no line is right or wrong: where the answer
   would go, the board shows what they say back to each one. Then the board plays the class's top line on, by raised hands. A
   vote and the play-on are never saved, never a skill, a first try or a finish. */
const levelOf=g=>LEVELS[Math.max(0,SLUGS.indexOf(g))],pic=(L,f,h='')=>`<div class="tt-pic" style="${photo(L.bg)}"><div class="tt-who" role="img" aria-label="${NAME[L.who]}">${face(L.who,f)}</div><div class="tt-say">${h}</div></div>`;
// Level 1's reason is different each time. A class gets one, from its own run id, so a reload tells the same story.
const varOf=(L,rec)=>L.vars?L.vars[[...String(rec.run)].reduce((a,c)=>a+c.charCodeAt(0),0)%L.vars.length]:'';
const STOP=Object.fromEntries(LEVELS.map(L=>{const hi=L.n.hi,n=NAME[L.who];return[L.id,{id:L.id,title:L.title,head:`What ${n} says back`,setup:L.setup,q:`${n} says, “${hi.m}” What do you say?`,
 opts:hi.r.map((r,i)=>['line-'+(i+1),r[0]]),noAnswer:true,checkWord:`Hear what ${n} says back`,backWord:n,back:(id,rec)=>L.n[nodeOf(L,hi.r[id.slice(5)-1][1],varOf(L,rec))].m,body:'',L}]}));
const stops=g=>[STOP[levelOf(g).id]];
function playOn({stop,choice,rec,body,foot,scene,letters,done,doneWord,say}){const L=stop.L,v=varOf(L,rec),first=choice.slice(5)-1;
 const step=(k,said)=>{k=nodeOf(L,k,v);const x=L.n[k];scene(pic(L,x.f,me(said)+him(x.m,'new',L.who)));
  if(x.end){body.innerHTML=`<span class="lk-tag">Playing it out</span><h2 tabindex="-1">${x.end}</h2>`;
   foot.innerHTML=`<button class="lk-ghost" id="tt-over" type="button">Go back to the votes</button><button class="lk-cta" id="tt-own" type="button">${doneWord}</button>`;foot.querySelector('#tt-own').onclick=()=>done(true)}
  else{const o=mix(x.r);body.innerHTML=`<span class="lk-tag">Playing it out</span><h2 tabindex="-1">What do you say?</h2><p class="lk-q">Raise your hand for the line you’d say. Tap the one with the most hands.</p><div class="lk-opts tt-play" role="group" aria-label="Lines">${o.map((r,i)=>`<button type="button" data-n="${i}"><i>${letters[i]}</i><span>${r[0]}</span></button>`).join('')}</div>`;
   body.querySelectorAll('[data-n]').forEach(b=>{b.onclick=()=>{const r=o[+b.dataset.n];step(r[1],r[0])}});
   foot.innerHTML='<button class="lk-ghost" id="tt-over" type="button">Go back to the votes</button>'}
  foot.querySelector('#tt-over').onclick=()=>done(false);body.scrollTop=0;body.querySelector('h2').focus({preventScroll:true});say(`${NAME[L.who]} says: ${x.m}`)};
 step(L.n.hi.r[first][1],L.n.hi.r[first][0])}
const quiet={available:false,on:false,saved:()=>'read',set(){},stop(){},queue(){}};   // Jodi has no voice here yet
LabLive.init({id:MOD,name:'Talking Through Conflict',voice:quiet,
 begin(){home()},clear(){},
 lesson:{groups:LEVELS.map((L,i)=>[SLUGS[i],`${i+1}. ${L.title}`,L.tag]),groupAsk:'Which level?',firstGroup:()=>SLUGS[Math.max(0,linked()-1)],
  takeaway:{head:'Look back at what you said.',line:'You can always try a different line.'},ownHead:'Same conversation. Your turn.',ownLine:'Everyone starts at the beginning of this level. Try any line you like.',
  stopWord:'Vote',checkWord:'Hear what they say back',talkAsk:'Which line would you say, and what do you think happens next?',talkSeat:'Which line would you say, and why?',
  paceWords:['Talking','New scene'],aloneButton:'Let them finish on their own',playWord:'Keep going with',noPlace:true,
  ownText:'Everyone starts at the beginning of this level. Try any line you like.',
  reportHead:'How your class voted',reportHits:'What the class would say',reportAlone:'No line is right or wrong here, and votes don’t count toward skills. What each student did alone does, and it’s in your class report.',
  stops,order:g=>Object.fromEntries(stops(g).map(s=>[s.id,mix(s.opts.map(o=>o[0]))])),take:()=>'',playOn},
 scene(p,s,g){const L=s?s.L:levelOf(g);return p==='film'?pic(L,L.n.hi.f):['vote','bars','talk','rock'].includes(p)?pic(L,L.n.hi.f,him(L.n.hi.m,'',L.who)):''},
 film:g=>{const L=levelOf(g);return{body:`<span class="lk-tag">${NAME[L.who]}</span><h2>${L.title}</h2><p class="lk-q">${L.setup}</p>`,next:'Open the vote'}},
 place:found,savePlace(){},
 async solo({group}){await Promise.race([LabLive.whenPlaced,new Promise(r=>setTimeout(r,3000))]);if(LabLive.alone())start(LEVELS.indexOf(levelOf(group)))},
 pause(){home()}});
if(!LabLive.holds()){const n=linked();n?start(n-1):home()}
window.AgPresent.whenTeacher(t=>{TEACHER=t;document.querySelectorAll('[data-present]').forEach(b=>b.hidden=false);if(!LabLive.holds()&&window.AgPresent.decide(t.uid))setPresent(true)});
document.documentElement.dataset.ready='1';
})();
