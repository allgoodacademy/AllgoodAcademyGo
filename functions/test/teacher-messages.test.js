// Tests for Insider's Inbox actions and Message teachers (functions/teacher-messages.js,
// AA-75), against the Firestore and Auth emulators. send is a fake that records each email.
//
// Run: npm run test:functions   (scripts/run-functions-tests.sh starts the emulators)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { createTeacherMessages, NOTICE_HEADER } = require('../teacher-messages');
const { createWeeklyReportOff, offLink } = require('../weekly-report');
const { NotConfigured } = require('../postmark');

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    console.error('Run through scripts/run-functions-tests.sh (needs the Firestore and Auth emulators).');
    process.exit(1);
}
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore();
const auth = getAuth();
const APP = 'allgood-messages-test';
const root = db.collection('artifacts').doc(APP);
const quiet = { info() {}, warn() {}, error() {} };
const KEY = 'test-link-key';
const OFF = 'https://us-central1-allgood-academy.cloudfunctions.net/weeklyReportOff';
let seq = 0;
const uniq = (p) => `${p}${Date.now().toString(36)}${++seq}`;

const sent = [];
let failWith = null;
const send = async (m) => { if (failWith) throw failWith; sent.push(m); return { MessageID: `id${sent.length}` }; };
const fn = createTeacherMessages({ db, auth, appId: APP, FieldValue, send, offUrl: OFF, getLinkKey: () => KEY, log: quiet });

const ADMIN = { uid: 'admin-uid', token: { email: 'learning@allgoodacademy.com', email_verified: true } };
const call = (name, data, who = ADMIN) => fn[name]({ auth: who, data });
const denied = (p) => assert.rejects(p, (e) => e.code === 'permission-denied');
const audits = async (action) => (await root.collection('admin_audit').where('action', '==', action).get()).docs.map((d) => d.data());
const notices = async () => (await root.collection('teacher_notices').get()).docs.map((d) => d.data());

async function person(role, { optedIn, isTest, name, provider = 'password' } = {}) {
    const uid = uniq(role);
    const email = `${uid}@example.org`;
    if (provider === 'anonymous') await auth.createUser({ uid });
    else await auth.createUser({ uid, email, password: 'uat-password-1', displayName: name || 'Ms Rivera' });
    await root.collection('users').doc(uid).set({
        role, displayName: name || (role === 'teacher' ? 'Ms Rivera' : 'Arctic Fox Trot'), ...(provider === 'anonymous' ? {} : { email }),
        ...(optedIn !== undefined ? { productUpdates: { optedIn, source: 'setup', updatedAt: 1 } } : {}),
        ...(isTest ? { isTest: true } : {}),
    });
    return { uid, email };
}

// One class of people, shared by the tests below (they run in order, one file at a time).
let T1, T2, TTEST, STUDENT;
test('seed: two real teachers (one opted in), a test teacher (opted in), a student', async () => {
    T1 = await person('teacher', { optedIn: true, name: 'Ms Rivera' });
    T2 = await person('teacher', { optedIn: false, name: 'Mr Okafor' });
    TTEST = await person('teacher', { optedIn: true, isTest: true, name: 'QA Teacher' });
    STUDENT = await person('student', { provider: 'anonymous' });
    await root.collection('classrooms').doc('MSGCLS').set({ teacherUid: T2.uid, teacherName: 'Mr Okafor' });
    await root.collection('classrooms').doc('STUCLS').set({ teacherUid: STUDENT.uid, teacherName: 'not a teacher' });
});

test('only an allowlisted, verified admin may call either function', async () => {
    const before = (await root.collection('admin_audit').get()).size;
    for (const who of [null, { uid: T1.uid, token: { email: T1.email, email_verified: true } }, { uid: 'x', token: { email: 'balgood93@gmail.com', email_verified: false } }]) {
        await denied(call('updateMessages', { ids: ['m1'], action: 'markRead' }, who));
        await denied(call('messageTeachers', { to: { kind: 'all' }, subject: 'Hi', body: 'Hello' }, who));
    }
    assert.equal((await root.collection('admin_audit').get()).size, before, 'a refused caller leaves no audit row');
});

