/* Viaja con William. One short film per week, drawn live: each beat is one line of sound plus what the picture does.
   It stops twice for a question, and it can't be skipped ahead the first time. */
(function(g){
const P=g.PEOPLE,I='img/',T=(x,y,s,t,f='#17272C',a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="${s}" fill="${f}">${t}</text>`,TA=(x,y,s,t,f='#17272C')=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Atkinson Hyperlegible Next,Verdana,sans-serif" font-weight="700" font-size="${s}" fill="${f}">${t}</text>`;
/* a person stands on the bottom edge; two drawings swap while they talk */
const who=(w,x,k,c='',m,raw)=>`<g transform="translate(${x} ${900-300*k}) scale(${k})"><g class="wh ${c}" data-w="${w}">${P.raw(raw||w,m||'habla')}</g></g>`;
const ball=(r=60)=>`<g><circle r="${r}" fill="#fff"/><path d="M0 ${-r} A${r} ${r} 0 0 1 0 ${r} A${r*1.5} ${r*1.5} 0 0 0 0 ${-r}Z" fill="#D5D6D0"/><g fill="#17272C"><path d="M0 ${-r*.36} L${r*.34} ${-r*.11} L${r*.21} ${r*.29} L${-r*.21} ${r*.29} L${-r*.34} ${-r*.11}Z"/>${[0,72,144,216,288].map(a=>`<path transform="rotate(${a})" d="M${-r*.2} ${-r*.97} L${r*.2} ${-r*.97} L${r*.13} ${-r*.72} L${-r*.13} ${-r*.72}Z"/>`).join('')}</g><g stroke="#17272C" stroke-width="${r*.05}">${[0,72,144,216,288].map(a=>`<path transform="rotate(${a})" d="M0 ${-r*.36} V${-r*.72}"/>`).join('')}</g></g>`;
/* a speech bubble with the Spanish in it: big, and only while it's being said */
const say=(x,y,w0,h,L,tx,c)=>{const w=Math.round(Math.max(...L.map(t=>t.length))*29+96);x=Math.min(x,1590-w);return `<g class="bb1 ${c}"><path d="M${tx} ${y+h-6} l${tx<x+w/2?-34:34} 62 l${tx<x+w/2?84:-84} -62Z" fill="#fff"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="34" fill="#fff"/>${L.map((t,i)=>T(x+w/2,y+h/2+(i-(L.length-1)/2)*66+19,54,t)).join('')}</g>`};
const cloud=(x,y,k,f='#fff',c='')=>`<g transform="translate(${x} ${y}) scale(${k})"><path class="${c}" d="M-110 30 a44 44 0 0 1 14 -84 a62 62 0 0 1 116 -18 a50 50 0 0 1 84 38 a34 34 0 0 1 -4 64Z" fill="${f}"/></g>`;
const flag=(x,y,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})"><rect width="72" height="48" fill="#fff"/><path d="M0 0H72V8H0Z M0 40H72V48H0Z" fill="#163E8C"/><path d="M0 16H72V32H0Z" fill="#B5321B"/></g>`;
const plane=`<path d="M92 0 C92 -12 70 -18 48 -18 H14 L-26 -76 H-46 L-24 -18 H-62 L-80 -40 H-94 L-84 0 L-94 40 H-80 L-62 18 H-24 L-46 76 H-26 L14 18 H48 C70 18 92 12 92 0Z" fill="#fff"/><path d="M92 0 C92 12 70 18 48 18 H14 L-26 76 H-46 L-24 18 H-62 L-80 40 H-94 L-84 0Z" fill="#D5D6D0"/>`;
const post=(x,t,s,c,ex='')=>`<g class="${c}"><rect x="${x-190}" y="560" width="380" height="180" rx="20" fill="#F8F1E1"/><rect x="${x-190}" y="560" width="380" height="54" rx="20" fill="#B5321B"/><rect x="${x-190}" y="590" width="380" height="24" fill="#B5321B"/>${TA(x,600,30,s,'#fff')}${T(x,700,68,t)}${ex}</g>`;
const mount='<path d="M-3000 560 L-200 560 L160 330 L420 470 L760 260 L1100 480 L1380 350 L1800 560 H4600 V1200 H-3000Z" fill="#2F7D4F"/><path d="M760 260 L1100 480 L1380 350 L1800 560 H900Z" fill="#276B43"/>';
const fence=(y,c='')=>`<g class="${c}">${Array.from({length:44},(_,i)=>{const x=-1500+i*105;return `<path d="M${x} ${y} l44 -44 l44 44 V1000 H${x}Z" fill="${i%2?'#EFE8DA':'#F8F1E1'}"/>`}).join('')}<path d="M-1600 ${y+70} H3200 v34 H-1600Z M-1600 ${y+230} H3200 v34 H-1600Z" fill="#D9CBA8"/></g>`;
const tagF=(w,x,n,bg,i)=>`<g class="fc" style="--i:${i}"><rect x="${x}" y="120" width="250" height="440" rx="22" fill="${bg}"/><clipPath id="fc${i}"><rect x="${x}" y="120" width="250" height="440" rx="22"/></clipPath><g clip-path="url(#fc${i})"><g transform="translate(${x+125} 334) scale(.62)">${P.raw(w,'feliz')}</g><rect x="${x}" y="500" width="250" height="60" fill="#fff"/></g>${T(x+125,545,42,n)}</g>`;
const winF=(x,y,w,i,s=1)=>`<g><rect x="${x-10}" y="${y-10}" width="180" height="180" rx="8" fill="#6E2417"/><rect x="${x}" y="${y}" width="160" height="160" fill="#F9D98A"/><clipPath id="wn${i}"><rect x="${x}" y="${y}" width="160" height="160"/></clipPath><g clip-path="url(#wn${i})"><g transform="translate(${x+80} ${y+92}) scale(.34)"><g class="up1" style="--i:${i}">${P.raw(w,'feliz')}</g></g></g><path d="M${x+80} ${y} v160 M${x} ${y+80} h160" stroke="#6E2417" stroke-width="7" opacity=".55"/></g>`;
/* William says hello before each week's story. In Weeks 2 to 4 he asks something from the week before and waits: the dashed bubble is the student's. */
const dedo=(a,b,r1,c,d,r2)=>{const t=Math.atan2(d-b,c-a),p=(x,y,r,k)=>`${(x+r*Math.cos(t+k)).toFixed(1)} ${(y+r*Math.sin(t+k)).toFixed(1)}`,q=Math.PI/2;return `M${p(a,b,r1,q)} L${p(c,d,r2,q)} A${r2} ${r2} 0 0 0 ${p(c,d,r2,-q)} L${p(a,b,r1,-q)}Z`};
/* his right hand, palm out: the thumb is on the side by his face */
const mano=(x,y)=>{const F=[[-52,-128,20,-84,-222,16],[-20,-140,22,-32,-268,18],[18,-140,22,20,-280,18.500],[53,-130,21,70,-256,17.500]],L='#FDC19D',D='#E9A578',K='#B9704A';
 return `<g transform="translate(${x} ${y})"><g class="hey"><path d="M-62 34 C-74 150 -92 300 -100 520 H128 C112 300 84 150 62 34 Q0 52 -62 34Z" fill="#212C4C"/><path d="M62 34 C84 150 112 300 128 520 H84 C74 320 56 160 36 42Z" fill="#192240"/><path d="M-46 -40 C-42 0 -46 20 -50 40 Q0 56 50 40 C46 16 48 -4 56 -36Z" fill="${D}"/><path d="M-64 30 Q0 54 64 30 L67 52 Q0 76 -67 52Z" fill="#2A375D"/>`
 +`<path d="M66 -22 C96 -44 120 -76 136 -112 C146 -136 156 -150 150 -162 C142 -178 120 -172 110 -154 C100 -134 88 -118 70 -112Z" fill="${L}"/><path d="M150 -162 C156 -150 146 -136 136 -112 C120 -76 96 -44 66 -22 L62 -40 C94 -62 112 -92 126 -124 C134 -142 142 -154 150 -162Z" fill="${D}"/>`
 +F.map(f=>`<path d="${dedo(...f)}" fill="${L}"/>`).join('')
 +`<path d="M-72 -126 C-76 -86 -66 -44 -46 -16 Q4 4 54 -14 C74 -36 80 -76 76 -128 C50 -160 -46 -160 -72 -126Z" fill="${L}"/><path d="M-46 -16 Q4 4 54 -14 C68 -30 76 -54 77 -84 C62 -48 34 -34 2 -32 C-20 -31 -36 -30 -52 -26Z" fill="${D}" opacity=".75"/>`
 +`<g fill="none" stroke="${K}" stroke-width="4.500" stroke-linecap="round"><path d="M-36 -140 L-39 -166 M0 -146 L-1 -174 M37 -140 L41 -168"/><path d="M-60 -104 C-34 -90 0 -98 26 -116"/><path d="M-54 -78 C-22 -74 14 -80 60 -106"/><path d="M58 -98 C30 -88 16 -58 22 -26"/></g><g fill="none" stroke="${D}" stroke-width="4" stroke-linecap="round"><path d="M-76 -174 q9 -6 18 -5 M-38 -212 q11 -4 21 -2 M8 -218 q11 -3 22 0 M52 -202 q10 -2 20 3"/></g></g></g>`};
const saludo=(bg,L,tu,tx,re)=>()=>({bg,h:`<circle cx="568" cy="520" r="430" fill="#fff" opacity=".12"/>`+who('anfitrion',568,1.62,'in1')+mano(200,640)+say(800,tu?70:110,560,L.length>1?196:150,L,820,'c-h1')+(re?say(800,110,420,150,[re],820,'c-h2'):'')+(tu?`<g class="tuya"><g class="tt"><rect x="${1500-tu}" y="340" width="512" height="72" rx="36" fill="#F4B52E"/><path transform="translate(${1500-tu+42} 376)" d="M-16 -14 H16 a8 8 0 0 1 8 8 V6 a8 8 0 0 1 -8 8 H2 l-10 11 v-11 H-16 a8 8 0 0 1 -8 -8 V-6 a8 8 0 0 1 8 -8Z" fill="#17272C"/>${T(1500-tu+82,389,38,'Tu turno','#17272C','start')}${`<text x="${1500-tu+272}" y="387" font-family="Atkinson Hyperlegible Next,Verdana,sans-serif" font-weight="600" font-size="30" fill="#17272C">Say it out loud</text>`}</g><path d="M1330 566 l70 66 l14 -66Z" fill="#fff"/><rect x="${1500-tu*1}" y="430" width="${tu}" height="140" rx="34" fill="#fff" stroke="#17272C" stroke-width="7" stroke-dasharray="20 14"/>${tx}</g>`:`<g class="gaf"><rect x="930" y="440" width="500" height="300" rx="34" fill="#fff"/><path d="M930 474 a34 34 0 0 1 34 -34 H1396 a34 34 0 0 1 34 34 V552 H930Z" fill="#B5321B"/>${T(1180,518,58,'Me llamo','#fff')}${T(1180,680,92,'William')}</g>`)});
/* THE DOORS. One new word opens one. x = its middle, y = its top, k = size, c = its three colors, d = when it opens (seconds), or null to stay shut. */
let hn=0;const hoja=(x,y,k,c,dentro,d)=>{const id='hj'+(hn=(hn+1)%60),A='M140 620 V210 A160 160 0 0 1 460 210 V620Z',
 half=(m,cl)=>`<g class="${d==null?'':cl}" style="--d:${d}s"><path d="${m?'M300 50 A160 160 0 0 1 460 210 V620 H300Z':'M140 620 V210 A160 160 0 0 1 300 50 V620Z'}" fill="${c[m]}"/><path d="${m?'M328 98 A122 122 0 0 1 422 222 V340 H328Z M328 374 H422 V500 H328Z M328 534 H422 V640 H328Z':'M272 98 A122 122 0 0 0 178 222 V340 H272Z M178 374 H272 V500 H178Z M178 534 H272 V640 H178Z'}" fill="none" stroke="${c[2]}" stroke-width="7" stroke-linejoin="round"/><circle cx="${m?318:282}" cy="430" r="11" fill="${c[3]||'#F4B52E'}"/><path d="M300 50 V620" stroke="${c[2]}" stroke-width="7"/></g>`;
 return `<g transform="translate(${x-300*k} ${y}) scale(${k})"><path d="M106 620 V210 A194 194 0 0 1 494 210 V620Z" fill="#7A4524"/><path d="M300 16 A194 194 0 0 1 494 210 V620 H460 V210 A160 160 0 0 0 300 50Z" fill="#5C3018"/><clipPath id="${id}"><path d="${A}"/></clipPath><g clip-path="url(#${id})">${dentro||''}${half(0,'hjl')}${half(1,'hjr')}</g></g>`};
const pared=y=>`<path d="M-3000 ${y} H4600 V1600 H-3000Z" fill="#B5321B"/><path d="M-3000 ${y} H4600" stroke="#8E2413" stroke-width="12"/>`,
 AZ=['#17808F','#11697A','#0B4652'],AM=['#F4B52E','#DB9A17','#8A5A08','#5C3018'],VE=['#0F5A47','#0A4335','#062A21'],
 afuera=(sol=1)=>`<rect x="100" width="400" height="640" fill="#2E7DC2"/>${sol?`<image href="${I}sol.png" x="205" y="96" width="190" height="190"/>`:''}<path d="M100 400 L190 306 L250 356 L350 262 L500 400 V640 H100Z" fill="#2F7D4F"/><path d="M100 470 C200 430 380 430 500 476 V640 H100Z" fill="#0F5A47"/>`,
 amiga=()=>`<rect x="100" width="400" height="640" fill="#F7C08A"/><g transform="translate(300 366) scale(.86)">${P.raw('ana','feliz')}</g>`,
 viaje=()=>`${afuera(0)}<path d="M150 330 C230 170 350 140 460 150" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="3 19" stroke-linecap="round"/><g transform="translate(318 178) rotate(-20) scale(1.05)">${plane}</g>`,
 familia=()=>`<rect x="100" width="400" height="640" fill="#F9D98A"/><g transform="translate(376 408) scale(.72)">${P.raw('franco','feliz')}</g><g transform="translate(222 424) scale(.72)">${P.raw('cassandra','feliz')}</g>`;
const S={
 puerta:()=>({bg:'#F3E3C3',h:pared(740)+hoja(1130,86,1.12,AZ,afuera(),1.45)+who('anfitrion',420,1.4,'in1')+say(600,70,270,150,['¡Hola!'],630,'c-h1')}),
 puertas:()=>({bg:'#F3E3C3',h:pared(740)+hoja(300,140,1.05,AM,amiga(),.25)+hoja(800,140,1.05,AZ,viaje(),1.45)+hoja(1300,140,1.05,VE,familia(),2.55)}),
 mipuerta:()=>({bg:'#F3E3C3',h:`<g class="zmd">${pared(800)}${hoja(800,90,1.2,AZ,afuera(),.75)}</g>`}),
 cual:()=>({bg:'#F3E3C3',h:pared(740)+[[300,AM],[800,AZ],[1300,VE]].map(([x,c],i)=>hoja(x,232,.92,c,'',null)+`<g class="pop3" style="--i:${i}">${T(x,214,150,'?','#B5321B')}</g>`).join('')}),
 saludo1:saludo('#17808F',['¡Hola!','Me llamo William.']),
 saludo2:saludo('#17808F',['¡Hola!','¿Cómo te llamas?'],620,T(930,518,54,'Me llamo','#17272C','start')+'<path d="M1205 524 H1460" stroke="#17272C" stroke-width="8" stroke-linecap="round"/>','¡Mucho gusto!'),
 saludo3:saludo('#17808F',['¡Hola!','¿Cómo estás?'],560,T(970,518,54,'Estoy','#17272C','start')+'<path d="M1140 524 H1460" stroke="#17272C" stroke-width="8" stroke-linecap="round"/>','¡Estoy feliz!'),
 saludo4:saludo('#17808F',['¡Hola! ¿Cómo se','escribe tu nombre?'],620,[0,1,2,3,4].map(i=>`<rect x="${920+i*112}" y="456" width="88" height="88" rx="16" fill="#F4B52E"/>`).join(''),'¡Muy bien!'),
 vuelo:()=>({bg:'#2E7DC2',h:cloud(260,190,1.4,'#fff','dr1')+cloud(1320,150,1.1,'#fff','dr2')+cloud(860,90,.8,'#EAF2F8','dr1')+`<image href="${I}sol.png" x="700" y="70" width="230" height="230"/><path d="M330 540 C520 210 1080 210 1270 540" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="4 26" stroke-linecap="round"/>`+post(330,'Atlanta','Georgia','po1')+post(1270,'San José','Costa Rica','po2',flag(1390,520,1.1))+`<g class="fly">${plane}</g>`}),
 aeropuerto:()=>({bg:'#EFE8DA',h:`<rect x="-3000" y="-600" width="7600" height="760" fill="#8CC3D6"/><path d="M-3000 160 H4600 V720 H-3000Z" fill="#F2E2BE"/><path d="M-3000 720 H4600 V1400 H-3000Z" fill="#C9A661"/>${Array.from({length:14},(_,i)=>`<path d="M${-1500+i*330} -300 V160" stroke="#fff" stroke-width="18"/>`).join('')}<g transform="translate(1250 70) scale(.9)">${plane}</g><rect x="60" y="190" width="380" height="112" rx="14" fill="#17272C"/>${T(250,250,52,'Llegadas','#F4B52E')}${TA(250,286,24,'Arrivals','#fff')}`+who('cassandra',620,1.22,'in1')+who('franco',1060,1.22,'in2')+`<g class="in3"><rect x="580" y="742" width="520" height="136" rx="16" fill="#fff" stroke="#B5321B" stroke-width="12"/>${T(840,834,68,'¡Bienvenidos!','#B5321B')}</g>`+say(660,24,800,186,['¡Hola! Me llamo Cassandra.','¿Cómo se llama usted?'],760,'c-cassandra')}),
 duda:()=>({bg:'#163E8C',h:who('anfitrion',800,1.5,'in1','')+[[430,360,190,-14],[1190,330,230,12],[300,640,120,-20],[1330,640,140,18]].map(([x,y,s,r],i)=>`<g transform="translate(${x} ${y}) rotate(${r})"><g class="qm" style="--i:${i}">${T(0,0,s,'?','#F4B52E')}</g></g>`).join('')}),
 uff:()=>({bg:'#0F5A47',h:who('anfitrion',700,1.5,'in1')+say(930,170,520,150,['Me llamo William.'],1010,'on1')}),
 heredia:()=>({img:'v1-heredia.jpg',h:who('cassandra',500,1.5,'in1')+who('franco',1100,1.5,'in2')+[[500,'Cassandra'],[1100,'Franco']].map(([x,n],i)=>`<g class="pop3" style="--i:${i}"><rect x="${x-180}" y="770" width="360" height="92" rx="20" fill="#fff"/>${T(x,834,58,n)}</g>`).join('')}),
 casa:()=>({bg:'#8CC3D6',h:cloud(240,150,1.2,'#fff','dr1')+cloud(1420,210,1,'#fff','dr2')+mount+`<path d="M-3000 640 H4600 V1400 H-3000Z" fill="#0F5A47"/><path d="M700 1000 L760 800 H850 L930 1000Z" fill="#EFE8DA"/><rect x="270" y="330" width="1060" height="480" fill="#F4B52E"/><path d="M900 330 H1330 V810 H900Z" fill="#E3A21F"/><path d="M200 340 L330 150 H1270 L1400 340Z" fill="#B5321B"/><path d="M900 150 H1270 L1400 340 H900Z" fill="#8E2413"/>${winF(340,400,'luis',0)}${winF(570,400,'mateo',1)}${winF(900,400,'diego',2)}${winF(1120,400,'katy',3)}<path d="M740 810 V640 a65 65 0 0 1 130 0 V810Z" fill="#17808F"/><circle cx="848" cy="730" r="8" fill="#F4B52E"/>${winF(340,620,'franco',4)}${winF(1120,620,'cassandra',5)}<g fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round">${[[1080,'M0 0 q-34 -40 0 -80 q34 -40 0 -80'],[1130,'M0 0 q-34 -40 0 -80 q34 -40 0 -80'],[1180,'M0 0 q-34 -40 0 -80 q34 -40 0 -80']].map(([x,d],i)=>`<g transform="translate(${x} 146)"><path class="stm" style="--i:${i}" d="${d}"/></g>`).join('')}</g><rect x="1060" y="96" width="140" height="70" fill="#6E2417"/>`}),
 patio:()=>({img:'v1-patio.jpg',h:who('anfitrion',470,1.3,'in1')+`<g class="run">${who('mateo',1010,1.3)}<g transform="translate(1290 760)"><g class="spin">${ball(86)}</g></g></g>`+say(800,10,620,176,['¡Hola! Me llamo Mateo.','¿Y tú?'],1010,'c-mateo')}),
 cancha:()=>({bg:'#8CC3D6',h:cloud(300,140,1.2,'#fff','dr1')+cloud(1250,110,1,'#fff','dr2')+mount+`<path d="M-3000 560 H4600 V1400 H-3000Z" fill="#3F8A4E"/>${Array.from({length:12},(_,i)=>`<path d="M${-2400+i*560} 1000 L${-1000+i*300} 560 H${-850+i*300} L${-2120+i*560} 1000Z" fill="#4A9A5A"/>`).join('')}<path d="M620 560 V400 H980 V560" fill="none" stroke="#fff" stroke-width="13"/><path d="M620 400 H980 V560 H620Z" fill="#fff" opacity=".22"/>`+`<g transform="translate(800 640)"><g class="bnc">${ball(52)}</g></g>`+who('mateo',330,1.15,'in1')+who('diego',800,1.15,'in2')+who('luis',1270,1.15,'in3')+say(60,90,460,130,['¡Me llamo Mateo!'],330,'c-mateo')+say(540,90,460,130,['¡Me llamo Diego!'],800,'c-diego')+say(1010,90,460,130,['¡Me llamo Luis!'],1270,'c-luis')}),
 gol:()=>({bg:'#8CC3D6',h:cloud(300,140,1.2,'#fff','dr1')+mount+`<path d="M-3000 560 H4600 V1400 H-3000Z" fill="#3F8A4E"/>`+who('anfitrion',560,1.5,'in1')+`<g transform="translate(980 800)"><g class="bnc">${ball(74)}</g></g>`+say(800,130,600,150,['¡Me llamo William!'],850,'c-host')}),
 cerca:()=>({bg:'#8CC3D6',h:cloud(300,140,1.2,'#fff','dr1')+cloud(1300,120,1,'#fff','dr2')+mount+`<path d="M1040 520 L1120 340 H1500 L1580 520 V640 H1040Z" fill="#B5321B"/><rect x="1080" y="500" width="460" height="300" fill="#F7F4EC"/><rect x="1150" y="540" width="100" height="90" fill="#163E8C"/><rect x="1370" y="540" width="100" height="90" fill="#163E8C"/>`+`<g class="arc"><g class="spin2">${ball(80)}</g></g>`+fence(600)}),
 vecina:()=>({bg:'#8CC3D6',h:cloud(260,140,1.2,'#fff','dr1')+cloud(1400,130,1,'#fff','dr2')+mount+`<g class="rise">${who('victoria',800,1.5)}</g><g transform="translate(1080 520)"><g class="rise">${ball(92)}</g></g>`+`<g class="reach"><g transform="translate(545 640) rotate(33) scale(1.05)"><path d="M300 -78 L128 -46 V58 L300 86Z" fill="#163E8C"/><path d="M126 -50 h22 v112 h-22z" fill="#F4B52E"/><path d="M126 -40 C84 -52 40 -54 -14 -44 C-60 -40 -108 -30 -112 -14 C-114 2 -70 4 -40 2 C-70 8 -104 16 -98 30 C-92 42 -56 32 -34 28 C-56 38 -74 50 -64 58 C-52 66 -26 54 -8 48 C20 66 80 66 126 50Z" fill="#E3AC7C"/><path d="M-40 2 C-20 2 0 0 14 -4 M-34 28 C-14 26 4 22 16 18 M-14 -44 C-34 -60 -44 -78 -30 -84 C-14 -88 10 -66 40 -52" fill="none" stroke="#C5875A" stroke-width="6" stroke-linecap="round"/><path d="M-14 -44 C-34 -60 -44 -78 -30 -84 C-14 -88 14 -62 50 -46Z" fill="#E3AC7C"/></g></g>`+fence(690)+say(930,110,560,150,['Me llamo Victoria.'],1000,'c-victoria v1')+say(930,110,440,150,['Mucho gusto.'],1000,'c-victoria v2')+`<g class="hand1"><rect x="80" y="250" width="480" height="330" rx="28" fill="#B5321B"/><svg x="100" y="270" width="440" height="290" viewBox="-240 -150 480 300">${g.PX.shakeArt()}</svg></g>`}),
 fin:()=>({bg:'#0F2340',h:[['cassandra','Cassandra','#D9C48F'],['franco','Franco','#F4B52E'],['mateo','Mateo','#1E4FAE'],['diego','Diego','#17808F'],['luis','Luis','#B5321B'],['victoria','Victoria','#8CC3D6']].map(([w,n,c],i)=>tagF(w,30+i*258,n,c,i)).join('')+`<g transform="translate(800 740)"><g class="bnc">${ball(80)}</g></g>`}),
 turno:()=>({bg:'#F4B52E',h:`<g class="pop3"><rect x="330" y="170" width="940" height="560" rx="54" fill="#fff"/><path d="M330 224 a54 54 0 0 1 54 -54 H1216 a54 54 0 0 1 54 54 V350 H330Z" fill="#B5321B"/>${T(800,302,110,'Me llamo','#fff')}<path class="wr" d="M440 610 H1160" stroke="#17272C" stroke-width="12" stroke-linecap="round"/></g>`})};
/* n = William's voice; the rest speak Spanish. x marks a sound effect. go = which line is showing its bubble */
const V1=[
 ['saludo1','host','¡Hola! Me llamo William.',{go:'c-h1',cap:'',h:900}],
 ['puerta','host','One new word can open a door.',{go:'c-h1'}],
 ['puertas','host',"A new friend. A trip. Una familia you haven't met yet.",{h:700}],
 ['mipuerta','host',"Here's a door that opened for me."],
 ['vuelo','host','I flew to Costa Rica to study español.',{x:'plane'}],
 ['aeropuerto','host',"I got off the plane, and una familia I'd never met was waiting for me."],
 ['aeropuerto','cassandra','¡Hola! Me llamo Cassandra. ¿Cómo se llama usted?',{go:'c-cassandra'}],
 ['duda','host',"Uh oh. She's asking me something. What do I say?"],
 {stop:1,w:'cassandra',es:'¡Hola! Me llamo Cassandra. ¿Cómo se llama usted?',q:'What do I say?',o:[['Me llamo William.'],['¡Buenos días!'],['Mucho gusto.']]},
 ['uff','host','Me llamo William.',{go:'on1',cap:''}],
 ['uff','host','Whew. Got it.'],
 ['heredia','host','Cassandra and Franco were my host parents.'],
 ['casa','host','Their house was big, it smelled amazing, and it was full of people.'],
 ['patio','host',"I hadn't even put my bag down when their son ran in with a soccer ball."],
 ['patio','mateo','¡Hola! Me llamo Mateo. ¿Y tú?',{go:'c-mateo'}],
 ['cancha','host',"Five minutes later, I'm on a soccer field, and everybody's yelling names."],
 ['cancha','mateo','¡Me llamo Mateo!',{go:'c-mateo',q:1}],['cancha','diego','¡Me llamo Diego!',{go:'c-diego',q:1}],['cancha','luis','¡Me llamo Luis!',{go:'c-luis'}],
 ['gol','host',"I'm terrible at soccer. But I know how to say my name."],
 ['gol','host','¡Me llamo William!',{go:'c-host',cap:'',q:1}],
 ['cerca','host',"The ball goes flying over the fence, right into the neighbor's yard.",{x:'kick'}],
 ['vecina','host','And here she comes.'],
 ['vecina','victoria','Me llamo Victoria.',{go:'v1'}],
 ['vecina','host','She hands me the ball, and holds out her hand.',{k:'give'}],
 ['vecina','victoria','Mucho gusto.',{go:'v2',k:'give'}],
 {stop:2,w:'victoria',es:'Mucho gusto.',q:'What did she just say?',ask:1,p:['gusto','adios','duerme']},
 ['vecina','host','Yes! Mucho gusto. Nice to meet you.',{k:'met'}],
 ['fin','host','One day, six new people, and one very lucky soccer ball.'],
 ['turno','host','And it all started with two words: me llamo.'],
 ['cual','host','What door will you open?',{h:800}],
 ['turno','host',"Esta semana, it's your turn!"]];
/* ---------- Weeks 2, 3 and 4 ---------- */
/* a picture from the dictionary, placed anywhere in a scene, so a word always looks the same */
const pic=(n,x,y,w,h,r=26,c='',i=0)=>{const s=g.PX.PIC[n](),v=s.slice(s.indexOf('<svg'),s.lastIndexOf('</svg>')+6),bg=(s.match(/background:([^;"]+)/)||[])[1]||'#163E8C';return `<g class="${c}" style="--i:${i}"><clipPath id="pk${n}${x}${y}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath><g clip-path="url(#pk${n}${x}${y})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bg}"/>${v.replace('<svg',`<svg x="${x}" y="${y}" width="${w}" height="${h}"`)}</g></g>`};
const casco=(c='#D8382B',d='#A8281D')=>`<path d="M-116 -50 C-134 -258 134 -258 116 -50 Q0 -78 -116 -50Z" fill="${c}"/><path d="M16 -205 C92 -200 124 -140 116 -50 Q62 -70 20 -70Z" fill="${d}"/><path d="M-126 -50 Q0 -80 126 -50 L122 -30 Q0 -60 -122 -30Z" fill="#17272C"/><path d="M-94 -36 L-66 92 M94 -36 L66 92" stroke="#17272C" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M-46 -190 Q-56 -130 -50 -80 M0 -204 V-82 M46 -190 Q56 -130 50 -80" stroke="${d}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
const who2=(w,x,k,c,m,ex)=>who(w,x,k,c,m,w==='anfitrion'?'anfcasco':'').replace(/<\/g><\/g>$/,ex+'</g></g>');
const pasto='<path d="M-3000 560 H4600 V1400 H-3000Z" fill="#3F8A4E"/>'+Array.from({length:12},(_,i)=>`<path d="M${-2400+i*560} 1000 L${-1000+i*300} 560 H${-850+i*300} L${-2120+i*560} 1000Z" fill="#4A9A5A"/>`).join('');
const conf=(n=46)=>Array.from({length:n},(_,i)=>{const x=-900+((i*397)%3400),c=['#F4B52E','#B5321B','#fff','#17808F'][i%4];return `<g class="cf" style="--i:${i%11}"><rect x="${x}" y="${-60-(i*83)%300}" width="26" height="16" fill="${c}" transform="rotate(${i*37} ${x} 0)"/></g>`}).join('');
const casita=(x,y,w,c,r,l=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${900-y}" fill="${c}"/><path d="M${x-24} ${y} L${x+w/2} ${y-76} L${x+w+24} ${y}Z" fill="${r}"/><rect x="${x+w*.16}" y="${y+48}" width="${w*.26}" height="70" fill="${l?'#F9D98A':'#163E8C'}"/><rect x="${x+w*.58}" y="${y+48}" width="${w*.26}" height="70" fill="${l?'#F9D98A':'#163E8C'}"/>`;
const banda=(x,y,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0 V-190" stroke="#EFE8DA" stroke-width="9" stroke-linecap="round"/><g class="wv"><path d="M4 -188 H150 V-140 H4Z" fill="#F4B52E"/><path d="M4 -140 H150 V-92 H4Z" fill="#B5321B"/></g></g>`;
const pick=(c,d,ex='')=>`<path d="M-250 0 V-96 H-20 V-176 Q-18 -190 0 -190 H98 Q116 -190 128 -172 L166 -100 L236 -84 Q254 -78 254 -56 V0Z" fill="${c}"/><path d="M-250 -96 H-20 V-70 H-250Z" fill="${d}"/><path d="M8 -166 H92 L126 -100 H8Z" fill="#CFE4EE"/><circle cx="242" cy="-46" r="13" fill="#F9D98A"/>${[-160,150].map(x=>`<g transform="translate(${x} 4)"><circle r="50" fill="#17272C"/><g class="whl"><circle r="24" fill="#D5D6D0"/><path d="M0 -22 V22 M-22 0 H22" stroke="#17272C" stroke-width="6"/></g></g>`).join('')}${ex}`;
const bus=()=>`<rect x="-560" y="-430" width="1120" height="400" rx="46" fill="#F4B52E"/><path d="M-560 -170 H560 V-76 Q560 -30 514 -30 H-514 Q-560 -30 -560 -76Z" fill="#B5321B"/><path d="M-560 -190 H560 V-168 H-560Z" fill="#fff"/>${['mateo','anfitrion','diego','luis'].map((w,i)=>`<g transform="translate(${-440+i*220} -300)"><clipPath id="bw${i}"><rect x="-90" y="-90" width="180" height="170" rx="18"/></clipPath><rect x="-90" y="-90" width="180" height="170" rx="18" fill="#CFE4EE"/><g clip-path="url(#bw${i})"><g class="bob" style="--i:${i}"><g transform="translate(0 20) scale(.5)">${P.raw(w,'feliz')}</g></g></g></g>`).join('')}<rect x="410" y="-390" width="130" height="190" rx="18" fill="#CFE4EE"/>${[-350,350].map(x=>`<g transform="translate(${x} -30)"><circle r="76" fill="#17272C"/><g class="whl"><circle r="36" fill="#D5D6D0"/><path d="M0 -32 V32 M-32 0 H32" stroke="#17272C" stroke-width="8"/></g></g>`).join('')}`;
const red='<path d="M430 640 V230 H1170 V640" fill="none" stroke="#fff" stroke-width="18"/><path d="'+Array.from({length:14},(_,i)=>`M${456+i*53} 240 V640`).join(' ')+Array.from({length:8},(_,i)=>`M438 ${284+i*50} H1162`).join(' ')+'" stroke="#fff" stroke-width="4" opacity=".55"/>';
const foto=(f,rot,w,h,x=800,y=430,c='pop3')=>`<g class="${c}"><g transform="rotate(${rot} ${x} ${y})"><rect x="${x-w/2-24}" y="${y-h/2-24}" width="${w+48}" height="${h+48}" rx="10" fill="#fff"/><clipPath id="ft${f}"><rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#ft${f})"><image class="kb" href="${I}${f}.jpg" x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/></g></g></g>`;
const letra=(t,x,y,s,c,cls,st='')=>`<g class="${cls}" style="${st}"><rect x="${x-s*.5}" y="${y-s*.6}" width="${s}" height="${s*1.2}" rx="${s*.14}" fill="#fff"/>${T(x,y+s*.3,s*.84,t,c)}</g>`;
const palabra=(x,y,t,w=360)=>`<g class="bb1 wd1"><rect x="${x-w/2}" y="${y-76}" width="${w}" height="150" rx="34" fill="#fff"/>${T(x,y+26,92,t,'#B5321B')}</g>`;
const monte='<path d="M-3000 700 L-900 520 L-200 640 L240 260 L520 480 L860 150 L1180 470 L1400 330 L1800 610 L2600 470 L4600 700 V1400 H-3000Z" fill="#1F6B54"/><path d="M860 150 L1180 470 L1400 330 L1800 610 L2600 470 L4600 700 V1400 H980Z" fill="#175843"/><path d="M-3000 800 Q-400 640 500 760 T2200 740 T4600 800 V1400 H-3000Z" fill="#0F4A39"/>';
const arbol=(x,y,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M-9 0 V-70 H9 V0Z" fill="#5A3B25"/><circle cy="-104" r="54" fill="#2F7D4F"/><path d="M0 -158 A54 54 0 0 1 0 -50Z" fill="#276B43"/></g>`;
/* one small person, all the way down to the shoes, for the zip line and the jump */
const chico=(sh,hc,hel)=>`<path d="M-15 60 L-20 128 M15 60 L20 128" stroke="#3B4148" stroke-width="22" stroke-linecap="round"/><path d="M-32 138 h26 M10 138 h26" stroke="#B5321B" stroke-width="16" stroke-linecap="round"/><path d="M-34 -10 Q0 -30 34 -10 L28 70 H-28Z" fill="${sh}"/><path d="M-26 -14 L22 68 M26 -14 L-22 68" stroke="#17272C" stroke-width="7"/><circle cy="-52" r="32" fill="${hc}"/><path d="M-36 -54 A36 36 0 0 1 36 -54Z" fill="${hel}"/>`;
const tabla=(x,y,k,nm)=>`<g transform="translate(${x} ${y}) scale(${k})"><rect x="-150" y="-200" width="300" height="400" rx="20" fill="#8A5A34"/><rect x="-126" y="-160" width="252" height="336" fill="#fff"/><rect x="-60" y="-226" width="120" height="56" rx="14" fill="#C9CBC6"/>${['Mateo','Diego','Luis'].map((n,i)=>T(-104,-96+i*66,44,n,'#17272C','start')+`<path d="M-108 ${-80+i*66} H108" stroke="#C9CBC6" stroke-width="4"/>`).join('')}<path d="M-108 ${-80+3*66} H108" stroke="#17272C" stroke-width="5"/>${nm||''}</g>`;
const tarj=(n,t,x,c,i,w=420)=>`<g class="pop3" style="--i:${i}"><rect x="${x-w/2-14}" y="126" width="${w+28}" height="560" rx="34" fill="#fff"/>${pic(n,x-w/2,140,w,380,24)}${T(x,642,110,t,c)}</g>`;
const mesa=`<path d="M-3000 -10 H4600 V900 H-3000Z" fill="#F2E2BE"/><path d="M-3000 540 H4600 V900 H-3000Z" fill="#E3C98F"/>`;
const plato=(x,y,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse rx="150" ry="44" fill="#D5D6D0"/><ellipse cy="-8" rx="150" ry="42" fill="#fff"/><path d="M-96 -16 Q-60 -62 -6 -16Z" fill="#6E3A22"/><g fill="#F8F1E1">${[[-80,-24],[-58,-38],[-38,-26],[-62,-22],[-22,-22]].map(([a,b])=>`<ellipse cx="${a}" cy="${b}" rx="7" ry="4"/>`).join('')}</g><ellipse cx="50" cy="-18" rx="56" ry="19" fill="#FFF8EC"/><circle cx="52" cy="-22" r="16" fill="#F4B52E"/></g>`;
const vapor=(x,y)=>`<g fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round">${[-40,10,60].map((d,i)=>`<g transform="translate(${x+d} ${y})"><path class="stm" style="--i:${i}" d="M0 0 q-30 -34 0 -68 q30 -34 0 -68"/></g>`).join('')}</g>`;
const maleta=(x,y,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M-60 -250 V-330 H60 V-250" fill="none" stroke="#17272C" stroke-width="18"/><rect x="-150" y="-250" width="300" height="240" rx="28" fill="#B5321B"/><path d="M20 -250 H122 Q150 -250 150 -222 V-38 Q150 -10 122 -10 H20Z" fill="#8E2413"/><path d="M-96 -250 V-10 M96 -250 V-10" stroke="#F4B52E" stroke-width="16"/><circle cx="-92" r="18" fill="#17272C"/><circle cx="92" r="18" fill="#17272C"/></g>`;
const noche='<path d="M-3000 -100 H4600 V1400 H-3000Z" fill="#0F2340"/>'+Array.from({length:26},(_,i)=>`<circle cx="${-900+(i*431)%3400}" cy="${30+(i*97)%260}" r="${3+i%3}" fill="#F8F1E1" opacity=".8"/>`).join('');
Object.assign(S,{
 /* week 2 */
 gran:()=>({bg:'#F7BE8C',h:`<g class="sun"><image href="${I}sol.png" x="560" y="200" width="480" height="480"/></g><path d="M-3000 620 Q-200 520 700 610 T2400 590 T4600 620 V1400 H-3000Z" fill="#0F5A47"/>${casita(140,560,250,'#F8F1E1','#B5321B')}${casita(1210,540,270,'#17808F','#8E2413')}<path d="M-3000 60 Q800 190 4600 60" fill="none" stroke="#17272C" stroke-width="6"/>${Array.from({length:23},(_,i)=>{const x=-280+i*98,y=112+Math.sin(i/22*Math.PI)*12;return `<path d="M${x} ${y} h70 l-35 84Z" fill="${i%2?'#B5321B':'#F4B52E'}"/>`}).join('')}<path d="M-3000 800 H4600 V1400 H-3000Z" fill="#8E2413"/><path d="M-3000 800 H4600 V822 H-3000Z" fill="#B5321B"/>${vapor(790,650)}${plato(800,820,1.4)}`}),
 cocina:()=>({bg:'#F2E2BE',h:mesa+`<rect x="180" y="120" width="330" height="300" rx="14" fill="#8CC3D6" stroke="#B5321B" stroke-width="20"/><image href="${I}sol.png" x="250" y="170" width="190" height="190"/>`+who('cassandra',800,1.35,'in1')+`<path d="M-3000 800 H4600 V1400 H-3000Z" fill="#8E2413"/>${plato(420,810,1.1)}${plato(1200,810,1.1)}`+say(880,30,700,186,['¡Buenos días, William!','¿Cómo estás?'],960,'c-c1')}),
 cama:()=>({bg:'#4A5F8F',h:who('anfitrion',700,1.5,'in1','hablac')+[[1030,330,90,0],[1130,230,130,1],[1260,120,180,2]].map(([x,y,s,i])=>`<g class="qm" style="--i:${i}">${T(x,y+40,s,'Z','#F4B52E')}</g>`).join('')+say(1000,480,500,150,['Estoy cansado.'],1010,'c-h1')}),
 escuela2:()=>({bg:'#0F5A47',h:`<g class="pop3"><rect x="226" y="66" width="948" height="768" rx="44" fill="#fff"/></g>`+pic('escuela',250,90,900,720,30,'pop3')+`<g class="pop3" style="--i:2"><circle cx="1360" cy="250" r="150" fill="#fff" stroke="#17272C" stroke-width="16"/><path d="M1360 250 V140 M1360 250 L1276 298" stroke="#B5321B" stroke-width="16" stroke-linecap="round"/><circle cx="1360" cy="250" r="14" fill="#17272C"/></g>`}),
 autobus:()=>({bg:'#2E7DC2',h:`<image href="${I}sol.png" x="1230" y="30" width="250" height="250"/>`+cloud(260,130,1.1,'#fff','dr1')+`<g class="hil">${mount}<g transform="translate(4000 0)">${mount}</g></g><path d="M-3000 640 H4600 V1400 H-3000Z" fill="#2F7D4F"/><path d="M-3000 780 H4600 V1400 H-3000Z" fill="#4A4F55"/><g class="rd"><path d="M-3000 850 H6600" stroke="#F4B52E" stroke-width="12" stroke-dasharray="90 70"/></g><g transform="translate(800 850)"><g class="bob">${bus()}</g></g>`}),
 chofer:()=>({bg:'#8CC3D6',h:`<image href="${I}sol.png" x="140" y="50" width="280" height="280"/><path d="M-3000 700 H4600 V1400 H-3000Z" fill="#4A4F55"/><g transform="translate(1390 900) scale(1.5)">${bus()}</g>`+who('senor',640,1.35,'in1')+say(760,60,520,150,['¡Buenas tardes!'],800,'c-s1')}),
 estadio:()=>({img:'v2-estadio.jpg',h:who('anfitrion',470,1.05,'in1')+who('mateo',860,1.05,'in2')+who('luis',1230,1.05,'in3')}),
 escudo:()=>({img:'v2-estadio.jpg',h:`<g class="pop3"><path d="M480 130 H1120 V470 Q1120 720 800 820 Q480 720 480 470Z" fill="#fff"/><path d="M510 160 H1090 V470 Q1090 692 800 786 Q510 692 510 470Z" fill="#F4B52E"/><path d="M510 340 H1090 V470 Q1090 520 1062 570 H538 Q510 520 510 470Z" fill="#B5321B"/>${T(800,490,122,'Heredia','#fff')}<g transform="translate(800 250)">${ball(64)}</g></g>`}),
 empate:()=>({bg:'#0F2340',h:`<g class="pop3"><rect x="270" y="90" width="1060" height="430" rx="40" fill="#17272C" stroke="#F4B52E" stroke-width="12"/>${TA(520,180,48,'Heredia','#F4B52E')}${TA(1080,180,48,'Alajuela','#fff')}${T(520,440,270,'2','#F4B52E')}${T(800,420,190,'–','#fff')}${T(1080,440,270,'2','#fff')}</g>${[["90'",380,0],["105'",800,1],["120'",1220,2]].map(([t,x,i])=>`<g class="lt" style="--d:${.3+i*1.9}s"><rect x="${x-170}" y="600" width="340" height="190" rx="28" fill="${i?'#B5321B':'#163E8C'}"/>${T(x,734,120,t,'#fff')}</g>`).join('')}`}),
 penal:()=>({bg:'#0F2340',h:noche.replace('#0F2340','#163E8C')+pasto+red+`<g class="pen"><g class="spin2">${ball(66)}</g></g>`}),
 golazo:()=>({bg:'#B5321B',h:Array.from({length:18},(_,i)=>`<path d="M800 560 L${800+3000*Math.cos(i*.349)} ${560+3000*Math.sin(i*.349)} L${800+3000*Math.cos(i*.349+.17)} ${560+3000*Math.sin(i*.349+.17)}Z" fill="#C94A30"/>`).join('')+`<g transform="translate(0 90)"><g class="jmp" style="--i:1">${who('diego',360,1.2)}</g><g class="jmp" style="--i:2">${who('luis',1240,1.2)}</g><g class="jmp">${who('mateo',800,1.35)}</g></g>`+conf()+`<g class="bb1 c-g">${T(800,190,190,'¡Gooooool!','#fff')}</g>`}),
 feliz2:()=>({bg:'#F4B52E',h:who('mateo',430,1.35)+who('anfitrion',1130,1.35)+conf(30)+say(560,40,520,176,['¡Estoy feliz!','¿Y tú?'],600,'c-m1')+say(620,60,440,150,['¡Estoy feliz!'],1000,'c-h1')}),
 desfile:()=>({bg:'#0F2340',h:noche+`<image href="${I}luna.png" x="1180" y="20" width="230" height="230"/>${[[-900,'#17808F'],[-560,'#F4B52E'],[-220,'#E08A1E'],[120,'#17808F'],[460,'#F8F1E1'],[800,'#F4B52E'],[1140,'#17808F'],[1480,'#E08A1E'],[1820,'#F8F1E1'],[2160,'#17808F']].map(([x,c],i)=>casita(x,440+(i%3)*30,290,c,'#8E2413',1)).join('')}<path d="M-3000 700 H4600 V1400 H-3000Z" fill="#33383E"/><g class="d1"><g transform="translate(0 850)">${pick('#B5321B','#8E2413',banda(-190,-90)+banda(-90,-90,.9))}</g></g><g class="d2"><g transform="translate(0 850)">${pick('#F4B52E','#DB9A17',banda(-170,-90))}</g></g><g class="d3"><g transform="translate(0 850)">${pick('#17808F','#0F6270',banda(-200,-90)+banda(-80,-90))}</g></g>`+conf(34)}),
 buenas:()=>({bg:'#0F2340',h:noche+`<image href="${I}luna.png" x="60" y="20" width="220" height="220"/><path d="M-3000 700 H4600 V1400 H-3000Z" fill="#0A1A30"/>`+who('cassandra',400,1.35,'in1')+who('anfitrion',1180,1.35,'in2','hablac')+say(500,20,700,186,['¡Buenas noches, William!','¿Cómo estás?'],560,'c-c2')+say(640,40,460,186,['Estoy cansado.','¡Y feliz!'],1040,'c-h2')+say(520,60,460,150,['¡Hasta mañana!'],560,'c-c3')}),
 pregunta:()=>({bg:'#163E8C',h:pic('como',300,110,1000,460,40,'pop3')+`<g class="pop3" style="--i:2">${T(800,740,130,'¿Cómo estás?','#fff')}</g>`}),
 /* week 3 */
 nube:()=>({bg:'#A9CFDC',h:monte+[[200,560,3,'dr1'],[900,480,2.6,'dr2'],[1500,600,3.2,'dr1'],[500,760,3.4,'dr2'],[1250,780,3,'dr1'],[-500,620,3,'dr1'],[2200,640,3,'dr2']].map(([x,y,k,c])=>`<g opacity=".82">${cloud(x,y,k,'#F4F8FA',c)}</g>`).join('')}),
 rana:()=>({bg:'#0F5A47',h:foto('v3-rana',-3,880,556,620,440)+palabra(1280,440,'rana')}),
 puma:()=>({bg:'#8E2413',h:foto('v3-puma',3,780,634,620,440)+palabra(1280,440,'puma')}),
 doce:()=>({bg:'#A9CFDC',h:monte+Array.from({length:13},(_,i)=>{const x=60+i*124,y=[620,560,640,520,600,470,560,420,520,380,470,300,250][i];return [x,y]}).map(([x,y],i,a)=>`${arbol(x,y+90,.8)}${i?`<path class="ln" style="--i:${i}" pathLength="100" d="M${a[i-1][0]} ${a[i-1][1]} L${x} ${y}" stroke="#17272C" stroke-width="7"/><g class="lt" style="--d:${.4+i*.17}s"><circle cx="${x}" cy="${y-18}" r="32" fill="#F4B52E"/>${TA(x,y-6,32,i)}</g>`:''}`).join('')}),
 guia:()=>({bg:'#A9CFDC',h:`<path d="M-3000 700 H4600 V1400 H-3000Z" fill="#4A9A5A"/>${[-700,-300,60,1360,1700,2100].map((x,i)=>arbol(x,820,3+(i%2)*.8)).join('')}`+who2('sofia',560,1.4,'in1','habla',casco('#F4B52E','#DB9A17'))+`<g class="in2">${tabla(1130,600,1.25)}</g>`+say(690,24,600,186,['¡Hola!','¿Cómo te llamas?'],720,'c-s1')+say(690,40,560,150,['¿Cómo se escribe?'],720,'c-s2')+say(690,40,440,150,['¡Muy bien!'],720,'c-s3')}),
 yo3:()=>({bg:'#163E8C',h:who2('anfitrion',700,1.4,'in1','habla',casco())+say(900,170,520,150,['Me llamo William.'],960,'c-h1')}),
 nombre:()=>({bg:'#163E8C',h:who2('anfitrion',800,1.1,'in1','habla',casco())+[...'WILLIAM'].map((t,i)=>letra(t,230+i*190,150,150,['#B5321B','#17808F','#0F5A47'][i%3],'lt',`--d:${[0.05,1.25,2.05,2.77,3.49,4.13,4.77][i]}s`)).join('')}),
 divertido:()=>({bg:'#0F5A47',h:foto('v3-zip',-2,1060,695,800,430)}),
 larga:()=>({bg:'#8CC3D6',h:monte+[[300,300,1.6,'dr1'],[1300,240,1.4,'dr2'],[800,700,2.4,'dr1']].map(([x,y,k,c])=>`<g opacity=".9">${cloud(x,y,k,'#F4F8FA',c)}</g>`).join('')+`<path d="M-3000 -320 L4600 1100" stroke="#17272C" stroke-width="8"/><g class="zp"><g transform="scale(.62)"><path d="M0 -200 V-40" stroke="#17272C" stroke-width="8"/><circle cy="-200" r="20" fill="#17272C"/>${chico('#1F2B4E','#FDC29A','#D8382B')}</g></g>`}),
 aaa:()=>({bg:'#2E7DC2',h:`<g class="wnd">${Array.from({length:16},(_,i)=>`<path d="M${-1600+(i*613)%4200} ${40+i*54} h${300+(i%4)*120}" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".6"/>`).join('')}</g><g class="shk">${who2('anfitrion',620,1.5,'','habla',casco())}</g>`+`<g class="bb1 c-a">${[0,1,2,3].map(i=>T(980+i*150,280+i*46,170+i*44,i===3?'A!':'A','#F4B52E')).join('')}</g>`}),
 calma:()=>({bg:'#A9CFDC',h:monte+`<path d="M-3000 800 H4600 V1400 H-3000Z" fill="#6E4A2C"/><path d="M-3000 800 H4600 V824 H-3000Z" fill="#8A5A34"/>`+who2('daniela',800,1.35,'in1','',casco('#F4B52E','#DB9A17'))}),
 salto:()=>({bg:'#A9CFDC',h:monte+`<g class="jp"><path d="M430 -900 V250" stroke="#17272C" stroke-width="10"/><g transform="translate(430 400) rotate(180)">${chico('#1F4FA8','#D79A68','#F4B52E')}</g></g><g class="pop3"><circle cx="1080" cy="430" r="350" fill="#fff"/><clipPath id="sl"><circle cx="1080" cy="430" r="326"/></clipPath><g clip-path="url(#sl)"><rect x="740" y="90" width="700" height="700" fill="#2E7DC2"/><g class="shk"><g transform="translate(1080 420) scale(1.5)"><g class="wh" data-w="daniela">${P.raw('daniela','habla')}${casco('#F4B52E','#DB9A17')}</g></g></g></g></g>`+say(470,30,440,150,['¡Otra vez!'],880,'c-o')}),
 sonido:()=>({bg:'#F4B52E',h:letra('I',470,430,440,'#B5321B','pop3')+pic('isla',800,160,640,540,36,'pop3',2)}),
 lista:()=>({bg:'#0F5A47',h:`<g class="in1">${tabla(800,440,2,`<path class="wr" d="M-104 176 H60" stroke="none"/>`)}</g><g class="pen2"><g transform="scale(-1 1)"><path d="M0 0 L-26 -64 L-150 -330 L-96 -354 L22 -88Z" fill="#F4B52E"/><path d="M0 0 L-26 -64 L22 -88Z" fill="#F3CDA8"/><path d="M0 0 L-10 -26 L10 -36Z" fill="#17272C"/></g></g>`}),
 /* week 4 */
 cena:()=>({bg:'#F2E2BE',h:mesa+`<rect x="640" y="70" width="320" height="250" rx="14" fill="#0F2340" stroke="#B5321B" stroke-width="18"/><image href="${I}luna.png" x="710" y="100" width="180" height="180"/>`+who('anfitrion',330,1.2,'in1')+who('cassandra',900,1.2,'in2')+who('franco',1330,1.2,'in3')+`<path d="M-3000 790 H4600 V1400 H-3000Z" fill="#8E2413"/>${plato(330,820)}${plato(800,820)}${plato(1300,820)}`+say(400,60,620,150,['¿Cómo está usted?'],440,'c-h1')+say(560,20,640,186,['¡Muy bien, gracias!','¿Y tú?'],880,'c-c1')}),
 cartas:()=>({bg:'#0F2340',h:tarj('us4','usted','','',0).slice(0,0)+tarj('us4','usted',480,'#17808F',0,560)+tarj('tu4','tú',1120,'#B5321B',1,560)}),
 vecino:()=>({img:'v1-heredia.jpg',h:who('senor',560,1.35,'in1')+say(700,30,640,186,['¡Buenos días!','¿Cómo está usted?'],740,'c-s1')}),
 cancha4:()=>({bg:'#8CC3D6',h:cloud(300,140,1.2,'#fff','dr1')+cloud(1300,120,1,'#fff','dr2')+mount+pasto+who('diego',480,1.35,'in1')+who('anfitrion',1160,1.35,'in2')+`<g transform="translate(820 820)"><g class="bnc">${ball(66)}</g></g>`+say(590,20,640,186,['¡Hola, William!','¿Cómo estás vos?'],640,'c-d1')}),
 tres:()=>({bg:'#0F2340',h:tarj('tu4','tú',330,'#B5321B',0)+tarj('us4','usted',800,'#17808F',1)+tarj('vos4','vos',1270,'#0F5A47',2)+`<g class="pop3" style="--i:4"><rect x="620" y="720" width="360" height="140" rx="70" fill="#F4B52E"/>${TA(800,814,76,'you')}</g>`}),
 nadie:()=>({bg:'#17808F',h:who('franco',290,1.1,'in1','feliz')+who('cassandra',640,1.1,'in2','feliz')+who('senor',980,1.1,'in2','feliz')+who('diego',1320,1.1,'in3','feliz')}),
 salidas:()=>({bg:'#EFE8DA',h:`<rect x="-3000" y="-600" width="7600" height="760" fill="#8CC3D6"/><path d="M-3000 160 H4600 V720 H-3000Z" fill="#F2E2BE"/><path d="M-3000 720 H4600 V1400 H-3000Z" fill="#C9A661"/>${Array.from({length:14},(_,i)=>`<path d="M${-1500+i*330} -300 V160" stroke="#fff" stroke-width="18"/>`).join('')}<g transform="translate(1250 80) scale(.9)">${plane}</g><rect x="60" y="200" width="380" height="112" rx="14" fill="#17272C"/>${T(250,260,52,'Salidas','#F4B52E')}${TA(250,296,24,'Departures','#fff')}`+who('anfitrion',760,1.35,'in1')+`<g class="in2">${maleta(1200,880,1.25)}</g>`}),
 despedida:()=>({bg:'#F2E2BE',h:`<path d="M-3000 720 H4600 V1400 H-3000Z" fill="#C9A661"/>`+who('anfitrion',430,1.35,'in1')+who('cassandra',1150,1.35,'in2')+say(400,20,640,186,['¡Adiós, Cassandra!','Muchas gracias.'],560,'c-h1')+say(560,20,640,186,['¡Adiós, William!','¡Pura vida!'],1010,'c-c1')}),
 abrazo:()=>({bg:'#B5321B',h:`<g class="hgl">${who('cassandra',560,1.3)}</g><g class="hgr">${who('franco',1040,1.3,'','feliz')}</g>`+who('anfitrion',800,1.42)+[[300,300,1.4,0],[1300,260,1.7,1],[1180,110,.9,2],[430,130,1,3]].map(([x,y,k,i])=>`<g class="qm" style="--i:${i}"><path transform="translate(${x} ${y}) scale(${k})" d="M0 60 C-90 0 -70 -70 -26 -66 Q-4 -64 0 -40 Q4 -64 26 -66 C70 -70 90 0 0 60Z" fill="#fff"/></g>`).join('')}),
 pasap:()=>({bg:'#F4B52E',h:`<g class="pop3"><rect x="420" y="70" width="760" height="760" rx="40" fill="#163E8C"/><rect x="456" y="106" width="688" height="688" rx="22" fill="#F8F1E1"/>${T(800,220,76,'Mi pasaporte')}<circle cx="800" cy="500" r="210" fill="none" stroke="#C4AC78" stroke-width="8" stroke-dasharray="20 18"/></g><g class="stp"><g transform="rotate(-12 800 500)" ><circle cx="800" cy="500" r="190" fill="none" stroke="#B5321B" stroke-width="16"/><circle cx="800" cy="500" r="160" fill="none" stroke="#B5321B" stroke-width="6"/>${T(800,520,110,'SJO','#B5321B')}${T(800,588,56,'Heredia','#B5321B')}</g></g>`})
});
const V2=[
 ['saludo2','host','¡Hola! ¿Cómo te llamas?',{go:'c-h1',cap:'',k:'espera',h:3200}],
 ['saludo2','host','¡Mucho gusto!',{go:'c-h2',cap:'',k:'resp',h:900}],
 ['gran','host',"It was the day of el gran partido, the big game. And I smelled breakfast."],
 ['cocina','cassandra','¡Buenos días, William! ¿Cómo estás?',{go:'c-c1'}],
 ['cama','host',"I'd been awake for about four seconds."],
 ['cama','host','Estoy cansado.',{go:'c-h1',cap:''}],
 {stop:1,w:'host',es:'Estoy cansado.',q:'How do I feel?',p:['cansado','feliz','hola']},
 ['escuela2','host','Tired. But I had class at eight.'],
 ['chofer','host','By twelve thirty, we were out the door. Lunch, and then the bus.'],
 ['chofer','senor','¡Buenas tardes!',{go:'c-s1'}],
 ['autobus','host','Three hours on that bus, and everybody sang the whole way.'],
 ['estadio','host','And then I saw the lights.'],
 ['escudo','host','My town, Heredia, was playing for the championship.'],
 ['empate','host','The game was tied. So they kept playing. Still tied. So they kept playing again!'],
 ['penal','host','It all came down to one last kick.',{x:'kick',xt:1700,k:'tiro'}],
 ['golazo','mateo','¡Gooooool!',{go:'c-g',x:'crowd'}],
 ['feliz2','mateo','¡Estoy feliz! ¿Y tú?',{go:'c-m1'}],
 {stop:2,w:'mateo',es:'¡Estoy feliz! ¿Y tú?',q:'What do I say?',o:[['¡Estoy feliz!'],['¡Buenas noches!'],['Me llamo William.']]},
 ['feliz2','host','¡Estoy feliz!',{go:'c-h1',cap:''}],
 ['desfile','host','We won! And the whole city came out to celebrate.',{x:'horns'}],
 ['desfile','host','Pickup trucks, flags, a parade in the middle of the night. We watched all of it.'],
 ['buenas','cassandra','¡Buenas noches, William! ¿Cómo estás?',{go:'c-c2'}],
 ['buenas','host','Estoy cansado. ¡Y feliz!',{go:'c-h2',cap:''}],
 ['buenas','cassandra','¡Hasta mañana!',{go:'c-c3'}],
 ['pregunta','host',"Esta semana, somebody's going to ask: ¿Cómo estás? What will you say?"]];
const V3=[
 ['saludo3','host','¡Hola! ¿Cómo estás?',{go:'c-h1',cap:'',k:'espera',h:3200}],
 ['saludo3','host','¡Estoy feliz!',{go:'c-h2',cap:'',k:'resp',h:900}],
 ['nube','host',"High in the mountains of Costa Rica, there's a forest inside the clouds."],
 ['rana','host',"It's where I met this tiny frog."],
 ['rana','voz','Rana.',{go:'wd1',h:900}],
 ['puma','host','And this very serious cat.'],
 ['puma','voz','Puma.',{go:'wd1',h:900}],
 ['doce','host',"But I came for the zip lines. ¡Doce! Twelve of them!"],
 ['guia','sofia','¡Hola! ¿Cómo te llamas?',{go:'c-s1'}],
 ['yo3','host','Me llamo William.',{go:'c-h1',cap:''}],
 ['guia','sofia','¿Cómo se escribe?',{go:'c-s2'}],
 {stop:1,w:'sofia',es:'¿Cómo se escribe?',q:'She has a list and a pen. What does she want?',ask:1,p:['deletrea','duerme','adios']},
 ['yo3','host','She wants me to spell my name. Okay. Here goes.'],
 ['nombre','host','Doble u. I. Ele. Ele. I. A. Eme.',{cap:''}],
 ['guia','sofia','¡Muy bien!',{go:'c-s3'}],
 ['divertido','host','The first nine were fun.'],
 ['larga','host','The last three were long. And the very last one felt a mile long, and a mile high.',{x:'zip',xt:3200}],
 ['yo3','host','I was going so fast that everything rattled. I could only say one letter.'],
 ['aaa','host','¡Aaaaaaaaaaaah!',{go:'c-a',cap:'',x:'zip'}],
 ['calma','host',"Then it was my professor's turn, on the bungee jump. She's the calmest person I know."],
 ['salto','daniela','¡Iiiiiiiiiiii!'],
 {stop:2,w:'daniela',es:'¡Iiiiiiiiiiii!',hide:'¿Qué letra es?',q:'Which letter is she screaming?',ask:1,o:[['I'],['E'],['A']]},
 ['sonido','host','Yep, that one! But in Spanish, it sounds like this.'],
 ['sonido','daniela','I, isla.'],
 ['salto','daniela','¡Otra vez!',{go:'c-o'}],
 ['salto','host','And then she did it again.'],
 ['lista','host',"Esta semana, learn to spell your own name. You never know who's holding the list."]];
const V4=[
 ['saludo4','host','¡Hola! ¿Cómo se escribe tu nombre?',{go:'c-h1',cap:'',k:'espera',h:4200}],
 ['saludo4','host','¡Muy bien!',{go:'c-h2',cap:'',k:'resp',h:900}],
 ['cena','host','At my first dinner in Heredia, I wanted to be polite.'],
 ['cena','host','¿Cómo está usted?',{go:'c-h1',cap:''}],
 ['cena','cassandra','¡Muy bien, gracias! ¿Y tú?',{go:'c-c1'}],
 ['cartas','host','Hold on. I said usted. She said tú. And they both mean you?'],
 ['cartas','host','Usted is the polite one. Tú is for friends and family.'],
 ['vecino','host','The next morning, I met the man across the street.'],
 ['vecino','senor','¡Buenos días! ¿Cómo está usted?'],
 {stop:1,w:'senor',es:'¡Buenos días! ¿Cómo está usted?',hide:'¿Tú o usted?',q:'Which word for you did he use?',ask:1,o:[['usted'],['tú'],['vos']]},
 ['vecino','host','Usted. He was being polite to me, too.',{go:'c-s1'}],
 ['cancha4','host','Then I went to play soccer. And Diego had a third one!'],
 ['cancha4','diego','¡Hola, William! ¿Cómo estás vos?',{go:'c-d1'}],
 ['tres','host','Vos! Three words for one little word in English. I mixed them up all the time.'],
 ['nadie','host','And nobody minded. Not once.'],
 ['salidas','host',"Then, just like that, it was mi último día, my last day."],
 {stop:2,q:'How do I say goodbye?',hide:'Es mi último día.',ask:1,o:[['¡Adiós!'],['¡Buenos días!'],['¿Cómo estás?']]},
 ['despedida','host','¡Adiós, Cassandra! Muchas gracias.',{go:'c-h1',cap:''}],
 ['despedida','cassandra','¡Adiós, William! ¡Pura vida!',{go:'c-c1'}],
 ['abrazo','host','And then we hugged.'],
 ['fin','host','I came with two words. I went home with a whole second family.'],
 ['pasap','host',"Now it's your turn. Show what you know, and stamp tu pasaporte!"]];
g.VIDEO={S,V:{v1:V1,v2:V2,v3:V3,v4:V4},T:{v1:['Viaja con William'],v2:['El gran partido','The big game'],v3:['En las nubes','Up in the clouds'],v4:['Una palabra, tres maneras','One word, three ways']}};
if(typeof module!=='undefined')module.exports=[...V1,...V2,...V3,...V4];
})(typeof window!=='undefined'?window:globalThis);
