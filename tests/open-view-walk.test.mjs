// OPEN VIEW in a browser, against the LOCAL emulators (/js/open-view.js, docs/open-view.md): Español, Level 1, both units.
//   npm run test:open-view-walk        LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setUp, tearDown, skip, base, D, RUN, axe, db, shot, until, teacher, member, device, APP } from './helpers/live-walk.mjs';
import { ready, at } from './helpers/nivel-1-play.mjs';
import { play } from './helpers/nivel-1-u2-play.mjs';

const U1 = '/espanol/nivel-1/', U2 = '/espanol/nivel-1/unidad-2/', LAPTOP = { width: 1366, height: 768 }, PHONE = { width: 390, height: 844 };
before(async () => { if (!skip) await setUp(); });
after(tearDown);
/* global P, AT, go */
const row = async (uid, id) => (await D(`users/${uid}/module_progress/${id}`).get()).data();
const events = async (uid) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((d) => d.data().event).filter((e) => /^curso_/.test(e || ''));
const locks = (p) => p.evaluate(() => ({ later: (document.querySelector('#m').innerText.match(/After Week \d/g) || []).length, weeks: document.querySelectorAll('.way [data-go="cp"]').length }));
const opened = (p) => p.waitForFunction(() => window.AT === 'path' && AgOpen.open() && document.querySelector('.way [data-go="cp"]'), null, { timeout: 30000 });
const line = 'text=Teacher view: everything is open.';

for (const [name, size] of [['laptop', LAPTOP], ['phone', PHONE]]) {
    test(`a teacher with no progress, ${name}: Week 4 in one click, and nothing is marked done`, { skip, timeout: 300000 }, async () => {
        const T = await teacher(`open_${name}`, [`OV${name[0].toUpperCase()}${RUN}`], size, { assignedSims: [] }), p = T.page;
        await p.goto(`${base}${U2}`); await opened(p); await ready(p);
        assert.deepEqual(await locks(p), { later: 0, weeks: 1 }); assert.equal(await p.locator(line).count(), 1);
        await axe(p, `${name}: the path, open`); await shot(p, `open-${name}-u2`);
        await p.locator('.wkb summary').last().click(); await axe(p, `${name}: Week 4`); await shot(p, `open-${name}-u2-week4`);
        await p.locator('[data-s="r4"] .go').click(); await p.waitForFunction(() => AT === 'r4'); await play(p, 'r4');
        assert.equal(await at(p), 'path', 'no thumb is asked'); assert.deepEqual(await p.evaluate(() => [P.done, P.ask]), [{}, {}]);
        assert.ok(await p.locator('.wkb[open] [data-s="r4"]').count(), 'Week 4 is still open');
        // A practice: any of its four days.
        await p.locator('[data-s="h4"] .go').click(); await p.waitForSelector('[data-d="3"]'); assert.equal(await p.locator('[data-d]').count(), 4); await axe(p, `${name}: which day`); await shot(p, `open-${name}-dias`);
        await p.locator('[data-d="3"]').click(); await p.waitForFunction(() => /día 4/i.test(document.querySelector('.lr-row').innerText + document.querySelector('#m').innerText)); await p.click('#back'); await opened(p);
        assert.deepEqual(await p.evaluate(() => P.days4), []);
        // The switch, by keyboard: the locks come back, and one press opens everything again.
        const sw = p.locator('.ag-open button'); await sw.focus(); await p.keyboard.press('Enter');
        await p.waitForFunction(() => !AgOpen.open()); if (await at(p) === 'nom') { assert.ok(await sw.isVisible(), 'the way back is on the first screen too'); await axe(p, `${name}: as a student`); await shot(p, `open-${name}-student`); await play(p, 'nom'); }
        assert.equal((await locks(p)).later, 3); assert.ok(await sw.isVisible()); await axe(p, `${name}: the path, as a student`); await shot(p, `open-${name}-student-path`);
        await sw.focus(); await p.keyboard.press('Enter'); await opened(p); assert.equal(await p.evaluate(() => document.activeElement.closest('.ag-open') !== null), true, 'the focus stays on the switch');
        await p.waitForTimeout(2500); assert.equal(await row(T.uid, 'espanol-n1-u2'), undefined, 'nothing is saved'); assert.deepEqual(await events(T.uid), [], 'nothing is sent');
        // Unit 1, and how it works.
        await p.goto(`${base}${U1}`); await opened(p); await ready(p); assert.deepEqual(await locks(p), { later: 0, weeks: 1 }); await axe(p, `${name}: Unit 1, open`); await shot(p, `open-${name}-u1`);
        await p.evaluate(() => { go('how'); }); await p.waitForSelector('.ld'); assert.ok(await p.locator('.ld .ag-open').isVisible()); await axe(p, `${name}: how it works`); await shot(p, `open-${name}-u1-how`);
        assert.equal(await row(T.uid, 'espanol-n1-u1'), undefined);
        assert.deepEqual(T.errors, []); await T.ctx.close();
    });
}

