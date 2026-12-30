/* THE UNITS OF EACH ESPAÑOL COURSE, in order: their names and their pictures, once.
   Read by the course's own side menu (both units' app.js) and by the course's one tile on the dashboard (/dashboard/showcase.js).
   A unit is OPEN when its registry row is (public/data/modules-registry.json, `course: { level, unit }`): nothing here opens one.
     name   what the unit is called
     pic    its picture on the tile, until it opens and has a card of its own (espanol.json `art`)
     tab    its small picture in the side menu, where that isn't `pic` */
window.CURSOS = {
  1: [
    { name: '¡Hola!', pic: '/assets/espanol/cards/espanol-n1-u1.svg', tab: '<b style="background:var(--Y);color:var(--k)">¡!</b>' },
    { name: 'Números y fechas', pic: '/assets/espanol/cards/espanol-n1-u2.svg', tab: '<b style="background:#14181B;color:var(--Y)">17</b>' },
    { name: 'Colores y animales', pic: '/espanol/nivel-1/img/u3.jpg' },
    { name: 'Mi familia', pic: '/espanol/nivel-1/img/jolene.jpg' },
    { name: '¿Cómo es?', pic: '/espanol/nivel-1/img/sol.png', tab: '<b style="background:var(--N)"><img src="/espanol/nivel-1/img/sol.png" alt="" style="width:80%;height:auto"></b>' },
    { name: 'Mi casa', pic: '/espanol/nivel-1/img/u6.jpg' },
    { name: 'Mi día', pic: '/espanol/nivel-1/img/u7.jpg' },
    { name: 'La comida', pic: '/espanol/nivel-1/img/u8.jpg' },
    { name: 'Tiempo libre', pic: '/espanol/nivel-1/img/u9.jpg' },
    { name: 'En la ciudad', pic: '/espanol/nivel-1/img/u10.jpg' },
  ],
};
