// THE TEACHING GUIDES, one row per lesson (AA-261, OA2), in the order the hub shows them. The guides
// themselves (price, link, file) are GUIDES in /mission-control/plan-config.js; a row only names them.
// tests/for-teachers.test.mjs fails when a guide with somewhere to get it is on no row, or on two.
//
//   item      the lesson's id in modules-registry.json (a Lab Pack: its Challenge); its thumb is `img`
//   pack      a Lab Pack's id, so every lab in it finds this row
//   g         the filter: life | sci | es
//   guide     the row's main button
//   more      what else goes with the lesson: { guide } (a sub plan or escape room), or { label, href }
//   playbook  true when /for-teachers/<item>/ exists (content/playbooks/)
const art = (f) => `/assets/thumbs/${f}.svg`;
const key = (href) => ({ label: 'Challenge answer key', href });
export const FILTERS = [['all', 'All'], ['life', 'Digital and life skills'], ['sci', 'Science'], ['es', 'Spanish']];
export const ROWS = [
    { item: 'talking-through-conflict', img: art('talking-through-conflict-v1'), name: 'Talking Through Conflict', topic: 'Conflict resolution', g: 'life', what: 'Lesson plan, partner cards, worksheet, paper version', guide: 'talking-through-conflict', playbook: true },
    { item: 'what-did-you-just-tell-it', img: art('what-did-you-just-tell-it-v1'), name: 'What Did You Just Tell It?', topic: 'AI and privacy', g: 'life', what: 'Lesson plan, worksheets, paper version', guide: 'what-did-you-just-tell-it', playbook: true },
    { item: 'the-figure-it-out-fair', img: art('figure-it-out-fair-v1'), name: 'The Figure-It-Out Fair', topic: 'Reasoning, grades 3–5', g: 'life', what: 'Teacher guide: 9 booths, student pages, answer keys', guide: 'the-figure-it-out-fair', playbook: true },
    { item: 'the-whole-computer', img: art('the-whole-computer-v1'), name: 'The Whole Computer', topic: 'Computer basics', g: 'life', what: 'Lesson plan, poster, exit check', guide: 'the-whole-computer' },
    { item: 'ddc', pack: 'digital-decisions', img: art('ddc-v1'), name: 'Digital Decisions', topic: 'Digital citizenship', g: 'life', what: 'Unit guide', guide: 'digital-decisions', more: [key('/for-teachers/digital-decisions-teacher-sheet/')] },
    { item: 'privacy-security', img: art('privacy-security-v1'), name: 'Privacy & Security', topic: 'Scams, passwords, app permissions', g: 'life', what: 'Facilitator guide', guide: 'privacy-security' },
    { item: 'take-the-bait', img: art('take-the-bait-v1'), name: 'Take the Bait', topic: 'Spotting scams', g: 'life', what: 'Sub plan: Real or Bait? Unplugged', guide: 'real-or-bait-unplugged', more: [{ guide: 'escape-the-scam-unplugged' }] },
    { item: 'rwr-challenge', pack: 'real-world-ready', img: art('rwr-challenge-v1'), name: 'Real World Ready', topic: 'Money, conflict, reading people', g: 'life', what: 'Facilitator guide', guide: 'real-world-ready', more: [key('/for-teachers/real-world-ready-teacher-sheet/'), { label: 'Paper version, no devices needed', href: '/for-teachers/real-world-ready-paper/' }, { guide: 'is-jordan-mad-unplugged' }] },
    { item: 'rtt-challenge', pack: 'room-to-think', img: art('rtt-challenge-v1'), name: 'Room to Think', topic: 'Sources, questions, planning ahead', g: 'life', what: 'Challenge answer key', sheet: '/for-teachers/room-to-think-teacher-sheet/' },
    { item: 'snowball', img: art('snowball-v2'), name: 'The Snowball', topic: 'Compound growth and debt', g: 'life', what: 'Lesson plan', guide: 'snowball' },
    { item: 'the-dig', img: art('the-dig-v1'), name: 'The Dig', topic: 'Fossils and rock layers', g: 'sci', what: 'Lesson plan', guide: 'the-dig' },
    { item: 'water-cycle', img: art('water-cycle-v1'), name: 'Where Rain Comes From', topic: 'Water cycle and rain shadow', g: 'sci', what: 'Lesson plan', guide: 'water-cycle' },
    { item: 'reasons-for-the-seasons', img: art('reasons-for-the-seasons-v2'), name: 'Reasons for the Seasons', topic: "Earth's tilt", g: 'sci', what: 'Lesson plan', guide: 'seasons' },
    { item: 'wolves-and-deer', img: art('wolves-and-deer-v2'), name: 'Wolves & Deer', topic: 'Predator and prey', g: 'sci', what: 'Lesson plan', guide: 'wolves-and-deer' },
    { item: 'espanol-n1-u1', img: art('espanol-n1-u1-v1'), name: 'Español, Level 1 · Unidad 1: ¡Hola!', topic: 'Greetings and names: Week 1, taught live', g: 'es', what: 'Teaching guide', guide: 'espanol-n1-u1' },
    { item: 'el-viaje', img: art('el-viaje-v1'), name: 'El Viaje', topic: 'In the middle of it, or finished: two past tenses', g: 'es', what: 'Teaching guide', guide: 'el-viaje', more: [{ guide: 'la-maleta-unplugged' }] },
    { item: 'el-mundial', img: art('el-mundial-v1'), name: 'El Mundial', topic: 'Verbs that change meaning in the past', g: 'es', what: 'Teaching guide', guide: 'el-mundial' },
    { item: 'la-selva', img: art('la-selva-v1'), name: 'La selva', topic: 'One and more than one', g: 'es', what: 'Teaching guide', guide: 'la-selva' },
    { item: 'la-habana', img: art('la-habana-v1'), name: 'La Habana', topic: 'Ser and estar', g: 'es', what: 'Teaching guide', guide: 'la-habana' },
];
// The row for a dashboard item: its own, or its Lab Pack's.
export const rowFor = (item) => ROWS.find((r) => r.item === item.id) || (item.pack && ROWS.find((r) => r.pack === item.pack)) || null;
export const playbookUrl = (id) => (ROWS.some((r) => r.item === id && r.playbook) ? `/for-teachers/${id}/` : '');
