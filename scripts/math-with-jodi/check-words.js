/* Math with Jodi, check C (AA-227): every calculation written out in words (lessons, explanations, replies to a miss), checked by itself.
   node scripts/math-with-jodi/check-words.js [seed] [questions per kind and version] */
const {G,MODS,s}=require('../lib/math-with-jodi.js');G.seed(+process.argv[2]||9);const per=+process.argv[3]||250;
const norm=x=>s(x).replace(/\{(\d+) (\d+)\/(\d+)\}/g,'($1+$2/$3)').replace(/\{(\d+)\/(\d+)\}/g,'($1/$2)').replace(/,(?=\d{3})/g,'').replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/').replace(/\$/g,'').replace(/π/g,'3.14').replace(/\^(-?\d+)/g,'**($1)').replace(/√(\d+)/g,'(($1)**.5)');
const N='\\(*-?\\(*-?\\d+(?:\\.\\d+)?(?:\\*\\*\\(-?\\d+\\))?\\)*(?:\\*\\*\\.5\\))?|\\(\\d+\\+\\d+\\/\\d+\\)|\\(\\d+\\/\\d+\\)|\\(\\(\\d+\\)\\*\\*\\.5\\)';
const T=`(?:${N})`,E=`${T}(?:\\s*[-+*/]\\s*${T})*`,RX=new RegExp(`(?<![\\w.^/*+)-]\\s?)(${E})((?:\\s*=\\s*${E})+)(%?)(?![\\w(]|\\.\\d|\\s*[*/+]| [-+*/] |-\\w)`,'g');
let n=0,bad={},kinds=new Set();
/* false on purpose: a wrong line marked ✗, an equation that is never true, and one with its answer left off */
const MEANT=/✗|Never true|to what power/;
const chk=(txt,where)=>{if(MEANT.test(txt))return;const t=norm(txt);let m;RX.lastIndex=0;while(m=RX.exec(t)){const parts=(m[1]+m[2]).split('=').map(x=>x.trim());let v;try{v=parts.map(p=>{const o=(p.match(/\(/g)||[]).length,c=(p.match(/\)/g)||[]).length;if(o!==c)throw 0;return Function('return '+p.replace(/(^|[^\w)])-(\d+(?:\.\d+)?)\*\*/g,'$1-1*$2**'))()})}catch(e){continue}n++;kinds.add(where);
 if(v.some(x=>Math.abs(x-v[0])>Math.max(.006,Math.abs(v[0])*1e-9))&&!(m[3]&&Math.abs(v[0]*100-v[v.length-1])<.01)){const k=where;bad[k]=bad[k]||[];if(bad[k].length<2)bad[k].push(s(txt).slice(0,170)+'  ==> '+m[0])}}};
for(const m of MODS)JSON.stringify(m.beats.concat([m.teach,m.explain||'',m.listen||'',m.words||''] ),(k,v)=>{if(typeof v=='string')chk(v,'lesson '+m.id);return v});
for(const k of G.skills)for(const t of[1,2,3])for(let i=0;i<per;i++){const it=G.make(k,t);chk(it.how,k+' how');(it.input.opts||[]).forEach(o=>o.why&&chk(o.why,k+' why'));if(it.miss&&typeof it.ans=='number')for(let d=-30;d<60;d++){let r;try{r=it.miss(it.ans+d)}catch(e){}if(r)chk(r,k+' miss')}}
console.log(n+' written calculations checked in '+kinds.size+' places');for(const k in bad)console.log(k,'\n  '+bad[k].join('\n  '));
process.exit(Object.keys(bad).length?1:0);
