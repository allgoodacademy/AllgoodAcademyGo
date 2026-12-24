// The [totals] invariant (AA-193), run by scripts/check-invariants.js: what an AI tool may read
// holds no person and no figure about 1 to 4 students. Runs the REAL rollup over the canvas's
// made-up month, then, on the insider_totals documents it wrote:
//   1. functions/totals.js problems() finds nothing (keys, counts, shares, words);
//   2. no uid, name, email, class code or typed text of the made-up month appears in them;
//   3. each module's figures are the exact ones (insider_summary/modules) rounded down to 5, and
//      1 to 4 students is always null;
//   4. planted faults (a 3, a 7, a name, an extra key) are each caught, so 1 proves something.
// Prints one JSON line: { breaks: [text...], checked }.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const T = require('../../functions/totals.js');

// Every string a person could have put in the seed, or that names one.
const PERSON = new Set(['uid', 'senderUid', 'teacherUid', 'displayName', 'name', 'email', 'text', 'comment', 'feedback', 'classroomCode', 'classCode', 'code', 'teacherName', 'sessionId', 'nickname']);
export function personal(seed) {
    const out = new Set();
    const walk = (v, k) => { if (typeof v === 'string') { if (PERSON.has(k) && v.length >= 4) out.add(v); } else if (v && typeof v === 'object' && !(v instanceof Date)) Object.entries(v).forEach(([kk, x]) => walk(x, Array.isArray(v) ? k : kk)); };
    seed.docs.forEach((d) => { walk(d.data, ''); const m = /^(?:users|classrooms)\/([^/]+)/.exec(d.path); if (m) out.add(m[1]); });
    return [...out];
}

export function checkTotals({ docs, exact, words, secrets }) {
    const breaks = []; let checked = 0;
    for (const k of ['overview', 'modules', 'questions']) if (!docs[k]) return { breaks: [`the rollup wrote no insider_totals/${k}`], checked };
    const bare = Object.fromEntries(Object.entries(docs).map(([k, d]) => { const { asOf, ...rest } = d; if (typeof asOf !== 'number') breaks.push(`${k} has no asOf`); return [k, rest]; }));
    breaks.push(...T.problems(bare, words));
    const text = JSON.stringify(bare);
    secrets.forEach((s) => { checked++; if (!words.has(s) && text.includes(JSON.stringify(s).slice(1, -1))) breaks.push('a uid, name, email, class code or typed text of the made-up month is in the totals'); });
    for (const m of bare.modules.modules) {
        const x = exact.rows.find((r) => r.id === m.id);
        for (const r of T.RANGES) for (const [mine, theirs] of [['started', 'learners'], ['finished', 'finished'], ['raters', 'ratingCount']]) {
            checked++;
            const n = x.ranges[r][theirs], want = n < 5 ? null : n - (n % 5);
            if (m.ranges[r][mine] !== want) breaks.push(`${m.id} ${r}: ${mine} is not the exact figure rounded down to 5`);
        }
    }
    const plant = (label, f) => { const d = structuredClone(bare); f(d); checked++; if (!T.problems(d, words).length) breaks.push(`problems() missed a planted fault: ${label}`); };
    plant('3 students', (d) => { d.overview.ranges[7].learners = 3; });
    plant('an exact 7', (d) => { d.modules.modules[0].ranges[0].finished = 7; });
    plant('a rating with no raters', (d) => { Object.assign(d.overview.ranges[30], { raters: null, rating: 4 }); });
    plant('an exact share', (d) => { const q = d.questions.modules[0].questions[0]; q.answered[0] = 20; q.right[0] = 85; });
    plant('a name', (d) => { d.modules.modules[0].name = 'Sunny Bear Glide'; });
    plant('typed text as a title', (d) => { d.questions.modules[0].questions[0].title = 'my name is Sam'; });
    plant('an extra key', (d) => { d.overview.uid = 'x'; });
    return { breaks: [...new Set(breaks)], checked };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { runCanvasRollup, APP } = await import('./canvas-rollup.mjs');
    const { MODULE_DATA } = await import('../../functions/shared/module-data.mjs');
    const out = await runCanvasRollup();
    const docs = Object.fromEntries(['overview', 'modules', 'questions'].map((k) => [k, out.mem.docs.get(`artifacts/${APP}/insider_totals/${k}`)]));
    console.log(JSON.stringify(checkTotals({ docs, exact: out.modules, words: T.ourWords(out.modules, MODULE_DATA), secrets: personal(out.seed) })));
}
