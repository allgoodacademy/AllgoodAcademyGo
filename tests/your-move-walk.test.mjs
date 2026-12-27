// YOUR MOVE (AA-262, YM1), a student alone, a second device, a teacher and a visitor: the real page in a browser, against
// the LOCAL emulators.
//
//   npm run test:your-move-walk            (YM_ONLY=<part of a test's name> runs just those)
//
//   four sizes      every level, start to finish, by tap at two sizes and by keyboard only at the other two, right and wrong:
//                   nothing cut off, covered or under the nav, axe at the first of each kind of stop, and what was sent.
//   other ways      a finger, 200% zoom, and motion on.
//   the voice       a level fetches its own clips and no other's; the picture waits for a slow clip and plays on past a missing one.
//   the messages    the serious one in Levels 1, 3 and 5 plays to its end with no Skip.
//   her place       Level 1, then a save code on a second device: it says done. A level left in the middle starts again.
//   a teacher       assigns one level; only that level is asked for; the report shows levels and skills. Present mode saves nothing.
//   hidden          a visitor, a student and another teacher find it nowhere, even with ?live=preview; a UAT-TEST teacher does with it.
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test as base_, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, db, shot, until, teacher, member, device, APP } from './helpers/live-walk.mjs';
import { play, problems, SIZES, NAMES } from './helpers/your-move-play.mjs';

const ID = 'your-move', URL_ = `/${ID}/`, ONLY = process.env.YM_ONLY || '';
const test = (name, o, f) => base_(name, { ...o, skip: skip || (ONLY && !new RegExp(ONLY).test(name) ? 'YM_ONLY' : false) }, f);
const OPEN = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')), ROW = { ...OPEN.modules.find((m) => m.id === ID) };
delete OPEN.modules.find((m) => m.id === ID).hidden;
const size = ([width, height]) => ({ width, height });
before(async () => { if (!skip) await setUp(); });
after(tearDown);

