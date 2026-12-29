/* Week 4: ¿Qué día es hoy? The seven days, hoy and mañana, and the last week of camp. Then the ten-question check for the whole unit. */
(function(U){
const D=U.DIAS=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'],DE=U.DIAE=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
Object.assign(U.pieces,{v4:{t:'¡Vamos al fin de semana!'},p4:{t:'Los días'},e4:{t:'La última semana'},cu:{t:'Aquí se habla español'},t4:{t:'¿Qué día es hoy?'},h4:{t:'Práctica'},cp:{t:'Mira lo que sé'}});
U.weeks[3].items=['r4','v4','p4','e4','cu','t4','h4','cp'];
U.est.e4={t:'La última semana',esc:'horario',intro:'It’s the last week of camp. Rosa puts the plan for the week up on the wall.',
 story:[
  {esc:'horario',o:{d:1},w:'rosa',es:'¡Buenos días! Hoy es lunes.',en:'Good morning! Today is Monday.',m:'laugh'},
  {esc:'horario',w:'yo',es:'¿Qué hay {esta semana|this week}?',en:'What’s happening this week?'},
  {esc:'horario',o:{d:2},w:'rosa',es:'El martes hay caballos.',en:'On Tuesday there are horses.'},
  {esc:'horario',o:{d:3},w:'valeria',es:'El miércoles vamos al lago.',en:'On Wednesday we’re going to the lake.',m:'laugh'},
  {esc:'horario',o:{d:4},w:'beto',es:'¡El jueves hay pizza!',en:'On Thursday there’s pizza!',m:'laugh'},
  {esc:'fogata',w:'ana',es:'¡Hoy es viernes! Hay fogata.',en:'Today is Friday! There’s a campfire.',m:'laugh'},
  {esc:'oscuro',w:'yo',es:'¿Hola? ¡Buenos días!',en:'Hello? Good morning! (It’s the next morning. The dining hall is dark.)'},
  {esc:'oscuro',w:'yo',es:'¿Cuántos niños hay? ¡Cero!',en:'How many kids are there? Zero!'},
  {esc:'oscuro',o:{luz:1},w:'beto',es:'¡Hoy es sábado! No hay desayuno.',en:'Today is Saturday! There’s no breakfast. (On Saturdays, everybody sleeps late.)',m:'laugh'},
  {esc:'salida',w:'rosa',es:'Hoy es domingo. ¡Adiós, niños!',en:'Today is Sunday. Goodbye, kids!',m:'laugh'},
  {esc:'salida',w:'nico',es:'¡Adiós! ¡Hasta luego!',en:'Goodbye! See you later!'},
  {esc:'salida',w:'valeria',es:'¡Adiós, amigos!',en:'Goodbye, friends!',m:'laugh'},
  {esc:'boletos',w:'ana',es:'¡Mira! ¡Vamos a Costa Rica!',en:'Look! Let’s go to Costa Rica!',m:'laugh'},
  {esc:'boletos',w:'yo',es:'¿Costa Rica? ¿Cuándo?',en:'Costa Rica? When?'},
  {esc:'boletos',o:{d:1},w:'ana',es:'¡El lunes!',en:'On Monday!',m:'laugh'},
  {esc:'boletos',o:{d:1},w:'yo',es:'¡Mañana!',en:'Tomorrow! (Today is Sunday.)',m:'laugh'}],
 items:['f1','f2','f3','f4','f5'],
 fork:{esc:'horario',ask:'¿Cuál es tu día favorito?',en:'What’s your favorite day at camp?',opts:[{t:'El viernes',es:'¡El viernes! Hay fogata.',en:'Friday! There’s a campfire.',k:5},{t:'El martes',es:'¡El martes! Hay caballos.',en:'Tuesday! There are horses.',k:2}]},
 cuenta:[],hoy:1};
Object.assign(U.items,{
 f1:{live:1,can:'dia',w:'ana',q:'Hoy es viernes.',hide:1,ask:'¿Qué día es?',kind:'pic',o:['dw:5','dw:4','dw:2'],again:{w:'ana',es:'Hoy es viernes.',pic:'dw:5'}},
 f2:{live:1,can:'dia',w:'valeria',q:'¿Qué día es hoy?',kind:'say',show:'dia:3',o:['Hoy es miércoles.','Hoy es martes.','Es el tres de mayo.'],again:{w:'voz',es:'Hoy es miércoles.',pic:'dw:3'}},
 f3:{live:1,can:'dia',w:'tomas',q:'Hoy es sábado. ¿Y mañana?',kind:'say',o:['Mañana es domingo.','Mañana es viernes.','Hoy es domingo.'],again:{w:'voz',es:'Mañana es domingo.',pic:'dw:7'}},
 f4:{can:'dia',w:'rosa',q:'¿Qué hay el jueves?',kind:'say',show:'horario',o:['Hay pizza.','Hay caballos.','Hay fogata.'],again:{w:'voz',es:'El jueves hay pizza.',pic:'dh:4:pizza'}},
 f5:{can:'dia',w:'rosa',q:'El martes hay caballos.',hide:1,ask:'¿Qué día es?',kind:'pic',o:['dh:2:caballos','dh:4:caballos','dh:2:fogata'],again:{w:'rosa',es:'El martes hay caballos.',pic:'dh:2:caballos'}}});
U.reviews.r4=['c1','d1','c2','d5','d2','d4'];
U.primeros.p4={toca:[],orden:[],falta:[],palabra:[],
 dia:[[1,[1,3,2]],[3,[2,3,6]],[2,[2,3,5]],[5,[4,5,2]],[4,[4,5,1]],[6,[6,7,1]],[7,[7,6,5]]],diaorden:[[1,4],[4,7],[1,7]],
 manana:[[1,[2,7,3]],[4,[5,3,6]],[6,[7,5,1]],[7,[1,6,2]]]};
U.talk.t4={lines:[['valeria','¿Qué día es hoy?'],['voz','Hoy es viernes.'],['voz','¿Y mañana?'],['voz','Mañana es sábado.']],need:'You need: one other person, and today’s real day.',steps:['Tap each line and listen. Then ask your partner: ¿Qué día es hoy?','They answer: Hoy es… Then ask: ¿Y mañana?','Put it all together. Ask their age, their birthday and what day it is.']};
const Q={q1:'caballos',q2:'pizza',q3:'fogata',q4:'pastel',q5:'mangos'};U.QUE=Q;
D.forEach((d,i)=>U.practice.who['v'+(i+1)]={t:['el',d],g:'m'});for(const k in Q)U.practice.act[k]={t:['hay',Q[k]]};
U.practice.sets.h4={who:['v1','v2','v3','v4'],act:['q1','q2','q3','q4'],q:['¿Qué día es?','¿Qué hay?'],h:'¿Qué hay?',oye:1};
U.lugares=[['Los Ángeles','the angels','angel'],['Nevada','snowy','nieve'],['Colorado','reddish','rojo'],['Florida','full of flowers','flor']];
/* the check: ten questions, two for each skill, asked by two people from Costa Rica */
Object.assign(U.items,{
 k1:{can:'n10',w:'marisol',q:'Hay seis gatos.',o:['n:6:gatos','n:7:gatos','n:3:gatos']},k2:{can:'n10',w:'senor',q:'Nueve.',o:['t:9','t:6','t:10']},
 k3:{can:'n31',w:'senor',q:'Veinticuatro.',o:['t:24','t:14','t:25']},k4:{can:'n31',w:'marisol',q:'Dieciséis.',o:['t:16','t:6','t:17']},
 k5:{can:'edad',w:'marisol',q:'El gato tiene quince años.',o:['c:gato:a15','c:gato:a5','c:perro:a15']},k6:{can:'edad',w:'senor',q:'Tengo doce años.',o:['k:0:12','k:1:20','k:2:13']},
 k7:{can:'fecha',w:'marisol',q:'Es el ocho de abril.',o:['f:8:4','f:18:4','f:8:8']},k8:{can:'fecha',w:'senor',q:'Es el treinta de junio.',o:['f:30:6','f:30:7','f:13:6']},
 k9:{can:'dia',w:'senor',q:'Hoy es miércoles.',o:['dw:3','dw:2','dw:5']},k10:{can:'dia',w:'marisol',q:'¡Hasta el jueves!',o:['dw:4','dw:5','dw:2']}});
U.checkpoint=['k1','k3','k5','k7','k9','k2','k4','k6','k8','k10'];U.checkpoint.forEach(k=>Object.assign(U.items[k],{kind:'pic',hide:1,ask:'¿Qué escuchas?'}));
U.final=[['¡Hola! ¿Cuántos años tienes?','','','Tengo… años.'],['¿Cuándo es tu cumpleaños?','','','Es el… de…'],['¿Qué día es hoy?','','','Hoy es…']];
U.words4=[...D.map((w,i)=>[w,DE[i]]),['esta semana','this week'],['fin de semana','weekend'],['mañana','tomorrow'],['día','day'],['lago','lake'],['pizza','pizza'],['desayuno','breakfast'],['caballos','horses'],['fogata','campfire']];
/* every new word opens its picture every time it's on screen, not only the first time */
const G=[['cumpleaños','birthday'],['Las Mañanitas','a Mexican birthday song'],['pastel','cake'],['piñata','piñata'],['familia','family'],['cuándo','when'],['hoy','today'],['mañana','tomorrow'],['lago','lake'],['pizza','pizza'],['fogata','campfire'],['caballos','horses'],['desayuno','breakfast'],...D.map((w,i)=>[w,DE[i]])];
const gloss=t=>{for(const [w,e] of G)t=t.split(/(\{[^}]+\})/).map(p=>p[0]==='{'?p:p.replace(new RegExp('(^|[^\\p{L}])('+w+')(?![\\p{L}])','iu'),(m,a,x)=>a+'{'+x+'|'+e+'}')).join('');return t};
for(const k of ['e3','e4'])U.est[k].story.forEach(l=>l.es=gloss(l.es));
})(window.U);
