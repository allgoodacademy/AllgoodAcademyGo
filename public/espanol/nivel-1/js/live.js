/* ESPAÑOL, LEVEL 1, taught live (AA-268, L1U1-C): what the shared live kit needs from the course. docs/live-kit.md,
   /jsh/shared/lab-live.js. The kit owns the board, the votes, the talk, the second vote and every count.

   HOW WEEK 1 GOES. In the lobby each student picks their traveler alone. Then, four times: the week's own video, or its story,
   plays on the board up to a question, the class votes, talks if the room is split, votes again, and the scene plays on from
   the answer. After the last vote the class puts the screens down and trades names with a partner. Then each student does the
   first practice day alone (first, any part of the video or story the class didn't reach).

   A teacher needs no Spanish: the page says every line. On the board the traveler is always José. A Spanish choice can be
   heard after the answer is up, never before.

   A vote is never a student's own answer. It is kept apart (P.live, which votes the class did), so it is never a first try, a
   finished stop, a passport line or the stamp. Nothing a student says to a partner is sent, saved or asked for.

   BY WEEK. WEEKS holds one entry a week. Only Week 1 is built. A second one goes in as w2, and `groups` then lists both, so
   the teacher picks the week before the lobby. */
(function(){
'use strict';
const C=window.CURSO,N1=window.N1,P=C.P,main=document.getElementById('m');
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const es=t=>`<span lang="es">${esc(t)}</span>`;
const SP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 9q2.500 3 0 6M18.500 6.500q5 5.500 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const hear=(w,t,cls,inner)=>`<button type="button" class="${cls}" data-n1-w="${w}" data-n1-t="${esc(t)}">${SP}${inner}</button>`;

/* One vote. `film` plays up to it, `on` plays on from its answer; `asked` is the line the class answers, as its voice says it;
   `art` is the picture beside the vote; `voices` says who reads each Spanish choice once the answer is up. */
const v1=(from,to)=>()=>C.video('v1',{from,to}),e1=(...L)=>async()=>{for(const [n,a,b] of L)await C.lines('e1',n,a,b)};
const WEEKS={w1:{done:{v1:['cassandra','victoria'],e1:['daniela','ana']},solo:'h1',stops:[
 {id:'cassandra',title:'Cassandra asks his name',q:'What does he say?',line:'¿Cómo se llama usted?',asked:['cassandra','¡Hola! Me llamo Cassandra. ¿Cómo se llama usted?'],
  opts:[['llamo','Me llamo William.',1],['dias','¡Buenos días!'],['gusto','Mucho gusto.']],voices:{llamo:'host',dias:'voz',gusto:'jose'},
  head:'She asked his name',body:'<p>Me llamo means “my name is.”</p>',watch:'The Week 1 video. It stops when Cassandra asks William a question.',
  film:v1(0,8),on:v1(9,11),art:'aeropuerto'},
 {id:'victoria',title:'The neighbor holds out her hand',q:'What did she just say?',line:'Mucho gusto.',asked:['victoria','Mucho gusto.'],
  opts:[['nice','Nice to meet you',1],['bye','Goodbye'],['night','Good night']],voices:{},
  head:'Nice to meet you',body:'<p>Mucho gusto is what you say when you meet someone.</p>',watch:'The video goes on. It stops again at the fence.',
  film:v1(11,26),on:v1(27,32),art:'vecina'},
 {id:'daniela',title:'Meeting the teacher',q:'What does José say back?',line:'Mucho gusto, José.',asked:['daniela','Mucho gusto, José.'],
  opts:[['gusto','Mucho gusto.',1],['llamo','Me llamo José.'],['llamas','¿Cómo te llamas?']],voices:{gusto:'jose',llamo:'jose',llamas:'jose'},
  head:'Say it right back',body:'<p>She said nice to meet you, and he says it back. She already knows his name.</p>',watch:'Now the story. José arrives in Heredia and meets Daniela, the teacher.',
  film:e1([0,0,2],[1,0,4]),on:e1([1,4,5]),art:[1,3]},
 {id:'ana',title:'A new friend',q:'What does José say?',line:'¡Hola! ¿Cómo te llamas?',asked:['ana','¡Hola! ¿Cómo te llamas?'],
  opts:[['llamo','Me llamo José.',1],['gusto','Mucho gusto.'],['dias','¡Buenos días!']],voices:{llamo:'jose',gusto:'jose',dias:'jose'},
  head:'She wants to know his name',body:'<p>¿Cómo te llamas? is how you ask a friend. The teacher said ¿Cómo se llama usted? Both ask your name.</p>',watch:'José is in class. Someone says hi.',
  film:e1([2,0,1]),on:e1([2,1,3]),art:[2,0]}]}};
/* the Spanish inside an English sentence, marked as Spanish */
const ASKED=new Map();   // a question, and the Spanish line it is about
const ES=['¿Cómo se llama usted?','¿Cómo te llamas?','Me llamo','Mucho gusto'];
const SPANISH=new Set(Object.values(WEEKS).flatMap(w=>w.stops.flatMap(s=>s.opts.filter(o=>s.voices[o[0]]).map(o=>o[1]))));
for(const w of Object.values(WEEKS))for(const s of w.stops){s.body=ES.reduce((h,t)=>h.replace(t,es(t)),s.body);ASKED.set(s.q,s.line);
 s.before={setup:s.watch,todo:'Watch and listen together.',note:'The vote opens when it stops.'}}
const week=g=>WEEKS[g]||WEEKS.w1,ALL=Object.values(WEEKS).flatMap(w=>w.stops),find=id=>ALL.find(s=>s.id===id);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

/* Off the screen, after the last vote. The third line stops short on purpose: the name is each student's own. */
const SAY=[['¡Buenos días!','Good morning!','¡Buenos días!'],['¿Cómo te llamas?','What’s your name?','¿Cómo te llamas?'],['Me llamo…','My name is…','Me llamo José.'],['Mucho gusto.','Nice to meet you.','Mucho gusto.']];

/* ---------- the picture side of the board ---------- */
const host=scene=>{const h=document.createElement('div');h.className='n1h';h.lang='es';scene.replaceChildren(h);return h};
const stopped=()=>{};                                    // leaving a scene stops it part way: nothing to do
/* A browser plays sound only after a click on the page. After a reload there hasn't been one, so the film waits for a press.
   (The video has its own Play button.) */
async function roll(h,run,film){await N1.ready;if(!h.isConnected)return;C.on(h);
 if(!film&&!C.canPlay()){h.innerHTML='<button type="button" class="b n1-go" lang="en">▶ Play</button>';await new Promise(r=>{h.firstChild.onclick=r});if(!h.isConnected)return}
 await run()}
function picture(s){return typeof s.art==='string'?C.still(s.art):''}
/* the vote's picture: who is talking, still, with the line to hear again */
const ask=s=>`<div class="n1-ask"><div class="n1h" lang="es" data-pic="${s.id}">${picture(s)}</div><div class="n1-bar">${hear(...s.asked,'lk-ghost n1-hear','<span lang="en">Hear it again</span>')}</div></div>`;
document.addEventListener('click',e=>{const b=e.target.closest('[data-n1-w]');if(b)C.hear(b.dataset.n1W,b.dataset.n1T)});

/* What the class did together, kept as a place. Never as an answer. */
function together(done){let more=false;for(const id of done||[])if(find(id)&&!P.live.includes(id)){P.live.push(id);more=true}if(more)C.save()}

LabLive.init({id:'espanol-n1-u1',name:'Español, Level 1',lang:'en',
 voice:{available:false,on:false,set(){},saved:()=>'read',stop(){},queue(){}},
 begin(){C.off();N1.ready.then(()=>{if(!LabLive.holds())C.go('path')})},clear(){C.halt()},
 lesson:{groups:[],noFilm:true,
  html:t=>ASKED.has(t)?`<span class="n1-asked" lang="es">${esc(ASKED.get(t))}</span>${esc(t)}`:SPANISH.has(t)?es(t):esc(t),
  plain:t=>ASKED.has(t)?`${ASKED.get(t)} ${t}`:String(t==null?'':t),
  takeaway:{head:'Me llamo…',line:'Two words, and you can meet anyone.',lang:'es'},
  ownHead:'Practice on your own',ownLine:'No more votes. Each student does the first practice day alone, about 5 minutes.',
  stopWord:'Vote',checkWord:'Show the answer',answerWord:'That’s it',agreeWord:'That’s it',hitWord:'picked it',
  talkAsk:'Which one fits? Tell them how you know.',talkSeat:'Tell someone which one fits, and how you know.',
  paceWords:['Catching up on the story','Practicing'],aloneButton:'Let them practice alone',
  ownText:'<b>No more votes.</b> Each student does the first practice day alone, about 5 minutes.',debriefHint:'',
  reportHead:'How your class voted',reportHits:'Votes that fit',
  reportAlone:'Votes don’t count toward skills. What each student does alone does show, in the course’s own report.',
  together:{go:'Say it to a person',tag:'Off the screen',title:'Say it to a person.',say:'Say each line after the voice. Then find a partner.',seat:['Eyes up.','Find a partner.'],
   body:'<p class="lk-q">Say each line after the voice.</p><ol class="n1-do"><li>Find a partner.</li><li>Shake hands or wave.</li><li>Trade real names in Spanish.</li><li>Then find a new partner.</li></ol>'},
  stops:g=>week(g).stops,order:g=>Object.fromEntries(week(g).stops.map(s=>[s.id,shuffle(s.opts.map(o=>o[0]))])),take:()=>'',
  /* their traveler, alone, while the class joins. Someone who has one already goes straight to "You're in." */
  async lobby(){await N1.ready;if(P.tr)return null;return(box,done)=>{box.classList.add('n1h','n1-lobby');box.lang='es';C.seat(box).then(done,stopped)}}},
 scene(phase,s){
  C.halt();
  if(phase==='together')return `<ol class="n1-say">${SAY.map(([t,en,v])=>`<li>${hear('jose',v,'n1-line',`<span><b lang="es">${t}</b><small>${en}</small></span>`)}</li>`).join('')}</ol>`;
  if(!s)return '';
  if(phase==='before')return ' ';
  setTimeout(()=>{const at=document.getElementById('ll-scene');if(!at)return;
   if(phase==='rock'){const list=[...document.querySelectorAll('#ll-body .mc-answers li>span')];   // now the Spanish choices can be heard
     for(const x of list){const o=s.opts.find(k=>k[1]===x.textContent);if(o&&s.voices[o[0]])x.insertAdjacentHTML('afterend',hear(s.voices[o[0]],o[1],'n1-ear',`<span class="sr">Hear: ${es(o[1])}</span>`))}
     const h=host(at);roll(h,s.on,typeof s.art==='string').catch(stopped);return}
   const h=at.querySelector('[data-pic]');if(h&&typeof s.art!=='string')N1.ready.then(()=>{if(!h.isConnected)return;C.on(h);C.line('e1',...s.art)})},0);
  return phase==='rock'?' ':ask(s)},
 film:()=>({body:'',next:'Start'}),
 before(s,scene,ready){
  const h=host(scene),skip=document.createElement('button');skip.type='button';skip.className='lk-ghost n1-skip';skip.textContent='Skip to the vote';
  const bar=document.createElement('div');bar.className='n1-bar';bar.append(skip);const wrap=document.createElement('div');wrap.className='n1-ask n1-film';h.replaceWith(wrap);wrap.append(h,bar);
  const open=()=>{bar.remove();ready()};
  skip.onclick=()=>{C.halt();open();const b=document.getElementById('lk-vote');if(b)b.focus()};
  roll(h,s.film,typeof s.art==='string').then(open,stopped)},
 place(){},savePlace({done}){together(done)},
 /* On their own: what the class didn't reach, then the first practice day. */
 async solo(r){C.off();await N1.ready;if(!LabLive.alone())return;
  if(!r){C.go('path');return}
  together(r.done);
  const W=week(r.group),todo=[...(P.tr?[]:['nom']),...Object.keys(W.done).filter(k=>!P.done[k]&&!W.done[k].every(v=>P.live.includes(v))),W.solo];
  const pace=()=>LabLive.at(todo.length>1?1:todo.length?2:3,2);
  C.after(id=>{const i=todo.indexOf(id);if(i<0)return null;todo.splice(i,1);pace();return i===0?todo[0]:null});
  pace();C.go(todo[0])},
 pause(){C.after(null);C.off()}});
})();
