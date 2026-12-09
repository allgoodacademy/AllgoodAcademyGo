// /js/telemetry.js: an open tab is not activity (AA-67). Run: node --test tests/telemetry-visibility.test.mjs
//
// A session's lastSeenAt is every reader's "last active" (Insider, Mission Control, the
// Friday email). It must advance only while the page is on screen: a tab left open in the
// background writes once, at the moment it is hidden, and then nothing until it is shown again.
//
// No browser: a small fake document (visibilityState + listeners), a fake AuthCore, and the
// Firestore imports swapped for recorders. Time is node:test's mock clock (Date + setInterval).
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse('2026-12-09T15:00:00Z') });

// --- fake DOM ---
const listeners = {};
const on = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
const fire = (type) => (listeners[type] || []).slice().forEach((fn) => fn({ type }));
globalThis.document = { visibilityState: 'visible', referrer: '', title: 'Test', addEventListener: on };
globalThis.sessionStorage = { getItem: () => null, setItem: () => {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (X11; CrOS x86_64) Chrome/130' }, configurable: true });
const user = { uid: 'student-1', isAnonymous: true };
globalThis.window = {
  location: { search: '', host: 'allgoodacademy.com', pathname: '/jsh/test-lab/' },
  addEventListener: on,
  AuthCore: {
    db: {}, appId: 'allgood-academy', auth: {},
    onAuthStateChanged: (_auth, cb) => { cb(user); },
    getAccount: async () => null,
    markEngaged: () => {},
  },
};

// --- Firestore, recorded ---
const writes = [];   // every setDoc on the session doc, with the mock clock at the time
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
  for (let t = 0; t < ms; t += 5000) { mock.timers.tick(5000); await settle(); }
}
async function setVisibility(v) {
  document.visibilityState = v;
  fire('visibilitychange');
  await settle();
}

test('visible for 2 minutes: about 3 writes, activeMs growing', async () => {
  T.init({ module: 'test-lab', gameName: 'Test Lab', stepsTotal: 6 });
  await settle();
  fire('pointerdown');            // first interaction opens the session doc
  await settle(); await settle();
  assert.equal(writes.length, 1, 'the session doc opened');
  assert.equal(writes[0].merge, false);

  await advance(2 * MIN);
  const flushes = writes.slice(1);
  assert.ok(writes.length >= 2 && writes.length <= 4, `about 3 writes in 2 visible minutes (got ${writes.length})`);
  for (let i = 1; i < flushes.length; i++) {
    assert.ok(flushes[i].data.activeMs > flushes[i - 1].data.activeMs, 'activeMs grows write to write');
    assert.ok(flushes[i].at - flushes[i - 1].at >= 45 * 1000, 'no faster than the 45 s throttle');
  }
  assert.ok(flushes.at(-1).data.activeMs >= 90 * 1000, 'visible time is recorded');
});

test('hidden for 3 hours: one forced write at hide, then nothing', async () => {
  await advance(10 * 1000);
  const before = writes.length;
  const hiddenAt = Date.now();
  await setVisibility('hidden');
  assert.equal(writes.length, before + 1, 'the forced write at the moment the tab was hidden');
  const atHide = writes.at(-1);
  assert.equal(atHide.at, hiddenAt);
  assert.ok('lastSeenAt' in atHide.data);

  await advance(3 * HOUR);
  assert.equal(writes.length, before + 1, 'no session write while the tab is hidden');
  assert.equal(T.activeMs, atHide.data.activeMs, 'hidden time is not active time');
});

test('visible again: writes resume', async () => {
  const before = writes.length;
  const lastActive = writes.at(-1).data.activeMs;
  await setVisibility('visible');
  fire('pointerdown');            // a person is back: since AA-78 idle visible time does not count
  await advance(MIN);
  const resumed = writes.slice(before);
  assert.ok(resumed.length >= 1, 'writes resume once the tab is visible');
  assert.ok(resumed[0].data.activeMs > lastActive, 'and they carry the new visible time');
  assert.ok(resumed.at(-1).data.activeMs - lastActive <= MIN + 5000, 'only the visible minute was added, not the 3 hidden hours');

  // pagehide still forces the final write.
  const n = writes.length;
  fire('pagehide');
  await settle();
  assert.equal(writes.length, n + 1);
});

test.after(() => mock.timers.reset());
