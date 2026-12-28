/* The sloth: a three-toed sloth, made up. */
(function(g){
const L=(d,w,c,o)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o||1}"/>`;
const F='#A88462',FD='#86654A',FL='#C4A27E',C='#F0E2C8',CS='#DAC6A4',P='#5E4030',K='#24150E',U='#EFE6D2';
g.OSO=(p,m)=>{const f=m==='feliz',z=m==='duerme',t=m==='cansado',eat=m==='come';
 const H='M0 -136 C84 -136 134 -84 130 -8 C126 62 70 100 0 100 C-70 100 -126 62 -130 -8 C-134 -84 -84 -136 0 -136Z',FA='M0 -92 C62 -98 100 -58 98 -4 C96 50 52 84 0 84 C-52 84 -96 50 -98 -4 C-100 -58 -62 -98 0 -92Z';
 const eye=x=>{const s=Math.sign(x);return `<path d="M${x-s*30} -40 C${x-s*8} -58 ${x+s*22} -46 ${x+s*52} 10 C${x+s*56} 26 ${x+s*42} 32 ${x+s*30} 20 C${x+s*6} 4 ${x-s*26} 4 ${x-s*32} -12Z" fill="${P}"/>`+(f||z?L(f?`M${x-17} -12 Q${x} -34 ${x+17} -12`:`M${x-17} -20 Q${x} -2 ${x+17} -20`,7,'#fff'):`<circle cx="${x}" cy="-18" r="18" fill="${K}"/><circle cx="${x-6}" cy="-25" r="6" fill="#fff"/><path d="M${x-21} -20 C${x-21} -44 ${x+21} -44 ${x+21} -20 Q${x} ${t?-6:-30} ${x-21} -20Z" fill="${P}"/>`)};
 return `<path d="M-138 300 C-150 170 -100 74 0 74 C100 74 150 170 138 300Z" fill="${F}"/><path d="M28 76 C108 96 148 184 138 300 H70 C92 230 78 150 28 76Z" fill="${FD}"/>${L('M-112 200 q8 26 2 54 M-86 176 q10 30 2 62 M-104 268 q4 16 0 30 M104 206 q-6 26 0 52 M80 182 q-8 30 2 60',7,FL,.75)}
<path d="M-52 300 C-66 220 -44 124 0 124 C44 124 66 220 52 300Z" fill="${FL}"/>
<path d="${H}" fill="${F}"/><clipPath id="${p}o"><path d="${H}"/></clipPath><g clip-path="url(#${p}o)"><path d="M16 -140 H140 V110 H40 C96 40 98 -70 16 -140Z" fill="${FD}"/>${L('M-20 -138 q4 18 -2 34 M0 -140 v32 M22 -138 q-4 18 4 34 M-118 -44 q18 4 26 14 M-126 -10 q18 0 26 8 M118 -44 q-18 4 -26 14 M126 -10 q-18 0 -26 8',7,FL,.8)}</g>
<path d="${FA}" fill="${C}"/><clipPath id="${p}q"><path d="${FA}"/></clipPath><path clip-path="url(#${p}q)" d="M12 -100 H110 V90 H30 C74 40 76 -50 12 -100Z" fill="${CS}"/>
${eye(-46)}${eye(46)}<path d="M-27 14 C-27 -4 27 -4 27 14 C27 32 14 40 0 40 C-14 40 -27 32 -27 14Z" fill="${K}"/><path d="M-14 8 q8 -8 18 -5" fill="none" stroke="#8B7466" stroke-width="5" stroke-linecap="round"/>
${eat?`<ellipse cy="60" rx="20" ry="16" fill="#5A1F18"/><path d="M-13 66 Q0 56 13 66 Q8 75 0 75 Q-8 75 -13 66Z" fill="#E58B94"/>`:f?`<path d="M-42 48 Q0 66 42 48 Q32 78 0 78 Q-32 78 -42 48Z" fill="#5A1F18"/><path d="M-18 72 Q0 58 18 72 Q10 78 0 78 Q-10 78 -18 72Z" fill="#E58B94"/>`:t?`<ellipse cy="62" rx="15" ry="15" fill="#5A1F18"/>`:L('M-46 46 Q-24 66 0 60 Q24 66 46 46',6,K)}`};
/* a branch it can hang on to: only when it isn't doing anything else */
g.RAMA=()=>`<path d="M-260 236 C-120 214 120 250 260 220 V262 C120 290 -120 254 -260 276Z" fill="#6B4A2B"/><path d="M-260 262 C-120 240 120 276 260 248 V262 C120 290 -120 254 -260 276Z" fill="#533618"/><path d="M196 226 C200 180 240 168 262 172 C258 206 236 228 196 226Z" fill="#3F8A4E"/>${[-104,76].map(x=>`<path d="M${x-10} 214 C${x-14} 176 ${x+44} 176 ${x+40} 214 L${x+36} 236 H${x-6}Z" fill="${F}"/>${[0,15,30].map(d=>L(`M${x+d} 218 q-6 26 4 48`,9,U)).join('')}`).join('')}`;
})(typeof window!=='undefined'?window:globalThis);
