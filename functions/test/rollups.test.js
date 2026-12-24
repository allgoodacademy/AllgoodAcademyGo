// Tests for Insider's rollups (functions/rollups.js), against the Firestore emulator.
// Run: npm run test:functions
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { createRollups, compute, termStart } = require('../rollups');

if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Run through scripts/run-functions-tests.sh (needs the Firestore emulator).'); process.exit(1); }
const APP = 'allgood-rollup-test';
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore();
const root = db.collection('artifacts').doc(APP);
const NOW = Date.parse('2026-12-02T15:00:00Z'), DAY = 86400000;
const ts = (ms) => Timestamp.fromMillis(ms);
const loadCatalog = async () => (await import('../shared/insider-registry.mjs')).buildCatalog(require('../shared/modules-registry.json'));
const loadArticles = async () => [{ slug: 'mistakes-that-teach', title: 'Nothing here gets marked wrong', label: 'Instructional design' }, { slug: 'teaching-ser-vs-estar', title: 'Ser vs. estar needs a story, not a chart', label: 'Spanish' }];
// Firebase Auth as the rollup reads it (listUsers): t2 finished a teacher sign-in (Google) since
// the identity reset and never accepted the terms, so the funnel counts them (isTeacherAccount).
const fakeAuth = { async listUsers() {
    return { users: [{ uid: 't2', email: 't2@school.org', metadata: { creationTime: new Date(NOW - 3 * DAY).toUTCString(), lastSignInTime: new Date(NOW - 2 * DAY).toUTCString() }, providerData: [{ providerId: 'google.com' }] }] };
} };
const rollups = createRollups({ db, appId: APP, FieldValue, loadCatalog, loadArticles, auth: fakeAuth, now: () => NOW, log: { info() {}, error() {} } });
const SESSIONS = 2300;   // more than any page of a paged read, so "no caps" is actually exercised

async function seed() {
    const w = db.bulkWriter();
    const user = (uid, d) => w.set(root.collection('users').doc(uid), { lastLogin: ts(NOW - DAY), ...d });
    user('t1', { role: 'teacher', displayName: 'Ms Uno', email: 't1@school.org', isGuest: false, classroomCode: 'CLASS1', teacherConsent: { acceptedAt: ts(NOW), version: 'v1' } });
    user('t2', { role: 'student', displayName: 'Signed Up Only', email: 't2@school.org', isGuest: false });
    user('t3', { role: 'teacher', displayName: 'Ms Tres', email: 't3@school.org', isGuest: false, classroomCode: 'CLASS2', teacherConsent: { acceptedAt: ts(NOW), version: 'v1' } });
    user('tester', { role: 'student', isGuest: true, isTest: true, displayName: 'QA' });
    for (let i = 0; i < 6; i++) user(`s${i}`, { role: 'student', isGuest: true, displayName: `Kid ${i}`, classroomCode: 'CLASS1' });
    w.set(root.collection('classrooms').doc('CLASS1'), { teacherUid: 't1', assignedModules: ['social-intelligence', 'ddc'], assignedSims: ['water-cycle', 'el-viaje'] });
    w.set(root.collection('classrooms').doc('CLASS2'), { teacherUid: 't3' });
    // AA-169: a marked teacher's class, its presented session and a marked student's rubric.
    user('tteach', { role: 'teacher', displayName: 'UAT-TEST Teacher', isTest: true });
    w.set(root.collection('classrooms').doc('CLASSQA'), { teacherUid: 'tteach' });
    w.set(root.collection('classrooms').doc('CLASSQA').collection('presented_sessions').doc('pqa'), { story: 'el-viaje', classroomCode: 'CLASSQA', teacherUid: 'tteach' });
    w.set(root.collection('classrooms').doc('CLASSQA').collection('rubric_scores').doc('tester_el-viaje'), { uid: 'tester', story: 'el-viaje', levels: { 0: 0, 1: 0, 2: 0, 3: 0 } });
    for (let i = 0; i < 6; i++) w.set(root.collection('classroom_members').doc(`CLASS1_s${i}`), { classroomCode: 'CLASS1', uid: `s${i}` });
    w.set(root.collection('teacher_plans').doc('t1'), { plan: 'pro', proUntil: ts(NOW + 30 * DAY) });
    // Lots of core sessions spread over 100 days, on one lab, by anonymous visitors.
    for (let i = 0; i < SESSIONS; i++) {
        const at = NOW - (i % 100) * DAY - 3600e3;
        w.set(root.collection('sessions').doc(`bulk${i}`), { uid: `v${i % 400}`, module: 'privacy-security', gameName: 'Privacy & Security', stream: 'core', sessionId: `bulk${i}`, startedAt: ts(at), lastSeenAt: ts(at + 60e3), activeMs: 120000, maxStep: 1 + (i % 6), stepsTotal: 6, completed: i % 6 === 5, device: 'desktop', entry: 'direct', source: i % 2 ? { src: 'email' } : {} });
    }
    // Class work: three of six finish Social Intelligence; two finish the DDC, one of them at the
    // badge threshold (68: mastered) and one a point under it (finished, not mastered).
    for (let i = 0; i < 6; i++) {
        w.set(root.collection('users').doc(`s${i}`).collection('game_scores').doc(`si${i}`), { gameName: 'Social Intelligence', completed: i < 3, lastUpdated: ts(NOW - 2 * DAY) });
        w.set(root.collection('users').doc(`s${i}`).collection('module_progress').doc('el-viaje'), { checks: { v: 1, emb: [1, 0, 0, 1, 0], adu: [1, 1, 0, 1, 1], embDone: true, aduDone: true }, lastUpdated: ts(NOW - DAY) });
    }
    w.set(root.collection('users').doc('s0').collection('game_scores').doc('d0'), { gameName: 'Digital Decisions Challenge', completed: true, finalScore: 68, percentage: 81, lastUpdated: ts(NOW - DAY) });
    w.set(root.collection('users').doc('s1').collection('game_scores').doc('d1'), { gameName: 'Digital Decisions Challenge', completed: true, finalScore: 67, percentage: 80, lastUpdated: ts(NOW - DAY) });
    w.set(root.collection('sessions').doc('wc0'), { uid: 's0', module: 'water-cycle', stream: 'water-cycle', sessionId: 'wc0', startedAt: ts(NOW - DAY), lastSeenAt: ts(NOW - DAY), activeMs: 300000, completed: true, source: { src: 'tpt' } });
    w.set(root.collection('events').doc('wc0e'), { uid: 's0', stream: 'water-cycle', sessionId: 'wc0', event: 'wc_reveal', meta: { matched: true }, ts: ts(NOW - DAY) });
    w.set(root.collection('sessions').doc('ev0'), { uid: 's1', module: 'el-viaje', stream: 'espanol', sessionId: 'ev0', startedAt: ts(NOW - DAY), lastSeenAt: ts(NOW - DAY), activeMs: 900000, completed: true, summary: { mode: 'class' } });
    // Test data that must never count: a test account, an isTest row and a ?src=test visit.
    w.set(root.collection('sessions').doc('qa1'), { uid: 'tester', module: 'privacy-security', stream: 'core', sessionId: 'qa1', startedAt: ts(NOW - DAY), activeMs: 5, completed: true });
    w.set(root.collection('sessions').doc('qa2'), { uid: 'v1', isTest: true, module: 'privacy-security', stream: 'core', sessionId: 'qa2', startedAt: ts(NOW - DAY), completed: true });
    w.set(root.collection('sessions').doc('qa3'), { uid: 'v2', module: 'el-viaje', stream: 'espanol', sessionId: 'qa3', startedAt: ts(NOW - DAY), completed: true, source: { src: 'test' } });
    w.set(root.collection('users').doc('v2').collection('game_scores').doc('qa3'), { gameName: 'El Viaje', completed: true, lastUpdated: ts(NOW - DAY) });
    w.set(root.collection('classrooms').doc('CLASS1').collection('presented_sessions').doc('p1'), { story: 'el-viaje', classroomCode: 'CLASS1', teacherUid: 't1' });
    w.set(root.collection('classrooms').doc('CLASS1').collection('rubric_scores').doc('s0_el-viaje'), { uid: 's0', story: 'el-viaje', levels: { 0: 2, 1: 1, 2: 2, 3: 0 } });
    // SB1 (AA-141): skill badge events. s0 earned two and opened My skills; s1 earned one and pressed
    // a next link; the test account's and a 40-day-old one never count.
    // Teach it live (AA-188): two this month by one teacher, one long ago by another, one by a test account.
    const lev = (id, uid, action, ms) => w.set(root.collection('events').doc(id), { uid, role: 'teacher', isGuest: false, module: 'the-dig', stream: 'teacher', event: 't_action', meta: { action, itemId: 'the-dig', count: 24 }, ts: ts(ms) });
    lev('lv1', 't1', 'live_start', NOW - DAY); lev('lv2', 't1', 'live_start', NOW - 5 * DAY); lev('lv2e', 't1', 'live_end', NOW - 5 * DAY);
    lev('lv3', 't3', 'live_start', NOW - 60 * DAY); lev('lv4', 'tteach', 'live_start', NOW - DAY);
    const bev = (id, uid, event, ms, meta = {}) => w.set(root.collection('events').doc(id), { uid, role: 'student', isGuest: true, module: 'privacy-security', stream: event === 'badge_earned' ? 'core' : 'skills', event, meta, ts: ts(ms) });
    bev('b1', 's0', 'badge_earned', NOW - DAY, { skill: 'dc.security.passwords' });
    bev('b2', 's0', 'badge_earned', NOW - DAY, { skill: 'dc.safety.spot-scam' });
    bev('b3', 's0', 'myskills_open', NOW - DAY);
    bev('b4', 's1', 'badge_earned', NOW - 2 * DAY, { skill: 'dc.security.passwords' });
    bev('b5', 's1', 'badge_next_click', NOW - 2 * DAY, { skill: 'dc.safety.data-grab', moduleId: 'ddc' });
    bev('b6', 'tester', 'badge_earned', NOW - DAY, { skill: 'dc.security.passwords' });
    bev('b7', 's2', 'badge_earned', NOW - 40 * DAY, { skill: 'dc.security.passwords' });
    // RN1 (AA-182): five rescue notes. CLASS1's teacher pressed the button and a student joined 5 days
    // later; CLASS2 has only its own teacher in it; CLASS3's only join came on day 20; one is a test teacher's; one was claimed, never sent.
    const rn = (code, uid, d) => w.set(root.collection('rescue_notes').doc(code), { uid, code, claimedAt: ts(NOW - 30 * DAY), ...d });
    rn('CLASS1', 't1', { sentAt: ts(NOW - 30 * DAY) }); rn('CLASS2', 't3', { sentAt: ts(NOW - 30 * DAY) });
    rn('CLASS3', 't1', { sentAt: ts(NOW - 30 * DAY) }); rn('CLASSQA', 'tteach', { sentAt: ts(NOW - 30 * DAY) }); rn('CLASS9', 't1', {});
    w.set(root.collection('classroom_members').doc('CLASS1_late'), { classroomCode: 'CLASS1', uid: 's0', joinedAt: ts(NOW - 25 * DAY) });
    w.set(root.collection('classroom_members').doc('CLASS2_t3'), { classroomCode: 'CLASS2', uid: 't3', joinedAt: ts(NOW - 29 * DAY) });
    w.set(root.collection('classroom_members').doc('CLASS3_v9'), { classroomCode: 'CLASS3', uid: 'v9', joinedAt: ts(NOW - 10 * DAY) });
    w.set(root.collection('events').doc('rn1'), { uid: 't1', role: 'teacher', isGuest: false, module: 'mission-control', stream: 'teacher', event: 't_action', meta: { action: 'rescue_open', via: 'email', classCode: 'CLASS1' }, ts: ts(NOW - 29 * DAY) });
    // Page views: cookie-free counters. 40 from the email link, 7 from a ?src=test link (never counted).
    w.set(root.collection('pageviews_daily').doc('pv1'), { day: new Date(NOW - DAY).toISOString().slice(0, 10), path: '/espanol/', src: 'email', utmSource: '', utmMedium: '', utmCampaign: '', refHost: '', device: 'desktop', count: 40 });
    w.set(root.collection('pageviews_daily').doc('pv2'), { day: new Date(NOW - DAY).toISOString().slice(0, 10), path: '/espanol/', src: 'test', utmSource: '', utmMedium: '', utmCampaign: '', refHost: '', device: 'desktop', count: 7 });
    w.set(root.collection('pageviews_daily').doc('pv3'), { day: new Date(NOW - 200 * DAY).toISOString().slice(0, 10), path: '/', src: '', utmSource: '', utmMedium: '', utmCampaign: '', refHost: 'pinterest.com', device: 'mobile', count: 5 });
    // Another app's data under the same collection names must not leak in through a collection group.
    w.set(db.collection('artifacts').doc('some-other-app').collection('users').doc('x').collection('game_scores').doc('g'), { gameName: 'Social Intelligence', completed: true, lastUpdated: ts(NOW) });
    await w.close();
}

