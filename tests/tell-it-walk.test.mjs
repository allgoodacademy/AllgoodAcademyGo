// WHAT DID YOU JUST TELL IT? (AA-216, WT1), one student alone: the real page in a browser, against the LOCAL emulators.
//
//   npm run test:tell-it-walk
//
//   three sizes      a careful, an average and a struggling student each finish; axe on every kind of screen; nothing
//                    cut off or scrolling sideways; each skill result is the one their Monday earned, saved and sent.
//   keyboard         the whole lesson with focus and Enter, and focus never falls off the page.
//   motion on        once with the animations running.
//   Jodi's voice     every line on the screen is the clip's words; Listen, Read, Hear and the speaker; no clips, no buttons.
//   her place        leaves in part 3 through the site nav; Home says so; "Keep going" opens part 3; done once, a replay is practice.
//   a teacher        assigns it, sees who finished and each skill; her own look around keeps no place or answers.
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, shot, until, teacher, member, listening } from './helpers/live-walk.mjs';
import { play, events, checksOf } from './helpers/tell-it-play.mjs';

const ID = 'what-did-you-just-tell-it', URL_ = `/simulations/${ID}/`;
const SIZES = [LAPTOP, { width: 1000, height: 560 }, { width: 390, height: 844 }];
const WANT = { careful: { 'mon-details': 1, 'mon-enough': 1, 'mon-friends': 1 }, struggling: { 'mon-details': 0, 'mon-enough': 0, 'mon-friends': 0 } };
before(async () => { if (!skip) await setUp(); });
after(tearDown);

const SAYS = Object.fromEntries(JSON.parse(readFileSync(new URL('../scripts/tell-it-jodi-lines.json', import.meta.url), 'utf8')).lines.map((l) => [l.id, l.text]));
// The clip that goes with the screen says what the screen says: all of it, or what follows a number.
const inHerWords = async (page, seen) => { const l = await page.evaluate(() => { const r = document.querySelector('#stage .sp'); return r && { id: r.dataset.line, say: document.querySelector('#say').textContent, hear: !!r.querySelector('.hear').getClientRects().length }; }); if (!l) return; assert.ok(SAYS[l.id], `a line for "${l.say}"`); assert.ok(l.say.endsWith(SAYS[l.id]), `${l.id}: the screen says "${l.say}"`); assert.ok(l.hear, `${l.id}: Hear is there`); seen?.add(l.id); };
const record = async (uid) => (await D(`users/${uid}/module_progress/${ID}`).get()).data();
const open = async (page) => { await page.goto(`${base}${URL_}`); await page.waitForSelector('#next'); };
const finished = async (uid) => { await until(async () => ((await record(uid)) || {}).completed === true, 'the finish is saved'); return record(uid); };
const firsts = (r) => Object.fromEntries(Object.entries(JSON.parse(r.state).first).map(([k, v]) => [k, v[0]]));

