// WHAT STUDENTS THOUGHT (2026-12-29): the thumb after an activity and the stars at the end of Español, Level 1's two units.
// The screens are /js/opina.js; the saving is each unit's js/site.js and AuthCore; the rules are firestore.rules #8
// (tests/firestore-rules.test.mjs); the walk is in tests/nivel-1*-walk.test.mjs. This holds the lists to each other, what
// site.js sends and to whom it never asks, and Insider's sums.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as OP from '../public/insider/opina.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const RULES = read('firestore.rules'), JS = read('public/js/opina.js');
const DIR = { 'espanol-n1-u1': 'public/espanol/nivel-1', 'espanol-n1-u2': 'public/espanol/nivel-1/unidad-2' };
const quoted = (s) => [...s.matchAll(/'([^']+)'/g)].map((x) => x[1]);
const pairs = (name) => Object.fromEntries([...new RegExp(`const ${name} = (\\[\\[.*\\]\\]);`).exec(JS)[1].matchAll(/\['([^']+)', '([^']+)'\]/g)].map((x) => [x[1], x[2]]));

test('the rules, Insider and the page name the same activities and the same choices', () => {
    for (const u of OP.UNITS) {
        const list = OP.stops(JSON.parse(read(`public${u.report}`))).map((s) => s.id);
        const rule = quoted(new RegExp(`unit == '${u.id}' \\? (\\[[^\\]]*\\])`).exec(RULES)[1]);
        assert.deepEqual([...rule].sort(), [...list].sort(), `${u.id}: firestore.rules thumbItems`);
        assert.ok(!list.includes('cp') && list.length > 20);
        const site = read(`${DIR[u.id]}/js/site.js`);
        assert.ok(site.includes(`ID = '${u.id}'`) && site.includes(`NAME = '${u.gameName}'`), u.id);
    }
    assert.deepEqual(pairs('BEST'), OP.BEST); assert.deepEqual(pairs('FIX'), OP.FIX);
    assert.deepEqual(quoted(/== 'best' && d\.rating == 5 && d\.why\.hasOnly\((\[[^\]]*\])/.exec(RULES)[1]).sort(), Object.keys(OP.BEST).sort());
    assert.deepEqual(quoted(/== 'fix' && d\.rating < 5 && d\.why\.hasOnly\((\[[^\]]*\])/.exec(RULES)[1]).sort(), Object.keys(OP.FIX).sort());
});

