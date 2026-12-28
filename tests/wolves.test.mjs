// Wolves & Deer v2.0 (AA-293, WD2): the numbers, the picture and the rules, with no browser. Part of `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { firstRounds, drillSim } from '../public/mission-control/derive.js';
import { buildCatalog as insider } from '../public/insider/registry.js';
import { firstTriesFromRecord, itemSkills } from '../public/js/skill-badges-core.js';

const S = createRequire(import.meta.url)('../public/simulations/wolves-and-deer/model.js'), ID = 'wolves-and-deer';
const read = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8'), json = (p) => JSON.parse(read(p));
const REG = json('data/modules-registry.json'), ROW = REG.modules.find((m) => m.id === ID), SKILLS = json('data/skills.json').skills;
const SIM = json('data/simulations.json').simulations.find((s) => s.id === ID);
const DIR = 'simulations/wolves-and-deer/', PAGE = read(`${DIR}index.html`), PLAY = read(`${DIR}play.js`), SHELL = read(`${DIR}shell.js`);

// The approved build's own checks (model.test.js), kept as they were.
const calm = S.run(S.START, 5), e = calm.at(-1), bare = S.run({ ...e, W: 0 }, 20), end = bare[200], back = S.run({ ...end, W: 10 }, 25);
const why = (v) => S.firstLow(S.run({ ...S.BOOM, W: v }, 30));
test('five calm winters stay calm', () => { for (const k of ['P', 'D', 'W']) assert.ok(Math.abs(e[k] - S.START[k]) / S.START[k] < 0.13, k); });
test('no wolves: the deer shoot up within 3 to 7 winters, eat the young trees, and crash without dying out', () => {
    const p = S.peak(bare, 'D', 0, 10); assert.ok(p.v > 3 * S.START.D && p.t >= 3 && p.t <= 7); assert.ok(S.low(bare, 'P').v < 5); assert.ok(bare.every((s) => s.W === 0 && s.D > 5));
});
test('10 wolves back: wolves turn 2 to 5 winters after the deer, and nobody is wiped out', () => {
    const d = S.peak(back, 'D', 10, 25), w = S.peak(back, 'W', 10, 25); assert.ok(w.t - d.t >= 2 && w.t - d.t <= 5); assert.ok(back.every((s) => s.D > 50 && s.W > 1));
});
test('Your turn: doing nothing fails, a middling pack works, a huge one fails', () => {
    assert.ok(why(2) && why(0) && why(40)); const ok = []; for (let v = 0; v <= 40; v++) if (!why(v)) ok.push(v); assert.ok(ok.includes(12) && ok.includes(20));
});
test('Isle Royale: the real counts', () => { assert.deepEqual(S.ISLE.moose, [[2019, 2000], [2024, 840], [2026, 524]]); assert.deepEqual(S.ISLE.wolves, [[2022, 28], [2023, 31], [2024, 30], [2026, 37]]); });

/* The picture is a count. A stand-in canvas keeps every fill with where it landed, and each animal has one color no other has:
   a deer's belly, a moose's antlers, a wolf's coat (set once each). */
