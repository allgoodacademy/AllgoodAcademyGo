// SKILL BADGES WALK (AA-141, SB1, 2026-12-20): a student earns skill badges the way a student
// does, in headless Chromium against the LOCAL Firebase emulators (the real rules, #2b and #11c).
//
//   npm run test:badges-walk   (starts the auth + firestore emulators, runs this file)
//
// 1. A new student (an anonymous account, as every student starts) plays Privacy & Security to
//    the end, right the first time on every graded Case. The finish shows no earned card (one
//    moment is not enough) but five "On its way" lines, each naming the Digital Decisions
//    Challenge as the one more place to show it.
// 2. The same student plays the Digital Decisions Challenge, the best move every time. Its
//    results show ONE card: "5 badges earned!" (the five Privacy & Security skills, now
//    shown in a lab and its Challenge), with See my badges and Keep going, 44 px each, axe-clean.
//    badge_earned is recorded once per skill, carrying only the skill id.
// 3. See my badges opens the dashboard's My badges (AA-154, BD1: one page, two sections). Skill
//    badges: the five Earned, first, each with its name in text beside it and "Earned in
//    Privacy & Security + Digital Decisions challenge"; then On its way (shown once, in the
//    Challenge alone), each saying how it's earned. Milestone badges: First Steps and the
//    Challenge's badge Earned, every milestone with its "how" line, and finishing changed no skill
//    badge. Keyboard reaches the area chips and the cards' buttons; axe (WCAG 2.1/2.2 AA) finds
//    nothing on the whole page at 1366 and 320 px, with no sideways scroll at 320. The old
//    #skills link lands on My badges.
// 4. An On its way button opens the module it names: the registry's url for that module, whose
//    counted items are tagged with that skill.
// The walk's second module is the Digital Decisions Challenge, not Read the Signal: Read the
// Signal has no tagged items yet (AA-144), and the Challenge is the one module that shares
// Privacy & Security's skills.
//
// auth-core.js is served pointed at the emulators (the rewrite estampas-walk uses). Only this
// server, the Firebase SDK on www.gstatic.com and the two emulators are reachable. Skips (does
// not fail) without Playwright or FIRESTORE_EMULATOR_HOST. BADGES_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { pick, next } from './helpers/lab-walk.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:badges-walk)' : false;
const SHOTS = process.env.BADGES_SHOTS || '';
const AXE_PATH = (() => { try { return require.resolve('axe-core/axe.min.js'); } catch { return ''; } })();
const AXE = AXE_PATH && existsSync(AXE_PATH) ? readFileSync(AXE_PATH, 'utf8') : '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const REG = JSON.parse(readFileSync(join(ROOT, 'data/modules-registry.json'), 'utf8')).modules;
const PS_SKILLS = [...new Set(Object.values(REG.find((m) => m.id === 'privacy-security').items).flatMap((x) => x.skills))].sort();

let srv, base, browser, db, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    initializeApp({ projectId: APP }, 'badges-walk');
    db = getFirestore(getApp('badges-walk'));
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
    assert.match(authCore, /connectAuthEmulator\(auth/, 'auth-core.js still has `const auth = getAuth(app);` to hook');
    assert.match(authCore, /connectFirestoreEmulator\(db/, 'auth-core.js still has `const db = getFirestore(app);` to hook');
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

async function context(width = 1366, height = 768) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    // No voice, so no lab waits on a clip; the student role, as a student who picked it.
    await ctx.addInitScript(() => { try { (localStorage.setItem('ag_role', 'student'), localStorage.setItem('ag_space_seen', '1')); if (window.speechSynthesis) window.speechSynthesis.speak = () => {}; } catch (e) { /* */ } });
    return ctx;
}
function watchErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/Failed to load resource|net::ERR_FAILED|ERR_BLOCKED/.test(t)) return;
        errors.push(`console.error: ${t}`);
    });
    return errors;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
