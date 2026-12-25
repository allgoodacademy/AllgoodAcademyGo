// Tests for the teacher emails (AA-40): the welcome and class-code emails
// (functions/teacher-emails.js), the Friday class report and its one-click off link
// (functions/weekly-report.js), the approved copy (functions/email-templates.js) and the
// Postmark sender (functions/postmark.js). Against the Firestore and Auth emulators; `send`
// is a fake that records what would have gone out.
//
// Run: npm run test:functions   (scripts/run-functions-tests.sh starts the emulators)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { createTeacherEmails, firstNameOf } = require('../teacher-emails');
const { createWeeklyReport, createWeeklyReportOff, waitsForConfirm, CONFIRM_FROM, offLink, verifyOff } = require('../weekly-report');
const { welcomeEmail, classCodeEmail } = require('../email-templates');
const { createPostmarkSender, NotConfigured } = require('../postmark');

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    console.error('Run through scripts/run-functions-tests.sh (needs the Firestore and Auth emulators).');
    process.exit(1);
}
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore();
const auth = getAuth();
const APP = 'allgood-teacher-email-test';
const root = db.collection('artifacts').doc(APP);
const U = (uid) => root.collection('users').doc(uid);
const quiet = { info() {}, warn() {}, error() {} };
const DAY = 86400000;
const NOW = Date.parse('2026-12-04T20:00:00Z');   // a Friday, 3 PM in New York
let seq = 0;
const uniq = (p) => `${p}${Date.now().toString(36)}${++seq}`;

function mailer({ fail } = {}) {
    const sent = [];
    const send = async (m) => { if (fail) throw fail; sent.push(m); return { MessageID: `id${sent.length}` }; };
    return { sent, send };
}
const emails = (send, extra = {}) => createTeacherEmails({ db, auth, appId: APP, send, FieldValue, now: () => NOW, log: quiet, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), waitMs: 4000, pollMs: 50, ...extra });

async function account(kind, { email, name } = {}) {
    const uid = uniq(kind);
    if (kind === 'anon') await auth.createUser({ uid });
    else if (kind === 'google') {
        await auth.importUsers([{ uid, email, displayName: name, providerData: [{ uid: `g-${uid}`, providerId: 'google.com', email, displayName: name }] }]);
    } else await auth.createUser({ uid, email, password: 'uat-password-1', ...(name ? { displayName: name } : {}) });
    return uid;
}

/* The real sign-up, write by write, as /mission-control/ showSetup() does it, with each write
   handed to the trigger it would fire: consent, then the class (+ marker), then the role
   flip. The class trigger runs concurrently with the role flip, as it would in production. */
async function signUp(fns, uid, { className = 'Period 3', code = uniq('C').slice(-6).toUpperCase(), displayName = 'Maria Lopez' } = {}) {
    const write = async (data) => {
        const before = (await U(uid).get()).data() || null;
        await U(uid).set(data, { merge: true });
        return fns.onUserWritten(uid, before, (await U(uid).get()).data());
    };
    await write({ role: 'student', displayName, isGuest: false });
    await write({ teacherConsent: { acceptedAt: Timestamp.fromMillis(NOW - 5000), version: 'v1' } });
    await root.collection('classrooms').doc(code).set({ teacherUid: uid, teacherName: displayName, name: className, createdAt: Timestamp.fromMillis(NOW) });
    const classRun = fns.onClassroomCreated(code, (await root.collection('classrooms').doc(code).get()).data());
    const flip = await write({ role: 'teacher', classroomCode: code });
    return { code, flip, cls: await classRun };
}

