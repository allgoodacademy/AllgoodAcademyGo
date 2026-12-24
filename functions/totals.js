// TOTALS ONLY (AA-193 TO1, 2026-12-24): what an AI tool may read about learning.
//
// insider_totals/overview, /modules and /questions, written by the rollup (functions/rollups.js)
// and read by Insider → Totals. An account with the `totals` claim (scripts/totals-account.js)
// reads these documents and nothing else about anyone (firestore.rules, isTotalsAccount).
//
// THE RULE. No name, uid, class code or typed text; no figure that describes 1 to 4 students;
// and none that can be worked out from the others:
//   - every count of students is rounded DOWN to a multiple of 5. 0 to 4 is stored as null,
//     which the page shows as "Too few to show". So 0 and 3 look the same, and subtracting two
//     figures (30 days from all time, last week's copy from this one) only ever says "within 4";
//   - a rating is the average to the nearest half star, only with 5 or more raters;
//   - "right first try" is a share to the nearest 10%, only when 5 or more answered and neither
//     the right nor the wrong side is 1 to 4 students;
//   - no total that is the sum of other figures here is published;
//   - words are ours: a module's name from the registry, a question's title from the lab's own
//     data. An id or a title that came with a student's answer is never copied.
// problems() checks a finished set of documents against all of that, and the rollup refuses to
// write a set with any problem. tests/totals.test.mjs and functions/test/rollups.test.js run it.
'use strict';

const FEW = 5;
const RANGES = [7, 30, 90, 0];
const TYPES = ['lab', 'challenge', 'game', 'practice', 'sim', 'story', 'video'];

const count = (n) => (typeof n === 'number' && n >= FEW ? Math.floor(n / FEW) * FEW : null);
const halfStar = (avg, raters) => (raters >= FEW && typeof avg === 'number' ? Math.round(avg * 2) / 2 : null);
function rightShare(right, answered) {
    const wrong = answered - right;
    if (answered < FEW || (right > 0 && right < FEW) || (wrong > 0 && wrong < FEW) || right < 0 || wrong < 0) return null;
    return Math.round((right / answered) * 10) * 10;
}

/* A module's questions, one row each: { title, answered: {range: n}, right: {range: pct} }.
   `block` is the rollup's questions[id] (rollups.js). Titles are the lab's own; a step or a
   video stop whose id is not one of ours is left out. */
function questionRows(block, stepsTotal) {
    const rows = new Map();
    const add = (key, order, title, r, answered, right) => {
        const k = String(key);
        const q = rows.get(k) || rows.set(k, { order, title, answered: {}, right: {} }).get(k);
        q.answered[r] = count(answered);
        q.right[r] = typeof right === 'number' ? rightShare(right, answered) : null;
    };
    for (const r of RANGES) {
        const data = block.ranges[r];
        if (!data) continue;
        if (block.kind === 'video') {
            Object.entries(data.stops || {}).forEach(([id, s]) => { const m = /^s(\d{1,2})$/.exec(id); if (m) add(m[1], Number(m[1]), `Stop ${m[1]}`, r, s.answered, s.right); });
        } else if (block.kind === 'predictions') {
            data.forEach((q) => { if (Number.isInteger(q.step) && q.step >= 1 && q.step <= stepsTotal) add(q.step, q.step, `Prediction ${q.step}`, r, q.firstStudents, q.firstRight); });
        } else {
            data.forEach((q) => { if (q.title) add(q.key, q.step + (q.old ? 1000 : 0), q.old ? `${q.title} (older version)` : q.title, r, q.firstStudents, q.graded ? q.firstRight : null); });
        }
    }
    // In the lab's own order, never the rollup's (hardest first), which would rank hidden figures.
    return [...rows.values()].sort((a, b) => a.order - b.order).map(({ title, answered, right }) => {
        RANGES.forEach((r) => { if (!(r in answered)) { answered[r] = null; right[r] = null; } });
        return { title, answered, right };
    }).filter((q) => RANGES.some((r) => q.answered[r] !== null));
}

/* The three documents. `t` is compute()'s `totals`: { overall: {range: {learners, finished,
   returning, raters, rating}}, teachers, classes, classesOfFive }; `modules` its modules doc. */
function buildTotals({ totals, modules }) {
    const overview = {
        ranges: Object.fromEntries(RANGES.map((r) => {
            const o = totals.overall[r];
            return [r, { learners: count(o.learners), finished: count(o.finished), returning: count(o.returning), raters: count(o.raters), rating: halfStar(o.rating, o.raters) }];
        })),
        teachers: totals.teachers, classes: totals.classes, classesOfFive: totals.classesOfFive,
    };
    const rows = modules.rows.map((m) => ({
        id: m.id, name: m.name, type: m.type,
        ranges: Object.fromEntries(RANGES.map((r) => {
            const x = m.ranges[r];
            return [r, { started: count(x.learners), finished: count(x.finished), raters: count(x.ratingCount), rating: halfStar(x.rating, x.ratingCount) }];
        })),
    }));
    const questions = modules.rows.filter((m) => modules.questions[m.id])
        .map((m) => ({ id: m.id, name: m.name, questions: questionRows(modules.questions[m.id], m.stepsTotal) }))
        .filter((m) => m.questions.length);
    return { overview, modules: { modules: rows }, questions: { modules: questions } };
}

