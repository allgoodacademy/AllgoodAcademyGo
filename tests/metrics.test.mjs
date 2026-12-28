// The metric definitions (public/js/metrics.js, AA-77), and the proof that Insider's rollup,
// Mission Control and the Friday email agree on them.
// Run: node --test tests/metrics.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as M from '../public/js/metrics.js';
import * as MC from '../public/mission-control/derive.js';
import { MODULE_DATA } from '../public/mission-control/module-data.js';
import { buildCatalog } from '../public/insider/registry.js';

const require = createRequire(import.meta.url);
const F = require('./fixtures/metrics/class.cjs');
const { compute } = require('../functions/rollups.js');
const { createWeeklyReport } = require('../functions/weekly-report.js');
const registry = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8'));
const { NOW, DAY } = F;
const ago = (d) => NOW - d * DAY;

/* ── the functions, one by one ─────────────────────────────────────────────── */

test('progressAsScores (AA-192): only for a student with activity details off, never a module score', () => {
    const progress = [{ slug: 'ddc', highestUnlocked: 2, lastUpdated: 50 }, { slug: 'water-cycle', completed: true, lastFinishedAt: 70 }, { slug: 'old' }];
    assert.deepEqual(M.progressAsScores({}, progress), []);
    assert.deepEqual(M.progressAsScores({ activityOff: 'yes' }, progress), []);
    for (const f of ['activityOff', 'activityOffDevice']) {
        const rows = M.progressAsScores({ [f]: true }, progress);
        assert.deepEqual(rows.map((r) => [r.completed, r.lastUpdated]), [[false, 50], [true, 70]]);
        assert.equal(M.lastActionMs({ sessions: [], scores: rows }), 70);
        assert.ok(rows.every((r) => r.gameName === undefined));
    }
});

test('toMs reads every shape a timestamp arrives in', () => {
    assert.equal(M.toMs(5), 5);
    assert.equal(M.toMs({ toMillis: () => 7 }), 7);
    assert.equal(M.toMs({ seconds: 2 }), 2000);
    assert.equal(M.toMs(new Date(9)), 9);
    assert.equal(M.toMs('1970-01-01T00:00:01Z'), 1000);
    assert.equal(M.toMs(null), 0);
    assert.equal(M.toMs('not a date'), 0);
    assert.equal(M.toMs(NaN), 0);
});

test('isLearner: not a teacher, not a test account', () => {
    assert.equal(M.isLearner({ role: 'student' }), true);
    assert.equal(M.isLearner({}), true, 'a guest with no role is a learner');
    assert.equal(M.isLearner({ role: 'teacher' }), false);
    assert.equal(M.isLearner({ role: 'student', isTest: true }), false);
    assert.equal(M.isLearner(null), false);
});

test('lastActionMs / firstActionMs: sessions and scores, never lastLogin or launches', () => {
    const rec = { sessions: [{ startedAt: ago(5), lastSeenAt: ago(4) }, { startedAt: ago(2) }], scores: [{ lastUpdated: ago(9) }], lastLogin: ago(0), launches: [{ timestamp: ago(0) }] };
    assert.equal(M.lastActionMs(rec), ago(2));
    assert.equal(M.firstActionMs(rec), ago(9));
    assert.equal(M.lastActionMs({}), 0);
    assert.equal(M.firstActionMs({ sessions: [] }), 0);
});

test('lastActionMs: a contract session (schema 1) counts its lastActionAt, an older one its lastSeenAt (AA-80)', () => {
    const old = { startedAt: ago(5), lastSeenAt: ago(4) };
    const acted = { schema: 1, startedAt: ago(3), lastSeenAt: ago(1), lastActionAt: ago(2) };
    const tapOnly = { schema: 1, startedAt: ago(0.5), lastSeenAt: ago(0.4) };   // opened by a tap, no learning action
    assert.equal(M.sessionActionMs(old), ago(4));
    assert.equal(M.sessionActionMs(acted), ago(2), 'lastActionAt, not the later lastSeenAt');
    assert.equal(M.sessionActionMs(tapOnly), 0);
    assert.equal(M.lastActionMs({ sessions: [old, acted, tapOnly] }), ago(2));
    assert.equal(M.firstActionMs({ sessions: [tapOnly] }), 0, 'a tap is no first action either');
    assert.equal(M.isActive({ sessions: [tapOnly] }, NOW), false);
});

