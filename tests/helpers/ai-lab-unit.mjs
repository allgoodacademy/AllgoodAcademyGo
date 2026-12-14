// SHARED UNIT CHECKS FOR THE FOUR AI DECISIONS LABS (AID1, AA-106, 2026-12-12).
//
// Each lab's test file (tests/<slug>.test.mjs) calls labUnitTests() with the scores table
// copied from its approved mockup, so a later edit to a score fails here. What it checks:
//   - Jodi's lines in the page are word for word scripts/<slug>-jodi-lines.json, and every
//     line the markup asks for exists
//   - every icon the page draws is in the bundled Lucide (no Lucide "lightbulb": the only
//     lightbulb is the brand SVG)
//   - 200 seeded deals: each a shuffle of the same options, best answer never in the same
//     slot three questions running
//   - canonical indices: a commit's choiceIndex is the option's place in Q, and reads back
//     through Mission Control to that Case's CASE_CHOICES words
//   - the scores table (COMMIT) is the mockup's, and "not using AI" options score 3
//   - telemetry: Telemetry.init, one commit per graded Case, labVersion, no network call to
//     an AI service, prompt cards off unless ?prompts=on
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export const LUCIDE = require('../../public/assets/js/lucide.min.js');
const lucideIcons = LUCIDE.icons || LUCIDE;
export const pascal = (n) => n.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('');

// Pulls `const NAME = <literal>` out of a page and evaluates it (data only), walking
// brackets, strings and // comments so nested literals end in the right place.
export function lit(src, name) {
    const m = new RegExp(`(?:^|\\n)\\s*const ${name} = `).exec(src);
    if (!m) return undefined;
    let i = m.index + m[0].length;
    const start = i;
    let depth = 0, q = null, esc = false;
    for (; i < src.length; i++) {
        const c = src[i];
        if (q) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === q) q = null; continue; }
        if (c === '"' || c === "'" || c === '`') { q = c; continue; }
        if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i) - 1; continue; }
        if ('([{'.includes(c)) depth++;
        else if (')]}'.includes(c)) depth--;
        else if ((c === ';' || c === '\n') && depth === 0) break;
    }
    return new Function(`return (${src.slice(start, i)});`)();
}
// A one-line `function name(...) { ... }` from the page.
export function fn(src, name) {
    const m = new RegExp(`\\nfunction ${name}\\([^\\n]*\\n`).exec(src);
    assert.ok(m, `found function ${name}`);
    return m[0];
}

