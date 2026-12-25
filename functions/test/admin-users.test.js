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
const { createAdminUsers, isAdmin, generateSaveCode, saveEmail, MAX_DELETE, scrubCode } = require('../admin-users');
const { createRollups } = require('../rollups');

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
        await denied(call('setActivityOff', { uid: 'u1', off: true, dryRun: false, confirm: 'DELETE ACTIVITY' }, who));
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

test('a deletion request is logged with its first date, audited, and cleared (AA-72)', async () => {
    const s = await call('createUser', { type: 'student', email: mail() });
    const out = await call('updateUser', { uid: s.uid, deletionRequested: true });
    assert.deepEqual(out.changed, ['deletionRequestedAt']);
    const first = (await root.collection('users').doc(s.uid).get()).data().deletionRequestedAt;
    assert.ok(first && typeof first.toMillis === 'function', 'stamped with the server time');
    await new Promise((r) => setTimeout(r, 20));
    await call('updateUser', { uid: s.uid, deletionRequested: true });
    assert.equal((await root.collection('users').doc(s.uid).get()).data().deletionRequestedAt.toMillis(), first.toMillis(), 'logging it again keeps the date the 30 days count from');
    const rows = (await audits('adminUpdateUser')).filter((x) => x.targetUids[0] === s.uid);
    assert.ok(rows.length >= 2 && rows.every((x) => x.fieldsChanged.includes('deletionRequestedAt')), 'each one is in the audit log');
    await call('updateUser', { uid: s.uid, deletionRequested: false });
    assert.equal((await root.collection('users').doc(s.uid).get()).data().deletionRequestedAt, undefined);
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

// ---- AA-69: deletion closes its gaps ---------------------------------------------------------
// Every document under artifacts/{APP} whose path or fields name `needle` (a uid or a class
// code). admin_audit is left out on purpose: it records which class or user was deleted.
async function docsNaming(needle) {
    const hits = [];
    const walk = async (ref) => {
        for (const col of await ref.listCollections()) {
            if (col.id === 'admin_audit') continue;
            for (const d of await col.listDocuments()) {
                const snap = await d.get();
                if (snap.exists && (d.path.includes(needle) || JSON.stringify(snap.data()).includes(needle))) hits.push(d.path);
                await walk(d);
            }
        }
    };
    await walk(root);
    return hits;
}

test('deleting a student also removes the teacher\'s rubric taps on them', async () => {
    const t = await call('createUser', { type: 'teacher', email: mail(), classCode: 'RUBRIC1' });
    const s = await call('createUser', { type: 'student', email: mail(), classCode: 'RUBRIC1' });
    const scores = root.collection('classrooms').doc('RUBRIC1').collection('rubric_scores');
    await scores.doc(`${s.uid}_el-viaje`).set({ uid: s.uid, story: 'el-viaje', classroomCode: 'RUBRIC1', teacherUid: t.uid, levels: { a: 2 } });
    await scores.doc(`${s.uid}_la-habana`).set({ uid: s.uid, story: 'la-habana', classroomCode: 'RUBRIC1', teacherUid: t.uid, levels: { a: 1 } });
    const other = scores.doc('someone-else_el-viaje'); await other.set({ uid: 'someone-else', story: 'el-viaje', classroomCode: 'RUBRIC1', teacherUid: t.uid, levels: {} });

    const preview = await call('deleteUsers', { uids: [s.uid], dryRun: true });
    assert.equal(preview.documents, 4);   // profile + membership + 2 rubric taps
    await call('deleteUsers', { uids: [s.uid] });
    assert.deepEqual(await docsNaming(s.uid), [], 'no document anywhere names the deleted uid');
    assert.ok((await other.get()).exists, "a classmate's rubric tap stays");
});

// One class (CODE) with a teacher, two students (one also in KEEP, whose profile still names CODE),
// a rubric tap, a presented session, extras, a summary and the single-class student's own data.
async function seedClass(CODE, KEEP) {
    const t = await call('createUser', { type: 'teacher', email: mail(), classCode: CODE });
    const keepT = await call('createUser', { type: 'teacher', email: mail(), classCode: KEEP });
    const only = await call('createUser', { type: 'student', email: mail(), classCode: CODE, displayName: 'Only here' });
    const both = await call('createUser', { type: 'student', email: mail(), classCode: KEEP, displayName: 'In two classes' });
    await root.collection('classroom_members').doc(`${CODE}_${both.uid}`).set({ classroomCode: CODE, uid: both.uid });
    await root.collection('users').doc(both.uid).set({ classroomCode: CODE }, { merge: true });
    const cls = root.collection('classrooms').doc(CODE);
    await cls.collection('rubric_scores').doc(`${only.uid}_el-mundial`).set({ uid: only.uid, story: 'el-mundial', classroomCode: CODE, teacherUid: t.uid, levels: { a: 2 } });
    await cls.collection('presented_sessions').doc('p1').set({ v: 1, story: 'la-selva', classroomCode: CODE, teacherUid: t.uid, puertas: {}, forks: {} });
    await cls.collection('video_tallies').doc('wybdt-ep2_s1').set({ video: 'wybdt-ep2', stop: 's1', n: 1, counts: { half: 1 } });
    await cls.collection('live').doc('now').set({ v: 1, run: 'run12345', lesson: 'the-dig', phase: 'end' });
    await cls.collection('live_ballots').doc(only.uid).set({ run: 'run12345', stop: 'meet', round: 1, pick: 'B', pace: '' });
    await cls.collection('live_results').doc('run12345').set({ v: 1, lesson: 'the-dig', classroomCode: CODE, teacherUid: t.uid, here: 2, counts: { meet: { r1: { no: 2 } } } });
    await root.collection('classroom_assignments').doc(`${CODE}_${only.uid}`).set({ uid: only.uid, classroomCode: CODE, modules: ['x'] });
    await root.collection('classroom_assignments').doc(`${CODE}_${both.uid}`).set({ uid: both.uid, classroomCode: CODE, modules: ['y'] });
    await root.collection('class_summary').doc(CODE).set({ code: CODE, students: 2 });
    await root.collection('rescue_notes').doc(CODE).set({ uid: 'x', code: CODE });   // RN1 (AA-182)
    await root.collection('teacher_notices').doc(`rescue_${CODE}`).set({ toUid: 'x', kind: 'no_students', code: CODE });
    await root.collection('users').doc(only.uid).collection('launches').doc('l1').set({ courseName: 'x' });
    await root.collection('sessions').doc(`ses_${only.uid}`).set({ uid: only.uid });
    return { t, keepT, only, both };
}

test('adminDeleteClass: a preview counts exactly and deletes nothing; a real run needs the typed code', async () => {
    const CODE = 'DELCLS';
    const { t, only, both } = await seedClass(CODE, 'KEEPCLS');
    const out = await call('deleteClass', { code: CODE.toLowerCase() });
    assert.equal(out.dryRun, true, 'a preview unless dryRun is false');
    assert.equal(out.code, CODE);
    assert.equal(out.members, 2);
    assert.deepEqual(out.counts, { classrooms: 1, presented_sessions: 1, rubric_scores: 1, video_tallies: 1, live: 1, live_ballots: 1, live_results: 1, classroom_members: 2, classroom_assignments: 2, class_summary: 1, rescue_notes: 1, teacher_notices: 1, teacher_free_class: 1, profilesCleared: 3, goalsCleared: 0, summariesScrubbed: 0 });
    assert.equal(out.documents, 15);
    assert.equal(out.freeClassMarker, true);
    assert.deepEqual(out.students, { purged: 0, accounts: 0, documents: 0, skippedOtherClass: 0, skippedTeacher: 0 });
    assert.ok((await root.collection('classrooms').doc(CODE).get()).exists);

    const withStudents = await call('deleteClass', { code: CODE, includeStudents: true, dryRun: true });
    // "Only here": profile, launch, session (membership, extras and rubric tap are class-level).
    assert.deepEqual(withStudents.students, { purged: 1, accounts: 1, documents: 3, skippedOtherClass: 1, skippedTeacher: 0 });
    assert.equal(withStudents.counts.profilesCleared, 2, 'the purged student\'s profile is deleted, not cleared');
    assert.equal(withStudents.documents, 18);

    await assert.rejects(call('deleteClass', { code: CODE, dryRun: false }), (e) => e.code === 'failed-precondition');
    await assert.rejects(call('deleteClass', { code: CODE, dryRun: false, confirm: 'DELETE' }), (e) => e.code === 'failed-precondition');
    await assert.rejects(call('deleteClass', { code: 'no/slash' }), (e) => e.code === 'invalid-argument');
    await denied(call('deleteClass', { code: CODE }, { uid: 'x', token: { email: 'teacher@school.org', email_verified: true } }));
    assert.ok((await root.collection('users').doc(only.uid).get()).exists);
    assert.ok(await auth.getUser(both.uid)); assert.ok(await auth.getUser(t.uid));
});

// AA-206: a student's skill goal goes with them, and with the only class they were in.
test('skill goals: gone with a deleted student, and with a deleted class for a student in no other class', async () => {
    const CODE = 'GOALCLS', KEEP = 'GOALKEEP';
    const { only, both } = await seedClass(CODE, KEEP);
    const joined = await call('createUser', { type: 'student', email: mail(), displayName: 'Joined, profile never moved' });
    await root.collection('classroom_members').doc(`${CODE}_${joined.uid}`).set({ classroomCode: CODE, uid: joined.uid });
    const goal = { skill: 'dc.safety.spot-scam', at: Timestamp.now() };
    const prof = async (uid) => (await root.collection('users').doc(uid).get()).data();
    for (const s of [only, both, joined]) await root.collection('users').doc(s.uid).set({ skillGoal: goal }, { merge: true });
    const preview = await call('deleteClass', { code: CODE });
    assert.equal(preview.counts.goalsCleared, 2);
    assert.ok((await prof(only.uid)).skillGoal, 'a preview clears nothing');
    await call('deleteClass', { code: CODE, dryRun: false, confirm: `DELETE ${CODE}` });
    for (const s of [only, joined]) { const p = await prof(s.uid); assert.ok(p, 'the student stays'); assert.equal('skillGoal' in p, false); }
    assert.equal((await prof(both.uid)).skillGoal.skill, goal.skill, 'still in a class: the goal stays');
    await call('deleteUsers', { uids: [both.uid] });
    assert.equal(await prof(both.uid), undefined, 'a deleted student\'s goal is gone with the profile');
});

// AA-208: the answers to Try it again questions go with the student, however they are deleted.
const SECOND_TRY = { skill: 'dc.security.sign-out', lesson: 'ddc', choice: 1, right: true, at: Timestamp.now() };
test('second chances: gone with a deleted student, and with a class deleted with its students', async () => {
    const CODE = 'TRYCLS', KEEP = 'TRYKEEP';
    const { only, both } = await seedClass(CODE, KEEP);
    const tries = (uid) => root.collection('users').doc(uid).collection('second_tries');
    for (const s of [only, both]) for (const q of ['security-sign-out-1', 'money-fair-split-2']) await tries(s.uid).doc(q).set(SECOND_TRY);
    await call('deleteClass', { code: CODE, includeStudents: true, dryRun: false, confirm: `DELETE ${CODE}` });
    assert.equal((await tries(only.uid).get()).size, 0, 'the student only in that class');
    assert.equal((await tries(both.uid).get()).size, 2, 'a student in another class is kept whole');
    await call('deleteUsers', { uids: [both.uid] });
    assert.equal((await tries(both.uid).get()).size, 0);
});

test('adminDeleteClass with includeStudents: no document names the code, only the single-class student is purged, both audit rows', async () => {
    const CODE = 'DELCLS2', KEEP = 'KEEPCLS2';
    const { t, keepT, only, both } = await seedClass(CODE, KEEP);
    await root.collection('insider_daily').doc('2025-03-01').set({ date: '2025-03-01', byClass: { [CODE]: 2 } });
    const preview = await call('deleteClass', { code: CODE, includeStudents: true });
    assert.equal(preview.counts.summariesScrubbed, 1, 'the admin path cleans the stored summaries too');
    const done = await call('deleteClass', { code: CODE, includeStudents: true, dryRun: false, confirm: `DELETE ${CODE}` });
    assert.equal(done.documents, preview.documents, 'the real run deletes what the preview counted');
    assert.equal(done.dryRun, false);
    assert.equal(done.documents, 18);
    assert.deepEqual(await docsNaming(CODE), [], 'no document under the app names the class code');
    assert.deepEqual(await docsNaming(only.uid), [], 'the single-class student is gone');
    await assert.rejects(auth.getUser(only.uid), (e) => e.code === 'auth/user-not-found');
    const kept = (await root.collection('users').doc(both.uid).get()).data();
    assert.equal(kept.classroomCode, KEEP, 'the two-class student keeps their account and points at the other class');
    assert.ok(await auth.getUser(both.uid));
    assert.ok((await root.collection('classroom_members').doc(`${KEEP}_${both.uid}`).get()).exists);
    const teacher = (await root.collection('users').doc(t.uid).get()).data();
    assert.ok(teacher && !('classroomCode' in teacher), "the teacher's profile stays, with no class code");
    assert.ok(await auth.getUser(t.uid), 'a teacher is never purged by a class delete');
    assert.ok((await root.collection('classrooms').doc(KEEP).get()).exists && keepT.uid);
    const rows = (await audits('adminDeleteClass')).filter((r) => r.code === CODE);
    assert.ok(rows.some((r) => r.dryRun === true) && rows.some((r) => r.dryRun === false && r.documents === 18 && r.targetUids.includes(only.uid)));

    const again = await call('deleteClass', { code: CODE });
    assert.equal(again.found, false); assert.equal(again.documents, 0);
});

test('adminDeleteClass finds what Mission Control\'s delete leaves behind', async () => {
    const t = await call('createUser', { type: 'teacher', email: mail(), classCode: 'GHOST1' });
    const s = await call('createUser', { type: 'student', email: mail(), classCode: 'GHOST1' });
    await root.collection('classrooms').doc('GHOST1').collection('presented_sessions').doc('p').set({ story: 'el-viaje', classroomCode: 'GHOST1', teacherUid: t.uid });
    await root.collection('classrooms').doc('GHOST1').delete();   // what the teacher's "Delete class" does
    const out = await call('deleteClass', { code: 'GHOST1' });
    assert.equal(out.classExists, false); assert.equal(out.found, true);
    assert.deepEqual(out.counts, { classrooms: 0, presented_sessions: 1, rubric_scores: 0, video_tallies: 0, live: 0, live_ballots: 0, live_results: 0, classroom_members: 1, classroom_assignments: 0, class_summary: 0, rescue_notes: 0, teacher_notices: 0, teacher_free_class: 1, profilesCleared: 2, goalsCleared: 0, summariesScrubbed: 0 });
    await call('deleteClass', { code: 'GHOST1', dryRun: false, confirm: 'DELETE GHOST1' });
    assert.deepEqual(await docsNaming('GHOST1'), []);
    assert.ok((await root.collection('users').doc(s.uid).get()).exists, 'without includeStudents the student stays');
});

// ---- teacherDeleteClass (AA-75): Mission Control's "Delete class", the class's own teacher only ----
const teacherCall = (uid, email, data) => fn.teacherDeleteClass({ auth: { uid, token: { email, email_verified: true, firebase: { sign_in_provider: 'password' } } }, data });

test('teacherDeleteClass: the class\'s own teacher leaves nothing naming the code; students keep their own records; another teacher is refused', async () => {
    const FREE = 'TFREE1', CODE = 'TDEL1', KEEP = 'TKEEP1';
    const tEmail = mail(), otherEmail = mail();
    const t = await call('createUser', { type: 'teacher', email: tEmail, classCode: FREE });   // marker: FREE
    const other = await call('createUser', { type: 'teacher', email: otherEmail, classCode: KEEP });
    await root.collection('classrooms').doc(CODE).set({ teacherUid: t.uid, teacherName: 'Teacher', name: 'Period 2', createdAt: FieldValue.serverTimestamp() });
    await root.collection('users').doc(t.uid).set({ classroomCode: CODE }, { merge: true });   // the class on screen
    const only = await call('createUser', { type: 'student', email: mail(), classCode: CODE, displayName: 'Only here' });
    const both = await call('createUser', { type: 'student', email: mail(), classCode: KEEP, displayName: 'In two classes' });
    await root.collection('classroom_members').doc(`${CODE}_${both.uid}`).set({ classroomCode: CODE, uid: both.uid });
    await root.collection('users').doc(both.uid).set({ classroomCode: CODE }, { merge: true });
    const cls = root.collection('classrooms').doc(CODE);
    await cls.collection('rubric_scores').doc(`${only.uid}_el-mundial`).set({ uid: only.uid, story: 'el-mundial', classroomCode: CODE, teacherUid: t.uid, levels: { a: 2 } });
    await cls.collection('presented_sessions').doc('p1').set({ v: 1, story: 'la-selva', classroomCode: CODE, teacherUid: t.uid });
    await cls.collection('video_tallies').doc('wybdt-ep2_s1').set({ video: 'wybdt-ep2', stop: 's1', n: 1, counts: { half: 1 } });
    await cls.collection('live').doc('now').set({ v: 1, run: 'run12345', lesson: 'the-dig', phase: 'end' });
    await cls.collection('live_ballots').doc(only.uid).set({ run: 'run12345', stop: 'meet', round: 1, pick: 'B', pace: '' });
    await cls.collection('live_results').doc('run12345').set({ v: 1, lesson: 'the-dig', classroomCode: CODE, teacherUid: t.uid, here: 2, counts: { meet: { r1: { no: 2 } } } });
    await root.collection('classroom_assignments').doc(`${CODE}_${only.uid}`).set({ uid: only.uid, classroomCode: CODE, modules: ['x'] });
    await root.collection('class_summary').doc(CODE).set({ code: CODE, students: 2 });
    // The students' own records, which a teacher's delete never touches.
    await root.collection('users').doc(only.uid).collection('launches').doc('l1').set({ courseName: 'x' });
    await root.collection('sessions').doc(`ses_${only.uid}`).set({ uid: only.uid, module: 'privacy-security' });
    await root.collection('messages').doc(`msg_${only.uid}`).set({ senderUid: only.uid, message: 'hi' });
    // What the hourly rollup stored about the class (AA-75 review: leave no data behind). An
    // insider_daily day older than 35 is never rewritten by the rollup, so the delete must clean it.
    const S = root.collection('insider_summary'), D = root.collection('insider_daily');
    const asOf = Timestamp.fromMillis(Date.parse('2026-01-05T00:00:00Z'));
    await S.doc('espanol').set({ classes: [{ code: CODE, students: 3, embAvg: 1.5 }, { code: KEEP, students: 4, embAvg: 2 }], presentedClasses: 2, asOf });
    await S.doc('test_espanol').set({ classes: [{ code: CODE, students: 3 }], asOf });
    await D.doc('2025-02-01').set({ date: '2025-02-01', sessions: 4, byClass: { [CODE]: 3, [KEEP]: 1 }, codes: [CODE, KEEP], asOf });
    await D.doc('2025-02-02').set({ date: '2025-02-02', sessions: 1, byClass: { [KEEP]: 1 }, asOf });

    // Who may not.
    await assert.rejects(teacherCall(other.uid, otherEmail, { code: CODE }), (e) => e.code === 'permission-denied', 'another teacher');
    await assert.rejects(teacherCall(other.uid, otherEmail, { code: CODE, dryRun: false, confirm: CODE }), (e) => e.code === 'permission-denied');
    await assert.rejects(fn.teacherDeleteClass({ auth: { uid: only.uid, token: { firebase: { sign_in_provider: 'anonymous' } } }, data: { code: CODE } }), (e) => e.code === 'permission-denied', 'a student session');
    await assert.rejects(fn.teacherDeleteClass({ auth: null, data: { code: CODE } }), (e) => e.code === 'unauthenticated');
    assert.ok((await cls.get()).exists, 'a refused call changes nothing');
    assert.ok((await audits('teacherDeleteClass')).some((r) => r.code === CODE && r.failed === 'not-the-teacher' && r.by === otherEmail.toLowerCase()), 'the refused teacher is in the audit log');

    // The preview, then the real run (the code typed in).
    const preview = await teacherCall(t.uid, tEmail, { code: CODE.toLowerCase() });
    assert.equal(preview.dryRun, true);
    assert.equal(preview.includeStudents, false);
    assert.deepEqual(preview.counts, { classrooms: 1, presented_sessions: 1, rubric_scores: 1, video_tallies: 1, live: 1, live_ballots: 1, live_results: 1, classroom_members: 2, classroom_assignments: 1, class_summary: 1, rescue_notes: 0, teacher_notices: 0, teacher_free_class: 0, profilesCleared: 3, goalsCleared: 0, summariesScrubbed: 3 });
    assert.equal(preview.members, 2);
    assert.ok((await cls.get()).exists, 'a preview deletes nothing');
    await assert.rejects(teacherCall(t.uid, tEmail, { code: CODE, dryRun: false }), (e) => e.code === 'failed-precondition', 'no typed code');
    await assert.rejects(teacherCall(t.uid, tEmail, { code: CODE, dryRun: false, confirm: `DELETE ${CODE}` }), (e) => e.code === 'failed-precondition', 'the admin phrase is not the teacher\'s');
    const done = await teacherCall(t.uid, tEmail, { code: CODE, dryRun: false, confirm: CODE.toLowerCase() });
    assert.equal(done.dryRun, false);
    assert.equal(done.documents, preview.documents);

    assert.deepEqual(await docsNaming(CODE), [], 'nothing under the app names the class code, the stored summaries and old daily history included');
    const esp = (await S.doc('espanol').get()).data();
    assert.deepEqual(esp.classes, [{ code: KEEP, students: 4, embAvg: 2 }], "another class's row stays");
    assert.equal(esp.presentedClasses, 2, 'counts are left as they are');
    assert.equal(esp.asOf.toMillis(), asOf.toMillis(), 'a Timestamp survives the edit');
    assert.deepEqual((await S.doc('test_espanol').get()).data().classes, []);
    const oldDay = (await D.doc('2025-02-01').get()).data();
    assert.deepEqual(oldDay.byClass, { [KEEP]: 1 });
    assert.deepEqual(oldDay.codes, [KEEP]);
    assert.equal(oldDay.sessions, 4);
    assert.deepEqual((await D.doc('2025-02-02').get()).data().byClass, { [KEEP]: 1 }, 'a day that never named it is untouched');
    // And the next hourly rollup does not bring it back: it rebuilds from memberships and
    // profiles, which no longer name the code.
    const loadCatalog = async () => (await import('../shared/insider-registry.mjs')).buildCatalog(require('../shared/modules-registry.json'));
    await createRollups({ db, appId: APP, FieldValue, loadCatalog, loadArticles: async () => [], log: quiet }).run({ full: true, by: 'test' });
    assert.deepEqual(await docsNaming(CODE), [], 'a full rollup after the delete writes nothing that names the code');
    const onlyAfter = (await root.collection('users').doc(only.uid).get()).data();
    assert.ok(onlyAfter && !('classroomCode' in onlyAfter), 'the student keeps their account, pointing at no class');
    assert.ok(await auth.getUser(only.uid));
    assert.ok((await root.collection('users').doc(only.uid).collection('launches').doc('l1').get()).exists, "the student's own records stay");
    assert.ok((await root.collection('sessions').doc(`ses_${only.uid}`).get()).exists);
    assert.ok((await root.collection('messages').doc(`msg_${only.uid}`).get()).exists);
    assert.equal((await root.collection('users').doc(both.uid).get()).data().classroomCode, KEEP, 'a two-class student points at the other class');
    assert.equal((await root.collection('users').doc(t.uid).get()).data().classroomCode, FREE, 'the teacher moves to a class they still teach');
    assert.equal((await root.collection('teacher_free_class').doc(t.uid).get()).data().firstClassCode, FREE, 'the free-class marker is untouched');
    assert.ok((await root.collection('classrooms').doc(KEEP).get()).exists);
    const rows = (await audits('teacherDeleteClass')).filter((r) => r.code === CODE && !r.failed);
    assert.ok(rows.some((r) => r.dryRun === true) && rows.some((r) => r.dryRun === false && r.documents === done.documents && r.teacherUid === t.uid && r.by === tEmail.toLowerCase() && r.targetUids.length === 0));
});

// ---- AA-181 (DL1): any class, the first and the only one included ----
const markerOf = async (uid) => { const s = await root.collection('teacher_free_class').doc(uid).get(); return s.exists ? s.data().firstClassCode : null; };
const profileOf = async (uid) => (await root.collection('users').doc(uid).get()).data();
const addClass = (code, uid, name, ms) => root.collection('classrooms').doc(code).set({ teacherUid: uid, teacherName: 'Teacher', name, createdAt: Timestamp.fromMillis(ms) });
// Everything stored, to show a preview or a refusal changed nothing (the audit log aside).
const snapshot = async () => { const out = {}; for (const c of ['classrooms', 'classroom_members', 'teacher_free_class', 'users', 'class_summary']) for (const d of (await root.collection(c).get()).docs) out[d.ref.path] = JSON.stringify(d.data()); return out; };

test('DL1: a teacher deletes their only class: the marker goes with it, students keep their accounts, and a second run is safe', async () => {
    const CODE = 'ONLY1', email = mail();
    const t = await call('createUser', { type: 'teacher', email, classCode: CODE });
    const s = await call('createUser', { type: 'student', email: mail(), classCode: CODE });
    const other = await call('createUser', { type: 'teacher', email: mail(), classCode: 'JOINED1' });
    await root.collection('users').doc(t.uid).set({ teaching: { [CODE]: { type: 'x' } }, classCodeEmailSentAt: new Date(), welcomeSentAt: new Date() }, { merge: true });
    // A teacher may also have joined another teacher's class: that is never "the class I teach".
    await root.collection('classroom_members').doc(`JOINED1_${t.uid}`).set({ classroomCode: 'JOINED1', uid: t.uid });
    assert.equal(await markerOf(t.uid), CODE);

    const before = await snapshot();
    const preview = await teacherCall(t.uid, email, { code: CODE });
    assert.equal(preview.dryRun, true);
    assert.equal(preview.nextFreeClass, null, 'no other class to become the free one');
    assert.equal(preview.counts.teacher_free_class, 1);
    await assert.rejects(teacherCall(t.uid, email, { code: CODE, dryRun: false, confirm: 'ONLY2' }), (e) => e.code === 'failed-precondition', 'the wrong code');
    await assert.rejects(teacherCall(other.uid, 'x@example.org', { code: CODE, dryRun: false, confirm: CODE }), (e) => e.code === 'permission-denied', "someone else's class");
    assert.deepEqual(await snapshot(), before, 'a preview and two refusals change nothing');

    const done = await teacherCall(t.uid, email, { code: CODE, dryRun: false, confirm: CODE });
    assert.equal(done.nextClass, null);
    assert.equal(await markerOf(t.uid), null, 'no marker, so the create rule lets a free teacher make a class');
    assert.deepEqual(await docsNaming(CODE), []);
    const me = await profileOf(t.uid);
    assert.equal(me.role, 'teacher');
    assert.ok(!('classroomCode' in me), 'on no class, and never on one they only joined');
    assert.ok(!('classCodeEmailSentAt' in me) && me.welcomeSentAt, 'the class code email may go for the next class; the welcome never twice');
    assert.ok(await profileOf(s.uid) && await auth.getUser(s.uid), 'the student stays');

    // Again, after a new class exists: refused, and the new class is untouched.
    await addClass('FRESH1', t.uid, 'New', Date.now());
    await root.collection('teacher_free_class').doc(t.uid).set({ firstClassCode: 'FRESH1', createdAt: FieldValue.serverTimestamp() });
    const settled = await snapshot();
    await assert.rejects(teacherCall(t.uid, email, { code: CODE, dryRun: false, confirm: CODE }), (e) => e.code === 'not-found');
    assert.deepEqual(await snapshot(), settled, 'running it twice changes nothing');
});

for (const plan of ['pro', 'ended']) {
    test(`DL1: deleting the free class with others (${plan === 'pro' ? 'on Pro' : 'after Pro ended'}): the oldest becomes the free one, or the one that is open`, async () => {
        const P = plan === 'pro' ? 'P' : 'E', email = mail();
        const t = await call('createUser', { type: 'teacher', email, classCode: `${P}FREE` });
        await root.collection('teacher_plans').doc(t.uid).set({ plan: 'pro', proUntil: Timestamp.fromMillis(Date.now() + (plan === 'pro' ? 1 : -1) * 30 * 864e5) });
        await addClass(`${P}NEWER`, t.uid, 'Period 3', 3000);
        await addClass(`${P}OLDER`, t.uid, 'Period 2', 2000);
        const preview = await teacherCall(t.uid, email, { code: `${P}FREE` });
        assert.deepEqual(preview.nextFreeClass, { code: `${P}OLDER`, name: 'Period 2' }, 'the deleted class is the open one, so the oldest');
        assert.equal(preview.counts.teacher_free_class, 0, 'the marker moves; it is not deleted');
        assert.equal(await markerOf(t.uid), `${P}FREE`, 'the preview moved nothing');
        const done = await teacherCall(t.uid, email, { code: `${P}FREE`, dryRun: false, confirm: `${P}FREE` });
        assert.deepEqual(done.nextFreeClass, preview.nextFreeClass);
        assert.equal(await markerOf(t.uid), `${P}OLDER`);
        assert.equal((await profileOf(t.uid)).classroomCode, `${P}OLDER`, 'and it is the one on screen');
        assert.equal(done.documents, preview.documents);
        // Now with another class open.
        await addClass(`${P}THIRD`, t.uid, '', 4000);
        await root.collection('users').doc(t.uid).set({ classroomCode: `${P}THIRD` }, { merge: true });
        await teacherCall(t.uid, email, { code: `${P}OLDER`, dryRun: false, confirm: `${P}OLDER` });
        assert.equal(await markerOf(t.uid), `${P}THIRD`, 'the open class, not the older one');
        assert.equal((await profileOf(t.uid)).classroomCode, `${P}THIRD`);
        // Not the free class: the marker stays put.
        const last = await teacherCall(t.uid, email, { code: `${P}NEWER`, dryRun: false, confirm: `${P}NEWER` });
        assert.equal(last.nextFreeClass, null);
        assert.equal(await markerOf(t.uid), `${P}THIRD`);
    });
}

test('DL1: two deletes at once leave the marker on a class that exists; the same delete twice at once is safe', async () => {
    const email = mail();
    const t = await call('createUser', { type: 'teacher', email, classCode: 'RACE1' });
    await addClass('RACE2', t.uid, 'Two', 2000);
    await addClass('RACE3', t.uid, 'Three', 3000);
    const del = (code) => teacherCall(t.uid, email, { code, dryRun: false, confirm: code });
    await Promise.allSettled([del('RACE1'), del('RACE2'), del('RACE1')]);
    assert.deepEqual((await root.collection('classrooms').where('teacherUid', '==', t.uid).get()).docs.map((d) => d.id), ['RACE3']);
    assert.equal(await markerOf(t.uid), 'RACE3');
    assert.equal((await profileOf(t.uid)).classroomCode, 'RACE3');
});

test('DL1: a run that fails part way keeps the class and its marker, and running it again finishes', async () => {
    const email = mail(), CODE = 'HALF1';
    const t = await call('createUser', { type: 'teacher', email, classCode: CODE });
    await addClass('HALF2', t.uid, 'Two', 2000);
    await call('createUser', { type: 'student', email: mail(), classCode: CODE });
    const broken = createAdminUsers({ db: new Proxy(db, { get: (o, k) => (k === 'runTransaction' ? async () => { throw new Error('stopped'); } : typeof o[k] === 'function' ? o[k].bind(o) : o[k]) }), auth, appId: APP, FieldValue, Timestamp, log: quiet, from: 'x', sendMail: async () => {} });
    const req = { auth: { uid: t.uid, token: { email, firebase: { sign_in_provider: 'password' } } }, data: { code: CODE, dryRun: false, confirm: CODE } };
    await assert.rejects(broken.teacherDeleteClass(req), /stopped/);
    assert.ok((await root.collection('classrooms').doc(CODE).get()).exists);
    assert.equal(await markerOf(t.uid), CODE, 'still one free class');
    await fn.teacherDeleteClass(req);
    assert.equal(await markerOf(t.uid), 'HALF2');
    assert.deepEqual(await docsNaming(CODE), []);
});

test('DL1: the admin delete follows the same marker rule', async () => {
    const t = await call('createUser', { type: 'teacher', email: mail(), classCode: 'ADMFR1' });
    await addClass('ADMFR2', t.uid, 'Period 2', 2000);
    const out = await call('deleteClass', { code: 'ADMFR1' });
    assert.deepEqual(out.nextFreeClass, { code: 'ADMFR2', name: 'Period 2' });
    assert.equal(out.freeClassMarker, true);
    await call('deleteClass', { code: 'ADMFR1', dryRun: false, confirm: 'DELETE ADMFR1' });
    assert.equal(await markerOf(t.uid), 'ADMFR2');
    await call('deleteClass', { code: 'ADMFR2', dryRun: false, confirm: 'DELETE ADMFR2' });
    assert.equal(await markerOf(t.uid), null);
});

test('scrubCode: drops the code as an item, a row, a key or a value; leaves everything else, Timestamps included', () => {
    const ts = Timestamp.fromMillis(1);
    const r = scrubCode({ a: ['X1', 'Y2'], rows: [{ code: 'X1', n: 1 }, { code: 'Y2', n: 2 }], by: { X1: 3, Y2: 4 }, top: 'X1', n: 5, at: ts, deep: { list: [{ k: { code: 'X1' } }] } }, 'X1');
    assert.equal(r.changed, true);
    assert.deepEqual(Object.keys(r.value).sort(), ['a', 'at', 'by', 'deep', 'n', 'rows']);
    assert.deepEqual(r.value.a, ['Y2']);
    assert.deepEqual(r.value.rows, [{ code: 'Y2', n: 2 }]);
    assert.deepEqual(r.value.by, { Y2: 4 });
    assert.equal(r.value.at, ts);
    assert.deepEqual(r.value.deep, { list: [{ k: {} }] });
    assert.equal(scrubCode({ a: ['Y2'], n: 1 }, 'X1').changed, false);
});

test("deleting a teacher's account deletes their notices from Allgood Academy (Message teachers), and no one else's", async () => {
    const t = await call('createUser', { type: 'teacher', email: mail(), classCode: 'NOTE1' });
    const other = await call('createUser', { type: 'teacher', email: mail(), classCode: 'NOTE2' });
    const N = root.collection('teacher_notices');
    await N.doc('n1').set({ toUid: t.uid, sendId: 's1', subject: 'Hello', body: 'One', sentAt: FieldValue.serverTimestamp() });
    await N.doc('n2').set({ toUid: t.uid, sendId: 's2', subject: 'Again', body: 'Two', sentAt: FieldValue.serverTimestamp() });
    const R = root.collection('rescue_notes');   // RN1 (AA-182)
    await R.doc('NOTE1').set({ uid: t.uid, code: 'NOTE1' });
    await R.doc('NOTE2').set({ uid: other.uid, code: 'NOTE2' });
    await N.doc('n3').set({ toUid: other.uid, sendId: 's1', subject: 'Hello', body: 'One', sentAt: FieldValue.serverTimestamp() });
    const preview = await call('deleteUsers', { uids: [t.uid], dryRun: true });
    const done = await call('deleteUsers', { uids: [t.uid] });
    assert.equal(done.documents, preview.documents);
    assert.equal((await N.doc('n1').get()).exists, false);
    assert.equal((await N.doc('n2').get()).exists, false);
    assert.deepEqual((await R.get()).docs.map((d) => d.id).filter((id) => /^NOTE/.test(id)), ['NOTE2'], 'the log of their rescue notes too');
    assert.ok((await N.doc('n3').get()).exists, "another teacher's notice stays");
    assert.equal((await N.where('toUid', '==', t.uid).get()).size, 0, 'no notice names the deleted teacher');
});

test("deleting a teacher's account deletes the contacts logged about them and their Friday report log (CH1, AA-184), and no one else's", async () => {
    const t = await call('createUser', { type: 'teacher', email: mail(), classCode: 'CON01' });
    const other = await call('createUser', { type: 'teacher', email: mail(), classCode: 'CON02' });
    const C = root.collection('teacher_contacts'), W = root.collection('weekly_report_log');
    const row = (uid) => ({ uid, at: FieldValue.serverTimestamp(), channel: 'email', subject: 'Hello', note: 'A note', replied: false, repliedAt: null, by: 'team@example.com', createdAt: FieldValue.serverTimestamp() });
    await Promise.all([C.doc('ct1').set(row(t.uid)), C.doc('ct2').set(row(t.uid)), C.doc('ct3').set(row(other.uid)),
        W.doc(`2026-12-18_${t.uid}`).set({ uid: t.uid, week: '2026-12-18' }), W.doc(`2026-12-18_${other.uid}`).set({ uid: other.uid, week: '2026-12-18' })]);
    const preview = await call('deleteUsers', { uids: [t.uid], dryRun: true });
    assert.equal((await C.where('uid', '==', t.uid).get()).size, 2, 'the preview deletes nothing');
    const done = await call('deleteUsers', { uids: [t.uid] });
    assert.equal(done.documents, preview.documents);
    assert.equal((await C.where('uid', '==', t.uid).get()).size, 0, 'no contact names the deleted teacher');
    assert.equal((await W.where('uid', '==', t.uid).get()).size, 0);
    assert.ok((await C.doc('ct3').get()).exists, "another teacher's contact stays");
    assert.equal((await W.where('uid', '==', other.uid).get()).size, 1);
});

test("deleting a teacher's account deletes their module check-ins (TF1, AA-123), and no one else's", async () => {
    const t = await call('createUser', { type: 'teacher', email: mail(), classCode: 'CKD01' });
    const other = await call('createUser', { type: 'teacher', email: mail(), classCode: 'CKD02' });
    const C = root.collection('teacher_checkins');
    const row = (uid, code, moduleId) => ({ teacherUid: uid, classCode: code, moduleId, time: 'long', level: 'right', again: 'yes', comment: 'Two periods.', createdAt: FieldValue.serverTimestamp() });
    await C.doc('CKD01_the-dig').set(row(t.uid, 'CKD01', 'the-dig'));
    await C.doc('CKD01_ddc').set(row(t.uid, 'CKD01', 'ddc'));
    await C.doc('CKD02_the-dig').set(row(other.uid, 'CKD02', 'the-dig'));
    const preview = await call('deleteUsers', { uids: [t.uid], dryRun: true });
    const done = await call('deleteUsers', { uids: [t.uid] });
    assert.equal(done.documents, preview.documents);
    assert.equal((await C.where('teacherUid', '==', t.uid).get()).size, 0, 'no check-in names the deleted teacher');
    assert.ok((await C.doc('CKD02_the-dig').get()).exists, "another teacher's check-in stays");
});

// ---- teacherRemoveStudent (AA-187, RM1): Mission Control's "Remove from class" ----
const removeCall = (t, data) => fn.teacherRemoveStudent({ auth: { uid: t.uid, token: { email: t.email, email_verified: true, firebase: { sign_in_provider: 'password' } } }, data });
const R = (p) => root.collection(p);
// A class with its teacher, and a student in it who has work, extras and a rubric mark.
async function classWithStudent(code) {
    const t = { email: mail() };
    t.uid = (await call('createUser', { type: 'teacher', email: t.email, classCode: code })).uid;
    const s = (await call('createUser', { type: 'student', email: mail(), classCode: code, displayName: 'Ana' })).uid;
    await R('classroom_assignments').doc(`${code}_${s}`).set({ uid: s, classroomCode: code, modules: ['x'] });
    await R('classrooms').doc(code).collection('rubric_scores').doc(`${s}_el-mundial`).set({ uid: s, story: 'el-mundial', classroomCode: code, teacherUid: t.uid, levels: { a: 2 } });
    await R('classrooms').doc(code).collection('rubric_scores').doc('someone_el-mundial').set({ uid: 'someone', story: 'el-mundial', classroomCode: code, teacherUid: t.uid, levels: { a: 1 } });
    await R('users').doc(s).collection('module_progress').doc('privacy-security').set({ highestUnlocked: 3 });
    await R('users').doc(s).collection('game_scores').doc('g1').set({ gameName: 'x', finalScore: 5 });
    await R('sessions').doc(`ses_${s}`).set({ uid: s, module: 'privacy-security' });
    await R('events').doc(`ev_${s}`).set({ uid: s, event: 'choice' });
    await R('course_feedback').doc(`${s}_x`).set({ uid: s, rating: 5 });
    await R('messages').doc(`msg_${s}`).set({ senderUid: s, message: 'hi' });
    return { t, s };
}
const has = async (col, id) => (await R(col).doc(id).get()).exists;
const mark = (code, uid) => R('classrooms').doc(code).collection('rubric_scores').doc(`${uid}_el-mundial`).get();
// Every document under the app except the audit log, to prove a refusal changed nothing.
async function everything() {
    const out = {};
    const walk = async (cols) => { for (const c of cols) { if (c.id === 'admin_audit') continue; for (const ref of await c.listDocuments()) { const d = await ref.get(); if (d.exists) out[ref.path] = JSON.stringify(d.data()); await walk(await ref.listCollections()); } } };
    await walk(await root.listCollections());
    return out;
}

test('teacherRemoveStudent: the membership, extras and rubric marks go; their work and account stay; a second run changes nothing', async () => {
    const CODE = 'RMV1';
    const { t, s } = await classWithStudent(CODE);
    const pal = (await call('createUser', { type: 'student', email: mail(), classCode: CODE, displayName: 'Ben' })).uid;
    const before = await everything();
    const out = await removeCall(t, { code: CODE.toLowerCase(), uid: s });
    assert.deepEqual(out, { code: CODE, uid: s, removed: true, documents: 3 });
    const after = await everything();
    const gone = Object.keys(before).filter((k) => !(k in after)).map((k) => k.split(`${APP}/`)[1]).sort();
    assert.deepEqual(gone, [`classroom_assignments/${CODE}_${s}`, `classroom_members/${CODE}_${s}`, `classrooms/${CODE}/rubric_scores/${s}_el-mundial`], 'exactly these three documents are deleted');
    const changed = Object.keys(after).filter((k) => before[k] !== after[k]).map((k) => k.split(`${APP}/`)[1]);
    assert.deepEqual(changed, [`users/${s}`], 'and only their profile changes');
    const me = await profileOf(s);
    assert.ok(!('classroomCode' in me), 'in no class now');
    assert.equal(me.displayName, 'Ana');
    assert.ok(await auth.getUser(s), 'the account stays');
    assert.ok(await has('classroom_members', `${CODE}_${pal}`), 'a classmate is untouched');

    await assert.rejects(removeCall(t, { code: CODE, uid: s }), (e) => e.code === 'not-found' && e.details.reason === 'not-in-class', 'a second run');
    assert.deepEqual(await everything(), after, 'and it changed nothing');
    const rows = (await audits('teacherRemoveStudent')).filter((r) => r.code === CODE);
    assert.equal(rows.length, 1, 'one audit row, for the one removal');
    assert.deepEqual([rows[0].targetUids, rows[0].by, rows[0].teacherUid, rows[0].documents], [[s], t.email.toLowerCase(), t.uid, 3]);
});

test('teacherRemoveStudent: a student removed while the class is live takes their ballot with them (AA-188)', async () => {
    const CODE = 'RMV1L';
    const { t, s } = await classWithStudent(CODE);
    const live = R('classrooms').doc(CODE).collection('live_ballots');
    await live.doc(s).set({ run: 'r', stop: 'meet', round: 1, pick: 'A', pace: '' }); await live.doc('pal').set({ run: 'r', stop: 'meet', round: 1, pick: 'B', pace: '' });
    const out = await removeCall(t, { code: CODE, uid: s });
    assert.equal(out.documents, 4);
    assert.deepEqual((await live.get()).docs.map((d) => d.id), ['pal'], 'a classmate\'s ballot is untouched');
});

test('teacherRemoveStudent: another teacher, a student, nobody, a bad id, a stranger and a teacher are all refused, and nothing changes', async () => {
    const CODE = 'RMV2';
    const { t, s } = await classWithStudent(CODE);
    const { t: other, s: theirs } = await classWithStudent('RMV2B');
    await R('classroom_members').doc(`${CODE}_${other.uid}`).set({ classroomCode: CODE, uid: other.uid });   // a teacher who joined as a member
    const before = await everything();
    const refused = (p, code, why) => assert.rejects(p, (e) => e.code === code, why);
    await refused(removeCall(other, { code: CODE, uid: s }), 'permission-denied', 'another teacher');
    await refused(fn.teacherRemoveStudent({ auth: { uid: s, token: { firebase: { sign_in_provider: 'anonymous' } } }, data: { code: CODE, uid: s } }), 'permission-denied', 'an anonymous student');
    await refused(removeCall({ uid: s, email: 'kid@example.org' }, { code: CODE, uid: s }), 'permission-denied', 'a signed-in student');
    await refused(fn.teacherRemoveStudent({ auth: null, data: { code: CODE, uid: s } }), 'unauthenticated', 'nobody');
    for (const uid of [undefined, '', 'a/b', 7]) await refused(removeCall(t, { code: CODE, uid }), 'invalid-argument', `uid ${uid}`);
    await refused(removeCall(t, { code: 'a/b', uid: s }), 'invalid-argument', 'a bad code');
    await refused(removeCall(t, { code: 'NOCLASS', uid: s }), 'not-found', 'no such class');
    await refused(removeCall(t, { code: CODE, uid: theirs }), 'not-found', "another class's student");
    await refused(removeCall(t, { code: CODE, uid: other.uid }), 'failed-precondition', 'a teacher on the roster');
    await refused(removeCall(t, { code: CODE, uid: t.uid }), 'failed-precondition', 'herself');
    assert.deepEqual(await everything(), before);
    assert.ok((await audits('teacherRemoveStudent')).some((r) => r.code === CODE && r.failed === 'not-the-teacher' && r.by === other.email.toLowerCase()), 'the refused teacher is in the audit log');
});

test('teacherRemoveStudent: a student in several classes stays in the others, and the profile follows', async () => {
    const A = 'RMV3A', B = 'RMV3B', C = 'RMV3C';
    const { t: ta, s } = await classWithStudent(A);
    const { t: tb } = await classWithStudent(B);
    await classWithStudent(C);
    const join = (code, daysAgo, more = {}) => R('classroom_members').doc(`${code}_${s}`).set({ classroomCode: code, uid: s, nickname: `Ana ${code}`, joinedAt: Timestamp.fromMillis(Date.now() - daysAgo * 864e5), ...more });
    await join(C, 9); await join(B, 3, { joinSource: 'gc' });
    await join('RMVGONE', 1);   // a membership left behind by a class that no longer exists
    await R('classroom_assignments').doc(`${B}_${s}`).set({ uid: s, classroomCode: B, modules: ['y'] });
    await R('classrooms').doc(B).collection('rubric_scores').doc(`${s}_el-mundial`).set({ uid: s, story: 'el-mundial', classroomCode: B });

    await removeCall(ta, { code: A, uid: s });
    let me = await profileOf(s);
    assert.equal(me.classroomCode, B, 'the class joined most recently that still exists');
    assert.equal(me.joinSource, 'gc', 'and how they joined it');
    assert.ok(await has('classroom_members', `${B}_${s}`));
    assert.ok(await has('classroom_assignments', `${B}_${s}`), "the other class's extras stay");
    assert.ok((await mark(B, s)).exists, "and that teacher's rubric mark");
    assert.ok(!(await has('classroom_members', `${A}_${s}`)));

    // Removed from a class the profile doesn't name: the profile is left alone.
    await R('users').doc(s).set({ classroomCode: C }, { merge: true });
    await removeCall(tb, { code: B, uid: s });
    me = await profileOf(s);
    assert.equal(me.classroomCode, C);
    assert.equal(me.joinSource, 'gc', 'untouched');
});

test('teacherRemoveStudent: a student from before the join table (only their profile names the class) is removed too', async () => {
    const CODE = 'RMV4';
    const { t, s } = await classWithStudent(CODE);
    await R('classroom_members').doc(`${CODE}_${s}`).delete();
    assert.equal((await removeCall(t, { code: CODE, uid: s })).documents, 2);
    assert.ok(!('classroomCode' in await profileOf(s)));
    await assert.rejects(removeCall(t, { code: CODE, uid: s }), (e) => e.code === 'not-found');
});

/* ── AA-192: adminSetActivityOff ───────────────────────────────────────────── */
// One student with one of everything, and a classmate whose records must not move.
async function seedActivity(uid) {
    const at = Timestamp.fromMillis(Date.now() - 86400000), U = root.collection('users').doc(uid);
    await U.set({ role: 'student', displayName: 'Quiet Fox 12', isGuest: true, classroomCode: 'ROOM9' });
    await root.collection('classroom_members').doc(`ROOM9_${uid}`).set({ classroomCode: 'ROOM9', uid });
    const s = (id, d) => root.collection('sessions').doc(`${uid}_${id}`).set({ uid, sessionId: `${uid}_${id}`, startedAt: at, lastSeenAt: at, ...d });
    await s('lab', { module: 'privacy-security', gameName: 'Privacy & Security', stream: 'core', completed: true });
    await s('sim', { module: 'water-cycle', stream: 'water-cycle', completed: true });     // finished, saved nowhere else
    await s('sim2', { module: 'snowball', stream: 'snowball', completed: false });          // never finished
    await s('game', { module: 'money-moves', gameName: 'Money Moves', stream: 'core', completed: true });   // finish already saved
    for (let i = 0; i < 3; i++) await root.collection('events').add({ uid, event: 'step', step: i });
    await root.collection('course_feedback').doc(`${uid}_privacy-security`).set({ uid, rating: 2, feedback: 'words' });
    await root.collection('topic_selections').add({ uid, category: 'Money' });
    await U.collection('launches').add({ courseName: 'x' });
    await U.collection('continuity_bank').doc('c1').set({ a: 1 });
    await U.collection('module_progress').doc('money-moves').set({ completed: true, finishedCount: 4 });
    await U.collection('module_progress').doc('privacy-security').set({ highestUnlocked: 7 });
    await U.collection('game_scores').doc('g1').set({ gameName: 'Privacy & Security', completed: true, finalScore: 9 });
    await U.collection('second_tries').doc('security-sign-out-1').set(SECOND_TRY);
    for (let i = 0; i < 2; i++) await U.collection('game_scores').doc('g1').collection('scenario_attempts').doc(String(i)).set({ score: 1 });
}
async function everythingOf(uid) {
    const U = root.collection('users').doc(uid), n = async (q) => (await q.get()).size;
    const by = (c) => n(root.collection(c).where('uid', '==', uid));
    return { sessions: await by('sessions'), events: await by('events'), ratings: await by('course_feedback'), topics: await by('topic_selections'), launches: await n(U.collection('launches')), oldNotes: await n(U.collection('continuity_bank')), answers: await n(U.collection('game_scores').doc('g1').collection('scenario_attempts')) + await n(U.collection('second_tries')) };
}
const COUNTS = { sessions: 4, events: 3, launches: 1, ratings: 1, answers: 3, topics: 1, oldNotes: 1 };   // answers: two in a lab, one second chance (AA-208)

test('setActivityOff: the preview changes nothing, and its counts are what the real run deletes', async () => {
    await seedActivity('act1'); await seedActivity('act2');
    await root.collection('insider_people').doc('p0').set({ rows: [{ uid: 'act1', startModule: 'Privacy & Security', visits30: 4, days30: 1, weeks: [0, 0, 0, 0, 0, 0, 0, 1] }, { uid: 'act2', visits30: 4 }] });
    const U = root.collection('users').doc('act1');
    await root.collection('users').doc('act1').set({ skillGoal: { skill: 'dc.safety.spot-scam', at: Timestamp.now() } }, { merge: true });   // AA-206
    const preview = await call('setActivityOff', { uid: 'act1', off: true });   // no dryRun sent: a preview
    assert.equal(preview.dryRun, true);
    assert.deepEqual(preview.counts, COUNTS);
    assert.equal(preview.documents, 14);
    assert.equal(preview.finishesKept, 1);
    assert.deepEqual(await everythingOf('act1'), COUNTS, 'nothing deleted');
    assert.equal((await U.get()).data().activityOff, undefined, 'nothing switched');
    assert.ok((await U.get()).data().skillGoal, 'a preview keeps the goal');
    assert.equal((await U.collection('module_progress').doc('water-cycle').get()).exists, false);

    await assert.rejects(call('setActivityOff', { uid: 'act1', off: true, dryRun: false }), (e) => e.code === 'failed-precondition');
    await assert.rejects(call('setActivityOff', { uid: 'act1', off: true, dryRun: false, confirm: 'yes' }), (e) => e.code === 'failed-precondition');
    assert.deepEqual(await everythingOf('act1'), COUNTS, 'a wrong phrase deletes nothing');

    const done = await call('setActivityOff', { uid: 'act1', off: true, dryRun: false, confirm: 'DELETE ACTIVITY' });
    assert.deepEqual(done.counts, preview.counts);
    assert.equal(done.documents, preview.documents);
    assert.deepEqual(Object.values(await everythingOf('act1')), [0, 0, 0, 0, 0, 0, 0]);
    assert.deepEqual(await everythingOf('act2'), COUNTS, 'a classmate keeps everything');

    // What stays: account, class, place, score, and the simulation finish only the visit had.
    const p = (await U.get()).data();
    assert.equal('skillGoal' in p, false, 'their skill goal goes (AA-206)');
    assert.equal(p.activityOff, true); assert.equal(p.displayName, 'Quiet Fox 12'); assert.equal(p.classroomCode, 'ROOM9');
    assert.ok((await root.collection('classroom_members').doc('ROOM9_act1').get()).exists);
    assert.equal((await U.collection('game_scores').doc('g1').get()).data().finalScore, 9);
    assert.equal((await U.collection('module_progress').doc('privacy-security').get()).data().highestUnlocked, 7);
    assert.equal((await U.collection('module_progress').doc('money-moves').get()).data().finishedCount, 4, 'a saved finish is not touched');
    const wc = (await U.collection('module_progress').doc('water-cycle').get()).data();
    assert.equal(wc.completed, true); assert.equal(wc.finishedCount, 1); assert.ok(wc.lastFinishedAt);
    assert.equal((await U.collection('module_progress').doc('snowball').get()).exists, false, 'an unfinished one is not made a finish');
    const rows = (await root.collection('insider_people').doc('p0').get()).data().rows;
    assert.equal(rows[0].visits30, 0); assert.equal(rows[0].startModule, null); assert.equal(rows[1].visits30, 4);

    // Run again: nothing left, no error.
    assert.equal((await call('setActivityOff', { uid: 'act1', off: true, dryRun: false, confirm: 'DELETE ACTIVITY' })).documents, 0);
});

test('setActivityOff: the audit rows hold the uid and counts, never a name or a reason, even when one is sent', async () => {
    await call('setActivityOff', { uid: 'act2', off: true, reason: 'mum asked', parentEmail: 'parent@example.org' });
    const rows = (await audits('adminSetActivityOff')).filter((r) => r.off === true);
    const allowed = ['action', 'targetUids', 'fieldsChanged', 'by', 'at', 'off', 'dryRun', 'documents', 'counts', 'finishesKept'];
    for (const r of rows) assert.ok(Object.keys(r).every((k) => allowed.includes(k)), Object.keys(r).join());
    assert.ok(!/mum|parent@|Quiet Fox/.test(JSON.stringify(rows)));
    assert.equal(rows.filter((r) => r.dryRun === false).length, 2);
});

test('setActivityOff: on again clears the flag and restores nothing; only a real student can be switched', async () => {
    assert.deepEqual(await call('setActivityOff', { uid: 'act1', off: false }), { uid: 'act1', off: false });
    assert.equal('activityOff' in (await root.collection('users').doc('act1').get()).data(), false);
    assert.deepEqual(Object.values(await everythingOf('act1')), [0, 0, 0, 0, 0, 0, 0]);
    await root.collection('users').doc('act_teacher').set({ role: 'teacher' });
    await assert.rejects(call('setActivityOff', { uid: 'act_teacher', off: true }), (e) => e.code === 'failed-precondition');
    await assert.rejects(call('setActivityOff', { uid: 'nobody', off: true }), (e) => e.code === 'not-found');
    await assert.rejects(call('setActivityOff', { uid: 'act1' }), (e) => e.code === 'invalid-argument');
});
