// Tests for the monthly retention job and the anonymous all-time totals (functions/retention.js,
// AA-86), against the Firestore and Auth emulators. Run: npm run test:functions
//
// The seeded students (AA-86 "Done means"):
//   old3y    last learning action 3 years ago                 -> expired
//   recent1y last learning action 1 year ago                  -> kept
//   today    learning action today                            -> kept
//   saved    lastLogin 3 years old, a learning action last week -> kept (lastLogin never decides)
// plus a teacher and a test account, both 3 years idle, never touched.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { createAdminUsers, ADMIN_EMAILS } = require('../admin-users');
const { createRetention, contribution, emptyTotals, sumTotals } = require('../retention');
const { createUpkeep } = require('../upkeep');

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) { console.error('Run through scripts/run-functions-tests.sh.'); process.exit(1); }
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore(), auth = getAuth();
const quiet = { info() {}, warn() {}, error() {} };
const DAY = 86400000;
const ts = (ms) => Timestamp.fromMillis(ms);
const stamp = Date.now();

// Each test gets its own app id (its own artifacts/{appId} tree); the Auth emulator is shared,
// so accounts carry the test's tag in their email and the job only sees users whose data it seeded
// or whose account it made.
async function setup(tag, { now = Date.now() } = {}) {
    const APP = `allgood-retention-${tag}-${stamp}`;
    const root = db.collection('artifacts').doc(APP);
    const sent = [];
    const adminFns = createAdminUsers({ db, auth, appId: APP, FieldValue, Timestamp, log: quiet, sendMail: async () => {} });
    const retention = createRetention({
        db, auth, appId: APP, FieldValue, log: quiet, purgeUser: adminFns.purgeUser, adminEmails: ADMIN_EMAILS,
        send: async (m) => { sent.push(m); return { MessageID: 'test' }; }, to: 'learning@allgoodacademy.com', now: () => now,
    });
    return { APP, root, sent, retention, adminFns };
}

// One student with a profile, a session (contract schema 1), a finished score, a rating with a
// comment, and choice events (a replayed second try on question 0).
async function seedStudent(root, { name, lastActionMs, lastLoginMs = null, role = 'student', isTest = false, account = true, createdMs = null }) {
    let uid;
    if (account) uid = (await auth.createUser({ email: `${name}-${root.id}@example.org`, displayName: `Nick ${name}` })).uid;
    else uid = `orphan_${name}_${stamp}`;
    const profile = { role, displayName: `Nick ${name}`, classroomCode: 'ABC123' };
    if (isTest) profile.isTest = true;
    if (lastLoginMs) profile.lastLogin = ts(lastLoginMs);
    if (createdMs) profile.createdAt = ts(createdMs);
    await root.collection('users').doc(uid).set(profile);
    if (lastActionMs) {
        const sid = `s_${name}_${stamp}`;
        await root.collection('sessions').doc(sid).set({ schema: 1, uid, role, module: 'privacy-security', stream: 'core', sessionId: sid, startedAt: ts(lastActionMs - 600000), lastSeenAt: ts(lastActionMs), lastActionAt: ts(lastActionMs), activeMs: 300000, completed: true, ...(isTest ? { isTest: true } : {}) });
        await root.collection('users').doc(uid).collection('game_scores').doc(sid).set({ gameName: 'Privacy & Security', completed: true, finalScore: 8, lastUpdated: ts(lastActionMs) });
        await root.collection('course_feedback').add({ uid, name: `Nick ${name}`, gameName: 'Privacy & Security', rating: 4, feedback: `secret comment from ${name}`, source: 'lesson', timestamp: ts(lastActionMs) });
        const ev = (scenarioIndex, choiceIndex, at, replay = false) => root.collection('events').add({ schema: 1, uid, role, module: 'privacy-security', stream: 'core', sessionId: sid, event: 'choice', meta: { scenarioIndex, choiceIndex, score: choiceIndex === 0 ? 3 : 1, labVersion: 2, ...(replay ? { replay: true } : {}) }, ts: ts(at) });
        await ev(0, 1, lastActionMs - 500000);
        await ev(0, 0, lastActionMs - 400000, true);
        await ev(1, 0, lastActionMs - 300000);
    }
    return uid;
}

