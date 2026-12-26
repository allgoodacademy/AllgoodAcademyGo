// UAT (AA-83): The Dig with Jodi's REAL manifest and clips, in Chromium. Firebase and every
// outside host are blocked, and /js/auth-core.js and /js/telemetry.js are replaced by a stub that
// records Telemetry.track calls: audio needs neither, and nothing is written anywhere.
//
//   python3 -m http.server 5067 --bind 127.0.0.1 --directory public
//   node scripts/uat/dig-audio.cjs                  (BASE=http://127.0.0.1:5067 by default)
//   AXE=/path/to/axe.min.js SHOTS=docs/pr-assets/the-dig-voice node scripts/uat/dig-audio.cjs
//
// Checks: the start card's voice row (Listen by default); Listen plays intro.1 → intro.5 in order
// and the film moves on when a clip ends (not on its timers), with Jodi's mouth moving; the
// toggle stops a line; a Hear button plays its own clip; a reveal plays c1.hit for a matched
// guess and c2.miss for an unmatched one; the group rules on the guess screens; the dig report
// (the before-and-after box's line, then mesa.some) and the send-off; audio_mode on a pick and on the toggle; reduced motion keeps her mouth still;
// a 404 manifest gives the plain Read-only sim; no guess screen scrolls at 1366×650; a
// keyboard-only run end to end; axe on every screen (if AXE is set). Exits 1 on any failure.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const REPO = path.join(__dirname, '..', '..');
const BASE = process.env.BASE || 'http://127.0.0.1:5067';
const URL_ = BASE + '/simulations/the-dig/';
const MANIFEST = JSON.parse(fs.readFileSync(path.join(REPO, 'public/assets/audio/the-dig/manifest.json'), 'utf8'));
const AXE = process.env.AXE ? fs.readFileSync(process.env.AXE, 'utf8') : null;
const SHOTS = process.env.SHOTS ? path.resolve(REPO, process.env.SHOTS) : null;
const RIGHT = ['no', 'bottom', 'stone', 'sea', 'ext', 'younger'];
const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STUB = 'window.Telemetry={init(){},track(n,m){(window.__tracks=window.__tracks||[]).push([n,m])},step(){},complete(){},restart(){}};window.AuthCore={anonymousSessionOnly(){return Promise.resolve()}};';
const audio = (page) => page.evaluate(() => { const a = document.querySelector('#jodi-audio'); return { paused: a.paused, src: a.currentSrc.replace(location.origin, ''), id: window.__played && window.__played[window.__played.length - 1] }; });
const idOf = (src) => Object.keys(MANIFEST).find((k) => MANIFEST[k] === src) || null;

