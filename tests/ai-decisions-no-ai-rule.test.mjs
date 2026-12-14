// THE NO-AI RULE (AIF1, AA-109, 2026-12-14). Not using AI is never scored as wrong or as the
// weaker choice: it scores full credit, it's shown green like any full-credit answer, and Jodi explains the tradeoff
// only. A board review found five Challenge moments and three lab questions that broke this on
// the live site. This file makes that impossible to ship again.
//
// Every scored option in the AI Decisions Challenge (SCENARIO_DATA) and in the four labs (each
// lab's AI_USE table, beside its COMMIT) says whether it uses AI: usesAI: true | false. The
// build fails when:
//   1. a question's top score goes to an option that uses AI and to none that doesn't, unless
//      the question is aiGiven (the AI was already used before the question) with a why;
//   2. an option that doesn't use AI scores below the question's top, unless it's notAboutAI
//      (it costs points for another reason, such as deleting a teammate's work) with a why;
//   3. the question's ask assumes AI use ("How do you use Study Helper", "hand AI", "use it")
//      while a no-AI option is on offer.
// Also: in a lab, every full-credit option is shown green, as the best or as a no-AI option (NEUTRAL), and
// in the Challenge the no-AI path (n: true) scores full credit; and the
// best answer is never the longest option in its moment (the answer-length tell).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lit } from './helpers/ai-lab-unit.mjs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const LABS = ['thinking-with-ai', 'fact-checking-ai', 'ai-companions', 'creating-with-ai'];

// The answer-length tell: named exceptions only, each with its reason, so a reviewer sees it.
const LENGTH_EXCEPTIONS = {
    'thinking-with-ai c4b': 'AIF1 set the new no-AI option word for word ("Make his own flashcards / Quiz himself, no AI", 42 characters); the best answer, unchanged, is 46. Rewording either is William\'s call (flagged on the AIF1 PR).',
};

// An ask that takes AI use for granted.
const ASSUMES_AI = [
    /\b(?:how|what|when|which)\b[^?]*\buse (?:study helper|the ai|ai|it)\b/i,
    /\bhand (?:the )?ai\b/i,
];
export const assumesAI = (ask) => ASSUMES_AI.some((re) => re.test(ask));

// One scored question, normalized: { where, ask, aiGiven, why, best, opts: [{ v, text, s, usesAI, notAboutAI, why }] }.
// Returns the rule breaks as strings (empty when it's fine).
export function ruleBreaks(q) {
    const out = [];
    const top = Math.max(...q.opts.map((o) => o.s));
    for (const o of q.opts) {
        if (typeof o.usesAI !== 'boolean') out.push(`${q.where} "${o.text}": usesAI must be true or false`);
        if (o.notAboutAI && !(typeof o.why === 'string' && o.why.trim())) out.push(`${q.where} "${o.text}": notAboutAI needs a why`);
    }
    if (q.aiGiven && !(typeof q.why === 'string' && q.why.trim())) out.push(`${q.where}: aiGiven needs a why`);
    const topAI = q.opts.filter((o) => o.s === top && o.usesAI === true), topNoAI = q.opts.filter((o) => o.s === top && o.usesAI === false);
    if (topAI.length && !topNoAI.length && !q.aiGiven) out.push(`${q.where}: the only full-credit answer uses AI (add a no-AI option at full credit, or mark aiGiven with a why)`);
    for (const o of q.opts) if (o.usesAI === false && o.s < top && !o.notAboutAI) out.push(`${q.where} "${o.text}": skipping AI scores ${o.s} of ${top} (not using AI is never the weaker choice; or mark notAboutAI with a why)`);
    if (q.opts.some((o) => o.usesAI === false) && assumesAI(q.ask)) out.push(`${q.where}: the ask "${q.ask}" assumes AI use while a no-AI option is offered`);
    return out;
}

// --- the Challenge ----------------------------------------------------------------------------
const aicSrc = read('public/educational-games/ai-decisions/index.html');
const SC = lit(aicSrc, 'SCENARIO_DATA');
const aicQuestions = SC.map((s) => ({
    where: `Challenge ${s.id}`, ask: s.ask, aiGiven: s.aiGiven, why: s.why,
    opts: s.opts.map((o) => ({ v: o.t, text: o.t, s: o.s, n: !!o.n, usesAI: o.usesAI, notAboutAI: o.notAboutAI, why: o.why })),
    // the best answer, as the deal sees it: the first full-credit option that isn't the no-AI path
    best: s.opts.find((o) => o.s === 3 && !o.n).t,
}));