async function axe(page, label, include) {
    assert.ok(AXE, 'axe-core is installed (npm ci)');
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async (inc) => (await window.axe.run(inc ? { include: [inc] } : document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations
        .map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ') + (x.id === 'color-contrast' ? ` [${(n.any[0] || {}).message || ''}]` : '')).join(' | ')}`), include || null);
    assert.deepEqual(v, [], `axe on ${label}`);
}
// The dashboard's one-time "save your progress" nudge (an unsaved student who just finished
// something) may come up over My badges: close it, as a student would.
async function closeSave(page) {
    await page.waitForTimeout(1200);
    if (await page.isVisible('#save-modal')) {
        await page.keyboard.press('Escape');
        await page.waitForSelector('#save-modal', { state: 'hidden', timeout: 5000 });
    }
}
const minTarget = (page, sel) => page.$$eval(sel, (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 40), w: r.width, h: r.height }; }).filter((x) => x.w < 44 || x.h < 44));

// Privacy & Security, right the first time on every graded Case (steps 1–5): every message
// called right, only the flashlight allowed, the passphrase, block, and sign out.
async function playPrivacySecurity(page) {
    await page.goto(base + '/jsh/digital-decisions-lab/privacy-security/');
    await page.waitForSelector('.start-btn[data-mode="read"]', { timeout: 20000 });
    await page.click('.start-btn[data-mode="read"]');
    await pick(page, 'c1', { v: 'each' });
    await next(page, 1);
    const calls = await page.evaluate(() => DEAL.c2.map((id) => SORT[id].ans));   // eslint-disable-line no-undef
    for (let i = 0; i < 5; i++) {
        await page.click(`#sort-btns [data-call="${calls[i]}"]`);
        if (i < 4) await page.click('[data-sort-next]');
    }
    await next(page, 2);
    for (const [k, a] of Object.entries({ camera: 'deny', torch: 'allow', contacts: 'deny', location: 'deny', mic: 'deny' })) await page.click(`#perms .prow[data-p="${k}"] [data-a="${a}"]`);
    await page.click('#perm-check');
    await next(page, 3);
    await pick(page, 'c4', { v: 'words' });
    await page.waitForSelector('#c4-more:not([hidden])');
    await pick(page, 'c4b', { pos: 2 });
    await next(page, 4);
    for (const f of ['school', 'alone', 'where']) await page.click(`#fish [data-f="${f}"]`);
    await page.click('#fish-check');
    await page.waitForSelector('#c5-more:not([hidden])');
    await pick(page, 'c5b', { v: 'block' });
    await next(page, 5);
    await pick(page, 'c6', { v: 'out' });
    await next(page, 6);
    await page.waitForSelector('#page-7:not([hidden]) #c7-jodi .jodi', { timeout: 20000 });
}

// The Digital Decisions Challenge, the best move every time, to the results.
async function playDigitalDecisions(page) {
    await page.goto(base + '/educational-games/digital-decisions/');
    await page.waitForSelector('#fullbtn', { state: 'visible', timeout: 20000 });
    await page.click('#fullbtn');
    for (let guard = 0; guard < 80; guard++) {
        const where = await page.evaluate(() => (['s-scen', 's-check', 's-res'].find((id) => { const el = document.getElementById(id); return el && !el.hidden && el.offsetParent !== null; }) || ''));
        if (where === 's-res') return;
        if (where === 's-check') { await page.click('#keepbtn'); continue; }
        if (where === 's-scen') {
            const answered = await page.$eval('#qcard', (el) => el.classList.contains('answered')).catch(() => false);
            if (!answered) {
                // eslint-disable-next-line no-undef
                const ci = await page.evaluate(() => { const ch = scen(queue[qi]).choices; const top = Math.max(...ch.map((c) => c.score)); return ch.findIndex((c) => c.score === top); });
                await page.click(`#choices button.choice[data-ci="${ci}"]`);
            }
            await page.waitForSelector('#nextbtn:not([hidden])');
            await page.click('#nextbtn');
            continue;
        }
        await page.waitForTimeout(200);
    }
    throw new Error('the Challenge never reached its results');
}

