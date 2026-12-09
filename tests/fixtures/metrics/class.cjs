// ONE FIXTURE, THREE READERS (AA-77). A class of six students and their teacher, written once
// and run through Insider's rollup (functions/rollups.js compute()), Mission Control
// (public/mission-control/derive.js) and the Friday email (functions/weekly-report.js, which
// runs the synced copy functions/shared/mc-derive.mjs). tests/metrics.test.mjs checks that
// the three agree on active, new, finished, mastered and time on screen.
//
// Timestamps are plain milliseconds: every reader goes through metrics.js toMs().
'use strict';

const NOW = Date.parse('2026-12-09T15:00:00Z');
const DAY = 86400000;
const ago = (d) => NOW - d * DAY;
const CODE = 'MET1';
const DDC = 'Digital Decisions Challenge';   // registry id ddc, telemetry module digital-decisions, badge 68
const SI = 'Social Intelligence';            // registry id social-intelligence, a lab: no mastery rule

let n = 0;
const session = (uid, module, gameName, d, { activeMs = 60000, completed = false, maxStep = 1, stream = 'core' } = {}) => {
    const id = `${uid}-s${++n}`;
    return { id, sessionId: id, uid, role: 'student', module, gameName, stream, startedAt: ago(d), lastSeenAt: ago(d) + activeMs, activeMs, completed, maxStep, device: 'desktop', entry: 'dashboard' };
};
const score = (uid, sessionId, gameName, d, extra = {}) => ({ uid, sessionId, gameName, lastUpdated: ago(d), ...extra });

// What each student did (d = days ago):
//   ana   answered all 28 DDC scenarios 2 days ago and scored 55 (badge at 68): finished, NOT
//         mastered. First action ever 2 days ago: new this week.
//   ben   a Social Intelligence visit 10 days ago, then the DDC 3 days ago at 70 on the first
//         attempt: finished and mastered. Active, but not new this week (new in 30 days).
//   cara  the DDC at 60 twenty days ago, replayed yesterday at 80: finished, NOT mastered (the
//         first full attempt is the one that counts). Active; new in 30 days.
//   dev   finished Social Intelligence 9 days ago, nothing since: quiet, not active. First
//         action 9 days ago: new in 30 days, not this week.
//   eli   in the class, never did anything. Signed in yesterday: not active, not new.
//   fay   first played 40 days ago, signed in again yesterday (lastLogin) and played a lab
//         5 days ago: active, NOT new (before AA-77, Insider counted her as a new sign-in).
const S = {
    ana: [session('ana', 'digital-decisions', DDC, 2, { activeMs: 900000, completed: true, maxStep: 28 })],
    ben: [session('ben', 'social-intelligence', SI, 10, { activeMs: 300000, maxStep: 3 }), session('ben', 'digital-decisions', DDC, 3, { activeMs: 800000, completed: true, maxStep: 28 })],
    cara: [session('cara', 'digital-decisions', DDC, 20, { activeMs: 700000, completed: true, maxStep: 28 }), session('cara', 'digital-decisions', DDC, 1, { activeMs: 600000, completed: true, maxStep: 28 })],
    dev: [session('dev', 'social-intelligence', SI, 9, { activeMs: 400000, completed: true, maxStep: 7 })],
    eli: [],
    fay: [session('fay', 'social-intelligence', SI, 40, { activeMs: 200000, maxStep: 2 }), session('fay', 'social-intelligence', SI, 5, { activeMs: 250000, maxStep: 4 })],
};
const SCORES = {
    ana: [score('ana', S.ana[0].id, DDC, 2, { completed: true, finalScore: 55, percentage: 55, answeredScenarioScores: Object.fromEntries(Array.from({ length: 28 }, (_, i) => [i, 2])) })],
    ben: [score('ben', S.ben[1].id, DDC, 3, { completed: true, finalScore: 70, percentage: 70 })],
    cara: [score('cara', S.cara[0].id, DDC, 20, { completed: true, finalScore: 60, percentage: 60 }), score('cara', S.cara[1].id, DDC, 1, { completed: true, finalScore: 80, percentage: 80 })],
    dev: [score('dev', S.dev[0].id, SI, 9, { completed: true })],
    eli: [],
    fay: [],
};
const UIDS = Object.keys(S);
const users = [
    { uid: 't1', role: 'teacher', displayName: 'Ms Uno', email: 't1@school.org', isGuest: false, lastLogin: ago(0) },
    ...UIDS.map((uid) => ({ uid, role: 'student', isGuest: true, displayName: uid, classroomCode: CODE, lastLogin: ['eli', 'fay'].includes(uid) ? ago(1) : ago(40) })),
];
const classroom = { code: CODE, teacherUid: 't1', name: 'Period 3', assignedModules: ['ddc', 'social-intelligence'], createdAt: ago(60) };
const members = UIDS.map((uid) => ({ classroomCode: CODE, uid, joinedAt: ago(50) }));

// The rollup's raw input (functions/rollups.js read()).
function rollupRaw() {
    return {
        users, sessions: UIDS.flatMap((u) => S[u]), scores: UIDS.flatMap((u) => SCORES[u]), launches: [], progress: [], feedback: [],
        classrooms: [classroom], members, assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [],
    };
}
// Mission Control's raw input, one student (public/mission-control/derive.js studentFromRaw).
function mcRaw(uid) {
    return { row: users.find((u) => u.uid === uid), scores: SCORES[uid].map((s) => ({ id: s.sessionId, ...s })), attempts: [], progress: {}, sessions: S[uid] };
}

// What every reader must say.
const EXPECT = {
    active7: ['ana', 'ben', 'cara', 'fay'],
    new7: ['ana'],
    new30: ['ana', 'ben', 'cara', 'dev'],
    ddcFinished: ['ana', 'ben', 'cara'],
    ddcMastered: ['ben'],
    siFinished: ['dev'],
    // Time on screen: every session's activeMs, all time.
    timeMs: UIDS.flatMap((u) => S[u]).reduce((a, s) => a + s.activeMs, 0),
};

module.exports = { NOW, DAY, CODE, UIDS, users, classroom, members, S, SCORES, rollupRaw, mcRaw, EXPECT };