test('firstTries: the first non-replay try per item, graded by correct or score; firstTryFigures counts them (AA-80)', () => {
    const ev = (i, meta, ms, module = 'x') => ({ event: 'choice', module, clientTs: ms, meta: { scenarioIndex: i, ...meta } });
    const events = [
        ev(0, { correct: false }, 3), ev(0, { correct: true }, 4),            // item 0: first try wrong
        ev(1, { score: 3, replay: true }, 1), ev(1, { score: 1 }, 5),         // item 1: the replay gives way to the real first try
        ev(2, { score: 3 }, 6),                                               // item 2: right
        ev(3, { choiceIndex: 1 }, 7),                                         // item 3: ungraded, not counted
        ev(4, { correct: true }, 8, 'other-module'),                          // another module
        { event: 'step', module: 'x', meta: { scenarioIndex: 5 } },           // not a choice
    ];
    assert.deepEqual(M.firstTries(events, 'x'), [{ item: '0', correct: false }, { item: '1', correct: false }, { item: '2', correct: true }]);
    assert.deepEqual(M.firstTryFigures(M.firstTries(events, 'x')), { tries: 3, right: 1 });
    assert.equal(M.isStruggling(M.firstTries(events, 'x')), true);
    assert.deepEqual(M.firstTries([], 'x'), []);
});

test('isActive: a learning action in the window (default 7 days; 0 is all time)', () => {
    const rec = (d) => ({ sessions: [{ startedAt: ago(d), lastSeenAt: ago(d) }] });
    assert.equal(M.isActive(rec(6), NOW), true);
    assert.equal(M.isActive(rec(7), NOW), true, 'exactly 7 days ago is still in the window');
    assert.equal(M.isActive(rec(7.01), NOW), false);
    assert.equal(M.isActive(rec(0.5), NOW, 1), true);
    assert.equal(M.isActive(rec(400), NOW, 0), true);
    assert.equal(M.isActive({ sessions: [] }, NOW, 0), false, 'no action at all is never active');
});

test('recordAsOf: the record as it stood at t, so last week is the same definition a week back (AA-72)', () => {
    const rec = { sessions: [{ startedAt: ago(10), lastSeenAt: ago(10) }, { startedAt: ago(2), lastSeenAt: ago(2) }], scores: [{ lastUpdated: ago(9) }, { lastUpdated: ago(1) }] };
    const then = ago(7);
    const past = M.recordAsOf(rec, then);
    assert.equal(past.sessions.length, 1); assert.equal(past.scores.length, 1);
    assert.equal(M.isActive(past, then, 7), true, 'active in the week before last');
    assert.equal(M.isNew(past, then, 7), true, 'and new then');
    assert.equal(M.isNew(rec, NOW, 7), false, 'but not new this week');
    assert.equal(M.isActive(M.recordAsOf({ sessions: [{ startedAt: ago(3) }] }, then), then, 7), false, 'a first action this week is no part of last week');
    assert.deepEqual(M.recordAsOf(null, NOW), { sessions: [], scores: [] });
});

test('isNew: the FIRST learning action falls in the window, so a returning student is not new', () => {
    const returning = { sessions: [{ startedAt: ago(40) }, { startedAt: ago(1) }], lastLogin: ago(0) };
    assert.equal(M.isNew(returning, NOW, 7), false);
    assert.equal(M.isNew(returning, NOW, 90), true);
    assert.equal(M.isNew({ scores: [{ lastUpdated: ago(3) }] }, NOW, 7), true);
    assert.equal(M.isNew({ sessions: [] }, NOW, 0), false, 'never acted is never new, even all time');
});

test('isFinished: completed === true, whatever the score; complete is the retired spelling', () => {
    assert.equal(M.isFinished({ completed: true, finalScore: 1 }), true);
    assert.equal(M.isFinished([{ completed: false }, { completed: true }]), true);
    assert.equal(M.isFinished({ finalScore: 100 }), false, 'a score alone is not a finish');
    assert.equal(M.isFinished({ completed: 'yes' }), false);
    assert.equal(M.isFinished({ complete: true }), true);
    assert.equal(M.isFinished([]), false);
});

test('masteryRule: a Challenge badge threshold, an explicit rule, or null', () => {
    const ddc = registry.modules.find((m) => m.id === 'ddc');
    assert.deepEqual(M.masteryRule(ddc), { field: 'finalScore', atLeast: ddc.badgeThreshold });
    assert.deepEqual(M.masteryRule({ type: 'lab', mastery: { field: 'score', atLeast: 3 } }), { field: 'score', atLeast: 3 });
    assert.equal(M.masteryRule(registry.modules.find((m) => m.id === 'social-intelligence')), null);
    assert.equal(M.masteryRule({ type: 'challenge' }), null, 'a Challenge with no threshold is not measured');
});

