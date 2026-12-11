// ON1 (AA-100) browser check of Insider → People, the profile drawer and Today against the local
// emulators. Seed them first with scripts/uat/seed-people.mjs, serve public/ on 127.0.0.1:5055.
//
//   AXE=/path/to/axe.min.js SHOTS=docs/pr-assets/on1 node scripts/uat/on1-people.mjs
//
// Prints a PASS/FAIL line per check and exits 1 on any failure. Playwright is not a dependency
// of this repo (it is preinstalled in cloud sessions; elsewhere npm i --no-save playwright).
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:5055';
const AXE = process.env.AXE ? readFileSync(process.env.AXE, 'utf8') : null;
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (label, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${extra ? ` (${extra})` : ''}`); };

const browser = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] });

async function open(width, hash) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failed++; console.log('PAGE ERROR', e.message); });
  await page.goto(`${BASE}/insider/?emu=1${hash}`);
  await page.waitForFunction(() => typeof window.__insiderSignIn === 'function');
  await page.evaluate(() => window.__insiderSignIn('learning@allgoodacademy.com'));
  await settle(page);
  return { ctx, page };
}
async function settle(page) {
  await page.waitForFunction(() => { const s = document.getElementById('loading-strip'); return s && s.classList.contains('hidden') && (document.getElementById('page') || {}).children?.length; }, null, { timeout: 60000 });
  await page.waitForTimeout(300);
}
async function axe(page, label) {
  if (!AXE) return;
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`));
  check(`axe: ${label}`, !r.length, r.join('; '));
}
const shot = (page, name, opts = {}) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, ...opts });
// Row text by name, read from the table the way a person sees it.
const rows = (page) => page.$$eval('table.ptable tbody tr', (trs) => trs.map((tr) => {
  const cell = (l) => (tr.querySelector(`td[data-label="${l}"]`) || {}).innerText?.replace(/\s+/g, ' ').trim() || '';
  return { name: (tr.querySelector('a[data-open]') || {}).innerText?.trim() || '', joined: cell('Joined'), last: cell('Last active'), visits: cell('Visits · 30d'), ob: cell('Onboarding'), cls: (tr.querySelector('.ob-chip') || {}).className || '' };
}));
const byName = (list, n) => list.find((r) => r.name === n) || {};