for (const size of SIZES) {
    test(`careful, average and struggling all finish (${size.width}x${size.height})`, { skip, timeout: 300000 }, async () => {
        const CODE = `TW${size.width}${RUN}`;
        await D(`classrooms/${CODE}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() });
        await Promise.all(['careful', 'average', 'struggling'].map(async (kind) => {
            const s = await member(CODE, size), seen = new Set();
            await open(s.page);
            await play(s.page, kind, { look: async (page, st, n) => {
                assert.deepEqual(st.wide, [], `${kind} at ${size.width}, tap ${n}: ${st.say}`);
                await inHerWords(page);
                // One axe run per kind of screen: what is on it, not which words.
                const sig = [st.cut > 0, st.k.length > 0, st.send, st.ans > 0, st.fix > 0, st.btn.join(), st.o > 0, st.seg > 0, st.end, st.title].join();
                if (seen.has(sig)) return; seen.add(sig);
                await page.waitForTimeout(120);   // the chat has finished opening
                await axe(page, `${kind} at ${size.width}: ${st.say || 'chat'} ${sig}`); await shot(page, `solo-${size.width}-${kind}-${seen.size}`);
            } });
            await s.page.waitForSelector('#ag-rating', { timeout: 20000 });
            await axe(s.page, `${kind}'s ending at ${size.width}`); await shot(s.page, `solo-${size.width}-${kind}-ending`);
            const evs = await events(s.page), got = checksOf(evs), rec = await finished(s.uid);
            assert.ok(Object.values(got).every((x) => x[1] === true), 'the first Monday is the first try');
            assert.deepEqual(firsts(rec), Object.fromEntries(Object.entries(got).map(([k, v]) => [k, v[0]])));
            if (WANT[kind]) assert.deepEqual(firsts(rec), WANT[kind], kind);
            assert.deepEqual([rec.step, rec.stepsTotal], [5, 5]);
            for (const n of ['sim_start', 'sim_finish']) assert.equal(evs.filter((e) => e.ev === n).length, 1, n);
            assert.deepEqual(evs.filter((e) => e.ev === 'step').map((e) => e.meta.step), [1, 2, 3, 4, 5]);
            // A saved time (13 digits) can hold a 555 of its own, so times are taken out before looking for words.
            assert.doesNotMatch((JSON.stringify(evs) + rec.state).replace(/\b1\d{12}\b/g, 'TIME'), /Lincoln|Maya|555|Oak|Strings|jordan\.k|Devon|Theo|algebra|cells/i, 'ids and choices, never a word seen or sent');
            assert.equal(await s.page.locator('#present:visible, [data-teach-live]').count(), 0, 'a student has no teacher buttons');
            assert.deepEqual(s.errors, []); await s.ctx.close();
        }));
    });
}