test('isMastered: the first full attempt meets the rule; null where there is no rule', () => {
    const ddc = registry.modules.find((m) => m.id === 'ddc');   // badge at 68
    const play = (d, finalScore, completed = true) => ({ lastUpdated: ago(d), finalScore, completed });
    assert.equal(M.isMastered(ddc, [play(1, 55)]), false, 'all 28 answered at 55: finished, not mastered');
    assert.equal(M.isMastered(ddc, [play(1, 68)]), true, 'exactly the threshold masters');
    assert.equal(M.isMastered(ddc, [play(1, 67)]), false);
    assert.equal(M.isMastered(ddc, [play(1, 90), play(5, 60)]), false, 'a later replay does not make it mastered');
    assert.equal(M.isMastered(ddc, [play(1, 60), play(5, 90)]), true, 'order is by time, not by array position');
    assert.equal(M.isMastered(ddc, [play(1, 90, false)]), false, 'an unfinished play is not an attempt');
    assert.equal(M.isMastered(ddc, []), false);
    assert.equal(M.isMastered(registry.modules.find((m) => m.id === 'social-intelligence'), [play(1, 100)]), null);
    // A catalog course carries the rule itself.
    assert.equal(M.isMastered(buildCatalog(registry).COURSES.find((c) => c.id === 'digital-decisions'), [play(1, 70)]), true);
});

test('isStruggling: fewer than half right on graded first tries, after at least 3', () => {
    assert.equal(M.isStruggling([false, false]), false, 'two tries are too few to say');
    assert.equal(M.isStruggling([false, false, false]), true, 'exactly 3 first tries is enough');
    assert.equal(M.isStruggling([true, false, false]), true);
    assert.equal(M.isStruggling([true, true, false, false]), false, 'exactly 50% is not struggling');
    assert.equal(M.isStruggling([true, false, false, false]), true);
    assert.equal(M.isStruggling([{ correct: true }, { correct: false }, { correct: false }]), true);
    assert.equal(M.isStruggling([]), false);
});

test('isQuiet: no learning action for 4 or more days', () => {
    const rec = (ms) => ({ sessions: [{ startedAt: ms, lastSeenAt: ms }] });
    assert.equal(M.isQuiet(rec(NOW - 4 * DAY + 1), NOW), false, 'day 4 of silence not yet reached');
    assert.equal(M.isQuiet(rec(NOW - 4 * DAY), NOW), true, 'day 4 of silence is quiet');
    assert.equal(M.isQuiet(rec(ago(1)), NOW), false);
    assert.equal(M.isQuiet({}, NOW), true, 'nothing ever is quiet');
});

test('timeOnScreen: the sum of activeMs, ignoring missing or bad values', () => {
    assert.equal(M.timeOnScreen([{ activeMs: 1000 }, { activeMs: 500 }, {}, { activeMs: -3 }, { activeMs: '9' }, null]), 1500);
    assert.equal(M.timeOnScreen({ activeMs: 42 }), 42);
    assert.equal(M.timeOnScreen([]), 0);
});

/* ── one fixture, three readers ─────────────────────────────────────────────── */

const catalog = buildCatalog(registry);
const rollup = compute(F.rollupRaw(), catalog, NOW);

const mine = MC.assignmentForStudent(F.classroom, null, MODULE_DATA);
const mcRaw = (uid) => { const r = F.mcRaw(uid); return { ...r, gameSessions: MC.gameSessionsFromTelemetry(r.sessions) }; };   // as teacher.js and weekly-report.js build it
const mcStudents = F.UIDS.map((uid) => MC.studentFromRaw(mcRaw(uid), mine, MODULE_DATA, NOW));
const item = (id) => MC.itemFromRegistry(registry.modules.find((m) => m.id === id), id, MODULE_DATA);
const mcWho = (pred) => mcStudents.filter(pred).map((s) => s.uid).sort();

