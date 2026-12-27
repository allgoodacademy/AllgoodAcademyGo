// THE TOP OF EVERY PAGE (AA-264, OA3): one site menu, one logo, one Home, and on a lesson the shared row 2. A new page
// that makes up its own top fails here. docs/goodblock-integration-checklist.md, "The top of the page", says how to build one.
// What only shows on screen (a menu covered or restyled by accident) is tests/nav-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { topProblems, menuCss, onWhite } from './helpers/page-top.mjs';

const require = createRequire(import.meta.url);
const { PAGES, urlOf, renderNav } = require('../nav/nav.js');
const { ROW_BEGIN, renderRow } = require('../nav/lesson-bar.js');
const MODULES = require('../public/data/modules-registry.json').modules;
const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const files = (ext) => readdirSync(new URL('public/', ROOT), { recursive: true }).map((f) => `public/${f.replace(/\\/g, '/')}`).filter((f) => f.endsWith(ext) && !f.startsWith('public/demo/')).sort();

// Pages that have no site menu, on purpose. Each says why.
const NO_MENU = {
    'public/404.html': 'one message and one way home',
    'public/insider/index.html': "the owner's own tool, with its own sections",
    'public/join/index.html': 'a student with a class code has one thing to do',
    'public/testing/index.html': 'an internal page nothing links to',
    'public/for-teachers/digital-decisions-teacher-sheet/index.html': 'a sheet to print',
    'public/for-teachers/real-world-ready-paper/index.html': 'a sheet to print',
    'public/for-teachers/real-world-ready-teacher-sheet/index.html': 'a sheet to print',
    'public/for-teachers/room-to-think-teacher-sheet/index.html': 'a sheet to print',
    'public/allgoodos/index.html': 'a site of its own',
    'public/allgoodos/demo/buy-sheet.html': 'a site of its own',
    'public/AllgoodOS_Hurtado001/index.html': 'a site of its own',
};
// A menu of lessons, not a lesson: there is no progress to show, so it needs no row 2.
const LESSON_MENUS = ['/jsh/digital-decisions-lab/', '/jsh/real-world-ready-lab/', '/jsh/room-to-think-lab/', '/jsh/ai-decisions-lab/', '/espanol/estampas/heredia/'];
// Lessons from before the shared row, each with a row of its own (pictures: docs/pr-assets/aa-264/rows/). THIS LIST ONLY GETS
// SHORTER. A new lesson never goes on it; a lesson that moves to the shared row comes off, and CEILING comes down with it.
const OWN_ROW = [
    '/educational-games/ai-decisions/',
    '/educational-games/before-you-send/',
    '/educational-games/digital-decisions/',
    '/educational-games/jolenes-lemonade-challenge/',
    '/educational-games/money-moves/',
    '/educational-games/pattern-lab/',
    '/educational-games/read-the-signal/',
    '/educational-games/real-world-ready/',
    '/educational-games/room-to-think/',
    '/educational-games/takethebait/',
    '/educational-games/the-rumor-mill/',
    '/espanol/el-amanecer/',
    '/espanol/el-mundial/',
    '/espanol/el-viaje/',
    '/espanol/estampas/heredia/n1/',
    '/espanol/estampas/heredia/n2/',
    '/espanol/estampas/heredia/n3/',
    '/espanol/la-selva/',
    '/espanol/ser-o-estar/',
    '/jsh/ai-decisions-lab/ai-companions/',
    '/jsh/ai-decisions-lab/creating-with-ai/',
    '/jsh/ai-decisions-lab/fact-checking-ai/',
    '/jsh/ai-decisions-lab/thinking-with-ai/',
    '/jsh/digital-decisions-lab/digital-citizenship/',
    '/jsh/digital-decisions-lab/privacy-security/',
    '/jsh/digital-decisions-lab/professional-brand/',
    '/jsh/digital-decisions-lab/social-intelligence/',
    '/jsh/real-world-ready-lab/conflict-has-a-winner/',
    '/jsh/real-world-ready-lab/money-as-a-skill/',
    '/jsh/real-world-ready-lab/reading-the-room/',
    '/jsh/room-to-think-lab/ten-voices-one-source/',
    '/jsh/room-to-think-lab/the-cost-of-later/',
    '/jsh/room-to-think-lab/the-question-decides-the-answer/',
    '/jsh/room-to-think-lab/where-you-say-it/',
    '/jsh/skills-labs/make-the-call/',
    '/jsh/skills-labs/start-it-plan-it-finish-it/',
    '/simulations/seasons/',
    '/simulations/snowball/',
    '/simulations/talking-through-conflict/',
    '/simulations/the-dig/',
    '/simulations/the-whole-computer/',
    '/simulations/watercycle/',
    '/simulations/what-did-you-just-tell-it/',
    '/simulations/wolves-and-deer/',
    '/videos/why-your-brain/why-you-cant-make-yourself-start/',
    '/videos/why-your-brain/why-you-forget-what-you-studied/',
    '/your-move/',   // these three were built before the shared row and merged the same day
    '/jsh/math-with-jodi/',
    '/simulations/the-figure-it-out-fair/',
];
const CEILING = 49;

