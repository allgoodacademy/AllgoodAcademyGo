// AI Decisions Challenge, "Your Week" (AID1, AA-106): unit checks. The browser walk (a 72/72
// pass run and a fail run, the badge only at 64 or more) is tests/ai-decisions-challenge-walk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lit, fn, seeded, LUCIDE, pascal } from './helpers/ai-lab-unit.mjs';

const src = fs.readFileSync(new URL('../public/educational-games/ai-decisions/index.html', import.meta.url), 'utf8');
const LINES = JSON.parse(fs.readFileSync(new URL('../scripts/ai-decisions-jodi-lines.json', import.meta.url), 'utf8'));
const SC = lit(src, 'SCENARIO_DATA');
const { MODULE_DATA } = await import('../public/mission-control/module-data.js');
const { choicesFor, stepOf } = await import('../public/mission-control/derive.js');

// The scores as approved in ch-scenarios.js: [id, category, [s per option], [n: the no-AI path]].
// AIF1 (AA-109): T1, T2, T4, T6 gained a no-AI option at full credit (n: true) in the middle slot.
const MOCKUP_SCORES = [["T1","thinking",[3,3,0],[false,true,false]],["C1","checking",[3,1,0],[false,false,false]],["I1","impact",[3,3,0],[false,false,false]],["T3","thinking",[3,3,1],[false,true,false]],["E3","connection",[3,1,0],[false,false,false]],["C3","checking",[3,1,0],[false,false,false]],["E1","connection",[3,1,0],[false,false,false]],["I3","impact",[3,1,0],[false,false,false]],["T4","thinking",[3,3,0],[false,true,false]],["C2","checking",[3,1,0],[false,false,false]],["E4","connection",[3,1,0],[false,false,false]],["T2","thinking",[3,3,0],[false,true,false]],["I5","impact",[3,1,0],[false,false,false]],["C4","checking",[3,1,0],[false,false,false]],["E2","connection",[3,1,0],[false,false,false]],["T6","thinking",[3,3,0],[false,true,false]],["E6","connection",[3,1,0],[false,false,false]],["C5","checking",[3,3,0],[false,true,false]],["I4","impact",[3,3,0],[false,true,false]],["I6","impact",[3,3,0],[false,true,false]],["T5","thinking",[3,1,0],[false,false,false]],["C6","checking",[3,3,0],[false,true,false]],["E5","connection",[3,1,0],[false,false,false]],["I2","impact",[3,1,0],[false,false,false]]];