// ---- the approved copy, word for word (founder, 2026-11-30) ------------------------------
const WELCOME_TEXT = `Hi Maria,

Thanks for signing up. You're two steps from playing with your class:
1. Open Mission Control (https://allgoodacademy.com/dashboard/) and create a class. You'll get a short class code.
2. Students go to allgoodacademy.com/join, type the code and a nickname. No student emails or passwords.

Good first picks for one class period:
· Digital Decisions: the class makes the call on a real situation online, like a private text screenshotted into the group chat, then sees how it plays out. (https://allgoodacademy.com/jsh/digital-decisions-lab/)
· A science simulation, like getting rain to the valley. (https://allgoodacademy.com/simulations/)
· A Spanish story, where the class votes on each choice in Spanish. (https://allgoodacademy.com/espanol/)

Facilitator guides and lesson plans are in your teacher dashboard, under Teacher guides. (https://allgoodacademy.com/dashboard/#guides)

Reply to this email with any question. It comes straight to me.

William Allgood
Founder, Allgood Academy

--
Allgood Academy · 301 McGill Park Ave NE, Atlanta, GA 30312
You're getting this because you created a teacher account.`;

const CODE_TEXT = `Hi Maria,

Your class Period 3 is ready. Here's the code to put on the board:

    KM7QPD

Students go to allgoodacademy.com/join and type it in, plus a nickname. That's it.

You'll see who joined and how far each student got in Mission Control (https://allgoodacademy.com/dashboard/). Facilitator guides and lesson plans are there too, under Teacher guides.

Reply to this email with any question. It comes straight to me.

William Allgood
Founder, Allgood Academy

--
Allgood Academy · 301 McGill Park Ave NE, Atlanta, GA 30312
You're getting this because you created a class on Allgood Academy.`;

const visible = (html) => html.replace(/<br>/g, '\n').replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ');

test('email 1 is the approved copy, word for word, in text and HTML, with its links', () => {
    const e = welcomeEmail({ firstName: 'Maria' });
    assert.equal(e.subject, 'Welcome to Allgood Academy');
    assert.equal(e.text, WELCOME_TEXT);
    const v = visible(e.html);
    for (const line of WELCOME_TEXT.split('\n').filter((l) => l && l !== '--')) {
        const words = line.replace(/ \(https?:[^)]+\)/g, '').replace(/^\d\. |^· /, '');
        assert.ok(v.includes(words), `HTML is missing: ${words}`);
    }
    for (const href of ['https://allgoodacademy.com/dashboard/', 'https://allgoodacademy.com/jsh/digital-decisions-lab/', 'https://allgoodacademy.com/simulations/', 'https://allgoodacademy.com/espanol/', 'https://allgoodacademy.com/dashboard/#guides']) {
        assert.ok(e.html.includes(`href="${href}"`), href);
    }
    assert.ok(!/<img|<style|<script/i.test(e.html), 'plain HTML: no images, no style block, no script');
    assert.equal(welcomeEmail({ firstName: '' }).text.split('\n')[0], 'Hi there,');
});

test('email 2 is the approved copy, word for word, with the code large and letter-spaced', () => {
    const e = classCodeEmail({ firstName: 'Maria', code: 'km7qpd', className: 'Period 3' });
    assert.equal(e.subject, 'Your Allgood Academy class code: KM7QPD');
    assert.equal(e.text, CODE_TEXT);
    const v = visible(e.html);
    for (const line of CODE_TEXT.split('\n').map((l) => l.trim()).filter((l) => l && l !== '--')) {
        assert.ok(v.includes(line.replace(/ \(https?:[^)]+\)/g, '')), `HTML is missing: ${line}`);
    }
    assert.match(e.html, /font-size:26px;[^"]*letter-spacing:6px;[^"]*">KM7QPD</);
    assert.ok(e.html.includes('href="https://allgoodacademy.com/dashboard/"'));
    assert.ok(!/<img|<style|<script/i.test(e.html));
});

