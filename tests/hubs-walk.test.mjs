// ONE PAGE PER KIND (AA-264, OA3). /jsh/, /educational-games/ and /simulations/ are the dashboard, open on Labs, Games
// and Simulations (scripts/build-hubs.js). Walked in a real browser at 390, 1024 and 1366, signed out, as a student and
// as a teacher: the right tab from the first paint, no welcome screen in the way, one menu, the old /#labs links, Back
// and Forward, the page title, the page count, and the list of lessons a search engine reads with scripts off.
// Firebase's code is served from node_modules and nothing outside this machine is reached, so nobody is ever signed in:
// which tabs show is decided without it. Skips without Playwright.
//   npm run test:hubs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { serve } from './helpers/nav-walk.mjs';
import { HUBS, HOME_TITLE } from '../public/dashboard/hubs.js';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'playwright is not installed';
const SIZES = [{ width: 390, height: 844 }, { width: 1024, height: 768 }, { width: 1366, height: 768 }];
const FACES = { 'signed out': {}, student: { ag_role: 'student', ag_signed_in: '1' }, teacher: { ag_account: '1', ag_role: 'teacher', ag_signed_in: '1' } };
const FB = '11.6.1';   // what the site asks gstatic.com for (public/js/auth-core.js)
const NAMES = { labs: 'Labs', games: 'Games', sims: 'Simulations' };

let srv, base, browser;
before(async () => { if (skip) return; ({ srv, base } = await serve()); browser = await chromium.launch(); });
after(async () => { if (browser) await browser.close(); if (srv) { srv.closeAllConnections(); srv.close(); } });

