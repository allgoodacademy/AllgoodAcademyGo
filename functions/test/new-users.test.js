// AA-112 (RB1): Insider's New users panel (functions/new-users.js). The accounts made in the last
// 14 days, live from Firebase Auth plus one profile read each, capped, never a whole collection.
// Run: npm run test:functions (Firestore and Auth emulators).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { createNewUsers, WINDOW_DAYS, PROFILE_CAP } = require('../new-users');

if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Run through scripts/run-functions-tests.sh (needs the Firestore emulator).'); process.exit(1); }
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore();
const APP = 'nu-test';
const DAY = 86400000;
const NOW = Date.parse('2026-12-16T12:00:00Z');
const users = db.collection('artifacts').doc(APP).collection('users');

// A stand-in for Firebase Auth's listUsers: pages of 2, so paging is exercised.
const fakeAuth = (accounts) => ({
    calls: 0,
    async listUsers(max, token) {
        this.calls++;
        const i = token ? Number(token) : 0;
        const page = accounts.slice(i, i + 2);
        return { users: page, pageToken: i + 2 < accounts.length ? String(i + 2) : undefined };
    },
});
const acct = (uid, daysAgo, { providers = [], email, displayName } = {}) => ({
    uid, email, displayName,
    providerData: providers.map((providerId) => ({ providerId })),
    metadata: { creationTime: new Date(NOW - daysAgo * DAY).toUTCString(), lastSignInTime: new Date(NOW - daysAgo * DAY).toUTCString() },
});
// Counts every Firestore document read the reader makes.
function countingDb() {
    const c = { reads: 0, queries: 0 };
    const wrapped = Object.create(db);
    wrapped.getAll = async (...refs) => { c.reads += refs.length; return db.getAll(...refs); };
    wrapped.collection = (...a) => db.collection(...a);
    return { db: wrapped, c };
}

test('the window is 14 days and the profile cap 100', () => {
    assert.equal(WINDOW_DAYS, 14);
    assert.equal(PROFILE_CAP, 100);
});

test('new accounts only, newest first, with the rollup\'s roles and sign-in kinds; one read per profile', async () => {
    await users.doc('nuTeach').set({ displayName: 'Ms Rivera', email: 'rivera@school.org', role: 'teacher', isGuest: false });
    // A student who saved with Google keeps isGuest true (only teachers finish a real sign-in).
    await users.doc('nuStudent').set({ displayName: 'Sam', isGuest: true, email: 'sam@example.com' });
    await users.doc('nuGuest').set({ displayName: 'Agent Learner', isGuest: true });
    await users.doc('nuCode').set({ displayName: 'Code Kid', isGuest: true, isTest: true });
    await users.doc('nuOld').set({ displayName: 'Old', role: 'teacher' });
    const auth = fakeAuth([
        acct('nuOld', 20, { providers: ['google.com'], email: 'old@school.org' }),
        acct('nuTeach', 1, { providers: ['google.com'], email: 'rivera@school.org' }),
        acct('nuStudent', 3, { providers: ['google.com'], email: 'sam@example.com' }),
        acct('nuGuest', 0.5),
        acct('nuCode', 2, { providers: ['password'], email: 'sabc123@save.allgoodacademy.com' }),
    ]);
    const { db: cdb, c } = countingDb();
    const out = await createNewUsers({ db: cdb, auth, appId: APP, now: () => NOW }).list();
    assert.equal(auth.calls, 3, 'every Auth page is listed');
    assert.equal(c.reads, 4, 'one profile read per new account, none for the old one');
    assert.deepEqual(out.rows.map((r) => r.uid), ['nuGuest', 'nuTeach', 'nuCode', 'nuStudent']);
    const R = Object.fromEntries(out.rows.map((r) => [r.uid, r]));
    assert.equal(R.nuTeach.role, 'teacher'); assert.equal(R.nuTeach.via, 'google'); assert.equal(R.nuTeach.name, 'Ms Rivera');
    assert.equal(R.nuStudent.role, 'student'); assert.equal(R.nuStudent.via, 'google');
    assert.equal(R.nuGuest.role, 'guest'); assert.equal(R.nuGuest.via, 'guest');
    assert.equal(R.nuCode.role, 'student'); assert.equal(R.nuCode.via, 'code');
    assert.equal(R.nuCode.email, '', 'a save-code address is never returned');
    assert.equal(R.nuCode.isTest, true);
    assert.deepEqual(out.counts, { teacher: 1, student: 2, guest: 1 });
    assert.equal(out.total, 4);
    assert.equal(out.unread, 0);
});

