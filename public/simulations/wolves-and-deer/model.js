/* Wolves & Deer v2: the one place every number comes from. The page and the tests both read this file.
   Cedar Hollow is the same hand-tuned valley as v1, without the surprise harsh winters. It shows a pattern. It isn't a forecast for a real place.
   P is young trees (percent of full), D is deer, W is wolves. Isle Royale's numbers are real counts, never this model. */
(function(root){
"use strict";
const DT=1/50,K={rP:.8,c:.06,hp:25,bD:.9,mD:.30,fh:30,R:25,a:18,hk:250,e:.045,mW:.33,dW:.011,seed:3,hg:.8};
const START={P:70,D:365,W:11},LOW={P:20,D:100,W:2},BOOM={P:60,D:700,W:2};
function step(s){const{P,D,W}=s,dP=K.rP*P*(1-P/100)+K.seed*(1-P/100)-K.c*D*P/(P+K.hp),f=P/(P+K.fh),near=Math.max(0,D-K.R),kill=K.a*near/(near+K.hk),dD=D*(K.bD*f-K.mD)-kill*W,births=W>=2?K.e*kill*W:0,hunger=K.hg*Math.pow(Math.max(0,1-kill/K.a*1.6),2),dW=births-(K.mW+K.dW*W+hunger)*W;
  const n={P:Math.min(100,Math.max(.5,P+dP*DT)),D:Math.max(0,D+dD*DT),W:Math.max(0,W+dW*DT)};if(n.W<.6)n.W=0;if(n.D<5)n.D=0;return n;}
// ten entries for every winter, so the page can slide back and forth through it
function run(s,winters){const out=[s];for(let i=1;i<=winters*50;i++){s=step(s);if(i%5===0)out.push(s);}return out;}
const at=(h,t)=>{const i=Math.min(h.length-1,Math.max(0,t*10)),a=Math.floor(i),b=Math.min(h.length-1,a+1),f=i-a;return{P:h[a].P+(h[b].P-h[a].P)*f,D:h[a].D+(h[b].D-h[a].D)*f,W:h[a].W+(h[b].W-h[a].W)*f};};
const peak=(h,k,from,to)=>{let m=Math.round((from||0)*10);for(let i=m;i<=Math.round((to==null?(h.length-1)/10:to)*10);i++)if(h[i][k]>h[m][k])m=i;return{t:m/10,v:h[m][k]};};
const low=(h,k)=>{let m=0;h.forEach((s,i)=>{if(s[k]<h[m][k])m=i;});return{t:m/10,v:h[m][k]};};
function firstLow(h){for(let i=0;i<h.length;i++)for(const k of["P","D","W"])if(h[i][k]<LOW[k])return{k,t:i/10};return null;}
const ISLE={moose:[[2019,2000],[2024,840],[2026,524]],wolves:[[2022,28],[2023,31],[2024,30],[2026,37]]};
// What the words on the page say besides: wolves the rangers bring, the winters Your turn lasts, wolves the park moved to the island.
const BACK=10,LONG=30,MOVED=19;
const M={START,LOW,BOOM,ISLE,BACK,LONG,MOVED,step,run,at,peak,low,firstLow};
if(typeof module!=="undefined")module.exports=M;else root.VALLEY=M;
})(this);