const pages = PAGES.filter((p) => !p.sourceOnly);

test('every page has the site menu, or is named here as one that has none', () => {
    const listed = new Set(PAGES.map((p) => p.file));
    assert.deepEqual(files('.html').filter((f) => !listed.has(f) && !NO_MENU[f]), [], 'add these to nav/nav.js PAGES, then npm run build:nav');
    const all = new Set(files('.html'));
    assert.deepEqual(Object.keys(NO_MENU).filter((f) => !all.has(f) || listed.has(f)), [], 'these are gone, or have the menu now: take them off NO_MENU');
    const lessons = new Set(pages.filter((p) => p.activity).map((p) => urlOf(p.file)));
    assert.deepEqual(MODULES.filter((m) => !m.retired && m.url && !lessons.has(m.url)).map((m) => m.url), [], 'every lesson in the registry has the menu, as a lesson (activity: true)');
});

test('one menu, one logo, one Home, and the shared row 2 on every new lesson', () => {
    const bad = {};
    for (const p of pages) {
        const url = urlOf(p.file), problems = topProblems(p, read(p.file), { ownRow: OWN_ROW.includes(url), menu: LESSON_MENUS.includes(url) });
        if (problems.length) bad[url] = problems;
    }
    assert.deepEqual(bad, {});
});

test('the list of lessons with their own row only gets shorter', () => {
    const urls = new Set(pages.filter((p) => p.activity).map((p) => urlOf(p.file)));
    assert.deepEqual([...OWN_ROW, ...LESSON_MENUS].filter((u) => !urls.has(u)), [], 'gone: take them off the list');
    assert.equal(new Set(OWN_ROW).size, OWN_ROW.length);
    assert.equal(OWN_ROW.length, CEILING, 'CEILING is the length of the list, and only ever comes down. A new lesson uses nav/lesson-bar.js');
});

test('no stylesheet of the site changes the menu', () => {
    const bad = files('.css').flatMap((f) => menuCss(read(f)).map((m) => `${f}: ${m}`));
    assert.deepEqual(bad, []);
});

test("a lesson's own color keeps the row's white words readable", () => {
    for (const p of pages.filter((x) => x.row && x.row.accent)) {
        assert.match(p.row.accent, /^#[0-9a-f]{6}$/i, p.file);
        assert.ok(onWhite(p.row.accent) >= 4.5, `${p.file}: white on ${p.row.accent} is ${onWhite(p.row.accent).toFixed(2)} to 1`);
    }
});

// Each rule, broken on purpose: a made-up page has to fail, and say why.
test('a page with a made-up top fails', () => {
    const page = { file: 'public/simulations/made-up/index.html', slug: 'activity', activity: true, tab: 'sims', row: { name: 'Made Up', step: 'Case', jump: true, sound: true, present: true } };
    const make = (own = '', { css = '', nav = renderNav(page), row = renderRow(page.row) } = {}) => `<!DOCTYPE html><html><head><style>${css}</style></head><body>\n${nav}\n${row}\n${own}<main>Hi</main></body></html>`;
    const why = (html, p = page) => topProblems(p, html).join('; ');
    assert.equal(why(make()), '', 'the menu and the shared row are all it takes');
    assert.match(why(make('', { nav: '' })), /no site menu/);
    assert.match(why(make('', { nav: renderNav(page) + renderNav(page) })), /no site menu/);
    assert.match(why(make('<nav aria-label="Main"><a href="/about/">About</a></nav>')), /second site menu/);
    assert.match(why(make('<header class="top"><img src="/assets/brand/allgood-lightbulb.svg" alt=""></header>')), /second logo/);
    assert.match(why(make('<header class="top"><button aria-label="Allgood Academy"><img src="/assets/brand/allgood-lightbulb.svg" alt=""></button></header>')), /second logo/);
    assert.doesNotMatch(why(make('<header class="top"><button aria-label="A photo and a fact (light bulb)"><img src="/assets/brand/allgood-lightbulb.svg" alt=""></button></header>')), /second logo/);
    assert.match(why(make('<div class="top"><a href="/">Dashboard</a></div>')), /second Home/);
    assert.match(why(make('<header><button aria-label="Home"></button></header>')), /second Home/);
    for (const css of ['.ab-bar{display:none}', 'body.playing .ab-bar.ab-bar{display:none}', '.x,.ab-tab{color:red}', '[class^="ab-"]{opacity:0}', '@media(max-width:700px){.ab-panel{top:0}}']) assert.match(why(make('', { css })), /changes the site menu/, css);
    assert.match(why(make('<header class="hud">My lesson 1/7</header>', { row: '' }), { ...page, row: undefined }), /row 2 isn't the shared one/);
    assert.match(why(make('', { row: `<div class="mine">Mine</div>${renderRow(page.row)}` })), /between the site menu and row 2/);
    assert.deepEqual(menuCss('html.lk-seated .ab-bar.ab-bar{display:none}'), [], 'a live seat may put it away');
    assert.ok(onWhite('#F28C38') < 4.5 && onWhite('#24525E') > 4.5);
    assert.ok(renderRow(page.row).startsWith(ROW_BEGIN));
});