async function seedScenario(root, now) {
    const uids = {};
    uids.old3y = await seedStudent(root, { name: 'old3y', lastActionMs: now - 3 * 365 * DAY });
    uids.recent1y = await seedStudent(root, { name: 'recent1y', lastActionMs: now - 365 * DAY });
    uids.today = await seedStudent(root, { name: 'today', lastActionMs: now - 3600000 });
    uids.saved = await seedStudent(root, { name: 'saved', lastActionMs: now - 7 * DAY, lastLoginMs: now - 3 * 365 * DAY });
    uids.teacher = await seedStudent(root, { name: 'teacher', lastActionMs: now - 3 * 365 * DAY, role: 'teacher' });
    uids.tester = await seedStudent(root, { name: 'tester', lastActionMs: now - 3 * 365 * DAY, isTest: true });
    return uids;
}

// The Auth emulator is shared by every test in this run: only this test's accounts count.
function onlyMine(retention, uids) {
    const mine = new Set(Object.values(uids));
    const read = retention.read;
    return async () => { const r = await read(); r.records = r.records.filter((x) => mine.has(x.uid)); return r; };
}

const stripMeta = (d) => { const { asOf, by, updatedAt, ...t } = d || {}; return t; };   // eslint-disable-line no-unused-vars
async function allTime(root) {
    const [f, l] = await Promise.all([root.collection('insider_alltime').doc('folded').get(), root.collection('insider_alltime').doc('live').get()]);
    return sumTotals(stripMeta(f.data() || {}), stripMeta(l.data() || {}));
}

test('contribution(): +1 increments, first try by firstPass, no comment, no uid', async () => {
    const M = await import('../shared/metrics.mjs');
    const { firstPass } = await import('../shared/mc-derive.mjs');
    const t0 = Date.UTC(2024, 0, 10);
    const rec = {
        sessions: [{ schema: 1, uid: 'u1', module: 'privacy-security', startedAt: t0, lastActionAt: t0 + 1000, activeMs: 60000, completed: true }],
        scores: [{ uid: 'u1', lastUpdated: t0 + 2000, completed: true }],
        feedback: [{ uid: 'u1', gameName: 'Privacy & Security', rating: 5, feedback: 'I typed this' }],
        events: [
            { event: 'choice', module: 'privacy-security', meta: { scenarioIndex: 0, choiceIndex: 2, labVersion: 2 }, ts: t0 },
            { event: 'choice', module: 'privacy-security', meta: { scenarioIndex: 0, choiceIndex: 0, labVersion: 2, replay: true }, ts: t0 + 10 },
            { event: 'choice', module: 'privacy-security', meta: { scenarioIndex: 1, choiceIndex: 1, mode: 'class' }, ts: t0 + 20 },
            { event: 'choice', module: 'scam-sort', meta: { scenarioIndex: 3, answer: 'some typed words', correct: false }, ts: t0 + 30 },
        ],
    };
    const c = contribution(rec, { M, firstPass });
    assert.equal(c.students, 1);
    assert.deepEqual(c.modules['privacy-security'], { learners: 1, finishers: 1, plays: 1, finishes: 1, activeMs: 60000 });
    assert.deepEqual(c.ratings.Privacy___Security, { s5: 1 });
    assert.deepEqual(c.questions['privacy-security__v2__q0'], { first: { c2: 1 }, all: { c2: 1, c0: 1 } });
    assert.ok(!c.questions['privacy-security__v1__q1'], 'a Present-mode answer is the class\'s, not the student\'s');
    assert.deepEqual(c.questions['scam-sort__v1__q3'], { first: { wrong: 1 }, all: { wrong: 1 } }, 'an answer is a key, never its text');
    assert.deepEqual(c.months['2024-01'], { newLearners: 1, activeLearners: 1, finishes: 1 });
    const flat = JSON.stringify(c);
    for (const bad of ['u1', 'I typed this', 'some typed words']) assert.ok(!flat.includes(bad), bad);
    // A student with no learning action contributes nothing.
    assert.deepEqual(contribution({ sessions: [{ schema: 1, module: 'x', startedAt: t0 }], scores: [], feedback: [], events: [] }, { M, firstPass }), emptyTotals());
});

