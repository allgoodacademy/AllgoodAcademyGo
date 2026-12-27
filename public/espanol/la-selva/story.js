/* La selva V2: the story, as data. Every line a student sees or hears lives here, so the kid-safe scan and the
   reading-budget check read one file. {frase|English} = a dotted word (picture first, English on a second tap).
   *la* = the part that says one or more than one, picked out while exploring. who: voz (William), marisol, luis. */
window.STORY = {
  title: 'La selva',
  kicker: 'Historia 3 · Un bosque nuboso, Costa Rica · 2015',
  skills: [{ id: 'es.plural.article', name: 'One or more than one',
    canDo: 'I can tell one from more than one by the article and the ending (el buey, los bueyes).' }],
  chapters: [
    { id: 'c1', k: 'Capítulo 1', t: 'La niebla', bg: 'bosque', bulb: 'niebla', beats: [
      { w: 'voz', es: 'Es mayo de 2015.', en: "It's May 2015." },
      { w: 'voz', es: 'Estudio español en Heredia, Costa Rica.', en: "I'm studying Spanish in Heredia, Costa Rica." },
      { w: 'voz', es: 'Hoy visito un {bosque nuboso|cloud forest}.', en: "Today I'm visiting a cloud forest." },
      { w: 'voz', es: 'Está en la {montaña|mountain}.', en: "It's in the mountains." },
      { explore: { prompt: 'Toca tres cosas.', en: 'Tap three things.', need: 3, spots: [
        { x: 905, y: 215, r: 90, es: '*El* árbol es muy alto.', en: 'The tree is very tall.', v: 'uno' },
        { x: 330, y: 445, r: 80, es: '*La* casa es pequeña.', en: 'The house is small.', v: 'uno' },
        { x: 600, y: 600, r: 80, es: '*Las* plant*as* son verdes.', en: 'The plants are green.', v: 'mas' } ] } },
      { show: 'marisol', x: 930, mood: 'smile' },
      { w: 'voz', es: 'Ella es Marisol. Es la {guía|guide}.', en: 'This is Marisol. She is the guide.' },
      { w: 'marisol', es: '¡Hola! ¡{Pura vida|a Costa Rican hello: life is good}!', en: 'Hi! Pura vida!' },
      { w: 'marisol', es: 'Aquí hay muchos animales.', en: 'There are lots of animals here.' },
      { fog: 1 },
      { w: 'voz', es: '¡Ay, la {niebla|fog}! No veo nada.', en: "Oh no, the fog! I can't see anything." },
      { w: 'marisol', es: 'Habla con la niebla. Dile: «Quiero ver…».', en: 'Talk to the fog. Tell it: "I want to see…"' },
      { w: 'voz', es: '¿Hablar con la niebla?', en: 'Talk to the fog?', mood: { marisol: 'laugh' } },
      { hide: 'marisol' } ] },

    { id: 'c2', k: 'Capítulo 2', t: 'En la roca', bg: 'jardin', bulb: 'ranas', beats: [
      { w: 'voz', es: 'Caminamos. Hay flores rojas.', en: 'We walk. There are red flowers.' },
      { show: 'marisol', x: 1050, mood: 'surprised' },
      { w: 'marisol', es: '¡Shhh! {Escucha|Listen}.', en: 'Shhh! Listen.' },
      { fog: 1 },
      { w: 'voz', es: '¿Qué es? No veo nada.', en: "What is it? I can't see anything." },
      { w: 'marisol', es: 'Hay dos {ranas|frogs} en una {roca|rock}.', en: 'There are two frogs on a rock.', mood: { marisol: 'smile' } },
      { puerta: 'p1' },
      { w: 'voz', es: '¡Son muy pequeñas!', en: "They're so small!" },
      { w: 'marisol', es: 'Mira, pero {no toques|do not touch}.', en: "Look, but don't touch." },
      { hide: 'marisol' },
      { explore: { prompt: 'Mira bien. Toca dos cosas.', en: 'Look closely. Tap two things.', need: 2, spots: [
        { x: 375, y: 280, r: 130, es: '*La* rana es verde y negra.', en: 'The frog is green and black.', v: 'uno' },
        { x: 885, y: 310, r: 130, es: '*La* rana es roja y azul.', en: 'The frog is red and blue.', v: 'uno' } ] } } ] },

    { id: 'c3', k: 'Capítulo 3', t: 'En la puerta', bg: 'hojas', bulb: null, beats: [
      { show: 'marisol', x: 930, mood: 'smile' },
      { w: 'marisol', es: 'Aquí hay muchas {mariposas|butterflies}.', en: 'There are lots of butterflies here.' },
      { w: 'voz', es: '¡Quiero {sacar una foto|take a photo}!', en: 'I want to take a photo!' },
      { fog: 1 },
      { w: 'voz', es: '¡Ay! ¡La niebla, {otra vez|again}!', en: 'Oh! The fog, again!' },
      { w: 'marisol', es: 'Hay una mariposa en la puerta. Solo una.', en: "There's one butterfly on the door. Just one." },
      { puerta: 'p2' },
      { w: 'voz', es: '¡Tiene un {ojo|eye} muy grande!', en: 'It has a really big eye!' },
      { w: 'marisol', es: '¡No es un ojo! Es parte del {ala|wing}.', en: "It's not an eye! It's part of the wing.", mood: { marisol: 'laugh' } },
      { hide: 'marisol' },
      { explore: { prompt: 'Toca dos cosas.', en: 'Tap two things.', need: 2, spots: [
        { x: 250, y: 330, r: 95, es: '*La* puerta es roja.', en: 'The door is red.', v: 'uno' },
        { x: 700, y: 250, r: 120, es: '*Los* color*es* son gris y café.', en: 'The colors are gray and brown.', v: 'mas' } ] } },
      { w: 'voz', es: 'Saco una foto. ¡Perfecta!', en: 'I take a photo. Perfect!' } ] },

    { id: 'c4', k: 'Capítulo 4', t: 'La hora de comer', bg: 'verde', bulb: 'tucan', beats: [
      { show: 'luis', x: 360, mood: 'smile' },
      { w: 'voz', es: 'Este es don Luis. {Cuida|He takes care of} los animales.', en: 'This is don Luis. He takes care of the animals.' },
      { w: 'luis', es: '¡Buenas! Es la hora de comer.', en: "Hello! It's time to eat." },
      { w: 'voz', es: '¡Cuánta fruta! ¿Es para mí?', en: 'So much fruit! Is it for me?' },
      { w: 'luis', es: '¡No, no! Es para mi {tucán|toucan}. Solo tengo uno.', en: "No, no! It's for my toucan. I only have one.", mood: { luis: 'laugh' } },
      { fog: 1 },
      { w: 'voz', es: '¡Y ahora, la niebla!', en: 'And now, the fog!' },
      { puerta: 'p3' },
      { w: 'voz', es: '¡Tiene un {pico|beak} amarillo!', en: 'It has a yellow beak!' },
      { w: 'luis', es: 'Sí. Es grande, pero no es {pesado|heavy}.', en: "Yes. It's big, but it isn't heavy." },
      { w: 'luis', es: 'Ahora… {levanta el brazo|raise your arm}.', en: 'Now… raise your arm.' },
      { w: 'voz', es: '¡El tucán está en mi brazo! ¡Qué increíble!', en: 'The toucan is on my arm! Amazing!', mood: { luis: 'laugh' } },
      { hide: 'luis' } ] },

    { id: 'c5', k: 'Capítulo 5', t: 'La carreta', bg: 'hojas', bulb: 'carreta', beats: [
      { show: 'marisol', x: 520, mood: 'smile' },
      { w: 'marisol', es: '¡Escucha! Es una {carreta|oxcart}.', en: "Listen! It's an oxcart." },
      { w: 'marisol', es: 'Cada carreta tiene su {canción|song}.', en: 'Every oxcart has its own song.' },
      { fog: 1 },
      { w: 'voz', es: 'Yo escucho la carreta, pero no la veo.', en: "I hear the oxcart, but I don't see it." },
      { w: 'marisol', es: 'Hay dos {bueyes|oxen}. ¡Son muy {fuertes|strong}!', en: 'There are two oxen. They are very strong!' },
      { puerta: 'p4' },
      { w: 'voz', es: '¡Son enormes!', en: "They're enormous!" },
      { hide: 'marisol' },
      { explore: { prompt: 'Toca dos cosas.', en: 'Tap two things.', need: 2, spots: [
        { x: 775, y: 395, r: 90, es: '*La* carreta es roja.', en: 'The oxcart is red.', v: 'uno' },
        { x: 330, y: 400, r: 120, es: '*Los* buey*es* son blancos.', en: 'The oxen are white.', v: 'mas' } ] } } ] },

    { id: 'c6', k: 'Capítulo 6', t: 'El agua', bg: 'laguna', bulb: null, beats: [
      { w: 'voz', es: '{Bajamos|We go down} al agua.', en: 'We go down to the water.' },
      { show: 'marisol', x: 930, mood: 'smile' },
      { w: 'marisol', es: 'En este parque hay cinco {cataratas|waterfalls}.', en: 'There are five waterfalls in this park.' },
      { hide: 'marisol' },
      { bg: 'catarata' },
      { w: 'voz', es: '¡Mira! ¡Qué grande!', en: "Look! It's so big!" },
      { w: 'voz', es: 'Tengo agua en los {zapatos|shoes}… ¡y estoy feliz!', en: "There's water in my shoes… and I'm happy!" },
      { show: 'marisol', x: 930, mood: 'laugh' },
      { w: 'marisol', es: '¡Pura vida!', en: 'Pura vida!' },
      { hide: 'marisol' },
      { check: 'B' },
      { transfer: 1 },
      { wrap: 1 } ] }
  ],

  /* The four live stops. The student tells the fog what to show; the fog lifts on exactly what they said.
     opts are always [one, more than one]; `ok` says which one William wants. */
  puertas: {
    p1: { q: '¿Qué le digo a la niebla?', hint: 'You want to see both frogs.', want: 'w_ranas', ok: 1,
      opts: [
        { id: 'uno', es: 'Quiero ver la rana.', cap: 'la rana', pic: 'rana', mean: 'I want to see the frog (one).' },
        { id: 'mas', es: 'Quiero ver las ranas.', cap: 'las ranas', pic: 'ranas', mean: 'I want to see the frogs (more than one).' } ],
      yes: [ { w: 'marisol', es: '¡Ahí están las ranas! Una, dos.', en: 'There are the frogs! One, two.' } ],
      no: [ { w: 'marisol', es: '¿La rana? Esa es una. ¿Y la otra?', en: "The frog? That's one. And the other one?", mood: { marisol: 'surprised' } },
            { w: 'voz', es: '¡Perdón, niebla! Las ranas.', en: 'Sorry, fog! The frogs.', mood: { marisol: 'laugh' } } ],
      note: 'la rana = una · las ranas = más de una', noteEn: 'la, no -s: one · las and -s: more than one' },
    p2: { q: '¿Qué le digo a la niebla?', hint: 'You want to see the one butterfly on the door.', want: 'w_mariposa', ok: 0,
      opts: [
        { id: 'uno', es: 'Quiero ver la mariposa.', cap: 'la mariposa', pic: 'mariposa', mean: 'I want to see the butterfly (one).' },
        { id: 'mas', es: 'Quiero ver las mariposas.', cap: 'las mariposas', pic: 'mariposas', mean: 'I want to see the butterflies (more than one).' } ],
      yes: [ { w: 'marisol', es: '¡Ahí está! Es una mariposa {búho|owl}.', en: "There it is! It's an owl butterfly." } ],
      no: [ { w: 'marisol', es: '¿Las mariposas? ¡Cuántas mariposas!', en: 'The butterflies? So many butterflies!', mood: { marisol: 'surprised' } },
            { w: 'voz', es: '¡No, no! La mariposa. ¡Solo una!', en: 'No, no! The butterfly. Just one!', mood: { marisol: 'laugh' } } ],
      note: 'la mariposa = una · las mariposas = más de una', noteEn: 'la, no -s: one · las and -s: more than one' },
    p3: { q: '¿Qué le digo a la niebla?', hint: "You want to see don Luis's one toucan.", want: 'w_tucan', ok: 0,
      opts: [
        { id: 'uno', es: 'Quiero ver el tucán.', cap: 'el tucán', pic: 'tucan', mean: 'I want to see the toucan (one).' },
        { id: 'mas', es: 'Quiero ver los tucanes.', cap: 'los tucanes', pic: 'tucanes', mean: 'I want to see the toucans (more than one).' } ],
      yes: [ { w: 'luis', es: '¡Aquí está! El tucán tiene hambre.', en: 'Here it is! The toucan is hungry.' } ],
      no: [ { w: 'luis', es: '¿Los tucanes? ¡Yo solo tengo uno! ¡Y no hay más fruta!', en: "The toucans? I only have one! And there's no more fruit!", mood: { luis: 'surprised' } },
            { w: 'voz', es: '¡Perdón! El tucán. ¡Solo uno!', en: 'Sorry! The toucan. Just one!', mood: { luis: 'laugh' } } ],
      note: 'el tucán = uno · los tucanes = más de uno', noteEn: 'el: one · los and -es: more than one' },
    p4: { q: '¿Qué le digo a la niebla?', hint: 'You want to see both oxen.', want: 'w_bueyes', ok: 1,
      opts: [
        { id: 'uno', es: 'Quiero ver el buey.', cap: 'el buey', pic: 'buey', mean: 'I want to see the ox (one).' },
        { id: 'mas', es: 'Quiero ver los bueyes.', cap: 'los bueyes', pic: 'bueyes', mean: 'I want to see the oxen (more than one).' } ],
      yes: [ { w: 'marisol', es: '¡Ahí están! Los bueyes trabajan {juntos|together}.', en: 'There they are! The oxen work together.' } ],
      no: [ { w: 'marisol', es: '¿El buey? ¿Solo uno? ¡El otro está triste!', en: 'The ox? Just one? The other one is sad!', mood: { marisol: 'surprised' } },
            { w: 'voz', es: '¡Perdón, amigo! Los bueyes.', en: 'Sorry, friend! The oxen.', mood: { marisol: 'laugh' } } ],
      note: 'el buey = uno · los bueyes = más de uno', noteEn: 'el: one · los and -es: more than one' }
  },

  /* Embarque (before) and Aduana (after): the same four animals and plants, the other number. */
  checks: {
    A: { label: 'Pasaporte · Embarque (boarding)', introEs: 'Lee la frase. Toca la imagen correcta.', intro: 'Before the trip: read the sentence and tap the picture that matches. Not graded; you can compare at the end.', items: [
      { q: 'Veo las iguanas.', o: ['iguana_mas', 'iguana_uno'] },
      { q: 'Veo el loro.', o: ['loro_uno', 'loro_mas'] },
      { q: 'Veo la flor.', o: ['flor_uno', 'flor_mas'] },
      { q: 'Veo los perezosos.', o: ['perezoso_mas', 'perezoso_uno'] } ] },
    B: { label: 'Pasaporte · Aduana (customs)', introEs: 'Lee la frase. Toca la imagen correcta.', intro: 'Going home. On your own: read the sentence and tap the picture that matches.', items: [
      { q: 'Veo la iguana.', o: ['iguana_uno', 'iguana_mas'], why: 'la iguana = una', whyEn: 'La, and no -s at the end: one.' },
      { q: 'Veo los loros.', o: ['loro_mas', 'loro_uno'], why: 'los loros = más de uno', whyEn: 'Los, and -s at the end: more than one.' },
      { q: 'Veo las flores.', o: ['flor_mas', 'flor_uno'], why: 'las flores = más de una', whyEn: 'Las, and -es at the end: more than one.' },
      { q: 'Veo el perezoso.', o: ['perezoso_uno', 'perezoso_mas'], why: 'el perezoso = uno', whyEn: 'El, and no -s at the end: one.' } ] }
  },
  transfer: [
    { q: 'En el árbol veo ___ tucanes.', o: ['el', 'los'], a: 1, why: 'los tucanes = más de uno', whyEn: 'Tucanes ends in -es: more than one, so los.' },
    { q: '___ rana es roja y azul.', o: ['La', 'Las'], a: 0, why: 'la rana = una', whyEn: 'Rana has no -s: one, so la.' } ],

  bulbs: {
    niebla: { img: 'b_niebla', cap: 'El bosque nuboso, Costa Rica, 2015', t: 'El bosque nuboso', es: ['Las nubes están en los árboles.', 'Las plantas toman agua de la niebla.'],
      p: 'A cloud forest sits so high on a mountain that low clouds drift through the trees. Small plants that grow on the branches soak up water from the fog, then drip it down to the forest floor.', s: 'Pulitzer Center, "Climate Change Is Drying Out Canopy Plants" (Amy McDermott, Aug 2024).' },
    ranas: { img: 'b_rana', cap: 'Una rana roja y azul, 2015', t: 'Las ranas de colores', es: ['Los colores dicen: ¡no me comas!', 'Son ranas muy pequeñas.'],
      p: "Poison frogs are tiny, about 0.75 to 1.5 inches long. In the wild, their bright colors warn other animals that their skin is toxic. Scientists think the poison comes from the insects they eat, so frogs cared for by people on a different diet aren't poisonous.", s: "Smithsonian's National Zoo, Poison frogs." },
    tucan: { img: 'b_tucan', cap: 'El tucán y su fruta, Costa Rica, 2015', t: 'El pico del tucán', es: ['El pico es grande, pero no es pesado.', 'El tucán come mucha fruta.'],
      p: "A toucan's bill can be nearly as long as the rest of its body, but it's light: mostly hollow, with thin bony fibers inside. It's covered in keratin, the same thing your fingernails are made of. A light bill lets a toucan sit on a thin branch and reach for fruit.", s: 'San Diego Zoo Wildlife Alliance, Toucan.' },
    carreta: { img: 'b_bueyes', cap: 'Los bueyes y la carreta, Costa Rica, 2015', t: 'La carreta', es: ['En el año 1850, las carretas llevan café al mar.', 'Cada carreta tiene su canción.'],
      p: 'In the 1800s, oxcarts carried coffee over the mountains to the Pacific coast. The trip took 10 to 15 days. A metal ring hits the wheel as it turns, so each cart makes its own "song." UNESCO lists the tradition as part of the world\'s cultural heritage.', s: 'UNESCO, "Oxherding and oxcart traditions in Costa Rica."' }
  }
};
