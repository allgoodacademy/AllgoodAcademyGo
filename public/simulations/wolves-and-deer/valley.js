/* The valley, drawn from three numbers. What you see is a count: one deer drawn is 25 deer, one wolf drawn is one wolf, and the young trees go from green to bare sticks.
   o: moose, r (the corners), foot (how much of the bottom has words on it: every animal stands above that, so each one can be counted). */
(function(){
"use strict";
const poly=(c,f,p)=>{c.fillStyle=f;c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fill();};
const oval=(c,f,x,y,a,b)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,a,b,0,0,7);c.fill();};
const segs=(c,f,w,p)=>{c.strokeStyle=f;c.lineWidth=w;c.lineCap="round";c.beginPath();for(let i=0;i<p.length;i+=4){c.moveTo(p[i],p[i+1]);c.lineTo(p[i+2],p[i+3]);}c.stroke();};
const SH="rgba(88,118,150,.32)",hash=(i,s)=>{const x=Math.sin(i*127.1+s*311.7)*43758.5453;return x-Math.floor(x);};
function spruce(c,x,y,s){const h=60*s,w=19*s;oval(c,SH,x+w*.6,y+2*s,w,w*.24);for(let k=0;k<3;k++){const t=y-h+h*.27*k,b=y-h*.46+h*.23*k,q=w*(.55+.22*k);poly(c,"#2C5546",[x,t,x-q,b,x+q,b]);poly(c,"#21443A",[x,t,x,b,x+q,b]);poly(c,"#F4F8FB",[x,t,x-q*.5,t+(b-t)*.52,x+q*.14,t+(b-t)*.44]);}}
function young(c,x,y,s,ok){c.save();c.translate(x,y);c.scale(s,s);if(ok){oval(c,SH,3,1,8,2);segs(c,"#6B4B2E",2,[0,0,0,-10]);oval(c,"#4E8F3E",-3.4,-11,4.8,4.8);oval(c,"#6BB04E",3.2,-12,4.8,4.8);oval(c,"#83C262",0,-17,4.8,4.8);}else{segs(c,"#8A7360",2,[0,0,0,-11, 0,-6,-5,-12, 0,-8,5,-14]);}c.restore();}
const legs=(c,f,w,y)=>segs(c,f,w,[-18,-4,-20,y,-12,-4,-10,y,12,-4,10,y,18,-4,20,y]);
function body(c,f){c.fillStyle=f;c.beginPath();c.moveTo(-24,-2);c.quadraticCurveTo(-26,-16,-10,-18);c.lineTo(14,-18);c.quadraticCurveTo(22,-18,24,-12);c.lineTo(30,-26);c.quadraticCurveTo(32,-32,38,-30);c.lineTo(44,-26);c.quadraticCurveTo(46,-22,40,-21);c.lineTo(34,-20);c.lineTo(28,-8);c.quadraticCurveTo(24,-2,16,-2);c.closePath();c.fill();}
// feet at 0,0; f is 1 facing right, -1 facing left
function deer(c,x,y,s,f,buck){oval(c,SH,x+2*s,y+s,28*s,5.5*s);c.save();c.translate(x,y);c.scale(f*s,s);
  segs(c,"#7C4E2A",3.4,[-15,-24,-18,-12,-18,-12,-16,0,-10,-24,-9,-12,-9,-12,-11,0,12,-24,11,-12,11,-12,13,0,17,-24,18,-12,18,-12,17,0]);
  c.fillStyle="#A8683A";c.beginPath();c.moveTo(-22,-30);c.quadraticCurveTo(-24,-20,-14,-20);c.quadraticCurveTo(0,-15,14,-19);c.quadraticCurveTo(22,-21,24,-29);c.lineTo(33,-42);c.lineTo(28,-49);c.quadraticCurveTo(21,-40,14,-36);c.quadraticCurveTo(-2,-34,-14,-36);c.quadraticCurveTo(-21,-36,-22,-30);c.fill();
  oval(c,"#D9B48C",0,-20,13,2.6);c.save();c.translate(34,-46);c.rotate(.42);oval(c,"#A8683A",0,0,8.5,4.6);oval(c,"#5A3A22",8,.6,2,2);c.restore();oval(c,"#22180F",33,-47.5,1.3,1.3);
  poly(c,"#8A5830",[28,-49,20,-55,25,-46]);poly(c,"#8A5830",[31,-50,28,-58,34,-50]);poly(c,"#FFFFFF",[-21,-33,-28,-30,-25,-23,-20,-26]);
  if(buck){c.strokeStyle="#5E4630";c.lineWidth=2.4;c.lineCap="round";c.beginPath();c.moveTo(30,-51);c.quadraticCurveTo(22,-62,30,-70);c.moveTo(26,-60);c.lineTo(20,-66);c.moveTo(32,-51);c.quadraticCurveTo(42,-60,40,-70);c.moveTo(38,-61);c.lineTo(45,-65);c.stroke();}c.restore();}
