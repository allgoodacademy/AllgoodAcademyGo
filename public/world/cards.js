// THE WORLD'S STORIES, ONE LINE EACH (AA-300). This is the only part of the world that Home loads up
// front: it draws the "People you'll meet" cards. The words and steps of each story are in stories.js,
// which loads when somebody opens the world.
//
//   on     true = the story can be opened. false = it is gone everywhere: no card, no "Meet" button on
//          its place, no line in the list, and its address opens the map. Nothing says it's coming.
//          Turning one on or off is this one word. (William turned Cuba on, 2026-12-29: all 12 are on.)
//   pic    the card's picture, s/<pic>-t.webp; pos is which part of it shows in the wide card.
//
// To add a story: a line here, its steps in stories.js, its pictures in s/, and `meet: '<id>'` on its
// place in stories.js. No code changes. tests/world.test.mjs checks the rest.
export const CARDS = [
    { id: 'bus', on: true, title: 'The man on the bus', place: 'Cambodia', pic: 'bus-smile', pos: '50% 30%' },
    { id: 'fiji', on: true, title: 'The man with the boat', place: 'Fiji', pic: 'fiji-bula', pos: '50% 35%' },
    { id: 'cuba', on: true, title: 'The lady by the Capitol', place: 'Cuba', pic: 'cuba-hola', pos: '50% 30%' },
    { id: 'paris', on: true, title: 'The bag that fell apart', place: 'Paris, France', pic: 'paris-lluvia', pos: '50% 70%' },
    { id: 'tren', on: true, title: 'Three students on the night train', place: 'Russia', pic: 'tren-risa', pos: '50% 50%' },
    { id: 'hielo', on: true, title: 'Four hours of daylight', place: 'Iceland', pic: 'hielo-coche', pos: '50% 80%' },
    { id: 'lago', on: true, title: 'The guy from the bus', place: 'Lugano, Switzerland', pic: 'lago-juntos', pos: '30% 40%' },
    { id: 'carnaval', on: true, title: 'Carnival in Barranquilla', place: 'Colombia', pic: 'carnaval-calle', pos: '50% 80%' },
    { id: 'salsa', on: true, title: 'What is red sauce?', place: 'Scotland', pic: 'escocia-rie', pos: '50% 30%' },
    { id: 'barco', on: true, title: 'Two countries, no passports', place: 'Slovakia', pic: 'danubio-ciudad', pos: '50% 40%' },
    { id: 'camp', on: true, title: 'The second try', place: 'Camp', pic: 'camp-burro', pos: '50% 40%' },
    { id: 'maestro', on: true, title: 'One good teacher', place: 'Costa Rica', pic: 'maestro-rie', pos: '50% 35%' },
];
export const cards = () => CARDS.filter((c) => c.on);
export const isOn = (id) => CARDS.some((c) => c.id === id && c.on);
// How many cards show on Home before "See all".
export const FIRST = 4;
