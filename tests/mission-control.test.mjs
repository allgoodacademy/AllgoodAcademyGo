// Unit tests for Mission Control's shaping layer (public/mission-control/derive.js).
//
// These cover the mistakes that are invisible on the page but wrong on a teacher's screen:
// a 1-based scenarioIndex read as 0-based, a lab's highestUnlocked read as a step count, a
// student's real position taken from whichever source answered first rather than the highest,
// and a status that quietly leaves someone who never started looking fine.
//
// Run with: node --test tests/mission-control.test.mjs   (or `npm run test:mission-control`)
import test from 'node:test';
import assert from 'node:assert/strict';

import {
    DAY, toMillis, relativeTime, initialsOf, stepFromProgress, bestScore,
    attemptsByStep, buildStudent, topicProgress, topicsLabel, studentFlags, firstTriesOf, flagCounts, flagLabels, FLAG_WORDS, classAverage, countActiveThisWeek, choiceTextFor,
    gameSessionsFromTelemetry, summarizeGameSessions,
    buildCatalog, assignmentSummary, packLabel, packForGame, routingTargetsFor, formatList,
    classGameStats, WEAK_SKILL_MIN_PLAYERS,
    stallPoints, othersStalledAt, stuckModule, attentionList,
    perStepTiming, STEP_GAP_CEILING_MS,
    MODULE_MINUTES, GAME_MINUTES,
    effectiveAssignment, unionAssigned, hasAnyExtras, extrasFromDoc,
    choiceTag, choicesFor, drillLesson, drillChallenge, drillGame, drillSim, simProgress,
    worthFiveMinutes, checkInReason, capRoster, activeMsThisWeek, choiceLevelRows,
    itemFromRegistry, itemStatus, assignmentForStudent, studentFromRaw, drillFor, weekForClass,
    skillSplits, reteachFirst, gradedFirstPass, skillTotalsOnly, SKILL_MIN_STUDENTS, SKILL_RETEACH_BELOW,
} from '../public/mission-control/derive.js';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { MODULE_DATA } from '../public/mission-control/module-data.js';

const NOW = Date.parse('2026-03-10T12:00:00Z');
const daysAgo = (n) => NOW - n * DAY;

test('toMillis normalises every timestamp shape Firestore can hand back', () => {
    assert.equal(toMillis(null), 0);
    assert.equal(toMillis(undefined), 0);
    assert.equal(toMillis({ toMillis: () => 1234 }), 1234);
    assert.equal(toMillis({ seconds: 2 }), 2000);
    assert.equal(toMillis(new Date(5000)), 5000);
    assert.equal(toMillis(7000), 7000);
    assert.equal(toMillis('2026-03-10T12:00:00Z'), NOW);
    // An unparseable value must become 0, not NaN: NaN poisons the Math.max() that
    // computes "last active" and would blank the figure for the whole row.
    assert.equal(toMillis('not a date'), 0);
    assert.equal(toMillis(NaN), 0);
});

test('relativeTime reads the way a teacher expects', () => {
    assert.equal(relativeTime(0, NOW), 'never');
    assert.equal(relativeTime(NOW - 30 * 1000, NOW), 'just now');
    assert.equal(relativeTime(NOW - 5 * 60 * 1000, NOW), '5 min ago');
    assert.equal(relativeTime(NOW - 60 * 60 * 1000, NOW), '1 hour ago');
    assert.equal(relativeTime(daysAgo(1), NOW), 'yesterday');
    assert.equal(relativeTime(daysAgo(5), NOW), '5 days ago');
});

test('initialsOf handles one word, many words and nothing at all', () => {
    assert.equal(initialsOf('Zara Okoye'), 'ZO');
    assert.equal(initialsOf('Theo'), 'T');
    assert.equal(initialsOf('Ana Maria Diallo Santos'), 'AM');
    assert.equal(initialsOf(''), '?');
    assert.equal(initialsOf(null), '?');
});

test('stepFromProgress reads a lab and the Challenge by their own conventions', () => {
    // highestUnlocked is 0-indexed: 0 means Case 1 is merely open, so the step is 1.
    assert.equal(stepFromProgress({ highestUnlocked: 0 }), 1);
    assert.equal(stepFromProgress({ highestUnlocked: 3 }), 4);
    // The Challenge counts answered scenarios instead.
    assert.equal(stepFromProgress({ answeredScenarioScores: { 1: 3, 2: 0, 3: 1 } }), 3);
    assert.equal(stepFromProgress(null), 0);
    assert.equal(stepFromProgress({}), 0);
});

test('bestScore prefers percentage and stays null for labs, which write no score', () => {
    assert.equal(bestScore([]), null);
    assert.equal(bestScore([{ completed: true }]), null, 'a lab completion must not read as 0%');
    assert.equal(bestScore([{ finalScore: 72 }, { percentage: 88 }]), 88);
    assert.equal(bestScore([{ finalScore: 0 }]), null, 'an abandoned run is not a score of 0');
});

test('attemptsByStep normalises the Challenge (1-based) and labs (0-based) to the same rows', () => {
    const ddc = MODULE_DATA.ddc;
    const si = MODULE_DATA['social-intelligence'];
    assert.equal(ddc.indexBase, 1);
    assert.equal(si.indexBase, 0);

    // Challenge scenario 1 is step index 0, and its LAST scenario is step index
    // stepsTotal - 1. Read off the module's own step count rather than written as a literal:
    // this assertion used to hardcode scenario 30 / step 29, and went stale — and started
    // throwing rather than failing cleanly — when the Challenge was cut to 28 scenarios.
    const lastScenario = ddc.stepsTotal;            // 1-based, so the last index IS the total
    const a = attemptsByStep(ddc, [{ scenarioIndex: 1, choiceIndex: 2 }, { scenarioIndex: lastScenario, choiceIndex: 0 }]);
    assert.equal(a[0].length, 1);
    assert.equal(a[ddc.stepsTotal - 1].length, 1);
    assert.equal(a[1], undefined);

    // One past the end is dropped, not folded onto the last step.
    assert.deepEqual(attemptsByStep(ddc, [{ scenarioIndex: lastScenario + 1 }]), {});

    // Lab Case 2 is written as scenarioIndex 1 and is step index 1.
    const b = attemptsByStep(si, [{ scenarioIndex: 1, choiceIndex: 2 }]);
    assert.equal(b[1].length, 1);
    assert.equal(b[0], undefined);

    // Out-of-range and non-numeric indexes are dropped rather than rendered somewhere wrong.
    const c = attemptsByStep(si, [{ scenarioIndex: 99 }, { scenarioIndex: -3 }, { scenarioIndex: 'x' }, {}]);
    assert.deepEqual(c, {});
});

test('attemptsByStep keeps multi-item Cases together, oldest first', () => {
    const ps = MODULE_DATA['privacy-security'];
    const rows = [
        { scenarioIndex: 1, choiceIndex: 1, timestamp: 300 },
        { scenarioIndex: 1, choiceIndex: 0, timestamp: 100 },
        { scenarioIndex: 1, choiceIndex: 0, timestamp: 200 },
    ];
    const out = attemptsByStep(ps, rows);
    assert.equal(out[1].length, 3, 'a Case can hold several attempts (v1\'s Scam Sort graded each message)');
    assert.deepEqual(out[1].map((r) => r.timestamp), [100, 200, 300]);
});

/* ── buildStudent ─────────────────────────────────────────────────────────── */
const assigned = ['ddc', 'social-intelligence'];
const base = { row: { uid: 'u1', displayName: 'Zara Okoye' }, assigned, moduleData: MODULE_DATA };

test('buildStudent takes the highest step any source can prove', () => {
    // sessions say Case 2, module_progress says Case 5 was cleared (highestUnlocked 4).
    // Reading the lower one would send a teacher chasing a student who is not behind.
    const s = buildStudent({
        ...base,
        sessions: [{ module: 'social-intelligence', maxStep: 2, activeMs: 60000, lastSeenAt: daysAgo(1) }],
        progress: { 'social-intelligence': { highestUnlocked: 4, lastUpdated: daysAgo(1) } },
    }, NOW);
    assert.equal(s.modules['social-intelligence'].maxStep, 5);
});

test('buildStudent still reports progress when sessions cannot be read', () => {
    // The degraded path: firestore.rules #10 is admin-only today, so a teacher sees no
    // sessions at all. Everything except time on task must still be right.
    const s = buildStudent({
        ...base,
        sessions: [],
        progress: { 'social-intelligence': { highestUnlocked: 3, lastUpdated: daysAgo(2) } },
    }, NOW);
    assert.equal(s.modules['social-intelligence'].maxStep, 4);
    assert.equal(s.modules['social-intelligence'].activeMs, 0);
    assert.equal(s.lastActive, daysAgo(2));
    // Quiet follows metrics.js: module progress alone is not a learning action (AA-77).
    assert.equal(s.quiet, true);
});

test('buildStudent marks a completed module full even if no step was ever recorded', () => {
    const s = buildStudent({
        ...base,
        scores: [{ gameName: 'Social Intelligence', completed: true, lastUpdated: daysAgo(1) }],
    }, NOW);
    const m = s.modules['social-intelligence'];
    assert.equal(m.completed, true);
    assert.equal(m.maxStep, m.meta.stepsTotal);
    assert.equal(m.pct, 100);
});

test('buildStudent never lets a step run past the module length', () => {
    const s = buildStudent({
        ...base,
        sessions: [{ module: 'social-intelligence', maxStep: 999 }],
    }, NOW);
    assert.equal(s.modules['social-intelligence'].maxStep, MODULE_DATA['social-intelligence'].stepsTotal);
    assert.equal(s.modules['social-intelligence'].pct, 100);
});

test('buildStudent routes each module’s documents by gameName, not by position', () => {
    const s = buildStudent({
        ...base,
        scores: [
            { gameName: 'Digital Decisions Challenge', percentage: 88, completed: true, lastUpdated: daysAgo(1) },
            { gameName: 'Social Intelligence', completed: false, lastUpdated: daysAgo(1) },
        ],
        attempts: [
            { gameName: 'Digital Decisions Challenge', scenarioIndex: 1, choiceIndex: 2, score: 3 },
            { gameName: 'Social Intelligence', scenarioIndex: 1, choiceIndex: 0, score: 0 },
        ],
    }, NOW);
    assert.equal(s.modules.ddc.score, 88);
    assert.equal(s.modules['social-intelligence'].score, null);
    assert.equal(s.modules.ddc.attempts[0][0].choiceIndex, 2);
    assert.equal(s.modules['social-intelligence'].attempts[1][0].choiceIndex, 0);
    assert.equal(s.modules.ddc.attempts[1], undefined, 'a lab attempt must not land in the Challenge');
});

test('buildStudent aggregates the overall figures across assigned modules only', () => {
    const s = buildStudent({
        ...base,
        scores: [
            { gameName: 'Digital Decisions Challenge', completed: true, percentage: 90, lastUpdated: daysAgo(1) },
            // A module the classroom has NOT assigned must not count toward completion.
            { gameName: 'Privacy & Security', completed: true, lastUpdated: daysAgo(1) },
        ],
    }, NOW);
    assert.equal(s.completedCount, 1);
    assert.equal(s.allDone, false);
    assert.equal(Object.keys(s.modules).length, 2);
});

test('overall completion weights each assigned module equally, not by step count', () => {
    // The Challenge is 30 scenarios and Social Intelligence is 7 Cases. Finishing the lab
    // outright and not opening the Challenge is half the assigned work, not 19% of it.
    const s = buildStudent({
        ...base,
        scores: [{ gameName: 'Social Intelligence', completed: true, lastUpdated: daysAgo(1) }],
    }, NOW);
    assert.equal(s.modules['social-intelligence'].pct, 100);
    assert.equal(s.modules.ddc.pct, 0);
    assert.equal(s.pct, 50);
});

test('buildStudent handles a student with no records at all', () => {
    const s = buildStudent(base, NOW);
    assert.equal(s.pct, 0);
    assert.equal(s.lastActive, 0);
    assert.equal(s.completedCount, 0);
    // Never started: Quiet, with "Hasn't started yet" as the detail, not a third status.
    assert.equal(s.quiet, true);
    assert.equal(s.neverStarted, true);
    assert.equal(s.struggling, false);
    assert.equal(s.name, 'Zara Okoye');
});

test('buildStudent falls back to a neutral name rather than showing nothing', () => {
    const s = buildStudent({ ...base, row: { uid: 'u2' } }, NOW);
    assert.equal(s.name, 'Agent Learner');
    assert.equal(s.initials, 'AL');
});

test('classAverage covers only scored modules and returns null when there are none', () => {
    const a = buildStudent({ ...base, scores: [{ gameName: 'Digital Decisions Challenge', percentage: 80, lastUpdated: NOW }] }, NOW);
    const b = buildStudent({ ...base, row: { uid: 'u3', displayName: 'B B' }, scores: [{ gameName: 'Digital Decisions Challenge', percentage: 90, lastUpdated: NOW }] }, NOW);
    assert.equal(classAverage([a, b], assigned), 85);
    assert.equal(classAverage([buildStudent(base, NOW)], assigned), null);
    assert.equal(classAverage([], assigned), null);
});

test('countActiveThisWeek uses a seven-day window, on learning actions (metrics.js isActive)', () => {
    // A session or a saved score is a learning action; module progress alone is not (AA-77).
    const mk = (uid, d) => studentFromRaw({
        row: { uid, displayName: 'A B' }, scores: [], attempts: [], progress: {}, gameSessions: [],
        sessions: [{ uid, module: 'social-intelligence', startedAt: daysAgo(d), lastSeenAt: daysAgo(d), activeMs: 1000 }],
    }, assignmentForStudent({ assignedModules: assigned }, null, MODULE_DATA), MODULE_DATA, NOW);
    assert.equal(countActiveThisWeek([mk('a', 1), mk('b', 6), mk('c', 8)], NOW), 2);
    const progressOnly = studentFromRaw({ row: { uid: 'p', displayName: 'P' }, scores: [], attempts: [], sessions: [], gameSessions: [], progress: { 'social-intelligence': { highestUnlocked: 1, lastUpdated: daysAgo(1) } } }, assignmentForStudent({ assignedModules: assigned }, null, MODULE_DATA), MODULE_DATA, NOW);
    assert.equal(countActiveThisWeek([progressOnly], NOW), 0);
});

/* ── choice text ──────────────────────────────────────────────────────────── */
test('choiceTextFor returns the real wording from the module that owns it', () => {
    const step = MODULE_DATA.ddc.steps[0];
    assert.equal(choiceTextFor(step, { choiceIndex: 0 }), step.choices[0].text);
    assert.match(step.choices[0].text, /\S/);
});

test('choiceTextFor says so plainly rather than guessing when an index no longer exists', () => {
    const step = MODULE_DATA['social-intelligence'].steps[1];
    assert.match(choiceTextFor(step, { choiceIndex: 99 }), /no longer in this module/);
    assert.equal(choiceTextFor(step, {}), 'No choice recorded');
    // A Case with nothing to commit (Social Intelligence v2's Case 7 debrief) carries no options at all.
    assert.equal(MODULE_DATA['social-intelligence'].steps[6].choices, null);
    assert.match(choiceTextFor(MODULE_DATA['social-intelligence'].steps[6], { choiceIndex: 0 }), /no longer in this module/);
    // v2 Case 2's private-message pick reads back in words.
    assert.equal(choiceTextFor(step, { choiceIndex: 2 }), 'Message privately');
});

/* ── the generated data itself ────────────────────────────────────────────── */
test('every module’s generated data lines up with the module it came from', () => {
    for (const [id, m] of Object.entries(MODULE_DATA)) {
        assert.equal(m.steps.length, m.stepsTotal, `${id}: step count`);
        assert.ok(m.gameNames.length > 0, `${id}: gameNames`);
        assert.ok([0, 1].includes(m.indexBase), `${id}: indexBase`);
        for (const step of m.steps) {
            assert.ok(typeof step.title === 'string' && step.title.length, `${id}: every step needs a title`);
            if (step.choices) {
                assert.ok(step.choices.length > 0, `${id}: a graded step needs options`);
                for (const c of step.choices) assert.ok(typeof c.text === 'string' && c.text.length, `${id}: option text`);
            }
        }
    }
});

test('every lab Case wired with Telemetry.choice has choice text to render it with', () => {
    // Each of these is a (module, case) the labs now commit — if a CASE_CHOICES entry were
    // missing or nulled, the teacher would see "no longer in this module" for a live answer.
    const wired = {
        'social-intelligence': [1, 2, 3, 4, 5],
        'privacy-security': [1, 2, 3, 4],
        'professional-brand': [1, 2, 3, 4, 5],
        'digital-citizenship': [1, 2, 3, 4, 5],
    };
    for (const [id, cases] of Object.entries(wired)) {
        for (const i of cases) {
            const step = MODULE_DATA[id].steps[i];
            assert.ok(step, `${id} step ${i} exists`);
            assert.ok(step.choices && step.choices.length, `${id} Case ${i + 1} commits a choice but has no CASE_CHOICES entry`);
        }
    }
});


// --- the four standalone games, after they moved onto the shared telemetry pipe.
// They used to write their own documents to a root-level game_sessions collection; they now
// write ordinary telemetry session documents with a `summary` map. gameSessionsFromTelemetry
// is the whole of the difference, so everything Mission Control shows per game depends on it
// getting exactly these cases right.
const gameSession = (over = {}) => ({
    module: 'read-the-signal', sessionId: 'rts_1', startedAt: 100, lastSeenAt: 500,
    summary: { game: 'read-the-signal', scenariosPlayed: 10, correct: 7, categories: { phishing: { played: 5, correct: 2 } } },
    ...over,
});

test('a game session document is flattened into the shape the summary code consumes', () => {
    const [g] = gameSessionsFromTelemetry([gameSession()]);
    assert.equal(g.game, 'read-the-signal');
    assert.equal(g.id, 'rts_1');
    assert.equal(g.scenariosPlayed, 10);
    assert.equal(g.correct, 7);
    assert.equal(g.playedAt, 500, 'lastSeenAt is the closest thing to the old playedAt');
    assert.deepEqual(g.categories, { phishing: { played: 5, correct: 2 } });
    assert.equal(g.clickedDeeperLink, false);
});

test('a GoodBlock session is not a game session', () => {
    // Every module writes to the same collection now, so the filter is the only thing
    // keeping labs out of the games strip — and a lab has no summary to misread either.
    const out = gameSessionsFromTelemetry([
        { module: 'social-intelligence', sessionId: 'si_1', lastSeenAt: 5, activeMs: 900 },
        { module: 'ddc', sessionId: 'ddc_1', lastSeenAt: 6 },
    ]);
    assert.deepEqual(out, []);
});

test('a round still in progress is not counted as a play', () => {
    // complete() is what attaches the summary. Until then there are no numbers to show, and
    // counting it would inflate `plays` every time a student opened a game and wandered off.
    const out = gameSessionsFromTelemetry([
        gameSession({ summary: undefined }),
        gameSession({ sessionId: 'rts_2', summary: {} }),
    ]);
    assert.deepEqual(out, []);
});

test('startedAt stands in when a session was never flushed again', () => {
    const [g] = gameSessionsFromTelemetry([gameSession({ lastSeenAt: null })]);
    assert.equal(g.playedAt, 100);
});

test('the deeper-link click survives the move onto the session document', () => {
    // It used to be its own field on a game_sessions doc with its own update rule; it is
    // now part of the summary, written through Telemetry.summary().
    const [g] = gameSessionsFromTelemetry([gameSession({ summary: { ...gameSession().summary, clickedDeeperLink: true } })]);
    assert.equal(g.clickedDeeperLink, true);
});

test('two rounds in one tab are two plays, and the best one is the best score', () => {
    // Telemetry.restart() gives each replay its own session document precisely so this
    // holds; before it, a second round would have overwritten the first one's numbers.
    const rows = summarizeGameSessions(gameSessionsFromTelemetry([
        gameSession({ sessionId: 'rts_1', lastSeenAt: 500, summary: { scenariosPlayed: 10, correct: 4, categories: { phishing: { played: 6, correct: 1 } } } }),
        gameSession({ sessionId: 'rts_2', lastSeenAt: 900, summary: { scenariosPlayed: 10, correct: 9, categories: { phishing: { played: 4, correct: 4 }, social: { played: 6, correct: 5 } } } }),
    ]));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].plays, 2);
    assert.equal(rows[0].bestPct, 90);
    assert.equal(rows[0].lastPlayed, 900);
    assert.equal(rows[0].weakestCategory.name, 'phishing', 'summed across both rounds: 5 of 10');
});

/* ═════════════════════════════════════════════════════════════════════════════
   THE ASSIGNMENT CATALOG — Mission Control's picker is registry-driven

   The point of these: adding a GoodBlock to /data/modules-registry.json must make it
   assignable with no code change anywhere. The tests below run against the REAL registry
   file, not a fixture, so a registry entry that the catalog silently drops fails here.
   ═════════════════════════════════════════════════════════════════════════════ */
