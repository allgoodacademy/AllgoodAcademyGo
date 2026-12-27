// THE WHOLE COMPUTER (AA-220, WC1), one student alone and one teacher: the real page in a browser, against the LOCAL emulators.
//
//   npm run test:whole-computer-walk            (WC_ONLY=<part of a test's name> runs just those)
//
//   three sizes     a careful and a lost student finish every level, the quick check and the big job: nothing cut off,
//                   nothing scrolls sideways, the site nav on every screen, every line has its clip, axe on each kind of screen.
//   what counts     each skill result is the one their first try earned, saved and sent; nothing they pressed is in it.
//   other ways      keyboard only (focus is never lost), a finger, 200% zoom, and motion on.
//   leaving         out of every level by All levels and by the site nav, from inside the laptop and mid-pause; stickers stay.
//   her place       stickers on another device, Home's tile, a quick check that is never a finish, Start over.
//   one link        ?level= for all eight.
//   Jodi's voice    Listen, Read, Hear, the speaker, quiet inside the laptop's pages, and no clips.
//   a teacher       copies a link to one level, assigns it, sees finishes, levels, quick check and skills; keeps no stickers.
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test as base_, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, shot, until, teacher, member, listening } from './helpers/live-walk.mjs';
import { player, problems, SIZES, LEVELS } from './helpers/whole-computer-play.mjs';

const ID = 'the-whole-computer', URL_ = `/simulations/${ID}/`, ONLY = process.env.WC_ONLY || '';
const test = (name, o, f) => base_(name, { ...o, skip: skip || (ONLY && !name.includes(ONLY) ? 'WC_ONLY' : false) }, f);
const ROW = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules.find((m) => m.id === ID);
const size = ([width, height]) => ({ width, height });
before(async () => { if (!skip) await setUp(); });
after(tearDown);

const room = async (k) => { const code = `WC${k}${RUN}`; await D(`classrooms/${code}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() }); return code; };
const record = async (uid) => (await D(`users/${uid}/module_progress/${ID}`).get()).data();
const state = (r) => JSON.parse((r && r.state) || '{}');
const saved = async (uid, ok, what) => { await until(async () => ok(state(await record(uid)), (await record(uid)) || {}), what); return record(uid); };
const open = async (page, q = '') => { await page.goto(`${base}${URL_}${q}`); };
const events = (page) => page.evaluate(() => window.__wc.LOG);
const calm = (page) => page.emulateMedia({ reducedMotion: 'reduce' });
// A short animation can catch a tag on its way in: a problem is one that is still there a moment later.
const clean = async (page, name) => { let p = await problems(page); if (p.length) { await page.waitForTimeout(450); p = await problems(page); } assert.deepEqual(p, [], name); };
// An open menu or list of names lies over what's under it, as they do, so what it covers is not measured as a tap target. Everything else is checked.
const look = async (page, label) => {
    if (!await page.locator('#lap .drop,#lap .sug').count()) return axe(page, label);
    if (!await page.evaluate(() => !!window.axe)) return axe(page, label);
    assert.deepEqual(await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], rules: { 'target-size': { enabled: false } } })).violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(' ')).join(' | ')}`)), [], label);
};
const kind = (page) => page.evaluate(() => [!!document.querySelector('#lap:not([hidden]):not(.prev)'), document.querySelector('#cap').hidden, window.__wc.L() && !window.__wc.L().done ? [window.__wc.L().win, document.querySelector('.drop,.cmn,.ov,.launch') && 'menu', document.querySelector('.mw') && 'mail', document.querySelector('#mv') && 'pic'].join() : document.querySelector('#scene').firstElementChild?.className].join('|'));

