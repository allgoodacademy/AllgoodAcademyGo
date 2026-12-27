// SKILL TILES WALK (AA-159, ST1): every skill-tile state, on the BUILT /demo/ (sample data only,
// no emulators, no network off the local server):
//
//   node scripts/build-demo.mjs && node --test tests/skill-tiles-walk.test.mjs
//
// For the six personas that cover every state (New student, Mia, Faith O., Ms. Okafor, Mr. Diaz,
// Ms. Rivera) it checks that
//   - a student tile's lead medal says what My badges says for the same skill (Badge earned,
//     On its way · n of 2 lessons, Not yet), and a student tile's hidden name reads
//     "<title>. <skill>: <status>";
//   - Historias, Estampas, Simulations, Videos and Práctica games keep their art (an image, no medal
//     picture), and a Lab, Challenge or game that teaches skills has the medal picture;
//   - a student's pop-up has "You'll practice" with the explainer line and "Badges earned: x of y";
//   - Ms. Okafor (nothing assigned) sees "Your focus" and "Skills it teaches", no Assigned flag;
//   - Mr. Diaz's assigned lab (under 5 finished) says "Not enough yet. Skill results show once 5
//     students finish. 0 of 4 so far.";
//   - Ms. Rivera's assigned Labs show "Reteach first" (two of them), and Spanish 2 keeps its
//     historias' art;
//   - nothing scrolls sideways at 390 px (Home and the pop-up).
// TILE_SHOTS=<dir> saves one Home and one pop-up screenshot per persona (CI uploads them).
// Skips (does not fail) without Playwright or without a built demo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { serve } from '../scripts/demo-seed/serve.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const built = existsSync(join(PUBLIC, 'demo/mock/boot.js'));
const skip = !chromium ? 'Playwright with Chromium is not installed' : !built ? 'no built demo (run: node scripts/build-demo.mjs)' : false;
const SHOTS = process.env.TILE_SHOTS || '';
const WAIT = 30000;
const STATUS = /^(Badge earned|On its way · [12] of 2 lessons|Not yet)/;

let srv, browser;
before(async () => {
    if (skip) return;
    srv = await serve(PUBLIC);
    browser = await chromium.launch();
    if (SHOTS) mkdirSync(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) await srv.close(); });

