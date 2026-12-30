// ESPAÑOL, LEVEL 1, TAUGHT LIVE (AA-268, L1U1-C), THE WALK: the real pages, a live class of Week 1, against the LOCAL Firebase
// emulators.
//
//   npm run test:nivel-1-live-walk
//
//   1. A whole class on devices: a traveler alone in the lobby, the film, a split vote, the talk, the second vote, the scene
//      playing on, all four votes, the partner step, then the first practice day alone. No vote reaches a student's own work.
//   2. A class with no devices, by raised hands, on a small board, start to end.
//   3. Thirty students at once: every count right, two drop and come back, nobody's name or pick anywhere it shouldn't be.
//   4. A class that ends early: each student gets what the class didn't reach, on their own.
//   5. The button: "Teach Week 1 live" in the Week 1 band and on the landing page, at five sizes, over nothing, moving nothing.
// Skips (does not fail) without Playwright or the emulator. LIVE_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { skip, setUp, tearDown, base, db, APP, RUN, D, teacher, member, tap, seatSays, boardSays, shot, axe, until, counted, live, ballots, nameless, boardEnd, privateView } from './helpers/live-walk.mjs';
import { play } from './helpers/nivel-1-play.mjs';

before(async () => { if (!skip) await setUp(); });
after(tearDown);
const URL_ = '/espanol/nivel-1/', ID = 'espanol-n1-u1', ASSIGNED = { assignedSims: [], assignedModules: [], assignedStories: [ID] };
const BOARD = { width: 1366, height: 768 }, SMALL = { width: 1000, height: 560 }, SEAT = { width: 390, height: 844 };
const state = async (uid) => JSON.parse(((await D(`users/${uid}/module_progress/${ID}`).get()).data() || {}).state || '{}');
const events = async (uid) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((d) => d.data()).filter((e) => e.module === ID);
const fast = (d) => d.page.evaluate(() => { st.fast = true; P.auto = false; });   // the course's own test speed
const STOPS = ['cassandra', 'victoria', 'daniela', 'ana'], RIGHT = { cassandra: 'llamo', victoria: 'nice', daniela: 'gusto', ana: 'llamo' };
// Nothing on the board is cut off: no part of either side is taller or wider than its box, and the button is on screen.
async function fits(page, label) {
    const bad = await page.evaluate(() => {
        const out = [], b = document.querySelector('#ll-board');
        for (const q of ['#ll-body', '#ll-scene', '#ll-foot', '.ll-bar']) { const e = b.querySelector(q); if (e.checkVisibility() && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) out.push(`${q} ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`); }
        for (const e of b.querySelectorAll('button')) { if (!e.checkVisibility()) continue; const r = e.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1) out.push(`off the screen: ${e.textContent.trim()}`); }
        return out;
    });
    assert.deepEqual(bad, [], `${label}: cut off`);
}
const look = async (page, name) => { await fits(page, name); await axe(page, name); await nameless(page, name); await shot(page, name.replace(/\W+/g, '-')); };
// The back row can read it (William, 2026-12-28): the question and the choices, in pixels.
const big = async (page, least, label) => { const px = await page.evaluate(() => ['.lk-q', '.lk-big li>span'].map((q) => parseFloat(getComputedStyle(document.querySelector(`#ll-body ${q}`)).fontSize))); assert.ok(px[1] >= least && px[1] <= 30 && px[0] >= px[1], `${label}: question ${px[0]}px, choices ${px[1]}px, at least ${least}`); };
const openVote = async (t, n) => { await t.waitForFunction(() => { const b = document.querySelector('#lk-vote'); return b && !b.disabled; }, null, { timeout: 90000 }); await t.click('#lk-vote'); await t.waitForSelector('#lk-show'); };