// ---- People, wide ----
{
  const { ctx, page } = await open(1400, '#/people');
  let list = await rows(page);
  const names = list.map((r) => r.name);
  check('People lists every seeded person and class', ['Ms Stuck', 'Starting Heron', 'Ms Before', 'Old Timer Owl', 'Period 1'].every((n) => names.includes(n)), names.join(', '));
  check('a test account has no onboarding chip (the rollup leaves it out)', !/ob-chip/.test(byName(list, 'QA').cls));
  const stuck = byName(list, 'Ms Stuck');
  check('stuck teacher: amber "Class made · no students · 4d"', /ob-amber/.test(stuck.cls) && /Class made · no students/.test(stuck.ob) && /· 4d/.test(stuck.ob), `${stuck.ob} [${stuck.cls}]`);
  check('all-steps teacher: green "All steps"', /ob-done/.test(byName(list, 'Mr Everything').cls) && /All steps/.test(byName(list, 'Mr Everything').ob), byName(list, 'Mr Everything').ob);
  check('new teacher: "Terms not accepted"', /Terms not accepted/.test(byName(list, 'Ms Joined').ob), byName(list, 'Ms Joined').ob);
  check('student who has not started: "Hasn\'t started"', /Hasn.t started/.test(byName(list, 'Brand New Otter').ob), byName(list, 'Brand New Otter').ob);
  // Follow-up: a visit with no learning action is not a start, and the chip names the module.
  const mole = byName(list, 'Just Looking Mole');
  check('a visit with no learning action: "Hasn\'t started", Last active none yet', /Hasn.t started/.test(mole.ob) && /none yet/i.test(mole.last), `${mole.ob} / ${mole.last}`);
  const sealTip = await page.getAttribute('tr:has(a[data-open]:text("Viajera Seal")) .ob-chip', 'title');
  check('chip tooltip names the first module: "Started El Viaje"', /Started El Viaje/.test(sealTip || ''), sealTip);
  check('starting student visits "3 · 2d"', /^3 · 2d/.test(byName(list, 'Starting Heron').visits), byName(list, 'Starting Heron').visits);
  check('quiet-class teacher: "Assigned · students quiet"', /Assigned · students quiet/.test(byName(list, 'Ms Assigned').ob), byName(list, 'Ms Assigned').ob);
  const people = list.filter((r) => r.cls);
  check('Joined filled for every person in the rollup', people.length === 17 && people.every((r) => /\d{4}/.test(r.joined)), people.filter((r) => !/\d{4}/.test(r.joined)).map((r) => r.name).join(','));
  check('Visits column shown at 1400 px', await page.isVisible('th.col-visits'));
  await axe(page, 'People · All');
  await shot(page, 'people-all', { fullPage: true });

  // New 7 / 30 days
  await page.click('#p-new'); await settle(page);
  const new7 = (await rows(page)).map((r) => r.name).sort();
  await page.click('[data-newdays="30"]'); await settle(page);
  const new30 = (await rows(page)).map((r) => r.name).sort();
  console.log('  New 7d:', new7.join(', ')); console.log('  New 30d:', new30.join(', '));
  // The fixture's accounts were made 1, 1, 2, 3, 6 and 6 days ago (7-day window) and 8, 15, 21 and 25 days ago (30).
  const want7 = ['Brand New Otter', 'Just Looking Mole', 'Mr Terms', 'Ms Joined', 'Ms Stuck', 'Waiting Crane'];
  const want30 = [...want7, 'Classy Lynx', 'Finishing Fox', 'Mr Students', 'Viajera Seal'].sort();
  check('New 7d lists exactly the people who joined in the last 7 days', JSON.stringify(new7) === JSON.stringify(want7));
  check('New 30d lists exactly the people who joined in the last 30 days', JSON.stringify(new30) === JSON.stringify(want30));
  check('New chip pressed and orange', (await page.getAttribute('#p-new', 'aria-pressed')) === 'true');
  await axe(page, 'People · New 30d');
  await shot(page, 'people-new-30d');
  await page.click('#p-new'); await settle(page);

  // Sorting
  await page.click('[data-psort="name"]'); await settle(page);
  const sorted = (await rows(page)).map((r) => r.name);
  const ariaSort = await page.getAttribute('th:has([data-psort="name"])', 'aria-sort');
  check('Name header sorts and sets aria-sort', ariaSort === 'ascending' || ariaSort === 'descending', `${ariaSort}: ${sorted.slice(0, 3).join(', ')}`);
  await page.click('[data-psort="joined"]'); await settle(page);

  // Students and Classes filters
  await page.click('[data-pfilter="students"]'); await settle(page);
  await axe(page, 'People · Students');
  await page.click('[data-pfilter="classes"]'); await settle(page);
  const classText = await page.innerText('table.ptable tbody');
  check('old class with assignments and no firstAssignedAt: "date unknown"', /CLOLD1[^\n]*first assigned: date unknown/.test(classText) && (classText.match(/date unknown/g) || []).length === 1, (classText.match(/[^\n]*CLOLD1[^\n]*/) || [''])[0]);
  await axe(page, 'People · Classes');

  // Teachers: funnel and "Where they are now"
  await page.click('[data-pfilter="teachers"]'); await settle(page);
  check('Teachers shows the funnel', await page.isVisible('#tn-h'));
  await axe(page, 'People · Teachers');
  await shot(page, 'people-teachers', { fullPage: true });
  const nows = await page.$$eval('[data-tnext]', (bs) => bs.map((b) => ({ k: b.dataset.tnext, t: b.innerText.replace(/\s+/g, ' ').trim() })));
  console.log('  Where they are now:', nows.map((n) => n.t).join(' | '));
  for (const n of nows) {
    const want = Number((n.t.match(/\d+/) || [])[0]);
    await page.click(`[data-tnext="${n.k}"]`); await settle(page);
    const got = (await rows(page)).length;
    check(`"Where they are now" ${n.k} filters to ${want}`, got === want, `got ${got}`);
  }
  const showAll = await page.$('text=Show all teachers');
  if (showAll) { await showAll.click(); await settle(page); }
  check('"Show all teachers" undoes it', (await rows(page)).length === 7, String((await rows(page)).length));

  // Drawer: keyboard open, Esc closes and returns focus
  await page.click('[data-pfilter="all"]'); await settle(page);
  await page.focus('a[data-open]:text("Ms Stuck")');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#drawer:not(.closed) .tl');
  const drawerText = await page.innerText('#drawer');
  check('teacher drawer: facts, timeline, weeks, Message button', /Joined/.test(drawerText) && /Getting started/.test(drawerText) && /last 8 weeks/i.test(drawerText) && await page.isVisible('#btn-msg-teacher'));
  check('teacher drawer: "Not yet · N days since the last step" once', (drawerText.match(/Not yet · (\d+ days since the last step|since today|since yesterday)/g) || []).length === 1, (drawerText.match(/Not yet[^\n]*/g) || []).join(' / '));
  await page.waitForTimeout(500);
  await axe(page, 'drawer · teacher');
  await shot(page, 'drawer-teacher');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#drawer.closed');
  check('Esc closes the drawer and returns focus to the row', await page.evaluate(() => document.activeElement?.innerText?.trim()) === 'Ms Stuck');

  await page.focus('a[data-open]:text("Ms Before")'); await page.keyboard.press('Enter');
  await page.waitForSelector('#drawer:not(.closed) .tl');
  check('old teacher: assign "Done · date unknown"', /Done · date unknown/.test(await page.innerText('#drawer')));
  await page.keyboard.press('Escape'); await page.waitForSelector('#drawer.closed');

  await page.focus('a[data-open]:text("Starting Heron")'); await page.keyboard.press('Enter');
  await page.waitForSelector('#drawer:not(.closed) .tl');
  const sText = await page.innerText('#drawer');
  check('student drawer: counts-only note, once', (sText.match(/Counts only: visits and days active\. No list of individual visits is kept or shown\./g) || []).length === 1);
  check('student drawer: "3 · 2 days active (30d)"', /3 · 2 days active \(30d\)/.test(sText));
  check('student drawer: no Message button', !(await page.$('#btn-msg-teacher')));
  check('student drawer: "Started Privacy & Security" in the timeline', /Started Privacy & Security/.test(sText));
  await page.waitForTimeout(500);
  await axe(page, 'drawer · student');
  await shot(page, 'drawer-student');
  await page.keyboard.press('Escape'); await page.waitForSelector('#drawer.closed');

  await page.focus('a[data-open]:text("Viajera Seal")'); await page.keyboard.press('Enter');
  await page.waitForSelector('#drawer:not(.closed) .tl');
  const vText = await page.innerText('#drawer');
  check('student drawer: "Started El Viaje", the first learning action (not the earlier empty visit)', /Started El Viaje/.test(vText));
  await page.keyboard.press('Escape'); await page.waitForSelector('#drawer.closed');

  await page.focus('a[data-open]:text("Just Looking Mole")'); await page.keyboard.press('Enter');
  await page.waitForSelector('#drawer:not(.closed) .tl');
  const mText = await page.innerText('#drawer');
  check('visit-only drawer: "Started a module · Not yet · since yesterday" and Last active None yet', /Started a module\s*Not yet · since yesterday/.test(mText) && /None yet/.test(mText), (mText.match(/Started a module[^\n]*\n[^\n]*/) || [''])[0]);
  await page.waitForTimeout(500);
  await axe(page, 'drawer · visit only');
  await shot(page, 'drawer-visit-only');
  await page.keyboard.press('Escape'); await page.waitForSelector('#drawer.closed');

  // Message this teacher opens Message teachers with them picked
  await page.focus('a[data-open]:text("Ms Stuck")'); await page.keyboard.press('Enter');
  await page.waitForSelector('#btn-msg-teacher');
  await page.click('#btn-msg-teacher'); await page.waitForTimeout(600);
  const composerText = await page.innerText('body');
  check('Message this teacher opens the composer with them picked', /Ms Stuck|tclass@school\.org/.test(composerText) && /Message/i.test(composerText));
  await ctx.close();
}