// The Friday email, run as functions/index.js runs it: weekly-report.js with the synced copy
// of derive.js (functions/shared/mc-derive.mjs), reading the fixture through a small in-memory
// Firestore that answers the queries loadClassStudents() makes.
function fakeDb(X = F) {
    const C = {
        users: Object.fromEntries(X.users.map((u) => [u.uid, u])),
        classrooms: { [X.CODE]: X.classroom },
        classroom_members: Object.fromEntries(X.members.map((m) => [`${m.classroomCode}_${m.uid}`, m])),
        classroom_assignments: {}, teacher_plans: {}, events: {},
        sessions: Object.fromEntries(X.UIDS.flatMap((u) => X.S[u]).map((s) => [s.id, s])),
    };
    const snap = (docs) => ({ docs, size: docs.length, empty: !docs.length });
    const docOf = (path, id, data) => ({ id, exists: data !== undefined, data: () => data, ref: docRef(path, id) });
    const sub = (path, id, name) => {
        if (path === 'users' && name === 'game_scores') return Object.fromEntries((X.SCORES[id] || []).map((s) => [s.sessionId, s]));
        return {};
    };
    function colRef(path, store, filters = []) {
        return {
            where: (f, op, v) => colRef(path, store, [...filters, [f, v]]),
            doc: (id) => docRef(path, id, store),
            get: async () => snap(Object.entries(store).filter(([, d]) => filters.every(([f, v]) => d[f] === v)).map(([id, d]) => docOf(path, id, d))),
        };
    }
    function docRef(path, id, store) {
        return { get: async () => docOf(path, id, (store || {})[id]), collection: (name) => colRef(`${path}/${id}/${name}`, sub(path, id, name)) };
    }
    const root = { collection: (name) => colRef(name, C[name] || {}) };
    return { collection: () => ({ doc: () => root }) };
}
async function email(X = F) {
    const shared = {
        mc: { ...(await import('../functions/shared/mc-derive.mjs')), MODULE_DATA: (await import('../functions/shared/module-data.mjs')).MODULE_DATA },
        registry: registry.modules, FREE_STUDENT_LIMIT: 30,
    };
    const wr = createWeeklyReport({ db: fakeDb(X), appId: 'x', send: async () => {}, loadShared: async () => shared, offUrl: '', getLinkKey: () => 'k', now: () => X.NOW, log: { info() {}, warn() {}, error() {} } });
    const classes = await wr.reportFor('t1', X.users[0], shared, X.NOW);
    assert.equal(classes.length, 1);
    return classes[0].week;
}

test('active (7 days): rollup, Mission Control and the email agree', async () => {
    const want = F.EXPECT.active7.length;
    assert.equal(rollup.overview.users.active7, want, 'Insider overview');
    assert.equal(rollup.classSummaries[F.CODE].active7, want, 'class_summary (Mission Control first paint)');
    assert.equal(MC.countActiveThisWeek(mcStudents, NOW), want, 'Mission Control');
    assert.deepEqual(mcWho((s) => M.isActive(MC.learnerRecord(s), NOW, 7)), F.EXPECT.active7);
    const w = await email();
    assert.equal(w.active, want, 'the Friday email');
    assert.equal(w.n, F.UIDS.length);
});

test('new learners: first action in the range, never a returning sign-in', () => {
    assert.equal(rollup.overview.ranges['7'].newLearners, F.EXPECT.new7.length);
    assert.equal(rollup.overview.ranges['30'].newLearners, F.EXPECT.new30.length);
    assert.deepEqual(mcWho((s) => M.isNew(MC.learnerRecord(s), NOW, 7)), F.EXPECT.new7);
    assert.deepEqual(mcWho((s) => M.isNew(MC.learnerRecord(s), NOW, 30)), F.EXPECT.new30);
    assert.equal(rollup.overview.ranges['0'].newLearners, F.UIDS.length - 1, 'all time: everyone who ever acted (not eli)');
    assert.ok(!('newUsers' in rollup.overview.ranges['7']), 'the lastLogin count is gone');
});

test('finished and mastered: the 28-scenario student who scored 55 is Finished: yes, Mastered: no everywhere', async () => {
    // Insider (rollup)
    const ddc = rollup.overview.courses['digital-decisions'];
    assert.equal(ddc.completed, F.EXPECT.ddcFinished.length);
    assert.equal(ddc.mastered, F.EXPECT.ddcMastered.length);
    assert.equal(rollup.overview.courses['social-intelligence'].completed, F.EXPECT.siFinished.length);
    assert.equal(rollup.overview.courses['social-intelligence'].mastered, null, 'a lab: not measured yet');
    assert.equal(rollup.classSummaries[F.CODE].items.ddc.completed, F.EXPECT.ddcFinished.length);
    assert.equal(rollup.classSummaries[F.CODE].items['social-intelligence'].completed, F.EXPECT.siFinished.length);
    const game = rollup.games.ranges['0'].games['digital-decisions'];
    assert.deepEqual([game.playersFinished, game.mastered], [F.EXPECT.ddcFinished.length, F.EXPECT.ddcMastered.length]);
    // Mission Control
    const it = item('ddc');
    assert.deepEqual(mcWho((s) => MC.itemStatus(s, it).done), F.EXPECT.ddcFinished);
    assert.deepEqual(mcWho((s) => MC.itemStatus(s, it).mastered === true), F.EXPECT.ddcMastered);
    const ana = mcStudents.find((s) => s.uid === 'ana');
    assert.deepEqual([MC.itemStatus(ana, it).done, MC.itemStatus(ana, it).mastered], [true, false]);
    assert.equal(ana.modules.ddc.completed, true);
    assert.equal(MC.itemStatus(ana, item('social-intelligence')).mastered, undefined, 'no rule: no mastered field');
    assert.deepEqual(mcWho((s) => MC.itemStatus(s, item('social-intelligence')).done), F.EXPECT.siFinished);
    // The email (what was played this week, and how many of the class finished it)
    const w = await email();
    assert.equal(w.played.find((p) => p.id === 'ddc').finished, F.EXPECT.ddcFinished.length);
    assert.equal(w.played.find((p) => p.id === 'social-intelligence').finished, F.EXPECT.siFinished.length);
});