const room = async (k) => { const code = `YM${k}${RUN}`; await D(`classrooms/${code}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() }); return code; };
const record = async (uid) => (await D(`users/${uid}/module_progress/${ID}`).get()).data();
const state = (r) => JSON.parse((r && r.state) || '{}');
const saved = async (uid, ok, what) => { await until(async () => ok(state(await record(uid)), (await record(uid)) || {}), what); return record(uid); };
const open = async (page, q = '') => { await page.goto(`${base}${URL_}${q}`); };
const events = async (uid) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((d) => d.data());
const clean = async (page, name) => { let p = await problems(page); if (p.length) { await page.waitForTimeout(500); p = await problems(page); } assert.deepEqual(p, [], name); };

const PLAN = [['laptop', 'tap', true], ['phone', 'tap', false], ['sideways', 'keys', true], ['small', 'keys', false]];
for (const [name, how, right] of PLAN) for (const levels of [[1, 2], [3, 4], [5]]) {
    test(`${name}: levels ${levels.join(' and ')} by ${how}, ${right ? 'right' : 'wrong'} the first time`, { timeout: 400000 }, async () => {
        const s = await member(await room(`${name[0]}${levels[0]}`.toUpperCase()), size(SIZES[name])), p = s.page, seen = new Set();
        await open(p); await clean(p, `${name}: the table`); await axe(p, `${name}: the table`); await shot(p, `${name}-table`);
        for (const l of levels) {
            await play(p, l, { how, right, look: async (n, d) => {
                await clean(p, `${name}: ${n}`);
                if (how === 'keys' && d.kind !== 'wait') await p.waitForFunction(() => document.activeElement !== document.body, null, { timeout: 2000 }).catch(() => assert.fail(`focus is lost: ${n}`));
                const k = `${l} ${d.where}`; if (seen.has(k)) return; seen.add(k);
                await axe(p, `${name}: ${n}`); await shot(p, `${name}-${l}-${d.where}`);
            } });
        }
        const items = Object.keys(ROW.items).filter((k) => levels.includes(ROW.items[k].level)).sort();
        const st = state(await saved(s.uid, (x) => levels.every((l) => (x.done || {})[l]), 'the levels are saved'));
        assert.deepEqual(Object.keys(st.done), levels.map(String)); assert.deepEqual(Object.keys(st.first).sort(), items);
        assert.deepEqual([...new Set(Object.values(st.first).map((v) => v[0]))], [right ? 1 : 0], 'the first try is what counts');
        // What was sent: the levels, the rounds, one first try per item, and ids only.
        await until(async () => (await events(s.uid)).filter((e) => e.event === 'sim_finish').length === levels.length, 'the finishes are sent');
        const ev = await events(s.uid), of = (n) => ev.filter((e) => e.event === n).map((e) => e.meta);
        assert.deepEqual(of('sim_start').map((m) => m.level).sort(), levels);
        assert.deepEqual(of('sim_start').map((m) => m.from).sort(), [0, ...levels.slice(0, -1)], 'which level they opened next');
        for (const l of levels) assert.deepEqual(of('sim_round').filter((m) => m.level === l).map((m) => m.round).sort(), [1, 2, 3, 4], `level ${l}: every round reached`);
        const first = of('sim_check').filter((m) => m.firstTry);
        assert.deepEqual(first.map((m) => m.item).sort(), items); assert.ok(first.every((m) => m.match === (right ? 1 : 0)));
        for (const m of ev.map((e) => e.meta || {})) for (const v of Object.values(m)) assert.ok(typeof v !== 'string' || /^[a-z0-9-]*$/.test(v), `a word was sent: ${v}`);
        assert.deepEqual(s.errors, []); await s.ctx.close();
    });
}

test('other ways: a finger, 200% zoom, and motion on', { timeout: 400000 }, async () => {
    const CODE = await room('W'), [f, z, m] = await Promise.all([member(CODE, size(SIZES.phone)), member(CODE, { width: 683, height: 384 }), member(CODE, LAPTOP)]);
    const t = await f.ctx.browser().newContext({ viewport: size(SIZES.phone), hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), tp = await t.newPage(), terr = [];
    tp.on('pageerror', (e) => terr.push(String(e)));
    await m.page.emulateMedia({ reducedMotion: 'no-preference' });
    await Promise.all([
        (async () => { await open(tp); await play(tp, 2, { how: 'finger', look: (n) => clean(tp, `a finger: ${n}`) }); })(),
        (async () => { await open(z.page); await play(z.page, 3, { look: async (n) => { await clean(z.page, `200%: ${n}`); assert.ok(await z.page.locator('.ab-bar').isVisible(), n); } }); })(),
        (async () => { await open(m.page); await play(m.page, 4, { look: (n) => clean(m.page, `motion on: ${n}`) }); })()]);
    assert.deepEqual([...terr, ...z.errors, ...m.errors], []); await Promise.all([t, f.ctx, z.ctx, m.ctx].map((c) => c.close()));
});

test('the voice: one level at a time, a slow clip and a missing one', { timeout: 300000 }, async () => {
    const CODE = await room('V'), [a, b, c] = await Promise.all([member(CODE, LAPTOP), member(CODE, LAPTOP), member(CODE, LAPTOP)]), asked = [];
    const clip = (u) => u.replace(/^.*\/|\.mp3.*$/g, '');
    a.page.on('request', (r) => { if (/your-move\/[^/]+\.mp3/.test(r.url())) asked.push(clip(r.url())); });
    await open(a.page); await a.page.waitForTimeout(800); assert.ok(asked.length < 5, `the table asks for almost nothing: ${asked}`);
    asked.length = 0; await a.page.click('.lv[data-n="2"]'); await a.page.waitForTimeout(6000);
    assert.ok(asked.length > 10 && asked.length < 60, `Level 2 asked for ${asked.length} of 140 clips`);
    assert.ok(!asked.includes('f4big') && !asked.includes('t4safe') && !asked.includes('film'), 'not another level\'s');
    // A slow clip: the picture's clock doesn't move past the line before it has arrived.
    await b.page.route('**/audio/your-move/*.mp3', async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.continue(); });
    await open(b.page); await b.page.click('.lv[data-n="3"]');
    await b.page.waitForFunction(() => !!window.__ym.vs, null, { timeout: 60000 });
    const k = await b.page.evaluate(async () => { const v = window.__ym.vs, out = []; for (let i = 0; i < 10; i++) { out.push([window.__ym.now, window.__ym.ac.currentTime]); await new Promise((r) => setTimeout(r, 100)); if (window.__ym.vs !== v) break; } return out; });
    for (const [g, s] of k) assert.ok(Math.abs((g - k[0][0]) - (s - k[0][1])) < 0.2, `the picture and the voice drift: ${JSON.stringify(k)}`);
    // No clips at all: every line is still read, and the level ends.
    await c.page.route('**/audio/your-move/*.mp3', (r) => r.fulfill({ status: 404, body: '' }));
    await open(c.page); let caps = 0; await play(c.page, 5, { look: async () => { caps += await c.page.evaluate(() => (document.querySelector('#cc').textContent ? 1 : 0)); } });
    assert.ok(caps > 3, 'captions without the voice'); await saved(c.uid, (x) => (x.done || {})[5], 'finished with no voice');
    assert.deepEqual([a, b, c].flatMap((x) => x.errors), []); await Promise.all([a, b, c].map((x) => x.ctx.close()));
});

test('a slow start: a tap is kept, and the opening film starts early', { timeout: 200000 }, async () => {
    const CODE = await room('F');
    // A tap on Play before the game's own script has arrived is kept.
    const d = await member(CODE, LAPTOP); await d.page.route('**/your-move/game.js', async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.continue(); });
    await d.page.goto(`${base}${URL_}`, { waitUntil: 'commit' }); await d.page.click('#play'); assert.equal(await d.page.evaluate(() => !!window.__ym), false);
    await d.page.waitForFunction(() => document.querySelector('#cover').hidden); await d.ctx.close();
    // Fast 3G (this server doesn't compress, so it is slower here than on the site): the opening film starts before all of it has arrived, then moves to the whole clip without a jump.
    const g = await member(CODE, LAPTOP), cdp = await g.ctx.newCDPSession(g.page); await g.page.goto('about:blank');
    await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await open(g.page); const t0 = Date.now(); await g.page.click('#play'); await g.page.waitForFunction(() => window.__ym && window.__ym.vs);
    const took = (Date.now() - t0) / 1000, early = await g.page.evaluate(() => !window.__ym.buf.film); assert.ok(took < 15, `the first level took ${took}s`); assert.ok(early, 'it started before the whole clip was in');
    const w = await g.page.evaluate(async () => { const y = window.__ym, v = y.vs, out = []; while (!y.buf.film) { out.push(y.now - y.ac.currentTime); await new Promise((r) => setTimeout(r, 50)); } for (let i = 0; i < 20; i++) { out.push(y.now - y.ac.currentTime); await new Promise((r) => setTimeout(r, 50)); } return { same: y.vs === v, spread: Math.max(...out) - Math.min(...out) }; });
    assert.ok(w.same && w.spread < 0.15, `a jump when the whole clip arrived: ${JSON.stringify(w)}`); await g.ctx.close();
});

test('the serious messages play to the end with no Skip', { timeout: 200000 }, async () => {
    const CODE = await room('S');
    await Promise.all([['heavy', 1], ['t4safe', 3], ['f4big', 5]].map(async ([k, l]) => {
        const s = await member(CODE, LAPTOP), p = s.page; await open(p); await p.click(`.lv[data-n="${l}"]`); await p.waitForTimeout(500);
        const r = await p.evaluate(async (id) => {
            const y = window.__ym; let ends = 0, sk = 0; y.jump(() => {}); const t0 = performance.now(), done = y.beat(id, null, { last: 1, hold: 1 }).then(() => { ends = performance.now() - t0; });
            while (!ends) { const b = document.querySelector('#skip'); if (!b.hidden && b.getClientRects().length) sk++; await new Promise((x) => setTimeout(x, 100)); } await done;
            return { ends: ends / 1000, sk, d: y.CL[id].d, cap: document.querySelector('#cc').textContent };
        }, k);
        assert.equal(r.sk, 0, `${k}: no Skip`); assert.ok(r.ends > r.d - 0.3, `${k} took ${r.ends} of ${r.d}s`); assert.match(r.cap, /tell another one\.$/);
        assert.deepEqual(s.errors, []); await s.ctx.close();
    }));
});

test('a save code opens the finished level on a second device; one left in the middle starts again', { timeout: 300000 }, async () => {
    // Her Home is checked as it will be once the lesson is open, whichever way it is today.
    const s = await member(await room('D'), LAPTOP), p = s.page; await s.ctx.route('**/data/modules-registry.json*', (r) => r.fulfill({ json: OPEN })); await open(p);
    await play(p, 1); await saved(s.uid, (x) => (x.done || {})[1], 'Level 1 is saved'); assert.match(await p.locator('.lv[data-n="1"]').innerText(), /Played/); await shot(p, 'level-1-done');
    await p.click('.lv[data-n="2"]'); await p.waitForTimeout(2500); await p.locator('.ab-bar .ab-tab[href="/"]').click(); await p.waitForURL(`${base}/`);
    await p.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 });
    // Home: its own row right after Skills Labs, five tiles, Level 1 done; none of it with the simulations.
    const rows = await p.evaluate(() => [...document.querySelectorAll('.sc-shelf h2')].map((h) => h.textContent));
    assert.equal(rows.indexOf('Your Move'), rows.indexOf('Skills Labs') + 1, rows.join(', '));
    const row = p.locator('.sc-shelf', { has: p.locator('h2', { hasText: /^Your Move$/ }) }); await p.waitForTimeout(1500); await row.scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
    assert.match(await row.innerText(), /A decision-making game/); assert.equal(await row.locator('[data-id^="your-move:"]').count(), 5);
    assert.match(await row.locator('[data-id="your-move:the-hand"]').innerText(), /Done/); assert.doesNotMatch(await row.locator('[data-id="your-move:the-price"]').innerText(), /Done/);
    await axe(p, 'student Home'); await shot(p, 'student-home');
    await p.evaluate(() => window.agDash.openSave('save')); await p.locator('[data-a="u13"]').click(); await p.fill('#save-name', 'Uat-Test'); await p.locator('[data-a="mkcode"]').click();
    await p.locator('#big-code').waitFor({ timeout: 30000 }); const code = (await p.locator('#big-code').innerText()).trim();
    const two = await member(await room('D2'), size(SIZES.phone)), q = two.page; await q.goto(`${base}/`); await q.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 });
    await q.evaluate(() => window.agDash.openSave('have')); await q.fill('#have-code', code); await q.locator('[data-a="open"]').click();
    await q.waitForFunction((id) => window.agDash && window.agDash.saveState === 'code' && window.AuthCore.auth.currentUser.uid === id, s.uid, { timeout: 30000 });
    await open(q); await until(async () => /Played/.test(await q.locator('.lv[data-n="1"]').innerText()), 'Level 1 says done on the second device');
    assert.doesNotMatch(await q.locator('.lv[data-n="2"]').innerText(), /Played/); await shot(q, 'second-device');
    // Every level is open, and Level 5 says to play the others first without standing in the way.
    assert.ok(await q.locator('#last').isVisible()); assert.equal(await q.locator('.lv:disabled').count(), 0);
    assert.deepEqual([...s.errors, ...two.errors], []); await s.ctx.close(); await two.ctx.close();
});

test('a teacher assigns one level, and only that level is asked for; the report; Present mode', { timeout: 400000 }, async () => {
    const CODE = `YMT${RUN}`, T = await teacher('uat-test-ym', [CODE], LAPTOP, { assignedSims: [] }), t = T.page, cls = async () => (await D(`classrooms/${CODE}`).get()).data();
    const ready = () => t.waitForFunction(() => window.agTeacher && window.agTeacher.ready && window.agShowcase, null, { timeout: 30000 });
    await t.goto(`${base}/?live=preview#home`); await t.reload(); await ready(); await t.waitForTimeout(800);
    const rows = await t.evaluate(() => [...document.querySelectorAll('.sc-shelf h2')].map((h) => h.textContent));
    assert.equal(rows.indexOf('Your Move'), rows.indexOf('Skills Labs') + 1, rows.join(', '));
    await t.evaluate(() => window.agShowcase.teacherHooks().openDetail('your-move:the-price')); await t.locator('[data-t="assign"][data-tid="your-move:the-price"]').first().waitFor(); await axe(t, 'the level\'s page'); await shot(t, 'teacher-level');
    await t.locator('[data-t="assign"][data-tid="your-move:the-price"]').first().click(); await t.waitForSelector('[data-asuse="the-price"][aria-pressed="true"]'); await axe(t, 'the Assign sheet'); await shot(t, 'teacher-assign'); await t.click('[data-asdone]');
    await until(async () => { const c = await cls(); return (c.assignedSims || []).includes(ID) && (c.assignedMode || {})[ID] === 'the-price'; }, 'one level is assigned');
    // A student in the class is asked for that level only, and it opens there.
    const s = await member(CODE, LAPTOP), p = s.page, items = () => p.evaluate(async ([c, u]) => (await (await import('/js/classroom-join.js')).loadAssignedItems(c, u)).items.map((i) => [i.id, i.name, i.url]), [CODE, s.uid]);
    await p.goto(`${base}/`); await p.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 });
    assert.deepEqual(await items(), [[ID, 'Your Move: The Price', `${URL_}?level=the-price`]]);
    await until(() => p.evaluate(() => [...document.querySelectorAll('.sc-shelf')].some((x) => /From Ms\. Rivera/.test(x.textContent) && x.querySelectorAll('[data-id^="your-move"]').length === 1 && x.querySelector('[data-id="your-move:the-price"]'))), 'Home asks for The Price only'); await shot(p, 'student-asked');
    await p.goto(`${base}${URL_}?level=the-price`); assert.equal(await p.locator('#play').innerText(), 'Play Level 2'); await p.click('#play'); await p.waitForFunction(() => document.querySelector('#cover').hidden); await play(p, 2, { from: 'here' });
    await saved(s.uid, (x) => (x.done || {})[2], 'Level 2 is saved'); await p.waitForTimeout(1200);
    const say = () => t.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' ')), has = (re) => until(async () => re.test(await say()), `the report says ${re}`);
    await t.reload(); await ready(); await t.evaluate((id) => window.agTeacher.openReport(id), ID);
    await has(/Which levels each student finished/); await has(/1 of 1 right/); await has(/1 of 1 opened it, 1 finished The Price/); await axe(t, 'the report'); await shot(t, 'report');
    assert.doesNotMatch(await say(), /reached the last step|big job|Quick check/);
    assert.deepEqual(await t.evaluate(() => [...document.querySelectorAll('[data-levels] tbody tr')].map((r) => [...r.children].slice(1).map((c) => c.textContent))), [['—', 'Finished', '—', '—', '—']]);
    // The whole game takes its place, from another level's tile.
    await t.goto(`${base}/?live=preview#home`); await t.reload(); await ready(); await t.waitForTimeout(800);
    await t.evaluate(() => window.agShowcase.teacherHooks().openDetail('your-move:the-hand')); await t.locator('[data-t="assign"][data-tid="your-move:the-hand"]').first().click(); await t.click('[data-asuse=""]');
    assert.match(await t.locator('dialog', { has: t.locator('#sc-as-t') }).innerText(), /takes the place of what's assigned now: Your Move: The Price/); await t.click('[data-asdone]');
    await until(async () => { const c = await cls(); return (c.assignedSims || []).includes(ID) && !(c.assignedMode || {})[ID]; }, 'the whole game is assigned');
    await until(async () => (await items())[0][2] === URL_, 'the student is asked for all of it');
    // Present mode, from her own signed-in browser: it waits for the class, and saves and sends nothing about the play.
    await t.goto(`${base}${URL_}?level=the-hand#present`); await t.waitForFunction(() => document.body.classList.contains('present'), null, { timeout: 30000 });
    await t.click('#play'); await t.waitForFunction(() => document.querySelector('#cover').hidden); await play(t, 1, { from: 'here', look: (n) => clean(t, `Present: ${n}`) }); await shot(t, 'present-end'); await t.waitForTimeout(1200);
    const ev = await events(T.uid), hers = (await record(T.uid)) || {};
    assert.ok(ev.some((e) => e.event === 'present_mode'), 'Present mode used is known'); assert.deepEqual(ev.filter((e) => /^sim_(round|check|finish)$/.test(e.event)), []); assert.equal(hers.state, undefined);
    assert.deepEqual([...T.errors, ...s.errors], []); await T.ctx.close(); await s.ctx.close();
});