test('the rollup reads every document (no caps) and writes the summaries, the days and the classes', async () => {
    await seed();
    const out = await rollups.run({ by: 'test' });
    assert.ok(out.docsRead > SESSIONS, `read ${out.docsRead}`);
    const get = async (id) => (await root.collection('insider_summary').doc(id).get()).data();
    const o = await get('overview');
    assert.equal(o.asOf, NOW);
    assert.equal(o.ranges['0'].sessions, SESSIONS, 'every core session is counted, well past any query limit; test sessions are not');
    assert.equal(o.ranges['7'].sessions, SESSIONS / 100 * 7);
    assert.equal(o.ranges['30'].sessions, SESSIONS / 100 * 30);
    assert.equal(o.users.total, 9, 'the test account is not an account in the figures');
    assert.equal(o.users.byType.Teacher, 2);
    const ps = o.courses['privacy-security'];
    assert.equal(ps.learners, 400);
    assert.equal(ps.medianTime, 120000);
    assert.equal(ps.funnel.length, 7, 'one funnel step per Case: registry stepsTotal (7 since Privacy & Security v2)');
    assert.equal(ps.funnel[0].count, 400);
    assert.ok(ps.completionRate > 0 && ps.completed <= 400);
    assert.equal(ps.device.desktop, SESSIONS);
    assert.equal(o.courses['social-intelligence'].completed, 3);
    assert.equal(o.courses['digital-decisions'].completed, 2, 'finished is completed === true, whatever the score (AA-77)');
    assert.equal(o.courses['digital-decisions'].mastered, 1, 'mastered at the registry badge threshold (68), not at 67');
    assert.equal(o.courses['social-intelligence'].mastered, null, 'a lab has no mastery rule: not measured yet');
    assert.equal(typeof o.ranges['7'].newLearners, 'number');
    assert.ok(!('newUsers' in o.ranges['7']), 'the lastLogin count is gone');
    assert.equal(o.daily.length, 30);

    const days = await root.collection('insider_daily').get();
    assert.ok(days.size >= 100, `${days.size} daily documents on the first run`);
    const total = days.docs.reduce((a, d) => a + d.data().coreSessions, 0);
    assert.equal(total, SESSIONS);

    const src = (await get('sources')).ranges['0'].rows;
    assert.equal(src.find((r) => r.key === 'email').sessions, SESSIONS / 2);
    assert.ok(!src.some((r) => r.key === 'test'), '?src=test visits are in no figure');
    assert.equal(src.find((r) => r.key === 'email').views, 40, 'views sit beside sessions for the same source');
    assert.equal(src.find((r) => r.key === 'site: pinterest.com').views, 5, 'a source with views and no sessions still has a row');
    assert.equal((await get('sources')).ranges['30'].views, 40);
    const sims = (await get('simulations')).ranges['0'].items['water-cycle'];
    assert.deepEqual([sims.sessions, sims.completed, sims.reveals, sims.matched], [1, 1, 1, 1]);
    const es = (await get('espanol')).ranges['0'].items['el-viaje'];
    assert.deepEqual([es.sessions, es.completed, es.classN], [1, 1, 1]);
    assert.equal((await get('games')).ranges['0'].games['digital-decisions'].players, 2);
});

