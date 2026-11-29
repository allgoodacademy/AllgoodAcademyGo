// UAT (AA-37 hotfix): Social Intelligence's rating still sends after Restart, and "Send my
// rating" only appears once a star is picked. Runs the real page against the LOCAL emulators.
//
//   node_modules/.bin/firebase emulators:start --only auth,firestore --project allgood-academy
//   python3 -m http.server 5055 --bind 127.0.0.1 --directory public
//   node scripts/uat/si-rating-after-restart.cjs        (BASE=http://127.0.0.1:5055 by default)
//
// auth-core.js has no emulator switch, so it is served with connectAuthEmulator /
// connectFirestoreEmulator added (see the browser-UAT note in docs). It plays to Case 7,
// rates, restarts, plays again and rates again; each send must show the thank-you and write
// exactly one course_feedback doc. Exits 1 on any failure.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const REPO = path.join(__dirname, '..', '..');
const BASE = process.env.BASE || 'http://127.0.0.1:5055';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST)) throw new Error('FIRESTORE_EMULATOR_HOST must point at a local emulator');
const { initializeApp } = require(REPO + '/node_modules/firebase-admin/lib/app');
const { getFirestore } = require(REPO + '/node_modules/firebase-admin/lib/firestore');
initializeApp({ projectId: 'allgood-academy' });
const db = getFirestore();
const authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\nimport { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n" +
  fs.readFileSync(REPO + '/public/js/auth-core.js', 'utf8')
    .replace(/const auth = getAuth\(app\);/, "const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });")
    .replace(/const db = getFirestore\(app\);/, "const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);");
const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function playToCase7(page) {
  const step = async (q, v) => page.click(`[data-q="${q}"] [data-v="${v}"]`);
  const next = async (n) => { await page.waitForSelector(`#page-${n} .next:not([hidden])`, { timeout: 15000 }); await page.click(`#page-${n} [data-from]`); await sleep(300); };
  await step('c1', 'yep'); await next(1);
  await step('c2', 'dm'); await next(2);
  await step('c3', 'dm'); await next(3);
  await step('c4', 'clean'); await page.waitForSelector('#c4-try:not([hidden])'); await step('c4b', 'good'); await next(4);
  await step('c5', 'quiet'); await next(5);
  await step('c6', 'wait'); await page.waitForSelector('[data-q="c6b"] [data-v="calm"]', { timeout: 15000 }); await step('c6b', 'calm'); await next(6);
  await page.waitForSelector('#page-7:not([hidden])');
}
async function rate(page, label, uid, before) {
  check(`${label}: Send hidden before a star`, !(await page.isVisible('#case7-submit-btn')));
  await page.click('#stars [data-star="4"]');
  check(`${label}: Send appears after a star`, await page.isVisible('#case7-submit-btn'));
  await page.fill('#case7-feedback-text', `${label} comment`);
  await page.click('#case7-submit-btn'); await sleep(2500);
  check(`${label}: thanks shows`, await page.isVisible('#case7-thanks'));
  const fb = await db.collection('artifacts/allgood-academy/course_feedback').where('uid', '==', uid).get();
  const mine = fb.docs.map((d) => d.data()).filter((d) => d.feedback === `${label} comment` && d.rating === 4 && d.gameName === 'Social Intelligence');
  check(`${label}: course_feedback doc written`, fb.size === before + 1 && mine.length === 1, `${fb.size} docs`);
  return fb.size;
}
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: authCore }));
  await ctx.route('**/assets/audio/social-intelligence/manifest.json', (r) => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '/jsh/digital-decisions-lab/social-intelligence/');
  let uid = null; for (let i = 0; i < 40 && !uid; i++) { uid = await page.evaluate(() => window.AuthCore && window.AuthCore.auth.currentUser && window.AuthCore.auth.currentUser.uid); await sleep(250); }
  await playToCase7(page);
  let n = await rate(page, 'Fresh visit', uid, 0);
  await page.evaluate(() => window.restartModule()); await sleep(500);
  check('Restart returns to Case 1', (await page.textContent('#header-page-indicator')).trim() === '1 / 7' && await page.isHidden('#page-7'));
  await playToCase7(page);
  n = await rate(page, 'After Restart', uid, n);
  // Enter in the comment box also sends after a restart (delegated keydown)
  await page.evaluate(() => window.restartModule()); await sleep(500);
  await playToCase7(page);
  await page.click('#stars [data-star="4"]');
  await page.fill('#case7-feedback-text', 'Enter key comment');
  await page.press('#case7-feedback-text', 'Enter'); await sleep(2500);
  const fb = await db.collection('artifacts/allgood-academy/course_feedback').where('uid', '==', uid).get();
  check('After a second Restart: Enter in the comment box sends', fb.size === n + 1 && await page.isVisible('#case7-thanks'));
  check('No page errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
