// Tests for Insider's "Manage users" functions (functions/admin-users.js), against the
// Firestore and Auth emulators. sendMail is a fake that records what would have gone out.
//
// Run: npm run test:functions   (scripts/run-functions-tests.sh starts the emulators)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { createAdminUsers, isAdmin, generateSaveCode, saveEmail, MAX_DELETE } = require('../admin-users');

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    console.error('Run through scripts/run-functions-tests.sh (needs the Firestore and Auth emulators).');
    process.exit(1);
}

const APP = 'allgood-admin-test';
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore();
const auth = getAuth();
const root = db.collection('artifacts').doc(APP);
const quiet = { info() {}, warn() {}, error() {} };
const sent = [];
const fn = createAdminUsers({ db, auth, appId: APP, FieldValue, Timestamp, log: quiet, from: 'Allgood Academy <learning@allgoodacademy.com>', sendMail: async (o) => { sent.push(o); } });

const ADMIN = { uid: 'admin-uid', token: { email: 'learning@allgoodacademy.com', email_verified: true } };
const call = (name, data, who = ADMIN) => fn[name]({ auth: who, data });
const denied = (p) => assert.rejects(p, (e) => e.code === 'permission-denied');
const audits = async (action) => (await root.collection('admin_audit').where('action', '==', action).get()).docs.map((d) => d.data());
let n = 0;
const mail = () => `person${++n}-${Date.now()}@example.org`;

test('only an allowlisted, verified admin may call anything', async () => {
    assert.equal(isAdmin(ADMIN), true);
    assert.equal(isAdmin({ uid: 'x', token: { email: 'learning@allgoodacademy.com', email_verified: false } }), false, 'unverified');
    assert.equal(isAdmin({ uid: 'x', token: { email: 'teacher@school.org', email_verified: true } }), false, 'not on the list');
    assert.equal(isAdmin({ uid: 'x', token: {} }), false);
    assert.equal(isAdmin(null), false);
    const before = (await root.collection('admin_audit').get()).size;
    for (const who of [null, { uid: 'x', token: { email: 'teacher@school.org', email_verified: true } }, { uid: 'x', token: { email: 'balgood93@gmail.com', email_verified: false } }]) {
        await denied(call('createUser', { type: 'teacher', email: mail() }, who));
        await denied(call('updateUser', { uid: 'u1', isTest: true }, who));
        await denied(call('setPassword', { uid: 'u1' }, who));
        await denied(call('sendPasswordReset', { uid: 'u1' }, who));
        await denied(call('deleteUsers', { uids: ['u1'] }, who));
    }
    assert.equal((await root.collection('admin_audit').get()).size, before, 'a refused caller leaves no audit row and changes nothing');
});

test('creates a teacher: test by default, password returned once and stored nowhere', async () => {
    const email = mail();
    const out = await call('createUser', { type: 'teacher', email, displayName: 'Ms Rivera', pro: true });
    assert.equal(out.email, email);
    assert.equal(out.isTest, true);
    assert.match(out.password, /^[A-Za-z0-9]{16}$/);
    const rec = await auth.getUser(out.uid);
    assert.equal(rec.email, email);
    const profile = (await root.collection('users').doc(out.uid).get()).data();
    assert.equal(profile.role, 'teacher');
    assert.equal(profile.isTest, true);
    assert.equal(profile.isGuest, false);
    const plan = (await root.collection('teacher_plans').doc(out.uid).get()).data();
    assert.equal(plan.plan, 'pro');
    assert.ok(plan.proUntil.toMillis() > Date.now());
    // The password is in no Firestore document this call wrote.
    const everything = JSON.stringify([profile, plan, ...(await audits('adminCreateUser'))]);
    assert.ok(!everything.includes(out.password));
    const a = (await audits('adminCreateUser')).find((x) => x.targetUids[0] === out.uid);
    assert.equal(a.by, 'learning@allgoodacademy.com');
    assert.ok(a.fieldsChanged.includes('email') && a.fieldsChanged.includes('plan'));
    await assert.rejects(call('createUser', { type: 'teacher', email }), (e) => e.code === 'already-exists');
});

test('a teacher can be created with a class of their own; an existing code is refused', async () => {
    const out = await call('createUser', { type: 'teacher', email: mail(), classCode: 'newcls', isTest: false });
    assert.equal(out.isTest, false);
    const cls = (await root.collection('classrooms').doc('NEWCLS').get()).data();
    assert.equal(cls.teacherUid, out.uid);
    assert.equal((await root.collection('teacher_free_class').doc(out.uid).get()).data().firstClassCode, 'NEWCLS');
    assert.equal((await root.collection('users').doc(out.uid).get()).data().classroomCode, 'NEWCLS');
    await assert.rejects(call('createUser', { type: 'teacher', email: mail(), classCode: 'NEWCLS' }), (e) => e.code === 'already-exists');
});

