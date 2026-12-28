// Reasons for the Seasons v2.0 (AA-292, RS2): the numbers and the rules, with no browser. Part of `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { firstRounds, drillSim } from '../public/mission-control/derive.js';
import { buildCatalog as insider } from '../public/insider/registry.js';
import { firstTriesFromRecord, itemSkills } from '../public/js/skill-badges-core.js';

const S = createRequire(import.meta.url)('../public/simulations/seasons/model.js'), ID = 'reasons-for-the-seasons';
const read = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8'), json = (p) => JSON.parse(read(p));
const REG = json('data/modules-registry.json'), ROW = REG.modules.find((m) => m.id === ID), SKILLS = json('data/skills.json').skills;
const SIM = json('data/simulations.json').simulations.find((s) => s.id === 'seasons');
const DIR = 'simulations/seasons/', PAGE = read(`${DIR}index.html`), PLAY = read(`${DIR}play.js`), SHELL = read(`${DIR}shell.js`);
const near = (x, y, d, what) => assert.ok(Math.abs(x - y) <= d, `${what || ''} ${x} vs ${y}`);
const h = (k, d, t = S.TILT) => S.sky(S.CITIES[k].lat, d, t).hours, high = (k, d, t = S.TILT) => S.sky(S.CITIES[k].lat, d, t).high;

// The approved build's own checks (model.test.js), kept as they were.
test('daylight in each city, in June and December', () => {
    near(h('chicago', 172), 15.22, 0.04); near(h('chicago', 355), 9.13, 0.04); near(h('sydney', 172), 9.9, 0.04); near(h('sydney', 355), 14.41, 0.04);
    near((h('singapore', 172) - h('singapore', 355)) * 60, 9, 1);
});
test('with no tilt, 12 hours all year in both cities', () => { for (const d of [1, 80, 172, 264, 355]) { near(h('chicago', d, 0), 12.15, 0.03); near(h('sydney', d, 0), 12.13, 0.03); } });
test('17 hours in Chicago can be reached, and makes winter shorter', () => {
    assert.ok(h('chicago', 172, 34) >= S.GOAL && h('chicago', 355, 34) < 7.5);
    const tilts = Array.from({ length: 451 }, (_, i) => i / 10).filter((t) => h('chicago', S.JUNE, t) >= S.GOAL && h('chicago', S.JUNE, t) < S.GOAL + 0.5);
assert.ok(tilts.length > 10, 'the slider has room to land on it'); assert.ok(tilts.includes(33.4), 'and ten presses of the plus button land on it');
});
test('closest in early January at 91.4 million miles, farthest in early July at 94.5', () => {
    let lo = [9e9], up = [0]; for (let d = 1; d <= 365; d++) { const m = S.orbit(d).miles; if (m < lo[0]) lo = [m, d]; if (m > up[0]) up = [m, d]; }
    near(lo[0], 91.4, 0.05); near(up[0], 94.5, 0.05); assert.ok(lo[1] <= 5 && up[1] >= 182 && up[1] <= 188); near(S.CLOSEST, lo[0], 0.01); assert.equal(S.CLOSEST.toFixed(1), '91.4');
});
test('the low December Sun spreads over more than twice the ground', () => { const spread = (d) => 1 / Math.sin(high('chicago', d) * Math.PI / 180); assert.ok(spread(355) / spread(172) > 2); });
test('where Earth is dragged to is the day it shows', () => { for (let d = 1; d < 365; d += 3) near((((S.dayAt(S.orbit(d).lam) - d) % 365.25) + 365.25 + 180) % 365.25 - 180, 0, 0.05); });
test('the noon Sun, worked out a second way: 90 minus the distance from the latitude it is over', () => {
    near(high('chicago', 172), 90 - (41.88 - 23.4), 0.1); near(high('sydney', 355), 90 - (33.87 - 23.4), 0.1); near(high('singapore', 172), 90 - (23.4 - 1.35), 0.1);
});

test('the land map: every row is once around the world, and no line runs all the way round but the ice', () => {
    const w = {}; new Function('window', read(`${DIR}land.js`))(w); assert.equal(w.LAND_ROWS.length, 180);
    w.LAND_ROWS.forEach((r, i) => { const n = r.split(' ').map(Number); assert.equal(n.reduce((a, b) => a + b, 0), 360, `row ${i}`); if (i > 30 && i < 156) assert.ok(n.filter((_, k) => k % 2).reduce((a, b) => a + b, 0) < 240, `row ${i} is nearly all land`); });
});