test('totals only (AA-193): written by the same run, rounded down, 1 to 4 hidden, no test account and no typed text', async () => {
    const get = async (id) => (await root.collection('insider_totals').doc(id).get()).data();
    const [o, m, q] = [await get('overview'), await get('modules'), await get('questions')];
    assert.equal((await root.collection('insider_summary').doc('meta').get()).data().totalsError || null, null);
    assert.equal(o.asOf, NOW);
    assert.equal(o.teachers, 2, 'the test teacher is not one of ours');
    assert.ok(o.ranges['0'].learners >= 400 && o.ranges['0'].learners % 5 === 0);
    const ps = m.modules.find((x) => x.id === 'privacy-security').ranges['0'], si = m.modules.find((x) => x.id === 'social-intelligence').ranges['0'];
    assert.equal(ps.started, 400);
    assert.equal(si.finished, null, '3 finishers are too few to show');
    assert.ok(!/s0|v1|tester|CLASS1/.test(JSON.stringify([o, m, q]).replace(/"s\d+":/g, '')), 'no uid or class code');
});

test('the with-test-data variant (AA-77): insider_summary/test_*, test data in, same as-of', async () => {
    const S = root.collection('insider_summary');
    const [plain, withTest, meta, metaTest] = await Promise.all(['overview', 'test_overview', 'meta', 'test_meta'].map(async (id) => (await S.doc(id).get()).data()));
    assert.ok(withTest && metaTest, 'the variant is written');
    assert.equal(metaTest.withTest, true);
    assert.equal(withTest.asOf, plain.asOf, 'both variants come from the same run');
    assert.equal(metaTest.asOf, meta.asOf);
    assert.equal(plain.users.total, 9);
    assert.equal(withTest.users.total, 11, 'the two test accounts are accounts in this variant');
    assert.equal(withTest.ranges['0'].sessions, plain.ranges['0'].sessions + 2, 'the test account\'s session and the isTest row count; the ?src=test visit is Español, off the core funnel');
    for (const k of ['games', 'simulations', 'espanol', 'sources', 'teachers', 'learning', 'blog']) assert.ok((await S.doc(`test_${k}`).get()).exists, `test_${k}`);
    const src = (await S.doc('test_sources').get()).data().ranges['0'].rows;
    assert.ok(src.some((r) => r.key === 'test'), 'a ?src=test visit is in the variant');
    // insider_daily and class_summary are never written from the variant.
    assert.ok(!(await root.collection('insider_daily').where('withTest', '==', true).get()).size);
});

test('skill badges (SB1, AA-141): the path doc counts the last 30 days, never a test account, never which skill', async () => {
    const p = (await root.collection('insider_summary').doc('path').get()).data();
    assert.deepEqual(p.badges, { days: 30, earned: 3, students: 2, nextClicks: 1, opens: 1 });
    assert.doesNotMatch(JSON.stringify(p.badges), /dc\.|s0|s1/);
});
test('Teach it live (TL1, AA-188): live classes run and how many different teachers, never a test account', async () => {
    const p = (await root.collection('insider_summary').doc('path').get()).data();
    assert.deepEqual(p.live, { days: 30, classes: 2, teachers: 1, all: { classes: 3, teachers: 2 } });
});

test('rescue notes (RN1, AA-182): sent, opened from the button, and classes with a student within 14 days; never a test account', async () => {
    const get = async (id) => (await root.collection('insider_summary').doc(id).get()).data();
    assert.deepEqual((await get('path')).rescue, { sent: 3, opened: 1, gotStudent: 1 });
    assert.equal((await get('test_path')).rescue.sent, 4);
});

