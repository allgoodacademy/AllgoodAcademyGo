// UAT (AA-38 audio): Privacy & Security with the REAL manifest and Jodi clips, in Chromium.
// Firebase and every outside host are blocked (window.AuthCore and logCaseAttempt are
// stubbed): audio needs neither, and nothing is written anywhere.
//
//   python3 -m http.server 5066 --bind 127.0.0.1 --directory public
//   node scripts/uat/ps-audio.cjs                   (BASE=http://127.0.0.1:5066 by default)
//
// Checks: the start card appears; Listen plays c1.intro's clip; the speaker toggle stops it;
// a full Read-mode run shows a Hear button on every Jodi line and each one plays its own clip
// (all 38 ids reached across the runs); every clip in the manifest loads in the browser; in
// Listen mode Case 7 plays c7.a.<Case 1 answer> and then c7.b.<Case 4a answer>. Exits 1 on any failure.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const REPO = path.join(__dirname, '..', '..');
const BASE = process.env.BASE || 'http://127.0.0.1:5066';
const MANIFEST = JSON.parse(fs.readFileSync(path.join(REPO, 'public/assets/audio/privacy-security/manifest.json'), 'utf8'));
const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const audio = (page) => page.evaluate(() => { const a = document.querySelector('#jodi-audio'); return { paused: a.paused, src: a.currentSrc.replace(location.origin, ''), t: a.currentTime }; });
const STUB = () => { window.logCaseAttempt = () => {}; window.AuthCore = { saveModuleProgress() {}, startSession() {}, recordContinuityEntry() {}, submitCourseFeedback() {} }; };