async function device(size, face = {}, opts = {}) {
    const ctx = await browser.newContext({ viewport: size, reducedMotion: 'reduce', ...opts }), counted = [];
    await ctx.route('**/*', (r) => {
        const q = r.request();
        if (/documents:commit/.test(q.url())) counted.push(JSON.parse(q.postData()).writes[0].update.fields.path.stringValue);
        const fb = /^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[\w-]+\.js)$/.exec(q.url());
        if (fb) return r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(new URL(`../node_modules/firebase/${fb[1]}`, import.meta.url), 'utf8').replace(/(firebasejs\/)[\d.]+\//g, `$1${FB}/`) });   // one version, or two apps load
        return q.url().startsWith(base) || q.url().startsWith('data:') ? r.continue() : r.abort();
    });
    await ctx.addInitScript((f) => {
        for (const [k, v] of Object.entries(f)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
        // Every tab and view that was ever on screen, from the first paint on.
        window.__seen = new Set();
        const look = () => {
            document.querySelectorAll('.sc-tab').forEach((t) => { if (t.offsetWidth) window.__seen.add(`tab ${t.querySelector('.lf').textContent}`); });
            document.querySelectorAll('.sc-view:not([hidden])').forEach((v) => window.__seen.add(`view ${v.dataset.v}`));
            const si = document.getElementById('sc-signin'); if (si && si.offsetWidth) window.__seen.add('Teacher sign in');
            const p = document.getElementById('hub-plain'); if (p && p.checkVisibility({ visibilityProperty: true })) window.__seen.add('the plain list');
            if (document.documentElement.classList.contains('ag-welcome')) window.__seen.add('the welcome screen');
            requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
    }, face);
    const page = await ctx.newPage();
    return { ctx, page, counted };
}
const ready = (page) => page.waitForSelector('#sc-labs-rows .sc-card, #sc-labs-rows [data-id]', { state: 'attached', timeout: 20000 });
const now = (page) => page.evaluate(() => ({
    url: location.pathname + location.hash, title: document.title,
    view: [...document.querySelectorAll('.sc-view:not([hidden])')].map((v) => v.dataset.v).join(),
    tab: [...document.querySelectorAll('.sc-tab[aria-current]')].map((t) => t.dataset.scView).join(),
    h1: [...document.querySelectorAll('h1')].filter((h) => h.offsetWidth).map((h) => h.textContent).join(),
    menus: document.querySelectorAll('.sc-tabs, .ab-bar').length, wide: document.documentElement.scrollWidth > innerWidth + 1,
}));

for (const [who, face] of Object.entries(FACES)) for (const size of SIZES) {
    test(`${who} at ${size.width}: each address opens its own tab at once`, { skip }, async () => {
        const { ctx, page, counted } = await device(size, face);
        try {
            for (const [view, { path, title }] of Object.entries(HUBS)) {
                counted.length = 0;
                await page.goto(base + path); await ready(page);
                assert.deepEqual(await now(page), { url: path, title, view, tab: view, h1: NAMES[view], menus: 1, wide: false }, path);
                const seen = await page.evaluate(() => [...window.__seen]);
                assert.deepEqual(seen.filter((s) => !s.startsWith('tab ') && s !== 'Teacher sign in'), [`view ${view}`], `${path}: nothing else was ever on screen`);
                const has = (t) => seen.includes(`tab ${t}`);
                assert.equal(has('Class'), who === 'teacher', `${path}: Class is a teacher's`);
                assert.equal(has('For teachers'), who !== 'student', `${path}: For teachers is there for everyone but a student, who never sees it`);
                assert.equal(seen.includes('Teacher sign in'), who === 'signed out', `${path}: Teacher sign in is there signed out only`);
                await page.waitForTimeout(150);
                assert.deepEqual(counted, [path], `${path} is counted once, under its own name`);
            }
        } finally { await ctx.close(); }
    });
}

test('the tabs move the address, the title and the focus, and Back and Forward go tab by tab', { skip }, async () => {
    for (const size of [SIZES[0], SIZES[2]]) {
        const { ctx, page } = await device(size, FACES.student);
        try {
            await page.goto(`${base}/jsh/?utm_source=tpt`); await ready(page);
            const steps = [['games', '/educational-games/'], ['home', '/'], ['espanol', '/#espanol'], ['sims', '/simulations/']];
            for (const [v, url] of steps) {
                await page.click(`.sc-tab[data-sc-view="${v}"]`);
                const n = await now(page);
                assert.deepEqual([n.view, n.tab, n.url, n.title], [v, v, url, HUBS[v] ? HUBS[v].title : HOME_TITLE]);
                assert.equal(new URL(page.url()).search, '?utm_source=tpt', 'the tracking text stays');
                assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H1');
            }
            for (const v of ['espanol', 'home', 'games', 'labs']) { await page.goBack(); await page.waitForFunction((x) => !document.querySelector(`.sc-view[data-v="${x}"]`).hidden, v); assert.equal((await now(page)).tab, v); }
            await page.goForward(); await page.waitForFunction(() => !document.querySelector('.sc-view[data-v="games"]').hidden);
            // Into a game and back: the same tab, on the page it was left from.
            await page.click('#sc-games-grid [data-id="read-the-signal"]'); await page.click('#sc-detail .sc-btn.go');
            await page.waitForURL('**/educational-games/read-the-signal/**');
            await page.goBack(); await ready(page);
            assert.deepEqual([(await now(page)).view, new URL(page.url()).pathname], ['games', '/educational-games/']);
            await page.reload(); await ready(page);
            assert.equal((await now(page)).view, 'games', 'a reload stays');
        } finally { await ctx.close(); }
    }
});

test('the old hash links open their tabs, from / and from any of the addresses', { skip }, async () => {
    const { ctx, page } = await device(SIZES[2], FACES.student);
    try {
        for (const [url, view] of [['/#labs', 'labs'], ['/#games', 'games'], ['/#sims', 'sims'], ['/#espanol', 'espanol'], ['/#videos', 'videos'], ['/jsh/#games', 'games'], ['/', 'home']]) {
            await page.goto('about:blank'); await page.goto(base + url); await ready(page);
            const n = await now(page);
            assert.deepEqual([n.view, n.title], [view, HUBS[view] ? HUBS[view].title : HOME_TITLE], url);
        }
        await page.evaluate(() => { location.hash = '#labs'; });
        await page.waitForFunction(() => !document.querySelector('.sc-view[data-v="labs"]').hidden);
        await page.goBack(); await page.waitForFunction(() => !document.querySelector('.sc-view[data-v="home"]').hidden);
    } finally { await ctx.close(); }
});

test('with scripts off, each address still says what it is and links its lessons', { skip }, async () => {
    const { ctx, page } = await device(SIZES[0], {}, { javaScriptEnabled: false });
    try {
        for (const [view, { path, title }] of Object.entries(HUBS)) {
            const res = await page.goto(base + path);
            assert.equal(res.status(), 200); assert.equal(await page.title(), title);
            assert.ok(await page.locator('#hub-plain h1').isVisible()); assert.equal(await page.locator('#hub-plain h1').innerText(), NAMES[view]);
            assert.ok(await page.locator('#hub-plain li a').first().isVisible());
        }
    } finally { await ctx.close(); }
});

// The nav walk's promise (tests/nav-walk.test.mjs), kept here for these three: read to the bottom, the menu is still on
// screen with nothing over it, and one press on Home goes to /.
for (const size of SIZES) test(`at ${size.width}, the menu stays to the bottom of the page and Home goes home`, { skip }, async () => {
    const { ctx, page } = await device(size);
    try {
        for (const { path } of Object.values(HUBS)) {
            await page.goto(base + path); await ready(page);
            await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(250);
            const home = page.locator('.sc-tab[data-sc-view="home"]:visible');
            assert.equal(await home.evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return scrollY > 0 && r.top >= 0 && r.bottom <= innerHeight && e.contains(t); }), true, path);
            await home.click(); await page.waitForURL(`${base}/`);
        }
    } finally { await ctx.close(); }
});

