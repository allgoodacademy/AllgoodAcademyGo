// HELP IS NOT LEARNING (AA-128), in the same shape as class.cjs: one class, written once and run
// through Insider's rollup (functions/rollups.js compute()), Mission Control
// (public/mission-control/derive.js) and the Friday email (functions/weekly-report.js over the
// synced functions/shared/mc-derive.mjs). The Help Center (public/help/help.js) writes its own
// session, module and stream 'help'. Opening Help is never a learning action, so a student who
// only opened Help is neither Active nor New, wherever the figure is shown.
//
// What each student did (d = days ago):
//   hal   opened Help 1 day ago, read an article and followed a "Show me" tour. A contract
//         session (schema 1) that carries lastActionAt, as a tour step past the first would
//         set it. Nothing else, ever: not active, not new, not even all time.
//   hiro  opened Help 3 days ago on an older page (no schema: no lastActionAt, so the session
//         would fall back to lastSeenAt). Nothing else: not active, not new.
//   ivy   opened Help 2 days ago AND answered the DDC 4 days ago: active, new this week,
//         because of the DDC, not the Help visit. Her first action is the DDC, not Help.
//   jo    opened Help yesterday; her only learning was 20 days ago: not active this week, and
//         new in 30 days (the DDC), not this week.
'use strict';

const NOW = Date.parse('2026-12-09T15:00:00Z');
const DAY = 86400000;
const ago = (d) => NOW - d * DAY;
const CODE = 'HLP1';
const DDC = 'Digital Decisions Challenge';

let n = 0;
const help = (uid, d, { contract = true } = {}) => {
    const id = `${uid}-help${++n}`;
    return {
        id, sessionId: id, uid, role: 'student', module: 'help', gameName: 'Help Center', stream: 'help',
        ...(contract ? { schema: 1, lastActionAt: ago(d) + 60000 } : {}),
        startedAt: ago(d), lastSeenAt: ago(d) + 120000, activeMs: 120000, completed: false, maxStep: 3, device: 'desktop', entry: 'dashboard',
    };
};
const ddc = (uid, d) => {
    const id = `${uid}-ddc${++n}`;
    return { id, sessionId: id, uid, role: 'student', module: 'digital-decisions', gameName: DDC, stream: 'core', schema: 1, startedAt: ago(d), lastSeenAt: ago(d) + 600000, lastActionAt: ago(d) + 600000, activeMs: 600000, completed: true, maxStep: 28, device: 'desktop', entry: 'dashboard' };
};

const S = {
    hal: [help('hal', 1)],
    hiro: [help('hiro', 3, { contract: false })],
    ivy: [ddc('ivy', 4), help('ivy', 2)],
    jo: [ddc('jo', 20), help('jo', 1)],
};
const SCORES = {
    hal: [],
    hiro: [],
    ivy: [{ uid: 'ivy', sessionId: S.ivy[0].id, gameName: DDC, lastUpdated: S.ivy[0].lastActionAt, completed: true, finalScore: 70, percentage: 70 }],
    jo: [{ uid: 'jo', sessionId: S.jo[0].id, gameName: DDC, lastUpdated: S.jo[0].lastActionAt, completed: true, finalScore: 60, percentage: 60 }],
};
const UIDS = Object.keys(S);
const users = [
    { uid: 't1', role: 'teacher', displayName: 'Mr Tres', email: 't1@school.org', isGuest: false, lastLogin: ago(0) },
    ...UIDS.map((uid) => ({ uid, role: 'student', isGuest: true, displayName: uid, classroomCode: CODE, lastLogin: ago(1) })),
];
const classroom = { code: CODE, teacherUid: 't1', name: 'Period 5', assignedModules: ['ddc'], createdAt: ago(60) };
const members = UIDS.map((uid) => ({ classroomCode: CODE, uid, joinedAt: ago(50) }));

function rollupRaw() {
    return {
        users, sessions: UIDS.flatMap((u) => S[u]), scores: UIDS.flatMap((u) => SCORES[u]), launches: [], progress: [], feedback: [],
        classrooms: [classroom], members, assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [],
    };
}
function mcRaw(uid) {
    return { row: users.find((u) => u.uid === uid), scores: SCORES[uid].map((s) => ({ id: s.sessionId, ...s })), attempts: [], progress: {}, sessions: S[uid] };
}

const EXPECT = {
    active7: ['ivy'],
    new7: ['ivy'],
    new30: ['ivy', 'jo'],
    everActed: ['ivy', 'jo'],
};

module.exports = { NOW, DAY, CODE, UIDS, users, classroom, members, S, SCORES, rollupRaw, mcRaw, EXPECT };
