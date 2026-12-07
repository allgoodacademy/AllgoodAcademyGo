// Professional Brand v2 (AA-54): keeps the page's choices, commits, deal, Jodi line ids,
// debrief pairs and icons in step. The full in-browser walk is tests/professional-brand-walk.test.mjs.
// No audio for this lab (Read mode): there is no manifest test and no start-card test here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PAGE = new URL('../public/jsh/digital-decisions-lab/professional-brand/index.html', import.meta.url);
const src = fs.readFileSync(PAGE, 'utf8');
const { MODULE_DATA } = await import('../public/mission-control/module-data.js');
const { choicesFor, stepOf, choiceTextFor } = await import('../public/mission-control/derive.js');
const LINES = JSON.parse(fs.readFileSync(new URL('../scripts/pb-jodi-lines.json', import.meta.url), 'utf8'));

// Everything from LAB_VERSION to the small helpers is data and pure functions (no DOM).
const start = src.indexOf('    const LAB_VERSION = ');
const end = src.indexOf('    // ── small helpers');
assert.ok(start > 0 && end > start, 'found the data block');
// debriefIds() reads the run's answers; lifted out so all 9 pairs can be checked here.
const debriefSrc = src.match(/    function debriefIds\(\) \{[\s\S]*?\n    \}\n/);
assert.ok(debriefSrc, 'found debriefIds()');
const P = vm.runInNewContext(`${src.slice(start, end)}
let S = {}, findHabit = null, audiencePrediction = null;
${debriefSrc[0]}
const debriefFor = (a, b) => { S = { c1: a, c5a: b }; return debriefIds(); };
({ LAB_VERSION, CASE_TITLES, CASE_CHOICES, CASE_TITLES_V1, CASE_CHOICES_V1, COMMIT, JODI_LINES, ICONS,
   DEALT, BEST, shuffled, bestRunOk, dealOk, newDeal, debriefFor });`, { Math });

for (const k of ['CASE_TITLES', 'CASE_CHOICES', 'CASE_TITLES_V1', 'CASE_CHOICES_V1', 'COMMIT', 'DEALT', 'BEST']) P[k] = JSON.parse(JSON.stringify(P[k]));

// data-v values offered on screen, per question, and their on-screen labels (main text, then the <small> hint)
const offered = {}, labels = {};
for (const m of src.matchAll(/data-q="(c\d+[a-z]?)"[\s\S]*?<\/div>/g)) {
    offered[m[1]] = [...m[0].matchAll(/data-v="([a-z0-9]+)"/g)].map((x) => x[1]);
    labels[m[1]] = Object.fromEntries([...m[0].matchAll(/data-v="([a-z0-9]+)">([\s\S]*?)<\/button>/g)].map((x) => [x[1], x[2].replace(/<small>[\s\S]*<\/small>/, '').replace(/<[^>]+>/g, '').trim()]));
}
// The question that commits each Case. Case 6 commits at 6c, carrying the 6b choice.
const CASE_OF = { c1: 0, c2b: 1, c3b: 2, c4b: 3, c5b: 4, c6b: 5 };
const ORDER = ['c2b', 'c3a', 'c3b', 'c4b', 'c6a', 'c6b'];