test('three skills, each proved by one item the page counts, with the standard the page names', () => {
    const counts = JSON.parse(/COUNTS=(\[[^\]]*\])/.exec(SHELL)[1].replace(/'/g, '"'));
    assert.deepEqual(Object.keys(ROW.items), counts);
    assert.deepEqual(Object.values(ROW.items).map((i) => i.skills), [['sci.space.not-distance'], ['sci.space.latitude'], ['sci.space.predict-season']]);
    for (const [key, it] of Object.entries(ROW.items)) { const k = SKILLS[it.skills[0]]; assert.deepEqual(k.reteach, { module: ID, step: key }); assert.deepEqual(k.standards, ['NGSS MS-ESS1-1']); }
    assert.ok(PAGE.includes('NGSS MS-ESS1-1')); assert.equal(SIM.standard, 'NGSS MS-ESS1-1'); assert.equal(SIM.steps.length, ROW.stepsTotal);
});
const E = (event, meta, ms = 1) => ({ event, module: ID, stream: 'seasons', clientTs: ms, sessionId: 's', meta: { sim: 'seasons', v: '2.0', ...meta } });
test('only the first try ever counts; a replay never does', () => {
    const s = { uid: 'a', events: [
        E('sim_run', { item: 'trade', try: 1 }, 1), E('sim_predict', { item: 'closest', prediction: 'july', match: 0, firstTry: true }, 2), E('sim_predict', { item: 'closest', prediction: 'jan', match: 1, firstTry: false }, 3),
        E('sim_check', { item: 'singapore', pick: 'mins', match: 1, firstTry: true }, 4), E('sim_check', { item: 'buenos-aires', pick: 'long', match: 0, firstTry: true }, 5), E('sim_check', { item: 'buenos-aires', pick: 'short', match: 1, firstTry: false }, 6),
    ] };
    assert.deepEqual(firstRounds(s, ID).map((r) => [r.key, r.correct]), [['closest', false], ['singapore', true], ['buenos-aires', false]]);
    const sim = { id: ID, stream: 'seasons', eventPrefix: 'sim', stepsTotal: 5, items: ROW.items };
    assert.deepEqual(drillSim(sim, [s]).checks.map((c) => [c.label, c.answered, c.right]), Object.values(ROW.items).map((i, n) => [i.label, 1, n === 1 ? 1 : 0]));
});
test('the badge page reads the same first tries from the saved record', () => {
    const got = firstTriesFromRecord(ID, { v: '2.0', state: JSON.stringify({ part: 5, did: {}, first: { closest: [1, 5], 'buenos-aires': [0, 6] } }) });
    assert.deepEqual(got.map((f) => [f.key, f.right]), [['closest', true], ['buenos-aires', false]]);
    for (const f of got) assert.ok(itemSkills(REG.modules).has(`${ID}|${f.key}`), f.key);
    assert.deepEqual(firstTriesFromRecord(ID, { completed: true }), [], 'a finish of the first version proves nothing');
});
test('Insider reads the first version\'s rs_ events beside the new ones', () => {
    const s = insider(REG).SIMS.find((x) => x.id === ID);
    assert.deepEqual([s.prefix, s.oldPrefix, s.stepsTotal, s.checks.length], ['sim', 'rs', 5, 3]);
});
test('nothing is typed, no sound, every number is the model\'s, and events carry no words', () => {
    assert.doesNotMatch(PAGE.split('END GENERATED LESSON ROW')[1], /<textarea|contenteditable|<input|<audio/); assert.doesNotMatch(PLAY, /type="?text|<textarea|new Audio|speechSynthesis/);
    for (const m of PLAY.matchAll(/ev\([^;]*?\{([^}]*)\}/g)) assert.doesNotMatch(m[1], /textContent|innerHTML|LAB\b/, m[0]);
    // Hours, miles, minutes and the tilt are worked out, not written into a line.
    for (const m of PLAY.matchAll(/say\((`[^`]*`|"[^"]*")/g)) assert.doesNotMatch(m[1].replace(/\$\{[^}]*\}/g, ''), /\d+(\.\d+)?\s*(<\/b>)?\s*(hours|million|minutes|°)/, m[1]);
});
test('nothing on the site still describes the first version', () => {
    const about = [JSON.stringify(ROW), JSON.stringify(SIM), PAGE, PLAY, read('simulations/index.html'), JSON.stringify(json('data/search-index.json'))].join('\n');
    assert.doesNotMatch(about, /orrery|copper|12–15 min[^"]*"[^}]*seasons\/|leaning rod/i); assert.ok(existsSync(new URL(`../public${ROW.thumb}`, import.meta.url)));
});
