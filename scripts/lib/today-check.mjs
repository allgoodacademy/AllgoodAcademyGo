// The [today] invariant (AA-125, 2026-12-19), run by scripts/check-invariants.js and imported by
// tests/today-integrity.test.mjs. Builds the rollup (functions/rollups.js compute(), the code the
// scheduled job runs) over a made-up fortnight shaped like the week that broke Insider → Today:
// a class finishing The Dig (stream 'dig') this week, labs finished last week only, Help Center
// visits (module and stream 'help'), a story, a replay, a session whose score row is the same
// play, a test account and a teacher. Then it holds Today to its rules (todayIntegrity):
// This week's Finishes >= the finished count of any one module in Busiest modules, and every
// module listed is a registry module. Run directly it prints one JSON line: { breaks, checked }.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const R = require('../../functions/rollups.js');
const { buildCatalog } = await import('../../functions/shared/insider-registry.mjs');
export const catalog = buildCatalog(require('../../functions/shared/modules-registry.json'));

export const NOW = Date.parse('2026-12-19T09:30:00Z');
const DAY = 86400000, d = (n) => NOW - n * DAY;
const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [], attempts: [] };
const kids = 'abcdefghij'.split('');
const S = (uid, module, stream, n, extra = {}) => ({ uid, module, stream, sessionId: `${module}_${uid}_${n}`, startedAt: d(n), lastSeenAt: d(n), activeMs: 300000, ...extra });

export function fixture() {
    return {
        ...blank,
        users: [...kids.map((uid) => ({ uid, role: 'student' })), { uid: 'tester', role: 'student', isTest: true }, { uid: 't1', role: 'teacher' }],
        sessions: [
            // This week: ten students open The Dig, seven finish it, one of them twice.
            ...kids.map((u, i) => S(u, 'the-dig', 'dig', 2, i < 7 ? { completed: true } : {})),
            S('a', 'the-dig', 'dig', 1, { completed: true }),
            // This week: a story finished by two.
            S('a', 'el-mundial', 'espanol', 3, { completed: true }), S('b', 'el-mundial', 'espanol', 3, { completed: true }),
            // This week: the Help Center, opened by eight students (never a module).
            ...kids.slice(0, 8).map((u) => S(u, 'help', 'help', 1)),
            // Last week: a lab finished by three (core), one with its score row (the same play).
            ...kids.slice(0, 3).map((u) => S(u, 'privacy-security', 'core', 9, { gameName: 'Privacy & Security', maxStep: 7, stepsTotal: 7, completed: true })),
            // A test account and a teacher finishing The Dig this week never count.
            S('tester', 'the-dig', 'dig', 1, { completed: true }), S('t1', 'the-dig', 'dig', 1, { completed: true, role: 'teacher' }),
        ],
        scores: [{ uid: 'a', sessionId: 'privacy-security_a_9', gameName: 'Privacy & Security', lastUpdated: d(9), completed: true, finalScore: 7 }],
    };
}

// Today's breaks, in plain English: the rollup's own rules, plus that the fixture's cases ran.
export function check() {
    const today = R.compute(fixture(), catalog, NOW).today;
    const breaks = R.todayIntegrity(today, R.registryModuleIds(catalog)).map((a) => a.text);
    if (!(today.busiest || []).some((b) => b.module === 'the-dig' && b.finished === 7)) breaks.push(`the fixture's The Dig row is not in Busiest modules with 7 finished (${JSON.stringify(today.busiest)}): update scripts/lib/today-check.mjs`);
    const f = today.figures.finishes;
    if (!(f.cur === 10 && f.prev === 3)) breaks.push(`the fixture's Finishes should be 10 this week (8 Dig plays, 2 story plays) and 3 last week (the lab), got ${JSON.stringify(f)}`);
    if (!today.integrity || !Array.isArray(today.integrity.alarms)) breaks.push('the rollup did not store Today\'s alarms (today.integrity.alarms) for Data health');
    return { breaks, checked: (today.busiest || []).length, today };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { breaks, checked } = check();
    console.log(JSON.stringify({ breaks, checked }));
}
