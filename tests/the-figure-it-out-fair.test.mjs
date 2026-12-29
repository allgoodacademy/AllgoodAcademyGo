// The Figure-It-Out Fair: every question has one right answer, a made-up student who gets them right wins every ribbon, and
// the page keeps its promises (public/simulations/the-figure-it-out-fair/). Part of `npm test`. FAIR_RUNS=4000 goes deeper.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const M = createRequire(import.meta.url)('../public/simulations/the-figure-it-out-fair/model.js');
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), DIR = 'public/simulations/the-figure-it-out-fair/';
const [PAGE, ART, SITE, PLAY] = ['index.html', 'art.js', 'site.js', 'play.js'].map((f) => read(DIR + f));
const RUNS = Number(process.env.FAIR_RUNS || 400), IDS = M.BOOTHS.map((b) => b.id);

test('nine open booths, three bulbs each', () => {
    assert.equal(IDS.length, 9);
    for (const b of M.BOOTHS) { assert.ok(b.open, b.id); assert.equal(b.can.length, 3, b.id); }
});
test(`one right answer, no repeats, a reason for every wrong one (${RUNS} questions for each bulb and gold)`, () => {
    const r = M.rng(20261226);
    for (const id of IDS) for (let o = 0; o < 4; o++) {
        let used = new Set();
        for (let i = 0; i < RUNS; i++) {
            if (i % 50 === 0) used = new Set();
            const it = M.makeItem(id, r, o, used), at = `${id} ${o} ${it.id}`;
            if (!it.opts) { assert.ok(M.judgeMark(it, it.ans).ok, at); continue; }   // the folding questions a student marks
            assert.equal(it.opts.filter((x) => x.ok).length, 1, at);
            assert.equal(new Set(it.opts.map((x) => x.t ?? JSON.stringify(x.holes))).size, it.opts.length, `the same choice twice: ${at}`);
            for (const x of it.opts) assert.ok(x.ok || x.m, `no reason: ${at}`);
            if (id === 'npuzzle') for (const x of it.opts) { const e = { ...it.env, '?': x.v }; assert.equal(M.sideVal(it.L, e) === M.sideVal(it.R, e), !!x.ok, at); }
            if (id === 'fclass') { const c = M.common(it.trio); for (const x of it.opts) assert.equal(c.every((k) => M.shFeat(x.sh).includes(k)), !!x.ok, at); }
        }
    }
});
test('the voice: all ten explainers have a recording with a time for every line', () => {
    const A = new Function(`${SITE.slice(SITE.indexOf('const AUDIO = '))}; return AUDIO;`)();
    assert.deepEqual(Object.keys(A).sort(), ['welcome', ...IDS].sort());
    for (const id in A) {
        assert.ok(fs.statSync(new URL(`../public${A[id].src}`, import.meta.url)).size > 20000, id);
        assert.ok(A[id].starts.length > 2 && A[id].starts.length === A[id].ends.length, id);
        assert.ok(A[id].starts.every((s, i) => i === 0 || s > A[id].starts[i - 1]) && A[id].end >= A[id].starts.at(-1), id);
    }
});
test('nothing to type, no grown-ups page, no test names, and the voice button is on the page', () => {
    assert.doesNotMatch(PAGE + PLAY, /<input|<textarea|contenteditable/i);
    assert.doesNotMatch(PAGE + PLAY + ART, /grown-?ups|cogat|cognitive abilit/i);
    assert.match(PAGE, /id="snd"/);
    assert.doesNotMatch(PLAY, /(?<![\w.$])function open\(/, 'a global open() would replace window.open');
});
// Teach it live: three votes a booth, one for each bulb, always the same ones (class.js), and the report's own copy of them.
test('the class questions: each one worked out again, every wrong choice with a reason, and the report\'s copy is fresh', async () => {
    const { CLASS } = createRequire(import.meta.url)('../public/simulations/the-figure-it-out-fair/class.js'), { build } = await import('../scripts/build-fair-live.mjs');
    assert.equal(read('public/data/the-figure-it-out-fair-live.json'), build(), 'stale: npm run build:fair-live');
    assert.deepEqual(Object.keys(CLASS).sort(), [...IDS].sort());
    const same = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());
    for (const id of IDS) {
        assert.deepEqual(CLASS[id].stops.map((s) => s.it.obj), [0, 1, 2], id);
        for (const { q, head, it } of CLASS[id].stops) {
            const at = `${id}: ${q}`, right = it.opts.filter((o) => o.ok), wrong = it.opts.filter((o) => !o.ok);
            assert.equal(it.lesson, id); assert.equal(right.length, 1, at); assert.ok(wrong.length > 1 && wrong.every((o) => o.m), at); assert.ok(head && !/<|&/.test(q + head), at);
            assert.equal(new Set(it.opts.map((o) => o.t ?? JSON.stringify(o.holes))).size, it.opts.length, at);
            if (id === 'numbers') { const s = it.shown, j = s.slice(1).map((n, i) => n - s[i]), next = { steady: j[0], turns: j[j.length - 2], grow: j.at(-1) + (j[1] - j[0]) }[it.type]; assert.equal(Number(right[0].t), s.at(-1) + next, at); }
            if (id === 'nanalog') { const [k, a, b] = it.rt, f = (n) => (k === 'add' ? n + a : n * a + b); it.ins.forEach((n, i) => assert.equal(f(n), it.outs[i], at)); assert.equal(Number(right[0].t), f(it.ins.at(-1)), at); }
            if (id === 'npuzzle') for (const o of it.opts) { const e = { ...it.env, '?': o.v }; assert.equal(M.sideVal(it.L, e) === M.sideVal(it.R, e), !!o.ok, at); }
            if (id === 'fclass') { const c = M.common(it.trio); for (const o of it.opts) assert.equal(c.every((k) => M.shFeat(o.sh).includes(k)), !!o.ok, at); }
            if (id === 'shapes') { const flip = { T: ([x, y]) => [x, 4 - y], B: ([x, y]) => [x, 4 - y], L: ([x, y]) => [4 - x, y], R: ([x, y]) => [4 - x, y] }; let h = it.punches; for (const f of [...it.folds].reverse()) h = [...h, ...h.map(flip[f])]; same(right[0].holes.map(String), h.map(String)); }
        }
    }
    assert.doesNotMatch(read(`${DIR}live.js`), /\]\.(ask|watch)/, 'her notes are never on the board');
});