test('hidden: no page names it to a visitor, a student or another teacher, and a UAT-TEST teacher finds it with ?live=preview', { timeout: 200000 }, async () => {
    if (!ROW.hidden) return;
    const CODE = await room('H'), [v, s, T, U] = [await device(LAPTOP), await member(CODE, LAPTOP), await teacher('ym_other', [`YMO${RUN}`], LAPTOP), await teacher('uat-test-ymh', [`YMU${RUN}`], LAPTOP)];
    const names = (p) => p.evaluate(() => /your-move|Your Move/.test(document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '')));
    for (const u of ['/simulations/', '/jsh/', '/for-teachers/', '/for-teachers/standards/', '/educational-games/', '/help/', '/how-i-build/', '/about/']) { await v.page.goto(`${base}${u}`); await v.page.waitForTimeout(900); assert.equal(await names(v.page), false, `a visitor on ${u}`); }
    for (const x of [v, s, T, U]) for (const q of ['', '?live=preview']) {
        await x.page.goto(`${base}/${q}#home`); await x.page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 }); await x.page.waitForTimeout(1500);
        for (const h of ['#simulations', '#labs', '#games', '#home']) { await x.page.evaluate((k) => { location.hash = k; }, h); await x.page.waitForTimeout(250); if (x !== U || !q) assert.equal(await names(x.page), false, `${[v, s, T, U].indexOf(x)} ${h} ${q}`); }
    }
    assert.equal(await U.page.locator('.sc-shelf', { has: U.page.locator('h2', { hasText: /^Your Move$/ }) }).locator('[data-id^="your-move:"]').count(), 5, 'a UAT-TEST teacher sees the five tiles');
    await v.page.goto(`${base}${URL_}`); assert.equal(await v.page.getAttribute('meta[name="robots"]', 'content'), 'noindex');
    assert.deepEqual([v, s, T, U].flatMap((x) => x.errors), []); await Promise.all([v, s, T, U].map((x) => x.ctx.close()));
});
