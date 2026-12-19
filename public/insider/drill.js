// Insider's drill-downs (BI1, AA-121, 2026-12-19): the students behind every module tile.
//
// Pure functions over two rollup documents (functions/rollups.js):
//   insider_summary/modules   the tiles: rows[].ranges[r] { learners, finished, mastered, ... }
//   insider_summary/learners  the lists: modules[id] { rows: [learner row], ratings }
// A learner row's keys are written down beside LEARNERS in functions/rollups.js. Both
// documents come from the same rollup run and the same per-learner map, so a list filtered to
// a range IS its tile: tileTotals() recomputes every tile figure from the list, and
// scripts/check-invariants.js [drill] fails the build if any differs (docs/data-dictionary.md
// §10 is the one set of definitions). Nothing here reads Firestore, names anyone or writes.
// Imported by public/insider/index.html, scripts/check-invariants.js (via scripts/lib/
// drill-check.mjs) and tests/insider-drill.test.mjs.

export const DAY = 86400000;
export const RANGE_KEYS = ['7', '30', '90', '0'];
// Insider's picker: 7, 30, 90, 0 (All) and -1 (All time, the kept totals). A list has no kept
// totals, so All time shows All.
export const rangeKey = (days) => (days > 0 ? String(days) : '0');
export const sinceOf = (asOf, r) => (Number(r) ? asOf - Number(r) * DAY : 0);
// The rollup's own median (the mean of the middle two of an even list).
export const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pctOf = (n, d) => (d ? Math.round((n / d) * 100) : 0);

/* The learners of a module in a range: anyone whose last activity on it is in the range
   (the tile's own rule). Each row gains `time`, their time on screen in that range. */
export function inRange(mod, r, asOf) {
    if (!mod || !Array.isArray(mod.rows)) return [];
    const a = sinceOf(asOf, r);
    return mod.rows.filter((x) => x.l >= a).map((x) => ({ ...x, time: (x.t && x.t[r]) || 0 }));
}
// Ratings saved in the range: [{ u, stars, ms }].
export function ratingsIn(mod, r, asOf) {
    const a = sinceOf(asOf, r);
    return ((mod && mod.ratings) || []).filter((g) => g.ms >= a).map((g) => ({ u: g.u, stars: g.r, ms: g.ms }));
}

/* Every tile figure, recomputed from the list (the rollup's definitions, same order). */
export function tileTotals(mod, r, asOf, { stepsTotal = 0, mastery = false } = {}) {
    const ls = inRange(mod, r, asOf), a = sinceOf(asOf, r), N = stepsTotal || 0;
    const times = ls.map((x) => x.time).filter((t) => t > 0);
    const funnel = N && N <= 60 ? Array.from({ length: N }, (_, k) => ls.filter((x) => x.s >= k + 1).length) : [];
    let drop = null;
    for (let k = 1; k <= N; k++) { const n = ls.filter((x) => !x.d && x.s === k).length; if (n && (!drop || n > drop.n)) drop = { step: k, n }; }
    const rated = ratingsIn(mod, r, asOf);
    const solo = new Set(((mod && mod.rows) || []).filter((x) => x.sf && x.sf >= a).map((x) => x.u));
    return {
        learners: ls.length, finished: ls.filter((x) => x.d).length,
        mastered: mastery ? ls.filter((x) => x.m === true).length : null,
        medianMs: times.length ? median(times) : null, funnel, drop,
        ratingCount: rated.length, rating: rated.length ? Number(mean(rated.map((x) => x.stars)).toFixed(1)) : null,
        soloFinishers: solo.size, raters: rated.filter((x) => solo.has(x.u)).length,
    };
}
// The figures a tile shows that a list must add up to, compared one by one. [] when equal.
export const TILE_KEYS = ['learners', 'finished', 'mastered', 'medianMs', 'ratingCount', 'rating', 'soloFinishers', 'raters'];
export function tileDiffs(tile, mod, r, asOf, opts) {
    const t = tileTotals(mod, r, asOf, opts), out = [];
    for (const k of TILE_KEYS) { const want = tile[k] == null ? null : tile[k], got = t[k] == null ? null : t[k]; if (want !== got) out.push({ key: k, tile: want, list: got }); }
    if (JSON.stringify(tile.funnel || []) !== JSON.stringify(t.funnel)) out.push({ key: 'funnel', tile: tile.funnel || [], list: t.funnel });
    if (JSON.stringify(tile.drop || null) !== JSON.stringify(t.drop)) out.push({ key: 'drop', tile: tile.drop || null, list: t.drop });
    return out;
}

