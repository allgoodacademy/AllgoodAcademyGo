/* Reasons for the Seasons v2.0: one Earth to drag, one dial, one job on each screen. Every number comes from SUN (model.js). */
(function(){
"use strict";
const S=window.SUN,G0=window.Globe,t0=Date.now();
// The controls, the words on the canvas, saving and sending are /js/sim-kit.js. Here the thing to drag is Earth, and view.u is the day.
const K=SimPlay({draw:()=>draw(),at:e=>dayUnder(e),say:u=>{const D=S.date(u);return D.month+" "+D.d;},keys:[5,30],near:2.5,slack:1,leap:90,ms:()=>3600*(view.end-view.u)/183,
  stops:["trade","closest","tilt","cities","wrap"],did:()=>st.closest?{closest:st.closest}:{},ink:"#fff",fresh:{pic:"main",u:S.JUNE,tilt:S.TILT,cities:["chicago","sydney"]}});
const {$,cv,c,view,text,box,panel,ready,say,show,buttons}=K;
const fresh=()=>({closest:null,sing:null,buenos:null});let st=fresh();
/* ---------- geometry: the orbit on the left, two city windows on the right (under it on a phone) ---------- */
let W=0,H=0,T=1,dpr=1,small=false,cx=0,cy=0,RX=0,RY=0,re=0,low=0,win=[];
function measure(){const s=K.size();({W,H,T,small}=K);dpr=K.canvas();const lw=small?W:W*.62;$("#stage").style.setProperty("--mid",lw/2+"px");$("#stage").style.setProperty("--left",lw+"px");
  $("#say").style.maxWidth=small?"":W-64-Math.max(150,$("#acts").offsetWidth)+"px";const a=$("#say").getBoundingClientRect(),b=$("#acts").getBoundingClientRect(),d=$("#dock").getBoundingClientRect();
  let top=(a.height?a.bottom-s.top:0)+12;const wt=Math.max(top,small?0:86);
  if(small){const h=Math.min(200,H*.27),w=(W-28)/2;win=[[10,top,w,h],[18+w,top,w,h]];top+=h+8;}else{const x=lw+6,w=W-x-24,h=(H-wt-24-14)/2;win=[[x,wt,w,h],[x,wt+h+14,w,h]];}win=win.map(q=>q.map(Math.round));
  let bot=d.height?d.top-s.top:small?(b.height?b.top-s.top:H-62):H-(T>1?64*T:74);if(view.pic==="cover"){bot=H-20;if(small)top=H*.52;}
  // Over the orbit there is room for Earth's date, and for its miles when they show, even at the far side.
  const date=(view.miles?47:33)*T,room=bot-top-(small?46:date+14*T);re=Math.max(small?26:34,Math.min(small?44:74*T,room*(small?.215:.2)));const head=small?0:date+re*.45;RY=Math.max(20,Math.min((room-2*re-(small?0:re*.45))/2-(small?4:8),(small?W*.36:lw*.36)*G0.se*1.25));RX=small?W/2-re-22:Math.min(lw/2-re-46*T,RY/G0.se*1.15);cx=lw/2;cy=small?(top+bot)/2+(d.height?0:-6):top+head+re+RY;low=bot;if(view.pic==="cover"&&!small){const l=$("#cover").getBoundingClientRect().right-s.left+16+re,r=W-re-24;RX=Math.min(RX,(r-l)/2);RY=Math.min(RY,RX*G0.se);cx=Math.max(W*.68,l+RX);cx=Math.min(cx,r-RX);cy=H*.5;}}
const place=day=>{const l=S.orbit(day).lam;return{x:cx-RX*Math.sin(l),y:cy-RY*Math.cos(l),lam:l};};
/* ---------- drawing ---------- */
const INK="#17272C",OR="#CF4616",ORL="#F2915F",CH="#FFC46B",SY="#9BE0D2";
const stars=Array.from({length:130},(_,i)=>[(i*.61803)%1,(i*.7548+.13)%1,(i%5)*.22+.5]);
function tag(x,y,a,b,fill,ink){c.font=K.font(small?15:19,1);let w=Math.max(small?64:90*T,c.measureText(a).width+(small?18:28*T));if(b){c.font=K.font(small?12:14.5);w=Math.max(w,c.measureText(b).width+(small?16:26*T));}const h=b?(small?42:50*T):(small?28:34*T);y=Math.min(y,low-h/2-2);x=Math.max(w/2+6,Math.min(x,(small?W:W*.62)-w/2-2));box(x-w/2,y-h/2,w,h,10,fill||"#fff");text(a,x,y-(b?8*T:0)+1,small?15:19,{disp:1,c:ink||INK});if(b)text(b,x,y+(small?12:14*T),small?12:14.5,{c:ink||"#2F4552"});}
// The night never changes, so it is drawn once for each size of screen, and then copied.
const night=document.createElement("canvas");
function space(){if(night.width!==cv.width||night.height!==cv.height||night.W!==W){night.width=cv.width;night.height=cv.height;night.W=W;const n=night.getContext("2d",{alpha:false});n.scale(dpr,dpr);n.fillStyle="#0E1B2C";n.fillRect(0,0,W,H);n.fillStyle="#DCE8F5";stars.forEach(s=>{n.globalAlpha=s[2]*.55;n.beginPath();n.arc(s[0]*W,s[1]*H,s[2],0,7);n.fill();});}c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(night,0,0);c.restore();}
// Earth is drawn quickly while it turns, and sharp a moment after it stops.
let seen="",rest=0;
function moving(){const now=view.u+"|"+view.tilt+"|"+(view.f||0),is=seen!==""&&now!==seen&&document.documentElement.dataset.ready==="1";if(now!==seen){seen=now;clearTimeout(rest);if(is)rest=setTimeout(draw,120);}else clearTimeout(rest);return is;}
function sunAt(x,y,r){const g=c.createRadialGradient(x,y,r*.5,x,y,r*2.8);g.addColorStop(0,"rgba(255,206,92,.75)");g.addColorStop(1,"rgba(255,206,92,0)");c.fillStyle=g;c.beginPath();c.arc(x,y,r*2.8,0,7);c.fill();const b=c.createRadialGradient(x-r*.2,y-r*.2,r*.1,x,y,r);b.addColorStop(0,"#FFF6D2");b.addColorStop(1,"#FFC63D");c.fillStyle=b;c.beginPath();c.arc(x,y,r,0,7);c.fill();}
function earth(day,tilt,ghost){const p=place(day);G0.axis(c,p.x,p.y,re,tilt,ghost?"rgba(255,120,80,.6)":"#FF7850",small?3:4);G0.draw(c,p.x,p.y,re,tilt,p.lam,dpr,ghost?.5:0,!ghost&&moving());if(!ghost)view.cities.forEach((k,i)=>G0.ring(c,p.x,p.y,re,tilt,p.lam,S.CITIES[k].lat,i?SY:CH,small?3:4));return p;}
function orbitLine(){c.save();c.strokeStyle="rgba(190,212,236,.5)";c.lineWidth=2;c.beginPath();c.ellipse(cx,cy,RX,RY,0,0,7);c.stroke();if(view.live){c.strokeStyle=ORL;c.lineWidth=4;c.setLineDash([3,11]);c.lineCap="round";c.beginPath();for(let d=view.u;d<=view.end;d+=2){const p=place(d);c[d===view.u?"moveTo":"lineTo"](p.x,p.y);}c.stroke();}c.restore();}
/* One city, looking toward its noon Sun. The Sun's height and the hours of daylight are the model's; the shadow follows from the height. */
function city(k,i,day,tilt){const[x,y,w,h]=win[i],C=S.CITIES[k],s=S.sky(C.lat,day,tilt),up=s.high/90,g=y+h-(small?56:70*T),a=s.high*Math.PI/180,dir=small?-1:1,px=x+w*(small?.74:.4);
  // A square clip and round fills: a round clip is slow on a computer with no graphics chip.
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();const round=(y,h,...r)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fill();},sky=c.createLinearGradient(0,y,0,g);const mix=(p,q)=>"rgb("+p.map((v,j)=>Math.round(v+(q[j]-v)*Math.min(1,up*1.15)))+")";sky.addColorStop(0,mix([126,158,196],[58,142,214]));sky.addColorStop(1,mix([240,214,182],[188,224,246]));c.fillStyle=sky;round(y,g-y+1,14,14,0,0);
  const rr=Math.min(w*.56,(g-y)*(small?.78:.84)),sx=px+dir*Math.cos(a)*rr*1.15,sy=g-Math.sin(a)*rr;c.strokeStyle="rgba(255,255,255,.7)";c.lineWidth=2;c.setLineDash([2,7]);c.beginPath();for(let q=0;q<=90;q+=3)c[q?"lineTo":"moveTo"](px+dir*Math.cos(q*Math.PI/180)*rr*1.15,g-Math.sin(q*Math.PI/180)*rr);c.stroke();c.setLineDash([]);
  sunAt(sx,sy,small?9:14);c.fillStyle=mix([150,160,140],[126,172,98]);c.fillRect(x,g,w,(small?10:12*T));
  const ph=(g-y)*(small?.3:.3),sl=dir*Math.min(ph/Math.tan(Math.max(a,.09)),small?x+w-px:px-x+4);c.fillStyle="rgba(20,34,40,.5)";c.beginPath();c.moveTo(px+3,g);c.lineTo(px-3,g);c.lineTo(px-sl,g+7);c.lineTo(px-sl+dir*7,g+8);c.fill();c.fillStyle="#4A3A30";c.fillRect(px-2.5,g-ph,5,ph+3);c.fillStyle=i?"#2E8F80":OR;c.beginPath();c.moveTo(px+2,g-ph);c.lineTo(px+(small?16:24),g-ph+(small?5:8));c.lineTo(px+2,g-ph+(small?11:16));c.fill();
  // daylight out of 24 hours
  const by=y+h-(small?16:20*T),bx=x+(small?8:16),bw=w-(small?16:32),bh=small?9:13*T;c.fillStyle="rgba(255,255,255,.94)";round(g+(small?9:11*T),y+h-g-(small?9:11*T),0,0,14,14);panel(bx,by-bh/2,bw,bh,bh/2,"#22344A");const lw=bw*s.hours/24;panel(bx+(bw-lw)/2,by-bh/2,lw,bh,bh/2,"#FFC63D");
  text((small?"":"Daylight: ")+S.hm(s.hours)+(small?" light":""),bx,by-(small?16:21*T),small?14:18,{a:"left",c:INK});c.font=K.font(18);const wide=c.measureText("Daylight: 22 h 22 min").width;c.font=K.font(14);if(!small&&wide+c.measureText("midnight to midnight").width+14<bw)text("midnight to midnight",bx+bw,by-21*T,14,{a:"right",c:"#4C5B61"});
  c.restore();panel(x,y,w,h,14,null,i?SY:CH);c.font=K.font(small?15:20,1);const tw=c.measureText(C.name).width;box(x+8,y+8,tw+18,small?26:32*T,8,i?SY:CH);text(C.name,x+17,y+(small?22:8+17*T),small?15:20,{disp:1,a:"left",c:INK});
  if(!small)text("noon Sun: "+Math.round(s.high)+"° up",x+w-14,y+24*T,16,{a:"right",c:up>.55?"#fff":INK});}
const P={
  cover(){orbitLine();sunAt(cx,cy,small?20:32);const d=172+(view.f||0)*365,p=place(d);earth(d,S.TILT);tag(p.x,p.y-re*1.45-16*T,S.date(d).month);},
  main(){orbitLine();const t=view.tilt,p=place(view.u),back=p.y<cy;const go=()=>{if(view.ghost!=null){const q=earth(view.ghost,t,1);tag(q.x,q.y+re*1.45+16*T,S.date(view.ghost).month,"","rgba(255,255,255,.72)");}
      if(view.live&&view.end-view.u>25){const q=place(view.end);c.save();c.strokeStyle=ORL;c.lineWidth=3;c.setLineDash([8,7]);c.beginPath();c.arc(q.x,q.y,re,0,7);c.stroke();c.restore();tag(q.x,q.y+re+(small?22:26*T),S.date(view.end).month,"",OR,"#fff");}};
    go();if(!back)sunAt(cx,cy,small?18:30);earth(view.u,t);if(back)sunAt(cx,cy,small?18:30);
    const D=S.date(view.u);tag(p.x,p.y-re*1.45-(view.miles?20:14)*T,D.month+" "+D.d,view.miles?S.orbit(view.u).miles.toFixed(1)+" million miles":"");
    view.cities.forEach((k,i)=>city(k,i,view.u,t));grabAt(p.x,p.y,2*re);},
  // the same beam of sunlight, June noon and December noon in Chicago. The angles are the model's, so the spots are the right size.
  beam(){const t=(small?Math.max(120,cy-RY-re-H*.27):Math.max(110,$("#say").offsetTop+$("#say").offsetHeight+14)),n=2,gap=14,pw=small?W-20:(W-48-gap)/2,ph=small?(H-t-96-gap)/2:H-t-24;for(let i=0;i<n;i++){const x=small?10:24+i*(pw+gap),y=small?t+i*(ph+gap):t,s=S.sky(S.CITIES.chicago.lat,i?S.DEC:S.JUNE,S.TILT),a=s.high*Math.PI/180,g=y+ph-(small?46:78*T),bw=small?46:96*T,len=bw/Math.sin(a),mx=x+pw*(i?.36:.42),L=ph*2.4;
      c.save();c.beginPath();c.roundRect(x,y,pw,ph,14);c.clip();const k=c.createLinearGradient(0,y,0,g);k.addColorStop(0,i?"#8FA9C6":"#4E9ADB");k.addColorStop(1,i?"#EBD9BB":"#C4E3F6");c.fillStyle=k;c.fillRect(x,y,pw,ph);
      c.fillStyle="rgba(255,206,72,.62)";c.beginPath();c.moveTo(mx-len/2,g);c.lineTo(mx+len/2,g);c.lineTo(mx+len/2+Math.cos(a)*L,g-Math.sin(a)*L);c.lineTo(mx-len/2+Math.cos(a)*L,g-Math.sin(a)*L);c.fill();
      c.fillStyle=i?"#93A088":"#7FAE62";c.fillRect(x,g,pw,ph);c.fillStyle="#FFC63D";c.fillRect(mx-len/2,g,len,small?9:14*T);c.fillStyle=INK;c.fillRect(mx-len/2,g+(small?13:20*T),len,3);[-1,1].forEach(q=>c.fillRect(mx+q*len/2-1.5,g+(small?9:15*T),3,small?11:13*T));
      text(i?"more than twice as much ground":"one spot of light",Math.max(x+(small?112:140*T),mx),g+(small?32:52*T),small?14:19,{c:INK});c.restore();panel(x,y,pw,ph,14,null,CH);c.font=K.font(small?15:21,1);const name=i?"Chicago in December":"Chicago in June";box(x+8,y+8,c.measureText(name).width+18,small?26:34*T,8,CH);text(name,x+17,y+(small?22:8+18*T),small?15:21,{disp:1,a:"left",c:INK});}},
  none(){}
};
const grabAt=(x,y,d)=>{$("#grab").classList.toggle("flip",x>cx);K.grab(x,y,d+22);};
function draw(){measure();space();if(!view.live)$("#grab").hidden=true;(P[view.pic]||P.none)();}
// Earth is dragged only forward in time, because that's the way it goes.
const dayUnder=e=>{const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let d=S.dayAt(Math.atan2(-(x-cx)/RX,-(y-cy)/RY));while(d<view.u-182.6)d+=365.25;while(d>view.u+182.6)d-=365.25;return d;};
/* ---------- parts of the screen ---------- */
const deg=v=>(v%1?v.toFixed(1):v)+"°";
const dial=d=>K.dial(d&&{label:"Earth’s tilt",less:"Less tilt",more:"More tilt",min:0,max:45,step:.1,by:1,fmt:deg,...d,change:v=>{d.change(v);draw();}});
const picks=(list,fn)=>{K.picks(list,fn,"words");draw();};
const hours=(k,d,t)=>S.sky(S.CITIES[k].lat,d,t==null?S.TILT:t).hours,about=h=>Math.round(h),singapore=about((hours("singapore",S.JUNE)-hours("singapore",S.DEC))*60);
/* ---------- the stops ---------- */
const LAB={july:"In July",jan:"In January",same:"The same all year",long:"Long days, high Sun",short:"Short days, low Sun",twelve:"12 hours of each",hours6:"About 6 hours",mins:"A few minutes",flip:"About 4 hours"};
const go={
  cover(){show("cover",{pic:"cover"});draw();// One year, then it rests: nothing moves by itself for more than a few seconds.
    K.roll(4800,f=>{view.f=f;draw();});},
  trade(){show("trade");say(`It’s June. Chicago gets about ${about(hours("chicago",172))} hours of daylight. Sydney gets about ${about(hours("sydney",172))}.`,"Drag Earth around to December. Watch both cities.");ready(S.JUNE,S.DEC,()=>{ev("sim_run",{item:"trade",try:1});say(`It flipped. Now Chicago gets about <b>${about(hours("chicago",355))} hours</b> and Sydney gets about <b>${about(hours("sydney",355))}</b>. It’s winter in Chicago and summer in Sydney.`);buttons([["But why?",go.closest]]);draw();});},
  closest(){show("closest",{u:S.DEC});say("Maybe it’s about distance. Earth’s path isn’t a perfect circle, so sometimes it’s a little closer to the Sun.","When is Earth closest? Tap your guess.");picks([["july",LAB.july],["jan",LAB.jan],["same",LAB.same]],id=>{st.closest=id;ev("sim_predict",{item:"closest",prediction:id,match:id==="jan"?1:0,try:1});dial(null);view.miles=true;say(`Your guess: <b>${LAB[id].toLowerCase().replace("january","January").replace("july","July")}</b>.`,"Drag Earth to July. Watch the miles.");ready(S.DEC,365+185,()=>{view.miles=true;
      say(`${st.closest==="jan"?"Good call. ":""}Earth was closest in <b>early January</b>: ${S.CLOSEST.toFixed(1)} million miles. That’s Chicago’s <b>winter</b>. So it can’t be the distance.`);buttons([["So what is it?",go.tilt]]);draw();});});},
  tilt(){show("tilt",{u:S.DEC,ghost:S.JUNE});say("Look at the orange line through Earth. It leans the <b>same way</b> all year. In June it tips Chicago toward the Sun. In December, away.","What if Earth didn’t lean? Set the tilt to 0.");dial({value:S.TILT,change:v=>{view.tilt=v;if(v<=.05){dial(null);view.ghost=null;ev("sim_run",{item:"tilt",try:1,setting:0});say(`No lean. Both cities get about ${about(hours("chicago",355,0))} hours.`,"Drag Earth to June. See if the seasons come back.");ready(S.DEC,365+S.JUNE,flat);}}});draw();
    function flat(){say(`Nothing changed. <b>No tilt, no seasons.</b> Both cities still get about ${about(hours("chicago",172,0))} hours.`);buttons([["Bring the tilt back",strong]]);draw();}
    function strong(){buttons([]);view.tilt=S.TILT;view.u=S.JUNE;say(`Real tilt again: ${S.TILT}°. In June, Chicago gets about ${about(hours("chicago",172))} hours of daylight.`,`Give Chicago ${S.GOAL} hours. Change the tilt.`);dial({value:S.TILT,change:v=>{view.tilt=v;const h=hours("chicago",172,v);if(h>=S.GOAL&&h<S.GOAL+.5)buttons([[`Done: ${S.GOAL} hours`,()=>strongDone(v)]]);else buttons([]);}});draw();}
    function strongDone(v){ev("sim_run",{item:"tilt",try:2,setting:Math.round(v)});dial(null);buttons([]);say("More tilt, longer summer days. What does it do to winter?","Drag Earth to December to find out.");view.tilt=v;ready(S.JUNE,S.DEC,()=>{say(`Chicago’s December days drop to about <b>${about(hours("chicago",355,v))} hours</b>. More tilt makes summer <b>and</b> winter stronger. The tilt is the reason for the seasons.`);buttons([["Why does a high Sun matter?",beam]]);draw();});}
    function beam(){view.pic="beam";view.live=false;say("A high Sun shines nearly straight down, so its light lands in a small spot. A low Sun spreads the <b>same light</b> over more ground, so each spot gets less.");buttons([["Try new cities",go.cities]]);draw();}},
  cities(){show("cities",{cities:["chicago","singapore"]});say("Now <b>Singapore</b>. It’s almost on the equator.","How much will its day change from June to December? Tap your guess.");picks([["hours6",LAB.hours6],["flip",LAB.flip],["mins",LAB.mins]],id=>{st.sing=id;ev("sim_check",{item:"singapore",match:id==="mins"?1:0,pick:id});dial(null);say(`Your guess: <b>${LAB[id].toLowerCase()}</b>.`,"Drag Earth to December to check.");ready(S.JUNE,S.DEC,()=>{say(`${id==="mins"?"Yes. ":""}It changed by about <b>${singapore} minutes</b>. Near the equator, the tilt hardly changes the day at all.`);buttons([["Last city",last]]);draw();});});
    function last(){show("cities",{cities:["chicago","buenos"],u:S.DEC});say("Last one: <b>Buenos Aires</b>, in Argentina. It’s south of the equator, like Sydney. It’s December.","What will it be like there in July? Tap your guess.");picks([["long",LAB.long],["short",LAB.short],["twelve",LAB.twelve]],id=>{st.buenos=id;ev("sim_check",{item:"buenos-aires",match:id==="short"?1:0,pick:id,paired_item:"closest",first_try_match:st.closest==="jan"?1:0});dial(null);say(`Your guess: <b>${LAB[id].toLowerCase().replace("sun","Sun")}</b>.`,"Drag Earth to July to check.");ready(S.DEC,365+185,()=>{say(`${id==="short"?"Yes. ":""}In July, Buenos Aires leans <b>away</b> from the Sun: short days, low Sun, winter. Chicago gets summer.`);buttons([["Finish",go.wrap]]);draw();});});}},
  wrap(){show("wrap",{pic:"none"});ev("sim_finish",{rounds:5,minutes:Math.max(1,Math.round((Date.now()-t0)/60000))});SimShell.finish();
    K.rows([["When Earth is closest to the Sun",LAB[st.closest],"Early January"],["How much Singapore’s day changes",LAB[st.sing],`About ${singapore} minutes`],["Buenos Aires in July",LAB[st.buenos],"Short days, low Sun"]]);}
};
// Start opens the part they were in last time, with what they did before it.
$("#start").addEventListener("click",()=>{const was=SimShell.begin();ev("sim_start",{mode:"solo"});if(!was)return go.trade();st.closest=was.did.closest||null;[go.trade,go.closest,go.tilt,go.cities][was.part-1]();});$("#again").addEventListener("click",()=>{st=fresh();go.trade();});
const sized=new ResizeObserver(()=>draw());sized.observe($("#stage"));sized.observe($("#cover"));
window.__sun={go,view,words:K.words,tags:K.tags,get busy(){return K.busy;},get st(){return st;},geo(){const s=$("#stage").getBoundingClientRect();return{cx,cy,RX,RY,re,win,l:s.left,t:s.top,a0:S.orbit(view.u).lam,a1:S.orbit(view.end).lam+.05};}};
SimShell.onPresent=draw;
if(window.AGFonts)AGFonts.ready(draw);
go.cover();document.documentElement.dataset.ready="1";
document.fonts.ready.then(draw);   // words drawn before the site's font came in
})();