// --- the labs ---------------------------------------------------------------------------------
function labQuestions(slug) {
    const src = read(`public/jsh/ai-decisions-lab/${slug}/index.html`);
    const COMMIT = lit(src, 'COMMIT'), Q = lit(src, 'Q'), AI_USE = lit(src, 'AI_USE'), BEST = lit(src, 'BEST') || {};
    const NEUTRAL = /const NEUTRAL = new Set\((\[[^\]]*\])\)/.exec(src);
    const neutral = new Set(NEUTRAL ? JSON.parse(NEUTRAL[1]) : []);
    const scored = Object.keys(COMMIT).filter((q) => Object.values(COMMIT[q]).some(([, s]) => typeof s === 'number'));
    return { src, COMMIT, Q, AI_USE, BEST, neutral, scored, questions: scored.map((q) => {
        const askM = new RegExp(`id="q-${q}">([^<]*)<`).exec(src);
        const u = (AI_USE && AI_USE[q]) || { opts: {} };
        const text = Object.fromEntries(Q[q].opts.map((o) => [o[0], o.slice(1).join(' ')]));
        return {
            where: `${slug} ${q}`, ask: askM ? askM[1] : '', aiGiven: u.aiGiven, why: u.why, best: BEST[q] && text[BEST[q]],
            opts: Object.entries(COMMIT[q]).map(([v, [, s]]) => ({ v, text: text[v], s, ...(u.opts[v] || {}) })),
        };
    }) };
}
const LAB = Object.fromEntries(LABS.map((l) => [l, labQuestions(l)]));

test('every Challenge option says whether it uses AI', () => {
    assert.equal(SC.length, 24);
    for (const q of aicQuestions) for (const o of q.opts) assert.equal(typeof o.usesAI, 'boolean', `${q.where} "${o.text}"`);
});

test('every scored lab question has an AI_USE entry for exactly its options', () => {
    for (const [slug, L] of Object.entries(LAB)) {
        assert.ok(L.AI_USE, `${slug}: const AI_USE = { … } beside COMMIT`);
        assert.deepEqual(Object.keys(L.AI_USE).sort(), [...L.scored].sort(), `${slug}: AI_USE covers every scored question and nothing else`);
        for (const q of L.scored) {
            assert.ok(L.Q[q], `${slug} ${q}: in Q`);
            assert.deepEqual(Object.keys(L.AI_USE[q].opts).sort(), Object.keys(L.COMMIT[q]).sort(), `${slug} ${q}: one usesAI per option`);
            assert.ok(L.questions.find((x) => x.where === `${slug} ${q}`).ask, `${slug} ${q}: the page has its ask (id="q-${q}")`);
        }
    }
});

test('the no-AI rule holds in every scored question of the Challenge and the four labs', () => {
    const breaks = [...aicQuestions, ...Object.values(LAB).flatMap((L) => L.questions)].flatMap(ruleBreaks);
    assert.deepEqual(breaks, []);
});

test('a full-credit no-AI option is shown as full credit, never as the weaker pick', () => {
    // Challenge: every full-credit option, the no-AI path (n: true) included, shows as green
    // "Strong call" (William, 2026-12-14: no gray, no "also fine"); the no-AI path always scores 3.
    for (const q of aicQuestions) for (const o of q.opts) if (o.n) {
        assert.equal(o.s, 3, `${q.where}: the no-AI path scores 3`);
        assert.equal(o.usesAI, false, `${q.where} "${o.text}": n: true is a no-AI path`);
    }
    assert.match(aicSrc, /o\.s === 3 \? \["v3", "Strong call"\]/, 'full credit, with or without AI, is "Strong call"');
    assert.ok(!/Also fine|"neutral"|"n3"/.test(aicSrc), 'no "Also fine", gray card or gray dot for a no-AI pick');
    // Labs: every full-credit option is the one marked best, or in NEUTRAL (no AI, shown green the same way).
    for (const [slug, L] of Object.entries(LAB)) for (const q of L.scored) {
        for (const [v, [, s]] of Object.entries(L.COMMIT[q])) {
            const top = Math.max(...Object.values(L.COMMIT[q]).map(([, x]) => x ?? -1));
            if (s !== top) continue;
            assert.ok(L.BEST[q] === v || L.neutral.has(v), `${slug} ${q}.${v}: full credit, so it's the best answer or a no-AI option in NEUTRAL`);
            if (L.AI_USE[q].opts[v].usesAI === false && L.BEST[q] !== v) assert.ok(L.neutral.has(v), `${slug} ${q}.${v}: no AI, full credit → NEUTRAL`);
        }
        for (const v of L.neutral) if (L.COMMIT[q][v]) assert.equal(L.COMMIT[q][v][1], 3, `${slug} ${q}.${v}: a no-AI option scores 3`);
    }
    // A no-AI option looks exactly like the best answer: green, no gray card, no "also fine".
    for (const slug of LABS) {
        const src = LAB[slug].src;
        if (!/const NEUTRAL = /.test(src)) continue;
        assert.ok(!/also fine|\.out\.neutral|"neutral" : ""/.test(src), `${slug}: no "also fine" tag or gray card`);
        assert.ok(/NEUTRAL\.has\(x\) \? "works"/.test(src), `${slug}: no-AI options get the green "works" card`);
    }
});

