/* Week 2: ¿Cuántos años tienes? 11 to 20, and how old someone is. The traveler is twenty; a student is never asked their real age on screen. */
(function(U){
const N2=['once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve','veinte'];
Object.assign(U.pieces,{p2:{t:'Los números'},e2:{t:'La fogata'},n2:{t:'Mi fogata'},v2:{t:'¡Hasta veinte!'}});
U.weeks[1].items=['r2','v2','p2','e2','g2','t2','n2','h2'];
U.est={
 e1:{t:'El campamento',esc:'volante',intro:'Ana found you both a summer job: helping at a kids’ camp in Arizona. People there come from all over, so you’ll hear a lot of Spanish.',story:U.story,items:U.storyItems,fork:{...U.fork,esc:'mochila'},cuenta:U.cuenta},
 e2:{t:'La fogata',esc:'fogata',intro:'It’s the first night at camp. Everybody’s sitting around the fire, and you’re meeting the campers.',
  story:[
   {esc:'fogata',w:'rosa',es:'¡Buenas noches, {niños|kids}!',en:'Good evening, kids!',m:'laugh'},
   {esc:'fogata',w:'yo',es:'¡Hola! ¿{Cuántos años tienes|How old are you}?',en:'Hi! How old are you?',m:'laugh'},
   {esc:'fogata',o:{k:0,t:12},w:'paola',es:'Me llamo Paola. {Tengo|I have. With an age, I am} doce {años|years}. ¿Y tú?',en:'My name is Paola. I’m twelve. And you?'},
   {esc:'fogata',o:{k:1.5,t:20,y:200},w:'yo',es:'{Tengo|I have. With an age, I am} veinte {años|years}.',en:'I’m twenty.'},
   {esc:'fogata',o:{k:1,t:13},w:'emilio',es:'¡{Tengo|I have. With an age, I am} trece {años|years}!',en:'I’m thirteen!'},
   {esc:'fogata',o:{k:2,t:15},w:'abril',es:'{Tengo|I have. With an age, I am} quince {años|years}.',en:'I’m fifteen.'},
   {esc:'fogata',o:{k:3,t:8},w:'nico',es:'{Tengo|I have. With an age, I am} siete… ¡no! ¡Ocho!',en:'I’m seven… no! Eight!'},
   {esc:'cacao',w:'beto',es:'¡Buenas noches! Me llamo Beto.',en:'Good evening! My name is Beto. (He’s the camp cook.)',m:'laugh'},
   {esc:'cacao',w:'yo',es:'Don Beto, ¿cuántos años {tiene usted|you have (polite)}?',en:'Don Beto, how old are you?'},
   {esc:'cacao',w:'beto',es:'¡Uy! ¡{Muchos|Many}!',en:'Oh! Many!',m:'laugh'},
   {esc:'dormido',w:'yo',es:'¿Y cuántos años tiene el {caballo|horse}?',en:'And how old is the horse?'},
   {esc:'dormido',o:{t:20},w:'rosa',es:'¡Veinte! Es un caballo {viejo|old}.',en:'Twenty! He’s an old horse.',m:'laugh'},
   {esc:'dormido',o:{t:20},w:'yo',es:'¡Uy! ¡Veinte, {como yo|like me}!',en:'Oh! Twenty, like me!',m:'laugh'}],
  items:['c1','c2','c3','c4','c5'],
  fork:{esc:'perrito',ask:'¿Cuántos años tiene el perro?',en:'How old is the dog?',opts:[{t:'Tres años',es:'¡El perro tiene tres años!',en:'The dog is three!',k:3},{t:'Doce años',es:'¡El perro tiene doce años!',en:'The dog is twelve!',k:12}]},
  cuenta:[{p:'t:20',q:'¿Cuántos años tienes?',a:'Tengo veinte años.',aw:'yo',en:'How old are you? Your traveler is twenty.',k:'Contesta en voz alta.',b:'Ya contesté'}]}};
Object.assign(U.items,{
 b1:{can:'n10',w:'voz',q:'Hay ocho perros.',kind:'pic',o:['n:8:perros','n:6:perros','n:3:perros'],again:{w:'voz',es:'Hay ocho perros.',pic:'t:8'}},
 b2:{can:'n10',w:'voz',q:'Hay cinco gatos.',kind:'pic',o:['n:5:gatos','n:4:gatos','n:7:gatos'],again:{w:'voz',es:'Hay cinco gatos.',pic:'t:5'}},
 b3:{can:'n10',w:'valeria',q:'¿Cuántos mangos hay?',kind:'say',show:'n:6:mangos',o:['Hay seis.','Hay siete.','Hay diez.'],again:{w:'voz',es:'Hay seis mangos.',pic:'n:6:mangos'}},
 c1:{live:1,can:'edad',w:'emilio',q:'¡Tengo trece años!',kind:'pic',o:['t:13','t:3','t:12'],again:{w:'emilio',es:'¡Tengo trece años!',pic:'k:1:13'}},
 c2:{live:1,can:'edad',w:'valeria',q:'¿Cuántos años tienes?',kind:'say',o:['Tengo veinte años.','Me llamo William.','Hay veinte.'],again:{w:'voz',es:'Tengo veinte años.',pic:'t:20'}},
 c3:{live:1,can:'n31',w:'lucia',q:'Quince.',hide:1,ask:'¿Qué número es?',kind:'pic',o:['t:15','t:5','t:14'],again:{w:'lucia',es:'Quince.',pic:'t:15'}},
 c4:{live:1,can:'edad',w:'beto',q:'¡Buenas noches! Me llamo Beto.',tip:'You just met him. Politely ask how old he is.',kind:'say',o:['¿Cuántos años tiene usted?','¿Cuántos años tienes?','¿Cuántos hay?'],again:{w:'voz',es:'¿Cuántos años tiene usted?',pic:'betop'}},
 c5:{can:'n10',w:'valeria',q:'¿Cuántos caballos hay?',kind:'say',show:'n:7:caballos',o:['Hay siete.','Hay seis.','Hay diez.'],again:{w:'voz',es:'Hay siete caballos.',pic:'n:7:caballos'}}});
U.reviews.r2=['b1','a3','b3','a4','b2','a5'];
U.primeros={p1:U.primero,p2:{
 toca:[[12,[11,12,13]],[13,[3,12,13]],[11,[1,11,12]],[15,[5,14,15]],[14,[4,14,15]],[16,[6,15,16]],[18,[8,16,18]],[17,[7,16,17,18]],[20,[10,12,19,20]],[19,[9,17,18,19,20]]],
 orden:[[11,15],[11,20]],
 falta:[[[11,12,13,14],12,[12,19,15]],[[13,14,15,16],15,[15,12,18]],[[16,17,18,19],18,[18,16,20]]],
 palabra:[],
 edad:[[12,[12,2,20]],[15,[15,5,13]],[17,[17,7,16]],[19,[19,9,20]]]}};
U.talk.t2={lines:[['valeria','¿Cuántos años tienes?'],['voz','Tengo doce años.'],['voz','¿Y tú?'],['voz','¿Cuántos años tiene usted?']],need:'You need: one other person. Use a real age or a made-up one. Either is fine.',steps:['Tap each line and listen. Then ask your partner: ¿Cuántos años tienes?','They answer: Tengo… años. Then they ask you.','Do it again with silly ages. You can be a horse, a dog or a grandparent.']};
U.notes.n1.intro='What’s in your backpack? Draw it and count it, on paper.';
U.notes.n2={intro:'Draw three friends around a campfire, on paper. Real or made up.',steps:['Print the page, or draw a big fire.','Draw three friends around it. Add a pet if you like.','Write a speech bubble for each one: Tengo doce años.']};
Object.assign(U.practice.who,Object.fromEntries([['perro',['el','perro']],['gato',['el','gato']],['caballo',['el','caballo']],['nina',['la','niña']]].map(([k,t])=>[k,{t,g:'m'}])));
N2.forEach((w,i)=>U.practice.act['a'+(i+11)]={t:['tiene',w,'años']});
Object.assign(U.practice.sets.h1,{q:['¿Cuántos?','¿Qué hay?'],h:'¿Cuántos hay?'});
U.practice.sets.h2={who:['perro','gato','caballo','nina'],act:['a11','a12','a13','a14'],q:['¿Quién?','¿Cuántos años tiene?'],h:'¿Cuántos años tiene?'};
U.words2=[...N2.map((w,i)=>[w,['eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'][i]]),['Cuántos años tienes','How old are you?'],['Tengo','I have. With an age: I am'],['años','years'],['tiene usted','you have (polite)'],['fogata','campfire'],['perro','dog'],['gato','cat'],['caballo','horse'],['niña','girl'],['viejo','old'],['Muchos','many'],['como yo','like me']];
})(window.U);