async function newPage(browser, voice) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  await ctx.addInitScript(STUB);
  if (voice) await ctx.addInitScript((v) => localStorage.setItem('aa_jodi_voice', v), voice);
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '/jsh/digital-decisions-lab/privacy-security/');
  await page.waitForFunction(() => !document.querySelector('#voice').hidden || document.readyState === 'complete');
  await sleep(500);
  return { ctx, page, errors };
}
const next = async (page, n) => { await page.waitForSelector(`#page-${n} .next:not([hidden])`, { timeout: 60000 }); await page.click(`#page-${n} [data-from]`); await sleep(400); };
// Plays through. `a` = answers; `torch` = 'deny' to reach c3.torch; `perms` right count; flags.
async function play(page, a) {
  await page.click(`[data-q="c1"] [data-v="${a.c1}"]`); await next(page, 1);
  for (let i = 0; i < 5; i++) { await page.click('#sort-btns [data-call="scam"]'); if (i < 4) await page.click('[data-sort-next]'); }
  await next(page, 2);
  for (const [p, v] of Object.entries(a.perms)) await page.click(`#perms .prow[data-p="${p}"] [data-a="${v}"]`);
  await page.click('#perm-check'); await next(page, 3);
  await page.click(`[data-q="c4"] [data-v="${a.c4}"]`); await page.waitForSelector('#c4-more:not([hidden])');
  await page.click(`[data-q="c4b"] [data-v="${a.c4b}"]`); await next(page, 4);
  for (const f of a.flags) await page.click(`#fish [data-f="${f}"]`);
  await page.click('#fish-check'); await page.waitForSelector('#c5-more:not([hidden])');
  await page.click(`[data-q="c5b"] [data-v="${a.c5b}"]`); await next(page, 5);
  await page.click(`[data-q="c6"] [data-v="${a.c6}"]`); await next(page, 6);
}
const RIGHT = { camera: 'deny', torch: 'allow', contacts: 'deny', location: 'deny', mic: 'deny' };
const RUNS = [
  { c1: 'one', perms: RIGHT, c4: 'clever', c4b: 'x2', flags: ['school', 'alone', 'where'], c5b: 'who', c6: 'out' },
  { c1: 'few', perms: { ...RIGHT, torch: 'deny' }, c4: 'words', c4b: 'way', flags: ['school'], c5b: 'block', c6: 'close' },
  { c1: 'each', perms: { ...RIGHT, camera: 'allow' }, c4: 'same', c4b: 'x10', flags: ['school', 'alone', 'where', 'phone'], c5b: 'ignore', c6: 'leave' },
  { c1: 'few', perms: { ...RIGHT, camera: 'allow', mic: 'allow' }, c4: 'words', c4b: 'way', flags: ['school', 'phone'], c5b: 'block', c6: 'out' },
];

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

  // 1. Start card → Listen plays c1.intro; the toggle stops it.
  let { ctx, page, errors } = await newPage(browser);
  check('start card shows with the manifest deployed', await page.isVisible('#start'));
  await page.click('.start-btn[data-mode="listen"]'); await sleep(800);
  let a = await audio(page);
  check('Listen plays c1.intro', !a.paused && a.src === MANIFEST['c1.intro'], a.src);
  await page.click('#voice'); await sleep(300);
  a = await audio(page);
  check('the speaker toggle stops it', a.paused, JSON.stringify(a));
  check('toggle reads Read', (await page.textContent('#sndlab')) === 'Read');
  await ctx.close();

  // 2. Read mode, four runs: Hear on every line, and each plays its own clip.
  const heard = new Set();
  for (const run of RUNS) {
    ({ ctx, page, errors } = await newPage(browser, 'read'));
    await play(page, run);
    const rows = await page.$$eval('.jodi[data-line]', (r) => r.map((x) => [x.dataset.line, !x.querySelector('.hear').hidden]));
    const missing = rows.filter(([, has]) => !has).map(([id]) => id);
    check(`run ${run.c1}/${run.c4}: a Hear button on every Jodi line (${rows.length})`, !missing.length, missing.join(', '));
    for (const [id] of rows) {
      await page.click(`.jodi[data-line="${id}"] .hear`); await sleep(250);
      const s = await audio(page);
      if (s.src === MANIFEST[id] && !s.paused) heard.add(id);
      else check(`Hear ${id} plays its own clip`, false, JSON.stringify(s));
    }
    check(`run ${run.c1}/${run.c4}: no page errors`, !errors.length, errors.join(' | '));
    await ctx.close();
  }
  const never = Object.keys(MANIFEST).filter((id) => !heard.has(id) && !id.startsWith('live.'));   // live.* play on the live board only
  check(`Hear played all 38 lines across the runs (${heard.size})`, !never.length, never.join(', '));

  // 3. Every clip in the manifest loads and decodes.
  ({ ctx, page } = await newPage(browser, 'read'));
  const bad = await page.evaluate(async (m) => {
    const out = [];
    for (const [id, src] of Object.entries(m)) {
      const ok = await new Promise((res) => { const el = new Audio(); el.preload = 'auto'; el.oncanplaythrough = () => res(el.duration > 1); el.onerror = () => res(false); el.src = src; el.load(); setTimeout(() => res(false), 8000); });
      if (!ok) out.push(id);
    }
    return out;
  }, MANIFEST);
  check('every clip in the manifest loads in the browser', !bad.length, bad.join(', '));
  await ctx.close();

  // 4. Listen mode: Case 7 plays the student's pair, a then b.
  for (const [c1, c4] of [['one', 'clever'], ['each', 'same']]) {
    ({ ctx, page } = await newPage(browser, 'listen'));
    await page.evaluate(() => { const a = document.querySelector('#jodi-audio'); a.muted = true; a.playbackRate = 16; window.__played = []; a.addEventListener('play', () => window.__played.push(a.currentSrc.replace(location.origin, ''))); });
    await play(page, { ...RUNS[0], c1, c4 });
    await page.waitForFunction(() => window.__played.length && document.querySelector('#jodi-audio').ended, null, { timeout: 60000 }).catch(() => {});
    await sleep(3000);
    const played = await page.evaluate(() => window.__played);
    const tail = played.slice(-2);
    check(`Listen, Case 7 (${c1}/${c4}) plays c7.a.${c1} then c7.b.${c4}`, tail[0] === MANIFEST[`c7.a.${c1}`] && tail[1] === MANIFEST[`c7.b.${c4}`], tail.join(' → '));
    await ctx.close();
  }

  await browser.close();
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