test('the whole lesson by keyboard, and once with motion on', { skip, timeout: 400000 }, async () => {
    const CODE = `TWK${RUN}`; await D(`classrooms/${CODE}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() });
    const [k, m] = await Promise.all([member(CODE, LAPTOP), member(CODE, LAPTOP)]);
    await m.page.emulateMedia({ reducedMotion: 'no-preference' });
    await Promise.all([(async () => {
        await open(k.page);
        await play(k.page, 'average', { press: async (s) => { await k.page.focus(s); await k.page.keyboard.press('Enter'); },
            look: async (page, st) => { if (!st.title) await page.waitForFunction(() => document.activeElement !== document.body, null, { timeout: 2000 }).catch(() => assert.fail(`focus is lost: ${st.say} ${JSON.stringify(st)}`)); /* a screen change takes a few frames */ } });
    })(), (async () => { await open(m.page); await play(m.page, 'careful'); assert.deepEqual(firsts(await finished(m.uid)), WANT.careful); })()]);
    assert.deepEqual([k, m].flatMap((x) => x.errors), []); await Promise.all([k, m].map((x) => x.ctx.close()));
});

test("Jodi's voice: Listen, Read, Hear, the speaker, and no clips", { skip, timeout: 200000 }, async () => {
    const CODE = `TWV${RUN}`; await D(`classrooms/${CODE}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() });
    const [s, n] = await Promise.all([member(CODE, LAPTOP), member(CODE, LAPTOP)]), p = s.page;
    const now = () => p.evaluate(() => { const a = document.querySelector('#jodi-audio'); return { clip: a.paused ? '' : a.src.replace(/^.*tell-it\/|-[0-9a-f]{8}\.mp3$/g, ''), saved: localStorage.getItem('aa_jodi_voice'), on: document.querySelector('.snd')?.getAttribute('aria-pressed') }; });
    const says = (id) => until(async () => (await now()).clip === id, `she says ${id}`);
    await listening(s); await p.goto(`${base}${URL_}`); await p.waitForSelector('#vrow:not([hidden])'); assert.equal(await p.getAttribute('[data-vv="listen"]', 'aria-pressed'), 'true');
    // Listen: each screen says its own line, a new line stops the last, and she is quiet inside the app.
    await p.click('#next'); await says('meet-1'); await p.click('#next'); await says('meet-2'); await p.click('#next'); await p.waitForSelector('#comp .seg'); assert.equal((await now()).clip, '', 'quiet in the chat');
    await play(p, 'careful', { stop: (st) => /^Welcome back/.test(st.say) }); await until(async () => /^see-/.test((await now()).clip), 'she is back');
    // The speaker stops her and is remembered; Hear still plays the line, and stops it.
    await p.click('.snd'); assert.deepEqual(await now(), { clip: '', saved: 'read', on: 'false' });
    await p.click('.hear'); await until(async () => /^see-/.test((await now()).clip), 'Hear plays it'); await p.click('.hear'); assert.equal((await now()).clip, '');
    await p.click('#next'); await p.waitForSelector('#chk'); await p.waitForTimeout(300); assert.equal((await now()).clip, '', 'Read: nothing plays on its own'); await inHerWords(p);
    await p.click('.snd'); await says('who-ask'); assert.deepEqual((await events(p)).filter((e) => e.ev === 'audio_mode').map((e) => e.meta.mode), ['read', 'listen']);
    // The choice on the first screen, and a line that plays to its end.
    await until(async () => ((await record(s.uid)) || {}).step === 1, 'part 1 is saved');
    await open(p); await p.waitForSelector('#over'); await p.waitForSelector('#vrow:not([hidden])'); await p.click('[data-vv="read"]'); assert.equal((await now()).saved, 'read'); await axe(p, 'the voice choice'); await p.reload(); await p.waitForSelector('#vrow:not([hidden])'); assert.equal(await p.getAttribute('[data-vv="read"]', 'aria-pressed'), 'true');
    await p.click('#next'); await p.waitForSelector('.hear'); await p.click('.hear'); await p.waitForSelector('.sp.talking'); await p.waitForSelector('.sp:not(.talking)', { timeout: 20000 });
    // No clips: she is read, not heard, and nothing about sound shows.
    await n.page.route('**/audio/tell-it/manifest.json', (r) => r.fulfill({ status: 404, body: '' })); await open(n.page); await n.page.waitForTimeout(600); assert.equal(await n.page.isVisible('#vrow'), false);
    await n.page.click('#next'); await n.page.waitForSelector('#say'); assert.equal(await n.page.locator('.hear:visible, .snd:visible').count(), 0);
    assert.deepEqual(s.errors, []); await Promise.all([s, n].map((x) => x.ctx.close()));
});