test("AA-116b: a teacher's row carries their Auth account's own name apart from a nickname profile; a student's never does", async () => {
    await users.doc('nuNick').set({ displayName: 'Brave Hawk 62', email: 'kb@school.org', role: 'teacher', isGuest: false });
    await users.doc('nuKid').set({ displayName: 'Swift Fox 11', isGuest: true });
    const auth = fakeAuth([
        acct('nuNick', 1, { providers: ['google.com'], email: 'kb@school.org', displayName: 'Kate Belcher' }),
        acct('nuKid', 1, { providers: ['google.com'], email: 'kid@example.com', displayName: 'Riley Student' }),
    ]);
    const out = await createNewUsers({ db, auth, appId: APP, now: () => NOW }).list();
    const R = Object.fromEntries(out.rows.map((r) => [r.uid, r]));
    assert.equal(R.nuNick.name, 'Brave Hawk 62');
    assert.equal(R.nuNick.authName, 'Kate Belcher');
    assert.equal(R.nuKid.authName, '', "never a student's");
});

test('past the cap: signed-in accounts are read first; unread anonymous ones still count as guests', async () => {
    const list = [];
    for (let i = 0; i < 5; i++) list.push(acct(`anon${i}`, i * 0.1));           // newest five: anonymous
    list.push(acct('signedA', 5, { providers: ['google.com'], email: 'a@school.org' }));
    list.push(acct('signedB', 6, { providers: ['password'], email: 'b@example.com' }));
    const { db: cdb, c } = countingDb();
    const out = await createNewUsers({ db: cdb, auth: fakeAuth(list), appId: APP, now: () => NOW }).list({ cap: 3 });
    assert.equal(c.reads, 3, 'never more profile reads than the cap');
    assert.ok(out.rows.some((r) => r.uid === 'signedA') && out.rows.some((r) => r.uid === 'signedB'), 'signed-in accounts first');
    assert.equal(out.rows.length, 3);
    assert.equal(out.unread, 4);
    assert.equal(out.unreadSignedIn, 0);
    assert.equal(out.counts.guest, 5, 'one read anonymous profile (missing) + four unread anonymous accounts');
});

test('none in the window: an empty list, no profile reads', async () => {
    const { db: cdb, c } = countingDb();
    const out = await createNewUsers({ db: cdb, auth: fakeAuth([acct('x', 30, { providers: ['google.com'], email: 'x@y.org' })]), appId: APP, now: () => NOW }).list();
    assert.deepEqual(out.rows, []);
    assert.equal(out.total, 0);
    assert.equal(c.reads, 0);
});

test('walk: an account made just now in the Auth emulator is listed at once, with no rollup run', async () => {
    const auth = getAuth();
    const email = `nu-walk-${Date.now()}@example.com`;
    const u = await auth.createUser({ email, password: 'walk-password-1', displayName: 'Walk Test' });
    await users.doc(u.uid).set({ displayName: 'Walk Test', email, isGuest: false, isTest: true });
    try {
        const out = await createNewUsers({ db, auth, appId: APP }).list();
        const row = out.rows.find((r) => r.uid === u.uid);
        assert.ok(row, 'the new account is in the list');
        // A non-guest email sign-in since the identity reset is a teacher (isTeacherAccount).
        assert.equal(row.role, 'teacher');
        assert.equal(row.via, 'email');
        assert.ok(Date.now() - row.createdMs < 5 * 60e3);
    } finally {
        await auth.deleteUser(u.uid);
    }
});