test('adminUpdateMessages: read flag, mark as test, batch delete; each audited', async () => {
    const M = root.collection('messages');
    await M.doc('m1').set({ senderUid: 'g1', message: 'one', source: 'About', timestamp: 1 });
    await M.doc('m2').set({ senderUid: 'g2', message: 'two', source: 'About', timestamp: 2 });
    await M.doc('m3').set({ senderUid: 'g3', message: 'three', source: 'About', timestamp: 3 });

    const r1 = await call('updateMessages', { ids: ['m1'], action: 'markRead' });
    assert.deepEqual(r1, { action: 'markRead', changed: 1, missing: 0 });
    const m1 = (await M.doc('m1').get()).data();
    assert.ok(m1.readAt && typeof m1.readAt.toMillis === 'function');
    assert.equal(m1.readBy, 'learning@allgoodacademy.com');
    const again = await call('updateMessages', { ids: ['m1'], action: 'markRead' });
    assert.equal(again.changed, 0, 'opening it again keeps the first readAt');
    assert.equal((await M.doc('m1').get()).data().readAt.toMillis(), m1.readAt.toMillis());

    assert.equal((await call('updateMessages', { ids: ['m3'], action: 'markTest' })).changed, 1);
    assert.equal((await M.doc('m3').get()).data().isTest, true);
    assert.equal((await call('updateMessages', { ids: ['m3'], action: 'unmarkTest' })).changed, 1);
    assert.ok(!('isTest' in (await M.doc('m3').get()).data()));
    await call('updateMessages', { ids: ['m3'], action: 'markTest' });

    const del = await call('updateMessages', { ids: ['m1', 'm2', 'gone'], action: 'delete' });
    assert.deepEqual(del, { action: 'delete', changed: 2, missing: 1 });
    assert.equal((await M.doc('m1').get()).exists, false);
    assert.equal((await M.doc('m2').get()).exists, false);
    assert.equal((await M.doc('m3').get()).exists, true);

    const rows = await audits('adminUpdateMessages');
    assert.ok(rows.some((r) => r.op === 'markRead' && r.messageIds.includes('m1') && r.fieldsChanged.includes('readAt')));
    assert.ok(rows.some((r) => r.op === 'markTest' && r.fieldsChanged.includes('isTest')));
    assert.ok(rows.some((r) => r.op === 'delete' && r.changed === 2 && r.missing === 1 && r.by === 'learning@allgoodacademy.com'));

    await assert.rejects(call('updateMessages', { ids: ['m3'], action: 'reply' }), (e) => e.code === 'invalid-argument');
    await assert.rejects(call('updateMessages', { ids: [], action: 'delete' }), (e) => e.code === 'invalid-argument');
    await assert.rejects(call('updateMessages', { ids: Array.from({ length: 101 }, (_, i) => `x${i}`), action: 'delete' }), (e) => e.code === 'invalid-argument');
    await assert.rejects(call('updateMessages', { ids: ['a/b'], action: 'delete' }), (e) => e.code === 'invalid-argument');
});

test('adminUpdateMessages notSpam (AA-126): clears spam and isTest on a flagged message only; audited', async () => {
    const M = root.collection('messages');
    await M.doc('s1').set({ senderUid: 'g9', message: 'hWbqPZkLrTxvMnDsYf', source: 'Español hub', timestamp: 9, spam: true, isTest: true, spamSignals: ['random-letters', 'dotted-gmail'], emailSkipped: 'spam' });
    await M.doc('s2').set({ senderUid: 'g8', message: 'a real one', source: 'About', timestamp: 8, isTest: true });
    const r = await call('updateMessages', { ids: ['s1', 's2'], action: 'notSpam' });
    assert.deepEqual(r, { action: 'notSpam', changed: 1, missing: 0 }, 'a message the check did not flag is left alone');
    const s1 = (await M.doc('s1').get()).data();
    assert.ok(!('spam' in s1) && !('isTest' in s1), 'both flags cleared: back in the Inbox count');
    assert.equal(s1.notSpamBy, 'learning@allgoodacademy.com');
    assert.ok(s1.notSpamAt);
    assert.equal(s1.message, 'hWbqPZkLrTxvMnDsYf');
    assert.equal((await M.doc('s2').get()).data().isTest, true);
    assert.ok((await audits('adminUpdateMessages')).some((x) => x.op === 'notSpam' && x.fieldsChanged.includes('spam') && x.changed === 1));
});

