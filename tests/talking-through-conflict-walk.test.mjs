// TALKING THROUGH CONFLICT (AA-255, TC1), one student and one teacher: the real page against the LOCAL emulators.
//   npm run test:talking-walk
//
//   three sizes   every level played, axe on every kind of screen; the finish, the rating card, the first tries
//   their levels  saved at the wrap, on another device; leaving halfway saves no place; a replay is practice
//   a teacher     assigns it, links to one level, sees each level and skill; their own look saves no level or answer
//   out           a visitor finds it from Simulations and from search and plays a level; every teacher has Teach it live and the PDF
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, shot, until, teacher, member, device } from './helpers/live-walk.mjs';
import { ID, PAGE, LEVELS, SLUGS, play, open, events, problems } from './helpers/talking-play.mjs';

// Every simulation a visitor should see on the hub, so a new lesson doesn't break this count.
const SHOWN = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules.filter((m) => m.type === 'sim' && !m.shelf && !m.hidden && !m.retired).length;
const ROW = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules.find((m) => m.id === ID), ASSIGNED = { assignedSims: [ID] };
before(async () => { if (!skip) await setUp(); });
after(tearDown);
const rec = async (uid) => { const d = (await D(`users/${uid}/module_progress/${ID}`).get()).data(); return d && { ...d, state: JSON.parse(d.state) }; };
const room = async (code) => D(`classrooms/${code}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() });
// The right answer to every question that has one, by its words' place in model.js; `wrong` takes the last one.
const asks = new Map(LEVELS.flatMap((L) => ['pre', 'post2', 'stop', 'other'].filter((k) => L[k] && L[k].o).map((k) => [L[k].ask, L[k].o])));
const best = (lv) => (h, ids) => { const o = asks.get(h) || (h === 'What do you say?' ? LEVELS[lv].next.o : null); return o ? String(o.findIndex((x) => x[1])) : ids.includes('cost') ? 'cost' : ids[0]; };
const worst = (lv) => (h, ids) => { const o = asks.get(h) || (h === 'What do you say?' ? LEVELS[lv].next.o : null); return o && o.some((x) => !x[1]) ? String(o.findIndex((x) => !x[1])) : ids[0]; };
const home = async (p) => { await p.goto(`${base}/`); await p.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 }); };

for (const size of [LAPTOP, { width: 1000, height: 560 }, { width: 390, height: 844 }]) test(`all five levels, axe on every kind of screen (${size.width}x${size.height})`, { skip, timeout: 300000 }, async () => {
    const CODE = `TT${size.width}${RUN}`; await room(CODE); const s = await member(CODE, size), seen = new Set();
    await open(s.page, base);
    for (let lv = 0; lv < 5; lv++) {
        await play(s.page, lv, { pick: best(lv), look: async (p, k, h) => {
            assert.deepEqual(await problems(p), [], `level ${lv + 1}: ${h}`);
            const sig = `${k}${k === 'choose' ? h : lv}`; if (seen.has(sig)) return; seen.add(sig);
            await axe(p, `level ${lv + 1}, ${k}: ${h}`); await shot(p, `solo-${size.width}-${lv + 1}-${seen.size}-${k}`);
        } });
        await until(async () => ((await rec(s.uid)) || { state: { done: {} } }).state.done[lv + 1] === 'Done', `level ${lv + 1} is saved`);
        if (!lv) { await s.page.waitForSelector('#ag-rating', { timeout: 20000 }); await s.page.waitForSelector('.sf-line');
            const clear = async (what) => { await s.page.waitForTimeout(1200); assert.deepEqual(await problems(s.page), [], what); const spare = await s.page.evaluate(() => { const S = document.querySelector('#stage').getBoundingClientRect(), r = [...document.querySelectorAll('.b,.sf-line')].map((e) => e.getBoundingClientRect()); return Math.min(Math.min(...r.map((x) => x.top)) - S.top, S.bottom - Math.max(...r.map((x) => x.bottom))); }); assert.ok(spare >= 6, `${what}: room to spare for another machine's letters (${spare}px)`); assert.deepEqual(await s.page.evaluate(() => { const c = document.querySelector('#ag-rating').getBoundingClientRect(); return [...document.querySelectorAll('#tray h1,#tray li,#tray button,.sf-line,.b')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom; }).map((e) => e.textContent); }), [], `${what}: the stars cover nothing`); };
            await clear('the first finish'); await axe(s.page, 'the first finish, with the rating card'); await shot(s.page, `solo-${size.width}-finish`); await s.page.click('#src'); await clear('the first finish, source closed'); await s.page.click('#ag-rating [data-star="4"]');   // and leaves it open: the next level puts it away
        }
        const save = s.page.locator('#ag-save-offer .no'); if (lv === 1) await save.waitFor(); if (await save.isVisible()) await save.click();   // the site's own card, once
        await s.page.click('#lev');
    }
    assert.equal(await s.page.locator('.lv em').count(), 5, 'every level says Done'); await axe(s.page, 'five done'); await shot(s.page, `solo-${size.width}-done`);
    const r = await rec(s.uid), evs = await events(s.page);
    assert.deepEqual([r.step, r.stepsTotal, r.completed], [5, 5, true]);
    assert.deepEqual(Object.fromEntries(Object.entries(r.state.first).map(([k, v]) => [k, v[0]])), Object.fromEntries(Object.keys(ROW.items).map((k) => [k, 1])));
    assert.deepEqual(evs.filter((e) => e.ev === 'sim_check').map((e) => [e.meta.item, e.meta.match, e.meta.firstTry]), Object.keys(ROW.items).map((k) => [k, 1, true]));
    for (const e of evs.filter((x) => /^l3-(cost|new)$/.test((x.meta || {}).item))) { assert.equal(e.ev, 'sim_predict'); assert.equal('match' in e.meta, false, 'level 3 is never right or wrong'); }
    assert.equal(evs.filter((e) => /^l3-(cost|new)$/.test((e.meta || {}).item)).length, 2); assert.equal(evs.filter((e) => e.ev === 'complete').length, 1);
    assert.equal(await s.page.locator('[data-present]:visible, [data-teach-live]').count(), 0, 'a student has no teacher buttons');
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('their levels follow them; halfway saves no place; a replay is practice', { skip, timeout: 200000 }, async () => {
    const CODE = `TTP${RUN}`; await room(CODE); await D(`classrooms/${CODE}`).set(ASSIGNED, { merge: true });
    const s = await member(CODE, LAPTOP), p = s.page;
    await open(p, base); await play(p, 1, { pick: worst(1) }); await until(async () => (await rec(s.uid))?.completed === true, 'one level finishes it');
    let r = await rec(s.uid); assert.deepEqual([r.step, r.state.done, r.state.first['l2-new'][0]], [1, { 2: 'Done' }, 0]); const when = r.state.first['l2-new'][1];
    // Another device has none of this browser's storage but the account: the levels come from the record.
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (!/firebase|ag_role|walk/.test(k)) localStorage.removeItem(k); sessionStorage.clear(); });
    await open(p, base); await p.waitForSelector('.lv [data-i="1"] em'); assert.equal(await p.locator('.lv em').count(), 1);
    await play(p, 1, { pick: best(1) }); await p.waitForTimeout(800); r = await rec(s.uid); assert.deepEqual(r.state.first['l2-new'], [0, when], 'the first try stands');
    assert.deepEqual((await events(p)).filter((e) => e.ev === 'sim_check').map((e) => [e.meta.item, e.meta.match, e.meta.firstTry]), [['l2-new', 1, false]]);
    await p.click('#lev'); await play(p, 0, { until: 'back', pick: best(0) }); await until(async () => (await rec(s.uid)).state.first['l1-know'], 'an answer is kept'); await open(p, base); await p.waitForSelector('.lv em');
    assert.deepEqual((await rec(s.uid)).state.done, { 2: 'Done' }, 'half a level is not a level'); assert.ok(await p.isVisible('#home'), 'and it starts over from the levels');
    // Home: under their teacher's name, where the assigned lesson is.
    await home(p); await until(() => p.evaluate((id) => !!document.querySelector(`[data-id="${id}"]`), ID), 'the assigned lesson is on Home'); await shot(p, 'student-home');
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('a teacher assigns it, links to one level, and sees each level and skill', { skip, timeout: 200000 }, async () => {
    const CODE = `TTT${RUN}`, T = await teacher('uat-test-talk', [CODE], LAPTOP, { assignedSims: [] }), t = T.page;
    await t.goto(`${base}/#home`); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready && window.agShowcase && window.agShowcase.teacherHooks, null, { timeout: 30000 });
    await t.evaluate((id) => window.agShowcase.teacherHooks().openDetail(id), ID); await t.waitForSelector('#sc-detail'); await axe(t, 'the lesson page'); await shot(t, 'teacher-lesson');
    assert.match(await t.textContent('#sc-detail'), /Link to one level/); for (const [i, L] of LEVELS.entries()) assert.ok((await t.textContent('#sc-detail')).includes(L.title), `level ${i + 1}`);
    await t.goto('about:blank'); await t.goto(`${base}/#class`); await t.waitForSelector('#btn-assign-several', { state: 'visible', timeout: 30000 }); await t.waitForTimeout(1500);
    await t.click('#btn-assign-several'); await t.waitForSelector(`#pane-assign [data-item="${ID}"]`, { state: 'visible' }); await t.click(`#pane-assign [data-item="${ID}"]`); await t.click('#btn-save-assign');
    await until(async () => ((await D(`classrooms/${CODE}`).get()).data().assignedSims || []).includes(ID), 'it is assigned');
    const [a, b] = await Promise.all([member(CODE, LAPTOP), member(CODE, LAPTOP)]);
    await a.page.goto(`${base}${PAGE}?level=${SLUGS[3]}`); await a.page.waitForSelector('#app .r'); assert.equal(await a.page.textContent('#setup'), LEVELS[3].setup);
    await play(a.page, 3, { from: 'link', pick: best(3) }); await open(b.page, base); await play(b.page, 0, { pick: worst(0) });
    await Promise.all([a, b].map((x) => until(async () => (await rec(x.uid))?.completed, 'saved'))); await a.page.waitForTimeout(2500);
    await t.goto('about:blank'); await t.goto(`${base}/#home`); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 }); await t.evaluate((id) => window.agTeacher.openReport(id), ID);
    await t.waitForSelector('[data-levels]'); const levels = await t.textContent('[data-levels]'), skills = await t.textContent('[data-level-skills]');
    assert.match(levels, /Done means they played the level to its end/); assert.equal((levels.match(/Done(?! means)/g) || []).length, 2); assert.doesNotMatch(levels, /Quick check|big job/);
    assert.match(skills, /Made a clear ask \(1 of 1 right\)/); assert.match(skills, /Asked before deciding what happened \(0 of 1 right\)/); assert.doesNotMatch(skills, /Speak Up/);
    await axe(t, 'the report'); await t.locator('[data-levels]').scrollIntoViewIfNeeded(); await shot(t, 'teacher-report');
    // Their own look: Present mode is theirs, and none of their levels or answers is saved. All that's kept is the site's own mark that they
    // finished it, as for every simulation that's out (/js/game-finish.js).
    await open(t, base); await t.waitForSelector('#tbar [data-present]:not([hidden])'); await play(t, 2); await t.waitForTimeout(1000); assert.deepEqual(Object.keys((await D(`users/${T.uid}/module_progress/${ID}`).get()).data() || {}).sort(), ['completed', 'finishedCount', 'lastFinishedAt', 'lastUpdated']);
    await t.click('#pres'); assert.equal(await t.isVisible('.ab-bar'), false); await axe(t, 'Present mode'); await shot(t, 'present'); await t.click('#pres'); assert.ok(await t.isVisible('.ab-bar'));
    assert.deepEqual([T, a, b].flatMap((x) => x.errors), []); await Promise.all([T, a, b].map((x) => x.ctx.close()));
});

