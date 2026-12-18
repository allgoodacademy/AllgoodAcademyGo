// The [ratings] invariant's data half (AA-119, 2026-12-18), run by scripts/check-invariants.js.
// Builds the rollup (functions/rollups.js compute(), the code the hourly job runs) over a small
// made-up month that has every awkward case the Learning table has met: replays, a class play
// that is then rated, a rating saved after the range's finish, a comment sent with no star
// (stored as 0 before AA-119, as null since), an out-of-range 7, a test account and a teacher.
// Then it asks ratingIntegrity() (the rules Data health shows) and checks each row itself:
// raters <= soloFinishers <= finished <= learners, and every average null or 1 to 5.
// Prints one JSON line: { breaks: [text...] }. Exit 0 either way; the caller decides.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { compute, ratingIntegrity } = require('../../functions/rollups.js');
const { buildCatalog } = await import('../../functions/shared/insider-registry.mjs');
const catalog = buildCatalog(require('../../functions/shared/modules-registry.json'));

const NOW = Date.parse('2026-12-18T15:00:00Z'), DAY = 86400000, d = (n) => NOW - n * DAY;
const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [], attempts: [] };
const kids = 'abcdefghijkl'.split('');
const S = (uid, module, stream, n, extra = {}) => ({ uid, module, stream, gameName: extra.gameName, sessionId: `${module}_${uid}_${n}`, startedAt: d(n), lastSeenAt: d(n), activeMs: 300000, completed: true, ...extra });
const sessions = [
    // A story: solo finishes, a replay, a class play (rated after), an unfinished visit, a finish 40 days ago.
    ...kids.slice(0, 6).map((u) => S(u, 'el-mundial', 'espanol', 2)),
    S('a', 'el-mundial', 'espanol', 1), S('g', 'el-mundial', 'espanol', 3, { summary: { mode: 'class' } }),
    S('h', 'el-mundial', 'espanol', 3, { completed: false }), S('i', 'el-mundial', 'espanol', 40),
    // A sim: replays, and one Present-mode session.
    ...kids.slice(0, 5).map((u) => S(u, 'the-dig', 'dig', 2)), ...kids.slice(0, 3).map((u) => S(u, 'the-dig', 'dig', 1)),
    S('j', 'the-dig', 'dig', 2), S('tester', 'the-dig', 'dig', 1), S('t1', 'the-dig', 'dig', 1),
    // A lab (the core stream), by gameName.
    ...kids.slice(0, 4).map((u) => S(u, 'privacy-security', 'core', 3, { gameName: 'Privacy & Security', maxStep: 7, stepsTotal: 7 })),
];
const F = (uid, gameName, rating, n, extra = {}) => ({ uid, gameName, rating, timestamp: d(n), ...extra });
const raw = {
    ...blank,
    users: [...kids.map((uid) => ({ uid, role: 'student' })), { uid: 'tester', role: 'student', isTest: true }, { uid: 't1', role: 'teacher' }],
    sessions,
    events: [{ uid: 'j', sessionId: 'the-dig_j_2', stream: 'dig', module: 'the-dig', event: 'dig_mode', meta: { mode: 'class' }, ts: d(2) }],
    feedback: [
        F('a', 'El Mundial', 5, 1), F('b', 'El Mundial', 0, 1, { feedback: 'more' }), F('c', 'El Mundial', null, 1, { feedback: 'ok' }),
        F('g', 'El Mundial', 4, 2), F('i', 'El Mundial', 3, 20), F('d', 'El Mundial', 7, 1),
        ...kids.slice(0, 5).map((u) => F(u, 'The Dig', 4, 1, { source: 'end-prompt' })), F('j', 'The Dig', 2, 1),
        F('tester', 'The Dig', 1, 1), F('t1', 'The Dig', 1, 1),
        F('a', 'Privacy & Security', 5, 2), F('k', 'Privacy & Security', 3, 2),
    ],
};

const out = compute(raw, catalog, NOW);
const breaks = ratingIntegrity(out.modules.rows).filter((a) => a.kind !== 'quiet').map((a) => a.text);
for (const m of out.modules.rows) {
    for (const [r, x] of Object.entries(m.ranges)) {
        for (const k of ['raters', 'soloFinishers', 'soloFinishPlays', 'finished', 'learners']) {
            if (typeof x[k] !== 'number') breaks.push(`${m.name} (${r}): ${k} is missing from the rollup row`);
        }
        if (x.ratingRate !== null && !(x.ratingRate >= 0 && x.ratingRate <= 1)) breaks.push(`${m.name} (${r}): rating rate ${x.ratingRate} is not between 0 and 1`);
    }
}
// The cases above must actually have been exercised, or the check proves nothing.
const em = out.modules.rows.find((m) => m.id === 'el-mundial').ranges['30'];
if (!(em.ratingCount === 3 && em.raters === 1 && em.soloFinishers === 6 && em.soloFinishPlays === 7)) breaks.push(`the fixture's El Mundial row is not what the fixture says (${JSON.stringify(em)}): update scripts/lib/rating-integrity.mjs`);
if (out.modules.integrity.ratingsIgnored !== 2) breaks.push(`the fixture's 0 and 7 should be the 2 ignored ratings, got ${out.modules.integrity.ratingsIgnored}`);
console.log(JSON.stringify({ breaks }));
