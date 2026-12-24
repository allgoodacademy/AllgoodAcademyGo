// Tests for the website-message email (functions/espanol-idea-email.js), against the
// Firestore emulator. sendMail is a fake that records what would have gone out.
//
// Run: npm run test:functions   (scripts/run-functions-tests.sh starts the emulators)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { createEspanolIdeaHandler, buildEmail, validEmail } = require('../espanol-idea-email');

if (!process.env.FIRESTORE_EMULATOR_HOST) {
    console.error('Run through scripts/run-functions-tests.sh (needs the Firestore emulator).');
    process.exit(1);
}

const APP = 'allgood-espanol-test';
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore();
const quiet = { info() {}, warn() {}, error() {} };
const NOW = Date.parse('2026-12-02T15:00:00Z');
const TO = 'learning@allgoodacademy.com';
const FROM = 'Allgood Academy Español <learning@allgoodacademy.com>';

const msgs = () => db.collection('artifacts').doc(APP).collection('messages');
let seq = 0;
async function post(data) {
    const ref = msgs().doc(`m${++seq}`);
    await ref.set(data);
    return ref;
}
function setup({ cap, fail } = {}) {
    const sent = [];
    const handler = createEspanolIdeaHandler({
        db, appId: APP, to: TO, from: FROM, now: () => NOW, log: quiet, cap,
        sendMail: async (o) => { if (fail) throw new Error('smtp down'); sent.push(o); },
    });
    return { sent, run: async (ref) => handler(ref.id, (await ref.get()).data()) };
}
const idea = (extra) => ({
    source: 'For teachers', senderUid: 'anon1', message: "What's hard to teach: por vs. para\nLevel I teach: Spanish 3", ...extra,
});

test('emails a For teachers message to learning@ with the visitor as Reply-To', async () => {
    const { sent, run } = setup();
    const ref = await post(idea({ replyTo: 'maestra@school.org' }));
    assert.equal(await run(ref), 'sent');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, TO);
    assert.equal(sent[0].from, FROM);
    assert.equal(sent[0].subject, 'Website message (For teachers)');
    assert.equal(sent[0].replyTo, 'maestra@school.org');
    assert.match(sent[0].text, /por vs\. para/);
    assert.ok((await ref.get()).data().emailedAt);
});

test('ignores messages from every other portal (the dashboard, the lessons, the old Español hub box: AA-193)', async () => {
    const { sent, run } = setup();
    for (const source of ['Dashboard', 'Español hub', "Jodi's Schoolhouse: Social Intelligence", 'Unknown portal', 'toString', '__proto__']) {
        const ref = await post({ source, senderUid: 'x', message: 'hi' });
        assert.equal(await run(ref), 'ignored', source);
    }
    assert.equal(sent.length, 0);
});

test('emails a contact-form message from each adult page, with what they teach and the pilot flag', async () => {
    const { sent, run } = setup();
    for (const source of ['Home', 'About', 'Contact', 'For teachers']) {
        const ref = await post({ source, senderUid: 'anon2', message: 'Can my 7th graders try this?', teaches: '7th grade advisory', pilot: true, replyTo: 't@school.org' });
        assert.equal(await run(ref), 'sent', source);
    }
    assert.equal(sent.length, 4);
    assert.equal(sent[0].subject, 'Pilot: Website message (Home)');
    assert.equal(sent[3].subject, 'Pilot: Website message (For teachers)');
    assert.match(sent[1].text, /Teaches: 7th grade advisory/);
    assert.match(sent[1].text, /Would pilot this with their class: yes/);
    assert.match(sent[1].text, /filter: About/);
    assert.equal(sent[2].replyTo, 't@school.org');
});

test('a contact message without the optional fields has a plain subject and no extra lines', async () => {
    const mail = buildEmail({ source: 'About', message: 'Hello', teaches: 'Bcc: x\r\nevil' }, { to: TO, from: FROM });
    assert.equal(mail.subject, 'Website message (About)');
    assert.doesNotMatch(mail.text, /pilot/i);
    assert.doesNotMatch(mail.text, /\r|\nevil/);
    const bare = buildEmail({ source: 'Home', message: 'Hello' }, { to: TO, from: FROM });
    assert.doesNotMatch(bare.text, /Teaches:/);
});

test('a redelivered event does not send twice', async () => {
    const { sent, run } = setup();
    const ref = await post(idea());
    assert.equal(await run(ref), 'sent');
    assert.equal(await run(ref), 'done-already');
    assert.equal(sent.length, 1);
});

test('a bad or header-injecting reply address is dropped, not used', async () => {
    assert.equal(validEmail('a@b.co\r\nBcc: x@y.com'), null);
    assert.equal(validEmail('not an email'), null);
    assert.equal(validEmail(' ok@school.org '), 'ok@school.org');
    const mail = buildEmail({ message: 'x', replyTo: 'a@b.co\nBcc: evil@x.com' }, { to: TO, from: FROM });
    assert.equal(mail.replyTo, undefined);
    assert.match(mail.text, /No reply address given/);
});

