// /js/telemetry.js: time on screen is attention, not an open page (AA-78).
// Run: node --test tests/telemetry-idle.test.mjs
//
// Visible time counts only within 2 minutes of an interaction (pointerdown, keydown,
// touchstart, wheel, scroll) or while audio plays. A lesson left open on a projector stops
// counting, and stops writing. The session document no longer carries `path`.
//
// Same harness as telemetry-visibility.test.mjs: a small fake DOM (no jsdom: its
// HTMLMediaElement.play() is not implemented, so it could not play the audio case), a fake
// AuthCore, Firestore swapped for recorders, and node:test's mock clock.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const SEC = 1000;
const MIN = 60 * SEC;
const TICK = 5 * SEC;   // telemetry's accumulation tick: the most any measurement can be off by

mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse('2026-12-09T15:00:00Z') });

// --- fake DOM ---
const listeners = {};
const on = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
const fire = (type) => (listeners[type] || []).slice().forEach((fn) => fn({ type }));
const inPageMedia = [];   // what document.querySelectorAll('audio, video') returns
globalThis.document = {
  visibilityState: 'visible', referrer: '', title: 'Test', addEventListener: on,
  querySelectorAll: (sel) => (sel === 'audio, video' ? inPageMedia : []),
};
globalThis.sessionStorage = { getItem: () => null, setItem: () => {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (X11; CrOS x86_64) Chrome/130' }, configurable: true });

class FakeMedia {
  constructor(connected) { this.paused = true; this.ended = false; this.isConnected = connected; }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}

const user = { uid: 'student-1', isAnonymous: true };
globalThis.window = {
  location: { search: '', host: 'allgoodacademy.com', pathname: '/jsh/digital-decisions-lab/privacy-security/' },
  addEventListener: on,
  HTMLMediaElement: FakeMedia,
  AuthCore: {
    db: {}, appId: 'allgood-academy', auth: {},
    onAuthStateChanged: (_auth, cb) => { cb(user); },
    getAccount: async () => null,
    markEngaged: () => {},
  },
};

// --- Firestore, recorded ---
const writes = [];
globalThis.__fs = {
  doc: (_db, ...path) => path.join('/'),
  collection: (_db, ...path) => path.join('/'),
  serverTimestamp: () => ({ serverTimestamp: true }),
  setDoc: async (ref, data, opts) => { writes.push({ ref, data, merge: !!(opts && opts.merge), at: Date.now() }); },
  addDoc: async () => {},
};
const src = readFileSync(new URL('../public/js/telemetry.js', import.meta.url), 'utf8')
  .replace(/import\s*\{[^}]*\}\s*from\s*'https:\/\/www\.gstatic\.com[^']*';/, 'const { doc, setDoc, addDoc, collection, serverTimestamp } = globalThis.__fs;');
assert.ok(src.includes('globalThis.__fs'), 'the Firestore import was swapped for the recorder');
await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const T = globalThis.window.Telemetry;

const settle = () => new Promise((r) => setImmediate(r));
async function advance(ms) {
  for (let t = 0; t < ms; t += TICK) { mock.timers.tick(TICK); await settle(); }
}
// Measure how much activeMs grows while `body` runs.
async function counted(body) {
  const before = T.activeMs;
  await body();
  return T.activeMs - before;
}

test('the session write has no `path`', async () => {
  T.init({ module: 'privacy-security', gameName: 'Privacy & Security', stepsTotal: 6 });
  await settle();
  fire('pointerdown');            // first interaction opens the session doc
  await settle(); await settle();
  assert.equal(writes.length, 1, 'the session doc opened');
  assert.equal(writes[0].merge, false);
  assert.ok(!('path' in writes[0].data), 'no path on the session create');
  assert.equal(writes[0].data.module, 'privacy-security', 'module still says which page it was');
});

test('visible for 30 minutes with one interaction at minute 0: at most 2 minutes counted', async () => {
  const n = await counted(async () => {
    fire('pointerdown');
    await advance(30 * MIN);
  });
  assert.ok(n <= 2 * MIN + TICK, `at most 2 minutes (got ${n / SEC} s)`);
  assert.ok(n >= 2 * MIN - TICK, `and the attended 2 minutes do count (got ${n / SEC} s)`);
  // An idle visible tab is not "changed", so it stops writing once the last attended time is flushed.
  const last = writes.at(-1);
  assert.ok(Date.now() - last.at >= 25 * MIN, 'no session write in the idle stretch');
  assert.equal(last.data.activeMs, T.activeMs, 'the flushed activeMs already holds everything counted');
});

test('visible with audio playing and no input for 5 minutes: 5 minutes', async () => {
  // A detached new Audio(), as the Español stories play it: only the play() wrapper can see it.
  const story = new window.HTMLMediaElement(false);
  const n = await counted(async () => {
    story.play();
    await advance(5 * MIN);
  });
  story.pause();
  assert.ok(Math.abs(n - 5 * MIN) <= TICK, `5 minutes (got ${n / SEC} s)`);
  assert.equal(await counted(() => advance(MIN)), 0, 'nothing once the audio stops');
});

test('an <audio> element in the page counts while it plays', async () => {
  const jodi = new window.HTMLMediaElement(true);
  jodi.paused = false;               // playing, started before telemetry could see play()
  inPageMedia.push(jodi);
  const n = await counted(() => advance(3 * MIN));
  jodi.paused = true;
  assert.ok(Math.abs(n - 3 * MIN) <= TICK, `3 minutes (got ${n / SEC} s)`);
});

test('an interaction every minute for 10 minutes: 10 minutes', async () => {
  const n = await counted(async () => {
    for (let i = 0; i < 10; i++) {
      fire(['keydown', 'touchstart', 'wheel', 'scroll', 'pointerdown'][i % 5]);
      await advance(MIN);
    }
  });
  assert.ok(Math.abs(n - 10 * MIN) <= TICK, `10 minutes (got ${n / SEC} s)`);
});

test('hidden time still never counts, even right after an interaction', async () => {
  fire('pointerdown');
  document.visibilityState = 'hidden';
  fire('visibilitychange');
  await settle();
  assert.equal(await counted(() => advance(MIN)), 0);
  document.visibilityState = 'visible';
  fire('visibilitychange');
  await settle();
});

test.after(() => mock.timers.reset());
