// Digital Citizenship v2 (AA-50): keeps the page's choices, commits, deal, Jodi line ids,
// debrief pairs and icons in step. The full in-browser walk is tests/digital-citizenship-walk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PAGE = new URL('../public/jsh/digital-decisions-lab/digital-citizenship/index.html', import.meta.url);
const src = fs.readFileSync(PAGE, 'utf8');
const { MODULE_DATA } = await import('../public/mission-control/module-data.js');
const { choicesFor, stepOf, choiceTextFor } = await import('../public/mission-control/derive.js');
const LINES = JSON.parse(fs.readFileSync(new URL('../scripts/dc-jodi-lines.json', import.meta.url), 'utf8'));

// Everything from LAB_VERSION to the small helpers is data and pure functions (no DOM).
const start = src.indexOf('    const LAB_VERSION = ');
const end = src.indexOf('    // ── small helpers');
assert.ok(start > 0 && end > start, 'found the data block');
// debriefIds() reads the run's answers; lifted out so all 12 pairs can be checked here.
const debriefSrc = src.match(/    function debriefIds\(\) \{[\s\S]*?\n    \}\n/);
assert.ok(debriefSrc, 'found debriefIds()');
const P = vm.runInNewContext(`${src.slice(start, end)}
let S = {}, sourceHabit = null, aiPrediction = null;
${debriefSrc[0]}
const debriefFor = (a, b) => { S = { c1: a, c3: b }; return debriefIds(); };
({ LAB_VERSION, CASE_TITLES, CASE_CHOICES, CASE_TITLES_V1, CASE_CHOICES_V1, COMMIT, JODI_LINES, ICONS,
   DEALT, BEST, shuffled, bestRunOk, dealOk, newDeal, debriefFor });`, { Math });

for (const k of ['CASE_TITLES', 'CASE_CHOICES', 'CASE_TITLES_V1', 'CASE_CHOICES_V1', 'COMMIT', 'DEALT', 'BEST']) P[k] = JSON.parse(JSON.stringify(P[k]));

