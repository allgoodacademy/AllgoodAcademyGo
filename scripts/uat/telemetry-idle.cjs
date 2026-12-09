// UAT (AA-78 honest time): a real lab in Chromium against the Firebase emulators.
// Opens Privacy & Security in Read mode, does Case 1 and Case 2, then leaves the page visible and untouched
// for 30 minutes (Playwright's clock, so it runs in seconds) and reads the session doc back.
// Runs twice: once with this branch's telemetry.js, once with main's (`OLD_TELEMETRY`, a file
// path), to show the difference. Nothing reaches production: auth-core.js is rewritten in
// flight to use the emulators.
//
//   firebase emulators:start --only auth,firestore --project allgood-academy
//   python3 -m http.server 5066 --bind 127.0.0.1 --directory public
//   git show origin/main:public/js/telemetry.js > /tmp/telemetry-main.js
//   OLD_TELEMETRY=/tmp/telemetry-main.js SHOTS=docs/pr-assets/aa-78 node scripts/uat/telemetry-idle.cjs
//
// Pass: on this branch activeMs grows by no more than ~2 minutes over the idle 30, and the
// session doc has no `path`. Exits 1 on any failure.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const REPO = path.join(__dirname, '..', '..');
const BASE = process.env.BASE || 'http://127.0.0.1:5066';
const FS = 'http://127.0.0.1:8080/v1/projects/allgood-academy/databases/(default)/documents';
const MIN = 60 * 1000;
const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const authCore = fs.readFileSync(path.join(REPO, 'public/js/auth-core.js'), 'utf8')
  .replace('const auth = getAuth(app);', "const auth = getAuth(app);\nconnectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });")
  .replace('const db = getFirestore(app);', "const db = getFirestore(app);\nconnectFirestoreEmulator(db, '127.0.0.1', 8080);")
  .replace(/^/, "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\nimport { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n");

async function sessionDoc(id) {
  const r = await fetch(`${FS}/artifacts/allgood-academy/sessions/${id}`, { headers: { Authorization: 'Bearer owner' } });
  if (!r.ok) return null;
  const f = (await r.json()).fields || {};
  return { activeMs: Number(f.activeMs && (f.activeMs.integerValue ?? f.activeMs.doubleValue)), hasPath: 'path' in f, maxStep: Number(f.maxStep && f.maxStep.integerValue), module: f.module && f.module.stringValue };
}

async function run(browser, label, telemetrySrc) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ contentType: 'text/javascript', body: authCore }));
  if (telemetrySrc) await ctx.route('**/js/telemetry.js', (r) => r.fulfill({ contentType: 'text/javascript', body: telemetrySrc }));
  const page = await ctx.newPage();
  await page.clock.install();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '/jsh/digital-decisions-lab/privacy-security/');
  await page.waitForFunction(() => window.Telemetry && window.AuthCore);
  // Read mode (no audio), then Case 1, then Case 2 (sort five messages).
  await page.click('#start [data-mode="read"]');
  await page.click('[data-q="c1"] [data-v="one"]');
  await page.waitForSelector('#page-1 .next:not([hidden])'); await page.click('#page-1 [data-from]');
  for (let i = 0; i < 5; i++) { await page.click('#sort-btns [data-call="scam"]'); if (i < 4) await page.click('[data-sort-next]'); }
  await page.waitForSelector('#page-2 .next:not([hidden])');
  await page.waitForFunction(() => !!window.Telemetry.sessionId);
  // Make sure no audio is playing (the lab's Listen mode would legitimately count).
  await page.evaluate(() => document.querySelectorAll('audio, video').forEach((a) => a.pause()));
  await page.evaluate(() => window.Telemetry.flush());
  await sleep(1500);
  const id = await page.evaluate(() => window.Telemetry.sessionId);
  const before = await sessionDoc(id);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${label}-after-case-2.png`) });
  // Leave it visible and untouched for 30 minutes.
  for (let m = 0; m < 30; m++) { await page.clock.runFor(MIN); }
  await page.evaluate(() => window.Telemetry.flush());
  await sleep(1500);
  const after = await sessionDoc(id);
  await ctx.close();
  return { id, before, after, errors };
}

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    if (process.env.SHOTS) fs.mkdirSync(process.env.SHOTS, { recursive: true });
    const nw = await run(browser, 'branch', null);
    const grew = nw.after.activeMs - nw.before.activeMs;
    console.log(`branch: session ${nw.id}: activeMs ${nw.before.activeMs} after Case 2 → ${nw.after.activeMs} after 30 idle minutes (+${(grew / 1000).toFixed(0)} s)`);
    check('branch: session doc opened and reached Case 2', nw.before && nw.before.maxStep >= 2, JSON.stringify(nw.before));
    check('branch: 30 idle visible minutes add no more than ~2 minutes', grew <= 2 * MIN + 10 * 1000, `+${(grew / 1000).toFixed(0)} s`);
    check('branch: no `path` on the session doc', nw.after && !nw.after.hasPath);
    check('branch: no page errors', nw.errors.length === 0, nw.errors.join(' | '));
    if (process.env.OLD_TELEMETRY) {
      const old = await run(browser, 'main', fs.readFileSync(process.env.OLD_TELEMETRY, 'utf8'));
      const oldGrew = old.after.activeMs - old.before.activeMs;
      console.log(`main:   session ${old.id}: activeMs ${old.before.activeMs} after Case 2 → ${old.after.activeMs} after 30 idle minutes (+${(oldGrew / 1000).toFixed(0)} s)`);
      check('main (for contrast): the same 30 minutes counted in full, with `path`', oldGrew >= 29 * MIN && old.after.hasPath, `+${(oldGrew / 1000).toFixed(0)} s, path ${old.after.hasPath}`);
    }
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r).length;
  console.log(failed ? `${failed} FAILED` : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
