// PERSONA WALKS (AA-133): every persona of the /demo/ demo is a walk test, run in CI against
// the BUILT demo on every deploy, after the seed step:
//
//   node scripts/build-demo.mjs && node --test tests/demo-personas.test.mjs
//
// For each persona it starts it (/demo/?persona=<id>, as Insider → Ops → Demo does) and
// checks one thing that person should see, plus: the picker opens on a first visit, Reset
// starts the person over, and no page asks anything of Firebase, Google Analytics or any
// other host (every request off the local server is recorded and fails the test).
// Skips (does not fail) without Playwright or without a built demo. DEMO_SHOTS=<dir> saves
// a screenshot per persona.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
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
const SHOTS = process.env.DEMO_SHOTS || '';
const PERSONAS = JSON.parse(readFileSync(new URL('../scripts/demo-seed/personas.json', import.meta.url), 'utf8')).personas;
const WAIT = 25000;

let srv, browser;
const offsite = [];
before(async () => {
    if (skip) return;
    srv = await serve(PUBLIC);
    browser = await chromium.launch();
    if (SHOTS) mkdirSync(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) await srv.close(); });

async function open(path) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    await ctx.route('**/*', (r) => {
        const u = r.request().url();
        if (u.startsWith(srv.base) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
        offsite.push(`${path}: ${u.slice(0, 120)}`);
        return r.abort();
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
    await page.goto(srv.base + path);
    return { ctx, page, errors };
}
const see = (page, text) => page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout: WAIT });
async function asPersona(id, check) {
    const { ctx, page, errors } = await open(`/demo/?persona=${id}`);
    try {
        await page.waitForSelector('#aa-bar', { timeout: WAIT });
        const bar = await page.textContent('#aa-bar .bar');
        assert.match(bar, new RegExp(`Viewing as: ${PERSONAS.find((p) => p.id === id).name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
        assert.match(bar, /Demo with sample students\. Nothing here is real or saved\./);
        await check(page);
        if (SHOTS) await page.screenshot({ path: join(SHOTS, `${id}.png`) });
        assert.deepEqual(errors, [], `${id}: page errors`);
    } finally { await ctx.close(); }
}

// One check per persona. A new persona fails here until it has one.
const CHECKS = {
    't-new': (page) => see(page, 'Welcome to Allgood Academy.'),
    't-preview': (page) => see(page, "You're in teacher preview"),
    't-just': async (page) => { await see(page, 'Nobody has joined yet'); await see(page, 'OKF2ND'); },
    't-wait': async (page) => {
        await see(page, 'Waiting on your students');
        // AA-134: no focus yet, so the Comms dot asks what 5th period is working on.
        await page.waitForFunction(() => !document.getElementById('sc-ndot').hidden && window.AAFocus && (window.AAFocus.commsAsk() || {}).id === 'focus-ask-DZ5TH', null, { timeout: WAIT });
        await page.click('#sc-comms');
        await see(page, 'What is 5th period working on this term?');
    },
    't-free': async (page) => {
        await see(page, '17 of 20 finished');
        await page.waitForFunction(() => window.agTeacher && typeof window.agTeacher.openReport === 'function', null, { timeout: WAIT });
        await page.evaluate(() => window.agTeacher.openReport('social-intelligence'));
        await see(page, '17 of 20 finished.');
    },
    't-pro': async (page) => {
        await see(page, '4th period'); await see(page, '24 students'); await see(page, '4th period is working on');
        // AA-206: her students' goals are in the sample data (Reports and the Students list draw them).
        const goals = await page.evaluate(() => JSON.parse(localStorage.getItem('aa_mockup_db_v1')).docs.filter(([path, d]) => /\/users\/[^/]+$/.test(path) && d.classroomCode === 'RVR4TH' && d.skillGoal).length);
        assert.equal(goals, 5);
        // AA-208: a remade seed must not leave a sample skill at 0% with an empty bar.
        await page.evaluate(() => { location.hash = '#reports'; });
        await page.waitForSelector('.sk-list .sk-p', { timeout: WAIT });
        const skills = await page.$$eval('.sk-list .sk-row', (els) => els.map((e) => `${e.querySelector('b').textContent}: ${((e.querySelector('.sk-p') || {}).textContent || 'not enough yet').replace(' right on the first try', '')}`));
        if (process.env.DEMO_SHOTS) console.log(skills.join('\n'));
        assert.deepEqual(skills.filter((x) => / 0%/.test(x)), [], 'no skill in 4th period is at 0%');
    },
    's-new': (page) => see(page, 'Welcome to Allgood Academy.'),
    's-code': async (page) => {
        // AA-140: a new device asks first; she's new.
        await page.click('#pu-ask [data-ask="new"]');
        await page.fill('#pu-code', 'BELL3P');
        await page.press('#pu-code', 'Enter');
        await page.waitForSelector('#join-name', { timeout: WAIT });
        await page.fill('#join-name', 'Demo Kid');
        await page.click('[data-a="joinname"]');
        await see(page, 'From Mr. Bell');
    },
    's-return': async (page) => {
        await see(page, 'Ms. Rivera wants you to work on:');
        await see(page, 'From Ms. Rivera');
        await see(page, 'Save my progress');
        // AA-206: one row, "Up next", comes first on Home, with the focus skills in its heading.
        assert.equal(await page.evaluate(() => (document.querySelector('#sc-home-rows .sc-shelf h2') || {}).textContent), 'Up next');
        await page.waitForSelector('.mk[data-ready], #sc-skillbar[data-ready]', { timeout: WAIT });
    },
    's-saved': (page) => see(page, 'Welcome back, Jada B.'),
    's-device': async (page) => {
        // AA-140: a new device asks "Have you used Allgood Academy before?" first. Yes opens her
        // save; once it's back, the class code joins HER (same uid): one roster row, history intact.
        await see(page, 'Have you used Allgood Academy before?');
        await page.click('#pu-ask [data-ask="saved"]');
        await page.waitForSelector('#have-code', { timeout: WAIT });
        await page.fill('#have-code', 'acorn badger beacon 4821');
        await page.click('[data-a="open"]');
        await page.waitForSelector('#cc-code', { timeout: WAIT });
        await see(page, 'Your progress is back, Jada B.');
        await page.fill('#cc-code', 'BELL3P');
        await page.click('[data-a="ccjoin"]');
        await see(page, 'From Mr. Bell');
        // Her name is on her profile (AA-300: the world hero on Home doesn't carry it).
        await page.evaluate(() => { location.hash = '#profile'; });
        await page.locator('#sc-prof-t', { hasText: 'Jada B.' }).waitFor({ state: 'visible', timeout: WAIT });
        const rows = await page.evaluate(() => JSON.parse(localStorage.getItem('aa_mockup_db_v1')).docs
            .filter(([path]) => /\/classroom_members\/BELL3P_/.test(path)).map(([path, d]) => d.uid));
        assert.equal(rows.filter((uid) => uid === 'mk_s09').length, 1, 'Jada joined BELL3P once, as herself');
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('aa_mockup_user_v1')).uid), 'mk_s09', 'signed in as Jada, not a new student');
        const done = await page.evaluate(() => JSON.parse(localStorage.getItem('aa_mockup_db_v1')).docs
            .filter(([path]) => /\/users\/mk_s09\/(module_progress|game_scores)\//.test(path)).length);
        assert.ok(done > 0, 'her history is still there');
    },
    // AA-151 (MC1): one student, two teachers. Each teacher's row and focus shelf under that
    // teacher, never mixed; the Profile names each class with the nickname its teacher sees.
    's-two-classes': async (page) => {
        await see(page, 'From Mr. Chen · Math 7');
        await see(page, 'From Ms. Adeyemi · Advisory');
        await see(page, 'Ms. Adeyemi wants you to work on:');
        const rows = await page.evaluate(() => [...document.querySelectorAll('#sc-home-rows .sc-shelf')].map((s) => ({
            h: (s.querySelector('h2') || {}).textContent || '',
            ids: [...s.querySelectorAll('.sc-card[data-id]')].map((c) => c.dataset.id),
            focus: (s.querySelector('.fx-stu p') || {}).textContent || '',
        })));
        const chen = rows.find((r) => r.h === 'From Mr. Chen · Math 7');
        const ade = rows.find((r) => r.h === 'From Ms. Adeyemi · Advisory');
        assert.deepEqual(chen.ids, ['snowball'], "Mr. Chen's row: his simulation only");
        assert.deepEqual(ade.ids, ['privacy-security'], "Ms. Adeyemi's row: her Lab only");
        assert.equal(ade.focus, 'Ms. Adeyemi wants you to work on:', 'her focus skills are in her row\'s heading');
        assert.equal(rows.filter((r) => r.focus).length, 1, 'and nowhere else: Mr. Chen set none');
        await page.click('#sc-av');
        await page.click('[data-acct="profile"]');
        await page.locator('#sc-profile').getByText('In 2 classes').first().waitFor({ state: 'visible', timeout: WAIT });
        const cards = await page.evaluate(() => [...document.querySelectorAll('#sc-profile .sc-pc')].map((c) => c.textContent.replace(/\s+/g, ' ')));
        assert.ok(cards.some((t) => /Math 7/.test(t) && /Mr\. Chen sees .* under the name Mia T\. Leave/.test(t)), `Math 7 card: ${cards.join(' | ')}`);
        assert.ok(cards.some((t) => /Advisory/.test(t) && /Ms\. Adeyemi sees .* under the name Mia\./.test(t)), 'Advisory card');
    },
    // AA-141 (SB1), AA-154 (BD1): Rae's My badges, one page in two sections. Skill badges: 4 Earned
    // (a Lab and its Challenge), 3 On its way, then Not yet; every badge has its name beside it and
    // says how it's earned; an On its way button names a lesson. Milestone badges below, each with
    // its "how" line. Both sections at 1366 and at 320 px (no sideways scroll); the old #skills link
    // lands on the same page.
    's-badges': async (page) => {
        // Rae has finished lessons and never saved, so the dashboard's one-time "You finished …"
        // save nudge (welcome.js, once the dashboard settles) opens over Home. Wait for it and
        // close it, as she would, before going to My badges: clicking first races it.
        await page.waitForFunction(() => localStorage.getItem('ag_wl_nudged') === '1', null, { timeout: WAIT });
        await page.waitForSelector('#save-modal', { state: 'visible', timeout: WAIT });
        await page.keyboard.press('Escape');
        await page.waitForSelector('#save-modal', { state: 'hidden', timeout: WAIT });
        // AA-206 (IC1): the My skills bar, closed, on Rae's goal; open, 4 and 3, as My badges says.
        await page.waitForSelector('.mk-bar[data-state="again"]', { timeout: WAIT });
        assert.match(await page.textContent('.mk-bar'), /sign out of my accounts.*My mission\s+1 of 2 lessons\..*A new question is ready\..*Try it again/s);
        await page.click('#mk-toggle');
        assert.match(await page.textContent('.mk-ins'), /^Staying safe\. You've earned 4 of its \d+ skills\./);
        await page.click('#mk-tab-growth');
        assert.equal(await page.getAttribute('.mk-ch path[data-last]', 'data-last'), '4', 'Growth: the line ends at 4');
        assert.ok(await page.locator('.mk-dot').count() >= 3, 'on dates of their own');
        await page.click('#mk-tab-cards');
        assert.match(await page.textContent('.mk-ins'), /^4 skills earned\. 3 more are one lesson away\.$/);
        await page.click('.mk [data-sc-view="badges"]');
        await page.waitForSelector('#sc-skills .ms-card', { timeout: WAIT });
        await page.locator('.sc-view[data-v="badges"]').getByText('4 of ').first().waitFor({ state: 'visible', timeout: WAIT });
        const cards = await page.evaluate(() => [...document.querySelectorAll('#sc-skills .ms-card')].map((c) => ({ id: c.dataset.skill, state: c.dataset.state, name: (c.querySelector('h3') || {}).textContent || '', go: (c.querySelector('.ms-go') || {}).textContent || '' })));
        const n = (st) => cards.filter((c) => c.state === st).length;
        assert.deepEqual([n('earned'), n('on-its-way')], [4, 3], JSON.stringify(cards));
        assert.ok(n('not-yet') >= 1, 'at least one Not yet');
        assert.deepEqual(cards.slice(0, 4).map((c) => c.state), ['earned', 'earned', 'earned', 'earned'], 'earned first');
        assert.ok(cards.every((c) => c.name.trim()), 'a text name beside every badge');
        assert.ok(!cards.some((c) => /trusted-adult|reach-out/.test(c.id)), 'no badge for the two hard-feelings skills');
        const way = cards.find((c) => c.id === 'dc.security.sign-out');
        assert.equal(way.go, '', 'signing out: missed in the Challenge, so the way is the new question (AA-208)');
        const both = async (w) => {
            await page.setViewportSize({ width: w, height: w < 400 ? 720 : 900 });
            await page.waitForTimeout(300);
            assert.equal((await page.textContent('#sc-badges-t')).trim(), 'My badges', `${w}: the page`);
            assert.deepEqual(await page.$$eval('.sc-view[data-v="badges"] h2.bd-h', (els) => els.filter((e) => e.offsetParent).map((e) => e.textContent.trim())), ['Skill badges', 'Milestone badges'], `${w}: both sections`);
            assert.ok(await page.locator('#sc-skills .ms-card').first().isVisible(), `${w}: a skill badge`);
            assert.ok(await page.locator('#sc-milestones .bd-medal').first().isVisible(), `${w}: a milestone badge`);
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, `${w}: no sideways scroll`);
        };
        await both(1366);
        assert.deepEqual(await page.$$eval('#sc-skills .ms-card', (els) => els.filter((c) => !c.querySelector('.ms-where, .ms-how')).map((c) => c.dataset.skill)), [], 'every skill badge says how it is earned');
        assert.deepEqual(await page.$$eval('#sc-milestones .bd-medal', (els) => els.filter((m) => !(m.querySelector('.bd-how') || {}).textContent).map((m) => m.dataset.badge)), [], 'every milestone says how it is earned');
        assert.ok(await page.locator('#sc-milestones .bd-medal[data-badge="first-steps"][data-earned="true"]').count(), 'First Steps: Rae finished a lesson');
        await both(320);
        await page.setViewportSize({ width: 1366, height: 900 });
        // AA-208 (TA1): she answers it, and the badge is hers. Reset (a reload here) puts it back.
        await page.evaluate(() => { location.hash = '#home'; });
        await page.click('.mk-bar [data-mk-try]');
        await page.click('[data-mk-pick="1"]');
        await page.waitForSelector('#mk-fb', { timeout: WAIT });
        assert.match(await page.textContent('.mk'), /Now you can say it\..*My skills: 5.*That's the one\..*That's 5 skills\./s);
        await page.evaluate(() => { location.hash = '#skills'; });
        await page.waitForFunction(() => location.hash === '#badges', null, { timeout: WAIT });
        assert.ok(await page.isVisible('#sc-badges-t'), 'the old My skills link lands on My badges');
    },
};

test('every persona has a walk', { skip }, () => {
    assert.deepEqual(PERSONAS.map((p) => p.id).filter((id) => !CHECKS[id]), [], 'personas without a check in tests/demo-personas.test.mjs');
});

test('a first visit opens "Who are you today?" with every persona', { skip }, async () => {
    const { ctx, page } = await open('/demo/');
    try {
        await page.waitForSelector('#aa-pp[role="dialog"]', { timeout: WAIT });
        assert.equal(await page.textContent('#aa-pp-h'), 'Who are you today?');
        assert.equal(await page.locator('#aa-pp [data-pp]').count(), PERSONAS.length);
        await page.waitForTimeout(1500);   // the welcome card underneath tries to take focus
        assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-pp')), true, 'focus starts on the first person');
        await page.click('[data-pp="t-just"]');
        await see(page, 'Nobody has joined yet');
        // Switch person reopens the picker; Escape closes it now that someone is chosen.
        await page.click('#aa-bar [data-a="switch"]');
        await page.waitForSelector('#aa-pp');
        await page.keyboard.press('Escape');
        await page.waitForSelector('#aa-pp', { state: 'detached' });
    } finally { await ctx.close(); }
});

// Seen live: the page being left signed in anonymously after the picker click, so the
// reload came up as "Brave Owl" instead of the chosen teacher.
test('the page being left cannot overwrite the chosen person', { skip }, async () => {
    const { ctx, page } = await open('/demo/');
    try {
        await page.waitForSelector('#aa-pp[role="dialog"]', { timeout: WAIT });
        const nav = page.waitForEvent('framenavigated');
        await page.evaluate(() => {
            window.__aaStartPersona('t-just');
            localStorage.setItem('aa_mockup_user_v1', JSON.stringify({ uid: 'mk_anon_late', isAnonymous: true }));
            localStorage.removeItem('aa_mockup_persona');
        });
        await nav;
        await see(page, 'Nobody has joined yet');
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('aa_mockup_user_v1')).uid), 'mk_okafor');
    } finally { await ctx.close(); }
});

for (const p of PERSONAS) {
    test(`persona ${p.id}: ${p.name}`, { skip: skip || !CHECKS[p.id] }, () => asPersona(p.id, CHECKS[p.id]));
}

// AA-136 (GC1): Mr. Bell's Assign sheet offers Also post it in Google Classroom. The demo opens
// nothing outside itself (boot.js blocks classroom.google.com; AA-148), so the press opens no window and
// falls back to Copy link for Classroom, asking no host.
test('t-free: Mr. Bell\'s Assign sheet shows Also post it in Google Classroom, then Copy link for Classroom', { skip }, async () => {
    const { ctx, page, errors } = await open('/demo/?persona=t-free');
    try {
        await see(page, '17 of 20 finished');
        await page.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: WAIT });
        await page.click('.sc-tabs [data-sc-view="labs"]');
        await page.click('.sc-view[data-v="labs"] .sc-card[data-id="social-intelligence"]');
        await page.click('#sc-detail [data-t="assign"]');
        await page.click('#sc-assign [data-asdone]');
        const share = page.locator('#sc-assign [data-gc="share"]');
        await share.waitFor({ state: 'visible', timeout: WAIT });
        assert.match((await share.textContent()).replace(/\s+/g, ' '), /^Also post it in Google Classroom/);
        await share.click();
        const copy = page.locator('#sc-assign [data-gc="copy"]');
        await copy.waitFor({ state: 'visible', timeout: 6000 });
        assert.match((await copy.textContent()).replace(/\s+/g, ' '), /^Copy link for Classroom/);
        assert.equal(await page.evaluate(() => document.querySelectorAll('script[src*="apis.google.com"]').length), 0, 'no Google script in the demo');
        assert.match(await page.textContent('#sc-assign .sc-gcstat'), /^Google Classroom can't open from here\./, 'it does not say a window opened, or that the browser blocked one');
        assert.equal(ctx.pages().length, 1, 'no window opened');
        if (SHOTS) await page.screenshot({ path: join(SHOTS, 't-free-gc.png') });
        assert.deepEqual(errors, [], 'page errors');
    } finally { await ctx.close(); }
});

test('Reset starts the person over', { skip }, async () => {
    const { ctx, page } = await open('/demo/?persona=s-code');
    try {
        await see(page, 'Welcome to Allgood Academy.');
        await page.click('#pu-ask [data-ask="new"]');
        await page.fill('#pu-code', 'BELL3P'); await page.press('#pu-code', 'Enter');
        await page.waitForSelector('#join-name', { timeout: WAIT });
        await page.fill('#join-name', 'Demo Kid'); await page.click('[data-a="joinname"]');
        await see(page, 'From Mr. Bell');
        await page.click('#aa-bar [data-a="reset"]');
        await see(page, 'Welcome to Allgood Academy.');
        await page.waitForFunction(() => !!localStorage.getItem('aa_mockup_db_v1'), null, { timeout: WAIT });
        const joined = await page.evaluate(() => JSON.parse(localStorage.getItem('aa_mockup_db_v1')).docs.filter(([path, d]) => /classroom_members\/BELL3P_/.test(path) && d.displayName === 'Demo Kid').length);
        assert.equal(joined, 0, 'Reset puts the sample data back');
    } finally { await ctx.close(); }
});

// AA-140: a save code typed into the class code row is caught and offered as a save code.
test('s-device: a save code typed into the class code row is caught, then opens her save', { skip }, async () => {
    const { ctx, page, errors } = await open('/demo/?persona=s-device');
    try {
        await page.click('#pu-ask [data-ask="new"]');
        await page.fill('#pu-code', 'ACORN-BADGER-BEACON-4821');
        await page.press('#pu-code', 'Enter');
        await see(page, 'That looks like a save code, not a class code.');
        await page.click('#pu-msg .lk');
        await page.waitForSelector('#have-code', { timeout: WAIT });
        assert.equal(await page.inputValue('#have-code'), 'ACORN-BADGER-BEACON-4821', 'the entry is filled in');
        await page.click('[data-a="open"]');
        await page.waitForSelector('#cc-code', { timeout: WAIT });
        await see(page, 'Your progress is back, Jada B.');
        const joined = await page.evaluate(() => JSON.parse(localStorage.getItem('aa_mockup_db_v1')).docs.filter(([path]) => /\/classroom_members\/ACORN/.test(path)).length);
        assert.equal(joined, 0, 'nothing was joined with it');
        assert.deepEqual(errors, [], 'page errors');
    } finally { await ctx.close(); }
});

test('no demo page loads Google tags or asks any other host', { skip }, async () => {
    for (const path of ['/demo/?persona=t-pro', '/demo/jsh/digital-decisions-lab/social-intelligence/', '/demo/mission-control/', '/demo/espanol/el-mundial/', '/demo/for-teachers/']) {
        const { ctx, page } = await open(path);
        try {
            await page.waitForTimeout(3000);
            assert.equal(await page.evaluate(() => document.querySelectorAll('script[src*="googletagmanager"]').length), 0, `${path}: a Google tag script`);
        } finally { await ctx.close(); }
    }
    assert.deepEqual(offsite, [], 'requests to hosts other than the demo');
});
