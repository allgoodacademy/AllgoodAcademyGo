// Tests for the rescue note (RN1, AA-182; functions/rescue-notes.js): who gets one, when, once
// only, the skips, the off link, a redelivered run, and the approved words. A fixed clock, against
// the Firestore and Auth emulators; `send` is a fake that records what would have gone out.
//
// Run: npm run test:functions   (scripts/run-functions-tests.sh starts the emulators)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { createRescueNotes, weekdaysSince, STARTS_ON } = require('../rescue-notes');
const { rescueNoteEmail, rescueNoteNotice } = require('../email-templates');
const { createWeeklyReportOff, offLink, verifyOff } = require('../weekly-report');
const { createPostmarkSender, NotConfigured, Refused } = require('../postmark');

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    console.error('Run through scripts/run-functions-tests.sh (needs the Firestore and Auth emulators).');
    process.exit(1);
}
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore();
const auth = getAuth();
const DAY = 86400000;
const KEY = 'test-link-key';
const OFF = 'https://us-central1-allgood-academy.cloudfunctions.net/weeklyReportOff';
const quiet = { info() {}, warn() {}, error() {} };
const NOW = Date.parse('2027-01-13T12:30:00Z');   // a Wednesday, 7:30 AM in New York
let seq = 0;

/* Each test has its own app root, so one test's classes are never in another's run. */
function world() {
    const appId = `rescue-test-${Date.now().toString(36)}-${++seq}`;
    const root = db.collection('artifacts').doc(appId);
    const sent = [];
    const w = {
        appId, root, sent, fail: null, onSend: null,
        U: (uid) => root.collection('users').doc(uid),
        note: (code) => root.collection('rescue_notes').doc(code),
        notice: (code) => root.collection('teacher_notices').doc(`rescue_${code}`),
        async run(at = NOW, extra = {}, opts = {}) {
            const send = async (m) => { if (w.onSend) await w.onSend(m); if (w.fail) throw w.fail; sent.push(m); return {}; };
            return createRescueNotes({ db, auth, appId, send, offUrl: OFF, getLinkKey: () => KEY, FieldValue, now: () => at, log: quiet, ...extra }).run(opts);
        },
        async teacher(profile = {}, account = {}) {
            const uid = `rt${Date.now().toString(36)}${++seq}`;
            await auth.createUser({ uid, email: `${uid}@example.org`, password: 'uat-password-1', displayName: 'Maria Lopez', ...account });
            await w.U(uid).set({ role: 'teacher', displayName: 'Maria Lopez', email: `${uid}@example.org`, isGuest: false, ...profile });
            return uid;
        },
        async cls(uid, made = NOW - 7 * DAY, data = {}) {
            const code = `R${(++seq).toString(36).toUpperCase().padStart(5, '0')}`;
            await root.collection('classrooms').doc(code).set({ teacherUid: uid, teacherName: 'Maria Lopez', name: 'Period 3', createdAt: Timestamp.fromMillis(made), ...data });
            return code;
        },
        join: (code, uid) => root.collection('classroom_members').doc(`${code}_${uid}`).set({ classroomCode: code, uid, joinedAt: Timestamp.fromMillis(NOW) }),
        async nothing(why) {
            assert.equal(sent.length, 0, `${why}: no email`);
            assert.equal((await root.collection('teacher_notices').where('kind', '==', 'no_students').get()).size, 0, `${why}: no notice`);
            assert.equal((await root.collection('rescue_notes').get()).size, 0, `${why}: nothing claimed`);
        },
    };
    return w;
}

