/* El Viaje V2: the story, as data. Every line a student sees or hears lives here, so the kid-safe scan and the
   reading-budget check read one file. {frase|English} = a dotted word (picture first, English on a second tap).
   *era* = the verb that says what things were like, picked out while exploring.
   who: voz (the traveler), memo, ruben, lupita, valeria, diego, altavoz. The traveler tells it in the past;
   people in the story speak in the present. Valeria and the shop use usted until the dinner. */
window.STORY = {
  title: 'El Viaje',
  kicker: 'Historia 1 · Monterrey, México',
  skills: [{ id: 'es.grammar.past.background-event', name: 'In the middle of it, or finished: two past tenses',
    canDo: 'I can tell what was going on from what happened once when I read a past story (cantaban, falló).' }],
  chapters: [
    { id: 'c1', k: 'Capítulo 1', t: 'La maleta', bg: 'atlanta', bulb: null, beats: [
      { w: 'voz', es: 'En abril, viajé a Monterrey, México.', en: 'In April, I traveled to Monterrey, Mexico.' },
      { w: 'voz', es: 'Tenía una {entrevista|interview} para un trabajo de verano.', en: 'I had an interview for a summer job.' },
      { explore: { prompt: '¿Cómo era el aeropuerto? Toca tres cosas.', en: 'What was the airport like? Tap three things.', need: 3, spots: [
        { x: 640, y: 215, r: 90, es: '*Eran* las seis de la mañana.', en: "It was six o'clock in the morning.", v: 'imp' },
        { x: 1040, y: 420, r: 100, es: 'La fila *era* muy larga.', en: 'The line was very long.', v: 'imp' },
        { x: 380, y: 400, r: 100, es: 'Mi {maleta|suitcase} *era* grande.', en: 'My suitcase was big.', v: 'imp' } ] } },
      { w: 'voz', es: 'Puse la maleta en la {báscula|scale}.', en: 'I put the suitcase on the scale.' },
      { w: 'voz', es: 'Pero la {impresora|printer} no hizo la {etiqueta|tag}. ¡Se rompió!', en: "But the printer didn't make the tag. It broke!" },
      { w: 'altavoz', es: '¡Atención! El vuelo a México ahora sale de la puerta nueve.', en: 'Attention! The flight to Mexico now leaves from gate nine.' },
      { w: 'voz', es: '¿La puerta nueve? ¡Ay, no! ¡Corrí!', en: 'Gate nine? Oh no! I ran!' },
      { w: 'voz', es: 'Y la maleta se quedó en la báscula.', en: 'And the suitcase stayed on the scale.' } ] },

    { id: 'c2', k: 'Capítulo 2', t: 'Una noche en la capital', bg: 'seguridad', bulb: 'elote', beats: [
      { w: 'voz', es: 'Primero, llegué a la Ciudad de México.', en: 'First, I arrived in Mexico City.' },
      { w: 'voz', es: 'Pero la fila de {seguridad|security} no avanzaba. ¡Perdí el otro {vuelo|flight}!', en: "But the security line wasn't moving. I missed the other flight!" },
      { w: 'voz', es: 'El próximo vuelo salía por la mañana.', en: 'The next flight was leaving in the morning.' },
      { bg: 'zona' },
      { w: 'voz', es: 'Entonces, salí a caminar por la Zona Rosa.', en: 'So I went out for a walk in the Zona Rosa.' },
      { explore: { prompt: '¿Cómo era la Zona Rosa? Toca dos cosas.', en: 'What was the Zona Rosa like? Tap two things.', need: 2, spots: [
        { x: 640, y: 190, r: 90, es: '*Había* muchas luces.', en: 'There were lots of lights.', v: 'imp' },
        { x: 930, y: 400, r: 100, es: 'La gente *bailaba* en la calle.', en: 'People were dancing in the street.', v: 'imp' } ] } },
      { show: 'memo', x: 640, mood: 'laugh' },
      { w: 'memo', es: '¡{Elotes|corn on the cob}! ¡Ricos elotes! ¿Con queso y chile?', en: 'Corn! Delicious corn! With cheese and chile?' },
      { w: 'voz', es: '¡Con todo, por favor!', en: 'With everything, please!' },
      { w: 'voz', es: 'Mmm… ¡Qué rico!', en: 'Mmm… So good!' },
      { bg: 'lluvia' },
      { w: 'memo', es: '¡Ay, la {lluvia|rain}!', en: 'Oh no, the rain!', mood: { memo: 'surprised' } },
      { w: 'voz', es: '¡Nooo! ¡Medio elote se cayó al {suelo|ground}!', en: 'Nooo! Half my corn fell on the ground!' },
      { hide: 'memo' } ] },

    { id: 'c3', k: 'Capítulo 3', t: '¿Dónde está?', bg: 'banda', bulb: null, beats: [
      { w: 'voz', es: 'Por la mañana, por fin llegué a Monterrey.', en: 'In the morning, I finally arrived in Monterrey.' },
      { w: 'voz', es: 'Esperé y esperé. Mi maleta no estaba en la {banda|baggage belt}.', en: "I waited and waited. My suitcase wasn't on the baggage belt." },
      { show: 'ruben', x: 1010, mood: 'smile' },
      { w: 'ruben', es: 'Buenos días. Soy Rubén. ¿Qué pasó con la maleta en Atlanta?', en: "Good morning. I'm Rubén. What happened with the suitcase in Atlanta?" },
      { puerta: 'p1' }, { bg: 'banda' },
      { w: 'ruben', es: 'Su maleta llega mañana al hotel.', en: 'Your suitcase will get to the hotel tomorrow.', mood: { ruben: 'smile' } },
      { w: 'voz', es: '¿Mañana? ¡Pero mi {ropa|clothes} está en la maleta!', en: 'Tomorrow? But my clothes are in the suitcase!' },
      { hide: 'ruben' } ] },

    { id: 'c4', k: 'Capítulo 4', t: 'La entrevista', bg: 'tienda', bulb: null, beats: [
      { w: 'voz', es: 'Esa noche, corrí a una tienda.', en: 'That night, I ran to a store.' },
      { show: 'lupita', x: 1010, mood: 'smile' },
      { w: 'lupita', es: '¡Buenas noches! ¿Qué busca?', en: 'Good evening! What are you looking for?' },
      { w: 'voz', es: 'Una {camisa|shirt} para mi entrevista, por favor.', en: 'A shirt for my interview, please.' },
      { w: 'lupita', es: 'Esta azul es perfecta. Aquí tiene su {recibo|receipt}.', en: "This blue one is perfect. Here's your receipt.", mood: { lupita: 'laugh' } },
      { hide: 'lupita' }, { bg: 'estudio' }, { show: 'valeria', x: 1010, mood: 'smile' },
      { w: 'valeria', es: 'Buenos días. Soy Valeria. ¡Qué bonita camisa! ¿Es nueva?', en: "Good morning. I'm Valeria. What a nice shirt! Is it new?" },
      { puerta: 'p2' }, { bg: 'estudio' },
      { w: 'voz', es: 'Hablamos por una hora. Valeria sonreía mucho.', en: 'We talked for an hour. Valeria was smiling a lot.', mood: { valeria: 'smile' } },
      { w: 'valeria', es: '¡Muy bien! Esta noche cenamos con el {equipo|team}.', en: "Very good! Tonight we're having dinner with the team." },
      { hide: 'valeria' } ] },

    { id: 'c5', k: 'Capítulo 5', t: 'La cena', bg: 'patio', bulb: 'cabrito', beats: [
      { w: 'voz', es: 'Cenamos en un {patio|courtyard}. Se veía el Cerro de la Silla.', en: 'We had dinner in a courtyard. You could see the Cerro de la Silla.' },
      { show: 'valeria', x: 330, mood: 'laugh' },
      { w: 'valeria', es: 'Aquí somos amigos. ¡Háblame de tú!', en: "We're friends here. Use tú with me!" },
      { w: 'voz', es: 'Comimos {cabrito|roasted young goat}. ¡Delicioso!', en: 'We ate cabrito. Delicious!' },
      { hide: 'valeria' }, { show: 'diego', x: 1010, mood: 'smile' },
      { w: 'diego', es: 'Hola, soy Diego. ¿Es verdad que perdiste medio elote?', en: "Hi, I'm Diego. Is it true you lost half your corn?" },
      { w: 'voz', es: '¡Sí! ¡Qué {triste|sad}!', en: 'Yes! So sad!' },
      { w: 'diego', es: '¿Pero qué pasó?', en: 'But what happened?' },
      { puerta: 'p3' }, { bg: 'patio' },
      { w: 'diego', es: '¡Come más cabrito, amigo! ¡Aquí no llueve!', en: "Eat more cabrito, my friend! It's not raining here!", mood: { diego: 'laugh' } },
      { hide: 'diego' } ] },

    { id: 'c6', k: 'Capítulo 6', t: 'El correo', bg: 'hotel', bulb: 'tu', beats: [
      { w: 'voz', es: 'Por la mañana, mi maleta llegó al hotel. ¡Por fin!', en: 'In the morning, my suitcase got to the hotel. Finally!' },
      { w: 'voz', es: 'Y había un {correo|email} de Valeria: «El trabajo es tuyo».', en: 'And there was an email from Valeria: “The job is yours.”' },
      { show: 'valeria', x: 1010, mood: 'smile', phone: 1 },
      { w: 'voz', es: 'En ese momento, Valeria me {llamó|called}.', en: 'At that moment, Valeria called me.' },
      { w: 'valeria', es: '¡Hola! ¿Y mi correo?', en: 'Hi! What about my email?' },
      { puerta: 'p4' }, { bg: 'hotel' },
      { w: 'voz', es: '¡Sí! ¡Quiero el trabajo!', en: 'Yes! I want the job!' },
      { w: 'valeria', es: '¡Qué alegría! ¡Nos vemos en junio!', en: 'Wonderful! See you in June!', mood: { valeria: 'laugh' } },
      { hide: 'valeria' },
      { check: 'B' }, { transfer: 1 }, { wrap: 1 } ] }
  ],

  /* The four live stops. The student says what happened, and the listener's thought shows exactly what the verb said.
     opts are always [finished, in the middle of it]; `ok` says which one is true. */
  puertas: {
    p1: { who: 'ruben', q: '¿Qué le digo a Rubén?', hint: "You never finished. The gate changed, you ran, and the suitcase stayed on the scale with no tag.", want: 'w_facturaba', ok: 1,
      opts: [
        { id: 'pret', es: 'Facturé la maleta y cambiaron la puerta.', cap: 'facturé', pic: 'facture', mean: 'I checked the suitcase, and they changed the gate.' },
        { id: 'imp', es: 'Facturaba la maleta y cambiaron la puerta.', cap: 'facturaba', pic: 'facturaba', mean: 'I was checking the suitcase, and they changed the gate.' } ],
      yes: [ { w: 'ruben', es: 'Ah, no terminó. ¡Entonces la maleta está en la báscula!', en: "Ah, you didn't finish. Then the suitcase is on the scale!", mood: { ruben: 'laugh' } } ],
      no: [ { w: 'ruben', es: '¿La facturó? Entonces está aquí… No. ¡No está! ¡Qué raro!', en: "You checked it? Then it's here… No. It isn't! How strange!", mood: { ruben: 'surprised' } },
            { w: 'voz', es: '¡Perdón! Facturaba la maleta. ¡No terminé!', en: "Sorry! I was checking the suitcase. I didn't finish!", mood: { ruben: 'laugh' } } ],
      note: 'facturé = terminé · facturaba = estaba en medio', noteEn: 'facturé: I checked it, done · facturaba: I was checking it' },
    p2: { who: 'valeria', q: '¿Qué le digo a Valeria?', hint: 'You paid for it last night, and you have the receipt.', want: 'w_compre', ok: 0,
      opts: [
        { id: 'pret', es: 'Sí, anoche compré esta camisa.', cap: 'compré', pic: 'compre', mean: 'Yes, I bought this shirt last night.' },
        { id: 'imp', es: 'Sí, anoche compraba esta camisa.', cap: 'compraba', pic: 'compraba', mean: 'Yes, I was buying this shirt last night.' } ],
      yes: [ { w: 'valeria', es: '¡Muy buena compra! Pase, por favor.', en: 'Great buy! Come in, please.', mood: { valeria: 'laugh' } } ],
      no: [ { w: 'valeria', es: '¿Compraba? ¿Y no pagó? ¿La tienda lo sabe?', en: "You were buying it? And you didn't pay? Does the store know?", mood: { valeria: 'surprised' } },
            { w: 'voz', es: '¡No, no! ¡Compré la camisa! ¡Aquí está el recibo!', en: "No, no! I bought the shirt! Here's the receipt!", mood: { valeria: 'laugh' } } ],
      note: 'compré = pagué y terminé · compraba = estaba en medio', noteEn: 'compré: I bought it, done · compraba: I was in the middle of buying it' },
    p3: { who: 'diego', q: '¿Qué le digo a Diego?', hint: 'You were halfway through your corn when the rain started.', want: 'w_comia', ok: 1,
      opts: [
        { id: 'pret', es: 'Cuando empezó la lluvia, comí un elote.', cap: 'comí', pic: 'comi', mean: 'When the rain started, I ate some corn on the cob.' },
        { id: 'imp', es: 'Cuando empezó la lluvia, comía un elote.', cap: 'comía', pic: 'comia', mean: 'When the rain started, I was eating corn on the cob.' } ],
      yes: [ { w: 'diego', es: '¡Ay, no! ¡Pobre elote!', en: 'Oh no! Poor corn!', mood: { diego: 'surprised' } } ],
      no: [ { w: 'diego', es: '¿Primero la lluvia y después el elote? ¿Sopa de elote?', en: 'First the rain and then the corn? Corn soup?', mood: { diego: 'laugh' } },
            { w: 'voz', es: '¡No! Yo comía mi elote y… ¡la lluvia!', en: 'No! I was eating my corn and… the rain!', mood: { diego: 'surprised' } } ],
      note: 'comí = primero la lluvia, después el elote · comía = ya estaba en medio', noteEn: 'comí: rain first, then I ate · comía: I was already eating' },
    p4: { who: 'valeria', phone: 1, q: '¿Qué le digo a Valeria?', hint: 'You read the whole email. It says the job is yours!', want: 'w_lei', ok: 0,
      opts: [
        { id: 'pret', es: 'Leí tu correo esta mañana.', cap: 'leí', pic: 'lei', mean: 'I read your email this morning.' },
        { id: 'imp', es: 'Leía tu correo esta mañana.', cap: 'leía', pic: 'leia', mean: 'I was reading your email this morning.' } ],
      yes: [ { w: 'valeria', es: '¿Y qué dices?', en: 'And what do you say?', mood: { valeria: 'laugh' } } ],
      no: [ { w: 'valeria', es: '¿Leías? ¿Y no terminaste? ¡Son cuatro palabras!', en: "You were reading it? And you didn't finish? It's four words!", mood: { valeria: 'surprised' } },
            { w: 'voz', es: '¡Perdón! ¡Leí todo el correo!', en: 'Sorry! I read the whole email!', mood: { valeria: 'laugh' } } ],
      note: 'leí = terminé · leía = estaba en medio', noteEn: 'leí: I read it, done · leía: I was reading it' }
  },

  /* Embarque (before) and Aduana (after): the same four moments, the other tense. */
  checks: {
    A: { label: 'Pasaporte · Embarque (boarding)', introEs: 'Lee la frase. ¿Qué significa?', intro: 'Before the trip: read the sentence and tap what it means. Not graded; you can compare at the end.', items: [
      { q: 'Cuando sonó el teléfono, Ana escribía un mensaje.', o: ['Ana ya estaba escribiendo.', 'Ana escribió después.'] },
      { q: 'Anoche leí el libro.', o: ['Terminé el libro.', 'Estaba en medio del libro.'] },
      { q: 'Cuando llegó mamá, yo hacía la tarea.', o: ['Yo ya estaba con la tarea.', 'Empecé la tarea después.'] },
      { q: 'A las dos, Pablo cruzó la calle.', o: ['Llegó al otro lado.', 'Estaba en medio de la calle.'] } ] },
    B: { label: 'Pasaporte · Aduana (customs)', introEs: 'Lee la frase. ¿Qué significa?', intro: 'Going home. On your own: read the sentence and tap what it means.', items: [
      { q: 'Cuando sonó el teléfono, Ana escribió un mensaje.', o: ['Ana escribió después.', 'Ana ya estaba escribiendo.'], why: 'escribió = primero el teléfono, después el mensaje', whyEn: 'Escribió: the phone rang, and then she wrote.' },
      { q: 'Anoche leía el libro.', o: ['Estaba en medio del libro.', 'Terminé el libro.'], why: 'leía = estaba en medio', whyEn: "Leía: I was reading it. It doesn't say I finished." },
      { q: 'Cuando llegó mamá, yo hice la tarea.', o: ['Empecé la tarea después.', 'Yo ya estaba con la tarea.'], why: 'hice = primero mamá, después la tarea', whyEn: 'Hice: Mom got home, and then I did it.' },
      { q: 'A las dos, Pablo cruzaba la calle.', o: ['Estaba en medio de la calle.', 'Llegó al otro lado.'], why: 'cruzaba = estaba en medio', whyEn: 'Cruzaba: at two, he was in the middle of crossing.' } ] }
  },
  transfer: [
    { q: 'Yo ___ en la ducha cuando sonó el teléfono.', o: ['canté', 'cantaba'], a: 1, why: 'cantaba = estaba en medio', whyEn: 'You were in the middle of singing when it rang, so cantaba.' },
    { q: '¡No hay más pizza! Ayer Luis ___ toda la pizza.', o: ['comió', 'comía'], a: 0, why: 'comió = terminó', whyEn: 'The whole pizza is gone. He finished it, so comió.' } ],

  bulbs: {
    elote: { draw: 'elote', cap: 'Un elote (dibujo)', t: '¡Ricos elotes!', es: ['El elote lleva queso, chile y limón.', 'La palabra viene del náhuatl.'],
      p: 'Elote is corn on the cob covered in something creamy, with cheese, chili powder and lime. The word comes from ēlōtl in Nahuatl, an Indigenous language of Mexico.', s: 'Merriam-Webster, “elote.”' },
    cabrito: { draw: 'cabrito', cap: 'Cabrito al pastor (dibujo)', t: 'El plato de Monterrey', es: ['El cabrito es el plato más famoso de Monterrey.', 'Se cocina lentamente, con leña.'],
      p: 'Cabrito is young goat, cooked slowly over a mesquite wood fire. It is the dish Monterrey is best known for, and people there have made it for more than 450 years.', s: 'México Desconocido, “Platillos típicos de Monterrey y dónde probarlos.”' },
    tu: { draw: 'tu', cap: 'Usted y tú (dibujo)', t: '¿Tú o usted?', es: ['Primero, Valeria dice “usted”.', 'Después dice: ¡Háblame de tú!'],
      p: 'Usted is polite and keeps a little distance, so Valeria used it at the interview. When someone says háblame de tú, they are inviting you to be less formal. After that, going back to usted can sound cold.', s: 'Real Academia Española, Diccionario panhispánico de dudas, “usted.”' }
  }
};
