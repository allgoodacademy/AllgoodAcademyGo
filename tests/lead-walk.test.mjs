// LANDING LEAD WALK (AA-174, LD1): "Start here" on the real dashboard, for each lead, at
// 1366x650 and 390x780, against the LOCAL Firebase emulators.
//
//   npm run test:teacher-preview   (starts the emulators, runs this and teacher-preview-walk)
//
// For each lead and size:
//   new student       nothing is counted behind the welcome card, or behind the view from space that
//                     follows it (AA-300); then the lead is the second button under "Where to
//                     today?", search names it, "shown" counts once (a reload adds none), pressing
//                     it counts "pressed" once and its launch has place 'lead'.
//   teacher preview   the same lead, Try it first and white, the card's new words; after Try it,
//                     Assign to a class is the main button again. Her launch says preview.
//   returning student that button is Keep going, and no lead is counted.
// And ?lead= shows a lead without remembering, counting or marking it.
// LEAD_SHOTS=<dir> saves a screenshot of each. Skips without Playwright or the emulator.
import { test, before, after } from 'node:test';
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:teacher-preview)' : false;
const SHOTS = process.env.LEAD_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const LEADS = { 'the-dig': { name: 'The Dig', url: '/simulations/the-dig/' }, 'start-it': { name: 'Start It, Plan It, Finish It', url: '/jsh/skills-labs/start-it-plan-it-finish-it/' } };
const SIZES = [{ width: 1366, height: 650 }, { width: 390, height: 780 }];