/* FINISHED: finishers (with how many times), and the rest grouped by the step they stopped at. */
export function finishedSplit(rows, stepsTotal) {
    const finishers = rows.filter((x) => x.d).sort((a, b) => (b.n || 0) - (a.n || 0) || b.l - a.l);
    const groups = new Map();
    rows.filter((x) => !x.d).forEach((x) => { const k = x.s || 0; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    const stopped = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[0] - b[0]).map(([step, list]) => ({ step, list }));
    return { finishers, again: finishers.filter((x) => (x.n || 0) > 1).length, stopped, stepsTotal };
}

/* TIME: medians for everyone, finishers and the rest; by class; by student, longest first. */
export function timeSplit(rows) {
    const t = (list) => { const v = list.map((x) => x.time).filter((ms) => ms > 0); return v.length ? median(v) : null; };
    const byClass = groupBy(rows, (x) => x.c || '').map(([code, list]) => ({ code, n: list.length, medianMs: t(list) })).sort((a, b) => (b.medianMs || 0) - (a.medianMs || 0));
    return {
        all: t(rows), finishers: t(rows.filter((x) => x.d)), others: t(rows.filter((x) => !x.d)),
        byClass, students: rows.filter((x) => x.time > 0).sort((a, b) => b.time - a.time),
    };
}
/* "Fits a class period?" One line from the median: 20 minutes or less fits, 21 to 35 is a
   long period, longer is two sittings. */
export function periodFit(ms) {
    if (!ms) return null;
    const min = ms / 60000;
    if (min <= 20) return { band: 'fits', text: 'Fits a class period: the median is 20 minutes or less.' };
    if (min <= 35) return { band: 'long', text: 'A full period: the median is 21 to 35 minutes, so plan the whole lesson for it.' };
    return { band: 'two', text: 'Longer than a period: the median is over 35 minutes, so plan two sittings.' };
}

/* RATING: who rated what, beside their first try and time; finishers who did not rate. */
export function ratingSplit(rows, ratings) {
    const byU = new Map(rows.map((x) => [x.u, x]));
    const rated = ratings.map((g) => ({ ...g, row: byU.get(g.u) || null })).sort((a, b) => b.ms - a.ms);
    const ratedU = new Set(ratings.map((g) => g.u));
    return { rated, notRated: rows.filter((x) => x.d && !ratedU.has(x.u)) };
}

/* WHO IT WORKS FOR: the finish rate by class, by device and solo vs class mode. */
export function worksFor(rows) {
    const rate = ([key, list]) => ({ key, learners: list.length, finished: list.filter((x) => x.d).length, pct: pctOf(list.filter((x) => x.d).length, list.length) });
    const by = (f) => groupBy(rows, f).map(rate).sort((a, b) => b.learners - a.learners || String(a.key).localeCompare(String(b.key)));
    return { byClass: by((x) => x.c || ''), byDevice: by((x) => x.dev || 'unknown'), byMode: by((x) => (x.cm ? 'class' : 'solo')) };
}

/* HARDEST STEPS, from the rollup's QUESTIONS block (no new collection): each graded question
   with its first-try rate, its eventually-right rate and its most-picked wrong answer. */
export function hardestSteps(qs, notes) {
    return (qs || []).filter((q) => q.graded && q.firstStudents).map((q) => {
        const wrong = notes ? notes(q.options.map((o) => ({ i: o.i, text: o.text, best: o.best, n: o.first }))).commonWrong : null;
        const ever = typeof q.allRight === 'number' && q.allStudents ? q.allRight : null;
        return { q, first: pctOf(q.firstRight, q.firstStudents), ever: ever == null ? null : pctOf(ever, q.allStudents), wrong };
    }).sort((a, b) => a.first - b.first || a.q.number - b.q.number);
}

/* QUESTIONS PAGE: the hardest questions across modules, and the biggest gains from the first
   try to eventually. `qdoc` is insider_summary/modules .questions; `rows` its module rows. */
export function questionsAcross(qdoc, rows, r, { min = 3 } = {}) {
    const out = [];
    Object.entries(qdoc || {}).forEach(([id, block]) => {
        const row = (rows || []).find((m) => m.id === id);
        if (!row) return;
        ((block.ranges || {})[r] || []).forEach((q) => {
            if (!q.graded || q.firstStudents < min) return;
            const first = q.firstRight / q.firstStudents;
            const ever = typeof q.allRight === 'number' && q.allStudents ? q.allRight / q.allStudents : null;
            out.push({ id, name: row.name, type: row.type, kind: block.kind, q, first, ever, gain: ever == null ? null : ever - first });
        });
    });
    return {
        hardest: [...out].sort((a, b) => a.first - b.first || b.q.firstStudents - a.q.firstStudents).slice(0, 15),
        gains: out.filter((x) => x.gain != null && x.gain > 0).sort((a, b) => b.gain - a.gain || b.q.firstStudents - a.q.firstStudents).slice(0, 15),
        total: out.length,
    };
}

/* CLASS GRID: students down the side, modules across the top. Each cell: 'done',
   { step } (stopped at step N) or null (not started). `ids` limits and orders the columns:
   the modules the class was assigned first, then anything else a student opened. */
export function classGrid(uids, learnersDoc, ids) {
    const mods = (learnersDoc && learnersDoc.modules) || {};
    const opened = new Set();
    const cells = new Map(uids.map((u) => [u, {}]));
    Object.entries(mods).forEach(([id, m]) => (m.rows || []).forEach((x) => {
        if (!cells.has(x.u)) return;
        opened.add(id);
        cells.get(x.u)[id] = x.d ? { done: true, n: x.n || 1 } : { step: x.s || 0 };
    }));
    const cols = [...new Set([...(ids || []).filter((id) => mods[id]), ...[...opened].sort()])];
    return { cols, rows: uids.map((u) => ({ u, cells: cells.get(u) })) };
}

/* One student across every module (the side panel's "their other modules"). */
export function studentModules(uid, learnersDoc) {
    return Object.entries((learnersDoc && learnersDoc.modules) || {}).map(([id, m]) => {
        const x = (m.rows || []).find((y) => y.u === uid);
        return x ? { id, row: x } : null;
    }).filter(Boolean).sort((a, b) => b.row.l - a.row.l);
}

/* Initials for the lists (names stay behind Show names). "Maya Ortiz" -> "M.O.", "Leo" -> "L." */
export function initials(name) {
    const parts = String(name || '').trim().split(/[\s_.-]+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.slice(0, 3).map((p) => p[0].toUpperCase() + '.').join('');
}

function groupBy(list, f) {
    const m = new Map();
    list.forEach((x) => { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    return [...m.entries()];
}