test('Message teachers, all teachers: the preview counts each channel and writes nothing', async () => {
    const p = await call('messageTeachers', { to: { kind: 'all' }, subject: 'New: La Habana', body: 'Hello teachers,\n\nLa Habana is live.' });
    assert.equal(p.dryRun, true);
    assert.equal(p.inApp, 2, 'the two real teachers; the test teacher only with includeTest');
    assert.equal(p.email, 1, 'only the opted-in teacher');
    assert.equal(p.notOptedIn, 1);
    assert.deepEqual(p.recipients.map((r) => r.uid).sort(), [T1.uid, T2.uid].sort());
    assert.ok(!p.recipients.some((r) => r.uid === STUDENT.uid), 'never a student');
    assert.equal(p.sample.notice.header, NOTICE_HEADER);
    assert.match(p.sample.email.text, /^Hi Ms,|^Hi Ms Rivera,|^Hi /);
    assert.match(p.sample.email.text, /La Habana is live\./);
    assert.match(p.sample.email.html, /Unsubscribe from product updates\./);
    assert.deepEqual(await notices(), [], 'a preview writes no notice');
    assert.equal(sent.length, 0, 'and sends no email');
    const withTest = await call('messageTeachers', { to: { kind: 'all' }, subject: 'x', body: 'y', includeTest: true });
    assert.deepEqual([withTest.inApp, withTest.email], [3, 2]);
    assert.ok((await audits('adminMessageTeachers')).some((r) => r.dryRun === true && r.inApp === 2 && r.email === 1 && r.subject === 'New: La Habana'));
});

test('Message teachers, the real send: one notice per teacher, email only to the opted-in, with an unsubscribe link, audited', async () => {
    const out = await call('messageTeachers', { to: { kind: 'all' }, subject: 'New: La Habana', body: 'Hello teachers,\n\nLa Habana is live.', dryRun: false });
    assert.deepEqual([out.inApp, out.email, out.emailed, out.emailFailed, out.emailSkipped], [2, 1, 1, 0, 0]);
    const ns = await notices();
    assert.deepEqual(ns.map((n) => n.toUid).sort(), [T1.uid, T2.uid].sort());
    assert.ok(ns.every((n) => n.subject === 'New: La Habana' && n.body === 'Hello teachers,\n\nLa Habana is live.' && n.sendId === out.sendId && n.sentAt));
    assert.equal(sent.length, 1);
    const m = sent[0];
    assert.equal(m.to, T1.email);
    assert.equal(m.stream, 'broadcast', "Postmark's broadcast stream, not the transactional one");
    assert.equal(m.subject, 'New: La Habana');
    assert.match(m.headers['List-Unsubscribe'], /weeklyReportOff\?k=updates&u=/);
    assert.match(m.text, /Unsubscribe: https:\/\/us-central1-allgood-academy\.cloudfunctions\.net\/weeklyReportOff\?k=updates&u=/);
    assert.match(m.html, /<p [^>]*>Hello teachers,<\/p><p [^>]*>La Habana is live\.<\/p>/);
    const row = (await audits('adminMessageTeachers')).find((r) => r.sendId === out.sendId);
    assert.ok(row && row.dryRun === false && row.inApp === 2 && row.emailed === 1 && !('body' in row));
    assert.deepEqual(row.targetUids.sort(), [T1.uid, T2.uid].sort());
});

