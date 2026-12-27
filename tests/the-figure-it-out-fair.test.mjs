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