const REGISTRY = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8'));

test('buildCatalog groups every live lab and Challenge in the real registry by pack', () => {
    const cat = buildCatalog(REGISTRY.modules);
    const fromCatalog = cat.packs.flatMap((p) => p.items.map((i) => i.id)).sort();
    const expected = REGISTRY.modules
        .filter((m) => !m.retired && (m.type === 'lab' || m.type === 'challenge'))
        .map((m) => m.id).sort();
    assert.deepEqual(fromCatalog, expected, 'every live lab/Challenge must reach the picker');
    // Three real Lab Packs today, named — not slugs in front of a teacher.
    const names = cat.packs.map((p) => p.name);
    assert.ok(names.includes('Digital Decisions'));
    assert.ok(names.includes('Real World Ready'));
    assert.ok(names.includes('Room to Think'));
});

test('a retired module stays out of the picker but keeps its registry entry', () => {
    // No row is retired today (Jolene's Lemonade came back as a sim, AA-155), so the test adds one.
    const mods = REGISTRY.modules.concat([{ id: 'old-retired-lab', name: 'Old Lab', type: 'lab', pack: 'room-to-think', url: null, retired: true, skillTags: [], status: 'reviewed' }]);
    const retired = mods.filter((m) => m.retired).map((m) => m.id);
    assert.ok(retired.length > 0);
    const cat = buildCatalog(mods);
    const offered = [...cat.packs, ...cat.gamePacks].flatMap((p) => p.items.map((i) => i.id));
    for (const id of retired) assert.ok(!offered.includes(id), `${id} is retired and must not be assignable`);
});

test('a brand-new GoodBlock in the registry appears with NO change to the catalog code', () => {
    // This is the acceptance criterion for Ticket 2, asserted rather than demonstrated by
    // hand: the module below exists nowhere in this repo.
    const withNew = REGISTRY.modules.concat([{
        id: 'the-invented-block', name: 'The Invented Block', type: 'lab',
        pack: 'room-to-think', url: '/jsh/room-to-think-lab/the-invented-block/',
        blurb: 'A lesson that does not exist', durationMinutes: 25, skillTags: [], status: 'draft',
    }]);
    const cat = buildCatalog(withNew);
    const rtt = cat.packs.find((p) => p.slug === 'room-to-think');
    const found = rtt.items.find((i) => i.id === 'the-invented-block');
    assert.ok(found, 'a new registry entry must appear in its pack unprompted');
    assert.equal(found.name, 'The Invented Block');
    assert.equal(found.blurb, 'A lesson that does not exist');
    assert.equal(found.minutes, 25, "the registry's own durationMinutes wins over the fallback");
});

test('a module in an UNKNOWN pack still appears, under a readable name', () => {
    // A new Lab Pack must not need an edit to PACK_NAMES before its modules are assignable.
    const cat = buildCatalog(REGISTRY.modules.concat([{
        id: 'x1', name: 'X One', type: 'lab', pack: 'future-proof-lab', url: '/x/', skillTags: [],
    }]));
    const pack = cat.packs.find((p) => p.slug === 'future-proof-lab');
    assert.ok(pack, 'an unrecognised pack slug must still produce a group');
    assert.equal(pack.name, 'Future Proof Lab');
});

test('a Challenge renders inside its pack, last, marked as a capstone', () => {
    const cat = buildCatalog(REGISTRY.modules);
    for (const pack of cat.packs) {
        const caps = pack.items.filter((i) => i.isCapstone);
        for (const c of caps) {
            assert.equal(c.type, 'challenge');
            const idx = pack.items.indexOf(c);
            // Everything after a capstone must also be a capstone — i.e. capstones are last.
            assert.ok(pack.items.slice(idx).every((i) => i.isCapstone),
                `${c.id} must sort after the GoodBlocks it tests, in pack ${pack.slug}`);
        }
    }
    // The registry lists rwr-challenge BEFORE the Room to Think labs, so this ordering is
    // genuinely doing work and is not an accident of registry order.
    const rwr = cat.packs.find((p) => p.slug === 'real-world-ready');
    assert.equal(rwr.items[rwr.items.length - 1].id, 'rwr-challenge');
});

test('packLabel falls back to a title-cased slug and never shows a raw slug', () => {
    assert.equal(packLabel('digital-decisions'), 'Digital Decisions');
    assert.equal(packLabel('some_new-pack'), 'Some New Pack');
    assert.equal(packLabel(null), 'Standalone');
});

test('a game is grouped by the pack of the lab it routes into, not by a hardcoded map', () => {
    const live = REGISTRY.modules.filter((m) => !m.retired);
    const rts = live.find((m) => m.id === 'read-the-signal');
    assert.equal(rts.pack, null, 'fixture assumption: games carry no pack of their own');
    // Its defaultDestination is a Digital Decisions lab, so that is its pack for a teacher.
    assert.equal(packForGame(rts, live), 'digital-decisions');
    const mm = live.find((m) => m.id === 'money-moves');
    assert.equal(packForGame(mm, live), 'real-world-ready');

    const cat = buildCatalog(REGISTRY.modules);
    const gameIds = cat.gamePacks.flatMap((p) => p.items.map((i) => i.id)).sort();
    // `hidden` modules are dropped alongside `retired` — see buildCatalog(). They are live
    // and registered, but a teacher must not be able to assign them.
    assert.deepEqual(gameIds, live.filter((m) => m.type === 'game' && !m.hidden).map((m) => m.id).sort());
});

test('a hidden module is registered but appears nowhere a teacher can assign it', () => {
    // Pattern Lab is registered deliberately (so check-modules.js can validate it, and so a
    // future session does not read an unregistered live module as a bug and "fix" it by
    // surfacing it) and is equally deliberately absent from the Assign page. Absence by
    // omission would be untestable; absence by flag is this.
    const hidden = REGISTRY.modules.filter((m) => m.hidden && !m.retired);
    assert.ok(hidden.length, 'fixture assumption: the registry has at least one hidden module');

    const cat = buildCatalog(REGISTRY.modules);
    const assignableIds = new Set([
        ...cat.packs.flatMap((p) => p.items.map((i) => i.id)),
        ...cat.gamePacks.flatMap((p) => p.items.map((i) => i.id)),
        ...cat.simPacks.flatMap((p) => p.items.map((i) => i.id)),
    ]);
    for (const m of hidden) {
        assert.ok(!assignableIds.has(m.id), `hidden module "${m.id}" is assignable from Mission Control`);
    }

    // And it is the flag doing the work, not the entry happening to be malformed: clear the
    // flag on a copy and the same module becomes assignable again.
    const unhidden = REGISTRY.modules.map((m) => (m.hidden ? { ...m, hidden: false } : m));
    const catB = buildCatalog(unhidden);
    const idsB = new Set([
        ...catB.packs.flatMap((p) => p.items.map((i) => i.id)),
        ...catB.gamePacks.flatMap((p) => p.items.map((i) => i.id)),
        ...catB.simPacks.flatMap((p) => p.items.map((i) => i.id)),
    ]);
    for (const m of hidden) {
        assert.ok(idsB.has(m.id), `"${m.id}" stays out of the catalog with hidden:false — something other than the flag is excluding it, so the flag is not what is being tested`);
    }
});

test("a game's routing targets come from skillTags and the registry, not a hardcoded string", () => {
    const live = REGISTRY.modules.filter((m) => !m.retired);
    const rts = live.find((m) => m.id === 'read-the-signal');
    const targets = routingTargetsFor(rts, live);
    // Read the Signal's own categories are tagged onto real labs; those labs are the answer.
    assert.ok(targets.length >= 2, `expected several routing targets, got ${JSON.stringify(targets)}`);
    assert.ok(targets.includes('Privacy & Security'));
    // And the phrasing the Assign tab uses reads as a sentence.
    assert.match(formatList(targets), / or /);

    // Prove it is derived: retag a game and the targets move with it.
    const invented = { id: 'g9', name: 'G Nine', type: 'game', pack: null, url: '/g9/', skillTags: [{ framework: 'internal', code: 'money-decisions' }] };
    const moved = routingTargetsFor(invented, live);
    assert.notDeepEqual(moved, targets);
});

test('formatList joins one, two and many names the way a sentence would', () => {
    assert.equal(formatList([]), '');
    assert.equal(formatList(['A']), 'A');
    assert.equal(formatList(['A', 'B']), 'A or B');
    assert.equal(formatList(['A', 'B', 'C']), 'A, B or C');
});

test('assignmentSummary counts modules and games separately and totals real minutes', () => {
    const cat = buildCatalog(REGISTRY.modules);
    const empty = assignmentSummary({ modules: [], games: [], catalog: cat });
    assert.equal(empty.label, 'Nothing assigned yet');
    assert.equal(empty.minutes, 0);

    const four = ['social-intelligence', 'privacy-security', 'digital-citizenship', 'money-as-a-skill'];
    const s = assignmentSummary({ modules: four, games: ['read-the-signal'], catalog: cat });
    assert.equal(s.moduleCount, 4);
    assert.equal(s.gameCount, 1);
    // A game is ~8 minutes, not ~20 — the whole reason the two are counted apart.
    const expected = four.reduce((n, id) => {
        const e = REGISTRY.modules.find((m) => m.id === id);
        return n + (Number(e.durationMinutes) > 0 ? Number(e.durationMinutes) : MODULE_MINUTES);
    }, 0) + GAME_MINUTES;
    assert.equal(s.minutes, expected);
    assert.match(s.label, /^4 modules \+ 1 game assigned · about \d+ minutes of class time$/);
});

test('assignmentSummary ignores an assigned id that is no longer in the registry', () => {
    // A module removed from the registry must not crash the save bar or inflate its count.
    const cat = buildCatalog(REGISTRY.modules);
    const s = assignmentSummary({ modules: ['social-intelligence', 'a-module-that-was-deleted'], games: [], catalog: cat });
    assert.equal(s.moduleCount, 1);
});

test('one module reads "1 module", not "1 modules"', () => {
    const cat = buildCatalog(REGISTRY.modules);
    const s = assignmentSummary({ modules: ['privacy-security'], games: [], catalog: cat });
    assert.match(s.label, /^1 module assigned/);
    const g = assignmentSummary({ modules: [], games: ['money-moves'], catalog: cat });
    assert.match(g.label, /^1 game assigned · about 8 minutes/);
});

/* ═════════════════════════════════════════════════════════════════════════════
   CLASS-WIDE GAME RESULTS — the threshold is the point
   ═════════════════════════════════════════════════════════════════════════════ */
const gameRow = (id, cats, plays = 1) => ({
    id, meta: { name: id }, plays, bestPct: null, lastPlayed: 0,
    categoryTotals: cats, deeperLinkClicks: 0, sessions: [],
});

test('classGameStats pools accuracy across the class rather than averaging students', () => {
    const students = [
        { uid: 'a', games: [gameRow('read-the-signal', { permissions: { played: 40, correct: 20 } })] },
        { uid: 'b', games: [gameRow('read-the-signal', { permissions: { played: 4, correct: 4 } })] },
    ];
    const stats = classGameStats(students, { minPlayers: 1 });
    const g = stats.get('read-the-signal');
    assert.equal(g.players, 2);
    // Pooled: 24/44 = 55%. A per-student mean would be (50 + 100) / 2 = 75%, which would let
    // one four-scenario round outweigh a forty-scenario one.
    assert.equal(g.avgPct, 55);
});

test('a weakest-skill claim is WITHHELD below the player threshold, not guessed at', () => {
    const two = [
        { uid: 'a', games: [gameRow('money-moves', { 'long-term': { played: 5, correct: 1 } })] },
        { uid: 'b', games: [gameRow('money-moves', { 'long-term': { played: 5, correct: 1 } })] },
    ];
    const g = classGameStats(two).get('money-moves');
    assert.equal(g.players, 2);
    assert.equal(g.enoughPlayers, false);
    assert.equal(g.weakestCategory, null, 'two players must not name the class\'s weakest skill');
    // The number that IS supportable — how many played — is still reported.
    assert.equal(g.avgPct, 20);
});

test('...and is stated once enough different students have played', () => {
    const many = Array.from({ length: WEAK_SKILL_MIN_PLAYERS }, (_, i) => ({
        uid: `s${i}`,
        games: [gameRow('money-moves', {
            'long-term': { played: 4, correct: 1 },
            budgeting: { played: 4, correct: 4 },
        })],
    }));
    const g = classGameStats(many).get('money-moves');
    assert.equal(g.enoughPlayers, true);
    assert.equal(g.weakestCategory.name, 'long-term');
    assert.equal(g.weakestCategory.accuracy, 25);
});

test('players counts STUDENTS, not sessions — three rounds by one student is one player', () => {
    const one = [{ uid: 'a', games: [gameRow('the-rumor-mill', { accuracy: { played: 30, correct: 10 } }, 3)] }];
    const g = classGameStats(one, { minPlayers: 2 }).get('the-rumor-mill');
    assert.equal(g.players, 1);
    assert.equal(g.plays, 3);
    assert.equal(g.enoughPlayers, false, 'replaying alone must not clear a threshold about people');
});

test('a game nobody played is simply absent from the stats', () => {
    assert.equal(classGameStats([{ uid: 'a', games: [] }]).size, 0);
});

/* ═════════════════════════════════════════════════════════════════════════════
   STALL COHORTS and NEEDS-YOUR-ATTENTION
   ═════════════════════════════════════════════════════════════════════════════ */
const stu = (uid, name, mods, extra = {}) => ({
    uid, name, modules: mods, quiet: false, struggling: false, allDone: false, lastActive: NOW, games: [], ...extra,
});
const mod = (id, maxStep, completed = false, opens = 1, stepsTotal = 7) => ({
    id, meta: { name: id, stepsTotal }, maxStep, completed, opens, activeMs: 0, attempts: {}, sessions: [],
});

test('stallPoints groups students by the exact step they are sitting on', () => {
    const students = [
        stu('a', 'A', { 'money-as-a-skill': mod('money-as-a-skill', 4) }),
        stu('b', 'B', { 'money-as-a-skill': mod('money-as-a-skill', 4) }),
        stu('c', 'C', { 'money-as-a-skill': mod('money-as-a-skill', 6) }),
        stu('d', 'D', { 'money-as-a-skill': mod('money-as-a-skill', 7, true) }),
        stu('e', 'E', { 'money-as-a-skill': mod('money-as-a-skill', 0) }),
    ];
    const stalls = stallPoints(students, ['money-as-a-skill']);
    // maxStep 4 means sitting on step INDEX 3.
    assert.deepEqual(stalls['money-as-a-skill'][3], ['a', 'b']);
    assert.deepEqual(stalls['money-as-a-skill'][5], ['c']);
    // A finished student is not stalled, and a student who never started is not "stalled at
    // step 0" — that would report a phantom cohort.
    assert.equal(stalls['money-as-a-skill'][6], undefined);
    assert.equal(stalls['money-as-a-skill'][-1], undefined);
    assert.ok(!Object.values(stalls['money-as-a-skill']).some((l) => l.includes('d') || l.includes('e')));
});

test('othersStalledAt excludes the student being viewed, and returns 0 when alone', () => {
    const students = [
        stu('a', 'A', { m: mod('m', 4) }),
        stu('b', 'B', { m: mod('m', 4) }),
        stu('c', 'C', { m: mod('m', 4) }),
        stu('z', 'Z', { m: mod('m', 2) }),
    ];
    const stalls = stallPoints(students, ['m']);
    assert.equal(othersStalledAt(stalls, 'm', 3, 'a'), 2, 'the mockup\'s "two other students" line');
    assert.equal(othersStalledAt(stalls, 'm', 1, 'z'), 0, 'alone at a step means no reteach signal');
    // Never true for a module or step nobody is on.
    assert.equal(othersStalledAt(stalls, 'nope', 3, 'a'), 0);
    assert.equal(othersStalledAt(stalls, 'm', 99, 'a'), 0);
});

test('stuckModule picks the started-and-unfinished module they got furthest into', () => {
    const s = stu('a', 'A', {
        one: mod('one', 2, false, 1),
        two: mod('two', 5, false, 1),
        three: mod('three', 7, true),
        four: mod('four', 0),
    });
    assert.equal(stuckModule(s, ['one', 'two', 'three', 'four']).id, 'two');
    // Nothing started means nothing to be stuck on.
    assert.equal(stuckModule(stu('b', 'B', { four: mod('four', 0) }), ['four']), null);
});

test('...and breaks a tie toward the module they have opened most', () => {
    const s = stu('a', 'A', { one: mod('one', 4, false, 1), two: mod('two', 4, false, 3) });
    assert.equal(stuckModule(s, ['one', 'two']).id, 'two');
});

test('attentionList is EMPTY when nobody needs anything', () => {
    const fine = [stu('a', 'A', { m: mod('m', 3) })];
    assert.deepEqual(attentionList(fine, ['m'], NOW), []);
});

test('attentionList orders both, then quiet, then struggling, then ready-for-more', () => {
    const students = [
        stu('c', 'Cleared', { m: mod('m', 7, true) }, { allDone: true }),
        stu('s', 'Stuck', { m: mod('m', 4) }, { struggling: true, firstTries: { right: 1, of: 4 } }),
        stu('b', 'Behind', { m: mod('m', 4, false, 3) }, { quiet: true, lastActive: daysAgo(5) }),
        stu('a', 'Absent', { m: mod('m', 3) }, { quiet: true, struggling: true, lastActive: daysAgo(9), firstTries: { right: 0, of: 3 } }),
    ];
    const rows = attentionList(students, ['m'], NOW);
    assert.deepEqual(rows.map((r) => r.severity), ['both', 'quiet', 'struggling', 'all-done']);
    assert.deepEqual(rows.map((r) => [r.quiet, r.struggling]), [[true, true], [true, false], [false, true], [false, false]]);
});

test('a quiet row states the facts: never started, or days silent and where they stopped', () => {
    const never = attentionList([stu('a', 'A', { m: mod('m', 0) }, { quiet: true, neverStarted: true, lastActive: 0 })], ['m'], NOW);
    assert.equal(never[0].fact.kind, 'never-started');
    assert.equal(checkInReason(never[0]), "Hasn't started yet");

    const silent = attentionList([stu('b', 'B', { 'money-as-a-skill': mod('money-as-a-skill', 4, false, 3) }, { quiet: true, lastActive: daysAgo(9) })], ['money-as-a-skill'], NOW);
    assert.equal(silent[0].fact.days, 9);
    assert.deepEqual(silent[0].fact.stuck, { moduleName: 'money-as-a-skill', step: 4, stepsTotal: 7, opens: 3 });
    assert.equal(checkInReason(silent[0]), 'Stopped at step 4 of 7 in money-as-a-skill, 3 sessions in a row · No activity in 9 days');
});

test('a struggling row keeps "Stopped at" as its detail and adds the first tries', () => {
    const rows = attentionList([stu('b', 'B', { m: mod('m', 4) }, { struggling: true, firstTries: { right: 1, of: 5 } })], ['m'], NOW);
    assert.equal(rows[0].fact.days, null, 'not quiet: no days-silent part');
    assert.equal(checkInReason(rows[0]), 'Stopped at step 4 of 7 in m · 1 of 5 right on the first try');
});

test('an all-done row offers assigning more, not a check-in', () => {
    const rows = attentionList([stu('c', 'C', { m: mod('m', 7, true) }, { allDone: true })], ['m'], NOW);
    assert.equal(rows[0].action, 'assign-more');
    assert.equal(rows[0].fact.count, 1);
});