test('firstName: the first name when we have one, otherwise "there"', () => {
    assert.equal(firstNameOf({ displayName: 'Maria Lopez' }), 'Maria');
    assert.equal(firstNameOf({ displayName: 'Ms. Rivera' }), 'Ms. Rivera');
    assert.equal(firstNameOf({ displayName: 'jlopez42', email: 'jlopez42@school.org' }), 'there', 'the email local part is not a name');
    assert.equal(firstNameOf({ displayName: 'Teacher 7' }), 'Teacher');
    assert.equal(firstNameOf({ displayName: '' }, { displayName: 'Ana Gómez' }), 'Ana');
    assert.equal(firstNameOf({ displayName: '<b>x</b>' }), 'there');
    assert.equal(firstNameOf({}), 'there');
});

// ---- emails 1 and 2 at sign-up ----------------------------------------------------------
test('a new teacher who completes sign-up gets exactly one welcome, then one class-code email with the right code', async () => {
    const { sent, send } = mailer();
    const fns = emails(send);
    const uid = await account('password', { email: 'maria.lopez@school.org', name: 'Maria Lopez' });
    const { code, flip, cls } = await signUp(fns, uid);
    assert.equal(flip, 'sent');
    assert.equal(cls, 'sent');
    assert.deepEqual(sent.map((m) => m.subject), ['Welcome to Allgood Academy', `Your Allgood Academy class code: ${code}`]);
    assert.ok(sent.every((m) => m.to === 'maria.lopez@school.org'));
    assert.match(sent[0].text, /^Hi Maria,/);
    assert.match(sent[1].text, new RegExp(`Your class Period 3 is ready[\\s\\S]*    ${code}\\n`));
    const me = (await U(uid).get()).data();
    assert.ok(me.welcomeSentAt && me.classCodeEmailSentAt);

    // Every event delivered again, and every later profile write: nothing more.
    assert.equal(await fns.onUserWritten(uid, { ...me, role: 'student' }, me), 'sent-already');
    assert.equal(await fns.onUserWritten(uid, me, { ...me, lastLogin: 1 }), 'already-teacher');
    assert.equal(await fns.onClassroomCreated(code, (await root.collection('classrooms').doc(code).get()).data()), 'sent-already');
    assert.equal(sent.length, 2);
});

test('a second class sends nothing', async () => {
    const { sent, send } = mailer();
    const fns = emails(send);
    const uid = await account('google', { email: 'pat.k@school.org', name: 'Pat Kim' });
    await signUp(fns, uid);
    assert.equal(sent.length, 2);
    await root.collection('classrooms').doc('SECOND1').set({ teacherUid: uid, name: 'Period 5', createdAt: Timestamp.fromMillis(NOW + 1000) });
    assert.equal(await fns.onClassroomCreated('SECOND1', { teacherUid: uid, name: 'Period 5' }), 'not-first');
    assert.equal(sent.length, 2);
});

test('DL1: after the only class is deleted, the next one sends its own code once, and the deleted one sends nothing', async () => {
    const { sent, send } = mailer();
    const fns = emails(send);
    const uid = await account('google', { email: 'again@school.org', name: 'Ana Ruiz' });
    const { code } = await signUp(fns, uid);
    await root.collection('teacher_free_class').doc(uid).set({ firstClassCode: code });
    const { createAdminUsers } = require('../admin-users');
    const admin = createAdminUsers({ db, auth, appId: APP, FieldValue, Timestamp, log: quiet, from: 'x', sendMail: async () => {} });
    await admin.teacherDeleteClass({ auth: { uid, token: { email: 'again@school.org', firebase: { sign_in_provider: 'google.com' } } }, data: { code, dryRun: false, confirm: code } });
    assert.equal(await fns.onClassroomCreated(code, { teacherUid: uid, name: 'Period 3' }), 'gone', 'a late event for the deleted class');
    const NEW = uniq('N').slice(-6).toUpperCase();
    await root.collection('classrooms').doc(NEW).set({ teacherUid: uid, name: 'Period 4', createdAt: Timestamp.fromMillis(NOW) });
    assert.equal(await fns.onClassroomCreated(NEW, { teacherUid: uid, name: 'Period 4' }), 'sent');
    assert.equal(await fns.onClassroomCreated(NEW, { teacherUid: uid, name: 'Period 4' }), 'sent-already');
    assert.deepEqual(sent.map((m) => m.subject), ['Welcome to Allgood Academy', `Your Allgood Academy class code: ${code}`, `Your Allgood Academy class code: ${NEW}`]);
});

