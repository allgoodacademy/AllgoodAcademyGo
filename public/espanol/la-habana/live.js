/* LA HABANA V2, taught live (AA-267): what the shared live kit needs from this story. docs/live-kit.md,
   /jsh/shared/lab-live.js. The kit owns the board, the votes, the talk, the second vote and every count.

   HOW A CLASS GOES. In the lobby each student does Embarque alone on their own screen. Then, four times: the film
   plays on the board up to the stop, the class votes, talks if the room is split, votes again, and sees what each
   sentence really means. After the last vote (or whenever the teacher lets them go) each student finishes the
   story alone: any stop the class didn't reach, then Aduana and Caridad's house.

   A vote is never a student's own answer. It is kept apart (`state.live`, which stops the class did), so it never
   counts toward a skill, a first try or the mastery rule. */
(function () {
'use strict';
const LH=window.LaHabana,{S,A,GATE,LIVE_ID,ORDER}=LH,stage=document.getElementById('stage'),home=document.createComment('stage');stage.before(home);
const TITLES={p2:'La cena',p1:'El mango',p3:'El wifi',p4:'Yoel'};
const STOPS=ORDER.map(p=>{const P=S.puertas[p];return{id:LIVE_ID[p],p,title:TITLES[p],q:P.q,setup:P.hint,
 opts:[['estar',P.opts[0].es,1],['ser',P.opts[1].es,0]],
 head:P.opts[0].es,body:`<p class="lk-q" lang="es">${P.lens.note}</p><p lang="en">${P.lens.noteEn}</p>`,
 before:{setup:'Watch the next part of the story together. It stops at the question.',todo:'What would you say?',note:'Tap the words under the picture to skip a line.'}}});
// On the board the picture side changes size as the kit draws, so the film is fitted again each time.
if(window.ResizeObserver)new ResizeObserver(()=>{if(stage.closest('.ll-board'))LH.fit()}).observe(stage);
const byId=id=>STOPS.find(s=>s.id===id);
const back=()=>{LH.onStop(null);LH.clear();if(stage.previousSibling!==home)home.after(stage);LH.fit()};
const deal=()=>Object.fromEntries(STOPS.map(s=>[s.id,Math.random()<.5?['estar','ser']:['ser','estar']]));
/* What the class did together, kept as a place. Never as an answer. */
function together(done){const R=LH.R();let more=false;for(const id of done||[])if(byId(id)&&!R.live.includes(id)){R.live.push(id);more=true}
 if(more){const last=STOPS.filter(s=>R.live.includes(s.id)).pop();R.at=Math.max(R.at,LH.chapterOf(last.p));LH.save()}}
const placed=()=>Promise.race([LabLive.whenPlaced,new Promise(r=>setTimeout(r,3000))]);

LabLive.init({id:'la-habana',name:'La Habana',
 voice:{available:false,on:false,set(){},saved:()=>'read',stop(){},queue(){}},
 begin(){back();LH.begin()},clear(){back()},
 lesson:{takeaway:{head:'¿Cómo es? ¿Cómo está ahora?',line:'Es: what something is. Está: where it is, or how it is right now.'},
  ownHead:'The rest of the story is theirs',ownLine:'No more votes. Each of them finishes the story alone.',
  stopWord:'Vote',checkWord:'Show what they really mean',answerWord:'What William wants to say',agreeWord:'That\'s it',hitWord:'said it',
  talkAsk:'What does each sentence really say?',talkSeat:'Tell someone what each sentence really says.',
  paceWords:['In the story','At customs'],aloneButton:'Let them finish on their own',
  ownText:'<b>No more votes.</b> Each student finishes the story alone, then does Aduana and Caridad\'s house.',debriefHint:'Play the debrief when they\'re done.',
  reportHead:'How your class voted',reportHits:'Votes for what William wanted to say',
  reportAlone:'Votes don\'t count toward skills. What each student did alone (<b>Embarque</b>, <b>Aduana</b> and <b>Caridad\'s house</b>) does show, in the story\'s report.',
  stops:()=>STOPS,order:deal,take:()=>'',
  /* Embarque, alone, while the class joins. Only before the story: once they have seen some of it, it isn't a "before". */
  async lobby(){await placed();const R=LH.R();if(!LH.PL.keep||R.emb.length>=4||R.live.length||R.at>0||Object.keys(R.done).length)return null;
   return(box,done)=>{box.classList.add('flow');box.lang='es';LH.check('A',box).then(done)}}},
 scene(phase,stop){
  if(phase!=='before')back();
  if(!stop)return phase==='film'?`<div class="lh-ask"><img src="/assets/espanol/la-habana-v2/llegada.jpg" alt="A street in Havana, 2016" style="width:100%;border-radius:16px"></div>`:'';
  if(phase==='before')return ' ';
  const P=S.puertas[stop.p];
  return phase==='rock'?`<div class="lh-both" lang="es">${LH.both(P,0,'✓').replace(/<div class="note">.*$/s,'')}</div>`
   :`<div class="lh-ask" lang="es"><p>Quieres decir esto.</p>${LH.still(P.opts[0].pic)}</div>`},
 film:()=>({body:`<h2 lang="es">La Habana, 2016</h2><p>William is in Havana with his friend Kate. Four times, your class decides what he says in Spanish. Then you'll see what the words really mean.</p>`,next:'Start the story'}),
 before(stop,scene,ready){
  const skip=document.createElement('button');skip.type='button';skip.className='lk-ghost lh-skip';skip.textContent='Skip to the vote';skip.lang='en';
  scene.replaceChildren(stage,skip);LH.fit();
  LH.onStop(async()=>{skip.remove();ready();return new Promise(()=>{})});
  skip.onclick=()=>{LH.clear();skip.remove();ready();document.getElementById('lk-vote').focus()};
  const i=STOPS.indexOf(stop),prev=STOPS[i-1];
  LH.go(prev?LH.chapterOf(prev.p):0,prev&&prev.p)},
 debrief:()=>`<span class="lk-tag">Debrief</span><h2 tabindex="-1" lang="es">¿Es o está?</h2><p class="lk-q" lang="es">La cena está lista. Kate es lista.</p><p>Same word, two meanings. What changed?</p>`,
 place:LH.place,savePlace({done}){together(done)},
 async solo(r){back();await placed();if(!LabLive.alone())return;together(r.done);
  const R=LH.R(),last=STOPS.filter(s=>(r.done||[]).includes(s.id)||R.live.includes(s.id)).pop();LabLive.at(1,2);
  if(last)LH.go(LH.chapterOf(last.p),last.p);else LH.begin()},
 pause(){back()}});
if(!LabLive.holds())LH.begin();
if(!LabLive.joined)LH.attach();
})();
