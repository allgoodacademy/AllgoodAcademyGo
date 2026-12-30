// ESPAÑOL, LEVEL 1, UNIT 1 (AA-268), the real page in a browser against the LOCAL emulators.
//
//   npm run test:nivel-1-walk              (N1_ONLY=<part of a test's name> runs just those)
//
//   three sizes     all four weeks, stop by stop, to the stamp: 1366x650, 1000x560 and 390x844, with the practice days moved
//                   forward by a clock; axe on every kind of screen; leaving, reloading and a second device land in the
//                   same place; what was saved and sent never holds the student's letters or how they feel.
//   the rules       Seguir waits for the voice the first time only; one practice day per calendar day; a word card shows its
//                   picture first; keyboard only; 200% zoom; captions; motion.
//   a teacher       a UAT-TEST teacher finds it with ?live=preview, assigns it and reads the report.
//   hidden          a visitor, a student and another teacher find it nowhere.
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test as base_, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, db, shot, until, teacher, member, device, APP } from './helpers/live-walk.mjs';
import { clock, setDay, ready, at, play, thoughts, LETTERS } from './helpers/nivel-1-play.mjs';

const ID = 'espanol-n1-u1', URL_ = '/espanol/nivel-1/', ONLY = process.env.N1_ONLY || '';
const test = (name, o, f) => base_(name, { ...o, skip: skip || (ONLY && !new RegExp(ONLY).test(name) ? 'N1_ONLY' : false) }, f);
const ROW = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules.find((m) => m.id === ID);
const SIZES = { laptop: { width: 1366, height: 650 }, small: { width: 1000, height: 560 }, phone: { width: 390, height: 844 } };
before(async () => { if (!skip) await setUp(); });
after(tearDown);

