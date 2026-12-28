/* Spanish 1, Unit 1: Hola. Every line a student sees or hears lives here, so the kid-safe scan and
   the voice list read one file. {frase|English} = a word that opens a picture. who: william, daniela, ana, carlos, voz (questions). */
window.U = {
  title: 'Hola',
  can: [
    { id: 'names', skill: 'es.greet.names', es: 'Los nombres', en: 'I can understand when someone asks my name, and pick the right answer.' },
    { id: 'day', skill: 'es.greet.day', es: 'Los saludos', en: 'I can tell morning, afternoon and night greetings apart when I hear them.' },
    { id: 'feel', skill: 'es.feeling.estar', es: '¿Cómo está?', en: 'I can understand how someone feels when I hear it.' },
    { id: 'vowels', skill: 'es.sound.vowels', es: 'A, E, I, O, U', en: 'I can match the five Spanish vowel sounds to their letters.' },
    { id: 'tu', skill: 'es.register.tu-usted', es: '¿Tú o usted?', en: 'I can tell if someone is speaking to me as tú or usted.' },
    { id: 'say', parent: 1, es: 'Hablo', en: 'I can say hello, give my name and ask yours.' },
    { id: 'write', parent: 1, es: 'Escribo', en: 'I can write my greeting and my name.' }
  ],
  weeks: [
    { es: 'Semana 1', t: 'Los nombres', en: 'Names', items: ['e1', 'g1', 't1', 'n1', 'h1'] },
    { es: 'Semana 2', t: '¿Cómo está?', en: 'How are you?', items: ['r2', 'e2', 'g2', 't2', 'n2', 'h2'] },
    { es: 'Semana 3', t: 'Las letras', en: 'Letters', items: ['r3', 'e3', 'g3', 'm1', 't3', 'h3'] },
    { es: 'Semana 4', t: 'Todo junto', en: 'Put it together', items: ['r4', 'cu', 'h4', 'cp'] }
  ],
  pieces: {
    e1: { k: 'Estampa', t: '¿Cómo te llamas?', en: 'Story: What\'s your name?', min: 8 },
    e2: { k: 'Estampa', t: '¿Cómo está?', en: 'Story: How are you?', min: 9 },
    e3: { k: 'Estampa', t: 'Las letras', en: 'Story: The letters', min: 8 },
    g1: { k: 'Juego', t: 'En la puerta', en: 'Game: At the door', min: 5 },
    g2: { k: 'Juego', t: 'En la puerta 2', en: 'Game: At the door again', min: 5 },
    g3: { k: 'Juego', t: 'La pared', en: 'Game: The wall', min: 6 },
    t1: { k: 'Habla', t: 'Mucho gusto', en: 'Talk card: Meet someone', min: 10 },
    t2: { k: 'Habla', t: 'Tres saludos', en: 'Talk card: Three times today', min: 10 },
    t3: { k: 'Habla', t: 'A-N-A', en: 'Talk card: Spell it', min: 10 },
    n1: { k: 'Cuaderno', t: 'Mi tarjeta', en: 'Notebook: My name card', min: 15 },
    n2: { k: 'Cuaderno', t: 'Tres cuadros', en: 'Notebook: A three-box comic', min: 15 },
    h1: { k: 'En casa', t: 'Práctica', en: 'At home: four short practice days', min: 20 },
    h2: { k: 'En casa', t: 'Práctica', en: 'At home: four short practice days', min: 20 },
    h3: { k: 'En casa', t: 'Práctica', en: 'At home: four short practice days', min: 20 },
    h4: { k: 'En casa', t: 'Práctica', en: 'At home: four short practice days, everything mixed', min: 20 },
    m1: { k: 'Letras', t: 'Mi nombre', en: 'Letters: spell names, then your own', min: 8 },
    r2: { k: 'Repaso', t: 'Preguntas', en: 'Five-minute review', min: 5 },
    r3: { k: 'Repaso', t: 'Preguntas', en: 'Five-minute review', min: 5 },
    r4: { k: 'Repaso', t: 'Preguntas', en: 'Five-minute review', min: 5 },
    cu: { k: 'Cultura', t: '¿Tú, usted o vos?', en: 'Culture', min: 6 },
    cp: { k: 'Al final', t: 'Mira lo que sé', en: 'Checkpoint: See what I know', min: 15 }
  },
  estampas: {
    e1: { can: ['names'], scenes: [
      { bg: 'amanecer', cast: [['william', 640]], lines: [
        { w: 'william', es: '{Buenos días|Good morning}, Heredia.', en: 'Good morning, Heredia.' },
        { w: 'william', es: '¡Hola! {Me llamo|My name is} William.', en: 'Hi! My name is William.', tag: { william: 'William' }, mood: { william: 'laugh' } } ] },
      { bg: 'patio', cast: [['william', 400], ['daniela', 880]], tags: { william: '' }, lines: [
        { w: 'daniela', es: '¡{Buenos días|Good morning}! {Me llamo|My name is} Daniela.', en: 'Good morning! My name is Daniela.', tag: { daniela: 'Daniela' } },
        { w: 'daniela', es: '¿{Cómo se llama usted|What is your name (polite)}?', en: 'What is your name?', tag: { william: '?' } },
        { w: 'william', es: '{Me llamo|My name is} William.', en: 'My name is William.', tag: { william: 'William' } },
        { w: 'daniela', es: '{Mucho gusto|Nice to meet you}, William.', en: 'Nice to meet you, William.', fx: 'gusto', mood: { daniela: 'laugh' } },
        { w: 'william', es: '{Mucho gusto|Nice to meet you}.', en: 'Nice to meet you.', fx: 'gusto' } ] },
      { bg: 'clase', cast: [['william', 400], ['ana', 880]], lines: [
        { w: 'ana', es: '¡Hola! ¿{Cómo te llamas|What is your name (to a friend)}?', en: 'Hi! What\'s your name?', tag: { william: '?' } },
        { w: 'william', es: '{Me llamo|My name is} William. ¿{Y tú|And you}?', en: 'My name is William. And you?', tag: { william: 'William', ana: '?' } },
        { w: 'ana', es: '{Me llamo|My name is} Ana. ¡{Mucho gusto|Nice to meet you}!', en: 'My name is Ana. Nice to meet you!', tag: { ana: 'Ana' }, mood: { ana: 'laugh' } } ] },
      { bg: 'clase', cast: [['ana', 400], ['daniela', 880]], tags: { ana: 'Ana', daniela: '' }, lines: [
        { w: 'ana', es: '¡{Buenos días|Good morning}! {Me llamo|My name is} Ana.', en: 'Good morning! My name is Ana.' },
        { w: 'daniela', es: '{Mucho gusto|Nice to meet you}, Ana. {Me llamo|My name is} Daniela.', en: 'Nice to meet you, Ana. My name is Daniela.', tag: { daniela: 'Daniela' }, fx: 'gusto2' },
        { w: 'ana', es: '{Mucho gusto|Nice to meet you}.', en: 'Nice to meet you.', fx: 'gusto2', mood: { ana: 'laugh' } } ] },
      { bg: 'clase', cast: [['william', 270], ['daniela', 660], ['ana', 1030]], tags: { daniela: '', ana: '' }, lines: [
        { w: 'william', es: '{La profesora|The teacher} se llama Daniela.', en: 'The teacher\'s name is Daniela.', glow: 'daniela', tag: { daniela: 'Daniela' } },
        { w: 'william', es: 'Mi {amiga|friend} se llama Ana.', en: 'My friend\'s name is Ana.', glow: 'ana', tag: { ana: 'Ana' }, mood: { ana: 'laugh' } } ] }
    ], items: ['e1q1', 'e1q3', 'e1q5', 'e1q4'], turn: 1,
      fork: { bg: 'patio', cast: [['ana', 300], ['daniela', 980]], prop: 'perro', ask: '¿Con quién va el perro?', en: 'Who does the dog go to?', opts: [
        { t: 'Con Ana', pic: 'perro_ana', lines: [{ w: 'ana', es: '¡Hola, {perro|dog}! ¿{Cómo te llamas|What is your name (to a friend)}?', en: 'Hi, dog! What\'s your name?', prop: 480, mood: { ana: 'laugh' } }] },
        { t: 'Con Daniela', pic: 'perro_daniela', lines: [{ w: 'daniela', es: '¡Hola, {perro|dog}! ¿{Cómo te llamas|What is your name (to a friend)}?', en: 'Hi, dog! What\'s your name?', prop: 800, mood: { daniela: 'laugh' } }] } ],
        end: { w: 'perro', es: '¡Guau!', en: 'Woof!' } } },
    e2: { can: ['day', 'feel'], scenes: [
      { bg: 'puerta', cast: [['william', 390], ['carlos', 900]], clock: 7, lines: [
        { w: 'william', es: 'Don Carlos abre la {puerta|door}.', en: 'Don Carlos opens the door.', glow: 'carlos', tag: { carlos: 'Don Carlos' } },
        { w: 'carlos', es: '¡{Buenos días|Good morning}! ¿{Cómo está|How are you (polite)}?', en: 'Good morning! How are you?' },
        { w: 'william', es: '{Bien|Good}, {gracias|thank you}. ¿{Y usted|And you (polite)}?', en: 'Good, thank you. And you?' },
        { w: 'carlos', es: '¡{Pura vida|Great! (Costa Rica)}!', en: 'Great!', mood: { carlos: 'laugh' } } ] },
      { bg: 'tarde', cast: [['william', 390], ['ana', 900]], rain: 1, clock: 3, lines: [
        { w: 'ana', es: '¡{Buenas tardes|Good afternoon}! ¿{Cómo estás|How are you (to a friend)}?', en: 'Good afternoon! How are you?' },
        { w: 'william', es: 'Estoy {cansado|tired}. ¿{Y tú|And you}?', en: 'I\'m tired. And you?', mood: { william: 'yawn' } },
        { w: 'ana', es: '¡Muy {bien|well}! Estoy {feliz|happy}.', en: 'Very well! I\'m happy.', mood: { ana: 'laugh' } } ] },
      { bg: 'tarde', cast: [['carlos', 390], ['daniela', 900]], rain: 1, clock: 4, lines: [
        { w: 'carlos', es: '¡{Buenas tardes|Good afternoon}, Daniela! ¿{Cómo está|How are you (polite)}?', en: 'Good afternoon, Daniela! How are you?' },
        { w: 'daniela', es: 'Estoy {cansada|tired}. ¿{Y usted|And you (polite)}?', en: 'I\'m tired. And you?', mood: { daniela: 'yawn' } },
        { w: 'carlos', es: '¡Muy {bien|well}, {gracias|thank you}!', en: 'Very well, thank you!', mood: { carlos: 'laugh' } } ] },
      { bg: 'noche', cast: [['william', 390], ['daniela', 900]], clock: 9, lines: [
        { w: 'daniela', es: '{Buenas noches|Good evening}, William.', en: 'Good evening, William.' },
        { w: 'william', es: '{Buenas noches|Good evening}, {profesora|teacher}.', en: 'Good evening, teacher.' },
        { w: 'william', es: 'Daniela está {cansada|tired}.', en: 'Daniela is tired.', glow: 'daniela', mood: { daniela: 'yawn' } } ] },
      { bg: 'plaza', cast: [['william', 390], ['ana', 900]], lines: [
        { w: 'ana', es: '¡{Adiós|Goodbye}! {Hasta mañana|See you tomorrow}.', en: 'Goodbye! See you tomorrow.', mood: { ana: 'laugh' } },
        { w: 'william', es: '¡{Hasta mañana|See you tomorrow}!', en: 'See you tomorrow!', mood: { william: 'laugh' } } ] }
    ], items: ['e2q1', 'e2q2', 'e2q3', 'e2q4', 'e1q2'],
      fork: { bg: 'patio', cast: [], ask: '¿Cómo está el gato?', en: 'How is the cat?', opts: [
        { t: 'Feliz', pic: 'g_feliz', lines: [{ w: 'voz', es: 'El gato está {feliz|happy}.', en: 'The cat is happy.', cat: 'feliz' }] },
        { t: 'Cansado', pic: 'g_cansado', lines: [{ w: 'voz', es: 'El gato está {cansado|tired}.', en: 'The cat is tired.', cat: 'cansado' }] } ] } },
    e3: { can: ['vowels'], scenes: [
      { cast: [['daniela']], lines: [
        { w: 'daniela', es: 'A, E, I, O, U.', en: 'A, E, I, O, U.', wall: 'AEIOU', lit: 'AEIOU' },
        { w: 'daniela', es: 'A, amiga.', en: 'A, friend.', wall: 'AEIOU', lit: 'A', pic: 'amiga' },
        { w: 'daniela', es: 'E, {escuela|school}.', en: 'E, school.', wall: 'AEIOU', lit: 'E', pic: 'escuela' },
        { w: 'daniela', es: 'I, {isla|island}.', en: 'I, island.', wall: 'AEIOU', lit: 'I', pic: 'isla' },
        { w: 'daniela', es: 'O, {oso perezoso|sloth}.', en: 'O, sloth.', wall: 'AEIOU', lit: 'O', pic: 'oso' },
        { w: 'daniela', es: 'U, {uva|grape}.', en: 'U, grape.', wall: 'AEIOU', lit: 'U', pic: 'uva' } ] },
      { cast: [['daniela']], lines: [
        { w: 'daniela', es: 'La hache {no habla|does not talk}. ¡Shhh!', en: 'The H does not talk. Shhh!', wall: 'H', ghost: 'H', pic: 'nohabla' },
        { w: 'daniela', es: 'Hola.', en: 'Hello.', wall: 'HOLA', ghost: 'H', lit: 'OLA', pic: 'hola', mood: { daniela: 'laugh' } },
        { w: 'daniela', es: 'Ñ. {Mañana|morning}. {Español|Spanish}.', en: 'Ñ. Morning. Spanish.', wall: 'MAÑANA', lit: 'Ñ', pic: 'dias' } ] },
      { cast: [['ana'], ['william']], lines: [
        { w: 'ana', es: '¿{Cómo se escribe|How do you spell} Ana? A, ene, A.', en: 'How do you spell Ana? A, N, A.', wall: 'ANA', lit: 'ANA' },
        { w: 'ana', es: '¿{Cómo se escribe|How do you spell} William?', en: 'How do you spell William?', wall: '?' },
        { w: 'yo', es: '', en: '', wall: '*', seq: 1 },
        { w: 'ana', es: '¡Muy bien!', en: 'Very good!', wall: '*', lit: '*', mood: { ana: 'laugh', william: 'laugh' } } ] }
    ], fork: { ask: '¿Qué come el oso perezoso?', en: 'What does the sloth eat?', opts: [
      { t: 'Uvas', pic: 'oso_u', lines: [{ w: 'voz', es: 'El oso perezoso {come|eats} {uvas|grapes}.', en: 'The sloth eats grapes.' }] },
      { t: 'Una letra', pic: 'oso_o', lines: [{ w: 'voz', es: 'El oso perezoso {come|eats} una {letra|letter}.', en: 'The sloth eats a letter.' }] } ] }, items: ['e3q1', 'e3q2', 'e3q3', 'e3q4', 'e2q5'] }
  },
  /* say = the line heard. ok is always the first choice here; the page shuffles. again = what is shown after a miss. */
  items: {
    e1q1: { can: 'names', w: 'ana', q: '¡Hola! ¿Cómo te llamas?', hide: 1, ask: '¿Qué escuchas?', kind: 'pic', o: ['gl:Cómo te llamas', 'adios', 'dormir'], again: { w: 'ana', es: '¡Hola! ¿Cómo te llamas?', pic: 'gl:Cómo te llamas' } },
    e1q2: { can: 'names', w: 'daniela', q: '¿Cómo se llama usted?', kind: 'say', o: ['Me llamo William.', 'Mucho gusto.', '¡Buenos días!'], again: { w: 'william', es: 'Me llamo William.', pic: 'gl:Me llamo' } },
    e1q3: { can: 'names', w: 'ana', q: '¡Hola! ¿Cómo te llamas?', kind: 'say', o: ['Me llamo William.', 'Mucho gusto.', '¡Buenos días!'], again: { w: 'william', es: 'Me llamo William.', pic: 'gl:Me llamo' } },
    e1q4: { can: 'names', w: 'william', q: 'Mucho gusto.', kind: 'pic', o: ['gusto', 'adios', 'dormir'], again: { w: 'daniela', es: 'Mucho gusto, William.', pic: 'gusto' } },
    e1q5: { can: 'names', w: 'ana', q: 'Me llamo Ana.', hide: 1, ask: '¿Qué escuchas?', kind: 'pic', o: ['t_ana', 'gl:Cómo te llamas', 'gusto'], again: { w: 'ana', es: 'Me llamo Ana.', pic: 't_ana' } },
    e1q6: { can: 'names', w: 'daniela', q: 'Mucho gusto, William.', kind: 'say', o: ['Mucho gusto.', 'Me llamo William.', '¿Cómo te llamas?'], again: { w: 'william', es: 'Mucho gusto.', pic: 'gusto' } },
    e2q1: { can: 'day', w: 'daniela', q: 'Buenas noches.', kind: 'pic', o: ['d_noche', 'd_manana', 'd_tarde'], again: { w: 'daniela', es: 'Buenas noches.', pic: 'd_noche' } },
    e2q2: { can: 'feel', w: 'william', q: 'Estoy cansado.', kind: 'pic', o: ['f_cansado', 'f_feliz', 'f_enojado'], again: { w: 'william', es: 'Estoy cansado.', pic: 'f_cansado' } },
    e2q3: { can: 'feel', w: 'carlos', q: '¿Cómo está?', kind: 'say', o: ['Bien, gracias.', 'Me llamo William.', 'Buenas noches.'], again: { w: 'william', es: 'Bien, gracias.', pic: 'gl:Bien' } },
    e2q4: { can: 'feel', w: 'voz', q: '¿Quién está feliz?', kind: 'pic', o: ['a_feliz', 'f_cansado', 'gl:cansada'], again: { w: 'ana', es: '¡Muy bien! Estoy feliz.', pic: 'a_feliz' } },
    e2q5: { can: 'day', w: 'ana', q: '¡Buenas tardes!', kind: 'pic', o: ['d_tarde', 'd_manana', 'd_noche'], again: { w: 'ana', es: '¡Buenas tardes!', pic: 'd_tarde' } },
    e2q6: { can: 'day', w: 'carlos', q: '¡Buenos días!', kind: 'pic', o: ['d_manana', 'd_noche', 'd_tarde'], again: { w: 'carlos', es: '¡Buenos días!', pic: 'd_manana' } },
    e3q1: { can: 'vowels', w: 'daniela', q: 'E.', hide: 1, ask: '¿Qué letra es?', kind: 'let', o: ['E', 'A', 'I'], again: { w: 'daniela', es: 'E, escuela.', pic: 'escuela', big: 'E' } },
    e3q2: { can: 'vowels', w: 'daniela', q: 'I.', hide: 1, ask: '¿Qué letra es?', kind: 'let', o: ['I', 'E', 'A'], again: { w: 'daniela', es: 'I, isla.', pic: 'isla', big: 'I' } },
    e3q3: { can: 'vowels', w: 'voz', q: '¿Qué letra no habla?', kind: 'let', o: ['H', 'O', 'L'], again: { w: 'daniela', es: 'La hache no habla. ¡Shhh!', pic: 'gl:no habla' } },
    e3q4: { can: 'vowels', w: 'ana', q: 'A, ene, A.', hide: 1, ask: '¿Qué nombre es?', kind: 'pic', o: ['t_ana', 't_daniela', 't_carlos'], again: { w: 'ana', es: '¿Cómo se escribe Ana? A, ene, A.', pic: 't_ana' } },
    e3q5: { can: 'vowels', w: 'daniela', q: 'U.', hide: 1, ask: '¿Qué letra es?', kind: 'let', o: ['U', 'O', 'A'], again: { w: 'daniela', es: 'U, uva.', pic: 'uva', big: 'U' } },
    c1: { can: 'names', w: 'marisol', q: '¡Hola! ¿Cómo te llamas?', kind: 'say', o: ['Me llamo William.', 'Mucho gusto.', '¡Hasta mañana!'] },
    c2: { can: 'tu', w: 'senor', q: '¡Buenos días! ¿Cómo está?', kind: 'say', o: ['Bien, gracias. ¿Y usted?', 'Bien, gracias. ¿Y tú?', 'Me llamo William.'] },
    c3: { can: 'day', w: 'marisol', q: '¡Buenas tardes!', hide: 1, ask: '¿Qué escuchas?', kind: 'pic', o: ['d_tarde', 'd_noche', 'd_manana'] },
    c4: { can: 'day', w: 'senor', q: 'Buenas noches.', hide: 1, ask: '¿Qué escuchas?', kind: 'pic', o: ['d_noche', 'd_tarde', 'd_manana'] },
    c5: { can: 'feel', w: 'marisol', q: 'Estoy cansada.', hide: 1, ask: '¿Qué escuchas?', kind: 'pic', o: ['cansado', 'feliz', 'adios'] },
    c6: { can: 'vowels', w: 'marisol', q: 'I.', hide: 1, ask: '¿Qué letra es?', kind: 'let', o: ['I', 'E', 'A'] },
    c7: { can: 'day', read: 1, q: '¡Buenos días!', kind: 'pic', o: ['d_manana', 'd_noche', 'd_tarde'] },
    c8: { can: 'names', read: 1, q: '¿Cómo te llamas?', kind: 'pic', o: ['gl:Cómo te llamas', 'gusto', 'adios'] },
    c9: { can: 'feel', read: 1, q: 'Estoy feliz.', kind: 'pic', o: ['feliz', 'cansado', 'dormir'] },
    c10: { can: 'vowels', w: 'marisol', q: 'Ele, u, i, ese.', hide: 1, ask: '¿Qué nombre es?', kind: 'nom', o: ['Luis', 'Lucía', 'Inés'] }
  },
  reviews: { r2: ['e1q6', 'e1q3', 'e1q1', 'e1q4', 'e1q5', 'e1q2'], r3: ['e2q6', 'e2q2', 'e1q3', 'e2q3', 'e2q5', 'e1q4'], r4: ['e3q5', 'e2q1', 'e3q3', 'e2q4', 'e3q1', 'e1q3'] },
  /* a: what they say; blank a = "you start": pick the question. The clue is lit after a miss. */
  doors: {
    g1: [
      { p: 'carlos', bg: 'd', a: '¡Buenos días!', o: ['¡Buenos días!', 'Mucho gusto.'] },
      { p: 'carlos', bg: 'd', a: '¿Cómo se llama usted?', o: ['Me llamo William.', '¡Buenos días!'] },
      { p: 'carlos', bg: 'd', a: 'Mucho gusto, William.', o: ['Mucho gusto.', 'Me llamo William.'] },
      { p: 'ana', bg: 'd', a: '¡Hola!', o: ['¡Hola!', 'Mucho gusto.'] },
      { p: 'ana', bg: 'd', a: '¡Hola! ¿Cómo te llamas?', o: ['Me llamo William.', '¡Hola!'] },
      { p: 'ana', bg: 'd', a: 'Me llamo Ana. ¿Y tú?', o: ['Me llamo William.', '¡Buenos días!'], tag: 'Ana' },
      { p: 'ana', bg: 'd', a: '¡Hola! ¿Cómo te llamas?', o: ['Me llamo William. ¿Y tú?', 'Me llamo William. ¿Y usted?'], clue: { es: '¿Cómo te llamas? → tú', en: 'Te llamas goes with tú.' }, back: 'Me llamo Ana. ¡Mucho gusto!', tag: 'Ana', can: 'tu' },
      { p: 'carlos', bg: 'd', a: '¿Cómo se llama usted?', o: ['Me llamo William. ¿Y usted?', 'Me llamo William. ¿Y tú?'], clue: { es: '¿Cómo se llama usted? → usted', en: 'He said usted, so say usted back.' }, back: 'Me llamo Carlos.', tag: 'Don Carlos', can: 'tu' },
      { p: 'daniela', bg: 'd', a: '¿Cómo se llama usted?', o: ['Me llamo William. ¿Y usted?', 'Me llamo William. ¿Y tú?'], clue: { es: '¿Cómo se llama usted? → usted', en: 'She said usted, so say usted back.' }, back: '¡Buenos días! Me llamo Daniela.', tag: 'Daniela', can: 'tu' },
      { p: 'daniela', bg: 'd', a: 'Mucho gusto, William.', o: ['Mucho gusto.', '¿Cómo se llama usted?'], tag: 'Daniela' }
    ],
    g2: [
      { p: 'carlos', bg: 't', a: '¡Buenas tardes!', o: ['¡Buenas tardes!', '¡Buenos días!'] },
      { p: 'carlos', bg: 't', a: '¿Cómo está?', o: ['Bien, gracias. ¿Y usted?', 'Bien, gracias. ¿Y tú?'], clue: { es: '¿Cómo está? → usted', en: 'Está goes with usted.' }, can: 'tu' },
      { p: 'ana', bg: 't', a: '¿Cómo estás?', o: ['Bien, gracias. ¿Y tú?', 'Bien, gracias. ¿Y usted?'], clue: { es: '¿Cómo estás? → tú', en: 'Estás goes with tú.' }, can: 'tu' },
      { p: 'daniela', bg: 'n', a: 'Buenas noches.', o: ['Buenas noches.', '¡Buenas tardes!'] },
      { p: 'daniela', bg: 'n', a: '¿Cómo está?', o: ['Bien, gracias. ¿Y usted?', 'Bien, gracias. ¿Y tú?'], clue: { es: '¿Cómo está? → usted', en: 'Está goes with usted.' }, can: 'tu' },
      { p: 'ana', bg: 'd', a: '¡Buenos días!', o: ['¡Buenos días!', 'Buenas noches.'] },
      { p: 'ana', bg: 'd', a: 'Estoy feliz. ¿Y tú?', o: ['¡Estoy feliz!', 'Me llamo William.'], mood: 'laugh' },
      { p: 'ana', bg: 't', a: '¡Buenas tardes! ¿Cómo estás?', o: ['Estoy cansado. ¿Y tú?', 'Estoy cansado. ¿Y usted?'], clue: { es: '¿Cómo estás? → tú', en: 'Estás goes with tú.' }, back: '¡Muy bien! Estoy feliz.', can: 'tu' },
      { p: 'carlos', bg: 'd', a: '¡Buenos días! ¿Cómo está?', o: ['Bien, gracias. ¿Y usted?', 'Bien, gracias. ¿Y tú?'], clue: { es: '¿Cómo está? → usted', en: 'Está goes with usted.' }, back: '¡Pura vida!', can: 'tu' },
      { p: 'ana', bg: 'n', a: '¡Adiós! Hasta mañana.', o: ['¡Hasta mañana!', 'Mucho gusto.'] }
    ]
  },
  wall: {
    letters: [['A', 'A.'], ['O', 'O.'], ['E', 'E.'], ['U', 'U.'], ['I', 'I.']],
    words: [
      { t: 'HOLA', say: 'Hola.', pic: 'adios' }, { t: 'ANA', say: 'Ana.', pic: 'p_ana' }, { t: 'CARLOS', say: 'Carlos.', pic: 'p_carlos' },
      { t: 'DANIELA', say: 'Daniela.', pic: 'p_daniela' }, { t: 'MAÑANA', say: 'Mañana.', pic: 'gl:mañana' } ],
    names: { A: 'A.', E: 'E.', I: 'I.', O: 'O.', U: 'U.', H: 'Hache.', L: 'Ele.', N: 'Ene.', C: 'Ce.', R: 'Erre.', S: 'Ese.', D: 'De.', M: 'Eme.', 'Ñ': 'Eñe.' }
  },
  /* Four short practice days per week. Every sentence is a who + a doing; days lean from pictures toward saying it.
     mix = how many of each: build the picture, build the sentence, sentence with extra words, say it with no help. */
  /* who: t = words, g = gender (está cansado / está cansada must match). act t can be { m, f }. h4 mixes every sentence from h1 to h3. */
  practice: {
    who: { profe: { t: ['la', 'profesora'], g: 'f' }, amiga: { t: ['mi', 'amiga'], g: 'f' }, carlos: { t: ['don', 'Carlos'], g: 'm' }, perro: { t: ['el', 'perro'], g: 'm' }, gato: { t: ['el', 'gato'], g: 'm' }, oso: { t: ['el', 'oso', 'perezoso'], g: 'm' } },
    act: { hola: { t: ['dice', 'hola'] }, dias: { t: ['dice', 'buenos', 'días'] }, gusto: { t: ['dice', 'mucho', 'gusto'] }, duerme: { t: ['duerme'] },
      feliz: { t: ['está', 'feliz'] }, cansado: { t: { m: ['está', 'cansado'], f: ['está', 'cansada'] } }, tardes: { t: ['dice', 'buenas', 'tardes'] }, noches: { t: ['dice', 'buenas', 'noches'] },
      uvas: { t: ['come', 'uvas'] }, escuela: { t: ['está', 'en', 'la', 'escuela'] }, isla: { t: ['está', 'en', 'la', 'isla'] }, letra: { t: ['escribe', 'una', 'letra'] } },
    sets: {
      h1: { who: ['profe', 'amiga', 'carlos', 'perro'], act: ['hola', 'dias', 'gusto', 'duerme'], mix: [[5, 4, 2, 1], [3, 4, 3, 2], [2, 3, 4, 3], [1, 2, 5, 4]] },
      h2: { who: ['profe', 'amiga', 'carlos', 'gato'], act: ['feliz', 'cansado', 'tardes', 'noches'], mix: [[5, 4, 2, 1], [3, 4, 3, 2], [2, 3, 4, 3], [1, 2, 5, 4]] },
      h3: { who: ['profe', 'amiga', 'oso', 'perro'], act: ['uvas', 'escuela', 'isla', 'letra'], mix: [[5, 4, 2, 1], [3, 4, 3, 2], [2, 3, 4, 3], [1, 2, 5, 4]] },
      h4: { all: ['h1', 'h2', 'h3'], mix: [[3, 3, 4, 2], [2, 2, 5, 3], [1, 2, 5, 4], [0, 2, 5, 5]] } } },
  /* names: say = sounds close to, for an English reader. No origins or meanings claimed. */
  names: [['Alejandra', 'ah-leh-HAHN-drah'], ['Andrés', 'ahn-DREHS'], ['Camila', 'kah-MEE-lah'], ['Carmen', 'KAR-mehn'], ['Diego', 'DYEH-goh'], ['Elena', 'eh-LEH-nah'], ['Emilio', 'eh-MEE-lyoh'], ['Gabriela', 'gah-bree-EH-lah'],
    ['Guadalupe', 'gwah-dah-LOO-peh'], ['Ignacio', 'eeg-NAH-syoh'], ['Inés', 'ee-NEHS'], ['Javier', 'hah-VYEHR'], ['Joaquín', 'hwah-KEEN'], ['Lucía', 'loo-SEE-ah'], ['Luis', 'LWEES'], ['Mateo', 'mah-TEH-oh'],
    ['Paloma', 'pah-LOH-mah'], ['Rafael', 'rrah-fah-EHL'], ['Rosa', 'RROH-sah'], ['Santiago', 'sahn-TYAH-goh'], ['Sofía', 'soh-FEE-ah'], ['Tomás', 'toh-MAHS'], ['Valentina', 'bah-lehn-TEE-nah'], ['Ximena', 'hee-MEH-nah']],
  letters: { A: 'A.', B: 'Be.', C: 'Ce.', D: 'De.', E: 'E.', F: 'Efe.', G: 'Ge.', H: 'Hache.', I: 'I.', J: 'Jota.', K: 'Ka.', L: 'Ele.', M: 'Eme.', N: 'Ene.', 'Ñ': 'Eñe.', O: 'O.', P: 'Pe.', Q: 'Cu.', R: 'Erre.', S: 'Ese.', T: 'Te.', U: 'U.', V: 'Uve.', W: 'Doble u.', X: 'Equis.', Y: 'Ye.', Z: 'Zeta.' },
  apellidos: 'NBC Washington, "Explainer: Why are many Hispanic surnames formed from 2 names and how does that work in the U.S.?" (2025). Denver Public Library, Special Collections and Archives, on Spanish surnames.',
  culture: [
    { who: ['ana'], sign: 'México', say: ['tú'], es: 'Ana es de México. Ana dice «{tú|you (to a friend)}».', en: 'Ana is from Mexico. She says “tú” to her friends.' },
    { who: ['carlos', 'daniela'], sign: 'Costa Rica', say: ['usted', 'usted'], es: 'En Costa Rica, {muchas personas|many people} dicen «{usted|you (polite, and very common in Costa Rica)}».', en: 'In Costa Rica, many people say “usted,” sometimes even to friends and family.' },
    { who: ['carlos', 'senor'], sign: 'Costa Rica', say: ['vos', 'vos'], es: 'Con {amigos|friends}, {muchas personas|many people} dicen «{vos|you (to a friend, in Costa Rica)}».', en: 'With friends, many people in Costa Rica say “vos.”' },
    { who: ['william', 'senor'], say: ['?', ''], es: '¿{No sabes|You don’t know}? Di «{usted|you (polite, and very common in Costa Rica)}».', en: 'Not sure which one to use? Say “usted.” It’s a safe start.' },
    { mini: [['hola', '¡Hola!', 'Hello'], ['gracias', 'Gracias', 'Thank you'], ['bien', 'Muy bien', 'I’m doing great']], w: 'carlos', es: '¡{Pura vida|Great! (Costa Rica)}!', en: 'In Costa Rica, “pura vida” can mean all three.' }
  ],
  sort: [['ana', '¿Cómo estás?', 'tú', 'estás'], ['carlos', '¿Cómo está?', 'usted', 'está'], ['ana', '¿Cómo te llamas?', 'tú', 'te llamas'], ['carlos', '¿Cómo se llama usted?', 'usted', 'se llama']],
  final: [['¡Hola! ¿Cómo te llamas?', 'Hi! What’s your name?', 'tagme', 'Me llamo…'], ['Mucho gusto. ¿Cómo estás?', 'Nice to meet you. How are you?', 'como', 'Bien, gracias. ¿Y tú?'], ['¡Muy bien! ¿Cómo se escribe tu nombre?', 'Very well! How do you spell your name?', 'deletrea', 'A, ene, A…'], ['Gracias. ¡Adiós!', 'Thank you. Goodbye!', 'adios', '¡Adiós! Hasta mañana.']],
  sources: 'Michnowicz, Despain and Gorham (NC State University), “The changing system of Costa Rican pronouns of address.” The Tico Times, “Say You, Say Me: More on Tú, Vos and Usted” (2007).',
  talk: {
    t1: { can: 'say', en: 'Meet someone', need: 'You need: one other person. They don\'t have to know Spanish.', lines: [['carlos', '¡Buenos días!'], ['william', 'Me llamo William.'], ['ana', '¿Cómo te llamas?'], ['daniela', 'Mucho gusto.']],
      steps: ['Tap each line and listen. Say it out loud.', 'Now shake hands and trade real names in Spanish.', 'Do it again as two made-up people. A pirate? A robot?'] },
    t2: { en: 'Three times today', need: 'You need: a whole day, and someone at home.', lines: [['carlos', '¡Buenos días!'], ['ana', '¡Buenas tardes!'], ['daniela', 'Buenas noches.'], ['ana', '¿Cómo estás?'], ['william', 'Bien, gracias.']],
      steps: ['At breakfast, after lunch and at bedtime, say the right hello.', 'Each time, ask how they are.', 'When they ask you, answer in Spanish.'] },
    t3: { en: 'Spell it', need: 'You need: paper, a pencil and one other person.', lines: [['daniela', 'A, E, I, O, U.'], ['ana', '¿Cómo se escribe Ana? A, ene, A.']],
      steps: ['Spell ANA out loud together: A, ene, A.', 'Find the letters in your name on the alphabet page.', 'Spell your name out loud while someone writes it. Then trade.'] }
  },
  notes: {
    n1: { can: 'write', page: 'tarjeta', en: 'My name card', steps: ['Print the page, or copy it into a notebook.', 'Draw yourself in the box.', 'Write: ¡Hola! Me llamo… and your name.'] },
    n2: { page: 'cuadros', en: 'A three-box comic', steps: ['Print the page, or draw three boxes.', 'Draw morning, afternoon and night.', 'Write one Spanish greeting in each box.'] }
  },
  checkpoint: ['c1', 'c3', 'c5', 'c10', 'c6', 'c2', 'c4', 'c7', 'c8', 'c9'],
  talkAgain: [['¡Buenos días!', 'd_manana'], ['Me llamo…', 'gl:Me llamo'], ['¿Cómo te llamas?', 'gl:Cómo te llamas'], ['¿Cómo está?', 'gl:Cómo está'], ['¡Adiós!', 'adios']]
};