async function start(id, width = 1280) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 800 }, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
    const offsite = [];
    await ctx.route('**/*', (r) => {
        const u = r.request().url();
        if (u.startsWith(srv.base) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
        offsite.push(u.slice(0, 120));
        return r.abort();
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
    await page.goto(`${srv.base}/demo/?persona=${id}`);
    await page.waitForSelector('#aa-bar', { timeout: WAIT });
    await page.waitForSelector('.sc-card[data-medal]', { state: 'attached', timeout: WAIT });
    // A first visit asks who you are: "I'm a student".
    const welcome = page.locator('#welcome [data-role="student"]');
    if (await welcome.isVisible().catch(() => false)) { await welcome.click(); await page.waitForSelector('#welcome', { state: 'hidden', timeout: WAIT }).catch(() => {}); }
    return { ctx, page, errors, offsite };
}
const shot = (page, name) => (SHOTS ? page.screenshot({ path: join(SHOTS, name) }) : null);

/* Every kind of tile that must keep its art, and the ones that must have a medal. */
async function checkArt(page) {
    const r = await page.evaluate(() => {
        const kind = (c) => (c.querySelector('.sc-kind') || {}).textContent || '';
        const cards = [...document.querySelectorAll('.sc-card')];
        const keep = cards.filter((c) => /^(Historia|Estampa|Simulation|Video)$/.test(kind(c)) || c.dataset.id === 'ser-o-estar');
        return {
            keepWithMedal: keep.filter((c) => c.querySelector('.st-art')).map((c) => c.dataset.id),
            keepWithoutImage: keep.filter((c) => !c.querySelector('.sc-art img, .sc-art svg')).map((c) => c.dataset.id),
            keepKinds: [...new Set(keep.map(kind))].sort(),
            medalKinds: [...new Set(cards.filter((c) => c.querySelector('.st-art')).map(kind))].sort(),
            medalImg: cards.filter((c) => c.querySelector('.st-art') && c.querySelector('.sc-art > img')).length,
        };
    });
    assert.deepEqual(r.keepWithMedal, [], 'art kept on Historias, Estampas, Simulations, Videos and Práctica games');
    assert.deepEqual(r.keepWithoutImage, [], 'those tiles still draw their picture');
    assert.ok(r.keepKinds.includes('Simulation') || r.keepKinds.includes('Historia') || r.keepKinds.includes('Video'), `a kept-art tile is on the page: ${r.keepKinds}`);
    assert.ok(r.medalKinds.includes('Lab'), `a Lab has the medal picture: ${r.medalKinds}`);
    assert.equal(r.medalImg, 0, 'a medal tile has no thumbnail underneath');
}
const noSideways = async (page, what) => {
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
    assert.ok(w.doc <= w.win, `${what}: no sideways scroll at ${w.win}px (page is ${w.doc}px)`);
};
const dismissSave = async (page) => {
    // "Save my progress" can ask for a moment on a returning device: Escape, as a student would.
    if (await page.locator('#save-modal').isVisible().catch(() => false)) { await page.keyboard.press('Escape'); await page.waitForSelector('#save-modal', { state: 'hidden', timeout: 5000 }).catch(() => {}); }
};
async function openLab(page, id) {
    await dismissSave(page);
    await page.evaluate(() => { location.hash = '#labs'; });
    const card = page.locator(`#sc-labs-rows .sc-card[data-id="${id}"]`).first();
    await card.waitFor({ state: 'attached', timeout: WAIT });
    await card.scrollIntoViewIfNeeded();
    await dismissSave(page);
    await card.click();
    await page.waitForSelector('dialog.sc-detail[open] .sc-d-skills', { timeout: WAIT });
    await page.waitForTimeout(300);
    return page.locator('dialog.sc-detail');
}
const closePop = async (page) => { await page.keyboard.press('Escape'); await page.waitForSelector('dialog.sc-detail[open]', { state: 'detached', timeout: 5000 }).catch(() => {}); };

/* A student's tile and My badges must never disagree about a skill. */
async function leadMatchesMyBadges(page, expectAny) {
    const tiles = await page.evaluate(() => [...document.querySelectorAll('.sc-card[data-medal]')].map((c) => ({ id: c.dataset.id, name: c.querySelector('.t').textContent, sr: c.querySelector('.sr').textContent })));
    assert.ok(tiles.length > 0, 'medal tiles');
    const parsed = tiles.map((t) => {
        const m = t.sr.match(/^\. ([^:]+): (Badge earned|On its way · [12] of 2 lessons|Not yet),/);
        assert.ok(m, `the hidden name reads "<skill>: <status>" (${JSON.stringify(t.sr)})`);
        return { id: t.id, title: t.name, skill: m[1], status: m[2] };
    });
    await dismissSave(page);
    await page.evaluate(() => { location.hash = '#badges'; });   // AA-206: Home's link is inside the My skills bar now
    await page.waitForSelector('#sc-skills .ms-card, #sc-skills .ms-empty', { timeout: WAIT });
    const cards = await page.evaluate(() => [...document.querySelectorAll('#sc-skills .ms-card')].map((c) => ({ name: c.querySelector('h3').textContent, status: c.querySelector('.ms-status').textContent.trim() })));
    const word = (s) => s.replace(/ · [A-Z][a-z]{2} \d+$/, '');
    let checked = 0;
    for (const t of parsed) {
        const c = cards.find((x) => x.name === t.skill);
        if (c) { assert.equal(word(c.status), t.status, `${t.title}: tile and My badges agree on "${t.skill}"`); checked++; }
        else assert.equal(t.status, 'Not yet', `${t.title}: "${t.skill}" is not on My badges, so the tile says Not yet`);
    }
    if (expectAny) assert.ok(checked > 0, 'at least one tile lead is also on My badges');
    return parsed;
}

const STUDENTS = [
    ['s-new', 'a new student, every medal Not yet'],
    ['s-two-classes', 'Mia: one Badge earned, two On its way'],
    ['s-return', 'Faith O.: most Digital Decisions skills earned'],
];
for (const [id, what] of STUDENTS) {
    test(`ST1 student: ${what}`, { skip, timeout: 120000 }, async () => {
        const { ctx, page, errors, offsite } = await start(id);
        try {
            await page.waitForTimeout(1500);
            await checkArt(page);
            await shot(page, `${id}-home.png`);
            const first = await page.evaluate(() => document.querySelector('.sc-card[data-medal] .st-art') ? 1 : 0);
            assert.equal(first, 1, 'a medal picture is on Home');
            // The medal's states: the whole page, in words.
            const states = await page.$$eval('.sc-card[data-medal] .sr', (els) => els.map((e) => e.textContent.replace(/^\. [^:]+: /, '').split(',')[0]));
            assert.ok(states.every((s) => STATUS.test(s)), `status words only: ${[...new Set(states)]}`);
            if (id === 's-new') assert.deepEqual([...new Set(states)], ['Not yet'], 'every medal is Not yet');
            if (id === 's-return') assert.ok(await page.locator('.sc-card[data-medal] .sb-earned').count() > 0, 'earned medals on tiles');
            if (id === 's-two-classes') {
                const all = new Set(states);
                assert.ok(all.has('Badge earned') || all.has('On its way · 1 of 2 lessons'), `Mia has progress on a tile: ${[...all]}`);
            }
            // The pop-up.
            const dlg = await openLab(page, 'privacy-security');
            const t = await dlg.innerText();
            assert.match(t, /You'll practice/i);
            // Standards are a teacher's: a student's pop-up has no chips, no Standards row, no copy button.
            assert.equal(await dlg.locator('.st-std, .st-every, .st-case, [data-t="plan-copy"]').count(), 0, 'students see no standards');
            assert.doesNotMatch(t, /Standards|lesson plan/i);
            assert.match(t, /Get a skill right on the first try in two different lessons to earn its badge\. You keep it for good\./);
            assert.match(t, /Badges earned\s+\d+ of \d+/);
            assert.equal(await dlg.locator('.sc-d-head .st-art').count(), 1, 'the pop-up shows the medal picture');
            assert.ok(await dlg.locator('.st-list .sb-badge').count() >= 3, 'one medal row per skill');
            if (id === 's-two-classes') {
                assert.equal(await dlg.locator('.st-row-s[data-state="earned"]').count(), 1, 'Mia: one Badge earned in Privacy & Security');
                assert.equal(await dlg.locator('.st-row-s[data-state="on-its-way"]').count(), 2, 'Mia: two On its way');
                assert.match(t, /On its way · 1 of 2 lessons/);
            }
            if (id === 's-return') assert.ok(await dlg.locator('.st-row-s[data-state="earned"]').count() >= 3, 'Faith: most of its skills earned');
            await page.waitForTimeout(200);
            await shot(page, `${id}-popup.png`);
            await closePop(page);
            await page.evaluate(() => { location.hash = '#home'; });
            await leadMatchesMyBadges(page, id !== 's-new');
            assert.deepEqual(errors, [], 'page errors');
            assert.deepEqual(offsite, [], 'nothing asked of another host');
        } finally { await ctx.close(); }
    });
}

const TEACHERS = [
    ['t-just', 'Ms. Okafor: nothing assigned, focus flags'],
    ['t-wait', 'Mr. Diaz: assigned, under 5 finished'],
    ['t-pro', 'Ms. Rivera: Reteach first, Spanish 2 keeps its art'],
];
for (const [id, what] of TEACHERS) {
    test(`ST1 teacher: ${what}`, { skip, timeout: 120000 }, async () => {
        const { ctx, page, errors, offsite } = await start(id);
        try {
            await page.waitForTimeout(2500);
            await checkArt(page);
            await shot(page, `${id}-home.png`);
            // A teacher's medals are the Earned shape, always.
            assert.equal(await page.locator('.sc-card[data-medal] .sb-not-yet, .sc-card[data-medal] .sb-on-its-way').count(), 0, 'teacher medals are all Earned');
            if (id === 't-just') {
                assert.ok(await page.locator('.sc-card[data-medal] .st-flag', { hasText: 'Your focus' }).count() > 0, 'focus flags');
                assert.equal(await page.locator('.sc-card .sc-badge.due').count(), 0, 'nothing is assigned');
                const dlg = await openLab(page, 'privacy-security');
                const t = await dlg.innerText();
                assert.match(t, /Skills it teaches/i);
                assert.match(t, /Your focus/);
                assert.doesNotMatch(t, /Reteach first|Not enough yet/);
                // Standards: codes as chips; a code every skill shares is said once above the rows.
                const every = await dlg.locator('.st-every').innerText();
                assert.match(every, /^Every skill here:\s*CASEL Responsible Decision-Making\s+ISTE 1\.2\.d$/);
                for (const shared of ['CASEL Responsible Decision-Making', 'ISTE 1.2.d']) assert.equal(await dlg.locator('.st-row-s .st-std', { hasText: shared }).count(), 0, `the shared code ${shared} is left off the rows`);
                const spot = dlg.locator('.st-row-s[data-skill="dc.safety.spot-scam"]');
                assert.match(await spot.locator('b').innerText(), /Spot a scam.*Your focus.*Case 1/s, 'name, focus chip, then the case');
                assert.deepEqual(await spot.locator('.st-std').allInnerTexts(), ['CSTA MS-SYS-SE-33']);
                const perm = dlg.locator('.st-row-s[data-skill="dc.privacy.app-permissions"]');
                assert.match(await perm.locator('b').innerText(), /Case 2/);
                assert.deepEqual(await perm.locator('.st-std').allInnerTexts(), ['CSTA MS-DAT-IM-28']);
                assert.equal(await dlg.locator('.sc-facts dt', { hasText: /^Standards$/ }).locator('xpath=following-sibling::dd[1]').innerText(), '6 · CASEL, ISTE, CSTA');
                // Copy for lesson plan: plain text, the lesson and minutes, then a line per skill. Codes only.
                await dlg.locator('[data-t="plan-copy"]').click();
                await page.waitForFunction(() => document.querySelector('[data-t="plan-copy"]').dataset.copied === 'yes');
                const copied = await page.evaluate(() => navigator.clipboard.readText());
                const lines = copied.split('\n');
                assert.match(lines[0], /^Privacy & Security · \d+ min \(our estimate\)$/);
                assert.ok(!/ISTE [0-9][a-d]?\b(?!\.)/.test(copied.replace(/ISTE 1\.\d\.[a-d]/g, '')), 'no 2016-style ISTE codes');
                assert.equal(lines.length, 6, 'a line per skill (5) under the title');
                assert.equal(lines[2], '- I can allow only the access an app really needs and deny the rest. (CASEL Responsible Decision-Making, ISTE 1.2.d, CSTA MS-DAT-IM-28)');
                assert.ok(lines.slice(1).every((l) => /^- I can .+\([^)]+\)$/.test(l)), 'I can line then codes');
                assert.doesNotMatch(copied, /<|&lt;/, 'plain text');
                await dlg.locator('.sc-d-skills').scrollIntoViewIfNeeded();
                await shot(page, `${id}-popup-standards.png`);
                await shot(page, `${id}-popup.png`);
                await closePop(page);
            }
            if (id === 't-wait') {
                assert.match(await page.locator('.sc-card[data-id="social-intelligence"] .s').first().innerText(), /^0 of 4 finished$/);
                const dlg = await openLab(page, 'social-intelligence');
                const t = await dlg.innerText();
                assert.match(t, /How 5th period is doing/i);
                assert.match(t, /Not enough yet\. Skill results show once 5 students finish\. 0 of 4 so far\./);
                assert.doesNotMatch(t, /Reteach first/);
                await shot(page, `${id}-popup.png`);
                await closePop(page);
            }
            if (id === 't-pro') {
                let withReteach = 0;
                for (const lab of ['social-intelligence', 'privacy-security', 'digital-citizenship']) {
                    const dlg = await openLab(page, lab);
                    const t = await dlg.innerText();
                    assert.match(t, /How 4th period is doing/i);
                    assert.match(t, /Answers right on the first try\./);
                    assert.match(t, /\d+ of \d+ answers/, 'real numbers');
                    if (/Reteach first:/.test(t)) withReteach++;
                    if (lab === 'social-intelligence') await shot(page, `${id}-popup.png`);
                    await closePop(page);
                }
                assert.ok(withReteach >= 2, `Reteach first on at least two assigned Labs (${withReteach})`);
                // Spanish 2: its historias keep their art.
                await page.evaluate(() => window.agTeacher.switchClass('RVSP2B'));
                await page.waitForFunction(() => window.agTeacher.className === 'Spanish 2', null, { timeout: WAIT });
                await page.waitForTimeout(1500);
                await page.evaluate(() => { location.hash = '#espanol'; });
                await page.waitForSelector('.sc-card', { state: 'attached' });
                await checkArt(page);
            }
            assert.deepEqual(errors, [], 'page errors');
            assert.deepEqual(offsite, [], 'nothing asked of another host');
        } finally { await ctx.close(); }
    });
}

test('ST1: nothing scrolls sideways at 390 px, and the pop-up fills the screen', { skip, timeout: 180000 }, async () => {
    for (const id of ['s-two-classes', 't-pro']) {
        const { ctx, page } = await start(id, 390);
        try {
            await page.waitForTimeout(1500);
            await noSideways(page, `${id} Home`);
            await shot(page, `${id}-home-390.png`);
            const dlg = await openLab(page, 'privacy-security');
            await noSideways(page, `${id} pop-up`);
            const box = await dlg.boundingBox();
            assert.ok(box.width >= 389, `the pop-up is full width (${box.width})`);
            const fit = await dlg.evaluate((d) => ({ x: getComputedStyle(d).overflowX, head: d.querySelector('.sc-d-head').scrollWidth <= d.clientWidth, skills: d.querySelector('.sc-d-skills').scrollWidth <= d.clientWidth }));
            assert.equal(fit.x, 'hidden', 'the pop-up does not scroll sideways (its rows do, on their own)');
            assert.ok(fit.head && fit.skills, 'the pop-up head and its skills fit the screen');
            await shot(page, `${id}-popup-390.png`);
            // A row still scrolls sideways by itself.
            await closePop(page);
            await page.evaluate(() => { location.hash = '#home'; });
            const row = await page.evaluate(() => [...document.querySelectorAll('.sc-view:not([hidden]) .sc-row')].some((r) => r.clientWidth > 0 && r.scrollWidth > r.clientWidth));
            assert.equal(row, true, 'a row of tiles scrolls on its own');
        } finally { await ctx.close(); }
    }
});