const room = async (k) => { const code = `N1${k}${RUN}`; await D(`classrooms/${code}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() }); return code; };
const record = async (uid) => (await D(`users/${uid}/module_progress/${ID}`).get()).data();
const state = (r) => JSON.parse((r && r.state) || '{}');
const saved = async (uid, ok, what) => { await until(async () => ok(state(await record(uid)), (await record(uid)) || {}), what); return record(uid); };
/* The walk answers several questions a second, and every answer is a write: on the emulator (about 0.3 s each, one at a time)
   they queue up for a minute. Let the page's own queue empty before reading what was saved. */
const sent = (page) => page.evaluate(async () => { const f = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'); await f.waitForPendingWrites(window.AuthCore.db); });
const events = async (uid) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((d) => d.data());
const open = async (page) => { await page.goto(`${base}${URL_}`); await ready(page); };
const here = (page) => page.evaluate(() => { const c = document.querySelector('.sp.on'); return { stop: c && c.dataset.s, done: Object.keys(P.done).sort(), days: [P.days, P.days2, P.days3, P.days4].map((d) => d.length), tr: P.tr }; });
/* Start the path's own next stop, or today's practice, by pressing it. */
const press = async (page, sel) => { const id = await page.getAttribute(sel, 'data-go'); await page.click(sel); await page.waitForFunction((x) => AT === x, id); return id; };
const student = async (k, size) => { const s = await member(await room(k), size); await clock(s.ctx); await open(s.page); return s; };

for (const [name, size] of Object.entries(SIZES)) {
    test(`${name}: four weeks, stop by stop, to the stamp`, { timeout: 1500000 }, async () => {
        let s = await student(name[0].toUpperCase(), size), p = s.page; const all = [], wrong = [], first = s;
        const look = async (key) => { await axe(p, `${name}: ${key}`).catch((e) => { console.log(e.message); wrong.push(e.message); }); await shot(p, `${name}-${key.replace(/\W+/g, '-')}`); };
        await axe(p, `${name}: the welcome`); await shot(p, `${name}-welcome`);
        await p.locator('[data-start]').first().click(); await play(p, 'nom', { look });
        assert.equal((await here(p)).tr, 'jose');
        await axe(p, `${name}: the path`); await shot(p, `${name}-path`);
        const one = async (sel, o = {}) => { const id = await press(p, sel); const r = await play(p, id, { look, miss: { r2: 2, r3: 1, r4: 1, cp: name === 'laptop' ? 1 : 2, e1: 1, g1: 1 }[id] || 0, ...o }); all.push(id); if (id[0] === 'r' || id === 'cp') assert.ok(r.rows.some((x) => /Otra vez/.test(x)), `${id}: what was missed came back`); return { id, ...r }; };
        for (let day = 0; day < 8; day++) {
            await setDay(p, day); await p.evaluate(() => { go('path'); });
            for (let k = 0; k < 4 && await p.locator('.hoy').count(); k++) assert.match((await one('.hoy')).id, /^h/, 'Práctica de hoy opens a practice');
            const w = day + 1; if (w > 4) { if ((await here(p)).days.every((n) => n === 4)) break; continue; }
            for (let k = 0; k < 9; k++) {   // this week's stops, in order, as the path gives them
                const h = await here(p); if (!h.stop) break;
                const wk = await p.evaluate((x) => wkOf(x), h.stop); if (wk > w) break;
                if (h.stop === 'cp' && name === 'laptop') {   // leave the checkpoint in the middle: the graded try stands, and it goes on from the next question
                    await press(p, '.sp.on .go'); let n = 0; await play(p, 'cp', { miss: 1, stop: (x) => (x.missed || x.answered) && n++ === 3 });
                    const f = await p.evaluate(() => ({ ...P.first })); assert.ok(Object.keys(f).length >= 1);
                    await p.click('#back'); await sent(p); await saved(s.uid, (x) => Object.keys(x.first || {}).length === Object.keys(f).length, 'the graded tries are saved'); await open(p);
                    assert.deepEqual(await p.evaluate(() => ({ ...P.first })), f, 'and come back');
                }
                await one('.sp.on .go');
            }
            const was = await here(p); assert.equal(was.days[day], 1, `week ${w}: one practice day`);
            // One day per calendar day: the same day again says to come back tomorrow, and nothing is added.
            await p.evaluate((x) => { go(`h${x}`); }, w); await p.waitForSelector('#m [data-ok="0"]'); assert.match(await p.innerText('#m'), /Vuelve mañana/); await p.click('#m [data-ok="0"]');
            assert.deepEqual((await here(p)).days, was.days);
            // Leave and come back: the same place. On the laptop the second time is another device, with a save code.
            await sent(p); await saved(s.uid, (x) => was.done.every((k) => (x.done || {})[k]) && [x.days, x.days2, x.days3, x.days4].every((d, i) => (d || []).length === was.days[i]), `week ${w} is saved`);
            if (name === 'laptop' && day === 1) {
                await p.goto(`${base}/`); await p.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 });
                await p.evaluate(() => window.agDash.openSave('save')); await p.locator('[data-a="u13"]').click(); await p.fill('#save-name', 'Uat-Test'); await p.locator('[data-a="mkcode"]').click();
                await p.locator('#big-code').waitFor({ timeout: 30000 }); const code = (await p.locator('#big-code').innerText()).trim();
                const two = await member(await room('D'), size), q = two.page; await clock(two.ctx); await q.goto(`${base}/`); await q.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 });
                await q.evaluate(() => window.agDash.openSave('have')); await q.fill('#have-code', code); await q.locator('[data-a="open"]').click();
                await q.waitForFunction((id) => window.agDash && window.agDash.saveState === 'code' && window.AuthCore.auth.currentUser.uid === id, s.uid, { timeout: 30000 });
                p = q; s = { ...two, uid: s.uid }; await setDay(p, day);
            }
            await open(p); assert.deepEqual(await here(p), was, 'back in the same place');
        }
        assert.deepEqual(wrong, [], 'axe, on every kind of screen');
        assert.equal(new Set(all).size, 25, 'every stop was played');
        const h = await here(p); assert.equal(h.done.length, 25); assert.deepEqual(h.days, [4, 4, 4, 4]);
        assert.ok(await p.locator('.end.got').count(), 'the stamp'); await p.locator('.end').scrollIntoViewIfNeeded(); await axe(p, `${name}: the stamp`); await shot(p, `${name}-stamp`);
        await thoughts(p, { uid: s.uid, unit: ID, stops: h.done, until, row: async (id) => (await D(`course_feedback/${id}`).get()).data(), look: async () => { await axe(p, `${name}: the stars`); await shot(p, `${name}-stars`); } });
        await p.evaluate(() => { go('pas'); }); await axe(p, `${name}: the passport`); await shot(p, `${name}-passport`);
        await p.evaluate(() => { go('pal'); }); await axe(p, `${name}: my words`); await shot(p, `${name}-words`);
        await sent(p); const r = await saved(s.uid, (x, y) => Object.keys(x.done || {}).length === 25 && y.finished === true, 'finished is saved');
        assert.equal(r.rated, true); assert.deepEqual(state(r).ask, Object.fromEntries([...h.done.filter((x) => x !== 'cp'), 'unit'].map((x) => [x, 1])), 'the place keeps which were asked, and no answer');
        assert.equal(r.step, 25); assert.equal(Object.keys(state(r).first).length, 10);
        assert.equal(Object.values(state(r).first).filter((v) => v[0]).length, 8, 'the two missed first tries stand');
        // What was sent and saved: ids only, never the letters of a name or a feeling.
        await until(async () => (await events(s.uid)).some((e) => e.event === 'module_complete'), 'the finish is sent');
        const ev = (await events(s.uid)).filter((e) => e.module === ID), checks = ev.filter((e) => e.event === 'curso_check' && e.meta.firstTry);
        assert.equal(checks.length, 10); assert.equal(new Set(checks.map((e) => e.meta.item)).size, 10);
        for (const e of ev.filter((x) => /^curso_/.test(x.event))) assert.ok(Object.keys(e.meta).every((k) => ['item', 'choice', 'match', 'firstTry', 'level', 'category'].includes(k)), JSON.stringify(e.meta));
        assert.deepEqual([...new Set(ev.filter((e) => e.event === 'curso_turn').map((e) => Object.keys(e.meta).join()))], ['item']);
        assert.deepEqual(ev.filter((e) => e.event === 'curso_turn' && /estoy|spell/.test(e.meta.item)).map((e) => e.meta.item).sort(), ['estoy', 'spell']);
        const whole = JSON.stringify([r.state, ev.map((e) => [e.event, e.meta])]); assert.doesNotMatch(whole, new RegExp(LETTERS.join('')), 'no letters'); assert.doesNotMatch(whole, new RegExp(LETTERS.join('"?,"?')));
        assert.deepEqual([...first.errors, ...s.errors], []); assert.deepEqual([...first.warnings(), ...s.warnings()].filter((x) => /no clip/.test(x)), [], 'every line has its clip');
        await first.ctx.close(); if (s.ctx !== first.ctx) await s.ctx.close();
    });
}

test('the rules: Seguir waits for the voice once, a word card, keyboard only, 200% zoom', { timeout: 300000 }, async () => {
    const s = await student('R', LAPTOP), p = s.page, nxt = () => p.evaluate(() => document.querySelector('#nxt').disabled);
    await p.evaluate(() => { st.fast = false; P.tr = 'jose'; P.hi = 1; P.auto = false; useT(); }); await p.mouse.click(700, 500);
    await p.evaluate(() => { go('e1'); }); await p.waitForTimeout(400); assert.equal(await nxt(), true, 'the first time, it waits');
    await until(async () => !(await nxt()), 'and opens when the voice is done');
    await p.evaluate(() => { P.done.e1 = 1; go('e1'); }); await p.waitForTimeout(400); assert.equal(await nxt(), false, 'a replay never waits');
    await p.evaluate(() => { delete P.done.e1; st.snd = false; go('e1'); }); await p.waitForTimeout(400); assert.equal(await nxt(), false, 'nor does a muted course'); await p.evaluate(() => { st.snd = true; });
    await s.ctx.route('**/nivel-1-hola/*.mp3*', (r) => r.fulfill({ status: 404, body: '' })); await p.evaluate(() => { MAN = Object.fromEntries(Object.entries(MAN).map(([k, v]) => [k, `${v}?x`])); go('e1'); }); await p.waitForTimeout(600); assert.equal(await nxt(), false, 'nor one whose clip fails'); await s.ctx.unroute('**/nivel-1-hola/*.mp3*');
    // A word card: the picture first, the English on a second tap. By keyboard, and focus comes back.
    await p.evaluate(() => { P.done.e1 = 1; go('e1'); }); while (!(await p.locator('.sy .g').count())) { await p.click('#nxt'); await p.waitForTimeout(60); }
    await p.locator('.sy .g').first().focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.gc'); assert.ok(await p.locator('.gc svg, .gc img').count()); assert.equal(await p.locator('.gc .en').isVisible(), false);
    await axe(p, 'a word card'); await p.locator('.gc [data-e]').press('Enter'); assert.equal(await p.locator('.gc .en').isVisible(), true);
    await p.keyboard.press('Escape'); assert.equal(await p.locator('.gc').count(), 0);
    // Keyboard only: a whole game, by Tab and Enter.
    await p.evaluate(() => { st.fast = true; go('path'); go('g1'); });
    for (let i = 0; i < 400 && await at(p) !== 'path'; i++) {
        const sel = await p.evaluate(() => { const v = (e) => e && !e.disabled && e.getClientRects().length, n = document.querySelector('#nxt'), t = v(n) ? n : [...document.querySelectorAll('#m [data-k="0"], #m [data-ok], #m .opi:not(.did) button')].find(v); document.querySelectorAll('[data-walk]').forEach((x) => x.removeAttribute('data-walk')); if (t) t.setAttribute('data-walk', ''); return !!t; });
        if (!sel) { await p.waitForTimeout(60); continue; }
        for (let k = 0; k < 60 && !(await p.evaluate(() => document.activeElement.hasAttribute('data-walk'))); k++) await p.keyboard.press('Tab');
        assert.ok(await p.evaluate(() => document.activeElement.hasAttribute('data-walk') && document.activeElement.matches(':focus-visible')), 'Tab reaches it, and it shows'); await p.keyboard.press('Enter'); await p.waitForTimeout(40);
    }
    assert.equal(await at(p), 'path', `the game ends by keyboard, not on: ${await p.innerText('body').then((x) => x.slice(-700))}`);
    // The film: captions on at the start, and a pause that holds.
    await p.evaluate(() => { go('v1'); }); assert.equal(await p.getAttribute('.vcc', 'aria-pressed'), 'true'); await p.click('.vbig'); await until(async () => (await p.innerText('.vcap')).trim().length > 3, 'the film has captions');
    await p.click('.vp'); const t = await p.evaluate(() => AU.currentTime); await p.waitForTimeout(500); assert.ok(Math.abs(await p.evaluate(() => AU.currentTime) - t) < 0.2, 'pause pauses');
    // 200% zoom of a 1366x768 screen.
    await p.setViewportSize({ width: 683, height: 384 });
    for (const id of ['path', 'e1', 'g1', 'r2', 'v1', 'cp', 'm1', 'pas', 'pal']) { await p.evaluate((x) => { go('path'); go(x); }, id); await p.waitForTimeout(250); await axe(p, `200%: ${id}`); }
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('a UAT-TEST teacher finds it with ?live=preview, assigns it, and reads the report', { timeout: 400000 }, async () => {
    const CODE = `N1T${RUN}`, T = await teacher('uat-test-n1', [CODE], LAPTOP, { assignedSims: [] }), t = T.page, cls = async () => (await D(`classrooms/${CODE}`).get()).data();
    const live = () => t.waitForFunction(() => window.agTeacher && window.agTeacher.ready && window.agShowcase, null, { timeout: 30000 });
    await t.goto(`${base}/?live=preview#home`); await t.reload(); await live(); await t.waitForTimeout(800);
    await t.evaluate((id) => window.agShowcase.teacherHooks().openDetail(id), ID); await t.locator(`[data-t="assign"][data-tid="${ID}"]`).first().waitFor(); assert.equal(await t.locator('dialog a[href*="nivel-1"][href*="resent"]').count(), 0, 'a course is not presented'); await axe(t, 'the course\'s page'); await shot(t, 'teacher-detail');
    await t.locator(`[data-t="assign"][data-tid="${ID}"]`).first().click(); await t.waitForSelector('[data-asdone]'); await axe(t, 'the Assign sheet'); await shot(t, 'teacher-assign'); await t.click('[data-asdone]');
    await until(async () => { const c = await cls(); return [...(c.assignedSims || []), ...(c.assignedModules || []), ...(c.assignedStories || [])].includes(ID); }, 'it is assigned');
    // The course's tile, first on the Español tab, opens on it, says so, and opens the same page (AA-268 L1U1-B).
    await t.locator('#sc-assign button', { hasText: /^Done$/ }).click(); await t.waitForSelector('#sc-assign[open]', { state: 'detached' });
    await t.evaluate(() => { const d = document.querySelector('#sc-detail'); if (d.open) d.close(); location.hash = '#espanol'; }); const card = t.locator('#sc-es-cursos .sc-curso', { hasText: '¡Hola!' }); await card.waitFor(); await until(async () => /✓ Assigned/.test(await card.innerText()), 'the card says it is assigned'); assert.equal(await card.locator('[aria-pressed="true"]').getAttribute('data-stop'), '1');
    await axe(t, 'the Español tab'); await shot(t, 'teacher-tab'); await card.locator('.sc-ct-p.on [data-open]').click(); await t.waitForSelector('#sc-detail[open] .sc-c-std'); assert.equal(await t.locator('.sc-c-std li').count(), 4); await axe(t, 'the pop-up, assigned'); await shot(t, 'teacher-popup');
    const s = await member(CODE, LAPTOP), p = s.page; await clock(s.ctx);
    const items = await p.evaluate(async ([c, u]) => (await (await import('/js/classroom-join.js')).loadAssignedItems(c, u)).items.map((i) => [i.id, i.url]), [CODE, s.uid]);
    assert.deepEqual(items, [[ID, URL_]]);
    await open(p); await p.locator('[data-start]').first().click(); await play(p, 'nom');
    const piece = async (id) => { await p.evaluate((x) => { go(x); }, id); await play(p, id, { miss: id === 'cp' ? 1 : 0 }); };
    await piece('g1'); await piece('h1'); await sent(p);
    // Partway through: their tile on the real dashboard has their real count and the week they're in.
    const home = await s.ctx.newPage(); await home.goto(`${base}/#espanol`); await home.waitForSelector('.sc-curso'); await until(async () => /[12] of 25 done · Week 1/.test(await home.innerText('.sc-ct-p.on')), 'the tile has the count and the week'); await shot(home, 'student-tile'); await home.close();
    await piece('cp');
    await sent(p); await saved(s.uid, (x) => (x.done || {}).cp && (x.days || []).length === 1, 'the student is saved'); await p.waitForTimeout(1200);
    const say = () => t.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' ')), has = (re) => until(async () => re.test(await say()), `the report says ${re}`);
    await t.reload(); await live(); await t.evaluate((id) => window.agTeacher.openReport(id), ID);
    await has(/checkpoint/i); await has(/practice day/i); await has(/0 of 1 got it on the first try/);
    await axe(t, 'the report'); await shot(t, 'report'); if (process.env.LIVE_SHOTS) await t.screenshot({ path: `${process.env.LIVE_SHOTS}/report-full.png`, fullPage: true });
    assert.doesNotMatch(await say(), /undefined|NaN|\[object|Puerta/);
    await t.setViewportSize({ width: 390, height: 780 }); await axe(t, 'the report on a phone'); await shot(t, 'report-phone');
    assert.deepEqual([...T.errors, ...s.errors], []); await T.ctx.close(); await s.ctx.close();
});