/* ── QUIET AND STRUGGLING (AA-81): the two flags, from metrics.js ── */
{
    const PS = MODULE_DATA['privacy-security'];
    const psRow = (uid, extra = {}) => ({
        row: { uid, displayName: `Nick ${uid}` }, assigned: ['privacy-security'], moduleData: MODULE_DATA,
        scores: [{ gameName: 'Privacy & Security', lastUpdated: daysAgo(0), completed: false }], ...extra,
    });
    // One graded first try per Case, version 2 (the current build), oldest first.
    const tries = (scores, at = daysAgo(0)) => scores.map((score, i) => ({
        gameName: 'Privacy & Security', scenarioIndex: i + PS.indexBase, choiceIndex: 0, score, labVersion: PS.labVersion, timestamp: at + i,
    }));

    test('every Privacy & Security first try wrong today: Struggling, not on track', () => {
        const s = buildStudent(psRow('u', { attempts: tries([0, 0, 0, 0]) }), NOW);
        assert.equal(s.quiet, false, 'active today');
        assert.equal(s.struggling, true);
        assert.deepEqual(s.firstTries, { right: 0, of: 4 });
        assert.deepEqual(flagLabels(s), ['Needs support']);
        assert.equal(attentionList([s], ['privacy-security'], NOW)[0].severity, 'struggling');
    });

    test('silent for 5 days with good accuracy: Quiet only', () => {
        const s = buildStudent(psRow('u', {
            scores: [{ gameName: 'Privacy & Security', lastUpdated: daysAgo(5), completed: false }],
            attempts: tries([3, 3, 3, 0], daysAgo(5)),
        }), NOW);
        assert.equal(s.quiet, true);
        assert.equal(s.struggling, false);
        assert.deepEqual(flagLabels(s), ['Quiet']);
    });

    test('silent and mostly wrong: both labels', () => {
        const s = buildStudent(psRow('u', {
            scores: [{ gameName: 'Privacy & Security', lastUpdated: daysAgo(6), completed: false }],
            attempts: tries([0, 1, 3, 0], daysAgo(6)),
        }), NOW);
        assert.deepEqual(flagLabels(s), ['Quiet', 'Needs support']);
        assert.equal(attentionList([s], ['privacy-security'], NOW)[0].severity, 'both');
    });

    test('exactly 50% after 4 tries is not Struggling; 2 tries are too few to say', () => {
        assert.equal(buildStudent(psRow('u', { attempts: tries([3, 3, 0, 0]) }), NOW).struggling, false);
        assert.equal(buildStudent(psRow('u', { attempts: tries([0, 0]) }), NOW).struggling, false);
        assert.equal(buildStudent(psRow('u', { attempts: tries([3, 0, 0]) }), NOW).struggling, true);
    });

    test('only the FIRST try counts: a replay that gets it right does not undo a miss', () => {
        const first = tries([0, 0, 0]);
        const replays = tries([3, 3, 3], daysAgo(0) + 100).map((a) => ({ ...a, replay: true }));
        const s = buildStudent(psRow('u', { attempts: [...first, ...replays] }), NOW);
        assert.deepEqual(s.firstTries, { right: 0, of: 3 });
        assert.equal(s.struggling, true);
    });

    test('a student who finished everything is All done, not Quiet', () => {
        const s = buildStudent(psRow('u', { scores: [{ gameName: 'Privacy & Security', lastUpdated: daysAgo(20), completed: true }] }), NOW);
        assert.equal(s.allDone, true);
        assert.equal(s.quiet, false);
    });

    test('Struggling reads assigned stories (first-try Puertas) and simulations (predictions), never Present mode', () => {
        const SIM = { id: 'water-cycle', name: 'Where rain comes from', type: 'sim', stream: 'water-cycle', eventPrefix: 'wc', stepsTotal: 6 };
        const STORY = { id: 'el-viaje', name: 'El Viaje', type: 'story', stream: 'espanol', stepsTotal: 12 };
        const items = { 'water-cycle': itemFromRegistry(SIM, 'water-cycle', MODULE_DATA), 'el-viaje': itemFromRegistry(STORY, 'el-viaje', MODULE_DATA) };
        const ev = (module, event, meta, ts) => ({ module, stream: module === 'el-viaje' ? 'espanol' : 'water-cycle', event, meta, ts });
        const events = [
            ev('el-viaje', 'choice', { category: 'gate', scenarioIndex: 1, score: 0 }, daysAgo(1)),
            ev('el-viaje', 'choice', { category: 'gate', scenarioIndex: 1, score: 1 }, daysAgo(0)),   // a replay: not the first try
            ev('el-viaje', 'choice', { category: 'gate', scenarioIndex: 2, score: 0 }, daysAgo(1)),
            ev('water-cycle', 'wc_reveal', { step: 3, matched: false }, daysAgo(1)),
            ev('water-cycle', 'wc_reveal', { step: 4, matched: true, mode: 'class' }, daysAgo(1)),   // the class's answer
        ];
        const r = { row: { uid: 'u', displayName: 'U' }, scores: [], attempts: [], progress: {}, gameSessions: [], events,
            sessions: [{ uid: 'u', module: 'el-viaje', startedAt: daysAgo(1), lastSeenAt: daysAgo(1) }] };
        const mine = assignmentForStudent({ assignedModules: ['el-viaje'], assignedSims: ['water-cycle'] }, null, MODULE_DATA);
        const s = studentFromRaw(r, mine, MODULE_DATA, NOW, (id) => items[id] || null);
        assert.deepEqual(s.firstTries, { right: 0, of: 3 });
        assert.equal(s.struggling, true);
        assert.equal(s.quiet, false);
        // Without itemFor only the step-tracked modules are read.
        assert.deepEqual(studentFromRaw(r, mine, MODULE_DATA, NOW).firstTries, { right: 0, of: 0 });
        assert.equal(firstTriesOf(s, (id) => items[id] || null).length, 3);
    });

    test('flagCounts counts a student who is both in both', () => {
        assert.deepEqual(flagCounts([{ quiet: true, struggling: true }, { quiet: true }, { struggling: false }]), { quiet: 2, struggling: 1 });
    });

    test('the words a teacher reads: plain, no blame, never "at risk" or "needs attention"', () => {
        assert.equal(FLAG_WORDS.quiet.label, 'Quiet');
        assert.equal(FLAG_WORDS.struggling.label, 'Needs support', 'William, AA-81: the teacher-facing label; the code keeps `struggling`');
        assert.equal(FLAG_WORDS.struggling.explain, 'Got fewer than half right on the first try, out of 3 or more.');
        for (const w of Object.values(FLAG_WORDS)) assert.doesNotMatch(`${w.label} ${w.explain}`, /risk|attention|behind|fail|lazy|grade/i);
    });

    test('no needs-attention / at-risk wording is left where a teacher reads it', () => {
        for (const f of ['../public/mission-control/teacher.js', '../public/mission-control/derive.js', '../public/dashboard/showcase-teacher.js', '../functions/email-templates.js']) {
            const src = readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
            assert.doesNotMatch(src, /needs-attention|at-risk|needs attention|at risk/i, f);
            // "Struggling" is the code's name only: no teacher-facing string says it.
            assert.doesNotMatch(src, /['`"][^'`"\n]*\bStruggling\b[^'`"\n]*['`"]/, `${f} shows "Struggling" to a teacher`);
        }
    });

    test('studentFlags defaults to the record studentFromRaw keeps', () => {
        const s = { raw: { sessions: [{ lastSeenAt: daysAgo(1) }], scores: [] }, modules: {}, allDone: false };
        assert.equal(studentFlags(s, {}, NOW).quiet, false);
        assert.equal(studentFlags(s, {}, NOW + 3 * DAY).quiet, true);
    });
}

/* ═════════════════════════════════════════════════════════════════════════════
   PER-STEP TIMING — sparse on purpose
   ═════════════════════════════════════════════════════════════════════════════ */
const MIN = 60 * 1000;

test('perStepTiming measures each answer from the previous one inside the same visit', () => {
    const start = NOW;
    const m = {
        sessions: [{ startedAt: start, lastSeenAt: start + 20 * MIN }],
        attempts: {
            0: [{ timestamp: start + 2 * MIN }],
            1: [{ timestamp: start + 5 * MIN }],
            2: [{ timestamp: start + 6 * MIN }],
        },
    };
    const t = perStepTiming(m);
    assert.equal(t[0], 2 * MIN, 'the first answer is measured from the start of the visit');
    assert.equal(t[1], 3 * MIN);
    assert.equal(t[2], 1 * MIN);
});

test('a gap that spans two visits is OMITTED, not reported as thinking time', () => {
    const d1 = NOW;
    const d2 = NOW + 3 * DAY;
    const m = {
        sessions: [
            { startedAt: d1, lastSeenAt: d1 + 5 * MIN },
            { startedAt: d2, lastSeenAt: d2 + 5 * MIN },
        ],
        attempts: {
            0: [{ timestamp: d1 + 1 * MIN }],
            1: [{ timestamp: d2 + 2 * MIN }],
        },
    };
    const t = perStepTiming(m);
    assert.equal(t[0], 1 * MIN);
    // Step 1 is measured from its OWN visit's start, never from three days earlier.
    assert.equal(t[1], 2 * MIN);
});

test('a gap over the ceiling is omitted — a closed laptop is not 40 minutes of work', () => {
    const start = NOW;
    const m = {
        sessions: [{ startedAt: start, lastSeenAt: start + 3 * 60 * MIN }],
        attempts: {
            0: [{ timestamp: start + 1 * MIN }],
            1: [{ timestamp: start + 1 * MIN + STEP_GAP_CEILING_MS + MIN }],
        },
    };
    const t = perStepTiming(m);
    assert.equal(t[0], 1 * MIN);
    assert.equal(t[1], undefined, 'not knowable is absent, not estimated');
});

test('a revised answer extends its own step rather than starting the next one early', () => {
    const start = NOW;
    const m = {
        sessions: [{ startedAt: start, lastSeenAt: start + 20 * MIN }],
        attempts: {
            0: [{ timestamp: start + 1 * MIN }, { timestamp: start + 4 * MIN, replay: true }],
            1: [{ timestamp: start + 6 * MIN }],
        },
    };
    const t = perStepTiming(m);
    assert.equal(t[0], 4 * MIN, 'the student was still on step 0 until the revision');
    assert.equal(t[1], 2 * MIN);
});

test('perStepTiming returns nothing rather than guessing when there are no sessions', () => {
    assert.deepEqual(perStepTiming({ attempts: { 0: [{ timestamp: NOW }] }, sessions: [] }), {});
    assert.deepEqual(perStepTiming(null), {});
    assert.deepEqual(perStepTiming({}), {});
});

test('an attempt with no usable timestamp contributes no timing', () => {
    const m = {
        sessions: [{ startedAt: NOW, lastSeenAt: NOW + 10 * MIN }],
        attempts: { 0: [{ timestamp: null }], 1: [{ timestamp: NOW + 2 * MIN }] },
    };
    const t = perStepTiming(m);
    assert.equal(t[0], undefined);
    assert.equal(t[1], 2 * MIN);
});

/* ═════════════════════════════════════════════════════════════════════════════
   PER-STUDENT EXTRAS — additive on top of the class set, never a replacement
   ═════════════════════════════════════════════════════════════════════════════ */

test('with no extras, a student\'s assignment is exactly the class set', () => {
    const e = effectiveAssignment({ classModules: ['a', 'b'], classGames: ['g1'], extras: null });
    assert.deepEqual(e.modules, ['a', 'b']);
    assert.deepEqual(e.games, ['g1']);
    assert.deepEqual(e.extraModules, []);
    assert.deepEqual(e.extraGames, []);
});

test('extras append after the class set, so roster columns still line up', () => {
    const e = effectiveAssignment({
        classModules: ['a', 'b'], classGames: ['g1'],
        extras: { modules: ['z'], games: ['g2'] },
    });
    assert.deepEqual(e.modules, ['a', 'b', 'z'], 'class set leads, extra follows');
    assert.deepEqual(e.games, ['g1', 'g2']);
    assert.deepEqual(e.extraModules, ['z']);
    assert.deepEqual(e.extraGames, ['g2']);
});

test('an extra that is ALSO class-wide collapses to one entry, not two', () => {
    // A teacher gives one student a module early; it later becomes class-wide. Counting it
    // twice would make "3 of 4 complete" read wrong for exactly that student.
    const e = effectiveAssignment({
        classModules: ['a', 'b'], classGames: [],
        extras: { modules: ['b', 'c'], games: [] },
    });
    assert.deepEqual(e.modules, ['a', 'b', 'c']);
    assert.deepEqual(e.extraModules, ['c'], 'b is class work, not an extra, so it is not marked as one');
});

test('unionAssigned collects every module anyone is working on, class set first', () => {
    const union = unionAssigned(['a', 'b'], {
        s1: { modules: ['z'], games: [] },
        s2: { modules: ['y', 'a'], games: [] },
        s3: null,
    });
    assert.deepEqual(union, ['a', 'b', 'z', 'y']);
});

test('unionAssigned with no extras anywhere is just the class set', () => {
    assert.deepEqual(unionAssigned(['a', 'b'], {}), ['a', 'b']);
    assert.deepEqual(unionAssigned(['a', 'b'], { s1: null }), ['a', 'b']);
});

// This is the property that lets the roster-wide functions take the union safely.
test('the union is SELF-FILTERING: a student is never judged on work that was never theirs', () => {
    const NOWX = NOW;
    const classSet = ['privacy-security'];
    const extras = { jamal: { modules: ['social-intelligence'], games: [] } };
    const union = unionAssigned(classSet, extras);

    // `completed` comes from a game_scores document, not from module_progress — a lab writes
    // that flag only on completion, which is the whole reason buildStudent reads both.
    const done = (name) => [{ gameName: name, completed: true, lastUpdated: NOWX }];

    // Jamal has the class module plus his extra; Devon has only the class module.
    const jamal = buildStudent({
        row: { uid: 'jamal', displayName: 'Jamal W' },
        assigned: effectiveAssignment({ classModules: classSet, extras: extras.jamal }).modules,
        moduleData: MODULE_DATA,
        scores: done('Privacy & Security'),
        progress: {
            'privacy-security': { highestUnlocked: 5, lastUpdated: NOWX },
            'social-intelligence': { highestUnlocked: 1, lastUpdated: NOWX },
        },
    }, NOWX);
    const devon = buildStudent({
        row: { uid: 'devon', displayName: 'Devon A' },
        assigned: effectiveAssignment({ classModules: classSet, extras: null }).modules,
        moduleData: MODULE_DATA,
        scores: done('Privacy & Security'),
        progress: { 'privacy-security': { highestUnlocked: 5, lastUpdated: NOWX } },
    }, NOWX);

    assert.ok(jamal.modules['social-intelligence'], 'Jamal has his extra');
    assert.equal(devon.modules['social-intelligence'], undefined, 'Devon was never given it');

    // Passing the UNION to the roster-wide functions must not invent a stall for Devon on a
    // module he was never assigned.
    const stalls = stallPoints([jamal, devon], union);
    const siStalls = Object.values(stalls['social-intelligence'] || {}).flat();
    assert.deepEqual(siStalls, ['jamal'], 'only the student who actually has it can be stalled in it');

    // ...and Devon's "all done" is about HIS work, not Jamal's.
    assert.equal(devon.allDone, true, 'Devon finished everything he was assigned');
    assert.equal(jamal.allDone, false, 'Jamal has not finished his extra');
});

test('an extra changes that student\'s completion denominator, and nobody else\'s', () => {
    const classSet = ['privacy-security'];
    const withExtra = buildStudent({
        row: { uid: 'a', displayName: 'A' },
        assigned: effectiveAssignment({ classModules: classSet, extras: { modules: ['social-intelligence'] } }).modules,
        moduleData: MODULE_DATA,
        progress: { 'privacy-security': { highestUnlocked: 6, lastUpdated: NOW } },
    }, NOW);
    const without = buildStudent({
        row: { uid: 'b', displayName: 'B' },
        assigned: classSet,
        moduleData: MODULE_DATA,
        progress: { 'privacy-security': { highestUnlocked: 6, lastUpdated: NOW } },
    }, NOW);
    assert.equal(without.pct, 100, 'the class set alone is complete');
    assert.ok(withExtra.pct < 100, 'the extra is real work and counts against their own total');
});

test('hasAnyExtras is false until somebody actually has one', () => {
    assert.equal(hasAnyExtras({}), false);
    assert.equal(hasAnyExtras({ s1: null }), false);
    assert.equal(hasAnyExtras({ s1: { modules: [], games: [] } }), false);
    assert.equal(hasAnyExtras({ s1: { modules: ['z'], games: [] } }), true);
    assert.equal(hasAnyExtras({ s1: { modules: [], games: ['g'] } }), true);
});

test('extrasFromDoc collapses "no extras" and "malformed" to the same null', () => {
    // A student with no extras and a student whose extras failed to parse must not be
    // distinguishable by accident downstream.
    assert.equal(extrasFromDoc(null), null);
    assert.equal(extrasFromDoc(undefined), null);
    assert.equal(extrasFromDoc({}), null);
    assert.equal(extrasFromDoc({ modules: [], games: [] }), null);
    assert.equal(extrasFromDoc({ modules: 'not-a-list' }), null);
    assert.deepEqual(extrasFromDoc({ modules: ['a'], games: [] }), { modules: ['a'], games: [], sims: [] });
    // Non-string entries are dropped rather than carried into a document path.
    assert.deepEqual(extrasFromDoc({ modules: ['a', 7, null], games: ['g'] }), { modules: ['a'], games: ['g'], sims: [] });
    // Simulations (2026-11-25): optional, and enough on their own to count as extras.
    assert.deepEqual(extrasFromDoc({ modules: [], games: [], sims: ['snowball'] }), { modules: [], games: [], sims: ['snowball'] });
    assert.equal(extrasFromDoc({ modules: [], games: [], sims: [] }), null);
});

test('simulations are assignable: buildCatalog lists every registry sim with its stream and steps', () => {
    const cat = buildCatalog(REGISTRY.modules);
    // The Español stories and the videos ride in simPacks too, in their own groups (tested below
    // and in tests/video-surfaces.test.mjs).
    const sims = cat.simPacks.flatMap((p) => p.items).filter((x) => !x.kind);   // not a story or a video (AA-129)
    assert.deepEqual(sims.map((x) => x.id).sort(), ['jolenes-lemonade', 'reasons-for-the-seasons', 'snowball', 'talking-through-conflict', 'the-dig', 'the-figure-it-out-fair', 'the-whole-computer', 'water-cycle', 'what-did-you-just-tell-it', 'wolves-and-deer']);
    for (const x of sims) {
        assert.equal(x.type, 'sim');
        assert.ok(x.stream && x.eventPrefix && x.stepsTotal > 0, `${x.id} carries stream/prefix/steps`);
    }
    // ...and never leak into the module or game lists, whose consumers assume steps or a bank.
    const others = [...cat.packs, ...cat.gamePacks].flatMap((p) => p.items.map((i) => i.id));
    for (const x of sims) assert.ok(!others.includes(x.id));
});

test('a Skills Lab (AA-166) is a sim in its own group: own kind, own count, own report', () => {
    const cat = buildCatalog(REGISTRY.modules);
    const group = cat.simPacks.find((p) => p.items.some((i) => i.id === 'start-it'));
    assert.equal(group.name, 'Skills Labs');
    assert.deepEqual(group.items.map((i) => [i.id, i.type, i.kind]), [['start-it', 'sim', 'skill-lab'], ['make-the-call', 'sim', 'skill-lab']]);
    assert.ok(!cat.simPacks.find((p) => p.slug === 'simulations').items.some((i) => i.id === 'start-it'), 'not among the simulations');
    const s = assignmentSummary({ modules: [], games: [], sims: ['snowball', 'start-it'], catalog: cat });
    assert.equal(s.simCount, 1);
    assert.match(s.label, /1 simulation\b/); assert.match(s.label, /1 Skills Lab\b/);
});

test('a core subject (AA-237) is in Jodi\'s Schoolhouse: its own group and kind, named in the summary, labelled by its subject', () => {
    const cat = buildCatalog(REGISTRY.modules);
    const group = cat.simPacks.find((p) => p.items.some((i) => i.id === 'math-with-jodi'));
    assert.equal(group.name, "Jodi's Schoolhouse");
    assert.deepEqual(group.items.map((i) => [i.id, i.type, i.kind, i.subject]), [['math-with-jodi', 'sim', 'core', 'Math']]);
    assert.equal(cat.simPacks.flatMap((p) => p.items).filter((i) => i.id === 'math-with-jodi').length, 1, 'in one group only');
    const s = assignmentSummary({ modules: [], games: [], sims: ['math-with-jodi', 'start-it'], catalog: cat });
    assert.match(s.label, /Math with Jodi/); assert.match(s.label, /1 Skills Lab\b/); assert.doesNotMatch(s.label, /simulation/);
});

test('a Skills Lab: only the first try at an on-your-own story counts, right or not', () => {
    const lab = { ...buildCatalog(REGISTRY.modules).simPacks.flatMap((p) => p.items).find((i) => i.id === 'start-it'), items: REGISTRY.modules.find((m) => m.id === 'start-it').items };
    const ev = (event, item, match, t, firstTry = true) => ({ event, module: 'start-it', stream: 'start-it', t, createdAt: t, meta: { sim: 'start-it', item, match, firstTry } });
    const student = { uid: 'u1', name: 'Maya', raw: { sessions: [] }, events: [
        ev('sim_predict', 'l1-start-practice', 0, 1), ev('sim_check', 'l1-start', 1, 2),
        ev('sim_check', 'l1-plan', 0, 3), ev('sim_check', 'l1-plan', 1, 4, false)] };
    const by = Object.fromEntries(drillSim(lab, [student]).checks.map((c) => [c.key, [c.right, c.answered]]));
    assert.deepEqual(by['l1-start'], [1, 1]);
    assert.deepEqual(by['l1-plan'], [0, 1], 'the second, right, try changes nothing');
    assert.equal(by['l1-start-practice'], undefined, 'practice is not evidence');
});

test('effectiveAssignment merges class-wide and per-student simulations like games', () => {
    const e = effectiveAssignment({ classModules: [], classGames: [], classSims: ['water-cycle'], extras: { modules: [], games: [], sims: ['snowball', 'water-cycle'] } });
    assert.deepEqual(e.sims, ['water-cycle', 'snowball']);
    assert.deepEqual(e.extraSims, ['snowball']);
});

