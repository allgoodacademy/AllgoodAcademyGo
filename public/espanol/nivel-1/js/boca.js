/* William's mouth: drawn from the sounds in each line, not from how loud it is.
   One mouth, five numbers: w half width, o how open, u corners up, t teeth, g tongue. */
window.BOCA=(()=>{
const V={rest:[76,0,15,0,0],mbp:[60,0,2,0,0],fv:[62,17,5,1.35,0],ah:[74,66,8,.8,.8],eh:[84,46,11,.9,.6],ee:[95,27,15,1.25,0],oh:[50,58,-2,.25,.5],oo:[32,30,-4,0,0],l:[72,34,8,.8,1.5],s:[80,20,11,1.5,0],sh:[52,28,0,1.3,0],r:[50,30,0,.7,.4],k:[74,32,9,.9,.3]};
const G={rest:'SIL',mbp:'M B P',fv:'F V',ah:'AA AE AY AW',eh:'AH EH EY HH',ee:'IH IY Y',oh:'AO OW OY',oo:'UW UH W',l:'L TH DH D T N',s:'S Z',sh:'SH CH JH ZH',r:'ER R',k:'K G NG'},M={};for(const k in G)for(const p of G[k].split(' '))M[p]=k;
const f=x=>x.toFixed(1);let id=0;
const mouth=([w,o,u,t,g])=>{const X=620,Y=650-o*.22,k='#4A1F17',i='bo'+(id=(id+1)%50);
 if(o<4)return `<path d="M${f(X-w)} ${f(Y-u*.5)}Q${X} ${f(Y+u*1.1+4)} ${f(X+w)} ${f(Y-u*.5)}" fill="none" stroke="${k}" stroke-width="12" stroke-linecap="round"/>`;
 const y0=Y-u*.7,b=Y+o,d=`M${f(X-w)} ${f(y0)}C${f(X-w*.5)} ${f(Y-o*.12+u*.35)} ${f(X+w*.5)} ${f(Y-o*.12+u*.35)} ${f(X+w)} ${f(y0)}C${f(X+w*.86)} ${f(Y+o*.8)} ${f(X+w*.45)} ${f(b)} ${X} ${f(b)}C${f(X-w*.45)} ${f(b)} ${f(X-w*.86)} ${f(Y+o*.8)} ${f(X-w)} ${f(y0)}Z`,th=Math.min(o*.8,20*t);
 return `<clipPath id="${i}"><path d="${d}"/></clipPath><path d="${d}" fill="#5D1F18"/><g clip-path="url(#${i})">${g>.1?`<ellipse cx="${X}" cy="${f(b+12-g*o*.34)}" rx="${f(w*.62)}" ry="${f(o*.42)}" fill="#D2604F"/>`:''}${th>3?`<rect x="${f(X-w)}" y="${f(Y-40)}" width="${f(2*w)}" height="${f(40+u*.25+th)}" rx="8" fill="#FBF9F4"/>`:''}</g><path d="${d}" fill="none" stroke="${k}" stroke-width="11" stroke-linejoin="round"/>`};
/* 100 steps a second. Each sound blends into its neighbours, a hair ahead of the voice, and the lips really touch on M, B and P. */
const memo={},track=key=>{if(memo[key])return memo[key];const PH=(window.PHON||{})[key];if(!PH)return null;const N=Math.ceil(PH[PH.length-1][2]*100)+40,raw=Array.from({length:N},(_,i)=>{const t=i/100+.025,p=PH.find(p=>t>=p[1]&&t<p[2]);return V[M[p?p[0]:'SIL']||'eh']}),r=5;
 const T=raw.map((_,i)=>[0,1,2,3,4].map(j=>{let s=0,q=0;for(let d=-r;d<=r;d++){const z=r+1-Math.abs(d),v=raw[Math.max(0,Math.min(N-1,i+d))];s+=z*v[j];q+=z}return s/q}));
 for(const [p,a,b] of PH)if(M[p]==='mbp'){const c=((a+Math.min(b,a+.1))/2-.02)*100,h=Math.max(3,Math.min(b-a,.1)*50);for(let i=0;i<N;i++){const e=Math.abs(i-c)-h;if(e<4){const z=e<=0?0:e/4;T[i]=T[i].map((v,j)=>v*z+V.mbp[j]*(1-z))}}}
 return memo[key]=T};
const at=(T,t)=>{const x=Math.max(0,Math.min(T.length-1.01,t*100)),i=Math.floor(x),z=x-i;return mouth(T[i].map((v,j)=>v*(1-z)+T[i+1][j]*z))};
return {track,at,mouth,V}})();