test('accounts and classes from before deploy get nothing', async () => {
    const { sent, send } = mailer();
    const fns = emails(send);
    // A teacher who was already a teacher: any write is not the transition.
    const old = await account('password', { email: 'old.teacher@school.org', name: 'Old Teacher' });
    const was = { role: 'teacher', classroomCode: 'OLDCLS', teacherConsent: { acceptedAt: Timestamp.fromMillis(NOW - 200 * DAY), version: 'v1' } };
    await U(old).set(was);
    await root.collection('classrooms').doc('OLDCLS').set({ teacherUid: old, name: 'Old', createdAt: Timestamp.fromMillis(NOW - 200 * DAY) });
    assert.equal(await fns.onUserWritten(old, was, { ...was, lastLogin: 1 }), 'already-teacher');
    // ...whose only class was deleted, and who makes a new one: no welcome stamp, no email 2.
    await root.collection('classrooms').doc('OLDCLS').delete();
    await root.collection('classrooms').doc('NEWOLD').set({ teacherUid: old, name: 'New', createdAt: Timestamp.fromMillis(NOW) });
    assert.equal(await fns.onClassroomCreated('NEWOLD', { teacherUid: old, name: 'New' }), 'no-welcome');
    // Accepted the terms long ago, never made a class, makes one now: not a new account.
    const lapsed = await account('password', { email: 'lapsed@school.org' });
    const before = { role: 'student', teacherConsent: { acceptedAt: Timestamp.fromMillis(NOW - 40 * DAY), version: 'v1' } };
    await U(lapsed).set({ ...before, role: 'teacher', classroomCode: 'LAPSED' });
    assert.equal(await fns.onUserWritten(lapsed, before, { ...before, role: 'teacher', classroomCode: 'LAPSED' }), 'old-consent');
    assert.equal(sent.length, 0);
});

test('no email ever goes to a student, a save-code account, an anonymous account or one with no email', async () => {
    const { sent, send } = mailer();
    const fns = emails(send);
    // A student (role stays student): every write exits at once.
    const kid = await account('anon');
    assert.equal(await fns.onUserWritten(kid, null, { role: 'student', displayName: 'Arctic Fox' }), 'not-teacher');
    // Even with a forged role and consent on the profile, the sign-in account decides.
    const forge = (extra) => ({ role: 'teacher', teacherConsent: { acceptedAt: Timestamp.fromMillis(NOW), version: 'v1' }, ...extra });
    for (const [uid, why] of [
        [await account('anon'), 'skip:anonymous account'],
        [await account('password', { email: 'swift-otter-42@save.allgoodacademy.com' }), 'skip:student save code'],
        ['no-such-account', 'skip:no sign-in account'],
    ]) {
        await U(uid).set(forge());
        assert.equal(await fns.onUserWritten(uid, { role: 'student' }, forge()), why);
        await U(uid).set({ welcomeSentAt: new Date(NOW) }, { merge: true });
        await root.collection('classrooms').doc(`K${uid.slice(-5)}`).set({ teacherUid: uid, name: 'x' });
        assert.equal(await fns.onClassroomCreated(`K${uid.slice(-5)}`, { teacherUid: uid, name: 'x' }), why);
    }
    // A Google account with no address (possible with some providers).
    const noMail = uniq('nomail');
    await auth.importUsers([{ uid: noMail, providerData: [{ uid: `g-${noMail}`, providerId: 'google.com' }] }]);
    await U(noMail).set(forge());
    assert.equal(await fns.onUserWritten(noMail, { role: 'student' }, forge()), 'skip:no email');
    assert.equal(sent.length, 0);
});