test('assignmentSummary counts simulations separately', () => {
    const cat = buildCatalog(REGISTRY.modules);
    const s = assignmentSummary({ modules: [], games: [], sims: ['snowball', 'water-cycle'], catalog: cat });
    assert.equal(s.simCount, 2);
    assert.match(s.label, /2 simulations/);
});

/* ═══ THE DRILL-DOWN (Mission Control Pro) ═══════════════════════════════════════════ */

// A student as the page holds one: buildStudent's shape plus events / sessions / games.
function drillStudent(uid, name, { moduleId, maxStep = 0, completed = false, events = null, attempts = {}, sessions = [], games = [] } = {}) {
    const modules = moduleId ? { [moduleId]: { id: moduleId, maxStep, completed, attempts } } : {};
    return { uid, name, modules, events, raw: { sessions }, games };
}
const choiceEv = (slug, scenarioIndex, choiceIndex, score, t, extra = {}) => ({
    event: 'choice', module: slug, clientTs: t, meta: { scenarioIndex, choiceIndex, score, ...extra },
});

test('choiceTag: 3 is BEST, 1-2 OK, 0 RISKY — never "wrong"', () => {
    assert.equal(choiceTag(3), 'BEST');
    assert.equal(choiceTag(2), 'OK');
    assert.equal(choiceTag(1), 'OK');
    assert.equal(choiceTag(0), 'RISKY');
    assert.equal(choiceTag(null), null);
});

test('drillLesson: real step titles, who stopped where, and first-try rate from events', () => {
    const meta = MODULE_DATA['privacy-security'];
    const ps = meta.slug;
    const v2 = { labVersion: 2 };
    const students = [
        // Jordan's phone (Case 2, scenarioIndex 1): all five right first time.
        drillStudent('a', 'Ana', { moduleId: meta.id, maxStep: 7, completed: true, events: [
            choiceEv(ps, 1, 5, 3, 1, v2)] }),
        // Three right, then five on a replay after Restart: NOT a first-try success.
        drillStudent('b', 'Ben', { moduleId: meta.id, maxStep: 2, events: [
            choiceEv(ps, 1, 3, 1, 1, v2), choiceEv(ps, 1, 5, 3, 2, { ...v2, replay: true })] }),
        drillStudent('c', 'Cy', { moduleId: meta.id, maxStep: 0, events: [] }),
        // A v1 (Priya) Scam Sort answer from before AA-38: kept readable, but not mixed into
        // the v2 first-try rate.
        drillStudent('d', 'Dee', { moduleId: meta.id, maxStep: 3, events: [choiceEv(ps, 1, 1, 0, 1, { attemptKey: 'x1' })] }),
    ];
    const d = drillLesson(meta, students);
    assert.deepEqual(d.steps.map((x) => x.title), meta.steps.map((x) => x.title));
    assert.equal(d.steps[1].title, "Jordan's phone");
    assert.equal(d.steps[0].reached, 3);
    assert.deepEqual(d.steps[1].stopped.map((x) => x.name), ['Ben']);
    assert.deepEqual(d.notStarted.map((x) => x.name), ['Cy']);
    assert.equal(d.finished, 1);
    const sort = d.checks.find((c) => c.index === 1);
    assert.equal(sort.attempted, 2);
    assert.equal(sort.rate, 50);
});

test('drillLesson falls back to scenario_attempts when events could not be read', () => {
    const meta = MODULE_DATA['privacy-security'];
    const s = drillStudent('a', 'Ana', { moduleId: meta.id, maxStep: 3, events: null,
        attempts: { 1: [{ scenarioIndex: 1, choiceIndex: 5, score: 3, labVersion: 2, timestamp: 1 }] } });
    const d = drillLesson(meta, [s]);
    assert.equal(d.checks.find((c) => c.index === 1).rate, 100);
});

/* SKILLS (AA-130, SK1). The registry's real `items` and the real skill catalog, so a change to
   either that breaks these numbers fails here too. */
const REG_ROWS = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules;
const SKILL_CAT = JSON.parse(readFileSync(new URL('../public/data/skills.json', import.meta.url), 'utf8')).skills;
const DD_ITEMS = Object.fromEntries(REG_ROWS.filter((m) => m.type === 'lab' && m.items).map((m) => [m.id, m.items]));
const V2 = { labVersion: 2 };
const skillOf = (res, id) => res.skills.find((k) => k.id === id);

test('skillSplits: a single-item Case gives exactly the per-question Reports first-try share', () => {
    const meta = MODULE_DATA['social-intelligence'];
    const si = meta.slug;
    // The group chat (Case 2 = step 1) and Same words, two rooms (Case 3 = step 2) feed
    // "Raise it in the right room". Seven students; a replay never changes a first try.
    const students = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((u, i) => drillStudent(u, u.toUpperCase(), { moduleId: meta.id, maxStep: 7, events: [
        choiceEv(si, 1, 0, i < 4 ? 3 : 0, 1, V2),
        ...(i < 6 ? [choiceEv(si, 2, 1, i % 2 ? 3 : 1, 2, V2)] : []),
        choiceEv(si, 1, 0, 3, 3, { ...V2, replay: true }),
    ] }));
    const d = drillLesson(meta, students);
    const res = skillSplits(MODULE_DATA, { [meta.id]: DD_ITEMS[meta.id] }, students);
    const k = skillOf(res, 'sel.social.right-room');
    for (const step of [1, 2]) {
        const q = d.checks.find((c) => c.index === step);
        const it = k.items.find((x) => x.module === meta.id && x.step === step);
        assert.equal(it.checks, q.attempted, `step ${step}: same students counted`);
        assert.equal(it.right, q.firstTry, `step ${step}: same first-try right`);
        assert.equal(Math.round(it.share * 100), q.rate);
    }
    assert.equal(k.checks, 7 + 6);
    assert.equal(k.right, 4 + 3);
    assert.equal(k.students, 7);
    assert.equal(k.enough, true);
    // weakest Case first: Case 3 (3 of 6) before Case 2 (4 of 7)
    assert.deepEqual(k.items.map((x) => x.step), [2, 1]);
    // An older lab version's answers are left out, as the per-question list leaves them out.
    const old = skillSplits(MODULE_DATA, { [meta.id]: DD_ITEMS[meta.id] }, [drillStudent('z', 'Z', { moduleId: meta.id, events: [choiceEv(si, 1, 0, 3, 1)] })]);
    assert.equal(skillOf(old, 'sel.social.right-room').checks, 0);
});

test('skillSplits: a multi-item Case counts each graded item; the per-question list keeps its whole-Case rule', () => {
    const meta = MODULE_DATA['privacy-security'];
    const ps = meta.slug;
    // A Case that grades five items one by one (each its own first-try choice, as the v1
    // Scam Sort did): 4 of 5 right.
    const items = [3, 3, 3, 3, 0].map((score, i) => choiceEv(ps, 1, i, score, i + 1, V2));
    const s = drillStudent('a', 'Ana', { moduleId: meta.id, maxStep: 7, events: items });
    assert.equal(gradedFirstPass(s, meta, 1).length, 5);
    const k = skillOf(skillSplits(MODULE_DATA, { [meta.id]: DD_ITEMS[meta.id] }, [s]), 'dc.safety.spot-scam');
    assert.equal(k.checks, 5);
    assert.equal(k.right, 4);
    assert.equal(k.students, 1);
    assert.deepEqual(k.byStudent.get('a'), { right: 4, checks: 5 });
    // The per-question list: one student, not right (one item missed).
    const q = drillLesson(meta, [s]).checks.find((c) => c.index === 1);
    assert.equal(q.attempted, 1);
    assert.equal(q.firstTry, 0);
});

test('skillSplits: under 5 students it is "not enough" and sorts last', () => {
    assert.equal(SKILL_MIN_STUDENTS, 5);
    const meta = MODULE_DATA['digital-citizenship'];
    const dc = meta.slug;
    const four = ['a', 'b', 'c', 'd'].map((u) => drillStudent(u, u, { moduleId: meta.id, events: [choiceEv(dc, 1, 0, 0, 1, V2)] }));
    const five = ['a', 'b', 'c', 'd', 'e'].map((u) => drillStudent(u, u, { moduleId: meta.id, events: [choiceEv(dc, 1, 0, 0, 1, V2), choiceEv(dc, 2, 0, 3, 2, V2)] }));
    const few = skillOf(skillSplits(MODULE_DATA, { [meta.id]: DD_ITEMS[meta.id] }, four), 'dc.info.check-source');
    assert.equal(few.enough, false);
    assert.equal(few.students, 4);
    // With four on one skill and five on another, the five come first even though they're stronger.
    const mixed = five.map((s, i) => (i === 4 ? drillStudent('e', 'e', { moduleId: meta.id, events: [choiceEv(dc, 2, 0, 3, 2, V2)] }) : s));
    const res = skillSplits(MODULE_DATA, { [meta.id]: DD_ITEMS[meta.id] }, mixed);
    assert.deepEqual(res.skills.filter((k) => k.checks).map((k) => [k.id, k.enough]), [['dc.info.verify-citations', true], ['dc.info.check-source', false]]);
    // Skills with no answers yet are listed too (share null), after the rest.
    assert.ok(res.skills.some((k) => k.id === 'dc.safety.report-block' && k.share === null && !k.enough));
    assert.equal(reteachFirst(skillSplits(MODULE_DATA, { [meta.id]: DD_ITEMS[meta.id] }, four), SKILL_CAT), null, 'not enough students: nothing to reteach');
});

test('skillSplits: a skill fed by two labs combines both, and reteachFirst names the Case where most missed it', () => {
    const si = MODULE_DATA['social-intelligence'], pb = MODULE_DATA['professional-brand'];
    const items = { [si.id]: DD_ITEMS[si.id], [pb.id]: DD_ITEMS[pb.id] };
    // right-room: SI Cases 2 and 3, PB Cases 3 and 5 (step 4 also feeds "Know who can see it").
    const students = ['a', 'b', 'c', 'd', 'e', 'f'].map((u, i) => ({ uid: u, name: u, modules: {}, events: [
        choiceEv(si.slug, 1, 0, 3, 1, V2),                       // SI Case 2: all right
        choiceEv(pb.slug, 4, 0, i === 0 ? 3 : 0, 2, V2),        // PB Case 5: 1 of 6
    ] }));
    const res = skillSplits(MODULE_DATA, items, students);
    const k = skillOf(res, 'sel.social.right-room');
    assert.equal(k.checks, 12);
    assert.equal(k.right, 7);
    assert.equal(k.students, 6);
    assert.deepEqual(k.items.filter((x) => x.checks).map((x) => `${x.module}:${x.step}`), ['professional-brand:4', 'social-intelligence:1']);
    const aud = skillOf(res, 'dc.brand.audience');
    assert.equal(aud.checks, 6);
    assert.equal(aud.right, 1);
    // Weakest first: "Know who can see it" (1/6) before "Raise it in the right room" (7/12).
    assert.equal(res.skills[0].id, 'dc.brand.audience');
    const r = reteachFirst(res, SKILL_CAT);
    assert.equal(r.skill.id, 'dc.brand.audience');
    assert.deepEqual([r.where.module, r.where.step], ['professional-brand', 4]);
    assert.ok(r.skill.share < SKILL_RETEACH_BELOW);
    // Everyone right everywhere: nothing urgent.
    const good = students.map((s) => ({ ...s, events: s.events.map((e) => ({ ...e, meta: { ...e.meta, score: 3 } })) }));
    assert.equal(reteachFirst(skillSplits(MODULE_DATA, items, good), SKILL_CAT), null);
});

test('skills catalog: every Digital Decisions Case 2-6 is tagged, Cases 1 and 7 are not, and every skill has a Can-Do line', () => {
    for (const id of ['social-intelligence', 'privacy-security', 'digital-citizenship', 'professional-brand']) {
        assert.deepEqual(Object.keys(DD_ITEMS[id]), ['1', '2', '3', '4', '5'], id);
    }
    const dd = Object.keys(SKILL_CAT).filter((k) => !k.startsWith('es.'));
    assert.equal(dd.length, 16 + 13 + 23 + 2 + 3 + 3 + 2 + 26 + 3 + 2 + 3 + 3 + 2, 'the 16 Digital Decisions skills, the 13 AI Decisions skills (AA-142), the 23 Real World Ready and Room to Think skills (AA-143) and the 2 from games (AA-144: dc.info.check-accuracy, sel.self.reach-out) and the 3 from Start It, Plan It, Finish It (AA-166) and the 3 from Make the Call (AA-168) and the 2 from What Did You Just Tell It? (AA-216) and the 26 from The Whole Computer (AA-220) and the 3 from Talking Through Conflict (AA-255) and the 2 from Your Move (AA-262) and the 3 from The Snowball (AA-291) and the 3 from Reasons for the Seasons (AA-292) and the 2 from Wolves & Deer (AA-293)');
    for (const k of Object.keys(SKILL_CAT)) assert.ok(SKILL_CAT[k].canDo && SKILL_CAT[k].name && SKILL_CAT[k].studentName, k);
});

/* SKILL COVERAGE BATCH A (AA-142, SK2): the AI Decisions labs, the AI Decisions Challenge and the
   Digital Decisions Challenge, on the real registry `items` and the real catalog. */
const ITEMS_OF = Object.fromEntries(REG_ROWS.filter((m) => m.items && !m.series).map((m) => [m.id, m.items]));
const verOf = (id) => (MODULE_DATA[id].labVersion != null ? { labVersion: MODULE_DATA[id].labVersion } : {});
// A Challenge writes scenarioIndex 1-based, a lab 0-based (module-data indexBase).
const answer = (id, step, score, t) => choiceEv(MODULE_DATA[id].slug, step + MODULE_DATA[id].indexBase, score === 3 ? 0 : 2, score, t, verOf(id));
const AI_LABS = ['thinking-with-ai', 'fact-checking-ai', 'ai-companions', 'creating-with-ai'];

test('AA-142: the AI labs are tagged on Cases 2-5 (Creating with AI Case 4 is ungraded), every AIC and most DDC scenarios too', () => {
    assert.deepEqual(Object.keys(ITEMS_OF['thinking-with-ai']), ['1', '2', '3', '4']);
    assert.deepEqual(Object.keys(ITEMS_OF['fact-checking-ai']), ['1', '2', '3', '4']);
    assert.deepEqual(Object.keys(ITEMS_OF['ai-companions']), ['1', '2', '3', '4']);
    assert.deepEqual(Object.keys(ITEMS_OF['creating-with-ai']), ['1', '2', '4'], 'Case 4 (Jordan\'s apology) is a values question: not tagged');
    assert.equal(Object.keys(ITEMS_OF.aic).length, 24, 'all 24 AI Decisions Challenge scenarios');
    // DDC: 25 of 28. Scenarios 4, 5 and 27 (steps 3, 4, 26) fit no Digital Decisions skill.
    assert.equal(Object.keys(ITEMS_OF.ddc).length, 25);
    for (const step of ['3', '4', '26']) assert.ok(!ITEMS_OF.ddc[step], `DDC step ${step} is left untagged`);
    // A Challenge is tagged only to skills its pack's labs teach: that is what makes a growth pair.
    const taught = (ids) => new Set(ids.flatMap((id) => Object.values(ITEMS_OF[id]).flatMap((x) => x.skills)));
    const ddSkills = taught(['social-intelligence', 'privacy-security', 'digital-citizenship', 'professional-brand']);
    for (const it of Object.values(ITEMS_OF.ddc)) for (const k of it.skills) assert.ok(ddSkills.has(k), `DDC names ${k}, which no Digital Decisions lab teaches`);
    const aiSkills = taught(AI_LABS);
    // C3 (an energy-drink group's .org site) is Digital Citizenship's "Check who's behind a source".
    const aicOff = Object.values(ITEMS_OF.aic).flatMap((x) => x.skills).filter((k) => !aiSkills.has(k));
    assert.deepEqual(aicOff, ['dc.info.check-source']);
});

test('AA-142: a class with Thinking with AI assigned shows its skills on the Skills card', () => {
    const id = 'thinking-with-ai';
    const students = ['a', 'b', 'c', 'd', 'e'].map((u, i) => ({ uid: u, name: u, modules: {}, events: [1, 2, 3, 4].map((step) => answer(id, step, i < 3 ? 3 : 0, step)) }));
    const res = skillSplits(MODULE_DATA, { [id]: ITEMS_OF[id] }, students);
    const ids = ['dc.ai.hints-not-answers', 'dc.ai.task-purpose', 'sel.self.quiz-yourself', 'dc.ai.follow-class-rule'];
    assert.deepEqual(res.skills.map((k) => k.id).sort(), [...ids].sort());
    for (const k of res.skills) {
        assert.ok(SKILL_CAT[k.id], `${k.id} is in the catalog`);
        assert.equal(k.checks, 5); assert.equal(k.right, 3); assert.equal(k.enough, true);
    }
});

test('AA-142: the AI Decisions Challenge feeds the same skills as its labs (a growth pair)', () => {
    const aic = MODULE_DATA.aic;
    const items = { 'thinking-with-ai': ITEMS_OF['thinking-with-ai'], aic: ITEMS_OF.aic };
    // T1 is the first scenario (step 0) and T6 the sixteenth (step 15): both "Ask AI for hints, not answers".
    assert.deepEqual(ITEMS_OF.aic['0'].skills, ['dc.ai.hints-not-answers']);
    assert.deepEqual(ITEMS_OF.aic['15'].skills, ['dc.ai.hints-not-answers']);
    assert.match(aic.steps[0].choices.map((c) => c.text).join(' '), /Paste all 10 into AI/);
    const students = ['a', 'b', 'c', 'd', 'e'].map((u, i) => ({ uid: u, name: u, modules: {}, events: [
        answer('thinking-with-ai', 1, i === 0 ? 3 : 0, 1),           // the lab: 1 of 5 right
        answer('aic', 0, 3, 2),                                       // the Challenge, T1: 5 of 5
    ] }));
    const k = skillOf(skillSplits(MODULE_DATA, items, students), 'dc.ai.hints-not-answers');
    assert.equal(k.checks, 10);
    assert.equal(k.right, 6);
    const it = (mod, step) => k.items.find((x) => x.module === mod && x.step === step);
    assert.equal(it('thinking-with-ai', 1).right, 1);
    assert.equal(it('aic', 0).right, 5, 'the Challenge answer joins at step scenarioIndex - 1');
    // An AIC answer set alone shows the AI skills too.
    const only = skillSplits(MODULE_DATA, { aic: ITEMS_OF.aic }, students);
    assert.equal(skillOf(only, 'dc.ai.hints-not-answers').checks, 5);
});

test('AA-142: Digital Decisions Challenge answers feed the existing Digital Decisions skill rows', () => {
    const items = { 'privacy-security': ITEMS_OF['privacy-security'], ddc: ITEMS_OF.ddc };
    // Scenario 9 (step 8): the "your phone's infected" pop-up with a countdown: Spot a scam.
    assert.match(MODULE_DATA.ddc.steps[8].title, /pop-up/);
    const students = ['a', 'b', 'c', 'd', 'e', 'f'].map((u, i) => ({ uid: u, name: u, modules: {}, events: [
        choiceEv(MODULE_DATA['privacy-security'].slug, 1, 5, 3, 1, V2),   // Jordan's phone, right
        answer('ddc', 8, i < 2 ? 3 : 0, 2),                              // the pop-up: 2 of 6
    ] }));
    const res = skillSplits(MODULE_DATA, items, students);
    const k = skillOf(res, 'dc.safety.spot-scam');
    assert.equal(k.checks, 12);
    assert.equal(k.right, 8);
    assert.deepEqual(k.items.filter((x) => x.checks).map((x) => `${x.module}:${x.step}`), ['ddc:8', 'privacy-security:1'], 'weakest first');
    const r = reteachFirst(res, SKILL_CAT);
    assert.equal(r.skill.id, 'dc.safety.spot-scam');
    assert.deepEqual([r.where.module, r.where.step], ['ddc', 8]);
});

