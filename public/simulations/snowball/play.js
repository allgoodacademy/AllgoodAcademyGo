/* The Snowball v2.1: one snowball to drag, one dial, one job on each screen. Nothing here holds a number of its own; SNOW (model.js) does. */
(function(){
"use strict";
const S=window.SNOW, money=S.money;
// The controls, the words on the canvas, saving and sending are /js/sim-kit.js. A simulation drags one thing: here, years or months.
const K=SimPlay({draw:()=>draw(),at:e=>e.clientX/per(),say:u=>view.pic==="debt"?Math.round(u)+" months":"age "+Math.round(u),keys:[1,5],near:.3,ms:()=>2600*(view.end-view.u)/(view.end-view.start),
  stops:["grow","race","race2","debt","wrap"],did:()=>did(),ink:"#17272C",fresh:{pic:"none",u:20},opened:name=>{$("#ex").hidden=!["grow","race","race2"].includes(name);closeNote();}});
const {$,c,view,text,box,ready,say,show,buttons,dial,still}=K, t0=Date.now();
/* ---------- what the student has done ---------- */
const fresh=()=>({guess:null,race:{40:{first:null,tries:0,done:null},30:{first:null,tries:0,done:null}},firstMonths:null,payTries:0,pay:null,months:null});
let st=fresh();
/* ---------- geometry: the field is whatever the caption and the dock leave free ---------- */
let W=0,H=0,top=0,bot=0,mid=0,X0=0,X1=0,small=false,fit=0,T=1;
function measure(){
  const s=K.size(); ({W,H,small,T}=K);
  $("#say").style.maxWidth=s.width>760?Math.min(SimShell.present?1300:1000,s.width-64-Math.max(150,$("#acts").offsetWidth))+"px":"";
  const cap=$("#say").getBoundingClientRect(), d=$("#dock").getBoundingClientRect(), a=$("#acts").getBoundingClientRect();
  $("#ex").style.bottom=d.height&&s.width>760?"24px":"";
  const x=$("#ex").getBoundingClientRect(); $("#note").style.bottom=x.height?s.bottom-Math.min(x.top,d.height?d.top:x.top)+10+"px":"";   // the explanation opens above the button and the dial
  K.canvas();
  top=(cap.height?cap.bottom-s.top:0)+10; bot=(d.height?d.top-s.top:small?(a.height?a.top-s.top:H-60):H-(["one"].includes(view.pic)?64:0))-10;
  mid=(top+bot)/2; X0=small?34:Math.round(W*.07); X1=small?W-96:Math.round(W*(W<1150?.75:T>1?.77:.80)); fit=Math.max(60,bot-top-(small?92:84*T));
}
const X=age=>X0+(age-20)/40*(X1-X0), MX=m=>X0+m/72*(X1-X0+(small?30:0));
const scaleOne=()=>Math.min(fit*.92/9000,(small?92:200)/S.at60), scaleTwo=()=>Math.min(fit*(small?.31:.40),small?84:1e4)/S.late(12), scaleDebt=()=>Math.min(fit*.62,small?84:150)/S.OWE;
/* ---------- drawing helpers ---------- */
const INK="#17272C",SOFT="#2F4552",OR="#CF4616",ORD="#B23A0F";
const line=(x,y,x2,y2,color,w,dash)=>{c.save();c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=w;c.setLineDash(dash||[]);c.stroke();c.restore();};
function ages(list){const y=bot-10*T; list.forEach(a=>text(a===20?(small?"20":"age 20"):String(a),X(a),y,small?15:17,{c:SOFT}));}

/* ---------- the pictures ----------
   Every picture is the same thing: a snowball, the trail behind it, and where it's headed. view.u is where it is now. */
const lane=(amount,from,to,k,y)=>{const p=[];for(let a=from;a<=to+1e-9;a+=.25)p.push([X(a),S.grow(amount,from,a)*k]);const v=S.grow(amount,from,to);p.push([X(to),v*k]);Field.trail(c,p,y);Field.ball(c,X(to),y,v*k*1.04,X(to)-X(from));return v;};
const ahead=(x1,x2,y)=>{if(x2-x1>30)line(x1,y,x2,y,"#54789A",3,[3,11]);};
const flag=(x,label,y0,y1)=>{line(x,y0,x,y1,"#54789A",3,[10,9]);const w=small?78:96*T;box(x-w/2,y0-6,w,small?30:34*T,9,"#24525E");text(label,x,y0-6+(small?16:18*T),small?15:18,{disp:1,c:"#fff"});};
// the running total rides above the ball the whole way
function price(x,y,d,a,b){const w=small?96:128*T,h=small?44:52*T,by=y-Math.max(d/2,30)-h/2-12;x=Math.max(w/2+6,Math.min(x,W-w/2-6));box(x-w/2,by-h/2,w,h,10,INK);text(a,x,by-7*T,small?18:23,{disp:1,c:"#fff"});text(b,x,by+(small?13:16*T),small?13:14.5,{c:"#E3EDF3"});}
const P={
  cover(){// On a phone the ball and its tag sit below the words, however many lines those take.
    const under=small?$("#cover").offsetTop+$("#cover").offsetHeight+10:0,size=small?Math.max(40,Math.min(H*.2,(H-under-64)/1.04)):Math.min(H*.38,210),y=small?Math.max(H*.80,under+56+size*.52):H*.60,k=size/S.at60,l=small?26:W*.47,r=small?W*.72:W*.86,f=view.f==null?1:view.f,x=l+f*(r-l),p=[];
    for(let q=0;q<=f+1e-9;q+=.01)p.push([l+q*(r-l),S.grow(S.SCOOP,20,20+q*40)*k]);Field.trail(c,p,y);const d=S.grow(S.SCOOP,20,20+f*40)*k*1.04;Field.ball(c,x,y,d,x-l);if(!small||f>.0){price(x,y,d,money(S.grow(S.SCOOP,20,20+f*40)),"age "+Math.round(20+f*40));}},
  one(){const k=scaleOne(),to=view.to;if(view.u<to)flag(X(to),"age "+to,top+4,bot-26*T);ahead(X(view.u)+20,X(to)-8,mid);
    const v=lane(S.SCOOP,20,view.u,k,mid);if(view.ring){c.save();c.beginPath();c.arc(X(60),mid,view.ring*k*.52,0,7);c.strokeStyle=OR;c.lineWidth=3.5;c.setLineDash([9,7]);c.stroke();c.restore();if(view.u<60||true)text("your guess",X(60),mid+Math.max(view.ring,view.u>=60?v:0)*k*.52+18*T,small?14:16,{c:ORD,halo:"#E8EFF5"});}
    price(X(view.u),mid,v*k,money(v),"age "+Math.round(view.u));if(view.split&&!small){text("20 years: + "+money(S.at40-S.SCOOP),X(30),mid-S.at40*k/2-30*T,18,{halo:"#E8EFF5"});text("next 20: + "+money(S.at60-S.at40),X(48),mid+S.at60*k/2+16*T,18,{halo:"#E8EFF5"});}
    ages([20,40,60]);grabAt(X(view.u),mid,v*k);},
  inside(){const w=Math.min(900*T,W-(small?28:200)),x=(W-w)/2,h=small?96:Math.min(140,fit*.5),y=mid-h/2-8,q=v=>v/S.at60*w,px=small?13:18;
    box(x-6,y-6,w+12,h+12,14,"rgba(84,120,154,.3)");const parts=[[S.SCOOP,INK,"#fff",["you","saved"]],[S.simple,"#8DBBC8",INK,["growth on","your $600"]],[S.onGrowth,"#357889","#fff",["growth on","earlier growth"]]];let at=x;
    parts.forEach(([v,fill,ink,t],i)=>{const pw=q(v);c.fillStyle=fill;c.fillRect(at,y,pw,h);const m=at+pw/2;if(!(small&&!i)){text(t[0],m,y+h/2-px*T*.62,px,{c:ink});text(t[1],m,y+h/2+px*T*.62,px,{c:ink});}else text("$600 saved",x,y-20,15,{a:"left"});if(!(small&&!i))text(money(v),m,y+h+30*T,small?19:26,{disp:1});at+=pw;});},
  race(){const k=scaleTwo(),y1=top+fit*.24+(small?34:30*T),y2=top+fit*.76+(small?40:38*T),f=view.from,dv=S.early*k;
    lane(1800,20,60,k,y1);const w=small?92:124*T,bh=small?36:40*T,tx=small?X(60):X(60)+dv*.52+w/2+16;box(tx-w/2,small?y1-dv/2-44:y1-bh/2,w,bh,10,INK);text(money(S.early),tx,small?y1-dv/2-25:y1+1,small?17:22,{disp:1,c:"#fff"});
    text("Sam: $1,800 at 20",X(20),y1-dv*.2-(small?18:22*T),small?14:18,{a:"left",halo:"#E8EFF5"});if(view.u<60)flag(X(60),"age 60",y2-(small?56:46*T),bot-26*T);ahead(X(view.u)+20,X(60)-8,y2);
    const v=lane(view.amount,f,view.u,k,y2);text("You: "+money(view.amount)+" at "+f,X(f)-(small?0:Math.max(36,Math.max(58,view.amount*k+18)/2+10)),y2+(small?44:0),small?14:18,{a:small?"center":"right",halo:"#E8EFF5"});
    if(view.u>=60&&!small){const x2=X(60)+v*k*.52+w/2+16;box(x2-w/2,y2-bh/2,w,bh,10,INK);text(money(v),x2,y2+1,22,{disp:1,c:"#fff"});}else if(view.u>f)price(X(view.u),y2,v*k,money(v),"age "+Math.round(view.u));ages([20,40,60]);grabAt(X(view.u),y2,v*k);},
  debt(){const k=scaleDebt(),y=mid+(small?24:22*T),d=view.card,m=view.u,i=Math.min(Math.floor(m),d.months),v=d.owed[i]+((d.owed[i+1]||0)-d.owed[i])*(m-i),p=[],x0=X0+S.OWE*k*.3,x=x0+(MX(m)-X0);
    if(view.goal)flag(x0+MX(24)-X0,"2 years",top+4,bot-26*T);ahead(x+v*k/2+16,x0+MX(72)-X0,y);for(let j=0;j<=i;j++)p.push([x0+MX(j)-X0,Math.max(d.owed[j]*k,.6)]);if(m>i)p.push([x,Math.max(v*k,.6)]);Field.trail(c,p,y);
    if(v>.5)Field.ball(c,x,y,v*k*1.04,x-x0);const paid=Math.min(Math.round(m)*view.pay,S.OWE+d.extra);
    price(x,y,v*k,v>.5?money(v):"Gone!",v>.5?"still owed":d.months+" months");if(m>0)text("paid so far: "+money(paid),Math.max(x,small?90:110),y+Math.max(v*k/2,30)+24*T,small?15:18,{halo:"#E8EFF5"});
    [0,12,24,36,48,60,72].forEach(q=>{if(small&&q%24)return;text(q?(q/12)+(small?" yr":q===12?" year":" years"):"today",x0+MX(q)-X0,bot-10*T,small?14:17,{c:SOFT});});grabAt(x,y,v*k);},
  none(){}
};
const grabAt=(x,y,d)=>K.grab(x,y,Math.max(58,d+18));
function draw(){measure();c.clearRect(0,0,W,H);Field.snow(c,W,H);if(!view.live)$("#grab").hidden=true;(P[view.pic]||P.none)();}
const per=()=>view.pic==="debt"?(MX(1)-MX(0)):(X(21)-X(20));
const amounts=d=>dial({fmt:money,...d});
const picks=(list,fn)=>{const mx=Math.max(...list),h=small?62:92;K.picks(list.map(v=>[v,`<i style="width:${v/mx*h}px;height:${v/mx*h}px"></i><b>${money(v)}</b>`]),fn);};
function closeNote(){$("#note").hidden=true;$("#ex").setAttribute("aria-expanded","false");}
$("#ex").addEventListener("click",()=>{const o=$("#note").hidden;$("#note").hidden=!o;$("#ex").setAttribute("aria-expanded",String(o));});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#note").hidden){closeNote();$("#ex").focus();}});
// The numbers the last screen shows, as they are saved: what a student who comes back needs.
const did=()=>{const o={};if(st.guess!=null)o.guess=st.guess;if(st.race[40].first!=null)o.at40=st.race[40].first;if(st.race[30].first!=null)o.at30=st.race[30].first;return o;};
/* ---------- the stops ---------- */
const go={
  cover(){show("cover",{pic:"cover"});draw();if(still())return;// One roll, then it rests: nothing moves by itself for more than a few seconds.
    K.roll(3600,t=>{view.f=t;draw();});},
  grow(){show("grow",{pic:"one",to:40});say("This snowball is <b>$600</b> you saved at 20. It grows 6% every year.","Drag the snowball to age 40.");ready(20,40,half);
    function half(){ev("sim_run",{item:"grow-curve",try:1});say(`In 20 years, $600 became <b>${money(S.at40)}</b>. Now give it 20 more.`,"How big will it be at 60? Tap one.");view.to=60;draw();picks([3200,6200,9000],v=>{st.guess=v;ev("sim_predict",{item:"grow-curve",prediction:v,match:v===6200?1:0,try:1});view.ring=v;dial(null);say(`You said about <b>${money(v)}</b>.`,"Drag it to 60 and see.");ready(40,60,full);});draw();}
    function full(){view.split=true;say(`${st.guess===6200?"Good eye. ":""}<b>${money(S.at60)}.</b> The first 20 years added ${money(S.at40-S.SCOOP)}. The next 20 added ${money(S.at60-S.at40)}.`);buttons([["Why so much more?",why]]);draw();}
    function why(){$("#ex").hidden=true;view.pic="inside";say("Each year it grows on <b>everything already there</b>, not just your $600. That’s <b>compound growth</b>.");buttons([["Next: race Sam",()=>go.race(40)]]);draw();}},
  race(from){const R=st.race[from],need=S.early/S.grow(1,from,60),target=Math.ceil(need/100)*100,late=from===40;show(late?"race":"race2",{pic:"race",from,amount:1800,u:from});
    if(late){say("Sam saved $1,800 at 20. You save the same $1,800, but at <b>40</b>.","Drag yours to 60. See who has more.");ready(40,60,()=>{ev("sim_run",{item:"early-or-more",try:0,setting:1800});ask(`Sam wins, <b>${money(S.early)}</b> to ${money(S.grow(1800,40,60))}. Same savings, but Sam’s had 20 more years.`,"How much would you need at 40 to tie? Set it below.");});}
    else ask("One more race. Same Sam, but now you start at <b>30</b>.","How much would you need to tie? Set it below.");
    function ask(a,b){view.live=false;amounts({label:"You save",value:1800,min:600,max:late?7200:4500,step:100,change:again});say(a,b);}
    // the ball wakes up once an amount is set, so there's only ever one thing to do
    function again(v){view.amount=v;$("#line").innerHTML=`Will <b>${money(v)}</b> at ${from} tie Sam?`;$("#todo").textContent="Drag it to 60 and see.";$("#todo").hidden=false;buttons(R.tries>1?[["Show me",reveal,1]]:[]);ready(from,60,end);}
    function end(){const a=view.amount,v=S.grow(a,from,60),hit=a>=need&&a<need+400;R.tries++;if(R.first==null){R.first=a;ev("sim_predict",{item:late?"early-or-more":"early-or-more-30",prediction:a,match:hit?1:0,try:1});}else ev("sim_retry_result",{item:late?"early-or-more":"early-or-more-30",try:R.tries,toward_goal:hit?1:0});
      if(hit)return won();say(v<S.early?`You got to <b>${money(v)}</b>. Sam is still ahead by ${money(Math.round(S.early)-Math.round(v))}.`:`You got to <b>${money(v)}</b>. That beats Sam with a lot left over.`,v<S.early?"Save more and try again.":"Try to tie Sam with less.");buttons(R.tries>1?[["Show me",reveal,1]]:[]);draw();}
    function reveal(){R.shown=true;view.live=false;$("#auto").hidden=true;view.amount=target;view.u=60;won();}
    function won(){$("#ex").hidden=true;R.done=view.amount;dial(null);say(late?`It takes about <b>${money(target)}</b> at 40 to tie Sam’s $1,800. Sam’s money had 20 more years to grow.`:`It takes about <b>${money(target)}</b> at 30. That’s nearly double what Sam saved, for starting 10 years later.`);buttons([late?["Next: start at 30",()=>go.race(30)]:["Next: a debt",go.debt]]);draw();}},
  debt(){const d=S.card(S.PAY);show("debt",{pic:"debt",card:d,pay:S.PAY,u:0});say("This one is money you <b>owe</b>: $3,000 on a credit card that charges 22% a year. You pay $85 a month.","Drag it until the debt is gone.");ready(0,d.months,gone);
    function gone(){say(`That took <b>${d.months} months</b>. You paid ${money(S.OWE+d.extra)} for the $3,000 you borrowed.`);buttons([["Pay it off faster",faster]]);draw();}
    function faster(){buttons([]);Object.assign(view,{goal:true,card:d,pay:S.PAY,u:0});say("Same debt. This time you pick the payment.","Get it gone in 2 years. Set your payment below.");amounts({label:"You pay each month",value:S.PAY,min:S.PAY,max:300,step:5,change:set});draw();}
    function set(p){view.pay=p;view.card=S.card(p);$("#line").innerHTML=`Will <b>${money(p)}</b> a month do it in 2 years?`;$("#todo").textContent="Drag it until the debt is gone.";ready(0,view.card.months,tried);}
    function tried(){const n=view.card.months,ok=n<=S.LIMIT;st.payTries++;if(st.payTries===1){st.firstMonths=n;st.firstPay=view.pay;}ev(st.payTries===1?"sim_check":"sim_retry_result",{item:"debt-payment",match:ok?1:0,pick:view.pay,try:st.payTries});
      if(!ok)say(`At <b>${money(view.pay)}</b> a month it took ${n} months. That’s more than 2 years.`,"Pay more and try again.");else{st.pay=view.pay;st.months=n;dial(null);say(`Gone in <b>${n} months</b> at ${money(view.pay)} a month. You paid ${money(d.extra-view.card.extra)} less than you did at $85.`);buttons([["Finish",go.wrap]]);}draw();}},
  wrap(){show("wrap",{});ev("sim_finish",{rounds:5,minutes:Math.max(1,Math.round((Date.now()-t0)/60000))});SimShell.finish();
    const r=st.race;K.rows([["How big $600 gets from 20 to 60",money(st.guess),money(S.at60)],["What it takes to tie Sam from 40",money(r[40].first),"about $5,800"],["What it takes to tie Sam from 30",money(r[30].first),"about $3,300"],["A payment that ends the debt in 2 years",`${money(st.firstPay)}: ${st.firstMonths} months`,`${money(st.pay)}: ${st.months} months`]]);}
};
// Start opens the part they were in last time, with what they did before it.
$("#start").addEventListener("click",()=>{const was=SimShell.begin();ev("sim_start",{mode:"solo"});if(!was)return go.grow();
  st.guess=was.did.guess;st.race[40].first=was.did.at40==null?null:was.did.at40;st.race[30].first=was.did.at30==null?null:was.did.at30;[go.grow,()=>go.race(40),()=>go.race(30),go.debt][was.part-1]();});$("#again").addEventListener("click",()=>{st=fresh();go.grow();});
const sized=new ResizeObserver(()=>draw());sized.observe($("#stage"));sized.observe($("#cover"));
window.__snow={go,get st(){return st;},view,get busy(){return K.busy;},words:K.words,tags:K.tags};
SimShell.onPresent=draw;
if(window.AGFonts)AGFonts.ready(draw);
Field.ready.then(()=>{if(!view.pic)go.cover();document.documentElement.dataset.ready="1";});
document.fonts.ready.then(()=>{if(view.pic)draw();});   // words drawn before the site's font came in
})();