test('a failed send clears its claim, so the email is not marked sent; an unset token sends nothing', async () => {
    const down = mailer({ fail: new Error('postmark down') });
    const uid = await account('password', { email: 'retry@school.org', name: 'Ray Tree' });
    const r = await signUp(emails(down.send), uid);
    assert.equal(r.flip, 'failed');
    assert.equal(r.cls, 'no-welcome');
    const me = (await U(uid).get()).data();
    assert.equal(me.welcomeSentAt, undefined);
    assert.equal(me.classCodeEmailSentAt, undefined);

    const unset = createPostmarkSender({ getToken: () => 'unset', fetchImpl: async () => { throw new Error('must not be called'); } });
    await assert.rejects(unset({ to: 'a@b.org', subject: 's', html: 'h', text: 't' }), NotConfigured);
});

test('the Postmark request: From and Reply-To learning@, transactional stream, no tracking, headers passed through', async () => {
    const calls = [];
    const send = createPostmarkSender({
        getToken: () => 'POSTMARK_API_TEST', log: quiet,
        fetchImpl: async (url, opts) => { calls.push({ url, opts }); return { ok: true, status: 200, json: async () => ({ ErrorCode: 0, MessageID: 'abc' }) }; },
    });
    await send({ to: 'maria@school.org', fromName: 'William Allgood', subject: 'Welcome to Allgood Academy', html: '<p>h</p>', text: 't', headers: { 'List-Unsubscribe': '<https://x/y>' } });
    assert.equal(calls[0].url, 'https://api.postmarkapp.com/email');
    assert.equal(calls[0].opts.headers['X-Postmark-Server-Token'], 'POSTMARK_API_TEST');
    const body = JSON.parse(calls[0].opts.body);
    assert.equal(body.From, '"William Allgood" <learning@allgoodacademy.com>');
    assert.equal(body.ReplyTo, 'learning@allgoodacademy.com');
    assert.equal(body.MessageStream, 'outbound');
    assert.equal(body.TrackOpens, false);
    assert.equal(body.TrackLinks, 'None');
    assert.deepEqual(body.Headers, [{ Name: 'List-Unsubscribe', Value: '<https://x/y>' }]);
    const refuse = createPostmarkSender({ getToken: () => 'tok', log: quiet, fetchImpl: async () => ({ ok: false, status: 422, json: async () => ({ ErrorCode: 300, Message: 'Invalid email' }) }) });
    await assert.rejects(refuse({ to: 'x', subject: 's', html: 'h', text: 't' }), /Postmark refused the email: HTTP 422/);
});

// ---- the Friday report ------------------------------------------------------------------
const KEY = 'test-link-key';
const OFF = 'https://us-central1-allgood-academy.cloudfunctions.net/weeklyReportOff';
const loadShared = async () => {
    const [mc, md, plan] = await Promise.all([import('../shared/mc-derive.mjs'), import('../shared/module-data.mjs'), import('../shared/plan-config.mjs')]);
    return { mc: { ...mc, MODULE_DATA: md.MODULE_DATA }, registry: require('../shared/modules-registry.json').modules, FREE_STUDENT_LIMIT: plan.FREE_STUDENT_LIMIT };
};
const report = (send, extra = {}) => createWeeklyReport({ db, auth, appId: APP, send, loadShared, offUrl: OFF, getLinkKey: () => KEY, now: () => NOW, log: quiet, ...extra });

/* A teacher with one class of `n` students who have not played yet; play() then records a
   water-cycle session (step 3) and one prediction at step 2 that did not match. */