test('time on screen: the sum of activeMs, the same in the rollup and Mission Control', () => {
    assert.equal(rollup.classSummaries[F.CODE].activeMs, F.EXPECT.timeMs);
    assert.equal(rollup.overview.ranges['0'].activeMs, F.EXPECT.timeMs);
    assert.equal(mcStudents.reduce((a, s) => a + M.timeOnScreen(s.raw.sessions), 0), F.EXPECT.timeMs);
    // Mission Control's own per-module figure is the same sum, module by module.
    assert.equal(mcStudents.reduce((a, s) => a + s.activeMs, 0), F.EXPECT.timeMs);
});

test('the with-test-data variant counts a test account as a learner; the plain one does not', () => {
    const raw = F.rollupRaw();
    raw.users.push({ uid: 'qa', role: 'student', isTest: true, displayName: 'QA' });
    raw.sessions.push({ id: 'qa1', sessionId: 'qa1', uid: 'qa', module: 'digital-decisions', stream: 'core', startedAt: ago(1), lastSeenAt: ago(1), activeMs: 1000, completed: true });
    const plain = compute(raw, catalog, NOW), withTest = compute(raw, catalog, NOW, { withTest: true });
    assert.equal(plain.overview.users.active7, F.EXPECT.active7.length);
    assert.equal(withTest.overview.users.active7, F.EXPECT.active7.length + 1);
    assert.equal(withTest.overview.ranges['7'].newLearners, F.EXPECT.new7.length + 1);
    assert.equal(withTest.overview.ranges['0'].activeMs, F.EXPECT.timeMs + 1000);
});

test('Mission Control\'s "Active this week" tile equals the Friday email\'s count (AA-75)', async () => {
    const tile = MC.activeThisWeek(mcStudents, NOW);
    const w = await email();
    assert.equal(tile.active, w.active, 'the Overview tile and the email');
    assert.equal(tile.n, w.n);
    assert.equal(tile.active, F.EXPECT.active7.length);
    // The tile and agTeacher.activeThisWeek() both go through derive.js activeThisWeek(), never
    // s.lastSeen (which counts a visit with no learning action as active).
    const src = readFileSync(new URL('../public/mission-control/teacher.js', import.meta.url), 'utf8');
    assert.equal((src.match(/activeThisWeekOf\(/g) || []).length, 2, 'both the tile and agTeacher.activeThisWeek() use it');
    assert.doesNotMatch(src, /s\.lastSeen\)\s*<\s*ACTIVE_WINDOW_DAYS/, 'no lastSeen-based active count left');
});

/* ── Help is not learning (AA-128): a Help Center visit is never Active or New ───── */

const HL = require('./fixtures/metrics/help-only.cjs');

test('a Help session is never a learning action, whatever it carries (AA-128)', () => {
    for (const s of HL.S.hal.concat(HL.S.hiro)) {
        assert.equal(M.isHelpSession(s), true);
        assert.equal(M.sessionActionMs(s), 0, `${s.id}: no learning action`);
    }
    assert.equal(M.isHelpSession({ module: 'help', stream: 'core' }), true, 'the module alone is enough');
    assert.equal(M.isHelpSession({ module: 'digital-decisions', stream: 'core' }), false);
    assert.equal(M.lastActionMs({ sessions: HL.S.hal }), 0);
    assert.equal(M.firstActionMs({ sessions: HL.S.hiro }), 0);
    assert.equal(M.isActive({ sessions: HL.S.hal }, HL.NOW), false);
    assert.equal(M.isNew({ sessions: HL.S.hal }, HL.NOW, 0), false, 'not new even all time');
    assert.equal(M.lastActionMs({ sessions: HL.S.jo, scores: HL.SCORES.jo }), HL.S.jo[0].lastActionAt, 'a later Help visit does not move the last action');
    assert.equal(M.isQuiet({ sessions: HL.S.jo, scores: HL.SCORES.jo }, HL.NOW), true, 'and a Help visit does not end a quiet spell');
});