test('AA-142: "Bring it to a person" (sel.self.trusted-adult) is class totals only, never by student', () => {
    const TA = 'sel.self.trusted-adult';
    assert.equal(SKILL_CAT[TA].classTotalsOnly, true);
    // Every skill a class-only step feeds carries classTotalsOnly in the catalog.
    for (const [mod, items] of Object.entries(ITEMS_OF)) {
        const meta = MODULE_DATA[mod];
        if (!meta) continue;
        for (const [step, it] of Object.entries(items)) {
            if (!(meta.steps[Number(step)] || {}).classOnly) continue;
            for (const k of it.skills) assert.equal(SKILL_CAT[k].classTotalsOnly, true, `${k} is fed by ${mod} step ${step}, a class-only step`);
        }
    }
    assert.equal(MODULE_DATA['ai-companions'].steps[4].classOnly, true, 'AI Companions Case 5');
    // Six students, from the lab (Case 5) and from the Challenge (E5, step 22).
    const items = { 'ai-companions': ITEMS_OF['ai-companions'], aic: ITEMS_OF.aic };
    assert.deepEqual(ITEMS_OF.aic['22'].skills, [TA]);
    const students = ['a', 'b', 'c', 'd', 'e', 'f'].map((u, i) => ({ uid: u, name: u, modules: {}, events: [
        answer('ai-companions', 4, i === 0 ? 3 : 0, 1), answer('aic', 22, 0, 2), answer('ai-companions', 1, 3, 3)] }));
    const res = skillSplits(MODULE_DATA, items, students);
    const k = skillOf(res, TA);
    assert.equal(k.classOnly, true, 'the join marks it');
    assert.equal(skillTotalsOnly(k, SKILL_CAT), true);
    assert.equal(k.enough, true, 'still counted, so the class number shows');
    // The catalog alone is enough: a class with only the Challenge assigned.
    const aicOnly = skillOf(skillSplits(MODULE_DATA, { aic: ITEMS_OF.aic }, students), TA);
    assert.equal(aicOnly.classOnly, false);
    assert.equal(skillTotalsOnly(aicOnly, SKILL_CAT), true);
    // Every other skill is shown by student as before.
    assert.equal(skillTotalsOnly(skillOf(res, 'dc.ai.agreeable-vs-helpful'), SKILL_CAT), false);
    // It is the weakest skill, so it is Reteach first; the card then offers no "Who needs it".
    assert.equal(reteachFirst(res, SKILL_CAT).skill.id, TA);
});

// Every dd-v3 attempt carries labVersion: 3 (the page's MC_VERSION, AA-47).
const V3 = { labVersion: MODULE_DATA.ddc.labVersion };

test('drillChallenge: by topic, and the riskiest scenarios with their real text, hardest first', () => {
    const meta = MODULE_DATA.ddc;
    const slug = meta.slug;
    // Scenario 1 (index 1, 1-based): option scores are 3/1/0 in module-data order.
    const riskyIdx = meta.steps[0].choices.findIndex((c) => c.score === 0);
    const bestIdx = meta.steps[0].choices.findIndex((c) => c.score === 3);
    const students = ['Ava', 'Noah', 'Zoe', 'Finn'].map((n, i) => drillStudent(`u${i}`, n, {
        moduleId: meta.id, maxStep: i < 2 ? 14 : 7,
        events: [choiceEv(slug, 1, i < 3 ? riskyIdx : bestIdx, i < 3 ? 0 : 3, 1, V3),
                 choiceEv(slug, 2, meta.steps[1].choices.findIndex((c) => c.score === 3), 3, 2, V3)],
    }));
    // AA-176: played by topic, in any order. Two students finished Privacy & Security first.
    const ps = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [i + 8, 3]));
    students.forEach((st, i) => { st.modules.ddc.topics = topicProgress(meta, { progress: i < 2 ? { answeredScenarioScores: ps } : null }); });
    const d = drillChallenge(meta, students);
    assert.deepEqual(d.groups, [{ topic: 'Social Intelligence', through: 0 }, { topic: 'Privacy & Security', through: 2 }, { topic: 'Digital Citizenship', through: 0 }, { topic: 'Professional Brand', through: 0 }]);
    // A Challenge with no topics keeps its groups of seven.
    const plain = drillChallenge({ ...meta, topics: undefined }, students);
    assert.deepEqual(plain.groups[0], { start: 1, end: 7, through: 4 });
    assert.equal(plain.groups[1].through, 2);
    assert.equal(d.hardest.length, 1, 'scenario 2 had no risky picks, so only scenario 1 splits');
    const h = d.hardest[0];
    assert.equal(h.number, 1);
    assert.equal(h.title, meta.steps[0].title);
    assert.equal(h.riskyShare, 75);
    assert.deepEqual(h.riskyNames.map((x) => x.name), ['Ava', 'Noah', 'Zoe']);
    assert.deepEqual(h.options.map((o) => o.tag), ['BEST', 'OK', 'RISKY']);
    assert.deepEqual(h.options.map((o) => o.text).sort(), meta.steps[0].choices.map((c) => c.text).sort());
    assert.match(worthFiveMinutes(d), /^75% picked the risky answer in Scenario 1\./);
});

test('topicProgress: which topics a student finished, from any record that proves it, and done still means 28 (AA-176)', () => {
    const meta = MODULE_DATA.ddc;
    const saved = { answeredScenarioScores: { ...Object.fromEntries([8, 9, 10, 11, 12, 13, 14].map((n) => [n, 0])), 1: 3, 2: 1, 3: 0 } };
    assert.equal(topicsLabel(topicProgress(meta, { progress: saved })), 'Finished Privacy & Security · 3 of 7 in Social Intelligence');
    // After a restart the saved place is empty; the earlier attempt's own counts still say it.
    const cat = { privacy_security: { answered: 7, total: 7 }, professional_brand: { answered: 2, total: 7 } };
    assert.equal(topicsLabel(topicProgress(meta, { scores: [{ categoryScores: cat }], progress: { answeredScenarioScores: {} } })), 'Finished Privacy & Security · 2 of 7 in Professional Brand');
    assert.ok(topicProgress(meta, { completed: true }).every((t) => t.done && t.answered.length === 7));
    assert.equal(topicProgress(MODULE_DATA['privacy-security'], {}), null, 'a lab has no topics');

    const student = (extra) => buildStudent({ row: { uid: 'a', displayName: 'Ava' }, assigned: ['ddc'], moduleData: MODULE_DATA, ...extra });
    const it = itemFromRegistry(REGISTRY.modules.find((m) => m.id === 'ddc'), 'ddc', MODULE_DATA);
    assert.equal(it.minutesText, 'About 8 min a topic (our estimate)');
    const one = itemStatus(student({ progress: { 'digital-decisions': saved } }), it);
    assert.deepEqual([one.done, one.started, one.label], [false, true, 'Finished Privacy & Security · 3 of 7 in Social Intelligence']);
    const all = itemStatus(student({ scores: [{ gameName: 'Digital Decisions Challenge', completed: true }] }), it);
    assert.deepEqual([all.done, all.label], [true, 'Finished']);
    assert.equal(itemStatus(student({}), it).label, 'Not started');
});

test('drillGame: score spread and the low scorers', () => {
    const g = (pct) => [{ id: 'read-the-signal', bestPct: pct, plays: 1 }];
    const students = [
        drillStudent('a', 'Ana', { games: g(90) }), drillStudent('b', 'Ben', { games: g(40) }),
        drillStudent('c', 'Cy', { games: g(60) }), drillStudent('d', 'Di', { games: [] }),
    ];
    const d = drillGame('read-the-signal', students);
    assert.equal(d.played, 3);
    assert.deepEqual(d.buckets.map((b) => b.n), [1, 1, 1]);
    assert.deepEqual(d.low.map((x) => x.name), ['Ben']);
    assert.equal(d.avg, 63);
    assert.match(worthFiveMinutes(d, { name: 'Read the Signal', lessonName: 'Privacy & Security' }), /1 student scored under 50% in Read the Signal\. Privacy & Security/);
});

test('drillSim: steps from the sim\'s own sessions, predictions and Present mode from its own events', () => {
    const sim = { id: 'water-cycle', stream: 'water-cycle', eventPrefix: 'wc', stepsTotal: 6 };
    const sess = (maxStep, completed = false) => [{ module: 'water-cycle', stream: 'water-cycle', maxStep, completed, activeMs: 60000, lastSeenAt: 5 },
        { module: 'privacy-security', maxStep: 6 }];
    const ev = (event, meta, sessionId = 's1', t = 1) => ({ event, module: 'water-cycle', stream: 'water-cycle', sessionId, clientTs: t, meta });
    const students = [
        drillStudent('a', 'Ana', { sessions: sess(6, true), events: [ev('wc_reveal', { step: 2, matched: false }), ev('wc_reveal', { step: 2, matched: true }, 's1', 2), ev('wc_mode', { mode: 'class' })] }),
        drillStudent('b', 'Ben', { sessions: sess(3), events: [ev('wc_reveal', { step: 2, matched: true })] }),
    ];
    assert.equal(simProgress(students[1], sim).maxStep, 3);
    const d = drillSim(sim, students);
    assert.deepEqual(d.steps.map((x) => x.reached), [2, 2, 2, 1, 1, 1]);
    assert.equal(d.finished, 1);
    assert.deepEqual(d.predictions, [{ step: 2, revealed: 2, matched: 1, rate: 50 }], "each student's FIRST reveal counts");
    assert.equal(d.presentSessions, 1);
    assert.match(worthFiveMinutes(d), /Only 50% predicted Step 2/);
});

test('worthFiveMinutes says nothing when nothing has been recorded', () => {
    const meta = MODULE_DATA['privacy-security'];
    assert.equal(worthFiveMinutes(drillLesson(meta, [])), null);
    assert.equal(worthFiveMinutes(drillChallenge(MODULE_DATA.ddc, [])), null);
});

test('checkInReason is plain language, never "at risk"', () => {
    const rows = [
        { fact: { kind: 'never-started' } },
        { fact: { kind: 'flags', days: 9, stuck: null, tries: null } },
        { fact: { kind: 'flags', days: null, stuck: { step: 2, stepsTotal: 6, moduleName: 'Privacy & Security', opens: 2 }, tries: { right: 1, of: 4 } } },
        { fact: { kind: 'flags', days: 1, stuck: null, tries: null } },
    ];
    const text = rows.map(checkInReason);
    assert.equal(text[0], "Hasn't started yet");
    assert.equal(text[1], 'No activity in 9 days');
    assert.equal(text[2], 'Stopped at step 2 of 6 in Privacy & Security, 2 sessions in a row · 1 of 4 right on the first try');
    assert.equal(text[3], 'No activity since yesterday');
    for (const t of text) assert.doesNotMatch(t, /risk/i);
});

test('capRoster: the free plan shows the first N by join time; Pro shows everyone; nobody is dropped', () => {
    const kids = Array.from({ length: 33 }, (_, i) => ({ uid: `k${i}`, joinedAt: 1000 - i }));
    const free = capRoster(kids, { limit: 30, pro: false });
    assert.equal(free.shown.length, 30);
    assert.equal(free.hidden.length, 3);
    assert.deepEqual(free.hidden.map((k) => k.uid), ['k2', 'k1', 'k0'], 'the latest joiners are the ones not shown');
    assert.equal(capRoster(kids, { limit: 30, pro: true }).shown.length, 33);
    // A legacy student with no join time counts as earliest.
    assert.equal(capRoster([{ uid: 'new', joinedAt: 5 }, { uid: 'old' }], { limit: 1, pro: false }).shown[0].uid, 'old');
});

test('activeMsThisWeek counts only sessions seen in the last 7 days', () => {
    const now = NOW;
    assert.equal(activeMsThisWeek([{ activeMs: 1000, lastSeenAt: now - DAY }, { activeMs: 5000, lastSeenAt: now - 9 * DAY }], now), 1000);
});

test('choiceLevelRows: one row per student per scored step, with the real choice text and tag', () => {
    const meta = MODULE_DATA.ddc;
    const riskyIdx = meta.steps[0].choices.findIndex((c) => c.score === 0);
    const s = drillStudent('a', 'Ana', { moduleId: meta.id, maxStep: 1, events: [choiceEv(meta.slug, 1, riskyIdx, 0, 1, V3)] });
    const rows = choiceLevelRows([s], [meta]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].step, 1);
    assert.equal(rows[0].stepTitle, meta.steps[0].title);
    assert.equal(rows[0].choice, meta.steps[0].choices[riskyIdx].text);
    assert.equal(rows[0].tag, 'RISKY');
    assert.equal(choicesFor(s, MODULE_DATA['privacy-security']).length, 0, 'another module\'s events are not mixed in');
});

test('DDC v3: an attempt without labVersion reads in the dd-v2 words it was answered in, and stays out of v3 stats', () => {
    const meta = MODULE_DATA.ddc;
    assert.equal(meta.labVersion, 3);
    assert.equal(meta.versions[1].steps.length, meta.stepsTotal);
    // PB-3 (index 24) swapped two options in v3, so choiceIndex 1 means different words.
    const pb3 = 24, ci = 1;
    assert.notEqual(meta.versions[1].steps[pb3 - 1].choices[ci].text, meta.steps[pb3 - 1].choices[ci].text);
    const old = drillStudent('a', 'Ana', { moduleId: meta.id, maxStep: pb3, events: [choiceEv(meta.slug, pb3, ci, 0, 1)] });
    const rows = choiceLevelRows([old], [meta]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].choice, meta.versions[1].steps[pb3 - 1].choices[ci].text + ' (earlier version of this lesson)');
    const d = drillChallenge(meta, [old]);
    assert.equal(d.hardest.length, 0, 'a dd-v2 pick is not counted against the v3 option it now shares an index with');
});

/* ── Español stories (2026-11-27) ─────────────────────────────────────────── */
test('buildCatalog puts every Español story in its own group beside the simulations, as sims matched by module', () => {
    const cat = buildCatalog(REGISTRY.modules);
    const grp = cat.simPacks.find((p) => p.slug === 'espanol');
    assert.ok(grp, 'an espanol group exists');
    // The Estampas niveles (AA-115) are stories too: each one assignable on its own.
    assert.deepEqual(grp.items.map((x) => x.id).sort(), ['el-amanecer', 'el-mundial', 'el-viaje', 'espanol-n1-u1', 'espanol-n1-u2', 'estampas-heredia-n1', 'estampas-heredia-n2', 'estampas-heredia-n3', 'la-habana', 'la-selva']);
    for (const it of grp.items) {
        assert.equal(it.type, 'sim');
        assert.equal(it.kind, 'story');
        assert.equal(it.stream, null, 'the stories share a stream, so a story must not match by it');
        assert.ok(it.stepsTotal > 0);
        assert.ok(cat.simIds.includes(it.id), 'assignable');
    }
    // Stories never land in a Lab Pack or the games.
    assert.ok(!cat.packs.some((p) => p.items.some((x) => x.id === 'el-viaje')));
    assert.ok(!cat.gamePacks.some((p) => p.items.some((x) => x.id === 'el-viaje')));
});

test('a story counts only its own sessions: El Viaje sessions never finish El Mundial', () => {
    const cat = buildCatalog(REGISTRY.modules);
    const [mundial, viaje] = ['el-mundial', 'el-viaje'].map((id) => cat.simPacks.flatMap((p) => p.items).find((x) => x.id === id));
    const student = { raw: { sessions: [
        { module: 'el-viaje', stream: 'espanol', maxStep: 12, completed: true, activeMs: 1000, startedAt: daysAgo(1) },
    ] } };
    assert.equal(simProgress(student, viaje).completed, true);
    const m = simProgress(student, mundial);
    assert.equal(m.completed, false);
    assert.equal(m.sessions, 0);
    student.raw.sessions.push({ module: 'el-mundial', stream: 'espanol', maxStep: 10, completed: true, summary: { gates: { 1: 1, 2: 0 }, path: { f1: 'metro' } } });
    assert.equal(simProgress(student, mundial).completed, true);
    assert.equal(drillSim(mundial, [student]).finished, 1);
});

test('assignmentSummary names Español stories separately from simulations', () => {
    const cat = buildCatalog(REGISTRY.modules);
    const sim = cat.simPacks.find((p) => p.slug === 'simulations').items[0].id;
    const s = assignmentSummary({ modules: [], games: [], sims: [sim, 'el-viaje', 'el-mundial'], catalog: cat });
    assert.equal(s.simCount, 1);
    assert.equal(s.storyCount, 2);
    assert.match(s.label, /1 simulation \+ 2 Español stories assigned/);
});

/* ── The Español report (Reports > Español, 2026-11-27) ─────────────────────── */
const { storyReport, studentStory, worthFiveStory, playedStoryIds, MIN_FOR_PERCENT, endSentence } = await import('../public/mission-control/espanol-report.js');
const MUNDIAL = { id: 'el-mundial', name: 'El Mundial', gameNames: ['El Mundial'], stepsTotal: 10 };
const MUNDIAL_CFG = JSON.parse(readFileSync(new URL('../public/espanol/el-mundial/report.json', import.meta.url), 'utf8')).older;   // its first version (AA-287): five Puertas, some with several blanks
const VIAJE_CFG = JSON.parse(readFileSync(new URL('../public/espanol/el-viaje/report.json', import.meta.url), 'utf8')).older;   // its first version (AA-288)
const gateEv = (n, score, extra, at = 1000 + n) => ({ module: 'el-mundial', event: 'choice', clientTs: at, meta: { scenarioIndex: n, score, category: 'gate', ...extra } });
const esStudent = (uid, events, { completed = false, state = null } = {}) => ({
    uid, name: uid, events,
    raw: {
        sessions: [{ module: 'el-mundial', startedAt: 500, lastSeenAt: 5000, completed }],
        scores: completed ? [{ gameName: 'El Mundial', completed: true }] : [],
        progress: state ? { 'el-mundial': { state: JSON.stringify(state) } } : {},
    },
});

test('Español report: first tries per Puerta, per blank, lowest first-try rate first', () => {
    const students = [];
    for (let i = 0; i < 6; i++) {
        const knewIt = i < 2;   // 2 of 6 put conocía / conocí the right way round
        students.push(esStudent(`s${i}`, [
            gateEv(1, 1, { choiceIndex: 0 }),
            gateEv(2, i < 5 ? 1 : 0, { choiceIndex: i < 5 ? 0 : 1 }),
            gateEv(4, knewIt ? 1 : 0, { choiceIndex: knewIt ? 2 : 1, picks: knewIt ? { a: 'conocía', b: 'conocí' } : { a: 'conocía', b: 'conocía' } }),
            { module: 'el-mundial', event: 'choice', clientTs: 900, meta: { scenarioIndex: 'f1', choiceIndex: i % 3, category: 'fork' } },
        ], { completed: i < 4 }));
    }
    students.push({ uid: 'never', name: 'never', events: [], raw: { sessions: [], scores: [], progress: {} } });
    const d = storyReport(MUNDIAL, MUNDIAL_CFG, students);
    assert.equal(d.n, 7);
    assert.equal(d.played, 6);
    assert.equal(d.finished, 4);
    assert.equal(d.puertas[0].n, 4, 'the Puerta with the lowest first-try rate comes first');
    assert.equal(d.puertas[0].rate, 33);
    assert.equal(d.puertas[0].showPercent, true);
    const blankB = d.puertas[0].blanks.find((b) => b.key === 'b');
    assert.deepEqual(blankB.options.map((o) => [o.k, o.count, o.right]), [['conocí', 2, true], ['conocía', 4, false]]);
    assert.equal(d.worth.text, 'conocía vs. conocí: 4 of 6 picked conocía.');
    assert.deepEqual(d.forks[0].options.map((o) => o.count), [2, 2, 2]);
    // Puertas nobody reached go last, whatever their number.
    assert.deepEqual(d.puertas.slice(-2).map((p) => p.answered), [0, 0]);
    // The one-pick Puerta reads its option from choiceIndex.
    const p2 = d.puertas.find((p) => p.n === 2);
    assert.deepEqual(p2.blanks[0].options.map((o) => o.count), [5, 1]);
});

test('Español report: a replay never overwrites the first try', () => {
    const s = esStudent('replayer', [
        gateEv(4, 0, { picks: { a: 'conocí', b: 'conocía' } }, 1000),
        gateEv(4, 1, { picks: { a: 'conocía', b: 'conocí' } }, 9000),
    ], { state: { done: { 4: 1 }, choice: { 4: { a: 'conocía', b: 'conocí' } }, conf: { 4: 1 } } });
    const mine = studentStory(MUNDIAL, MUNDIAL_CFG, s).puertas.find((p) => p.n === 4);
    assert.equal(mine.right, false);
    assert.deepEqual(mine.picks, { a: 'conocí', b: 'conocía' });
});

test('Español report: fewer than five students shows counts, not percentages', () => {
    const three = [0, 1, 2].map((i) => esStudent(`t${i}`, [gateEv(1, i ? 1 : 0, { choiceIndex: i ? 0 : 1 })]));
    const d = storyReport(MUNDIAL, MUNDIAL_CFG, three);
    assert.equal(MIN_FOR_PERCENT, 5);
    assert.equal(d.puertas.find((p) => p.n === 1).showPercent, false);
});

