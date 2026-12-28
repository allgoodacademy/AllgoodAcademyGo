// ONE PRESENT MODE, TEACHER ACCOUNTS ONLY (AA-60 VS2, 2026-12-19): this file
// opens the four stories and ¿Ser o estar? as a teacher, a student and a signed-out visitor,
// from a plain link (the hub, a direct link), the dashboard's "Show on screen" link and
// Mission Control's, and checks the "Present mode" button: nobody but a teacher account sees
// it or gets the mode, nothing turns it on by itself, the link can ask for it, and the button
// switches and remembers. (The scroll stories' Presentar en clase, with its Siguiente and class votes, was walked here until
// El Viaje, the last of them, became a film: AA-288.) AuthCore and Telemetry are small fakes there.
//
// Needs Playwright with Chromium (pre-installed in Claude Code cloud sessions; elsewhere
// `npx playwright install chromium`). Run: npm run test:presentar
// Firebase and other
// outside hosts are blocked, so nothing is read or written anywhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };

function serve() {
    const srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
            res.end(body);
        } catch { res.writeHead(404); res.end(); }
    });
    return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── One Present mode, teacher accounts only (AA-60 VS2) ─────────────────────────────────── */
const PERSONAS = {
    teacher: `{ user: { uid: 't1', isAnonymous: false, email: 't@school.org' }, acct: { role: 'teacher', classroomCode: 'TEST01' } }`,
    student: `{ user: { uid: 's1', isAnonymous: true }, acct: { role: 'student', classroomCode: 'TEST01' } }`,
    saved: `{ user: { uid: 's2', isAnonymous: false, email: 'abc@save.allgoodacademy.com' }, acct: { role: 'student', classroomCode: 'TEST01' } }`,
    out: `{ user: null, acct: null }`,
};
// A browser context signed in as `persona`: /js/auth-core.js and /js/telemetry.js are fakes
// (who is signed in, what their profile says; every Telemetry call and progress write is kept
// on window so a test can read it). Nothing leaves the machine.
async function as(browser, base, persona, viewport = { width: 1440, height: 800 }) {
    const ctx = await browser.newContext({ viewport });
    const errors = [];
    await ctx.route('**/*', (route) => {
        const u = new URL(route.request().url());
        if (u.host !== new URL(base).host) return route.abort();
        if (u.pathname === '/js/auth-core.js') return route.fulfill({ contentType: 'text/javascript', body: `const P = ${PERSONAS[persona]}; window.__saved = 0; window.AuthCore = { auth: { currentUser: P.user }, db: {}, appId: 'x', startSession: async () => P.user, getAccount: async () => P.acct, saveModuleProgress: async () => { window.__saved++; }, loadModuleProgress: async () => null };` });
        if (u.pathname === '/js/telemetry.js') return route.fulfill({ contentType: 'text/javascript', body: `window.__ev = []; window.Telemetry = { sessionId: 't', track: (n, m) => window.__ev.push([n, m]) }; ['init', 'plan', 'step', 'choice', 'complete', 'summary', 'restart'].forEach((k) => { window.Telemetry[k] = (a) => window.__ev.push([k, a]); });` });
        return route.continue();
    });
    const open = async (path) => {
        const page = await ctx.newPage();
        page.on('pageerror', (e) => errors.push(`${path}: ${e}`));
        await page.goto(base + path);
        await page.waitForFunction(() => window.AuthCore && window.Telemetry);
        await sleep(500);
        return page;
    };
    return { ctx, open, errors };
}
const look = (page) => page.evaluate(() => {
    const b = document.getElementById('present');
    return {
        button: !!b && b.getClientRects().length > 0,
        label: b ? b.textContent.trim() : '',
        pressed: b ? b.getAttribute('aria-pressed') : null,
        presenting: !!document.querySelector('.pm-bar') || document.body.classList.contains('present'),
        classVote: Array.from(document.querySelectorAll('.cv')).some((c) => getComputedStyle(c).display !== 'none'),
        soloLink: Array.from(document.querySelectorAll('a')).some((a) => /Jugar solo/.test(a.textContent)),
        url: location.pathname + location.search + location.hash,
    };
});
async function withBrowser(fn) {
    const srv = await serve();
    const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
    try { await fn(browser, `http://127.0.0.1:${srv.address().port}`); } finally { await browser.close(); srv.close(); }
}
const ACTIVITIES = ['ser-o-estar'];   // the four stories are films with the lesson bar's Present: their own test is below
// How each entry point opens an activity: the hub and a direct link are plain; the dashboard's
// Show on screen (showcase-teacher.js presentHref) and Mission Control's (teacher.js presentUrl)
// ask for the mode.
const asks = () => ['#present', '?clase=1'];
const SKIP = { skip: !chromium && 'Playwright is not installed', timeout: 300000 };