test('a student who only opened Help is not Active or New in the rollup, Mission Control or the Friday email (AA-128)', async () => {
    const out = compute(HL.rollupRaw(), catalog, HL.NOW);
    assert.equal(out.overview.users.active7, HL.EXPECT.active7.length, 'Insider overview');
    assert.equal(out.classSummaries[HL.CODE].active7, HL.EXPECT.active7.length, 'class_summary');
    assert.equal(out.overview.ranges['7'].newLearners, HL.EXPECT.new7.length, 'Insider new learners (7 days)');
    assert.equal(out.overview.ranges['30'].newLearners, HL.EXPECT.new30.length, 'Insider new learners (30 days)');
    assert.equal(out.overview.ranges['0'].newLearners, HL.EXPECT.everActed.length, 'all time: only the students who ever learned');
    // Mission Control (derive.js)
    const mineHL = MC.assignmentForStudent(HL.classroom, null, MODULE_DATA);
    const raw = (uid) => { const r = HL.mcRaw(uid); return { ...r, gameSessions: MC.gameSessionsFromTelemetry(r.sessions) }; };
    const studs = HL.UIDS.map((uid) => MC.studentFromRaw(raw(uid), mineHL, MODULE_DATA, HL.NOW));
    const who = (pred) => studs.filter(pred).map((s) => s.uid).sort();
    assert.equal(MC.countActiveThisWeek(studs, HL.NOW), HL.EXPECT.active7.length, 'Mission Control');
    assert.equal(MC.activeThisWeek(studs, HL.NOW).active, HL.EXPECT.active7.length, 'Mission Control\'s "Active this week" tile');
    assert.deepEqual(who((s) => M.isActive(MC.learnerRecord(s), HL.NOW, 7)), HL.EXPECT.active7);
    assert.deepEqual(who((s) => M.isNew(MC.learnerRecord(s), HL.NOW, 7)), HL.EXPECT.new7);
    assert.deepEqual(who((s) => M.isNew(MC.learnerRecord(s), HL.NOW, 30)), HL.EXPECT.new30);
    // The Friday email (weekly-report.js over functions/shared/mc-derive.mjs)
    const w = await email(HL);
    assert.equal(w.active, HL.EXPECT.active7.length, 'the Friday email');
    assert.equal(w.n, HL.UIDS.length);
});

/* ── La Habana's mastery rule (AA-74): the first written rule for a historia ───── */

const H = require('./fixtures/metrics/la-habana.cjs');

test('La Habana: the registry rule is firstTryPuertas at least 3 of 4, with an evidence map; La selva, El Mundial and El Viaje have the same; other historias stay null', () => {
    const hab = registry.modules.find((m) => m.id === 'la-habana');
    assert.deepEqual(M.masteryRule(hab), { field: 'firstTryPuertas', atLeast: 3 });
    assert.ok(hab.evidence.filter((e) => e.event === 'choice').length === 4, 'one claim per Puerta, each proved by its choice event');
    const selva = registry.modules.find((m) => m.id === 'la-selva');
    assert.deepEqual(M.masteryRule(selva), { field: 'firstTryPuertas', atLeast: 3 });
    assert.equal(selva.evidence.filter((e) => e.event === 'choice').length, 4);
    // Its first version never wrote the field: finishing it was never an attempt this rule can read (AA-286).
    assert.equal(M.isMastered(selva, [{ lastUpdated: 1, completed: true, finalScore: 4, maxScore: 4 }]), false);
    assert.equal(M.isMastered(selva, [{ lastUpdated: 1, completed: true, finalScore: 1 }, { lastUpdated: 2, completed: true, finalScore: 3, firstTryPuertas: 3, v: 2 }]), true);
    const mundial = registry.modules.find((m) => m.id === 'el-mundial');
    assert.deepEqual(M.masteryRule(mundial), { field: 'firstTryPuertas', atLeast: 3 });
    assert.equal(mundial.evidence.filter((e) => e.event === 'choice').length, 4);
    assert.equal(M.isMastered(mundial, [{ lastUpdated: 1, completed: true, finalScore: 5, maxScore: 5 }]), false, 'its first version never wrote the field (AA-287)');
    const viaje = registry.modules.find((m) => m.id === 'el-viaje');
    assert.deepEqual(M.masteryRule(viaje), { field: 'firstTryPuertas', atLeast: 3 });
    assert.equal(viaje.evidence.filter((e) => e.event === 'choice').length, 4);
    assert.equal(M.isMastered(viaje, [{ lastUpdated: 1, completed: true, finalScore: 5, maxScore: 5 }]), false, 'its first version never wrote the field (AA-288)');
    for (const m of registry.modules.filter((x) => x.type === 'story' && !['la-habana', 'la-selva', 'el-mundial', 'el-viaje'].includes(x.id))) assert.equal(m.mastery, null, `${m.id} has no rule yet`);
});

