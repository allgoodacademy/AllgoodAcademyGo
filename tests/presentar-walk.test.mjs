// PRESENTAR WALK (2026-11-27, AA-16; La selva added 2026-11-28, AA-18; La Habana 2026-11-28, AA-22): run each Español story start to finish in Presentar en
// clase the way a teacher does on a projector. Press only Siguiente, plus the taps the bar
// asks for (a vote, Revelar, a fork's path or scene). Asserts that:
//   - the recap ("Resumen de la clase") opens at the end, and
//   - no Siguiente press ever moves the page UP by more than one screen (the "it sends me
//     back to the top" bug). Atrás is never pressed here.
//   - NO INVENTED NUMBERS (AA-17): a quick vote shows no "%" anywhere, in the reveal panel or
//     in the recap. The `exact` walks count hands at the first Puerta (3 for the first
//     option, 1 for the second) and the reveal and recap show "3 de 4 · 75%".
// Projector sizes: 1440×660 and 1280×720.
//
// ONE PRESENT MODE, TEACHER ACCOUNTS ONLY (AA-60 VS2, 2026-12-19): the second half of this file
// opens the four stories and ¿Ser o estar? as a teacher, a student and a signed-out visitor,
// from a plain link (the hub, a direct link), the dashboard's "Show on screen" link and
// Mission Control's, and checks the "Present mode" button: nobody but a teacher account sees
// it or gets the mode, nothing turns it on by itself, the link can ask for it, and the button
// switches, reloads and remembers. AuthCore and Telemetry are small fakes there.
//
// Needs Playwright with Chromium (pre-installed in Claude Code cloud sessions; elsewhere
// `npx playwright install chromium`). Run: npm run test:presentar
// StoryTrack.presentar is stubbed to resolve true (a signed-in teacher). Firebase and other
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

