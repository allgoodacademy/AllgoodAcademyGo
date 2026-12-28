/* The Snowball v2: the one place every number comes from. The page and the tests both read this file.
   A scoop is $600, saved all at once at that age, growing 6% once a year until 60.
   The card is $3,000 at 22% a year, charged monthly, no new purchases, the same payment every month. */
(function(root){
"use strict";
const RATE=0.06, START=20, END=60, SCOOP=600, AGES=[20,25,30,35,40,45,50,55], CAP=3;
const FIRST={scoops:10, closed:[], double:[]}, SECOND={scoops:8, closed:[20,35], double:[50,55]};
const APR=0.22, OWE=3000, PAY=85, LIMIT=24;
const grow=(amount,from,to)=>amount*Math.pow(1+RATE,to-from);
const scoopAt=(run,age)=>SCOOP*(run.double.includes(age)?2:1);
// What a plan is worth at any age. plan is how many scoops at each of AGES.
function worth(plan,run,at){return AGES.reduce((sum,age,i)=>age<=at+1e-9?sum+grow(plan[i]*scoopAt(run,age),age,at):sum,0);}
const saved=(plan,run)=>AGES.reduce((sum,age,i)=>sum+plan[i]*scoopAt(run,age),0);
// Every legal plan is tried, so "best" and "worst" are facts, not guesses.
function range(run){
  const p=AGES.map(()=>0); let hi=null,lo=null,count=0;
  (function go(i,left){
    if(i===AGES.length){ if(left) return; count++; const v=worth(p,run,END); if(!hi||v>hi.value) hi={value:v,plan:p.slice()}; if(!lo||v<lo.value) lo={value:v,plan:p.slice()}; return; }
    const cap=run.closed.includes(AGES[i])?0:Math.min(CAP,left);
    for(let k=0;k<=cap;k++){ p[i]=k; go(i+1,left-k); } p[i]=0;
  })(0,run.scoops);
  return {best:hi,worst:lo,count:count};
}
FIRST.range=range(FIRST); SECOND.range=range(SECOND);
// 0 is the worst plan there is and 100 is the best, on both runs, so the two scores compare fairly.
function score(plan,run){const r=run.range; return Math.round(100*(worth(plan,run,END)-r.worst.value)/(r.best.value-r.worst.value));}
function card(pay){const list=[OWE]; let owed=OWE,paid=0;
  while(owed>0.005&&list.length<1200){ owed*=1+APR/12; const p=Math.min(pay,owed); owed-=p; paid+=p; list.push(owed<0.005?0:owed); if(pay<=OWE*APR/12) break; }
  return {months:list.length-1,owed:list,extra:paid-OWE};}
const one=grow(SCOOP,20,60), M={RATE,START,END,SCOOP,AGES,CAP,FIRST,SECOND,APR,OWE,PAY,LIMIT,grow,worth,saved,score,range,card,
  at40:grow(SCOOP,20,40), at60:one, simple:SCOOP*RATE*40, onGrowth:one-SCOOP-SCOOP*RATE*40, early:3*one, late:n=>n*grow(SCOOP,40,60),
  money:n=>"$"+Math.round(n).toLocaleString("en-US")};
if(typeof module!=="undefined") module.exports=M; else root.SNOW=M;
})(this);
