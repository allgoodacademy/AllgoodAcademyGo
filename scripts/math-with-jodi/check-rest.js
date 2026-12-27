/* Math with Jodi, check B (AA-227): Levels 3 to 10. A second, separate solver: it reads what the question printed and works it out again.
   node scripts/math-with-jodi/check-rest.js [questions per kind and version] [only this skill] */
const {G}=require('../lib/math-with-jodi.js');
const g=(a,b)=>b?g(b,a%b):(a<0n?-a:a);const Q=(n,d=1n)=>{if(d===0n)throw'div0';let k=g(n,d)||1n;if(d<0n){n=-n;d=-d}return[n/k,d/k]};
function ev(s){let i=0;s=String(s).replace(/\s/g,'').replace(/−/g,'-');const at=()=>{if(s[i]=='-'){i++;const v=at();return[-v[0],v[1]]}if(s[i]=='+'){i++;return at()}if(s[i]=='('){i++;const v=sum();if(s[i]!=')')throw'paren '+s;i++;return v}const m=/^\d+(\.\d+)?/.exec(s.slice(i));if(!m)throw'parse '+s+' at '+i;i+=m[0].length;const[a,b='']=m[0].split('.');return Q(BigInt(a+b),10n**BigInt(b.length))};
const prod=()=>{let v=at();while(s[i]=='*'||s[i]=='/'){const o=s[i++],w=at();v=o=='*'?Q(v[0]*w[0],v[1]*w[1]):Q(v[0]*w[1],v[1]*w[0])}return v};const sum=()=>{let v=prod();while(s[i]=='+'||s[i]=='-'){const o=s[i++],w=prod();v=Q(v[0]*w[1]+(o=='+'?1n:-1n)*w[0]*v[1],v[1]*w[1])}return v};const v=sum();if(i!=s.length)throw'left over '+s;return Number(v[0])/Number(v[1])}
const near=(a,b,t=1e-6)=>Math.abs(a-b)<=t*Math.max(1,Math.abs(b));
const strip=s=>String(s).replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const label=s=>{s=strip(s).replace(/−/g,'-').replace(/,/g,'').replace(/^about |^About /,'').replace(/ times$/,'').replace('The same','1');let m=/^\{(?:(\d+) )?(\d+)\/(\d+)\}$/.exec(s);if(m)return(+m[1]||0)+m[2]/m[3];s=s.replace(/^\$/,'').replace(/%$/,'');return s.trim()===''?NaN:Number(s)};
/* turn "3(x + 2) − 5" into something to try numbers in */
const alg=s=>{s=String(s).replace(/<sup>([^<]*)<\/sup>/g,'^($1)').replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/').replace(/,/g,'').replace(/(\d|\))\s*(?=[a-z(])/g,'$1*').replace(/\^/g,'**').replace(/-(\w+)\*\*/g,'-1*$1**');return x=>new Function('x','return '+s)(x)};
const T=[.37,1.9,3,-2.3,7.1];let N=0,bad=0,hand=new Set(),how={};const seen={};const fail=(it,m)=>{bad++;seen[it.skill+m.slice(0,12)]=(seen[it.skill+m.slice(0,12)]||0)+1;if(seen[it.skill+m.slice(0,12)]<3)console.log('FAIL',m,'|',it.skill,'t'+it.tier,'|',strip(it.q),'| ans',JSON.stringify(it.ans),'|',it.expr||'')};
const per=+process.argv[2]||300,only=process.argv[3];
for(const sk of G.skills.slice(42))for(const t of[1,2,3])for(let k=0;k<per;k++){if(only&&!sk.includes(only))continue;let it;try{it=G.make(sk,t)}catch(e){console.log('THREW',sk,t,e.message||e);bad++;break}N++;let ok=false;const K=it.input.kind,done=x=>{ok=true;how[x]=(how[x]||0)+1};
 if(/undefined|NaN|null|Infinity/.test(JSON.stringify([it.q,it.how,it.input,it.ans])))fail(it,'text '+it.how);
 try{
 if(it.expr!=null){const v=ev(it.expr),a=typeof it.ans=='object'?it.ans.n/it.ans.d:it.ans;if(!near(v,a))fail(it,'math '+v);done('sum')}
 if(K=='num'&&String(Math.abs(it.ans)).replace('.','').length>10)fail(it,'too long to type');
 if(it.pairx){[0,1].forEach(i=>{if(!near(ev(it.pairx[i]),it.ans[i]))fail(it,'pair '+it.pairx[i])});done('pair')}
 if(it.eqpair){const f=x=>new Function('x','return '+it.eqpair)(x);if(T.some(x=>!near(f(x),it.ans[0]*x+it.ans[1])))fail(it,'expr');done('expr')}
 if(it.sci){if(!near(it.ans[0]*10**it.ans[1],Number(it.sci),1e-9)||it.ans[0]<1||it.ans[0]>=10)fail(it,'sci '+it.sci);done('sci')}
 if(it.ord){const s=it.ord.slice().sort((a,b)=>a-b).map(x=>String(x).replace('-','−'));if(s.join()!==it.ans.join())fail(it,'order');done('order')}
 if(it.med){const s=it.med.slice().sort((a,b)=>a-b),m=s.length%2?s[s.length>>1]:(s[s.length/2]+s[s.length/2-1])/2;if(m!==it.ans)fail(it,'median');done('median')}
 if(it.rootq){const[r,p]=it.rootq,a=typeof it.ans=='object'?it.ans.n/it.ans.d:it.ans;if(!near(a**p,r[0]/r[1]))fail(it,'root');done('root')}
 if(it.rootr){const v=Math.sqrt(it.rootr[0]);if(Math.abs(v-it.ans)>.05+1e-9)fail(it,'rounded root');done('root')}
 if(it.rootb){const[a,b]=it.ans;if(!(a*a<it.rootb&&it.rootb<b*b&&b===a+1))fail(it,'root between');done('root')}
 if(it.rnd&&K=='num'){const[a,p]=it.rnd,m=it.ans/p;if(Math.abs(m-Math.round(m))>1e-6||Math.abs(it.ans-a)>p/2+1e-9)fail(it,'round');done('round')}
 if(K=='choice'){const o=it.input.opts,right=o.find(x=>x.ok);if(o.filter(x=>x.ok).length!=1)fail(it,'one right');if(new Set(o.map(x=>x.v)).size!=o.length)fail(it,'repeat');if(o.length<3)fail(it,'few '+o.length);if(o.some(x=>!x.ok&&!x.why))fail(it,'no reply');
  const all=(f,m)=>{for(const x of o){let h;try{h=!!f(x.v)}catch(e){fail(it,m+' could not read '+x.v+' '+(e.message||e));continue}if(h!=!!x.ok)fail(it,m+' '+strip(x.v))}done(m)};
  if(it.val)all(v=>near(label(v),ev(it.val)),'value');if(it.notval)all(v=>!near(label(v),ev(it.notval)),'not value');if(it.vale)all(v=>near(alg(v)(0),+it.vale),'works out to');
  if(it.valr){const w=ev(it.valr);const e=o.map(x=>[Math.abs(label(x.v)-w),x.ok]).sort((a,b)=>a[0]-b[0]);if(!e[0][1])fail(it,'closest');done('closest')}
  if(it.cls){for(const x of o){if(!(x.v in it.cls)){fail(it,'no rule for '+x.v);continue}if(!!new Function('return '+it.cls[x.v])()!=!!x.ok)fail(it,'rule '+strip(x.v)+' '+it.cls[x.v])}done('rule')}
  if(it.btw2)all(v=>label(v)>it.btw2[0]&&label(v)<it.btw2[1],'between');if(it.tst)all(v=>Math.floor(label(v)/it.tst.p+.5)*it.tst.p===it.tst.r,'rounds to');
  if(it.est){const e=o.map(x=>[Math.abs(label(x.v.replace('$',''))-it.est.v),x.ok]).sort((a,b)=>a[0]-b[0]);if(!e[0][1])fail(it,'est');done('closest')}
  if(it.eqx||it.eqs){const f=it.eqx?x=>new Function('x','return '+it.eqx)(x):alg(it.eqs);all(v=>T.every(x=>near(alg(v)(x),f(x))),'same expression')}
  if(it.eqat){const[l,r]=it.eqat.split('=').map(alg);all(v=>near(l(label(v)),r(label(v))),'makes it true')}
  if(it.eqroot!=null)all(v=>{const[l,r]=strip(v)===v?v.split('=').map(alg):[];return near(l(it.eqroot),r(it.eqroot))},'fits the story number');
  if(it.eqline){const[m,b]=it.eqline;all(v=>{const[l,r]=v.split(' = ');return l==='y'&&T.every(x=>near(alg(r)(x),m*x+b))},'same line')}
  if(it.sysq){const[m,b,k2,d]=it.sysq;all(v=>{const[x,y]=v.replace(/[()]/g,'').replace(/−/g,'-').split(', ').map(Number);return near(m*x+b,y)&&near(k2*x+d,y)},'fits both')}
  if(it.ineqn){const P=s=>{const m=/^(.*?)\s*(&lt;|&gt;|≤|≥)\s*(.*)$/.exec(s),l=alg(m[1]),r=alg(m[3]),q=m[2];return x=>{const a=l(x),b=r(x),e=Math.abs(a-b)<1e-9;return q=='&lt;'?a<b&&!e:q=='&gt;'?a>b&&!e:q=='≤'?a<b||e:a>b||e}},f=P(it.ineqn),xs=Array.from({length:601},(_,i)=>(i-300)/4);if(/&lt;|&gt;|≤|≥/.test(o[0].v))all(v=>{const h=P(v);return xs.every(x=>h(x)===f(x))},'same answers');else all(v=>f(label(v)),'fits')}
  if(it.ray){const{x,dir,open}=it.ray;all(v=>v===`x ${dir>0?(open?'&gt;':'≥'):(open?'&lt;':'≤')} ${String(x).replace('-','−')}`,'matches picture')}
  if(it.rootc){const e=o.map(x=>[Math.abs(label(x.v)**2-it.rootc),x.ok]).sort((a,b)=>a[0]-b[0]);if(!e[0][1])fail(it,'closest root');done('closest')}
  if(it.irr!=null)all(v=>{const s=strip(v),ir=s==='π'||(/^√/.test(s)&&Math.round(Math.sqrt(+s.slice(1)))**2!==+s.slice(1));return ir===!!it.irr},'rational');
  if(it.fn){const m={};let f=true;it.fn.forEach(([a,b])=>{if(a in m&&m[a]!==b)f=false;m[a]=b});if((strip(right.v)==='Yes')!==f)fail(it,'function');done('function')}
  if(it.trend){const p=it.trend.p,n=p.length,mx=p.reduce((a,q)=>a+q[0],0)/n,my=p.reduce((a,q)=>a+q[1],0)/n,c=p.reduce((a,q)=>a+(q[0]-mx)*(q[1]-my),0)/Math.sqrt(p.reduce((a,q)=>a+(q[0]-mx)**2,0)*p.reduce((a,q)=>a+(q[1]-my)**2,0)),w=c>.75?0:c<-.75?1:Math.abs(c)<.4?2:9;if(w!==it.trend.i)fail(it,'trend '+c.toFixed(2));done('trend')}
  if(it.opz){if(!right.v.includes(` ${it.opz} `))fail(it,'operation');hand.add(sk+' t'+t);ok=true}
  if(it.hand){hand.add(sk+' t'+t);ok=true}
 }
 if(it.die){const f={'a number greater than 4':x=>x>4,'an even number':x=>x%2==0,'a number less than 6':x=>x<6,'a 3 or a 5':x=>x==3||x==5,'anything but a 1':x=>x!=1,'a number greater than 1':x=>x>1}[it.die];if(!near([1,2,3,4,5,6].filter(f).length/6,it.ans.n/it.ans.d))fail(it,'cube')}
 if(!ok)fail(it,'nothing checks this');
 if(it.miss&&!['order','mark','point'].includes(K)){const m=it.miss(it.ans);if(m)fail(it,'right answer gets a wrong-answer reply')}
 }catch(e){fail(it,'checker: '+(e.message||e))}
}
console.log(N.toLocaleString(),'questions re-solved,',bad,'problems.');console.log('Checked by hand-read rule instead:',[...hand].length,'of',(G.skills.length-42)*3);if(process.argv[4])console.log([...hand].join('\n'));
process.exit(bad?1:0);
