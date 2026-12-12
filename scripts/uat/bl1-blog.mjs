// BL1 (AA-103) browser check: Insider > Growth > Blog, an article's detail view (by keyboard),
// the "This browser isn't counted" header line, and an article page that writes no counter
// while the flag is set. Seed first with scripts/uat/seed-blog.mjs; serve public/ on
// 127.0.0.1:5055 with the Firestore and Auth emulators running.
//
//   AXE=/path/to/axe.min.js SHOTS=docs/pr-assets/bl1 node scripts/uat/bl1-blog.mjs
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
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => { failed++; console.log('PAGE ERROR', e.message); });

async function settle() {
  await page.waitForFunction(() => { const s = document.getElementById('loading-strip'); return s && s.classList.contains('hidden') && document.querySelector('[data-blog-open]'); }, null, { timeout: 60000 });
  await page.waitForTimeout(300);
}
async function axe(label) {
  if (!AXE) return;
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
  check(`axe: ${label}`, !r.length, r.join('; '));
}
const shot = (name, opts = {}) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, ...opts });
const flag = () => page.evaluate(() => localStorage.getItem('ag_internal'));

// ---- An article page before any admin sign-in: counted (one page view write). ----
const commits = [];
page.on('request', (r) => { if (/documents:commit/.test(r.url())) commits.push(r.postData() || ''); });
await page.goto(`${BASE}/how-i-build/mistakes-that-teach/?emu=1`);
await page.waitForTimeout(1500);
check('before sign-in, an article page view is counted', commits.some((b) => /pageviews_daily/.test(b)), `${commits.length} write(s)`);

// ---- Insider: sign in as the admin ----
await page.goto(`${BASE}/insider/?emu=1#/blog`);
await page.waitForFunction(() => typeof window.__insiderSignIn === 'function');
await page.evaluate(() => window.__insiderSignIn('learning@allgoodacademy.com'));
await settle();
check('signing in marks this browser (ag_internal = 1)', (await flag()) === '1');
const line = await page.textContent('#internal-flag');
check('header: "This browser isn\'t counted in site figures" + Count it again', /This browser isn.t counted in site figures/.test(line) && /Count it again/.test(line), line);
check('Blog footnote: admin browsers aren\'t counted from the ship date', /admin browsers aren.t counted/.test(await page.textContent('#blog-admin-note')));
const body = await page.textContent('#page');
check('the seeded ?src=test views are left out (30d views 16 on Mistakes that teach)', /Page views\s*16/.test(body.replace(/\s+/g, ' ')), '');
await axe('Blog page');
await shot('blog-page', { fullPage: true });

// ---- The detail view, by keyboard: Tab to Details, Enter opens; Escape closes ----
const opener = page.locator('[data-blog-open="mistakes-that-teach"]');
await opener.focus();
await page.keyboard.press('Enter');
await page.waitForSelector('#drawer:not(.closed)');
await page.waitForTimeout(350);
check('Enter on Details opens the panel as a modal dialog', (await page.getAttribute('#drawer', 'role')) === 'dialog' && (await page.getAttribute('#drawer', 'aria-modal')) === 'true');
check('focus moves to the panel heading', await page.evaluate(() => document.activeElement && document.activeElement.id === 'blog-panel-h'));
const panel = (await page.innerText('#drawer')).replace(/\s+/g, ' ') + ' ';
check('views by day: a bar per day in the range', (await page.locator('#drawer .blog-bar').count()) === 31, `${await page.locator('#drawer .blog-bar').count()} bars`);
check('sources: Facebook 7, TPT 1, Blog 1, Direct / email 6, Other 1', /Facebook 7 /.test(panel) && /TPT 1 /.test(panel) && /Blog 1 /.test(panel) && /Direct \/ email 6 /.test(panel) && /Other 1 /.test(panel), panel.slice(0, 400));
check('devices: Phone 7, Tablet 1, Laptop 8', /Phone 7 /.test(panel) && /Tablet 1 /.test(panel) && /Laptop 8 /.test(panel));
check('a count under 3 has no share (TPT 1 → —)', /TPT 1 — /.test(panel));
await axe('Blog detail view');
await shot('blog-detail');
await page.keyboard.press('Escape');
await page.waitForTimeout(350);
check('Escape closes it', await page.evaluate(() => document.getElementById('drawer').classList.contains('closed')));
check('focus returns to the Details button', await page.evaluate(() => document.activeElement && document.activeElement.dataset.blogOpen === 'mistakes-that-teach'));
await page.keyboard.press('Space');
await page.waitForSelector('#drawer:not(.closed)');
await page.waitForTimeout(350);
check('Space opens it too', await page.evaluate(() => document.activeElement && document.activeElement.id === 'blog-panel-h'));
await page.keyboard.press('Tab');
check('Tab reaches the Close button', await page.evaluate(() => document.activeElement && document.activeElement.id === 'drawer-close') || await page.evaluate(() => document.getElementById('drawer').contains(document.activeElement)));
await page.focus('#drawer-close');
await page.keyboard.press('Enter');
await page.waitForTimeout(350);
check('Close (Enter) closes it and returns focus', await page.evaluate(() => document.getElementById('drawer').classList.contains('closed') && document.activeElement.dataset.blogOpen === 'mistakes-that-teach'));

// ---- An article page in this (admin) browser: no counter write at all ----
commits.length = 0;
await page.goto(`${BASE}/how-i-build/mistakes-that-teach/?emu=1`);
await page.mouse.wheel(0, 20000); await page.waitForTimeout(800);
await page.locator('#vote [data-v="up"]').click().catch(() => {});
await page.waitForTimeout(1200);
check('with the flag set: no page view, read or vote write', commits.length === 0, `${commits.length} write(s)`);

// ---- Count it again ----
await page.goto(`${BASE}/insider/?emu=1#/blog`);
await settle();
await page.click('#internal-flag-btn');
check('"Count it again" clears it (ag_internal = 0) and the line says so', (await flag()) === '0' && /This browser is counted/.test(await page.textContent('#internal-flag')));
check('focus stays on the control', await page.evaluate(() => document.activeElement && document.activeElement.id === 'internal-flag-btn'));
await page.reload(); await settle();
check('a later sign-in leaves it counted', (await flag()) === '0');
commits.length = 0;
await page.goto(`${BASE}/how-i-build/teaching-ser-vs-estar/?emu=1`);
await page.waitForTimeout(1500);
check('counted again: the page view is written', commits.some((b) => /pageviews_daily/.test(b)));
// Leave the emulator browser as an admin's would be.
await page.goto(`${BASE}/insider/?emu=1#/blog`); await settle(); await page.click('#internal-flag-btn');

// ---- Narrow screen: the drawer fills it ----
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${BASE}/insider/?emu=1#/blog`); await settle();
await page.locator('[data-blog-open="mistakes-that-teach"]').click();
await page.waitForSelector('#drawer:not(.closed)'); await page.waitForTimeout(350);
await axe('Blog detail view at 390 px');
await shot('blog-detail-390');

await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
