// MATH WITH JODI (AA-227, MJ1): the real page and the real Insider in a browser, against the LOCAL auth + Firestore emulators.
//
//   npm run test:math-with-jodi-walk           (MJ_ONLY=<part of a test's name> runs just those)
//
//   a student       a lesson and a set of ten: what is sent, what is saved, on another device too. No Google, no words.
//   the flag        a guest flags a question; Insider lists it; its link opens the same question, and that page sends nothing.
//   on or off       Insider switches a lesson off: its link, search, the path and mixed practice follow; then back on.
//   whose progress  two students on one device; a teacher's look around saves nothing; a failed read never overwrites.
//   other ways      keyboard only (open, flag, close, answer, go on), axe on each kind of screen, 200% zoom, the paper sheet.
//   the row         Jodi's Schoolhouse on Home and Labs (AA-237): a guest, a student with progress, a teacher; search; keys; zoom.
//   the links       a teacher's Link to a level or one lesson (AA-281): topics first, one level open, keys, zoom; both links open signed out.
//   a teacher       Mission Control names the levels, with no quick check and no empty box.
// Every lesson and every practice set, right and wrong, at three sizes: tests/math-with-jodi-sweep.test.mjs.
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test as base_, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, shot, until, teacher, member, device, uidOf, db, browser, APP } from './helpers/live-walk.mjs';
import { player, problems, SIZES } from './helpers/math-play.mjs';

const ID = 'math-with-jodi', PAGE = `/jsh/${ID}/`, ONLY = process.env.MJ_ONLY || '';
const tests = [], test = (name, o, f) => tests.push([name, o, f]);
const run = (t, name, o, f) => t.test(name, { ...o, skip: skip || (ONLY && !name.includes(ONLY) ? 'MJ_ONLY' : false) }, f);
before(async () => { if (!skip) await setUp(); });
after(tearDown);

const room = async (k) => { const code = `MJ${k}${RUN}`; await D(`classrooms/${code}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() }); return code; };
const record = async (uid) => (await D(`users/${uid}/module_progress/${ID}`).get()).data();
const state = (r) => JSON.parse((r && r.state) || '{}');
const sent = async (uid, event) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((x) => x.data()).filter((e) => e.module === ID && (!event || e.event === event)).sort((a, b) => a.clientTs - b.clientTs);
const go = async (page, q = '') => { await page.goto('about:blank'); await page.goto(`${base}${PAGE}${q}`); await page.waitForFunction(() => window.MathJodi); };
const known = (page) => page.waitForFunction(() => localStorage.getItem('aa_math_who'), null, { timeout: 30000 });
const clean = async (page, name, o) => { let p = await problems(page, o); if (p.length) { await page.waitForTimeout(300); p = await problems(page, o); } assert.deepEqual(p, [], name); };
const hosts = (d) => { const seen = new Set(); d.page.on('request', (r) => seen.add(new URL(r.url()).host)); return seen; };
const guest = (size = LAPTOP) => device(size);
const DATA = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../public/data/math-with-jodi.json', import.meta.url), 'utf8')), FARM = new RegExp(DATA.levels.map((l) => l.name).join('|'), 'i');
async function insider(hash = '#/feedback') {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
    page.setDefaultTimeout(30000); page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${base}/insider/?emu=1${hash}`); await page.waitForFunction(() => typeof window.__insiderSignIn === 'function');
    await page.evaluate(() => window.__insiderSignIn('learning@allgoodacademy.com')); await page.waitForSelector('#mq-load');
    return { ctx, page, errors };
}