test('a live class: a traveler, four votes, a partner, then the first practice day alone', { skip, timeout: 600000 }, async () => {
    const CODE = `N1A${RUN}`, T = await teacher('N1_live', [CODE], BOARD, ASSIGNED), t = T.page;
    const kids = await Promise.all([SEAT, SEAT, SEAT, BOARD, SEAT].map((size, i) => member(CODE, size, { light: i > 1 })));
    await t.goto(`${base}${URL_}`); await t.waitForSelector('[data-teach-live]'); await axe(t, 'the course, a teacher'); await shot(t, 'opening-teacher');
    await t.click('[data-teach-live]'); await t.waitForSelector('#lk-go'); await fast(T);
    await Promise.all(kids.map((k) => k.page.goto(`${base}${URL_}#live=${CODE}`)));
    await boardSays(t, '#lk-here', '5 students aboard'); await look(t, 'the lobby');
    const V = await privateView(T);

    // Their traveler, alone. The last one is still choosing when the class starts.
    await kids[0].page.waitForSelector('.lk-seat .tvc'); await axe(kids[0].page, 'the traveler, on a phone'); await shot(kids[0].page, 'seat-traveler'); await shot(kids[3].page, 'seat-traveler-laptop');
    for (const k of kids.slice(0, 4)) { await k.page.waitForSelector('.lk-seat .tvc'); await k.page.click('.lk-seat .tvc[data-t="katy"]'); await k.page.click('.lk-seat [data-ok]'); await seatSays(k, /You're in/); }
    await t.click('#lk-go');

    const vote = async (picks, round) => {
        await until(async () => { const r = await live(CODE); return r.phase === 'vote' && r.round === round; }, 'the vote is open');
        const r = await live(CODE);
        await Promise.all(kids.map(async (k, i) => { await k.page.waitForFunction((rd) => document.querySelector('.lk-opts') && /Vote again/.test(document.querySelector('#lk-scr').textContent) === (rd === 2), round, { timeout: 30000 }); await tap(k, 'ABC'[r.order[r.stopId].indexOf(picks[i])]); }));
        await boardSays(t, '#lk-n', '5 of 5 answered'); await big(t, 28, `the vote at ${BOARD.width}, round ${round}`);
    };
    for (const [n, id] of STOPS.entries()) {
        const right = RIGHT[id];
        await t.waitForSelector('#ll-scene .n1h > *'); assert.equal(await t.isDisabled('#lk-vote'), true, 'the vote waits for the film');
        await t.waitForTimeout(700); await look(t, `${n + 1} film`); if (!n) await seatSays(kids[4], /Eyes on the board/);
        await V.says('.lv-notes', ['asking him something', 'Look at her hand', 'Listen first', 'heard a question like this'][n]);
        assert.doesNotMatch(await t.textContent('#ll-board'), /asking him something|Look at her hand|Listen first|heard a question like/, 'what the teacher could say is not on the board');
        await openVote(t); assert.equal((await live(CODE)).stopId, id);
        assert.equal(await t.locator('#ll-board .vq:not([hidden])').count(), 0, 'the video asks nothing itself');
        const others = { cassandra: ['dias', 'gusto'], victoria: ['bye', 'night'], daniela: ['llamo', 'llamas'], ana: ['gusto', 'dias'] }[id];
        await vote([right, others[0], others[1], right, others[0]], 1);
        assert.equal(await t.locator('.n1-ear').count(), 0, 'no choice can be heard before the answer'); assert.equal(await t.locator('.n1-hear').count(), 1, 'the question can');
        await t.click('.n1-hear'); await look(t, `${n + 1} vote`); await axe(kids[0].page, `vote ${n + 1} on a phone`); await shot(kids[0].page, `seat-${n + 1}-vote`);
        await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); assert.equal((await counted(CODE, id, 'r1')).counts[id].r1[right], 2); await look(t, `${n + 1} split`);
        assert.doesNotMatch(await t.textContent('#ll-body'), /That’s it|✓/, 'nothing gives the answer away');
        await t.click('#lk-talk'); await seatSays(kids[1], /Talk it over/); if (!n) await look(t, 'the talk'); await t.click('#lk-again');
        await vote([right, right, right, right, others[1]], 2); await t.click('#lk-show'); await t.waitForSelector('#lk-check'); await counted(CODE, id, 'r2'); await t.click('#lk-check');
        await t.waitForSelector('#lk-next'); await t.waitForSelector('#ll-scene .n1h > *'); await t.waitForTimeout(600); await look(t, `${n + 1} answer`);
        assert.equal(await t.locator('.n1-ear').count(), id === 'victoria' ? 0 : 3, 'now each Spanish choice can be heard');
        if (!n) { await axe(kids[0].page, 'the answer on a phone'); await shot(kids[0].page, 'seat-answer'); }
        await t.click('#lk-next');
    }
    // Off the screen.
    await t.waitForSelector('.n1-say'); await look(t, 'say it to a person'); await seatSays(kids[0], /Eyes up.*Find a partner/); await axe(kids[0].page, 'find a partner'); await shot(kids[0].page, 'seat-partner');
    await V.says('.lv-line', 'With a partner'); await V.says('.lv-notes', 'Say it after the voice'); await V.axe('with a partner'); await V.shot('private-partner');
    assert.equal(await t.locator('.n1-line').count(), 4); assert.equal(await t.locator('#ll-board :is(input,textarea)').count(), 0); assert.equal(await kids[0].page.locator('.lk-seat :is(input,textarea,button)').count(), 0, 'nobody is asked for a name');
    // On their own: the first practice day.
    await t.click('#lk-next'); await t.waitForSelector('#lk-pace'); await look(t, 'on their own');
    const k = kids[0]; await k.page.waitForFunction(() => !document.documentElement.classList.contains('lk-seated') && window.AT === 'h1', null, { timeout: 30000 });
    await kids[4].page.waitForFunction(() => window.AT === 'nom', null, { timeout: 30000 });   // never picked one: that comes first
    await k.page.evaluate(() => { st.fast = true; P.auto = false; }); await shot(k.page, 'solo-start'); await axe(k.page, 'the first practice day');
    await play(k.page, 'h1'); assert.deepEqual(await k.page.evaluate(() => ({ ...P.ask })), {}, 'a class is never asked what it thought');
    await boardSays(t, '#lk-pace', 'Finished1'); await V.says('.lv-line', '1 of 5 finished');
    await until(async () => { const x = await state(k.uid); return (x.days || []).length === 1; }, 'the practice day is saved');
    const s = await state(k.uid), ev = await events(k.uid);
    assert.deepEqual(s.live, STOPS); assert.deepEqual(Object.keys(s.done || {}), [], 'a vote never finishes a stop, and Práctica takes four days'); assert.deepEqual([s.first, s.cans, s.cp], [{}, {}, {}], 'nor counts as a first try, or ticks the passport');
    assert.deepEqual(ev.filter((e) => ['curso_answer', 'curso_check', 'module_complete'].includes(e.event)), [], 'no answer is sent for a vote');
    // Their path: the video and the story say the class did them, and both still open.
    assert.match(await k.page.getAttribute('[data-go="v1"]', 'aria-label') || await k.page.textContent('[data-s="v1"]'), /done with your class/); await shot(k.page, 'path-after');
    await k.page.click('[data-go="v1"]'); await k.page.waitForSelector('.vbig'); await axe(k.page, 'the video, still open');
    await t.click('#lk-end'); await boardEnd(t); await look(t, 'the end'); assert.match(await t.textContent('.mc-end'), /Me llamo….*Two words, and you can meet anyone\./);
    await until(async () => (await ballots(CODE)).length === 0, 'every ballot is deleted');
    await V.says('h3', 'Your report'); await V.axe('the report');
    for (const x of [T, ...kids]) assert.deepEqual(x.errors, []);
    await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});

test('raised hands: a whole class with no devices, on a small board', { skip, timeout: 420000 }, async () => {
    const CODE = `N1B${RUN}`, T = await teacher('N1_hands', [CODE], SMALL, ASSIGNED), t = T.page;
    await t.goto(`${base}${URL_}#teach`); await t.waitForSelector('#lk-go'); await fast(T); await look(t, 'small the lobby'); await t.click('#lk-go');
    for (const [n, id] of STOPS.entries()) {
        await t.waitForSelector('#ll-scene .n1h > *'); await t.waitForTimeout(500); await look(t, `small ${n + 1} film`);
        if (n % 2) { await t.click('.n1-skip'); await t.click('#lk-vote'); } else await openVote(t);
        await t.waitForSelector('#lk-count'); await big(t, 20, `small ${n + 1} vote`); await look(t, `small ${n + 1} vote`); await t.click('#lk-count');
        for (let i = 0; i < 3; i++) await t.locator('#lk-hands input').nth(i).fill(String([12, 6, 4][i]));
        await big(t, 18, `small ${n + 1} hands`); await look(t, `small ${n + 1} hands`); await t.click('#lk-show'); await t.waitForSelector('#lk-check'); await look(t, `small ${n + 1} counts`);
        assert.equal((await counted(CODE, id, 'r1')).counts[id].hands[0], 1); await t.click('#lk-check'); await t.waitForSelector('#lk-next'); await t.waitForTimeout(500); await look(t, `small ${n + 1} answer`); await t.click('#lk-next');
    }
    await t.waitForSelector('.n1-say'); await look(t, 'small say it to a person'); for (let i = 0; i < 4; i++) await t.locator('.n1-line').nth(i).click();
    // A reload mid-class lands in the same place.
    await t.reload(); await t.waitForSelector('.n1-say');
    await t.click('#lk-next'); await t.waitForSelector('#lk-end'); await look(t, 'small on their own'); await t.click('#lk-end'); await boardEnd(t); await look(t, 'small the end');
    assert.deepEqual(T.errors, []); await T.ctx.close();
});

test('the class ends early: each student does the rest on their own, and a reload never plays without a press', { skip, timeout: 420000 }, async () => {
    const CODE = `N1C${RUN}`, T = await teacher('N1_early', [CODE], BOARD, ASSIGNED), t = T.page, k = await member(CODE, SEAT);
    await t.goto(`${base}${URL_}#teach`); await t.waitForSelector('#lk-go'); await fast(T); await k.page.goto(`${base}${URL_}#live=${CODE}`); await boardSays(t, '#lk-here', '1 student aboard');
    await k.page.click('.lk-seat .tvc[data-t="ana"], .lk-seat .tvc'); await k.page.click('.lk-seat [data-ok]'); await t.click('#lk-go');
    for (const id of STOPS.slice(0, 2)) {
        await t.click('.n1-skip'); await t.click('#lk-vote'); await t.click('#lk-count'); await t.locator('#lk-hands input').first().fill('9'); await t.click('#lk-show'); await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.waitForSelector('#lk-next');
        if (id === 'victoria') { await t.reload(); await t.waitForSelector('#lk-next'); await t.waitForSelector('#ll-scene .n1h > *'); await t.waitForTimeout(1500); await shot(t, 'after-a-reload'); }
        await t.click('#lk-next');
    }
    await t.click('button[data-lk="own"]'); await t.waitForSelector('#lk-pace');
    await k.page.waitForFunction(() => window.AT === 'e1', null, { timeout: 30000 });   // the class did the video, not the story
    await k.page.evaluate(() => { st.fast = true; P.auto = false; }); await boardSays(t, '#lk-pace', 'Catching up on the story1');
    await play(k.page, 'e1', { stop: () => false, look: async (key) => { if (/^h1/.test(key)) await boardSays(t, '#lk-pace', 'Practicing1'); } });
    assert.deepEqual(await k.page.evaluate(() => ({ ...P.ask })), {}, 'nor a student who came late');
    await until(async () => ((await state(k.uid)).days || []).length === 1, 'saved');
    const s = await state(k.uid); assert.deepEqual(s.live, ['cassandra', 'victoria']); assert.deepEqual(Object.keys(s.done), ['e1'], 'the story, done alone, is theirs');
    await t.click('#lk-end'); await boardEnd(t);
    // Class over, they keep going: the path is theirs, with no board over it.
    assert.equal(await k.page.locator('.lk-seat').count(), 0);
    for (const x of [T, k]) assert.deepEqual(x.errors, []);
    await T.ctx.close(); await k.ctx.close();
});

test('thirty students at once: every count right, two drop and come back, no name or pick where it should not be', { skip, timeout: 420000 }, async () => {
    const CODE = `N1D${RUN}`, N = 30, T = await teacher('N1_load', [CODE], BOARD, ASSIGNED), t = T.page, kids = [];
    for (let i = 0; i < N; i += 6) kids.push(...await Promise.all(Array.from({ length: 6 }, () => member(CODE, SEAT, { light: true }))));
    await t.goto(`${base}${URL_}#teach`); await t.waitForSelector('#lk-go'); await fast(T);
    for (let i = 0; i < N; i += 10) await Promise.all(kids.slice(i, i + 10).map((k) => k.page.goto(`${base}${URL_}#live=${CODE}`)));
    await boardSays(t, '#lk-here', '30 students aboard', 60000); await look(t, 'thirty the lobby');
    const V = await privateView(T); await V.says('.lv-line', '30 of 30 here');
    await t.click('#lk-go'); await t.click('.n1-skip'); await t.click('#lk-vote'); await t.waitForSelector('#lk-show');
    const landed = (letters, round) => until(async () => { const b = new Map((await ballots(CODE)).map((x) => [x.id, x.data()])); return kids.every((k, i) => { const x = b.get(k.uid); return x && x.round === round && x.pick === letters[i]; }); }, `every vote ${round} is in`);
    const want = (r, letters) => { const o = r.order.cassandra, out = Object.fromEntries(o.map((c) => [c, 0])); letters.forEach((l) => { out[o['ABC'.indexOf(l)]] += 1; }); return out; };
    const p1 = kids.map((k, i) => 'ABC'[i % 3]);
    await Promise.all(kids.map(async (k, i) => { await k.page.waitForSelector('.lk-opts'); if (i % 4 === 0) await tap(k, 'ABC'[(i + 1) % 3]); await tap(k, p1[i]); }));
    await boardSays(t, '#lk-n', '30 of 30 answered', 60000); await landed(p1, 1); await V.secret(t); await nameless(t, 'thirty votes');
    for (const i of [4, 11]) { await kids[i].ctx.setOffline(true); await seatSays(kids[i], /Reconnecting/); }
    await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); let r = await counted(CODE, 'cassandra', 'r1'); assert.deepEqual(r.counts.cassandra.r1, want(r, p1), 'the counts are the taps, dropped students included'); await look(t, 'thirty split');
    await t.click('#lk-talk'); for (const i of [4, 11]) { await kids[i].ctx.setOffline(false); await seatSays(kids[i], /Talk it over/); }
    await t.click('#lk-again'); const p2 = kids.map((k, i) => (i % 6 ? 'A' : 'B'));
    await Promise.all(kids.map(async (k, i) => { await seatSays(k, /Vote again/); await tap(k, p2[i]); }));
    await boardSays(t, '#lk-n', '30 of 30 answered', 60000); await landed(p2, 2); await t.click('#lk-show'); await t.waitForSelector('#lk-check');
    r = await counted(CODE, 'cassandra', 'r2'); assert.deepEqual(r.counts.cassandra.r2, want(r, p2)); assert.deepEqual(r.counts.cassandra.r1, want(r, p1), 'the first vote is kept beside it');
    const kept = (await D(`classrooms/${CODE}/live_results/${r.run}`).get()).data(); assert.deepEqual([kept.counts, kept.here], [r.counts, 30]);
    assert.doesNotMatch(JSON.stringify(kept), new RegExp(kids.map((k) => k.uid).join('|')), 'no student id in what is kept');
    await t.click('#lk-check'); await t.waitForSelector('#lk-next');
    await t.click('button[data-lk="own"]'); await boardSays(t, '#lk-pace', 'Catching up on the story30', 60000); await look(t, 'thirty on their own');   // nobody picked a traveler, and the class did one vote
    await t.click('#lk-end'); await boardEnd(t); await until(async () => (await ballots(CODE)).length === 0, 'every ballot is deleted');
    for (const x of [T, ...kids]) assert.deepEqual(x.errors, []);
    await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});

