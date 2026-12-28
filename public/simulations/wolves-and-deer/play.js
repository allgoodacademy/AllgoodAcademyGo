/* Wolves & Deer v2.0: drag time forward, one dial, one job on each screen. Every number comes from VALLEY (model.js). */
(function(){
"use strict";
const S=window.VALLEY,t0=Date.now();
// The controls, the words on the canvas, saving and sending are /js/sim-kit.js. Here the thing to drag is time, and view.u is the winter (on the island, the year).
const K=SimPlay({draw:()=>draw(),at:e=>e.clientX/per(),say:u=>view.unit+" "+Math.round(u),keys:[1,5],near:()=>(view.to-view.from)*.008,slack:.2,ms:()=>1200+4200*(view.end-view.u)/(view.to-view.from),
  stops:["gone","back","call","isle","wrap"],did:()=>did(),ink:"#17272C",fresh:{pic:"main",unit:"winter",from:0,to:5,tick:5,u:0}});
const {$,c,view,text,box,ready,say,show,buttons}=K;
/* ran: the winter the first run of the valley ended in, or 0 if it made all of them */
const fresh=()=>({gone:null,back:null,isle:null,tries:0,ran:null,won:false});let st=fresh();
const did=()=>{const o={};if(st.gone)o.gone=st.gone;if(st.back)o.back=st.back;if(st.ran!=null){o.ran=st.ran;o.won=st.won?1:0;}return o;};
/* ---------- geometry: the valley on top, its record underneath ---------- */
let W=0,H=0,T=1,small=false,V=[0,0,0,0],R=[0,0,0,0];
function measure(){const s=K.size();({W,H,T,small}=K);K.canvas();$("#say").style.maxWidth=small?"":W-64-Math.max(150,$("#acts").offsetWidth)+"px";
  const a=$("#say").getBoundingClientRect(),b=$("#acts").getBoundingClientRect(),d=$("#dock").getBoundingClientRect(),top=Math.max(a.height?a.bottom-s.top:0,!small&&b.height?b.bottom-s.top:0)+10;
  const bot=Math.min(H-(small?82:84*T),d.height?d.top-s.top-8:H),m=small?10:24,room=bot-top,vh=room*(small?.48:.58);V=[m,top,W-2*m,vh];R=[m,top+vh+8,W-2*m,room-vh-8];}
const px0=()=>R[0]+(small?22:44*T),px1=()=>R[0]+R[2]-(small?92:176*T),X=t=>px0()+(t-view.from)/(view.to-view.from)*(px1()-px0()),per=()=>(px1()-px0())/(view.to-view.from);
/* ---------- drawing ---------- */
const INK="#17272C",SOFT="#4C5B61",OR="#CF4616",BAD="#A3300A",COL={P:"#357A2C",D:"#A45F28",W:"#3A4A57"},NAME={P:"young trees",D:"deer",W:"wolves"},ALL=["P","D","W"];
const count=v=>v.toLocaleString("en-US"),nice=(k,v)=>k==="P"?Math.round(v)+"%":k==="D"?count(v>=100?Math.round(v/10)*10:Math.round(v)):String(Math.round(v)),MAX={P:105,D:1350,W:24};
const KEEP={P:`keep above ${S.LOW.P}%`,D:`keep above ${S.LOW.D}`,W:`at least ${S.LOW.W}`};
const wide=(s,px,disp)=>{c.font=K.font(px,disp);return c.measureText(s).width;};
const edged=(x,y,w,h,fill,stroke,lw)=>{box(x,y,w,h,10,fill);c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();};
// the counts, always in the same place, in the same colors as their lines
function counts(list){const n=list.length,w=small?(view.isle?108:(V[2]-16)/3-4):(view.danger?204:view.isle?150:168)*T,h=small?40:52*T,gap=small?6:10,x0=small&&!view.isle?V[0]+8:V[0]+V[2]-n*w-(n-1)*gap-12,y=V[1]+8;
  list.forEach(([k,name,val,low],i)=>{const x=x0+i*(w+gap);edged(x,y,w,h,low?"#FBE3DA":"rgba(255,255,255,.95)",low?OR:COL[k],low?4:2.5);
    if(small){text(name,x+w/2,y+11,12.5,{c:COL[k]});text(val+(low?" low":""),x+w/2,y+27,17,{disp:1,c:low?BAD:INK});}
    else{text(name,x+12*T,y+(view.danger?17:26)*T,16,{a:"left",c:COL[k]});if(view.danger)text(KEEP[k],x+12*T,y+37*T,14,{a:"left",c:low?BAD:SOFT});text(val,x+w-11*T,y+27*T,24,{disp:1,a:"right",c:low?BAD:INK});}});}
// the lines so far, with their names riding at the end of each
function lines(Y,yb){const[x,y,w,h]=R,h0=view.hist,end=view.u-view.from;
  ALL.forEach(k=>{c.save();c.beginPath();c.rect(x,y+3,w,h);c.clip();c.strokeStyle=COL[k];c.lineWidth=small?3:4*Math.min(T,1.4);c.lineJoin="round";c.beginPath();const e=Math.round(end*10);for(let i=0;i<=e;i++)c[i?"lineTo":"moveTo"](X(view.from+i/10),Y(k,h0[Math.min(i,h0.length-1)][k]));c.stroke();c.restore();});
  if(end>(view.to-view.from)*.04){const now=S.at(h0,end),g=small?14:18*T,lab=ALL.map(k=>({k,y:Y(k,now[k])})).sort((a,b)=>a.y-b.y),lx=Math.min(X(view.u)+(small?26:44),px1()+(small?8:view.live?44:16));
    lab[0].y=Math.max(lab[0].y,y+(small?11:12*T));for(let i=1;i<3;i++)lab[i].y=Math.max(lab[i].y,lab[i-1].y+g);lab[2].y=Math.min(lab[2].y,yb-(small?8:9*T));for(let i=1;i>=0;i--)lab[i].y=Math.min(lab[i].y,lab[i+1].y-g);
    lab.forEach(q=>text(NAME[q.k],lx,q.y,small?12.5:16.5,{a:"left",c:COL[q.k],halo:"#fff"}));}
  (view.marks||[]).forEach(m=>{const mx=X(m.t+view.from),my=Y(m.k,m.v);c.strokeStyle=COL[m.k];c.lineWidth=3;c.beginPath();c.arc(mx,my,small?8:10,0,7);c.stroke();text(m.s,mx+(m.dx||0),my-(small?16:12+9*T),small?13:16,{a:m.a,c:COL[m.k],halo:"#fff"});});}
// the island: a dot for each real count, and nothing in between is claimed
function dots(Y){[["moose","D"],["wolves","W"]].forEach(([n,k])=>{const p=S.ISLE[n].filter(q=>q[0]<=view.u+.02);c.strokeStyle=COL[k];c.lineWidth=2.5;c.setLineDash([6,6]);c.beginPath();p.forEach((q,i)=>c[i?"lineTo":"moveTo"](X(q[0]),Y(k,q[1])));c.stroke();c.setLineDash([]);
  p.forEach(q=>{const x=X(q[0]),y=Y(k,q[1]),under=k==="D"&&q[0]>view.from;c.fillStyle=COL[k];c.beginPath();c.arc(x,y,small?5:7,0,7);c.fill();const end=q[0]===view.to;text(count(q[1]),x+(end?-9:q[0]===view.from?(small?24:30*T):0),y+(under&&!end?(small?18:8+11*T):-(small?15:7+9*T)),small?13:16,{a:end?"right":"center",c:COL[k],halo:"#fff"});});
  if(p.length)text(n,px1()+(small?8:14),Y(k,p[p.length-1][1]),small?13:17,{a:"left",c:COL[k]});});}
function record(){const[x,y,w,h]=R,yb=y+h-(small?22:28*T),yt=y+(small?14:18*T),Y=(k,v)=>yb-v/(view.max||MAX)[k]*(yb-yt);K.panel(x,y,w,h,14,"#fff");c.strokeStyle="#CBD8E2";c.lineWidth=2;c.stroke();c.strokeStyle="#B9C8D4";c.beginPath();c.moveTo(px0(),yb);c.lineTo(px1(),yb);c.stroke();
  for(let t=view.from;t<=view.to;t+=view.tick){if(small&&view.isle&&![2019,2022,2024,2026].includes(t))continue;text((t===view.from&&!small&&!view.isle?view.unit+" ":"")+t,X(t),yb+(small?11:14*T),small?13:15,{c:SOFT});}
  if(view.isle)dots(Y);else lines(Y,yb);
  if(view.live){c.strokeStyle="rgba(207,70,22,.6)";c.lineWidth=3;c.setLineDash([3,11]);c.lineCap="round";c.beginPath();const my=(yt+yb)/2;c.moveTo(X(view.u)+20,my);c.lineTo(X(view.end)-4,my);c.stroke();c.setLineDash([]);c.lineCap="butt";c.fillStyle="#24525E";c.fillRect(X(view.end)-1.5,yt-4,3,yb-yt+4);}
  c.fillStyle=OR;c.fillRect(X(view.u)-1.5,yt-6,3,yb-yt+6);const gx=X(view.u);$("#grab").classList.toggle("flip",gx>W-(small?150:260*T));K.grab(gx,(yt+yb)/2,52);}
const P={
  cover(){Valley.draw(c,0,0,W,H,view.f==null?S.START:S.at(view.hist,view.f),{r:0});},
  main(){const s=view.isle?view.now():S.at(view.hist,view.u-view.from);Valley.draw(c,...V,view.isle?{P:60,D:s.D,W:s.W}:s,{moose:view.isle,foot:small?34:26*T+6});
    counts(view.isle?[["D","moose",count(s.D)],["W","wolves",s.W?String(s.W):"?"]]:ALL.map(k=>[k,NAME[k],nice(k,s[k]),!!view.danger&&s[k]<S.LOW[k]]));
    const now=view.unit==="year"?String(Math.round(view.u)):"Winter "+Math.round(view.u),tw=wide(now,small?15:20,1)+22*T,th=small?27:34*T,ty=small?V[1]+V[3]-34:V[1]+8;box(V[0]+8,ty,tw,th,9,"#24525E");text(now,V[0]+8+tw/2,ty+th/2+1,small?15:20,{disp:1,c:"#fff"});
    const key=view.isle?"1 moose drawn = 25 moose":"1 deer drawn = 25 deer",kp=small?12.5:14.5,kw=wide(key,kp)+16,kh=small?22:26*T;box(V[0]+V[2]-kw-8,V[1]+V[3]-kh-6,kw,kh,8,"rgba(255,255,255,.92)");text(key,V[0]+V[2]-16,V[1]+V[3]-kh/2-6,kp,{a:"right",c:"#33505E"});record();},
  none(){Valley.draw(c,0,0,W,H,S.START,{r:0});}
};
function draw(){measure();c.fillStyle="#DCE8F0";c.fillRect(0,0,W,H);if(!view.live)$("#grab").hidden=true;(P[view.pic]||P.none)();}
/* ---------- parts of the screen ---------- */
const dial=d=>{K.dial(d&&{label:"Wolves",less:"One fewer wolf",more:"One more wolf",min:0,max:40,step:1,fmt:String,say:v=>v+" wolves",...d});draw();};
const picks=(list,fn)=>{K.picks(list.map(id=>[id,LAB[id]]),id=>{K.dial(null);fn(id);},"words");draw();};
const LAB={up:"Keep going up",crash:"Go up, then crash",same:"Stay the same",wipe:"Eat every deer",waves:"Ups and downs",none:"Hardly matter",fewer:"More wolves, fewer moose",gone:"No moose left",flat:"About the same"},low=s=>s.charAt(0).toLowerCase()+s.slice(1),tens=v=>nice("D",v);
/* ---------- the stops ---------- */
const calm=S.run(S.START,5),bare=S.run(Object.assign({},calm[calm.length-1],{W:0}),20),again=S.run(Object.assign({},bare[bare.length-1],{W:S.BACK}),25);
const last=a=>a[a.length-1],moose=S.ISLE.moose,wolves=S.ISLE.wolves;
const go={
  cover(){show("cover",{pic:"cover",hist:bare});draw();// The winters after the wolves go, once, then it rests: nothing moves by itself for more than a few seconds.
    K.roll(4800,f=>{view.f=14*f;draw();});},
  gone(){show("gone",{hist:calm,to:5,tick:1});say(`This valley has young trees, about ${tens(S.START.D)} deer, and ${S.START.W} wolves that hunt them.`,"Drag the orange line to winter 5.");ready(0,5,()=>{say("Five calm winters. Not much changed. Now the rangers take <b>every wolf</b> out.","What will the deer do? Tap your guess.");picks(["up","crash","same"],id=>{st.gone=id;ev("sim_predict",{item:"no-wolves",prediction:id,match:id==="crash"?1:0,try:1});show("gone",{hist:bare,from:5,to:25,tick:5,u:5,max:{P:105,D:1750,W:24}});say(`No wolves now. Your guess: deer will <b>${low(LAB[id])}</b>.`,"Drag 20 winters ahead. Watch the young trees too.");ready(5,25,done);});});
    function done(){const p=S.peak(bare,"D",0,10);view.marks=[{t:p.t,k:"D",v:p.v,s:tens(p.v)+" deer"}];say(`${st.gone==="crash"?"Good call. ":""}Deer shot up to about <b>${tens(p.v)}</b>. They ate nearly all the young trees, ran out of food, and crashed.`);buttons([["Bring wolves back",go.back]]);draw();}},
  back(){show("back",{hist:again,from:25,to:50,tick:5,u:25});say(`The rangers bring back <b>${S.BACK} wolves</b>. There are about ${tens(again[0].D)} deer now.`,`What will ${S.BACK} wolves do? Tap your guess.`);picks(["wipe","waves","none"],id=>{st.back=id;ev("sim_predict",{item:"wolves-back",prediction:id,match:id==="waves"?1:0,try:1});say(`Your guess: <b>${low(LAB[id])}</b>.`,"Drag 25 winters ahead. Watch which line turns first.");ready(25,50,()=>{const d=S.peak(again,"D",10,25),w=S.peak(again,"W",10,25),gap=Math.round(w.t-d.t);view.marks=[{t:d.t,k:"D",v:d.v,s:"deer peak",...(small?{a:"right",dx:-4}:{})},{t:w.t,k:"W",v:w.v,s:"wolf peak"}];
      say(`${id==="waves"?"Good call. ":""}Ups and downs, and the wolves run about <b>${gap} winters late</b>. Well-fed wolves raise more pups, so the pack is still growing when the deer start to drop.`);buttons([["Your turn",go.call]]);draw();});});},
  call(){let s=S.BOOM,hist=[],round=0;st.tries++;show("call",{hist:[s],to:S.LONG,tick:10,danger:true,max:{P:105,D:1350,W:42}});ask();
    function ask(){const w=Math.round(s.W);view.live=false;say(round?`Winter ${round*10}. ${w} wolves now. You can move some in, move some out, or leave them.`:`You run the valley now: about ${tens(s.D)} deer and only <b>${w} wolves</b>. Keep all three above their low mark for ${S.LONG} winters.`,"Set the wolves below.");buttons(round?[["Leave them",()=>set(w)]]:[]);dial({value:w,change:set});
      function set(v){const next=S.run(Object.assign({},s,{W:v}),10);view.hist=hist.concat(next);buttons([]);K.put(`<b>${v} wolves</b> for ${["the first","the next","the last"][round]} 10 winters.`,`Drag to winter ${round*10+10}.`);const bad=S.firstLow(next);ready(round*10,round*10+(bad?Math.max(.3,bad.t):10),()=>{ev("sim_run",{item:"valley",try:st.tries,setting:v,round:round+1});K.dial(null);if(bad)return fail(bad,v);hist=hist.concat(next.slice(0,-1));s=last(next);round++;round<3?ask():win();});}}
    function fail(b,v){const when=Math.max(1,Math.round(round*10+b.t));if(st.ran==null){st.ran=when;ev("sim_score",{item:"valley",run:"cold",total:when,pct:Math.round(when/S.LONG*100),try:1});}else ev("sim_retry_result",{item:"valley",try:st.tries,toward_goal:0});
      say({P:`Winter ${when}: the <b>young trees</b> ran low. Too many deer were eating them.`,D:`Winter ${when}: the <b>deer</b> ran low. That was too many wolves hunting them.`,W:v<S.LOW.W?`Winter ${when}: too few <b>wolves</b> to keep a pack going.`:`Winter ${when}: the <b>wolves</b> ran low. They ate the deer down, then went hungry.`}[b.k]);buttons([["Try again",go.call]].concat(st.tries>2?[["Skip ahead",go.isle,1]]:[]));draw();}
    function win(){if(st.ran==null){st.ran=0;ev("sim_score",{item:"valley",run:"cold",total:S.LONG,pct:100,try:1});}else ev("sim_retry_result",{item:"valley",try:st.tries,toward_goal:1});st.won=true;say(`You did it: ${S.LONG} winters with trees, deer <b>and</b> wolves. The lines never stopped moving. You just kept them off the bottom.`);buttons([["Try a real place",go.isle]]);draw();}},
  isle(){const near=a=>{let v=null;a.forEach(q=>{if(q[0]<=view.u+.02)v=q[1];});return v;},[y0,m0]=moose[0],[y1,m1]=last(moose);show("isle",{isle:true,unit:"year",from:y0,to:y1,tick:1,u:y0,max:{D:2300,W:50},now:()=>({D:near(moose),W:near(wolves)||0})});say(`This is a real island: <b>Isle Royale</b>, in Lake Superior. In ${y0} it had about ${count(m0)} moose, and the park had just moved in ${S.MOVED} wolves.`,`What did scientists find by ${y1}? Tap your guess.`);
    picks(["fewer","gone","flat"],id=>{st.isle=id;ev("sim_check",{item:"isle-royale",match:id==="fewer"?1:0,pick:id,paired_item:"wolves-back",first_try_match:st.back==="waves"?1:0});say(`Your guess: <b>${low(LAB[id])}</b>.`,`Drag to ${y1}. Each dot is a real count.`);ready(y0,y1,()=>{say(`${id==="fewer"?"Yes. ":""}By ${y1} there were about <b>${last(wolves)[1]} wolves</b> and <b>${m1} moose</b>, down from ${count(m0)}. The moose dropped a lot, but they’re still there.`);buttons([["Finish",go.wrap]]);draw();});});},
  wrap(){show("wrap",{pic:"none"});ev("sim_finish",{rounds:5,minutes:Math.max(1,Math.round((Date.now()-t0)/60000))});SimShell.finish();const all=`All ${S.LONG} winters`;
    K.rows([["Deer with no wolves",LAB[st.gone],"Up, then a crash"],[`What ${S.BACK} wolves do`,LAB[st.back],"Ups and downs"],["Running the valley",st.ran?"Made it to winter "+st.ran:all,st.won?all:"Still a tough one"],[`Isle Royale by ${last(moose)[0]}`,LAB[st.isle],"More wolves, fewer moose"]],"What happened");}
};
// Start opens the part they were in last time, with what they did before it.
$("#start").addEventListener("click",()=>{const was=SimShell.begin();ev("sim_start",{mode:"solo"});if(!was)return go.gone();
  st.gone=was.did.gone||null;st.back=was.did.back||null;if(was.did.ran!=null){st.ran=was.did.ran;st.won=was.did.won===1;}[go.gone,go.back,go.call,go.isle][was.part-1]();});$("#again").addEventListener("click",()=>{st=fresh();go.gone();});
const sized=new ResizeObserver(()=>draw());sized.observe($("#stage"));sized.observe($("#cover"));
window.__wolves={go,view,words:K.words,tags:K.tags,get busy(){return K.busy;},get st(){return st;},get V(){return V;}};
SimShell.onPresent=draw;
if(window.AGFonts)AGFonts.ready(draw);
go.cover();document.documentElement.dataset.ready="1";
document.fonts.ready.then(draw);   // words drawn before the site's font came in
})();
