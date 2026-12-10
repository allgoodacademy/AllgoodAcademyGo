// LA HABANA'S MASTERY RULE (AA-74), in the same shape as class.cjs: one class, written once and
// run through Insider's rollup (functions/rollups.js compute()) and Mission Control
// (public/mission-control/derive.js). The rule is the registry's: firstTryPuertas at least 3
// of 4. The story writes firstTryPuertas only on a play the student made on their own; a
// class-mode play (the class vote opened) carries finalScore but no firstTryPuertas.
//
// What each student did (d = days ago):
//   lia   played on her own, 3 of 4 Puertas right: finished, MASTERED.
//   max   played on his own, 2 of 4: finished, NOT mastered.
//   noa   played once in class mode, the class got 4 of 4: finished, NOT mastered (class
//         answers are the class's, not hers).
//   ola   class mode first (4 of 4), then on her own 3 of 4: MASTERED (her own first attempt).
//   pia   on her own 4 of 4, replayed later at 1: MASTERED (the first attempt counts).
//   quin  on his own 1 of 4, replayed later at 4: finished, NOT mastered.
'use strict';

const NOW = Date.parse('2026-12-09T15:00:00Z');
const DAY = 86400000;
const ago = (d) => NOW - d * DAY;
const CODE = 'HAB1';
const NAME = 'La Habana';

let n = 0;
const session = (uid, d, classMode = false) => {
    const id = `${uid}-h${++n}`;
    return { id, sessionId: id, uid, role: 'student', module: 'la-habana', gameName: NAME, stream: 'espanol', schema: 1, startedAt: ago(d), lastSeenAt: ago(d) + 600000, lastActionAt: ago(d) + 600000, activeMs: 600000, completed: true, maxStep: 14, device: 'desktop', entry: 'dashboard', summary: { mode: classMode ? 'class' : 'solo' } };
};
// One finished play, as the story's logCompletion writes it.
const play = (s, right, classMode = false) => ({ uid: s.uid, sessionId: s.id, gameName: NAME, lastUpdated: s.startedAt + 600000, completed: true, score: right, finalScore: right, maxScore: 4, ...(classMode ? {} : { firstTryPuertas: right }) });

const PLAYS = {
    lia: [[2, 3]],
    max: [[2, 2]],
    noa: [[2, 4, true]],
    ola: [[5, 4, true], [1, 3]],
    pia: [[6, 4], [1, 1]],
    quin: [[6, 1], [1, 4]],
};
const S = {}, SCORES = {};
for (const [uid, plays] of Object.entries(PLAYS)) {
    S[uid] = plays.map(([d, , cls]) => session(uid, d, !!cls));
    SCORES[uid] = plays.map(([, right, cls], i) => play(S[uid][i], right, !!cls));
}
const UIDS = Object.keys(PLAYS);
const users = [
    { uid: 't1', role: 'teacher', displayName: 'Sra Dos', email: 't1@school.org', isGuest: false, lastLogin: ago(0) },
    ...UIDS.map((uid) => ({ uid, role: 'student', isGuest: true, displayName: uid, classroomCode: CODE, lastLogin: ago(1) })),
];
const classroom = { code: CODE, teacherUid: 't1', name: 'Spanish 1', assignedModules: ['la-habana'], createdAt: ago(60) };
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
    finished: ['lia', 'max', 'noa', 'ola', 'pia', 'quin'],
    mastered: ['lia', 'ola', 'pia'],
};

module.exports = { NOW, DAY, CODE, UIDS, users, classroom, members, S, SCORES, rollupRaw, mcRaw, EXPECT };