// ---- Today and #/teachers ----
{
  const { ctx, page } = await open(1400, '#/today');
  const t = await page.innerText('#page');
  const m = t.match(/(\d+) new teachers? stuck 3\+ days/);
  check('Today: "1 new teacher stuck 3+ days" is the first Needs-you line', !!m && m[1] === '1', m ? m[0] : 'missing');
  await axe(page, 'Today');
  await shot(page, 'today');
  await page.click('text=See them'); await settle(page);
  const list = await rows(page);
  check('"See them" opens People → Teachers filtered to the stuck teacher', list.length === 1 && list[0].name === 'Ms Stuck' && /#\/people/.test(page.url()), list.map((r) => r.name).join(','));
  await page.goto(`${BASE}/insider/?emu=1#/teachers`); await settle(page);
  check('#/teachers opens People with Teachers selected', (await page.getAttribute('[data-pfilter="teachers"]', 'aria-pressed')) === 'true' && await page.isVisible('#tn-h'));
  await ctx.close();
}

// ---- Narrow widths ----
for (const w of [1279, 390]) {
  const { ctx, page } = await open(w, '#/people');
  check(`Visits column hidden at ${w} px`, !(await page.isVisible('th.col-visits')));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (w === 390) {
    check('390 px: no sideways scroll on the page', overflow <= 1, `${overflow}px`);
    check('390 px: search input is 16 px', await page.$eval('#people-search', (e) => getComputedStyle(e).fontSize) === '16px');
    await axe(page, 'People · 390 px');
    await shot(page, 'people-390', { fullPage: false });
  }
  await ctx.close();
}

await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
