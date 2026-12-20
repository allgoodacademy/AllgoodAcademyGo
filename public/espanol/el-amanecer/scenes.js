// Historia 5: El amanecer (/espanol/el-amanecer/). Prototype scenes, approved; the only change for the
// live page (EA-B): the summit camera push in chapter 5 is off under reduced motion (AG_REDUCED_MOTION).
// Historia 5 scenes. Each scene(t, a) returns {svg, spots}. t = story time (freezes at stops), a = ambient time (always runs).
// Spots are in 1600x900 stage coordinates and come from the same numbers used to draw each object.
const W=1600,H=900;
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ez=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
const seg=(t,a,b)=>ez(cl((t-a)/(b-a)));
const L=(a,b,k)=>a+(b-a)*k;
const hx=c=>{c=c.replace('#','');if(c.length==3)c=c.split('').map(x=>x+x).join('');return [0,2,4].map(i=>parseInt(c.slice(i,i+2),16))};
function mix(a,b,k){const A=hx(a),B=hx(b);return '#'+A.map((v,i)=>Math.round(L(v,B[i],cl(k))).toString(16).padStart(2,'0')).join('')}
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const F=v=>(+v).toFixed(1);
// Opacity keeps three decimals (EA-C): at one decimal a full-screen fade moved in ten visible steps, which read as flashing.
const O=v=>(+v).toFixed(3);
const RMO=()=>typeof window!=='undefined'&&!!window.AG_REDUCED_MOTION;
let UID=0;const uid=p=>p+(UID++);
function P(pts,z=true){return 'M'+pts.map(p=>F(p[0])+' '+F(p[1])).join(' L')+(z?'Z':'')}
function fnPath(fn,x0,x1,yb,step=14){const pts=[[x0,yb]];for(let x=x0;x<=x1+step;x+=step)pts.push([x,fn(x)]);pts.push([x1+step,yb]);return P(pts)}
const wav=(x,s)=>Math.sin(x*.011+s)*.6+Math.sin(x*.027+s*2.1)*.3+Math.sin(x*.063+s*3.7)*.1;
function skyG(stops){const id=uid('sk');return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map((c,i)=>`<stop offset="${(i/(stops.length-1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/>`}
const STARS=(()=>{const r=rng(7);return Array.from({length:260},()=>[r()*W,r()*620,r()*1.7+.4,r()*.6+.35,r()*6.28])})();
function stars(op,a,ymax=620){if(op<=.01)return'';return `<g opacity="${op.toFixed(3)}">`+STARS.filter(s=>s[1]<ymax).map(s=>`<circle cx="${F(s[0])}" cy="${F(s[1])}" r="${s[2].toFixed(2)}" fill="#fff" opacity="${(s[3]*(.7+.3*Math.sin(a*1.9+s[4]))).toFixed(2)}"/>`).join('')+'</g>'}
function moon(x,y,op=1,r=30){return `<g opacity="${op.toFixed(3)}"><circle cx="${F(x)}" cy="${F(y)}" r="${r*3.6}" fill="#F4EFD8" opacity=".06"/><circle cx="${F(x)}" cy="${F(y)}" r="${r*2.2}" fill="#F4EFD8" opacity=".08"/><circle cx="${F(x)}" cy="${F(y)}" r="${r}" fill="#F2EDD6"/><circle cx="${F(x-r*.3)}" cy="${F(y-r*.22)}" r="${r*.22}" fill="#E0D9BC"/><circle cx="${F(x+r*.35)}" cy="${F(y+r*.3)}" r="${r*.15}" fill="#E0D9BC"/><circle cx="${F(x+r*.1)}" cy="${F(y+r*.5)}" r="${r*.1}" fill="#E0D9BC"/></g>`}
function clouds(a,y,col,op,seed=1,n=5,spd=4){const r=rng(seed);let s=`<g opacity="${op}">`;for(let i=0;i<n;i++){const w=180+r()*260,x=((r()*W*1.4+a*spd*(.6+r()*.8))%(W+600))-300,yy=y+r()*90;s+=`<ellipse cx="${F(x)}" cy="${F(yy)}" rx="${F(w)}" ry="${F(10+r()*10)}" fill="${col}"/><ellipse cx="${F(x+w*.3)}" cy="${F(yy-8)}" rx="${F(w*.5)}" ry="${F(8+r()*8)}" fill="${col}"/>`}return s+'</g>'}

// ---- El Chaltén / Fitz Roy massif (local frame: base at y=560, summit (805,84)) ----
const FR=[[440,560],[500,500],[530,455],[548,412],[556,396],[566,420],[580,398],[592,430],[606,442],[622,404],[638,330],[652,262],[664,214],[671,206],[680,226],[692,290],[702,346],[712,362],[722,334],[732,312],[742,330],[748,322],[758,230],[772,150],[786,104],[800,86],[814,82],[826,92],[838,124],[852,190],[866,262],[874,296],[888,292],[900,262],[908,252],[918,270],[928,298],[944,292],[958,270],[970,268],[984,300],[998,334],[1030,392],[1070,460],[1130,560]];
const FRshade=[[814,82],[826,92],[838,124],[852,190],[866,262],[874,296],[888,292],[900,262],[908,252],[918,270],[928,298],[944,292],[958,270],[970,268],[984,300],[998,334],[1030,392],[1070,460],[1130,560],[860,560],[836,330],[822,200]];
const FRcracks=[[[806,96],[798,220],[808,360],[794,520]],[[671,214],[676,300],[670,460]],[[778,170],[770,330]],[[908,262],[912,380],[900,500]],[[700,350],[704,520]]];
const FRx=805,FRy=84; // summit, local
// o: {base, shade, snow, snowOp, glow:{k:0..1 progress top→bottom, c:[top,mid,low], op}}
function chalten(cx,by,s,o){const id=uid('fr');const tf=`translate(${F(cx-805*s)} ${F(by-560*s)}) scale(${s})`;
 let g=`<g transform="${tf}"><defs><clipPath id="${id}c"><path d="${P(FR)}"/></clipPath></defs>`;
 g+=`<path d="${P([[300,600],[470,540],[1120,540],[1300,600],[1700,1500],[-100,1500]])}" fill="${o.skirt||o.base}"/>`; // foothills: never floats
 g+=`<path d="${P(FR)}" fill="${o.base}"/>`;
 g+=`<path d="${P(FRshade)}" fill="${o.shade}" opacity=".5"/>`;
 g+=`<g clip-path="url(#${id}c)" stroke="${o.snow}" opacity="${o.snowOp}" stroke-width="5" stroke-linecap="round" fill="none"><path d="M640 300 L660 320 M690 250 L700 300 M742 330 L770 350 L800 360 M836 300 L866 330 M908 262 L930 300 M560 480 L640 500 L700 486 M940 440 L1000 470 M760 420 L830 440 M600 440 L620 452"/></g>`;
 if(o.glow&&o.glow.op>0){const gy=L(-40,560,o.glow.k)-520;g+=`<defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.glow.c[0]}"/><stop offset=".55" stop-color="${o.glow.c[1]}"/><stop offset=".85" stop-color="${o.glow.c[2]}"/><stop offset="1" stop-color="${o.glow.c[2]}" stop-opacity="0"/></linearGradient></defs><rect clip-path="url(#${id}c)" x="440" y="${F(gy)}" width="720" height="560" fill="url(#${id}g)" opacity="${o.glow.op.toFixed(3)}"/><path clip-path="url(#${id}c)" d="${P(FRshade)}" fill="#3A1A10" opacity="${(.3*o.glow.op).toFixed(3)}"/>`}
 g+=FRcracks.map(c=>`<path d="${P(c,false)}" stroke="#000" stroke-opacity=".18" stroke-width="3" fill="none"/>`).join('');
 return g+'</g>'}
const chaltenSummit=(cx,by,s)=>[cx+2*s,by-(560-82)*s];

// ---- people ----
const PEOPLE={W:{coat:'#357889',pack:'#245866',skin:'#E8BE94',hat:'#8B6A46',pants:'#2A2F3A'},K:{coat:'#9B3B5A',pack:'#6E2A40',skin:'#F2C9A0',hat:'#EFE2CE',hair:'#C2A574',pants:'#2A2F3A'},C:{coat:'#B23A0F',pack:'#7E2A0B',skin:'#C98E64',hat:'#2B2320',pants:'#33302C'},A:{coat:'#5B4B8A',pack:'#3F3466',skin:'#D9A47A',hat:'#C79B4E',pants:'#2A2F3A'},
 X1:{coat:'#4C7A3A',pack:'#2F4F26',skin:'#E0B48A',hat:'#2C5A8A',pants:'#3A3A40'},X2:{coat:'#C79B4E',pack:'#8B6A46',skin:'#D2A07A',hat:'#B23A0F',pants:'#2E3440'},X3:{coat:'#2C5A8A',pack:'#1E3F63',skin:'#F0C8A0',hat:'#EFE2CE',pants:'#3A3A40'},X4:{coat:'#8A3A6A',pack:'#5E244A',skin:'#C98E64',hat:'#357889',pants:'#2A2F3A'},X5:{coat:'#3A6A6A',pack:'#244848',skin:'#E8BE94',hat:'#8A3A6A',pants:'#33302C'}};
function limb(x,y,a1,l1,a2,l2,c,w){const kx=x+Math.sin(a1)*l1,ky=y+Math.cos(a1)*l1,fx=kx+Math.sin(a2)*l2,fy=ky+Math.cos(a2)*l2;return {d:`<path d="M${F(x)} ${F(y)} L${F(kx)} ${F(ky)} L${F(fx)} ${F(fy)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,fx,fy}}
// local frame: feet on y=0, facing +x. pose: stand|walk|run|climb|sit
function person(x,y,s,who,o={}){const Pp=PEOPLE[who],pose=o.pose||'stand';const ph=o.dist!=null?o.dist*Math.PI/(({walk:37.5,run:62,climb:30})[pose]||37.5)/s:(o.ph||0),dk=o.dark||0,dir=o.dir||1,a=o.a||0;
 const C=c=>mix(c,'#06080F',dk);
 let hipY=-46,lean=o.lean||0,bob=0,legs=[],arms=[];
 if(pose==='walk'||pose==='run'){const amp=pose==='run'?.75:.42;bob=-Math.abs(Math.cos(ph))*(pose==='run'?4:2.2);if(pose==='run')lean+=12;
  for(const off of [0,Math.PI]){const p=ph+off;const th=amp*Math.sin(p);const kn=Math.max(0,Math.sin(p+1.7))*(pose==='run'?1.3:.75)+.08;legs.push([th,th-kn]);arms.push([-th*.9,-th*.9+.5])}}
 else if(pose==='climb'){lean+=18;const c=(Math.sin(ph)+1)/2;legs=[[.95*c+.05,.95*c+.05-1.35*c-.1],[.1-.2*c,-.05]];arms=[[1.9-.4*c,1.5],[-.3,.2]];bob=-2*c}
 else if(pose==='sit'){hipY=-30;legs=[[1.45,.05],[1.5,.1]];const e=o.eat||0;arms=[[.6+e*1.6,.6+e*2.6],[.4,1.2]]}
 else {legs=[[.06,.02],[-.06,-.02]];arms=[[.12+.03*Math.sin(a*1.3),.35],[-.1,.25]];bob=Math.sin(a*1.6+x)*.8}
 if(o.wave){arms[0]=[2.6+.25*Math.sin(a*8),3.0]}
 const back=C(mix(Pp.pants,'#000',.25)),front=C(Pp.pants),coat=C(Pp.coat),pack=C(Pp.pack),skin=C(Pp.skin),hat=C(Pp.hat);
 let g=`<g transform="translate(${F(x)} ${F(y)}) scale(${F(s*dir)} ${F(s)})"><g transform="translate(0 ${F(bob)}) rotate(${F(lean)} 0 ${hipY})">`;
 // beam first (behind)
 if(o.lamp){const bl=o.beamLen||300,bw=o.beamW||70,ba=(o.beamA||0)+3*Math.sin(a*1.7+x*.01);const bid=uid('bm');g+=`<defs><linearGradient id="${bid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFF3C4" stop-opacity="${(.7*(o.beamOp==null?1:o.beamOp)).toFixed(2)}"/><stop offset="1" stop-color="#FFF3C4" stop-opacity="0"/></linearGradient></defs><g transform="rotate(${F(ba)} 14 ${hipY-48})"><polygon points="14,${hipY-48} ${14+bl},${hipY-48-bw} ${14+bl},${hipY-48+bw}" fill="url(#${bid})"/></g>`}
 const hip=[0,hipY];const sh=[3,hipY-30];
 const l0=limb(hip[0]-2,hip[1],legs[1][0],23,legs[1][1],23,back,10);g+=l0.d+`<ellipse cx="${F(l0.fx+4)}" cy="${F(l0.fy+2)}" rx="8" ry="4" fill="${C('#1A1A1E')}"/>`;
 const a0=limb(sh[0]-2,sh[1],arms[1][0],16,arms[1][1],15,C(mix(Pp.coat,'#000',.3)),8);g+=a0.d;
 g+=`<rect x="-27" y="${hipY-36}" width="17" height="34" rx="6" fill="${pack}"/><rect x="-25" y="${hipY-40}" width="13" height="6" rx="3" fill="${C(mix(Pp.pack,'#fff',.15))}"/>`;
 g+=`<rect x="-13" y="${hipY-38}" width="27" height="44" rx="12" fill="${coat}"/><path d="M-13 ${hipY-10} h27" stroke="${C(mix(Pp.coat,'#000',.2))}" stroke-width="3"/>`;
 const l1=limb(hip[0]+2,hip[1],legs[0][0],23,legs[0][1],23,front,10);g+=l1.d+`<ellipse cx="${F(l1.fx+4)}" cy="${F(l1.fy+2)}" rx="8" ry="4" fill="${C('#222226')}"/>`;
 // head
 const hy=hipY-52;g+=`<rect x="0" y="${hy+8}" width="8" height="8" fill="${skin}"/><circle cx="5" cy="${hy}" r="12" fill="${skin}"/>`;
 if(Pp.hair){g+=`<path d="M-7 ${hy-2} Q${F(-16+3*Math.sin(ph))} ${hy+12} ${F(-12+4*Math.sin(ph))} ${hy+22}" stroke="${C(Pp.hair)}" stroke-width="7" fill="none" stroke-linecap="round"/>`}
 g+=`<path d="M-8 ${hy-2} Q5 ${hy-20} 18 ${hy-2} Z" fill="${hat}"/><rect x="-8" y="${hy-4}" width="26" height="5" rx="2" fill="${C(mix(Pp.hat,'#000',.2))}"/>`;
 g+=`<circle cx="13" cy="${hy+1}" r="1.6" fill="#1a1a1a"/>`;
 if(o.lamp){g+=`<rect x="13" y="${hy-6}" width="7" height="6" rx="2" fill="#FFF3C4"/><circle cx="17" cy="${hy-3}" r="12" fill="#FFF3C4" opacity=".28"/>`}
 if(o.breath){for(let i=0;i<3;i++){const k=((a*.7+i/3)%1);g+=`<circle cx="${F(20+k*26)}" cy="${F(hy+6-k*14)}" r="${F(3+k*7)}" fill="#E8EEF6" opacity="${O((1-k)*.35)}"/>`}}
 const a1=limb(sh[0]+3,sh[1],arms[0][0],16,arms[0][1],15,coat,8);g+=a1.d;
 if(o.phone){g+=`<rect x="${F(a1.fx-2)}" y="${F(a1.fy-12)}" width="8" height="13" rx="2" fill="#222"/>`}
 if(o.eat&&o.eat>.6){g+=`<circle cx="${F(a1.fx+2)}" cy="${F(a1.fy-2)}" r="4" fill="#D9A866"/>`}
 return g+'</g></g>'}
// back view seated figure (for the summit)
function backSit(x,y,s,who,a,o={}){const Pp=PEOPLE[who];const br=Math.sin(a*1.4+x)*1.2;return `<g transform="translate(${F(x)} ${F(y+br)}) scale(${s})"><ellipse cx="0" cy="4" rx="30" ry="7" fill="#000" opacity=".25"/><path d="M-26 0 Q-28 -46 0 -52 Q28 -46 26 0Z" fill="${mix(Pp.coat,'#06080F',o.dk||0)}"/><rect x="-16" y="-48" width="32" height="34" rx="8" fill="${mix(Pp.pack,'#06080F',o.dk||0)}"/><circle cx="0" cy="-64" r="15" fill="${mix(Pp.hair||Pp.hat,'#06080F',o.dk||0)}"/><path d="M-15 -66 Q0 -84 15 -66Z" fill="${mix(Pp.hat,'#06080F',o.dk||0)}"/>${o.lamp?`<circle cx="0" cy="-70" r="22" fill="#FFF3C4" opacity="${(.22*o.lamp).toFixed(2)}"/>`:''}</g>`}

// ---- animals ----
function guanaco(x,y,s,dir=1,ph=0,o={}){const col=o.col||'#B8865A',dk=mix(col,'#000',.28);const leg=(dx,p)=>{const a1=Math.sin(p)*.35;return limb(dx,-38,a1,20,a1-Math.max(0,Math.sin(p+1.6))*.5,20,dk,6).d};const hb=o.graze?Math.sin(ph*.5)*.5+.5:0;
 return `<g data-a="guanaco" transform="translate(${F(x)} ${F(y)}) scale(${F(s*dir)} ${F(s)})"><ellipse cx="0" cy="2" rx="40" ry="6" fill="#000" opacity=".18"/>${leg(-28,ph+Math.PI)}${leg(20,ph)}<ellipse cx="-4" cy="-50" rx="40" ry="17" fill="${col}"/><ellipse cx="-4" cy="-41" rx="30" ry="7" fill="#F1E2C8"/>${leg(-22,ph)}${leg(26,ph+Math.PI)}<g transform="rotate(${F(hb*70)} 28 -58)"><path d="M24 -62 Q38 -80 38 -100 L50 -102 Q52 -80 36 -52Z" fill="${col}"/><ellipse cx="48" cy="-104" rx="13" ry="8" fill="${col}"/><path d="M42 -110 L40 -122 L47 -111Z M50 -111 L52 -123 L55 -110Z" fill="${dk}"/><ellipse cx="58" cy="-103" rx="5" ry="5" fill="#3A2A22"/><circle cx="48" cy="-107" r="2" fill="#111"/></g><path d="M-44 -56 Q${F(-54+3*Math.sin(ph*2))} -48 -47 -40" stroke="${col}" stroke-width="7" fill="none" stroke-linecap="round"/></g>`}
function mule(x,y,s,a,o={}){const col=o.col||'#6B4A2C',dk=mix(col,'#000',.3);const graze=(Math.sin(a*.4+x)+1)/2;
 return `<g transform="translate(${F(x)} ${F(y)}) scale(${F(s*(o.dir||1))} ${F(s)})"><ellipse cx="0" cy="2" rx="46" ry="7" fill="#000" opacity=".2"/><path d="M-30 -44 L-32 0 M-20 -44 L-18 0" stroke="${dk}" stroke-width="8" stroke-linecap="round"/><path d="M-44 -60 Q${F(-58+6*Math.sin(a*3))} -40 ${F(-52+8*Math.sin(a*3))} -22" stroke="${dk}" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-58" rx="46" ry="22" fill="${col}"/><rect x="-28" y="-90" width="44" height="28" rx="6" fill="#B0773A"/><rect x="-32" y="-70" width="52" height="8" rx="3" fill="#8B5A2B"/><path d="M-20 -90 q20 -14 36 0" stroke="#6B4A2C" stroke-width="3" fill="none"/><path d="M24 -44 L26 0 M34 -44 L34 0" stroke="${col}" stroke-width="8" stroke-linecap="round"/><g transform="rotate(${F(graze*48)} 36 -62)"><path d="M32 -68 L52 -92 L64 -84 L46 -56Z" fill="${col}"/><ellipse cx="64" cy="-86" rx="17" ry="10" transform="rotate(25 64 -86)" fill="${col}"/><path d="M54 -98 L49 ${F(-122+3*Math.sin(a*5))} L58 -100Z M60 -98 L64 -122 L66 -98Z" fill="${col}"/><circle cx="66" cy="-92" r="2" fill="#111"/></g></g>`}
function puma(x,y,s,a){const h=Math.sin(a*1.3)*.5+.5;return `<g transform="translate(${F(x)} ${F(y)}) scale(${s})"><path d="M-70 -14 Q-112 -18 -118 -46 Q${F(-114+4*Math.sin(a*2))} -56 -106 -46 Q-98 -28 -70 -24Z" fill="#9C744A"/><ellipse cx="-20" cy="-30" rx="58" ry="22" fill="#B58A5A"/><ellipse cx="-20" cy="-20" rx="44" ry="9" fill="#D8BF98"/><rect x="-64" y="-24" width="14" height="24" rx="6" fill="#A27A4E"/><rect x="8" y="-24" width="14" height="24" rx="6" fill="#A27A4E"/><g transform="rotate(${F(10+h*22)} 34 -34)"><ellipse cx="52" cy="-32" rx="21" ry="16" fill="#B58A5A"/><circle cx="44" cy="-47" r="5" fill="#8E6A42"/><circle cx="58" cy="-47" r="5" fill="#8E6A42"/><ellipse cx="68" cy="-28" rx="8" ry="6" fill="#E6D3B3"/><circle cx="58" cy="-35" r="2.4" fill="#222"/></g></g>`}

// ---- props ----
function lenga(x,y,h,col,o={}){const r=rng(o.seed!=null?o.seed*97+11:Math.round(x*7+h));let g=`<path d="M${F(x-6)} ${F(y)} L${F(x-3)} ${F(y-h*.55)} L${F(x+3)} ${F(y-h*.55)} L${F(x+6)} ${F(y)}Z" fill="${o.trunk||'#2B2118'}"/><path d="M${F(x)} ${F(y-h*.45)} L${F(x-h*.18)} ${F(y-h*.7)} M${F(x)} ${F(y-h*.5)} L${F(x+h*.2)} ${F(y-h*.72)}" stroke="${o.trunk||'#2B2118'}" stroke-width="4"/>`;
 const sw=o.a!=null?Math.sin(o.a*1.2+x*.01)*2:0;
 for(let i=0;i<6;i++){const cx=x+(r()-.5)*h*.55+sw*(i%2?1:-1),cy=y-h*.55-r()*h*.42,rx=h*(.16+r()*.12),ry=h*(.1+r()*.07);const c=o.cols?o.cols[i%o.cols.length]:col;g+=`<ellipse cx="${F(cx)}" cy="${F(cy)}" rx="${F(rx)}" ry="${F(ry)}" fill="${c}"/>`}
 return g}
function boulder(x,y,w,h,col,seed){const r=rng(seed);const pts=[];const n=9;for(let i=0;i<=n;i++){const ang=Math.PI*(i/n);const rr=1-.12*r();pts.push([x-Math.cos(ang)*w*rr,y-Math.sin(ang)*h*rr])}pts.push([x+w,y+h*.25],[x-w,y+h*.25]);return `<path d="${P(pts)}" fill="${col}"/><path d="${P(pts.slice(2,7).concat([[x+w*.25,y-h*.35],[x-w*.4,y-h*.35]]))}" fill="#fff" opacity=".08"/><ellipse cx="${F(x)}" cy="${F(y+h*.2)}" rx="${F(w*1.05)}" ry="${F(h*.12)}" fill="#000" opacity=".18"/>`}
function van(x,y,s,a,o={}){const wr=(o.roll||0)*57;const wheel=cx=>`<g transform="translate(${cx} -16)"><circle r="21" fill="#1B1B1F"/><circle r="11" fill="#9AA3AD"/><g transform="rotate(${F(wr)})"><path d="M-10 0 H10 M0 -10 V10" stroke="#5E6670" stroke-width="3"/></g></g>`;const bb=o.bounce?Math.sin(a*14)*1.2:0;
 return `<g transform="translate(${F(x)} ${F(y)}) scale(${s})"><ellipse cx="0" cy="2" rx="150" ry="10" fill="#000" opacity=".22"/><g transform="translate(0 ${F(bb)})"><path d="M-150 -24 L-150 -66 Q-148 -78 -128 -84 L-60 -118 Q-50 -122 -30 -122 L118 -122 Q140 -122 146 -104 L152 -60 L152 -24 Q152 -14 140 -14 L-140 -14 Q-150 -14 -150 -24Z" fill="#A9B4BF"/><path d="M-150 -40 H152" stroke="#8A96A2" stroke-width="3"/><path d="M-118 -84 L-62 -112 L-40 -112 L-40 -84Z" fill="#2E3B48"/><rect x="-32" y="-112" width="58" height="30" rx="4" fill="#2E3B48"/><rect x="32" y="-112" width="58" height="30" rx="4" fill="#2E3B48"/><rect x="96" y="-112" width="44" height="30" rx="4" fill="#2E3B48"/><circle cx="-62" cy="-92" r="8" fill="${PEOPLE.C.skin}"/><circle cx="-2" cy="-92" r="8" fill="${PEOPLE.W.skin}"/><path d="M-10 -96 q8 -10 16 0z" fill="${PEOPLE.W.hat}"/><circle cx="58" cy="-92" r="8" fill="${PEOPLE.K.skin}"/><path d="M50 -96 q8 -10 16 0z" fill="${PEOPLE.K.hat}"/><circle cx="116" cy="-92" r="8" fill="${PEOPLE.A.skin}"/><path d="M108 -96 q8 -10 16 0z" fill="${PEOPLE.A.hat}"/><path d="M28 -80 V-20" stroke="#8A96A2" stroke-width="2"/><rect x="-148" y="-52" width="12" height="10" rx="2" fill="#F2D06A"/><rect x="142" y="-52" width="10" height="10" rx="2" fill="#C2341E"/>${wheel(-92)}${wheel(98)}</g></g>`}

// ================= SCENES =================
const SC={};
// ---------- C1: El Chaltén at 1 a.m., the trailhead ----------
SC.c1=(t,a,I)=>{UID=0;let s=skyG(['#02040B','#081126','#121F3A']);
 s+=stars(seg(t,3,9),a)+moon(1290,140,seg(t,4,10),30)+clouds(a,180,'#1B2846',.5*seg(t,4,10),3,4,6);
 s+=chalten(820,470,.52,{base:'#1A2340',shade:'#0B1020',snow:'#B9C6E6',snowOp:.3,skirt:'#121A30'});
 s+=`<path d="${fnPath(x=>470+18*wav(x,1),0,W,900)}" fill="#0F1729"/>`;
 // town on the plain (ground y=585)
 s+=`<rect x="0" y="585" width="${W}" height="320" fill="#0C1322"/>`;
 const houses=[[1020,0],[1110,6],[1210,-4],[1300,4],[1400,-2],[1490,6]];
 houses.forEach(([hx2,dy],i)=>{const by=588+dy;s+=`<rect x="${hx2}" y="${by-52}" width="74" height="52" fill="#141E31"/><path d="M${hx2-8} ${by-52} L${hx2+37} ${by-84} L${hx2+82} ${by-52}Z" fill="#1A253B"/>`;const on=i%2==0||(i==3&&Math.sin(a*.3)>0);if(on)s+=`<rect x="${hx2+26}" y="${by-38}" width="18" height="16" fill="#F2B45A" opacity="${(.75+.2*Math.sin(a*2+i)).toFixed(2)}"/><rect x="${hx2+20}" y="${by-44}" width="30" height="30" fill="#F2B45A" opacity=".08"/>`;
  if(i==1||i==4){for(let k=0;k<4;k++){const q=(a*.25+k/4)%1;s+=`<circle cx="${F(hx2+60+q*30)}" cy="${F(by-90-q*70)}" r="${F(6+q*12)}" fill="#2A3550" opacity="${O(.5*(1-q))}"/>`}s+=`<rect x="${hx2+54}" y="${by-96}" width="10" height="22" fill="#1A253B"/>`}});
 s+=`<rect x="980" y="520" width="6" height="68" fill="#1E2A40"/><circle cx="983" cy="520" r="6" fill="#F7D08A"/><path d="M983 524 L940 588 L1026 588Z" fill="#F7D08A" opacity=".08"/>`;
 // foreground: road + creek
 s+=`<path d="${fnPath(x=>690+6*wav(x,4),0,W,900)}" fill="#182031"/>`;
 const R=rng(9);for(let i=0;i<70;i++){s+=`<circle cx="${F(R()*W)}" cy="${F(700+R()*70)}" r="${F(1+R()*2)}" fill="#2A3346"/>`}
 s+=`<path d="${fnPath(x=>790+10*wav(x,7),0,W,900)}" fill="#0E2A33"/>`;
 for(let i=0;i<7;i++){const x=((i*260+a*38)%1800)-100;s+=`<path d="M${F(x)} ${F(820+i%3*12)} q40 -6 80 0" stroke="#4E8F9A" stroke-width="2.5" fill="none" opacity=".55"/>`}
 // trailhead sign (posts stand on ground y=705)
 const SX=380;s+=`<g><rect x="${SX-76}" y="610" width="10" height="95" fill="#5B4430"/><rect x="${SX+66}" y="610" width="10" height="95" fill="#5B4430"/><rect x="${SX-120}" y="548" width="240" height="78" rx="6" fill="#7A5230"/><rect x="${SX-114}" y="554" width="228" height="66" rx="4" fill="none" stroke="#5B3A20" stroke-width="2"/><text x="${SX}" y="574" text-anchor="middle" font-family="Atkinson" font-size="12" font-weight="700" fill="#F3E3C4" letter-spacing="1">PARQUE NACIONAL LOS GLACIARES</text><text x="${SX}" y="596" text-anchor="middle" font-family="Atkinson" font-size="18" font-weight="800" fill="#FBF6EE">Laguna de los Tres</text><text x="${SX}" y="614" text-anchor="middle" font-family="Atkinson" font-size="13" fill="#F3E3C4">↑ 10 km</text></g>`;
 s+=`<path d="M${SX-40} 705 Q${SX-140} 690 ${SX-260} 700" stroke="#2A3346" stroke-width="26" fill="none" stroke-linecap="round" opacity=".8"/>`;
 // the four
 const walk1=seg(t,40,56),walk2=seg(t,62.5,75);const walking=(t>40&&t<56)||(t>62.5);
 const xs={W:L(860,560,walk1)-L(0,520,walk2),K:L(960,640,walk1)-L(0,520,walk2),C:L(1060,720,walk1)-L(0,520,walk2),A:L(1160,800,walk1)-L(0,520,walk2)};
 const on={W:9,K:11.2,C:13.4,A:15.6};const order=['A','C','K','W'];
 order.forEach((p,i)=>{const lit=t>on[p];s+=person(xs[p],752+(i%2)*6,1.55,p,{pose:walking?'walk':'stand',ph:t*5.4+i*1.1,dir:-1,lamp:lit,beamA:12,beamLen:240,beamW:55,beamOp:.7,dark:lit?.25:.6,breath:!walking,a});
  if(lit&&t<on[p]+.35)s+=`<circle cx="${F(xs[p]-25)}" cy="${F(752-135)}" r="30" fill="#FFF3C4" opacity="${O(1-(t-on[p])/.35)}"/>`});
 if(t>22&&t<28)s=s; // shiver handled by breath
 const spots={sendero:[SX,585,90,'el sendero','the trail'],rio:[200,825,80,'el río','the river'],katy:[xs.K-20,680,55,'Katy','Katy']};
 // headlamp search darkness
 if(I&&I.lamp){const id=uid('dm');s+=`<defs><radialGradient id="${id}g"><stop offset="0" stop-color="#000"/><stop offset=".6" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient><mask id="${id}"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="${F(I.lamp.x)}" cy="${F(I.lamp.y)}" r="190" fill="url(#${id}g)"/></mask></defs><rect width="${W}" height="${H}" fill="#01030A" opacity=".95" mask="url(#${id})"/>`}
 s+=`<rect width="${W}" height="${H}" fill="#000" opacity="${O(1-seg(t,0,3))}"/>`;
 return {svg:s,spots}};

// ---------- C2: the cliffside trail ----------
function c2scroll(t){const v=44;const segs=[[0,38],[57,74],[90,200]];let d=0;for(const [a0,b0] of segs)d+=Math.max(0,Math.min(t,b0)-a0);return d*v}
SC.c2=(t,a)=>{UID=0;const sc=c2scroll(t);const stopped=(t>38&&t<57)||(t>74&&t<90);
 let s=skyG(['#03060F','#0A1530','#16264A'])+stars(1,a)+moon(250,120,1,30)+clouds(a,150,'#1E2C4E',.45,5,4,5);
 const mx=1080-sc*.03;
 s+=chalten(mx,560,.95,{base:'#2A3656',shade:'#141B30',snow:'#D3DDF2',snowOp:.55,skirt:'#1E2944'});
 // glacier under the massif
 s+=`<path d="M${F(mx-330)} 540 Q${F(mx-120)} 520 ${F(mx+80)} 546 Q${F(mx+260)} 530 ${F(mx+380)} 552 L${F(mx+420)} 600 L${F(mx-380)} 600Z" fill="#AFC0DE" opacity=".55"/>`;
 // far side of the valley + valley floor haze
 s+=`<path d="${fnPath(x=>570+22*wav(x+sc*.06,2),0,W,900)}" fill="#18233A"/>`;
 s+=`<rect x="0" y="600" width="${W}" height="80" fill="#1E2C48" opacity=".35"/>`;
 // our slope above the trail (left side) with lengas rooted on it
 const up=x=>600-Math.max(0,(520-x))*.35;
 s+=`<path d="${fnPath(x=>Math.min(612,up(x)),0,W,700)}" fill="#141D2C"/>`;
 const R=rng(4);let trees='';for(let k=0;k<12;k++){const wx=k*330+R()*120;const x=((wx-sc*.85)%3960+3960)%3960-200;const base=612;const h=150+R()*70;
  // trees only on the uphill side of the trail; red leaves only where a headlamp touches them
  const lit=t>63&&t<95&&x>380&&x<1250;const red=lit?seg(t,63,70):0;trees+=lenga(x,base,h,mix('#16281C','#B8321E',red*(.55+.35*R())),{a,trunk:'#1E1712'})}
 s+=trees;
 // trail ledge
 s+=`<path d="M0 612 L${W} 612 L${W} 650 L0 650Z" fill="#4A3F33"/><path d="M0 612 L${W} 612" stroke="#5E5244" stroke-width="4"/>`;
 // trail edge stones
 for(let k=0;k<16;k++){const x=((k*140-sc)%2240+2240)%2240-160;s+=`<ellipse cx="${F(x)}" cy="648" rx="${F(14+k%3*6)}" ry="7" fill="#3A322A"/>`}
 // cliff face dropping to the river far below
 s+=`<path d="M0 650 L${W} 650 L${W} ${H} L0 ${H}Z" fill="#232B38"/>`;
 for(let k=0;k<9;k++){const x=((k*210-sc*.9)%1890+1890)%1890-150;s+=`<path d="M${F(x)} 660 l${F(30+k%3*10)} 90 l-20 110" stroke="#1A2029" stroke-width="5" fill="none" opacity=".8"/>`}
 for(let k=0;k<5;k++){s+=`<path d="M0 ${700+k*36} Q800 ${690+k*36} ${W} ${704+k*36}" stroke="#2C3544" stroke-width="2" fill="none" opacity=".5"/>`}
 s+=`<rect x="0" y="862" width="${W}" height="40" fill="#0E2630"/>`;for(let k=0;k<8;k++){const x=((k*220+a*30-sc*.3)%1760+1760)%1760-80;s+=`<path d="M${F(x)} 876 q30 -4 60 0" stroke="#7FB4BE" stroke-width="2" fill="none" opacity=".55"/>`}
 // bush with eyes, guanaco
 const bushX=1460-(sc-c2scroll(30));s+=`<ellipse cx="${F(bushX)}" cy="604" rx="96" ry="44" fill="#13221A"/><ellipse cx="${F(bushX+50)}" cy="596" rx="60" ry="34" fill="#172A1F"/>`;
 if(t>36&&t<50.2){const bl=Math.sin(a*1.5)>.96?0:1;s+=`<g opacity="${O(seg(t,36,38)*bl)}"><circle cx="${F(bushX-12)}" cy="588" r="6" fill="#E8F59A"/><circle cx="${F(bushX+14)}" cy="588" r="6" fill="#E8F59A"/></g>`}
 if(t>=50.2&&t<64){const k=seg(t,50.2,63);const gx=bushX-20+k*-40-L(0,0,k);s+=guanaco(L(bushX-10,bushX+260,seg(t,53,64)),612,1.25,1,t*4,{});}
 // the four on the trail; beams point at whatever matters
 const lookA=(t>38&&t<57)?-4:(t>63&&t<90?-22:6);
 [['A',430],['C',580],['K',730],['W',880]].forEach(([p,x],i)=>{s+=person(x,612,1.45,p,{pose:stopped?'stand':'walk',ph:t*5.2+i*1.3,lamp:true,beamA:lookA+(i-1.5)*3,beamLen:(t>38&&t<57)?bushX-x-40:340,beamW:62,beamOp:.62,dark:.32,a,phone:p=='W'&&t>75&&t<86})});
 if(t>79.6&&t<81){s+=`<rect width="${W}" height="${H}" fill="#fff" opacity="${O(1-(t-79.6)/1.4)}"/>`}
 s+=`<rect width="${W}" height="${H}" fill="#02040A" opacity=".18"/>`;
 return {svg:s,spots:{}}};

// ---------- C3: the halfway camp ----------
SC.c3=(t,a)=>{UID=0;const k=.35*seg(t,0,104);
 let s=skyG([mix('#0C1834','#24407A',k),mix('#1E3664','#5A78AE',k),mix('#3C4E7E','#A59CC4',k)])+stars(1-k*.85,a,420)+clouds(a,140,mix('#2A3A66','#7C86B8',k),.4,8,5,3);
 s+=chalten(1210,500,.55,{base:mix('#283454','#4A5678',k),shade:'#141B30',snow:'#DCE4F4',snowOp:.5,skirt:'#1E2A44'});
 // forest wall rooted at y=650
 const R=rng(11);let back='';for(let i=0;i<30;i++){const x=i*56+R()*30-20,h=170+R()*90;back+=lenga(x,652,h,mix('#16281C','#24402C',k*.8),{a,trunk:'#1B1410'})}s+=back;
 s+=`<path d="${fnPath(x=>650+5*wav(x,3),0,W,900)}" fill="${mix('#1F2A1C','#33452C',k)}"/>`;
 // the cabin (sits on y=690)
 const CX=360,CY=690;s+=`<g><rect x="${CX-150}" y="${CY-120}" width="300" height="120" fill="#6B4A2C"/>`;for(let i=0;i<8;i++)s+=`<path d="M${CX-150} ${CY-112+i*15} H${CX+150}" stroke="#4E3420" stroke-width="3"/>`;
 s+=`<path d="M${CX-178} ${CY-118} L${CX} ${CY-210} L${CX+178} ${CY-118}Z" fill="#3A2A22"/><path d="M${CX-178} ${CY-118} L${CX} ${CY-210} L${CX+178} ${CY-118}" stroke="#2A1C16" stroke-width="8" fill="none"/><rect x="${CX+70}" y="${CY-226}" width="26" height="60" fill="#4A3A30"/><rect x="${CX-40}" y="${CY-80}" width="50" height="80" fill="#3A2618"/><rect x="${CX+40}" y="${CY-92}" width="62" height="48" fill="#F2B45A" opacity="${O(.85+.1*Math.sin(a*3))}"/><path d="M${CX+71} ${CY-92} V${CY-44} M${CX+40} ${CY-68} H${CX+102}" stroke="#4E3420" stroke-width="4"/><rect x="${CX+20}" y="${CY-112}" width="102" height="88" fill="#F2B45A" opacity=".08"/></g>`;
 for(let i=0;i<6;i++){const q=(a*.18+i/6)%1;s+=`<circle cx="${F(CX+83+q*60+10*Math.sin(q*6))}" cy="${F(CY-236-q*160)}" r="${F(8+q*22)}" fill="#C9D3E6" opacity="${O(.45*(1-q))}"/>`}
 // tents on the ground among the trees
 [[930,700,'#CF4616'],[1110,694,'#357889'],[1300,702,'#C79B4E'],[1480,696,'#9B3B5A']].forEach(([x,y,c])=>{const fl=Math.sin(a*2+x)*1.5;s+=`<path d="M${x-90} ${y} L${x} ${y-96+fl} L${x+90} ${y}Z" fill="${mix(c,'#0C1834',.35-.25*k)}"/><path d="M${x} ${y-96+fl} L${x+90} ${y} L${x+30} ${y}Z" fill="#000" opacity=".2"/><path d="M${x-14} ${y} L${x} ${y-50} L${x+14} ${y}Z" fill="#000" opacity=".35"/><path d="M${x} ${y-96} L${x-130} ${y+2} M${x} ${y-96} L${x+130} ${y+2}" stroke="#C9D3E6" stroke-width="1" opacity=".4"/><ellipse cx="${x}" cy="${y+3}" rx="96" ry="6" fill="#000" opacity=".2"/>`});
 // hitching post + mules
 s+=`<rect x="590" y="640" width="12" height="78" fill="#4E3420"/><path d="M596 656 L650 680 M596 660 L760 690" stroke="#C9B48A" stroke-width="2" opacity=".7"/>`;
 s+=mule(680,730,1.05,a,{col:'#6B4A2C'})+mule(800,742,1,a+1.7,{col:'#4A3A2C'});
 // creek in front
 s+=`<path d="${fnPath(x=>812+8*wav(x,9),0,W,900)}" fill="#2D6473"/>`;for(let i=0;i<9;i++){const x=((i*190+a*48)%1900)-150;s+=`<path d="M${F(x)} ${F(842+i%3*14)} q36 -6 72 0" stroke="#A9D6DC" stroke-width="2.5" fill="none" opacity=".55"/>`}
 for(let i=0;i<6;i++)s+=boulder(140+i*260,832+(i%2)*14,26,16,'#4A4E58',40+i);
 // log + snacks + trash bag
 s+=`<rect x="1000" y="760" width="280" height="26" rx="13" fill="#6B4A2C"/><circle cx="1000" cy="773" r="13" fill="#8B6A46"/>`;
 const SN=[1135,756];s+=`<rect x="${SN[0]-26}" y="${SN[1]-8}" width="52" height="10" rx="3" fill="#EFE2CE"/><circle cx="${SN[0]-12}" cy="${SN[1]-12}" r="8" fill="#D9A866"/><circle cx="${SN[0]+6}" cy="${SN[1]-12}" r="8" fill="#C9944E"/>`;
 const BT=[1300,768];s+=`<rect x="${BT[0]-7}" y="${BT[1]-34}" width="14" height="34" rx="5" fill="#8FC7CF"/><rect x="${BT[0]-5}" y="${BT[1]-40}" width="10" height="7" rx="2" fill="#357889"/>`;
 const TB=[1360,800];s+=`<path d="M${TB[0]-24} ${TB[1]} Q${TB[0]-32} ${TB[1]-40} ${TB[0]} ${TB[1]-46} Q${TB[0]+32} ${TB[1]-40} ${TB[0]+24} ${TB[1]}Z" fill="#2B2F36"/><path d="M${TB[0]-6} ${TB[1]-46} L${TB[0]} ${TB[1]-58} L${TB[0]+6} ${TB[1]-46}" stroke="#2B2F36" stroke-width="5" fill="none"/>`;
 // people: K, A, C sit on the log and eat; W sits at the creek
 const eat=(o)=>Math.max(0,Math.sin(a*1.6+o));const eating=t>20&&t<60;
 s+=person(1040,786,1.35,'K',{pose:'sit',eat:eating?eat(0):0,a,breath:true,lamp:t<14,beamOp:.25,beamLen:120});
 s+=person(1180,786,1.35,'A',{pose:'sit',eat:eating?eat(2):0,a,breath:true,dir:-1});
 s+=person(1250,786,1.35,'C',{pose:'sit',eat:eating?eat(4):0,a,breath:true,dir:-1});
 const feet=t>38;s+=person(880,806,1.35,'W',{pose:'sit',a,breath:true,eat:(!feet&&eating)?eat(1):0});
 if(feet){s+=`<g opacity="${O(seg(t,38,40))}"><ellipse cx="925" cy="820" rx="${F(26+8*Math.sin(a*3))}" ry="5" fill="none" stroke="#DCEBEE" stroke-width="2.5"/><ellipse cx="925" cy="820" rx="${F(46+10*Math.sin(a*3+1))}" ry="9" fill="none" stroke="#DCEBEE" stroke-width="2" opacity=".5"/></g>`;if(t<43)for(let i=0;i<7;i++){const an=i/7*Math.PI,r=46*seg(t,39.5,41);s+=`<circle cx="${F(925+Math.cos(an)*r)}" cy="${F(814-Math.sin(an)*r*.8)}" r="4" fill="#DCEBEE" opacity="${O(1-seg(t,40.5,42.5))}"/>`}}
 const spots={cabana:[CX,CY-140,90,'la cabaña','the cabin'],tiendas:[1110,640,80,'las carpas','the tents'],mulas:[740,668,80,'las mulas','the mules'],rio:[520,850,70,'el río','the river'],galletas:[SN[0],SN[1]-12,34,'las galletitas','the cookies'],botella:[BT[0],BT[1]-20,30,'la botella de agua','the water bottle'],basura:[TB[0],TB[1]-22,36,'la bolsa de basura','the trash bag']};
 return {svg:s,spots}};

// ---------- C4: the last kilometer ----------
const gC4=x=>960-.48*x+26*Math.sin(x/170)+10*Math.sin(x/53);
function c4W(t){return L(300,1700,cl(t/97))+18*Math.sin(t*1.2)}
SC.c4=(t,a)=>{UID=0;const dawn=seg(t,55,100);const wx=c4W(t),wy=gC4(wx);const camX=640-wx,camY=650-wy;
 let s=skyG([mix('#0B1430','#1E2E62',dawn),mix('#1E2B55','#5A5E9A',dawn),mix('#3A3F6A','#E3A27E',dawn)])+stars(.75*(1-dawn),a,520);
 s+=`<path d="${fnPath(x=>560+40*wav(x,5)+camY*.08,0,W,900)}" fill="${mix('#141C34','#2A3058',dawn)}"/>`;
 s+=`<g transform="translate(${F(camX)} ${F(camY)})">`;
 s+=`<path d="${fnPath(gC4,-400,2600,2200,12)}" fill="${mix('#2E333F','#4A4650',dawn)}"/>`;
 const R=rng(21);let rocks='';const rockList=[];for(let i=0;i<70;i++){const x=-300+i*42+R()*30;const w=18+R()*60,h=14+R()*40;const col=['#4A505C','#565C68','#3F4450','#5E5A54','#545058'][i%5];rockList.push([x,w,h,col,100+i])}
 rockList.forEach(([x,w,h,col,sd])=>{rocks+=boulder(x,gC4(x)+h*.2,w,h,mix(col,'#8A7A90',dawn*.3),sd)});s+=rocks;
 for(let i=0;i<12;i++){const x=200+i*180;const y=gC4(x);s+=`<g transform="translate(${x} ${F(y+2)})"><ellipse cx="0" cy="0" rx="14" ry="5" fill="#6A6460"/><ellipse cx="0" cy="-7" rx="10" ry="5" fill="#77706A"/><ellipse cx="0" cy="-13" rx="6" ry="4" fill="#857D76"/></g>`}
 // pick-stop rocks: placed on the slope just ahead of William
 let spots={};
 const setRocks=(baseX,defs)=>{defs.forEach(([id,dx,w,h,col,lab])=>{const x=baseX+dx,y=gC4(x);s+=boulder(x,y+h*.2,w,h,col,300+dx);spots[id]=[x+camX,y-h*.5+camY,Math.max(w,h)*.9,lab,'']})};
 if(t>57&&t<=60.2)setRocks(c4W(60),[['rS',110,24,18,'#6A5440','la roca pequeña'],['rB',230,78,62,'#6A5440','la roca grande'],['rG2',360,40,30,'#8E939C','la roca gris']]);
 if(t>66&&t<=70.2)setRocks(c4W(70),[['rB2',110,70,54,'#6A5440','la roca grande'],['rG',240,42,32,'#9CA2AB','la roca gris'],['rS2',350,26,20,'#6A5440','la roca pequeña']]);
 // climbers
 const kx=wx-95;s+=person(kx,gC4(kx)+4,1.4,'K',{pose:'climb',ph:t*2.6+1.6,lamp:dawn<.75,beamA:-30,beamLen:200,beamOp:.4*(1-dawn),dark:.25*(1-dawn),breath:true,a});
 s+=person(wx,wy+4,1.4,'W',{pose:'climb',ph:t*2.6,lamp:dawn<.75,beamA:-30,beamLen:200,beamOp:.4*(1-dawn),dark:.25*(1-dawn),breath:true,a});
 const run=seg(t,38,58);const ax=wx+140+run*900,cx=wx+80+run*860;if(t<60){s+=person(ax,gC4(ax)+4,1.4,'A',{pose:t>38?'run':'climb',ph:t*(t>38?8:2.6),lamp:true,beamA:-28,beamLen:170,beamOp:.4,dark:.25,a})+person(cx,gC4(cx)+4,1.4,'C',{pose:t>38?'run':'climb',ph:t*(t>38?8:2.6)+2,lamp:true,beamA:-28,beamLen:170,beamOp:.4,dark:.25,a})}
 s+='</g>';
 // progress to the lagoon
 const prog=cl((wx-300)/1400);s+=`<g transform="translate(1530 150)"><text x="0" y="-18" text-anchor="middle" font-family="Atkinson" font-weight="800" font-size="15" fill="#FBF6EE">Laguna</text><rect x="-7" y="0" width="14" height="420" rx="7" fill="#0F1923" opacity=".6"/><rect x="-7" y="${F(420-420*prog)}" width="14" height="${F(420*prog)}" rx="7" fill="#CF4616"/><circle cx="0" cy="${F(420-420*prog)}" r="11" fill="#FBF6EE"/><circle cx="0" cy="${F(420-420*prog)}" r="6" fill="#357889"/></g>`;
 return {svg:s,spots}};

// ---------- C5: sunrise at Laguna de los Tres ----------
SC.c5=(t,a)=>{UID=0;const bl=seg(t,6,45),dy=seg(t,45,95);
 const sky=[mix(mix('#05070F','#1A2C58',bl),'#6E98CE',dy),mix(mix('#0E1834','#4A6496',bl),'#B7CBE6',dy),mix(mix('#1C2A4A','#B69AB8',bl),'#F2D2B8',dy)];
 let s=skyG(sky)+stars(1-seg(t,25,55),a,500);
 const mxM=L(1360,1400,seg(t,0,110)),myM=L(300,380,seg(t,0,110));s+=moon(mxM,myM,1-.55*dy,22);
 const red=seg(t,45,56),org=seg(t,54,62),gold=seg(t,61,70);const gc=[mix(mix('#F2783A','#FF9A3C',org),'#FFD36A',gold),mix(mix('#D9482A','#F28A30',org),'#F7B046',gold),mix(mix('#A8322A','#D9602A',org),'#E0902A',gold)];
 s+=clouds(a,150,mix('#3A4A78',mix('#F29A8A','#FFE2B0',gold),red),.55,12,5,3);
 const push=1+.06*seg(t,40,95);s+=`<g transform="translate(800 470) scale(${F(push)}) translate(-800 -470)">`;
 // side peaks (also catch the light at their tips)
 s+=`<path d="M-50 560 L80 380 L140 420 L200 330 L250 400 L330 300 L380 380 L470 470 L500 560Z" fill="${mix('#20283C','#7A6E78',dy)}"/><path d="M80 380 L140 420 L200 330 L250 400 L330 300 L380 380 L340 340 L300 330 L250 360 L200 345 L150 400Z" fill="${gc[1]}" opacity="${O(red*.75)}"/>`;
 s+=`<path d="M1100 560 L1180 430 L1240 470 L1300 400 L1380 460 L1460 420 L1650 560Z" fill="${mix('#20283C','#7A6E78',dy)}"/><path d="M1180 430 L1240 470 L1300 400 L1380 460 L1460 420 L1420 440 L1380 448 L1300 418 L1240 452Z" fill="${gc[1]}" opacity="${O(red*.75)}"/>`;
 s+=chalten(800,560,1,{base:mix('#2A3142','#5A5868',dy),shade:'#141826',snow:'#EEF2F8',snowOp:.35+.4*dy,skirt:mix('#232A3A','#4A4A58',dy),glow:{k:seg(t,45,72),c:gc,op:red}});
 // glacier
 s+=`<path d="M460 560 Q620 520 780 548 Q940 520 1140 556 L1180 610 Q960 590 800 604 Q600 590 430 612Z" fill="${mix('#9FB0CC','#F2F6FA',dy)}"/>`;
 for(let i=0;i<10;i++)s+=`<path d="M${520+i*62} ${574+i%3*6} l14 18" stroke="#7A90B0" stroke-width="2" opacity=".6"/>`;
 // moraine knoll (dark, left of center)
 s+=`<path d="M300 700 L420 590 L520 560 L600 600 L700 620 L760 700Z" fill="${mix('#1E1A1C','#5A4638',dy)}"/><path d="M420 590 L520 560 L600 600 L560 610 L480 600Z" fill="#000" opacity=".2"/>`;
 // lagoon with reflection
 const lid=uid('lk');s+=`<defs><clipPath id="${lid}"><path d="M420 690 Q800 640 1250 684 Q1230 752 820 762 Q470 756 420 690Z"/></clipPath></defs><path d="M420 690 Q800 640 1250 684 Q1230 752 820 762 Q470 756 420 690Z" fill="${mix('#163640','#3FB2B4',dy)}"/>`;
 s+=`<g clip-path="url(#${lid})" opacity="${O(.18+.25*red)}"><g transform="translate(0 1336) scale(1 -1)">${chalten(800,660,.55,{base:mix('#2A3142','#5A5868',dy),shade:'#141826',snow:'#fff',snowOp:.2,glow:{k:seg(t,45,72),c:gc,op:red}})}</g></g>`;
 for(let i=0;i<5;i++){const x=520+i*150+10*Math.sin(a+i);s+=`<path d="M${F(x)} ${700+i%2*24} q30 -3 60 0" stroke="#D8F0F0" stroke-width="2" fill="none" opacity=".45"/>`}
 // shore
 s+=`<path d="M0 760 Q200 720 420 740 Q800 780 1250 740 Q1450 720 1600 740 L1600 900 L0 900Z" fill="${mix('#262830','#6E665E',dy)}"/>`;
 // other hikers arrive along the right shore
 const n=Math.floor(1+11*seg(t,20,100));const R=rng(33);const xs=[];for(let i=0;i<12;i++)xs.push([1000+R()*480,742+R()*26,['X1','X2','X3','X4','X5'][i%5]]);
 xs.slice(0,n).sort((p,q)=>p[1]-q[1]).forEach(([x,y,p],i)=>{s+=person(x,y,.62,p,{a,dark:.4*(1-dy),dir:i%2?1:-1})});
 // foreground rocks + our four
 s+=`<path d="M0 820 Q140 780 300 800 Q460 776 560 820 L600 900 L0 900Z" fill="${mix('#1A1C24','#3E3A36',dy)}"/><path d="M1000 900 L1060 820 Q1200 784 1340 810 Q1480 784 1600 806 L1600 900Z" fill="${mix('#1A1C24','#3E3A36',dy)}"/><path d="M560 900 Q690 810 860 822 Q980 812 1050 900Z" fill="${mix('#22242C','#48443E',dy)}"/>`;
 const lampK=1-seg(t,40,55);[['W',660,842],['K',740,850],['C',880,846],['A',960,852]].forEach(([p,x,y])=>{s+=backSit(x,y,1.25,p,a,{dk:.4*(1-dy),lamp:lampK})});
 if(t>72){const hx3=L(1700,1150,seg(t,72,78));s+=person(hx3,846,1.3,'X2',{pose:t<78?'walk':'stand',ph:t*5,dir:-1,a,wave:t>78&&t<82,dark:.2*(1-dy)})}
 s+='</g>';
 s+=`<rect width="${W}" height="${H}" fill="#05070F" opacity="${O(.25*(1-bl))}"/>`;
 const S=chaltenSummit(800,560,1);const pk=(x,y)=>[800+(x-800)*push,470+(y-470)*push];
 const sp={chalten:[...pk(S[0],S[1]+40),60,'el Chaltén (Fitz Roy)','the mountain'],laguna:[...pk(830,712),80,'la laguna','the lagoon'],glaciar:[...pk(960,570),60,'el glaciar','the glacier'],luna:[mxM,myM,40,'la luna','the moon'],amigos:[...pk(810,790),80,'mis amigos','my friends'],gente:[...pk(1240,735),70,'los excursionistas','the hikers']};
 return {svg:s,spots:sp}};

// ---------- C6: the way down, the puma, the van ----------
const gC6=x=>520+.2*x+12*Math.sin(x/140);
SC.c6=(t,a)=>{UID=0;const road=seg(t,57,62);let s='';
 if(road<1){const prog=t<38?t*46:(38*46+Math.max(0,t-46)*40);const camX=420-(400+prog);
  let f=skyG(['#4F86C6','#9CC0E4','#E2EEF4'])+clouds(a,110,'#FFFFFF',.8,14,6,6);
  // condor
  const cx=(a*40)%2200-300,cy=180+30*Math.sin(a*.5);f+=`<path d="M${F(cx-46)} ${F(cy+6*Math.sin(a*2))} Q${F(cx-20)} ${F(cy-8)} ${F(cx)} ${F(cy)} Q${F(cx+20)} ${F(cy-8)} ${F(cx+46)} ${F(cy+6*Math.sin(a*2))}" stroke="#1A1A1E" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="${F(cx)}" cy="${F(cy-1)}" r="4" fill="#EFE2CE"/>`;
  f+=chalten(1300+camX*.04,470,.6,{base:'#8A90A0',shade:'#5A606E',snow:'#fff',snowOp:.55,skirt:'#6E8A6A'});
  f+=`<path d="${fnPath(x=>470+30*wav(x-camX*.2,6),0,W,900)}" fill="#6E8A6A"/>`;
  f+=`<g transform="translate(${F(camX)} 0)">`;
  // forest band above the trail (rooted on the slope)
  const R=rng(5);for(let i=0;i<60;i++){const x=i*70+R()*40-200;const y=gC6(x)-40;const h=120+R()*80;const autumn=R()<.18;f+=lenga(x,y,h,autumn?['#B8541E','#C9762A'][i%2]:['#3F6B3A','#4C7A3A','#36603A'][i%3],{a,trunk:'#4A3A2C'})}
  f+=`<path d="${fnPath(x=>gC6(x)-40,-400,4600,1400)}" fill="#7A8A5A"/><path d="${fnPath(x=>gC6(x)+10,-400,4600,1400)}" fill="#A08A62"/><path d="${fnPath(x=>gC6(x)+60,-400,4600,1400)}" fill="#6E7E50"/>`;
  // uphill traffic (other hikers) on the trail
  const ups=['X1','X2','X3','X4','X5','X1','X3','X2','X4'];if(t<40){ups.forEach((p,i)=>{const x=800+i*260-((t*58)%2600)+ (i%2)*40+prog;const xx=((x%3200)+3200)%3200+(400+prog)-1400;f+=person(xx,gC6(xx)+30,1.15,p,{pose:'walk',ph:t*5+i,dir:-1,a})})}
  // puma across the gully (off trail)
  const PX=400+38*46+700,PY=gC6(PX)-110;if(t>24){f+=`<path d="M${PX-200} ${PY+30} Q${PX-60} ${PY-30} ${PX+40} ${PY-10} Q${PX+160} ${PY-20} ${PX+220} ${PY+40}Z" fill="#8A8478"/><ellipse cx="${PX+40}" cy="${PY+2}" rx="56" ry="13" fill="#B8865A"/><ellipse cx="${PX+30}" cy="${PY+6}" rx="70" ry="10" fill="#7A8A5A"/>`+puma(PX-40,PY+10,1.05,a)+`<path d="M${PX-160} ${PY+36} q20 -30 40 0 q20 -26 40 0 q20 -30 40 0" fill="#5E7A4A"/>`}
  // our four, walking down
  const st=t>=38&&t<46;['A','C','K','W'].forEach((p,i)=>{const x=400+prog-i*120;f+=person(x,gC6(x)+30,1.35,p,{pose:st?'stand':'walk',ph:t*5+i*1.2,a})});
  f+='</g>';
  s+=`<g opacity="${O(1-road)}">${f}</g>`;
  if(t>24&&t<58)var PSPOT=[400+38*46+700-40+camX,gC6(400+38*46+700)-130];
 }
 if(road>0){const moving=!(t>81&&t<89);const spd=t<81?1:(t<89?0:seg(t,89,93));const dist=(Math.min(t,81)-57)*260+Math.max(0,t-89)*260;
  let g=skyG(['#5A90CE','#A9C8E6','#EEF2EE'])+clouds(a,120,'#FFFFFF',.85,15,6,5);
  const sh=seg(t,57,104);g+=chalten(1280+sh*120,520,L(.55,.34,sh),{base:'#8A90A0',shade:'#5A606E',snow:'#fff',snowOp:.6,skirt:'#A6967A'});
  g+=`<path d="${fnPath(x=>520+12*wav(x+dist*.05,3),0,W,900)}" fill="#C4B08A"/>`;
  for(let i=0;i<14;i++){const x=((i*140+dist*.5)%1960)-180;g+=`<path d="M${F(x)} 590 q20 -18 40 0" fill="#A8946C"/>`}
  // guanacos grazing on the steppe + crossing herd
  [[300,600],[1150,612],[1420,596]].forEach(([x,y],i)=>{const xx=((x+dist*.35)%1900)-150;g+=guanaco(xx,y,.6,i%2?-1:1,a*2+i,{graze:true})});
  g+=`<rect y="640" width="${W}" height="130" fill="#46464C"/><path d="M0 704 H${W}" stroke="#F2D06A" stroke-width="6" stroke-dasharray="60 50" stroke-dashoffset="${F(-dist)}"/><rect y="770" width="${W}" height="130" fill="#BFA97E"/>`;
  for(let i=0;i<12;i++){const x=((i*150+dist)%1800)-100;g+=`<rect x="${F(x)}" y="784" width="6" height="44" fill="#6B4A2C"/><path d="M${F(x)} 792 h150 M${F(x)} 808 h150" stroke="#8A7A62" stroke-width="1.5"/>`}
  if(t>76&&t<94){const k=seg(t,77,92);[0,1,2].forEach(i=>{const x=380-i*70;const y=L(625,790,cl(k*1.3-i*.15));g+=guanaco(x,y,.8,1,a*5+i,{})})}
  const roll=dist/40;g+=van(760,742,1,a,{roll,bounce:spd>0});
  if(spd>0)for(let i=0;i<5;i++){const q=(a*1.2+i/5)%1;g+=`<circle cx="${F(920+q*160)}" cy="${F(736-q*24)}" r="${F(8+q*22)}" fill="#D8C8A6" opacity="${O(.5*(1-q)*spd)}"/>`}
  s+=`<g opacity="${O(road)}">${g}</g>`}
 const spots={};if(typeof PSPOT!=='undefined'&&PSPOT)spots.puma=[PSPOT[0],PSPOT[1],70,'el puma','the puma'];
 return {svg:s,spots}};

// ---------- C7: review backdrop ----------
SC.c7=(t,a)=>{UID=0;let s=skyG(['#0B1430','#24407A','#A59CC4'])+stars(.6,a,400)+moon(1300,160,.9,26);s+=chalten(800,600,.8,{base:'#2A3656',shade:'#141B30',snow:'#D3DDF2',snowOp:.5,skirt:'#1E2944'});s+=`<path d="${fnPath(x=>600+14*wav(x,2),0,W,900)}" fill="#141D2C"/>`;return {svg:s,spots:{}}};

// ---------- picture icons for answers (120x90) ----------
const ICON={
 puma:`<g transform="translate(70 78) scale(.62)">${'PUMA'}</g>`,
};
function icon(name){const a=0;switch(name){
 case 'puma':return `<svg viewBox="0 0 140 90">${puma(78,80,.62,1)}</svg>`;
 case 'guanaco':return `<svg viewBox="0 0 140 90"><g>${guanaco(62,86,.62,1,0,{})}</g></svg>`;
 case 'zorro':return `<svg viewBox="0 0 140 90"><path d="M24 58 Q8 52 10 40 Q24 52 36 54Z" fill="#B8541E"/><path d="M10 40 Q12 34 18 38" stroke="#EFE2CE" stroke-width="5" fill="none"/><ellipse cx="62" cy="58" rx="30" ry="13" fill="#C9762A"/><ellipse cx="62" cy="64" rx="22" ry="5" fill="#EFE2CE"/><path d="M44 66 V84 M54 66 V84 M72 66 V84 M80 66 V84" stroke="#3A2A22" stroke-width="5" stroke-linecap="round"/><path d="M84 52 L104 40 L118 54 L100 62Z" fill="#C9762A"/><path d="M104 40 L106 26 L112 42Z M96 44 L94 30 L102 44Z" fill="#B8541E"/><path d="M112 52 L120 56 L110 58Z" fill="#EFE2CE"/><circle cx="106" cy="48" r="2" fill="#111"/></svg>`;
 case 'mochila':return `<svg viewBox="0 0 140 90"><rect x="44" y="18" width="52" height="64" rx="14" fill="#357889"/><rect x="52" y="44" width="36" height="24" rx="6" fill="#245866"/><path d="M56 18 Q70 4 84 18" stroke="#245866" stroke-width="6" fill="none"/><path d="M98 30 Q112 22 116 40 Q118 56 100 56Z" fill="#2B2F36"/><path d="M96 34 L80 44" stroke="#FBF6EE" stroke-width="3" stroke-dasharray="4 3"/></svg>`;
 case 'rioBasura':return `<svg viewBox="0 0 140 90"><rect x="0" y="50" width="140" height="40" fill="#2D6473"/><path d="M10 64 q20 -6 40 0 M70 74 q20 -6 40 0" stroke="#A9D6DC" stroke-width="3" fill="none"/><path d="M58 20 Q50 46 70 52 Q90 46 82 20Z" fill="#2B2F36"/><path d="M70 52 V60" stroke="#2B2F36" stroke-width="4"/></svg>`;
 case 'dejar':return `<svg viewBox="0 0 140 90"><path d="M10 78 L50 30 L90 78Z" fill="#CF4616"/><path d="M50 30 L90 78 L64 78Z" fill="#000" opacity=".2"/><path d="M96 80 Q90 50 112 46 Q134 50 128 80Z" fill="#2B2F36"/><rect x="0" y="80" width="140" height="10" fill="#33452C"/></svg>`;
 case 'foto':return `<svg viewBox="0 0 140 90">${puma(110,82,.45,1)}<rect x="22" y="24" width="30" height="48" rx="6" fill="#222"/><rect x="26" y="30" width="22" height="32" fill="#8FC7CF"/><path d="M60 46 L86 40" stroke="#CF4616" stroke-width="3" stroke-dasharray="5 4"/></svg>`;
 case 'gritar':return `<svg viewBox="0 0 140 90"><circle cx="46" cy="46" r="26" fill="#E8BE94"/><ellipse cx="54" cy="56" rx="10" ry="12" fill="#5A2A22"/><circle cx="40" cy="38" r="3" fill="#111"/><circle cx="56" cy="38" r="3" fill="#111"/><path d="M82 30 q10 16 0 32 M96 22 q16 24 0 48 M110 14 q22 32 0 64" stroke="#CF4616" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
 case 'lejos':return `<svg viewBox="0 0 140 90"><path d="M14 46 Q34 22 54 46 Q34 70 14 46Z" fill="#FBF6EE"/><circle cx="34" cy="46" r="9" fill="#357889"/><circle cx="34" cy="46" r="4" fill="#111"/><path d="M62 46 H100" stroke="#9AA6B2" stroke-width="3" stroke-dasharray="6 6"/>${puma(124,64,.26,1)}</svg>`;
 case 'chaqueta':return `<svg viewBox="0 0 140 90"><path d="M50 12 L36 18 L20 50 L30 54 L40 34 L40 84 L100 84 L100 34 L110 54 L120 50 L104 18 L90 12 Q70 26 50 12Z" fill="#357889"/><path d="M70 22 V84" stroke="#245866" stroke-width="4"/><path d="M50 12 Q70 30 90 12" stroke="#EFE2CE" stroke-width="6" fill="none"/></svg>`;
 case 'traje':return `<svg viewBox="0 0 140 90"><path d="M36 26 H104 L98 46 Q84 52 78 76 H62 Q56 52 42 46Z" fill="#CF4616"/><path d="M36 26 H104" stroke="#B23A0F" stroke-width="6"/></svg>`;
 case 'sandalias':return `<svg viewBox="0 0 140 90"><ellipse cx="46" cy="50" rx="18" ry="34" fill="#C79B4E"/><ellipse cx="94" cy="50" rx="18" ry="34" fill="#C79B4E"/><path d="M32 36 L46 48 L60 36 M80 36 L94 48 L108 36" stroke="#245866" stroke-width="6" fill="none" stroke-linecap="round"/></svg>`;
 case 'linterna':return `<svg viewBox="0 0 140 90"><path d="M30 28 Q30 14 46 14 H94 Q110 14 110 28" stroke="#2B2F36" stroke-width="8" fill="none"/><rect x="56" y="20" width="28" height="22" rx="6" fill="#2B2F36"/><circle cx="70" cy="31" r="7" fill="#FFF3C4"/><path d="M70 38 L40 86 H100Z" fill="#FFF3C4" opacity=".7"/></svg>`;
 case 'gafas':return `<svg viewBox="0 0 140 90"><circle cx="46" cy="48" r="20" fill="#1B2433"/><circle cx="94" cy="48" r="20" fill="#1B2433"/><path d="M66 46 Q70 40 74 46 M26 44 L10 36 M114 44 L130 36" stroke="#2B2F36" stroke-width="5" fill="none"/></svg>`;
 case 'botella':return `<svg viewBox="0 0 140 90"><rect x="54" y="20" width="32" height="66" rx="10" fill="#8FC7CF"/><rect x="60" y="8" width="20" height="14" rx="4" fill="#357889"/><path d="M54 48 H86" stroke="#FBF6EE" stroke-width="3" opacity=".6"/></svg>`;
 case 'luna':return `<svg viewBox="0 0 140 90"><rect width="140" height="90" rx="10" fill="#0B1430"/><circle cx="96" cy="30" r="14" fill="#F2EDD6"/><path d="M10 82 L50 40 L70 60 L90 46 L130 82Z" fill="#1E2944"/><text x="22" y="30" font-family="Atkinson" font-weight="800" font-size="18" fill="#FBF6EE">1:00</text></svg>`;
 case 'manana':return `<svg viewBox="0 0 140 90"><rect width="140" height="90" rx="10" fill="#F2C9A0"/><circle cx="70" cy="66" r="18" fill="#FFD36A"/><path d="M0 66 L30 44 L50 56 L70 34 L92 54 L112 42 L140 62 V90 H0Z" fill="#5A5868"/><path d="M70 30 V18 M48 40 L40 32 M92 40 L100 32" stroke="#F7B046" stroke-width="4" stroke-linecap="round"/></svg>`;
 case 'tarde':return `<svg viewBox="0 0 140 90"><rect width="140" height="90" rx="10" fill="#E8925A"/><circle cx="96" cy="60" r="16" fill="#FFD36A"/><path d="M0 70 H140 V90 H0Z" fill="#B85A3A"/><text x="16" y="30" font-family="Atkinson" font-weight="800" font-size="18" fill="#FBF6EE">18:00</text></svg>`;
 case 'mediodia':return `<svg viewBox="0 0 140 90"><rect width="140" height="90" rx="10" fill="#6E98CE"/><circle cx="70" cy="30" r="16" fill="#FFD36A"/><path d="M0 72 H140 V90 H0Z" fill="#7A8A5A"/><text x="16" y="70" font-family="Atkinson" font-weight="800" font-size="18" fill="#FBF6EE">12:00</text></svg>`;
 }return ''}

// ===== v2.1 overrides: layouts moved above the caption band =====
SC.c2=(t,a)=>{UID=0;const sc=c2scroll(t);const stopped=(t>38&&t<57)||(t>74&&t<90);const TY=520;
 let s=skyG(['#03060F','#0A1530','#16264A'])+stars(1,a,440)+moon(250,110,1,28)+clouds(a,130,'#1E2C4E',.45,5,4,5);
 const mx=1060-sc*.03;
 s+=chalten(mx,470,.78,{base:'#2A3656',shade:'#141B30',snow:'#D3DDF2',snowOp:.55,skirt:'#1E2944'});
 s+=`<path d="${fnPath(x=>478+16*wav(x+sc*.05,2),0,W,900)}" fill="#18233A"/><rect x="0" y="480" width="${W}" height="40" fill="#22314F" opacity=".3"/>`;
 // uphill bank behind the trail (trees root on it)
 s+=`<path d="${fnPath(x=>TY-14-18*Math.max(0,wav(x+sc,8)),0,W,TY+6)}" fill="#151E2E"/>`;
 const R=rng(4);for(let k=0;k<12;k++){const wx=k*330+R()*120;const x=((wx-sc*.92)%3960+3960)%3960-200;const h=140+R()*70;const lit=t>63&&t<95&&x>330&&x<1250;const red=lit?seg(t,63,70):0;s+=lenga(x,TY-6,h,mix('#16281C','#B8321E',red*(.5+.35*R())),{a,trunk:'#1E1712'})}
 s+=`<path d="M0 ${TY} L${W} ${TY} L${W} ${TY+26} L0 ${TY+26}Z" fill="#4A3F33"/><path d="M0 ${TY} H${W}" stroke="#5E5244" stroke-width="4"/>`;
 for(let k=0;k<16;k++){const x=((k*140-sc)%2240+2240)%2240-160;s+=`<ellipse cx="${F(x)}" cy="${TY+24}" rx="${F(14+k%3*6)}" ry="7" fill="#3A322A"/>`}
 // cliff face with strata, river far below (visible above the caption band)
 s+=`<path d="M0 ${TY+26} L${W} ${TY+26} L${W} ${H} L0 ${H}Z" fill="#242C3A"/>`;
 for(let k=0;k<10;k++){const x=((k*200-sc*.95)%2000+2000)%2000-150;s+=`<path d="M${F(x)} ${TY+34} l${F(26+k%3*10)} 60 l-16 70" stroke="#1A2029" stroke-width="5" fill="none" opacity=".85"/>`}
 for(let k=0;k<4;k++){s+=`<path d="M0 ${TY+60+k*28} Q800 ${TY+52+k*28} ${W} ${TY+64+k*28}" stroke="#2E3746" stroke-width="2" fill="none" opacity=".55"/>`}
 s+=`<path d="M0 676 Q400 668 800 680 Q1200 690 ${W} 674 L${W} 704 Q1200 716 800 708 Q400 698 0 706Z" fill="#163843"/>`;
 for(let k=0;k<9;k++){const x=((k*200+a*34-sc*.35)%1800+1800)%1800-100;s+=`<path d="M${F(x)} ${690+k%2*6} q26 -3 52 0" stroke="#8FC2CA" stroke-width="2" fill="none" opacity=".6"/>`}
 s+=`<path d="M0 704 L${W} 704 L${W} ${H} L0 ${H}Z" fill="#1A2029"/>`;
 // bush, eyes, guanaco
 const bushX=1460-(sc-c2scroll(30));s+=`<ellipse cx="${F(bushX)}" cy="${TY-8}" rx="96" ry="42" fill="#13221A"/><ellipse cx="${F(bushX+50)}" cy="${TY-16}" rx="60" ry="32" fill="#172A1F"/>`;
 if(t>36&&t<50.2){const bl=Math.sin(a*1.5)>.96?0:1;s+=`<g opacity="${O(seg(t,36,38)*bl)}"><circle cx="${F(bushX-12)}" cy="${TY-26}" r="6" fill="#E8F59A"/><circle cx="${F(bushX+14)}" cy="${TY-26}" r="6" fill="#E8F59A"/></g>`}
 if(t>=50.2&&t<64){s+=guanaco(L(bushX-10,bushX+280,seg(t,52,64)),TY+2,1.2,1,t*4,{})}
 const lookA=(t>38&&t<57)?-2:(t>63&&t<90?-24:6);
 [['A',420],['C',570],['K',720],['W',870]].forEach(([p,x],i)=>{s+=person(x,TY+2,1.4,p,{pose:stopped?'stand':'walk',ph:t*5.2+i*1.3,lamp:true,beamA:lookA+(i-1.5)*3,beamLen:(t>38&&t<57)?Math.max(120,bushX-x-40):320,beamW:58,beamOp:.62,dark:.3,a,phone:p=='W'&&t>75&&t<86,breath:stopped})});
 if(t>79.6&&t<81){s+=`<rect width="${W}" height="${H}" fill="#fff" opacity="${O(1-(t-79.6)/1.4)}"/>`}
 s+=`<rect width="${W}" height="${H}" fill="#02040A" opacity=".15"/>`;
 return {svg:s,spots:{}}};

{const c3old=SC.c3;SC.c3=(t,a)=>{const r=c3old(t,a);
 // lift the camp above the caption band: everything after the sky/mountain/forest moves up 70
 const cut=r.svg.indexOf('<path d="M0.0 900.0');const head=r.svg.slice(0,cut),tail=r.svg.slice(cut);
 const sp={};for(const k in r.spots){const p=r.spots[k];sp[k]=[p[0],p[1]-70,p[2],p[3],p[4]]}
 return {svg:head.replace(/<path d="M-?[\d.]+ 652/g,m=>m)+`<g transform="translate(0 -70)">${tail}</g><rect x="0" y="830" width="${W}" height="70" fill="#22324A"/>`,spots:sp}}}

SC.c4=(t,a)=>{UID=0;const dawn=seg(t,55,100);const wx=c4W(t),wy=gC4(wx);const camX=640-wx,camY=600-wy;
 let s=skyG([mix('#0B1430','#1E2E62',dawn),mix('#1E2B55','#5A5E9A',dawn),mix('#3A3F6A','#E3A27E',dawn)])+stars(.75*(1-dawn),a,520);
 s+=`<path d="${fnPath(x=>520+40*wav(x-camX*.05,5),0,W,900)}" fill="${mix('#141C34','#2A3058',dawn)}"/><path d="${fnPath(x=>600+30*wav(x-camX*.1,11),0,W,900)}" fill="${mix('#101828','#232A48',dawn)}"/>`;
 s+=`<g transform="translate(${F(camX)} ${F(camY)})">`;
 // back row of boulders sits on the slope above the path (hazier)
 const R=rng(21);let back='',front='',scree='';
 for(let i=0;i<80;i++){const x=-300+i*36+R()*40;const w=16+R()*54,h=12+R()*36;const off=-20-R()*120;const y=gC4(x)+off;back+=boulder(x,y+h*.2,w,h,mix(['#3E4450','#4A505C','#444852'][i%3],mix('#1E2B55','#6A6090',dawn),.35),200+i)}
 s+=`<path d="${fnPath(x=>gC4(x)-150,-400,2600,2400,12)}" fill="${mix('#262B36','#3E3C48',dawn)}"/>`;
 s+=back;
 s+=`<path d="${fnPath(gC4,-400,2600,2400,12)}" fill="${mix('#30353F','#4E4A52',dawn)}"/>`;
 for(let i=0;i<220;i++){const x=-300+R()*2900;const y=gC4(x)+4+R()*120;scree+=`<ellipse cx="${F(x)}" cy="${F(y)}" rx="${F(2+R()*5)}" ry="${F(1.5+R()*3)}" fill="${['#5A5E68','#3E424C','#6A6460'][i%3]}" opacity=".8"/>`}
 s+=scree;
 // tufts of grass between rocks
 for(let i=0;i<40;i++){const x=-200+i*70+R()*40;const y=gC4(x)+6+R()*30;s+=`<path d="M${F(x)} ${F(y)} l-6 -14 M${F(x)} ${F(y)} l0 -18 M${F(x)} ${F(y)} l7 -13" stroke="${mix('#4A5A3A','#6A7A4A',dawn)}" stroke-width="2.5" stroke-linecap="round"/>`}
 // cairns mark the path
 for(let i=0;i<12;i++){const x=200+i*180;const y=gC4(x);s+=`<g transform="translate(${x} ${F(y+3)})"><ellipse cx="0" cy="0" rx="14" ry="5" fill="#6A6460"/><ellipse cx="0" cy="-7" rx="10" ry="5" fill="#77706A"/><ellipse cx="0" cy="-13" rx="6" ry="4" fill="#857D76"/></g>`}
 let spots={};
 const setRocks=(baseX,defs)=>{defs.forEach(([id,dx,w,h,col,lab])=>{const x=baseX+dx,y=gC4(x);s+=boulder(x,y+h*.25,w,h,col,300+dx);spots[id]=[x+camX,y-h*.45+camY,Math.max(w,h)*.95,lab,'']})};
 if(t>57&&t<=60.2)setRocks(c4W(60),[['rS',120,24,18,'#6A5440','la roca pequeña'],['rB',240,80,64,'#6A5440','la roca grande'],['rG2',380,40,30,'#8E939C','la roca gris']]);
 if(t>66&&t<=70.2)setRocks(c4W(70),[['rB2',120,72,56,'#6A5440','la roca grande'],['rG',250,42,32,'#9CA2AB','la roca gris'],['rS2',370,26,20,'#6A5440','la roca pequeña']]);
 const kx=wx-95;s+=person(kx,gC4(kx)+4,1.45,'K',{pose:'climb',ph:t*2.6+1.6,lamp:dawn<.75,beamA:-30,beamLen:200,beamOp:.4*(1-dawn),dark:.25*(1-dawn),breath:true,a});
 s+=person(wx,wy+4,1.45,'W',{pose:'climb',ph:t*2.6,lamp:dawn<.75,beamA:-30,beamLen:200,beamOp:.4*(1-dawn),dark:.25*(1-dawn),breath:true,a});
 const run=seg(t,38,58);const ax=wx+140+run*900,cx=wx+80+run*860;if(t<60){s+=person(ax,gC4(ax)+4,1.45,'A',{pose:t>38?'run':'climb',ph:t*(t>38?8:2.6),lamp:true,beamA:-28,beamLen:170,beamOp:.4,dark:.25,a})+person(cx,gC4(cx)+4,1.45,'C',{pose:t>38?'run':'climb',ph:t*(t>38?8:2.6)+2,lamp:true,beamA:-28,beamLen:170,beamOp:.4,dark:.25,a})}
 // a few foreground boulders below the path
 for(let i=0;i<30;i++){const x=-200+i*95+R()*50;const w=30+R()*60,h=20+R()*40;front+=boulder(x,gC4(x)+110+R()*80,w,h,mix('#2A2E38','#44404A',dawn),500+i)}
 s+=front+'</g>';
 const prog=cl((wx-300)/1400);s+=`<g transform="translate(1530 150)"><text x="0" y="-18" text-anchor="middle" font-family="Atkinson" font-weight="800" font-size="15" fill="#FBF6EE">Laguna</text><rect x="-7" y="0" width="14" height="420" rx="7" fill="#0F1923" opacity=".6"/><rect x="-7" y="${F(420-420*prog)}" width="14" height="${F(420*prog)}" rx="7" fill="#CF4616"/><circle cx="0" cy="${F(420-420*prog)}" r="11" fill="#FBF6EE"/><circle cx="0" cy="${F(420-420*prog)}" r="6" fill="#357889"/></g>`;
 return {svg:s,spots}};

SC.c5=(t,a)=>{UID=0;const bl=seg(t,6,45),dy=seg(t,45,95);const BY=500,S=.86;
 let s=skyG([mix(mix('#05070F','#1A2C58',bl),'#6E98CE',dy),mix(mix('#0E1834','#4A6496',bl),'#B7CBE6',dy),mix(mix('#1C2A4A','#B69AB8',bl),'#F2D2B8',dy)])+stars(1-seg(t,25,55),a,460);
 const mxM=L(1360,1400,seg(t,0,110)),myM=L(250,320,seg(t,0,110));s+=moon(mxM,myM,1-.55*dy,20);
 const red=seg(t,45,56),org=seg(t,54,62),gold=seg(t,61,70);const gc=[mix(mix('#F2783A','#FF9A3C',org),'#FFD36A',gold),mix(mix('#D9482A','#F28A30',org),'#F7B046',gold),mix(mix('#A8322A','#D9602A',org),'#E0902A',gold)];
 s+=clouds(a,120,mix('#3A4A78',mix('#F29A8A','#FFE2B0',gold),red),.5,12,5,3);
 const push=1+(window.AG_REDUCED_MOTION?0:.05)*seg(t,40,95);s+=`<g transform="translate(800 400) scale(${push.toFixed(4)}) translate(-800 -400)">`;
 const side=mix('#20283C','#6E6672',dy);
 s+=`<path d="M-60 ${BY} L60 ${BY-150} L120 ${BY-118} L180 ${BY-200} L230 ${BY-140} L310 ${BY-230} L370 ${BY-150} L470 ${BY-60} L520 ${BY+40} L-60 ${BY+40}Z" fill="${side}"/><path d="M60 ${BY-150} L120 ${BY-118} L180 ${BY-200} L230 ${BY-140} L310 ${BY-230} L370 ${BY-150} L330 ${BY-190} L290 ${BY-196} L230 ${BY-160} L180 ${BY-176} L120 ${BY-130}Z" fill="${gc[1]}" opacity="${O(red*.8)}"/>`;
 s+=`<path d="M1080 ${BY+40} L1160 ${BY-110} L1220 ${BY-80} L1300 ${BY-150} L1380 ${BY-90} L1460 ${BY-130} L1660 ${BY+40}Z" fill="${side}"/><path d="M1160 ${BY-110} L1220 ${BY-80} L1300 ${BY-150} L1380 ${BY-90} L1460 ${BY-130} L1430 ${BY-112} L1380 ${BY-102} L1300 ${BY-132} L1220 ${BY-94}Z" fill="${gc[1]}" opacity="${O(red*.8)}"/>`;
 s+=chalten(800,BY,S,{base:mix('#2A3142','#5A5868',dy),shade:'#141826',snow:'#EEF2F8',snowOp:.35+.4*dy,skirt:mix('#232A3A','#4A4A58',dy),glow:{k:seg(t,45,72),c:gc,op:red}});
 // continuous valley floor behind the lake (no gaps to the sky)
 s+=`<rect x="-60" y="${BY+20}" width="${W+120}" height="200" fill="${mix('#262A36','#5E5A60',dy)}"/>`;
 {const gl=[];for(let x=420;x<=1160;x+=20)gl.push([x,BY-14+10*Math.sin(x*.05)+8*Math.sin(x*.13)+(Math.abs(x-800)>300?18:0)]);gl.push([1190,BY+70],[1150,BY+110],[1060,BY+128],[900,BY+132],[800,BY+136],[680,BY+130],[560,BY+118],[460,BY+100],[400,BY+76]);s+=`<path d="${P(gl)}" fill="${mix('#9FB0CC','#F2F6FA',dy)}"/>`}
 for(let i=0;i<10;i++)s+=`<path d="M${460+i*68} ${BY+40+i%3*6} l14 18" stroke="#7A90B0" stroke-width="2" opacity=".6"/>`;
 s+=`<path d="M230 ${BY+150} L360 ${BY+40} L470 ${BY+10} L560 ${BY+50} L660 ${BY+80} L720 ${BY+150}Z" fill="${mix('#1E1A1C','#5A4638',dy)}"/><path d="M360 ${BY+40} L470 ${BY+10} L560 ${BY+50} L520 ${BY+60} L430 ${BY+50}Z" fill="#000" opacity=".2"/>`;
 const LK=`M400 ${BY+138} Q800 ${BY+92} 1240 ${BY+132} Q1220 ${BY+196} 820 ${BY+204} Q460 ${BY+198} 400 ${BY+138}Z`;
 const lid=uid('lk');s+=`<defs><clipPath id="${lid}"><path d="${LK}"/></clipPath></defs><path d="${LK}" fill="${mix('#163640','#3FB2B4',dy)}"/>`;
 s+=`<g clip-path="url(#${lid})" opacity="${O(.16+.25*red)}"><g transform="translate(0 ${2*BY+250}) scale(1 -1)">${chalten(800,BY+125,.45,{base:mix('#2A3142','#5A5868',dy),shade:'#141826',snow:'#fff',snowOp:.2,glow:{k:seg(t,45,72),c:gc,op:red}})}</g></g>`;
 for(let i=0;i<5;i++){const x=500+i*150+10*Math.sin(a+i);s+=`<path d="M${F(x)} ${BY+150+i%2*22} q30 -3 60 0" stroke="#D8F0F0" stroke-width="2" fill="none" opacity=".45"/>`}
 s+=`<path d="M-60 ${BY+206} Q200 ${BY+180} 420 ${BY+196} Q800 ${BY+226} 1250 ${BY+194} Q1450 ${BY+178} 1660 ${BY+196} L1660 ${H} L-60 ${H}Z" fill="${mix('#262830','#6E665E',dy)}"/>`;
 const n=Math.floor(1+11*seg(t,20,100));const R=rng(33);const xs=[];for(let i=0;i<12;i++)xs.push([1000+R()*480,BY+200+R()*24,['X1','X2','X3','X4','X5'][i%5],i%2?1:-1]);
 xs.slice(0,n).sort((p,q)=>p[1]-q[1]).forEach(([x,y,p,dir])=>{s+=person(x,y,.62,p,{a,dark:.4*(1-dy),dir})});
 s+=`<path d="M-60 ${BY+270} Q140 ${BY+236} 300 ${BY+254} Q460 ${BY+232} 560 ${BY+270} L600 ${H} L-60 ${H}Z" fill="${mix('#1A1C24','#3E3A36',dy)}"/><path d="M1000 ${H} L1060 ${BY+272} Q1200 ${BY+240} 1340 ${BY+262} Q1480 ${BY+240} 1660 ${BY+258} L1660 ${H}Z" fill="${mix('#1A1C24','#3E3A36',dy)}"/><path d="M540 ${H} Q690 ${BY+262} 860 ${BY+272} Q980 ${BY+262} 1060 ${H}Z" fill="${mix('#22242C','#48443E',dy)}"/>`;
 const lampK=1-seg(t,40,55);const GY=BY+238;[['W',660,GY],['K',740,GY+8],['C',880,GY+4],['A',960,GY+10]].forEach(([p,x,y])=>{s+=backSit(x,y,1.2,p,a,{dk:.4*(1-dy),lamp:lampK})});
 if(t>72){const hx3=L(1700,1150,seg(t,72,78));s+=person(hx3,GY+6,1.25,'X2',{pose:t<78?'walk':'stand',dist:(1700-hx3),dir:-1,a,wave:t>78&&t<82,dark:.2*(1-dy)})}
 s+='</g>';
 s+=`<rect width="${W}" height="${H}" fill="#05070F" opacity="${O(.25*(1-bl))}"/>`;
 const pk=(x,y)=>[800+(x-800)*push,400+(y-400)*push];const SM=chaltenSummit(800,BY,S);
 const sp={chalten:[...pk(SM[0]+10,SM[1]+170),64,'el Chaltén (Fitz Roy)','the mountain'],laguna:[...pk(1060,BY+150),60,'la laguna','the lagoon'],glaciar:[...pk(980,BY+40),56,'el glaciar','the glacier'],luna:[mxM,myM,36,'la luna','the moon'],amigos:[...pk(760,GY-40),70,'mis amigos','my friends'],gente:[...pk(1240,BY+190),70,'los excursionistas','the other hikers']};
 return {svg:s,spots:sp}};

{const c6old=SC.c6;SC.c6=(t,a)=>{UID=0;const road=seg(t,57,62);let s='',spots={};
 if(road<1){const prog=t<38?t*46:(38*46+Math.max(0,t-46)*40);const gx=400+prog;const camX=520-gx,camY=560-(gC6(gx)+30);
  let f=skyG(['#4F86C6','#9CC0E4','#E2EEF4'])+clouds(a,110,'#FFFFFF',.8,14,6,6);
  const cx=(a*40)%2200-300,cy=170+30*Math.sin(a*.5);f+=`<path d="M${F(cx-46)} ${F(cy+6*Math.sin(a*2))} Q${F(cx-20)} ${F(cy-8)} ${F(cx)} ${F(cy)} Q${F(cx+20)} ${F(cy-8)} ${F(cx+46)} ${F(cy+6*Math.sin(a*2))}" stroke="#1A1A1E" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="${F(cx)}" cy="${F(cy-1)}" r="4" fill="#EFE2CE"/>`;
  f+=chalten(1300+camX*.03,430,.55,{base:'#8A90A0',shade:'#5A606E',snow:'#fff',snowOp:.6,skirt:'#7A8A6A'});
  f+=`<path d="${fnPath(x=>440+30*wav(x-camX*.15,6),0,W,900)}" fill="#6E8A6A"/>`;
  f+=`<g transform="translate(${F(camX)} ${F(camY)})">`;
  const R=rng(5);for(let i=0;i<70;i++){const x=i*64+R()*40-300;const y=gC6(x)-36;const h=110+R()*80;const autumn=R()<.15;f+=lenga(x,y,h,autumn?['#B8541E','#C9762A'][i%2]:['#3F6B3A','#4C7A3A','#36603A'][i%3],{a,trunk:'#4A3A2C'})}
  f+=`<path d="${fnPath(x=>gC6(x)-36,-400,4800,2200)}" fill="#7A8A5A"/><path d="${fnPath(x=>gC6(x)+14,-400,4800,2200)}" fill="#A08A62"/><path d="${fnPath(x=>gC6(x)+58,-400,4800,2200)}" fill="#6E7E50"/>`;
  for(let i=0;i<60;i++){const x=-300+i*80+R()*50;const y=gC6(x)+70+R()*60;f+=`<ellipse cx="${F(x)}" cy="${F(y)}" rx="${F(20+R()*30)}" ry="${F(10+R()*12)}" fill="#5E7046"/>`}
  if(t<40){const ups=['X1','X2','X3','X4','X5','X1','X3','X2'];ups.forEach((p,i)=>{const x=gx+700+i*230-((t*60)%1840);f+=person(x,gC6(x)+32,1.15,p,{pose:'walk',ph:t*5+i,dir:-1,a})})}
  const PX=400+38*46+560,PY=gC6(PX)-30;
  if(t>24){f+=`<path d="M${PX-220} ${PY+40} Q${PX-80} ${PY-34} ${PX+40} ${PY-12} Q${PX+170} ${PY-22} ${PX+240} ${PY+46}Z" fill="#8A8478"/><path d="M${PX-30} ${PY-2} Q${PX+40} ${PY-14} ${PX+110} ${PY-2} L${PX+110} ${PY+6} L${PX-30} ${PY+6}Z" fill="#B8865A"/><path d="M${PX+100} ${PY-4} l18 -10 l6 6Z" fill="#B8865A"/>`+puma(PX-40,PY+4,1.3,a)+`<path d="M${PX-180} ${PY+44} q20 -30 40 0 q20 -26 40 0 q20 -30 40 0 q20 -28 40 0" fill="#5E7A4A"/>`;spots.puma=[PX-30+camX,PY-30+camY,70,'el puma','the puma']}
  const st=t>=38&&t<46;['A','C','K','W'].forEach((p,i)=>{const x=gx-i*115;f+=person(x,gC6(x)+32,1.4,p,{pose:st?'stand':'walk',ph:t*5+i*1.2,a})});
  f+='</g>';s+=`<g opacity="${O(1-road)}">${f}</g>`}
 if(road>0){const r=c6old(Math.max(t,62.001),a);s+=`<g opacity="${O(road)}">${r.svg}</g>`}
 return {svg:s,spots}}}

// ===== v2.2: cues, calibrated walking, rocky creek crossing, persistent rocks =====
const cueK=(I,id)=>(I&&I.cues&&I.cues[id])||0;
// C1: trailhead with a rocky creek we cross stone to stone
SC.c1=(t,a,I)=>{UID=0;const cs=cueK(I,'estrellas'),cl2=cueK(I,'luna');
 let s=skyG(['#02040B','#081126','#121F3A']);
 // stars: brighten and sparkle when named
 if(t>3){const op=seg(t,3,9);s+=`<g opacity="${op.toFixed(3)}">`+STARS.map(q=>`<circle cx="${F(q[0])}" cy="${F(q[1])}" r="${(q[2]*(1+cs*.9)).toFixed(2)}" fill="#fff" opacity="${Math.min(1,q[3]*(.7+.3*Math.sin(a*1.9+q[4]))+cs*.45).toFixed(2)}"/>`).join('')+'</g>';if(cs>0)STARS.slice(0,26).forEach((q,i)=>{const tw=Math.max(0,Math.sin(a*3+i));s+=`<path d="M${F(q[0]-9*tw)} ${F(q[1])} H${F(q[0]+9*tw)} M${F(q[0])} ${F(q[1]-9*tw)} V${F(q[1]+9*tw)}" stroke="#fff" stroke-width="1.5" opacity="${(cs*.85).toFixed(2)}"/>`})}
 s+=moon(1290,140,seg(t,4,10),30+cl2*6);if(cl2>0)s+=`<circle cx="1290" cy="140" r="${F(70+cl2*30+6*Math.sin(a*4))}" fill="#F4EFD8" opacity="${(cl2*.22).toFixed(2)}"/>`;
 s+=clouds(a,190,'#1B2846',.5*seg(t,4,10),3,4,6);
 s+=chalten(820,470,.52,{base:'#1A2340',shade:'#0B1020',snow:'#B9C6E6',snowOp:.3,skirt:'#121A30'});
 s+=`<path d="${fnPath(x=>470+18*wav(x,1),0,W,900)}" fill="#0F1729"/><rect x="0" y="585" width="${W}" height="320" fill="#0C1322"/>`;
 // town; lights go out one by one on "No hay luz"
 [[1020,0],[1110,6],[1210,-4],[1300,4],[1400,-2],[1490,6]].forEach(([hx2,dy],i)=>{const by=588+dy;s+=`<rect x="${hx2}" y="${by-52}" width="74" height="52" fill="#141E31"/><path d="M${hx2-8} ${by-52} L${hx2+37} ${by-84} L${hx2+82} ${by-52}Z" fill="#1A253B"/>`;const off=t>27.6+i*.45;if(i%2==0&&!off||i==3&&!off)s+=`<rect x="${hx2+26}" y="${by-38}" width="18" height="16" fill="#F2B45A" opacity="${O(.75+.2*Math.sin(a*2+i))}"/><rect x="${hx2+20}" y="${by-44}" width="30" height="30" fill="#F2B45A" opacity=".08"/>`;if(i==1||i==4){for(let k=0;k<4;k++){const q=(a*.25+k/4)%1;s+=`<circle cx="${F(hx2+60+q*30)}" cy="${F(by-90-q*70)}" r="${F(6+q*12)}" fill="#2A3550" opacity="${O(.5*(1-q))}"/>`}s+=`<rect x="${hx2+54}" y="${by-96}" width="10" height="22" fill="#1A253B"/>`}});
 if(t<29.5)s+=`<rect x="980" y="520" width="6" height="68" fill="#1E2A40"/><circle cx="983" cy="520" r="6" fill="#F7D08A"/><path d="M983 524 L940 588 L1026 588Z" fill="#F7D08A" opacity=".08"/>`;else s+=`<rect x="980" y="520" width="6" height="68" fill="#1E2A40"/><circle cx="983" cy="520" r="6" fill="#3A4258"/>`;
 // ground
 s+=`<path d="${fnPath(x=>690+6*wav(x,4),0,W,900)}" fill="#182031"/>`;const R=rng(9);for(let i=0;i<80;i++){s+=`<circle cx="${F(R()*W)}" cy="${F(700+R()*180)}" r="${F(1+R()*2)}" fill="#2A3346"/>`}
 // trailhead sign: drawn behind the trail and the creek; both posts stand on the ground (y=706)
 const SX=250,SW=300,SY=548,SH=74,GY0=706;s+=`<g><rect x="${SX-122}" y="${SY+SH-6}" width="11" height="${GY0-SY-SH+6}" fill="#5B4430"/><rect x="${SX+111}" y="${SY+SH-6}" width="11" height="${GY0-SY-SH+6}" fill="#5B4430"/><ellipse cx="${SX-116}" cy="${GY0}" rx="16" ry="4" fill="#141B28"/><ellipse cx="${SX+117}" cy="${GY0}" rx="16" ry="4" fill="#141B28"/><rect x="${SX-SW/2}" y="${SY}" width="${SW}" height="${SH}" rx="7" fill="#7A5230"/><rect x="${SX-SW/2+5}" y="${SY+5}" width="${SW-10}" height="${SH-10}" rx="5" fill="none" stroke="#5B3A20" stroke-width="2"/><text x="${SX}" y="${SY+22}" text-anchor="middle" font-family="Atkinson" font-size="12" font-weight="700" fill="#F3E3C4" letter-spacing=".6">PARQUE NACIONAL LOS GLACIARES</text><text x="${SX}" y="${SY+45}" text-anchor="middle" font-family="Atkinson" font-size="19" font-weight="800" fill="#FBF6EE">Laguna de los Tres</text><text x="${SX}" y="${SY+64}" text-anchor="middle" font-family="Atkinson" font-size="14" fill="#F3E3C4">← sendero · 10 km</text></g>`;
 // trail: a dirt path that starts at the far bank and winds left into the dark (wide near, narrow far)
 const trailY=x=>742-(440-x)*.2;
 {const up=[],dn=[];for(let x=470;x>=-40;x-=15){const w=L(30,9,(470-x)/510);const y=trailY(x)+6*Math.sin(x*.02);up.push([x,y-w]);dn.unshift([x,y+w])}s+=`<path d="${P(up.concat(dn))}" fill="#3B3124"/><path d="${P(up,false)}" stroke="#2C2419" stroke-width="3" fill="none"/>`;for(let i=0;i<14;i++){const x=440-i*34;s+=`<ellipse cx="${F(x)}" cy="${F(trailY(x)+3)}" rx="${F(L(5,2,i/14))}" ry="2" fill="#4E4232"/>`}}
 // creek: flows out of the dark toward us, organic banks, rocks scattered, stepping stones across
 const CL=y=>L(590,400,(y-688)/212)+10*Math.sin(y*.045),CR=y=>L(690,960,(y-688)/212)+10*Math.sin(y*.05+2);
 {const l=[],r=[];for(let y=688;y<=900;y+=12){l.push([CL(y),y]);r.unshift([CR(y),y])}const wid=uid('cw');s+=`<defs><linearGradient id="${wid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0B222B"/><stop offset=".5" stop-color="#16404C"/><stop offset="1" stop-color="#0B222B"/></linearGradient></defs><path d="${P(l.concat(r))}" fill="url(#${wid})"/><path d="${P(l,false)}" stroke="#2A2F38" stroke-width="10" fill="none"/><path d="${P(r.slice().reverse(),false)}" stroke="#2A2F38" stroke-width="10" fill="none"/>`;}
 for(let i=0;i<10;i++){const y=696+((i*31+a*34)%200);const x0=CL(y),x1=CR(y),w=x1-x0;const u=(i*.37)%1;s+=`<path d="M${F(x0+w*(.15+u*.5))} ${F(y)} q${F(w*.08)} -3 ${F(w*.16)} 0" stroke="#7FB4BE" stroke-width="2" fill="none" opacity="${O(.35+.3*Math.sin(a*2+i))}"/>`}
 {const RB=rng(77);for(let i=0;i<16;i++){const y=690+RB()*200;const side=i%2?CL(y)-10-RB()*30:CR(y)+10+RB()*30;s+=boulder(side,y,10+RB()*20+(y-600)*.05,7+RB()*12,['#3A3F4A','#444955','#353A44'][i%3],760+i)}}
 const STONES=[495,555,615,672,730,790];STONES.forEach((x,i)=>{const w=20+(i%3)*5;s+=`<ellipse cx="${x}" cy="749" rx="${w+10}" ry="6" fill="none" stroke="#9CCAD2" stroke-width="1.6" opacity="${O(.35+.3*Math.sin(a*3+i))}"/>`+boulder(x,744,w,12+(i%2)*3,['#555A65','#4E535E','#5E636E'][i%3],740+i)});
 // the four: lamps on, short walk to the bank, then hop the stones and take the trail
 const order=['W','K','C','A'],start={W:1240,K:1320,C:1400,A:1480},bank={W:880,K:960,C:1040,A:1120},on={W:9,K:11.2,C:13.4,A:15.6};
 const pos={};const v=70;
 order.forEach((p,i)=>{let x,y=754,pose='stand',dist=0,lean=0;const w1=40+i*.3,w2=w1+(start[p]-bank[p])/v;
  if(t<w1){x=start[p]}else if(t<w2){x=start[p]-(t-w1)*v;pose='walk';dist=(t-w1)*v}else{x=bank[p]}
  const h0=62.6+i*1.1;
  if(t>=h0){// walk to the near bank stone line, then hop
   const pts=[bank[p],860,...STONES.slice().reverse(),440];let tt=t-h0;let k=0;const walkIn=(bank[p]-860)/v;
   if(tt<walkIn){x=bank[p]-tt*v;pose='walk';dist=tt*v}else{tt-=walkIn;const hop=.5;const n=pts.length-2;const hi=Math.floor(tt/hop);
    if(hi<n){const f=(tt%hop)/hop;x=L(pts[hi+1],pts[hi+2],ez(f));y=L(hi==0?754:742,742,f)-30*Math.sin(Math.PI*f);pose=f<.5?'run':'stand';dist=f*40;lean=8}
    else{const wt=tt-n*hop;x=440-wt*v;y=trailY(x)+12;pose='walk';dist=wt*v}}}
  pos[p]=[x,y];const lit=t>on[p];
  s+=person(x,y,1.55,p,{pose,dist,lean,dir:-1,lamp:lit,beamA:pose==='stand'?30:16,beamLen:pose==='stand'?150:200,beamW:45,beamOp:pose==='stand'?.45:.55,dark:lit?.25:.6,breath:pose==='stand',a});
  if(lit&&t<on[p]+.35)s+=`<circle cx="${F(x-25)}" cy="${F(y-135)}" r="30" fill="#FFF3C4" opacity="${O(1-(t-on[p])/.35)}"/>`});
 const head=p=>[pos[p][0]-6,pos[p][1]-120];
 const spots={sendero:[170,trailY(170)-6,60,'el sendero','the trail'],rio:[640,722,70,'el río','the river'],katy:[...head('K'),55,'Katy','Katy'],chris:[...head('C'),50,'Chris','Chris'],adam:[...head('A'),50,'Adam','Adam'],yo:[...head('W'),50,'yo (William)','me (William)'],luna:[1290,140,52,'la luna','the moon'],luces:[1250,548,130,'las luces','the lights']};
 if(I&&I.lamp){const id=uid('dm');s+=`<defs><radialGradient id="${id}g"><stop offset="0" stop-color="#000"/><stop offset=".6" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient><mask id="${id}"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="${F(I.lamp.x)}" cy="${F(I.lamp.y)}" r="190" fill="url(#${id}g)"/></mask></defs><rect width="${W}" height="${H}" fill="#01030A" opacity="${O(.95*(I.lampK==null?1:I.lampK))}" mask="url(#${id})"/>`}
 s+=`<rect width="${W}" height="${H}" fill="#000" opacity="${O(1-seg(t,0,3))}"/>`;
 return {svg:s,spots}};

// C2: walking speed matched to the steps
const C2V=88,C2G=440;function c2scrollV(t){const segs=[[0,38],[57,74],[90,200]];let d=0;for(const [a0,b0] of segs)d+=Math.max(0,Math.min(t,b0)-a0);return d*C2V}
SC.c2=(t,a)=>{UID=0;const sc=c2scrollV(t);const stopped=(t>38&&t<57)||(t>74&&t<90);const TY=520;
 let s=skyG(['#03060F','#0A1530','#16264A'])+stars(1,a,440)+moon(250,110,1,28)+clouds(a,130,'#1E2C4E',.45,5,4,5);
 const mx=1060-sc*.02;
 s+=chalten(mx,470,.78,{base:'#2A3656',shade:'#141B30',snow:'#D3DDF2',snowOp:.55,skirt:'#1E2944'});
 s+=`<path d="${fnPath(x=>478+16*wav(x+sc*.05,2),0,W,900)}" fill="#18233A"/><rect x="0" y="480" width="${W}" height="40" fill="#22314F" opacity=".3"/>`;
 s+=`<path d="${fnPath(x=>TY-14-18*Math.max(0,wav(x+sc,8)),0,W,TY+6)}" fill="#151E2E"/>`;
 const R=rng(4);let arb=null;for(let k=0;k<12;k++){const wx=k*330+R()*120,h=140+R()*70,rr=R();const x=((wx-sc)%3960+3960)%3960-200;const red=seg(t,63,70)*(1-seg(t,93,95))*cl((x-330)/140)*cl((1250-x)/140);s+=lenga(x,TY-6,h,mix('#16281C','#B8321E',red*(.5+.35*rr)),{a,trunk:'#1E1712',seed:k});if(x>500&&x<1200&&(!arb||Math.abs(x-850)<Math.abs(arb[0]-850)))arb=[x,TY-6-h*.75,h*.35]}
 s+=`<path d="M0 ${TY} L${W} ${TY} L${W} ${TY+26} L0 ${TY+26}Z" fill="#4A3F33"/><path d="M0 ${TY} H${W}" stroke="#5E5244" stroke-width="4"/>`;
 for(let k=0;k<16;k++){const x=((k*140-sc)%2240+2240)%2240-160;s+=`<ellipse cx="${F(x)}" cy="${TY+24}" rx="${F(14+k%3*6)}" ry="7" fill="#3A322A"/>`}
 s+=`<path d="M0 ${TY+26} L${W} ${TY+26} L${W} ${H} L0 ${H}Z" fill="#242C3A"/>`;
 for(let k=0;k<10;k++){const x=((k*200-sc)%2000+2000)%2000-150;s+=`<path d="M${F(x)} ${TY+34} l${F(26+k%3*10)} 60 l-16 70" stroke="#1A2029" stroke-width="5" fill="none" opacity=".85"/>`}
 for(let k=0;k<4;k++){s+=`<path d="M0 ${TY+60+k*28} Q800 ${TY+52+k*28} ${W} ${TY+64+k*28}" stroke="#2E3746" stroke-width="2" fill="none" opacity=".55"/>`}
 s+=`<path d="M0 676 Q400 668 800 680 Q1200 690 ${W} 674 L${W} 704 Q1200 716 800 708 Q400 698 0 706Z" fill="#163843"/>`;
 for(let k=0;k<9;k++){const x=((k*200+a*34-sc*.35)%1800+1800)%1800-100;s+=`<path d="M${F(x)} ${690+k%2*6} q26 -3 52 0" stroke="#8FC2CA" stroke-width="2" fill="none" opacity=".6"/>`}
 s+=`<path d="M0 704 L${W} 704 L${W} ${H} L0 ${H}Z" fill="#1A2029"/>`;
 const bushX=1250-(sc-c2scrollV(38));s+=`<ellipse cx="${F(bushX)}" cy="${TY-8}" rx="96" ry="42" fill="#13221A"/><ellipse cx="${F(bushX+50)}" cy="${TY-16}" rx="60" ry="32" fill="#172A1F"/>`;
 if(t>36&&t<50.2){const bl=Math.sin(a*1.5)>.96?0:1;s+=`<g opacity="${O(seg(t,36,38)*bl)}"><circle cx="${F(bushX-12)}" cy="${TY-26}" r="6" fill="#E8F59A"/><circle cx="${F(bushX+14)}" cy="${TY-26}" r="6" fill="#E8F59A"/></g>`}
 // the guanaco steps out of the bushes, stands, then trots off along the trail: its feet never leave the trail line (EA-C)
 if(t>=50.2&&t<57.2){const d=C2G*seg(t,53,57);s+=`<g opacity="${(seg(t,50.2,50.9)*(1-seg(t,56.7,57.2))).toFixed(2)}">`+guanaco(bushX+20+d,TY+2,1.2,1,d/11,{})+'</g>'}
 // the beams swing to the bushes, then up to the leaves, over about a second (they used to snap, which lit the scene in one frame)
 const atBush=seg(t,38,39)*(1-seg(t,56,57)),atLeaves=seg(t,63,64.2)*(1-seg(t,89,90.2));const lookA=6-8*atBush-30*atLeaves;
 [['A',420],['C',570],['K',720],['W',870]].forEach(([p,x],i)=>{s+=person(x,TY+2,1.4,p,{pose:stopped?'stand':'walk',dist:sc+i*21,lamp:true,beamA:lookA+(i-1.5)*3,beamLen:L(320,Math.max(120,bushX-x-40),atBush),beamW:58,beamOp:.62,dark:.3,a,phone:p=='W'&&t>75&&t<86,breath:stopped})});
 // William's photo flash: one soft glow that rises over a tenth of a second and fades; none under reduced motion
 if(t>79.6&&t<80.3&&!RMO()){s+=`<circle cx="905" cy="420" r="260" fill="#FFFBEA" opacity="${O(.3*seg(t,79.6,79.75)*(1-seg(t,79.75,80.3)))}"/>`}
 s+=`<rect width="${W}" height="${H}" fill="#02040A" opacity=".15"/>`;
 const S=chaltenSummit(mx,470,.78);
 const spots={sendero:[650,TY+12,55,'el sendero','the trail'],acantilado:[1000,610,70,'el acantilado','the cliff'],rio:[1100,690,60,'el río','the river'],montana:[S[0],S[1]+70,60,'la montaña','the mountain'],luna:[250,110,48,'la luna','the moon'],arbustos:[bushX,TY-20,70,'los arbustos','the bushes'],ojos:[bushX,TY-26,32,'los ojos','the eyes']};
 if(arb){spots.arboles=[arb[0],arb[1],arb[2],'los árboles','the trees'];spots.hojas=[arb[0],arb[1],arb[2]*.8,'las hojas','the leaves']}
 return {svg:s,spots}};

// C4: the rock field is part of the slope the whole time; William steps onto the rocks he names
// One rock is clearly the biggest (EA-C): rB is three times as wide and as tall as every brown rock near it,
// and nothing else in the row is called "la roca grande". No two rocks touch.
const C4ROCKS=[['rS',1236,24,17,'#6A5440','la roca pequeña'],['rB',1360,96,76,'#6A5440','la roca grande'],['rG',1512,44,32,'#A3A9B2','la roca gris'],['rS2',1596,24,17,'#6A5440','la roca pequeña'],['rS3',1672,32,22,'#6A5440','la roca pequeña']];
function c4Surf(x){let y=gC4(x);for(const r of C4ROCKS){const dx=(x-r[1])/r[2];if(Math.abs(dx)<.9){const top=gC4(r[1])+r[3]*.25-r[3]*Math.sqrt(1-dx*dx);if(top<y)y=top}}return y}
function c4Wx(t){const k=[[0,300],[60,1150],[66,1360],[70,1360],[78,1512],[97,1720]];for(let i=0;i<k.length-1;i++){if(t<=k[i+1][0])return L(k[i][1],k[i+1][1],cl((t-k[i][0])/(k[i+1][0]-k[i][0])))}return 1720}
const C4C={};
SC.c4=(t,a)=>{UID=0;const dawn=seg(t,55,100);const wx=c4Wx(t),wy=c4Surf(wx);const camX=640-wx,camY=600-gC4(wx);
 let s=skyG([mix('#0B1430','#1E2E62',dawn),mix('#1E2B55','#5A5E9A',dawn),mix('#3A3F6A','#E3A27E',dawn)])+stars(.75*(1-dawn),a,520);
 s+=`<path d="${fnPath(x=>520+40*wav(x-camX*.05,5),0,W,900)}" fill="${mix('#141C34','#2A3058',dawn)}"/><path d="${fnPath(x=>600+30*wav(x-camX*.1,11),0,W,900)}" fill="${mix('#101828','#232A48',dawn)}"/>`;
 s+=`<g transform="translate(${F(camX)} ${F(camY)})">`;

 const db=Math.round(dawn*8)/8;C4C[db]=C4C[db]||(()=>{ let s='';let FRONT=''; const R=rng(21);let back='',front='',scree='';
 for(let i=0;i<80;i++){const x=-300+i*36+R()*40;const w=16+R()*54,h=12+R()*36;const off=-20-R()*120;back+=boulder(x,gC4(x)+off+h*.2,w,h,mix(['#3E4450','#4A505C','#444852'][i%3],mix('#1E2B55','#6A6090',db),.35),200+i)}
 s+=`<path d="${fnPath(x=>gC4(x)-150,-400,2600,2400,12)}" fill="${mix('#262B36','#3E3C48',db)}"/>`+back;
 s+=`<path d="${fnPath(gC4,-400,2600,2400,12)}" fill="${mix('#30353F','#4E4A52',db)}"/>`;
 for(let i=0;i<220;i++){const x=-300+R()*2900;const y=gC4(x)+4+R()*120;scree+=`<ellipse cx="${F(x)}" cy="${F(y)}" rx="${F(2+R()*5)}" ry="${F(1.5+R()*3)}" fill="${['#5A5E68','#3E424C','#6A6460'][i%3]}" opacity=".8"/>`}s+=scree;
 for(let i=0;i<40;i++){const x=-200+i*70+R()*40;const y=gC4(x)+6+R()*30;s+=`<path d="M${F(x)} ${F(y)} l-6 -14 M${F(x)} ${F(y)} l0 -18 M${F(x)} ${F(y)} l7 -13" stroke="${mix('#4A5A3A','#6A7A4A',db)}" stroke-width="2.5" stroke-linecap="round"/>`}
 for(let i=0;i<12;i++){const x=200+i*180;if(x>1200&&x<1720)continue;const y=gC4(x);s+=`<g transform="translate(${x} ${F(y+3)})"><ellipse cx="0" cy="0" rx="14" ry="5" fill="#6A6460"/><ellipse cx="0" cy="-7" rx="10" ry="5" fill="#77706A"/><ellipse cx="0" cy="-13" rx="6" ry="4" fill="#857D76"/></g>`}
 for(let i=0;i<30;i++){const x=-200+i*95+R()*50;const w=30+R()*60,h=20+R()*40;FRONT+=boulder(x,gC4(x)+110+R()*80,w,h,mix('#2A2E38','#44404A',db),500+i)}
return [s,FRONT]})();s+=C4C[db][0]; const spots={};C4ROCKS.forEach(([id,x,w,h,col,lab])=>{s+=boulder(x,gC4(x)+h*.25,w,h,col,300+x);spots[id]=[x+camX,gC4(x)+h*.25-h*.5+camY,Math.max(w,h)*.95,lab,'']});
 spots.rocas=[...spots.rB.slice(0,2),90,'las rocas','the rocks'];
 const kx=Math.max(300,wx-95);s+=person(kx,c4Surf(kx)+4,1.45,'K',{pose:'climb',dist:kx*1.1,lamp:dawn<.75,beamA:-30,beamLen:200,beamOp:.4*(1-dawn),dark:.25*(1-dawn),breath:true,a});
 s+=person(wx,wy+4,1.45,'W',{pose:'climb',dist:wx*1.1,lamp:dawn<.75,beamA:-30,beamLen:200,beamOp:.4*(1-dawn),dark:.25*(1-dawn),breath:true,a});
 // Adam and Chris climb with us, then sprint ahead and disappear up the slope
 const rd=Math.max(0,Math.min(t,48)-38)*190;const ax=wx+150+rd,cx=wx+90+rd*.96;if(t<48){[['A',ax],['C',cx]].forEach(([p,x],i)=>{const running=t>38;s+=person(x,gC4(x)+4,1.45,p,{pose:running?'run':'climb',dist:running?rd+i*30:x*1.1,lean:running?10:0,lamp:true,beamA:-28,beamLen:170,beamOp:.4,dark:.25,a})})}
 s+=C4C[db][1]+'</g>';
 const prog=cl((wx-300)/1420);s+=`<g transform="translate(1530 150)"><text x="0" y="-18" text-anchor="middle" font-family="Atkinson" font-weight="800" font-size="15" fill="#FBF6EE">Laguna</text><rect x="-7" y="0" width="14" height="420" rx="7" fill="#0F1923" opacity=".6"/><rect x="-7" y="${F(420-420*prog)}" width="14" height="${F(420*prog)}" rx="7" fill="#CF4616"/><circle cx="0" cy="${F(420-420*prog)}" r="11" fill="#FBF6EE"/><circle cx="0" cy="${F(420-420*prog)}" r="6" fill="#357889"/></g>`;
 return {svg:s,spots}};

// C6: calibrated descent + traffic, spots for cues
{const c6van=SC.c6;SC.c6=(t,a)=>{UID=0;const road=seg(t,57,62);let s='',spots={};const V=78;
 if(road<1){const prog=t<38?t*V:(38*V+Math.max(0,Math.min(t,57)-46)*V);const gx=400+prog;const camX=520-gx,camY=560-(gC6(gx)+30);
  let f=skyG(['#4F86C6','#9CC0E4','#E2EEF4'])+clouds(a,110,'#FFFFFF',.8,14,6,6);
  const cx=(a*40)%2200-300,cy=170+30*Math.sin(a*.5);f+=`<path d="M${F(cx-46)} ${F(cy+6*Math.sin(a*2))} Q${F(cx-20)} ${F(cy-8)} ${F(cx)} ${F(cy)} Q${F(cx+20)} ${F(cy-8)} ${F(cx+46)} ${F(cy+6*Math.sin(a*2))}" stroke="#1A1A1E" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="${F(cx)}" cy="${F(cy-1)}" r="4" fill="#EFE2CE"/>`;
  f+=chalten(1300+camX*.03,430,.55,{base:'#8A90A0',shade:'#5A606E',snow:'#fff',snowOp:.6,skirt:'#7A8A6A'});
  f+=`<path d="${fnPath(x=>440+30*wav(x-camX*.15,6),0,W,900)}" fill="#6E8A6A"/>`;
  f+=`<g transform="translate(${F(camX)} ${F(camY)})">`;
  const R=rng(5);for(let i=0;i<90;i++){const x=i*64+R()*40-300;const y=gC6(x)-36;const h=110+R()*80;const autumn=R()<.15;f+=lenga(x,y,h,autumn?['#B8541E','#C9762A'][i%2]:['#3F6B3A','#4C7A3A','#36603A'][i%3],{a,trunk:'#4A3A2C',seed:i})}
  f+=`<path d="${fnPath(x=>gC6(x)-36,-400,6200,2400)}" fill="#7A8A5A"/><path d="${fnPath(x=>gC6(x)+14,-400,6200,2400)}" fill="#A08A62"/><path d="${fnPath(x=>gC6(x)+58,-400,6200,2400)}" fill="#6E7E50"/>`;
  for(let i=0;i<80;i++){const x=-300+i*80+R()*50;const y=gC6(x)+70+R()*60;f+=`<ellipse cx="${F(x)}" cy="${F(y)}" rx="${F(20+R()*30)}" ry="${F(10+R()*12)}" fill="#5E7046"/>`}
  if(t<40){const UPV=55;['X1','X2','X3','X4','X5','X1','X3','X2'].forEach((p,i)=>{const w0=600+i*260;const x=gx+((w0-(V+UPV)*t)%2100+2100)%2100-500;f+=person(x,gC6(x)+32,1.15,p,{pose:'walk',dist:UPV*t+i*17,dir:-1,a})})}
  const PX=400+38*V+560,PY=gC6(PX)-30;
  if(t>24){f+=`<path d="M${PX-220} ${PY+40} Q${PX-80} ${PY-34} ${PX+40} ${PY-12} Q${PX+170} ${PY-22} ${PX+240} ${PY+46}Z" fill="#8A8478"/><path d="M${PX-30} ${PY-2} Q${PX+40} ${PY-14} ${PX+110} ${PY-2} L${PX+110} ${PY+6} L${PX-30} ${PY+6}Z" fill="#B8865A"/><path d="M${PX+100} ${PY-4} l18 -10 l6 6Z" fill="#B8865A"/>`+puma(PX-40,PY+4,1.3,a)+`<path d="M${PX-180} ${PY+44} q20 -30 40 0 q20 -26 40 0 q20 -30 40 0 q20 -28 40 0" fill="#5E7A4A"/>`;spots.puma=[PX-40+camX,PY-36+camY,64,'el puma','the puma'];spots.guanaco=[PX+50+camX,PY-6+camY,46,'el guanaco','the guanaco']}
  const st=t>=38&&t<46;['A','C','K','W'].forEach((p,i)=>{const x=gx-i*115;f+=person(x,gC6(x)+32,1.4,p,{pose:st?'stand':'walk',dist:prog+i*19,a})});
  f+='</g>';s+=`<g opacity="${O(1-road)}">${f}</g>`}
 if(road>0){const r=c6van(Math.max(t,62.001),a);s+=`<g opacity="${O(road)}">${r.svg}</g>`;spots.camioneta=[760,680,110,'la camioneta','the van'];{const dist=(Math.min(t,81)-57)*260+Math.max(0,t-89)*260;const g=[[300,600],[1150,612],[1420,596]].map(([x,y])=>[((x+dist*.35)%1900)-150,y]).filter(q=>q[0]>150&&q[0]<1450).sort((p,q)=>Math.abs(p[0]-800)-Math.abs(q[0]-800))[0];if(g)spots.guanacos=[g[0]+10,g[1]-40,55,'los guanacos','the guanacos']}}
 return {svg:s,spots}}}
// C5: the arriving hiker's steps match his speed
{const c5base=SC.c5;SC.c5=(t,a,I)=>c5base(t,a,I)}

// ===== v2.4 performance: static layers are built once; only the camera transform and moving things update =====
// Scenes may return {pre, bg:{key,svg,tf}, mid, fg:{key,svg,tf}, post, spots}
const C4L={};
SC.c4=(t,a)=>{UID=0;const dawn=seg(t,55,100);const db=Math.round(dawn*40)/40;const wx=c4Wx(t),wy=c4Surf(wx);const camX=640-wx,camY=600-gC4(wx);const tf=`translate(${F(camX)} ${F(camY)})`;
 let pre=skyG([mix('#0B1430','#1E2E62',dawn),mix('#1E2B55','#5A5E9A',dawn),mix('#3A3F6A','#E3A27E',dawn)])+stars(.75*(1-dawn),a,520);
 pre+=`<path d="${fnPath(x=>520+40*wav(x-camX*.05,5),0,W,900,24)}" fill="${mix('#141C34','#2A3058',dawn)}"/><path d="${fnPath(x=>600+30*wav(x-camX*.1,11),0,W,900,24)}" fill="${mix('#101828','#232A48',dawn)}"/>`;
 if(!C4L[db]){const R=rng(21);let b='',f='';
  for(let i=0;i<80;i++){const x=-300+i*36+R()*40;const w=16+R()*54,h=12+R()*36;const off=-20-R()*120;b+=boulder(x,gC4(x)+off+h*.2,w,h,mix(['#3E4450','#4A505C','#444852'][i%3],mix('#1E2B55','#6A6090',db),.35),200+i)}
  b=`<path d="${fnPath(x=>gC4(x)-150,-400,2600,2400,12)}" fill="${mix('#262B36','#3E3C48',db)}"/>`+b+`<path d="${fnPath(gC4,-400,2600,2400,12)}" fill="${mix('#30353F','#4E4A52',db)}"/>`;
  for(let i=0;i<220;i++){const x=-300+R()*2900;const y=gC4(x)+4+R()*120;b+=`<ellipse cx="${F(x)}" cy="${F(y)}" rx="${F(2+R()*5)}" ry="${F(1.5+R()*3)}" fill="${['#5A5E68','#3E424C','#6A6460'][i%3]}" opacity=".8"/>`}
  for(let i=0;i<40;i++){const x=-200+i*70+R()*40;const y=gC4(x)+6+R()*30;b+=`<path d="M${F(x)} ${F(y)} l-6 -14 M${F(x)} ${F(y)} l0 -18 M${F(x)} ${F(y)} l7 -13" stroke="${mix('#4A5A3A','#6A7A4A',db)}" stroke-width="2.5" stroke-linecap="round"/>`}
  for(let i=0;i<12;i++){const x=200+i*180;if(x>1200&&x<1720)continue;const y=gC4(x);b+=`<g transform="translate(${x} ${F(y+3)})"><ellipse cx="0" cy="0" rx="14" ry="5" fill="#6A6460"/><ellipse cx="0" cy="-7" rx="10" ry="5" fill="#77706A"/><ellipse cx="0" cy="-13" rx="6" ry="4" fill="#857D76"/></g>`}
  C4ROCKS.forEach(([id,x,w,h,col])=>{b+=`<g data-rock="${id}">`+boulder(x,gC4(x)+h*.25,w,h,col,300+x)+'</g>'});
  for(let i=0;i<30;i++){const x=-200+i*95+R()*50;const w=30+R()*60,h=20+R()*40;f+=boulder(x,gC4(x)+110+R()*80,w,h,mix('#2A2E38','#44404A',db),500+i)}
  C4L[db]=[b,f]}
 const spots={};C4ROCKS.forEach(([id,x,w,h,col,lab])=>{spots[id]=[x+camX,gC4(x)+h*.25-h*.5+camY,Math.max(w,h)*.95,lab,'']});
 // 'cue' = lights up when a line names it, but is never a thing to tap: the rocks themselves are
 spots.rocas=[...spots.rB.slice(0,2),90,'las rocas','the rocks','cue'];
 let mid=`<g transform="${tf}">`;
 const kx=Math.max(300,wx-95);mid+=person(kx,c4Surf(kx)+4,1.45,'K',{pose:'climb',dist:kx*1.1,lamp:dawn<.75,beamA:-30,beamLen:200,beamOp:.4*(1-dawn),dark:.25*(1-dawn),breath:true,a});
 mid+=person(wx,wy+4,1.45,'W',{pose:'climb',dist:wx*1.1,lamp:dawn<.75,beamA:-30,beamLen:200,beamOp:.4*(1-dawn),dark:.25*(1-dawn),breath:true,a});
 const rd=Math.max(0,Math.min(t,48)-38)*190;if(t<48){[['A',wx+150+rd],['C',wx+90+rd*.96]].forEach(([p,x],i)=>{const running=t>38;mid+=person(x,gC4(x)+4,1.45,p,{pose:running?'run':'climb',dist:running?rd+i*30:x*1.1,lean:running?10:0,lamp:true,beamA:-28,beamLen:170,beamOp:.4,dark:.25,a})})}
 mid+='</g>';
 const prog=cl((wx-300)/1420);const post=`<g transform="translate(1530 150)"><text x="0" y="-18" text-anchor="middle" font-family="Atkinson" font-weight="800" font-size="15" fill="#FBF6EE">Laguna</text><rect x="-7" y="0" width="14" height="420" rx="7" fill="#0F1923" opacity=".6"/><rect x="-7" y="${F(420-420*prog)}" width="14" height="${F(420*prog)}" rx="7" fill="#CF4616"/><circle cx="0" cy="${F(420-420*prog)}" r="11" fill="#FBF6EE"/><circle cx="0" cy="${F(420-420*prog)}" r="6" fill="#357889"/></g>`;
 return {pre,bg:{key:'c4'+db,svg:C4L[db][0],tf},mid,fg:{key:'c4f'+db,svg:C4L[db][1],tf},post,spots}};

// C6 forest: trees and ground built once (they still sway via one shared transform)
let C6F=null;
{const c6prev=SC.c6;SC.c6=(t,a)=>{const road=seg(t,57,62);if(t>=62)return c6prev(t,a);
 UID=0;const V=78;const prog=t<38?t*V:(38*V+Math.max(0,Math.min(t,57)-46)*V);const gx=400+prog;const camX=520-gx,camY=560-(gC6(gx)+30);const tf=`translate(${F(camX)} ${F(camY)})`;
 let pre=skyG(['#4F86C6','#9CC0E4','#E2EEF4'])+clouds(a,110,'#FFFFFF',.8,14,6,6);
 const cx=(a*40)%2200-300,cy=170+30*Math.sin(a*.5);pre+=`<path d="M${F(cx-46)} ${F(cy+6*Math.sin(a*2))} Q${F(cx-20)} ${F(cy-8)} ${F(cx)} ${F(cy)} Q${F(cx+20)} ${F(cy-8)} ${F(cx+46)} ${F(cy+6*Math.sin(a*2))}" stroke="#1A1A1E" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="${F(cx)}" cy="${F(cy-1)}" r="4" fill="#EFE2CE"/>`;
 pre+=chalten(1300+camX*.03,430,.55,{base:'#8A90A0',shade:'#5A606E',snow:'#fff',snowOp:.6,skirt:'#7A8A6A'})+`<path d="${fnPath(x=>440+30*wav(x-camX*.15,6),0,W,900,24)}" fill="#6E8A6A"/>`;
 if(!C6F){const R=rng(5);let b='';for(let i=0;i<90;i++){const x=i*64+R()*40-300;const y=gC6(x)-36;const h=110+R()*80;const autumn=R()<.15;b+=lenga(x,y,h,autumn?['#B8541E','#C9762A'][i%2]:['#3F6B3A','#4C7A3A','#36603A'][i%3],{trunk:'#4A3A2C',seed:i})}
  b+=`<path d="${fnPath(x=>gC6(x)-36,-400,6200,2400)}" fill="#7A8A5A"/><path d="${fnPath(x=>gC6(x)+14,-400,6200,2400)}" fill="#A08A62"/><path d="${fnPath(x=>gC6(x)+58,-400,6200,2400)}" fill="#6E7E50"/>`;
  for(let i=0;i<80;i++){const x=-300+i*80+R()*50;const y=gC6(x)+70+R()*60;b+=`<ellipse cx="${F(x)}" cy="${F(y)}" rx="${F(20+R()*30)}" ry="${F(10+R()*12)}" fill="#5E7046"/>`}C6F=b}
 let mid=`<g transform="${tf}">`;const spots={};
 if(t<27){const UPV=55;['X1','X2','X3','X4','X5','X1','X3','X2'].forEach((p,i)=>{const w0=600+i*260;const x=gx+((w0-(V+UPV)*t)%2100+2100)%2100-500;if(t>20&&x>gx+200)return;mid+=person(x,gC6(x)+32,1.15,p,{pose:'walk',dist:UPV*t+i*17,dir:-1,a})})}
 const PX=400+38*V+560,PY=gC6(PX)-30;
 if(t>24){mid+=`<path d="M${PX-220} ${PY+40} Q${PX-80} ${PY-34} ${PX+40} ${PY-12} Q${PX+170} ${PY-22} ${PX+240} ${PY+46}Z" fill="#8A8478"/><path d="M${PX-30} ${PY-2} Q${PX+40} ${PY-14} ${PX+110} ${PY-2} L${PX+110} ${PY+6} L${PX-30} ${PY+6}Z" fill="#B8865A"/><path d="M${PX+100} ${PY-4} l18 -10 l6 6Z" fill="#B8865A"/>`+puma(PX-40,PY+4,1.3,a)+`<path d="M${PX-180} ${PY+44} q20 -30 40 0 q20 -26 40 0 q20 -30 40 0 q20 -28 40 0" fill="#5E7A4A"/>`;spots.puma=[PX-40+camX,PY-36+camY,64,'el puma','the puma'];spots.guanaco=[PX+50+camX,PY-6+camY,46,'el guanaco','the guanaco']}
 const st=t>=38&&t<46;['A','C','K','W'].forEach((p,i)=>{const x=gx-i*115;mid+=person(x,gC6(x)+32,1.4,p,{pose:st?'stand':'walk',dist:prog+i*19,a})});
 mid+='</g>';
 // 57 to 62 s: the forest stays whole underneath and the road scene fades in on top (its ids get a prefix so the two skies don't share one)
 let post='';if(road>0)post=`<g opacity="${O(road)}">${c6prev(62.001,a).svg.replace(/(id="|url\(#)/g,'$1r')}</g>`;
 return {pre,bg:{key:'c6f',svg:C6F,tf},mid,post,spots}}}