async function walk(browser, base, slug, viewport, exact = false) {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/*', (route) => {
        const u = new URL(route.request().url());
        if (u.host !== new URL(base).host) return route.abort();
        if (u.pathname === '/js/auth-core.js' || u.pathname === '/js/telemetry.js') return route.abort();
        return route.continue();
    });
    // A signed-in teacher: StoryTrack.presentar resolves true.
    await page.route('**/js/story-tracking.js', async (route) => {
        const src = await readFile(join(ROOT, 'js/story-tracking.js'), 'utf8');
        route.fulfill({ contentType: 'text/javascript', body: src + '\nwindow.StoryTrack.presentar = Promise.resolve(true);\n' });
    });
    await page.goto(`${base}/espanol/${slug}/?mode=presentar&class=TEST01`);
    await page.waitForSelector('.pm-bar');
    await sleep(400);

    const vh = viewport.height;
    const log = [];
    const msg = () => page.$eval('#pm-msg', (m) => m.textContent.trim());
    const recapOpen = () => page.$('.pm-recap').then(Boolean);
    const y = () => page.evaluate(() => window.scrollY);
    const click = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (el) el.click(); return !!el; }, sel);
    // The first matching element that is on the page (laid out).
    const clickShown = (sel) => page.evaluate((s) => {
        const el = Array.from(document.querySelectorAll(s)).find((x) => x.getClientRects().length && !x.disabled);
        if (el) el.click(); return !!el;
    }, sel);

    let presses = 0, waits = 0, reveals = 0, counted = false;
    // After a Revelar: the newest result panel. A quick vote's has no "%" at all.
    const checkReveal = async () => {
        await sleep(150);
        const res = await page.evaluate(() => Array.from(document.querySelectorAll('.pm-vote .pm-res')).map((r) => ({ text: r.textContent, quick: !!r.querySelector('.pm-qres'), bars: !!r.querySelector('.pm-bars') })));
        assert.ok(res.length, `${slug}: no result panel after Revelar`);
        for (const r of res) {
            if (r.quick && !r.bars) assert.doesNotMatch(r.text, /%/, `${slug}: a quick vote showed a percentage: ${r.text}`);
            assert.doesNotMatch(r.text, /aprox/, `${slug}: "aprox." is back`);
        }
        reveals++;
        return res;
    };
    // PRESENTAR_SHOTS=<dir>: a screenshot the first time each bar message shows (for a PR).
    const SHOTS = process.env.PRESENTAR_SHOTS, shot = new Set();
    for (let step = 0; step < 400; step++) {
        if (await recapOpen()) break;
        const before = await y();
        await page.click('[data-pm="next"]');
        presses++;
        await sleep(350);
        const after = await y();
        const m = await msg();
        log.push(`${presses}: ${before}→${after} ${m}`);
        if (process.env.PRESENTAR_LOG) console.log(`# ${slug} ${viewport.width}: ${log[log.length - 1]}`);
        const pos = SHOTS ? await page.$eval('#pm-pos', (e) => e.textContent) : '';
        if (SHOTS && m && !shot.has(m + pos)) {
            shot.add(m + pos);
            await page.screenshot({ path: join(SHOTS, `${slug}-${viewport.width}-${String(presses).padStart(3, '0')}.png`) });
        }
        assert.ok(after >= before - vh, `${slug} ${viewport.width}×${vh}: Siguiente press ${presses} moved the page up from ${before} to ${after} (${m})\n${log.slice(-12).join('\n')}`);
        if (!m) continue;
        assert.doesNotMatch(m, /Elijan la respuesta de la clase en la historia/, `${slug}: the vote could not drive the story`);
        if (/cinco preguntas/.test(m)) { await clickShown('.ea-votes .ea-v, #ea-go'); continue; }
        // La selva and La Habana draw their own boarding pass: the teacher taps the picture the class
        // chose (three items in La selva, four in La Habana), then La Habana's two transfer verbs.
        if (/tres preguntas|cuatro preguntas/.test(m)) { await clickShown('[data-pm-wait="1"] .pic:not(:disabled)'); continue; }
        if (/dos frases/.test(m)) { await clickShown('[data-pm-wait="1"] .tr-v'); continue; }
        // La selva's colibríes: put birds on the feeders and tap Listo. The first try places 3, so
        // the count-together recast plays; then two more make five and Listo finishes the scene.
        if (/cinco colibríes y toquen Listo/.test(m)) {
            const birds = () => page.$$eval('#hums > g', (g) => g.length);
            const target = (await birds()) === 0 ? 3 : 5;
            for (let t = 0; t < 8 && (await birds()) < target; t++) {
                await page.evaluate(() => { const el = Array.from(document.querySelectorAll('[data-feeder]')).find((x) => x.getClientRects().length && x.style.display !== 'none'); if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
            }
            assert.equal(await birds(), target, `${slug}: the feeders did not take ${target} birds`);
            await click('#hum-done');
            if (target === 3) {
                for (let t = 0; t < 120 && (await page.$eval('#hum-done', (b) => b.disabled)); t++) await sleep(100);
                assert.match(await page.$eval('#hum-say', (e) => e.textContent), /Yo dije cinco/, `${slug}: no recast after 3 birds`);
            } else assert.match(await page.$eval('#hum-say', (e) => e.textContent), /¡Perfecto!/, `${slug}: five birds did not finish`);
            continue;
        }
        // A tap the scene needs (La selva: «Miren aquí», Bajar). SVG pins have no .click(), so
        // dispatch the event.
        if (/toquen «Miren aquí»|Toquen Bajar/.test(m)) {
            await page.evaluate(() => { const el = Array.from(document.querySelectorAll('[data-pm-tap]')).find((x) => x.getClientRects().length); if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
            continue;
        }
        if (exact && !counted && /Primero voten|Primero el voto/.test(m)) {
            // Count hands at the first Puerta: 3 for the first option, 1 for the second.
            counted = true;
            await clickShown('.pm-vote [data-mode="exact"]');
            await sleep(100);
            for (const [o, times] of [[0, 3], [1, 1]]) for (let t = 0; t < times; t++) await clickShown(`.pm-vote .pm-cnt button[data-d="1"][data-o="${o}"]`);
            await sleep(100);
            await clickShown('.pm-vote [data-reveal]');
            const res = await checkReveal();
            assert.ok(res.some((r) => /3 de 4 · 75%/.test(r.text) && /1 de 4 · 25%/.test(r.text)), `${slug}: the exact count did not show 3 de 4 · 75%: ${res.map((r) => r.text).join(' | ')}`);
            continue;
        }
        if (/Primero voten|Falta el voto|Primero el voto/.test(m)) {
            // Vote "Casi todos" for the first option in each row still empty, then Revelar.
            await page.evaluate(() => {
                document.querySelectorAll('.pm-vote .pm-row').forEach((row) => {
                    if (!row.getClientRects().length || row.querySelector('[aria-pressed="true"]')) return;
                    const b = row.querySelector('.pm-v[data-q]'); if (b) b.click();
                });
            });
            await sleep(100);
            await clickShown('.pm-vote [data-reveal]');
            await checkReveal();
            continue;
        }
        if (/Toquen Revelar/.test(m)) { await clickShown('.pm-vote [data-reveal]'); await checkReveal(); continue; }
        if (/No hay mayoría/.test(m)) { await clickShown('.pm-vote [data-tie]'); await clickShown('.pm-vote [data-reveal]'); await checkReveal(); continue; }
        if (/elijan un camino/.test(m)) {
            // La selva: the counted-hands run takes the colibríes path, the other the oxcart.
            if (slug === 'la-selva' && exact) { await clickShown('section.fork:not(.locked) .opts .opt:last-child'); continue; }
            if (!(await clickShown('section.fork:not(.locked) .path'))) {
                if (!(await clickShown('section.fork:not(.locked) .opts .opt'))) await clickShown('section.fork:not(.locked) .mi');
            }
            continue;
        }
        if (/toquen una prenda/.test(m)) { await clickShown('.rack .shirt'); continue; }
        if (/campana/.test(m)) { await clickShown('.bell'); continue; }
        if (/respondan/.test(m)) {
            await page.evaluate(() => {
                const o = Array.from(document.querySelectorAll('section:not(.locked) .opts')).find((x) => x.getClientRects().length && !x.closest('.cv') && !x.querySelector('.opt.sel'));
                const b = o && o.querySelector('.opt:not(:disabled)'); if (b) b.click();
            });
            continue;
        }
        if (/pidan/.test(m)) { await clickShown('section.fork:not(.locked) .go'); continue; }
        if (/Un momento/.test(m)) {
            // The story is talking. Presentar goes on by itself when it is ready.
            waits++;
            for (let t = 0; t < 120 && /Un momento/.test(await msg()); t++) await sleep(250);
            continue;
        }
    }
    assert.ok(await recapOpen(), `${slug} ${viewport.width}×${vh}: the recap never opened\n${log.slice(-15).join('\n')}`);
    assert.ok(reveals > 0, `${slug}: no vote was revealed`);
    // The recap: quick votes are words only; an exact count shows the real numbers.
    const recap = await page.evaluate(() => ({
        quick: Array.from(document.querySelectorAll('.pm-recap .pm-qres')).map((q) => q.textContent),
        bars: Array.from(document.querySelectorAll('.pm-recap .pm-bars')).map((q) => q.textContent),
        worth: (document.querySelector('.pm-recap .worth') || { textContent: '' }).textContent,
        all: document.querySelector('.pm-recap').textContent,
    }));
    assert.ok(recap.quick.length, `${slug}: the recap shows no quick vote`);
    for (const q of recap.quick) assert.doesNotMatch(q, /%/, `${slug}: the recap shows a percentage for a quick vote: ${q}`);
    assert.doesNotMatch(recap.all, /aprox|about \d/, `${slug}: the recap invents a number`);
    if (exact) assert.ok(recap.bars.some((b) => /3 de 4 · 75%/.test(b)), `${slug}: the recap lost the exact count`);
    else {
        assert.equal(recap.bars.length, 0, `${slug}: bars for a quick-only session`);
        assert.doesNotMatch(recap.all, /%/, `${slug}: a quick-only recap shows a percentage`);
    }
    assert.deepEqual(errors, [], `${slug}: page errors`);
    await ctx.close();
    return { presses, waits };
}

const SIZES = [{ width: 1440, height: 660 }, { width: 1280, height: 720 }];
for (const slug of ['el-viaje', 'el-mundial', 'la-selva']) {
    for (const [viewport, exact] of [[SIZES[0], false], [SIZES[1], true]]) {
        test(`Presentar walk: ${slug} at ${viewport.width}×${viewport.height}, Siguiente only, never back up the page, ${exact ? 'hands counted at Puerta 1' : 'quick votes only'}`, { skip: !chromium && 'Playwright is not installed', timeout: 600000 }, async () => {
            const srv = await serve();
            const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
            try {
                const { port } = srv.address();
                const r = await walk(browser, `http://127.0.0.1:${port}`, slug, viewport, exact);
                assert.ok(r.presses > 10);
            } finally {
                await browser.close();
                srv.close();
            }
        });
    }
}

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
const STORIES = ['el-viaje', 'el-mundial', 'la-selva'];   // La Habana V2 (AA-267) is a film with the lesson bar's Present: its own test is below
const ACTIVITIES = [...STORIES, 'ser-o-estar'];
// How each entry point opens an activity: the hub and a direct link are plain; the dashboard's
// Show on screen (showcase-teacher.js presentHref) and Mission Control's (teacher.js presentUrl)
// ask for the mode.
const asks = (slug) => (slug === 'ser-o-estar' ? ['#present', '?clase=1'] : ['?mode=presentar&class=TEST01', '#present']);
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

test('Present mode, La Habana: a teacher only, off by default, bigger words, no reload, remembered; a student never gets it', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        const url = '/espanol/la-habana/', on = (p) => p.evaluate(() => { const b = document.querySelector('.lr-present'); return { button: !!b && b.getClientRects().length > 0, pressed: b && b.getAttribute('aria-pressed'), on: document.body.classList.contains('present') }; });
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
        const page = await who.open('/espanol/el-viaje/?mode=presentar&class=TEST01');
        // The cover says who the mode is for; "play as a student" is the normal story.
        assert.match(await page.$eval('.pm-cover', (c) => c.textContent), /Present mode is for signed-in teachers/);
        await page.click('.pm-cover button');
        const r = await page.evaluate(async () => {
            const ST = window.StoryTrack;
            await ST.saveProgress('el-viaje', { state: '{}' });
            return { presenting: await ST.presentar, teacher: await ST.teacher, saved: window.__saved };
        });
        assert.deepEqual(r, { presenting: false, teacher: false, saved: 1 });
        // ¿Ser o estar?: the game a student starts from a "present" link is a solo game.
        const soe = await who.open('/espanol/ser-o-estar/#present');
        await soe.click('#go');
        await soe.waitForFunction(() => (window.__ev || []).some((e) => e[0] === 'soe_start'), null, { timeout: 8000 });
        const start = await soe.evaluate(() => window.__ev.find((e) => e[0] === 'soe_start')[1]);
        assert.equal(start.classMode, false);
        assert.equal(await soe.$('.vote'), null, 'no hands-up count for a student');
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

test('Present mode: the button switches, reloads in the new mode, keeps the class and remembers per teacher', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        for (const slug of STORIES) {
            const who = await as(browser, base, 'teacher');
            const page = await who.open(`/espanol/${slug}/?class=TEST01&src=test`);
            await page.waitForSelector('#present');
            await Promise.all([page.waitForNavigation(), page.click('#present')]);
            await page.waitForSelector('.pm-bar');
            let s = await look(page);
            assert.equal(s.pressed, 'true');
            assert.match(s.url, /mode=presentar/); assert.match(s.url, /class=TEST01/); assert.match(s.url, /src=test/);
            assert.equal(await page.evaluate(() => window.StoryPresentar.classCode), 'TEST01');
            assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('ag-present'))), { t1: 1 });
            // Remembered: a plain link now opens in Present mode for this teacher...
            const again = await who.open(`/espanol/${slug}/`);
            await again.waitForSelector('.pm-bar');
            assert.equal((await look(again)).pressed, 'true', `${slug}: remembered on`);
            // ...but ?mode=solo always wins, and nobody else on this device gets it.
            const solo = await who.open(`/espanol/${slug}/?mode=solo`);
            await solo.waitForSelector('#present');
            assert.equal((await look(solo)).presenting, false);
            // Off again: no question (nothing was voted), a reload, and it is remembered off.
            await Promise.all([again.waitForNavigation(), again.click('#present')]);
            await again.waitForSelector('#present');
            s = await look(again);
            assert.deepEqual([s.pressed, s.presenting], ['false', false]);
            assert.deepEqual(await again.evaluate(() => JSON.parse(localStorage.getItem('ag-present'))), { t1: 0 });
            // #present with nothing else on the link: switching off still reloads.
            const hash = await who.open(`/espanol/${slug}/#present`);
            await hash.waitForSelector('.pm-bar');
            await Promise.all([hash.waitForNavigation(), hash.click('#present')]);
            await hash.waitForSelector('#present');
            s = await look(hash);
            assert.deepEqual([s.pressed, s.presenting, s.url], ['false', false, `/espanol/${slug}/`]);
            assert.deepEqual(who.errors, []);
            await who.ctx.close();
        }
        // The remembered choice is this teacher's: a student on the same browser plays solo.
        const shared = await as(browser, base, 'student');
        const p0 = await shared.open('/espanol/la-selva/');
        await p0.evaluate(() => localStorage.setItem('ag-present', JSON.stringify({ t1: 1 })));
        const p1 = await shared.open('/espanol/la-selva/');
        const s1 = await look(p1);
        assert.deepEqual([s1.button, s1.presenting, await p1.$('.pm-cover')], [false, false, null]);
        await shared.ctx.close();
    });
});