test('class_summary holds counts only, for Mission Control', async () => {
    const c = (await root.collection('class_summary').doc('CLASS1').get()).data();
    assert.equal(c.students, 6);
    assert.equal(c.teacherUid, 't1');
    assert.deepEqual(c.items['social-intelligence'], { started: 6, completed: 3 });
    assert.deepEqual(c.items.ddc, { started: 2, completed: 2 }, 'both finished; one under the badge score (finished is not mastered)');
    assert.deepEqual(c.items['water-cycle'], { started: 1, completed: 1 });
    assert.deepEqual(c.items['el-viaje'], { started: 1, completed: 1 });
    const text = JSON.stringify(c);
    assert.ok(!/Kid \d|s[0-5]"/.test(text), 'no student name or uid in a class summary');
});

test('the teacher funnel says where each teacher stopped', async () => {
    const t = (await root.collection('insider_summary').doc('teachers').get()).data();
    const count = (s) => t.stages.find((x) => x.stage === s).count;
    assert.deepEqual([count('signed_up'), count('consent'), count('class_created'), count('first_student'), count('first_assignment'), count('pro')], [3, 2, 2, 1, 1, 1]);
    const row = (uid) => t.rows.find((r) => r.uid === uid);
    assert.equal(row('t2').stopped, 'consent');
    assert.equal(row('t3').stopped, 'first_student');
    assert.equal(row('t1').stopped, 'done');
});

test("AA-169: a marked teacher's class is in no figure", async () => {
    const o = (await root.collection('insider_summary').doc('overview').get()).data();
    assert.equal(o.classrooms, 2, 'CLASS1 and CLASS2, not CLASSQA');
});

test('learning: Embarque -> Aduana growth is aggregate, and a class under 5 students is hidden', async () => {
    const l = (await root.collection('insider_summary').doc('learning').get()).data();
    const v = l.stories['el-viaje'];
    assert.equal(v.students, 6);
    assert.equal(v.embAvg, 2); assert.equal(v.aduAvg, 4);
    assert.deepEqual(v.skills[1], { item: 2, n: 6, emb: 0, adu: 6 });
    assert.deepEqual(v.classes, [{ code: 'CLASS1', students: 6, embAvg: 2, aduAvg: 4 }]);
    assert.equal(v.presentedSessions, 1);
    assert.deepEqual(v.rubric.dist, { 0: 1, 1: 1, 2: 2 });
    assert.ok(!JSON.stringify(l).includes('Kid'), 'aggregates only');
    // The same data with only four students in the class: the class row disappears.
    const cat = await (async () => (await import('../shared/insider-registry.mjs')).buildCatalog(require('../shared/modules-registry.json')))();
    const blank = { users: [], sessions: [], scores: [], launches: [], feedback: [], classrooms: [], assignments: [], plans: [], presented: [], rubrics: [], events: [] };
    const small = compute({ ...blank, members: [0, 1, 2, 3].map((i) => ({ classroomCode: 'TINY', uid: `k${i}` })), progress: [0, 1, 2, 3].map((i) => ({ uid: `k${i}`, slug: 'el-viaje', checks: { emb: [1, 0], adu: [1, 1], aduDone: true } })) }, cat, NOW);
    assert.equal(small.learning.stories['el-viaje'].students, 4);
    assert.deepEqual(small.learning.stories['el-viaje'].classes, []);
    assert.equal(small.learning.stories['el-viaje'].hiddenClasses, 1);
});

test('a later run rewrites only recent days; the term starts in August or January', async () => {
    const out = await rollups.run({ by: 'test' });
    assert.ok(out.days <= 36, `${out.days} days rewritten on a later run`);
    assert.equal(new Date(termStart(Date.parse('2026-11-28T12:00:00Z'))).toISOString().slice(0, 10), '2026-08-01');
    assert.equal(new Date(termStart(Date.parse('2027-03-02T12:00:00Z'))).toISOString().slice(0, 10), '2027-01-01');
});

test('a run that loses a document fails loudly and does not stamp meta', async () => {
    // A bulk writer carries on past a failed write; the run must not report success for it.
    const LATER = NOW + 3600000;
    const flaky = {
        collection: (...a) => db.collection(...a),
        collectionGroup: (...a) => db.collectionGroup(...a),
        bulkWriter: () => { const w = db.bulkWriter(); return { set: (ref, data) => (ref.path.endsWith('insider_summary/games') ? Promise.reject(new Error('document too large')) : w.set(ref, data)), close: () => w.close() }; },
    };
    const broken = createRollups({ db: flaky, appId: APP, FieldValue, loadCatalog, now: () => LATER, log: { info() {}, error() {} } });
    await assert.rejects(broken.run({ by: 'test' }), /1 document\(s\) were not written.*insider_summary\/games: document too large/);
    const meta = (await root.collection('insider_summary').doc('meta').get()).data();
    assert.equal(meta.asOf, NOW, 'meta still says the last complete run');
    // The next good run stamps it again.
    const good = createRollups({ db, appId: APP, FieldValue, loadCatalog, now: () => LATER, log: { info() {}, error() {} } });
    await good.run({ by: 'test' });
    assert.equal((await root.collection('insider_summary').doc('meta').get()).data().asOf, LATER);
});

test('the blog summary: views, reads, read rate, votes with reasons, try clicks, sessions and sign-ups per article', async () => {
    const w = db.bulkWriter();
    // How I build (AA-41): article counters, article page views, a Lab session from an
    // article's Try it in class link, and a teacher who signed up after reading one.
    const d1 = new Date(NOW - DAY).toISOString().slice(0, 10), d40 = new Date(NOW - 40 * DAY).toISOString().slice(0, 10);
    w.set(root.collection('pageviews_daily').doc('pvb1'), { day: d1, path: '/how-i-build/mistakes-that-teach/', src: '', utmSource: '', utmMedium: '', utmCampaign: '', refHost: 'linkedin.com', device: 'desktop', count: 10 });
    w.set(root.collection('pageviews_daily').doc('pvb2'), { day: d40, path: '/how-i-build/mistakes-that-teach/', src: '', utmSource: '', utmMedium: '', utmCampaign: '', refHost: '', device: 'mobile', count: 5 });
    // BL1 (AA-103): a Facebook view on a tablet two days ago, and a ?src=test view that never counts.
    const d2 = new Date(NOW - 2 * DAY).toISOString().slice(0, 10);
    w.set(root.collection('pageviews_daily').doc('pvb4'), { day: d2, path: '/how-i-build/mistakes-that-teach/', src: 'facebook', utmSource: '', utmMedium: '', utmCampaign: '', refHost: '', device: 'tablet', count: 2 });
    w.set(root.collection('pageviews_daily').doc('pvb5'), { day: d1, path: '/how-i-build/mistakes-that-teach/', src: 'test', utmSource: '', utmMedium: '', utmCampaign: '', refHost: '', device: 'mobile', count: 7 });
    w.set(root.collection('pageviews_daily').doc('pvb3'), { day: d1, path: '/how-i-build/', src: '', utmSource: '', utmMedium: '', utmCampaign: '', refHost: '', device: 'desktop', count: 3 });
    w.set(root.collection('article_daily').doc(`${d1}_mistakes-that-teach`), { day: d1, slug: 'mistakes-that-teach', reads: 4, up: 2, down: 1, down_too_long: 1, try_clicks: 2 });
    w.set(root.collection('article_daily').doc(`${d40}_mistakes-that-teach`), { day: d40, slug: 'mistakes-that-teach', reads: 1 });
    w.set(root.collection('sessions').doc('blog1'), { uid: 'v7', module: 'social-intelligence', stream: 'core', sessionId: 'blog1', startedAt: ts(NOW - DAY), completed: true, source: { src: 'blog', utmCampaign: 'mistakes-that-teach' } });
    w.set(root.collection('sessions').doc('blog2'), { uid: 'v8', module: 'social-intelligence', stream: 'core', sessionId: 'blog2', startedAt: ts(NOW - DAY), completed: false, source: { src: 'blog', utmCampaign: 'mistakes-that-teach' } });
    w.set(root.collection('users').doc('t4'), { role: 'teacher', displayName: 'Mr Blog', email: 't4@school.org', isGuest: false, signupSource: 'article:mistakes-that-teach', teacherConsent: { acceptedAt: ts(NOW - DAY), version: 'v1' }, lastLogin: ts(NOW - DAY) });
    await w.close();
    await rollups.run({ by: 'test' });
    const b = (await root.collection('insider_summary').doc('blog').get()).data();
    assert.deepEqual(b.articles.map((a) => a.slug), ['mistakes-that-teach', 'teaching-ser-vs-estar'], 'hub order, every article even with no data');
    const m30 = b.ranges['30'].rows['mistakes-that-teach'], all = b.ranges['0'].rows['mistakes-that-teach'];
    assert.deepEqual({ views: m30.views, reads: m30.reads, readRate: m30.readRate, up: m30.up, down: m30.down, tooLong: m30.down_too_long, try: m30.try_clicks, sessions: m30.sessions, finished: m30.finished, signups: m30.signups },
        { views: 12, reads: 4, readRate: 33, up: 2, down: 1, tooLong: 1, try: 2, sessions: 2, finished: 1, signups: 1 });
    assert.equal(all.views, 17); assert.equal(all.reads, 5);
    // BL1 (AA-103): the detail view's rollups. Every figure a count; the test view is out.
    assert.deepEqual(b.sources, ['facebook', 'tpt', 'blog', 'direct', 'other']);
    assert.deepEqual(m30.byDay, { [d1]: 10, [d2]: 2 }, 'views by day, only days with a view');
    assert.deepEqual(m30.bySource, { facebook: 2, tpt: 0, blog: 0, direct: 0, other: 10 }, 'linkedin.com is "other"; the facebook view is Facebook');
    assert.deepEqual(m30.byDevice, { phone: 0, tablet: 2, laptop: 10 });
    assert.deepEqual(all.byDay, { [d40]: 5, [d1]: 10, [d2]: 2 });
    assert.deepEqual(all.bySource, { facebook: 2, tpt: 0, blog: 0, direct: 5, other: 10 }, 'no source at all is Direct / email');
    assert.deepEqual(all.byDevice, { phone: 5, tablet: 2, laptop: 10 });
    for (const r of [m30, all]) {
        const sum = (o) => Object.values(o).reduce((x, y) => x + y, 0);
        assert.equal(sum(r.byDay), r.views); assert.equal(sum(r.bySource), r.views); assert.equal(sum(r.byDevice), r.views);
    }
    assert.deepEqual(b.ranges['30'].rows['teaching-ser-vs-estar'].byDay, {}, 'an article with no views has an empty strip');
    const bt = (await root.collection('insider_summary').doc('test_blog').get()).data();
    assert.equal(bt.ranges['30'].rows['mistakes-that-teach'].views, 12, 'page views leave ?src=test out in both variants (as before BL1)');
    assert.equal(b.ranges['30'].hubViews, 3);
    assert.equal(b.ranges['30'].rows['teaching-ser-vs-estar'].readRate, null, 'no views, no rate');
    assert.ok(!JSON.stringify(b).includes('t4'), 'no uid or name in the blog summary');
});

test('teacher activity (AA-68): previews and Presentar leave every learner figure unchanged', async () => {
    // The same fixture tests/insider-registry.test.mjs runs Insider's live rule on.
    const F = require('../../tests/fixtures/teacher-activity.cjs');
    const cat = await loadCatalog();
    const base = compute(F.learners(), cat, F.NOW);
    const withT = compute(F.withTeacher(), cat, F.NOW);
    assert.deepEqual(base.teacherHidden, { users: 2, sessions: 0, rows: 0 });
    assert.deepEqual(withT.teacherHidden, { users: 2, sessions: F.TEACHER_SESSIONS, rows: F.TEACHER_ROWS });
    // Every figure, not a chosen few: Overview (learners, visits, completions, the daily
    // chart), Courses, Games, Simulations, Español, Sources, Learning, Blog, the days and classes.
    for (const k of ['overview', 'games', 'simulations', 'espanol', 'sources', 'learning', 'blog', 'daily', 'classSummaries']) {
        assert.deepEqual(withT[k], base[k], `${k} changed when a teacher previewed and presented`);
    }
    // Spot checks that the fixture really exercises those figures.
    assert.equal(withT.overview.courses['privacy-security'].learners, 1);
    assert.equal(withT.espanol.ranges['0'].items['la-habana'].sessions, 1);
    assert.equal(withT.espanol.ranges['0'].items['la-habana'].learners, 1);
    assert.equal(withT.simulations.ranges['0'].items['water-cycle'].sessions, 1);
    assert.equal(withT.games.ranges['0'].games['read-the-signal'].players, 1);
    // A teacher who joined the class as a member is not one of its students.
    assert.equal(withT.classSummaries.TA1.students, 2);
    // Kept: the teacher funnel (profiles and classes) still lists both teachers.
    assert.deepEqual(withT.teachers, base.teachers);
    assert.deepEqual(withT.teachers.rows.map((r) => r.uid).sort(), ['t1', 't2']);
});

test('today (AA-72): five figures beside the same figures a week earlier, and the busiest modules', () => {
    return loadCatalog().then((catalog) => {
        const d = (n) => ts(NOW - n * DAY);
        const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [] };
        const raw = {
            ...blank,
            users: [
                { uid: 'a', role: 'student' }, { uid: 'b', role: 'student' }, { uid: 'c', role: 'student' },
                { uid: 'q', role: 'student', isTest: true },
                { uid: 'tNew', role: 'teacher', teacherConsent: { acceptedAt: d(2) } }, { uid: 'tOld', role: 'teacher', teacherConsent: { acceptedAt: d(10) } },
            ],
            classrooms: [{ code: 'K1', teacherUid: 'tNew' }, { code: 'K2', teacherUid: 'tOld' }],
            members: [{ classroomCode: 'K1', uid: 'a' }, { classroomCode: 'K2', uid: 'c' }],
            sessions: [
                // The Help Center is never a module (AA-125). (Only a and b, active anyway: see the PR's
                // steward note on Help sessions and Active learners.)
                { uid: 'a', sessionId: 'h1', module: 'help', stream: 'help', startedAt: d(1), lastSeenAt: d(1) },
                { uid: 'b', sessionId: 'h2', module: 'help', stream: 'help', startedAt: d(1), lastSeenAt: d(1) },
                // a: active both weeks (first action 10 days ago); b: new this week; c: last week only.
                { uid: 'a', sessionId: 'a1', module: 'privacy-security', stream: 'core', startedAt: d(10), lastSeenAt: d(10), completed: true },
                { uid: 'a', sessionId: 'a2', module: 'privacy-security', stream: 'core', startedAt: d(1), lastSeenAt: d(1), completed: true },
                { uid: 'b', sessionId: 'b1', module: 'privacy-security', stream: 'core', startedAt: d(2), lastSeenAt: d(2) },
                { uid: 'b', sessionId: 'b2', module: 'water-cycle', stream: 'water-cycle', startedAt: d(2), lastSeenAt: d(2), completed: true },
                { uid: 'c', sessionId: 'c1', module: 'privacy-security', stream: 'core', startedAt: d(9), lastSeenAt: d(9) },
                // A test account never counts.
                { uid: 'q', sessionId: 'q1', module: 'privacy-security', stream: 'core', startedAt: d(1), lastSeenAt: d(1), completed: true },
            ],
        };
        const t = compute(raw, catalog, NOW).today;
        assert.deepEqual(t.figures.activeLearners, { cur: 2, prev: 2 });
        assert.deepEqual(t.figures.newLearners, { cur: 1, prev: 2 });
        // AA-125: every module's plays (a2 and b's Water Cycle this week; a1 last week).
        assert.deepEqual(t.figures.finishes, { cur: 2, prev: 1 });
        assert.deepEqual(t.figures.classesActive, { cur: 1, prev: 2 });
        assert.deepEqual(t.figures.teachersSignedUp, { cur: 1, prev: 1 });
        assert.equal(t.busiest[0].module, 'privacy-security');
        assert.equal(t.busiest[0].learners, 2); assert.equal(t.busiest[0].finished, 1); assert.equal(t.busiest[0].finishedPct, 50);
        assert.equal(t.busiest[1].link, '#/simulations/water-cycle');
        // The same figures as the Overview's for the same range.
        const o = compute(raw, catalog, NOW).overview;
        assert.equal(t.figures.activeLearners.cur, o.users.active7);
        assert.equal(t.figures.newLearners.cur, o.ranges[7].newLearners);
        // Not the Overview's Completions since AA-125: those are the core funnel only.
        assert.equal(o.ranges[7].completions, 1);
        assert.ok(t.figures.finishes.cur >= Math.max(...t.busiest.map((b) => b.finished)));
        assert.deepEqual(t.integrity.alarms, []);
        const withTest = compute(raw, catalog, NOW, { withTest: true }).today;
        assert.equal(withTest.figures.activeLearners.cur, 3, 'the test variant keeps the test account');
    });
});