test('long messages are capped', async () => {
    const mail = buildEmail({ message: 'x'.repeat(20000) }, { to: TO, from: FROM });
    assert.ok(mail.text.length < 4500);
});

test('past the daily cap the idea stays in Insider and is not emailed', async () => {
    const { sent, run } = setup({ cap: 2 });
    await db.collection('artifacts').doc(APP).collection('email_counters').doc('site_2026-12-02').set({ count: 2 });
    const ref = await post(idea());
    assert.equal(await run(ref), 'capped');
    assert.equal(sent.length, 0);
    assert.equal((await ref.get()).data().emailSkipped, 'daily-cap');
});

test('an SMTP failure releases the claim so a retry can send', async () => {
    await db.collection('artifacts').doc(APP).collection('email_counters').doc('site_2026-12-02').delete();
    const ref = await post(idea());
    await assert.rejects(setup({ fail: true }).run(ref), /smtp down/);
    const after = (await ref.get()).data();
    assert.equal(after.emailClaimedAt, null);
    assert.match(after.emailError, /smtp down/);
    const ok = setup();
    assert.equal(await ok.run(ref), 'sent');
    assert.equal(ok.sent.length, 1);
});

// ---- AA-126 SG1: spam is flagged, kept, and never emailed ----------------------------------
// The Dec 19 message's exact text isn't in the repo; this has its shape: random strings in the
// Español hub fields and a Gmail address with its local part dotted apart.
const DEC19 = {
    source: 'For teachers', senderUid: 'anonBot',
    message: "What's hard to teach: hWbqPZkLrTxvMnDsYf\nLevel I teach: (not given)\nA place I'd love a story set in: QzKmVtRpLwXnBgHs",
    replyTo: 'j.o.h.n.s.m.i.t.h7@gmail.com',
};
const TEACHER = "Hi, I teach Spanish 2 in Atlanta, can I use El Mundial with my class?";

test('the Dec 19 bot message is flagged spam + test, kept, and not emailed', async () => {
    await db.collection('artifacts').doc(APP).collection('email_counters').doc('site_2026-12-02').delete();
    const { sent, run } = setup();
    const ref = await post(DEC19);
    assert.equal(await run(ref), 'spam');
    assert.equal(sent.length, 0);
    const after = (await ref.get()).data();
    assert.equal(after.spam, true);
    assert.equal(after.isTest, true);
    assert.equal(after.emailSkipped, 'spam');
    assert.deepEqual(after.spamSignals, ['random-letters', 'dotted-gmail']);
    assert.equal(after.message, DEC19.message, 'kept as written, not deleted');
    // A redelivered event does nothing more.
    assert.equal(await run(ref), 'done-already');
    assert.equal(sent.length, 0);
});

test('a normal teacher message is not flagged and is emailed, from either form', async () => {
    const { sent, run } = setup();
    const hub = await post(idea({ message: `What's hard to teach: ${TEACHER}\nLevel I teach: Spanish 2\nA place I'd love a story set in: (not given)`, replyTo: 'maria.lopez@gmail.com' }));
    assert.equal(await run(hub), 'sent');
    const cf = await post({ source: 'For teachers', senderUid: 'anon2', message: `${TEACHER}\n\nWhat I teach: Spanish 2`, replyTo: 'teacher@school.org' });
    assert.equal(await run(cf), 'sent');
    assert.equal(sent.length, 2);
    for (const ref of [hub, cf]) { const d = (await ref.get()).data(); assert.equal(d.spam, undefined); assert.equal(d.isTest, undefined); }
});

test('the same link-only text sent more than 3 times in a day is spam; the first sends are not', async () => {
    const { sent, run } = setup();
    const spamText = 'https://cheap-pills.example.com/buy-now';
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await run(await post({ source: 'Home', senderUid: `anonL${i}`, message: spamText, timestamp: new Date(NOW - i * 60000) })));
    assert.deepEqual(results, ['sent', 'sent', 'sent', 'spam'], 'one signal (link-only) is not enough; repeated + link-only is');
    assert.equal(sent.length, 3);
});

test('a real teacher who repeats a question is not flagged on that alone', async () => {
    const { run } = setup();
    const results = [];
    for (let i = 0; i < 5; i++) results.push(await run(await post({ source: 'About', senderUid: 'anonR', message: 'Is El Viaje free for my Spanish 1 class?', replyTo: 'repeat@school.org', timestamp: new Date(NOW) })));
    assert.ok(results.every((r) => r === 'sent'));
});

test('a message written with spam: true is not emailed; a scoring error still emails', async () => {
    const { sent, run } = setup();
    const pre = await post(idea({ spam: true }));
    assert.equal(await run(pre), 'spam');
    assert.equal(sent.length, 0);
    const broken = createEspanolIdeaHandler({ db, appId: APP, to: TO, from: FROM, now: () => NOW, log: quiet, sendMail: async (o) => sent.push(o), score: async () => { throw new Error('index missing'); } });
    const ref = await post(idea({ message: "What's hard to teach: el subjuntivo" }));
    assert.equal(await broken(ref.id, (await ref.get()).data()), 'sent');
    assert.equal(sent.length, 1);
});
