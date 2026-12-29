// THE WORLD WALK (AA-300): student Home's world, from space to a story's last screen and back, on the
// real dashboard against the LOCAL Firebase emulators.
//
//   npm run test:world-walk
//
//   1. The opening: a new student picks "student", sees the world from space once, flies down, meets
//      somebody, and lands back on the same place. A reload doesn't show it again.
//   2. Every story that is on, to its end by two paths (first answers, last answers), from its card and
//      back to the same card; the lesson button at the end opens its lesson. The four counts are
//      written with the story's id and nothing else.
//   3. The same trip with the keyboard only.
//   4. Who never gets the opening: a class code, a lesson in progress, a tab's or a story's address, a
//      teacher, blocked storage. A story's address opens straight to it; an off story's opens the map.
//   5. Teachers (the preview): the old hero, and the row below with the way in; nothing is counted.
//   6. Six window sizes: nothing overlaps, runs off the side or is cut off.
// WORLD_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulators.
import { test as one, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:world-walk)' : false;
const SHOTS = process.env.WORLD_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const load = async (f) => import(`data:text/javascript;base64,${(await readFile(join(ROOT, f))).toString('base64')}`);
const { CARDS, cards } = await load('world/cards.js');
const { STORIES, PLACES } = await load('world/stories.js');

// Four walks at a time: each has a browser context and an account of its own.
const walks = [];
const test = (name, opts, fn) => walks.push([name, opts, fn]);

