// ESPAÑOL, LEVEL 1, UNIT 1 (AA-268): the course's own data, read by running its files, and every line it can speak.
// Used by tests/espanol-audio.test.mjs and tests/espanol-nivel-1.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DIR = path.join(ROOT, 'public/espanol/nivel-1');
export const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');

/* U (every word), VIDEO (the four films), the travelers and app.js's own source. */
export function course() {
    const box = { window: {}, console, document: undefined };
    vm.createContext(box);
    for (const f of ['js/u1.js', 'js/viajeros.js']) vm.runInContext(read(f), box);
    const video = read('js/video.js'), app = read('js/app.js');
    // video.js draws with the people files; its lines are data. Everything it draws with is stood in for.
    const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : any), apply: () => any });
    for (const k of ['PEOPLE', 'PX', 'JOL', 'DAY', 'GATO', 'OSO', 'JOLENE', 'PUERTA', 'PERRO']) if (!box.window[k]) box.window[k] = any;
    vm.runInContext(video, box);
    const list = (name) => vm.runInNewContext(new RegExp(`const ${name}=(\\[\\[.*?\\]\\]);`).exec(app)[1]);
    return { U: box.window.U, V: box.window.VIDEO.V, TV: box.window.VIAJ.list, app, list,
        EX: [...app.matchAll(/\{t:[\d.]+,c:'([^']*)',s:/g)].map((m) => m[1]) };
}

/* Every line, for every traveler, as "speaker|text": the course's own need.js, ported. A line in the student's voice, or
   with the traveler's name in it, exists once for each of the seven. */
export function spoken({ U, V, TV, app, list, EX } = course()) {
    const plain = (s) => s.replace(/\{([^|}]+)\|[^}]+\}/g, '$1').trim();
    const cap = (t) => t[0].toUpperCase() + t.slice(1);
    const N = new Set(), add = (w, t) => N.add(`${w}|${plain(t)}`);
    const line = (l) => { add(l.w, l.es); for (const m of l.es.matchAll(/\{([^|}]+)\|/g)) add('daniela', m[1]); };
    const say = (q) => { if (q.kind === 'say') q.o.forEach((o) => add('yo', o)); };
    for (const id of ['e1', 'e2', 'e3']) {
        const E = U.estampas[id];
        E.scenes.forEach((s) => s.lines.forEach((l) => l.w !== 'yo' && line(l)));
        E.fork.opts.forEach((o) => o.lines.forEach(line));
        if (E.fork.end) line(E.fork.end);
        add('voz', E.fork.ask);
        for (const k of [...E.items, ...(U.reviews[`r${id[1]}`] || [])]) { const q = U.items[k]; add(q.w, q.q); say(q); add(q.again.w, q.again.es); }
    }
    for (const k of U.reviews.r4) { const q = U.items[k]; add(q.w, q.q); say(q); add(q.again.w, q.again.es); }
    for (const g of ['g1', 'g2']) U.doors[g].forEach((r) => { add(r.p, r.a); r.o.forEach((o) => add('yo', o)); if (r.back) add(r.p, r.back); });
    for (const t of ['t1', 't2', 't3']) U.talk[t].lines.forEach(([w, x]) => add(w === 'william' ? 'yo' : w, x));
    // practice: every person with every action (week 4 mixes them all)
    const P = U.practice;
    for (const h of [...new Set([...Object.values(P.sets).flatMap((s) => s.who), 'profe', 'amiga', 'carlos', 'perro', 'gato', 'oso'])].filter((k) => P.who[k])) for (const a in P.act) { const t = P.act[a].t; add('voz', `${cap([...P.who[h].t, ...(Array.isArray(t) ? t : t[P.who[h].g])].join(' '))}.`); }
    // Mis palabras
    for (const n of ['WL', 'WL2', 'WL3', 'WL4']) list(n).forEach(([w, , a]) => add('daniela', a || w));
    for (const m of app.matchAll(/\[\d+,'(daniela|william)','([^']+)'\]/g)) N.add(`${m[1]}|${m[2]}`);
    // said by app.js itself
    for (const t of ['¡Hola! ¿Cómo te llamas?', 'Mucho gusto.', 'Mucho gusto, William.', '¿Cómo estás?', 'Gracias. ¡Hasta mañana!', '¿Cómo se escribe tu nombre?', '¡Muy bien!']) add('ana', t);
    add('william', '¡Hola! Me llamo William.'); add('gato', '¡Miau!'); add('voz', '¡Ñam, ñam!'); add('voz', 'Me gusta.'); add('voz', 'No me gusta.'); add('carlos', '¡Pura vida!'); add('marisol', '¡Muy bien!');
    for (const t of ['Bien, gracias.', '¡Estoy feliz!', 'Estoy cansado.', 'Me llamo William.']) add('yo', t);
    for (const k in U.letters) add('daniela', U.letters[k]);
    for (const t of ['A, amiga.', 'O, oso perezoso.', 'E, escuela.', 'I, isla.', 'U, uva.', 'Hola.', 'isla', 'escuela', 'gato', 'mañana', 'con acento']) add('daniela', t);
    // week 4
    U.culture.forEach((l) => line({ w: l.w || 'voz', es: l.es }));
    U.sort.forEach(([w, t]) => add(w, t));
    U.final.forEach(([t]) => add('marisol', t));
    U.checkpoint.forEach((k) => { const q = U.items[k]; add(q.w || 'voz', q.q); say(q); });
    const F = new Set();
    for (const k of N) {
        const i = k.indexOf('|'), w = k.slice(0, i), t = k.slice(i + 1), me = w === 'yo' || w === 'william';
        if (!me && !/William/.test(t)) { F.add(k); continue; }
        for (const v of TV) F.add(`${me ? v.id : w}|${(me && v.f ? t.replace(/cansado/g, 'cansada') : t).replace(/William/g, v.n)}`);
    }
    for (const v of TV) { F.add(`${v.id}|${v.sp}`); F.add(`${v.id}|¡Hola! Me llamo ${v.n}.`); }
    // the films, their stop questions and sounds, and "How it works"
    for (const b of Object.values(V).flat()) if (b.stop) { if (b.es) F.add(`${b.w}|${b.es}`); if (b.ask) F.add(`host|${b.q}`); } else F.add(`${b[1]}|${b[2]}`);
    F.add('sfx|music');
    for (const b of Object.values(V).flat()) if (b[3] && b[3].x) F.add(`sfx|${b[3].x}`);
    assert.equal(EX.length, 8, 'the eight lines of "How it works"');
    EX.forEach((c) => F.add(`nar|${c}`));
    return F;
}