for (const [name, wh] of Object.entries(SIZES)) for (const who of ['careful', 'lost']) {
    test(`a ${who} student finishes everything (${name})`, { timeout: 400000 }, async () => {
        const s = await member(await room(`${name[0]}${who[0]}`.toUpperCase()), size(wh)), p = s.page, seen = new Set();
        await calm(p); await open(p);
        const P = player(p, { lost: who === 'lost', look: async (n) => {
            await clean(p, `${who}, ${name}: ${n}`);
            const k = await kind(p); if (seen.has(k)) return; seen.add(k);
            await look(p, `${who}, ${name}: ${n}`); await shot(p, `${name}-${who}-${String(seen.size).padStart(2, '0')}`);
        } });
        await P.start();
        for (const l of [...LEVELS.slice(0, 6), 9, 4]) await P.level(l);
        const rec = await saved(s.uid, (x, r) => x.fin === 1 && r.completed === true, 'the big job is saved as the finish'), st = state(rec), evs = await events(p);
        await axe(p, 'the full lid'); await shot(p, `${name}-${who}-lid`);
        // Every skill once, first try only, the same in the record as in the events, and never from the quick check.
        const checks = evs.filter((e) => e.ev === 'sim_check' && !e.item.startsWith('check:')), first = checks.filter((e) => e.firstTry);
        assert.deepEqual(Object.keys(st.first).sort(), Object.keys(ROW.items).sort());
        assert.deepEqual(Object.fromEntries(first.map((e) => [e.item, e.match])), Object.fromEntries(Object.entries(st.first).map(([k, v]) => [k, v[0]])));
        assert.equal(first.length, new Set(first.map((e) => e.item)).size, 'one first try each');
        const right = Object.values(st.first).filter((v) => v[0]).length;
        if (who === 'careful') assert.equal(right, 43); else assert.ok(right < 40, `a lost student got ${right} of 43`);
        assert.deepEqual(LEVELS.map((l) => /^\d+ of \d+$/.test(st.done[l])), LEVELS.map(() => true));
        assert.deepEqual([rec.step, rec.stepsTotal], [7, 7]);
        assert.equal(evs.filter((e) => e.ev === 'sim_finish').length >= 1, true);
        assert.doesNotMatch(JSON.stringify(evs) + rec.state, /Rivera|Sam |ocean|octopus|frog|@/i, 'ids and choices, never words from the screen');
        assert.deepEqual(s.errors, []); await s.ctx.close();
    });
}

for (const how of ['keys', 'touch']) for (const half of [[1, 2, 3], [5, 6, 8, 9], [4]]) {
    test(`${how} only, levels ${half.join(' ')}`, { timeout: 300000 }, async () => {
        const s = await member(await room(`${how[0]}${half[0]}`.toUpperCase()), size(how === 'touch' ? SIZES.phone : SIZES.laptop)); let p = s.page;
        const t = how === 'touch' ? await s.ctx.browser().newContext({ viewport: size(SIZES.phone), hasTouch: true }) : null;
        if (t) p = await t.newPage();
        await calm(p); await open(p); const P = player(p, { how, look: async (n) => {
            await clean(p, `${how}: ${n}`);
            // Focus goes with every change. (On the first screen nothing has been pressed yet.)
            if (how === 'keys' && n !== 'the cover') await p.waitForFunction(() => document.activeElement !== document.body, null, { timeout: 2000 }).catch(() => assert.fail(`focus is lost: ${n}`));
        } });
        await P.start(); for (const l of half) { const said = await P.level(l); if (l !== 9) assert.match(said, new RegExp(`${ROW.levels.find((x) => +x.key === l) && Object.keys(ROW.items).filter((k) => k.startsWith(`${l}:`)).length} of`)); }
        assert.deepEqual(s.errors, []); if (t) await t.close(); await s.ctx.close();
    });
}