test('seven Cases; every committed question has a commit per button pointing at real choice text', () => {
    assert.equal(P.CASE_TITLES.length, 7);
    assert.equal(P.LAB_VERSION, 2);
    assert.match(src, /Telemetry\.init\(\{ module: 'professional-brand', gameName: 'Professional Brand', stepsTotal: 7 \}\)/);
    assert.deepEqual(Object.keys(P.COMMIT).sort(), Object.keys(CASE_OF).sort());
    for (const [q, map] of Object.entries(P.COMMIT)) {
        assert.deepEqual(Object.keys(map).sort(), [...offered[q]].sort(), `${q}: commits cover exactly the buttons`);
        const choices = P.CASE_CHOICES[CASE_OF[q]];
        assert.deepEqual(Object.values(map).map(([i]) => i).sort(), choices.map((_, i) => i), `${q}: canonical indexes are 0..n-1`);
        const best = Object.values(map).filter(([, s]) => s === 3).length;
        assert.equal(best, q === 'c1' ? 0 : 1, `${q}: ${q === 'c1' ? 'ungraded' : 'exactly one best option'}`);
        for (const [, s] of Object.values(map)) assert.ok(s === null || [0, 1, 3].includes(s), `${q}: best 3, others 0–1`);
    }
    for (const q of ['c2b', 'c3b', 'c4b', 'c6b']) assert.equal(P.COMMIT[q][P.BEST[q]][1], 3, `${q}: BEST is the 3-point answer`);
    assert.equal(P.COMMIT.c5b.early[1], 3, 'Case 5: messaging before the screenshot is best');
    assert.equal(P.CASE_CHOICES[6], null, 'Case 7 commits nothing');
    const calls = [...src.matchAll(/commit\('(c\d+[a-z]?)', [^,]+, (\d)/g)].map((m) => [m[1], Number(m[2])]);
    assert.equal(calls.length, 6, 'one commit per Case 1–6');
    for (const [q, i] of calls) assert.equal(CASE_OF[q], i, `${q} commits to Case ${i + 1}`);
    // predictions go into meta as data-v words, never positions; Case 6 commits at 6c with the 6b choice
    assert.match(src, /commit\('c2b', v, 1, \{ strangerRead: S\.c2a \}\)/);
    assert.match(src, /commit\('c3b', v, 2, \{ whoReads: S\.c3a \}\)/);
    assert.match(src, /commit\('c4b', v, 3, \{ whatsWrong: S\.c4a \}\)/);
    assert.match(src, /commit\('c5b', v, 4, \{ whoCanSee: S\.c5a, stepsWatched: stepState\(\) \}\)/);
    assert.match(src, /CASES\.c6c = [\s\S]*?commit\('c6b', S\.c6b, 5, \{ yoursToFix: S\.c6a, deleteMeansGone: v \}\)/);
});

test('Mission Control data is generated from these arrays, with v1 (Adan) kept readable', () => {
    const pb = MODULE_DATA['professional-brand'];
    assert.equal(pb.stepsTotal, 7);
    assert.equal(pb.labVersion, 2);
    assert.deepEqual(pb.steps.map((s) => s.title), P.CASE_TITLES);
    assert.deepEqual(pb.steps.map((s) => s.choices && s.choices.map((c) => c.text)), P.CASE_CHOICES);
    assert.deepEqual(pb.versions[1].steps.map((s) => s.title), P.CASE_TITLES_V1);
    assert.deepEqual(pb.versions[1].steps.map((s) => s.choices && s.choices.map((c) => c.text)), P.CASE_CHOICES_V1);
    // An old v1 attempt (no labVersion) reads as v1 words; a v2 one as v2 words.
    const student = { modules: { 'professional-brand': { attempts: {
        4: [{ choiceIndex: 1, score: 2, attemptKey: 'scenario_4', timestamp: 1 }],
        5: [{ choiceIndex: 0, score: 3, labVersion: 2, timestamp: 2 }],
    } } } };
    const [old, now] = choicesFor(student, pb);
    assert.equal(stepOf(pb, old).choices[old.choiceIndex].text, 'Messaged after the screenshot'); assert.equal(stepOf(pb, old).old, true);
    assert.equal(stepOf(pb, old).title, 'The Class Thread');
    assert.equal(choiceTextFor(stepOf(pb, now), now), 'Untag yourself, then ask Sarah to take it down');
    assert.equal(stepOf(pb, now).title, 'The tag');
});

test('canonical index: shuffle, answer, read back gives the words on the button clicked, never the position', () => {
    const pb = MODULE_DATA['professional-brand'];
    // on-screen button (main label) → the words Mission Control shows for it
    const WORDS = {
        c2b: { 'Read it through first': 'Read it through first: put the rant away, pin the comics, list both', 'Delete the old account': 'Delete the old account, list only the new one', 'Leave it off the form': 'List only the new one and leave the old one up' },
        c3b: { 'Send the same facts as a bug report': 'Send the same facts as a bug report', 'Post it': "Post it, it's true", 'Post it and tag the school': "Post it and tag the school's account" },
        c4b: { "Tell Jordan it's not going in like that": "Tell him it's not going in like that, and offer to rewrite it with him", 'Rewrite his section yourself': 'Rewrite his section yourself', 'Hand it in': "Hand it in, then tell Ms. Reyes which part wasn't yours" },
        c6b: { 'Untag yourself': 'Untag yourself, then ask Sarah to take it down', 'Ask Sarah to take it down': 'Ask Sarah to take it down, leave the tag for now', 'Leave it': 'Leave it and post better stuff so it sinks' },
    };
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let run = 0; run < 200; run++) {
        const deal = P.newDeal(rnd);
        for (const q of Object.keys(WORDS)) {
            const pos = run % deal[q].length;           // the student taps the same SPOT every time
            const v = deal[q][pos];                     // ...which the deal turns into this answer
            const onButton = labels[q][v];
            const [choiceIndex] = P.COMMIT[q][v];
            const attempt = { step: CASE_OF[q], choiceIndex, version: 2 };
            assert.equal(choiceTextFor(stepOf(pb, attempt), attempt), WORDS[q][onButton], `${q}: "${onButton}" at position ${pos}`);
        }
    }
    // Case 1 and Case 5 are never shuffled, and read back the same way
    for (const v of offered.c1) {
        const attempt = { step: 0, choiceIndex: P.COMMIT.c1[v][0], version: 2 };
        assert.ok(choiceTextFor(stepOf(pb, attempt), attempt).startsWith(labels.c1[v]), `c1: ${v}`);
    }
    for (const [v, w] of [['early', 'before'], ['late', 'after'], ['never', 'Never']]) {
        const attempt = { step: 4, choiceIndex: P.COMMIT.c5b[v][0], version: 2 };
        assert.match(choiceTextFor(stepOf(pb, attempt), attempt), new RegExp(w), `c5b: ${v}`);
    }
});