async function open(browser, { voice, manifest404, reduced, viewport, rate } = {}) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 1366, height: 650 }, deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await ctx.route('**/*', (r) => {
    const u = r.request().url();
    if (!u.startsWith(BASE)) return r.abort();
    if (/\/js\/(auth-core|telemetry)\.js$/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: STUB });
    if (manifest404 && u.includes('/assets/audio/the-dig/manifest.json')) return r.fulfill({ status: 404, body: 'not found' });
    return r.continue();
  });
  if (voice) await ctx.addInitScript((v) => localStorage.setItem('aa_jodi_voice', v), voice);
  await ctx.addInitScript((rt) => {
    window.__played = [];
    document.addEventListener('play', (e) => { const a = e.target; if (rt) a.playbackRate = rt; window.__played.push(a.currentSrc.replace(location.origin, '')); }, true);
  }, rate || 0);
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(URL_);
  await sleep(700);
  return { ctx, page, errors };
}
async function axe(page, label) {
  if (!AXE) return;
  await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`));
  check(`axe: ${label}`, !r.length, r.join('; '));
}
async function shot(page, name) { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); } }
const pickOpt = (page, name, v) => page.click(`label:has(> input[name=${name}][value="${v}"])`);
const guess = async (page, v) => { await pickOpt(page, 'g', v); await page.click('#lock'); await sleep(400); };

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

  // 1. Start card, then the intro in Listen mode (clips played at 3× so the walk is quick).
  let { ctx, page, errors } = await open(browser, { rate: 3 });
  check('the voice row shows on the start card', await page.isVisible('#vrow'));
  check('it starts on Listen (no saved choice)', await page.isChecked('input[name=vv][value=listen]'));
  check('the speaker toggle shows, pressed', await page.getAttribute('#voice', 'aria-pressed') === 'true' && await page.isVisible('#voice'));
  await axe(page, 'start card');
  await shot(page, 'start-1366');
  await pickOpt(page, 'vv', 'read'); await pickOpt(page, 'vv', 'listen');
  let tracks = await page.evaluate(() => window.__tracks || []);
  check('a pick on the card sends audio_mode', JSON.stringify(tracks.filter((t) => t[0] === 'audio_mode')) === JSON.stringify([['audio_mode', { mode: 'read' }], ['audio_mode', { mode: 'listen' }]]), JSON.stringify(tracks));
  check('the pick is saved as aa_jodi_voice', await page.evaluate(() => localStorage.getItem('aa_jodi_voice')) === 'listen');
  await page.click('#go');
  await sleep(250);
  check('Jodi is in the caption bar', await page.isVisible('#fjodi img'));
  check('her mouth moves while intro.1 plays', await page.evaluate(() => document.querySelector('#fjodi').classList.contains('talk')));
  await shot(page, 'intro-1366');
  await axe(page, 'intro film');
  const t0 = Date.now();
  await page.waitForFunction(() => document.querySelector('#cap').textContent.startsWith('Well hey there'), null, { timeout: 8000 });
  const first = Date.now() - t0;
  // intro.1 lasts 4.3 s; at 3× it ends in about 1.4 s, then a 600 ms beat. The Read timer is 3.8 s.
  check('the film moves on when intro.1 ends, not on its 3.8 s timer', first < 3300, `${first} ms`);
  for (const [k, start] of [[3, 'See those stripes'], [4, 'Plants and animals'], [5, 'That somebody is you']]) {
    await page.waitForFunction((s) => document.querySelector('#cap').textContent.startsWith(s), start, { timeout: 12000 });
    if (k === 3) {
      await sleep(200);
      await page.click('#voice'); await sleep(200);
      const a = await audio(page);
      check('the toggle stops intro.3 mid-line', a.paused && await page.getAttribute('#voice', 'aria-pressed') === 'false', JSON.stringify(a));
      check('…and her mouth stops', !(await page.evaluate(() => document.querySelector('#fjodi').classList.contains('talk'))));
      tracks = await page.evaluate(() => window.__tracks || []);
      check('the toggle sends audio_mode read', JSON.stringify(tracks[tracks.length - 1]) === JSON.stringify(['audio_mode', { mode: 'read' }]));
      await page.click('#voice'); await sleep(150);
      check('on again: intro.3 plays', idOf((await audio(page)).src) === 'intro.3');
    }
  }
  await sleep(2500);
  const order = (await page.evaluate(() => window.__played)).map(idOf).filter((x, i, a) => x !== a[i - 1]);
  check('Listen plays intro.1 → intro.5 in order', JSON.stringify(order) === JSON.stringify(['intro.1', 'intro.2', 'intro.3', 'intro.4', 'intro.5']), order.join(' '));
  check('the caption shows intro.5', (await page.textContent('#cap')) === 'That somebody is you. Read this wall like a scientist: guess first, then check the rock.');

  // 2. Cases (Mixed ages): setups auto-play; a matched and an unmatched reveal.
  await page.click('#filmgo'); await page.waitForSelector('.wwall');   // AA-221: the warm-up wall comes first
  for (const w of ['gray', 'green', 'tan']) await page.click(`[data-w="${w}"]`);
  check('the warm-up wall is silent', (await audio(page)).paused);
  await page.click('#warmgo'); await sleep(400);
  check('Mixed ages: Case 1 opens with c1.setup', idOf((await audio(page)).src) === 'c1.setup');
  await guess(page, RIGHT[0]);
  check('a matched guess plays c1.hit', idOf((await audio(page)).src) === 'c1.hit');
  await shot(page, 'reveal-1366');
  await axe(page, 'reveal');
  await page.click('.jodi .hear'); await sleep(150);
  check('the take\'s Hear button stops it while it plays', (await audio(page)).paused);
  await page.click('.jodi .hear'); await sleep(250);
  let a = await audio(page);
  check('the take\'s Hear button plays its own clip', !a.paused && idOf(a.src) === 'c1.hit', a.src);
  await page.click('#next'); await sleep(400);
  await guess(page, 'top');
  check('an unmatched guess plays c2.miss', idOf((await audio(page)).src) === 'c2.miss');
  for (let k = 2; k < 6; k++) {
    await page.click('#next'); await sleep(350);
    a = await audio(page);
    check(`Mixed ages: Case ${k + 1} opens with c${k + 1}.setup`, idOf(a.src) === `c${k + 1}.setup` && !a.paused);
    await guess(page, RIGHT[k]);
    check(`Case ${k + 1}: c${k + 1}.hit`, idOf((await audio(page)).src) === `c${k + 1}.hit`);
  }
  // 3. Red Mesa: the right order, places and reason → the before-and-after box's own line (AA-221), never mesa.all.
  await page.click('#next'); await sleep(400);
  for (const n of [1, 2, 3, 4]) await page.click(`.ord button[data-n="${n}"]`);
  await page.click('#cn');
  for (const [n, v] of [[1, 'water'], [2, 'land'], [3, 'water']]) await page.click(`.env button[data-n="${n}"][data-v="${v}"]`);
  await page.click('#cn'); await pickOpt(page, 'g', 'layers'); await page.click('#cn'); await sleep(300);
  a = await audio(page);
  check('the dig report plays warm.both', idOf(a.src) === 'warm.both' && !a.paused, a.src);
  await page.click('.ba .hear'); await sleep(150); check('its Hear button stops it', (await audio(page)).paused);
  // Not yet: the box's line, then mesa.some by itself when it ends.
  await page.click('#again'); for (const n of [4, 3, 2, 1]) await page.click(`.ord button[data-n="${n}"]`);
  await page.click('#cn'); for (const [n, v] of [[1, 'water'], [2, 'land'], [3, 'water']]) await page.click(`.env button[data-n="${n}"][data-v="${v}"]`);
  await page.click('#cn'); await pickOpt(page, 'g', 'layers'); await page.click('#cn'); await sleep(300);
  check('not yet: warm.notyet plays', idOf((await audio(page)).src) === 'warm.notyet');
  const next = await page.waitForFunction(() => /mesa-some/.test((window.__played || []).slice(-1)[0] || ''), null, { timeout: 8000 }).then(() => true, () => false);
  check('…then mesa.some, on its own', next); check('mesa.all never plays', !(await page.evaluate(() => window.__played)).some((x) => /mesa-all/.test(x)));
  await page.click('#fin'); await sleep(300);
  check('the wrap screen plays wrap.send', idOf((await audio(page)).src) === 'wrap.send');
  check('the send-off sits under "You read the wall."', (await page.textContent('.digwrap .send span')) === 'Next time you pass a striped hillside or a road cut, look close. It\'s a book, and now you can read it.');
  await axe(page, 'wrap');
  check('no page errors (run 1)', !errors.length, errors.join(' | '));
  await ctx.close();

  // 4. Group rules: Grades 6 to 8 hears no setup; Grades 3 to 5 hears Case 1's; Read plays nothing.
  for (const [lv, want] of [['builder', null], ['explorer', 'c1.setup']]) {
    ({ ctx, page } = await open(browser));
    await pickOpt(page, 'lv', lv); await page.click('#skip'); await sleep(400);
    a = await audio(page);
    check(`${lv}: Case 1's guess screen ${want ? 'plays its setup' : 'stays quiet'}`, want ? idOf(a.src) === want && !a.paused : a.paused && !a.src, JSON.stringify(a));
    if (want) { await page.click('.trow .hear'); await sleep(200); check(`${lv}: Hear on the playing setup stops it`, (await audio(page)).paused); }
    await page.click('.trow .hear'); await sleep(250);
    a = await audio(page);
    check(`${lv}: the setup's Hear button plays c1.setup`, idOf(a.src) === 'c1.setup' && !a.paused);
    if (lv === 'builder') {
      // A wrong guess on Case 1: c1.miss (everyone hears the takes).
      await pickOpt(page, 'g', 'same'); await page.click('#lock'); await sleep(300);
      check('builder: an unmatched guess plays c1.miss', idOf((await audio(page)).src) === 'c1.miss');
    }
    await ctx.close();
  }
  ({ ctx, page } = await open(browser, { voice: 'read' }));
  check('a saved Read starts the card on Read', await page.isChecked('input[name=vv][value=read]') && await page.getAttribute('#voice', 'aria-pressed') === 'false');
  await page.click('#go'); await sleep(600);
  check('Read: the intro is silent', (await audio(page)).paused);
  check('Read: her mouth stays still', !(await page.evaluate(() => document.querySelector('#fjodi').classList.contains('talk'))));
  await page.click('#fhear'); await sleep(250);
  a = await audio(page);
  check('Read: the caption bar\'s Hear plays intro.1', idOf(a.src) === 'intro.1' && !a.paused);
  await ctx.close();

  // 5. Reduced motion: she speaks, her mouth doesn't move.
  ({ ctx, page } = await open(browser, { reduced: true }));
  await page.click('#go'); await sleep(300);
  a = await audio(page);
  check('reduced motion: intro.1 plays, mouth still', idOf(a.src) === 'intro.1' && !(await page.evaluate(() => document.querySelector('#fjodi').classList.contains('talk'))));
  await ctx.close();

  // 6. No manifest: the plain Read-only sim.
  ({ ctx, page, errors } = await open(browser, { manifest404: true }));
  check('404 manifest: no voice row', !(await page.isVisible('#vrow')));
  check('404 manifest: no toggle', !(await page.isVisible('#voice')));
  await page.click('#go'); await sleep(300);
  check('404 manifest: no Hear in the caption bar', !(await page.isVisible('#fhear')));
  check('404 manifest: the intro runs on its timers', (await audio(page)).paused);
  await page.click('#filmgo'); await page.click('#warmskip'); await sleep(300);
  await guess(page, RIGHT[0]);
  check('404 manifest: no Hear buttons anywhere', (await page.locator('.hear:visible').count()) === 0);
  check('no page errors (404 manifest)', !errors.length, errors.join(' | '));
  await ctx.close();

  // 7. No guess screen scrolls at 1366×650 (Mixed ages, all six, with the Hear button).
  ({ ctx, page } = await open(browser, { voice: 'read' }));
  await page.click('#skip'); await sleep(300);
  for (let k = 0; k < 6; k++) {
    const sc = await page.evaluate(() => { const b = document.querySelector('#pbody'); return [b.scrollHeight, b.clientHeight]; });
    check(`Case ${k + 1}'s guess screen fits at 1366×650`, sc[0] <= sc[1] + 1, sc.join(' / '));
    await guess(page, RIGHT[k]); await page.click('#next'); await sleep(300);
  }
  await ctx.close();

  // 8. Phone (390×780): screenshots, nothing wider than the screen.
  if (SHOTS) {
    ({ ctx, page } = await open(browser, { viewport: { width: 390, height: 780 }, rate: 0.5 }));
    await page.evaluate(() => document.querySelector('#vrow').scrollIntoView({ block: 'center' })); await sleep(200);
    await shot(page, 'start-390');
    await page.click('#go'); await sleep(400); await shot(page, 'intro-390');
    await page.click('#filmgo'); await page.click('#warmskip'); await sleep(300); await guess(page, RIGHT[0]);
    await page.evaluate(() => document.querySelector('.jodi').scrollIntoView({ block: 'center' })); await sleep(200);
    await shot(page, 'reveal-390');
    await ctx.close();
  }
  for (const vp of [{ width: 390, height: 780 }, { width: 1366, height: 650 }]) {
    ({ ctx, page } = await open(browser, { viewport: vp }));
    await page.click('#go'); await sleep(300);
    const wide = await page.evaluate(() => { const c = document.querySelector('#cap'), r = c.getBoundingClientRect(), j = document.querySelector('#fjodi').getBoundingClientRect(); return { over: document.documentElement.scrollWidth > innerWidth, capLeft: r.left, jodiRight: j.right, clipped: c.scrollWidth > c.clientWidth + 1 }; });
    check(`${vp.width}px: the caption clears Jodi and isn't clipped`, !wide.over && wide.capLeft >= wide.jodiRight && !wide.clipped, JSON.stringify(wide));
    await ctx.close();
  }

  // 9. Keyboard only, end to end (Grades 3 to 5, Listen).
  ({ ctx, page, errors } = await open(browser));
  const tabTo = async (sel, max = 80) => {
    for (let i = 0; i < max; i++) { if (await page.evaluate((s) => document.activeElement && document.activeElement.matches(s), sel)) return true; await page.keyboard.press('Tab'); }
    return false;
  };
  let ok = await tabTo('input[name=lv]');
  await page.keyboard.press('ArrowRight'); // Mixed ages is checked; the arrow wraps round to Grades 3 to 5
  check('keyboard: Grades 3 to 5 picked', await page.isChecked('input[name=lv][value=explorer]'));
  ok = ok && await tabTo('input[name=vv]');
  ok = ok && await tabTo('#go'); await page.keyboard.press('Enter'); await sleep(400);
  ok = ok && await tabTo('#pause'); await page.keyboard.press('Enter'); await sleep(150);
  const paused = (await audio(page)).paused;
  await page.keyboard.press('Enter'); await sleep(150);
  check('keyboard: Pause pauses her line, Play resumes it', paused && !(await audio(page)).paused);
  ok = ok && await tabTo('#filmgo'); await page.keyboard.press('Enter'); await sleep(400);
  await sleep(3200); ok = ok && await tabTo('#warmskip'); await page.keyboard.press('Enter'); await sleep(400);   // the warm-up wall, skipped (its saved place never answers here)
  for (let k = 0; k < 5 && ok; k++) {
    await page.keyboard.press(['a', 'b', 'c', 'd'][await page.evaluate((v) => [...document.querySelectorAll('input[name=g]')].findIndex((r) => r.value === v), RIGHT[k])]);
    ok = ok && await tabTo('#lock'); await page.keyboard.press('Enter'); await sleep(300);
    ok = ok && await tabTo('.jodi .hear'); await page.keyboard.press('Enter'); await sleep(150);
    ok = ok && await tabTo('#next'); await page.keyboard.press('Enter'); await sleep(300);
  }
  for (const n of [1, 2, 3, 4]) { ok = ok && await tabTo(`.ord button[data-n="${n}"]`); await page.keyboard.press('Enter'); }
  ok = ok && await tabTo('#cn'); await page.keyboard.press('Enter');
  for (const [n, v] of [[1, 'water'], [2, 'land'], [3, 'water']]) { ok = ok && await tabTo(`.env button[data-n="${n}"][data-v="${v}"]`); await page.keyboard.press('Enter'); }
  ok = ok && await tabTo('#cn'); await page.keyboard.press('Enter');
  ok = ok && await tabTo('input[name=g]'); await page.keyboard.press(['a', 'b', 'c'][await page.evaluate(() => [...document.querySelectorAll('input[name=g]')].findIndex((r) => r.value === 'layers'))]);
  ok = ok && await tabTo('#cn'); await page.keyboard.press('Enter'); await sleep(300);
  ok = ok && await tabTo('#fin'); await page.keyboard.press('Enter'); await sleep(300);
  ok = ok && await tabTo('.digwrap .hear'); await page.keyboard.press('Enter'); await sleep(200);
  check('keyboard only: start card to the send-off, with Hear on the way', ok && idOf((await audio(page)).src) === 'wrap.send' && (await page.evaluate(() => document.documentElement.dataset.mode)) === 'wrap');
  check('no page errors (keyboard run)', !errors.length, errors.join(' | '));
  await ctx.close();

  await browser.close();
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