test('creates a 13+ student in a class, and a code student whose code opens the same account student-save.js would', async () => {
    await root.collection('classrooms').doc('ROOM7').set({ teacherUid: 't-own', teacherName: 'T' });
    const s = await call('createUser', { type: 'student', email: mail(), displayName: 'Sam', classCode: 'room7' });
    const sp = (await root.collection('users').doc(s.uid).get()).data();
    assert.equal(sp.role, 'student'); assert.equal(sp.classroomCode, 'ROOM7'); assert.equal(sp.isGuest, false);
    assert.ok((await root.collection('classroom_members').doc(`ROOM7_${s.uid}`).get()).exists);
    await assert.rejects(call('createUser', { type: 'student', email: mail(), classCode: 'NOPE' }), (e) => e.code === 'not-found');
    await assert.rejects(call('createUser', { type: 'student', email: mail(), pro: true }), (e) => e.code === 'invalid-argument');

    const c = await call('createUser', { type: 'code', displayName: 'Code Kid' });
    assert.match(c.saveCode, /^[A-Z]+-[A-Z]+-[A-Z]+-\d{4}$/);
    assert.equal(c.password, undefined);
    const rec = await auth.getUser(c.uid);
    assert.equal(rec.email, saveEmail(c.saveCode));
    assert.match(rec.email, /^s[0-9a-f]{40}@save\.allgoodacademy\.com$/);
    const cp = (await root.collection('users').doc(c.uid).get()).data();
    assert.equal(cp.isGuest, true); assert.equal(cp.email, null);
    assert.ok(!JSON.stringify(cp).includes(c.saveCode), 'the save code is never written to the profile');
});

test('the save-code recipe and word list match the browser (public/js/)', () => {
    const words = (fs.readFileSync(path.join(__dirname, '../../public/js/save-words.js'), 'utf8').match(/'([a-z]+)'/g) || []).map((w) => w.slice(1, -1));
    assert.deepEqual(require('../save-words.json'), words, 'functions/save-words.json is out of date with public/js/save-words.js');
    const src = fs.readFileSync(path.join(__dirname, '../../public/js/student-save.js'), 'utf8');
    assert.ok(src.includes('`allgood-save-v1:${code}`') && src.includes(".slice(0, 40)") && src.includes("'save.allgoodacademy.com'"), 'student-save.js changed how a save email is derived: update admin-users.js to match');
    const code = generateSaveCode();
    assert.equal(code.split('-').length, 4);
});

test('updates name, test flag, class and disabled; a teacher cannot be pointed at a class they do not own', async () => {
    await root.collection('classrooms').doc('ROOM8').set({ teacherUid: 't-own', teacherName: 'T' });
    await root.collection('classrooms').doc('ROOM9').set({ teacherUid: 't-own', teacherName: 'T' });
    const s = await call('createUser', { type: 'student', email: mail(), classCode: 'ROOM8' });
    const out = await call('updateUser', { uid: s.uid, displayName: 'New Name', isTest: false, classCode: 'ROOM9', disabled: true });
    assert.deepEqual(out.changed.sort(), ['classroomCode', 'disabled', 'displayName', 'isTest']);
    const p = (await root.collection('users').doc(s.uid).get()).data();
    assert.equal(p.displayName, 'New Name'); assert.equal(p.isTest, false); assert.equal(p.classroomCode, 'ROOM9'); assert.equal(p.disabled, true);
    assert.equal((await auth.getUser(s.uid)).disabled, true);
    assert.ok(!(await root.collection('classroom_members').doc(`ROOM8_${s.uid}`).get()).exists, 'left the old class');
    assert.ok((await root.collection('classroom_members').doc(`ROOM9_${s.uid}`).get()).exists, 'joined the new class');
    await call('updateUser', { uid: s.uid, disabled: false, classCode: '' });
    assert.equal((await auth.getUser(s.uid)).disabled, false);
    assert.equal((await root.collection('users').doc(s.uid).get()).data().classroomCode, undefined);

    const t = await call('createUser', { type: 'teacher', email: mail() });
    await assert.rejects(call('updateUser', { uid: t.uid, classCode: 'ROOM9' }), (e) => e.code === 'failed-precondition');
    await call('updateUser', { uid: t.uid, pro: true });
    assert.equal((await root.collection('teacher_plans').doc(t.uid).get()).data().plan, 'pro');
    await assert.rejects(call('updateUser', { uid: t.uid }), (e) => e.code === 'invalid-argument');
    await assert.rejects(call('updateUser', { uid: t.uid, role: 'admin' }), (e) => e.code === 'invalid-argument');
});

