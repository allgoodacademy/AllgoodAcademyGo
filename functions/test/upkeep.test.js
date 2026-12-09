// Tests for the scheduled upkeep jobs (functions/upkeep.js), against the emulators.
// Run: npm run test:functions
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { createAdminUsers, ADMIN_EMAILS } = require('../admin-users');
const { createUpkeep, WINDOW_DAYS } = require('../upkeep');
const { createRetention } = require('../retention');

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) { console.error('Run through scripts/run-functions-tests.sh.'); process.exit(1); }
const APP = 'allgood-upkeep-test';
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore(), auth = getAuth();
const root = db.collection('artifacts').doc(APP);
const quiet = { info() {}, warn() {}, error() {} };
const DAY = 86400000, NOW = Date.now() + 800 * DAY;   // "now" is 800 days ahead, so accounts made today are old
const ts = (ms) => Timestamp.fromMillis(ms);
const sent = [];
const adminFns = createAdminUsers({ db, auth, appId: APP, FieldValue, Timestamp, log: quiet, sendMail: async () => {} });
const retention = createRetention({ db, auth, appId: APP, FieldValue, purgeUser: adminFns.purgeUser, adminEmails: ADMIN_EMAILS, now: () => NOW, log: quiet });
const upkeep = createUpkeep({ db, appId: APP, Timestamp, retention, to: 'learning@allgoodacademy.com', from: 'Allgood Academy <learning@allgoodacademy.com>', sendMail: async (o) => { sent.push(o); }, now: () => NOW, log: quiet });
const stamp = Date.now();

test('prune: a dry run counts and deletes nothing; a live run deletes only what is past 2 years', async () => {
    const old = NOW - 731 * DAY, fresh = NOW - 100 * DAY;
    await root.collection('events').doc('old').set({ uid: 'a', ts: ts(old) });
    await root.collection('events').doc('new').set({ uid: 'a', ts: ts(fresh) });
    await root.collection('sessions').doc('old').set({ uid: 'a', lastSeenAt: ts(old) });
    await root.collection('sessions').doc('new').set({ uid: 'a', lastSeenAt: ts(fresh) });
    await root.collection('course_feedback').doc('old').set({ uid: 'a', timestamp: ts(old) });
    await root.collection('pageviews_daily').doc('old').set({ day: new Date(old).toISOString().slice(0, 10), count: 3 });
    await root.collection('pageviews_daily').doc('new').set({ day: new Date(fresh).toISOString().slice(0, 10), count: 3 });
    await root.collection('article_daily').doc('old').set({ day: new Date(old).toISOString().slice(0, 10), slug: 'x', reads: 1 });
    await root.collection('article_daily').doc('new').set({ day: new Date(fresh).toISOString().slice(0, 10), slug: 'x', reads: 1 });
    const dry = await upkeep.prune({ dryRun: true });
    assert.equal(dry.past, 5); assert.equal(dry.deleted, 0);
    assert.ok((await root.collection('events').doc('old').get()).exists, 'a dry run deletes nothing');
    const live = await upkeep.prune({ dryRun: false });
    assert.equal(live.deleted, 5);
    for (const [c, id, there] of [['events', 'old', false], ['events', 'new', true], ['sessions', 'old', false], ['sessions', 'new', true], ['course_feedback', 'old', false], ['pageviews_daily', 'old', false], ['pageviews_daily', 'new', true], ['article_daily', 'old', false], ['article_daily', 'new', true]]) {
        assert.equal((await root.collection(c).doc(id).get()).exists, there, `${c}/${id}`);
    }
    await assert.rejects(upkeep.prune({ dryRun: true, days: WINDOW_DAYS - 1 }), /cannot be shorter/);
});

test('guests: students with no learning action in 2 years go; teachers, test accounts and recently active students stay', async () => {
    // Since AA-86 guests() is retention.js's sweep: judged by the last LEARNING ACTION, never lastLogin.
    const mk = async (name, profile) => { const u = await auth.createUser({ email: `${name}-${stamp}@example.org` }); await root.collection('users').doc(u.uid).set(profile); return u.uid; };
    const student = await mk('idle-student', { role: 'student', isGuest: true });
    await root.collection('users').doc(student).collection('module_progress').doc('x').set({ a: 1 });
    await root.collection('sessions').doc(`s_${student}`).set({ uid: student, lastSeenAt: ts(NOW - 760 * DAY) });
    const teacher = await mk('idle-teacher', { role: 'teacher' });
    const tester = await mk('idle-test', { role: 'student', isTest: true });
    // Signed in 5 days ago, but did a learning action 10 days ago: kept by the action.
    const active = await mk('active-student', { role: 'student', lastLogin: ts(NOW - 5 * DAY) });
    await root.collection('sessions').doc(`s_${active}`).set({ uid: active, lastSeenAt: ts(NOW - 10 * DAY) });
    const dry = await upkeep.guests({ dryRun: true });
    assert.ok(dry.accounts >= 1 && dry.keptTeachers >= 1 && dry.keptTest >= 1);
    assert.ok(await auth.getUser(student), 'a dry run deletes nothing');
    const live = await upkeep.guests({ dryRun: false });
    assert.ok(live.accounts >= 1 && live.documents >= 3);
    await assert.rejects(auth.getUser(student), (e) => e.code === 'auth/user-not-found');
    assert.equal((await root.collection('users').doc(student).get()).exists, false);
    assert.equal((await root.collection('sessions').doc(`s_${student}`).get()).exists, false);
    for (const uid of [teacher, tester, active]) { assert.ok(await auth.getUser(uid)); assert.ok((await root.collection('users').doc(uid).get()).exists); }
    await assert.rejects(upkeep.guests({ dryRun: false, days: 90 }), /cannot be shorter/);
});

test('run(): dry by default, and the report is emailed to learning@', async () => {
    const before = sent.length;
    const out = await upkeep.run({ by: 'monthly schedule' });
    assert.equal(out.results.length, 2);
    assert.ok(out.results.every((r) => r.dryRun === true), 'the schedule never deletes');
    assert.equal(out.emailed, true);
    assert.equal(sent.length, before + 1);
    assert.equal(sent[before].to, 'learning@allgoodacademy.com');
    assert.match(sent[before].subject, /nothing deleted/);
    assert.match(sent[before].text, /REPORT ONLY, nothing was deleted/);
    assert.match(sent[before].text, /Insider > Tools > Upkeep/);
});