test('a teacher\'s own progress stays as it was, and a slow account shows the student view, then opens', { skip, timeout: 200000 }, async () => {
    const T = await teacher('open_own', [`OVO${RUN}`], LAPTOP, { assignedSims: [] }), p = T.page, state = JSON.stringify({ tr: 'katy', hi: 1, done: { v1: 1, p1: 1 }, days: ['Mon Dec 21 2026'] });
    await D(`users/${T.uid}/module_progress/espanol-n1-u2`).set({ v: '1', step: 2, stepsTotal: 31, state });
    await p.goto(`${base}${U2}`); await opened(p); await ready(p); assert.deepEqual(await p.evaluate(() => Object.keys(P.done).sort()), ['p1', 'v1']);
    await p.evaluate(() => { go('r3'); }); await play(p, 'r3'); assert.deepEqual(await p.evaluate(() => [Object.keys(P.done).sort(), P.days.length, P.tr]), [['p1', 'v1'], 1, 'katy']);
    await p.waitForTimeout(2000); assert.equal((await row(T.uid, 'espanol-n1-u2')).state, state);
    // The account arrives late: the student's view first, then it opens by itself.
    await p.route('**/js/auth-core.js*', async (r) => { await new Promise((x) => setTimeout(x, 8000)); await r.fallback(); });
    await p.goto(`${base}${U2}`); await p.waitForFunction(() => window.AT, null, { timeout: 30000 }); assert.equal(await p.evaluate(() => AgOpen.open()), false); assert.equal(await p.locator('.ag-open:visible').count(), 0);
    await opened(p); assert.equal((await locks(p)).later, 0);
    // The account can't be read the first time: the student's view, and it opens when a later try works.
    await p.unroute('**/js/auth-core.js*');
    await p.addInitScript(() => { let core; Object.defineProperty(window, 'AuthCore', { configurable: true, get: () => core, set(c) { core = { ...c, getAccount: (u) => (!window.BACK ? Promise.reject(new Error('offline')) : c.getAccount(u)) }; } }); });
    await p.goto(`${base}${U2}`); await p.waitForFunction(() => window.AT, null, { timeout: 30000 }); assert.equal(await p.evaluate(() => AgOpen.open()), false); await p.evaluate(() => { window.BACK = true; });
    await opened(p); await T.ctx.close();
});

test('a student and a visitor still see the locks, whatever they put in the address or the browser', { skip, timeout: 200000 }, async () => {
    const CODE = `OVS${RUN}`; await D(`classrooms/${CODE}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() });
    const s = await member(CODE, LAPTOP), v = await device(LAPTOP);
    for (const x of [s, v]) {
        await x.page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* about:blank */ } });
        await x.page.goto(`${base}${U2}?teacher=1&open=1`); await ready(x.page); await play(x.page, 'nom'); await x.page.waitForTimeout(1500);
        assert.equal((await locks(x.page)).later, 3); assert.equal(await x.page.locator('.ag-open:visible').count(), 0); assert.equal(await x.page.locator('.ag-look').count(), 0);
    }
    await until(async () => JSON.parse(((await row(s.uid, 'espanol-n1-u2')) || { state: '{}' }).state).tr, 'a student is saved as always');
    const was = (await row(s.uid, 'espanol-n1-u2')).state;
    // Look inside on a student's own browser: everything opens and nothing of theirs changes.
    await s.page.goto(`${base}${U2}?look=1`); await opened(s.page); await ready(s.page); await s.page.evaluate(() => { go('r4'); }); await play(s.page, 'r4'); await s.page.waitForTimeout(2000);
    assert.equal((await row(s.uid, 'espanol-n1-u2')).state, was); assert.equal(await s.page.evaluate(() => !!window.AuthCore), false);
    await s.page.goto(`${base}${U2}`); await ready(s.page); await s.page.waitForSelector('.way'); assert.equal((await locks(s.page)).later, 3, 'and it ended when they left');
    await s.ctx.close(); await v.ctx.close();
});

for (const [name, size] of [['laptop', LAPTOP], ['phone', PHONE]]) {
    test(`Look inside, ${name}: from For teachers to the last week, nothing saved or sent, and out again`, { skip, timeout: 200000 }, async () => {
        const v = await device(size), p = v.page, sent = [];
        await p.goto(`${base}/for-teachers/`); const a = p.locator('a[href="/espanol/nivel-1/?look=1"]'); await a.scrollIntoViewIfNeeded(); await axe(p, `${name}: For teachers`); await shot(p, `look-${name}-link`);
        await a.click(); await opened(p); await ready(p); p.on('request', (r) => { if (r.method() !== 'GET' || /firestore|identitytoolkit|googleapis/.test(r.url())) sent.push(r.url()); });
        assert.ok(await p.locator('text=Look inside: nothing is saved').isVisible()); assert.deepEqual(await locks(p), { later: 0, weeks: 1 }); await axe(p, `${name}: Look inside`); await shot(p, `look-${name}-u1`);
        await p.evaluate(() => { go('r4'); }); await play(p, 'r4'); assert.deepEqual(await p.evaluate(() => P.done), {});
        await p.locator('.rail [data-u="1"]').click(); await p.waitForURL(`**${U2}?look=1`); await opened(p); await ready(p); await shot(p, `look-${name}-u2`);
        assert.equal(await p.locator('#clsb').count(), 0, 'Say it in Spanish is for signed-in teachers'); assert.equal(await p.locator('[data-teach-live]').count(), 0);
        await p.locator('.rail [data-u="0"]').click(); await p.waitForURL(`**${U1}?look=1`); await opened(p);
        assert.deepEqual(sent, []); await p.locator('.ag-look a').focus(); await p.keyboard.press('Enter'); await p.waitForURL('**/for-teachers/');
        await p.goto(`${base}${U1}`); await ready(p); await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => AgOpen.open()), false, 'it ended when they left');
        assert.deepEqual(v.errors, []); await v.ctx.close();
    });
}
