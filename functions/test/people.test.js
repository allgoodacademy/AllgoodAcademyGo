// ON1 (AA-100): Insider -> People's onboarding rows (functions/rollups.js peopleRows), the
// insider_people chunks the rollup writes, and that deleting a user removes their row.
// Run: npm run test:functions (Firestore and Auth emulators).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { compute, createRollups, PEOPLE_CHUNK, TEACHER_STEPS, STUDENT_STEPS } = require('../rollups');
const { createAdminUsers } = require('../admin-users');
const { peopleFixture, DAY } = require('./people-fixture');

if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Run through scripts/run-functions-tests.sh (needs the Firestore emulator).'); process.exit(1); }
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore();
const NOW = Date.parse('2026-12-11T15:00:00Z');
const ts = (ms) => Timestamp.fromMillis(ms);
const loadCatalog = async () => (await import('../shared/insider-registry.mjs')).buildCatalog(require('../shared/modules-registry.json'));
const quiet = { info() {}, warn() {}, error() {} };
const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [], attempts: [], accounts: [] };

async function rows() {
    const fx = peopleFixture(NOW, ts);
    const out = compute({ ...blank, ...fx }, await loadCatalog(), NOW);
    return Object.fromEntries(out.people.map((r) => [r.uid, r]));
}
const ago = (n) => NOW - n * DAY;

test('teachers: every step with its date, "unknown" for an old class assigned before ON1, null for not yet', async () => {
    const R = await rows();
    assert.deepEqual(Object.keys(R.tJoin.steps), TEACHER_STEPS);
    assert.deepEqual(R.tJoin.steps, { join: ago(1), terms: null, class: null, student: null, assign: null, active: null });
    assert.equal(R.tTerms.steps.terms, ago(5)); assert.equal(R.tTerms.steps.class, null);
    assert.deepEqual(R.tClass.steps, { join: ago(6), terms: ago(5), class: ago(4), student: null, assign: null, active: null });
    assert.equal(R.tStudent.steps.student, ago(2)); assert.equal(R.tStudent.steps.assign, null);
    assert.equal(R.tAssign.steps.assign, ago(30)); assert.equal(R.tAssign.steps.active, null, 'its one student last acted 10 days ago');
    assert.ok(R.tAll.steps.active > ago(1.5) && R.tAll.steps.active < NOW, 'a learner in the class acted yesterday');
    assert.equal(R.tOld.steps.assign, 'unknown', 'assignments and no firstAssignedAt: done, date unknown');
    assert.equal(R.tOld.createdMs, ago(400));
    assert.equal(R.tOld.role, 'teacher');
});

test('a visit with no learning action is not a start (metrics.js firstActionMs, the same rule as Last active)', async () => {
    const R = await rows();
    assert.equal(R.sVisit.visits30, 1, 'the visit still counts as a visit');
    assert.equal(R.sVisit.lastActiveMs, null, 'no learning action: Last active "None yet"');
    assert.equal(R.sVisit.days30, 0);
    assert.equal(R.sVisit.steps.start, null, 'so not started either');
    assert.equal(R.sVisit.startModule, null);
    assert.equal(R.sVisit.createdMs, ago(1));
    // The first visit had no action; the first action was in El Viaje.
    assert.equal(R.sEsp.steps.start, ago(4));
    assert.equal(R.sEsp.startModule, 'El Viaje');
    assert.equal(R.sEsp.visits30, 3);
    assert.equal(R.sEsp.days30, 2);
    // Every student row: started exactly when metrics.js says the first learning action was,
    // and Last active is set exactly when started is.
    for (const r of Object.values(R).filter((x) => x.role === 'student')) {
        assert.equal(r.steps.start === null, r.lastActiveMs === null, `${r.uid}: started and Last active agree`);
    }
});