test('preview: exactly 1 to remove (the 3-year student), nothing deleted, a counts-only email and audit row', async () => {
    const now = Date.now();
    const { root, sent, retention } = await setup('preview', { now });
    const uids = await seedScenario(root, now);
    retention.read = onlyMine(retention, uids);
    const out = await retention.monthly({ by: 'monthly schedule' });
    assert.equal(out.mode, 'preview', 'no config document: preview');
    assert.equal(out.expired, 1);
    assert.equal(out.inactive, 1);
    assert.equal(out.deleted, 0);
    assert.equal(out.keptTeachers, 1);
    assert.equal(out.keptTest, 1);
    for (const uid of Object.values(uids)) assert.ok((await root.collection('users').doc(uid).get()).exists, 'preview deletes nothing');
    assert.ok(await auth.getUser(uids.old3y));
    // The email: counts only.
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, 'learning@allgoodacademy.com');
    assert.match(sent[0].subject, /preview: 1 student record\(s\) would be removed/);
    assert.match(sent[0].text, /PREVIEW mode, nothing was deleted/);
    for (const [k, uid] of Object.entries(uids)) { assert.ok(!sent[0].text.includes(uid), `no uid (${k})`); assert.ok(!sent[0].text.includes(`Nick ${k}`), `no nickname (${k})`); }
    assert.ok(!sent[0].text.includes('ABC123'), 'no class code');
    // One audit row, counts only; the last run on config/retention.
    const audit = (await root.collection('admin_audit').get()).docs.map((d) => d.data());
    assert.equal(audit.length, 1);
    assert.equal(audit[0].action, 'retentionMonthly');
    assert.deepEqual(audit[0].targetUids, []);
    assert.equal(audit[0].expired, 1);
    const cfg = (await root.collection('config').doc('retention').get()).data();
    assert.equal(cfg.lastRun.mode, 'preview');
    assert.equal(cfg.lastRun.expired, 1);
    assert.equal(cfg.mode, undefined, 'the job never sets the mode');
});

test('delete mode: the 3-year student goes, totals rise by exactly their contribution, the saved student stays', async () => {
    const now = Date.now();
    const { root, sent, retention } = await setup('delete', { now });
    const uids = await seedScenario(root, now);
    retention.read = onlyMine(retention, uids);
    await root.collection('users').doc(uids.old3y).set({ skillGoal: { skill: 'dc.safety.spot-scam', at: new Date(now) } }, { merge: true });   // AA-206: a goal keeps no one, and goes with them
    const tries = root.collection('users').doc(uids.old3y).collection('second_tries');   // AA-208: so do their second chances
    await tries.doc('security-sign-out-1').set({ skill: 'dc.security.sign-out', lesson: 'ddc', choice: 1, right: true, at: new Date(now) });
    // The contribution of the 3-year student, from their records before anything is deleted.
    const M = await import('../shared/metrics.mjs');
    const { firstPass } = await import('../shared/mc-derive.mjs');
    const before = (await retention.read()).records.find((r) => r.uid === uids.old3y);
    const expected = contribution(before, { M, firstPass });
    assert.equal(expected.students, 1);

    await root.collection('config').doc('retention').set({ mode: 'delete' });
    const out = await retention.monthly({ by: 'monthly schedule' });
    assert.equal(out.mode, 'delete');
    assert.equal(out.deleted, 1);
    assert.ok(out.documents >= 5);
    await assert.rejects(auth.getUser(uids.old3y), (e) => e.code === 'auth/user-not-found');
    assert.equal((await root.collection('users').doc(uids.old3y).get()).exists, false);
    assert.equal((await tries.get()).size, 0);
    assert.equal((await root.collection('sessions').where('uid', '==', uids.old3y).get()).size, 0);
    assert.equal((await root.collection('events').where('uid', '==', uids.old3y).get()).size, 0);
    assert.equal((await root.collection('course_feedback').where('uid', '==', uids.old3y).get()).size, 0);
    for (const k of ['recent1y', 'today', 'saved', 'teacher', 'tester']) {
        assert.ok((await root.collection('users').doc(uids[k]).get()).exists, `${k} untouched`);
        assert.ok(await auth.getUser(uids[k]), `${k} keeps the sign-in account`);
    }
    // No backfill yet: folded holds exactly the deleted student's contribution.
    const folded = stripMeta((await root.collection('insider_alltime').doc('folded').get()).data());
    assert.deepEqual(folded, JSON.parse(JSON.stringify(expected, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length ? undefined : v))));
    assert.match(sent[0].subject, /1 student record\(s\) removed/);
});