test('La Habana isMastered: 3 of 4 masters, 2 of 4 finishes only, class-mode answers never count', () => {
    const hab = registry.modules.find((m) => m.id === 'la-habana');
    const p = (d, right, cls = false) => ({ lastUpdated: H.NOW - d * H.DAY, completed: true, finalScore: right, ...(cls ? {} : { firstTryPuertas: right }) });
    assert.equal(M.isMastered(hab, [p(1, 3)]), true, '3 of 4: mastered');
    assert.equal(M.isMastered(hab, [p(1, 4)]), true);
    assert.equal(M.isMastered(hab, [p(1, 2)]), false, '2 of 4: finished, not mastered');
    assert.equal(M.isFinished([p(1, 2)]), true);
    assert.equal(M.isMastered(hab, [p(1, 4, true)]), false, 'a class-mode play, even 4 of 4, is not the student\'s attempt');
    assert.equal(M.isMastered(hab, [p(5, 4, true), p(1, 3)]), true, 'the class-mode play is passed over; her own first play counts');
    assert.equal(M.isMastered(hab, [p(5, 1), p(1, 4)]), false, 'a later replay does not make it mastered');
    // A play saved before the rule (no firstTryPuertas) is passed over the same way.
    assert.equal(M.isMastered(hab, [{ lastUpdated: H.NOW - 9 * H.DAY, completed: true, finalScore: 4 }]), false);
});

// AA-267: the new La Habana has four other stops and the same bar. A score row says which version it was (`v`), and the
// first full attempt decides, whichever version that was.
test('La Habana, two versions: V2 is mastered at 3 of its 4; a V1 result is never raised or lowered by V2', () => {
    const hab = registry.modules.find((m) => m.id === 'la-habana');
    const p = (d, right, v) => ({ lastUpdated: H.NOW - d * H.DAY, completed: true, finalScore: right, maxScore: 4, firstTryPuertas: right, ...(v ? { v } : {}) });
    const live = (d, right) => ({ lastUpdated: H.NOW - d * H.DAY, completed: true, finalScore: right, maxScore: 4, v: 2 });
    for (const right of [0, 1, 2, 3, 4]) {
        assert.equal(M.isMastered(hab, [p(1, right)]), right >= 3, `V1, ${right} of 4`);
        assert.equal(M.isMastered(hab, [p(1, right, 2)]), right >= 3, `V2, ${right} of 4`);
        assert.equal(M.isMastered(hab, [p(9, right), p(1, 4 - right, 2)]), right >= 3, 'the V1 result stands');
    }
    assert.equal(M.isMastered(hab, [live(1, 4)]), false, 'a class that voted: not the student\'s own attempt');
});

test('La Habana: Insider Learning (the rollup) and Mission Control show the same Mastered from one fixture', () => {
    const out = compute(H.rollupRaw(), buildCatalog(registry), H.NOW);
    const row = out.modules.rows.find((r) => r.id === 'la-habana');
    assert.equal(row.mastery, true, 'Learning shows a Mastered column, not "not measured yet"');
    assert.equal(row.ranges['0'].learners, H.UIDS.length);
    assert.equal(row.ranges['0'].finished, H.EXPECT.finished.length);
    assert.equal(row.ranges['0'].mastered, H.EXPECT.mastered.length);
    assert.equal(out.modules.rows.find((r) => r.id === 'el-amanecer').mastery, false, 'another historia: not measured yet');
    const mineH = MC.assignmentForStudent(H.classroom, null, MODULE_DATA);
    const hRaw = (uid) => { const r = H.mcRaw(uid); return { ...r, gameSessions: MC.gameSessionsFromTelemetry(r.sessions) }; };
    const studs = H.UIDS.map((uid) => MC.studentFromRaw(hRaw(uid), mineH, MODULE_DATA, H.NOW));
    const it = MC.itemFromRegistry(registry.modules.find((m) => m.id === 'la-habana'), 'la-habana', MODULE_DATA);
    assert.deepEqual(it.mastery, { field: 'firstTryPuertas', atLeast: 3 });
    const who = (pred) => studs.filter(pred).map((s) => s.uid).sort();
    assert.deepEqual(who((s) => MC.itemStatus(s, it).mastered === true), H.EXPECT.mastered);
    assert.deepEqual(who((s) => MC.itemStatus(s, it).mastered === false), H.EXPECT.finished.filter((u) => !H.EXPECT.mastered.includes(u)));
});