for (const size of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) test(`out: a visitor finds it from Simulations and from search, and plays a level (${size.width}x${size.height})`, { skip, timeout: 200000 }, async () => {
    const v = await device(size), p = v.page, tile = `#sc-sims-grid [data-id="${ID}"]`;
    await p.goto(`${base}/simulations/`); await p.waitForSelector(tile); assert.equal(await p.locator('#sc-sims-grid [data-id]').count(), SHOWN);
    await p.locator(tile).first().click(); await p.locator(`#sc-detail a[href="${PAGE}"]`).first().click(); await p.waitForURL(`**${PAGE}`); await p.waitForSelector('.lv [data-i="1"]'); assert.equal(await p.locator('meta[name="robots"]').count(), 0);
    await home(p); await p.evaluate(() => { location.hash = '#simulations'; }); await p.locator(`[data-id="${ID}"]:visible`).first().waitFor(); await shot(p, `out-tile-${size.width}`);
    if (size.width > 420) await p.keyboard.press('/'); else await p.click('#sc-srch-btn');
    await p.waitForSelector('#sc-srch-pop:not([hidden])');
    await p.fill('#sc-srch-q', 'conflict'); await p.locator('#sc-srch-list', { hasText: 'Talking Through Conflict' }).waitFor(); await shot(p, `out-search-${size.width}`);
    await open(p, base); await play(p, 1, { pick: best(1) }); await p.waitForSelector('#ag-rating', { timeout: 20000 });
    assert.deepEqual(v.errors, []); await v.ctx.close();
});

test('out: any teacher has Teach it live, Assign and the lesson plan on its page', { skip, timeout: 200000 }, async () => {
    const T = await teacher('talk_other', [`TTH${RUN}`], LAPTOP, { assignedSims: ['the-dig'] }), t = T.page;
    await home(t); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready && window.agShowcase && window.agShowcase.teacherHooks, null, { timeout: 30000 });
    await t.evaluate((id) => window.agShowcase.teacherHooks().openDetail(id), ID); await t.waitForSelector('#sc-detail [data-guide-pdf$="talking-through-conflict-lesson-plan-v1.0.pdf"]');
    assert.match(await t.textContent('#sc-detail'), /Assign…/); await axe(t, 'the lesson page, for any teacher'); await shot(t, 'out-teacher-lesson');
    await open(t, base); await t.waitForSelector('[data-teach-live]:visible'); assert.deepEqual(T.errors, []); await T.ctx.close();
});