// data-v values offered on screen, per question, and their on-screen labels (without the <small> hint)
const offered = {}, labels = {};
for (const m of src.matchAll(/data-q="(c\d+[a-z]?)"[\s\S]*?<\/div>/g)) {
    offered[m[1]] = [...m[0].matchAll(/data-v="([a-z0-9]+)"/g)].map((x) => x[1]);
    labels[m[1]] = Object.fromEntries([...m[0].matchAll(/data-v="([a-z0-9]+)">([\s\S]*?)<\/button>/g)].map((x) => [x[1], x[2].replace(/<small>[\s\S]*<\/small>/, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim()]));
}
const CASE_OF = { c1: 0, c2b: 1, c3: 2, c4b: 3, c5b: 4, c6b: 5 };

test('seven Cases; every committed question has a commit per button pointing at real choice text', () => {
    assert.equal(P.CASE_TITLES.length, 7);
    assert.equal(P.LAB_VERSION, 2);
    assert.match(src, /Telemetry\.init\(\{ module: 'digital-citizenship', gameName: 'Digital Citizenship', stepsTotal: 7 \}\)/);
    assert.deepEqual(Object.keys(P.COMMIT).sort(), Object.keys(CASE_OF).sort());
    for (const [q, map] of Object.entries(P.COMMIT)) {
        assert.deepEqual(Object.keys(map).sort(), [...offered[q]].sort(), `${q}: commits cover exactly the buttons`);
        const choices = P.CASE_CHOICES[CASE_OF[q]];
        assert.deepEqual(Object.values(map).map(([i]) => i).sort(), choices.map((_, i) => i), `${q}: canonical indexes are 0..n-1`);
        const best = Object.values(map).filter(([, s]) => s === 3).length;
        assert.equal(best, q === 'c1' ? 0 : 1, `${q}: ${q === 'c1' ? 'ungraded' : 'exactly one best option'}`);
        for (const [, s] of Object.values(map)) assert.ok(s === null || [0, 1, 3].includes(s), `${q}: best 3, others 0–1`);
    }
    for (const q of ['c2b', 'c4b', 'c5b', 'c6b']) assert.equal(P.COMMIT[q][P.BEST[q]][1], 3, `${q}: BEST is the 3-point answer`);
    assert.equal(P.COMMIT.c3.cant[1], 3, 'Case 3: "Can\'t know without looking" is best');
    assert.equal(P.CASE_CHOICES[6], null, 'Case 7 commits nothing');
    // every commit() call names a question and Case that agree with CASE_OF
    const calls = [...src.matchAll(/commit\('(c\d+[a-z]?)', [^,]+, (\d)/g)].map((m) => [m[1], Number(m[2])]);
    assert.equal(calls.length, 6, 'one commit per Case 1–6');
    for (const [q, i] of calls) assert.equal(CASE_OF[q], i, `${q} commits to Case ${i + 1}`);
    // the shuffled questions' own answers go into meta as data-v words, never positions
    assert.match(src, /commit\('c2b', v, 1, \{ firstCheck: S\.c2a \}\)/);
    assert.match(src, /commit\('c4b', S\.c4b, 3, \{ creditMeansPermission: S\.c4a, slideImage: v \}\)/);
    assert.match(src, /commit\('c6b', v, 5, \{ reachesNext: S\.c6a \}\)/);
});

test('Mission Control data is generated from these arrays, with v1 (Pete) kept readable', () => {
    const dc = MODULE_DATA['digital-citizenship'];
    assert.equal(dc.stepsTotal, 7);
    assert.equal(dc.labVersion, 2);
    assert.deepEqual(dc.steps.map((s) => s.title), P.CASE_TITLES);
    assert.deepEqual(dc.steps.map((s) => s.choices && s.choices.map((c) => c.text)), P.CASE_CHOICES);
    assert.deepEqual(dc.versions[1].steps.map((s) => s.title), P.CASE_TITLES_V1);
    assert.deepEqual(dc.versions[1].steps.map((s) => s.choices && s.choices.map((c) => c.text)), P.CASE_CHOICES_V1);
    // An old v1 attempt (no labVersion) reads as v1 words; a v2 one as v2 words.
    const student = { modules: { 'digital-citizenship': { attempts: {
        4: [{ choiceIndex: 1, score: 2, attemptKey: 'scenario_4', timestamp: 1 }],
        5: [{ choiceIndex: 0, score: 3, labVersion: 2, timestamp: 2 }],
    } } } };
    const [old, now] = choicesFor(student, dc);
    assert.equal(stepOf(dc, old).choices[old.choiceIndex].text, 'Reported first, then told Della'); assert.equal(stepOf(dc, old).old, true);
    assert.equal(stepOf(dc, old).title, 'The One You Know Is Fake');
    assert.equal(choiceTextFor(stepOf(dc, now), now), 'Report him, then block him');
    assert.equal(stepOf(dc, now).title, 'The lobby');
});

test('shuffle, answer, read back: the words are the ones on the button clicked, never the position', () => {
    const dc = MODULE_DATA['digital-citizenship'];
    // on-screen button → the words Mission Control shows for it
    const WORDS = {
        c2b: { "The district's own website": "Checked the district's own website", 'The replies under it': 'Read the replies under it', 'Repost it with "is this real?"': 'Reposted it asking "is this real?"' },
        c4b: { "Share Mira's own post": "Share the artist's own post", 'Post his copy with credit': 'Post his copy with credit', 'Crop the signature off': 'Crop the signature off' },
        c5b: { 'Message Sarah privately': 'Message Sarah privately with what you found', 'Comment "FAKE" under it': 'Comment "FAKE" under her post', 'Reshare it: "is this real??"': 'Reshare it asking "is this real??"' },
        c6b: { 'Report him, then block him': 'Report him, then block him', 'Mute him and keep playing': 'Mute him and keep playing', 'Answer back': 'Answer back' },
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
            assert.equal(choiceTextFor(stepOf(dc, attempt), attempt), WORDS[q][onButton], `${q}: "${onButton}" at position ${pos}`);
        }
    }
    // Case 3's scale is never shuffled, and reads back the same way
    for (const v of offered.c3) {
        const attempt = { step: 2, choiceIndex: P.COMMIT.c3[v][0], version: 2 };
        assert.match(choiceTextFor(stepOf(dc, attempt), attempt).toLowerCase(), new RegExp({ all: 'all three', some: 'some', none: 'none', cant: "can't know" }[v]));
    }
});

test('the deal: 200 seeded deals all pass dealOk, and the best answer never sits in one spot three times running', () => {
    const order = ['c2a', 'c2b', 'c4b', 'c4c', 'c5b', 'c6a', 'c6b'];
    assert.deepEqual(Object.keys(P.DEALT), order, 'the seven shuffled questions, in play order');
    assert.deepEqual(Object.keys(P.BEST), order);
    for (const q of order) {
        assert.deepEqual([...P.DEALT[q]].sort(), [...offered[q]].sort(), `${q}: the deal covers exactly the buttons`);
        assert.ok(P.DEALT[q].includes(P.BEST[q]), `${q}: best answer is dealt`);
    }
    for (const q of ['c1', 'c3', 'c4a', 'c5a']) assert.ok(!(q in P.DEALT), `${q} is kept fixed`);
    assert.equal(offered.c5a[offered.c5a.length - 1], 'cant', '"Can\'t tell yet" stays last');
    let seed = 3; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    const seen = Object.fromEntries(order.map((q) => [q, new Set()]));
    for (let i = 0; i < 200; i++) {
        const d = P.newDeal(rnd);
        assert.ok(P.dealOk(d), `deal ${i} passes dealOk`);
        const pos = order.map((q) => d[q].indexOf(P.BEST[q]));
        for (let k = 2; k < pos.length; k++) assert.ok(!(pos[k] === pos[k - 1] && pos[k] === pos[k - 2]), `deal ${i}: best at ${pos.join(',')}`);
        order.forEach((q, k) => seen[q].add(pos[k]));
    }
    for (const q of order) assert.equal(seen[q].size, P.DEALT[q].length, `${q}: the best answer lands in every spot across runs`);
    const bad = { c2a: ['newtab', 'about', 'looks'], c2b: ['district', 'replies', 'repost'], c4b: ['share', 'credit', 'crop'], c4c: ['email', 'filter', 'engine'], c5b: ['comment', 'private', 'reshare'], c6a: ['mute', 'report', 'answer', 'leave'], c6b: ['block', 'mute', 'answer'] };
    assert.equal(P.dealOk(bad), false, 'best answer first three times running is rejected');
    assert.equal(P.dealOk({ ...P.newDeal(), c6b: ['block', 'mute'] }), false, 'a saved deal missing a button is not trusted');
    assert.equal(P.dealOk(null), false);
});

test('every Jodi line is word for word from dc-jodi-lines.json, and every id the page shows exists', () => {
    assert.deepEqual(JSON.parse(JSON.stringify(P.JODI_LINES)), LINES);
    assert.equal(Object.keys(LINES).length, 52);
    const used = new Set([...src.matchAll(/data-jodi="([a-z0-9.]+)"/g)].map((m) => m[1]));
    for (const m of src.matchAll(/say\([^,]+, '([a-z0-9.]+)'/g)) used.add(m[1]);
    // templated ids: `c1.${v}`, `c2a.${v}`, `c2b.${v}`, `c3p.${v}`, `c4a.${v}`, `c4b.${v}`, `c4c.${v}`, `c5a.${v}`, `c5b.${v}`, `c6b.${v}`
    for (const [prefix, q] of [['c1', 'c1'], ['c2a', 'c2a'], ['c2b', 'c2b'], ['c3p', 'c3'], ['c4a', 'c4a'], ['c4b', 'c4b'], ['c4c', 'c4c'], ['c5a', 'c5a'], ['c5b', 'c5b'], ['c6b', 'c6b']]) {
        assert.ok(src.includes(`\`${prefix}.\${v}\``), `${prefix}.\${v} is how the page names it`);
        for (const v of offered[q]) used.add(`${prefix}.${v}`);
    }
    for (const id of ['c6a.report', 'c6a.answer', 'c6a.quiet']) { assert.ok(src.includes(`'${id}'`)); used.add(id); }
    for (const a of offered.c1) for (const b of offered.c3) for (const id of P.debriefFor(a, b)) used.add(id);
    for (const id of used) assert.ok(LINES[id], `${id} has a line`);
    assert.deepEqual([...used].sort(), Object.keys(LINES).sort(), 'every one of the 52 lines can be shown, and nothing else');
    assert.doesNotMatch(src, /lineText\([^)]*\)\s*\+|JODI_LINES\[[^\]]+\]\s*\+/, 'nothing is spliced into a voiced line');
});