// THE HAPPY PATH (MH1, AA-138): one definition per stage, a funnel that never grows.
test('MH1: teacherPath finds each stage; a second assignment counts only within 14 days of first results', async () => {
    const MP = await import('../public/js/metrics.js');
    const D = MP.DAY, NOW = Date.UTC(2026, 11, 19);
    const t = MP.teacherPath({ signUpMs: NOW - 30 * D, previewMs: NOW - 31 * D, studentMs: NOW - 25 * D, resultsMs: NOW - 20 * D, assignedMs: [NOW - 28 * D, NOW - 10 * D], lastActiveMs: NOW - 2 * D }, NOW);
    assert.deepEqual([t.try, t.in, t.results, t.second, t.habit], [NOW - 31 * D, NOW - 25 * D, NOW - 20 * D, NOW - 10 * D, NOW - 2 * D]);
    assert.equal(MP.teacherPath({ studentMs: NOW - 25 * D, resultsMs: NOW - 20 * D, assignedMs: [NOW - 5 * D] }, NOW).second, null, '15 days after first results is too late');
    assert.equal(MP.teacherPath({ studentMs: 'unknown' }, NOW).try, 'unknown', 'straight to a class with students: tried it');
    assert.equal(MP.teacherPath({ previewMs: NOW - D }, NOW).in, null);
    assert.equal(MP.teacherPath({ studentMs: NOW - 25 * D, resultsMs: NOW - 20 * D, assignedMs: [NOW - 19 * D], lastActiveMs: NOW - 31 * D }, NOW).habit, null, 'not active in 30 days');
});

test('MH1: studentPath: a second finish in ANOTHER visit within 14 days is Come back; saving and unassigned lessons', async () => {
    const MP = await import('../public/js/metrics.js');
    const D = MP.DAY, T0 = Date.UTC(2026, 11, 1);
    const s = MP.studentPath({ startMs: T0, finishes: [{ ms: T0 + 20 * 60000, visit: 'a' }, { ms: T0 + 25 * 60000, visit: 'a' }, { ms: T0 + 3 * D, visit: 'b' }], saved: true, unassignedMs: T0 + D });
    assert.deepEqual([s.start, s.finish, s.save, s.back, s.own], [T0, T0 + 20 * 60000, 'unknown', T0 + 3 * D, T0 + D]);
    assert.equal(MP.studentPath({ startMs: T0, finishes: [{ ms: T0 + 60000, visit: 'a' }, { ms: T0 + 2 * D, visit: 'a' }] }).back, null, 'the same visit is not coming back');
    assert.equal(MP.studentPath({ startMs: T0, finishes: [{ ms: T0 + 60000, visit: 'a' }, { ms: T0 + 15 * D, visit: 'b' }] }).back, null, 'after 14 days');
    assert.equal(MP.studentPath({ startMs: T0, finishes: [{ ms: T0 + 60000, visit: 'a' }] }).save, null, 'not saved');
});

test('MH1: pathDays + pathFold: a funnel per range, counts only, gaps as medians; few under 10', async () => {
    const MP = await import('../public/js/metrics.js');
    const D = MP.DAY, T0 = Date.UTC(2026, 11, 1);
    const people = [
        { start: T0, finish: T0 + 10 * 60000, save: 'unknown', back: T0 + 2 * D, own: T0 + 5 * D },
        { start: T0, finish: T0 + 30 * 60000, save: null, back: T0 + 3 * D, own: null },
        { start: T0 + D, finish: null, save: null, back: null, own: T0 + D },
        { start: null, finish: null, save: null, back: null, own: null },
    ];
    const days = MP.pathDays(MP.STUDENT_PATH, people);
    assert.deepEqual(Object.keys(days).sort(), ['2026-12-01', '2026-12-02'], 'by the day of the first stage; nobody with no stage');
    assert.ok(!JSON.stringify(days).includes('uid'), 'no uid');
    const f = MP.pathFold(MP.STUDENT_PATH, days);
    assert.deepEqual(f.map((x) => x.n), [3, 2, 1, 1, 1], 'the funnel');
    assert.deepEqual(f.map((x) => x.any), [3, 2, 1, 2, 2], 'reached on its own');
    assert.deepEqual(f.map((x) => x.pctPrev), [null, 67, 50, 100, 100]);
    assert.equal(f[1].med, 20, 'median minutes to the first finish: 10 and 30');
    assert.ok(f.every((x) => x.few), 'under 10');
    assert.deepEqual(MP.pathFold(MP.STUDENT_PATH, days, '2026-12-02', '2026-12-02').map((x) => x.n), [1, 0, 0, 0, 0], 'a one-day range');
    for (const stages of [MP.TEACHER_PATH, MP.STUDENT_PATH]) assert.equal(stages.length, 5);
});