function moose(c,x,y,s,f){oval(c,SH,x+2*s,y+s,32*s,7*s);c.save();c.translate(x,y);c.scale(f*s,s);c.translate(0,-22);body(c,"#54402F");legs(c,"#6D5845",4.6,22);oval(c,"#54402F",10,-18,11,5.5);oval(c,"#54402F",43,-23.5,5,4.6);poly(c,"#BFA27A",[33,-31,24,-40,17,-42,19,-47,23,-44,24,-49,28,-45,30,-50,34,-44,36,-36]);c.restore();}
function wolf(c,x,y,s,f){oval(c,SH,x+2*s,y+s,30*s,6*s);c.save();c.translate(x,y);c.scale(f*s,s);c.translate(0,-20);c.fillStyle="#44525E";c.beginPath();c.moveTo(-24,-14);c.quadraticCurveTo(-40,-8,-44,4);c.quadraticCurveTo(-36,-1,-24,-6);c.closePath();c.fill();c.beginPath();c.moveTo(-26,-4);c.quadraticCurveTo(-28,-18,-12,-20);c.lineTo(16,-20);c.quadraticCurveTo(24,-20,26,-16);c.lineTo(32,-22);c.lineTo(34,-28);c.lineTo(37,-22);c.lineTo(46,-18);c.quadraticCurveTo(50,-14,44,-12);c.lineTo(34,-12);c.lineTo(26,-6);c.quadraticCurveTo(22,-2,14,-2);c.closePath();c.fill();legs(c,"#36424C",4.2,20);c.restore();}
const spread=(n,seed)=>Array.from({length:n},(_,i)=>({u:(i*.7548777+seed*.37+hash(i,seed+20)*.06)%1,v:(i*.5698403+seed*.19+hash(i,seed+30)*.08)%1,h:hash(i,seed)}));
const YT=spread(70,1),DE=spread(84,2),WO=spread(60,3);
window.Valley={deer,wolf,moose,young,draw(c,x,y,w,h,s,o){
  o=o||{};c.save();c.beginPath();c.roundRect(x,y,w,h,o.r==null?16:o.r);c.clip();const small=w<600,z=Math.min(1.25,Math.max(small?.62:.8,h/205)),hz=y+h*.33;
  const g=c.createLinearGradient(0,y,0,hz);g.addColorStop(0,"#8DB9DA");g.addColorStop(1,"#DCEBF4");c.fillStyle=g;c.fillRect(x,y,w,h);
  const hill=(f,b,a,p)=>{c.fillStyle=f;c.beginPath();c.moveTo(x,hz+4);for(let i=0;i<=40;i++){const q=i/40;c.lineTo(x+q*w,hz-b*h-a*h*(Math.sin(q*7+p)+Math.sin(q*17+p*2)*.35));}c.lineTo(x+w,hz+6);c.fill();};hill("#B9D0E0",.11,.07,1);hill("#9DBBCB",.05,.05,3.1);
  c.fillStyle="#F3F7FA";c.fillRect(x,hz,w,h);c.strokeStyle="rgba(150,178,202,.28)";c.lineWidth=2;for(let i=0;i<5;i++){c.beginPath();const yy=hz+h*(.12+.13*i);c.moveTo(x,yy);c.quadraticCurveTo(x+w*.4,yy-8-3*i,x+w,yy+6);c.stroke();}
  const n=small?13:26;for(let i=0;i<n;i++)spruce(c,x+w*(i+.5+.5*(hash(i,9)-.5))/n,hz+h*(.02+.07*hash(i,8)),z*(.62+.35*hash(i,7)));
  const items=[],y0=hz+h*(o.foot?.14:.2),y1=y+h-Math.max(h*.03,(o.foot||0)+4),yy=v=>y0+(y1-y0-4)*v,k=v=>z*(.72+.38*v),ny=small?38:70;
  YT.slice(0,ny).forEach((t,i)=>{const v=t.v;items.push({y:yy(v),f:()=>young(c,x+w*(.02+.96*t.u),yy(v),k(v)*1.05,i<s.P/100*ny)});});
  const nd=Math.min(DE.length,Math.ceil(s.D/25));for(let i=0;i<nd;i++){const t=DE[i],v=t.v;items.push({y:yy(v)+1,f:()=>(o.moose?moose:deer)(c,x+w*(.05+.9*t.u),yy(v)+2,k(v)*(small?.36:.46)*(o.moose?1.15:1),t.h>.5?1:-1,t.h>.72)});}
  const nw=Math.min(WO.length,Math.round(s.W));for(let i=0;i<nw;i++){const t=WO[i],v=.15+.85*t.v;items.push({y:yy(v)+2,f:()=>wolf(c,x+w*(.06+.88*((t.u*.55+.05+(i%3)*.3)%1)),yy(v)+4,k(v)*(small?.42:.54),t.h>.5?1:-1)});}
  items.sort((a,b)=>a.y-b.y).forEach(q=>q.f());c.restore();}};
})();


