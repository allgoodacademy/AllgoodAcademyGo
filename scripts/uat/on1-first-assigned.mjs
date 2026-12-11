// ON1 (AA-100): assigning in Mission Control sets classrooms/{code}.firstAssignedAt once, and a
// second assignment leaves it alone. Runs the real page against the local emulators after
// scripts/uat/seed-people.mjs (teacher "Ms Stuck", class CLSTK1, nothing assigned yet), with
// public/ served on 127.0.0.1:5055.
//
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
//     node scripts/uat/on1-first-assigned.mjs
//
// auth-core.js has no emulator switch, so the browser is served a copy that connects to the
// emulators and exposes an email sign-in for this script.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { initializeApp } = require('../../functions/node_modules/firebase-admin/lib/app');
const { getFirestore, FieldValue } = require('../../functions/node_modules/firebase-admin/lib/firestore');
const { getAuth } = require('../../functions/node_modules/firebase-admin/lib/auth');

for (const k of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env[k] || '')) { console.error(`${k} must point at a local emulator`); process.exit(2); }
}
const BASE = process.env.BASE || 'http://127.0.0.1:5055';
initializeApp({ projectId: 'allgood-academy' });
const db = getFirestore();
const classDoc = db.doc('artifacts/allgood-academy/classrooms/CLSTK1');
let failed = 0;
const check = (label, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${extra ? ` (${extra})` : ''}`); };

await getAuth().updateUser('tClass', { password: 'uat-password-1', emailVerified: true });
// Start from a class with nothing assigned, as seeded (so the script can run more than once).
await classDoc.update({ firstAssignedAt: FieldValue.delete(), assignedModules: [], assignedGames: [], assignedSims: [] });
check('before: CLSTK1 has no firstAssignedAt', !(await classDoc.get()).get('firstAssignedAt'));

const browser = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
await ctx.route('**/js/auth-core.js', async (route) => {
  const res = await route.fetch();
  let js = await res.text();
  js = js.replace('signInWithEmailAndPassword, sendPasswordResetEmail,', 'signInWithEmailAndPassword, sendPasswordResetEmail, connectAuthEmulator,')
    .replace('getFirestore, doc,', 'getFirestore, connectFirestoreEmulator, doc,')
    .replace('const db = getFirestore(app);', `const db = getFirestore(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
connectFirestoreEmulator(db, '127.0.0.1', 8080);
window.__emuSignIn = (e, p) => signInWithEmailAndPassword(auth, e, p);`);
  await route.fulfill({ response: res, body: js, headers: { ...res.headers(), 'content-type': 'text/javascript' } });
});
// firebase.json rewrites / to /dashboard/index.html, where a signed-in teacher lands (/#class).
await ctx.route((u) => u.pathname === '/', async (route) => {
  const res = await route.fetch({ url: new URL('/dashboard/index.html', route.request().url()).href });
  await route.fulfill({ response: res });
});
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`${BASE}/mission-control/`);
await page.waitForFunction(() => typeof window.__emuSignIn === 'function', null, { timeout: 30000 });
await page.evaluate(() => window.__emuSignIn('tclass@school.org', 'uat-password-1'));
// Signing in this way skips the sign-in form's own hand-off, so load Mission Control again:
// a signed-in teacher with a class is sent on to the class dashboard.
await page.waitForTimeout(2000);
await page.goto(`${BASE}/mission-control/`);

async function assignOne() {
  await page.waitForSelector('[data-goto="assign"]', { state: 'attached', timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-goto="assign"]').click());
  // Tick one item that is not ticked yet.
  const card = '#pane-assign [data-item][aria-pressed="false"]:not([disabled])';
  await page.waitForSelector(card, { timeout: 30000 });
  await page.click(card);
  await page.click('#btn-save-assign');
  await page.waitForTimeout(2500);
}

await assignOne();
const first = (await classDoc.get()).get('firstAssignedAt');
check('first assignment sets firstAssignedAt (a server timestamp)', !!(first && first.toMillis && Math.abs(first.toMillis() - Date.now()) < 120000), first && first.toDate().toISOString());

await page.waitForTimeout(1500);
await page.goto(`${BASE}/mission-control/`);
await assignOne();
const snap = await classDoc.get();
const second = snap.get('firstAssignedAt');
const arrays = ['assignedModules', 'assignedGames', 'assignedSims'].reduce((n, k) => n + (snap.get(k) || []).length, 0);
check('a second assignment saves (two items now)', arrays === 2, `${arrays} items assigned`);
check('a second assignment leaves firstAssignedAt unchanged', !!second && second.isEqual(first));

await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