test('the deal: 200 seeded deals all pass dealOk, and the best answer never sits in one spot three times running', () => {
    assert.deepEqual(Object.keys(P.DEALT), ORDER, 'the six shuffled questions, in play order');
    assert.deepEqual(Object.keys(P.BEST), ORDER);
    for (const q of ORDER) {
        assert.deepEqual([...P.DEALT[q]].sort(), [...offered[q]].sort(), `${q}: the deal covers exactly the buttons`);
        assert.ok(P.DEALT[q].includes(P.BEST[q]), `${q}: best answer is dealt`);
    }
    for (const q of ['c1', 'c2a', 'c4a', 'c5a', 'c5b', 'c6c']) assert.ok(!(q in P.DEALT), `${q} is kept fixed`);
    assert.deepEqual(offered.c5a, ['six', 'call', 'everyone'], 'Case 5a stays a widening scale');
    assert.deepEqual(offered.c6c, ['yes', 'no']);
    let seed = 3; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    const seen = Object.fromEntries(ORDER.map((q) => [q, new Set()]));
    for (let i = 0; i < 200; i++) {
        const d = P.newDeal(rnd);
        assert.ok(P.dealOk(d), `deal ${i} passes dealOk`);
        const pos = ORDER.map((q) => d[q].indexOf(P.BEST[q]));
        for (let k = 2; k < pos.length; k++) assert.ok(!(pos[k] === pos[k - 1] && pos[k] === pos[k - 2]), `deal ${i}: best at ${pos.join(',')}`);
        ORDER.forEach((q, k) => seen[q].add(pos[k]));
    }
    for (const q of ORDER) assert.equal(seen[q].size, P.DEALT[q].length, `${q}: the best answer lands in every spot across runs`);
    const bad = { c2b: ['review', 'delete', 'leave'], c3a: ['anyone', 'devs', 'users'], c3b: ['bug', 'post', 'tag'], c4b: ['offer', 'rewrite', 'later'], c6a: ['tag', 'video', 'search'], c6b: ['both', 'ask', 'sink'] };
    assert.equal(P.dealOk(bad), false, 'best answer first three times running is rejected');
    assert.equal(P.dealOk({ ...P.newDeal(), c6b: ['both', 'ask'] }), false, 'a saved deal missing a button is not trusted');
    assert.equal(P.dealOk(null), false);
});

test('every Jodi line is word for word from pb-jodi-lines.json, and every voiced id the page uses has text', () => {
    assert.deepEqual(JSON.parse(JSON.stringify(P.JODI_LINES)), LINES);
    assert.equal(Object.keys(LINES).length, 54);
    const used = new Set([...src.matchAll(/data-jodi="([a-z0-9.]+)"/g)].map((m) => m[1]));
    for (const m of src.matchAll(/say\([^,]+, '([a-z0-9.]+)'/g)) used.add(m[1]);
    for (const q of ['c1', 'c2a', 'c2b', 'c3a', 'c3b', 'c4a', 'c4b', 'c5a', 'c5b', 'c6a', 'c6b', 'c6c']) {
        assert.ok(src.includes(`\`${q}.\${v}\``), `${q}.\${v} is how the page names it`);
        for (const v of offered[q]) used.add(`${q}.${v}`);
    }
    for (const a of offered.c1) for (const b of offered.c5a) for (const id of P.debriefFor(a, b)) used.add(id);
    for (const id of used) assert.ok(LINES[id], `${id} has a line`);
    assert.deepEqual([...used].sort(), Object.keys(LINES).sort(), 'every one of the 54 lines can be shown, and nothing else');
    assert.doesNotMatch(src, /lineText\([^)]*\)\s*\+|JODI_LINES\[[^\]]+\]\s*\+/, 'nothing is spliced into a voiced line');
});