test('Present mode: students and signed-out visitors see no button and never get the mode, from any link', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        for (const persona of ['student', 'saved', 'out']) {
            const who = await as(browser, base, persona);
            for (const slug of ACTIVITIES) for (const q of ['', ...asks(slug), '?mode=solo']) {
                const page = await who.open(`/espanol/${slug}/${q}`);
                const s = await look(page);
                assert.equal(s.button, false, `${persona} ${slug} ${q}: a Present mode button shows`);
                assert.equal(s.presenting, false, `${persona} ${slug} ${q}: the mode is on`);
                assert.equal(s.classVote, false, `${persona} ${slug} ${q}: the class vote shows in solo play`);
                await page.close();
            }
            assert.deepEqual(who.errors, []);
            await who.ctx.close();
        }
    });
});

for (const film of ['la-habana', 'la-selva', 'el-mundial', 'el-viaje']) test(`Present mode, ${film}: a teacher only, off by default, bigger words, no reload, remembered; a student never gets it`, SKIP, async () => {
    await withBrowser(async (browser, base) => {
        const url = `/espanol/${film}/`, on = (p) => p.evaluate(() => { const b = document.querySelector('.lr-present'); return { button: !!b && b.getClientRects().length > 0, pressed: b && b.getAttribute('aria-pressed'), on: document.body.classList.contains('present') }; });
        const events = (p) => p.evaluate(() => window.__ev.filter((e) => e[0] === 'present_mode').map((e) => e[1].on));
        for (const persona of ['student', 'saved', 'out']) {
            const who = await as(browser, base, persona);
            for (const q of ['', '#present', '?mode=presentar']) assert.deepEqual(await on(await who.open(url + q)).then((s) => [s.button, s.on]), [false, false], `${persona} ${q}`);
            assert.deepEqual(who.errors, []); await who.ctx.close();
        }
        const who = await as(browser, base, 'teacher');
        const page = await who.open(url);
        assert.deepEqual(await on(page), { button: true, pressed: 'false', on: false });
        const at = page.url(); await page.click('.lr-present');
        assert.deepEqual(await on(page), { button: true, pressed: 'true', on: true });
        assert.equal(page.url(), at, 'the story does not reload');
        assert.deepEqual(await events(page), [true]);
        await page.click('#b-start'); await page.waitForSelector('.panel .opt');
        const big = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.panel .q, .panel .es, .panel h2')).fontSize));
        await page.click('.lr-present');
        const small = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.panel .q, .panel .es, .panel h2')).fontSize));
        assert.ok(big > small, `the words are bigger (${small} → ${big})`);
        await page.click('.lr-present');
        assert.equal((await on(await who.open(url))).on, true, 'remembered on');
        await page.click('.lr-present');
        assert.equal((await on(await who.open(url))).on, false, 'remembered off');
        assert.equal((await on(await who.open(`${url}#present`))).on, true, 'a #present link opens it on');
        assert.deepEqual(who.errors, []); await who.ctx.close();
    });
});

test('Present mode: a student who adds the parameter plays solo, tracked', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        const who = await as(browser, base, 'student');
        // ¿Ser o estar?: the game a student starts from a "present" link is a solo game.
        const soe = await who.open('/espanol/ser-o-estar/#present');
        await soe.click('#go');
        await soe.waitForFunction(() => (window.__ev || []).some((e) => e[0] === 'soe_start'), null, { timeout: 8000 });
        const start = await soe.evaluate(() => window.__ev.find((e) => e[0] === 'soe_start')[1]);
        assert.equal(start.classMode, false);
        assert.equal(await soe.$('.vote'), null, 'no hands-up count for a student');
        // A teacher's remembered choice is that teacher's: a student on the same browser plays solo, in a story too.
        await soe.evaluate(() => localStorage.setItem('ag-present', JSON.stringify({ t1: 1 })));
        for (const path of ['/espanol/ser-o-estar/', '/espanol/el-viaje/']) { const s = await look(await who.open(path)); assert.deepEqual([s.button, s.presenting], [false, false], path); }
        await who.ctx.close();
    });
});