test('hidden: no page names it to a visitor, a student or another teacher', { timeout: 200000 }, async () => {
    if (!ROW.hidden) return;
    const CODE = await room('H'), [v, s, T, U] = [await device(LAPTOP), await member(CODE, LAPTOP), await teacher('n1_other', [`N1O${RUN}`], LAPTOP), await teacher('uat-test-n1h', [`N1U${RUN}`], LAPTOP)];
    const names = (p) => p.evaluate(() => /espanol-n1-u1|espanol\/nivel-1|Español, Level 1/.test(document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '')));
    for (const u of ['/espanol/', '/jsh/', '/simulations/', '/for-teachers/', '/for-teachers/standards/', '/educational-games/', '/help/', '/how-i-build/', '/about/']) { await v.page.goto(`${base}${u}`); await v.page.waitForTimeout(900); assert.equal(await names(v.page), false, `a visitor on ${u}`); }
    for (const x of [v, s, T, U]) for (const q of ['', '?live=preview']) {
        await x.page.goto(`${base}/${q}#home`); await x.page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 }); await x.page.waitForTimeout(1500);
        for (const h of ['#espanol', '#simulations', '#labs', '#home']) { await x.page.evaluate((k) => { location.hash = k; }, h); await x.page.waitForTimeout(250); if (x !== U || !q) assert.equal(await names(x.page), false, `${[v, s, T, U].indexOf(x)} ${h} ${q}`); }
    }
    assert.equal(await names(U.page), true, 'a UAT-TEST teacher sees it with ?live=preview');
    await v.page.goto(`${base}${URL_}`); assert.equal(await v.page.getAttribute('meta[name="robots"]', 'content'), 'noindex');
    assert.deepEqual([v, s, T, U].flatMap((x) => x.errors), []); await Promise.all([v, s, T, U].map((x) => x.ctx.close()));
});