test('who is a teacher (isTeacherAccount): role, terms, a class, or a teacher sign-in since the identity reset; never an old student Google sign-in', () => {
    const { isTeacherAccount } = require('../rollups.js');
    const RESET = Date.parse('2026-11-23T00:00:00Z');
    const g = (lastSignInMs, extra = {}) => ({ providers: ['google.com'], email: 'x@gmail.com', lastSignInMs, ...extra });
    assert.equal(isTeacherAccount({ role: 'teacher' }, false), true);
    assert.equal(isTeacherAccount({ role: 'student', teacherConsent: { acceptedAt: 1 } }, false), true);
    assert.equal(isTeacherAccount({ role: 'student' }, true), true, 'owns a class');
    const oldStudent = { role: 'student', isGuest: false, email: 'kid@gmail.com' };
    assert.equal(isTeacherAccount(oldStudent, false, g(RESET - DAY)), false, 'a student who signed in with Google before the reset');
    assert.equal(isTeacherAccount(oldStudent, false, null), false, 'no Auth account read: not a teacher');
    assert.equal(isTeacherAccount(oldStudent, false, g(RESET + DAY)), true, 'a teacher sign-in since the reset: reached the terms screen');
    assert.equal(isTeacherAccount({ ...oldStudent, ageTier: '13plus' }, false, g(RESET + DAY)), false, 'a legacy 13+ account');
    assert.equal(isTeacherAccount({ ...oldStudent, recruitCode: 'ABC' }, false, g(RESET + DAY)), false, 'a legacy Recruit account');
    assert.equal(isTeacherAccount({ ...oldStudent, isGuest: true }, false, g(RESET + DAY)), false, 'a student who saved with Google stays a guest');
    assert.equal(isTeacherAccount({ ...oldStudent, email: 'h@save.allgoodacademy.com' }, false, { providers: ['password'], email: 'h@save.allgoodacademy.com', lastSignInMs: RESET + DAY }), false, 'a save code');
    assert.equal(isTeacherAccount(oldStudent, false, { providers: ['anonymous'], email: '', lastSignInMs: RESET + DAY }), false);
});

test('the teacher funnel and People count only real teachers: an old student Google sign-in is a student', async () => {
    const fx = peopleFixture(NOW, ts);
    const users = [...fx.users, { uid: 'sLegacy', role: 'student', displayName: 'Old Google Kid', email: 'kid@gmail.com', isGuest: false },
        { uid: 'tNewSignIn', role: 'student', displayName: 'Mx Signed In', email: 'new@school.org', isGuest: false }];
    const accounts = [...fx.accounts,
        { uid: 'sLegacy', createdMs: ago(60), lastSignInMs: ago(30), providers: ['google.com'], email: 'kid@gmail.com' },
        { uid: 'tNewSignIn', createdMs: ago(1), lastSignInMs: ago(1), providers: ['google.com'], email: 'new@school.org' }];
    const sessions = [...fx.sessions, { uid: 'sLegacy', sessionId: 'lg1', module: 'privacy-security', stream: 'core', startedAt: ts(ago(31)), lastSeenAt: ts(ago(31)) }];
    const out = compute({ ...blank, ...fx, users, accounts, sessions }, await loadCatalog(), NOW);
    const R = Object.fromEntries(out.people.map((r) => [r.uid, r]));
    assert.equal(R.sLegacy.role, 'student');
    assert.equal(R.tNewSignIn.role, 'teacher');
    assert.equal(R.tNewSignIn.steps.terms, null, 'signed in, terms not accepted yet');
    const funnel = out.teachers;
    const tUids = JSON.stringify(funnel);
    assert.ok(!tUids.includes('sLegacy'), 'the old student is not in the teacher funnel');
    assert.ok(tUids.includes('tNewSignIn'));
});

test('students: join, start, finish, class and save; Joined falls back to the first session without an Auth account', async () => {
    const R = await rows();
    assert.deepEqual(Object.keys(R.sNew.steps), STUDENT_STEPS);
    assert.deepEqual(R.sNew.steps, { join: ago(2), start: null, finish: null, klass: null, save: null });
    assert.equal(R.sStart.steps.start, ago(40)); assert.equal(R.sStart.steps.finish, null);
    assert.equal(R.sStart.startModule, 'Privacy & Security');
    assert.equal(typeof R.sFin.steps.finish, 'number'); assert.equal(R.sFin.steps.klass, null);
    assert.equal(R.sClass.steps.klass, ago(20)); assert.equal(R.sClass.steps.save, null);
    assert.equal(R.sSaved.steps.save, 'unknown', 'a save code: done; the account keeps no date for it');
    assert.equal(R.sSaved.via, 'code');
    assert.equal(R.sNew.via, 'guest');
    assert.equal(R.tAll.via, 'google');
    // No Auth account: Joined is the first session.
    const fx = peopleFixture(NOW, ts);
    const out = compute({ ...blank, ...fx, accounts: fx.accounts.filter((a) => a.uid !== 'sStart') }, await loadCatalog(), NOW);
    assert.equal(out.people.find((r) => r.uid === 'sStart').createdMs, ago(40));
});