test('a password can be set on a test account only; a real one is offered the reset email', async () => {
    const t = await call('createUser', { type: 'teacher', email: mail() });
    const out = await call('setPassword', { uid: t.uid });
    assert.match(out.password, /^[A-Za-z0-9]{16}$/);
    assert.notEqual(out.password, t.password);
    const row = (await audits('adminSetPassword')).find((x) => x.targetUids[0] === t.uid);
    assert.ok(!JSON.stringify(row).includes(out.password), 'the audit log never holds a password');

    const real = await call('createUser', { type: 'teacher', email: mail(), isTest: false });
    await assert.rejects(call('setPassword', { uid: real.uid }), (e) => e.code === 'failed-precondition' && e.details.offer === 'adminSendPasswordReset');
    const before = sent.length;
    const r = await call('sendPasswordReset', { uid: real.uid });
    assert.equal(sent.length, before + 1);
    assert.equal(sent[before].to, r.sentTo);
    assert.match(sent[before].from, /learning@allgoodacademy\.com/);
    assert.match(sent[before].text, /https?:\/\/\S+oobCode=/);

    const c = await call('createUser', { type: 'code' });
    await assert.rejects(call('setPassword', { uid: c.uid }), (e) => e.code === 'failed-precondition');
    await assert.rejects(call('sendPasswordReset', { uid: c.uid }), (e) => e.code === 'failed-precondition');
});

test('deletes the Auth account and every record tied to the uid; a dry run deletes nothing', async () => {
    const s = await call('createUser', { type: 'student', email: mail(), classCode: 'ROOM7' });
    const uid = s.uid, u = root.collection('users').doc(uid);
    await u.collection('game_scores').doc('g1').set({ gameName: 'Digital Decisions Challenge' });
    await u.collection('game_scores').doc('g1').collection('scenario_attempts').doc('scenario_0').set({ score: 2 });
    await u.collection('launches').doc('l1').set({ courseName: 'x' });
    await u.collection('module_progress').doc('social-intelligence').set({ highestUnlocked: 2 });
    await root.collection('sessions').doc(`ses_${uid}`).set({ uid });
    await root.collection('events').doc(`ev_${uid}`).set({ uid });
    await root.collection('messages').doc(`m_${uid}`).set({ senderUid: uid });
    await root.collection('course_feedback').doc(`f_${uid}`).set({ uid });
    await root.collection('classroom_assignments').doc(`ROOM7_${uid}`).set({ uid, classroomCode: 'ROOM7' });
    const keep = root.collection('sessions').doc('ses_someone_else'); await keep.set({ uid: 'someone-else' });

    const preview = await call('deleteUsers', { uids: [uid], dryRun: true });
    assert.equal(preview.dryRun, true);
    assert.equal(preview.accounts, 1);
    assert.equal(preview.documents, 11);   // 4 under the profile + 5 flat + membership + profile
    assert.ok((await u.get()).exists, 'a dry run deletes nothing');
    assert.ok(await auth.getUser(uid));

    const done = await call('deleteUsers', { uids: [uid] });
    assert.equal(done.documents, 11);
    await assert.rejects(auth.getUser(uid), (e) => e.code === 'auth/user-not-found');
    for (const ref of [u, u.collection('game_scores').doc('g1'), u.collection('game_scores').doc('g1').collection('scenario_attempts').doc('scenario_0'), u.collection('launches').doc('l1'),
        root.collection('sessions').doc(`ses_${uid}`), root.collection('events').doc(`ev_${uid}`), root.collection('messages').doc(`m_${uid}`), root.collection('course_feedback').doc(`f_${uid}`),
        root.collection('classroom_members').doc(`ROOM7_${uid}`), root.collection('classroom_assignments').doc(`ROOM7_${uid}`)]) {
        assert.equal((await ref.get()).exists, false, ref.path);
    }
    assert.ok((await keep.get()).exists, "another user's records are untouched");
    const rows = await audits('adminDeleteUsers');
    assert.ok(rows.some((x) => x.dryRun === true && x.targetUids[0] === uid) && rows.some((x) => x.dryRun === false && x.documents === 11));
});

test('delete limits: 100 per call, never yourself, never an admin account; a guest with no Auth account still goes', async () => {
    await assert.rejects(call('deleteUsers', { uids: Array.from({ length: MAX_DELETE + 1 }, (_, i) => `u${i}`) }), (e) => e.code === 'invalid-argument');
    await assert.rejects(call('deleteUsers', { uids: [] }), (e) => e.code === 'invalid-argument');
    await assert.rejects(call('deleteUsers', { uids: [ADMIN.uid] }), (e) => e.code === 'failed-precondition');
    const boss = await auth.createUser({ email: 'balgood93@gmail.com' }).catch(() => auth.getUserByEmail('balgood93@gmail.com'));
    await assert.rejects(call('deleteUsers', { uids: [boss.uid] }), (e) => e.code === 'failed-precondition');
    await root.collection('users').doc('old-guest').set({ role: 'student', isGuest: true });
    const out = await call('deleteUsers', { uids: ['old-guest'] });
    assert.equal(out.accounts, 0); assert.equal(out.documents, 1);
    assert.equal((await root.collection('users').doc('old-guest').get()).exists, false);
});
