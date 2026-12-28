// Prints scripts/guides/<name>.html to the teacher guide PDF a teacher opens (AA-268).
//   node scripts/guides/build.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const GUIDES = { 'espanol-level-1-week-1': 'espanol-level-1-week-1-teacher-guide-v1.0' };
const b = await chromium.launch(), p = await b.newPage();
for (const [from, to] of Object.entries(GUIDES)) {
    await p.goto(new URL(`./${from}.html`, import.meta.url).href); await p.evaluate(() => document.fonts.ready);
    const over = await p.evaluate(() => [...document.querySelectorAll('.pg')].map((g) => g.querySelector('footer').getBoundingClientRect().top - Math.max(...[...g.children].filter((e) => e.tagName !== 'FOOTER').map((e) => e.getBoundingClientRect().bottom))));
    if (over.some((x) => x < 4)) throw new Error(`${from}: a page runs into its footer (${over.map(Math.round)})`);
    const out = fileURLToPath(new URL(`../../public/for-teachers/guides/${to}.pdf`, import.meta.url));
    await p.pdf({ path: out, preferCSSPageSize: true, tagged: true, printBackground: true }); console.log(out, over.map(Math.round));
}
await b.close();