test('the rollup stamps how many teacher rows it left out', async () => {
    const meta = (await root.collection('insider_summary').doc('meta').get()).data();
    assert.equal(typeof meta.teacherRowsDropped, 'number');
    assert.equal(typeof meta.teacherSessionsDropped, 'number');
});

test('modules (AA-73): one row per registry module, and Professional Brand answer splits by hand', async () => {
    const catalog = await loadCatalog();
    catalog.moduleData = (await import('../shared/module-data.mjs')).MODULE_DATA;
    ({ questionSplits: catalog.questionSplits, attemptsByStep: catalog.attemptsByStep } = await import('../shared/mc-derive.mjs'));
    const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [], attempts: [] };
    const d = (n) => ts(NOW - n * DAY);
    const pb = (uid, done, step) => ({ uid, module: 'professional-brand', stream: 'core', sessionId: `pb_${uid}`, startedAt: d(2), lastSeenAt: d(2), activeMs: 600000, maxStep: step, completed: done });
    const at = (uid, scenarioIndex, choiceIndex, score, days, extra = {}) => ({ uid, sessionId: `pb_${uid}`, scenarioIndex, choiceIndex, score, labVersion: 2, timestamp: d(days), ...extra });
    const raw = {
        ...blank,
        users: [{ uid: 'a', role: 'student' }, { uid: 'b', role: 'student' }, { uid: 'c', role: 'student' }, { uid: 'q', role: 'student', isTest: true }, { uid: 't', role: 'teacher', teacherConsent: { acceptedAt: d(3) }, signupSource: 'article:x' }],
        sessions: [pb('a', true, 7), pb('b', false, 3), pb('c', false, 3), pb('q', true, 7), pb('t', true, 7)],
        scores: ['a', 'b', 'c', 'q', 't'].map((uid) => ({ uid, sessionId: `pb_${uid}`, gameName: 'Professional Brand', lastUpdated: d(2) })),
        feedback: [{ uid: 'a', gameName: 'Professional Brand', rating: 4, timestamp: d(2) }, { uid: 'b', gameName: 'Professional Brand', rating: 5, timestamp: d(2) }],
        // Marcus's review (Case index 2): a picks "Post it" then the bug report on a replay; b the
        // bug report; c "tag the school" in Present mode (out); q is a test account and t a
        // teacher (both out).
        attempts: [at('a', 2, 1, 1, 3), at('a', 2, 0, 3, 2, { replay: true }), at('b', 2, 0, 3, 2), at('c', 2, 2, 0, 2, { mode: 'class' }), at('q', 2, 2, 0, 2), at('t', 2, 2, 0, 2)],
        classrooms: [{ code: 'K1', teacherUid: 't', createdAt: d(3) }], members: [{ classroomCode: 'K1', uid: 'a' }],
        pageviews: [{ day: new Date(NOW - DAY).toISOString().slice(0, 10), path: '/', src: 'tpt', count: 12 }],
    };
    const out = compute(raw, catalog, NOW);
    const row = out.modules.rows.find((r) => r.id === 'professional-brand');
    assert.ok(out.modules.rows.length >= 15, 'every registry module has a row');
    assert.ok(['lab', 'challenge', 'game', 'practice', 'sim', 'story'].every((t) => out.modules.rows.some((r) => r.type === t)), 'every type');
    const r7 = row.ranges['7'];
    assert.deepEqual([r7.learners, r7.finished, r7.mastered, r7.medianMs], [3, 1, null, 600000], 'teacher and test account out; a lab: not measured yet');
    assert.deepEqual(r7.drop, { step: 3, n: 2 });
    assert.equal(r7.funnel[2], 3); assert.equal(r7.funnel[3], 1);
    assert.equal(r7.rating, 4.5);
    const q = out.modules.questions['professional-brand'].ranges['7'].find((x) => x.key === '2|2');
    assert.deepEqual(q.options.map((o) => o.first), [1, 1, 0], 'first tries: a (Post it), b (bug report)');
    assert.deepEqual(q.options.map((o) => o.all), [2, 1, 0], 'all tries add a\'s replay');
    assert.deepEqual(q.options.map((o) => o.best), [true, false, false]);
    assert.deepEqual([q.firstStudents, q.firstRight], [2, 1]);
    const g = out.growth.ranges['7'];
    assert.deepEqual(g.funnel, { visits: 12, teacherSignups: 1, classesCreated: 1, classesActive: 1, proTeachers: 0 });
    assert.equal(g.sources.find((x) => x.group === 'tpt').views, 12);
    assert.equal(g.sources.find((x) => x.group === 'blog').teacherSignups, 1, 'credited to the article they signed up from');
    assert.equal(g.sources.find((x) => x.group === 'blog').classes, 1);
});

