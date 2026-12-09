// AA-68 fixture, shared by functions/test/rollups.test.js (the hourly rollup's compute()) and
// tests/insider-registry.test.mjs (the rule Insider's live derive() runs), so the two paths
// are tested on the same rows and cannot drift.
//
// learners(): two students' activity, plus the teachers' profiles and classes (no activity).
// teacher():  one teacher (t1) previews two Labs and a game and presents La Habana three times; a second
//             teacher (t2) who joined t1's class as a member opens a simulation; and one row
//             that only says role: 'teacher' (its uid has no profile). Every row here is
//             teacher activity, and adding them must leave every learner figure unchanged.
'use strict';
const DAY = 86400000;
const NOW = Date.parse('2026-12-02T15:00:00Z');

function learners() {
    const at = NOW - DAY;
    return {
        users: [
            { uid: 't1', role: 'teacher', displayName: 'Ms Uno', email: 't1@school.org', isGuest: false, classroomCode: 'TA1', teacherConsent: { acceptedAt: at }, lastLogin: at },
            { uid: 't2', role: 'teacher', displayName: 'Mr Dos', email: 't2@school.org', isGuest: false, classroomCode: 'TA1', teacherConsent: { acceptedAt: at }, lastLogin: at },
            { uid: 'k1', role: 'student', isGuest: true, displayName: 'Kid 1', classroomCode: 'TA1', lastLogin: at },
            { uid: 'k2', role: 'student', isGuest: true, displayName: 'Kid 2', classroomCode: 'TA1', lastLogin: at },
        ],
        sessions: [
            { id: 'kg1', sessionId: 'kg1', uid: 'k2', role: 'student', module: 'read-the-signal', gameName: 'Read the Signal', stream: 'core', startedAt: at, lastSeenAt: at, activeMs: 120000, completed: true, source: {} },
            { id: 'ks1', sessionId: 'ks1', uid: 'k1', role: 'student', module: 'privacy-security', stream: 'core', startedAt: at, lastSeenAt: at + 60e3, activeMs: 600000, maxStep: 7, stepsTotal: 7, completed: true, device: 'desktop', entry: 'direct', source: { src: 'email' } },
            { id: 'ks2', sessionId: 'ks2', uid: 'k2', role: 'student', module: 'la-habana', stream: 'espanol', startedAt: at, lastSeenAt: at + 60e3, activeMs: 900000, completed: true, summary: { mode: 'solo' }, source: {} },
            { id: 'ks3', sessionId: 'ks3', uid: 'k2', role: 'student', module: 'water-cycle', stream: 'water-cycle', startedAt: at, lastSeenAt: at, activeMs: 300000, completed: true, source: { src: 'tpt' } },
        ],
        scores: [{ uid: 'k1', sessionId: 'ks1', gameName: 'Privacy & Security', completed: true, lastUpdated: at }],
        launches: [{ uid: 'k1', courseName: 'Privacy & Security', timestamp: at }],
        progress: [{ uid: 'k1', slug: 'privacy-security', highestUnlocked: 6, lastUpdated: at }],
        feedback: [{ uid: 'k1', gameName: 'Privacy & Security', rating: 5, timestamp: at }],
        events: [{ uid: 'k2', stream: 'water-cycle', sessionId: 'ks3', event: 'wc_reveal', meta: { matched: true }, ts: at }],
        classrooms: [{ code: 'TA1', teacherUid: 't1', assignedModules: ['privacy-security'], assignedSims: ['water-cycle', 'la-habana'] }],
        members: [{ classroomCode: 'TA1', uid: 'k1' }, { classroomCode: 'TA1', uid: 'k2' }, { classroomCode: 'TA1', uid: 't2' }],
        assignments: [], plans: [], presented: [], rubrics: [], pageviews: [], articleDaily: [],
    };
}

function teacher() {
    const at = NOW - 2 * DAY;
    const lab = (id, module, gameName, withRole) => ({ id, sessionId: id, uid: 't1', ...(withRole ? { role: 'teacher' } : {}), module, gameName, stream: 'core', startedAt: at, lastSeenAt: at + 60e3, activeMs: 240000, maxStep: 7, stepsTotal: 7, completed: true, device: 'desktop', entry: 'preview', source: {} });
    const present = (i) => ({ id: `tp${i}`, sessionId: `tp${i}`, uid: 't1', role: 'teacher', module: 'la-habana', stream: 'espanol', startedAt: at + i * 3600e3, lastSeenAt: at + i * 3600e3 + 60e3, activeMs: 1200000, completed: true, summary: { mode: 'class' }, source: { src: 'mission-control' } });
    return {
        sessions: [
            lab('tl1', 'privacy-security', 'Privacy & Security', true),
            lab('tl2', 'social-intelligence', 'Social Intelligence', false),   // no role on the row: the profile decides
            present(1), present(2), present(3),
            { id: 'tm1', sessionId: 'tm1', uid: 't2', module: 'water-cycle', stream: 'water-cycle', startedAt: at, lastSeenAt: at, activeMs: 200000, completed: true, source: {} },
            { id: 'tg1', sessionId: 'tg1', uid: 't1', role: 'teacher', module: 'read-the-signal', gameName: 'Read the Signal', stream: 'core', startedAt: at, lastSeenAt: at, activeMs: 90000, completed: true, source: {} },
            { id: 'tr1', sessionId: 'tr1', uid: 'tx', role: 'teacher', module: 'privacy-security', stream: 'core', startedAt: at, lastSeenAt: at, activeMs: 1000, completed: false, source: { src: 'email' } },
        ],
        scores: [
            { uid: 't1', sessionId: 'tl1', gameName: 'Privacy & Security', completed: true, lastUpdated: at },
            { uid: 't1', sessionId: 'tp1', gameName: 'La Habana', completed: true, lastUpdated: at },
            { uid: 't1', sessionId: 'tg1', gameName: 'Read the Signal', percentage: 90, completed: true, lastUpdated: at },
        ],
        launches: [{ uid: 't1', courseName: 'Privacy & Security', timestamp: at }, { uid: 't1', courseName: 'Social Intelligence', timestamp: at }],
        progress: [{ uid: 't1', slug: 'privacy-security', highestUnlocked: 6, lastUpdated: at }, { uid: 't1', slug: 'la-habana', checks: { emb: [1, 1], adu: [1, 1], aduDone: true }, lastUpdated: at }],
        feedback: [{ uid: 't1', gameName: 'Social Intelligence', rating: 1, timestamp: at }],
        events: [
            { uid: 't1', role: 'teacher', stream: 'espanol', sessionId: 'tp1', event: 'story_start', meta: { mode: 'class' }, ts: at },
            { uid: 't2', stream: 'water-cycle', sessionId: 'tm1', event: 'wc_mode', meta: { mode: 'class' }, ts: at },
            { uid: 't2', stream: 'water-cycle', sessionId: 'tm1', event: 'wc_reveal', meta: { matched: false }, ts: at },
            { uid: 't1', stream: 'take-the-bait', sessionId: 'tl1', event: 'level_end', meta: {}, ts: at },
        ],
    };
}

// learners() with teacher() added to every source.
function withTeacher() {
    const a = learners(), t = teacher();
    for (const k of Object.keys(t)) a[k] = [...a[k], ...t[k]];
    return a;
}
const TEACHER_SESSIONS = 8;
const TEACHER_ROWS = 8 + 3 + 2 + 2 + 1 + 4;

module.exports = { NOW, DAY, learners, teacher, withTeacher, TEACHER_SESSIONS, TEACHER_ROWS };
