// /js/telemetry.js under the module reporting contract v1 (AA-80).
// Run: node --test tests/telemetry-contract.test.mjs
//
//   - ONE VISIT, ONE SESSION DOC. Before AA-80 a first visit could write two session docs:
//     a tap that landed while the account was still loading opened one, and the account
//     arriving opened `<id>_2` before the first write came back. The first stayed behind
//     nearly empty. The race is replayed here with writes held open until released.
//   - schema: 1 on every session and event.
//   - lastActionAt: set by a learning action (a step past the first, a choice, finishing, a
//     prediction), never by load, sign-in or an open tab.
//   - meta is cleaned to /js/event-meta.js: an unknown key or an over-long string costs that
//     field, never the event.
//
// Same harness as telemetry-visibility.test.mjs and telemetry-idle.test.mjs (a small fake
// DOM, a fake AuthCore, Firestore swapped for recorders, node:test's mock clock); jsdom is
// not a dependency of this repo, and nothing here needs more DOM than that.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { loadTelemetry } from './fixtures/load-telemetry.mjs';

mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse('2026-12-09T15:00:00Z') });
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (X11; CrOS x86_64) Chrome/130' }, configurable: true });
globalThis.sessionStorage = { getItem: () => null, setItem: () => {} };

const settle = async (n = 5) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };

/* A fresh telemetry.js with its own fake page. `holdWrites`: every setDoc waits until
   release() (the server not having answered yet). `account`: what getAccount resolves to,
   or a deferred to resolve by hand. */
let instance = 0;
async function page({ holdWrites = false, account = null, uid = 'student-1' } = {}) {
    const listeners = {};
    const on = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
    const fire = (type) => (listeners[type] || []).slice().forEach((fn) => fn({ type }));
    globalThis.document = { visibilityState: 'visible', referrer: '', title: 'Test', addEventListener: on, querySelectorAll: () => [] };
    let authCb = null;
    globalThis.window = {
        location: { search: '', host: 'allgoodacademy.com', pathname: '/jsh/test-lab/' },
        addEventListener: on,
        AuthCore: {
            db: {}, appId: 'allgood-academy', auth: {},
            onAuthStateChanged: (_auth, cb) => { authCb = cb; cb({ uid, isAnonymous: true }); },
            getAccount: () => (account && account.promise ? account.promise : Promise.resolve(account)),
            markEngaged: () => {},
        },
    };
    const sessionWrites = [];
    const events = [];
    const held = [];
    globalThis.__fs = {
        doc: (_db, ...path) => path.join('/'),
        collection: (_db, ...path) => path.join('/'),
        serverTimestamp: () => ({ serverTimestamp: true }),
        setDoc: (ref, data, opts) => {
            sessionWrites.push({ ref, data, merge: !!(opts && opts.merge) });
            if (!holdWrites) return Promise.resolve();
            const d = deferred(); held.push(d); return d.promise;
        },
        addDoc: async (_col, data) => { events.push(data); },
    };
    await loadTelemetry(`contract-${++instance}`);
    const T = globalThis.window.Telemetry;
    const release = async () => { while (held.length) { held.shift().resolve(); await settle(); } };
    const creates = () => sessionWrites.filter((w) => !w.merge);
    const docs = () => [...new Set(sessionWrites.map((w) => w.ref))];
    return { T, fire, release, sessionWrites, events, creates, docs, signIn: (u) => authCb(u) };
}

test('a first visit makes ONE session doc: a tap while the account is still loading', async () => {
    const account = deferred();
    const p = await page({ holdWrites: true, account });
    p.T.init({ module: 'test-lab', gameName: 'Test Lab', stepsTotal: 3 });
    await settle();
    p.fire('pointerdown');          // the first tap lands before the account has loaded
    await settle();
    account.resolve({ role: 'student', isGuest: true });   // the account arrives
    await settle();
    p.T.step(2);
    p.T.choice({ scenarioIndex: 0, choiceIndex: 1, score: 3 });
    await settle();
    await p.release();               // the server answers
    p.T.complete({ finalScore: 3 });
    await settle();
    await p.release();
    assert.equal(p.creates().length, 1, 'exactly one session doc was created');
    assert.equal(p.docs().length, 1, 'every session write went to that one doc');
    assert.equal(p.creates()[0].data.role, 'student', 'and it was opened with the account known');
    assert.ok(p.events.length > 0 && p.events.every((e) => e.sessionId === p.T.sessionId), 'every event names that session');
});

test('a first visit makes ONE session doc: taps and steps while the first write is in flight', async () => {
    const p = await page({ holdWrites: true });
    p.T.init({ module: 'test-lab', gameName: 'Test Lab', stepsTotal: 3 });
    await settle();
    p.fire('pointerdown');
    p.fire('keydown');
    p.T.step(2);
    p.T.choice({ scenarioIndex: 0, choiceIndex: 0, score: 0 });
    p.T.complete({});
    p.signIn({ uid: 'student-1', isAnonymous: true });   // the auth listener firing again
    await settle();
    await p.release();
    await settle();
    await p.release();
    assert.equal(p.creates().length, 1);
    assert.equal(p.docs().length, 1);
});