async function classWith({ n, daysAgo = 1, name = 'Period 2', email, pro = false }) {
    const uid = await account('password', { email: email || `${uniq('t')}@school.org`, name: 'Sam Ortiz' });
    await auth.updateUser(uid, { emailVerified: true });
    const code = uniq('W').slice(-6).toUpperCase();
    await U(uid).set({ role: 'teacher', classroomCode: code, displayName: 'Sam Ortiz', teacherConsent: { version: 'v1', acceptedAt: Timestamp.fromMillis(NOW - 30 * DAY) } });
    await root.collection('classrooms').doc(code).set({ teacherUid: uid, teacherName: 'Sam Ortiz', name, assignedSims: ['water-cycle'], createdAt: Timestamp.fromMillis(NOW - 30 * DAY) });
    if (pro) await root.collection('teacher_plans').doc(uid).set({ plan: 'pro', proUntil: Timestamp.fromMillis(NOW + 300 * DAY) });
    const at = Timestamp.fromMillis(NOW - daysAgo * DAY);
    const batch = db.batch();
    for (let i = 0; i < n; i++) {
        const s = `${code}_s${i}`;
        batch.set(U(s), { role: 'student', classroomCode: code, displayName: `Nick ${i}` });
        batch.set(root.collection('classroom_members').doc(`${code}_${s}`), { uid: s, classroomCode: code, joinedAt: Timestamp.fromMillis(NOW - 20 * DAY + i * 1000) });
    }
    await batch.commit();
    return { uid, code, at };
}
async function play(code, i, at, { step = 3 } = {}) {
    const s = `${code}_s${i}`;
    await root.collection('sessions').doc(`${s}_wc`).set({ uid: s, sessionId: `${s}_wc`, module: 'watercycle', stream: 'water-cycle', maxStep: step, activeMs: 600000, startedAt: at, lastSeenAt: at });
    await root.collection('events').doc(`${s}_e`).set({ uid: s, module: 'watercycle', stream: 'water-cycle', event: 'wc_reveal', meta: { step: 2, matched: false }, ts: at });
}