test('the hard line: a student uid, or a class whose teacherUid is a student, is refused, audited, and nothing is written', async () => {
    const before = (await notices()).length;
    for (const dryRun of [true, false]) {
        await assert.rejects(call('messageTeachers', { to: { kind: 'teacher', uid: STUDENT.uid }, subject: 'Hi', body: 'Hello', dryRun }),
            (e) => e.code === 'failed-precondition' && /never a student/.test(e.message));
        await assert.rejects(call('messageTeachers', { to: { kind: 'class', code: 'STUCLS' }, subject: 'Hi', body: 'Hello', dryRun }), (e) => e.code === 'failed-precondition');
        await assert.rejects(call('messageTeachers', { to: { kind: 'teacher', uid: 'no-such-user' }, subject: 'Hi', body: 'Hello', dryRun }), (e) => e.code === 'failed-precondition');
    }
    assert.equal((await notices()).length, before);
    assert.ok(!(await notices()).some((n) => n.toUid === STUDENT.uid));
    assert.ok((await audits('adminMessageTeachers')).some((r) => r.failed === 'not-a-teacher' && r.targetUids.includes(STUDENT.uid)));
    await assert.rejects(call('messageTeachers', { to: { kind: 'student', uid: STUDENT.uid }, subject: 'Hi', body: 'Hello' }), (e) => e.code === 'invalid-argument', 'there is no student target');
});

test('Message teachers to one class\'s teacher and to one teacher; subject and body are required', async () => {
    const c = await call('messageTeachers', { to: { kind: 'class', code: 'msgcls' }, subject: 'Your class', body: 'Hi' });
    assert.deepEqual([c.inApp, c.email, c.code], [1, 0, 'MSGCLS']);
    assert.equal(c.recipients[0].uid, T2.uid);
    const t = await call('messageTeachers', { to: { kind: 'teacher', uid: TTEST.uid }, subject: 'Just you', body: 'Hi' });
    assert.deepEqual([t.inApp, t.email], [1, 1], 'a test teacher chosen by name is included');
    await assert.rejects(call('messageTeachers', { to: { kind: 'all' }, subject: '', body: 'x' }), (e) => e.code === 'invalid-argument');
    await assert.rejects(call('messageTeachers', { to: { kind: 'all' }, subject: 'x', body: '   ' }), (e) => e.code === 'invalid-argument');
    await assert.rejects(call('messageTeachers', { to: { kind: 'all' }, subject: 'x'.repeat(121), body: 'x' }), (e) => e.code === 'invalid-argument');
    await assert.rejects(call('messageTeachers', { to: { kind: 'class', code: 'NOPE99' }, subject: 'x', body: 'x' }), (e) => e.code === 'not-found');
});

test('with Postmark not set up, the notices still go and the emails are counted as skipped', async () => {
    failWith = new NotConfigured('POSTMARK_SERVER_TOKEN is not set up yet; nothing was sent.');
    try {
        const out = await call('messageTeachers', { to: { kind: 'teacher', uid: T1.uid }, subject: 'Skip', body: 'x', dryRun: false });
        assert.deepEqual([out.inApp, out.emailed, out.emailSkipped], [1, 0, 1]);
        assert.match(out.skippedWhy, /POSTMARK_SERVER_TOKEN/);
    } finally { failWith = null; }
});

test('the unsubscribe link turns product updates off for that teacher only, and a weekly link cannot', async () => {
    const off = createWeeklyReportOff({ db, appId: APP, getKey: () => KEY, log: quiet });
    const res = () => { const r = { code: 0, body: '', headers: {} }; r.status = (c) => { r.code = c; return r; }; r.set = (k, v) => { r.headers[k] = v; return r; }; r.send = (b) => { r.body = b; return r; }; return r; };
    const weekly = Object.fromEntries(new URL(offLink(OFF, KEY, T1.uid)).searchParams);
    const forged = res();
    await off({ method: 'POST', query: { ...weekly, k: 'updates' }, body: {} }, forged);
    assert.equal(forged.code, 400, 'a weekly-report signature does not unsubscribe from updates');
    const q = Object.fromEntries(new URL(offLink(OFF, KEY, T1.uid, 'updates')).searchParams);
    assert.equal(q.k, 'updates');
    const g = res();
    await off({ method: 'GET', query: q }, g);
    assert.equal(g.code, 200);
    assert.match(g.body, /name="k" value="updates"/);
    assert.equal((await root.collection('users').doc(T1.uid).get()).data().productUpdates.optedIn, true, 'a GET changes nothing');
    const p = res();
    await off({ method: 'POST', query: q, body: {} }, p);
    assert.equal(p.code, 200);
    assert.match(p.body, /unsubscribed/);
    const after = (await root.collection('users').doc(T1.uid).get()).data();
    assert.equal(after.productUpdates.optedIn, false);
    assert.equal(after.productUpdates.source, 'unsubscribe');
    assert.notEqual(after.weeklyReport, false, 'the Friday report is a different choice');
    const next = await call('messageTeachers', { to: { kind: 'all' }, subject: 'x', body: 'y' });
    assert.equal(next.email, 0, 'nobody left opted in');
});

