/* La Habana V2 — the story, as data. Every line a student sees or hears lives here,
   so the kid-safe scan and the reading-budget check read one file.
   {frase|English} = a tap-to-see gloss. who: voz (William, narrating), kate, caridad, yoel. */
window.STORY = {
  title: 'La Habana',
  kicker: 'Historia 4 · La Habana, Cuba · 2016',
  skills: [{ id: 'es.grammar.ser-estar', name: 'Ser or estar',
    canDo: 'I can choose ser or estar to match what a sentence means.' }],
  chapters: [
    { id: 'c1', k: 'Capítulo 1', t: 'La llegada', bg: 'llegada', bulb: 'carros', beats: [
      { w: 'voz', es: 'Es julio de 2016.', en: "It's July 2016." },
      { w: 'voz', es: 'Estoy en La Habana, la capital de Cuba.', en: "I'm in Havana, the capital of Cuba." },
      { show: 'kate', x: 930, mood: 'smile' },
      { w: 'voz', es: 'Estoy aquí con mi amiga Kate.', en: "I'm here with my friend Kate." },
      { w: 'voz', es: 'Kate es de Inglaterra. Es muy {simpática|friendly}.', en: "Kate is from England. She's very friendly." },
      { w: 'kate', es: '¡Hola! Yo soy Kate.', en: "Hi! I'm Kate." },
      { w: 'voz', es: 'Y yo soy de Georgia, en Estados Unidos.', en: "And I'm from Georgia, in the United States." },
      { w: 'voz', es: 'Mira el carro. ¡Es muy {viejo|old}!', en: 'Look at the car. It is really old!' },
      { w: 'voz', es: 'Es azul y blanco.', en: "It's blue and white." },
      { w: 'kate', es: '¡Es {precioso|beautiful}!', en: "It's beautiful!" },
      { w: 'voz', es: 'En La Habana hay muchos carros viejos.', en: 'In Havana there are lots of old cars.' },
      { hide: 'kate' },
      { explore: { prompt: 'Toca tres cosas.', en: 'Tap three things.', need: 3, spots: [
        { x: 800, y: 545, r: 95, es: 'El carro es viejo.', en: 'The car is old.', v: 'es' },
        { x: 470, y: 400, r: 70, es: 'La calle está {tranquila|quiet}.', en: 'The street is quiet (right now).', v: 'está' },
        { x: 800, y: 250, r: 60, es: 'La casa es {rosada|pink}.', en: 'The house is pink.', v: 'es' } ] } },
      { w: 'voz', es: 'Ahora vamos a la casa.', en: "Now we're going to the house." } ] },

    { id: 'c2', k: 'Capítulo 2', t: 'La casa', bg: 'calle', bulb: 'casa', beats: [
      { w: 'voz', es: 'Esta es la calle de la casa.', en: 'This is the street where the house is.' },
      { w: 'voz', es: 'La casa está aquí, {al lado del|next to the} carro verde.', en: 'The house is here, next to the green car.' },
      { bg: 'patio' },
      { w: 'voz', es: 'Es una {casa particular|a family home that rents rooms}.', en: "It's a casa particular." },
      { w: 'voz', es: 'En el centro de la casa hay un patio.', en: "In the middle of the house there's a courtyard." },
      { w: 'voz', es: 'Hoy está {lloviendo|raining}. El patio está {mojado|wet}.', en: "Today it's raining. The courtyard is wet." },
      { show: 'caridad', x: 360, mood: 'smile' },
      { w: 'voz', es: 'La señora de la casa se llama Caridad.', en: "The lady who runs the house is named Caridad." },
      { w: 'caridad', es: '¡Bienvenidos! {Están en su casa|Make yourselves at home}.', en: 'Welcome! Make yourselves at home.' },
      { show: 'kate', x: 930, mood: 'smile' },
      { w: 'caridad', es: '¿De dónde son ustedes?', en: 'Where are you from?' },
      { w: 'kate', es: 'Yo soy de Inglaterra.', en: "I'm from England." },
      { w: 'voz', es: 'Y yo soy de Georgia.', en: "And I'm from Georgia." },
      { w: 'caridad', es: '¡Qué {lejos|far away}!', en: 'So far away!' },
      { hide: 'kate' }, { hide: 'caridad' },
      { explore: { prompt: 'Mira la casa. Toca dos cosas.', en: 'Look at the house. Tap two things.', need: 2, spots: [
        { x: 640, y: 560, r: 110, es: 'El patio está mojado.', en: 'The courtyard is wet (right now).', v: 'está' },
        { x: 250, y: 300, r: 95, es: 'La casa es vieja y muy bonita.', en: 'The house is old and very pretty.', v: 'es' } ] } } ] },

    { id: 'c3', k: 'Capítulo 3', t: 'La cena', bg: 'cena', beats: [
      { w: 'voz', es: 'Es de noche. Caridad {cocina|cooks} para nosotros.', en: "It's night. Caridad cooks for us." },
      { show: 'caridad', x: 330, mood: 'smile' },
      { w: 'caridad', es: 'Hay {frijoles negros|black beans}, arroz y carne.', en: "There are black beans, rice and meat." },
      { w: 'voz', es: '¡{Huele|It smells} muy bien!', en: 'It smells so good!' },
      { show: 'kate', x: 960, mood: 'smile' },
      { w: 'kate', es: '¡Tengo mucha hambre!', en: "I'm so hungry!" },
      { w: 'caridad', es: '¡Ya está! ¿Dónde está Kate?', en: "It's done! Where's Kate?" },
      { hide: 'kate' },
      { w: 'voz', es: 'Kate está en el patio. Tengo que {llamarla|call her}.', en: "Kate is in the courtyard. I have to call her." },
      { puerta: 'p2' },
      { show: 'kate', x: 960, mood: 'smile' },
      { w: 'voz', es: '{Pruebo|I taste} la comida. ¡Me encanta!', en: 'I taste the food. I love it!' },
      { w: 'voz', es: 'Comemos y hablamos mucho.', en: 'We eat and talk a lot.' },
      { hide: 'kate' }, { hide: 'caridad' } ] },

    { id: 'c4', k: 'Capítulo 4', t: 'El wifi', bg: 'calle', bulb: 'wifi', beats: [
      { w: 'voz', es: 'Ya es de mañana.', en: "Now it's morning." },
      { show: 'yoel', x: 360, mood: 'smile' },
      { w: 'voz', es: 'Este es Yoel. Es el {sobrino|nephew} de Caridad. Tiene quince años.', en: "This is Yoel. He's Caridad's nephew. He's fifteen." },
      { w: 'yoel', es: '¡Buenos días! Tengo un mango para ti.', en: 'Good morning! I have a mango for you.' },
      { w: 'voz', es: '¡Gracias! {Pruebo|I taste} el mango…', en: 'Thanks! I taste the mango…' },
      { w: 'voz', es: '¡Ay! No está {dulce|sweet}.', en: "Oh! It isn't sweet." },
      { puerta: 'p1' },
      { w: 'voz', es: '¡Mmm! Este mango está muy {dulce|sweet}.', en: 'Mmm! This mango is very sweet.' },
      { w: 'yoel', es: '¡Vamos al Parque Central! Allí hay wifi.', en: "Let's go to Parque Central! There's wifi there." },
      { w: 'voz', es: 'En 2016, casi no hay wifi en las casas de Cuba.', en: 'In 2016, almost no homes in Cuba have wifi.' },
      { w: 'voz', es: 'Hay wifi en {algunos|some} parques.', en: 'There is wifi in some parks.' },
      { show: 'kate', x: 930, mood: 'smile', bag: 1 },
      { w: 'kate', es: '¡Yo voy también!', en: "I'm coming too!" },
      { hide: 'kate' }, { hide: 'yoel' },
      { bg: 'parque' },
      { w: 'voz', es: 'Estamos en el Parque Central, en el centro de La Habana.', en: "We're in Parque Central, in the middle of Havana." },
      { w: 'voz', es: 'Es como una plaza: hay árboles, hoteles y muchos carros viejos.', en: "It's like a plaza: there are trees, hotels and lots of old cars." },
      { show: 'yoel', x: 1000, mood: 'smile', phone: 1 },
      { w: 'voz', es: 'Compramos una {tarjeta|card} para el wifi.', en: 'We buy a card for the wifi.' },
      { w: 'yoel', es: 'La tarjeta es para una hora.', en: 'The card is for one hour.' },
      { w: 'yoel', es: 'Quiero hablar con mi {primo|cousin}. Está en España.', en: 'I want to talk to my cousin. He is in Spain.' },
      { w: 'voz', es: 'Pero tengo una pregunta para Yoel.', en: 'But I have a question for Yoel.' },
      { puerta: 'p3' },
      { hide: 'yoel' },
      { explore: { prompt: 'Toca dos cosas.', en: 'Tap two things.', need: 2, spots: [
        { x: 330, y: 420, r: 95, es: 'Los carros están al lado del parque.', en: 'The cars are next to the park.', v: 'está' },
        { x: 210, y: 220, r: 85, es: 'El árbol es muy grande.', en: 'The tree is very big.', v: 'es' } ] } } ] },

    { id: 'c5', k: 'Capítulo 5', t: 'El Malecón', bg: 'atardecer', bulb: 'malecon', beats: [
      { w: 'voz', es: 'Por la tarde, vamos al Malecón.', en: 'In the late afternoon, we go to the Malecón.' },
      { w: 'voz', es: 'El Malecón es un {muro|wall} muy largo, al lado del {mar|sea}.', en: 'The Malecón is a very long wall, next to the sea.' },
      { w: 'voz', es: '¡Mira el cielo! Ahora está rosado y {anaranjado|orange}.', en: 'Look at the sky! Right now it is pink and orange.' },
      { bg: 'noche' },
      { w: 'voz', es: 'Ahora es de noche.', en: "Now it's night." },
      { w: 'voz', es: 'Hay muchas personas en el Malecón.', en: 'There are lots of people on the Malecón.' },
      { w: 'voz', es: 'Hablan, cantan, pescan y {bailan|dance}.', en: 'They talk, sing, fish and dance.' },
      { show: 'yoel', x: 360, mood: 'flat', phone: 1 },
      { w: 'voz', es: 'Yoel mira el teléfono. No habla. No baila.', en: "Yoel looks at his phone. He doesn't talk. He doesn't dance." },
      { w: 'voz', es: 'Aquí no hay wifi.', en: "There's no wifi here." },
      { show: 'kate', x: 930, mood: 'smile' },
      { w: 'kate', es: '¿{Qué le pasa|What is wrong with} a Yoel?', en: "What's wrong with Yoel?" },
      { puerta: 'p4' },
      { mood: { yoel: 'laugh', kate: 'laugh' } },
      { w: 'yoel', es: 'Bueno… ¡vamos a bailar!', en: "Okay… let's dance!" },
      { w: 'voz', es: 'Bailamos en el Malecón. ¡Qué noche!', en: 'We dance on the Malecón. What a night!' },
      { hide: 'kate' }, { hide: 'yoel' } ] },

    { id: 'c6', k: 'Capítulo 6', t: 'Adiós', bg: 'puerto', beats: [
      { w: 'voz', es: 'Es el {último|last} día.', en: "It's the last day." },
      { w: 'voz', es: 'Desde aquí, La Habana {se ve|looks} muy bonita.', en: 'From up here, Havana looks very pretty.' },
      { show: 'kate', x: 930, mood: 'sad' },
      { w: 'kate', es: 'Estoy triste.', en: "I'm sad." },
      { w: 'voz', es: 'Yo también estoy triste… pero estoy feliz.', en: "I'm sad too… but I'm happy." },
      { w: 'voz', es: '¡La Habana es increíble!', en: 'Havana is amazing!' },
      { hide: 'kate' },
      { check: 'B' },
      { transfer: 1 },
      { wrap: 1 } ] }
  ],

  /* The four live stops. The student says something as William; the photo shows what they said. */
  puertas: {
    p2: { q: '¿Qué le digo a Kate?', hint: 'You want to tell Kate that dinner is ready.',
      opts: [
        { id: 'A', es: '¡Kate, la cena está lista!', pic: 'cena_lista', ok: 1, cap: 'está lista', mean: 'Dinner is ready (right now).' },
        { id: 'B', es: '¡Kate, la cena es lista!', pic: 'cena_es_lista', ok: 0, cap: 'es lista', mean: 'Dinner is smart!' } ],
      ok: [ { w: 'kate', es: '¡Voy! Tengo mucha hambre.', en: "Coming! I'm so hungry." } ],
      no: [ { w: 'kate', es: '¿La cena es lista? ¿Sabe matemáticas? ¡Ja, ja!', en: 'Dinner is smart? Does it know math? Ha ha!', mood: { caridad: 'laugh' } },
            { w: 'caridad', es: '¡Ja, ja! La cena está lista, mi niño.', en: 'Ha ha! Dinner is ready, dear.' } ],
      lens: { es: '¿Cómo es?', esta: '¿Cómo está ahora?', note: 'está lista = todo está preparado · es lista = es inteligente', noteEn: 'está lista = it is ready · es lista = it is smart' } },
    p1: { q: '¿Qué le digo a Yoel?', hint: 'You want to say the mango is not ripe yet.',
      opts: [
        { id: 'A', es: 'El mango está verde.', pic: 'mango_esta', ok: 1, cap: 'está verde', mean: 'It is not ripe yet.' },
        { id: 'B', es: 'El mango es verde.', pic: 'mango_es', ok: 0, cap: 'es verde', mean: 'Its color is green.' } ],
      ok: [ { w: 'yoel', es: '¡Ay, perdón! Toma, este está dulce.', en: 'Oh, sorry! Here, this one is sweet.' } ],
      no: [ { w: 'yoel', es: 'Sí, es verde. ¡Es un color muy bonito!', en: "Yes, it's green. It's a very pretty color!", mood: { yoel: 'laugh' } },
            { w: 'yoel', es: 'Ah… ¡está verde! Perdón. Toma, este está dulce.', en: "Oh… it's not ripe! Sorry. Here, this one is sweet." } ],
      lens: { es: '¿De qué color es?', esta: '¿Cómo está ahora?', note: 'está verde = todavía no está dulce · es verde = el color', noteEn: 'está verde = not ripe yet · es verde = the color' } },
    p3: { q: '¿Qué le pregunto a Yoel?', hint: 'You want to ask where the wifi is.',
      opts: [
        { id: 'A', es: '¿Dónde está el wifi?', pic: 'wifi', ok: 1, cap: 'está', mean: 'Where it is: está.' },
        { id: 'B', es: '¿Dónde es el wifi?', pic: 'wifi', ok: 0, cap: 'es', mean: 'Yoel understands, but for where a thing is, we say está.' } ],
      ok: [ { w: 'yoel', es: '¡Está aquí, en el parque! Mira el teléfono.', en: "It's right here, in the park! Look at the phone." } ],
      no: [ { w: 'yoel', es: '¿Dónde es? Ah… ¿dónde está? Está aquí, en el parque.', en: 'Where is it? Oh… where is it? It is right here, in the park.' } ],
      lens: { where: 1, note: '¿Dónde está? La casa está aquí. El wifi está en el parque.', noteEn: 'Where a thing is: está.' } },
    p4: { q: '¿Qué le digo a Kate?', hint: 'You want to say Yoel is bored right now.',
      opts: [
        { id: 'A', es: 'Yoel está aburrido.', pic: 'aburrido_esta', ok: 1, cap: 'está aburrido', mean: 'He is bored (right now).' },
        { id: 'B', es: 'Yoel es aburrido.', pic: 'aburrido_es', ok: 0, cap: 'es aburrido', mean: 'He is a boring person.' } ],
      ok: [ { w: 'kate', es: '¡Pobre Yoel!', en: 'Poor Yoel!' },
            { w: 'yoel', es: 'Sí… estoy aburrido.', en: "Yeah… I'm bored." } ],
      no: [ { w: 'yoel', es: '¿¡Yo soy aburrido!? ¡No! Estoy aburrido… ¡porque no hay wifi!', en: "I'm a boring person!? No! I'm bored… because there's no wifi!", mood: { yoel: 'surprised' } } ],
      lens: { es: '¿Cómo es?', esta: '¿Cómo está ahora?', note: 'está aburrido = ahora, en este momento · es aburrido = su personalidad', noteEn: 'está aburrido = bored right now · es aburrido = a boring person' } }
  },

  /* Embarque (before) and Aduana (after): the same four meaning pairs, the other verb. Same slots as v1. */
  checks: {
    A: { label: 'Pasaporte · Embarque (boarding)', introEs: 'Lee la frase. Toca la imagen correcta.', intro: 'Before the trip: read the sentence and tap the picture that matches. Not graded; you can compare at the end.', items: [
      { q: 'Kate está lista.', o: ['lista_esta', 'lista_es'] },
      { q: 'La cena está lista.', o: ['cena_lista', 'senora_lista'] },
      { q: 'El perro es malo.', o: ['malo_es', 'malo_esta'] },
      { q: 'El chico está aburrido.', o: ['aburrido_esta', 'aburrido_es'] } ] },
    B: { label: 'Pasaporte · Aduana (customs)', introEs: 'Lee la frase. Toca la imagen correcta.', intro: 'Going home. On your own: read the sentence and tap the picture that matches.', items: [
      { q: 'Kate es lista.', o: ['lista_es', 'lista_esta'], why: 'es lista = es inteligente', whyEn: 'She is smart.' },
      { q: 'La señora es lista.', o: ['senora_lista', 'cena_lista'], why: 'es lista = es inteligente', whyEn: 'She is smart.' },
      { q: 'El perro está malo.', o: ['malo_esta', 'malo_es'], why: 'está malo = está enfermo ahora', whyEn: 'He is sick right now.' },
      { q: 'El chico es aburrido.', o: ['aburrido_es', 'aburrido_esta'], why: 'es aburrido = su personalidad', whyEn: 'He is a boring person.' } ] }
  },
  transfer: [
    { q: 'La casa de Caridad ___ bonita.', o: ['es', 'está'], a: 0, why: '¿Cómo es la casa? Es bonita.', whyEn: 'What the house is like: es.' },
    { q: 'Hoy el patio ___ mojado.', o: ['es', 'está'], a: 1, why: '¿Cómo está hoy? Está mojado.', whyEn: 'How it is right now: está.' } ],

  bulbs: {
    carros: { img: 'b_carros', cap: 'El Parque Central, La Habana, 2016', t: 'Los carros viejos', es: ['En La Habana hay muchos carros de 1940 y 1950.', 'Muchos son taxis. Se llaman almendrones.'],
      p: 'Havana is full of American cars from the 1940s and 1950s. Many still work as shared taxis on set routes. People call them almendrones.', s: 'Lonely Planet, "A guide to Cuba\'s classic cars" (2022).' },
    casa: { img: 'b_calle', cap: 'Una calle de La Habana, 2016', t: 'La casa particular', es: ['Es la casa de una familia.', 'La familia alquila cuartos a los turistas.'],
      p: 'A casa particular is a family home with a license to rent rooms to visitors, a bit like a bed and breakfast. Cuba has allowed it since 1997.', s: 'PBS NewsHour, "In Cuba, American tourists increase demand for hotels".' },
    wifi: { img: 'b_parque', cap: 'El Gran Teatro, al lado del Parque Central, 2016', t: 'El wifi en el parque', es: ['En 2016, el wifi está en lugares públicos.', 'Una hora cuesta dos dólares. ¡Es mucho dinero!'],
      p: 'In 2015 Cuba set up dozens of public wifi spots. In 2016 almost no homes had internet. People bought a card, about $2 for one hour. That was a lot: the average state salary was about $20 a month. Many people used it to talk to family in other countries.', s: 'NPR, "Internet Access Expands In Cuba, For Those Who Can Afford It" (Oct 2015); Freedom House, "Freedom on the Net 2016: Cuba".' },
    malecon: { img: 'b_malecon', cap: 'El Malecón, La Habana, 2016', t: 'El Malecón', es: ['Es un muro de ocho kilómetros, al lado del mar.', 'Por la noche, miles de personas hablan y cantan aquí.'],
      p: 'The Malecón is a seawall about 8 km long. People treat it like a big outdoor living room: they meet friends, play music and fish.', s: 'The Tico Times, "Havana\'s hottest spot is a crowded ramp to WiFi bliss" (Aug 2015); Remezcla, "The Cuban Government Is Turning Havana\'s Malecón Into a Massive Wifi Hotspot" (Sept 2016), for the length.' }
  }
};