test('visits and days active: counts only, 30 days and 8 weeks; a teacher\'s own visits stay theirs', async () => {
    const R = await rows();
    assert.equal(R.sStart.visits30, 3, 'three of four sessions in the last 30 days');
    assert.equal(R.sStart.days30, 2);
    assert.equal(R.sStart.weeks.length, 8);
    assert.equal(R.sStart.weeks[7], 1, 'this week: one day (two visits on the same day)');
    assert.equal(R.sStart.weeks[6], 1, 'last week: one day');
    assert.equal(R.sStart.weeks[2], 1, 'the visit 40 days ago: week 3 of 8');
    assert.equal(R.sStart.weeks.reduce((a, b) => a + b, 0), 3);
    assert.equal(R.tAll.visits30, 2, 'the teacher\'s two previews');
    assert.equal(R.tAll.days30, 1);
    assert.equal(R.sOld.lastActiveMs > ago(1), true);
    assert.ok(!('qa' in R), 'a test account has no row');
});

test('no row holds a list of visit or sign-in times: only the fields below, and weeks is 8 small counts', async () => {
    const R = await rows();
    const ALLOWED = new Set(['uid', 'role', 'via', 'createdMs', 'lastSignInMs', 'lastActiveMs', 'visits30', 'days30', 'weeks', 'steps', 'startModule']);
    for (const r of Object.values(R)) {
        for (const [k, v] of Object.entries(r)) {
            assert.ok(ALLOWED.has(k), `${r.uid}.${k} is not an allowed field`);
            if (Array.isArray(v)) {
                assert.equal(k, 'weeks', `${r.uid}.${k}: the only array is weeks`);
                assert.equal(v.length, 8);
                v.forEach((n) => assert.ok(Number.isInteger(n) && n >= 0 && n <= 7, `${r.uid}.weeks holds day counts, not times`));
            }
        }
        for (const v of Object.values(r.steps)) assert.ok(v === null || v === 'unknown' || typeof v === 'number');
    }
});

test('the rollup writes insider_people in chunks of at most 400 and removes a chunk nobody fills any more', async () => {
    const APP = 'allgood-people-test';
    const root = db.collection('artifacts').doc(APP);
    const w = db.bulkWriter();
    const N = PEOPLE_CHUNK + 30;
    for (let i = 0; i < N; i++) w.set(root.collection('users').doc(`u${i}`), { role: 'student', isGuest: true, displayName: `Kid ${i}` });
    w.set(root.collection('users').doc('tester'), { role: 'student', isTest: true });
    w.set(root.collection('insider_people').doc('c007'), { rows: [{ uid: 'gone' }] });
    await w.close();
    const auth = { listUsers: async (n, token) => (token ? { users: [{ uid: 'u1', metadata: { creationTime: new Date(ago(3)).toUTCString(), lastSignInTime: new Date(ago(1)).toUTCString() }, providerData: [] }] } : { users: [{ uid: 'u0', metadata: { creationTime: new Date(ago(2)).toUTCString(), lastSignInTime: new Date(ago(1)).toUTCString() }, providerData: [{ providerId: 'google.com' }] }], pageToken: 'next' }) };
    const r = createRollups({ db, appId: APP, FieldValue, loadCatalog, loadArticles: async () => [], auth, now: () => NOW, log: quiet });
    const out = await r.run({ by: 'test' });
    assert.equal(out.people, N);
    const docs = (await root.collection('insider_people').get()).docs;
    assert.deepEqual(docs.map((d) => d.id).sort(), ['c000', 'c001']);
    for (const d of docs) assert.ok(d.data().rows.length <= PEOPLE_CHUNK);
    const all = docs.flatMap((d) => d.data().rows);
    assert.equal(all.length, N);
    const u0 = all.find((x) => x.uid === 'u0'), u1 = all.find((x) => x.uid === 'u1');
    assert.equal(Math.round(u0.createdMs / 1000), Math.round(ago(2) / 1000), 'Joined is the Auth account\'s creation, read over two pages');
    assert.equal(u0.via, 'google');
    assert.ok(u1.createdMs, 'the second page of listUsers was read');
    const meta = (await root.collection('insider_summary').doc('meta').get()).data();
    assert.equal(meta.accountDates, true);
    assert.equal(typeof meta.baselineMs, 'number', 'the first run sets the run-time baseline');
    // A second run keeps the baseline it found.
    await root.collection('insider_summary').doc('meta').set({ ...meta, baselineMs: 1234 });
    await r.run({ by: 'test' });
    assert.equal((await root.collection('insider_summary').doc('meta').get()).data().baselineMs, 1234);
});

