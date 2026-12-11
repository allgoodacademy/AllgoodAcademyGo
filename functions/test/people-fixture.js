// ON1 (AA-100): one fixture of teachers and students at every onboarding step, shared by
// functions/test/people.test.js (compute + the rollup + deletes) and the browser UAT seed
// (scripts/uat/seed-people.mjs). `when(n)` is a moment n days before NOW.
'use strict';

const DAY = 86400000;

function peopleFixture(NOW, ts = (ms) => ms) {
    const d = (n) => ts(NOW - n * DAY);
    const ms = (n) => NOW - n * DAY;
    const users = [
        // Teachers, one at each step.
        { uid: 'tJoin', role: 'teacher', displayName: 'Ms Joined', email: 'tjoin@school.org', isGuest: false },
        { uid: 'tTerms', role: 'teacher', displayName: 'Mr Terms', email: 'tterms@school.org', isGuest: false, teacherConsent: { acceptedAt: d(5), version: 'v1' } },
        { uid: 'tClass', role: 'teacher', displayName: 'Ms Stuck', email: 'tclass@school.org', isGuest: false, classroomCode: 'CLSTK1', teacherConsent: { acceptedAt: d(5), version: 'v1' } },
        { uid: 'tStudent', role: 'teacher', displayName: 'Mr Students', email: 'tstudent@school.org', isGuest: false, classroomCode: 'CLSTU1', teacherConsent: { acceptedAt: d(20), version: 'v1' } },
        { uid: 'tAssign', role: 'teacher', displayName: 'Ms Assigned', email: 'tassign@school.org', isGuest: false, classroomCode: 'CLASG1', teacherConsent: { acceptedAt: d(40), version: 'v1' } },
        { uid: 'tAll', role: 'teacher', displayName: 'Mr Everything', email: 'tall@school.org', isGuest: false, classroomCode: 'CLALL1', teacherConsent: { acceptedAt: d(60), version: 'v1' } },
        { uid: 'tOld', role: 'teacher', displayName: 'Ms Before', email: 'told@school.org', isGuest: false, classroomCode: 'CLOLD1', teacherConsent: { acceptedAt: d(200), version: 'v1' } },
        // Students, one at each step.
        { uid: 'sNew', role: 'student', displayName: 'Brand New Otter', isGuest: true },
        { uid: 'sStart', role: 'student', displayName: 'Starting Heron', isGuest: true },
        { uid: 'sFin', role: 'student', displayName: 'Finishing Fox', isGuest: true },
        { uid: 'sClass', role: 'student', displayName: 'Classy Lynx', isGuest: true, classroomCode: 'CLALL1' },
        { uid: 'sSaved', role: 'student', displayName: 'Saved Badger', isGuest: true, classroomCode: 'CLALL1' },
        { uid: 'sAsg', role: 'student', displayName: 'Quiet Wren', isGuest: true, classroomCode: 'CLASG1' },
        { uid: 'sStu', role: 'student', displayName: 'Waiting Crane', isGuest: true, classroomCode: 'CLSTU1' },
        { uid: 'sOld', role: 'student', displayName: 'Old Timer Owl', isGuest: true, classroomCode: 'CLOLD1' },
        // A visit with no learning action (opened by a tap, nothing done): not started.
        { uid: 'sVisit', role: 'student', displayName: 'Just Looking Mole', isGuest: true },
        // Started in El Viaje (a story), then a lab: Started El Viaje.
        { uid: 'sEsp', role: 'student', displayName: 'Viajera Seal', isGuest: true },
        // A test account: never a row.
        { uid: 'qa', role: 'student', displayName: 'QA', isTest: true },
    ];
    // Auth accounts (listUsers): created and last sign-in, and the sign-in providers.
    const acct = (uid, created, signIn, providers = [], email = '') => ({ uid, createdMs: ms(created), lastSignInMs: ms(signIn), providers, email });
    const accounts = [
        acct('tJoin', 1, 1, ['password'], 'tjoin@school.org'),
        acct('tTerms', 6, 5, ['google.com'], 'tterms@school.org'),
        acct('tClass', 6, 4, ['password'], 'tclass@school.org'),
        acct('tStudent', 21, 2, ['password'], 'tstudent@school.org'),
        acct('tAssign', 41, 3, ['google.com'], 'tassign@school.org'),
        acct('tAll', 61, 0.5, ['google.com'], 'tall@school.org'),
        acct('tOld', 400, 30, ['password'], 'told@school.org'),
        acct('sNew', 2, 2),
        acct('sStart', 45, 1),
        acct('sFin', 15, 3),
        acct('sClass', 25, 2),
        acct('sSaved', 50, 1, ['password'], 'otter-moon-42@save.allgoodacademy.com'),
        acct('sAsg', 32, 10),
        acct('sStu', 3, 3),
        acct('sOld', 380, 1),
        acct('sVisit', 1, 0.5),
        acct('sEsp', 8, 1),
        acct('qa', 1, 1),
    ];
    const classrooms = [
        { code: 'CLSTK1', teacherUid: 'tClass', name: 'Period 1', createdAt: d(4) },
        { code: 'CLSTU1', teacherUid: 'tStudent', name: 'Science', createdAt: d(19) },
        { code: 'CLASG1', teacherUid: 'tAssign', name: 'Homeroom', createdAt: d(39), assignedModules: ['privacy-security'], firstAssignedAt: d(30) },
        { code: 'CLALL1', teacherUid: 'tAll', name: 'Advisory', createdAt: d(59), assignedModules: ['privacy-security'], firstAssignedAt: d(50) },
        // Before ON1: assignments and no firstAssignedAt ("date unknown").
        { code: 'CLOLD1', teacherUid: 'tOld', name: 'Old class', createdAt: d(199), assignedGames: ['money-moves'] },
    ];
    const members = [
        { classroomCode: 'CLSTU1', uid: 'sStu', joinedAt: d(2) },
        { classroomCode: 'CLASG1', uid: 'sAsg', joinedAt: d(29) },
        { classroomCode: 'CLALL1', uid: 'sClass', joinedAt: d(20) },
        { classroomCode: 'CLALL1', uid: 'sSaved', joinedAt: d(45) },
        { classroomCode: 'CLOLD1', uid: 'sOld', joinedAt: d(190) },
    ];
    const S = (uid, id, startDays, extra = {}) => ({ uid, sessionId: id, module: 'privacy-security', gameName: 'Privacy & Security', stream: 'core', startedAt: d(startDays), lastSeenAt: d(startDays - 0.01), activeMs: 60000, maxStep: 2, stepsTotal: 6, ...extra });
    const sessions = [
        // sStart: four visits, three in the last 30 days on two days, none finished.
        S('sStart', 'st1', 1), S('sStart', 'st2', 1.1), S('sStart', 'st3', 9), S('sStart', 'st4', 40),
        S('sFin', 'fi1', 14), S('sFin', 'fi2', 13, { completed: true, maxStep: 6 }),
        S('sClass', 'cl1', 20, { completed: true, maxStep: 6 }),
        S('sSaved', 'sv1', 45, { completed: true, maxStep: 6 }), S('sSaved', 'sv2', 1),
        S('sAsg', 'as1', 10),
        S('sOld', 'ol1', 0.5),
        // Under the reporting contract (schema 1) with no lastActionAt: a visit, no learning action.
        S('sVisit', 'vi1', 0.5, { schema: 1, maxStep: 0 }),
        // A contract visit with no action (5 days ago), then El Viaje's first action (4 days
        // ago), then the lab (2 days ago).
        S('sEsp', 'es0', 5, { schema: 1, maxStep: 0 }),
        S('sEsp', 'es1', 4, { schema: 1, module: 'el-viaje', gameName: 'El Viaje', stream: 'espanol', lastActionAt: d(3.99) }),
        S('sEsp', 'es2', 2, { schema: 1, lastActionAt: d(1.99) }),
        // A teacher's own preview: theirs, never a learner's.
        S('tAll', 'tp1', 2, { role: 'teacher' }), S('tAll', 'tp2', 2.2, { role: 'teacher' }),
        S('qa', 'qa1', 1, { completed: true }),
    ];
    return { users, accounts, classrooms, members, sessions };
}

module.exports = { peopleFixture, DAY };