test('Present mode: a teacher sees one button, off unless the link asks; nothing turns it on by itself', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        const who = await as(browser, base, 'teacher');
        for (const slug of ACTIVITIES) {
            // A plain link, and one opened from the /espanol/ hub (the old default): off.
            const plain = await who.open(`/espanol/${slug}/`);
            await plain.goto(`${base}/espanol/`);
            await plain.goto(`${base}/espanol/${slug}/`, { referer: `${base}/espanol/` });
            await plain.waitForSelector('#present');
            let s = await look(plain);
            assert.deepEqual([s.button, s.label, s.pressed, s.presenting, s.classVote, s.soloLink], [true, 'Present mode', 'false', false, false, false], `${slug} from the hub`);
            assert.equal(await plain.$('meta[name="ag-presentar-default"]'), null, `${slug}: the hub default is gone`);
            await plain.close();
            for (const q of asks(slug)) {
                const page = await who.open(`/espanol/${slug}/${q}`);
                await page.waitForSelector('#present');
                s = await look(page);
                assert.deepEqual([s.button, s.pressed, s.presenting, s.soloLink], [true, 'true', true, false], `${slug} ${q}`);
                assert.equal(await page.$$eval('#present', (b) => b.length), 1, `${slug}: one button`);
                await page.close();
            }
            const solo = await who.open(`/espanol/${slug}/?mode=solo`);
            await solo.waitForSelector('#present');
            assert.equal((await look(solo)).presenting, false, `${slug} ?mode=solo`);
            await solo.close();
        }
        assert.deepEqual(who.errors, []);
        await who.ctx.close();
    });
});

test('Present mode: ¿Ser o estar? keeps the 5-second hands-up count, switches without a reload and remembers', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        const who = await as(browser, base, 'teacher');
        const page = await who.open('/espanol/ser-o-estar/');
        await page.waitForSelector('#present');
        assert.equal(await page.$('#clase'), null, 'the Modo clase checkbox is gone');
        await page.click('#present');
        let s = await look(page);
        assert.deepEqual([s.pressed, s.presenting], ['true', true]);
        assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('ag-present'))), { t1: 1 });
        await page.click('#go');
        await page.waitForSelector('.vote');
        assert.match(await page.$eval('.vote', (v) => v.textContent), /Manos arriba/);
        const start = await page.evaluate(() => window.__ev.find((e) => e[0] === 'soe_start')[1]);
        assert.equal(start.classMode, true);
        // The switch itself is the one shared present_mode { on } event (AA-60 VS3), nothing else.
        assert.deepEqual(await page.evaluate(() => window.__ev.filter((e) => e[0] === 'present_mode').map((e) => e[1].on)), [true]);
        const names = await page.evaluate(() => Array.from(new Set(window.__ev.map((e) => e[0]))));
        assert.deepEqual(names.filter((n) => !['init', 'soe_start', 'step', 'plan', 'present_mode'].includes(n)), []);
        // Remembered on a plain link; ?mode=solo still plays solo.
        const again = await who.open('/espanol/ser-o-estar/');
        await again.waitForSelector('#present');
        assert.equal((await look(again)).pressed, 'true');
        const solo = await who.open('/espanol/ser-o-estar/?mode=solo');
        await solo.waitForSelector('#present');
        assert.equal((await look(solo)).pressed, 'false');
        assert.deepEqual(who.errors, []);
        await who.ctx.close();
    });
});

/* ── The six simulations and the Skills Labs match (AA-60 VS3; Jolene's Lemonade joined in AA-155, Start It in AA-166, Make the Call in AA-168) ─────────────── */
const SIMS = { 'the-dig': '#present', 'what-did-you-just-tell-it': '#present', watercycle: '#presentBtn', seasons: '#presentBtn', 'wolves-and-deer': '#presentBtn', snowball: '.lr-present', 'jolenes-lemonade': '#present', 'talking-through-conflict': '#tbar [data-present]', 'start-it': '#present', 'make-the-call': '#present' };
// Jolene's Lemonade kept the retired Challenge's URL; the rest live under /simulations/.
const SIM_PATH = (slug) => (slug === 'jolenes-lemonade' ? '/educational-games/jolenes-lemonade-challenge/' : slug === 'start-it' ? '/jsh/skills-labs/start-it-plan-it-finish-it/' : slug === 'make-the-call' ? '/jsh/skills-labs/make-the-call/' : `/simulations/${slug}/`);
const simLook = (page, sel) => page.evaluate((sel) => {
    const b = document.querySelector(sel);
    return {
        button: !!b && b.getClientRects().length > 0,
        label: b ? b.textContent.trim() : '',
        pressed: b ? b.getAttribute('aria-pressed') : null,
        presenting: document.body.classList.contains('present') || document.documentElement.classList.contains('present') || !!document.querySelector('.present'),
        offer: Array.from(document.querySelectorAll('button')).some((x) => x !== b && x.getClientRects().length > 0 && /present/i.test(x.textContent)),
        // [name, on] for each mode event (a page may add its version, `v`, to the meta).
        modes: (window.__ev || []).filter((e) => /_mode$/.test(e[0]) && e[0] !== 'audio_mode').map((e) => [e[0], e[1] && e[1].on]),
    };
}, sel);