test('a student: one lesson and one set of ten, sent, saved and there on another device', { timeout: 240000 }, async () => {
    const s = await member(await room('A'), LAPTOP), p = s.page, seen = hosts(s), P = player(p, { look: (n) => clean(p, n) });
    await go(p); await known(p); await shot(p, 'home'); await axe(p, 'the ten levels');
    await go(p, '#factors'); await axe(p, 'a lesson\'s first page'); await shot(p, 'lesson');
    await go(p, '#factors-learn'); await P.lesson('factors');
    await go(p, '#factors-practice'); await shot(p, 'question'); await axe(p, 'a question');
    const tries = await P.set({ each: async (c, i) => { if (i === 9) await shot(p, 'question-10'); } }); await axe(p, 'the end of a set');
    await until(async () => state(await record(s.uid)).done, 'the set is saved'); const r = await record(s.uid), st = state(r);
    assert.deepEqual([r.completed, r.step, r.stepsTotal, st.done, st.mods.factors.prac, st.mods.factors.learn], [true, 2, 2, { 1: '1 of 10' }, 1, 1]);
    await until(async () => (await sent(s.uid, 'sim_finish')).length === 2 && (await sent(s.uid, 'module_complete')).length === 1, 'the finish is sent');
    const checks = await sent(s.uid, 'sim_check'); assert.deepEqual(checks.map((e) => [e.meta.item, e.meta.level, e.meta.seed, !!e.meta.match]), tries); assert.equal(tries.length, 10);
    const all = await sent(s.uid); assert.deepEqual([...new Set(all.map((e) => e.event))].sort(), ['module_complete', 'module_open', 'sim_check', 'sim_finish', 'sim_start', 'step']);
    assert.deepEqual((await sent(s.uid, 'sim_start')).map((e) => [e.meta.item, e.meta.mode, e.meta.level]), [['factors', 'learn', 1], ['factors', 'practice', 1]]);
    assert.doesNotMatch(JSON.stringify(all.map((e) => e.meta)) + r.state, /Nick-|Rivera|@/);
    assert.deepEqual([...seen].filter((h) => /google-analytics|googletagmanager|doubleclick/.test(h)), [], 'no Google Analytics');
    // Another device, same student: the set is there.
    await p.evaluate(() => { localStorage.removeItem('aa-core-math-v1'); localStorage.removeItem('aa_math_who'); });
    await go(p); await known(p); await p.waitForFunction(() => window.MathJodi.progress().mods.factors?.prac === 1);
    // Leaving part way keeps the tries so far.
    await go(p, '#place-practice'); await known(p); await p.waitForTimeout(800); await P.right(await P.cur()); await P.press('#ck'); await p.waitForSelector('.sheet.ok'); await p.click('.top .x');
    await until(async () => Object.keys(state(await record(s.uid)).skills || {}).some((k) => !st.skills[k]), 'a try is saved on leaving');
    // Closing the page part way: what it could not send goes on the next visit, from this device.
    const n = async () => Object.values(state(await record(s.uid)).skills).reduce((a, x) => a + x.n, 0), was = await n(); await go(p, '#place-practice'); await known(p); await p.waitForTimeout(800); await P.right(await P.cur()); await P.press('#ck'); await p.waitForSelector('.sheet.ok'); await p.goto(`${base}/privacy/`); await go(p); await until(async () => await n() === was + 1, 'the last try is saved on the next visit');
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('the flag: a guest reports, Insider lists it, the link opens the same question and sends nothing', { timeout: 240000 }, async () => {
    const g = await guest(), p = g.page; await go(p, '#addsub-practice'); const uid = await uidOf(p); await p.waitForSelector('.card.q');
    const q = await p.innerText('.ask h1'), c = await player(p).cur(), pic = await p.evaluate(() => (document.querySelector('.card.q .vis') || {}).innerHTML || '');
    await p.click('#flag'); await axe(p, 'the flag box'); await shot(p, 'flag'); await p.click('[data-w=words]'); await p.waitForTimeout(400); if (await p.locator('.flagbox [data-x]').count()) await p.click('.flagbox [data-x]');
    await until(async () => (await sent(uid, 'sim_report')).length === 1, 'the report arrives');
    const m = (await sent(uid, 'sim_report'))[0].meta; assert.deepEqual([m.item, m.level, m.seed, m.reason], [c.id, c.t, c.seed, 'words']);
    // Sent by hand, out of shape: refused in site.js. And no more than 20 a day.
    await p.evaluate(() => { const S = window.MathSite; for (const x of [null, {}, { item: 'factors:1', level: 0, seed: 0, reason: 'You are bad' }, { item: 'nope', level: 1, seed: 1, reason: 'words' }, { item: 'factors:9', level: 0, seed: 0, reason: 'words' }]) S.report(x); S.report({ item: 'factors:1', level: 0, seed: 0, reason: 'other', answer: 'my name is Sam' }); for (let i = 0; i < 40; i++) S.report({ item: 'factors:2', level: 0, seed: 0, reason: 'picture' }); });
    await until(async () => (await sent(uid, 'sim_report')).length >= 20, '20 reports'); await p.waitForTimeout(1500);
    const reps = await sent(uid, 'sim_report'); assert.equal(reps.length, 20); assert.equal(reps[1].meta.answer || '', '');
    // Two more people flag the first one, so it comes first.
    const more = reps[0]; for (const u of ['mj_x', 'mj_y']) await db.collection(`artifacts/${APP}/events`).add({ ...more, uid: `${u}_${RUN}`, meta: { ...m, reason: 'answer', answer: '42' }, ts: new Date() });
    await db.collection(`artifacts/${APP}/events`).add({ ...more, uid: 'mj_test', isTest: true, meta: { ...m, item: 'place:1', level: 0, seed: 0 } });
    // Twelve students, two right: most missed. Nine students: too few to say.
    const w = db.batch(), ev = (u, item, seed, match) => w.set(db.collection(`artifacts/${APP}/events`).doc(), { ...more, event: 'sim_check', uid: `${u}_${RUN}`, meta: { item, level: 2, seed, match, firstTry: true, sim: ID, v: '1' }, ts: new Date() });
    for (let i = 0; i < 12; i++) ev(`mj_${i}`, 'math.fraction.divide', 100 + i, i < 2 ? 1 : 0); for (let i = 0; i < 9; i++) ev(`mj_${i}`, 'math.whole.build', 5, 0); await w.commit();

    const I = await insider(), t = I.page; assert.equal(await t.locator('#mq-reported').count(), 0, 'nothing is read until asked');
    await t.click('#mq-load'); await t.waitForSelector('#mq-reported li');
    const row = t.locator(`[data-mq="${c.id}~${c.t}"]`); const says = (await row.innerText()).replace(/\s+/g, ' ');
    assert.match(says, /3 people, 3 reports/); assert.match(says, /My answer should be right \(2\) · The question is confusing/); assert.match(says, /Answer sent: 42/);
    assert.equal(await t.locator('#mq-reported li').first().getAttribute('data-mq'), `${c.id}~${c.t}`); assert.equal(await t.locator('[data-mq="place:1"]').count(), 0, 'a test account\'s flag is left out');
    assert.deepEqual(await t.locator('#mq-missed li').evaluateAll((l) => l.map((x) => x.dataset.mq)), ['math.fraction.divide~2']); assert.match(await t.innerText('#mq-missed'), /17% right on the first try · 2 of 12 students/);
    assert.match(await t.innerText('#math-questions'), /starting cut-offs/);
    await axeCard(t); await t.locator('#math-questions').scrollIntoViewIfNeeded(); await shot(t, 'insider');
    const href = await row.locator('a').getAttribute('href'); assert.equal(href, `${PAGE}#q=${c.id}~${c.t}~${c.seed}`);
    const o = await guest(); await go(o.page, href.slice(PAGE.length)); await o.page.waitForSelector('.card.q');
    assert.equal(await o.page.innerText('.ask h1'), q); assert.equal(await o.page.evaluate(() => (document.querySelector('.card.q .vis') || {}).innerHTML || ''), pic); await player(o.page).right(c); await o.page.click('#ck'); assert.match(await o.page.innerText('#sheet'), /Marked right/); await o.page.waitForTimeout(1500); const ou = await o.page.evaluate(() => window.AuthCore.auth.currentUser?.uid || '');
    if (ou) { assert.deepEqual(await sent(ou), []); assert.equal(await record(ou), undefined); } assert.equal(await o.page.evaluate(() => localStorage.getItem('aa-core-math-v1')), null, 'nothing kept on the device'); await shot(o.page, 'same-question');
    await go(o.page, '#q=factors:2'); await o.page.waitForSelector('.card'); assert.deepEqual([...g.errors, ...I.errors, ...o.errors], []);
    await g.ctx.close(); await I.ctx.close(); await o.ctx.close();
});
const axeCard = async (page) => { const { createRequire } = await import('node:module'), { readFileSync } = await import('node:fs'); await page.addScriptTag({ content: readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8') }); const v = await page.evaluate(async () => (await window.axe.run('#math-questions', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.html.slice(0, 160)).join(' | ')}`)); assert.deepEqual(v, [], 'axe on Math questions'); };

test('on or off: a switch in Insider moves the link, search, the path and mixed practice, then back', { timeout: 240000 }, async () => {
    await D('config/math_lessons').delete().catch(() => {});
    const I = await insider(), t = I.page, g = await guest(), p = g.page; await t.click('#mq-load'); await t.waitForSelector('[data-mq-switch=facts]', { state: 'attached' }); assert.match(await t.innerText('#mq-off'), /Every lesson is on/);
    const flip = async (id, to) => { const d = t.locator('details', { has: t.locator(`[data-mq-switch=${id}]`) }); if (!await d.evaluate((x) => x.open)) await d.locator('summary').click(); await t.focus(`[data-mq-switch=${id}]`); await t.keyboard.press('Space'); await t.waitForSelector(`[data-mq-switch=${id}][aria-checked=${to}]`); };
    const listed = () => p.evaluate(() => !!document.querySelector('.path [data-go=facts]'));
    const found = async () => { await p.fill('input[type=search], #find, .find input', 'facts'); await p.waitForTimeout(300); return p.evaluate(() => [...document.querySelectorAll('[data-go]')].filter((x) => !x.closest('.path') && x.dataset.go === 'facts').length); };
    await go(p); assert.equal(await listed(), true); assert.ok(await found() > 0);
    await flip('facts', false); assert.match(await t.innerText('#mq-status'), /is off/); assert.equal(await t.evaluate(() => document.activeElement.dataset.mqSwitch), 'facts', 'focus stays on the switch'); await t.locator('#mq-off').scrollIntoViewIfNeeded(); await shot(t, 'insider-switch');
    assert.deepEqual((await D('config/math_lessons').get()).data().off, ['facts']); assert.deepEqual(Object.keys((await D('config/math_lessons').get()).data()).sort(), ['off', 'updatedAt']);
    await go(p); await p.waitForFunction(() => !document.querySelector('.path [data-go=facts]'), null, { timeout: 30000 }); assert.equal(await found(), 0, 'not in search');
    for (const h of ['#facts', '#facts-learn', '#facts-practice', '#facts-paper']) { await go(p, h); await p.waitForFunction(() => /We're fixing this lesson/.test(document.querySelector('h1')?.innerText || ''), null, { timeout: 30000 }); } await axe(p, 'a lesson that is off'); await shot(p, 'fixing');
    // A teacher has no link to it (AA-281), and the other nine are there.
    const L = await teacher('mjoff', [`MJO${RUN}`]); await panel(L.page); await L.page.waitForFunction(() => document.querySelector('#sc-lvm-1 .n').textContent === 'See the 9 lessons', null, { timeout: 30000 }); assert.equal(await L.page.locator('[data-lesson=facts]').count(), 0); assert.equal(await L.page.locator('#sc-lvl-1 [data-lesson]').count(), 9); assert.deepEqual(L.errors, []); await L.ctx.close();
    // Mixed practice, for a student who knows that lesson: none of its skills, over many sets.
    const used = await p.evaluate(async () => { const skills = window.MODS ? MODS : null; const id = 'facts', mine = MODS.find((m) => m.id === id).skills.map((s) => s[0]); return { mine, all: !!skills }; }).catch(() => null);
    await go(p, '#place-practice'); await p.waitForTimeout(1500); const ids = []; await player(p).set({ each: async (c) => ids.push(c.id) }); if (used) assert.deepEqual(ids.filter((x) => used.mine.includes(x)), []);
    await flip('facts', true); await go(p); await p.waitForTimeout(1500); assert.equal(await listed(), true); assert.deepEqual((await D('config/math_lessons').get()).data().off, []);
    assert.deepEqual([...g.errors, ...I.errors], []); await I.ctx.close(); await g.ctx.close();
});

test('whose progress: two students on one device, a teacher looking around, and a read that fails', { timeout: 240000 }, async () => {
    const a = await member(await room('B'), LAPTOP), p = a.page; await go(p, '#place-practice'); await known(p); await player(p).set(); await until(async () => state(await record(a.uid)).done, 'the first student\'s set is saved');
    await p.evaluate(() => window.AuthCore.auth.signOut()); await p.goto(`${base}/privacy/`); await p.addScriptTag({ url: `${base}/js/auth-core.js`, type: 'module' }); await p.waitForFunction(() => window.AuthCore); await p.evaluate(() => window.AuthCore.anonymousSessionOnly()); const b = await uidOf(p); assert.notEqual(b, a.uid);
    await go(p); await p.waitForFunction((u) => JSON.parse(localStorage.getItem('aa_math_who') || '""') === u, b, { timeout: 30000 }); assert.deepEqual(await p.evaluate(() => [window.MathJodi.progress().mods, window.MathJodi.progress().skills]), [{}, {}]);
    await go(p, '#bignum-practice'); await p.waitForTimeout(1500); await player(p).set(); await until(async () => state(await record(b)).done, 'the second student\'s set is saved');
    assert.deepEqual(Object.keys(state(await record(b)).mods), ['bignum']); assert.deepEqual(Object.keys(state(await record(a.uid)).mods), ['place']); assert.deepEqual(a.errors, []);
    // The saved copy cannot be read: what is there is never written over.
    const before_ = (await record(b)).state; await p.evaluate(() => { localStorage.removeItem('aa-core-math-v1'); }); await p.route('**/js/site.js*', async (r) => { const x = await r.fetch(); return r.fulfill({ response: x, body: (await x.text()).replace('const s = await fs.getDoc(', "window.__readFailed = 1; throw new Error('the read failed'); const s = await fs.getDoc(") }); });
    await go(p, '#place-practice'); await p.waitForFunction(() => window.__readFailed); await player(p).set(); await p.goto(`${base}/privacy/`); await p.waitForTimeout(1500); assert.equal((await record(b)).state, before_); await a.ctx.close();
    const T = await teacher('mjlook', [`MJC${RUN}`]); await go(T.page, '#place-practice'); await T.page.waitForTimeout(2000); await player(T.page).set(); await T.page.waitForTimeout(1500);
    assert.equal(await record(T.uid), undefined, 'a teacher keeps no progress'); assert.equal(await T.page.evaluate(() => localStorage.getItem('aa-core-math-v1')), null); assert.deepEqual(T.errors, []); await T.ctx.close();
});

test('keyboard only: open, flag, close the box, answer, go on', { timeout: 240000 }, async () => {
    const g = await guest(), p = g.page, P = player(p, { how: 'keys' }); await go(p);
    await P.press('.path [data-go]:not([data-go=""])', 0); await p.waitForSelector('.stopcard'); await P.press('[data-go$="-learn"]'); await p.waitForSelector('.card');
    await P.press('#flag'); await p.waitForSelector('dialog.flagbox[open]'); assert.equal(await p.evaluate(() => !!document.activeElement.closest('dialog')), true, 'focus goes into the box'); await p.keyboard.press('Escape'); await p.waitForSelector('dialog.flagbox', { state: 'detached' }); assert.equal(await p.evaluate(() => document.activeElement.id), 'flag', 'and back to the flag');
    await P.lesson(await p.evaluate(() => location.hash.slice(1).split('-')[0])); for (const id of ['factors', 'long', 'parts']) { if (!await p.evaluate((x) => MODS.some((m) => m.id === x), id).catch(() => false)) continue; await go(p, `#${id}-practice`); await P.set(); }
    assert.deepEqual(g.errors, []); await g.ctx.close();
});

for (const [name, size] of [['phone', SIZES.phone], ['small', SIZES.small], ['200% zoom', { width: 683, height: 325 }]]) test(`axe on each kind of screen: ${name}`, { timeout: 240000 }, async () => {
    const g = await guest(size), p = g.page, id = name.replace(/\W+/g, '-'); for (const [k, h] of Object.entries({ home: '', lesson: '#slope', 'part-1': '#factors-learn', board: '#factors-teach', choice: '#factors-practice', paper: '#factors-paper' })) { await go(p, h); await p.waitForTimeout(500); await clean(p, `${name}: ${k}`, { fits: name === 'small' }); await axe(p, `${name}: ${k}`); await shot(p, `${id}-${k}`); }
    await go(p, '#fracstory-practice'); const P = player(p); await P.wrong(await P.cur()); await p.click('#ck'); await p.waitForTimeout(300); await axe(p, `${name}: a miss`); await shot(p, `${id}-miss`); assert.deepEqual(g.errors, []); await g.ctx.close();
});

test('the paper sheet downloads, and prints with its key', { timeout: 120000 }, async () => {
    const g = await guest(), p = g.page; await go(p, '#factors-paper'); await p.waitForSelector('#dl:not([hidden])'); assert.equal(await p.locator('.ws').count(), 2); assert.ok(await p.locator('.ws.key').count(), 'an answer key');
    const [f] = await Promise.all([p.waitForEvent('download'), p.click('#dl')]); assert.match(f.suggestedFilename(), /^math-level-1-factors-sheet-\d+\.html$/); const { readFileSync } = await import('node:fs'); const html = readFileSync(await f.path(), 'utf8'); assert.match(html, /class="ws/); assert.doesNotMatch(html, /undefined|NaN/);
    const pages = (b) => (b.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length; assert.equal(pages(await p.pdf({ preferCSSPageSize: true, printBackground: true })), 2, 'the page prints as a sheet and a key');
    const d = await g.ctx.newPage(); await d.setContent(html); assert.equal(pages(await d.pdf({ preferCSSPageSize: true, printBackground: true })), 2, 'so does the file'); assert.deepEqual(g.errors, []); await g.ctx.close();
});

test('a teacher: Mission Control names the levels, with no quick check and no empty box', { timeout: 240000 }, async () => {
    const code = `MJD${RUN}`, T = await teacher('mjteach', [code], { width: 1366, height: 900 }, { assignedSims: [ID] }), s = await member(code, LAPTOP);
    await go(s.page, '#place-practice'); await known(s.page); await player(s.page).set(); await until(async () => state(await record(s.uid)).done, 'saved'); await s.page.waitForTimeout(1000); await s.ctx.close();
    const t = T.page; await t.goto(`${base}/#home`); await t.reload(); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 }); await t.evaluate((id) => window.agTeacher.openReport(id), ID); await t.waitForSelector('[data-levels]', { timeout: 20000 }); const says = (await t.innerText('[data-levels]')).replace(/\s+/g, ' ');
    assert.match(says, /lessons the student practiced to the end/); assert.match(says, /1 of 10/); assert.match(says, /Level 1: The four operations Level 2: Fractions/i); assert.doesNotMatch(await t.innerText('main'), FARM); assert.match(await t.innerText('main'), /Level 1: The four operations \(1 of 10\)/); assert.doesNotMatch(says, /quick check/i); assert.doesNotMatch(await t.innerText('main'), /Present mode|Worth five minutes/i); assert.equal(await t.locator('h3', { hasText: 'Predictions' }).count(), 0); assert.equal(await t.locator('[data-level-skills]').count(), 0); await axe(t, 'the report'); await t.locator('[data-levels]').scrollIntoViewIfNeeded(); await shot(t, 'mission-control');
    await t.goto('about:blank'); await t.goto(`${base}/#reports`); await t.locator('#rtab-schoolhouse').click(); await t.waitForFunction(() => /Math with Jodi/.test((document.querySelector('#rpanel') || {}).innerText || '')); await axe(t, 'its Reports tab');
    assert.deepEqual(T.errors, []); await T.ctx.close();
});

// JODI'S SCHOOLHOUSE (AA-237): one card, right after the first row, never twice in a row nor in another one, nothing cut off.
const TOPICS = DATA.levels.map((l) => l.topic);
const SIZE = [[1366, 650], [390, 844], [683, 325], [768, 900]];   // 683 wide is a 1366 laptop at 200% zoom
const theRow = (page, view) => page.evaluate((v) => {
    const root = document.querySelector(`.sc-view[data-v="${v}"]`), rows = [...root.querySelectorAll('.sc-shelf')], at = rows.findIndex((r) => r.querySelector('h2').textContent === "Jodi's Schoolhouse"), r = rows[at], c = r.querySelector('.sc-core');
    const box = c.getBoundingClientRect(), cut = [...c.querySelectorAll('a.sc-lv, b, small, h3, .sc-btn')].filter((e) => { const b = e.getBoundingClientRect(); return b.left < box.left || b.right > box.right + 1 || b.bottom > box.bottom + 1 || b.right > innerWidth || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.textContent.trim());
    const small = [...c.querySelectorAll('a.sc-lv, .sc-btn')].filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim());
    return { at, before: at ? rows[at - 1].querySelector('h2').textContent : '', cards: r.querySelectorAll('.sc-core').length, topics: [...c.querySelectorAll('.sc-lv b')].map((b) => b.textContent), hrefs: [...c.querySelectorAll('.sc-lv')].map((a) => a.getAttribute('href')), kind: c.querySelector('.sc-kind').textContent,
        says: c.innerText.replace(/\s+/g, ' '), cut, small, elsewhere: rows.filter((x) => x !== r && x.querySelector('[data-id="math-with-jodi"]')).map((x) => x.querySelector('h2').textContent) };
}, view);
const home = async (page, hash = '#home') => { await page.goto('about:blank'); await page.goto(`${base}/${hash}`); await page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('.sc-core'), null, { timeout: 30000 }); await page.waitForTimeout(600); };
async function rowAt(page, who, { before, elsewhere = [] }) {
    for (const [w, h] of SIZE) {
        await page.setViewportSize({ width: w, height: h });
        for (const view of ['home', 'labs']) {
            await home(page, `#${view}`); if (view === 'home') await page.waitForFunction((b) => [...document.querySelectorAll('#sc-home-rows .sc-shelf h2')].some((h) => h.textContent === b), before, { timeout: 30000 }); const r = await theRow(page, view), at = `${who} ${view} ${w}`;
            assert.deepEqual([r.cards, r.kind, r.topics, r.cut, r.small], [1, 'Math', TOPICS, [], []], at); assert.equal(r.hrefs[1], `${PAGE}?level=barn-workshop`);
            if (view === 'home') { assert.equal(r.before, before, at); assert.deepEqual(r.elsewhere, elsewhere, at); } else { assert.equal(r.at, 0, at); assert.deepEqual(r.elsewhere, [], at); }
            if (w === 1366 || w === 390) { const later = page.locator('#save-modal [data-a="close"]').first(); if (await later.isVisible()) await later.click(); await axe(page, at); await page.evaluate((v) => document.querySelector(`.sc-view[data-v="${v}"] .sc-core`).scrollIntoView({ block: 'center' }), view); await shot(page, `row-${who}-${view}-${w}`); }
        }
    }
    await page.setViewportSize(LAPTOP);
}
test('the row, a guest: after Up next, a level opens at that level, by keyboard too, and search finds it', { timeout: 240000 }, async () => {
    const g = await guest(), p = g.page; await rowAt(p, 'guest', { before: 'Up next' });
    await home(p); const r = await theRow(p, 'home'); assert.match(r.says, /10 lessons/); assert.doesNotMatch(r.says, /practiced|Assign/);
    await p.focus('#sc-core-home-math-with-jodi'); await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.id), 'sc-core-home-math-with-jodi-more');
    await p.keyboard.press('Enter'); await p.waitForSelector('#sc-detail[open]'); assert.match(await p.innerText('#sc-detail'), /Math with Jodi/); await p.keyboard.press('Escape'); await p.waitForFunction(() => document.activeElement.id === 'sc-core-home-math-with-jodi-more'); await p.waitForTimeout(300);   // the dialog's own close event gives the focus back a moment later
    await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.id), 'sc-core-home-math-with-jodi-2');
    await p.keyboard.press('Enter'); await p.waitForURL('**/jsh/math-with-jodi/?level=barn-workshop'); await p.waitForFunction(() => window.MathJodi); assert.match(await p.innerText('.level.open h2'), /Fractions\s+The Barn Workshop/);
    await home(p); await p.locator('.sc-view[data-v="home"] .sc-core h3 a').click({ position: { x: 5, y: 5 } }); await p.waitForURL((u) => u.pathname === PAGE && !u.search);
    await home(p); await p.locator('.sc-shelf', { has: p.locator('#sc-core-home-h') }).locator('a.all').click(); await p.waitForFunction(() => { const h = document.querySelector('#sc-core-labs-h'); return h && h.checkVisibility() && h.getBoundingClientRect().top < innerHeight; });
    for (const q of ['math', 'fractions', 'percent']) { await home(p); await p.locator('#sc-srch input').fill(q); await p.waitForFunction(() => /Math with Jodi/.test(document.querySelector('#sc-srch').innerText), null, { timeout: 10000 }).catch(() => assert.fail(`search: ${q}`)); }
    assert.deepEqual(g.errors, []); await g.ctx.close();
});
test('the row, a student: what they practiced in each level, assigned or not', { timeout: 240000 }, async () => {
    const code = await room('R'), s = await member(code, LAPTOP), p = s.page;
    await D(`users/${s.uid}/module_progress/${ID}`).set({ completed: true, step: 2, stepsTotal: 2, state: JSON.stringify({ done: { 1: '3 of 10', 2: '1 of 8' } }), lastUpdated: new Date() });
    await rowAt(p, 'student', { before: 'Up next' }); const n = TOPICS.length && (await theRow(p, 'home')).says;
    assert.match(n, /4 of 73 lessons practiced/); assert.match(n, /3 of 10 practiced/);
    await D(`classrooms/${code}`).set({ assignedSims: [ID] }, { merge: true }); await home(p); assert.deepEqual((await theRow(p, 'home')).elsewhere, ['Up next'], 'assigned: in Up next once, and its own row');
    assert.deepEqual(s.errors, []); await s.ctx.close();
});
test('the row, a teacher: after what is assigned, Assign from the card, a preview too', { timeout: 240000 }, async () => {
    const code = `MJT${RUN}`, T = await teacher('mjrow', [code]), t = T.page; await t.goto(`${base}/#home`); await t.reload();
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready && document.querySelector('#sc-core-home-math-with-jodi-assign'), null, { timeout: 30000 });
    await rowAt(t, 'teacher', { before: await t.evaluate(() => [...document.querySelectorAll('#sc-home-rows .sc-shelf h2')].map((h) => h.textContent).find((x) => /^Assigned to/.test(x))) });
    await home(t); await t.waitForSelector('#sc-core-home-math-with-jodi-assign'); await t.click('#sc-core-home-math-with-jodi-assign'); await t.waitForSelector('#sc-assign[open], dialog.sc-sheet[open]'); assert.match(await t.innerText('dialog.sc-sheet[open]'), /Math/); assert.doesNotMatch(await t.innerText('dialog.sc-sheet[open]'), /Skills Lab/); await shot(t, 'row-assign');
    await t.locator('dialog.sc-sheet[open] .sc-btn.go').first().click(); await until(async () => ((await D(`classrooms/${code}`).get()).data().assignedSims || []).includes(ID), 'assigned');
    await t.waitForFunction(() => /Assigned/.test(document.querySelector('#sc-core-home-math-with-jodi-assign').innerText)); await shot(t, 'row-assigned'); assert.deepEqual(T.errors, []); await T.ctx.close();
    const v = await device(LAPTOP, { role: 'teacher' }); await v.ctx.addInitScript(() => { try { localStorage.removeItem('ag_account'); } catch (e) { /* */ } }); await v.page.goto(`${base}/privacy/`); await home(v.page); assert.match((await theRow(v.page, 'home')).says, /Assign… \(make a class first\)/); assert.deepEqual(v.errors, []); await v.ctx.close();
});

// A TEACHER'S LINKS (AA-281, MJ4).
async function panel(page) {
    await home(page); await page.waitForFunction(() => window.agTeacher && window.agTeacher.ready && document.querySelector('#sc-core-home-math-with-jodi-assign'), null, { timeout: 30000 });
    await page.click('#sc-core-home-math-with-jodi-more'); await page.waitForSelector('#sc-detail[open] .sc-levels'); await page.click('.sc-levels > summary');
}
test('the links: a level or one lesson, by what it teaches, and both open signed out', { timeout: 240000 }, async () => {
    const T = await teacher('mjlinks', [`MJL${RUN}`]), t = T.page; await T.ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    for (const [width, height] of SIZE) {
        await t.setViewportSize({ width, height }); await panel(t);
        assert.equal(await t.innerText('.sc-levels > summary'), 'Link to a level or one lesson'); assert.equal(await t.innerText('.sc-levels > p'), 'Paste a link wherever your class gets its work. Pick a whole level, or just the one lesson a student needs.');
        assert.deepEqual(await t.locator('.sc-levels > ul > li > .r > span').evaluateAll((l) => l.map((x) => [x.querySelector('b').textContent, x.querySelector('small').textContent])), DATA.levels.map((l) => [`Level ${l.n}: ${l.topic}`, `Usually ${l.grades.replace('G', 'g')}`]));
        assert.equal(await t.locator('.sc-lvmore[aria-expanded=true]').count(), 0, 'closed to start with');
        for (const n of [10, 2]) await t.click(`#sc-lvm-${n}`); assert.deepEqual(await t.locator('.sc-lvmore').evaluateAll((l) => l.filter((b) => b.getAttribute('aria-expanded') === 'true').map((b) => b.id)), ['sc-lvm-2'], 'one level at a time'); assert.equal(await t.locator('#sc-lvl-10').isVisible(), false);
        assert.equal(await t.innerText('#sc-lvm-2 .n'), 'See the 8 lessons'); assert.deepEqual(await t.locator('#sc-lvl-2 li > span').evaluateAll((l) => l.map((x) => [x.querySelector('b').textContent, x.querySelector('small').textContent])), DATA.lessons.filter((l) => l.level === 2).map((l) => [l.topic, l.name]));
        const bad = await t.evaluate(() => { const d = document.querySelector('.sc-levels').getBoundingClientRect(); return [...document.querySelectorAll('.sc-levels.core button, .sc-levels.core b, .sc-levels.core small')].filter((e) => e.checkVisibility()).filter((e) => { const b = e.getBoundingClientRect(); return b.right > d.right + 1 || b.left < d.left - 1 || (e.tagName === 'BUTTON' && b.height < 44); }).map((e) => e.textContent); }); assert.deepEqual(bad, [], `${width}: cut off or under 44px`);
        await axe(t, `the links, ${width}`); await t.locator('.sc-levels > summary').evaluate((e) => e.scrollIntoView({ block: 'start' })); await shot(t, `links-${width}`); assert.doesNotMatch(await t.innerText('#sc-detail'), FARM);
    }
    // Keys alone, and a redraw underneath her keeps the level open and her place.
    await t.setViewportSize(LAPTOP); await panel(t); await t.focus('.sc-levels > summary'); for (const id of ['sc-lvc-1', 'sc-lvm-1', 'sc-lvc-2', 'sc-lvm-2']) { await t.keyboard.press('Tab'); assert.equal(await t.evaluate(() => document.activeElement.id), id); }
    await t.keyboard.press('Enter'); for (let i = 0; i < 3; i++) await t.keyboard.press('Tab'); assert.equal(await t.evaluate(() => document.activeElement.id), 'sc-lsc-same'); await t.keyboard.press('Enter'); const lesson = `https://allgoodacademy.com${PAGE}#same`;
    await t.waitForFunction(() => /Copied/.test(document.activeElement.textContent)); assert.equal(await t.evaluate(() => navigator.clipboard.readText()), lesson);
    await t.evaluate(() => window.dispatchEvent(new CustomEvent('ag:dash'))); assert.equal(await t.evaluate(() => document.activeElement.id), 'sc-lsc-same'); assert.equal(await t.locator('#sc-lvl-2').isVisible(), true);
    await t.click('#sc-lvc-2'); await t.waitForFunction(() => /Copied/.test(document.querySelector('#sc-lvc-2').textContent)); const level = await t.evaluate(() => navigator.clipboard.readText()); assert.equal(level, `https://allgoodacademy.com${PAGE}?level=barn-workshop`);
    await t.click('#sc-lvm-2'); assert.equal(await t.locator('#sc-lvl-2').isVisible(), false); assert.deepEqual(T.errors, []); await T.ctx.close();
    const g = await guest(), p = g.page, open = async (u) => go(p, u.slice(`https://allgoodacademy.com${PAGE}`.length));
    await open(level); assert.match(await p.innerText('.level.open h2'), /Fractions/); assert.equal(await p.locator('.level.open').count(), 1); await shot(p, 'level-link');
    await open(lesson); await p.waitForSelector('.stopcard'); assert.equal(await p.innerText('.stopcard h1'), 'Same size, different name'); assert.equal(await p.innerText('.lvl'), 'Level 2: Fractions'); await shot(p, 'lesson-link');
    // The page's own search knows the topics, and says them.
    for (const [q, id] of [['equivalent fractions', 'same'], ['simplest form', 'same'], ['unit rates', 'rate'], ['two-way tables', 'scatter'], ['slope-intercept', 'lineeq']]) { await go(p); await p.fill('#seek', q); assert.equal(await p.locator('#hits [data-go]').first().getAttribute('data-go'), id, q); assert.equal(await p.locator('#hits .tp').first().innerText(), DATA.lessons.find((l) => l.id === id).topic); }
    await axe(p, 'search results'); await shot(p, 'search'); assert.deepEqual(g.errors, []); await g.ctx.close();
});

// Side by side: each test has its own people, and the lesson the switch test turns off is in no other test.
base_('Math with Jodi', { skip, concurrency: 3, timeout: 900000 }, async (t) => { await Promise.all(tests.map(([n, o, f]) => run(t, n, o, f))); });