// ---- the approved words (William, 2026-12-23) --------------------------------------------------
const NOTICE_BODY = `Your class Period 3 is set up, and no one has joined yet. That's an easy fix whenever you're ready.

Your class code: KM7QPD

1. Put the code on your screen.
2. Students go to allgoodacademy.com/join and type it in. No account needed.

Use Google Classroom? Open a lesson and press Share to Google Classroom. Students tap your post, type a nickname, and land right in the lesson. No code to type.

Not sure what to start with? The Dig and Start It, Plan It, Finish It are both good first lessons.

If something got in your way, just reply. A real person reads it.`;
const plainText = (html) => html.replace(/<\/(p|td|tr|table)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

test('the words are the approved ones, in the email and in Comms', () => {
    const url = offLink(OFF, KEY, 'u1', 'help');
    const e = rescueNoteEmail({ firstName: 'Maria', className: 'Period 3', code: 'KM7QPD', offUrl: url });
    assert.equal(e.subject, 'Your class code is ready when you are');
    const words = "Hi Maria, Your class Period 3 is set up, and no one has joined yet. That's an easy fix whenever you're ready. Your class code: KM7QPD 1. Put the code on your screen. 2. Students go to allgoodacademy.com/join and type it in. No account needed. Show my code on screen Use Google Classroom? Open a lesson and press Share to Google Classroom. Students tap your post, type a nickname, and land right in the lesson. No code to type. Not sure what to start with? The Dig and Start It, Plan It, Finish It are both good first lessons. If something got in your way, just reply. A real person reads it. Allgood Academy";
    assert.ok(plainText(e.html).startsWith(words), plainText(e.html));
    assert.match(e.html, /<b>Period 3<\/b>/);
    assert.match(e.html, /<b>Your class code: KM7QPD<\/b>/);
    assert.match(e.html, /href="https:\/\/allgoodacademy\.com\/mission-control\/\?wall=KM7QPD&amp;via=email"/);
    assert.match(e.html, /<b>Use Google Classroom\?<\/b> <a href="https:\/\/allgoodacademy\.com\/mission-control\/\?wall=KM7QPD&amp;lesson=the-dig&amp;via=email"[^>]*>Open a lesson<\/a> and press <b>Share to Google Classroom<\/b>\./);
    assert.ok(!/google\.com/.test(e.html + e.text), 'never straight to Google');
    assert.match(e.html, /href="https:\/\/allgoodacademy\.com\/simulations\/the-dig\/"[^>]*>The Dig</);
    assert.match(e.html, /href="https:\/\/allgoodacademy\.com\/jsh\/skills-labs\/start-it-plan-it-finish-it\/"[^>]*>Start It, Plan It, Finish It</);
    assert.ok(e.text.includes(url) && e.html.includes('k=help'), 'the off link');
    assert.ok(!/<img|<style|<script/i.test(e.html));
    assert.match(rescueNoteEmail({ firstName: '', className: 'P', code: 'C', offUrl: url }).text, /^Hi there,\n/);
    const x = rescueNoteEmail({ firstName: '<b>', className: '<script>x</script>', code: 'C', offUrl: url }).html;
    assert.ok(!x.includes('<script>'), 'a class name is escaped');
    assert.deepEqual(rescueNoteNotice({ className: 'Period 3', code: 'KM7QPD' }), { subject: e.subject, body: NOTICE_BODY });
});

// ---- when --------------------------------------------------------------------------------------
test('weekdays, New York dates: the day it was made, Saturday and Sunday do not count', () => {
    const at = (s) => Date.parse(s);
    const run = (d) => at(`${d}T12:30:00Z`);
    assert.equal(weekdaysSince(at('2027-01-08T20:00:00Z'), run('2027-01-12')), 2, 'made Friday: Tuesday is the 2nd');
    assert.equal(weekdaysSince(at('2027-01-08T20:00:00Z'), run('2027-01-13')), 3, 'made Friday: Wednesday is the 3rd');
    assert.equal(weekdaysSince(at('2027-01-09T20:00:00Z'), run('2027-01-13')), 3, 'made Saturday: Wednesday');
    assert.equal(weekdaysSince(at('2027-01-11T14:00:00Z'), run('2027-01-13')), 2, 'made Monday: not yet on Wednesday');
    assert.equal(weekdaysSince(at('2027-01-11T14:00:00Z'), run('2027-01-14')), 3, 'made Monday: Thursday');
    assert.equal(weekdaysSince(at('2027-01-12T03:00:00Z'), run('2027-01-14')), 3, '10 PM Monday in New York is Monday, not Tuesday');
    assert.equal(weekdaysSince(at('2027-03-12T15:00:00Z'), at('2027-03-17T11:30:00Z')), 3, 'across the clock change');
});

test('before 2027-01-05 a run finds the class and sends and writes nothing; on the day it sends', async () => {
    assert.equal(STARTS_ON, '2027-01-05');
    const w = world(), uid = await w.teacher();
    const code = await w.cls(uid, Date.parse('2026-12-15T15:00:00Z'));
    for (const t of ['2026-12-23T12:30:00Z', '2027-01-05T04:59:00Z']) {
        const out = await w.run(Date.parse(t));
        assert.deepEqual([out.dryRun, out.wouldSend, out.sent], [true, 1, 0], t);
        await w.nothing(t);
        assert.equal((await w.U(uid).get()).data().rescueNoteAt, undefined);
    }
    const out = await w.run(Date.parse('2027-01-05T12:30:00Z'));
    assert.deepEqual([out.dryRun, out.sent], [false, 1]);
    assert.ok((await w.note(code).get()).data().sentAt);
});

test('a dry run after the start date sends and writes nothing, and its rows name nobody', async () => {
    const w = world(), uid = await w.teacher(), code = await w.cls(uid);
    const logged = [];
    const out = await w.run(NOW, { log: { ...quiet, info: (...a) => logged.push(a) } }, { dryRun: true });
    assert.deepEqual(out.rows, [{ weekdays: 5, result: 'wouldSend' }]);
    await w.nothing('dry run');
    const said = JSON.stringify([out, logged]);
    for (const s of [uid, code, 'Maria', 'Period 3', '@']) assert.ok(!said.includes(s), `never says ${s}`);
});

test('too new, too old, or with a student: nothing; 3 weekdays old and empty: one note, both places', async () => {
    const w = world();
    const young = await w.cls(await w.teacher(), Date.parse('2027-01-11T14:00:00Z'));
    await w.cls(await w.teacher(), NOW - 45 * DAY - 1000);
    const full = await w.cls(await w.teacher());
    await w.join(full, 'kid1');
    const uid = await w.teacher(), code = await w.cls(uid, Date.parse('2027-01-08T20:00:00Z'));
    await w.join(code, uid);   // she tried her own code: not a student
    const out = await w.run();
    assert.deepEqual([out.classes, out.sent, out.skipped], [3, 1, { tooNew: 1, hasStudents: 1 }], 'the old class is not even read');
    const [m] = w.sent;
    assert.equal(m.to, `${uid}@example.org`);
    assert.equal(m.fromName, 'Allgood Academy');
    assert.match(m.text, /^Hi Maria,/);
    assert.ok(m.text.includes(`Your class code: ${code}`));
    assert.match(m.headers['List-Unsubscribe'], /k=help/);
    const n = (await w.notice(code).get()).data();
    assert.deepEqual([n.toUid, n.kind, n.code, n.subject], [uid, 'no_students', code, m.subject]);
    assert.equal((await w.note(young).get()).exists, false);
    assert.ok((await w.U(uid).get()).data().rescueNoteAt);
});

test('a class whose student was removed (AA-187) had one, so no note; a refused remove does not count', async () => {
    const { createAdminUsers } = require('../admin-users');
    const w = world(), uid = await w.teacher(), code = await w.cls(uid);
    await w.root.collection('admin_audit').add({ action: 'teacherRemoveStudent', code, failed: 'not-the-teacher' });
    assert.equal((await w.run(NOW, {}, { dryRun: true })).wouldSend, 1);
    await w.join(code, 'kid');
    // The real remove, so a change to the row it writes fails here.
    const admin = createAdminUsers({ db, auth, appId: w.appId, FieldValue, log: quiet });
    await admin.teacherRemoveStudent({ auth: { uid, token: { email: `${uid}@example.org` } }, data: { code, uid: 'kid' } });
    assert.equal((await w.root.collection('classroom_members').where('classroomCode', '==', code).get()).size, 0);
    const out = await w.run();
    assert.deepEqual([out.sent, out.skipped], [0, { hasStudents: 1 }]);
    await w.nothing('removed');
});

// ---- once --------------------------------------------------------------------------------------
test('once per class, for good, and a redelivered or overlapping run sends nothing more', async () => {
    const w = world(), uid = await w.teacher(), code = await w.cls(uid);
    const both = await Promise.all([w.run(), w.run()]);
    assert.equal(both[0].sent + both[1].sent, 1, 'two runs at once: one note');
    assert.equal((await w.run()).sent, 0, 'the same run again');
    for (const later of [8, 15, 30]) assert.equal((await w.run(NOW + later * DAY)).sent, 0, `${later} days later`);
    assert.equal(w.sent.length, 1);
    assert.equal((await w.root.collection('teacher_notices').get()).size, 1);
    assert.ok((await w.note(code).get()).exists);
});

test('several empty classes: the newest only, then at most one note in 14 days', async () => {
    const w = world(), uid = await w.teacher();
    const older = await w.cls(uid, NOW - 12 * DAY), newest = await w.cls(uid, NOW - 6 * DAY);
    await w.cls(uid, NOW - DAY);   // newer still, but not three weekdays old
    const out = await w.run();
    assert.deepEqual([out.sent, out.skipped.olderClass, out.skipped.tooNew], [1, 1, 1]);
    assert.ok(w.sent[0].text.includes(newest));
    // Even with the first class deleted (its log with it), 14 days is 14 days.
    await w.note(newest).delete();
    await w.root.collection('classrooms').doc(newest).delete();
    await w.notice(newest).delete();
    const soon = await w.run(NOW + 13 * DAY);
    assert.deepEqual([soon.sent, soon.skipped.recentNote], [0, 1]);
    const then = await w.run(NOW + 14 * DAY);
    assert.equal(then.sent, 1);
    assert.ok(!w.sent[1].text.includes(older), 'about the newest eligible class by then');
});

// ---- skips ------------------------------------------------------------------------------------
test('never a test account, a student, a save-code or anonymous account, or a disabled one', async () => {
    const w = world();
    for (const [p, a] of [
        [{ isTest: true }], [{ displayName: 'UAT-TEST Rivera' }], [{ email: 'UAT-TEST-2027-01-13@example.com' }],
        [{}, { displayName: 'UAT-TEST Rivera' }], [{ role: 'student' }], [{ disabled: true }], [{}, { disabled: true }],
        [{ email: null }, { email: undefined, password: undefined }],
    ]) await w.cls(await w.teacher(p, a));
    await w.cls(await w.teacher({}, { email: `kid${Date.now()}@save.allgoodacademy.com` }));
    await w.cls('no-such-account'); await w.cls(null);
    const out = await w.run();
    assert.equal(out.classes, 11);
    assert.deepEqual(out.skipped, { test: 4, notATeacher: 5, noAddress: 2 });
    await w.nothing('not real teachers');
});

test('a Comms message in the last 7 days holds the note back; an older one does not', async () => {
    const w = world(), uid = await w.teacher(), code = await w.cls(uid);
    const msg = w.root.collection('teacher_notices').doc('m1');
    await msg.set({ toUid: uid, subject: 'Hello', body: 'x', sentAt: Timestamp.fromMillis(NOW - 6 * DAY) });
    assert.deepEqual((await w.run()).skipped, { recentMessage: 1 });
    await w.nothing('recent message');
    await msg.update({ sentAt: Timestamp.fromMillis(NOW - 7 * DAY) });
    assert.equal((await w.run()).sent, 1);
    assert.ok((await w.notice(code).get()).exists);
});

test('a student who joins, or a class that goes, while the check runs: no note', async () => {
    for (const [what, why] of [['join', 'studentJoined'], ['delete', 'classGone']]) {
        const w = world(), uid = await w.teacher(), code = await w.cls(uid);
        // Reading the account is the last thing before the claim: change the class there.
        const slowAuth = { getUser: async (id) => { if (what === 'join') await w.join(code, 'kid'); else await w.root.collection('classrooms').doc(code).delete(); return auth.getUser(id); } };
        const out = await w.run(NOW, { auth: slowAuth });
        assert.deepEqual([out.sent, out.skipped], [0, { [why]: 1 }]);
        await w.nothing(why);
        assert.equal((await w.U(uid).get()).data().rescueNoteAt, undefined);
    }
});

test('the off link turns off only these notes, and nothing is sent after it', async () => {
    const w = world(), uid = await w.teacher({ weeklyReport: true, productUpdates: { optedIn: true } });
    await w.cls(uid);
    const q = Object.fromEntries(new URL(offLink(OFF, KEY, uid, 'help')).searchParams);
    assert.equal(verifyOff(KEY, uid, q.s), false, 'it is not a weekly-report link');
    const off = createWeeklyReportOff({ db, appId: w.appId, getKey: () => KEY, log: quiet });
    const hit = async (method, body) => { const r = {}; r.status = (c) => { r.code = c; return r; }; r.set = () => r; r.send = (b) => { r.body = b; return r; }; await off({ method, query: q, body }, r); return r; };
    assert.equal((await hit('GET')).code, 200);
    assert.equal((await w.U(uid).get()).data().helpNotes, undefined, 'opening the link is not enough: a scanner opens it too');
    const p = await hit('POST', {});
    assert.match(p.body, /Class help notes are off\./);
    const u = (await w.U(uid).get()).data();
    assert.deepEqual([u.helpNotes, u.weeklyReport, u.productUpdates.optedIn], [false, true, true]);
    assert.deepEqual((await w.run()).skipped, { off: 1 });
    await w.nothing('off');
});

// ---- failures ---------------------------------------------------------------------------------
test('no link key, or no Postmark token: nothing is sent, and nothing is claimed', async () => {
    const w = world(), uid = await w.teacher();
    await w.cls(uid);
    assert.equal((await w.run(NOW, { getLinkKey: () => 'unset' })).sent, 0);
    await w.nothing('no key');
    w.fail = new NotConfigured('not set up');
    assert.deepEqual((await w.run()).skipped, { notConfigured: 1 });
    await w.nothing('no token');
    assert.equal((await w.U(uid).get()).data().rescueNoteAt, undefined);
});

test('refused by Postmark: the claim is given back and the next run sends. Not known: never a second email', async () => {
    const send = createPostmarkSender({ getToken: () => 't', fetchImpl: async () => ({ ok: false, status: 422, json: async () => ({ ErrorCode: 300 }), text: async () => '{}' }), log: quiet });
    await assert.rejects(send({ to: 'a@example.org', subject: 's', text: 't' }), (e) => e instanceof Refused);

    const w = world(), uid = await w.teacher(), code = await w.cls(uid);
    w.fail = new Refused('422');
    assert.equal((await w.run()).failed, 1);
    await w.nothing('refused');
    w.fail = null;
    assert.equal((await w.run()).sent, 1);

    const x = world(), code2 = await x.cls(await x.teacher());
    x.fail = new Error('socket hang up');
    assert.equal((await x.run()).sent, 1);
    assert.equal((await x.note(code2).get()).data().email, 'unknown');
    assert.ok((await x.notice(code2).get()).exists, 'Comms still has it');
    x.fail = null;
    assert.equal((await x.run(NOW + 20 * DAY)).sent, 0);
    assert.equal(x.sent.length, 0);
    assert.ok(code);
});
