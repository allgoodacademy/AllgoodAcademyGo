/* El Mundial V2: the story, as data. Every line a student sees or hears lives here, so the kid-safe scan and the
   reading-budget check read one file. {frase|English} = a dotted word (picture first, English on a second tap).
   *era* = the verb that says what things were like, picked out while exploring.
   who: voz (William), facu, lucia, rosa, olga. William tells it in the past; people in the story speak in the present. */
window.STORY = {
  title: 'El Mundial',
  kicker: 'Historia 2 · Moscú y Saransk, Rusia · 2018',
  skills: [{ id: 'es.verb.past.meaning-change', name: 'Verbs that change meaning in the past',
    canDo: 'I can understand what tener, conocer or saber means in each past tense when I read it (conocía: knew; conocí: met).' }],
  chapters: [
    { id: 'c1', k: 'Capítulo 1', t: 'Moscú', bg: 'mapa', bulb: null, beats: [
      { w: 'voz', es: 'En el verano de 2018, viajé por Europa.', en: 'In the summer of 2018, I traveled around Europe.' },
      { w: 'voz', es: 'Pasé cinco días en Rusia. ¡Era el año del {Mundial|World Cup}!', en: 'I spent five days in Russia. It was the year of the World Cup!' },
      { bg: 'basilio' },
      { w: 'voz', es: 'Primero, llegué a Moscú, la capital.', en: 'First, I arrived in Moscow, the capital.' },
      { w: 'voz', es: 'Caminé por la {Plaza Roja|Red Square}.', en: 'I walked through Red Square.' },
      { explore: { prompt: '¿Cómo era? Toca tres cosas.', en: 'What was it like? Tap three things.', need: 3, spots: [
        { x: 320, y: 300, r: 100, es: 'Esta {cúpula|dome} *era* verde.', en: 'This dome was green.', v: 'imp' },
        { x: 1090, y: 330, r: 100, es: 'Otra cúpula *era* azul y blanca.', en: 'Another dome was blue and white.', v: 'imp' },
        { x: 800, y: 420, r: 100, es: 'La torre del centro *era* muy alta.', en: 'The tower in the middle was very tall.', v: 'imp' } ] } },
      { bg: 'torre' },
      { w: 'voz', es: '¡Todo era enorme! Me puse un {gorro|hat} ruso.', en: 'Everything was huge! I put on a Russian hat.' } ] },

    { id: 'c2', k: 'Capítulo 2', t: 'El hostal', bg: 'hostal', bulb: 'hostal', beats: [
      { w: 'voz', es: 'Por la noche, fui a mi {hostal|hostel}.', en: 'At night, I went to my hostel.' },
      { w: 'voz', es: 'Estaba lleno de {hinchas|fans} de Argentina.', en: 'It was full of Argentina fans.' },
      { show: 'facu', x: 360, mood: 'laugh' },
      { w: 'facu', es: '¡Che! ¿De dónde sos? Yo soy Facu.', en: "Hey! Where are you from? I'm Facu." },
      { w: 'voz', es: '¡Hola, Facu! Soy de Georgia, en Estados Unidos.', en: "Hi, Facu! I'm from Georgia, in the United States." },
      { w: 'facu', es: '¡Vení! ¿Querés {mate|a hot tea from Argentina}?', en: 'Come here! Do you want some mate?' },
      { w: 'voz', es: 'Tomamos mate y hablamos mucho.', en: 'We drank mate and talked a lot.' },
      { hide: 'facu' }, { show: 'lucia', x: 1010, mood: 'smile' },
      { w: 'voz', es: 'Después, llegó Lucía, la {hermana|sister} de Facu.', en: "Later, Lucía arrived. She's Facu's sister." },
      { w: 'lucia', es: '¡Hola! Ustedes son muy buenos amigos. ¿Desde cuándo?', en: "Hi! You're really good friends. Since when?" },
      { puerta: 'p1' }, { bg: 'hostal' },
      { w: 'lucia', es: '¡Mi hermano habla con todo el mundo!', en: 'My brother talks to everybody!', mood: { lucia: 'laugh' } },
      { hide: 'lucia' } ] },

    { id: 'c3', k: 'Capítulo 3', t: 'El tren nocturno', bg: 'trenfuera', bulb: 'tren', beats: [
      { w: 'voz', es: 'Luego, tomé un {tren nocturno|night train} a Saransk.', en: 'Then I took a night train to Saransk.' },
      { bg: 'tren' },
      { w: 'voz', es: 'No había puertas, solo {literas|bunk beds}.', en: 'There were no doors, only bunk beds.' },
      { show: 'rosa', x: 330, mood: 'smile' },
      { w: 'rosa', es: '¡Buenas noches! Soy Rosa. Mi hijo se llama Mateo.', en: "Good evening! I'm Rosa. My son's name is Mateo." },
      { w: 'voz', es: 'Eran de Lima, Perú. ¡Iban al mismo {partido|game} que yo!', en: 'They were from Lima, Peru. They were going to the same game as me!' },
      { w: 'rosa', es: '¿{Jugamos a las cartas|Shall we play cards}?', en: 'Shall we play cards?', mood: { rosa: 'laugh' } },
      { hide: 'rosa' }, { show: 'olga', x: 1010, mood: 'flat' },
      { w: 'voz', es: 'A medianoche, llegó Olga, la {revisora|train attendant}.', en: 'At midnight, Olga, the train attendant, came.' },
      { w: 'olga', es: 'Tickets, please. Did the boy have the tickets when you got on the train?', en: '' },
      { w: 'voz', es: 'Olga no hablaba español, y Rosa no hablaba inglés.', en: "Olga didn't speak Spanish, and Rosa didn't speak English." },
      { w: 'voz', es: '¡Yo era el {intérprete|interpreter}!', en: 'I was the interpreter!' },
      { puerta: 'p2' }, { bg: 'tren' },
      { w: 'voz', es: '¡Los {boletos|tickets} estaban en la {mochila|backpack}!', en: 'The tickets were in the backpack!' },
      { hide: 'rosa' }, { show: 'olga', x: 1010, mood: 'smile' },
      { w: 'olga', es: 'Thank you. Enjoy the match.', en: '' },
      { hide: 'olga' } ] },

    { id: 'c4', k: 'Capítulo 4', t: 'El estadio', bg: 'estadio', bulb: null, beats: [
      { w: 'voz', es: 'Al día siguiente, fui al {estadio|stadium} con Rosa y Mateo.', en: 'The next day, I went to the stadium with Rosa and Mateo.' },
      { w: 'voz', es: 'Perú jugaba contra Dinamarca.', en: 'Peru was playing against Denmark.' },
      { explore: { prompt: '¿Cómo era? Toca dos cosas.', en: 'What was it like? Tap two things.', need: 2, spots: [
        { x: 867, y: 575, r: 110, es: 'La {bandera|flag} de Perú *era* roja y blanca.', en: "Peru's flag was red and white.", v: 'imp' },
        { x: 480, y: 330, r: 110, es: '*Había* miles de hinchas.', en: 'There were thousands of fans.', v: 'imp' } ] } },
      { show: 'rosa', x: 330, mood: 'sad' },
      { w: 'voz', es: 'Todos cantaban. Rosa cantaba y {lloraba|was crying}.', en: 'Everyone was singing. Rosa was singing and crying.' },
      { w: 'voz', es: 'Rosa, ¿estás triste?', en: 'Rosa, are you sad?' },
      { w: 'rosa', es: '¡No! ¡Estoy feliz! Es nuestro primer Mundial en treinta y seis años.', en: "No! I'm happy! It's our first World Cup in thirty-six years.", mood: { rosa: 'laugh' } },
      { w: 'voz', es: '¿Treinta y seis años? ¡Increíble!', en: 'Thirty-six years? Incredible!' },
      { hide: 'rosa' }, { show: 'facu', x: 1010, mood: 'smile', phone: 1 },
      { w: 'voz', es: 'En ese momento, Facu me {llamó|called}.', en: 'At that moment, Facu called me.' },
      { w: 'facu', es: '¡Che! ¿Sabés lo de los treinta y seis años de Perú?', en: "Hey! Do you know about Peru's thirty-six years?" },
      { puerta: 'p3' }, { bg: 'estadio' },
      { w: 'facu', es: '¡Qué emoción! ¡Mandame una foto!', en: 'So exciting! Send me a photo!', mood: { facu: 'laugh' } },
      { hide: 'facu' } ] },

    { id: 'c5', k: 'Capítulo 5', t: 'El penal', bg: 'gradas', bulb: 'var', beats: [
      { w: 'voz', es: 'Antes del {descanso|halftime}, el {árbitro|referee} miró el VAR.', en: 'Before halftime, the referee checked the VAR.' },
      { w: 'voz', es: '¡{Penal|Penalty kick} para Perú!', en: 'A penalty kick for Peru!' },
      { show: 'rosa', x: 330, mood: 'surprised' },
      { w: 'rosa', es: '¡Vamos, Perú! ¡Vamos!', en: "Let's go, Peru! Let's go!" },
      { w: 'voz', es: 'Pero la {pelota|ball} voló por encima del {arco|goal}.', en: 'But the ball flew over the goal.', mood: { rosa: 'sad' } },
      { w: 'voz', es: 'Al final, Perú perdió, uno a cero.', en: 'In the end, Peru lost, one to zero.' },
      { w: 'voz', es: '¡Pero los hinchas todavía cantaban!', en: 'But the fans were still singing!', mood: { rosa: 'smile' } },
      { w: 'rosa', es: 'Y tú, ¿conocías a alguien en Saransk?', en: 'And you, did you know anyone in Saransk?' },
      { puerta: 'p4' }, { bg: 'gradas' },
      { w: 'rosa', es: 'Pues ahora tienes una {familia|family} en Perú.', en: 'Well, now you have a family in Peru.', mood: { rosa: 'laugh' } },
      { hide: 'rosa' } ] },

    { id: 'c6', k: 'Capítulo 6', t: 'El final', bg: 'estadio', bulb: null, beats: [
      { w: 'voz', es: 'Fui a Rusia para ver un partido.', en: 'I went to Russia to see a game.' },
      { w: 'voz', es: 'Conocí a hinchas de todo el mundo.', en: 'I met fans from all over the world.' },
      { w: 'voz', es: 'Y Perú perdió… pero yo {gané|won} muchos amigos.', en: 'And Peru lost… but I won a lot of friends.' },
      { show: 'rosa', x: 330, mood: 'laugh' },
      { w: 'rosa', es: '¡Arriba, Perú!', en: 'Go, Peru!' },
      { hide: 'rosa' },
      { check: 'B' }, { transfer: 1 }, { wrap: 1 } ] }
  ],

  /* The four live stops. The student says what happened; the VAR replays exactly what the verb said.
     opts are always [it happened at that moment, it was already so]; `ok` says which one William means. */
  puertas: {
    p1: { who: 'lucia', when: 'en el hostal', q: '¿Qué le digo a Lucía?', hint: 'You met Facu tonight, right here at the hostel.', want: 'w_conoci', ok: 0,
      opts: [
        { id: 'pret', es: 'Cuando llegué al hostal, conocí a Facu.', cap: 'conocí', pic: 'conoci', mean: 'When I got to the hostel, I met Facu.' },
        { id: 'imp', es: 'Cuando llegué al hostal, conocía a Facu.', cap: 'conocía', pic: 'conocia', mean: 'When I got to the hostel, I already knew Facu.' } ],
      yes: [ { w: 'lucia', es: '¿Hoy? ¿En serio? ¡Parecen amigos de toda la vida!', en: 'Today? Seriously? You seem like lifelong friends!', mood: { lucia: 'laugh' } } ],
      no: [ { w: 'lucia', es: '¿Ya eran amigos? ¿De la escuela? ¡Pero vos sos de Georgia!', en: "You were already friends? From school? But you're from Georgia!", mood: { lucia: 'surprised' } },
            { w: 'voz', es: '¡No, no! Conocí a Facu hoy.', en: 'No, no! I met Facu today.', mood: { lucia: 'laugh' } } ],
      note: 'conocí = la primera vez · conocía = ya éramos amigos', noteEn: 'conocí: met (it happened) · conocía: already knew (it was so)' },
    p2: { who: 'rosa', when: 'en el tren', q: '¿Qué le digo a Rosa?', hint: 'Olga asks if Mateo had the tickets with him when they got on.', want: 'w_tenia', ok: 1,
      opts: [
        { id: 'pret', es: '¿Mateo tuvo los boletos cuando subieron al tren?', cap: 'tuvo', pic: 'tuvo', mean: 'Did Mateo get the tickets when you got on the train?' },
        { id: 'imp', es: '¿Mateo tenía los boletos cuando subieron al tren?', cap: 'tenía', pic: 'tenia', mean: 'Did Mateo have the tickets when you got on the train?' } ],
      yes: [ { w: 'rosa', es: '¡Sí, él los tenía! ¡Mateo, tu mochila!', en: 'Yes, he had them! Mateo, your backpack!', mood: { rosa: 'surprised' } } ],
      no: [ { w: 'rosa', es: '¿Los tuvo en el tren? ¿Quién se los dio? ¡Nadie!', en: 'He got them on the train? Who gave them to him? Nobody!', mood: { rosa: 'surprised' } },
            { w: 'voz', es: '¡Perdón! ¿Mateo ya tenía los boletos?', en: 'Sorry! Did Mateo already have the tickets?', mood: { rosa: 'laugh' } } ],
      note: 'tuvo = los recibió · tenía = ya estaban con él', noteEn: 'tuvo: got (it happened) · tenía: had (it was so)' },
    p3: { who: 'facu', when: 'en el estadio', q: '¿Qué le digo a Facu?', hint: "You had no idea until today. You found out at the stadium.", want: 'w_supe', ok: 0,
      opts: [
        { id: 'pret', es: 'Cuando llegué al estadio, lo supe.', cap: 'supe', pic: 'supe', mean: 'When I got to the stadium, I found out.' },
        { id: 'imp', es: 'Cuando llegué al estadio, lo sabía.', cap: 'sabía', pic: 'sabia', mean: 'When I got to the stadium, I already knew.' } ],
      yes: [ { w: 'facu', es: '¿Hoy? ¡Qué día para saberlo, che!', en: 'Today? What a day to find out!', mood: { facu: 'laugh' } } ],
      no: [ { w: 'facu', es: '¿Ya lo sabías? ¡Entonces sos un experto en Perú!', en: "You already knew? Then you're an expert on Peru!", mood: { facu: 'surprised' } },
            { w: 'voz', es: '¡No, no! Lo supe hoy. Rosa me lo dijo.', en: 'No, no! I found out today. Rosa told me.', mood: { facu: 'laugh' } } ],
      note: 'supe = en ese momento · sabía = ya, desde antes', noteEn: 'supe: found out (it happened) · sabía: already knew (it was so)' },
    p4: { who: 'rosa', when: 'hoy', q: '¿Qué le digo a Rosa?', hint: 'Before this trip, everyone here was a stranger to you.', want: 'w_nadie', ok: 1,
      opts: [
        { id: 'pret', es: 'No, no conocí a nadie.', cap: 'no conocí', pic: 'noconoci', mean: "No, I didn't meet anyone." },
        { id: 'imp', es: 'No, no conocía a nadie.', cap: 'no conocía', pic: 'noconocia', mean: "No, I didn't know anyone." } ],
      yes: [ { w: 'rosa', es: '¿Viajaste solo? ¡Qué valiente!', en: 'You traveled alone? How brave!', mood: { rosa: 'surprised' } } ],
      no: [ { w: 'rosa', es: '¿A nadie? ¿¡Y nosotros!?', en: 'No one? What about us!?', mood: { rosa: 'surprised' } },
            { w: 'voz', es: '¡Ay, perdón! Antes de hoy, no conocía a nadie.', en: "Oh, sorry! Before today, I didn't know anyone.", mood: { rosa: 'laugh' } } ],
      note: 'no conocí = en todo el día · no conocía = antes de hoy', noteEn: "no conocí: didn't meet anyone (all day) · no conocía: didn't know anyone (before)" }
  },

  /* Embarque (before) and Aduana (after): the same four moments, the other tense. */
  checks: {
    A: { label: 'Pasaporte · Embarque (boarding)', introEs: 'Lee la frase. ¿Qué significa?', intro: 'Before the trip: read the sentence and tap what it means. Not graded; you can compare at the end.', items: [
      { q: 'En la fiesta, Ana conoció a Leo.', o: ['Fue la primera vez.', 'Ya eran amigos.'] },
      { q: 'El lunes, yo tenía una carta de mi abuela.', o: ['La carta ya estaba en mi casa.', 'La carta llegó ese día.'] },
      { q: 'Cuando llamé, mi papá supo la noticia.', o: ['Mi llamada fue la noticia.', 'Él tenía la información antes.'] },
      { q: 'El primer día, Sara conocía a toda la clase.', o: ['Ya eran sus amigos.', 'Todos eran nuevos para ella.'] } ] },
    B: { label: 'Pasaporte · Aduana (customs)', introEs: 'Lee la frase. ¿Qué significa?', intro: 'Going home. On your own: read the sentence and tap what it means.', items: [
      { q: 'En la fiesta, Ana conocía a Leo.', o: ['Ya eran amigos.', 'Fue la primera vez.'], why: 'conocía = ya eran amigos', whyEn: 'Conocía: they already knew each other.' },
      { q: 'El lunes, yo tuve una carta de mi abuela.', o: ['La carta llegó ese día.', 'La carta ya estaba en mi casa.'], why: 'tuve = la recibí ese día', whyEn: 'Tuve: I got it that day.' },
      { q: 'Cuando llamé, mi papá sabía la noticia.', o: ['Él tenía la información antes.', 'Mi llamada fue la noticia.'], why: 'sabía = ya, desde antes', whyEn: 'Sabía: he already knew.' },
      { q: 'El primer día, Sara conoció a toda la clase.', o: ['Todos eran nuevos para ella.', 'Ya eran sus amigos.'], why: 'conoció = la primera vez', whyEn: 'Conoció: she met them that day.' } ] }
  },
  transfer: [
    { q: 'Leí el mensaje de Rosa y ___ la verdad.', o: ['supe', 'sabía'], a: 0, why: 'supe = en ese momento', whyEn: 'The message told you: you found out, so supe.' },
    { q: 'Cuando entré a la clase, no ___ a nadie. ¡Todos eran nuevos!', o: ['conocí', 'conocía'], a: 1, why: 'conocía = era así antes', whyEn: 'You walked in and everyone was already a stranger to you, so conocía.' } ],

  bulbs: {
    hostal: { draw: 'hostal', cap: 'El hostal (dibujo)', t: '¡Che! ¿De dónde sos?', es: ['En Argentina, muchas personas dicen “vos”.', 'Vos sos = tú eres.'],
      p: 'In Argentina, people use vos in place of tú. So Facu says sos, not eres, and vení, not ven. He would understand you perfectly if you used tú.', s: 'Real Academia Española, Diccionario panhispánico de dudas, “voseo.”' },
    tren: { draw: 'tren', cap: 'Un vagón sin puertas (dibujo)', t: 'El tren sin puertas', es: ['En un vagón hay cincuenta y cuatro camas.', 'La gente habla y bebe té.'],
      p: 'This kind of Russian sleeper car is one open space with up to 54 beds and no doors. The attendant can bring you tea in a glass that sits in a metal holder.', s: 'Russia Beyond, "Horrors and joys of third-class train travel in Russia"; Gateway to Russia, "What\'s a platzkart on Russian trains?"' },
    var: { img: 'b_estadio', cap: 'El estadio de Saransk, 2018', t: 'El primer Mundial con VAR', es: ['El árbitro mira el video.', 'En 2018, el VAR es nuevo en el Mundial.'],
      p: 'VAR means video assistant referee. The 2018 World Cup was the first one to use it. In this very game, the VAR gave Peru its penalty kick just before halftime.', s: 'Goal, "FIFA approves use of VAR for 2018 World Cup"; Sports Illustrated, match report (June 16, 2018).' }
  }
};