test('growth (AA-186): Teacher invite is its own source, from views to sign-ups and classes', async () => {
    const catalog = await loadCatalog();
    const d = (n) => ts(NOW - n * DAY), day = new Date(NOW - DAY).toISOString().slice(0, 10);
    const tags = { utmSource: 'teacher', utmMedium: 'invite', utmCampaign: 'the-dig' };
    const teacher = (uid, extra) => ({ uid, role: 'teacher', teacherConsent: { acceptedAt: d(1) }, ...extra });
    const raw = {
        users: [teacher('i1', { signupSource: 'invite:the-dig' }), teacher('i2', {}), teacher('f1', {}), teacher('x1', { signupSource: 'invite:the-dig', isTest: true }), { uid: 'v', role: 'student' }],
        sessions: [
            { uid: 'i2', module: 'the-dig', stream: 'dig', sessionId: 's1', startedAt: d(2), source: tags },   // tried it first, then signed up in another visit
            { uid: 'f1', module: 'the-dig', stream: 'dig', sessionId: 's2', startedAt: d(2), source: { src: 'facebook' } },
            { uid: 'v', module: 'the-dig', stream: 'dig', sessionId: 's3', startedAt: d(1), source: tags },
        ],
        scores: [], launches: [], progress: [], feedback: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], articleDaily: [], attempts: [],
        classrooms: [{ code: 'INV1', teacherUid: 'i1', createdAt: d(1) }, { code: 'INV2', teacherUid: 'x1', createdAt: d(1) }],
        pageviews: [{ day, path: '/simulations/the-dig/', src: '', ...tags, count: 5 }, { day, path: '/simulations/the-dig/', src: 'test', ...tags, count: 9 }],
    };
    const out = compute(raw, catalog, NOW);
    for (const r of ['7', '30', '0']) {
        const g = out.growth.ranges[r].sources.find((x) => x.group === 'invite');
        assert.ok(g, `Teacher invite is a source (${r})`);
        assert.deepEqual([g.label, g.views, g.sessions, g.teacherSignups, g.classes], ['Teacher invite', 5, 1, 2, 1], `range ${r}: the test view, test teacher and teacher rows are out`);
    }
    assert.equal(out.growth.ranges['7'].sources.find((x) => x.group === 'other'), undefined, 'no longer under Other tags');
    const row = out.sources.ranges['7'].rows.find((x) => x.key === 'teacher-invite');
    assert.deepEqual([row.views, row.sessions, row.campaigns.map((c) => c.name)], [5, 1, ['the-dig']]);
});

test('modules (RT1, AA-101; AA-119): Rating rate is raters ÷ solo-finishing students in the range, null under 5', async () => {
    const catalog = await loadCatalog();
    const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [], attempts: [] };
    const d = (n) => ts(NOW - n * DAY);
    const em = (uid, extra = {}) => ({ uid, module: 'el-mundial', stream: 'espanol', sessionId: `em_${uid}`, startedAt: d(2), lastSeenAt: d(2), activeMs: 600000, completed: true, ...extra });
    const wc = (uid) => ({ uid, module: 'water-cycle', gameName: 'Water Cycle', stream: 'water-cycle', sessionId: `wc_${uid}`, startedAt: d(2), lastSeenAt: d(2), activeMs: 600000, completed: true });
    const students = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
    const raw = {
        ...blank,
        users: students.map((uid) => ({ uid, role: 'student' })),
        sessions: [
            // El Mundial: six solo finishes, two class-mode ones (the class vote was opened), one
            // unfinished, and one finished 40 days ago (outside the 30-day range).
            ...['a', 'b', 'c', 'd', 'e', 'f'].map((u) => em(u)),
            em('g', { summary: { mode: 'class' } }), em('h', { summary: { mode: 'class' } }),
            em('i', { completed: false }),
            { ...em('a'), sessionId: 'em_a_old', startedAt: d(40), lastSeenAt: d(40) },
            // Water cycle: five finishes, two of them in Present mode: an older class event on one
            // session, and the shared present_mode { on: true } (AA-60 VS3) on the other.
            ...['a', 'b', 'c', 'd', 'e'].map(wc),
        ],
        events: [{ uid: 'd', sessionId: 'wc_d', stream: 'water-cycle', module: 'water-cycle', event: 'wc_step_start', meta: { step: 1, mode: 'class' }, ts: d(2) },
            { uid: 'e', sessionId: 'wc_e', stream: 'water-cycle', module: 'water-cycle', event: 'present_mode', meta: { on: true }, ts: d(2) },
            { uid: 'c', sessionId: 'wc_c', stream: 'water-cycle', module: 'water-cycle', event: 'present_mode', meta: { on: false }, ts: d(2) }],
        feedback: [
            { uid: 'a', gameName: 'El Mundial', rating: 5, timestamp: d(2) }, { uid: 'b', gameName: 'El Mundial', rating: 3, timestamp: d(2) },
            { uid: 'a', gameName: 'Water Cycle', rating: 4, source: 'end-prompt', timestamp: d(2) },
        ],
    };
    const rows = compute(raw, catalog, NOW).modules.rows;
    const em30 = rows.find((r) => r.id === 'el-mundial').ranges['30'];
    assert.deepEqual([em30.soloFinishPlays, em30.soloFinishers, em30.raters, em30.ratingRate], [6, 6, 2, 0.333], 'class-mode, unfinished and out-of-range plays are not solo finishes');
    const em0 = rows.find((r) => r.id === 'el-mundial').ranges['0'];
    assert.deepEqual([em0.soloFinishPlays, em0.soloFinishers], [7, 6], 'all time: the old play is a play, not another student');
    assert.equal(em30.soloFinishes, undefined, 'the old field name is no longer written');
    const wc30 = rows.find((r) => r.id === 'water-cycle').ranges['30'];
    assert.deepEqual([wc30.soloFinishPlays, wc30.soloFinishers, wc30.raters, wc30.ratingRate], [3, 3, 1, null], 'Present mode is out; under 5 solo finishes there is no rate');
});