test('Present mode, simulations: students and signed-out visitors see no button and no offer, even with #present', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        for (const persona of ['student', 'saved', 'out']) {
            const who = await as(browser, base, persona);
            for (const [slug, sel] of Object.entries(SIMS)) for (const q of ['', '#present']) {
                const page = await who.open(`${SIM_PATH(slug)}${q}`);
                const s = await simLook(page, sel);
                assert.deepEqual([s.button, s.presenting, s.offer, s.modes], [false, false, false, []], `${persona} ${slug} ${q}`);
                await page.close();
            }
            assert.deepEqual(who.errors, []);
            await who.ctx.close();
        }
    });
});

test('Present mode, simulations: a teacher sees it off, #present opens it on, the choice is remembered, one present_mode event', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        for (const [slug, sel] of Object.entries(SIMS)) {
            const who = await as(browser, base, 'teacher'), label = sel === '.lr-present' ? 'Present' : 'Present mode';   // the shared lesson row says Present
            const page = await who.open(SIM_PATH(slug));
            await page.waitForSelector(sel, { state: 'visible' });
            let s = await simLook(page, sel);
            assert.deepEqual([s.label, s.pressed, s.presenting, s.modes], [label, 'false', false, []], `${slug}: off by default`);
            await page.click(sel);
            s = await simLook(page, sel);
            assert.deepEqual([s.label, s.pressed, s.presenting, s.modes], [label, 'true', true, [['present_mode', true]]], `${slug}: switched on`);
            assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('ag-present'))), { t1: 1 });
            const again = await who.open(SIM_PATH(slug));
            await again.waitForSelector(sel, { state: 'visible' });
            assert.equal((await simLook(again, sel)).pressed, 'true', `${slug}: remembered`);
            await again.click(sel);
            s = await simLook(again, sel);
            assert.deepEqual([s.pressed, s.modes.at(-1)], ['false', ['present_mode', false]], `${slug}: switched off`);
            const asked = await who.open(`${SIM_PATH(slug)}#present`);
            await asked.waitForSelector(sel, { state: 'visible' });
            assert.equal((await simLook(asked, sel)).pressed, 'true', `${slug}: #present opens it on`);
            assert.deepEqual(who.errors, []);
            await who.ctx.close();
        }
    });
});

test('Present mode: one registered event, and the old per-activity names are gone from the pages', async () => {
    const read = (p) => readFile(new URL(`../public/${p}`, import.meta.url), 'utf8');
    const reg = JSON.parse(await read('data/modules-registry.json'));
    const rows = (reg.modules || reg).filter((m) => (m.events || []).some((e) => /^(present|class|dig|wc|rs|wd|sb)_mode$/.test(e)));
    assert.equal(rows.length, 16, 'four stories, ¿Ser o estar?, eight simulations, two Skills Labs and Your Move');
    for (const m of rows) assert.deepEqual(m.events.filter((e) => /_mode$/.test(e) && e !== 'audio_mode'), ['present_mode'], m.id);
    const pages = [...['la-habana', 'la-selva', 'el-mundial', 'el-viaje'].map((s) => `espanol/${s}/player.js`), 'espanol/ser-o-estar/index.html', ...Object.keys(SIMS).map((s) => `${SIM_PATH(s).slice(1)}index.html`), 'js/story-presentar.js'];
    for (const p of pages) assert.doesNotMatch(await read(p), /['"](class|dig|wc|rs|wd|sb)_mode['"]|log\('mode'/, p);
});

test('Present mode: the dashboards ask for it the same way', () => {
    const read = (p) => readFile(new URL(`../public/${p}`, import.meta.url), 'utf8');
    return Promise.all([read('dashboard/showcase-teacher.js'), read('mission-control/teacher.js'), read('js/story-tracking.js'), read('js/story-presentar.js')]).then(([showcase, mc, tracking, presentar]) => {
        assert.match(showcase, /i\.type === 'game'\) return i\.src && i\.src\.present \? `\$\{i\.url\}#present` : ''/);
        assert.match(showcase, /return u \|\| `\$\{i\.url\}\?mode=presentar`/);
        assert.match(mc, /m && m\.present \? `\$\{it\.url\}#present` : ''/);
        assert.match(mc, /\?mode=presentar&class=\$\{encodeURIComponent\(state\.code\)\}/);
        for (const src of [tracking, presentar]) assert.doesNotMatch(src, /FROM_HUB|fromHub|presentarFromHub|href="\?mode=solo"/);
    });
});