/* Everything wrong with a set of documents, as short words with no value in them (they reach a
   log). An allowlist: a key, a number or a word it does not know is a problem.
   `words`: every module id and name and question title we wrote. */
function problems(docs, words) {
    const out = [];
    const keys = (o, want, at) => {
        if (!o || typeof o !== 'object' || Array.isArray(o)) { out.push(`${at}: not a map`); return false; }
        const extra = Object.keys(o).filter((k) => !want.includes(k)), missing = want.filter((k) => !(k in o));
        if (extra.length) out.push(`${at}: ${extra.length} key(s) that do not belong`);
        if (missing.length) out.push(`${at}: missing ${missing.join(', ')}`);
        return !extra.length && !missing.length;
    };
    const students = (n, at) => { if (n !== null && !(Number.isInteger(n) && n >= FEW && n % FEW === 0)) out.push(`${at}: a count of students that is not null or a multiple of ${FEW}`); };
    const adults = (n, at) => { if (!(Number.isInteger(n) && n >= 0)) out.push(`${at}: not a whole number`); };
    const star = (v, raters, at) => { if (v !== null && (raters === null || !(v >= 1 && v <= 5 && Number.isInteger(v * 2)))) out.push(`${at}: a rating from too few students, or not a half star`); };
    const word = (w, at) => { if (typeof w !== 'string' || !words.has(w)) out.push(`${at}: words that are not ours`); };
    const RK = RANGES.map(String);
    if (!keys(docs, ['overview', 'modules', 'questions'], 'totals')) return out;
    if (keys(docs.overview, ['ranges', 'teachers', 'classes', 'classesOfFive'], 'overview')) {
        ['teachers', 'classes', 'classesOfFive'].forEach((k) => adults(docs.overview[k], `overview.${k}`));
        if (keys(docs.overview.ranges, RK, 'overview.ranges')) RK.forEach((r) => {
            const o = docs.overview.ranges[r], at = `overview.${r}`;
            if (!keys(o, ['learners', 'finished', 'returning', 'raters', 'rating'], at)) return;
            ['learners', 'finished', 'returning', 'raters'].forEach((k) => students(o[k], `${at}.${k}`)); star(o.rating, o.raters, `${at}.rating`);
        });
    }
    if (keys(docs.modules, ['modules'], 'modules')) docs.modules.modules.forEach((m, i) => {
        const at = `modules[${i}]`;
        if (!keys(m, ['id', 'name', 'type', 'ranges'], at)) return;
        word(m.id, `${at}.id`); word(m.name, `${at}.name`); if (!TYPES.includes(m.type)) out.push(`${at}.type: not a module type`);
        if (keys(m.ranges, RK, `${at}.ranges`)) RK.forEach((r) => {
            const o = m.ranges[r];
            if (!keys(o, ['started', 'finished', 'raters', 'rating'], `${at}.${r}`)) return;
            ['started', 'finished', 'raters'].forEach((k) => students(o[k], `${at}.${r}.${k}`)); star(o.rating, o.raters, `${at}.${r}.rating`);
        });
    });
    if (keys(docs.questions, ['modules'], 'questions')) docs.questions.modules.forEach((m, i) => {
        const at = `questions[${i}]`;
        if (!keys(m, ['id', 'name', 'questions'], at)) return;
        word(m.id, `${at}.id`); word(m.name, `${at}.name`);
        m.questions.forEach((q, j) => {
            const qt = `${at}.questions[${j}]`;
            if (!keys(q, ['title', 'answered', 'right'], qt)) return;
            if (!/^(Stop|Prediction) \d{1,3}$/.test(q.title)) word(String(q.title).replace(/ \(older version\)$/, ''), `${qt}.title`);
            if (keys(q.answered, RK, `${qt}.answered`) && keys(q.right, RK, `${qt}.right`)) RK.forEach((r) => {
                students(q.answered[r], `${qt}.answered.${r}`);
                const p = q.right[r];
                if (p !== null && (q.answered[r] === null || !(p >= 0 && p <= 100 && p % 10 === 0))) out.push(`${qt}.right.${r}: a share from too few students, or not a round 10%`);
            });
        });
    });
    return out;
}

// The words that may appear: the registry's ids and names, and every title in the labs' own data.
function ourWords(modules, moduleData) {
    const words = new Set();
    modules.rows.forEach((m) => { words.add(m.id); words.add(m.name); });
    const titles = (x) => { if (Array.isArray(x)) x.forEach(titles); else if (x && typeof x === 'object') { if (typeof x.title === 'string') words.add(x.title); Object.values(x).forEach(titles); } };
    titles(moduleData || {});
    return words;
}

module.exports = { buildTotals, problems, ourWords, count, halfStar, rightShare, questionRows, FEW, RANGES };
