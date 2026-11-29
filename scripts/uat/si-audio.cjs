// UAT (AA-37 audio): Social Intelligence with the REAL manifest and Jodi clips. Runs the page
// against the LOCAL emulators.
//
//   node_modules/.bin/firebase emulators:start --only auth,firestore --project allgood-academy
//   python3 -m http.server 5055 --bind 127.0.0.1 --directory public
//   node scripts/uat/si-audio.cjs                   (BASE=http://127.0.0.1:5055 by default)
//
// Checks: the start card appears; Listen plays c1.intro's clip; the speaker toggle stops it;
// Hear buttons show on lines with a clip, c6.wait included; Listen plays c6.wait; every clip in the
// manifest loads in the browser; Case 7 plays the debrief clip for the student's own Case 1
// answer and Case 2 first move (two different runs). Exits 1 on any failure.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const REPO = path.join(__dirname, '..', '..');
const BASE = process.env.BASE || 'http://127.0.0.1:5055';
const MANIFEST = JSON.parse(fs.readFileSync(path.join(REPO, 'public/assets/audio/social-intelligence/manifest.json'), 'utf8'));
const authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\nimport { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n" +
  fs.readFileSync(path.join(REPO, 'public/js/auth-core.js'), 'utf8')
    .replace(/const auth = getAuth\(app\);/, "const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });")
    .replace(/const db = getFirestore\(app\);/, "const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);");
const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const audio = (page) => page.evaluate(() => { const a = document.querySelector('#jodi-audio'); return { paused: a.paused, src: a.currentSrc.replace(location.origin, '') }; });

async function newPage(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: authCore }));
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '/jsh/digital-decisions-lab/social-intelligence/');
  return { ctx, page, errors };
}
async function playToCase7(page, c1, c2) {
  const step = async (q, v) => page.click(`[data-q="${q}"] [data-v="${v}"]`);
  const next = async (n) => { await page.waitForSelector(`#page-${n} .next:not([hidden])`, { timeout: 20000 }); await page.click(`#page-${n} [data-from]`); await sleep(300); };
  await step('c1', c1); await next(1);
  await step('c2', c2); await next(2);
  await step('c3', 'dm'); await next(3);
  await step('c4', 'clean'); await page.waitForSelector('#c4-try:not([hidden])', { timeout: 20000 }); await step('c4b', 'good'); await next(4);
  await step('c5', 'quiet'); await next(5);
  await step('c6', 'wait');
  const sawWait = await page.waitForFunction((src) => document.querySelector('#jodi-audio').currentSrc.endsWith(src), MANIFEST['c6.wait'], { timeout: 8000 }).then(() => true, () => false);
  await page.waitForSelector('[data-q="c6b"] [data-v="calm"]', { timeout: 20000 }); await step('c6b', 'calm'); await next(6);
  await page.waitForSelector('#page-7:not([hidden])'); await sleep(800);
  return sawWait;
}

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });

  // Run 1: start card, Listen, toggle, Hear buttons, every clip loads, Case 7 = yep + dm
  {
    const { ctx, page, errors } = await newPage(browser);
    await page.waitForSelector('#start:not([hidden])', { timeout: 15000 });
    check('Start card appears with the real manifest', await page.isVisible('#start'));
    await page.click('.start-btn[data-mode="listen"]'); await sleep(800);
    let a = await audio(page);
    check('Listen plays c1.intro', !a.paused && a.src === MANIFEST['c1.intro'], a.src);
    const hear = await page.$$eval('.jodi[data-line]', (rows) => rows.map((r) => [r.dataset.line, !r.querySelector('.hear').hidden]));
    check('Hear buttons show on Case intros', hear.length > 0 && hear.every(([, shown]) => shown), JSON.stringify(hear.slice(0, 2)));
    await page.click('#voice'); await sleep(300);
    a = await audio(page);
    check('Speaker toggle stops it', a.paused && (await page.getAttribute('#voice', 'aria-pressed')) === 'false');
    await page.click('#voice'); await sleep(300); // back to Listen for the run
    const loads = await page.evaluate(async (m) => {
      const bad = [];
      for (const [id, src] of Object.entries(m)) {
        const ok = await new Promise((res) => { const x = new Audio(); x.preload = 'metadata'; x.onloadedmetadata = () => res(x.duration > 0.5); x.onerror = () => res(false); x.src = src; });
        if (!ok) bad.push(id);
      }
      return bad;
    }, MANIFEST);
    check(`All ${Object.keys(MANIFEST).length} clips load in the browser`, loads.length === 0, loads.join(','));
    const sawWait = await playToCase7(page, 'yep', 'dm');
    check('Listen plays c6.wait after "Give it three seconds"', sawWait);
    const waitHear = await page.$eval('.jodi[data-line="c6.wait"] .hear', (b) => !b.hidden);
    check('c6.wait now has a Hear button', waitHear === true);
    a = await audio(page);
    check('Case 7 plays c7.debrief.yep.dm', !a.paused && a.src === MANIFEST['c7.debrief.yep.dm'], a.src);
    check('Case 7 Hear button shows', await page.isVisible('#c7-jodi .hear'));
    check('No page errors (run 1)', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  // Run 2: a different combination (kinda + vent); Listen is remembered per device only, so pick it again
  {
    const { ctx, page, errors } = await newPage(browser);
    await page.waitForSelector('#start:not([hidden])', { timeout: 15000 });
    await page.click('.start-btn[data-mode="listen"]'); await sleep(500);
    await playToCase7(page, 'kinda', 'vent');
    const a = await audio(page);
    check('Case 7 plays c7.debrief.kinda.vent', !a.paused && a.src === MANIFEST['c7.debrief.kinda.vent'], a.src);
    check('No page errors (run 2)', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
