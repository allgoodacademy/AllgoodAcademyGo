/* LA SELVA V2, taught live: what the shared live kit needs from this story. docs/live-kit.md,
   /jsh/shared/lab-live.js. The kit owns the board, the votes, the talk, the second vote and every count.

   HOW A CLASS GOES. In the lobby each student does Embarque alone on their own screen. Then, four times: the film
   plays on the board up to the stop, the class votes, talks if the room is split, votes again, and sees what each
   sentence asks the fog to show. After the last vote (or whenever the teacher lets them go) each student finishes the
   story alone: any stop the class didn't reach, then Aduana.

   A vote is never a student's own answer. It is kept apart (`state.live`, which stops the class did), so it never
   counts toward a skill, a first try or the mastery rule. */
(function () {
'use strict';
const LH=window.LaSelva,{S,A,GATE,LIVE_ID,ORDER}=LH,stage=document.getElementById('stage'),home=document.createComment('stage');stage.before(home);
const TITLES={p1:'En la roca',p2:'En la puerta',p3:'La hora de comer',p4:'La carreta'};
const STOPS=ORDER.map(p=>{const P=S.puertas[p];return{id:LIVE_ID[p],p,title:TITLES[p],q:P.q,setup:P.hint,
 opts:P.opts.map((o,k)=>[o.id,o.es,k===P.ok?1:0]),
 head:LH.right(P).es,body:`<p class="lk-q" lang="es">${P.note}</p><p lang="en">${P.noteEn}</p>`,
 before:{setup:'Watch the next part of the story together. It stops at the question.',todo:'What would you say?',note:'Tap the words under the picture to skip a line.'}}});
// On the board the picture side changes size as the kit draws, so the film is fitted again each time.
if(window.ResizeObserver)new ResizeObserver(()=>{if(stage.closest('.ll-board'))LH.fit()}).observe(stage);
const byId=id=>STOPS.find(s=>s.id===id);
const back=()=>{LH.onStop(null);LH.clear();if(stage.previousSibling!==home)home.after(stage);LH.fit()};
const deal=()=>Object.fromEntries(STOPS.map(s=>[s.id,Math.random()<.5?['uno','mas']:['mas','uno']]));
/* What the class did together, kept as a place. Never as an answer. */
function together(done){const R=LH.R();let more=false;for(const id of done||[])if(byId(id)&&!R.live.includes(id)){R.live.push(id);more=true}
 if(more){const last=STOPS.filter(s=>R.live.includes(s.id)).pop();R.at=Math.max(R.at,LH.chapterOf(last.p));LH.save()}}
const placed=()=>Promise.race([LabLive.whenPlaced,new Promise(r=>setTimeout(r,3000))]);

LabLive.init({id:'la-selva',name:'La selva',
 voice:{available:false,on:false,set(){},saved:()=>'read',stop(){},queue(){}},
 begin(){back();LH.begin()},clear(){back()},
 lesson:{takeaway:{head:'¿Uno o más de uno?',line:'El, la: one. Los, las, and an -s at the end: more than one.'},
  ownHead:'The rest of the story is theirs',ownLine:'No more votes. Each of them finishes the story alone.',
  stopWord:'Vote',checkWord:'Lift the fog',answerWord:'What William wants to see',agreeWord:'That\'s it',hitWord:'said it',
  talkAsk:'How many will the fog show for each sentence? Which letters tell you?',talkSeat:'Tell someone how many the fog will show for each sentence.',
  paceWords:['In the story','At customs'],aloneButton:'Let them finish on their own',
  ownText:'<b>No more votes.</b> Each student finishes the story alone, then does Aduana.',debriefHint:'Play the debrief when they\'re done.',
  reportHead:'How your class voted',reportHits:'Votes for what William wanted to see',
  reportAlone:'Votes don\'t count toward skills. What each student did alone (<b>Embarque</b> and <b>Aduana</b>) does show, in the story\'s report.',
  stops:()=>STOPS,order:deal,take:()=>'',
  /* Embarque, alone, while the class joins. Only before the story: once they have seen some of it, it isn't a "before". */
  async lobby(){await placed();const R=LH.R();if(!LH.PL.keep||R.emb.length>=4||R.live.length||R.at>0||Object.keys(R.done).length)return null;
   return(box,done)=>{box.classList.add('flow');box.lang='es';LH.check('A',box).then(done)}}},
 scene(phase,stop){
  if(phase!=='before')back();
  if(!stop)return phase==='film'?`<div class="lh-ask"><img src="/assets/espanol/la-selva-v2/bosque.jpg" alt="A cloud forest in Costa Rica, 2015" style="width:100%;border-radius:16px"></div>`:'';
  if(phase==='before')return ' ';
  const P=S.puertas[stop.p];
  return phase==='rock'?`<div class="lh-both" lang="es">${LH.both(P,P.ok,'✓').replace(/<div class="note">.*$/s,'')}</div>`
   :`<div class="lh-ask" lang="es"><p>Quieres ver esto.</p>${LH.still(P.want)}</div>`},
 film:()=>({body:`<h2 lang="es">Un bosque nuboso, 2015</h2><p>William is in a cloud forest in Costa Rica, and the fog hides everything. Four times, your class decides what he says to it in Spanish. The fog shows exactly what you said.</p>`,next:'Start the story'}),
 before(stop,scene,ready){
  const skip=document.createElement('button');skip.type='button';skip.className='lk-ghost lh-skip';skip.textContent='Skip to the vote';skip.lang='en';
  scene.replaceChildren(stage,skip);LH.fit();
  LH.onStop(async()=>{skip.remove();ready();return new Promise(()=>{})});
  skip.onclick=()=>{LH.clear();skip.remove();ready();document.getElementById('lk-vote').focus()};
  const i=STOPS.indexOf(stop),prev=STOPS[i-1];
  LH.go(prev?LH.chapterOf(prev.p):0,prev&&prev.p)},
 debrief:()=>`<span class="lk-tag">Debrief</span><h2 tabindex="-1" lang="es">¿Uno o más de uno?</h2><p class="lk-q" lang="es">el buey · los bueyes</p><p>Nobody said a number. How do you know how many?</p>`,
 place:LH.place,savePlace({done}){together(done)},
 async solo(r){back();await placed();if(!LabLive.alone())return;together(r.done);
  const R=LH.R(),last=STOPS.filter(s=>(r.done||[]).includes(s.id)||R.live.includes(s.id)).pop();LabLive.at(1,2);
  if(last)LH.go(LH.chapterOf(last.p),last.p);else LH.begin()},
 pause(){back()}});
if(!LabLive.holds())LH.begin();
if(!LabLive.joined)LH.attach();
})();