test('a teacher whose class played this week gets one Friday report: counts, what they played, the worth-five-minutes line, the off link', async () => {
    const { sent, send } = mailer();
    const t = await classWith({ n: 3, email: 'sam@school.org' });
    for (const i of [0, 1]) await play(t.code, i, t.at);
    const out = await report(send).run({ only: [t.uid] });
    assert.equal(out.sent, 1);
    assert.equal(sent.length, 1);
    const m = sent[0];
    assert.equal(m.to, 'sam@school.org');
    assert.equal(m.subject, "Your class's week: Period 2");
    assert.match(m.text, /^Hi Sam,/);
    assert.match(m.text, new RegExp(`Period 2 \\(code ${t.code}\\)\\n2 of 3 students played this week\\.`));
    assert.match(m.text, /· Where rain comes from \(simulation\): 2 students this week\. 0 of 3 finished, 2 part-way\./);
    // Quiet / Struggling (AA-81): the roster's counts. Nick 2 never started; one missed
    // prediction each is too few tries to say anyone is struggling.
    assert.match(m.text, /\n2 of 3 students played this week\.\nQuiet: 1 student \(no work in 4 days or more\)\. Needs support: 0 students \(fewer than half right on the first try\)\.\n/);
    assert.ok(m.html.includes('Quiet: 1 student (no work in 4 days or more). Needs support: 0 students'));
    assert.match(m.text, /Worth five minutes Monday: Only 0% predicted Step 2 before the model showed it\./);
    assert.match(m.text, /See it in Mission Control: https:\/\/allgoodacademy\.com\/dashboard\/#class/);
    assert.match(m.text, /You get this because you have a class on Allgood Academy\.\nTurn off weekly reports: https:\/\/us-central1-allgood-academy\.cloudfunctions\.net\/weeklyReportOff\?u=/);
    assert.ok(!/Nick \d/.test(m.text + m.html), 'no student nickname, let alone anything else about a student');
    assert.ok(!/Pro/.test(m.text), 'nothing about Pro under the cap');
    assert.equal(m.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
    assert.equal(m.headers['List-Unsubscribe'], `<${offLink(OFF, KEY, t.uid)}>`);
    assert.ok(m.html.includes('Turn off weekly reports.</a>') && m.html.includes('See it in Mission Control</a>'));

    // The same Friday again (a retried run): nothing more.
    assert.equal((await report(send).run({ only: [t.uid] })).sent, 0);
    assert.equal(sent.length, 1);
});

test('a teacher whose class did not play this week gets nothing (no empty reports)', async () => {
    const { sent, send } = mailer();
    const quietClass = await classWith({ n: 4 });
    const lastWeek = await classWith({ n: 4 });
    await play(lastWeek.code, 0, Timestamp.fromMillis(NOW - 10 * DAY));
    const out = await report(send).run({ only: [quietClass.uid, lastWeek.uid] });
    assert.equal(out.quiet, 2);
    assert.equal(sent.length, 0);
});

test('DL1: a teacher with no class gets no Friday report', async () => {
    const { sent, send } = mailer();
    const uid = await account('google', { email: 'noclass@school.org', name: 'No Class' });
    await U(uid).set({ role: 'teacher', displayName: 'No Class' });
    const out = await report(send).run({ only: [uid] });
    assert.deepEqual([out.sent, out.quiet, out.failed, sent.length], [0, 1, 0, 0]);
});

test('free plan over the 30-student view: one honest line about the students past it, nothing else', async () => {
    const { sent, send } = mailer();
    const t = await classWith({ n: 34 });
    for (const i of [0, 31, 32, 33]) await play(t.code, i, t.at);
    await report(send).run({ only: [t.uid] });
    assert.equal(sent.length, 1);
    assert.match(sent[0].text, /1 of 30 students played this week\./);
    assert.match(sent[0].text, /\n3 more students played this week; see everyone with Pro\.\n/);
    assert.equal((sent[0].text.match(/Pro/g) || []).length, 1, 'exactly one mention of Pro');
    // A Pro teacher with the same class sees everyone and no Pro line.
    const p = await classWith({ n: 34, pro: true });
    for (const i of [0, 31, 32, 33]) await play(p.code, i, p.at);
    const { sent: s2, send: send2 } = mailer();
    await report(send2).run({ only: [p.uid] });
    assert.match(s2[0].text, /4 of 34 students played this week\./);
    assert.ok(!/Pro/.test(s2[0].text));
});

test('the off link works without signing in, the next Friday sends nothing, and Mission Control reads the same field', async () => {
    const t = await classWith({ n: 2 });
    await play(t.code, 0, t.at);
    const off = createWeeklyReportOff({ db, appId: APP, getKey: () => KEY, log: quiet });
    const res = () => { const r = { code: 0, body: '', headers: {} }; r.status = (c) => { r.code = c; return r; }; r.set = (k, v) => { r.headers[k] = v; return r; }; r.send = (b) => { r.body = b; return r; }; return r; };
    const url = new URL(offLink(OFF, KEY, t.uid));
    const q = Object.fromEntries(url.searchParams);

    // A link scanner (GET) turns nothing off; the page submits itself as a POST.
    const g = res();
    await off({ method: 'GET', query: q }, g);
    assert.equal(g.code, 200);
    assert.match(g.body, /<form id="f" method="post">/);
    assert.notEqual((await U(t.uid).get()).data().weeklyReport, false);

    // A forged or altered link changes nothing.
    for (const bad of [{ u: t.uid, s: 'x'.repeat(32) }, { u: `${t.uid}x`, s: q.s }, { u: t.uid }]) {
        const b = res();
        await off({ method: 'POST', query: {}, body: bad }, b);
        assert.equal(b.code, 400);
    }
    assert.equal(verifyOff('unset', t.uid, q.s), false, 'with no key configured, no link verifies');

    // The POST: the page's own form, or a mail client's List-Unsubscribe-Post one-click.
    const p = res();
    await off({ method: 'POST', query: q, body: { 'List-Unsubscribe': 'One-Click' } }, p);
    assert.equal(p.code, 200);
    assert.match(p.body, /Weekly reports are off\./);
    assert.equal((await U(t.uid).get()).data().weeklyReport, false, 'the same field the Mission Control toggle reads (me.weeklyReport !== false)');

    const { sent, send } = mailer();
    const out = await report(send).run({ only: [t.uid] });
    assert.equal(out.off, 1);
    assert.equal(sent.length, 0);

    // Turned back on in Mission Control: reports resume.
    await U(t.uid).set({ weeklyReport: true }, { merge: true });
    await report(send, { now: () => NOW + 7 * DAY }).run({ only: [t.uid] });
    assert.equal(sent.length, 0, 'nobody played in the week after');
});

test('AA-213: a new email account gets the Friday report only once its email is confirmed; a teacher from before keeps getting it', async () => {
    const { sent, send } = mailer();
    const from = Date.now() - 60 * 60 * 1000;   // "new" starts an hour ago, so an account made now is new
    const t = await classWith({ n: 2 });
    await play(t.code, 0, t.at);
    await auth.updateUser(t.uid, { emailVerified: false });
    let out = await report(send, { confirmFrom: from }).run({ only: [t.uid] });
    assert.deepEqual([out.sent, out.unconfirmed, sent.length], [0, 1, 0]);
    // The same account, from before: "new" starts tomorrow. Unconfirmed, and still sent.
    out = await report(send, { confirmFrom: Date.now() + DAY }).run({ only: [t.uid] });
    assert.deepEqual([out.sent, out.unconfirmed, sent.length], [1, 0, 1]);
    // New and now confirmed: sent.
    const u = await classWith({ n: 2 });
    await play(u.code, 0, u.at);
    out = await report(send, { confirmFrom: from }).run({ only: [u.uid] });
    assert.deepEqual([out.sent, out.unconfirmed, sent.length], [1, 0, 2]);
});

test('AA-213: which accounts wait: any one new date is enough, and never Google or a confirmed address', () => {
    const pw = (o = {}) => ({ emailVerified: false, providerData: [{ providerId: 'password' }], metadata: { creationTime: 'Tue, 01 Dec 2026 00:00:00 GMT' }, ...o });
    const at = (ms) => ({ teacherConsent: { version: 'v1', acceptedAt: Timestamp.fromMillis(ms) } });
    const before = CONFIRM_FROM - DAY, after = CONFIRM_FROM + DAY;
    assert.equal(waitsForConfirm(pw(), at(before)), false, 'a teacher from before');
    assert.equal(waitsForConfirm(pw(), {}), false, 'a legacy teacher with no consent on file');
    assert.equal(waitsForConfirm(pw(), at(after)), true, 'linked onto an old anonymous session');
    assert.equal(waitsForConfirm(pw(), { ...at(before), welcomeSentAt: Timestamp.fromMillis(after) }), true, 'a consent date that was made up');
    assert.equal(waitsForConfirm(pw({ metadata: { creationTime: new Date(after).toUTCString() } }), at(before)), true);
    assert.equal(waitsForConfirm(pw({ emailVerified: true }), at(after)), false);
    assert.equal(waitsForConfirm(pw({ providerData: [{ providerId: 'password' }, { providerId: 'google.com' }] }), at(after)), false);
});

test('the Friday report never goes to a student, a save-code account or an anonymous account, and needs the link key', async () => {
    const { sent, send } = mailer();
    // Profiles that claim role teacher but whose sign-in is a save code / anonymous.
    const save = await classWith({ n: 2, email: 'bright-owl-17@save.allgoodacademy.com' });
    await play(save.code, 0, save.at);
    const anon = await account('anon');
    await U(anon).set({ role: 'teacher', classroomCode: save.code });
    const out = await report(send).run({ only: [save.uid, anon, `${save.code}_s0`] });
    assert.equal(out.skipped, 2);
    assert.equal(sent.length, 0);
    const t = await classWith({ n: 2 });
    await play(t.code, 0, t.at);
    assert.equal((await report(send, { getLinkKey: () => 'unset' }).run({ only: [t.uid] })).skipped, 1);
    assert.equal(sent.length, 0);
});