test("AA-116b: a teacher's row keeps their Auth account's own name; a student's never does", async () => {
    const APP = 'allgood-people-authname';
    const root = db.collection('artifacts').doc(APP);
    await root.collection('users').doc('tNick').set({ role: 'teacher', displayName: 'Brave Hawk 62', email: 'kb@school.org' });
    await root.collection('users').doc('sKid').set({ role: 'student', isGuest: true, displayName: 'Swift Fox 11' });
    const at = (uid, displayName) => ({ uid, displayName, metadata: { creationTime: new Date(ago(2)).toUTCString(), lastSignInTime: new Date(ago(1)).toUTCString() }, providerData: [{ providerId: 'google.com' }] });
    const auth = { listUsers: async () => ({ users: [at('tNick', 'Kate Belcher'), at('sKid', 'Riley Student')] }) };
    await createRollups({ db, appId: APP, FieldValue, loadCatalog, loadArticles: async () => [], auth, now: () => NOW, log: quiet }).run({ by: 'test' });
    const rows = (await root.collection('insider_people').get()).docs.flatMap((d) => d.data().rows);
    assert.equal(rows.find((x) => x.uid === 'tNick').authName, 'Kate Belcher');
    assert.equal('authName' in rows.find((x) => x.uid === 'sKid'), false, "a student's Auth name is never stored");
});

test('without Auth the rollup still runs and says the account dates are missing', async () => {
    const APP = 'allgood-people-noauth';
    const root = db.collection('artifacts').doc(APP);
    await root.collection('users').doc('k1').set({ role: 'student', isGuest: true });
    const broken = { listUsers: async () => { throw new Error('PERMISSION_DENIED'); } };
    await createRollups({ db, appId: APP, FieldValue, loadCatalog, loadArticles: async () => [], auth: broken, now: () => NOW, log: quiet }).run({ by: 'test' });
    const meta = (await root.collection('insider_summary').doc('meta').get()).data();
    assert.equal(meta.accountDates, false);
    assert.match(meta.accountDatesError, /PERMISSION_DENIED/);
    assert.equal((await root.collection('insider_people').doc('c000').get()).data().rows[0].uid, 'k1');
});

test('deleting a user (batch delete, purgeUser, a class delete with its students) removes their People row', { skip: !process.env.FIREBASE_AUTH_EMULATOR_HOST }, async () => {
    const APP = 'allgood-people-delete';
    const root = db.collection('artifacts').doc(APP);
    const auth = getAuth();
    const fn = createAdminUsers({ db, auth, appId: APP, FieldValue, Timestamp, log: quiet, from: 'x', sendMail: async () => {} });
    const ADMIN = { uid: 'admin-uid', token: { email: 'learning@allgoodacademy.com', email_verified: true } };
    for (const uid of ['d1', 'd2', 'd3', 'keep']) await root.collection('users').doc(uid).set({ role: 'student', isGuest: true });
    await root.collection('classrooms').doc('DELK01').set({ teacherUid: 'someone' });
    await root.collection('classroom_members').doc('DELK01_d3').set({ classroomCode: 'DELK01', uid: 'd3' });
    const row = (uid) => ({ uid, role: 'student', createdMs: 1, visits30: 0, days30: 0, weeks: [0, 0, 0, 0, 0, 0, 0, 0], steps: {} });
    await root.collection('insider_people').doc('c000').set({ rows: [row('d1'), row('keep')] });
    await root.collection('insider_people').doc('c001').set({ rows: [row('d2'), row('d3')] });
    const uids = async () => (await root.collection('insider_people').get()).docs.flatMap((d) => d.data().rows.map((r) => r.uid)).sort();

    await fn.deleteUsers({ auth: ADMIN, data: { uids: ['d1'], dryRun: true } });
    assert.deepEqual(await uids(), ['d1', 'd2', 'd3', 'keep'], 'a preview removes nothing');
    await fn.deleteUsers({ auth: ADMIN, data: { uids: ['d1'] } });
    assert.deepEqual(await uids(), ['d2', 'd3', 'keep'], 'the batch delete');
    await fn.purgeUser('d2', { dryRun: false });
    assert.deepEqual(await uids(), ['d3', 'keep'], 'purgeUser (the monthly cleanup and upkeep)');
    await fn.deleteClass({ auth: ADMIN, data: { code: 'DELK01', includeStudents: true, dryRun: false, confirm: 'DELETE DELK01' } });
    assert.deepEqual(await uids(), ['keep'], 'a class delete with its students');
});
