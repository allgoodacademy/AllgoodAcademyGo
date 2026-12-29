// ESPAÑOL, LEVEL 1, UNIT 2 (AA-268): the unit's own data, read by running its files, and every line it can speak.
// Used by tests/espanol-audio.test.mjs, tests/espanol-n1-u2.test.mjs and scripts/build-espanol-course.mjs. Unit 1's is nivel-1.mjs.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { DIR as UNIT1 } from './nivel-1.mjs';

export const DIR = path.join(UNIT1, 'unidad-2');
export const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
export const DATA = ['js/u2.js', 'js/semana2.js', 'js/semana3.js', 'js/semana4.js'];

/* U (every word), VIDEO (the four films), the travelers, the teacher's phrases, the number words, and app.js's own source. */
export function course() {
    const box = { window: {}, console };
    vm.createContext(box);
    for (const f of DATA) vm.runInContext(read(f), box);
    vm.runInContext(fs.readFileSync(path.join(UNIT1, 'js/viajeros.js'), 'utf8'), box);
    vm.runInContext(read('js/maestra.js'), box);
    const NW = Array.from({ length: 32 }, (_, n) => (n ? box.window.U.DIA[n] : 'cero')); NW[1] = 'uno';
    // The films draw with the people and picture files; their lines are data. Everything they draw with is stood in for.
    const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : any), apply: () => any });
    for (const k of ['PEOPLE', 'JOL', 'DAY', 'GATO', 'OSO', 'JOLENE', 'PUERTA', 'PERRO', 'CAMP']) if (!box.window[k]) box.window[k] = any;
    const Z = () => '';
    box.window.PX = { sala: Z, mesa12: Z, viaje: {}, NW, tile: Z, mango: Z, basket: Z, horse: Z, kid: Z, HK: [] };
    vm.runInContext(read('js/numeros.js'), box);
    const app = read('js/app.js');
    const list = (name) => vm.runInNewContext(new RegExp(`const ${name}=(\\[\\[.*?\\]\\]);`).exec(app)[1]);
    return { U: box.window.U, V: box.window.VIDEO.V, S: box.window.VIDEO.S, TV: box.window.VIAJ.list, MA: box.window.MAESTRA, NW, app, list };
}

/* Every line, for every traveler, as "speaker|text": the unit's own need.js, ported. A line in the student's voice, or with the
   traveler's name in it, exists once for each of the seven. */
export function spoken({ U, V, TV, MA, NW } = course()) {
    const plain = (s) => s.replace(/\{([^|}]+)\|[^}]+\}/g, '$1').trim(), cap = (t) => t[0].toUpperCase() + t.slice(1);
    const N = new Set(), add = (w, t) => N.add(`${w}|${plain(t)}`), gloss = (t) => { for (const m of t.matchAll(/\{([^|}]+)\|/g)) N.add(`daniela|${m[1]}`); };
    const item = (k) => { const q = U.items[k]; add(q.w, q.q); if (q.kind === 'say') q.o.forEach((o) => add('yo', o)); add(q.again.w, q.again.es); };
    for (const E of Object.values(U.est)) {
        E.story.forEach((l) => { add(l.w, l.es); gloss(l.es); });
        E.items.forEach(item); add('voz', E.fork.ask); E.fork.opts.forEach((o) => add('voz', o.es));
        E.cuenta.forEach((c) => { add('valeria', c.q); add(c.aw || 'valeria', c.a); });
    }
    for (const r of ['r2', 'r3', 'r4']) U.reviews[r].forEach(item);
    U.checkpoint.forEach((k) => add(U.items[k].w, U.items[k].q));
    U.final.forEach((f) => add('marisol', f[0])); add('marisol', '¡Muy bien!'); add('marisol', '¡Hasta luego!');
    for (const d of U.DIAS) { add('voz', `${cap(d)}.`); add('voz', `Hoy es ${d}.`); add('voz', `Mañana es ${d}.`); for (const q of Object.values(U.QUE)) add('voz', `El ${d} hay ${q}.`); }
    for (const [d] of U.primeros.p4.manana) add('voz', `Hoy es ${U.DIAS[d - 1]}. ¿Y mañana?`);
    add('voz', 'Aquí se habla español.'); U.lugares.forEach((l) => add('voz', `${l[0]}.`)); U.MES.forEach((m) => add('voz', `${cap(m)}.`));
    for (const [d, m] of [...U.calen, ...U.primeros.p3.fecha.map((r) => r[0])]) add('voz', U.fechaT(d, m));
    // a birthday is put together from a day and a month, so no clip holds a student's date
    for (let i = 1; i < 32; i++) N.add(`voz|dia:${i}`);
    for (let i = 1; i < 13; i++) N.add(`voz|mes:${i}`);
    // practice days: every date they can ask for
    for (const h of [1, 5, 11, 15, 20, 21, 23, 28]) for (let m = 1; m < 13; m++) add('voz', U.fechaT(h, m));
    NW.forEach((w, n) => { add('voz', `${cap(w)}.`); if (n < 11) add('voz', n === 1 ? 'Un mango.' : `${cap(w)} mangos.`); });
    for (const r of U.primeros.p2.edad) add('voz', `Tengo ${NW[r[0]]} años.`);
    add('voz', '¡Bingo!'); add('voz', 'Me gusta.'); add('voz', 'No me gusta.'); add('voz', '¡Muy bien!');
    for (const t of Object.values(U.talk)) t.lines.forEach(([w, x]) => add(w, x));
    for (const [w] of [...U.words, ...U.words2, ...U.words3, ...U.words4]) N.add(`daniela|${w}`);
    const P = U.practice;
    for (const s of ['h1', 'h2']) for (const h of s === 'h1' ? Object.keys(P.who).filter((k) => /^n\d/.test(k)) : P.sets.h2.who) for (const a of Object.keys(P.act).filter((k) => !/^[mq]\d/.test(k) && /^a\d/.test(k) === (s === 'h2'))) add('voz', `${cap(P.who[h].t.join(' '))} ${P.act[a].t.join(' ')}.`);
    // "Say it in Spanish", for teachers
    for (const r of [...MA.SIEMPRE, ...Object.values(MA.SEM).flatMap((x) => x.n)]) add('voz', r[0]);
    for (const x of Object.values(MA.SEM)) N.add(`guia|${x.m}`);
    // the films and their stop questions
    for (const b of Object.values(V).flat()) N.add(b.stop ? `${b.w}|${b.es}` : `${b[1]}|${b[2]}`);
    N.add('sfx|music');
    for (const b of Object.values(V).flat()) if (b[3] && b[3].x) N.add(`sfx|${b[3].x}`);
    const F = new Set();
    for (const k of N) {
        const i = k.indexOf('|'), w = k.slice(0, i), t = k.slice(i + 1);
        if (w !== 'yo' && !/William/.test(t)) { F.add(k); continue; }
        for (const v of TV) F.add(`${w === 'yo' ? v.id : w}|${t.replace(/William/g, v.n)}`);
    }
    for (const v of TV) F.add(`${v.id}|¡Hola! Me llamo ${v.n}.`);
    return F;
}