// The flake behind test 12 on busy runners: sign-in finished before the page reached
// /js/story-presentar.js (the last script), so the remembered choice was read before the page
// said it has the button. Hold that script back until sign-in is long done: the choice must hold.
test('Present mode: a remembered choice holds even when sign-in finishes before the page has loaded', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        const who = await as(browser, base, 'teacher');
        await who.ctx.route('**/js/story-presentar.js', async (route) => { await sleep(1500); await route.continue(); });
        const first = await who.open('/espanol/la-selva/');
        await first.evaluate(() => localStorage.setItem('ag-present', JSON.stringify({ t1: 1 })));
        for (const slug of STORIES) {
            const page = await who.open(`/espanol/${slug}/`);
            await page.waitForSelector('.pm-bar', { timeout: 10000 });
            assert.equal((await look(page)).pressed, 'true', `${slug}: remembered on`);
        }
        assert.deepEqual(who.errors, []);
        await who.ctx.close();
    });
});

test('Present mode: leaving asks first only when class votes have not been saved', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        const who = await as(browser, base, 'teacher');
        const page = await who.open('/espanol/el-viaje/?mode=presentar&class=TEST01');
        await page.waitForSelector('.pm-bar');
        const dialogs = [];
        page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
        assert.equal(await page.evaluate(() => window.StoryPresentar.unsaved()), false);
        // A revealed vote that is not in Mission Control yet.
        await page.evaluate(() => { window.StoryPresentar.votes[1] = { first: [{ key: 'a' }] }; });
        assert.equal(await page.evaluate(() => window.StoryPresentar.unsaved()), true);
        await page.click('#present');
        await sleep(300);
        assert.equal(dialogs.length, 1);
        assert.match(dialogs[0], /have not been saved/);
        assert.equal((await look(page)).presenting, true, 'Cancel stays in Present mode');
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

test('Present mode: El Viaje and El Mundial show the class vote only in Present mode; switching it on tracks present_mode', SKIP, async () => {
    await withBrowser(async (browser, base) => {
        const who = await as(browser, base, 'teacher');
        for (const slug of ['el-viaje', 'el-mundial']) {
            const solo = await who.open(`/espanol/${slug}/`);
            assert.equal(await solo.$$eval('.cv', (c) => c.length) > 0, true);
            assert.equal((await look(solo)).classVote, false, `${slug}: the class vote shows in solo play`);
            const on = await who.open(`/espanol/${slug}/?mode=presentar&class=TEST01`);
            await on.waitForSelector('.pm-bar');
            assert.equal((await look(on)).classVote, true, `${slug}: no class vote in Present mode`);
            const ev = await on.evaluate(() => window.__ev.filter((e) => /_mode$/.test(e[0])).map((e) => [e[0], e[1].on]));
            assert.deepEqual(ev, [['present_mode', true]], `${slug}: one present_mode event, no class_mode`);
            assert.deepEqual(await solo.evaluate(() => window.__ev.filter((e) => /_mode$/.test(e[0]))), [], `${slug}: solo play tracks no mode event`);
        }
        await who.ctx.close();
    });
});

/* ── The six simulations and the Skills Labs match (AA-60 VS3; Jolene's Lemonade joined in AA-155, Start It in AA-166, Make the Call in AA-168) ─────────────── */
const SIMS = { 'the-dig': '#present', 'what-did-you-just-tell-it': '#present', watercycle: '#presentBtn', seasons: '#presentBtn', 'wolves-and-deer': '#presentBtn', snowball: '#presentBtn', 'jolenes-lemonade': '#present', 'talking-through-conflict': '#tbar [data-present]', 'start-it': '#present', 'make-the-call': '#present' };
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
            const who = await as(browser, base, 'teacher');
            const page = await who.open(SIM_PATH(slug));
            await page.waitForSelector(sel, { state: 'visible' });
            let s = await simLook(page, sel);
            assert.deepEqual([s.label, s.pressed, s.presenting, s.modes], ['Present mode', 'false', false, []], `${slug}: off by default`);
            await page.click(sel);
            s = await simLook(page, sel);
            assert.deepEqual([s.label, s.pressed, s.presenting, s.modes], ['Present mode', 'true', true, [['present_mode', true]]], `${slug}: switched on`);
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
    const pages = [...STORIES.map((s) => `espanol/${s}/index.html`), 'espanol/ser-o-estar/index.html', ...Object.keys(SIMS).map((s) => `${SIM_PATH(s).slice(1)}index.html`), 'js/story-presentar.js'];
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