let srv, base, browser, db, authCore;
before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    initializeApp({ projectId: APP }, 'world-walk');
    db = getFirestore(getApp('world-walk'));
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
    srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p === '/') p = '/dashboard/index.html';
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
            res.end(body);
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}`;
    browser = await chromium.launch();
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

// A browser of its own. `got`: every world file it asked for. Lessons are stubbed: the walk is the way in.
async function device({ width = 1366, height = 768, motion = 'reduce', init = null } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: motion, deviceScaleFactor: SHOTS ? 2 : 1 });
    const got = [], errors = [], outside = [];
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (u.protocol === 'data:' || u.protocol === 'blob:') return r.continue();
        if (u.origin === base && u.pathname.startsWith('/world/')) got.push(u.pathname.slice(7));
        if (u.origin === base && r.request().isNavigationRequest() && u.pathname !== '/') return r.fulfill({ status: 200, contentType: 'text/html', body: '<title>lesson</title>' });
        if (u.origin === base || u.host === 'www.gstatic.com' || u.host === EMU || u.host === AUTH_EMU) return r.continue();
        outside.push(u.href);
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('response', (r) => { if (r.status() === 404 && r.url().startsWith(base)) errors.push(`404 ${r.url()}`); });
    return { ctx, page, got, errors, outside };
}
const seen = () => { try { localStorage.setItem('ag_space_seen', '1'); } catch (e) { /* */ } };
const settled = (page) => page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-hero-in .sc-slide'), null, { timeout: 30000 });
const until = async (fn, what) => { for (let i = 0; i < 80; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(what); };
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(350); await page.screenshot({ path: join(SHOTS, `${name}.png`) }); } };
const worldEvents = async (uid) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((d) => d.data()).filter((e) => /^world_/.test(e.event)).sort((a, b) => a.clientTs - b.clientTs);
// Where things are: the address, and what has focus (inside the world too).
const at = (page) => page.evaluate(() => {
    const deep = (r) => (r.activeElement && r.activeElement.shadowRoot && r.activeElement.shadowRoot.activeElement ? deep(r.activeElement.shadowRoot) : r.activeElement);
    const f = deep(document), w = document.getElementById('ag-world-box');
    return { hash: location.hash.replace('#home', ''), focus: f ? f.id || f.getAttribute('aria-label') || f.tagName + ' ' + f.textContent.trim().slice(0, 40) : '', world: !!w && !w.classList.contains('off'), story: !!w && !w.shadowRoot.getElementById('story').hidden, space: !!document.getElementById('space') && !document.getElementById('space').hidden };
});
async function student(page) {
    await page.goto(`${base}/`);
    await page.click('#welcome [data-role="student"]');
    await settled(page);
}
// Press on through an open story. which: 0 = always the first answer, -1 = always the last.
async function play(page, which, each = null) {
    for (let n = 0; n < 60; n++) {
        await page.waitForFunction(() => { const i = document.getElementById('ag-world-box').shadowRoot.querySelector('#fr .pic:not(.out)'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 10000 });
        if (each) await each(n);
        if (await page.locator('#story.end').count() && !(await page.locator('#acts .nx', { hasText: /^Next$/ }).count())) return n;
        await page.locator('#acts button:not(.bk)').nth(which).click();
    }
    assert.fail('the story ends');
}

test('1. the opening from space, once, and a trip to Cambodia and back', { skip, timeout: 90000 }, async () => {
    const { ctx, page, got, errors, outside } = await device();
    await page.goto(`${base}/`);
    await page.waitForSelector('#welcome [data-role="student"]', { state: 'visible' });
    await settled(page);
    assert.equal((await at(page)).space, false, 'the welcome card comes first');
    await page.click('#welcome [data-role="student"]');
    await page.waitForSelector('#space', { state: 'visible', timeout: 15000 });
    assert.deepEqual(await at(page), { hash: '', focus: 'sp-t', world: false, story: false, space: true });
    assert.deepEqual(await page.evaluate(() => [...document.body.children].filter((e) => !(e.inert || e.id === 'space-wrap' || /SCRIPT|STYLE|TEMPLATE|LINK|NOSCRIPT/.test(e.tagName))).map((e) => e.outerHTML.slice(0, 200))), [], 'nothing behind it can be reached');
    assert.deepEqual(got.filter((f) => /^(m\/|world\.|stories)/.test(f)), [], 'the map is not loaded yet');
    await shot(page, 'space');
    await page.click('#sp-fly');
    await page.waitForSelector('#ag-world-box:not(.off)', { state: 'attached' });
    await until(async () => !(await at(page)).space, 'the view from space goes');
    assert.deepEqual(await at(page), { hash: '#world', focus: "Jodi's Schoolhouse: Digital Decisions, AI Decisions", world: true, story: false, space: false });
    await shot(page, 'map');
    await page.locator('.pin', { hasText: 'Cambodia' }).evaluate((b) => b.click());
    assert.match(await page.textContent('#card'), /The man on the bus/);
    await shot(page, 'place');
    await page.click('#go');
    await until(async () => (await at(page)).story, 'the story opens');
    assert.equal((await at(page)).hash, '#world/bus');
    await page.click('#sx');
    await until(async () => !(await at(page)).story, 'it closes');
    assert.equal((await at(page)).hash, '#world');
    await page.waitForTimeout(200);
    assert.match((await at(page)).focus.slice(0, 60), /^Cambodia/);
    await page.goBack();
    await until(async () => !(await at(page)).world, 'Back leaves the world');
    assert.equal((await at(page)).hash, '');
    await page.goForward();
    await until(async () => (await at(page)).world, 'Forward returns to it');
    const uid = await page.evaluate(() => window.agDash.uid);
    await until(async () => (await worldEvents(uid)).length === 3, 'three counts are written');   // before the reload can drop one
    await page.goBack();
    await page.reload();
    await settled(page);
    await page.waitForTimeout(1200);
    assert.equal((await at(page)).space, false, 'once on a device');
    // Any time after, with the button. Escape goes back to Home.
    await page.click('#sc-space-go');
    await page.waitForSelector('#space', { state: 'visible' });
    await until(async () => (await at(page)).focus === 'sp-fly', 'focus is on the way down');
    await page.keyboard.press('Escape');
    await until(async () => !(await at(page)).space, 'Escape');
    assert.equal((await at(page)).focus, 'sc-hero-title');
    const ev = await worldEvents(uid);
    assert.deepEqual(ev.map((e) => [e.event, e.meta]), [['world_open', {}], ['world_story_open', { item: 'bus' }], ['world_open', {}]]);
    assert.ok(ev.every((e) => e.stream === 'world' && e.module === 'world' && e.role === 'student'));
    assert.deepEqual(errors, []);
    assert.deepEqual(outside.filter((u) => !/googleapis|google-analytics|googletagmanager/.test(u)), [], 'no other host');
    await ctx.close();
});

test('1b. with motion on, the flight lands on the map', { skip, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await device({ motion: 'no-preference' });
    await page.goto(`${base}/`);
    await page.click('#welcome [data-role="student"]');
    await page.waitForSelector('#space', { state: 'visible', timeout: 15000 });
    await page.click('#sp-dot');
    await until(async () => { const a = await at(page); return !a.space && a.world && /^Jodi/.test(a.focus); }, 'it lands');
    await page.waitForTimeout(400);
    await page.click('#goSpace');
    await until(async () => (await at(page)).focus === 'sp-fly', 'and back up');
    await page.click('#sp-dash');
    await until(async () => { const a = await at(page); return !a.space && !a.world && a.focus === 'sc-hero-title'; }, 'and home');
    assert.equal(await page.evaluate(() => document.querySelectorAll('body > [inert]:not(#welcome)').length + (document.getElementById('sc-main').inert ? 1 : 0)), 0, 'Home can be used again');
    assert.deepEqual(errors, []);
    await ctx.close();
});

const on = skip ? [] : cards();
const quarter = Math.ceil(on.length / 3);
for (let q = 0; q * quarter < on.length; q++) {
    const mine = on.slice(q * quarter, (q + 1) * quarter);
    test(`2. to the end by two paths: ${mine.map((c) => c.id).join(', ')}`, { skip, timeout: 180000 }, async () => {
        const { ctx, page, got, errors } = await device({ init: seen });
        await student(page);
        assert.deepEqual(got.filter((f) => !/^(hero-\d+\.webp|cards\.js|s\/[a-z0-9-]+-t\.webp)$/.test(f)), [], 'Home loads only its picture and its cards');
        const uid = await page.evaluate(() => window.agDash.uid);
        const more = page.locator('#ppl-all');
        assert.equal(await more.textContent(), `See all ${on.length}`, 'the number is counted');
        assert.equal(await page.locator('.ppl [data-meet]:visible').count(), 4);
        await more.click();
        assert.equal(await page.locator('.ppl [data-meet]:visible').count(), on.length);
        const want = [];
        for (const c of mine) {
            for (const which of [0, -1]) {
                await page.click(`#ppl-${c.id}`);
                await until(async () => (await at(page)).story, `${c.id} opens`);
                assert.deepEqual([(await at(page)).hash, (await at(page)).focus], [`#world/${c.id}`, 'line']);
                await play(page, which);
                want.push(['world_story_open', c.id], ['world_story_finish', c.id]);
                if (which === 0 && SHOTS) await shot(page, `end-${c.id}`);
                await page.locator('#acts button', { hasText: 'Back to the map' }).click();
                await until(async () => !(await at(page)).story, `${c.id} closes`);
                assert.deepEqual([(await at(page)).hash, (await at(page)).focus], ['', `ppl-${c.id}`], 'back on the card that opened it');
            }
        }
        for (const c of mine) {
            const lesson = Object.values(STORIES[c.id].steps).flatMap((s) => s[2]).find((x) => x[1][0] === '/');
            if (!lesson) continue;
            await until(async () => (await worldEvents(uid)).length >= want.length, 'the counts so far are written');   // before the reload can drop one
            await page.goto('about:blank');   // so the address below is one fresh page load, counted once
            await page.goto(`${base}/#world/${c.id}`);
            await until(async () => (await at(page)).story, `${c.id} opens from its address`);
            await play(page, 0);
            want.push(['world_story_open', c.id], ['world_story_finish', c.id], ['world_lesson_open', c.id]);
            await page.locator('#acts a').click();
            await page.waitForURL(`**${lesson[1]}`);
        }
        await until(async () => (await worldEvents(uid)).length >= want.length, 'every count is written');
        const ev = await worldEvents(uid);
        assert.deepEqual(ev.map((e) => [e.event, e.meta.item]), want);
        assert.ok(ev.every((e) => Object.keys(e.meta).join() === 'item'), 'the story, and nothing about answers');
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('3. the whole trip with the keyboard only', { skip, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await device({ init: seen });
    await student(page);
    const tabTo = async (want, max = 90) => { for (let i = 0; i < max; i++) { if (want.test((await at(page)).focus)) return; await page.keyboard.press('Tab'); } assert.fail(`Tab reaches ${want}, not ${(await at(page)).focus}`); };
    await tabTo(/^sc-world-go$/);
    await page.keyboard.press('Enter');
    await until(async () => /^Jodi/.test((await at(page)).focus), 'focus goes into the map');
    await tabTo(/^Cambodia/);
    assert.ok(await page.evaluate(() => { const r = document.getElementById('ag-world-box').shadowRoot.activeElement.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }), 'the place with focus is on screen');
    await page.keyboard.press('Enter');
    await until(async () => (await at(page)).focus === 'Close', 'focus goes into the card');
    await tabTo(/^go$/, 3);
    await page.keyboard.press('Enter');
    await until(async () => (await at(page)).story, 'the story opens');
    for (let i = 0; i < 40 && !(await page.locator('#story.end').count()); i++) {
        const f = await page.evaluate(() => { const a = document.getElementById('ag-world-box').shadowRoot.activeElement; return a && a.closest('#acts') && !a.classList.contains('bk'); });
        await page.keyboard.press(f ? 'Enter' : 'Tab');
        await page.waitForTimeout(60);
    }
    assert.equal(await page.locator('#story.end').count(), 1, 'the end is reached');
    // Focus never leaves the open story.
    for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Tab');
        const where = await page.evaluate(() => { const a = document.activeElement, r = document.getElementById('ag-world-box').shadowRoot.activeElement; return a === document.body || (r && r.closest('#story')) ? 'in' : `${a.tagName}#${a.id} > ${r ? r.id || r.className : 'nothing'}`; });
        assert.equal(where, 'in');
    }
    await page.keyboard.press('Escape');
    await until(async () => /^Cambodia/.test((await at(page)).focus), 'focus returns to the place');
    // Everything on the map is in the list too.
    await page.locator('#mList').focus();
    await page.keyboard.press('Enter');
    const list = await page.evaluate(() => document.getElementById('ag-world-box').shadowRoot.getElementById('list').innerText);
    for (const c of on) assert.ok(list.includes(c.title), `${c.title} is in the list`);
    for (const p of PLACES) { (p.lessons || []).forEach((l) => assert.ok(list.includes(l[0]), l[0])); if (p.stops) assert.ok(list.includes(p.name), p.name); }
    for (const c of CARDS.filter((x) => !x.on)) assert.ok(!list.includes(c.title), `${c.title} is off`);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('4. who never gets the opening, and addresses', { skip, timeout: 170000 }, async () => {
    const role = () => { try { localStorage.setItem('ag_role', 'student'); } catch (e) { /* */ } };
    const quiet = async (page, why) => { await settled(page); await page.waitForTimeout(900); assert.equal((await at(page)).space, false, why); };
    await Promise.all([
        (async () => {   // one browser, one address after another; none uses the opening up
            const { ctx, page } = await device({ init: role });
            for (const u of ['/?code=ABC123', '/?join=ABC123', '/#labs', '/#world', '/#world/fiji', '/?lead=the-dig', '/?hub=games']) {
                await page.goto('about:blank');
                await page.goto(`${base}${u}`);
                await quiet(page, u);
            }
            assert.equal(await page.evaluate(() => localStorage.getItem('ag_space_seen')), null);
            await page.goto('about:blank');
            await page.goto(`${base}/#world/fiji`);
            await until(async () => (await at(page)).story, 'a story opens from its address');
            await page.click('#sx');
            await until(async () => { const a = await at(page); return a.hash === '#world' && /^Fiji/.test(a.focus); }, 'and closes onto the map');
            for (const id of [...CARDS.filter((c) => !c.on).map((c) => c.id), 'nobody']) {
                await page.goto('about:blank');
                await page.goto(`${base}/#world/${id}`);
                await until(async () => { const a = await at(page); return a.world && a.hash === '#world' && !a.story; }, `${id} opens the map`);
                assert.equal(await page.locator(`[data-m="${id}"], [data-meet="${id}"]`).count(), 0);
            }
            // Havana has both its story and its lesson.
            await page.locator('.pin', { hasText: 'Havana' }).evaluate((b) => b.click());
            assert.match(await page.textContent('#card'), /Meet her[\s\S]*La Habana/);
            // With a lesson in progress, plain / goes straight to Home, and the button says so.
            const uid = await page.evaluate(() => window.agDash.uid);
            await db.doc(`artifacts/${APP}/users/${uid}/module_progress/social-intelligence`).set({ lastStep: 3, furthestStep: 3, step: 3, lastUpdated: new Date() });
            await page.goto('about:blank');
            await page.goto(`${base}/`);
            await quiet(page, 'a lesson in progress');
            assert.match(await page.textContent('#sc-hero-start'), /^Keep going: /);
            await ctx.close();
        })(),
        (async () => {
            const { ctx, page } = await device({ init: () => { const no = () => { throw new Error('blocked'); }; Storage.prototype.setItem = no; Storage.prototype.getItem = no; } });
            await page.goto(`${base}/`);
            const b = page.locator('#welcome [data-role="student"]');
            await page.waitForTimeout(1500);
            if (await b.isVisible()) await b.click();
            await quiet(page, 'storage blocked');
            await ctx.close();
        })(),
        (async () => {   // a returning guest with nothing going on: the opening, on the way in
            const { ctx, page } = await device({ init: role });
            await page.goto(`${base}/?src=tpt`);
            await page.waitForSelector('#space', { state: 'visible', timeout: 20000 });
            await ctx.close();
        })(),
    ]);
});

test('5. a teacher looking around: the old hero, the row, the world, and no counts', { skip, timeout: 90000 }, async () => {
    const { ctx, page, errors } = await device();
    await page.goto(`${base}/`);
    await page.click('#welcome [data-role="teacher"]');
    await settled(page);
    await page.waitForSelector('#sc-hero-in .sc-slide:not([hidden]) [data-ns-try]', { timeout: 20000 });
    await page.waitForTimeout(900);
    assert.equal((await at(page)).space, false);
    assert.ok(await page.locator('.sc-dot').count() > 1, 'the slides are still there');
    assert.equal(await page.locator('#sc-world-go').count(), 0);
    const last = await page.evaluate(() => { const s = [...document.querySelectorAll('#sc-home-rows > *')]; return s.findIndex((e) => e.classList.contains('ppl')) > 0; });
    assert.ok(last, 'the row is under what was there');
    await page.click('#ppl-world');
    await until(async () => (await at(page)).world, 'the world opens');
    await page.goBack();
    await until(async () => (await at(page)).focus === 'ppl-world', 'and comes back to the button');
    await page.click('#ppl-fiji');
    await until(async () => (await at(page)).story, 'a story opens');
    await play(page, 0);
    await page.waitForTimeout(600);
    assert.deepEqual(await worldEvents(await page.evaluate(() => window.agDash.uid)), []);
    assert.deepEqual(errors, []);
    await ctx.close();
});

// What is wrong with the screen, in words: off the side, cut off, or one control over another.
const wrong = (page, sel) => page.evaluate((s) => {
    const R = document.getElementById('ag-world-box') ? document.getElementById('ag-world-box').shadowRoot : null;
    const out = [], W = innerWidth, H = innerHeight;
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('the page scrolls sideways');
    const all = [...(R ? R.querySelectorAll(s) : []), ...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
    const name = (e) => e.id || e.textContent.trim().slice(0, 30) || e.className;
    const box = (e) => e.getBoundingClientRect();
    for (const e of all) {
        const r = box(e);
        if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(`${name(e)} is cut off (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
        if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible') out.push(`${name(e)} hides some of its words`);
    }
    for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
        if (all[i].contains(all[k]) || all[k].contains(all[i])) continue;
        const a = box(all[i]), b = box(all[k]);
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) out.push(`${name(all[i])} overlaps ${name(all[k])}`);
    }
    return out;
}, sel);
for (const [width, height] of [[1366, 768], [1366, 650], [1024, 768], [768, 1024], [390, 844], [360, 740]]) {
    test(`6. ${width}x${height}: Home, space, the map, the list and every story fit`, { skip, timeout: 170000 }, async () => {
        const { ctx, page, errors } = await device({ width, height, init: seen });
        await student(page);
        await page.evaluate(() => document.fonts.ready);
        const bad = [], look = async (where, sel) => (await wrong(page, sel)).forEach((x) => bad.push(`${where}: ${x}`));
        await shot(page, `home-${width}x${height}`);
        await look('Home', '#sc-hero-title, #sc-world-go, #sc-hero-start, #sc-space-go, .sc-hero .sc-blurb, .sc-search, .sc-av');
        await page.evaluate(() => document.querySelector('.ppl').scrollIntoView({ block: 'center' }));
        await shot(page, `people-${width}x${height}`);
        await page.evaluate(() => scrollTo(0, 0));
        await page.click('#sc-space-go');
        await page.waitForSelector('#space', { state: 'visible' });
        await shot(page, `space-${width}x${height}`);
        await look('Space', '#sp-t, #sp-fly, #sp-dash, #sp-dot, #sp-sayhi p');
        await page.click('#sp-fly');
        await until(async () => { const a = await at(page); return a.world && !a.space; }, 'the map');
        await shot(page, `map-${width}x${height}`);
        await look('Map', '#goSpace, #goHome, .seg, #left, #right, #sc-top .sc-tabs button, .sc-av');
        for (const name of ['Cambodia', 'Camp', "Jodi's Schoolhouse", 'Fiji', 'Mexico']) {
            await page.locator('.pin').filter({ has: page.locator('b', { hasText: new RegExp(`^${name}$`) }) }).evaluate((b) => b.click());
            await page.waitForTimeout(60);
            await look(`${name}'s card`, '#card, #goSpace, .seg');
            if (name === 'Camp') await shot(page, `camp-${width}x${height}`);
        }
        await page.locator('#card .x').click();
        await page.click('#goHome');
        await page.waitForTimeout(60);
        await look('The schoolhouse', '#hello, #goSpace, .seg');
        await shot(page, `schoolhouse-${width}x${height}`);
        await page.click('#mList');
        await look('List', '#goSpace, .seg');
        await shot(page, `list-${width}x${height}`);
        for (const c of on) {
            await page.evaluate((id) => { location.hash = `world/${id}`; }, c.id);
            await until(async () => { const a = await at(page); return a.story && a.hash === `#world/${c.id}`; }, `${c.id} opens`);
            await play(page, -1, async (n) => {
                await look(`${c.id} screen ${n + 1}`, '#pl2, #sx, #say, #acts button, #acts a, #line');
                if (SHOTS && (n === 0 || n === 2)) await shot(page, `story-${c.id}-${n}-${width}x${height}`);
            });
            if (SHOTS) await shot(page, `story-${c.id}-end-${width}x${height}`);
        }
        assert.deepEqual(bad, []);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

describe('the world', { concurrency: 4 }, () => { for (const w of walks) one(...w); });