// A seeded random (mulberry32), so 200 deals are the same 200 every run.
export function seeded(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function labUnitTests({ slug, name, expectedCommit, neutral = [], ungraded = [], classOnlyCase = null, labVersion = 1 }) {
    const src = fs.readFileSync(new URL(`../../public/jsh/ai-decisions-lab/${slug}/index.html`, import.meta.url), 'utf8');
    const LINES = JSON.parse(fs.readFileSync(new URL(`../../scripts/${slug}-jodi-lines.json`, import.meta.url), 'utf8'));
    const P = {};
    for (const k of ['LAB_VERSION', 'CASE_TITLES', 'CASE_CHOICES', 'CASE_TITLES_V1', 'CASE_CHOICES_V1', 'COMMIT', 'JODI_LINES', 'ICON_NAMES', 'Q', 'DEALT', 'BEST', 'TOTAL']) P[k] = lit(src, k);
    // const TOTAL = 6; shares its line with PROMPTS_ON in one lab
    if (P.TOTAL === undefined) P.TOTAL = Number((src.match(/const TOTAL = (\d+);/) || [])[1]);
    // Which question commits which Case: commit("q", v, <caseIndex>, …).
    const caseOf = Object.fromEntries([...src.matchAll(/commit\("(c\w+)", [\w.]+, (\d)/g)].map((m) => [m[1], Number(m[2])]));
    // Cases committed through commitCase() directly (tallied widgets).
    const direct = [...src.matchAll(/commitCase\((\d), /g)].map((m) => Number(m[1]));

    test(`${name}: six Cases, Telemetry.init, one commit per Case 1–5 with labVersion`, () => {
        assert.equal(P.TOTAL, 6);
        assert.equal(P.CASE_TITLES.length, 6);
        assert.equal(P.CASE_CHOICES.length, 6);
        assert.equal(P.CASE_CHOICES[5], null, 'the Debrief commits nothing');
        assert.equal(P.LAB_VERSION, labVersion);
        assert.ok(src.includes(`Telemetry.init({ module: '${slug}', gameName: '${name}', stepsTotal: 6 })`), 'Telemetry.init with module, gameName and stepsTotal');
        assert.match(src, /AuthCore\.startSession\(\)/);
        const committed = [...Object.values(caseOf), ...direct].sort();
        assert.deepEqual(committed, [0, 1, 2, 3, 4], 'exactly one commit for each of Cases 1–5');
        assert.match(src, /labVersion: LAB_VERSION/);
        assert.match(src, /window\.logModuleCompletion\(\)/, 'logModuleCompletion from advanceFromPage');
        assert.match(src, /pageNum === TOTAL_PAGES - 1 && window\.logModuleCompletion/);
    });

    test(`${name}: Jodi's lines are word for word scripts/${slug}-jodi-lines.json`, () => {
        assert.deepEqual(P.JODI_LINES, LINES);
        for (const m of src.matchAll(/data-jodi="([^"]+)"/g)) assert.ok(LINES[m[1]], `line ${m[1]} exists`);
        for (const m of src.matchAll(/say\([^,]+, "([a-z0-9.]+)"/g)) assert.ok(LINES[m[1]] || Object.keys(LINES).some((k) => k.startsWith(m[1])), `line ${m[1]} exists`);
    });

    test(`${name}: every icon is in the bundled Lucide, and no Lucide lightbulb`, () => {
        assert.ok(Array.isArray(P.ICON_NAMES) && P.ICON_NAMES.length);
        for (const n of P.ICON_NAMES) assert.ok(Array.isArray(lucideIcons[pascal(n)]), `Lucide has ${n}`);
        assert.ok(!P.ICON_NAMES.some((n) => /lightbulb|lamp/.test(n)), 'no Lucide lightbulb');
        const used = new Set([...src.matchAll(/data-icon="([a-z0-9-]+)"/g), ...src.matchAll(/icon\("([a-z0-9-]+)"\)/g)].map((m) => m[1]));
        for (const n of used) assert.ok(P.ICON_NAMES.includes(n), `${n} is in ICON_NAMES`);
        assert.match(src, /<script src="\/assets\/js\/lucide\.min\.js"><\/script>/);
        assert.ok(!/data:image\/[a-z+]+;base64/.test(src), 'no inline base64 images');
        assert.match(src, /\/assets\/brand\/allgood-lightbulb\.svg/);
    });

    test(`${name}: 200 seeded deals keep every option and never put the best answer in the same slot 3× running`, () => {
        const shuffledSrc = fn(src, 'shuffled'), runSrc = fn(src, 'bestRunOk'), dealSrc = fn(src, 'newDeal');
        const make = new Function('DEALT', 'BEST', `${shuffledSrc}${runSrc}${dealSrc} return newDeal;`)(P.DEALT, P.BEST);
        for (let seed = 1; seed <= 200; seed++) {
            const d = make(seeded(seed));
            for (const q of Object.keys(P.DEALT)) assert.deepEqual([...d[q]].sort(), [...P.DEALT[q]].sort(), `seed ${seed} ${q}`);
            const slots = Object.keys(P.BEST).map((q) => d[q].indexOf(P.BEST[q]));
            for (let i = 2; i < slots.length; i++) assert.ok(!(slots[i] === slots[i - 1] && slots[i] === slots[i - 2]), `seed ${seed}: best in slot ${slots[i]} three times running`);
        }
    });

    test(`${name}: canonical indices read back to the words clicked`, async () => {
        const { MODULE_DATA } = await import('../../public/mission-control/module-data.js');
        const { choicesFor, stepOf } = await import('../../public/mission-control/derive.js');
        const meta = MODULE_DATA[slug];
        assert.equal(meta.indexBase, 0);
        assert.deepEqual(meta.steps.map((s) => s.title), P.CASE_TITLES);
        assert.deepEqual(meta.steps.map((s) => s.choices && s.choices.map((c) => c.text)), P.CASE_CHOICES);
        for (const [q, map] of Object.entries(P.COMMIT)) {
            const order = P.Q[q].opts.map((o) => o[0]);
            const ci = caseOf[q] ?? null;
            for (const [v, [i]] of Object.entries(map)) {
                assert.equal(order.indexOf(v), i, `${q}.${v}: choiceIndex is its place in the canonical order`);
                // the attempt a click on v writes, read back the way Mission Control reads it
                const at = ci == null ? direct.find(() => true) : ci;
                const student = { modules: { [slug]: { attempts: { [at]: [{ choiceIndex: i, score: map[v][1], labVersion: P.LAB_VERSION, timestamp: 1 }] } } } };
                const [c] = choicesFor(student, meta);
                assert.equal(stepOf(meta, c).choices[c.choiceIndex].text, P.CASE_CHOICES[at][i], `${q}.${v} reads back as "${P.CASE_CHOICES[at][i]}"`);
            }
        }
        // A lab rebuilt in place (labVersion > 1) keeps its v1 words: an older attempt reads back
        // in the words that student clicked (docs/goodblock-integration-checklist.md).
        if (P.LAB_VERSION > 1) {
            assert.ok(P.CASE_CHOICES_V1 && P.CASE_TITLES_V1, 'CASE_TITLES_V1 / CASE_CHOICES_V1 beside LAB_VERSION');
            assert.equal(meta.labVersion, P.LAB_VERSION);
            P.CASE_CHOICES_V1.forEach((row, at) => (row || []).forEach((text, i) => {
                for (const lv of [undefined, 1]) {
                    const [c] = choicesFor({ modules: { [slug]: { attempts: { [at]: [{ choiceIndex: i, score: null, labVersion: lv, timestamp: 1 }] } } } }, meta);
                    assert.equal(stepOf(meta, c).choices[c.choiceIndex].text, text, `v1 Case ${at + 1} option ${i} reads back in its v1 words`);
                }
            }));
        }
        if (classOnlyCase != null) {
            assert.equal(meta.steps[classOnlyCase].classOnly, true, `Case ${classOnlyCase + 1} is class totals only in Mission Control`);
            assert.ok(meta.steps.filter((s) => s.classOnly).length === 1);
        } else assert.ok(!meta.steps.some((s) => s.classOnly));
    });

    test(`${name}: the scores table is the approved mockup's; "not using AI" scores 3`, () => {
        assert.deepEqual(P.COMMIT, expectedCommit);
        for (const [q, v] of neutral) assert.equal(P.COMMIT[q][v][1], 3, `${q}.${v} (not using AI) scores 3`);
        for (const q of ungraded) assert.ok(Object.values(P.COMMIT[q]).every(([, s]) => s === null), `${q} is ungraded`);
        for (const [q, map] of Object.entries(P.COMMIT)) for (const [, s] of Object.values(map)) assert.ok(s === null || [0, 1, 3].includes(s), `${q}: scores are 3, 1, 0 or null`);
    });

    test(`${name}: no AI service, no gate, prompt cards off unless ?prompts=on, no typed text`, () => {
        // No live AI: no AI API host anywhere, and no fetch / XHR / WebSocket of the page's own.
        // (Source cards may cite an AI company's help page; that is a link, not a call.)
        assert.ok(!/api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis|api-inference\.huggingface|\/v1\/(chat|completions|messages)/i.test(src), 'no AI service host');
        assert.ok(!/\bfetch\(|XMLHttpRequest|new WebSocket|sendBeacon/.test(src), 'the lab makes no network call of its own');
        assert.match(src, /const PROMPTS_ON = \/\[\?&\]prompts=on\\b\/\.test\(location\.search\)/);
        assert.ok(!/prompts=off/.test(src.replace(/\/\/[^\n]*/g, '')), 'no ?prompts=off switch left');
        assert.ok(!/<(textarea|input)\b/.test(src), 'nothing to type into in the lab itself');
        assert.ok(!/id="start"|class="start-card"/.test(src), 'no start card (Read mode only)');
    });
}
