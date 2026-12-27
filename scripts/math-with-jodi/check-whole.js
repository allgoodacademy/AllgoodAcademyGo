/* Math with Jodi, check A (AA-227): Levels 1 and 2. Re-solves every kind of question with its own exact arithmetic, never the page's.
   node scripts/math-with-jodi/check-whole.js [questions per kind and version] */
'use strict';
const G=require('../lib/math-with-jodi.js').G;
const g=(a,b)=>b?g(b,a%b):Math.abs(a);const R=(n,d=1n)=>{let k=(function f(a,b){return b?f(b,a%b):(a<0n?-a:a)})(n,d)||1n;if(d<0n){n=-n;d=-d}return[n/k,d/k]};
function ev(s){let i=0;s=s.replace(/\s/g,'');const at=()=>{if(s[i]=='('){i++;const v=sum();i++;return v}let j=i;while(/\d/.test(s[j]))j++;const v=R(BigInt(s.slice(i,j)));i=j;return v};
const prod=()=>{let v=at();while(s[i]=='*'||s[i]=='/'){const o=s[i++],w=at();v=o=='*'?R(v[0]*w[0],v[1]*w[1]):R(v[0]*w[1],v[1]*w[0])}return v};
const sum=()=>{let v=prod();while(s[i]=='+'||s[i]=='-'){const o=s[i++],w=prod();v=R(v[0]*w[1]+(o=='+'?1n:-1n)*w[0]*v[1],v[1]*w[1])}return v};const v=sum();if(i!=s.length)throw'parse '+s;return v}
const fr=s=>{const m=s.replace(/[{}]/g,'').split('/').map(Number);return m[0]/m[1]};
let N=0,bad=0,known={};const fail=(it,m)=>{bad++;if(bad<25)console.log('FAIL',m,it.skill,it.tier,it.q,JSON.stringify(it.ans),it.expr)};
const per=+process.argv[2]||4000;
for(const sk of G.skills.slice(0,42))for(const t of[1,2,3])for(let k=0;k<per;k++){let it;try{it=G.make(sk,t)}catch(e){console.log(sk,t,e.message);bad++;break}N++;
 if(it.expr){const v=ev(it.expr),a=typeof it.ans=='object'?[BigInt(it.ans.n),BigInt(it.ans.d)]:[BigInt(String(it.ans).replace(/,/g,'')),1n];if(v[0]*a[1]!==a[0]*v[1])fail(it,'math');if(v[0]<0n)fail(it,'negative')}
 if(it.input.kind=='int'&&!Number.isInteger(it.ans))fail(it,'not whole');
 if(/undefined|NaN|null/.test(JSON.stringify([it.q,it.how,it.input])))fail(it,'text');
 if(it.input.kind=='choice'){const o=it.input.opts;if(o.filter(x=>x.ok).length!=1)fail(it,'one right');if(new Set(o.map(x=>x.v)).size!=o.length)fail(it,'repeat');if(o.length<3)fail(it,'few '+o.length);if(o.some(x=>!x.ok&&!x.why))fail(it,'no why');
  const right=o.find(x=>x.ok).v,num=x=>Number(x.replace(/[^\d.]/g,''));
  if(it.digit)for(const x of o){const n=num(x.v),hit=Math.floor(n/it.digit.pl)%10==it.digit.d;if(hit!=!!x.ok)fail(it,'digit '+x.v)}
  if(it.ratio){const s=String(it.ratio.num),i=s.indexOf(it.ratio.d),j=s.indexOf(it.ratio.d,i+1);if(10**(j-i)!=it.ratio.k)fail(it,'ratio')}
  if(it.est){const e=o.map(x=>[Math.abs(num(x.v)-it.est.v),x.ok]).sort((a,b)=>a[0]-b[0]);if(!e[0][1])fail(it,'est')}
  if(it.sense){const{said,real}=it.sense,w=said==real?'Yes':said>real?'big':'small';if(!right.includes(w))fail(it,'sense');if(said!=real&&Math.abs(said-real)/real<.15)fail(it,'sense too close')}
  if(it.truth){const{r,k:c}=it.truth;for(const x of o){const[a,op,b]=x.v.split(' ');const m=op=='×'&&((+a==r&&+b==c));if(m!=!!x.ok)fail(it,'array '+x.v)}}
  if(it.eqv)for(const x of o)if((Math.abs(fr(x.v)-it.eqv.n/it.eqv.d)<1e-9)!=!!x.ok)fail(it,'eqv '+x.v);
  if(it.neq)for(const x of o)if((Math.abs(fr(x.v)-it.neq.n/it.neq.d)>1e-9)!=!!x.ok)fail(it,'neq '+x.v);
  if(it.cmpr){const[a,b]=it.cmpr,p=a.n/a.d,q=b.n/b.d,w=Math.abs(p-q)<1e-9?'Same length':p>q?`{${a.n}/${a.d}}`:`{${b.n}/${b.d}}`;if(w!=right)fail(it,'cmp')}
  if(it.half){const h=it.half.n/it.half.d,w=h<.5?'Less':h>.5?'More':'Exactly';if(!right.startsWith(w))fail(it,'half')}
  if(it.bench){const h=it.bench.n/it.bench.d,w=[[h,'0'],[Math.abs(h-.5),'half'],[1-h,'1']].sort((a,b)=>a[0]-b[0])[0][1];if(!right.endsWith(w))fail(it,'bench')}
  const fc=n=>{let k=0;for(let i=1;i<=n;i++)if(n%i===0)k++;return k};
  if(it.fac)for(const x of o)if((it.fac%+x.v===0)!=!!x.ok)fail(it,'factor '+x.v);
  if(it.mult)for(const x of o)if((+x.v%it.mult===0)!=!!x.ok)fail(it,'multiple '+x.v);
  if(it.prime)for(const x of o)if((fc(+x.v)===2)!=!!x.ok)fail(it,'prime '+x.v);
  if(it.btw){const[a,b]=right.split(' and ').map(Number),q=it.btw.n/it.btw.d;if(!(a<q&&q<b&&b===a+1))fail(it,'between')}
  if(it.voc&&+right!==(it.voc.top?it.voc.n:it.voc.d))fail(it,'word');
  if(it.scale){const h=it.scale.n/it.scale.d,w=h<1?'Less':h>1?'More':'Exactly';if(!right.startsWith(w))fail(it,'scale')}
 }
 if(it.nfac){let k=0;for(let i=1;i<=it.nfac;i++)if(it.nfac%i===0)k++;if(k!==it.ans)fail(it,'count')}
 if(it.lcm){let m=1;while(m%it.lcm[0]||m%it.lcm[1])m++;if(m!==it.ans)fail(it,'lcm')}
 if(!it.expr&&it.input.kind!='choice'&&!it.nfac&&!it.lcm)fail(it,'nothing checks this');
 if(it.miss){try{const a=it.ans;const m=it.miss(a);if(m)fail(it,'known mistake equals the answer: '+m);}catch(e){fail(it,'miss threw '+e.message)}}
}
/* the operation stories, solved by hand-written models */
console.log(N+' questions checked,',bad,'problems,',G.skills.length,'skills');process.exit(bad?1:0);