test('the debrief plays the right two lines for all 9 combinations (Case 1 × Case 5 audience call)', () => {
    assert.deepEqual(offered.c1, ['nothing', 'chose', 'unsure']);
    let n = 0;
    for (const a of offered.c1) for (const b of offered.c5a) {
        assert.deepEqual([...P.debriefFor(a, b)], [`c7.a.${a}`, `c7.b.${b}`], `${a} × ${b}`);
        n++;
    }
    assert.equal(n, 9);
    assert.match(src, /debriefIds\(\);\s*say\(box, a, 'proud', \{ big: true, silent: true \}\);\s*say\(box, b, 'happy'/, 'two lines, in order');
});

test('copy kept: the takeaway source lines are on the page word for word', () => {
    for (const line of [
        'The FTC says employers, college admissions officers, coaches and teachers may look at what you post.',
        'The FTC says to slow down before you send a message and ask how it will make other people feel. Where to send it is Jodi’s own advice.',
        'Wikipedia’s own rules let anybody reuse its writing, but only with credit.',
        'The FTC says you can’t completely control who sees what you post, and that anyone who sees it can take a screenshot.',
        'Google says your best option is to remove content at its source: contact whoever posted it. The FTC says deleted posts can still be saved and shared.',
    ]) assert.ok(src.includes(line), line);
    assert.match(LINES['c3.tip'], /^Now that one's my own two cents, not a rule out of any handbook/, 'the routing tip is labeled as Jodi\'s own');
});

test('every inline icon is the bundled Lucide icon of that name', () => {
    const lucide = require('../public/assets/js/lucide.min.js');
    const L = lucide.icons || lucide;
    const pascal = (n) => n.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
    for (const [name, svg] of Object.entries(P.ICONS)) {
        const node = L[pascal(name)];
        assert.ok(node, `${name} exists in lucide.min.js as ${pascal(name)}`);
        const want = node.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
        assert.equal(svg, want, `${name} matches the bundled paths`);
    }
    for (const m of src.matchAll(/data-icon="([a-z-]+)"/g)) assert.ok(P.ICONS[m[1]], `data-icon="${m[1]}" is in ICONS`);
    for (const m of src.matchAll(/(?:icon|takeaway)\('([a-z-]+)'/g)) assert.ok(P.ICONS[m[1]], `icon('${m[1]}') is in ICONS`);
    for (const m of src.matchAll(/data-lucide="([a-z0-9-]+)"/g)) assert.ok(L[pascal(m[1])], `data-lucide="${m[1]}" exists`);
});

test('Read mode: no runtime call to ElevenLabs, no manifest shipped, and the badge states no scenario count', () => {
    assert.doesNotMatch(src, /elevenlabs\.io/i);
    assert.match(src, /'\/assets\/audio\/professional-brand\/manifest\.json'/);
    assert.equal(fs.existsSync(new URL('../public/assets/audio/professional-brand/', import.meta.url)), false, 'no audio folder: audio is deferred');
    assert.equal((src.match(/<audio id=/g) || []).length, 1, 'one <audio> element');
    assert.doesNotMatch(src.slice(src.indexOf('<main id="lab">'), src.indexOf('</main>')), /scenarios<\/strong>/, 'the badge states no scenario count');
});

test('Case 5 is click-driven: no timer moves the class forward', () => {
    const c5 = src.slice(src.indexOf('const STEPS = ['), src.indexOf('CASES.c5b ='));
    assert.doesNotMatch(c5, /setInterval|setTimeout/, 'only Keep watching advances a step');
    assert.match(c5, /stepState\(\) < 2 \? 'early' : 'late'/);
});

test('no element inside #lab gets a listener of its own (Restart would drop it)', () => {
    const lab = src.slice(src.indexOf('<main id="lab">'), src.indexOf('</main>'));
    const ids = [...lab.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(ids.includes('keep-watching') && ids.length > 20, 'found the ids inside #lab');
    for (const id of ids) {
        const e = id.replace(/[-]/g, '\\-');
        assert.doesNotMatch(src, new RegExp(`(\\$\\('#${e}'\\)|getElementById\\('${e}'\\))\\s*\\.(addEventListener|on[a-z]+\\s*=)`), `#${id}: handle its events on the document`);
    }
});