test('the debrief plays the right two lines for all 12 combinations (Case 1 × Case 3 prediction)', () => {
    assert.deepEqual(offered.c1, ['looks', 'top', 'check']);
    assert.deepEqual(offered.c3, ['all', 'some', 'none', 'cant']);
    let n = 0;
    for (const a of offered.c1) for (const b of offered.c3) {
        assert.deepEqual([...P.debriefFor(a, b)], [`c7.a.${a}`, `c7.b.${b}`], `${a} × ${b}`);
        n++;
    }
    assert.equal(n, 12);
    assert.match(src, /debriefIds\(\);\s*say\(box, a, 'proud', \{ big: true, silent: true \}\);\s*say\(box, b, 'happy'/, 'two lines, in order');
});

test('copy kept: the takeaway source lines and the Case 6 definition are on the page word for word', () => {
    for (const line of [
        'Researchers at Stanford found that fact checkers judge a site by leaving it, and that students who learned this got much better at spotting unreliable sites.',
        'NIST, the government’s standards lab, warns that AI tools can make up citations.',
        'The U.S. Copyright Office says that when you’re not sure, get the owner’s permission.',
        'The FTC says not to trust a fundraiser just because a friend shared it, and that it’s safer to give on the charity’s own website.',
        'StopBullying.gov says to block and report a player who’s bullying, take a break, and tell a trusted adult.',
    ]) assert.ok(src.includes(line), line);
    assert.match(LINES['c6.intro'], /hateful words aimed at who people are, not how they play/);
    assert.match(LINES['c5b.private'], /report the fake to the FTC\.$/);
    assert.match(src, /role="img" aria-label="A ranked game lobby[^"]*the words are blocked out\./, 'the lobby describes its bleeped lines');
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
    for (const m of src.matchAll(/\['(?:ok|warn|bad)', '([a-z-]+)'/g)) assert.ok(P.ICONS[m[1]], `result icon '${m[1]}' is in ICONS`);
    for (const m of src.matchAll(/data-lucide="([a-z0-9-]+)"/g)) assert.ok(L[pascal(m[1])], `data-lucide="${m[1]}" exists`);
});

test('no runtime call to ElevenLabs; audio comes from the self-hosted manifest', () => {
    assert.doesNotMatch(src, /elevenlabs\.io/i);
    assert.match(src, /'\/assets\/audio\/digital-citizenship\/manifest\.json'/);
    assert.equal((src.match(/<audio id=/g) || []).length, 1, 'one <audio> element');
    assert.doesNotMatch(src.slice(src.indexOf('<main id="lab">'), src.indexOf('</main>')), /scenarios<\/strong>/, 'the badge states no scenario count');
});

test('no element inside #lab gets a listener of its own (Restart would drop it)', () => {
    const lab = src.slice(src.indexOf('<main id="lab">'), src.indexOf('</main>'));
    const ids = [...lab.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(ids.includes('trace-back') && ids.length > 20, 'found the ids inside #lab');
    for (const id of ids) {
        const e = id.replace(/[-]/g, '\\-');
        assert.doesNotMatch(src, new RegExp(`(\\$\\('#${e}'\\)|getElementById\\('${e}'\\))\\s*\\.(addEventListener|on[a-z]+\\s*=)`), `#${id}: handle its events on the document`);
    }
});

// AA-50 audio: Jodi v1.0 clips cut from William's nine FLACs by scripts/cut-dc-audio.mjs.
// Every line id the page can show has a clip; names are <id-with-dashes>-<first 8 of
// sha256>.mp3, so a changed clip always gets a new name (mp3s are cached for a year).
test('the audio manifest covers every Jodi line with a real, correctly named clip', async () => {
    const { createHash } = await import('node:crypto');
    const dir = new URL('../public/assets/audio/digital-citizenship/', import.meta.url);
    const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8'));
    assert.deepEqual(Object.keys(manifest).sort(), Object.keys(P.JODI_LINES).sort(), 'one clip per line id, all 52');
    const files = new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.mp3')));
    for (const [id, p] of Object.entries(manifest)) {
        const m = p.match(/^\/assets\/audio\/digital-citizenship\/([a-z0-9-]+)-([0-9a-f]{8})\.mp3$/);
        assert.ok(m, `${id}: ${p} is a self-hosted, hashed mp3 path`);
        assert.equal(m[1], id.replace(/\./g, '-'), `${id}: file name matches its id`);
        const bytes = fs.readFileSync(new URL(`${m[1]}-${m[2]}.mp3`, dir));
        assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 8), m[2], `${id}: hash in the name matches the file`);
        files.delete(`${m[1]}-${m[2]}.mp3`);
    }
    assert.deepEqual([...files], [], 'no mp3 in the folder that the manifest does not use');
    const ts = JSON.parse(fs.readFileSync(new URL('../scripts/dc-jodi-audio-timestamps.json', import.meta.url), 'utf8'));
    assert.deepEqual(Object.keys(ts).sort(), Object.keys(LINES).sort(), 'the timestamps cover every line');
    for (const [id, t] of Object.entries(ts)) assert.equal(t.text, LINES[id], `${id}: the recorded text is the line's text`);
});

// The Listen/Read card on every fresh start (real page in Chromium, real manifest; see the fixture).
import { startCardTests } from './fixtures/start-card-browser.mjs';
startCardTests({ lab: 'digital-citizenship', midLab: (c1) => ({ v: 2, highestUnlocked: 1, state: JSON.stringify({ answers: { c1 } }) }) });
