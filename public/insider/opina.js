// WHAT STUDENTS THOUGHT (2026-12-29): Insider > Ops > Feedback > Español, Level 1. A thumb on each activity, in path order, then the
// unit's stars and the reasons picked. Pure: rows in, plain objects out (tests/opina.test.mjs). The page does the reading and escaping.
// Counts go beside every percent: a percent of three students is not a finding.
// The screens and their choices are /js/opina.js; the stops come from each unit's own report.json. docs/ratings.md.

export const UNITS = [
    { id: 'espanol-n1-u1', name: 'Unit 1 · ¡Hola!', gameName: 'Español, Level 1 · Unidad 1: ¡Hola!', report: '/espanol/nivel-1/report.json' },
    { id: 'espanol-n1-u2', name: 'Unit 2 · Números y fechas', gameName: 'Español, Level 1 · Unidad 2: Números y fechas', report: '/espanol/nivel-1/unidad-2/report.json' },
];
export const BEST = { videos: 'The videos', stories: 'The stories', games: 'The games', talking: 'Talking out loud', practice: 'The practice' };
export const FIX = { hard: 'Too hard', easy: 'Too easy', long: 'Too long', confused: 'I got confused', boring: 'It got boring', broken: 'Something didn’t work' };
const pct = (n, of) => (of ? Math.round((n / of) * 100) : null);

/* A unit's activities, in path order. The checkpoint has no thumb: it goes to the stars. */
export const stops = (report) => ((report && report.weeks) || []).flatMap((w, i) => w.stops.filter((s) => s.id !== 'cp').map((s) => ({ id: s.id, week: i + 1, kind: s.k, name: s.t, en: s.en })));

/* thumbs: course_feedback's {uid}_{unit}-thumbs rows. One row per activity, answered or not. */
export function byActivity(thumbs, unit, list) {
    const mine = (thumbs || []).filter((r) => r && r.unit === unit && r.thumbs);
    return list.map((s) => {
        const got = mine.map((r) => r.thumbs[s.id]).filter((v) => v === 0 || v === 1), up = got.filter((v) => v === 1).length;
        return { ...s, up, total: got.length, pct: pct(up, got.length) };
    });
}

/* ratings: the unit's star rows, one per student. best and fix: each choice and how many picked it, most first. */
export function starsOf(ratings, gameName) {
    const mine = (ratings || []).filter((r) => r && r.gameName === gameName && Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5);
    const n = [1, 2, 3, 4, 5].map((k) => mine.filter((r) => r.rating === k).length);
    const reasons = (kind, names) => Object.entries(names).map(([id, label]) => ({ id, label, n: mine.filter((r) => r.kind === kind && Array.isArray(r.why) && r.why.includes(id)).length })).sort((a, b) => b.n - a.n);
    return { total: mine.length, avg: mine.length ? mine.reduce((a, r) => a + r.rating, 0) / mine.length : null, n, best: reasons('best', BEST), fix: reasons('fix', FIX) };
}
