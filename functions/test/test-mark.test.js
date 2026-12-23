// AA-169 (UT1): test accounts mark themselves. The real users/{uid} trigger from index.js
// (teacherWelcomeEmail) is run against the emulators' documents: a UAT-TEST name or email gets
// isTest: true, ordinary names never do, a mark is never removed, and it does not loop.
// Run: npm run test:functions (Firestore and Auth emulators).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Run through scripts/run-functions-tests.sh (needs the Firestore emulator).'); process.exit(1); }
process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || 'allgood-functions-test';
const { teacherWelcomeEmail } = require('../index.js');          // index.js calls initializeApp()
const { getFirestore } = require('firebase-admin/firestore');
const { needsTestMark, markTestAccount } = require('../test-mark');

const users = getFirestore().collection('artifacts').doc('allgood-academy').collection('users');

// What Firestore hands the trigger when `ref` is written.
async function fire(ref, before = null) {
    const after = await ref.get();
    await teacherWelcomeEmail.run({ params: { uid: ref.id }, data: { before: before || { exists: false }, after } });
    return (await ref.get()).data();
}
async function write(id, profile) {
    const ref = users.doc(id);
    await ref.delete();
    await ref.set(profile);
    return ref;
}

test('a new profile named or emailed with the test label is marked', async () => {
    const cases = [
        { displayName: 'UAT-TEST' }, { displayName: 'UATTEST' }, { displayName: 'UAT TEST Sam' },
        { displayName: 'uat-test student' }, { displayName: 'UatTest2' }, { nickname: 'UAT-TEST' },
        { displayName: 'Brave Hawk 62', email: 'UAT-TEST-2026-12-23@example.com' },
        { displayName: 'Ms. Rivera', email: 'uat-test-2026-12-23@example.com', role: 'teacher' },
    ];
    for (const [i, c] of cases.entries()) {
        const data = await fire(await write(`tm_yes${i}`, c));
        assert.equal(data.isTest, true, JSON.stringify(c));
    }
});

test('a profile renamed to the label is marked', async () => {
    const ref = await write('tm_rename', { displayName: 'Sam' });
    const before = await ref.get();
    assert.equal((await fire(ref)).isTest, undefined);
    await ref.update({ displayName: 'UAT-TEST' });
    assert.equal((await fire(ref, before)).isTest, true);
});

test('ordinary names are never marked', async () => {
    const names = ['Daniel', 'Cuatro', 'Uatu', 'Matt', 'Testy', 'Sam UAT-TEST', 'the uattest', 'UAT', 'UAT--TEST'];
    for (const [i, name] of names.entries()) {
        const data = await fire(await write(`tm_no${i}`, { displayName: name }));
        assert.equal(data.isTest, undefined, name);
    }
    assert.equal(needsTestMark({ displayName: 'Daniel', email: 'daniel.uattest@example.com' }), false, 'the start only');
});

test('a mark is never removed, and a marked profile is not written again (no loop)', async () => {
    const kept = await write('tm_kept', { displayName: 'Daniel', isTest: true });
    assert.equal((await fire(kept)).isTest, true, 'an ordinary name keeps a mark set by hand');
    const ref = await write('tm_loop', { displayName: 'UAT-TEST' });
    await fire(ref);
    const marked = await ref.get();
    await fire(ref, marked);                                       // the write the mark itself causes
    assert.equal((await ref.get()).updateTime.isEqual(marked.updateTime), true, 'nothing written the second time');
});

test('a profile deleted before the mark lands is not brought back', async () => {
    const ref = users.doc('tm_gone');
    await ref.delete();
    assert.equal(await markTestAccount(ref, { displayName: 'UAT-TEST' }, { info() {}, error() {} }), false);
    assert.equal((await ref.get()).exists, false);
});