test('leaves in part 3 and comes back to part 3; a replay is practice', { skip, timeout: 300000 }, async () => {
    const CODE = `TWP${RUN}`; await D(`classrooms/${CODE}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() });
    const s = await member(CODE, LAPTOP), p = s.page;
    const tile = async (re) => { await p.goto(`${base}/`); await p.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 }); await until(() => p.evaluate(([id, src]) => [...document.querySelectorAll(`[data-id="${id}"]`)].some((x) => new RegExp(src, 'i').test(x.textContent)), [ID, re.source]), `Home says ${re}`); };
    await open(p); await play(p, 'average', { stop: (st) => st.part >= 2 });
    await until(async () => ((await record(s.uid)) || {}).step === 2, 'two parts are saved');
    // NV1: out through the site nav, in the middle of a chat, as a student would.
    await p.locator('.ab-bar a[href="/"]:not(.ab-brand):visible').click(); await p.waitForURL(`${base}/`);
    await tile(/2 of 5/); await shot(p, 'home-keep-going');
    await open(p); await p.waitForSelector('#over'); assert.match(await p.textContent('#stage'), /Welcome back\. You're on part 3 of 5\./); await axe(p, 'coming back'); await shot(p, 'coming-back');
    await p.click('#next'); await p.waitForFunction(() => /Pick one to send/.test(document.querySelector('#root').textContent)); assert.equal(await p.getAttribute('#prog', 'aria-valuetext'), 'Part 3 of 5');
    // Two tabs of facts: what Tuesday left in memory is still there on Thursday.
    await play(p, 'average', { stop: (st) => st.part >= 3 && st.k.length > 0 }); assert.ok(Number(await p.textContent('#mem b')) > 0, "Tuesday's memory is still there");
    await play(p, 'average'); const one = await finished(s.uid);
    assert.match(await p.textContent('#stage'), /Tuesday, before the lesson/);
    await tile(/Done/);
    // Once more: it starts at the beginning, says practice, and changes nothing that counts.
    await open(p); await p.waitForTimeout(2500); assert.equal(await p.locator('#over').count(), 0);
    await play(p, 'careful'); assert.match(await p.textContent('#stage'), /Practice run\. Your first Monday is the one that counts\./);
    assert.ok(Object.values(checksOf(await events(p))).every((x) => x[1] === false)); await p.waitForTimeout(800);
    const two = await record(s.uid); assert.deepEqual([two.state, two.completed], [one.state, true]);
    // Start over from the ending goes to the first screen.
    await p.click('#a2'); await p.waitForSelector('#stage.title'); assert.equal(await p.locator('#over').count(), 0);
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('a teacher assigns it, sees who finished and each skill, and keeps no place of her own', { skip, timeout: 300000 }, async () => {
    const CODE = `TWT${RUN}`, T = await teacher('tell_assign', [CODE], LAPTOP, { assignedSims: [] }), t = T.page;
    await t.goto(`${base}/#class`); await t.waitForSelector('#btn-assign-several', { state: 'visible', timeout: 30000 });
    await t.waitForTimeout(1500);   // the class is still loading in
    await t.click('#btn-assign-several'); await t.waitForSelector(`#pane-assign [data-item="${ID}"]`, { state: 'visible' }); await t.click(`#pane-assign [data-item="${ID}"]`); await t.click('#btn-save-assign');
    await until(async () => ((await D(`classrooms/${CODE}`).get()).data().assignedSims || []).includes(ID), 'it is assigned');
    const kids = await Promise.all(['careful', 'average', 'struggling'].map(async (kind) => { const s = await member(CODE, LAPTOP, { light: true }); await open(s.page); await play(s.page, kind); await finished(s.uid); await s.page.waitForTimeout(1500); return s; }));
    const right = {}; for (const k of kids) for (const [i, v] of Object.entries(firsts(await record(k.uid)))) right[i] = (right[i] || 0) + v;
    await t.goto(`${base}/#home`); await t.reload(); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
    await t.evaluate((id) => window.agTeacher.openReport(id), ID);
    const has = (re) => until(async () => re.test((await t.evaluate(() => document.querySelector('main').innerText)).replace(/\s+/g, ' ')), `the report says ${re}`);
    await has(/3 of 3 opened it, 3 reached the last step/);
    for (const [k, label] of [['mon-details', 'Kept their own details out'], ['mon-enough', 'Gave the app enough to help'], ['mon-friends', "Kept a friend's details out"]]) await has(new RegExp(`${label} \\(${right[k]} of 3 right\\)`));
    await axe(t, 'the report'); await shot(t, 'report');
    await open(t); await t.waitForSelector('#present', { state: 'visible' }); await axe(t, "the teacher's first screen"); await shot(t, 'teacher-first-screen');
    await play(t, 'careful'); await t.waitForTimeout(1500);
    // Every simulation notes a finish for whoever finished it (/js/game-finish.js). Her place and answers are never kept.
    const hers = (await record(T.uid)) || {}; assert.deepEqual([hers.state, hers.step], [undefined, undefined], 'no place or answers of hers are saved');
    assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []); await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});