test('a level picked early counts, and focus stays when the stickers arrive', { timeout: 120000 }, async () => {
    const s = await member(await room('E'), LAPTOP), p = s.page; await open(p); await p.waitForSelector('#st');
    // Straight after Start, while the lid is still turning over.
    await p.click('#st'); await p.waitForSelector('button.slot'); await p.evaluate(() => { const b = document.querySelector('[data-l="4"]'); b.focus(); b.click(); }); await p.waitForSelector('.chain');
    // The saved stickers arrive while she is on a level's button.
    await p.click('[data-home]'); await p.waitForSelector('button.slot'); await p.waitForTimeout(300); await p.focus('[data-l="3"]'); await p.evaluate(() => { document.querySelector('[data-l="3"]').dataset.old = '1'; changed(); });
    await p.waitForFunction(() => document.querySelector('[data-l="3"]:not([data-old])')); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => document.activeElement.dataset.l), '3'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.body.dataset.d === '3');
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('all of Jodi is inside her bar, still and talking', { timeout: 120000 }, async () => {
    const s = await member(await room('J'), LAPTOP), p = s.page;
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    for (const [w, h] of [[1366, 768], ...Object.values(SIZES)]) {
        await p.setViewportSize({ width: w, height: h }); await open(p); await p.click('#st'); await p.waitForSelector('#cap .jodi');
        const box = () => p.evaluate(() => { const j = document.querySelector('#cap .jodi').getBoundingClientRect(), c = document.querySelector('#cap').getBoundingClientRect(); return j.height > 40 && j.top >= c.top && j.bottom <= c.bottom && j.left >= c.left && j.right <= c.right; });
        await p.waitForFunction(() => /talk/.test(document.querySelector('#cap .jodi').src)); assert.ok(await box(), `talking at ${w}x${h}`); await shot(p, `jodi-${w}x${h}`);
        await p.waitForFunction(() => /happy/.test(document.querySelector('#cap .jodi').src)); assert.ok(await box(), `still at ${w}x${h}`);
    }
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('200% zoom, and motion on', { timeout: 400000 }, async () => {
    const CODE = await room('Z'), [z, m] = await Promise.all([member(CODE, { width: 683, height: 384 }), member(CODE, LAPTOP)]);
    await calm(z.page); await m.page.emulateMedia({ reducedMotion: 'no-preference' });
    await Promise.all([(async () => {
        // A 1366x768 laptop at 200% is 683x384 to the page: everything can still be reached, and nothing scrolls sideways.
        await open(z.page); const P = player(z.page, { look: async (n) => { assert.equal(await z.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, n); assert.ok(await z.page.locator('.ab-bar').isVisible(), n); } });
        await P.start(); for (const l of [1, 3, 6]) await P.level(l);
    })(), (async () => { await open(m.page); const P = player(m.page); await P.start(); for (const l of [1, 2, 5]) await P.level(l); })()]);
    assert.deepEqual([z, m].flatMap((x) => x.errors), []); await Promise.all([z, m].map((x) => x.ctx.close()));
});

test('leaves every level by All levels and by the site nav, and keeps every sticker', { timeout: 300000 }, async () => {
    const s = await member(await room('L'), LAPTOP), p = s.page, P = player(p);
    const home = () => p.waitForFunction(() => !document.querySelector('#lid').hidden && document.querySelectorAll('[data-l]').length === 8 && document.querySelector('#lap').hidden);
    await open(p); await P.start(); await P.level(1); await saved(s.uid, (x) => x.done && x.done[1], 'Level 1 is saved');
    const one = state(await record(s.uid)).done[1];
    // From the first thing in every level, at real speed. Nothing left behind takes the lid away afterwards.
    for (const l of [...LEVELS, 9]) { await p.click(`[data-l="${l}"]`); await p.waitForSelector('#cap [data-home]'); await p.waitForTimeout(400); await p.click('#cap [data-home]'); await home(); }
    await p.waitForTimeout(2500); await home();
    // From inside the laptop, and in the pause after a job ends.
    await p.click('[data-l="9"]'); await P.sit('q1'); await p.click('[data-a="skip"]'); await p.waitForTimeout(400); await p.evaluate(() => window.__wc.home()); await home(); await p.waitForTimeout(2500); await home();
    await p.click('[data-l="4"]'); await p.waitForSelector('.chain'); await p.click('#next'); await P.sit('big'); await p.click('#lap [data-home]'); await home(); await p.waitForTimeout(2000); await home();
    // Out through the site nav, from inside the laptop.
    await p.click('[data-l="3"]'); await p.waitForSelector('#d'); await p.locator('.ab-bar a[href="/"]:not(.ab-brand):visible').click(); await p.waitForURL(`${base}/`);
    await p.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 });
    await until(() => p.evaluate((id) => [...document.querySelectorAll(`[data-id="${id}"]`)].some((x) => /1 of 7/.test(x.textContent)), ID), 'Home says 1 of 7'); await shot(p, 'home-keep-going');
    await open(p); await p.waitForFunction(() => /Keep going/.test(document.querySelector('#st').textContent)); await P.start();
    assert.equal(state(await record(s.uid)).done[1], one); assert.equal(await p.locator('.slot.got').count(), 1);
    // Start over takes the stickers. The first tries already made still count once.
    // It is only for a student with no class and no sign-in: in a class, it goes away once the page knows her.
    await p.reload(); await p.waitForSelector('#rst', { state: 'attached' }); await until(() => p.evaluate(() => /Keep going/.test(document.querySelector('#st').textContent) && document.querySelector('#rst').hidden), 'no Start over in a class');
    await D(`users/${s.uid}`).set({ classroomCode: null }, { merge: true });
    await p.reload(); await p.waitForSelector('#rst'); await p.click('#rst'); await P.start(); assert.equal(await p.locator('.slot.got').count(), 0);
    const r = await saved(s.uid, (x) => !x.done[1], 'the stickers are gone'); assert.equal(Object.keys(state(r).first).length, 4);
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('the quick check gives stickers, never a finish; they are there on another device', { timeout: 300000 }, async () => {
    const CODE = await room('Q'), s = await member(CODE, LAPTOP), p = s.page; await calm(p); await open(p);
    const P = player(p); await P.start(); await P.level(9);
    const r = await saved(s.uid, (x) => Object.keys(x.q || {}).length === 6, 'the quick check is saved'), st = state(r);
    assert.deepEqual([st.q, st.first, st.fin, r.step, !!r.completed], [{ 1: 1, 2: 1, 3: 1, 5: 1, 6: 1, 8: 1 }, {}, 0, 0, false]);
    assert.equal(await p.locator('.slot.got').count(), 6);
    // The same account where this device's copy is gone, as on a new one: the stickers come from the account.
    await p.evaluate(() => localStorage.removeItem('aa_whole_computer')); await open(p); await p.waitForFunction(() => window.__wc.S.done[8] === 'Q', null, { timeout: 30000 });
    await p.click('#st'); await p.waitForSelector('button.slot'); assert.equal(await p.locator('.slot.got').count(), 6); await shot(p, 'another-device');
    // Skipping all six is allowed, says so, and saves no finish. A second go never changes the first.
    await p.click('[data-l="9"]'); for (let n = 1; n < 7; n++) { await P.sit(`q${n}`); await p.click('[data-a="skip"]'); await p.waitForFunction(() => document.querySelector('#lap').hidden || document.querySelector('#lap.prev')); }
    await p.waitForSelector('.qr'); await axe(p, 'every one skipped'); await p.waitForTimeout(800);
    assert.deepEqual(state(await record(s.uid)).q, st.q); assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('one link opens one level', { timeout: 200000 }, async () => {
    const s = await member(await room('U'), LAPTOP), p = s.page; await calm(p);
    for (const l of ROW.levels) { await p.goto('about:blank'); await open(p, `?level=${l.slug}`); await p.waitForSelector('#cap [data-home]'); if (l.key !== '9') assert.equal(await p.evaluate(() => document.body.dataset.d), l.key, l.slug); assert.ok((await events(p)).some((e) => e.ev === 'sim_start' && String(e.level) === l.key), `${l.slug} says it started`); }
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test("Jodi's voice: Listen, Read, Hear, the speaker, and no clips", { timeout: 200000 }, async () => {
    const CODE = await room('V'), [s, n] = await Promise.all([member(CODE, LAPTOP), member(CODE, LAPTOP)]), p = s.page;
    const now = (pg = p) => pg.evaluate(() => { const a = document.querySelector('#jodi-audio'); return a.paused ? '' : a.src.replace(/^.*the-whole-computer\/|-[0-9a-f]{8}\.mp3$/g, ''); });
    const plays = (re, what) => until(async () => re.test(await now()), what), mode = () => p.evaluate(() => localStorage.getItem('aa_jodi_voice'));
    await calm(p); await listening(s); await open(p); await p.waitForSelector('#vrow:not([hidden])'); assert.equal(await p.getAttribute('[data-vv="listen"]', 'aria-pressed'), 'true');
    const P = player(p); await P.start(); await p.click('[data-l="1"]'); await plays(/^jodi-a-computer-is/, 'her first line');
    await p.click('.stack'); await plays(/^jodi-thats-an/, 'a new line stops the last');
    // The speaker stops her and is remembered; Hear still plays the line, and stops it.
    await p.click('#cap .snd'); assert.deepEqual([await now(), await mode()], ['', 'read']);
    await p.click('#cap .hear'); await plays(/^jodi-/, 'Hear plays it'); await p.click('#cap .hear'); assert.equal(await now(), '');
    // Read: nothing plays on its own, inside the laptop or out. Listen: the step in the yellow bar, and only that.
    await p.click('#cap [data-home]'); await p.waitForSelector('button.slot'); await open(p, '?level=big-job'); await p.waitForSelector('.chain'); await p.click('#next'); await P.sit('big'); await p.waitForTimeout(500); assert.equal(await now(), '');
    await p.click('#lap .snd'); await plays(/^step-/, 'the step is read'); assert.equal(await mode(), 'listen');
    await p.waitForFunction(() => document.querySelector('#jodi-audio').ended || document.querySelector('#jodi-audio').paused, null, { timeout: 20000 });
    await p.click('#lap [data-a="app:files"]'); await p.waitForTimeout(400); assert.doesNotMatch(await now(), /^(?!step-|wrong-|jodi-|$)/);
    await open(p); await p.waitForSelector('#vrow:not([hidden])'); await p.click('[data-vv="read"]'); assert.equal(await mode(), 'read'); await p.reload(); await p.waitForSelector('#vrow:not([hidden])'); assert.equal(await p.getAttribute('[data-vv="read"]', 'aria-pressed'), 'true');
    // No clips: she is read, not heard, and nothing about sound shows.
    await n.page.route('**/audio/the-whole-computer/manifest.json', (r) => r.fulfill({ status: 404, body: '' })); await calm(n.page); await open(n.page); await n.page.waitForTimeout(600); assert.equal(await n.page.isVisible('#vrow'), false);
    await player(n.page).start(); await n.page.click('[data-l="1"]'); await n.page.waitForSelector('#say'); assert.equal(await n.page.locator('.hear:visible, .snd:visible').count(), 0);
    assert.deepEqual(s.errors, []); await Promise.all([s, n].map((x) => x.ctx.close()));
});

test('a teacher copies a link, assigns it, and sees finishes, levels and skills', { timeout: 400000 }, async () => {
    const CODE = `WCT${RUN}`, T = await teacher('wc_assign', [CODE], LAPTOP, { assignedSims: [] }), t = T.page;
    await T.ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await t.goto(`${base}/#class`); await t.waitForSelector('#btn-assign-several', { state: 'visible', timeout: 30000 }); await t.waitForTimeout(1500);
    await t.click('#btn-assign-several'); await t.waitForSelector(`#pane-assign [data-item="${ID}"]`, { state: 'visible' }); await t.click(`#pane-assign [data-item="${ID}"]`); await t.click('#btn-save-assign');
    await until(async () => ((await D(`classrooms/${CODE}`).get()).data().assignedSims || []).includes(ID), 'it is assigned');
    // The lesson's own page on Home: a link for each level.
    await t.goto(`${base}/#home`); await t.reload(); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
    await t.evaluate((id) => window.agShowcase.teacherHooks().openDetail(id), ID);
    await t.waitForSelector('.sc-levels'); await t.click('.sc-levels summary'); assert.equal(await t.locator('.sc-levels li').count(), 8);
    await t.click('.sc-levels [data-name="Make it"]'); assert.equal(await t.evaluate(() => navigator.clipboard.readText()), `https://allgoodacademy.com${URL_}?level=make-it`); await axe(t, 'the links'); await shot(t, 'level-links');
    // One finished, one with two levels, one who only took the quick check, one who left partway through the first.
    const kid = async (f) => { const s = await member(CODE, LAPTOP, { light: true }); await calm(s.page); await open(s.page); const P = player(s.page); await P.start(); await f(P, s.page); return s; };
    const kids = await Promise.all([
        kid(async (P) => { for (const l of [1, 4]) await P.level(l); }),
        kid(async (P) => { for (const l of [1, 2]) await P.level(l); }),
        kid(async (P) => { await P.level(9); }),
        kid(async (P, p) => { await p.click('[data-l="1"]'); await p.waitForSelector('.stack'); })]);
    await saved(kids[0].uid, (x) => x.fin === 1, 'one finished'); await saved(kids[1].uid, (x) => x.done && x.done[2], 'two levels'); await saved(kids[2].uid, (x) => Object.keys(x.q || {}).length === 6, 'the quick check');
    await kids[0].page.waitForTimeout(1500);
    await t.reload(); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 }); await t.evaluate((id) => window.agTeacher.openReport(id), ID);
    const text = () => t.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' ')), has = (re) => until(async () => re.test(await text()), `the report says ${re}`);
    await has(/Which levels each student has/); await has(/Knew 6 of 6/); await has(/Find an app \(2 of 2 right\)|Open an app \(2 of 2 right\)/); await has(/17 of 17/);
    const rows = await t.evaluate(() => [...document.querySelectorAll('[data-levels] tbody tr')].map((r) => [...r.children].slice(1).map((c) => c.textContent)));
    assert.deepEqual(rows.map((r) => r.join('/')).sort(), ['4 of 4/—/—/—/—/—/17 of 17/—', '4 of 4/3 of 3/—/—/—/—/—/—', '—/—/—/—/—/—/—/Knew 6 of 6', '—/—/—/—/—/—/—/—'].sort());
    await has(/2 of 7 levels · Get around, Copy and paste/); await has(/Started · Quick check: knew 6 of 6/);
    await axe(t, 'the report'); await shot(t, 'report'); await t.locator('[data-levels]').scrollIntoViewIfNeeded(); await shot(t, 'report-levels');
    // Her own look around keeps nothing.
    await calm(t); await open(t); const P = player(t); await P.start(); await P.level(1); await t.waitForTimeout(1500);
    const hers = (await record(T.uid)) || {}; assert.deepEqual([hers.state, hers.step], [undefined, undefined], 'no stickers of hers are saved');
    assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []); await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});