test('a new uid mid-visit still gets its own doc (the old one is left as it is)', async () => {
    const p = await page();
    p.T.init({ module: 'test-lab', gameName: 'Test Lab', stepsTotal: 3 });
    p.fire('pointerdown');
    await settle();
    p.signIn({ uid: 'student-2', isAnonymous: false });
    await settle();
    assert.equal(p.creates().length, 2);
    assert.deepEqual(p.creates().map((w) => w.data.uid), ['student-1', 'student-2']);
});

test('schema: 1 on every session and event', async () => {
    const p = await page();
    p.T.init({ module: 'test-lab', gameName: 'Test Lab', stepsTotal: 3 });
    p.fire('pointerdown');
    await settle();
    p.T.step(2);
    p.T.choice({ scenarioIndex: 1, choiceIndex: 2, score: 3 });
    p.T.complete({ finalScore: 3 });
    await settle();
    assert.equal(p.creates()[0].data.schema, 1);
    assert.deepEqual([...new Set(p.events.map((e) => e.event))].sort(), ['choice', 'module_complete', 'module_open', 'step']);
    assert.ok(p.events.every((e) => e.schema === 1), 'every event');
});

test('lastActionAt: never on load, a tap, a sign-in or an open tab', async () => {
    const p = await page();
    p.T.init({ module: 'test-lab', gameName: 'Test Lab', stepsTotal: 3 });
    p.T.step(1);                     // every GoodBlock reports step 1 on load
    p.fire('pointerdown');           // opens the session
    p.T.track('audio_mode', { mode: 'listen' });   // a setting, not a learning action
    await settle();
    mock.timers.tick(10 * 60 * 1000);              // the tab sits open
    await settle();
    assert.equal(p.creates().length, 1);
    assert.ok(p.sessionWrites.every((w) => !('lastActionAt' in w.data)), 'no write carries lastActionAt');
});

test('lastActionAt: a step past the first, a choice, a prediction and finishing each set it', async () => {
    const cases = [
        ['step 2', (T) => T.step(2)],
        ['choice', (T) => T.choice({ scenarioIndex: 0, choiceIndex: 0, score: 1 })],
        ['a prediction', (T) => T.track('wc_prediction', { step: 1, choiceId: 'b' })],
        ['complete', (T) => T.complete({})],
    ];
    for (const [what, act] of cases) {
        const p = await page();
        p.T.init({ module: 'test-lab', gameName: 'Test Lab', stepsTotal: 3 });
        p.fire('pointerdown');
        await settle();
        assert.ok(!('lastActionAt' in p.creates()[0].data), `${what}: not on the open`);
        act(p.T);
        await settle();
        mock.timers.tick(50 * 1000);   // past FLUSH_INTERVAL_MS: an unforced write carries it
        await settle();
        assert.ok(p.sessionWrites.some((w) => w.data.lastActionAt && w.data.lastActionAt.serverTimestamp), `${what}: written as server time`);
    }
});

test('lastActionAt rides on the session doc\'s first write when the action is what opened it', async () => {
    const p = await page();
    p.T.init({ module: 'test-lab', gameName: 'Test Lab', stepsTotal: 3 });
    p.T.choice({ scenarioIndex: 0, choiceIndex: 0, score: 3 });   // no tap first: the answer engages
    await settle();
    assert.equal(p.creates().length, 1);
    assert.ok(p.creates()[0].data.lastActionAt, 'on the create');
});

test('meta is cleaned to the allowlist: a stray key or a long string costs the field, not the event', async () => {
    const warn = console.warn; const warned = []; console.warn = (...a) => warned.push(a.join(' '));
    try {
        const p = await page();
        p.T.init({ module: 'test-lab', gameName: 'Test Lab', stepsTotal: 3 });
        p.fire('pointerdown');
        await settle();
        p.T.choice({ scenarioIndex: 0, choiceIndex: 1, score: 3, studentNote: 'typed by a student', question: 'x'.repeat(500), nested: { a: 1 }, picks: { a: 'ser', b: 'estar' } });
        await settle();
        const ev = p.events.find((e) => e.event === 'choice');
        assert.ok(ev, 'the event was still written');
        assert.deepEqual(Object.keys(ev.meta).sort(), ['choiceIndex', 'picks', 'question', 'scenarioIndex', 'score']);
        assert.equal(ev.meta.question.length, 120, 'cut to maxString');
        assert.deepEqual(ev.meta.picks, { a: 'ser', b: 'estar' }, 'a map key keeps its flat map');
        assert.ok(warned.some((w) => w.includes('meta.studentNote')), 'the dropped key is reported');
    } finally { console.warn = warn; }
});