test('contact records (CH1, AA-184): over 2 years old are counted in preview and removed in delete mode; the teacher and newer ones stay', async () => {
    const now = Date.now();
    const { root, sent, retention } = await setup('contacts', { now });
    const uids = await seedScenario(root, now);
    retention.read = onlyMine(retention, uids);
    const C = root.collection('teacher_contacts');
    const row = (at) => ({ uid: uids.teacher, at: ts(at), channel: 'phone', subject: 'A private subject', note: 'A private note', replied: false, repliedAt: null, by: 'team@example.com', createdAt: ts(at) });
    await Promise.all([C.doc('old1').set(row(now - 731 * DAY)), C.doc('old2').set(row(now - 900 * DAY)), C.doc('new1').set(row(now - 729 * DAY))]);
    const preview = await retention.monthly({ mode: 'preview' });
    assert.deepEqual([preview.contacts, preview.contactsDeleted], [2, 0]);
    assert.equal((await C.get()).size, 3, 'preview deletes nothing');
    assert.match(sent[0].text, /2 teacher contact record\(s\).*would be removed/);
    assert.ok(!/private/.test(sent[0].text), 'counts only');
    const out = await retention.monthly({ mode: 'delete' });
    assert.deepEqual([out.contacts, out.contactsDeleted, out.expired], [2, 2, 1]);
    assert.deepEqual((await C.get()).docs.map((d) => d.id), ['new1']);
    assert.ok((await root.collection('users').doc(uids.teacher).get()).exists, 'the teacher stays');
    assert.equal((await root.collection('config').doc('retention').get()).get('lastRun').contactsDeleted, 2);
});

test('backfill twice gives the same totals; backfill + delete + backfill does not double-count', async () => {
    const now = Date.now();
    const { root, retention } = await setup('backfill', { now });
    const uids = await seedScenario(root, now);
    retention.read = onlyMine(retention, uids);
    const dry = await retention.backfill({ dryRun: true });
    assert.equal((await root.collection('insider_alltime').doc('live').get()).exists, false, 'a dry run writes nothing');
    assert.equal(dry.live.students, 4, 'four learners: never the teacher or the test account');
    const one = await retention.backfill({ dryRun: false });
    const t1 = await allTime(root);
    const two = await retention.backfill({ dryRun: false });
    const t2 = await allTime(root);
    assert.deepEqual(t2, t1, 'backfill twice: the same totals');
    assert.deepEqual(two.live, one.live);
    assert.ok((await root.collection('insider_alltime').doc('live').get()).get('asOf') > 0, 'the high-water time is stored');
    // Delete the 3-year student: the total does not move (they leave live and enter folded).
    await root.collection('config').doc('retention').set({ mode: 'delete' });
    const out = await retention.monthly({ by: 'monthly schedule' });
    assert.equal(out.deleted, 1);
    assert.equal(out.liveRefreshed, true);
    assert.deepEqual(await allTime(root), t1, 'after the delete: the same all-time totals');
    await retention.backfill({ dryRun: false });
    assert.deepEqual(await allTime(root), t1, 'and after another backfill: still the same');
    assert.equal(t1.students, 4);
    assert.equal(t1.modules['privacy-security'].learners, 4);
    assert.equal(t1.ratings.Privacy___Security.s4, 4);
    assert.equal(t1.questions['privacy-security__v2__q0'].first.c1, 4);
    assert.equal(t1.questions['privacy-security__v2__q0'].all.c0, 4);
});

