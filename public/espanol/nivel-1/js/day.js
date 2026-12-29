/* One scene, three times of day. The sky tells you when. */
(function(g){
const rooster=`<g transform="translate(404 150)"><path d="M-8 34 L-6 62 M10 34 L12 62 M-14 62 H0 M4 62 H20" stroke="#E08A1E" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M-50 -34 C-74 -26 -72 6 -46 16 C-62 -4 -52 -22 -34 -14 Z" fill="#0F5A47"/><path d="M-40 -48 C-70 -52 -78 -22 -58 -2 C-62 -26 -46 -34 -28 -14 Z" fill="#17443A"/>
<path d="M-46 -8 C-30 6 -10 -4 4 -20 C8 -34 12 -48 26 -52 C42 -54 48 -40 44 -26 C48 0 36 36 2 38 C-28 40 -44 18 -46 -8 Z" fill="#B5321B"/><path d="M4 -20 C10 -40 16 -50 28 -52 C44 -52 48 -36 43 -20 C30 -6 14 -8 4 -20 Z" fill="#E08A1E"/>
<path d="M-24 6 C-10 0 6 4 12 14 C4 28 -16 28 -24 6 Z" fill="#8E2413"/>
<path d="M18 -52 C10 -62 18 -72 24 -64 C24 -76 36 -78 36 -65 C44 -72 52 -62 42 -52 Z" fill="#E2452B"/><path d="M42 -44 L66 -52 L45 -36 Z M44 -35 L62 -30 L44 -28 Z" fill="#F4B52E"/><path d="M40 -27 q7 14 -3 16 q-7 -5 -1 -16z" fill="#E2452B"/><circle cx="33" cy="-42" r="4" fill="#17272C"/>
<path d="M76 -62 L92 -72 M80 -46 L100 -46 M76 -30 L92 -20" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>`;
const land=(k)=>{const n=k==='noche',hill=n?'#0B3A33':'#0F5A47',wall=n?'#8E97A8':'#F7F4EC',roof=n?'#6E2417':'#B5321B',win=n?'#F4B52E':'#163E8C',door=n?'#0B1B33':'#163E8C';
 return `<path d="M-3000 318 H0 C140 282 330 284 600 312 H3600 V3000 H-3000 Z" fill="${hill}"/><rect x="330" y="234" width="190" height="104" fill="${wall}"/><path d="M308 240 L346 204 H504 L542 240 Z" fill="${roof}"/><rect x="360" y="262" width="44" height="38" fill="${win}"/><path d="M382 262 V300 M360 281 H404" stroke="${wall}" stroke-width="5"/><rect x="444" y="262" width="42" height="76" fill="${door}"/>`};
const sky={dias:'#F7C08A',tarde:'#2E7DC2',noche:'#0F2340'};
const body={
 dias:`<path d="M-3000 330 V210 H0 C200 176 400 180 600 210 H3600 V330Z" fill="#FBD9A8"/><clipPath id="hz1"><path d="M0 0 H600 V312 C330 284 140 282 0 318 Z"/></clipPath><g clip-path="url(#hz1)"><image href="IMGsol.png" x="46" y="166" width="236" height="236"/></g>`,
 tarde:`<image href="IMGsol.png" x="70" y="20" width="200" height="200"/><g fill="#fff"><path d="M400 96 a26 26 0 0 1 50 -10 a22 22 0 0 1 40 10 a18 18 0 0 1 4 34 h-92 a18 18 0 0 1 -2 -34z"/></g>`,
 noche:`<image href="IMGluna.png" x="96" y="26" width="160" height="214" preserveAspectRatio="xMidYMid meet"/><g fill="#fff">${[[40,70],[300,60],[350,130],[440,50],[540,100],[570,40],[30,200],[290,190]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%2?4:6}"/>`).join('')}</g>`};
g.DAY=(k,img='/espanol/nivel-1/img/')=>`<svg viewBox="${k==='dias'?'24 64 520 284':'24 14 520 332'}" preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%;display:block;overflow:visible" aria-hidden="true"><rect x="-3000" y="-3000" width="6600" height="3330" fill="${sky[k]}"/>${body[k].replace(/IMG/g,img)}${land(k)}${k==='dias'?rooster:''}</svg>`;
})(window);
