// UAT (AA-50 audio): Digital Citizenship with the REAL manifest and Jodi clips, in Chromium.
// Firebase and every outside host are blocked (window.AuthCore and logCaseAttempt are
// stubbed): audio needs neither, and nothing is written anywhere.
//
//   python3 -m http.server 5066 --bind 127.0.0.1 --directory public
//   node scripts/uat/dc-audio.cjs                   (BASE=http://127.0.0.1:5066 by default)
//
// Checks: the start card appears; Listen plays c1.intro's clip; the speaker toggle stops it;
// four Read-mode runs show a Hear button on every Jodi line and each one plays its own clip
// (all 52 ids reached across the runs); every clip in the manifest loads in the browser; in
// Listen mode Case 7 plays c7.a.<Case 1 answer> and then c7.b.<Case 3 prediction>. Exits 1 on any failure.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const REPO = path.join(__dirname, '..', '..');
const BASE = process.env.BASE || 'http://127.0.0.1:5066';
const MANIFEST = JSON.parse(fs.readFileSync(path.join(REPO, 'public/assets/audio/digital-citizenship/manifest.json'), 'utf8'));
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
  await page.goto(BASE + '/jsh/digital-decisions-lab/digital-citizenship/');
  await page.waitForFunction(() => !document.querySelector('#voice').hidden || document.readyState === 'complete');
  await sleep(500);
  if (voice && await page.isVisible('#start')) await page.click(`.start-btn[data-mode="${voice}"]`);
  return { ctx, page, errors };
}
const next = async (page, n) => { await page.waitForSelector(`#page-${n} .next:not([hidden])`, { timeout: 120000 }); await page.click(`#page-${n} [data-from]`); await sleep(400); };
const pick = async (page, q, v) => { await page.click(`[data-q="${q}"] [data-v="${v}"]`); await page.waitForFunction(([qq, vv]) => document.querySelector(`[data-q="${qq}"] [data-v="${vv}"]`).getAttribute('aria-pressed') === 'true', [q, v]); };
// Plays through all seven Cases with the answers in `a` (data-v per question).
async function play(page, a) {
  await pick(page, 'c1', a.c1); await next(page, 1);
  await pick(page, 'c2a', a.c2a); await page.waitForSelector('#c2-more:not([hidden])', { timeout: 120000 });
  await pick(page, 'c2b', a.c2b); await next(page, 2);
  await pick(page, 'c3', a.c3);
  for (const k of ['real', 'other', 'fake']) { await page.waitForSelector(`#srcs [data-look="${k}"]:not([disabled])`, { timeout: 120000 }); await page.click(`#srcs [data-look="${k}"]`); await page.waitForSelector(`#srcs [data-s="${k}"] .res`, { timeout: 120000 }); }
  await next(page, 3);
  await pick(page, 'c4a', a.c4a);
  for (let i = 1; i <= 3; i++) { await page.waitForSelector('#trace-back:visible', { timeout: 120000 }).catch(() => {}); await page.click('#trace-back'); await page.waitForFunction((n) => document.querySelectorAll('#trace2 .hop').length >= n, i, { timeout: 120000 }); }
  await page.waitForSelector('#c4-more:not([hidden])', { timeout: 120000 });
  await pick(page, 'c4b', a.c4b); await page.waitForSelector('#c4-slide:not([hidden])', { timeout: 120000 });
  await pick(page, 'c4c', a.c4c); await next(page, 4);
  await pick(page, 'c5a', a.c5a);
  for (const k of ['ask', 'irs', 'img']) { await page.click(`#checks [data-run="${k}"]`); await page.waitForSelector(`#checks [data-c="${k}"] .res`, { timeout: 120000 }); }
  await page.waitForSelector('#c5-more:not([hidden])', { timeout: 120000 });
  await pick(page, 'c5b', a.c5b); await next(page, 5);
  await pick(page, 'c6a', a.c6a); await page.waitForSelector('#c6-more:not([hidden])', { timeout: 120000 });
  await pick(page, 'c6b', a.c6b); await next(page, 6);
}
// Four runs that between them reach every one of the 52 lines.
const RUNS = [
  { c1: 'looks', c2a: 'about', c2b: 'district', c3: 'all', c4a: 'yes', c4b: 'share', c4c: 'filter', c5a: 'real', c5b: 'private', c6a: 'report', c6b: 'block' },
  { c1: 'top', c2a: 'looks', c2b: 'replies', c3: 'some', c4a: 'no', c4b: 'credit', c4c: 'email', c5a: 'fake', c5b: 'comment', c6a: 'mute', c6b: 'mute' },
  { c1: 'check', c2a: 'newtab', c2b: 'repost', c3: 'none', c4a: 'yes', c4b: 'crop', c4c: 'engine', c5a: 'cant', c5b: 'reshare', c6a: 'answer', c6b: 'answer' },
  { c1: 'top', c2a: 'newtab', c2b: 'district', c3: 'cant', c4a: 'no', c4b: 'share', c4c: 'filter', c5a: 'cant', c5b: 'private', c6a: 'leave', c6b: 'block' },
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
    check(`run ${run.c1}/${run.c3}: a Hear button on every Jodi line (${rows.length})`, !missing.length, missing.join(', '));
    for (const [id] of rows) {
      await page.click(`.jodi[data-line="${id}"] .hear`); await sleep(250);
      const s = await audio(page);
      if (s.src === MANIFEST[id] && !s.paused) heard.add(id);
      else check(`Hear ${id} plays its own clip`, false, JSON.stringify(s));
    }
    check(`run ${run.c1}/${run.c3}: no page errors`, !errors.length, errors.join(' | '));
    await ctx.close();
  }
  const never = Object.keys(MANIFEST).filter((id) => !heard.has(id));
  check(`Hear played all ${Object.keys(MANIFEST).length} lines across the runs (${heard.size})`, !never.length && heard.size === 52, never.join(', '));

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
  for (const [c1, c3] of [['looks', 'all'], ['check', 'cant']]) {
    ({ ctx, page } = await newPage(browser, 'listen'));
    await page.evaluate(() => { const a = document.querySelector('#jodi-audio'); a.muted = true; a.playbackRate = 16; window.__played = []; a.addEventListener('play', () => window.__played.push(a.currentSrc.replace(location.origin, ''))); });
    await play(page, { ...RUNS[0], c1, c3 });
    await sleep(1500);
    await page.waitForFunction(() => document.querySelector('#jodi-audio').ended || document.querySelector('#jodi-audio').paused, null, { timeout: 60000 }).catch(() => {});
    await sleep(1500);
    const played = await page.evaluate(() => window.__played);
    const tail = played.slice(-2);
    check(`Listen, Case 7 (${c1}/${c3}) plays c7.a.${c1} then c7.b.${c3}`, tail[0] === MANIFEST[`c7.a.${c1}`] && tail[1] === MANIFEST[`c7.b.${c3}`], tail.join(' → '));
    await ctx.close();
  }

  await browser.close();
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