test('nothing in insider_alltime holds a uid, a nickname, a class code or typed text', async () => {
    const now = Date.now();
    const { root, retention } = await setup('scan', { now });
    const uids = await seedScenario(root, now);
    retention.read = onlyMine(retention, uids);
    await retention.backfill({ dryRun: false });
    await root.collection('config').doc('retention').set({ mode: 'delete' });
    await retention.monthly({ by: 'monthly schedule' });
    const docs = (await root.collection('insider_alltime').get()).docs;
    assert.deepEqual(docs.map((d) => d.id).sort(), ['folded', 'live']);
    const forbidden = [...Object.values(uids), ...Object.keys(uids).map((k) => `Nick ${k}`), 'ABC123', 'secret comment', '@example.org'];
    // Every string anywhere in the documents, keys included, is checked; values must be numbers
    // (and the live document's `by`, which names an admin action, not a student).
    const walk = (o, path) => {
        for (const [k, v] of Object.entries(o)) {
            for (const f of forbidden) assert.ok(!k.includes(f), `${path}.${k}`);
            if (v && typeof v === 'object' && typeof v.toMillis !== 'function') walk(v, `${path}.${k}`);
            else if (typeof v === 'string') { assert.ok(path === '' && k === 'by', `${path}.${k} is text`); for (const f of forbidden) assert.ok(!v.includes(f), `${path}.${k}`); }
            else if (typeof v !== 'number' && !(v && typeof v.toMillis === 'function')) assert.fail(`${path}.${k} is ${typeof v}`);
        }
    };
    for (const d of docs) walk(d.data(), '');
});

test('an account with no learning action expires only when older than 2 years', async () => {
    const now = Date.now();
    const { retention } = await setup('noaction', { now });
    const M = await import('../shared/metrics.mjs');
    const rec = (uid, createdMs) => ({ uid, profile: { role: 'student' }, account: { uid, email: '', createdMs }, sessions: [], scores: [], feedback: [], events: [], teacherRows: 0, testRows: 0 });
    const c = retention.classify([rec('old', now - 800 * DAY), rec('young', now - 100 * DAY), { ...rec('lastLoginOnly', now - 10 * DAY), profile: { role: 'student', lastLogin: now } }], M, now);
    assert.deepEqual(c.expired.map((x) => x.r.uid), ['old']);
    assert.equal(c.neverActed, 1);
    // lastLogin alone keeps nobody: an account 3 years old that only signed in yesterday goes.
    const c2 = retention.classify([{ ...rec('signedIn', now - 3 * 365 * DAY), profile: { role: 'student', lastLogin: Timestamp.fromMillis(now - DAY) } }], M, now);
    assert.equal(c2.expired.length, 1);
});

test('activity details off (AA-192): saved progress inside 2 years keeps a student who has no sessions', async () => {
    const now = Date.now();
    const { root, retention } = await setup('actoff', { now });
    const kept = await seedStudent(root, { name: 'offkept', lastActionMs: now - 3 * 365 * DAY });
    const gone = await seedStudent(root, { name: 'offgone', lastActionMs: now - 3 * 365 * DAY });
    for (const [uid, at] of [[kept, now - 5 * DAY], [gone, now - 3 * 365 * DAY]]) {
        await root.collection('users').doc(uid).set({ activityOff: true }, { merge: true });
        await root.collection('users').doc(uid).collection('module_progress').doc('ddc').set({ highestUnlocked: 2, lastUpdated: ts(at) });
    }
    const r = await retention.sweep({ dryRun: false });
    assert.equal(r.expired, 1); assert.equal(r.inactive, 1);
    assert.ok((await root.collection('users').doc(kept).get()).exists);
    assert.equal((await root.collection('users').doc(gone).get()).exists, false);
});

test('Insider > Tools > Upkeep guests is the same sweep: lastLogin does not keep anyone, and it folds', async () => {
    const now = Date.now();
    const { root, retention } = await setup('upkeep', { now });
    const uids = await seedScenario(root, now);
    retention.read = onlyMine(retention, uids);
    const upkeep = createUpkeep({ db, appId: root.id, Timestamp, retention, sendMail: async () => {}, to: 'x@y.z', from: 'x@y.z', now: () => now, log: quiet });
    const dry = await upkeep.guests({ dryRun: true });
    assert.equal(dry.accounts, 1);
    const live = await upkeep.guests({ dryRun: false });
    assert.equal(live.accounts, 1);
    assert.equal((await root.collection('users').doc(uids.old3y).get()).exists, false);
    assert.ok((await root.collection('users').doc(uids.saved).get()).exists);
    assert.equal((await root.collection('insider_alltime').doc('folded').get()).get('students'), 1);
});