test('Español report: without readable events it falls back to the session summary and saved picks', () => {
    const s = {
        uid: 'x', name: 'x', events: null,
        raw: {
            sessions: [{ module: 'el-viaje', startedAt: 1, completed: true, summary: { gates: { 1: 1, 4: 0 }, path: { f1: 'recepcion', f2: 'ciudad' } } }],
            scores: [],
            progress: { 'el-viaje': { state: JSON.stringify({ done: { 1: 1, 4: 1 }, choice: { 1: 'facturaba', '4a': 'u', 4: 'u' }, conf: { 1: 1, 4: 0 } }) } },
        },
    };
    const mine = studentStory({ id: 'el-viaje', gameNames: ['El Viaje'] }, VIAJE_CFG, s);
    assert.equal(mine.finished, true);
    assert.equal(mine.puertas[0].right, true);
    assert.deepEqual(mine.puertas[3].picks, { a: 'u', b: 'u' });
    assert.equal(mine.puertas[3].right, false);
    assert.equal(mine.puertas[1].answered, false);
    assert.deepEqual(mine.forks.map((f) => f.text), ['Recepción', 'Qué conocer en Monterrey']);
});

test('Español report: nothing to say when every first try was right, and played stories are found', () => {
    assert.equal(worthFiveStory([{ n: 1, label: 'x', answered: 4, right: 4, blanks: [] }]), null);
    const s = esStudent('p', []);
    assert.deepEqual(playedStoryIds([MUNDIAL, { id: 'el-viaje', gameNames: ['El Viaje'] }], [s]), ['el-mundial']);
});

test('Español report: the Worth five line ends with one period, whether or not the picked label has one (ES-DOT)', () => {
    const puerta = (label) => [{ n: 3, label: 'Ser o estar', answered: 4, right: 1, blanks: [{
        key: 'a', n: 4, rightShare: 0.25,
        options: [{ k: 'r', label: 'Yoel está aburrido.', right: true, count: 1 }, { k: 'w', label, right: false, count: 3 }],
    }] }];
    assert.equal(worthFiveStory(puerta('Yoel es aburrido.')).text, 'Ser o estar: 3 of 4 picked Yoel es aburrido.');
    assert.equal(worthFiveStory(puerta('es')).text, 'Ser o estar: 3 of 4 picked es.');
    assert.equal(worthFiveStory(puerta('¿Dónde es el wifi?')).text, 'Ser o estar: 3 of 4 picked ¿Dónde es el wifi?');
    assert.equal(endSentence('¡Es rica!'), '¡Es rica!');
    assert.equal(endSentence('she is rich'), 'she is rich.');
});

test('Español report: every word a teacher reads avoids score, grade, wrong and at risk', () => {
    const src = readFileSync(new URL('../public/mission-control/teacher.js', import.meta.url), 'utf8');
    const block = src.slice(src.indexOf('/* ESPAÑOL STORIES (2026-11-27)'), src.indexOf("/* One tap from a game's drill-down"));
    const shown = block.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\$\{[^}]*\}/g, '');
    for (const word of [/\bscore/i, /\bgrade/i, /\bwrong\b/i, /at risk/i]) assert.equal(word.test(shown), false, `the Español report says ${word}`);
});

/* ── Embarque → Aduana: the growth view and the flag (2026-11-27) ───────────── */
const { growthReport, presentedGrowth } = await import('../public/mission-control/espanol-report.js');
const CHECKS_CFG = JSON.parse(readFileSync(new URL('../public/espanol/el-mundial/checks.json', import.meta.url), 'utf8')).older;   // its first version (AA-287)
const withChecks = (uid, checks) => ({ uid, name: uid, events: [], raw: { sessions: [], scores: [], progress: { 'el-mundial': { checks } } } });

test('growth view: only students who did both checks count, skill by skill', () => {
    const students = [
        withChecks('a', { form: 'A', emb: [1, 0, 0, 0, 0], adu: [1, 1, 1, 1, 0], embDone: true, aduDone: true }),
        withChecks('b', { form: 'B', emb: [0, 0, 0, 0, 0], adu: [1, 1, 0, 1, 0], embDone: true, aduDone: true }),
        withChecks('c', { form: 'A', emb: [1, 1, 1, 1, 1], adu: [], embDone: true, aduDone: false }),   // boarded, never reached the Aduana
        withChecks('d', { form: 'B', emb: [1, 0], adu: [], embDone: false, aduDone: false }),           // left mid-Embarque
        { uid: 'e', name: 'e', events: [], raw: { sessions: [], scores: [], progress: {} } },
    ];
    const g = growthReport(CHECKS_CFG, 'el-mundial', students);
    assert.equal(g.n, 2);
    assert.equal(g.boarded, 3);
    assert.equal(g.showPercent, false, 'under five students: counts, not percentages');
    assert.deepEqual(g.slots.map((s) => [s.emb, s.adu]), [[1, 2], [0, 2], [0, 1], [0, 2], [0, 0]]);
    assert.equal(g.slots.length, 5);
    assert.match(g.worth, /^Tell a short past story with both tenses: 0 of 2 got it at the Aduana/);
});

test('growth view: five or more students shows percentages; nothing to flag when all got it', () => {
    const five = [0, 1, 2, 3, 4].map((i) => withChecks(`s${i}`, { form: 'A', emb: [0, 0, 0, 0, 0], adu: [1, 1, 1, 1, 1], embDone: true, aduDone: true }));
    const g = growthReport(CHECKS_CFG, 'el-mundial', five);
    assert.equal(g.showPercent, true);
    assert.equal(g.slots[0].aduPct, 100);
    assert.equal(g.worth, null);
    assert.equal(presentedGrowth(CHECKS_CFG, null), null);
    // New shape: right true / false, null for a split. Old shape: an invented share (90 = right).
    assert.deepEqual(presentedGrowth(CHECKS_CFG, { emb: [{ pick: 2, right: false }], adu: [{ pick: 0, right: true }] })[0], { skill: CHECKS_CFG.slots[0].skill, emb: 'other', adu: 'right' });
    assert.deepEqual(presentedGrowth(CHECKS_CFG, { emb: [{ pick: 'split', right: null }], adu: [] })[0], { skill: CHECKS_CFG.slots[0].skill, emb: 'split', adu: null });
    assert.deepEqual(presentedGrowth(CHECKS_CFG, { emb: [{ pick: 1, right: 5 }], adu: [{ pick: 0, right: 90 }] })[0], { skill: CHECKS_CFG.slots[0].skill, emb: 'other', adu: 'right' });
    assert.equal(presentedGrowth(CHECKS_CFG, { emb: [{ pick: 'split', right: 50 }] })[0].emb, 'split');
});

test('growth view: La selva\'s first version had three picture-tap items per check, and its students count', () => {
    const cfg = JSON.parse(readFileSync(new URL('../public/espanol/la-selva/checks.json', import.meta.url), 'utf8')).older;
    assert.equal(cfg.slots.length, 3);
    assert.equal(cfg.A.length, 3);
    assert.equal(cfg.B.length, 3);
    const kid = (uid, checks) => ({ uid, name: uid, events: [], raw: { sessions: [], scores: [], progress: { 'la-selva': { checks } } } });
    const g = growthReport(cfg, 'la-selva', [
        kid('a', { v: 1, form: 'A', emb: [0, 1, 0], adu: [1, 1, 1], embDone: true, aduDone: true }),
        kid('b', { v: 1, form: 'A', emb: [1, 0, 0], adu: [1, 0, 1], embDone: true, aduDone: true }),
        kid('c', { v: 1, form: 'A', emb: [1, 1], adu: [], embDone: false, aduDone: false }),   // left mid-Embarque
    ]);
    assert.equal(g.n, 2);
    assert.equal(g.boarded, 2);
    assert.deepEqual(g.slots.map((s) => [s.emb, s.adu]), [[1, 2], [1, 1], [0, 2]]);
    assert.match(g.worth, /^Color \+ plural/);
});

test('growth view: La Habana has four picture taps per check, plus the two transfer sentences', () => {
    // The first version's checks, kept word for word under `older` (AA-267). The test below has both versions.
    const cfg = JSON.parse(readFileSync(new URL('../public/espanol/la-habana/checks.json', import.meta.url), 'utf8')).older;
    assert.equal(cfg.slots.length, 4);
    assert.equal(cfg.A.length, 4);
    assert.equal(cfg.B.length, 4);
    assert.equal(cfg.transfer.items.length, 2);
    const kid = (uid, checks) => ({ uid, name: uid, events: [], raw: { sessions: [], scores: [], progress: { 'la-habana': { checks } } } });
    const g = growthReport(cfg, 'la-habana', [
        kid('a', { v: 1, form: 'A', emb: [1, 0, 1, 0], adu: [1, 1, 1, 1], tr: [1, 1], embDone: true, aduDone: true, trDone: true }),
        kid('b', { v: 1, form: 'A', emb: [0, 0, 1, 1], adu: [1, 0, 1, 1], tr: [1, 0], embDone: true, aduDone: true, trDone: true }),
        kid('c', { v: 1, form: 'A', emb: [1, 1, 1, 1], adu: [1, 1], tr: [], embDone: true, aduDone: false, trDone: false }),   // left mid-Aduana
    ]);
    assert.equal(g.n, 2);
    assert.equal(g.boarded, 3);
    assert.deepEqual(g.slots.map((s) => [s.emb, s.adu]), [[1, 2], [0, 1], [2, 2], [1, 2]]);
    assert.match(g.worth, /^rico\/rica/);
    assert.equal(g.transfer.n, 2);
    assert.deepEqual(g.transfer.items.map((x) => x.right), [2, 1]);
    // A story with no transfer reports none.
    assert.equal(growthReport(CHECKS_CFG, 'el-mundial', []).transfer, null);
});

// AA-267: La Habana V2. Check slot 2 and two of the four stops are new, so the versions are never counted together.
test('La Habana, two versions: each student is read with the questions they really saw, and slot 2 is never compared', () => {
    const json = (f) => JSON.parse(readFileSync(new URL(`../public/espanol/la-habana/${f}`, import.meta.url), 'utf8'));
    const rep = json('report.json'), chk = json('checks.json');
    const HAB = { id: 'la-habana', name: 'La Habana', gameNames: ['La Habana'], stepsTotal: 6, storyVersion: 2 };
    const ev = (n, score, v) => ({ module: 'la-habana', event: 'choice', clientTs: 1000 + n, meta: { ...(v ? { v } : {}), scenarioIndex: n, choiceIndex: score ? 0 : 1, score, category: 'gate', choice: `p${n}:x` } });
    const kid = (uid, events, checks, more = {}) => ({ uid, name: uid, events, raw: { sessions: [{ module: 'la-habana', startedAt: 500, lastSeenAt: 5000, completed: !!more.finished, stepsTotal: more.v ? 6 : 14, summary: { ...(more.v ? { v: more.v } : {}), mode: 'solo' } }], scores: more.finished ? [{ gameName: 'La Habana', completed: true, finalScore: more.right, ...(more.v ? { v: more.v } : {}) }] : [], progress: { 'la-habana': { ...more.doc, checks } } } });
    const full = (v, emb, adu) => ({ v, form: 'A', emb, adu, tr: [1, 1], embDone: true, aduDone: true, trDone: true });
    const fork = { module: 'la-habana', event: 'choice', clientTs: 900, meta: { scenarioIndex: 'f1', choiceIndex: 0, category: 'fork', choice: 'carro' } };
    const v1 = kid('old', [fork, ev(1, 1), ev(2, 0), ev(3, 1), ev(4, 1)], full(1, [1, 0, 0, 0], [1, 1, 1, 1]), { finished: true, right: 3, doc: { v: '1.1', finished: true } });
    const v2 = kid('new', [ev(5, 1, 2), ev(6, 1, 2), ev(3, 0, 2), ev(4, 1, 2)], full(2, [0, 1, 0, 0], [1, 1, 1, 0]), { finished: true, right: 3, v: 2, doc: { v: '2.0', finished: true } });

    const a = studentStory(HAB, rep, v1), b = studentStory(HAB, rep, v2);
    assert.equal(a.v, 1); assert.equal(b.v, 2);
    assert.deepEqual(a.puertas.map((p) => [p.n, p.right]), [[1, true], [2, false], [3, true], [4, true]]);
    assert.deepEqual(b.puertas.map((p) => [p.n, p.right]), [[5, true], [6, true], [3, false], [4, true]]);
    assert.equal(a.forks.length, 1, 'the old fork still shows for who took it');
    assert.equal(b.forks.length, 0, 'the new story has no fork');
    assert.equal(a.finished, true); assert.equal(b.finished, true);

    // The words: the first version's slot 2 was rica (tasty or rich); the new one is not.
    assert.match(chk.older.slots[1].skill, /rico\/rica/); assert.doesNotMatch(chk.slots[1].skill, /rico\/rica/);
    const g = growthReport(chk, 'la-habana', [v1, v2]);
    assert.equal(g.n, 1, 'the new questions count only who answered them');
    assert.deepEqual(g.slots.map((s) => [s.emb, s.adu]), [[0, 1], [1, 1], [0, 1], [0, 0]]);
    assert.equal(g.older.n, 1);
    assert.deepEqual(g.older.slots.map((s) => [s.emb, s.adu]), [[1, 1], [0, 1], [0, 1], [0, 1]]);

    // A student who replays the new story after finishing the first keeps the first one's result.
    const both = kid('both', [...v1.events, ev(5, 0, 2), ev(6, 0, 2)], full(1, [1, 0, 0, 0], [1, 1, 1, 1]), { finished: true, right: 3, doc: { v: '1.1', finished: true } });
    assert.equal(studentStory(HAB, rep, both).v, 1);
    assert.deepEqual(studentStory(HAB, rep, both).puertas.map((p) => p.right), [true, false, true, true]);
});

// AA-286: La selva V2. Every stop is new (5 to 8) and the check went from three questions to four.
test('La selva, two versions: old answers and the old fork read as they were; new ones are the four new stops', () => {
    const json = (f) => JSON.parse(readFileSync(new URL(`../public/espanol/la-selva/${f}`, import.meta.url), 'utf8'));
    const rep = json('report.json'), chk = json('checks.json');
    const SELVA = { id: 'la-selva', name: 'La selva', gameNames: ['La selva'], stepsTotal: 6, storyVersion: 2 };
    const ev = (n, choiceIndex, score, v) => ({ module: 'la-selva', event: 'choice', clientTs: 1000 + n, meta: { ...(v ? { v } : {}), scenarioIndex: n, choiceIndex, score, category: 'gate', choice: `p${n}:x` } });
    const fork = { module: 'la-selva', event: 'choice', clientTs: 1002, meta: { scenarioIndex: 'f1', choiceIndex: 1, category: 'fork', choice: 'f1:colibries' } };
    const kid = (uid, events, v, checks) => ({ uid, name: uid, events, raw: { sessions: [{ module: 'la-selva', startedAt: 500, lastSeenAt: 5000, completed: true, ...(v ? { summary: { v } } : {}) }], scores: [{ gameName: 'La selva', completed: true, ...(v ? { v } : {}) }], progress: { 'la-selva': { v: v ? '2.0' : '1.3', finished: true, checks } } } });
    const old = kid('old', [ev(1, 1, 1), ev(2, 2, 0), ev(3, 1, 0), ev(4, 0, 1), fork], 0, { v: 1, form: 'A', emb: [1, 0, 0], adu: [1, 1, 1], embDone: true, aduDone: true });
    const now = kid('new', [ev(5, 1, 1, 2), ev(6, 0, 1, 2), ev(7, 1, 0, 2), ev(8, 1, 1, 2)], 2, { v: 2, form: 'A', emb: [1, 0, 1, 0], adu: [1, 1, 1, 0], tr: [1, 0], embDone: true, aduDone: true, trDone: true });
    const a = studentStory(SELVA, rep, old), b = studentStory(SELVA, rep, now);
    assert.deepEqual([a.v, b.v, a.finished, b.finished], [1, 2, true, true]);
    assert.deepEqual(a.puertas.map((p) => [p.n, p.right, p.picks[null] ?? p.picks.null]), [[1, true, 'roca'], [2, false, 'buho'], [3, false, 'trece'], [4, true, '2ranas-1tucan']]);
    assert.deepEqual(a.forks.map((f) => f.pick), ['colibries']);
    assert.deepEqual(b.puertas.map((p) => [p.n, p.name, p.right, p.picks[null] ?? p.picks.null]), [[5, 'En la roca', true, 'mas'], [6, 'En la puerta', true, 'uno'], [7, 'La hora de comer', false, 'mas'], [8, 'La carreta', true, 'mas']]);
    assert.equal(b.forks.length, 0, 'the new story has no fork');
    const g = growthReport(chk, 'la-selva', [old, now]);
    assert.deepEqual([g.n, g.older.n], [1, 1], 'each version counts only its own');
    assert.deepEqual(g.slots.map((s) => [s.emb, s.adu]), [[1, 1], [0, 1], [1, 1], [0, 0]]);
    assert.deepEqual(g.older.slots.map((s) => [s.emb, s.adu]), [[1, 1], [0, 1], [0, 1]]);
    assert.deepEqual(g.transfer.items.map((x) => x.right), [1, 0]);
});

// AA-287: El Mundial V2. Five Puertas and a postcard became four stops (6 to 9), and the check went from five questions to four.
test('El Mundial, two versions: old answers, fork and postcard read as they were; new ones are the four new stops', () => {
    const json = (f) => JSON.parse(readFileSync(new URL(`../public/espanol/el-mundial/${f}`, import.meta.url), 'utf8'));
    const rep = json('report.json'), chk = json('checks.json');
    const M2 = { ...MUNDIAL, stepsTotal: 6, storyVersion: 2 };
    const ev = (n, choiceIndex, score) => gateEv(n, score, { v: 2, choiceIndex, choice: `p${n}:x` });
    const kid = (uid, events, v, checks) => ({ uid, name: uid, events, raw: { sessions: [{ module: 'el-mundial', startedAt: 500, lastSeenAt: 5000, completed: true, ...(v ? { summary: { v } } : {}) }], scores: [{ gameName: 'El Mundial', completed: true, ...(v ? { v } : {}) }], progress: { 'el-mundial': { v: v ? '2.0' : '1.9', finished: true, checks } } } });
    const fork = { module: 'el-mundial', event: 'choice', clientTs: 900, meta: { scenarioIndex: 'f1', choiceIndex: 2, category: 'fork' } };
    const old = kid('old', [gateEv(1, 1, { choiceIndex: 0 }), gateEv(2, 0, { choiceIndex: 1 }), gateEv(4, 0, { picks: { a: 'conocía', b: 'conocía' } }), fork], 0, { v: 1, form: 'A', emb: [1, 0, 0, 0, 1], adu: [1, 1, 1, 0, 1], embDone: true, aduDone: true });
    const now = kid('new', [ev(6, 0, 1), ev(7, 0, 0), ev(8, 0, 1), ev(9, 1, 1)], 2, { v: 2, form: 'A', emb: [1, 0, 1, 0], adu: [1, 1, 1, 0], tr: [1, 0], embDone: true, aduDone: true, trDone: true });
    const a = studentStory(M2, rep, old), b = studentStory(M2, rep, now);
    assert.deepEqual([a.v, b.v, a.finished, b.finished], [1, 2, true, true]);
    assert.deepEqual(a.puertas.filter((p) => p.answered).map((p) => [p.n, p.right]), [[1, true], [2, false], [4, false]]);
    assert.equal(a.forks.length, 1); assert.equal(b.forks.length, 0, 'the new story has no fork');
    assert.deepEqual(b.puertas.map((p) => [p.n, p.name, p.right, p.picks[null] ?? p.picks.null]), [[6, 'En el hostal', true, 'pret'], [7, 'En el tren', false, 'pret'], [8, 'En el estadio', true, 'pret'], [9, 'El final', true, 'imp']]);
    const g = growthReport(chk, 'el-mundial', [old, now]);
    assert.deepEqual([g.n, g.older.n, g.slots.length, g.older.slots.length], [1, 1, 4, 5], 'each version counts only its own');
    assert.deepEqual(g.slots.map((s) => [s.emb, s.adu]), [[1, 1], [0, 1], [1, 1], [0, 0]]);
    assert.deepEqual(g.transfer.items.map((x) => x.right), [1, 0]);
    assert.equal(chk.postcard, undefined, 'the new story has no postcard to score'); assert.ok(chk.older.postcard && chk.older.rubric.length === 4);
});

