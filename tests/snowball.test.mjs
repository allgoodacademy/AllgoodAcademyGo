// The Snowball v2.1 (AA-291, SB2): the numbers and the rules, with no browser. Part of `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { firstRounds, drillSim } from '../public/mission-control/derive.js';
import { buildCatalog as insider } from '../public/insider/registry.js';
import { firstTriesFromRecord, itemSkills } from '../public/js/skill-badges-core.js';

const S = createRequire(import.meta.url)('../public/simulations/snowball/model.js'), R = Math.round;
const read = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8'), json = (p) => JSON.parse(read(p));
const REG = json('data/modules-registry.json'), ROW = REG.modules.find((m) => m.id === 'snowball'), SKILLS = json('data/skills.json').skills;
const SIM = json('data/simulations.json').simulations.find((s) => s.id === 'snowball');
const DIR = 'simulations/snowball/', PAGE = read(`${DIR}index.html`), PLAY = read(`${DIR}play.js`), SHELL = read(`${DIR}shell.js`);

test('the numbers the lesson says', () => {
    assert.deepEqual([S.at40, S.at60, S.early, S.late(10)].map(R), [1924, 6171, 18514, 19243]);
    assert.ok(S.late(9) < S.early && S.late(10) > S.early);
    assert.equal(S.FIRST.range.count, 6728); assert.equal(R(S.FIRST.range.best.value), 45263);
    assert.equal(S.SECOND.range.count, 546); assert.equal(R(S.SECOND.range.best.value), 28471);
    assert.deepEqual(S.SECOND.range.best.plan, [0, 3, 3, 0, 0, 0, 2, 0]);
});
test('growth, worked out a second way: year by year', () => {
    let v = 600, own = 0, on = 0;
    for (let y = 0; y < 40; y++) { own += 36; on += (v - 600) * 0.06; v *= 1.06; }
    assert.ok(Math.abs(v - S.at60) < 1e-6); assert.ok(Math.abs(own - S.simple) < 1e-9); assert.ok(Math.abs(on - S.onGrowth) < 1e-6);
});
test('the ties the page names: $5,773 at 40, $3,224 at 30', () => {
    assert.equal(Math.ceil(S.early / S.grow(1, 40, 60)), 5773); assert.equal(Math.ceil(S.early / S.grow(1, 30, 60)), 3224);
    assert.match(PAGE, /\$5,773 at 40 or \$3,224 at 30/);
});
test('the card, worked out a second way: every payment the dial allows', () => {
    assert.deepEqual([85, 155, 160].map((p) => S.card(p).months), [58, 25, 24]);
    assert.deepEqual([85, 160].map((p) => R(S.card(p).extra)), [1873, 710]);
    for (let p = 85, i = 0.22 / 12; p <= 300; p += 5) {
        assert.equal(S.card(p).months, Math.ceil(-Math.log(1 - 3000 * i / p) / Math.log(1 + i)), `$${p}`);
        if (p > 85) assert.ok(S.card(p).months <= S.card(p - 5).months && S.card(p).extra < S.card(p - 5).extra, `$${p}`);
    }
});

test('three skills, each proved by one item the page counts, with the standards the page names', () => {
    const counts = JSON.parse(/COUNTS=(\[[^\]]*\])/.exec(SHELL)[1].replace(/'/g, '"'));
    assert.deepEqual(Object.keys(ROW.items), counts);
    assert.deepEqual(Object.values(ROW.items).map((i) => i.skills), [['fin.save.growth'], ['fin.save.start-early'], ['fin.credit.payoff']]);
    for (const [key, it] of Object.entries(ROW.items)) { const k = SKILLS[it.skills[0]]; assert.deepEqual(k.reteach, { module: 'snowball', step: key }); assert.ok(PAGE.includes(`<b>I can</b>`) && PAGE.includes(k.canDo.replace(/^I can |\.$/g, '')), k.canDo); }
    const codes = Object.values(ROW.items).map((i) => SKILLS[i.skills[0]].standards[0].replace('PFE ', '')).join(', ');
    assert.equal(codes, 'Saving 8-5, Investing 8-7, Managing Credit 8-3'); assert.ok(PAGE.includes(`Education: ${codes}.`)); assert.ok(SIM.standard.endsWith(`Education: ${codes}`));
    assert.equal(SIM.steps.length, ROW.stepsTotal);
});
const E = (event, meta, ms = 1) => ({ event, module: 'snowball', stream: 'snowball', clientTs: ms, sessionId: 's', meta: { sim: 'snowball', v: '2.1', ...meta } });
test('only the first try ever counts; practice, the race from 40 and retries never do', () => {
    const s = { uid: 'a', events: [
        E('sim_predict', { item: 'early-or-more', match: 1, try: 1 }, 1), E('sim_predict', { item: 'grow-curve', match: 0, firstTry: true }, 2), E('sim_predict', { item: 'grow-curve', match: 1, firstTry: false }, 3),
        E('sim_predict', { item: 'early-or-more-30', match: 1, firstTry: true }, 4), E('sim_check', { item: 'debt-payment', match: 0, firstTry: true }, 5), E('sim_retry_result', { item: 'debt-payment', match: 1, try: 2 }, 6),
    ] };
    assert.deepEqual(firstRounds(s, 'snowball').map((r) => [r.key, r.correct]), [['grow-curve', false], ['early-or-more-30', true], ['debt-payment', false]]);
    const sim = { id: 'snowball', stream: 'snowball', eventPrefix: 'sim', stepsTotal: 5, items: ROW.items };
    assert.deepEqual(drillSim(sim, [s]).checks.map((c) => [c.label, c.answered, c.right]), Object.values(ROW.items).map((i, n) => [i.label, 1, n === 1 ? 1 : 0]));
    // Another simulation's guesses carry no firstTry, so they are still practice.
    assert.deepEqual(firstRounds({ events: [{ ...E('sim_predict', { item: 'day-1', match: 1 }), module: 'jolenes-lemonade' }] }, 'jolenes-lemonade'), []);
});
test('the badge page reads the same first tries from the saved record', () => {
    const got = firstTriesFromRecord('snowball', { v: '2.1', state: JSON.stringify({ part: 5, did: {}, first: { 'grow-curve': [1, 5], 'debt-payment': [0, 6] } }) });
    assert.deepEqual(got.map((f) => [f.key, f.right]), [['grow-curve', true], ['debt-payment', false]]);
    for (const f of got) assert.ok(itemSkills(REG.modules).has(`snowball|${f.key}`), f.key);
    assert.deepEqual(firstTriesFromRecord('snowball', { completed: true }), [], 'a finish of the first version proves nothing');
});
test('Insider reads the first version\'s sb_ events beside the new ones', () => {
    const s = insider(REG).SIMS.find((x) => x.id === 'snowball');
    assert.deepEqual([s.prefix, s.oldPrefix, s.stepsTotal, s.checks.length], ['sim', 'sb', 5, 3]);
});
test('nothing is typed, no sound, and events carry no words', () => {
    assert.doesNotMatch(PAGE.split('END GENERATED LESSON ROW')[1], /<textarea|contenteditable|<input|<audio/); assert.doesNotMatch(PLAY, /type="?text|<textarea|new Audio|speechSynthesis/);
    for (const m of PLAY.matchAll(/ev\([^;]*?\{([^}]*)\}/g)) assert.doesNotMatch(m[1], /textContent|innerHTML|money\(/, m[0]);
    assert.doesNotMatch(PAGE + PLAY, /lodge|bumpy|avalanche|two hills/i, 'the first version is gone');
});
