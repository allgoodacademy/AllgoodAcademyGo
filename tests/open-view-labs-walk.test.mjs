// OPEN VIEW in the labs and Take the Bait, against the LOCAL emulators (/js/open-view.js, docs/open-view.md).
//   npm run test:open-view-labs-walk        LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
// Every lesson that loads the rule with data-lab is walked, so a new lab is covered the day it is added.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setUp, tearDown, skip, base, D, RUN, axe, db, shot, until, teacher, member, APP } from './helpers/live-walk.mjs';

const LAPTOP = { width: 1366, height: 768 }, PHONE = { width: 390, height: 844 }, ROOT = new URL('../public/', import.meta.url).pathname;
const ALL = ['jsh', 'educational-games'].flatMap((a) => fs.readdirSync(ROOT + a, { recursive: true }).filter((f) => f.endsWith('index.html') && fs.readFileSync(`${ROOT}${a}/${f}`, 'utf8').includes('data-lab="')).map((f) => `/${a}/${f.replace('index.html', '')}`));
const LABS = ALL.filter((u) => u.startsWith('/jsh/')), BAIT = '/educational-games/takethebait/', slug = (u) => u.split('/').at(-2);
before(async () => { if (!skip) await setUp(); });
after(tearDown);

const cases = (p) => p.evaluate(() => { const L = [...document.querySelectorAll('[id^="page-"]')].filter((e) => /^page-\d+$/.test(e.id)); return { all: L.length, open: L.filter((e) => !e.hidden && !e.classList.contains('locked')).length }; });
const saved = async (uid) => { const s = []; for (const c of ['module_progress', 'game_scores']) for (const d of (await db.collection(`artifacts/${APP}/users/${uid}/${c}`).get()).docs) s.push(`${c}/${d.id}`); return s; };
const read = (p) => p.evaluate(() => { const b = document.querySelector('#start:not([hidden]) [data-mode="read"]'); if (b) b.click(); });
const menu = async (p) => { await p.evaluate(() => { (window.openCaseMenu || document.querySelector('#case-toggle').onclick)(); }); await p.waitForTimeout(250); return p.locator('#case-menu-list button, #cm-list button'); };
// Already in these labs before this change, seen only because every Case is open at once. Logged in the pull request; anything new still fails.
const OLD = [/callbtn\[data-call=/, /voice$/, /rv-btn|^color-contrast: sup|text-emerald-600/];
const look = (p, name) => axe(p, name).catch((e) => { const left = (e.actual || [String(e)]).filter((x) => !OLD.some((o) => o.test(x))); assert.deepEqual(left, [], name); });
const words = 'Teacher view: everything is open.';

test('the list: 15 labs and Take the Bait', () => { assert.equal(LABS.length, 15); assert.ok(ALL.includes(BAIT)); assert.equal(ALL.length, 16); });

for (const [name, size, some] of [['laptop', LAPTOP, () => true], ['phone', PHONE, (u, i) => i % 4 === 0]]) {
    test(`a teacher, ${name}: every Case opens, the switch, and nothing is saved`, { skip, timeout: 600000 }, async () => {
        const T = await teacher(`labs_${name}`, [`OL${name[0].toUpperCase()}${RUN}`], size, { assignedSims: [] }), p = T.page;
        for (const u of LABS.filter(some)) {
            await p.goto(base + u); await p.waitForFunction((w) => window.AgOpen && AgOpen.open() && document.querySelector('.ag-open').innerText.includes(w), words, { timeout: 30000 }); await read(p); await p.waitForTimeout(400);
            const c = await cases(p); assert.equal(c.open, c.all, `${slug(u)}: every Case`);
            const L = await menu(p); assert.equal(await L.count(), c.all, slug(u)); assert.equal(await p.locator('text=/Only cases you.ve already/i').filter({ visible: true }).count(), 0, `${slug(u)}: not said when it isn't true`);
            for (let i = 0; i < c.all; i++) assert.equal(await L.nth(i).isEnabled() && await L.nth(i).getAttribute('aria-disabled') === null, true, `${slug(u)}: Case ${i + 1} in the menu`);
            await look(p, `${name} ${slug(u)}: the menu`); await L.nth(c.all - 1).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
            const last = await p.evaluate((n) => { const e = document.getElementById(`page-${n}`), r = e.getBoundingClientRect(); return { on: r.top < innerHeight && r.bottom > 0, words: e.innerText }; }, c.all);
            assert.ok(last.on, `${slug(u)}: the last Case is on the screen`); assert.doesNotMatch(last.words, /undefined|null|NaN/, slug(u)); await look(p, `${name} ${slug(u)}: the last Case`); await shot(p, `lab-${name}-${slug(u)}-last`);
            await p.evaluate(() => scrollTo(0, 0)); await p.evaluate(() => { const e = document.querySelector('.ag-open'); e.scrollIntoView({ block: 'center' }); });
            await p.locator('.ag-open button').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
            assert.equal((await cases(p)).open, 1, `${slug(u)}: as a student, only Case 1`); await look(p, `${name} ${slug(u)}: as a student`); await shot(p, `lab-${name}-${slug(u)}-student`);
            await p.keyboard.press('Enter'); await p.waitForTimeout(200); assert.equal((await cases(p)).open, c.all, `${slug(u)}: and back`);
        }
        await p.waitForTimeout(1500); assert.deepEqual(await saved(T.uid), [], 'nothing is saved'); assert.deepEqual(T.errors, []); await T.ctx.close();
    });
}

test('Take the Bait: a teacher starts Level 5, the field guide is open, and the map stays as it was', { skip, timeout: 200000 }, async () => {
    const T = await teacher('labs_bait', [`OLB${RUN}`], PHONE, { assignedSims: [] }), p = T.page;
    await p.goto(base + BAIT); await p.waitForFunction(() => window.TTB_READY && AgOpen.open()); await axe(p, 'Take the Bait, open'); await shot(p, 'bait-open');
    assert.equal(await p.locator('.lvl.lock').count(), 0); await p.click('#guideBtn'); assert.equal(await p.locator('#guideList .lk').count(), 0); assert.equal(await p.locator('text=to unlock it').filter({ visible: true }).count(), 0); await shot(p, 'bait-guide'); await p.click('#guideClose');
    await p.locator('.lvl').nth(4).click(); await p.waitForSelector('#home', { state: 'hidden' }); await p.waitForTimeout(500);
    await p.reload(); await p.waitForFunction(() => window.TTB_READY && AgOpen.open()); await p.locator('.ag-open button').click(); assert.equal(await p.locator('.lvl.lock').count(), 4);
    assert.deepEqual(await saved(T.uid), []); assert.deepEqual(T.errors, []); await T.ctx.close();
});

test('a student still meets every lock, whatever the address says, and is saved as always', { skip, timeout: 400000 }, async () => {
    const CODE = `OLS${RUN}`; await D(`classrooms/${CODE}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() });
    const s = await member(CODE, LAPTOP), p = s.page;
    for (const u of LABS) {
        await p.goto(`${base}${u}?look=1`); await p.waitForFunction(() => window.AgOpen && window.AuthCore && document.querySelector('#page-1')); await read(p); await p.waitForTimeout(700);
        assert.equal((await cases(p)).open, 1, `${slug(u)}: one Case`); assert.equal(await p.locator('.ag-open:visible, .ag-look').count(), 0, slug(u));
        const L = await menu(p); assert.ok(await L.nth(1).evaluate((b) => b.disabled || b.getAttribute('aria-disabled') === 'true'), `${slug(u)}: Case 2 is locked`);
        assert.ok(await p.locator('text=/Only cases you.ve already/i').filter({ visible: true }).count(), slug(u));
    }
    await p.goto(`${base}${LABS.find((u) => u.includes('social-intelligence'))}`); await p.waitForFunction(() => window.AuthCore && window.advanceFromPage && AuthCore.auth.currentUser); await read(p); await p.evaluate(() => { window.advanceFromPage(1); });
    await until(async () => (await saved(s.uid)).includes('module_progress/social-intelligence'), 'a student is saved');
    await p.goto(base + BAIT); await p.waitForFunction(() => window.TTB_READY); await p.waitForTimeout(800); assert.equal(await p.locator('.lvl.lock').count(), 4);
    assert.deepEqual(s.errors, []); await s.ctx.close();
});
