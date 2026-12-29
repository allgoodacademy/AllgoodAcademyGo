/* Week 3: Mi cumpleaños. 21 to 31, the twelve months, and dates with the day first. A student is never asked their real birthday on screen: they answer as their traveler. */
(function(U){
const N3=['veintiuno','veintidós','veintitrés','veinticuatro','veinticinco','veintiséis','veintisiete','veintiocho','veintinueve','treinta','treinta y uno'],E3=['twenty-one','twenty-two','twenty-three','twenty-four','twenty-five','twenty-six','twenty-seven','twenty-eight','twenty-nine','thirty','thirty-one'];
const MES=U.MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],MEN=['January','February','March','April','May','June','July','August','September','October','November','December'];
const DW={1:'primero',5:'cinco',11:'once',15:'quince',20:'veinte',21:'veintiuno',23:'veintitrés',28:'veintiocho'};
U.DW=DW;U.MEN=MEN;U.DIA=['','primero','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve','veinte',...N3];U.fechaT=(d,m)=>'Es el '+U.DIA[d]+' de '+MES[m-1]+'.';
Object.assign(U.pieces,{v3:{t:'¡Feliz cumpleaños!'},p3:{t:'Números y meses'},e3:{t:'El cumpleaños'},t3:{t:'¿Cuándo es tu cumpleaños?'},n3:{t:'Mi cumpleaños'}});
U.weeks[2].items=['r3','v3','p3','e3','g3','t3','n3','h3'];
U.est.e3={t:'El cumpleaños',esc:'comedor',intro:'Lunchtime. Everybody at camp eats in one big wooden hall, twelve to a table. Then Rosa stands up. Somebody has a birthday.',
 story:[
  {esc:'comedor',w:'rosa',es:'¡Hola, hola! ¡{Hoy|Today} hay un {cumpleaños|birthday}!',en:'Hello, hello! There’s a birthday today!',m:'laugh'},
  {esc:'comedor',w:'yo',es:'Paola, ¿{cuándo|when} es tu cumpleaños?',en:'Paola, when is your birthday?'},
  {esc:'comedor',o:{k:0,f:[5,3]},w:'paola',es:'Es el cinco de {marzo|March}. ¿Y tu cumpleaños?',en:'It’s March 5. And your birthday?'},
  {esc:'comedor',o:{k:1.5,f:[11,5]},w:'yo',es:'Es el once de {mayo|May}.',en:'It’s May 11.'},
  {esc:'comedor',w:'yo',es:'Ana, ¿cuándo es tu cumpleaños?',en:'Ana, when is your birthday?'},
  {esc:'comedor',o:{k:1.5,f:[23,7]},w:'ana',es:'¡Es el veintitrés de {julio|July}!',en:'It’s July 23.'},
  {esc:'comedor',o:{k:1.5,f:[23,7]},w:'yo',es:'¿Veintitrés de julio? ¡Es hoy!',en:'July 23? That’s today!',m:'laugh'},
  {esc:'pinata',w:'valeria',es:'¡Shhh! Hay una {piñata|piñata}.',en:'Shhh! There’s a piñata.',m:'laugh'},
  {esc:'pastel',w:'beto',es:'¡Y hay {pastel|cake}!',en:'And there’s cake!',m:'laugh'},
  {esc:'pastel',w:'rosa',es:'Uno, dos, tres… ¡{Feliz cumpleaños|Happy birthday}, Ana!',en:'One, two, three… Happy birthday, Ana! (The whole hall sings.)',m:'laugh'},
  {esc:'pastel',w:'yo',es:'¡Feliz cumpleaños! ¿Cuántos años tienes?',en:'Happy birthday! How old are you?',m:'laugh'},
  {esc:'pastel',w:'ana',es:'¡Tengo {veintiún|twenty-one (before a word like años)} años!',en:'I’m twenty-one!',m:'laugh'},
  {esc:'pinata',w:'valeria',es:'En mi {familia|family} hay pastel, piñata y Las Mañanitas.',en:'In my family there’s cake, a piñata and Las Mañanitas, the Mexican birthday song.',m:'laugh'}],
 items:['d1','d2','d3','d4','d5'],
 fork:{esc:'pinata',ask:'¿Qué hay en la piñata?',en:'What’s in the piñata?',opts:[{t:'Dulces',es:'¡Hay dulces!',en:'There’s candy!',k:'d'},{t:'Juguetes',es:'¡Hay juguetes!',en:'There are toys!',k:'j'}]},
 cuenta:[],fecha:1};
Object.assign(U.items,{
 d1:{live:1,can:'fecha',w:'ana',q:'¡Es el veintitrés de julio!',hide:1,ask:'¿Cuándo es?',kind:'pic',o:['f:23:7','f:3:7','f:23:1'],again:{w:'ana',es:'¡Es el veintitrés de julio!',pic:'f:23:7'}},
 d2:{live:1,can:'fecha',w:'valeria',q:'¿Cuándo es tu cumpleaños?',tip:'Your traveler’s birthday is May 11.',kind:'say',o:['Es el once de mayo.','Tengo once años.','Hay once.'],again:{w:'voz',es:'Es el once de mayo.',pic:'f:11:5'}},
 d3:{live:1,can:'fecha',w:'valeria',q:'¿Cuándo es la fiesta?',tip:'A party invitation from Mexico. The day comes first.',kind:'say',show:'inv:5:3',o:['Es el cinco de marzo.','Es el tres de mayo.','Es el cinco de mayo.'],again:{w:'voz',es:'Es el cinco de marzo.',pic:'f:5:3'}},
 d4:{can:'fecha',w:'lucia',q:'Octubre.',hide:1,ask:'¿Qué mes es?',kind:'pic',o:['w:10','w:8','w:11'],again:{w:'lucia',es:'Octubre.',pic:'w:10'}},
 d5:{can:'n31',w:'tomas',q:'Veintisiete.',hide:1,ask:'¿Qué número es?',kind:'pic',o:['t:27','t:17','t:26'],again:{w:'tomas',es:'Veintisiete.',pic:'t:27'}}});
U.reviews.r3=['b1','c1','c3','c2','c4','a2'];
U.primeros.p3={
 toca:[[21,[21,11,12]],[23,[13,23,22]],[22,[2,21,22]],[25,[15,24,25]],[30,[13,20,30]],[31,[13,21,30,31]],[27,[17,26,27]],[29,[19,28,29]]],
 orden:[[21,25],[26,31]],falta:[[[21,22,23,24],22,[22,12,25]],[[28,29,30,31],30,[30,20,27]]],palabra:[],
 mes:[[1,[1,6,7]],[3,[3,5,8]],[7,[6,7,1]],[8,[4,8,10]],[12,[9,10,12]]],mesorden:[[1,4],[5,8],[9,12]],
 fecha:[[[11,5],[[11,5],[11,3],[5,11]]],[[1,1],[[1,1],[11,1],[1,6]]],[[23,7],[[23,7],[23,6],[3,7]]]]};
U.calen=[[11,5],[23,7],[1,1],[28,2],[15,9],[21,12]];
U.talk.t3={lines:[['valeria','¿Cuándo es tu cumpleaños?'],['voz','Es el once de mayo.'],['voz','¿Y tu cumpleaños?'],['voz','¡Feliz cumpleaños!']],need:'You need: one other person. Use a real birthday or a made-up one. Either is fine.',steps:['Tap each line and listen. Then ask your partner: ¿Cuándo es tu cumpleaños?','They answer: Es el… de… Day first, then the month. Then they ask you.','Ask two more people. Who has the next birthday?']};
U.notes.n3={intro:'Make a birthday page, on paper. For you, a pet or somebody you made up.',steps:['Fold a sheet of paper like a card, or use a page in your notebook.','Draw the party. A cake, a piñata, anything you like.','Write the date under it: Es el once de mayo.']};
for(const d in DW)U.practice.who['d'+d]={t:['es','el',DW[d]],g:'m'};MES.forEach((m,i)=>U.practice.act['m'+(i+1)]={t:['de',m]});
U.practice.sets.h3={who:['d1','d5','d11','d15'],act:['m1','m2','m3','m4'],q:['¿Qué día es?','¿Qué mes es?'],h:'¿Cuándo es?',oye:1};
U.words3=[...N3.map((w,i)=>[w,E3[i]]),...MES.map((w,i)=>[w,MEN[i]]),['Hoy','Today'],['cumpleaños','birthday'],['cuándo','when'],['primero','the first'],['piñata','piñata'],['pastel','cake'],['familia','family'],['Feliz cumpleaños','Happy birthday']];
})(window.U);