const COLOR = { deer: '#D9B48C', moose: '#BFA27A', wolf: '#44525E' };
function drawn(s, { w = 1300, h = 210, ...o } = {}) {
    const g = globalThis, had = g.window; g.window = {}; new Function(read(`${DIR}valley.js`))(); const { Valley } = g.window; if (had === undefined) delete g.window; else g.window = had;
    const got = { deer: [], moose: [], wolf: [] }, stack = []; let at = [0, 0, 1];
    const c = new Proxy({}, {
        get: (_, k) => ({ save: () => stack.push(at), restore: () => { at = stack.pop(); }, translate: (x, y) => { at = [at[0] + x * at[2], at[1] + y * at[2], at[2]]; }, scale: (x, y) => { at = [at[0], at[1], at[2] * y]; }, createLinearGradient: () => ({ addColorStop() {} }) }[k] || (() => {})),
        set: (_, k, v) => { if (k === 'fillStyle') for (const [n, f] of Object.entries(COLOR)) if (v === f) got[n].push([...at]); return true; },
    });
    Valley.draw(c, 0, 0, w, h, s, o); return got;
}
const count = (s, o) => Object.fromEntries(Object.entries(drawn(s, o)).map(([k, v]) => [k, v.length]));
for (const [name, box] of [['a laptop', { w: 1300, h: 210, foot: 26 }], ['a phone', { w: 370, h: 240, foot: 34 }]]) test(`one drawn is 25 deer or 25 moose, and one wolf is one wolf (${name})`, () => {
    assert.deepEqual(count({ P: 100, D: 2000, W: 0 }, { ...box, moose: true }), { deer: 0, moose: 80, wolf: 0 }, '2,000 moose');
    assert.deepEqual(count({ P: 100, D: 524, W: 37 }, { ...box, moose: true }), { deer: 0, moose: 21, wolf: 37 }, '37 wolves and 524 moose');
    assert.deepEqual(count({ P: 70, D: 365, W: 11 }, box), { deer: 15, moose: 0, wolf: 11 }); assert.deepEqual(count({ P: 70, D: 0, W: 0 }, box), { deer: 0, moose: 0, wolf: 0 });
    // Every one can be seen: inside the picture, no two in one spot, and none behind the words along the bottom.
    for (const [kind, all] of Object.entries(drawn({ P: 100, D: 2000, W: 37 }, { ...box, moose: true }))) {
        for (const [x, y] of all) assert.ok(x > 0 && x < box.w && y > box.h * 0.33 - 30 && y <= box.h - box.foot + 4, `a ${kind} at ${x},${y}`);
        assert.equal(new Set(all.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`)).size, all.length, `${kind} on the same spot`);
    }
});
test('no run a student can make goes past what the picture can draw', () => {
    const most = { D: 0, W: 0 }; const see = (r) => r.forEach((s) => { most.D = Math.max(most.D, s.D); most.W = Math.max(most.W, s.W); return s; });
    see(calm); see(bare); see(back);
    for (let a = 0; a <= 40; a += 4) { const one = S.run({ ...S.BOOM, W: a }, 10); see(one); for (let b = 0; b <= 40; b += 4) { const two = S.run({ ...one.at(-1), W: b }, 10); see(two); for (let k = 0; k <= 40; k += 8) see(S.run({ ...two.at(-1), W: k }, 10)); } }
    assert.ok(most.D <= 84 * 25, `${most.D} deer`); assert.ok(most.W <= 60, `${most.W} wolves`);
});

test('two skills, each proved by one guess the page counts, with the standard the page names', () => {
    const counts = JSON.parse(/COUNTS=(\[[^\]]*\])/.exec(SHELL)[1].replace(/'/g, '"'));
    assert.deepEqual(Object.keys(ROW.items), counts); assert.deepEqual(Object.values(ROW.items).map((i) => i.skills), [['sci.eco.predator-loss'], ['sci.eco.predict-place']]);
    for (const [key, it] of Object.entries(ROW.items)) { const k = SKILLS[it.skills[0]]; assert.deepEqual(k.reteach, { module: ID, step: key }); assert.deepEqual(k.standards, ['NGSS MS-LS2-2']); }
    assert.ok(PAGE.includes('NGSS MS-LS2-2')); assert.equal(SIM.standard, 'NGSS MS-LS2-2'); assert.equal(SIM.steps.length, ROW.stepsTotal);
});
const E = (event, meta, ms = 1) => ({ event, module: ID, stream: ID, clientTs: ms, sessionId: 's', meta: { sim: 'wolves', v: '2.0', ...meta } });
test('only the first try of the two guesses ever counts; Your turn and a replay never do', () => {
    const s = { uid: 'a', events: [
        E('sim_predict', { item: 'no-wolves', prediction: 'up', match: 0, firstTry: true }, 1), E('sim_predict', { item: 'wolves-back', prediction: 'waves', match: 1, try: 1 }, 2), E('sim_score', { item: 'valley', run: 'cold', total: 3, pct: 10, try: 1 }, 3), E('sim_retry_result', { item: 'valley', try: 2, toward_goal: 1 }, 3),
        E('sim_check', { item: 'isle-royale', pick: 'fewer', match: 1, firstTry: true }, 4), E('sim_predict', { item: 'no-wolves', prediction: 'crash', match: 1, firstTry: false }, 5),
    ] };
    assert.deepEqual(firstRounds(s, ID).map((r) => [r.key, r.correct]), [['no-wolves', false], ['isle-royale', true]]);
    const sim = { id: ID, stream: ID, eventPrefix: 'sim', stepsTotal: 5, items: ROW.items };
    assert.deepEqual(drillSim(sim, [s]).checks.map((c) => [c.label, c.answered, c.right]), Object.values(ROW.items).map((i, n) => [i.label, 1, n]));
});
test('the badge page reads the same first tries from the saved record', () => {
    const got = firstTriesFromRecord(ID, { v: '2.0', state: JSON.stringify({ part: 5, did: {}, first: { 'no-wolves': [1, 5], 'isle-royale': [0, 6] } }) });
    assert.deepEqual(got.map((f) => [f.key, f.right]), [['no-wolves', true], ['isle-royale', false]]);
    for (const f of got) assert.ok(itemSkills(REG.modules).has(`${ID}|${f.key}`), f.key);
    assert.deepEqual(firstTriesFromRecord(ID, { completed: true }), [], 'a finish of the first version proves nothing');
});
test('Insider reads the first version\'s wd_ events beside the new ones', () => {
    const s = insider(REG).SIMS.find((x) => x.id === ID); assert.deepEqual([s.prefix, s.oldPrefix, s.stepsTotal, s.checks.length], ['sim', 'wd', 5, 2]);
});
test('nothing is typed, no sound, and events carry no words', () => {
    assert.doesNotMatch(PAGE.split('END GENERATED LESSON ROW')[1], /<textarea|contenteditable|<input|<audio/); assert.doesNotMatch(PLAY, /type="?text|<textarea|new Audio|speechSynthesis/);
    for (const m of PLAY.matchAll(/ev\([^;]*?\{([^}]*)\}/g)) assert.doesNotMatch(m[1], /textContent|innerHTML|LAB\b/, m[0]);
});
test('nothing on the site still describes the first version', () => {
    const about = [JSON.stringify(ROW), JSON.stringify(SIM), PAGE, PLAY, read('simulations/index.html'), JSON.stringify(json('data/search-index.json'))].join('\n');
    assert.doesNotMatch(about, /winter survey|from the air|topo map|Read the log|harsh winter/i); assert.ok(existsSync(new URL(`../public${ROW.thumb}`, import.meta.url)));
});