test('nothing can be typed, nothing goes to a teacher: not through track(), not into the saved place', () => {
    assert.doesNotMatch(JS, /<textarea|<input|contenteditable/);
    for (const d of Object.values(DIR)) {
        const site = read(`${d}/js/site.js`), part = site.slice(site.indexOf('        like('), site.indexOf('        finished()'));
        assert.match(part, /saveThumb\(\{ unit: ID, item, v \}\)/);
        assert.doesNotMatch(part, /track\(|TM\.|save\(|P\./);
        assert.doesNotMatch(read(`${d}/index.html`), /data-story-rating|rating-prompt/);
    }
});

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
/* A unit's js/site.js, with everything around it a stand-in. */
async function site(id, { saved, askable = async () => true, presenting = false, teacher = false, live, rateOk = true } = {}) {
    const sent = [], box = { set: {}, setAttribute(k, v) { this.set[k] = v; } };
    const core = { auth: { currentUser: { uid: 'kid' } }, saveModuleProgress: async (i, d) => { sent.push(['place', d]); }, saveThumb: async (x) => { sent.push(['thumb', { ...x }]); return true; }, saveCourseRating: async (x) => { sent.push(['stars', { ...x }]); return rateOk; } };
    const row = saved ? { exists: () => true, data: () => saved } : { exists: () => false };
    const TM = new Proxy({}, { get: (_, k) => (...a) => { if (k === 'track') sent.push(['track', a]); } });
    const ST = { TM, ready: Promise.resolve(core), teacher: Promise.resolve(teacher), presentar: Promise.resolve(presenting), holdSteps() {}, ownRating() { sent.push(['own']); }, logCompletion() {}, markRated(i) { sent.push(['rated', i]); } };
    const window = { StoryTrack: ST, AuthCore: core, AgRating: { askable }, LabLive: live };
    const src = read(`${DIR[id]}/js/site.js`).replace(/await import\('[^']+firestore\.js'\)/, 'FS');
    vm.runInNewContext(read('public/js/open-view.js'), { window, document: { querySelectorAll: () => [] }, location: { search: '' }, setTimeout });
    vm.runInNewContext(src, { window, FS: { doc: (...a) => a.at(-1), getDoc: async (i) => (i === id ? row : { exists: () => false }) }, document: { addEventListener() {}, querySelector: () => box }, addEventListener() {}, fetch: async () => ({ ok: true, json: async () => ({}) }), setTimeout, clearTimeout, console, Date, location: {} });
    await window.N1.ready; await tick();
    return { N1: window.N1, sent, box, of: (k) => sent.filter((x) => x[0] === k).map((x) => x[1]) };
}

for (const id of Object.keys(DIR)) {
    test(`${id}: a thumb and the stars are sent once each, and the place keeps only that they were asked`, async () => {
        const s = await site(id);
        assert.equal(s.of('own').length, 1, 'no box and no corner card beside it');
        assert.equal(await s.N1.askable(), true);
        s.N1.like('v1', 0); s.N1.P.ask.v1 = 1;
        s.N1.rate({ n: 5, kind: 'best', why: ['videos'] }); await tick();
        s.N1.rate({ n: 3, kind: 'fix', why: ['hard'] }); await tick();
        assert.deepEqual(s.of('thumb'), [{ unit: id, item: 'v1', v: 0 }]);
        assert.deepEqual(s.of('stars').map((x) => [x.rating, x.kind, [...x.why]]), [[5, 'best', ['videos']], [3, 'fix', ['hard']]]);
        assert.deepEqual(s.of('rated'), [id], 'marked rated once');
        assert.ok('data-ag-rated' in s.box.set, 'the save card may open');
        s.N1.save(true); await tick();
        const place = JSON.stringify(s.of('place'));
        assert.match(place, /\\"ask\\":\{\\"v1\\":1\}/); assert.doesNotMatch(place, /videos|hard|thumb|best/);
        assert.deepEqual(s.of('track'), []);
    });
    test(`${id}: a teacher is never asked, and nothing they do is saved or sent (/js/open-view.js)`, async () => {
        const s = await site(id, { teacher: true, saved: { state: JSON.stringify({ done: { v1: 1 } }) } });
        assert.equal(await s.N1.askable(), false);
        s.N1.P.done.r4 = 1; s.N1.like('r4', 1); s.N1.track('curso_turn', { item: 'x' }); s.N1.save(true); s.N1.finished(); await tick();
        assert.deepEqual(s.sent.map((x) => x[0]), ['own']);
        s.N1.put(); assert.deepEqual(JSON.parse(JSON.stringify(s.N1.P.done)), { v1: 1 }, 'their own place, as it was');
    });
    test(`${id}: who is never asked`, async () => {
        assert.equal(await (await site(id, { askable: async () => false })).N1.askable(), false, 'a teacher, or activity off');
        assert.equal(await (await site(id, { askable: async () => { throw new Error('x'); } })).N1.askable(), false);
        assert.equal(await (await site(id, { presenting: true })).N1.askable(), false, 'Present mode');
        const t = Date.now();
        assert.equal(await (await site(id, { askable: () => new Promise(() => {}) })).N1.askable(), false, 'no answer is a no');
        assert.ok(Date.now() - t < 5000, 'and never a long wait');
        assert.equal((await site(id, { saved: { state: '{}', rated: true } })).N1.P.ask.unit, 1, 'rated it before: not asked again');
        assert.deepEqual((await (async () => { const s = await site(id, { rateOk: false }); s.N1.rate({ n: 4, kind: 'fix', why: [] }); await tick(); return s.of('rated'); })()), [], 'a lost save is not marked rated');
        if (id === 'espanol-n1-u1') for (const m of ['holds', 'alone']) assert.equal(await (await site(id, { live: { holds: () => m === 'holds', alone: () => m === 'alone' } })).N1.askable(), false, `a live class: ${m}`);
    });
}

test('Insider: each activity in path order with its count, and stars with their reasons', () => {
    const [u] = OP.UNITS, list = OP.stops(JSON.parse(read(`public${u.report}`)));
    const T = [{ uid: 'a', unit: u.id, thumbs: { v1: 1, e1: 0 } }, { uid: 'b', unit: u.id, thumbs: { v1: 1 } }, { uid: 'c', unit: u.id, thumbs: { v1: 0, e1: 'x', nope: 1 } }, { uid: 'd', unit: 'espanol-n1-u2', thumbs: { v1: 1 } }];
    const r = OP.byActivity(T, u.id, list);
    assert.deepEqual(r.slice(0, 3).map((x) => [x.id, x.up, x.total, x.pct]), [['v1', 2, 3, 67], ['e1', 0, 1, 0], ['g1', 0, 0, null]]);
    assert.equal(r.length, 24);
    const s = OP.starsOf([{ gameName: u.gameName, rating: 5, kind: 'best', why: ['games', 'videos'] }, { gameName: u.gameName, rating: 2, kind: 'fix', why: ['hard'] }, { gameName: u.gameName, rating: 4 }, { gameName: 'x', rating: 1 }, { gameName: u.gameName, rating: 0 }], u.gameName);
    assert.equal(s.total, 3); assert.deepEqual(s.n, [0, 1, 0, 1, 1]); assert.equal(s.avg.toFixed(1), '3.7');
    assert.deepEqual(s.best.filter((x) => x.n).map((x) => x.id).sort(), ['games', 'videos']); assert.deepEqual(s.fix[0], { id: 'hard', label: 'Too hard', n: 1 });
});

test('thumbs are never counted as ratings', async () => {
    const { createRequire } = await import('node:module');
    const { latestPerStudent } = createRequire(import.meta.url)('../functions/ratings.js');
    const rows = latestPerStudent([{ uid: 'a', gameName: 'The Dig', rating: 4, timestamp: 1 }, { uid: 'a', unit: 'espanol-n1-u1', thumbs: { v1: 1 }, timestamp: 2 }]);
    assert.deepEqual(rows.filter((r) => Number.isInteger(r.rating)).map((r) => r.gameName), ['The Dig']);
    assert.match(read('public/insider/index.html'), /feedback: L\('course_feedback'\)\.filter\(f => !f\.thumbs\)/);
});