// AA-288: El Viaje V2. Five Puertas, two forks and a postcard became four stops (6 to 9), and the check went from five questions to four.
test('El Viaje, two versions: old answers, forks and postcard read as they were; new ones are the four new stops', () => {
    const json = (f) => JSON.parse(readFileSync(new URL(`../public/espanol/el-viaje/${f}`, import.meta.url), 'utf8'));
    const rep = json('report.json'), chk = json('checks.json');
    const V2 = { id: 'el-viaje', name: 'El Viaje', gameNames: ['El Viaje'], stepsTotal: 6, storyVersion: 2 };
    const ev = (n, score, extra) => ({ ...gateEv(n, score, extra), module: 'el-viaje' });
    const kid = (uid, events, v, checks) => ({ uid, name: uid, events, raw: { sessions: [{ module: 'el-viaje', startedAt: 500, lastSeenAt: 5000, completed: true, ...(v ? { summary: { v } } : {}) }], scores: [{ gameName: 'El Viaje', completed: true, ...(v ? { v } : {}) }], progress: { 'el-viaje': { v: v ? '2.0' : '1.9', finished: true, checks } } } });
    const fork = (id, i) => ({ module: 'el-viaje', event: 'choice', clientTs: 900, meta: { scenarioIndex: id, choiceIndex: i, category: 'fork' } });
    const old = kid('old', [ev(1, 1, { choiceIndex: 1 }), ev(2, 1, { choiceIndex: 2 }), ev(3, 0, { choiceIndex: 1 }), fork('f1', 1), fork('f2', 2)], 0, { v: 1, form: 'B', emb: [1, 0, 0, 0, 1], adu: [1, 1, 1, 0, 1], embDone: true, aduDone: true });
    const now = kid('new', [[6, 1, 1], [7, 1, 0], [8, 1, 1], [9, 0, 1]].map(([n, choiceIndex, score]) => ev(n, score, { v: 2, choiceIndex, choice: `p${n}:x` })), 2, { v: 2, form: 'A', emb: [1, 0, 1, 0], adu: [1, 1, 1, 0], tr: [0, 1], embDone: true, aduDone: true, trDone: true });
    const a = studentStory(V2, rep, old), b = studentStory(V2, rep, now);
    assert.deepEqual([a.v, b.v, a.finished, b.finished], [1, 2, true, true]);
    assert.deepEqual(a.puertas.filter((p) => p.answered).map((p) => [p.n, p.right]), [[1, true], [2, true], [3, false]]);
    assert.deepEqual(a.forks.map((f) => f.text), ['Recepción', 'Qué conocer en Monterrey']); assert.equal(b.forks.length, 0, 'the new story has no fork');
    assert.deepEqual(b.puertas.map((p) => [p.n, p.name, p.right, p.picks[null] ?? p.picks.null]), [[6, 'La maleta', true, 'imp'], [7, 'La camisa', false, 'imp'], [8, 'El elote', true, 'imp'], [9, 'El correo', true, 'pret']]);
    const g = growthReport(chk, 'el-viaje', [old, now]);
    assert.deepEqual([g.n, g.older.n, g.slots.length, g.older.slots.length], [1, 1, 4, 5], 'each version counts only its own');
    assert.deepEqual(g.transfer.items.map((x) => x.right), [0, 1]);
    assert.equal(chk.postcard, undefined, 'the new story has no postcard to score'); assert.ok(chk.older.postcard && chk.older.rubric.length === 4);
});

/* ── Presented sessions: no invented percentages (2026-11-27, AA-17) ──────────── */
const { presentedVote } = await import('../public/mission-control/espanol-report.js');

test('presented votes: a quick vote reads as a label, never numbers, in either saved shape', () => {
    assert.deepEqual(presentedVote({ mode: 'quick', quick: 'B', pick: 'B' }), { mode: 'quick', quick: 'B' });
    assert.deepEqual(presentedVote({ mode: 'quick', quick: 'split', pick: 'A' }), { mode: 'quick', quick: 'split' });
    // Saved before AA-17: invented shares. The label comes back; the numbers do not.
    assert.deepEqual(presentedVote({ mode: 'quick', counts: null, shares: { A: 5, B: 90, C: 5 }, pick: 'B' }), { mode: 'quick', quick: 'B' });
    assert.deepEqual(presentedVote({ mode: 'quick', counts: null, shares: { A: 50, B: 50 }, pick: 'A' }), { mode: 'quick', quick: 'split' });
    assert.equal(presentedVote(null), null);
});

test('presented votes: exact counts come back as the counts entered, old shape or new', () => {
    assert.deepEqual(presentedVote({ mode: 'exact', counts: { A: 18, B: 6 }, pick: 'A' }), { mode: 'exact', counts: { A: 18, B: 6 }, total: 24 });
    assert.deepEqual(presentedVote({ mode: 'exact', counts: { A: 3, B: 1 }, shares: { A: 75, B: 25 } }), { mode: 'exact', counts: { A: 3, B: 1 }, total: 4 });
});

test('presented votes: the Reports tab no longer prints "about N%" for a quick vote', () => {
    const src = readFileSync(new URL('../public/mission-control/teacher.js', import.meta.url), 'utf8');
    const fn = src.slice(src.indexOf('function presentedHtml('), src.indexOf('function drillStoryHtml('));
    assert.doesNotMatch(fn, /about \$\{/);
    assert.doesNotMatch(fn, /shares/);
    assert.doesNotMatch(src, /approx/);
});

test('item banks: five slots, five items per form, the right option first, a rule for each', () => {
    for (const story of ['el-mundial', 'el-viaje']) {
        const file = JSON.parse(readFileSync(new URL(`../public/espanol/${story}/checks.json`, import.meta.url), 'utf8'));
        assert.equal(file.story, story);
        const bank = file.older || file;   // the first versions (AA-287, AA-288)
        assert.equal(bank.slots.length, 5);
        assert.equal(bank.rubric.length, 4);
        assert.ok(bank.postcard.length > 20);
        for (const form of ['A', 'B']) {
            assert.equal(bank[form].length, 5);
            for (const it of bank[form]) { assert.equal(it.a, 0); assert.ok(it.o.length >= 2 && it.q && it.why); }
        }
        assert.equal(/\bvos\b/i.test(JSON.stringify([bank.A, bank.B])), false, 'vos is in the story, not measured by the checks');
    }
});

// 2026-11-27: the founder reviewed the item bank and turned the checks on in production.
// The host rules below still matter if the switch is ever turned off again, so they are tested
// against a copy of site-config.js with the switch forced off (FLAG_OFF_SRC).
test('ESPANOL_CHECKS_ON: on in production (founder, 2026-11-27); with the switch off, only staging, previews and local', async () => {
    const vm = await import('node:vm');
    const src = readFileSync(new URL('../public/js/site-config.js', import.meta.url), 'utf8');
    const offSrc = src.replace('var PRODUCTION_ESPANOL_CHECKS = true;', 'var PRODUCTION_ESPANOL_CHECKS = false;');
    assert.notEqual(offSrc, src);
    const flagIn = (code, hostname) => { const window = { location: { hostname } }; vm.runInNewContext(code, { window }); return window.AG_CONFIG.ESPANOL_CHECKS_ON; };
    for (const h of ['allgoodacademy.com', 'www.allgoodacademy.com', 'allgood-academy.web.app', 'allgood-academy.firebaseapp.com', 'allgood-academy--staging-ba3i7t07.web.app', 'localhost']) {
        assert.equal(flagIn(src, h), true, `the checks are on for everyone, including "${h}"`);
    }
    for (const h of ['allgoodacademy.com', 'www.allgoodacademy.com', 'allgood-academy.web.app', 'allgood-academy.firebaseapp.com', 'example.com', '', 'allgood-academy--staging.evil.com']) {
        assert.equal(flagIn(offSrc, h), false, `with the switch off, the checks must be off on "${h}"`);
    }
    for (const h of ['allgood-academy--staging-ba3i7t07.web.app', 'allgood-academy--pr97-claude-x-abc123.web.app', 'localhost', '127.0.0.1']) {
        assert.equal(flagIn(offSrc, h), true, `the checks should be on at "${h}"`);
    }
    // Nothing in a story or in Mission Control shows the checks without reading the flag.
    const checksSrc = readFileSync(new URL('../public/js/espanol-checks.js', import.meta.url), 'utf8');
    assert.match(checksSrc, /if \(CFG\.ESPANOL_CHECKS_ON\) \{ start\(\); return; \}/);
    // With the flag off, the file stops unless the preview was asked for, and then only starts for an admin.
    assert.match(checksSrc, /if \(!CFG\.checksPreviewAsked \|\| typeof CFG\.espanolChecksFor !== 'function' \|\| !ST\) return;/);
    assert.match(checksSrc, /if \(CFG\.espanolChecksFor\(u\)\) start\(\);/);
    assert.match(src, /var PRODUCTION_ESPANOL_CHECKS = true;/, 'the founder turned the checks on in production on 2026-11-27');
});

/* ── Review of #97 (2026-11-27): the admin-only preview, and teacher-only Presentar ───────── */
const vmod = await import('node:vm');
const SITE_CONFIG_SRC = readFileSync(new URL('../public/js/site-config.js', import.meta.url), 'utf8');
// The preview only matters while the production switch is off, so these tests run on a copy with it off.
const SITE_CONFIG_OFF_SRC = SITE_CONFIG_SRC.replace('var PRODUCTION_ESPANOL_CHECKS = true;', 'var PRODUCTION_ESPANOL_CHECKS = false;');
const configAt = (hostname, search = '') => { const window = { location: { hostname, search } }; vmod.runInNewContext(SITE_CONFIG_OFF_SRC, { window }); return window.AG_CONFIG; };
const ADMIN = { email: 'balgood93@gmail.com', emailVerified: true, isAnonymous: false };

test('checks preview on production (switch off): only an admin account WITH ?checks=preview sees them', () => {
    const plain = configAt('allgoodacademy.com');
    const asked = configAt('allgoodacademy.com', '?checks=preview');
    assert.equal(plain.ESPANOL_CHECKS_ON, false);
    assert.equal(asked.ESPANOL_CHECKS_ON, false, 'the parameter never turns the flag itself on');
    assert.equal(asked.checksPreviewAsked, true);
    assert.equal(asked.espanolChecksFor(ADMIN), true);
    assert.equal(asked.espanolChecksFor({ ...ADMIN, email: 'Learning@AllgoodAcademy.com' }), true);
    // An admin who did not ask sees the site as everyone does.
    assert.equal(plain.espanolChecksFor(ADMIN), false);
    // Nobody else, whatever the URL says.
    const others = [
        null, undefined, {},
        { email: 'teacher@school.org', emailVerified: true, isAnonymous: false },              // another teacher
        { email: null, isAnonymous: true },                                                    // a student
        { email: 'kid123@save.allgoodacademy.com', emailVerified: false, isAnonymous: false }, // a student with a save code
        { ...ADMIN, emailVerified: false },                                                    // an unverified claim to an admin address
        { ...ADMIN, isAnonymous: true },
        { ...ADMIN, email: 'balgood93@gmail.com.evil.com' },
    ];
    for (const u of others) assert.equal(asked.espanolChecksFor(u), false, `must not preview for ${JSON.stringify(u)}`);
    for (const search of ['?checks=1', '?checks=previews', '?xchecks=preview', '?src=test']) assert.equal(configAt('allgoodacademy.com', search).espanolChecksFor(ADMIN), false, search);
    assert.equal(configAt('allgoodacademy.com', '?src=test&checks=preview').espanolChecksFor(ADMIN), true);
    // Where the flag is on (staging), everyone sees the checks, as before.
    assert.equal(configAt('allgood-academy--staging-ba3i7t07.web.app').espanolChecksFor(null), true);
});

test('checks preview: the admin list is the one firestore.rules and Insider use', () => {
    const list = (src, re) => (src.match(re) || ['', ''])[1].match(/'[^']+'/g).map((x) => x.slice(1, -1)).sort();
    const fromConfig = list(SITE_CONFIG_SRC, /var ADMIN_EMAILS = \[([^\]]+)\]/);
    const fromRules = list(readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), /request\.auth\.token\.email in \[([^\]]+)\]/);
    const fromInsider = list(readFileSync(new URL('../public/insider/index.html', import.meta.url), 'utf8'), /const ALLOWED_EMAILS = \[([^\]]+)\]/);
    assert.equal(fromConfig.length, 2);
    assert.deepEqual(fromConfig, fromRules);
    assert.deepEqual(fromConfig, fromInsider);
    // Mission Control decides per signed-in user, never from the flag alone.
    const teacherSrc = readFileSync(new URL('../public/mission-control/teacher.js', import.meta.url), 'utf8');
    assert.match(teacherSrc, /CHECKS_ON = !!\(window\.AG_CONFIG && typeof window\.AG_CONFIG\.espanolChecksFor === 'function' && window\.AG_CONFIG\.espanolChecksFor\(user\)\);/);
});

/* /js/story-tracking.js in a tiny fake page: who is signed in, what their profile says, and
   whether the URL asks for Presentar. Returns what was written. */
async function storyTrackingAs({ search, user, role, accountFails = false }) {
    const src = readFileSync(new URL('../public/js/story-tracking.js', import.meta.url), 'utf8');
    const writes = { saved: [], loaded: [] };
    const AuthCore = {
        auth: { currentUser: user }, db: {}, appId: 'allgood-academy',
        startSession: async () => user,
        getAccount: async () => { if (accountFails) throw new Error('permission-denied'); return { role }; },
        saveModuleProgress: async (slug, data) => { writes.saved.push([slug, data]); },
        loadModuleProgress: async (slug) => { writes.loaded.push(slug); return { state: '{}' }; },
    };
    const Telemetry = Object.fromEntries(['init', 'plan', 'step', 'choice', 'complete', 'summary', 'track', 'restart'].map((k) => [k, () => {}]));
    const window = { AuthCore, Telemetry };
    const document = { createElement: () => ({}), head: { appendChild: () => {} } };
    vmod.runInNewContext(src, { window, document, location: { search }, setTimeout, Promise, console });
    const ST = window.StoryTrack;
    const presenting = await ST.presentar;
    await ST.saveProgress('el-mundial', { finished: false, state: '{}' });
    const resumed = await ST.loadProgress('el-mundial');
    return { presenting, saved: writes.saved.length, loaded: writes.loaded.length, resumed, asked: ST.presentarAsked };
}
const TEACHER_USER = { uid: 't1', isAnonymous: false, email: 't@school.org' };
const ANON_STUDENT = { uid: 's1', isAnonymous: true };
const SAVED_STUDENT = { uid: 's2', isAnonymous: false, email: 'abc@save.allgoodacademy.com' };

test('Presentar: a signed-in teacher who asks for it presents, and their own progress is not written', async () => {
    const r = await storyTrackingAs({ search: '?mode=presentar&class=KM7QPD', user: TEACHER_USER, role: 'teacher' });
    assert.deepEqual([r.presenting, r.saved, r.loaded, r.resumed], [true, 0, 0, null]);
});

test('Presentar: a student who adds ?mode=presentar gets the normal story, tracked', async () => {
    for (const [user, role] of [[ANON_STUDENT, 'student'], [SAVED_STUDENT, 'student'], [null, 'student']]) {
        const r = await storyTrackingAs({ search: '?mode=presentar', user, role });
        assert.equal(r.asked, true);
        assert.equal(r.presenting, false, `must not present for ${JSON.stringify(user)}`);
        if (user) assert.deepEqual([r.saved, r.loaded], [1, 1], 'progress is saved and resumed as in solo play');
    }
    // An anonymous session can't claim it either, even if a profile said "teacher".
    assert.equal((await storyTrackingAs({ search: '?mode=presentar', user: ANON_STUDENT, role: 'teacher' })).presenting, false);
});

test('Presentar: when the profile cannot be read the parameter is ignored (tracked), and a teacher without it plays solo', async () => {
    const unreadable = await storyTrackingAs({ search: '?mode=presentar', user: TEACHER_USER, role: 'teacher', accountFails: true });
    assert.deepEqual([unreadable.presenting, unreadable.saved], [false, 1]);
    const solo = await storyTrackingAs({ search: '?src=test', user: TEACHER_USER, role: 'teacher' });
    assert.deepEqual([solo.asked, solo.presenting, solo.saved, solo.loaded], [false, false, 1, 1]);
});

