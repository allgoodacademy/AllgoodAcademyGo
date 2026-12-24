// Teach it live: the daily ballot sweep (live-sweep.js, AA-188). Needs the Firestore emulator.
const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { sweepBallots, OVER_MS } = require('../live-sweep');

const APP = 'live-sweep-app';
const db = getFirestore(initializeApp({ projectId: 'allgood-academy' }, 'live-sweep-test'));
const cls = (code) => db.collection('artifacts').doc(APP).collection('classrooms').doc(code);

test('sweepBallots: ended, stale and orphaned classes lose their ballots; a live class keeps them', async () => {
    const now = Date.now();
    const seed = async (code, live, n) => {
        if (live) await cls(code).collection('live').doc('now').set({ v: 1, run: 'run12345', ...live });
        for (let i = 0; i < n; i++) await cls(code).collection('live_ballots').doc(`s${i}`).set({ run: 'run12345', pick: 'A' });
        await cls(code).collection('live_results').doc('run12345').set({ here: n });
    };
    await seed('NOW111', { phase: 'vote', changedAt: new Date(now - 60000) }, 3);
    await seed('END111', { phase: 'end', changedAt: new Date(now - 60000) }, 2);
    await seed('OLD111', { phase: 'talk', changedAt: new Date(now - OVER_MS - 60000) }, 4);
    await seed('GONE11', null, 1);
    const out = await sweepBallots({ db, appId: APP, now: () => now, log: { info() {} } });
    assert.deepEqual(out, { classes: 3, ballots: 7 });
    const left = async (c) => (await cls(c).collection('live_ballots').get()).size;
    assert.deepEqual([await left('NOW111'), await left('END111'), await left('OLD111'), await left('GONE11')], [3, 0, 0, 0]);
    assert.equal((await cls('OLD111').collection('live').doc('now').get()).data().phase, 'end');
    assert.equal((await cls('OLD111').collection('live_results').get()).size, 1, 'the counts are kept');
});
