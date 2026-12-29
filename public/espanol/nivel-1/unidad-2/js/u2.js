/* Español, Level 1, Unit 2: Números y fechas. Week 1. Every line a student sees or hears lives here.
   {frase|English} = a word that opens a picture. William = whichever traveler the student picked. live:1 = a class can vote on it. */
window.U = {
  title: 'Números y fechas',
  can: [
    { id: 'n10', skill: 'es.number.1-10', en: 'I can understand a number from one to ten when I hear it, and count what I see.' },
    { id: 'n31', skill: 'es.number.11-31', en: 'I can understand a number from eleven to thirty-one when I hear it.' },
    { id: 'edad', skill: 'es.age.tener', en: 'I can understand how old someone is when I hear it.' },
    { id: 'fecha', skill: 'es.date.calendar', en: 'I can find a date on a Spanish calendar when I hear it.' },
    { id: 'dia', skill: 'es.date.days', en: 'I can tell which day of the week someone said.' },
    { id: 'say', parent: 1, en: 'I can say my age and my birthday.' },
    { id: 'write', parent: 1, en: 'I can write a date in Spanish.' }
  ],
  weeks: [ { items: ['v1', 'p1', 'e1', 'g1', 't1', 'n1', 'h1'] }, { items: ['v2', 'r2', 'e2', 'g2', 't2', 'h2'] }, { items: ['v3', 'r3', 'e3', 'g3', 't3', 'h3'] }, { items: ['v4', 'r4', 'e4', 'cu', 'h4', 'cp'] } ],
  pieces: {
    v1: { t: 'Cuenta conmigo' }, p1: { t: 'Los números' }, e1: { t: 'El campamento' }, g1: { t: 'La canasta' }, t1: { t: '¿Cuántos hay?' }, n1: { t: 'Mi mochila' }, h1: { t: 'Práctica' },
    v2: { t: 'Viaja con William' }, r2: { t: '¿Te acuerdas?' }, e2: { t: 'La fogata' }, g2: { t: 'Bingo' }, t2: { t: '¿Cuántos años tienes?' }, h2: { t: 'Práctica' },
    v3: { t: 'Viaja con William' }, r3: { t: '¿Te acuerdas?' }, e3: { t: '¡Feliz cumpleaños!' }, g3: { t: 'El calendario' }, t3: { t: 'Mi cumpleaños' }, h3: { t: 'Práctica' },
    v4: { t: 'Viaja con William' }, r4: { t: '¿Te acuerdas?' }, e4: { t: 'La última semana' }, cu: { t: 'Aquí se habla español' }, h4: { t: 'Práctica' }, cp: { t: 'Mira lo que sé' }
  },
  /* esc = the picture, o = its settings (n how many, de = counted already, h = count up to here) */
  story: [
    { esc: 'volante', w: 'ana', es: '¡Hola, William! ¡{Vamos|Let’s go} al {campamento|camp}!', en: 'Hi, William! Let’s go to camp!', m: 'laugh' },
    { esc: 'volante', w: 'yo', es: '¡{Vamos|Let’s go}!', en: 'Let’s go!', m: 'laugh' },
    { esc: 'camp', w: 'rosa', es: '¡{Bienvenidos|Welcome}! Me llamo Rosa.', en: 'Welcome! My name is Rosa. (She runs the camp.)', m: 'laugh' },
    { esc: 'camp', w: 'valeria', es: '¡Hola! Me llamo Valeria. {Soy de|I’m from} México.', en: 'Hi! My name is Valeria. I’m from Mexico.', m: 'laugh' },
    { esc: 'camp', w: 'tomas', es: '¡Hola! Me llamo Tomás. {Soy de|I’m from} Argentina.', en: 'Hi! My name is Tomás. I’m from Argentina.', m: 'laugh' },
    { esc: 'camp', w: 'lucia', es: '¡Hola! Me llamo Lucía. {Soy de|I’m from} Cuba.', en: 'Hi! My name is Lucía. I’m from Cuba.', m: 'laugh' },
    { esc: 'perro', w: 'ana', es: '¡{Mira|Look}! {Hay|There is} un perro.', en: 'Look! There’s a dog.', m: 'laugh' },
    { esc: 'perro', w: 'yo', es: '¡Hola, perro!', en: 'Hi, dog!', m: 'laugh' },
    { esc: 'corral2', w: 'yo', es: '{Hay|There are} dos {caballos|horses}.', en: 'There are two horses.' },
    { esc: 'corral3', w: 'yo', es: '¡No! {Hay|There are} tres {caballos|horses}.', en: 'No! There are three horses.', m: 'laugh' },
    { esc: 'mangos', o: { n: 8 }, w: 'valeria', es: '¿{Cuántos|How many} {mangos|mangos} {hay|are there}?', en: 'How many mangos are there?' },
    { esc: 'mangos', o: { n: 8, cuenta: 1, de: 0, h: 4 }, w: 'yo', es: 'Uno, dos, tres, cuatro…', en: 'One, two, three, four…' },
    { esc: 'mangos', o: { n: 8, cuenta: 1, de: 4, h: 8 }, w: 'yo', es: 'cinco, seis, siete, ocho. ¡Hay ocho!', en: 'five, six, seven, eight. There are eight!', m: 'laugh' },
    { esc: 'mangos', o: { n: 7, num: 1, perro: 1 }, w: 'valeria', es: '¡Uy! Hay siete.', en: 'Uh-oh! There are seven.', m: 'laugh' },
    { esc: 'lago', o: { n: 9, h: 0 }, w: 'rosa', es: '¿{Cuántos|How many} {niños|kids} {hay|are there}?', en: 'How many kids are there?' },
    { esc: 'lago', o: { n: 9, cuenta: 1, de: 0, h: 5 }, w: 'yo', es: 'Uno, dos, tres, cuatro, cinco…', en: 'One, two, three, four, five…' },
    { esc: 'lago', o: { n: 9, cuenta: 1, de: 5, h: 9 }, w: 'yo', es: 'seis, siete, ocho, nueve. ¡Hay nueve!', en: 'six, seven, eight, nine. There are nine!' },
    { esc: 'lago', o: { n: 10 }, w: 'yo', es: '¡No! Hay diez.', en: 'No! There are ten.', m: 'laugh' },
    { esc: 'lago', o: { n: 10 }, w: 'rosa', es: '¿Y {cuántos|how many} perros {hay|are there}?', en: 'And how many dogs are there?' },
    { esc: 'bote', w: 'yo', es: 'Cero… ¡no! Hay uno.', en: 'Zero… no! There’s one.', m: 'laugh' }
  ],
  storyItems: ['a1', 'a2', 'a3', 'a4', 'a5'],
  fork: { ask: '¿Qué hay en la mochila?', en: 'What’s in the backpack?', opts: [ { t: 'Un perro', es: '¡Hay un perro!', en: 'There’s a dog!', k: 'perro' }, { t: 'Cinco mangos', es: '¡Hay cinco mangos!', en: 'There are five mangos!', k: 'mangos' } ] },
  /* the student counts out loud; nothing is recorded */
  cuenta: [ { p: 'n:5:caballos', q: '¿Cuántos caballos hay?', a: '¡Hay cinco!', en: 'How many horses are there?' }, { p: 'n:9:mangos', q: '¿Cuántos mangos hay?', a: '¡Hay nueve!', en: 'How many mangos are there?' } ],
  items: {
    a1: { live: 1, can: 'n10', w: 'valeria', q: 'Hay tres caballos.', kind: 'pic', o: ['n:3:caballos', 'n:2:caballos', 'n:4:caballos'], again: { w: 'valeria', es: 'Hay tres caballos.', pic: 't:3' } },
    a2: { live: 1, can: 'n10', w: 'rosa', q: '¿Cuántos mangos hay?', kind: 'say', show: 'n:7:mangos', o: ['Hay siete.', 'Hay seis.', 'Hay diez.'], again: { w: 'voz', es: 'Hay siete mangos.', pic: 'n:7:mangos' } },
    a3: { live: 1, can: 'n10', w: 'lucia', q: 'Seis.', hide: 1, ask: '¿Qué número es?', kind: 'pic', o: ['t:6', 't:7', 't:3'], again: { w: 'lucia', es: 'Seis.', pic: 't:6' } },
    a4: { live: 1, can: 'n10', w: 'tomas', q: 'No hay perros.', kind: 'pic', o: ['b:0', 'b:1', 'b:2'], again: { w: 'tomas', es: 'No hay perros.', pic: 'b:0' } },
    a5: { can: 'names', w: 'ana', q: 'Mucho gusto.', kind: 'pic', o: ['gusto', 'adios', 'dormir'], again: { w: 'ana', es: 'Mucho gusto.', pic: 'gusto' } }
  },
  /* right after the film. toca = hear it, tap it [number, choices]; orden = [first, last]; falta = [row, missing, choices]; palabra = [how many, what, choices] */
  primero: {
    toca: [[2, [1, 2, 3]], [3, [1, 2, 3]], [1, [1, 2, 4]], [5, [4, 5, 6]], [4, [3, 4, 5]], [8, [7, 8, 9]], [7, [6, 7, 10]], [10, [2, 8, 9, 10]], [6, [3, 5, 6, 7]], [0, [0, 1, 9, 10]], [9, [6, 7, 8, 9, 10]]],
    orden: [[1, 5], [1, 10]],
    falta: [[[1, 2, 3, 4], 3, [3, 6, 8]], [[5, 6, 7, 8], 7, [7, 6, 2]], [[7, 8, 9, 10], 9, [9, 5, 10]]],
    palabra: [[4, 'perros', [4, 5, 8]], [6, 'mangos', [6, 7, 10]], [8, 'caballos', [8, 3, 9]], [5, 'gatos', [5, 4, 9]]]
  },
  /* the basket: every number once, easy ones first. Missed ones come back at the end. */
  basket: [3, 1, 5, 2, 7, 0, 8, 4, 10, 6, 9],
  talk: { t1: { lines: [['voz', 'Uno, dos, tres, cuatro, cinco.'], ['voz', 'Seis, siete, ocho, nueve, diez.'], ['valeria', '¿Cuántos hay?'], ['tomas', 'Hay tres.']],
    need: 'You need: one other person. No one around? Ask and answer both parts.',
    steps: ['Tap each line and listen. Count out loud together, up to ten.', 'Point at something in the room, like shoes or books. Ask: ¿Cuántos hay? Your partner counts and says Hay…', 'Trade jobs. Try to find something with cero.'] } },
  notes: { n1: { steps: ['Print the page, or draw a big open backpack.', 'Draw three things inside. Silly is fine: two horses, seven mangos.', 'Write how many under each one: Hay dos caballos.'] } },
  practice: {
    who: Object.fromEntries(['dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'].map((w, i) => ['n' + (i + 2), { t: ['hay', w], g: 'm' }])),
    act: { caballos: { t: ['caballos'] }, perros: { t: ['perros'] }, mangos: { t: ['mangos'] }, gatos: { t: ['gatos'] } },
    sets: { h1: { who: ['n2', 'n3', 'n4', 'n5'], act: ['caballos', 'perros', 'mangos', 'gatos'] } } },
  words: [['cero', 'zero'], ['uno', 'one'], ['dos', 'two'], ['tres', 'three'], ['cuatro', 'four'], ['cinco', 'five'], ['seis', 'six'], ['siete', 'seven'], ['ocho', 'eight'], ['nueve', 'nine'], ['diez', 'ten'],
    ['Hay', 'There is, there are'], ['No hay', 'There isn’t, there aren’t any'], ['Cuántos', 'How many?'], ['campamento', 'camp'], ['caballos', 'horses'], ['mangos', 'mangos'], ['niños', 'kids'], ['mochila', 'backpack'], ['canasta', 'basket'], ['Mira', 'Look'], ['Vamos', 'Let’s go'], ['Bienvenidos', 'Welcome'], ['Soy de', 'I’m from']],
  letters: {}, reviews: {}, doors: {}, culture: [], sort: [], checkpoint: [], final: []
};
