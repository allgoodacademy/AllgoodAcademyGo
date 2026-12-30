// ESPAÑOL, LEVEL 1, UNIT 2 (AA-268), the real page in a browser against the LOCAL emulators. Unit 1's is nivel-1-walk.test.mjs.
//
//   npm run test:nivel-1-u2-walk           (N1_ONLY=<part of a test's name> runs just those)
//
//   three sizes     all four weeks, stop by stop, to the stamp: 1366x650, 1000x560 and 390x844, with the practice days moved
//                   forward by a clock; axe on every kind of screen; leaving and coming back lands in the same place; what was
//                   saved and sent never holds the birthday they picked.
//   the rules       Seguir waits for the voice the first time only; the birthday leaves no trace; a skipped film is not
//                   watched; keyboard only; 200% zoom; and Unit 1 and Unit 2 are one course.
//   a teacher       a UAT-TEST teacher finds it with ?live=preview, opens Say it in Spanish, assigns it and reads the report.
//   hidden          a visitor, a student and another teacher find it nowhere.
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test as base_, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, db, shot, until, teacher, member, device, APP } from './helpers/live-walk.mjs';
import { clock, setDay, ready, at, thoughts } from './helpers/nivel-1-play.mjs';
import { play } from './helpers/nivel-1-u2-play.mjs';

const ID = 'espanol-n1-u2', URL_ = '/espanol/nivel-1/unidad-2/', ONLY = process.env.N1_ONLY || '';
const test = (name, o, f) => base_(name, { ...o, skip: skip || (ONLY && !new RegExp(ONLY).test(name) ? 'N1_ONLY' : false) }, f);
const ROW = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules.find((m) => m.id === ID);
const SIZES = { laptop: { width: 1366, height: 650 }, small: { width: 1000, height: 560 }, phone: { width: 390, height: 844 } };
before(async () => { if (!skip) await setUp(); });
after(tearDown);