let srv, base, browser, db, authCore;
before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    initializeApp({ projectId: APP }, 'lead-walk');
    db = getFirestore(getApp('lead-walk'));
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
    assert.match(authCore, /connectAuthEmulator\(auth/);
    assert.match(authCore, /connectFirestoreEmulator\(db/);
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

// A device that was given `lead`. `counts` collects the counter's lead paths; the counter itself
// never leaves the machine. The two lessons are stubbed: this walk is about the way in.
async function device(size, lead) {
    const ctx = await browser.newContext({ viewport: size, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const counts = [], errors = [];
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (u.host === 'firestore.googleapis.com' && u.pathname.endsWith(':commit')) {
            const p = JSON.parse(r.request().postData()).writes[0].update.fields.path.stringValue;
            if (p.startsWith('/welcome/lead/')) counts.push(p);
            return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
        }
        if (Object.values(LEADS).some((l) => u.pathname === l.url)) return r.fulfill({ status: 200, contentType: 'text/html', body: '<title>lesson</title>' });
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || u.host === EMU || u.host === AUTH_EMU) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    if (lead) await ctx.addInitScript((id) => { try { if (!localStorage.getItem('aa_lead_v1')) localStorage.setItem('aa_lead_v1', id); } catch (e) { /* */ } }, lead);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    return { ctx, page, counts, errors };
}
const settled = (page) => page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-hero-in .sc-slide'), null, { timeout: 20000 });
const hero = (page) => page.evaluate(() => {
    const words = (el) => [...el.childNodes].filter((n) => !(n.classList && n.classList.contains('sr'))).map((n) => n.textContent).join('').trim();
    const slides = [...document.querySelectorAll('#sc-hero-in .sc-slide')];
    return {
        titles: slides.map((s) => s.querySelector('h1, h2').textContent),
        
        btns: [...slides[0].querySelectorAll('.sc-btns a, .sc-btns [data-world]')].map((a) => ({ text: words(a).replace(/\s+/g, ' '), main: a.classList.contains('go'), h: a.getBoundingClientRect().height })),
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
});
const until = async (fn, what) => { for (let i = 0; i < 80; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(what); };
const launchesOf = async (uid) => (await db.collection(`artifacts/${APP}/users/${uid}/launches`).get()).docs.map((d) => d.data());
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };

for (const [id, lead] of Object.entries(LEADS)) for (const size of SIZES) {
    const other = Object.entries(LEADS).find(([k]) => k !== id)[1];
    const at = `${id} ${size.width}`;
    const shown = `/welcome/lead/${id}/`, play = `/welcome/lead/${id}/play/`;

    test(`${at}: a new student`, { skip, timeout: 90000 }, async () => {
        const { ctx, page, counts, errors } = await device(size, id);
        await page.goto(`${base}/`);
        await page.waitForSelector('#welcome [data-role="student"]', { state: 'visible' });
        await settled(page);
        await page.waitForTimeout(1300);
        assert.deepEqual(counts, [], 'nothing is counted behind the welcome card');
        await page.click('#welcome [data-role="student"]');
        await page.waitForSelector('#space', { state: 'visible', timeout: 15000 });
        await page.waitForTimeout(1300);
        assert.deepEqual(counts, [], 'nothing is counted behind the view from space');
        await page.click('#sp-dash');
        await until(() => counts.length, 'the lead is counted once it is on screen');
        const h = await hero(page);
        assert.deepEqual(h.titles, ['Where to today?']);
        assert.deepEqual(h.btns.map((b) => [b.text, b.main]), [['Step into the world', true], [`Start here: ${lead.name}`, false]]);
        assert.ok(h.btns.every((b) => b.h >= 44), JSON.stringify(h.btns));
        assert.equal(h.overflow, false, 'no sideways scroll');
        await shot(page, `${id}-${size.width}-student`);
        await page.reload();
        await settled(page);
        await page.waitForTimeout(1300);
        assert.equal((await hero(page)).btns[1].text, `Start here: ${lead.name}`, 'the same lead after a reload');
        assert.deepEqual(counts, [shown], 'shown once per visit');
        await page.keyboard.press('/');
        await page.waitForSelector('[data-sugg="start-here"]', { timeout: 10000 });
        const sugg = await page.textContent('[data-sugg="start-here"]');
        assert.ok(sugg.includes(`Start here: ${lead.name}`) && !/Safe or not safe/.test(sugg), sugg);
        await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');
        const uid = await page.evaluate(() => window.agDash.uid);
        await page.click('#sc-hero-start');
        await page.waitForURL(`**${lead.url}`);
        await until(async () => (await launchesOf(uid)).length, 'the launch is recorded');
        const [l] = await launchesOf(uid);
        assert.deepEqual([l.place, l.preview, l.targetUrl], ['lead', undefined, lead.url]);
        assert.deepEqual(counts, [shown, play]);
        assert.deepEqual(errors, []);
        await ctx.close();
    });

    test(`${at}: a teacher in preview`, { skip, timeout: 90000 }, async () => {
        const { ctx, page, counts, errors } = await device(size, id);
        await page.goto(`${base}/`);
        await page.click('#welcome [data-role="teacher"]');
        await settled(page);
        await page.waitForSelector('#ns-card', { state: 'visible', timeout: 20000 });
        // The card can be up a moment before the hero turns from the student's into hers: the teacher face is its own file.
        await page.waitForSelector('#sc-hero-in .sc-slide:not([hidden]) [data-ns-try]', { timeout: 20000 });
        let h = await hero(page);
        assert.equal(h.titles[0], lead.name);
        assert.ok(!h.titles.includes(other.name));
        assert.deepEqual(h.btns.map((b) => [b.text, b.main]), [['Try it', true], ['Assign to a class', false]], 'Try it is the main button');
        assert.ok(h.btns.every((b) => b.h >= 44), JSON.stringify(h.btns));
        assert.equal(h.overflow, false);
        assert.match(await page.textContent('#ns-card'), /Try the first few minutes of a lesson the way a student would\. No account needed\./);
        await shot(page, `${id}-${size.width}-teacher`);
        const uid = await page.evaluate(() => window.agDash.uid);
        await page.click('#sc-hero-in .sc-slide:not([hidden]) [data-ns-try]');
        await page.waitForURL(`**${lead.url}`);
        await until(async () => (await launchesOf(uid)).length, 'the launch is recorded');
        const [l] = await launchesOf(uid);
        assert.deepEqual([l.place, l.preview], ['lead', true], 'a teacher looking around is not a student');
        assert.ok(counts.includes(play));
        await page.goto(`${base}/`);
        await settled(page);
        h = await hero(page);
        assert.deepEqual(h.btns.map((b) => [b.text, b.main]), [['Assign to a class', true], ['Try it', false]], 'after a try, Assign leads again');
        assert.equal(h.titles[0], lead.name);
        // See it as a student: the same lead.
        await page.evaluate(() => document.getElementById('sc-asstu').click());
        await page.waitForFunction(() => /^Start here: /.test((document.querySelector('#sc-hero-start') || {}).textContent || ''));
        assert.equal((await hero(page)).btns[1].text, `Start here: ${lead.name}`);
        assert.equal(await page.evaluate(() => !!document.getElementById('space')), false, 'no opening from space for a teacher');
        assert.deepEqual(errors, []);
        await ctx.close();
    });

    test(`${at}: a returning student`, { skip, timeout: 90000 }, async () => {
        const { ctx, page, counts, errors } = await device(size, id);
        await page.goto(`${base}/`);
        await page.click('#welcome [data-role="student"]');
        await settled(page);
        await page.click('#sp-dash');
        await until(() => counts.length, 'the first visit counts the lead');
        const uid = await page.evaluate(() => window.agDash.uid);
        await db.doc(`artifacts/${APP}/users/${uid}/module_progress/social-intelligence`).set({ lastStep: 3, furthestStep: 3, step: 3, lastUpdated: new Date() });
        await page.evaluate(() => sessionStorage.clear());   // a new visit
        await page.reload();
        await settled(page);
        await page.waitForTimeout(1300);
        const h = await hero(page);
        assert.match(h.btns[1].text, /^Keep going: /);
        assert.ok(!h.btns.some((b) => b.text.includes(other.name)), JSON.stringify(h.btns));
        assert.deepEqual(counts, [shown], 'the second visit showed no lead, so it counts none');
        await shot(page, `${id}-${size.width}-returning`);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('?lead= shows that lead without remembering, counting or marking it', { skip, timeout: 60000 }, async () => {
    const { ctx, page, counts } = await device(SIZES[0], 'the-dig');
    await page.goto(`${base}/?lead=start-it`);
    await page.click('#welcome [data-role="student"]');
    await settled(page);
    await page.waitForTimeout(1300);
    assert.equal((await hero(page)).btns[1].text, `Start here: ${LEADS['start-it'].name}`);
    assert.equal(await page.evaluate(() => localStorage.getItem('aa_lead_v1')), 'the-dig');
    const uid = await page.evaluate(() => window.agDash.uid);
    await page.click('#sc-hero-start');
    await page.waitForURL(`**${LEADS['start-it'].url}`);
    await until(async () => (await launchesOf(uid)).length, 'the launch is recorded');
    assert.equal((await launchesOf(uid))[0].place, undefined);
    assert.deepEqual(counts, []);
    await ctx.close();
});