test('24 scenarios, 6 per category, max 72, badge at 64; Telemetry.init and the registry agree', () => {
    assert.equal(SC.length, 24);
    assert.equal(lit(src, 'TOTAL_SCENARIOS'), 24);
    assert.equal(lit(src, 'MAX_SCORE'), 72);
    assert.equal(lit(src, 'BADGE_THRESHOLD'), 64);
    for (const c of ['thinking', 'checking', 'connection', 'impact']) assert.equal(SC.filter((s) => s.cat === c).length, 6, c);
    assert.equal(SC.reduce((a, s) => a + Math.max(...s.opts.map((o) => o.s)), 0), 72, 'a perfect week is 72');
    assert.ok(src.includes("Telemetry.init({ module: 'aic', gameName: 'AI Decisions Challenge', stepsTotal: 24 })"));
    const reg = JSON.parse(fs.readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules.find((m) => m.id === 'aic');
    assert.equal(reg.badgeThreshold, 64);
    assert.equal(reg.maxScore, 72);
    assert.deepEqual(reg.mastery, { field: 'finalScore', atLeast: 64 });
    assert.equal(reg.stepsTotal, 24);
});

test("Jodi's lines are word for word scripts/ai-decisions-jodi-lines.json", () => {
    assert.deepEqual(lit(src, 'JODI_LINES'), LINES);
    for (const m of src.matchAll(/jodi\("([a-z0-9.]+)"/g)) assert.ok(LINES[m[1]], m[1]);
});

test('every icon is in the bundled Lucide, and no Lucide lightbulb', () => {
    const names = lit(src, 'ICON_NAMES'), icons = LUCIDE.icons || LUCIDE;
    for (const n of names) assert.ok(Array.isArray(icons[pascal(n)]), n);
    assert.ok(!names.some((n) => /lightbulb|lamp/.test(n)));
    for (const c of Object.values(lit(src, 'CATS'))) assert.ok(names.includes(c.icon), c.icon);
    for (const m of src.matchAll(/icon\("([a-z0-9-]+)"\)/g)) assert.ok(names.includes(m[1]), m[1]);
    assert.ok(!/data:image\/[a-z+]+;base64/.test(src), 'no inline base64 images');
});

test('200 seeded deals: every scenario a shuffle of its 3 options; best never in the same slot 3× running', () => {
    for (let seed = 1; seed <= 200; seed++) {
        const rnd = seeded(seed);
        const make = new Function('SC', 'Math', `${fn(src, 'shuffled')}${src.match(/\nfunction newDeal\(\) \{[\s\S]*?\n\}\n/)[0]} return newDeal;`)(SC, { floor: Math.floor, random: rnd });
        const d = make();
        assert.equal(d.length, 24);
        d.forEach((o, i) => assert.deepEqual([...o].sort(), [0, 1, 2], `seed ${seed} scenario ${i + 1}`));
        const slots = d.map((o, i) => o.findIndex((k) => SC[i].opts[k].s === 3 && !SC[i].opts[k].n));
        for (let i = 2; i < slots.length; i++) assert.ok(!(slots[i] >= 0 && slots[i] === slots[i - 1] && slots[i] === slots[i - 2]), `seed ${seed}: best in slot ${slots[i]} three times running at ${i + 1}`);
    }
});

test('canonical indices: choiceIndex is the option in SCENARIO_DATA, and reads back to its words', () => {
    const meta = MODULE_DATA.aic;
    assert.equal(meta.indexBase, 1);
    assert.equal(meta.kind, 'challenge');
    assert.deepEqual(meta.gameNames, ['AI Decisions Challenge']);
    assert.deepEqual(meta.steps.map((s) => s.choices.map((c) => c.text)), SC.map((s) => s.opts.map((o) => o.t)));
    assert.deepEqual(meta.steps.map((s) => s.category), SC.map((s) => s.cat));
    // the page writes scenarioIndex i + 1 and choiceIndex k (the canonical option, whatever the deal)
    assert.match(src, /scenarioIndex: d\.scenarioIndex \+ 1, scenarioId: d\.id, category: d\.category, choiceIndex: d\.choiceIndex/);
    assert.match(src, /commitScenarioLive\(\{ scenarioIndex: i, id: s\.id, category: s\.cat, choiceIndex: k, score: o\.s, noAI: !!o\.n, labVersion: LAB_VERSION \}\)/);
    SC.forEach((s, i) => s.opts.forEach((o, k) => {
        const student = { modules: { aic: { attempts: { [i]: [{ choiceIndex: k, score: o.s, labVersion: 2, timestamp: 1 }] } } } };
        const [c] = choicesFor(student, meta);
        assert.equal(stepOf(meta, c).choices[c.choiceIndex].text, o.t);
    }));
});

test('the scores are the approved ones; the no-AI path always scores 3', () => {
    assert.deepEqual(SC.map((s) => [s.id, s.cat, s.opts.map((o) => o.s), s.opts.map((o) => !!o.n)]), MOCKUP_SCORES);
    for (const s of SC) for (const o of s.opts) if (o.n) assert.equal(o.s, 3, `${s.id}: not using AI is never wrong`);
});

test('telemetry: the existing Challenge events; meta is codes and counts only; no AI service', () => {
    assert.match(src, /window\.Telemetry\.choice\(\{ scenarioIndex: data\.scenarioIndex, scenarioId: data\.scenarioId, category: data\.category, choiceIndex: data\.choiceIndex, score: data\.score, effectiveness: data\.effectiveness \|\| null, noAI: data\.noAI, question: data\.question \|\| null, labVersion: data\.labVersion \|\| null \}\)/);
    assert.match(src, /window\.Telemetry\.complete\(\{ finalScore: d\.total, maxScore: MAX_SCORE, percentage, pass: d\.pass, counts: d\.byCategory, bestStreak: d\.bestStreak \}\)/);
    assert.ok(!/Telemetry\.track\(/.test(src), 'no new event name');
    assert.ok(!/api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis|\/v1\/(chat|completions|messages)/i.test(src));
    assert.ok(!/<(textarea|input)\b/.test(src), 'nothing to type into');
});