const room = async (k) => { const code = `N2${k}${RUN}`; await D(`classrooms/${code}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() }); return code; };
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
        const s = await student(name[0].toUpperCase(), size), p = s.page, all = [], wrong = [];
        const look = async (key) => { await axe(p, `${name}: ${key}`).catch((e) => { console.log(e.message); wrong.push(e.message); }); await shot(p, `${name}-${key.replace(/\W+/g, '-')}`); };
        await axe(p, `${name}: pick a traveler`); await play(p, 'nom', { look });
        assert.equal((await here(p)).tr, 'jose');
        await axe(p, `${name}: the path`); await shot(p, `${name}-path`);
        const one = async (sel, o = {}) => { const id = await press(p, sel); const r = await play(p, id, { look, miss: { r2: 1, r3: 1, r4: 1, cp: name === 'laptop' ? 1 : 2, e1: 1 }[id] || 0, ...o }); all.push(id); if (id[0] === 'r' || id === 'cp') assert.ok(r.rows.some((x) => /Otra vez/.test(x)), `${id}: what was missed came back`); return { id, ...r }; };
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
            await open(p); assert.deepEqual(await here(p), was, 'back in the same place');
        }
        assert.deepEqual(wrong, [], 'axe, on every kind of screen');
        assert.equal(new Set(all).size, 31, 'every stop was played');
        const h = await here(p); assert.equal(h.done.length, 31); assert.deepEqual(h.days, [4, 4, 4, 4]);
        assert.ok(await p.locator('.end.got').count(), 'the stamp'); await p.locator('.end').scrollIntoViewIfNeeded(); await axe(p, `${name}: the stamp`); await shot(p, `${name}-stamp`);
        await thoughts(p, { uid: s.uid, unit: ID, stops: h.done, until, row: async (id) => (await D(`course_feedback/${id}`).get()).data(), look: async () => { await axe(p, `${name}: the stars`); await shot(p, `${name}-stars`); } });
        await p.evaluate(() => { go('pas'); }); await axe(p, `${name}: the passport`); await shot(p, `${name}-passport`);
        await p.evaluate(() => { go('pal'); }); await axe(p, `${name}: my words`); await shot(p, `${name}-words`);
        await sent(p); const r = await saved(s.uid, (x, y) => Object.keys(x.done || {}).length === 31 && y.finished === true, 'finished is saved');
        assert.equal(r.rated, true); assert.deepEqual(state(r).ask, Object.fromEntries([...h.done.filter((x) => x !== 'cp'), 'unit'].map((x) => [x, 1])), 'the place keeps which were asked, and no answer');
        assert.equal(r.step, 31); assert.equal(Object.keys(state(r).first).length, 10);
        assert.equal(Object.values(state(r).first).filter((v) => v[0]).length, 8, 'the two missed first tries stand');
        // What was sent and saved: ids only, never the letters of a name or a feeling.
        await until(async () => (await events(s.uid)).some((e) => e.event === 'module_complete'), 'the finish is sent');
        const ev = (await events(s.uid)).filter((e) => e.module === ID), checks = ev.filter((e) => e.event === 'curso_check' && e.meta.firstTry);
        assert.equal(checks.length, 10); assert.equal(new Set(checks.map((e) => e.meta.item)).size, 10);
        for (const e of ev.filter((x) => /^curso_/.test(x.event))) assert.ok(Object.keys(e.meta).every((k) => ['item', 'choice', 'match', 'firstTry', 'level', 'category', 'from', 'to', 'count', 'total'].includes(k)), JSON.stringify(e.meta));
        assert.deepEqual([...new Set(ev.filter((e) => e.event === 'curso_turn').map((e) => Object.keys(e.meta).join()))], ['item']);
        // The birthday turn (the walk picked May 23): only that it was done. No saved field can hold a date but the practice days.
        assert.deepEqual(ev.filter((e) => e.event === 'curso_turn' && e.meta.item === 'cumple').map((e) => e.meta), [{ item: 'cumple' }]);
        assert.deepEqual(Object.keys(state(r)).filter((k) => !['done', 'cans', 'par', 'days', 'w', 'days2', 'w2', 'days3', 'w3', 'days4', 'w4', 'cp', 'first', 'num', 'vid', 'tr', 'hi', 'auto', 'ask'].includes(k)), []);
        assert.deepEqual(s.errors, []); assert.deepEqual(s.warnings().filter((x) => /no clip/.test(x)), [], 'every line has its clip');
        await s.ctx.close();
    });
}

test('the rules: Seguir waits for the voice once, a word card, keyboard only, 200% zoom', { timeout: 300000 }, async () => {
    const s = await student('R', LAPTOP), p = s.page, nxt = () => p.evaluate(() => document.querySelector('#nxt').disabled);
    const e1 = async (f) => { await p.evaluate(f); await p.click('#m .inf [data-ok]'); };   // a story opens on its own title first
    await p.evaluate(() => { st.fast = false; P.tr = 'jose'; P.hi = 1; P.auto = false; useT(); }); await p.mouse.click(700, 500);
    await e1(() => { go('e1'); }); await p.waitForTimeout(400); assert.equal(await nxt(), true, 'the first time, it waits');
    await until(async () => !(await nxt()), 'and opens when the voice is done');
    await e1(() => { P.done.e1 = 1; go('e1'); }); await p.waitForTimeout(400); assert.equal(await nxt(), false, 'a replay never waits');
    await e1(() => { delete P.done.e1; st.snd = false; go('e1'); }); await p.waitForTimeout(400); assert.equal(await nxt(), false, 'nor does a muted course'); await p.evaluate(() => { st.snd = true; });
    await s.ctx.route('**/nivel-1-numeros/*.mp3*', (r) => r.fulfill({ status: 404, body: '' })); await e1(() => { MAN = Object.fromEntries(Object.entries(MAN).map(([k, v]) => [k, `${v}?x`])); go('e1'); }); await p.waitForTimeout(600); assert.equal(await nxt(), false, 'nor one whose clip fails'); await s.ctx.unroute('**/nivel-1-numeros/*.mp3*');
    // A word card: the picture first, the English on a second tap. By keyboard, and focus comes back.
    await e1(() => { P.done.e1 = 1; go('e1'); }); while (!(await p.locator('.sy .g').count())) { await p.click('#nxt'); await p.waitForTimeout(60); }
    await p.locator('.sy .g').first().focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.gc'); assert.ok(await p.locator('.gc svg, .gc img').count()); assert.equal(await p.locator('.gc .en').isVisible(), false);
    await axe(p, 'a word card'); await p.locator('.gc [data-e]').press('Enter'); assert.equal(await p.locator('.gc .en').isVisible(), true);
    await p.keyboard.press('Escape'); assert.equal(await p.locator('.gc').count(), 0);
    // Keyboard only: a whole story, by Tab and Enter.
    await p.evaluate(() => { st.fast = true; go('path'); go('e1'); });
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
    for (const id of ['path', 'e1', 'g1', 'g3', 'r2', 'v1', 'p1', 'cu', 'cp', 'pas', 'pal']) { await p.evaluate((x) => { go('path'); go(x); }, id); await p.waitForTimeout(250); await axe(p, `200%: ${id}`); }
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('the rules: the birthday leaves no trace, and a skipped film is not watched', { timeout: 300000 }, async () => {
    const s = await student('B', LAPTOP), p = s.page, asked = [], heard = []; await play(p, 'nom');
    p.on('request', (q) => { if (/\.mp3/.test(q.url())) asked.push(q.url().slice(-12)); else if (/google|telemetry|events|collect/.test(q.url())) heard.push(q.postData() || ''); }); p.on('console', (m) => heard.push(m.text()));
    const twice = [];
    for (const [d, m] of [[23, 7], [2, 11]]) {
        await p.evaluate(() => { go('path'); go('e3'); }); asked.length = 0; const was = await p.evaluate(() => JSON.stringify(P));
        for (let i = 0; i < 200 && !(await p.locator('.mif').count()); i++) await p.evaluate(() => { const n = document.querySelector('#nxt'), v = (e) => e && !e.disabled && e.getClientRects().length, t = v(n) ? n : [...document.querySelectorAll('#m [data-k="0"], #m [data-ok]')].find(v); if (t) t.click(); }).then(() => p.waitForTimeout(40));
        await p.waitForSelector('.mif'); asked.length = 0; await p.waitForTimeout(1500); const before_ = asked.length;
        await p.click(`[data-d="${d}"]`); await p.click(`[data-m="${m}"]`); await p.waitForSelector('.mfs [data-ok]'); await p.waitForTimeout(400);
        assert.equal(asked.length, before_, 'picking a day and a month asks for nothing'); twice.push(asked.join()); await axe(p, 'the birthday'); await shot(p, 'birthday');
        await p.click('.mfs [data-ok]'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => [...document.querySelectorAll('#m [data-st],#m [data-oye]')].some((e) => /dia:|mes:/.test(e.outerHTML))), false);
        const now = await p.evaluate(() => JSON.stringify(P)); assert.ok(!/julio|noviembre|cumple/.test(now.replace(was, '')), now);
    }
    assert.doesNotMatch(heard.join(' '), /veintitrés de julio|dos de noviembre|dia:23|mes:7|dia:2\b|mes:11/);
    // A film dragged to its end: skipping never counts as watching.
    await p.evaluate(() => { delete P.done.v1; go('path'); go('v1'); }); await p.click('.vbig'); await p.waitForTimeout(400);
    const bar = p.locator('.vid [role="slider"], .vid input[type="range"], .vsk').first(); await bar.waitFor(); await bar.focus(); for (let i = 0; i < 80; i++) await p.keyboard.press('End');
    await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => !!P.done.v1), false, 'a skipped film is not a watched one');
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('the rules: two units are one course', { timeout: 200000 }, async () => {
    const s = await student('C', LAPTOP), p = s.page; await play(p, 'nom');
    // Unit 2's list goes back to Unit 1, and the units after it say so.
    await p.locator('.rail [data-u="4"]').click({ force: true }); await until(async () => /Unit 5 is not open yet/.test(await p.innerText('body')), 'Unit 5 is not open yet');
    await p.locator('.rail [data-u="0"]').click(); await p.waitForURL('**/espanol/nivel-1/');
    // Unit 1's own list opens Unit 2 only while it is open. The tag is what the switch writes.
    await p.addInitScript((u) => { if (location.pathname !== '/espanol/nivel-1/') return; const o = new MutationObserver(() => { if (!document.head) return; o.disconnect(); if (!document.querySelector('meta[name="next-unit"]')) { const m = document.createElement('meta'); m.name = 'next-unit'; m.content = u; document.head.append(m); } }); o.observe(document, { childList: true, subtree: true }); }, URL_);
    await p.goto(`${base}/espanol/nivel-1/`); await ready(p); await p.evaluate(() => { P.tr = 'katy'; P.hi = 1; P.done.cp = 1; useT(); SITE.save(true); go('path'); });
    await p.waitForSelector('.end a.b'); await axe(p, 'Unit 1, with Unit 2 open'); await p.locator('.end').scrollIntoViewIfNeeded(); await shot(p, 'unit1-end'); assert.equal(await p.getAttribute('.end a.b', 'href'), URL_);
    await until(async () => { const r = (await D(`users/${s.uid}/module_progress/espanol-n1-u1`).get()).data(); return r && JSON.parse(r.state).tr === 'katy'; }, 'Unit 1 is saved');
    await p.locator('.rail [data-u="1"]').click(); await p.waitForURL(`**${URL_}`); await ready(p);
    assert.equal(await p.evaluate(() => P.tr), 'jose', 'a traveler already picked here stands'); await p.evaluate(() => { go('pas'); }); await axe(p, 'the passport, with Unit 1\'s stamp'); await shot(p, 'passport-both');
    // Someone new to Unit 2 keeps the traveler they picked in Unit 1.
    const two = await student('E', LAPTOP), q = two.page; await D(`users/${two.uid}/module_progress/espanol-n1-u1`).set({ v: '1', step: 25, stepsTotal: 25, state: JSON.stringify({ tr: 'katy', done: { cp: 1 } }) });
    await open(q); assert.equal(await at(q), 'path'); assert.equal(await q.evaluate(() => P.tr), 'katy');
    assert.deepEqual([...s.errors, ...two.errors], []); await s.ctx.close(); await two.ctx.close();
});

test('a UAT-TEST teacher finds it with ?live=preview, assigns it, and reads the report', { timeout: 400000 }, async () => {
    const CODE = `N2T${RUN}`, T = await teacher('uat-test-n2', [CODE], LAPTOP, { assignedSims: [] }), t = T.page, cls = async () => (await D(`classrooms/${CODE}`).get()).data();
    const live = () => t.waitForFunction(() => window.agTeacher && window.agTeacher.ready && window.agShowcase, null, { timeout: 30000 });
    await t.goto(`${base}/?live=preview#home`); await t.reload(); await live(); await t.waitForTimeout(800);
    await t.evaluate((id) => window.agShowcase.teacherHooks().openDetail(id), ID); await t.locator(`[data-t="assign"][data-tid="${ID}"]`).first().waitFor(); assert.equal(await t.locator('dialog a[href*="nivel-1"][href*="resent"]').count(), 0, 'a course is not presented'); await axe(t, 'the course\'s page'); await shot(t, 'teacher-detail');
    await t.locator(`[data-t="assign"][data-tid="${ID}"]`).first().click(); await t.waitForSelector('[data-asdone]'); await axe(t, 'the Assign sheet'); await shot(t, 'teacher-assign'); await t.click('[data-asdone]');
    await until(async () => { const c = await cls(); return [...(c.assignedSims || []), ...(c.assignedModules || []), ...(c.assignedStories || [])].includes(ID); }, 'it is assigned');
    // The course's tile, first on the Español tab, opens on it, says so, and opens the same page (AA-268 L1U1-B).
    await t.locator('#sc-assign button', { hasText: /^Done$/ }).click(); await t.waitForSelector('#sc-assign[open]', { state: 'detached' });
    await t.evaluate(() => { const d = document.querySelector('#sc-detail'); if (d.open) d.close(); location.hash = '#espanol'; }); const card = t.locator('#sc-es-cursos .sc-curso', { hasText: 'Números y fechas' }); await card.waitFor(); await until(async () => /✓ Assigned/.test(await card.innerText()), 'the card says it is assigned'); assert.equal(await card.locator('[aria-pressed="true"]').getAttribute('data-stop'), '2');
    await axe(t, 'the Español tab'); await shot(t, 'teacher-tab'); await card.locator('.sc-ct-p.on [data-open]').click(); await t.waitForSelector('#sc-detail[open] .sc-c-std'); assert.equal(await t.locator('.sc-c-std li').count(), 6); assert.equal(await t.locator('#sc-detail a[href$=".pdf"]').count(), 0); assert.doesNotMatch(await t.innerText('#sc-detail'), /Print|workbook/i, 'no Print row'); await axe(t, 'the pop-up, assigned'); await shot(t, 'teacher-popup');
    // "Say it in Spanish", over the pop-up: opens, plays a phrase, closes, and the pop-up is still there.
    await t.locator('#sc-detail [data-phrases]').click(); await t.waitForSelector('#cls[open]'); await axe(t, 'Say it in Spanish'); await shot(t, 'teacher-phrases');
    const clip = t.waitForRequest(/nivel-1-numeros\/n2-voz-.*\.mp3/); await until(async () => { await t.locator('#cls .f').first().click(); return t.locator('#cls .f.on').count(); }, 'a phrase plays'); await clip;
    await t.locator('#cls [data-n="3"]').click(); assert.match(await t.innerText('#cls'), /¿Qué mes es\?/); await t.keyboard.press('Escape'); assert.equal(await t.locator('#cls[open]').count(), 0); assert.equal(await t.locator('#sc-detail[open]').count(), 1);
    // And on the unit's own path, for a teacher.
    const own = await T.ctx.newPage(); await own.goto(`${base}${URL_}`); await ready(own); await play(own, 'nom'); await own.locator('#clsb').waitFor({ timeout: 30000 }); await axe(own, 'the path, for a teacher'); await shot(own, 'teacher-path'); await own.click('#clsb'); await own.waitForSelector('#cls[open]'); await own.close();
    const s = await member(CODE, LAPTOP), p = s.page; await clock(s.ctx);
    const items = await p.evaluate(async ([c, u]) => (await (await import('/js/classroom-join.js')).loadAssignedItems(c, u)).items.map((i) => [i.id, i.url]), [CODE, s.uid]);
    assert.deepEqual(items, [[ID, URL_]]);
    await open(p); await play(p, 'nom'); await p.waitForTimeout(1500); assert.equal(await p.locator('#clsb').count(), 0, 'a student never sees the teacher\'s phrases'); assert.equal(await p.evaluate(() => !!window.MAESTRA), false);
    const piece = async (id) => { await p.evaluate((x) => { go(x); }, id); await play(p, id, { miss: id === 'cp' ? 1 : 0 }); };
    await piece('g1'); await piece('h1'); await sent(p);
    // Partway through: their tile on the real dashboard has their real count and the week they're in.
    const home = await s.ctx.newPage(); await home.goto(`${base}/#espanol`); await home.waitForSelector('.sc-curso'); await until(async () => /[12] of 31 done · Week 1/.test(await home.innerText('.sc-ct-p.on')), 'the tile has the count and the week'); await shot(home, 'student-tile'); await home.close();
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
    const CODE = await room('H'), [v, s, T, U] = [await device(LAPTOP), await member(CODE, LAPTOP), await teacher('n2_other', [`N2O${RUN}`], LAPTOP), await teacher('uat-test-n2h', [`N2U${RUN}`], LAPTOP)];
    const names = (p) => p.evaluate(() => /espanol-n1-u2|unidad-2|Unidad 2/.test(document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '')));
    for (const u of ['/espanol/', '/espanol/nivel-1/', '/jsh/', '/simulations/', '/for-teachers/', '/for-teachers/standards/', '/educational-games/', '/help/', '/how-i-build/', '/about/']) { await v.page.goto(`${base}${u}`); await v.page.waitForTimeout(900); assert.equal(await names(v.page), false, `a visitor on ${u}`); }
    for (const x of [v, s, T, U]) for (const q of ['', '?live=preview']) {
        await x.page.goto(`${base}/${q}#home`); await x.page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 }); await x.page.waitForTimeout(1500);
        for (const h of ['#espanol', '#simulations', '#labs', '#home']) { await x.page.evaluate((k) => { location.hash = k; }, h); await x.page.waitForTimeout(250); if (x !== U || !q) assert.equal(await names(x.page), false, `${[v, s, T, U].indexOf(x)} ${h} ${q}`); }
    }
    assert.equal(await names(U.page), true, 'a UAT-TEST teacher sees it with ?live=preview');
    await v.page.goto(`${base}${URL_}`); assert.equal(await v.page.getAttribute('meta[name="robots"]', 'content'), 'noindex');
    assert.deepEqual([v, s, T, U].flatMap((x) => x.errors), []); await Promise.all([v, s, T, U].map((x) => x.ctx.close()));
});