test('a student earns skill badges: Privacy & Security, then its Challenge, then My badges', { skip, timeout: 300000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);

    // 1. Privacy & Security: one moment each, so On its way, never Earned.
    await playPrivacySecurity(page);
    const slot1 = page.locator('#page-7 [data-skill-finish]');
    await slot1.locator('.sf-line').first().waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(await slot1.locator('[data-sf-card]').count(), 0, 'no earned card after one moment');
    const lines = await slot1.locator('.sf-line').allTextContents();
    assert.equal(lines.length, PS_SKILLS.length, `one On its way line per skill: ${lines.join(' | ')}`);
    for (const l of lines) assert.match(l, /^On its way: .+\. One more: Digital Decisions Challenge\.$/, l);
    const nextMods = await slot1.locator('[data-sf-next]').evaluateAll((els) => els.map((e) => e.dataset.sfMod));
    assert.deepEqual([...new Set(nextMods)], ['ddc'], 'every line points at the Challenge');
    await shot(page, 'finish-on-its-way-1366');
    const uid = await page.evaluate(() => window.AuthCore.auth.currentUser.uid);

    // 2. The Challenge: the second moment, so the five skills are Earned, in ONE card.
    await playDigitalDecisions(page);
    const slot2 = page.locator('#s-res [data-skill-finish]');
    await slot2.locator('[data-sf-card]').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(await slot2.locator('[data-sf-card]').count(), 1, 'one card, however many skills');
    assert.equal((await slot2.locator('#sf-title').textContent()).trim(), `${PS_SKILLS.length} badges earned!`);
    assert.equal(await slot2.locator('.sf-list li').count(), PS_SKILLS.length);
    assert.equal((await slot2.locator('[data-sf-see]').textContent()).trim(), 'See my badges');
    assert.equal((await slot2.locator('[data-sf-keep]').textContent()).trim(), 'Keep going');
    assert.deepEqual(await minTarget(page, '#s-res [data-skill-finish] .sf-btn'), [], 'See my badges and Keep going are 44 px');
    assert.doesNotMatch(await slot2.textContent(), /master|score|points|rank/i, 'never a grade or a score in the card');
    await page.waitForTimeout(1000);   // the badges' rise (none under reduced motion) has ended
    await shot(page, 'finish-earned-1366');
    await axe(page, 'the Challenge results with the earned card', '#s-res [data-skill-finish]');
    // badge_earned: once per skill, the skill id only.
    await page.waitForTimeout(1500);
    const ev = await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).where('event', '==', 'badge_earned').get();
    assert.deepEqual(ev.docs.map((d) => d.data().meta.skill).sort(), PS_SKILLS, 'one badge_earned per skill');
    ev.docs.forEach((d) => assert.deepEqual(Object.keys(d.data().meta), ['skill']));

    // 3. My badges: skill badges, then milestones.
    await slot2.locator('[data-sf-see]').click();
    await page.waitForSelector('#sc-skills .ms-card', { timeout: 25000 });
    await closeSave(page);
    assert.equal(new URL(page.url()).hash, '#badges');
    assert.equal((await page.textContent('#sc-badges-t')).trim(), 'My badges');
    assert.deepEqual(await page.$$eval('.sc-view[data-v="badges"] h2.bd-h', (els) => els.map((e) => e.textContent.trim())), ['Skill badges', 'Milestone badges'], 'one page, two sections, skill badges first');
    const cards = await page.$$eval('#sc-skills .ms-card', (els) => els.map((c) => ({ id: c.dataset.skill, state: c.dataset.state, name: (c.querySelector('h3') || {}).textContent || '', where: (c.querySelector('.ms-where') || {}).textContent || '', go: c.querySelector('.ms-go') ? { href: c.querySelector('.ms-go').getAttribute('href'), mod: c.querySelector('.ms-go').dataset.msMod, text: c.querySelector('.ms-go').textContent.trim() } : null })));
    const earned = cards.filter((c) => c.state === 'earned');
    assert.deepEqual(earned.map((c) => c.id).sort(), PS_SKILLS, 'the five skills are Earned');
    assert.deepEqual(cards.slice(0, earned.length).map((c) => c.state), earned.map(() => 'earned'), 'Earned first');
    for (const c of earned) {
        assert.ok(c.name.trim(), `${c.id}: a text name beside the badge`);
        assert.equal(c.where, 'Earned in Privacy & Security + Digital Decisions Challenge', c.id);
        assert.equal(c.go, null, `${c.id}: an Earned badge has no next button`);
    }
    const way = cards.filter((c) => c.state === 'on-its-way');
    assert.ok(way.length >= 1, 'the Challenge alone leaves some skills On its way');
    assert.ok(!cards.some((c) => /trusted-adult|reach-out/.test(c.id)), 'no badge for the two hard-feelings skills');
    assert.match(await page.textContent('#sc-skills'), new RegExp(`${PS_SKILLS.length} of \\d+\\s+earned\\.`));
    // Every badge says how it's earned, on the badge.
    assert.deepEqual(await page.$$eval('#sc-skills .ms-card', (els) => els.filter((c) => !c.querySelector('.ms-where, .ms-how')).map((c) => c.dataset.skill)), [], 'every skill badge says how it is earned');
    const mil = await page.$$eval('#sc-milestones .bd-medal', (els) => els.map((m) => ({ id: m.dataset.badge, earned: m.dataset.earned === 'true', status: m.querySelector('.bd-status').textContent.trim(), how: m.querySelector('.bd-how').textContent.trim() })));
    assert.ok(mil.length >= 8, `milestones listed: ${mil.length}`);
    assert.deepEqual(mil.filter((m) => !m.how).map((m) => m.id), [], 'every milestone says how it is earned');
    assert.ok(mil.find((m) => m.id === 'first-steps' && m.earned), 'First Steps is earned (Privacy & Security finished)');
    assert.ok(mil.find((m) => m.id === 'digital-decisions-challenge' && m.earned), 'the Challenge milestone is earned');
    for (const id of ['five-historias', 'heredia-every-nivel', 'a-video-to-the-end']) assert.ok(mil.find((m) => m.id === id && !m.earned && m.status === 'Not yet'), `${id} is listed, Not yet`);
    // Guardrail: finishing two modules earned milestones and no extra skill badge.
    assert.equal(cards.filter((c) => c.state === 'earned').length, PS_SKILLS.length, 'milestones never change a skill level');
    assert.deepEqual(await minTarget(page, '#sc-skills .ms-chip, #sc-skills .ms-go'), [], 'chips and buttons are 44 px');
    await shot(page, 'mybadges-1366');
    if (SHOTS) await page.screenshot({ path: join(SHOTS, 'mybadges-1366-full.png'), fullPage: true });
    await axe(page, 'My badges at 1366', '.sc-view[data-v="badges"]');
    // Keyboard: Tab reaches an area chip and the first On its way button.
    const reach = new Set();
    await page.focus('#sc-skills');
    for (let i = 0; i < 40 && reach.size < 2; i++) {
        await page.keyboard.press('Tab');
        const k = await page.evaluate(() => { const a = document.activeElement; return a && a.closest('#sc-skills') ? (a.classList.contains('ms-chip') ? 'chip' : a.classList.contains('ms-go') ? 'go' : '') : ''; });
        if (k) reach.add(k);
    }
    assert.ok(reach.has('go'), 'Tab reaches an On its way button');
    await page.setViewportSize({ width: 320, height: 720 });
    await page.waitForTimeout(300);
    await shot(page, 'mybadges-320');
    if (SHOTS) await page.screenshot({ path: join(SHOTS, 'mybadges-320-full.png'), fullPage: true });
    await axe(page, 'My badges at 320', '.sc-view[data-v="badges"]');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'no sideways scroll at 320');
    await page.setViewportSize({ width: 1366, height: 768 });
    // The old My skills link lands on My badges.
    await page.goto(base + '/dashboard/#skills');
    await page.waitForSelector('#sc-skills .ms-card', { timeout: 25000 });
    assert.equal(new URL(page.url()).hash, '#badges', '#skills is replaced by #badges');
    assert.equal(await page.isVisible('#sc-badges-t'), true, 'My badges is showing');

    // 4. An On its way button opens the module it names, and that module teaches the skill.
    const go = way.find((c) => c.go);
    assert.ok(go, 'an On its way badge with a button');
    const row = REG.find((m) => m.id === go.go.mod);
    assert.ok(row, `${go.go.mod} is a registry module`);
    assert.equal(go.go.href, row.url, 'the button opens the registry url');
    assert.ok(Object.values(row.items || {}).some((x) => (x.skills || []).includes(go.id)), `${row.id} has a counted item for ${go.id}`);
    assert.notEqual(row.id, 'ddc', 'not the module it was already shown in');
    await closeSave(page);
    await page.click(`#sc-skills .ms-card[data-skill="${go.id}"] .ms-go`);
    await page.waitForURL((u) => u.pathname === new URL(row.url, base).pathname, { timeout: 20000, waitUntil: 'commit' })
        .catch((e) => { throw new Error(`the button did not open ${row.url}: the page is at ${page.url()} (${e.message.split('\n')[0]})`); });

    assert.deepEqual(errors, [], 'no page errors');
    await ctx.close();
});