test('a teacher: the class names the page on Home, and each tab with its own address keeps its own title', { skip }, async () => {
    const { ctx, page } = await device(SIZES[2], FACES.teacher);
    try {
        await page.goto(`${base}/jsh/`); await ready(page);
        assert.equal(await page.evaluate(() => document.documentElement.dataset.tabTitle), '1', 'which teacher.js reads before it names the page');
        await page.evaluate(() => { document.documentElement.dataset.classTitle = '3rd period — My dashboard'; });   // as teacher.js does
        for (const [v, want] of [['home', '3rd period — My dashboard'], ['games', HUBS.games.title], ['class', '3rd period — My dashboard']]) { await page.click(`.sc-tab[data-sc-view="${v}"]`); assert.equal(await page.title(), want, v); }
    } finally { await ctx.close(); }
});
test('teacher.js leaves the title alone on a tab that has its own', () => {
    assert.match(readFileSync(new URL('../public/mission-control/teacher.js', import.meta.url), 'utf8'), /if \(!html\.dataset\.tabTitle\) document\.title =/);
});

// AA-264: signed out, the bar has For teachers and Teacher sign in, as the site menu does.
test('signed out: both links go where the site menu\'s do, the bar fits at every width, and picking student takes them away', { skip }, async () => {
    const { ctx, page } = await device(SIZES[2], FACES['signed out']);
    const shown = () => page.evaluate(() => ['.sc-tab[href="/for-teachers/"]', '#sc-signin'].map((s) => !!document.querySelector(s).offsetWidth));
    try {
        await page.goto(`${base}/simulations/`); await ready(page);
        assert.equal(await page.getAttribute('#sc-signin', 'href'), '/mission-control/');
        for (const width of [320, 360, 390, 641, 900, 901, 1024, 1070, 1071, 1100, 1200, 1366]) {
            await page.setViewportSize({ width, height: 800 }); await page.waitForTimeout(150);
            assert.deepEqual(await shown(), [true, true], `${width}`);
            const bad = await page.evaluate(() => {
                const v = [...document.querySelectorAll('.sc-brand, .sc-tab, .sc-me > *')].filter((e) => e.offsetWidth).map((e) => [e.id || e.textContent.trim(), e.getBoundingClientRect()]);
                return v.flatMap(([n, r], i) => [...(r.right > innerWidth + 0.5 || r.left < -0.5 ? [`${n} is off the screen`] : []),
                    ...v.slice(i + 1).filter(([, q]) => r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1).map(([m]) => `${n} is over ${m}`)]);
            });
            assert.deepEqual(bad, [], `${width}`);
        }
        await page.evaluate(() => window.dispatchEvent(new CustomEvent('ag:role', { detail: { role: 'student' } })));
        await page.waitForTimeout(200); assert.deepEqual(await shown(), [false, false], 'a student');
        await page.reload(); await ready(page); assert.deepEqual(await shown(), [false, false], 'and after a reload');
    } finally { await ctx.close(); }
});
test('the welcome screen on / asks who you are, so neither link shows behind it', { skip }, async () => {
    const { ctx, page } = await device(SIZES[2], FACES['signed out']);
    try {
        await page.goto(`${base}/`); await ready(page);
        const seen = await page.evaluate(() => [...window.__seen]);
        assert.ok(seen.includes('the welcome screen')); assert.ok(!seen.includes('tab For teachers') && !seen.includes('Teacher sign in'), seen.join());
    } finally { await ctx.close(); }
});

// A school network can block the database. The rows need it, so the page's own list takes their place after 6 seconds.
for (const size of SIZES) test(`with the database blocked at ${size.width}, every lesson is still listed and opens`, { skip }, async () => {
    const { ctx, page } = await device(size);
    try {
        await ctx.route(/gstatic\.com/, (r) => r.abort());
        for (const [view, { path }] of Object.entries(HUBS)) {
            await page.goto(base + path); await page.waitForSelector('.sc-view:not([hidden])');
            assert.equal(await page.locator('#hub-plain').isVisible(), false, `${path}: it waits for the real rows first`);
            await page.waitForSelector('.sc-view:not([hidden]) #hub-plain li a', { timeout: 9000 });
            const s = await now(page); assert.deepEqual([s.view, s.h1, s.wide], [view, NAMES[view], false], path);
            const links = await page.locator('#hub-plain li a').evaluateAll((a) => a.map((e) => [e.getAttribute('href'), e.offsetHeight]));
            const html = await (await ctx.request.get(base + path)).text();
            assert.equal(links.length, (html.split('id="hub-plain"')[1].split('</main>')[0].match(/<li>/g) || []).length, `${path}: all of them`);
            assert.ok(links.every(([, h]) => h >= 24), 'each is big enough to press');
        }
        const first = page.locator('#hub-plain li a').first(), to = await first.getAttribute('href');
        await first.click(); await page.waitForURL((u) => u.pathname === to);
    } finally { await ctx.close(); }
});
