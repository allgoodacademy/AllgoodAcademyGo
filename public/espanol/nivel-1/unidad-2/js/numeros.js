/* Cuenta conmigo: the film that teaches 0 to 10, ¿Cuántos hay? and Hay before anything else asks for them.
   Each beat is [picture, who, line, options]. dl = leave room to say it out loud. nt = numbers appear as they are said. */
(function(g){
const P=g.PEOPLE,X=g.PX,NW=X.NW,G='#2B6E57',N='#0F2340',Y='#F4B52E';
const T=(x,y,s,t,f='#fff',c='')=>`<text class="${c}" x="${x}" y="${y}" text-anchor="middle" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="${s}" fill="${f}" style="font-variant-numeric:lining-nums">${t}</text>`;
const fit=(t,w,mx)=>Math.min(mx,w/(t.length*.56));
const host=(x,k,m)=>`<g transform="translate(${x} ${900-300*k}) scale(${k})"><g class="wh in1" data-w="anfitrion">${P.raw('anfitrion',m||'habla')}</g></g>`;
const inner=n=>X.tile(n).replace(/^<svg[^>]*>|<\/svg>$/g,'');
const tile=(n,x,y,s,c='')=>`<g transform="translate(${x} ${y}) scale(${s/200}) translate(-100 -100)"><g class="${c}">${inner(n)}</g></g>`;
const table='<path d="M-3000 700H4600V1500H-3000Z" fill="#A8733F"/><path d="M-3000 700H4600V722H-3000Z" fill="#8A5A2C"/>';
/* n mangos in rows of five, so five and ten always look the same */
const spot=(i,n,x0,y0,d)=>{const r=Math.floor(i/5),m=Math.min(5,n-r*5);return [x0+((i%5)-(n>5?2:(m-1)/2))*d,y0+r*d*.98]};
const fila=(n,x0,y0,d,k,fresh=99)=>Array.from({length:n},(_,i)=>{const [x,y]=spot(i,n,x0,y0,d);return `<g class="${i>=fresh?'cn1':''}">${X.mango(x,y,k,[-8,6,-4,10,5][i%5])}</g>`}).join('');
const uno=n=>()=>({bg:G,h:tile(n,480,370,470,'pop3')+T(480,800,n>15?124:150,NW[n],Y)+(n>10?fila(n,1130,n>15?190:260,n>15?146:150,.8,n-1):'')+(n>10?'':fila(n,1130,n>5?330:440,n>5?156:166,n>5?.86:.92,n-1))});
/* a few tiles side by side, each one lands when it is said */
const vacios=L=>()=>({bg:G,h:L.map((n,i)=>{const w=1500/L.length,x=50+w*(i+.5);return `<g class="pop3" style="--i:${i}"><g transform="translate(${x} 450) scale(${Math.min(400,w-40)/200}) translate(-100 -100)">${X.tile(n,{off:1}).replace(/^<svg[^>]*>|<\/svg>$/g,'')}</g></g>`}).join('')});
const varios=L=>()=>({bg:G,h:L.map((n,i)=>{const w=1500/L.length,x=50+w*(i+.5);return `<g class="cn1">${tile(n,x,400,Math.min(400,w-40))}${T(x,740,Math.min(...L.map(q=>fit(NW[q],w-60,110))),NW[n],Y)}</g>`}).join('')});
const todos=()=>({bg:G,h:Array.from({length:10},(_,i)=>{const x=200+(i%5)*300,y=190+Math.floor(i/5)*420;return `<g class="cn1">${tile(i+1,x,y,240)}${T(x,y+185,66,NW[i+1],Y)}</g>`}).join('')});
const horses=n=>Array.from({length:n},(_,i)=>`<g transform="translate(${800+(i-(n-1)/2)*350} 650) scale(.62) translate(-575 -600)">${X.horse(X.HK[(i+2)%3])}</g>`).join('');
const S={
 bienvenida:()=>({img:'camp.webp',h:host(480,1.5)}),
 oye:()=>({bg:N,h:host(400,1.45)+[1,2,3].map((n,i)=>`<g class="pop3" style="--i:${i+1}">${tile(n,850+i*270,410,240)}</g>`).join('')}),
 v3:vacios([1,2,3]),v6:vacios([4,5,6]),v10:vacios([7,8,9,10]),v67:vacios([6,7]),canasta0:()=>({bg:'#17808F',h:`<g transform="translate(800 500) scale(2)">${X.basket([])}</g>`}),
 animo:()=>({bg:'#0F5A47',h:host(800,1.5)}),
 junta:()=>({bg:'#163E8C',h:host(800,1.5)}),
 nada:()=>({bg:'#17808F',h:host(420,1.45)+`<g transform="translate(1130 500) scale(1.7)">${X.basket([])}</g>`}),
 cero:()=>({bg:G,h:tile(0,480,370,470,'pop3')+T(480,800,150,'cero',Y)+`<g transform="translate(1130 460) scale(1.5)">${X.basket([])}</g>`}),
 bravo:()=>({bg:Y,h:host(800,1.5)}),
 pregunta:()=>({bg:'#B5321B',h:host(800,1.5)}),
 cuantos:()=>({bg:G,h:table+fila(3,800,590,250,1.35)+T(800,260,150,'¿Cuántos hay?','#fff','pop3')}),
 mangos3:()=>({bg:G,h:table+fila(3,800,590,250,1.35)}),un0:()=>({bg:G,h:table+fila(1,800,570,230,2.1)}),
 hay:()=>({bg:N,h:T(800,520,360,'hay',Y,'pop3')}),
 hayh:()=>({bg:N,h:host(400,1.45)+T(1120,520,300,'hay',Y)}),
 haytres:()=>({bg:G,h:table+fila(3,800,590,250,1.35)+T(800,260,170,`Hay <tspan fill="${Y}">tres</tspan>.`,'#fff','pop3')}),
 caballos:()=>({bg:'#0F5A47',h:horses(4)}),
 cuatro:()=>({bg:'#0F5A47',h:horses(4)+T(800,170,120,`Hay <tspan fill="${Y}">cuatro</tspan> caballos.`,'#fff','pop3')}),
 un:()=>({bg:G,h:table+fila(1,800,570,230,2.1)+T(800,250,170,`<tspan fill="${Y}">un</tspan> mango`,'#fff','pop3')}),
 dos:()=>({bg:G,h:table+fila(2,800,570,380,2)+T(800,250,170,`<tspan fill="${Y}">dos</tspan> mangos`,'#fff','pop3')}),
 vamos:()=>({img:'camp.webp',h:host(480,1.5)}),
 a3:varios([1,2,3]),b3:varios([4,5,6]),par:varios([6,7]),c4:varios([7,8,9,10]),todos
};
for(let n=1;n<=20;n++)S['n'+n]=uno(n);
for(const n of [30,31])S['n'+n]=()=>({bg:G,h:tile(n,800,360,480,'pop3')+T(800,800,150,NW[n],Y)});
const num=n=>['n'+n,'voz',NW[n][0].toUpperCase()+NW[n].slice(1)+'.',{cap:'',dl:1}];
const oido='Which number did you hear?';
const V1=[
 ['bienvenida','host','¡Bienvenidos! Welcome to camp! Well, almost. First, you need your numbers.'],
 ['oye','host','Escucha. Listen to each number. Then, repite. Say it out loud!'],
 num(1),num(2),num(3),
 ['v3','host','Ahora, cuenta conmigo.',{en:'Now, count with me.'}],
 ['a3','voz','Uno, dos, tres.',{nt:1,dl:2}],
 {stop:1,w:'voz',es:'Dos.',hide:'Escucha.',q:oido,p:['t:2','t:3','t:1']},
 ['v6','host','Tres números más.',{en:'Three more numbers.'}],
 num(4),num(5),num(6),
 ['b3','voz','Cuatro, cinco, seis.',{nt:1,dl:2}],
 {stop:2,w:'voz',es:'Cinco.',hide:'Escucha.',q:oido,p:['t:5','t:4','t:6']},
 ['v10','host','Cuatro números más.',{en:'Four more numbers.'}],
 num(7),num(8),num(9),num(10),
 ['c4','voz','Siete, ocho, nueve, diez.',{nt:1,dl:2}],
 ['v67','host','¡Atención! Escucha bien.',{en:'Careful! Listen closely.'}],
 ['par','voz','Seis.',{one:0}],['par','voz','Siete.',{one:1,h:900}],
 {stop:3,w:'voz',es:'Siete.',hide:'Escucha.',q:oido,p:['t:7','t:6','t:10']},
 ['canasta0','host','¿Y en la canasta? ¡Nada!',{en:'And in the basket? Nothing!'}],
 ['cero','voz','Cero.',{cap:'',dl:1}],
 ['junta','host','Ahora, ¡hasta diez! Cuenta conmigo.',{en:'Now, all the way to ten! Count with me.'}],
 ['todos','voz','Uno, dos, tres, cuatro, cinco, seis, siete, ocho, nueve, diez.',{nt:1,h:1200}],
 ['bravo','host','¡Excelente! ¡Hasta diez!',{en:'Excellent! All the way to ten!'}],
 ['pregunta','host','Y ahora, la pregunta. Escucha y repite.',{en:'And now, the question.'}],
 ['cuantos','voz','¿Cuántos hay?',{h:700}],
 ['cuantos','host','That means, how many are there?'],
 ['cuantos','voz','¿Cuántos hay?',{dl:1}],
 ['mangos3','host','Para contestar, una palabra.',{en:'To answer, one word.'}],
 ['hay','voz','Hay.',{h:700}],
 ['hayh','host','It sounds just like the word eye. And it means there is, or there are.'],
 ['haytres','voz','Hay tres.',{dl:1}],
 {stop:4,w:'voz',es:'¿Cuántos caballos hay?',q:'How many horses are there?',pic:'n:4:caballos',o:[['Hay cuatro.'],['Hay dos.'],['Hay siete.']]},
 ['cuatro','voz','Hay cuatro caballos.',{dl:1}],
 ['un0','host',"One last thing. When there's only one mango, the number gets shorter."],
 ['un','voz','Un mango.',{h:700}],
 ['dos','voz','Dos mangos.',{h:700}],
 ['vamos','host',"That's everything you need. ¡Vamos! Let's go to camp!"]];

/* ---------- week 2 ---------- */
const E16=(x)=>`<g transform="translate(300 0)">${x}</g>`,noche=()=>`<g transform="translate(300 40)">${X.noche(420)}</g>`;
const suma=b=>()=>({bg:'#163E8C',h:tile(10,270,330,300)+T(500,385,150,'+',Y)+tile(b,730,330,300)+T(960,385,150,'=',Y)+`<g class="cn1">${tile(10+b,1250,330,400)}${T(800,760,170,`<tspan fill="${Y}">dieci</tspan>${NW[10+b].slice(5)}`)}</g>`});
const sumaq=()=>({bg:'#163E8C',h:tile(10,270,430,300)+T(500,485,150,'+',Y)+tile(6,730,430,300)+T(960,485,150,'=',Y)+`<g transform="translate(1250 430) scale(2) translate(-100 -100)">${X.tile(16,{off:1}).replace(/^<svg[^>]*>|<\/svg>$/g,'')}</g>`});
const dosk=(t)=>({bg:'#17808F',h:`<g transform="translate(560 560) scale(2.5)">${X.kid(0,{jk:0})}</g><g transform="translate(1040 560) scale(2.5)">${X.kid(3,{jk:0})}</g>`+T(800,190,130,t,'#fff','pop3')});
const fog=n=>()=>({bg:'#14263F',h:noche()+`<g transform="translate(1130 790) scale(1.05)">${X.fuego(0,0)}</g>`+host(480,1.5)+`<g class="cn1">${tile(n,1130,330,360)}</g>`});
Object.assign(S,{sem10:fog(10),sem20:fog(20),fogon:()=>({bg:'#14263F',h:noche()+`<g transform="translate(1130 740) scale(1.25)">${X.fuego(0,0)}</g>`+host(480,1.5)}),
 v11:vacios([11,12,13]),v14:vacios([14,15]),v16:vacios([16,17,18,19]),v20:vacios([20]),a11:varios([11,12,13]),b14:varios([14,15]),q16:sumaq,s16:suma(6),s17:suma(7),s18:suma(8),s19:suma(9),
 todos20:()=>({bg:G,h:Array.from({length:10},(_,i)=>{const x=200+(i%5)*300,y=190+Math.floor(i/5)*420;return `<g class="cn1">${tile(i+11,x,y,240)}${T(x,y+180,fit(NW[i+11],270,60),NW[i+11],Y)}</g>`}).join('')}),
 edadp:()=>dosk('¿Cuántos años tienes?'),
 raro:()=>({bg:N,h:`<rect x="60" y="230" width="710" height="440" rx="36" fill="#163E8C"/><rect x="830" y="230" width="710" height="440" rx="36" fill="#0F5A47"/>`+T(415,350,60,'English',Y)+T(415,480,80,'I <tspan fill="#F4B52E">am</tspan> twelve.')+T(1185,350,60,'Español',Y)+T(1185,480,72,'<tspan fill="#F4B52E">Tengo</tspan> doce años.')+T(1185,590,50,'I have twelve years.','#BFD9CF')}),
 tengo12:()=>({bg:'#17808F',h:`<g transform="translate(370 500) scale(2.9)">${X.kid(0,{jk:0})}</g>`+tile(12,1100,360,380)+T(1120,720,98,`<tspan fill="${Y}">Tengo</tspan> doce años.`,'#fff','pop3')}),
 betov:()=>({bg:'#0F5A47',h:`<g transform="translate(430 450) scale(1.5)">${P.raw('beto','feliz')}</g>`+T(1080,430,96,'¿Cuántos años')+T(1080,560,96,`<tspan fill="${Y}">tiene usted</tspan>?`)})});
const V2=[
 ['sem10','host','La semana pasada, last week, you counted to diez.',{nt:1}],
 ['sem20','host',"Esta semana, we're going all the way to veinte!",{nt:1}],
 ['v11','host','Primero, escucha. Después, repite.',{en:'First, listen. Then, repeat.'}],
 num(11),num(12),num(13),
 ['a11','voz','Once, doce, trece.',{nt:1,dl:2}],
 {stop:1,w:'voz',es:'Doce.',hide:'¿Qué número es?',q:oido,p:['t:12','t:2','t:13']},
 ['v14','host','Dos números más.',{en:'Two more numbers.'}],
 num(14),num(15),
 ['b14','voz','Catorce, quince.',{nt:1,dl:2}],
 {stop:2,w:'voz',es:'Quince.',hide:'¿Qué número es?',q:oido,p:['t:15','t:5','t:14']},
 ['v16','host','Ahora es fácil. Escucha y repite.',{en:'Now it’s easy. Listen and repeat.'}],
 ['q16','host','Diez y seis. ¡Dieciséis!',{cap:'',h:500}],
 ['s16','voz','Dieciséis.',{cap:'',dl:1}],['s17','voz','Diecisiete.',{cap:'',dl:1}],['s18','voz','Dieciocho.',{cap:'',dl:1}],['s19','voz','Diecinueve.',{cap:'',dl:1}],
 {stop:3,w:'voz',es:'Dieciocho.',hide:'¿Qué número es?',q:oido,p:['t:18','t:8','t:16']},
 ['v20','host','Un número más.',{en:'One more number.'}],
 num(20),
 ['todos20','voz','Once, doce, trece, catorce, quince, dieciséis, diecisiete, dieciocho, diecinueve, veinte.',{nt:1,h:1200}],
 ['bravo','host','¡Excelente! ¡Hasta veinte!',{en:'Excellent! All the way to twenty!'}],
 ['edadp','host','Y ahora, la pregunta. Escucha y repite.',{en:'And now, the question.'}],
 ['edadp','voz','¿Cuántos años tienes?',{dl:1}],
 ['raro','host',"Here's the funny part. In English, you are twelve. In Spanish, you have twelve years."],
 ['tengo12','voz','Tengo doce años.',{dl:1}],
 ['tengo12','voz','Tengo doce años.',{dl:1}],
 {stop:4,w:'voz',es:'¿Cuántos años tienes?',q:'How old are you? Pick an answer that fits.',pic:'k:0:12',o:[['Tengo doce años.'],['Hay doce.'],['Me llamo Ana.']]},
 ['betov','host',"With a grown-up you just met, there's a polite way to ask."],
 ['betov','voz','¿Cuántos años tiene usted?',{dl:1}],
 ['betov','voz','¿Cuántos años tiene usted?',{dl:1}],
 ['fogon','host',"¡Muy bien! Come sit by the fire, and let's meet everybody!"]];

/* ---------- week 3: his camp's dining hall, 21 to 31, the months, the date ---------- */
const sal=()=>`<g transform="translate(300 60)">${X.sala()}</g>`,mix=(b,x='')=>()=>({bg:'#163E8C',h:tile(b[0],270,330,300)+T(500,385,150,'+',Y)+tile(b[1],730,330,300)+T(960,385,150,'=',Y)+`<g class="cn1">${tile(b[0]+b[1],1250,330,400)}${T(800,760,150,`<tspan fill="${Y}">veinti</tspan>${NW[b[0]+b[1]].slice(6)}`)}</g>`});
const meses=(L,v)=>()=>({bg:N,h:L.map((m,i)=>{const w=1500/L.length,x=50+w*(i+.5);return `<g class="${v?'pop3':'cn1'}" style="--i:${i}"><g transform="translate(${x} 350) scale(${Math.min(.86,(w-40)/500)})">${X.mesS(m)}</g>${v?'':T(x,720,Math.min(...L.map(q=>fit(MES[q-1],w-90,104))),MES[m-1],Y)+T(x,790,46,g.U.MEN[m-1],'#BFD0EA')}</g>`}).join('')});
const MES=g.U.MES,pag=(d,m,x=430,s=1.5)=>`<g transform="translate(${x} 450) scale(${s})">${X.hoja(d,m)}</g>`,nota=(x,y,s,f=Y)=>`<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="-14" cy="30" rx="17" ry="13" transform="rotate(-18 -14 30)" fill="${f}"/><path d="M1 26V-40C14 -34 28 -30 26 -8C22 -20 12 -22 8 -22V26Z" fill="${f}"/></g>`;
Object.assign(S,{comed:()=>({bg:'#B98048',h:sal()+host(420,1.45)}),doce12:()=>({bg:'#2B6E57',h:`<g transform="translate(800 450) scale(1.28) translate(-800 -430)">${X.mesa12()}</g><g class="cn1">${tile(12,135,140,200)}</g>`}),
 canto:()=>({bg:'#B98048',h:sal()+host(420,1.45)+nota(1055,340,2)+nota(1240,300,1.6,'#fff')+nota(1512,340,1.5)}),
comed2:()=>({bg:'#B98048',h:sal()+X.mesaL(720)+`<g class="cn1">${X.pastS(1130,602,1.05)}</g>`+host(420,1.45)}),
 cumple:()=>({bg:'#6B2F7A',h:host(420,1.45)+`<g transform="translate(1130 470) scale(1.25)">${X.pastS(0,0,1)}</g>`}),
 v21:vacios([21,22,23]),m21:mix([20,1]),m22:mix([20,2]),m23:mix([20,3]),a24:varios([24,25,26]),a27:varios([27,28,29]),v24:vacios([24,25,26,27,28,29]),v30:vacios([30,31]),
 mesq:()=>({bg:N,h:host(420,1.45)+[1,7,10].map((m,i)=>`<g class="pop3" style="--i:${i+1}"><g transform="translate(${850+i*270} 430) scale(.5)">${X.palS(m)}</g></g>`).join('')}),
 m1:meses([1,2,3]),m4:meses([4,5,6]),m7:meses([7,8,9]),mm10:meses([10,11,12]),mm:()=>({bg:N,h:Array.from({length:12},(_,i)=>{const x=170+(i%6)*252,y=230+Math.floor(i/6)*380;return `<g class="cn1"><g transform="translate(${x} ${y}) scale(.44)">${X.mesS(i+1)}</g>${T(x,y+162,fit(MES[i],212,42),MES[i],Y)}</g>`}).join('')}),
 orden3:()=>({bg:N,h:`<rect x="60" y="230" width="710" height="440" rx="36" fill="#163E8C"/><rect x="830" y="230" width="710" height="440" rx="36" fill="#0F5A47"/>`+T(415,350,60,'English',Y)+T(415,500,104,'July <tspan fill="#F4B52E">23</tspan>')+T(1185,350,60,'Español',Y)+T(1185,480,78,'<tspan fill="#F4B52E">veintitrés</tspan>')+T(1185,580,78,'de julio')}),
 f23:()=>({bg:'#17808F',h:pag(23,7)+T(1170,430,90,'Es el <tspan fill="#F4B52E">veintitrés</tspan>','#fff','pop3')+T(1170,560,90,'de julio.')}),
 f1:()=>({bg:'#0F5A47',h:pag(1,1)+T(1120,430,96,'Es el <tspan fill="#F4B52E">primero</tspan>','#fff','pop3')+T(1120,560,96,'de enero.')}),f1q:()=>({bg:'#0F5A47',h:pag(1,1,800,1.7)}),
 cuandoq:()=>({bg:'#B5321B',h:`<g transform="translate(560 580) scale(2.5)">${X.kid(0,{jk:0})}</g><g transform="translate(1040 580) scale(2.5)">${X.kid(3,{jk:0})}</g>`+T(800,190,104,'¿Cuándo es tu cumpleaños?','#fff','pop3')}),
 f11:()=>({bg:'#17808F',h:pag(11,5)+T(1120,430,104,'Es el <tspan fill="#F4B52E">once</tspan>','#fff','pop3')+T(1120,560,104,'de mayo.')}),f11q:()=>({bg:'#17808F',h:pag(11,5,800,1.7)})});
const V3=[
 ['comed','host','At my summer camp, everybody ate lunch in one big wooden hall.'],
 ['doce12','host','Doce personas at every table, with a counselor at each end.',{nt:1}],
 ['canto','host',"And some days, the camp director walked around singing. I think I heard that somebody's got a birthday!"],
 ['cumple','host',"Then the whole room sang. ¡Feliz cumpleaños!"],
 ['v21','host','Primero, los números. Escucha y repite.',{en:'First, the numbers. Listen and repeat.'}],
 ['m21','voz','Veintiuno.',{cap:'',dl:1}],['m22','voz','Veintidós.',{cap:'',dl:1}],['m23','voz','Veintitrés.',{cap:'',dl:1}],
 {stop:1,w:'voz',es:'Veintitrés.',hide:'¿Qué número es?',q:oido,p:['t:23','t:13','t:22']},
 ['v24','host','Muy bien. Más números. Escucha y repite.',{en:'Very good. More numbers.'}],
 ['a24','voz','Veinticuatro, veinticinco, veintiséis.',{nt:1,dl:2}],
 ['a27','voz','Veintisiete, veintiocho, veintinueve.',{nt:1,dl:2}],
 ['v30','host','Dos números más.',{en:'Two more numbers.'}],
 ['n30','voz','Treinta.',{cap:'',dl:1}],['n31','voz','Treinta y uno.',{cap:'',dl:1}],
 {stop:2,w:'voz',es:'Treinta.',hide:'¿Qué número es?',q:oido,p:['t:30','t:20','t:13']},
 ['mesq','host','¡Excelente! Ahora, los meses del año. Escucha y repite.',{en:'Excellent! Now, the months of the year.'}],
 ['m1','voz','Enero, febrero, marzo.',{nt:1,dl:2}],['m4','voz','Abril, mayo, junio.',{nt:1,dl:2}],['m7','voz','Julio, agosto, septiembre.',{nt:1,dl:2}],['mm10','voz','Octubre, noviembre, diciembre.',{nt:1,dl:2}],
 {stop:3,w:'voz',es:'Agosto.',hide:'¿Qué mes es?',q:'Which month did you hear?',p:['w:8','w:4','w:10']},
 ['mm','voz','Enero, febrero, marzo, abril, mayo, junio, julio, agosto, septiembre, octubre, noviembre, diciembre.',{nt:1,h:1200}],
 ['orden3','host','In Spanish, the day comes first. Primero el día, y después el mes.'],
 ['f23','voz','Es el veintitrés de julio.',{dl:1}],['f23','voz','Es el veintitrés de julio.',{dl:1}],
 ['f1q','host','The first day of the month gets its own word. Primero.'],
 ['f1','voz','Es el primero de enero.',{dl:1}],
 ['cuandoq','host','Y ahora, la pregunta. Escucha y repite.',{en:'And now, the question.'}],
 ['cuandoq','voz','¿Cuándo es tu cumpleaños?',{dl:1}],['cuandoq','voz','¿Cuándo es tu cumpleaños?',{dl:1}],
 ['f11q','host','Para contestar: el día, y el mes.',{en:'To answer: the day, and the month.'}],
 ['f11','voz','Es el once de mayo.',{dl:1}],
 {stop:4,w:'voz',es:'¿Cuándo es tu cumpleaños?',q:'When is your birthday? Read the calendar page.',pic:'f:11:5',o:[['Es el once de mayo.'],['Tengo once años.'],['Hay once.']]},
 ['comed2','host',"¡Vamos a comer! Esta semana, somebody's got a cumpleaños. Let's find out who!",{nt:1}]];

/* ---------- week 4: his day off, the seven days, hoy and mañana ---------- */
const DI=g.U.DIAS,cd=(d,x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})">${X.palD(d)}</g>`,sem=(d,y=700,h=1.25)=>`<g transform="translate(800 ${y})">${X.tiraS(d,1120,h)}</g>`;
const dia1=d=>()=>({bg:N,h:`<g class="pop3">${cd(d,800,330,1.35)}</g>`+sem(d,740)}),dias=L=>()=>({bg:N,h:L.map((d,i)=>{const w=1500/L.length,x=50+w*(i+.5);return `<g class="cn1">${cd(d,x,370,Math.min(.92,(w-40)/500))}${T(x,650,52,g.U.DIAE[d-1],'#BFD0EA')}</g>`}).join('')});
Object.assign(S,{v4a:()=>({bg:'#8CC3D6',h:X.viaje.carro()+`<g transform="translate(-120 0)">${host(330,1.25)}</g><g class="cn1">${tile(1,990,250,280)}</g>`}),canon4:()=>({bg:'#F2C48A',h:X.viaje.canon()+`<g class="cn1">${T(560,210,120,'el Gran Cañón',N)}</g>`}),flag4:()=>({bg:'#2E6FB0',h:X.viaje.flag()}),sed4:()=>({bg:'#8CC3D6',h:X.viaje.sedona()}),
 semq:()=>({bg:N,h:host(420,1.45)+`<g transform="translate(1140 430)">${X.tiraS(0,760,1.5)}</g>`}),semf:()=>({bg:'#0F5A47',h:host(420,1.45)+`<g transform="translate(1140 430)">${X.tiraS(6,760,1.5)}</g>`}),
 l3:dias([1,2,3]),j2:dias([4,5]),s2:dias([6,7]),todos7:()=>({bg:N,h:DI.map((n,i)=>{const r=i<4?0:1,x=r?800+(i-5)*380:800+(i-1.5)*380,y=r?620:240;return `<g class="cn1">${cd(i+1,x,y,.68)}</g>`}).join('')}),
 mayus:()=>({bg:N,h:`<rect x="60" y="230" width="710" height="440" rx="36" fill="#163E8C"/><rect x="830" y="230" width="710" height="440" rx="36" fill="#0F5A47"/>`+T(415,350,60,'English',Y)+T(415,520,120,'<tspan fill="#F4B52E">M</tspan>onday')+T(1185,350,60,'Español',Y)+T(1185,520,120,'<tspan fill="#F4B52E">l</tspan>unes')}),
 hoyq:()=>({bg:'#B5321B',h:T(800,250,130,'¿Qué día es hoy?','#fff','pop3')+sem(0,560,1.7)}),hoy5:()=>({bg:'#0F5A47',h:T(800,250,130,'Hoy es <tspan fill="#F4B52E">viernes</tspan>.','#fff','pop3')+sem(5,560,1.7)}),
 manq:()=>({bg:'#17808F',h:host(420,1.45)+T(1130,470,130,'¿Y mañana?',Y,'pop3')}),man6:()=>({bg:'#17808F',h:T(800,250,120,'Mañana es <tspan fill="#F4B52E">sábado</tspan>.','#fff','pop3')+sem(6,560,1.7)}),
 fin4:()=>({bg:'#B98048',h:`<g transform="translate(300 60)">${X.sala(0,0)}</g><g transform="translate(1120 395)">${X.planS(0,0,0,.8)}</g>`+host(330,1.45)})});
const dn=d=>['d'+d,'voz',DI[d-1][0].toUpperCase()+DI[d-1].slice(1)+'.',{cap:'',dl:1}];for(let d=1;d<8;d++)S['d'+d]=dia1(d);
const V4=[
 ['v4a','host','At camp, I got one day off a week. Just one. ¡Uno!',{nt:1}],
 ['canon4','host','So we got in the car. One time, we drove to el Gran Cañón, the Grand Canyon.',{nt:1}],
 ['flag4','host','Another time, Flagstaff.'],['sed4','host','And another time, the red rocks of Sedona.'],
 ['semq','host','Hoy, los días de la semana. Escucha y repite.',{en:'Today, the days of the week. Listen and repeat.'}],
 dn(1),dn(2),dn(3),['l3','voz','Lunes, martes, miércoles.',{nt:1,dl:2}],
 {stop:1,w:'voz',es:'Martes.',hide:'¿Qué día es?',q:'Which day did you hear?',p:['dw:2','dw:3','dw:1']},
 ['semq','host','Muy bien. Más días. Escucha y repite.',{en:'Very good. More days.'}],
 dn(4),dn(5),['j2','voz','Jueves, viernes.',{nt:1,dl:2}],
 {stop:2,w:'voz',es:'Jueves.',hide:'¿Qué día es?',q:'Which day did you hear?',p:['dw:4','dw:5','dw:2']},
 ['semf','host','Y ahora, ¡el fin de semana!',{en:'And now, the weekend!'}],
 dn(6),dn(7),['s2','voz','Sábado, domingo.',{nt:1,dl:2}],
 ['todos7','voz','Lunes, martes, miércoles, jueves, viernes, sábado, domingo.',{nt:1,dl:2}],
 ['mayus','host',"Look closely. In Spanish, the days don't get a capital letter."],
 ['hoyq','host','Y ahora, la pregunta. Escucha y repite.',{en:'And now, the question.'}],
 ['hoyq','voz','¿Qué día es hoy?',{dl:1}],['hoyq','voz','¿Qué día es hoy?',{dl:1}],['hoy5','voz','Hoy es viernes.',{dl:1}],
 {stop:3,w:'voz',es:'¿Qué día es hoy?',q:'What day is it today? Look at the week.',pic:'dia:4',o:[['Hoy es jueves.'],['Hoy es viernes.'],['Tengo cuatro años.']]},
 ['manq','host',"¿Y mañana? That's the next day."],['man6','voz','Mañana es sábado.',{dl:1}],['man6','voz','Mañana es sábado.',{dl:1}],
 {stop:4,w:'voz',es:'Hoy es lunes. ¿Y mañana?',q:'Today is Monday. And tomorrow?',o:[['Mañana es martes.'],['Mañana es domingo.'],['Hoy es viernes.']]},
 ['fin4','host',"¡Excelente! Now, it's la última semana, the last week of camp. ¡Vamos!"]];
g.VIDEO={S,V:{v1:V1,v2:V2,v3:V3,v4:V4},T:{v1:['Cuenta conmigo','Count with me'],v2:['¡Hasta veinte!','All the way to twenty'],v3:['¡Feliz cumpleaños!','Happy birthday!'],v4:['¡Vamos al fin de semana!','On to the weekend']}};
})(typeof window!=='undefined'?window:globalThis);