test('learners (BI1, AA-121): the students behind each tile, uids only, no array inside an array, adding up to the tile', async () => {
    const catalog = await loadCatalog();
    const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [], attempts: [] };
    const d = (n) => ts(NOW - n * DAY);
    const em = (uid, extra = {}) => ({ uid, module: 'el-mundial', stream: 'espanol', sessionId: `em_${uid}`, startedAt: d(2), lastSeenAt: d(2), activeMs: 600000, completed: true, classroomCode: 'K1', device: 'phone', ...extra });
    const raw = {
        ...blank,
        users: ['a', 'b', 'c', 'd'].map((uid) => ({ uid, role: 'student', displayName: `Name ${uid}` })).concat([{ uid: 't', role: 'teacher' }]),
        sessions: [em('a'), { ...em('a'), sessionId: 'em_a2' }, em('b', { summary: { mode: 'class' } }), em('c', { completed: false, maxStep: 4, stepsTotal: 10 }), em('d', { startedAt: d(40), lastSeenAt: d(40) }), em('t')],
        feedback: [{ uid: 'a', gameName: 'El Mundial', rating: 5, timestamp: d(2) }],
    };
    const out = compute(raw, catalog, NOW);
    assert.ok(out.learners && out.learners.modules, 'compute() returns the learners document');
    const mod = out.learners.modules['el-mundial'];
    const by = Object.fromEntries(mod.rows.map((x) => [x.u, x]));
    assert.deepEqual(Object.keys(by).sort(), ['a', 'b', 'c', 'd'], 'every learner, never a teacher');
    assert.equal(by.a.d, true); assert.equal(by.a.n, 2, 'finished twice');
    assert.equal(by.b.cm, true, 'a class play'); assert.ok(!by.b.sf, 'a class finish is not a solo finish');
    assert.equal(by.c.d, false); assert.equal(by.c.c, 'K1');
    assert.deepEqual(mod.ratings, [{ u: 'a', r: 5, ms: NOW - 2 * DAY }]);
    assert.doesNotMatch(JSON.stringify(out.learners), /Name [a-d]/, 'uids, never a name');
    const nested = (v, inArr) => (Array.isArray(v) ? inArr || v.some((x) => nested(x, true)) : v && typeof v === 'object' ? Object.values(v).some((x) => nested(x, false)) : false);
    assert.equal(nested(out.learners, false), false, 'Firestore refuses an array directly inside an array');
    const tile = out.modules.rows.find((r) => r.id === 'el-mundial').ranges['30'];
    assert.equal(mod.rows.filter((x) => x.l >= NOW - 30 * DAY).length, tile.learners);
    assert.equal(mod.rows.filter((x) => x.l >= NOW - 30 * DAY && x.d).length, tile.finished);
});

test('ratings (RT3, AA-105): the latest row per student and module counts once, old random-id rows mixed in', async () => {
    const catalog = await loadCatalog();
    const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [], attempts: [] };
    const d = (n) => ts(NOW - n * DAY);
    const em = (uid) => ({ uid, module: 'el-mundial', stream: 'espanol', sessionId: `em_${uid}`, startedAt: d(2), lastSeenAt: d(2), activeMs: 600000, completed: true });
    const students = ['a', 'b', 'c', 'd', 'e', 'f'];
    const raw = {
        ...blank,
        users: students.map((uid) => ({ uid, role: 'student' })),
        sessions: students.map(em),
        feedback: [
            // a: two pre-RT3 random-id rows (tapped 2, then 3 a day later) and the RT3 document,
            // created 3 days ago at 4 and changed yesterday to 5. Only the 5 counts.
            { uid: 'a', gameName: 'El Mundial', rating: 2, timestamp: d(5) },
            { uid: 'a', gameName: 'El Mundial', rating: 3, timestamp: d(4) },
            { uid: 'a', gameName: 'El Mundial', rating: 5, timestamp: d(3), updatedAt: d(1) },
            // b: a pre-RT3 row only (never rated again): it still counts.
            { uid: 'b', gameName: 'El Mundial', rating: 1, timestamp: d(2) },
            // c: an old row 40 days ago and a newer one in range: one rater, rating 4.
            { uid: 'c', gameName: 'El Mundial', rating: 2, timestamp: d(40) },
            { uid: 'c', gameName: 'El Mundial', rating: 4, timestamp: d(2) },
            // d: an RT3 document saved 40 days ago and not changed since: out of the 30-day range.
            { uid: 'd', gameName: 'El Mundial', rating: 3, timestamp: d(40), updatedAt: d(40) },
        ],
    };
    const out = compute(raw, catalog, NOW);
    const row = out.modules.rows.find((r) => r.id === 'el-mundial');
    const r30 = row.ranges['30'];
    assert.equal(r30.ratingCount, 3, 'a, b and c: one each, however many rows they left');
    assert.equal(r30.rating, Number(((5 + 1 + 4) / 3).toFixed(1)), 'each student\'s latest rating only');
    assert.deepEqual(r30.ratingDist, { 1: 1, 2: 0, 3: 0, 4: 1, 5: 1 });
    assert.equal(r30.soloFinishers, 6);
    assert.equal(r30.raters, 3);
    assert.equal(r30.ratingRate, 0.5, 'distinct raters ÷ solo-finishing students: 3 / 6');
    const all = row.ranges['0'];
    assert.equal(all.ratingCount, 4, 'all time: a, b, c, d once each');
    assert.equal(all.rating, Number(((5 + 1 + 4 + 3) / 4).toFixed(1)));
});

test('ratings (RT3): latestPerStudent keeps the latest save per uid + key, and keeps rows with no uid', () => {
    const { latestPerStudent } = require('../ratings');
    const rows = [
        { uid: 'a', gameName: 'X', rating: 2, timestamp: 1 },
        { uid: 'a', gameName: 'Y', rating: 4, timestamp: 1 },
        { gameName: 'X', rating: 3, timestamp: 2 },
        { uid: 'a', gameName: 'X', rating: 5, timestamp: 1, updatedAt: 9 },
        { uid: 'a', gameName: 'X', rating: 1, timestamp: 5 },
    ];
    assert.deepEqual(latestPerStudent(rows).map((f) => f.rating), [4, 3, 5], 'X: the save at 9 beats the row created at 5; Y separate; no-uid row kept');
    assert.deepEqual(latestPerStudent(rows, () => 'one').map((f) => f.rating), [3, 5], 'keyed by module: one per student');
});