test('the teacher\'s button: in the Week 1 band and on the landing page, over nothing, and nothing moves for it', { skip, timeout: 300000 }, async () => {
    const CODE = `N1D${RUN}`, T = await teacher('N1_button', [CODE], BOARD, ASSIGNED), t = T.page, kid = await member(CODE, SEAT);
    const at = (page, screen) => page.evaluate((path) => {
        if (path) { P.hi = 1; P.tr = 'jose'; for (const p of PIE) if (path === 'done') P.done[p[0]] = 1; CURSO.go('path'); }
        scrollTo(0, 0); const m = document.querySelector('main'), b = m.querySelector('[data-teach-live]'), all = [...m.querySelectorAll('*')].filter((e) => !e.closest('.ts')), rects = () => JSON.stringify(all.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
        // no strip above the course: it starts where the site's bar ends
        const gap = m.getBoundingClientRect().top + scrollY - (document.querySelector('.ab-bar').getBoundingClientRect().bottom + scrollY);
        if (!b) return { gap };
        const r = b.getBoundingClientRect(), over = [], w = document.createTreeWalker(m, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const n = w.currentNode; if (b.contains(n) || !n.data.trim() || !n.parentElement.checkVisibility()) continue; const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) if (q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) over.push(n.data.trim()); }
        const was = rects(), home = b.parentNode; b.remove(); const still = rects() === was; home.append(b);
        return { gap, words: b.textContent, h: Math.round(r.height), over, still, band: !!b.closest('.tw'), wide: r.right <= innerWidth && r.left >= 0 };
    }, screen);
    for (const size of [BOARD, SMALL, SEAT, { width: 820, height: 1180 }, { width: 320, height: 640 }]) {
        const name = `${size.width}`;
        await t.setViewportSize(size); await t.goto(`${base}${URL_}`); await t.waitForSelector('.way'); await t.evaluate(() => { CURSO.go('how'); }); await t.waitForSelector('main .ld [data-teach-live]');   // a teacher starts on the weeks, all open (docs/open-view.md)
        assert.deepEqual(await at(t, ''), { gap: 0, words: 'Teach Week 1 live', h: 44, over: [], still: true, band: false, wide: true }, `the landing page at ${name}`); await axe(t, `the landing page at ${name}`); await shot(t, `button-landing-${name}`);
        for (const s of ['path', 'done']) { assert.deepEqual(await at(t, s), { gap: 0, words: 'Teach Week 1 live', h: 44, over: [], still: true, band: true, wide: true }, `${s} at ${name}`); await axe(t, `${s} at ${name}`); await shot(t, `button-${s}-${name}`); }
    }
    // It opens the class from the band, folded or not, and a lesson in between doesn't lose it.
    await t.setViewportSize(BOARD); await t.evaluate(() => { CURSO.go('pal'); }); await t.waitForSelector('.pal'); await t.evaluate(() => { CURSO.go('path'); });
    await t.click('.tw [data-teach-live]'); await t.waitForSelector('#lk-go');
    await kid.page.goto(`${base}${URL_}`); await kid.page.waitForSelector('.ld'); await kid.page.waitForTimeout(1500); assert.deepEqual(await at(kid.page, 'path'), { gap: 0 }, 'a student has no button and no strip');
    for (const x of [T, kid]) { assert.deepEqual(x.errors, []); await x.ctx.close(); }
});