// ---- Mark built (FS2, AA-135): the templated "You asked. We built it." notice -----------------
test('Mark built: a preview writes nothing; the send writes one notice to the teacher who asked, sets gapBuiltAs, emails nobody and is audited', async () => {
    const { GAP_BUILT_SUBJECT } = require('../teacher-messages');
    const asker = await person('teacher', { optedIn: true, name: 'Ms Asker' });
    const other = await person('teacher', { optedIn: true, name: 'Mr Other' });
    await root.collection('users').doc(asker.uid).update({ teaching: { GAPAA1: { subject: 'ELA', grades: ['6\u20138'], gap: 'How to email a teacher.' }, GAPAA2: { subject: 'ELA', grades: [], gap: '' } } });
    await root.collection('users').doc(other.uid).update({ teaching: { GAPBB1: { subject: 'Science', grades: [], gap: 'How to email a teacher.' } } });
    const req = { to: { kind: 'teacher', uid: asker.uid }, template: { kind: 'gap_built', codes: ['GAPAA1'], moduleId: 'social-intelligence' } };
    const before = (await notices()).length, mails = sent.length;

    const p = await call('messageTeachers', req);
    assert.deepEqual([p.dryRun, p.inApp, p.email, p.template], [true, 1, 0, 'gap_built']);
    assert.deepEqual(p.recipients.map((r) => r.uid), [asker.uid]);
    assert.equal(p.sample.notice.subject, GAP_BUILT_SUBJECT);
    assert.equal(p.sample.notice.subject, 'You asked. We built it.');
    assert.match(p.sample.notice.body, /You asked for: \u201cHow to email a teacher\.\u201d/);
    assert.match(p.sample.notice.body, /It\u2019s here: Social Intelligence\./);
    assert.match(p.sample.notice.open, /^\/jsh\//);
    assert.equal((await notices()).length, before, 'a preview writes no notice');
    assert.equal(((await root.collection('users').doc(asker.uid).get()).data().teaching.GAPAA1).gapBuiltAs, undefined, 'and marks nothing');

    const out = await call('messageTeachers', { ...req, dryRun: false });
    assert.deepEqual([out.inApp, out.emailed, out.email], [1, 0, 0]);
    const mine = (await notices()).filter((n) => n.sendId === out.sendId);
    assert.equal(mine.length, 1, 'exactly one notice');
    assert.equal(mine[0].toUid, asker.uid);
    assert.deepEqual([mine[0].kind, mine[0].moduleId, mine[0].moduleName, mine[0].subject], ['gap_built', 'social-intelligence', 'Social Intelligence', 'You asked. We built it.']);
    assert.match(mine[0].open, /^\/jsh\//);
    assert.equal((await notices()).length, before + 1, 'and none to anyone else');
    assert.ok(!(await notices()).some((n) => n.toUid === other.uid), 'the other teacher with the same words gets nothing from this call');
    assert.equal(sent.length, mails, 'no email in v1, even to an opted-in teacher');
    const t = (await root.collection('users').doc(asker.uid).get()).data().teaching;
    assert.deepEqual([t.GAPAA1.gapBuiltAs, t.GAPAA1.gapBuiltFor, t.GAPAA1.gap, t.GAPAA1.subject], ['social-intelligence', 'How to email a teacher.', 'How to email a teacher.', 'ELA']);
    assert.ok(t.GAPAA1.gapBuiltAt, 'with the time');
    assert.equal(t.GAPAA2.gapBuiltAs, undefined, 'her other class is untouched');
    assert.equal((await root.collection('users').doc(other.uid).get()).data().teaching.GAPBB1.gapBuiltAs, undefined);
    const row = (await audits('adminMessageTeachers')).find((r) => r.sendId === out.sendId);
    assert.ok(row && row.dryRun === false && row.template === 'gap_built' && row.moduleId === 'social-intelligence' && row.inApp === 1 && !('body' in row));
    assert.deepEqual(row.targetUids, [asker.uid]);
    assert.deepEqual(row.codes, ['GAPAA1']);
    assert.deepEqual(row.fieldsChanged, ['inApp', 'gapBuiltAs']);

    // Pressed twice: refused, no second notice.
    await assert.rejects(call('messageTeachers', { ...req, dryRun: false }), (e) => e.code === 'failed-precondition' && /already marked built/.test(e.message));
    assert.equal((await notices()).length, before + 1);
});

test('Mark built: teachers only, one teacher only, a real module only, an ask that is there, and never any typed text', async () => {
    const asker = await person('teacher', { name: 'Ms Second' });
    await root.collection('users').doc(asker.uid).update({ teaching: { GAPCC1: { gap: 'Test anxiety.' }, GAPCC2: { gap: 'Group work.' }, GAPCC3: { gap: '' } } });
    const ok = { to: { kind: 'teacher', uid: asker.uid }, template: { kind: 'gap_built', codes: ['GAPCC1'], moduleId: 'social-intelligence' }, dryRun: false };
    const before = (await notices()).length;
    const refused = (data, code) => assert.rejects(call('messageTeachers', data), (e) => e.code === code, JSON.stringify(data.template || data.to));
    await denied(call('messageTeachers', ok, { uid: 'x', token: { email: 'someone@example.org', email_verified: true } }));
    await refused({ ...ok, to: { kind: 'teacher', uid: STUDENT.uid } }, 'failed-precondition');
    await refused({ ...ok, to: { kind: 'all' } }, 'invalid-argument');
    await refused({ ...ok, to: { kind: 'class', code: 'GAPCC1' } }, 'invalid-argument');
    await refused({ ...ok, subject: 'Hi', body: 'typed words' }, 'invalid-argument');
    await refused({ ...ok, body: 'typed words' }, 'invalid-argument');
    await refused({ ...ok, template: { ...ok.template, kind: 'other' } }, 'invalid-argument');
    await refused({ ...ok, template: { ...ok.template, moduleId: 'no-such-module' } }, 'invalid-argument');
    await refused({ ...ok, template: { ...ok.template, moduleId: '../x' } }, 'invalid-argument');
    await refused({ ...ok, template: { ...ok.template, codes: [] } }, 'invalid-argument');
    await refused({ ...ok, template: { ...ok.template, codes: ['a.b'] } }, 'invalid-argument');
    await refused({ ...ok, template: { ...ok.template, codes: ['GAPCC3'] } }, 'failed-precondition');
    await refused({ ...ok, template: { ...ok.template, codes: ['NOCLASS'] } }, 'failed-precondition');
    await refused({ ...ok, template: { ...ok.template, codes: ['GAPCC1', 'GAPCC2'] } }, 'invalid-argument');
    assert.equal((await notices()).length, before, 'nothing was written by any refused call');
    assert.ok(!(await notices()).some((n) => n.toUid === STUDENT.uid));
    assert.ok((await audits('adminMessageTeachers')).some((r) => r.failed === 'not-a-teacher' && r.targetUids.includes(STUDENT.uid)));
    // A new wording after a build is a new ask: it can be marked built again.
    await call('messageTeachers', ok);
    await root.collection('users').doc(asker.uid).set({ teaching: { GAPCC1: { gap: 'Spotting AI-made photos.' } } }, { merge: true });
    const again = await call('messageTeachers', ok);
    assert.ok(again.sendId);
    assert.equal((await root.collection('users').doc(asker.uid).get()).data().teaching.GAPCC1.gapBuiltFor, 'Spotting AI-made photos.');
});