test('the best answer is never the longest option in its moment (the answer-length tell)', () => {
    const all = [...aicQuestions, ...Object.values(LAB).flatMap((L) => L.questions.filter((q) => q.best))];
    const tells = [];
    for (const q of all) {
        const others = q.opts.filter((o) => o.text !== q.best).map((o) => o.text.length);
        if (q.best.length > Math.max(...others) && !LENGTH_EXCEPTIONS[q.where]) tells.push(`${q.where}: best "${q.best}" (${q.best.length}) is longer than every other option (${others.join(', ')})`);
    }
    assert.deepEqual(tells, []);
    for (const k of Object.keys(LENGTH_EXCEPTIONS)) {
        const q = all.find((x) => x.where === k);
        assert.ok(q, `${k}: an exception for a question that exists`);
        assert.ok(q.best.length > Math.max(...q.opts.filter((o) => o.text !== q.best).map((o) => o.text.length)), `${k}: no longer needed; delete the exception`);
    }
});

test('the guard catches what AIF1 fixed (the v1 words, with their AI use)', () => {
    const V1 = lit(aicSrc, 'SCENARIO_CHANGED_V1');
    const v1AI = { T1: [true, true, true], T2: [true, true, true], T4: [true, true, true], T6: [true, true, true] };
    for (const [id, uses] of Object.entries(v1AI)) {
        const q = { where: `v1 ${id}`, ask: V1[id].ask, opts: V1[id].opts.map((o, k) => ({ text: o.t, s: o.s, usesAI: uses[k] })) };
        assert.ok(ruleBreaks(q).some((b) => /only full-credit answer uses AI/.test(b)), `v1 ${id} breaks rule 1`);
    }
    for (const id of ['T1', 'T2', 'T6']) assert.ok(assumesAI(V1[id].ask), `v1 ${id}'s ask "${V1[id].ask}" assumes AI`);
    // v1 Lab 1: c4b asked "How should Jordan use AI tonight?" with no no-AI option; c3a's top answer was AI only.
    assert.ok(assumesAI('Quizzing yourself beat rereading in the research. How should Jordan use AI tonight?'));
    assert.ok(ruleBreaks({ where: 'v1 c3a', ask: 'Which message should Sarah send?', opts: [{ text: 'write', s: 0, usesAI: true }, { text: 'counter', s: 3, usesAI: true }, { text: 'reasons', s: 1, usesAI: true }] }).length);
    // Rule 2 and 3 on made-up questions.
    assert.ok(ruleBreaks({ where: 'x', ask: 'What do you do?', opts: [{ text: 'a', s: 3, usesAI: true }, { text: 'b', s: 1, usesAI: false }] }).some((b) => /skipping AI scores 1 of 3/.test(b)));
    assert.deepEqual(ruleBreaks({ where: 'x', ask: 'What do you do?', opts: [{ text: 'a', s: 3, usesAI: true }, { text: 'b', s: 3, usesAI: false }, { text: 'c', s: 1, usesAI: false, notAboutAI: true, why: 'deleting a teammate\'s work' }] }), []);
    assert.ok(ruleBreaks({ where: 'x', ask: 'How do you use it?', opts: [{ text: 'a', s: 3, usesAI: true }, { text: 'b', s: 3, usesAI: false }] }).some((b) => /assumes AI/.test(b)));
    assert.ok(!assumesAI('Do you use Study Helper\'s drafts?'), 'a yes/no ask does not assume AI');
});

test('the Challenge\'s v1 words read back in Mission Control for an attempt without labVersion 2', async () => {
    const { MODULE_DATA } = await import('../public/mission-control/module-data.js');
    const { choicesFor, stepOf } = await import('../public/mission-control/derive.js');
    const V1 = lit(aicSrc, 'SCENARIO_CHANGED_V1');
    const meta = MODULE_DATA.aic;
    assert.equal(meta.labVersion, lit(aicSrc, 'LAB_VERSION'));
    assert.equal(meta.labVersion, 2);
    SC.forEach((s, i) => s.opts.forEach((o, k) => {
        for (const [labVersion, want] of [[undefined, V1[s.id] ? V1[s.id].opts[k].t : o.t], [1, V1[s.id] ? V1[s.id].opts[k].t : o.t], [2, o.t]]) {
            const student = { modules: { aic: { attempts: { [i]: [{ choiceIndex: k, score: o.s, labVersion, timestamp: 1 }] } } } };
            const [c] = choicesFor(student, meta);
            assert.equal(stepOf(meta, c).choices[c.choiceIndex].text, want, `${s.id} option ${k}, labVersion ${labVersion}`);
        }
    }));
});