test('ratings (AA-119): only a whole 1 to 5 is a rating; a comment sent with no star keeps its comment and is never a 0', async () => {
    const catalog = await loadCatalog();
    const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [], attempts: [] };
    const d = (n) => ts(NOW - n * DAY);
    const raw = {
        ...blank,
        users: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((uid) => ({ uid, role: 'student' })).concat([{ uid: 'boss', role: 'student', isTest: true }]),
        // The live Digital Decisions Challenge on 2026-12-18: two 5s and three comment-only rows
        // stored as 0 (before AA-119), which read 2.0★ (5). Plus a 7 and a 4.5 nobody can tap,
        // a comment-only row stored as null (AA-119), and a test account's 1.
        feedback: [
            { uid: 'a', gameName: 'Digital Decisions Challenge', rating: 5, timestamp: d(2) },
            { uid: 'b', gameName: 'Digital Decisions Challenge', rating: 5, timestamp: d(2) },
            { uid: 'c', gameName: 'Digital Decisions Challenge', rating: 0, feedback: 'more like this', timestamp: d(2) },
            { uid: 'd', gameName: 'Digital Decisions Challenge', rating: 0, feedback: 'hard', timestamp: d(2) },
            { uid: 'e', gameName: 'Digital Decisions Challenge', rating: 0, feedback: 'ok', timestamp: d(2) },
            { uid: 'f', gameName: 'Digital Decisions Challenge', rating: 7, timestamp: d(2) },
            { uid: 'g', gameName: 'Digital Decisions Challenge', rating: 4.5, timestamp: d(2) },
            { uid: 'g', gameName: 'Social Intelligence', rating: null, feedback: 'fun', timestamp: d(2) },
            { uid: 'boss', gameName: 'Digital Decisions Challenge', rating: 1, timestamp: d(2) },
        ],
    };
    const out = compute(raw, catalog, NOW);
    const ddc = out.modules.rows.find((r) => r.id === 'digital-decisions').ranges['30'];
    assert.deepEqual([ddc.rating, ddc.ratingCount], [5, 2], 'the two 5s, and nothing else');
    assert.deepEqual(ddc.ratingDist, { 1: 0, 2: 0, 3: 0, 4: 0, 5: 2 });
    assert.equal(out.modules.integrity.ratingsIgnored, 5, 'three 0s, a 7 and a 4.5; a null is a comment, not an ignored rating; the test account is out before counting');
});

test('integrity (AA-119): raters ≤ solo finishers ≤ finished ≤ learners and averages in 1 to 5 hold on real data; seeded breaks raise plain-English alarms', async () => {
    const { ratingIntegrity } = require('../rollups');
    const catalog = await loadCatalog();
    const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [], attempts: [] };
    const d = (n) => ts(NOW - n * DAY);
    const students = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const em = (uid, extra = {}) => ({ uid, module: 'el-mundial', stream: 'espanol', sessionId: `em_${uid}`, startedAt: d(2), lastSeenAt: d(2), activeMs: 600000, completed: true, ...extra });
    const dig = (uid, n = 0) => ({ uid, module: 'the-dig', stream: 'dig', sessionId: `dig_${uid}_${n}`, startedAt: d(2 + n), lastSeenAt: d(2 + n), activeMs: 600000, completed: true });
    const raw = {
        ...blank,
        users: students.map((uid) => ({ uid, role: 'student' })),
        sessions: [
            // El Mundial: six students finish on their own this week; nobody rates (the v1.19 rule).
            ...students.slice(0, 6).map((u) => em(u)),
            // The Dig: five students, three of them twice; all five rate. g finished in class
            // and rated: g counts toward the average but is not a rater of the rate.
            ...students.slice(0, 5).map((u) => dig(u)), ...students.slice(0, 3).map((u) => dig(u, 1)),
        ],
        feedback: [...students.slice(0, 5), 'g'].map((uid) => ({ uid, gameName: 'The Dig', rating: 4, source: 'end-prompt', timestamp: d(1) })),
    };
    const out = compute(raw, catalog, NOW);
    const rows = out.modules.rows;
    for (const m of rows) for (const [r, x] of Object.entries(m.ranges)) {
        assert.ok(x.raters <= x.soloFinishers && x.soloFinishers <= x.finished && x.finished <= x.learners, `${m.id} ${r}: ${x.raters} ≤ ${x.soloFinishers} ≤ ${x.finished} ≤ ${x.learners}`);
        assert.ok(x.rating === null || (x.rating >= 1 && x.rating <= 5), `${m.id} ${r}: average ${x.rating}`);
    }
    const dig7 = rows.find((r) => r.id === 'dig').ranges['7'];
    assert.deepEqual([dig7.soloFinishPlays, dig7.soloFinishers, dig7.raters, dig7.ratingCount, dig7.ratingRate], [8, 5, 5, 6, 1], 'The Dig reads in students on both sides: 5 rated of 5');
    // The only alarm on this data is the real one: El Mundial, 6 finished on their own, 0 rated.
    assert.deepEqual(out.modules.integrity.alarms.map((a) => a.text), ['El Mundial: 6 students finished on their own, 0 rated in 7 days']);
    // Clean data: no alarm at all.
    const clean = compute({ ...raw, sessions: raw.sessions.filter((s) => s.module !== 'el-mundial') }, catalog, NOW);
    assert.deepEqual(clean.modules.integrity.alarms, []);
    assert.equal(clean.modules.integrity.ratingsIgnored, 0);
    // Seeded impossible rows: one alarm per broken rule, in plain English.
    const bad = ratingIntegrity([{ id: 'x', name: 'El Mundial', ranges: {
        30: { learners: 10, finished: 12, soloFinishers: 13, raters: 14, rating: 0.4, ratingCount: 14 },
    } }]);
    assert.deepEqual(bad.map((a) => a.kind), ['raters', 'solo', 'finished', 'average']);
    assert.deepEqual(bad.map((a) => a.text), [
        'El Mundial: 14 rated but only 13 finished on their own in 30 days',
        'El Mundial: 13 finished on their own but only 12 finished in 30 days',
        'El Mundial: 12 finished but only 10 learners in 30 days',
        'El Mundial: an average rating of 0.4 in 30 days (must be 1 to 5)',
    ]);
});

test('activity details off (AA-192): finished work still counts, and nobody reads as never started', async () => {
    const catalog = await loadCatalog();
    const d = (n) => ts(NOW - n * DAY);
    const raw = (off) => ({
        users: [{ uid: 'k', role: 'student', classroomCode: 'K1', ...(off ? { [off]: true } : {}) }, { uid: 't', role: 'teacher' }],
        sessions: [], scores: [], launches: [], feedback: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [],
        classrooms: [{ code: 'K1', teacherUid: 't', assignedSims: ['water-cycle'] }], members: [{ classroomCode: 'K1', uid: 'k', joinedAt: d(9) }],
        progress: [{ uid: 'k', slug: 'water-cycle', completed: true, lastFinishedAt: d(2), lastUpdated: d(2) }],
    });
    for (const flag of ['activityOff', 'activityOffDevice']) {
        const out = compute(raw(flag), catalog, NOW);
        assert.equal(out.classSummaries.K1.completed, 1, flag);
        assert.equal(out.classSummaries.K1.active7, 1, flag);
        const row = out.people.rows ? out.people.rows.find((r) => r.uid === 'k') : out.people.find((r) => r.uid === 'k');
        assert.equal(row.activityOff, true); assert.equal(row.steps.start, NOW - 2 * DAY); assert.equal(row.steps.finish, NOW - 2 * DAY); assert.equal(row.visits30, 0);
        const wc = out.modules.rows.find((m) => m.registryId === 'water-cycle').ranges['0'];
        assert.equal(wc.finished, 1); assert.equal(wc.soloFinishers, 0, 'no rating is expected of them');
    }
});