test('Presentar: the player and the checks both wait for that answer, never the URL alone', () => {
    const player = readFileSync(new URL('../public/js/story-presentar.js', import.meta.url), 'utf8');
    // AA-60 VS2: StoryTrack.presentar is still the only thing that activates the player (a teacher
    // account with the mode on), and the Present mode button waits for StoryTrack.teacher.
    assert.match(player, /ST0\.presentar\.then\(function \(on\) \{\s*ON = !!on;\s*if \(ON\) \{ activate\(\);/);
    assert.equal((player.match(/\bactivate\(\)/g) || []).length, 2, 'activate() is called from one place');
    assert.match(player, /if \(isTeacher\) mountButton\(\);/);
    // Nothing of the player is built before activate(): the class, the bar and the stylesheet are all inside it.
    const before = player.slice(0, player.indexOf('function activate()'));
    assert.equal(/classList\.add\('presentar'\)|pm-bar|story-presentar\.css/.test(before.replace(/^\s*\/\/.*$/gm, '')), false);
    const checks = readFileSync(new URL('../public/js/espanol-checks.js', import.meta.url), 'utf8');
    assert.match(checks, /var mode = ST && ST\.presentar \?/);
    assert.equal(/window\.StoryPresentar\.active/.test(checks), false);
});

/* ── THE FRIDAY REPORT'S WEEK (AA-40): the same items, statuses and worth sentence as the
   dashboard, from derive.js. functions/weekly-report.js runs a synced copy. ── */
{
    const SIM = { id: 'water-cycle', name: 'Where rain comes from', type: 'sim', stream: 'water-cycle', eventPrefix: 'wc', stepsTotal: 6, url: '/simulations/watercycle/' };
    const items = { 'water-cycle': itemFromRegistry(SIM, 'water-cycle', MODULE_DATA) };
    const raw = (uid, sessions = [], extra = {}) => ({ row: { uid, displayName: `Nick ${uid}` }, scores: [], attempts: [], progress: {}, sessions, gameSessions: [], ...extra });
    // A visit that reached the last step calls Telemetry.complete(), which sets completed: true.
    const sess = (uid, ms, maxStep) => ({ uid, module: 'watercycle', stream: 'water-cycle', maxStep, startedAt: ms, lastSeenAt: ms, activeMs: 1000, ...(maxStep >= 6 ? { completed: true } : {}) });
    const mk = (r) => { const s = studentFromRaw(r, assignmentForStudent({ assignedSims: ['water-cycle'] }, null, MODULE_DATA), MODULE_DATA, NOW); s.events = []; return s; };

    test('itemFromRegistry/itemStatus: a simulation is finished when its visit completed (metrics.js)', () => {
        const it = items['water-cycle'];
        assert.equal(it.type, 'sim');
        assert.equal(it.kind, 'sim');
        assert.deepEqual(itemStatus(mk(raw('a', [sess('a', daysAgo(1), 6)])), it), { done: true, started: true, label: 'Finished' });
        assert.equal(itemStatus(mk(raw('b', [sess('b', daysAgo(1), 2)])), it).label, 'Step 2 of 6');
        const story = itemFromRegistry({ id: 'el-viaje', name: 'El Viaje', type: 'story', stream: 'espanol', stepsTotal: 12 }, 'el-viaje', MODULE_DATA);
        assert.equal(story.type, 'sim');
        assert.equal(story.stream, null, 'a story is matched by its id, never the shared espanol stream');
        assert.equal(drillFor(story, [], MODULE_DATA), null);
    });

    test('weekForClass: null when nobody did anything inside the week', () => {
        const students = [mk(raw('a', [sess('a', daysAgo(9), 3)])), mk(raw('b'))];
        assert.equal(weekForClass({ students, items, moduleData: MODULE_DATA, limit: 30 }, NOW), null);
    });

    test('weekForClass: active count, what was played, and the worth sentence Mission Control would show', () => {
        const a = mk(raw('a', [sess('a', daysAgo(1), 3)]));
        a.events = [{ uid: 'a', module: 'watercycle', stream: 'water-cycle', event: 'wc_reveal', meta: { step: 4, matched: false }, ts: daysAgo(1) }];
        const b = mk(raw('b', [sess('b', daysAgo(2), 6)]));
        const c = mk(raw('c'));
        const w = weekForClass({ students: [a, b, c], items, moduleData: MODULE_DATA, limit: 30 }, NOW);
        assert.equal(w.active, 2);
        assert.equal(w.n, 3);
        assert.deepEqual(w.played.map((p) => [p.id, p.players, p.finished, p.started]), [['water-cycle', 2, 1, 2]]);
        assert.equal(w.worth.text, worthFiveMinutes(drillFor(items['water-cycle'], [a, b, c], MODULE_DATA)));
        assert.match(w.worth.text, /^Only 0% predicted Step 4/);
        assert.equal(w.hiddenActive, 0);
        // Quiet / Struggling: the same counts the roster shows for these students.
        assert.deepEqual({ quiet: w.quiet, struggling: w.struggling }, flagCounts([a, b, c]));
        assert.equal(w.quiet, 1, 'c has never started');
    });

    test('weekForClass: the email\'s Quiet / Struggling counts are the roster\'s, over the same shown students', () => {
        const students = Array.from({ length: 5 }, (_, i) => Object.assign(mk(raw(`s${i}`, [sess(`s${i}`, daysAgo(i < 2 ? 1 : 6), 1)])), { joinedAt: i + 1 }));
        students[0].struggling = true;
        const w = weekForClass({ students, items, moduleData: MODULE_DATA, limit: 4 }, NOW);
        const shown = capRoster(students, { limit: 4, pro: false }).shown;
        assert.deepEqual({ quiet: w.quiet, struggling: w.struggling }, flagCounts(shown));
        assert.deepEqual({ quiet: w.quiet, struggling: w.struggling }, { quiet: 2, struggling: 1 });
    });

    test('weekForClass: on the free plan, students past the limit are only a count', () => {
        const students = Array.from({ length: 5 }, (_, i) => Object.assign(mk(raw(`s${i}`, [sess(`s${i}`, daysAgo(1), 1)])), { joinedAt: i + 1 }));
        const w = weekForClass({ students, items, moduleData: MODULE_DATA, limit: 3 }, NOW);
        assert.equal(w.n, 3);
        assert.equal(w.active, 3);
        assert.equal(w.hiddenActive, 2);
        assert.equal(weekForClass({ students, items, moduleData: MODULE_DATA, limit: 3, pro: true }, NOW).hiddenActive, 0);
    });
}

/* AA-73: Insider's Learning drill-down. questionSplits() counts each answer on the first try
   (firstPass) and over all tries, reads an older lab version in its own words, and leaves out
   Present-mode answers. */
test('questionSplits: first tries vs all tries, versions, Present mode, who picked', async () => {
    const { questionSplits, answerNotes } = await import('../public/mission-control/derive.js');
    const pb = MODULE_DATA['professional-brand'];
    const at = (step, choiceIndex, score, ms, extra = {}) => ({ scenarioIndex: step, choiceIndex, score, labVersion: 2, timestamp: ms, ...extra });
    const stu = (uid, rows) => ({ uid, name: uid.toUpperCase(), code: 'C1', modules: { [pb.id]: { attempts: rows.reduce((o, r) => { (o[r.scenarioIndex] = o[r.scenarioIndex] || []).push(r); return o; }, {}) } } });
    const students = [
        stu('a', [at(2, 1, 1, 100), at(2, 0, 3, 200, { replay: true })]),   // first: Post it (wrong); then the bug report
        stu('b', [at(2, 0, 3, 100)]),
        stu('c', [at(2, 2, 0, 100, { mode: 'class' })]),                      // Present mode: left out
        stu('d', [{ scenarioIndex: 2, choiceIndex: 0, timestamp: 50 }]),         // no labVersion: v1 words
    ];
    const qs = questionSplits(pb, students, { names: true });
    const q = qs.find((x) => x.key === '2|2');
    assert.equal(q.title, "Marcus's review");
    assert.equal(q.firstStudents, 2);
    assert.equal(q.firstRight, 1);
    assert.deepEqual(q.options.map((o) => o.first), [1, 1, 0]);
    assert.deepEqual(q.options.map((o) => o.all), [2, 1, 0]);
    assert.deepEqual(q.options.map((o) => o.best), [true, false, false]);
    assert.deepEqual(q.options[0].who.map((w) => [w.uid, w.try, w.first]), [['a', 2, false], ['b', 1, true]]);
    const old = qs.find((x) => x.old);
    assert.equal(old.version, 1);
    assert.equal(old.title, pb.versions[1].steps[2].title);
    // A window: only tries since 150 count, and a's first try (at 100) is outside it.
    const late = questionSplits(pb, students, { since: 150 }).find((x) => x.key === '2|2');
    assert.equal(late.firstStudents, 0);
    assert.equal(late.allTries, 1);
    const notes = answerNotes([{ i: 0, best: true, n: 30 }, { i: 1, best: false, n: 9 }, { i: 2, best: false, n: 1 }]);
    assert.equal(notes.commonWrong.i, 1);
    assert.deepEqual(notes.dead.map((o) => o.i), [2]);
});

/* SKILL COVERAGE BATCH B (AA-143, SK3): the Real World Ready and Room to Think Challenges join
   Mission Control's data and are tagged. The Room to Think labs record no per-Case answer yet, so
   they are Practices (registry skillRole), never evidence. AA-204: the Real World Ready labs were
   rebuilt and now record answers (items), and its Challenge has 24 new situations (rw-v2). */
{
    const B = Object.fromEntries(REG_ROWS.map((m) => [m.id, m]));
    const RWR_LABS = ['money-as-a-skill', 'conflict-has-a-winner', 'reading-the-room'];
    const RTT_LABS = ['ten-voices-one-source', 'the-question-decides-the-answer', 'where-you-say-it', 'the-cost-of-later'];
    const five = (id, steps, right = 3) => ['a', 'b', 'c', 'd', 'e'].map((u, i) => ({ uid: u, name: u, modules: {},
        events: steps.map((step, j) => answer(id, step, i < right ? 3 : 0, j + 1)) }));

    test('AA-143: both Challenges are in MODULE_DATA, 1-based, with the page\'s own words and scores', () => {
        for (const [id, slug, game] of [['rwr-challenge', 'rwr-challenge', 'Real World Ready Challenge'], ['rtt-challenge', 'rtt-challenge', 'Room to Think Challenge']]) {
            const m = MODULE_DATA[id];
            assert.ok(m, id);
            assert.equal(m.kind, 'challenge'); assert.equal(m.indexBase, 1); assert.equal(m.stepsTotal, 24);
            assert.equal(m.slug, slug); assert.deepEqual(m.gameNames, [game]);
            assert.deepEqual(m.gameNames, B[id].gameNames, `${id}: the registry's gameNames`);
            // Three options, exactly one best answer (Room to Think's Q4 has two that score 1).
            for (const st of m.steps) { assert.equal(st.choices.length, 3); assert.equal(st.choices.filter((c) => c.score === 3).length, 1); }
        }
        // Spot checks against the pages: RWR scenario 1 is the poster board (M-1), RTT scenario 13 the school trip (A1).
        assert.match(MODULE_DATA['rwr-challenge'].steps[0].title, /poster board/);
        // The page cuts " Question: What do you do?" off each title before showing it, so the report does too.
        assert.equal(MODULE_DATA['rwr-challenge'].steps.filter((s) => /Question:/.test(s.title)).length, 0);
        assert.match(MODULE_DATA['rwr-challenge'].steps[0].title, /“\$6 each\?”$/);
        assert.equal(MODULE_DATA['rwr-challenge'].steps[0].choices[0].score, 3);
        assert.match(MODULE_DATA['rtt-challenge'].steps[12].title, /school trip/);
        assert.equal(MODULE_DATA['rtt-challenge'].steps[12].choices[2].text, 'Let it run and tell him in the car');
        // The DDC and AIC entries are untouched by adding these two.
        assert.equal(MODULE_DATA.ddc.stepsTotal, 28); assert.equal(MODULE_DATA.aic.stepsTotal, 24);
    });

    test('AA-143: every RWR and RTT scenario is tagged, each to one skill, matched by content (the C&LS calls hold)', () => {
        for (const id of ['rwr-challenge', 'rtt-challenge']) {
            assert.deepEqual(Object.keys(ITEMS_OF[id]).map(Number), [...Array(24).keys()], `${id}: all 24`);
            for (const it of Object.values(ITEMS_OF[id])) { assert.equal(it.skills.length, 1); assert.ok(SKILL_CAT[it.skills[0]], it.skills[0]); }
        }
        const r = (step) => ITEMS_OF['rwr-challenge'][step].skills[0];
        const t = (step) => ITEMS_OF['rtt-challenge'][step].skills[0];
        // RWR (AA-204, rw-v2): the topics are mixed in the data, so each skill is checked against its step's topic.
        const AREA = { money: /^fin\.money\./, conflict: /^sel\.conflict\./, reading_room: /^sel\.social\./ };
        MODULE_DATA['rwr-challenge'].steps.forEach((st, s) => assert.match(r(s), AREA[st.category], `scenario ${s + 1}`));
        assert.equal(r(6), 'fin.money.terms-first', 'M-3, the borrowed calculator');
        assert.match(MODULE_DATA['rwr-challenge'].steps[6].title, /borrow your \$30 calculator/);
        assert.equal(r(8), 'sel.conflict.repair', 'C-3, the lost hoodie');
        assert.equal(r(4), 'sel.social.adjust-live', 'R-2, the team photo');
        assert.equal(r(10), 'sel.social.check-the-read', 'R-4, the drawing with no like: sit with not knowing');
        // RTT: S, Q, A, L in sixes.
        assert.equal(t(15), 'sel.social.right-room', 'A4, the haircut: something true and small now, properly later');
        assert.equal(t(17), 'sel.social.who-needs-to-know', 'A6, quiet is not secret');
        assert.equal(t(23), 'sel.self.plan-for-others', 'L6, take the early draft to the Tuesday drop-in');
        assert.equal(t(21), 'sel.self.first-ten-minutes', 'L4, the dairy-free menu');
        assert.match(MODULE_DATA['rtt-challenge'].steps[15].title, /haircut/);
        assert.match(MODULE_DATA['rtt-challenge'].steps[23].title, /drop-in/);
    });

    test('AA-143: a class with RWR Challenge answers shows the fin / conflict / social rows on the Skills card', () => {
        const id = 'rwr-challenge';
        const students = five(id, [...Array(24).keys()]);
        const res = skillSplits(MODULE_DATA, { [id]: ITEMS_OF[id] }, students);
        const ids = res.skills.map((k) => k.id);
        assert.equal(ids.filter((k) => k.startsWith('fin.money.')).length, 6);
        assert.equal(ids.filter((k) => k.startsWith('sel.conflict.')).length, 5);
        assert.equal(ids.filter((k) => k.startsWith('sel.social.')).length, 5);
        assert.equal(ids.length, 16);
        for (const k of res.skills) {
            assert.ok(SKILL_CAT[k.id] && SKILL_CAT[k.id].name, `${k.id} has a row name`);
            assert.equal(k.enough, true); assert.equal(k.students, 5);
            assert.equal(k.right / k.checks, 3 / 5);
        }
        // Two scenarios feed Split costs by use (M-1 and M-7): ten checks.
        assert.equal(skillOf(res, 'fin.money.fair-split').checks, 10);
        assert.equal(skillOf(res, 'sel.social.check-the-read').checks, 20, 'R-1, R-4, R-7, R-8');
        // The answer joins at scenarioIndex - 1: one right answer at scenario 16 (the sandwich, M-6) is "Ask about the price".
        const one = skillSplits(MODULE_DATA, { [id]: ITEMS_OF[id] }, [{ uid: 'z', name: 'z', modules: {}, events: [choiceEv('rwr-challenge', 16, 0, 3, 1, V2)] }]);
        assert.deepEqual(one.skills.filter((k) => k.checks).map((k) => k.id), ['fin.money.ask']);
        // Under 70% on 5+ students: reteach names a Challenge scenario that feeds it.
        const weak = skillSplits(MODULE_DATA, { [id]: ITEMS_OF[id] }, five(id, [...Array(24).keys()], 1));
        const re = reteachFirst(weak, SKILL_CAT);
        assert.ok(re && re.where && re.where.module === id);
    });

    test('AA-143: the same for the RTT Challenge, and Raise it in the right room combines with the Digital Decisions labs', () => {
        const id = 'rtt-challenge';
        const res = skillSplits(MODULE_DATA, { [id]: ITEMS_OF[id] }, five(id, [...Array(24).keys()]));
        assert.deepEqual(res.skills.map((k) => k.id).sort(), ['dc.info.count-origins', 'dc.info.go-to-origin', 'dc.info.look-another-way', 'dc.info.neutral-question',
            'sel.self.first-ten-minutes', 'sel.self.plan-for-others', 'sel.social.right-room', 'sel.social.who-needs-to-know']);
        assert.equal(skillOf(res, 'sel.social.right-room').checks, 25, 'A1, A2, A3, A4, A5');
        const both = skillSplits(MODULE_DATA, { 'social-intelligence': ITEMS_OF['social-intelligence'], [id]: ITEMS_OF[id] },
            ['a', 'b', 'c', 'd', 'e'].map((u) => ({ uid: u, name: u, modules: {}, events: [choiceEv(MODULE_DATA['social-intelligence'].slug, 1, 0, 3, 1, V2), answer(id, 12, 0, 2)] })));
        const k = skillOf(both, 'sel.social.right-room');
        assert.deepEqual(k.items.filter((x) => x.checks).map((x) => `${x.module}:${x.step}`), ['rtt-challenge:12', 'social-intelligence:1'], 'weakest first');
        assert.equal(k.right, 5); assert.equal(k.checks, 10);
    });

    test('AA-143: the 23 new skills carry the CASEL competency named for their GoodBlock, and reteach a tagged item', () => {
        // The CASEL row each lab had in the For teachers table until AA-261. The Room to Think ones live in content/standards.json.
        const RWR = { 'money-as-a-skill': ['CASEL Responsible Decision-Making', 'CASEL Self-Management'], 'conflict-has-a-winner': ['CASEL Relationship Skills', 'CASEL Self-Management'], 'reading-the-room': ['CASEL Social Awareness'] };
        const { _, 'your-move': yourMove, ...rtt } = JSON.parse(readFileSync(new URL('../content/standards.json', import.meta.url), 'utf8')).casel;
        const want = { ...RWR, ...rtt };
        assert.equal(Object.keys(want).length, 7);
        let n = 0;
        for (const [lab, casel] of Object.entries(want)) {
            // AA-204: a Real World Ready lab proves its skills itself, so each is retaught in its own Case.
            const proves = RWR_LABS.includes(lab);
            for (const k of proves ? [...new Set(Object.values(B[lab].items).flatMap((it) => it.skills))] : B[lab].practicesSkills) {
                if (k === 'sel.social.right-room') continue;   // existing skill (AA-130), standards from Social Intelligence
                n += 1;
                // AA-159 (C&LS standards pass): the CASEL codes are the live row; ISTE, CSTA and CCSS may sit beside them.
                assert.deepEqual(SKILL_CAT[k].standards.filter((c) => /^CASEL /.test(c)).sort(), [...casel].sort(), `${k}: ${lab}'s CASEL row`);
                const r = SKILL_CAT[k].reteach;
                assert.equal(r.module, proves ? lab : 'rtt-challenge', `${k}: where to reteach it`);
                assert.ok(ITEMS_OF[r.module][r.step].skills.includes(k), `${k}: that item feeds it`);
            }
        }
        assert.equal(n, 23);
    });

    test('AA-143: the RTT labs are Practices with no items, so they never count as evidence; the RWR labs prove theirs (AA-204)', () => {
        for (const id of RTT_LABS) {
            const m = B[id];
            assert.equal(m.skillRole, 'practices', id);
            assert.equal(m.items, undefined, `${id}: no items (records no per-Case answer yet)`);
            assert.ok(m.practicesSkills.length >= 2);
            for (const k of m.practicesSkills) assert.ok(SKILL_CAT[k], k);
        }
        // Every skill a Challenge proves is practised by one of its pack's labs: the growth pair, once the labs record answers.
        for (const id of RWR_LABS) {
            assert.equal(B[id].skillRole, undefined, id); assert.equal(B[id].practicesSkills, undefined, id);
            // Cases 2 to 6 are graded; Case 1 and the debrief are not.
            assert.deepEqual(Object.keys(B[id].items), ['1', '2', '3', '4', '5'], id);
            assert.equal(MODULE_DATA[id].stepsTotal, B[id].stepsTotal, id);
            for (const st of [1, 2, 3, 4, 5]) assert.equal(MODULE_DATA[id].steps[st].choices.length, 3, `${id} Case ${st + 1}`);
        }
        for (const [ch, labs] of [['rwr-challenge', RWR_LABS], ['rtt-challenge', RTT_LABS]]) {
            const practised = new Set(labs.flatMap((l) => B[l].practicesSkills || Object.values(B[l].items).flatMap((it) => it.skills)));
            for (const it of Object.values(ITEMS_OF[ch])) assert.ok(practised.has(it.skills[0]), `${ch}: ${it.skills[0]}`);
        }
    });

    test('AA-204: an old Real World Ready Challenge answer reads in its old words and never counts for the new questions', () => {
        const meta = MODULE_DATA['rwr-challenge'];
        assert.equal(meta.labVersion, 2); assert.equal(meta.challengeVersion, 'rw-v2');
        assert.equal(meta.versions[1].steps.length, 24);
        assert.match(meta.versions[1].steps[0].title, /\$30 speaker/);
        const old = drillStudent('a', 'Ana', { moduleId: meta.id, maxStep: 1, events: [choiceEv(meta.slug, 1, 1, 3, 1)] });
        const rows = choiceLevelRows([old], [meta]);
        assert.equal(rows[0].choice, meta.versions[1].steps[0].choices[1].text + ' (earlier version of this lesson)');
        assert.equal(drillChallenge(meta, [old]).hardest.length, 0);
        assert.deepEqual(skillSplits(MODULE_DATA, { [meta.id]: ITEMS_OF[meta.id] }, [old]).skills.filter((k) => k.checks), [], 'no old answer is a check for a skill');
        // A new answer reads in the new words.
        const now = drillStudent('b', 'Ben', { moduleId: meta.id, maxStep: 1, events: [choiceEv(meta.slug, 1, 0, 3, 1, V2)] });
        assert.equal(choiceLevelRows([now], [meta])[0].choice, meta.steps[0].choices[0].text);
    });

    test('AA-204: a half-finished old Challenge starts at nothing; an old pass keeps its pass and badge', () => {
        const saved = { answeredScenarioScores: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, 3])), lastUpdated: { toMillis: () => daysAgo(1) } };
        const oldScore = { gameName: 'Real World Ready Challenge', completed: false, finalScore: 24, categoryScores: { money: { answered: 8, total: 8 } }, lastUpdated: { toMillis: () => daysAgo(1) } };
        const st = (extra) => buildStudent({ row: { uid: 'a', displayName: 'Ana' }, assigned: ['rwr-challenge'], moduleData: MODULE_DATA, ...extra }, NOW).modules['rwr-challenge'];
        const half = st({ scores: [oldScore], progress: { 'rwr-challenge': saved } });
        assert.equal(half.maxStep, 0); assert.deepEqual(half.topics.map((t) => t.n), [0, 0, 0]);
        const V = { challengeVersion: 'rw-v2' };
        const fresh = st({ scores: [oldScore, { ...oldScore, ...V, categoryScores: { conflict: { answered: 2, total: 8 } } }], progress: { 'rwr-challenge': { ...V, answeredScenarioScores: { 3: 3, 6: 1 } } } });
        assert.equal(fresh.maxStep, 2); assert.deepEqual(fresh.topics.map((t) => t.n), [0, 2, 0]);
        const r = { row: { uid: 'a', displayName: 'Ana' }, scores: [{ ...oldScore, completed: true, finalScore: 66 }], attempts: [], progress: {}, sessions: [], gameSessions: [] };
        const s = studentFromRaw(r, assignmentForStudent({ assignedModules: ['rwr-challenge'] }, null, MODULE_DATA), MODULE_DATA, NOW); s.events = [];
        const it = itemStatus(s, itemFromRegistry(B['rwr-challenge'], 'rwr-challenge', MODULE_DATA));
        assert.equal(it.done, true); assert.equal(it.mastered, true);
    });

    test('AA-143: the Challenges\' Finished, Started and Mastered read the same with their step data as without it', () => {
        const at = (ms) => ({ toMillis: () => ms });
        const cases = [
            ['finished, passed', [{ gameName: 'Real World Ready Challenge', completed: true, finalScore: 66, lastUpdated: at(daysAgo(1)) }], [{ module: 'rwr-challenge', maxStep: 24, completed: true, startedAt: daysAgo(1), lastSeenAt: daysAgo(1) }]],
            ['finished, under the badge', [{ gameName: 'Real World Ready Challenge', completed: true, finalScore: 40, lastUpdated: at(daysAgo(1)) }], [{ module: 'rwr-challenge', maxStep: 24, completed: true, startedAt: daysAgo(1), lastSeenAt: daysAgo(1) }]],
            ['part way', [{ gameName: 'Real World Ready Challenge', completed: false, finalScore: 12, lastUpdated: at(daysAgo(1)) }], [{ module: 'rwr-challenge', maxStep: 6, startedAt: daysAgo(1), lastSeenAt: daysAgo(1) }]],
            ['not started', [], []],
        ];
        for (const id of ['rwr-challenge', 'rtt-challenge']) {
            const game = B[id].gameNames[0];
            for (const [what, scores, sessions] of cases) {
                const r = { row: { uid: 'a', displayName: 'Ana' }, scores: scores.map((s) => ({ ...s, gameName: game })), attempts: [], progress: {}, sessions: sessions.map((s) => ({ ...s, module: id })), gameSessions: [] };
                const status = (md) => {
                    const s = studentFromRaw(r, assignmentForStudent({ assignedModules: [id] }, null, md), md, NOW); s.events = [];
                    const st = itemStatus(s, itemFromRegistry(B[id], id, md));
                    return { done: st.done, started: st.started, mastered: st.mastered };
                };
                assert.deepEqual(status(MODULE_DATA), status({}), `${id}, ${what}`);
            }
        }
    });
}

// The page's own script is loaded by no unit test, so a typo in it would reach every teacher (AA-267).
test('teacher.js parses', () => {
    const src = readFileSync(new URL('../public/mission-control/teacher.js', import.meta.url));
    const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: src, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
});
