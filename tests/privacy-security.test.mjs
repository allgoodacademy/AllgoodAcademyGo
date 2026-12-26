// Privacy & Security v2 (AA-38): keeps the page's choices, commits, deal, Jodi line ids,
// icons and Case 4 numbers in step. The full in-browser walk is tests/privacy-security-walk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PAGE = new URL('../public/jsh/digital-decisions-lab/privacy-security/index.html', import.meta.url);
const src = fs.readFileSync(PAGE, 'utf8');
const { MODULE_DATA } = await import('../public/mission-control/module-data.js');
const { choicesFor, stepOf, choiceTextFor } = await import('../public/mission-control/derive.js');
const LINES = JSON.parse(fs.readFileSync(new URL('../scripts/ps-jodi-lines.json', import.meta.url), 'utf8'));

// Everything from LAB_VERSION to the small helpers is data and pure functions (no DOM).
const start = src.indexOf('    const LAB_VERSION = ');
const end = src.indexOf('    // ── small helpers');
assert.ok(start > 0 && end > start, 'found the data block');
const P = vm.runInNewContext(`${src.slice(start, end)}
({ LAB_VERSION, CASE_TITLES, CASE_CHOICES, CASE_TITLES_V1, CASE_CHOICES_V1, COMMIT, callsScore, JODI_LINES, ICONS,
   SORT, SORT_IDS, FISH_IDS, FISH_REAL, shuffled, sortOrderOk, fishOrderOk, dealOk, newDeal, crackSeconds, aboutTime, PW, barPct });`, { Math });

for (const k of ['CASE_TITLES', 'CASE_CHOICES', 'CASE_TITLES_V1', 'CASE_CHOICES_V1', 'COMMIT']) P[k] = JSON.parse(JSON.stringify(P[k]));

// data-v values offered on screen, per question, and their on-screen labels
const offered = {}, labels = {};
for (const m of src.matchAll(/data-q="(c\d+b?)"[\s\S]*?<\/div>/g)) {
    offered[m[1]] = [...m[0].matchAll(/data-v="([a-z0-9]+)"/g)].map((x) => x[1]);
    labels[m[1]] = Object.fromEntries([...m[0].matchAll(/data-v="([a-z0-9]+)">([\s\S]*?)<\/button>/g)].map((x) => [x[1], x[2].replace(/<small>[\s\S]*<\/small>/, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim()]));
}

test('seven Cases; every on-screen choice has a commit pointing at real choice text', () => {
    assert.equal(P.CASE_TITLES.length, 7);
    assert.match(src, /Telemetry\.init\(\{ module: 'privacy-security', gameName: 'Privacy & Security', stepsTotal: 7 \}\)/);
    const caseOf = { c1: 0, c4: 3, c5b: 4, c6: 5 };
    for (const [q, map] of Object.entries(P.COMMIT)) {
        assert.deepEqual(Object.keys(map).sort(), [...offered[q]].sort(), `${q}: commits cover exactly the buttons`);
        const choices = P.CASE_CHOICES[caseOf[q]];
        assert.deepEqual(Object.values(map).map(([i]) => i).sort(), choices.map((_, i) => i), `${q}: canonical indexes are 0..n-1`);
        const best = Object.values(map).filter(([, s]) => s === 3).length;
        assert.equal(best, q === 'c1' ? 0 : 1, `${q}: ${q === 'c1' ? 'ungraded' : 'exactly one best option'}`);
        for (const [, s] of Object.values(map)) assert.ok(s === null || [0, 1, 3].includes(s), `${q}: best 3, others 0–1`);
    }
    assert.equal(P.COMMIT.c4.words[1], 3); assert.equal(P.COMMIT.c5b.block[1], 3); assert.equal(P.COMMIT.c6.out[1], 3);
    assert.equal(P.CASE_CHOICES[1].length, 6, 'Case 2: 0..5 right'); assert.equal(P.CASE_CHOICES[2].length, 6, 'Case 3: 0..5 right');
    assert.deepEqual([5, 4, 3, 0].map(P.callsScore), [3, 2, 1, 1], 'Cases 2/3: 5 → 3, 4 → 2, else 1');
    assert.equal(P.CASE_CHOICES[6], null, 'Case 7 commits nothing');
    assert.equal(P.LAB_VERSION, 2);
});

test('Mission Control data is generated from these arrays, with v1 kept readable', () => {
    const ps = MODULE_DATA['privacy-security'];
    assert.equal(ps.stepsTotal, 7);
    assert.deepEqual(ps.steps.map((s) => s.title), P.CASE_TITLES);
    assert.deepEqual(ps.steps.map((s) => s.choices && s.choices.map((c) => c.text)), P.CASE_CHOICES);
    assert.equal(ps.labVersion, 2);
    assert.deepEqual(ps.versions[1].steps.map((s) => s.choices && s.choices.map((c) => c.text)), P.CASE_CHOICES_V1);
    // An old v1 attempt (no labVersion) reads as v1 words; a v2 one as v2 words.
    const student = { modules: { 'privacy-security': { attempts: {
        1: [{ choiceIndex: 1, score: 0, attemptKey: 'scenario_1_sarah', timestamp: 1 }, { choiceIndex: 4, score: 2, labVersion: 2, timestamp: 2 }],
    } } } };
    const [old, now] = choicesFor(student, ps);
    assert.equal(stepOf(ps, old).choices[old.choiceIndex].text, 'Let it past'); assert.equal(stepOf(ps, old).old, true);
    assert.equal(stepOf(ps, now).choices[now.choiceIndex].text, 'Called 4 of 5 messages right');
    assert.equal(choiceTextFor(stepOf(ps, now), now), 'Called 4 of 5 messages right');
});

test('shuffle, answer, read back: the words are the ones clicked, never the position', () => {
    const ps = MODULE_DATA['privacy-security'];
    const caseOf = { c4: 3, c5b: 4, c6: 5 };
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let run = 0; run < 200; run++) {
        const deal = P.newDeal(rnd);
        for (const q of ['c4', 'c5b', 'c6']) {
            const pos = run % deal[q].length;           // the student taps the same SPOT every time
            const v = deal[q][pos];                     // ...which the deal turns into this answer
            const [choiceIndex] = P.COMMIT[q][v];
            const attempt = { step: caseOf[q], choiceIndex, version: 2 };
            const words = stepOf(ps, attempt).choices[choiceIndex].text;
            const want = { c4: { clever: 'Predicted Tr0ub4dor&3 is stronger', words: 'Predicted the four plain words are stronger', same: 'Predicted about the same' } }[q];
            assert.equal(words, want ? want[v] : labels[q][v].replace(/^"|"$/g, '').replace('Just close the app', 'Close the app').replace('Block, report, and tell your mom', 'Block, report, tell Mom').replace('Just ask who he is', 'Ask who he is').replace('Just ignore it', 'Ignore it'), `${q}: ${v} at position ${pos}`);
        }
    }
});

test('the deal: Case 2 never alternates or runs three; Case 5 splits columns; all valid orders occur', () => {
    const c2 = new Set();
    for (let i = 0; i < 2000; i++) {
        const d = P.newDeal();
        assert.ok(P.dealOk(d));
        c2.add(d.c2.map((id) => P.SORT[id].ans[0]).join(''));
        assert.equal(d.c4[2], 'same');
    }
    assert.deepEqual([...c2].sort(), ['lslss', 'lssls', 'sllss', 'slssl', 'sslls', 'sslsl']);
    assert.equal(P.sortOrderOk(['prize', 'sarah', 'clock', 'school', 'link']), false, 'S L S L S rejected');
    assert.equal(P.sortOrderOk(['sarah', 'prize', 'clock', 'link', 'school']), false, 'three scams in a row rejected');
    assert.equal(P.fishOrderOk(['school', 'last', 'alone', 'phone', 'where', 'friend']), false, 'all three real ones in the left column rejected');
    assert.equal(P.dealOk({ ...P.newDeal(), c4: ['same', 'clever', 'words'] }), false, 'a saved deal with "About the same" moved is not trusted');
});

test('every Jodi line is word for word from ps-jodi-lines.json, and every id the page shows exists', () => {
    assert.deepEqual(JSON.parse(JSON.stringify(P.JODI_LINES)), LINES);
    assert.equal(Object.keys(LINES).length, 40);
    const used = new Set([...src.matchAll(/data-jodi="([a-z0-9.]+)"/g)].map((m) => m[1]));
    for (const m of src.matchAll(/say\([^,]+, '([a-z0-9.]+)'/g)) used.add(m[1]);
    for (const v of offered.c1) used.add(`c1.${v}`);
    for (const v of offered.c4) used.add(`c4a.${v}`);
    for (const v of offered.c5b) used.add(`c5b.${v}`);
    for (const v of offered.c6) used.add(`c6.${v}`);
    for (const id of ['c2.wrap', 'c3.right', 'c3.torch', 'c3.one', 'c3.few', 'c4.after', 'c4b.way', 'c4b.other', 'c4.tips', 'c5a.perfect', 'c5a.missed', 'c5a.extra', 'c5a.both', 'c5.three']) assert.ok(src.includes(`'${id}'`), `${id} is used`);
    for (const a of offered.c1) for (const b of offered.c4) { used.add(`c7.a.${a}`); used.add(`c7.b.${b}`); }
    for (const m of src.matchAll(/autoJodi\(\d, '([a-z0-9.]+)'/g)) used.add(m[1]);      // the live board
    for (const id of used) assert.ok(LINES[id], `${id} has a line`);
    assert.deepEqual([...used].concat(['c2.wrap', 'c3.right', 'c3.torch', 'c3.one', 'c3.few', 'c4.after', 'c4b.way', 'c4b.other', 'c4.tips', 'c5a.perfect', 'c5a.missed', 'c5a.extra', 'c5a.both', 'c5.three']).filter((v, i, a) => a.indexOf(v) === i).sort(), Object.keys(LINES).sort(), 'every one of the 40 lines can be shown');
    assert.doesNotMatch(src, /\$\{[^}]*\}[^`]*of 5[^`]*Now look at/, 'no score spliced into a voiced line');
});

test('Case 4 numbers come from the v1 estimator', () => {
    assert.equal(P.aboutTime(P.crackSeconds(P.PW.clever)), 'Instantly');
    assert.equal(P.aboutTime(P.crackSeconds(P.PW.words)), 'About 93 days');
    assert.equal(P.aboutTime(P.crackSeconds(P.PW.more)), 'About 5,000 years');
    assert.equal(P.barPct(P.crackSeconds(P.PW.more)), 100);
    assert.equal(P.barPct(P.crackSeconds(P.PW.clever)), 3);
    assert.match(src, /Estimated time for a fast computer guessing offline, 10 billion guesses a second\./);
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
    for (const m of src.matchAll(/<svg[^>]*data-icon="([a-z-]+)"/g)) assert.ok(P.ICONS[m[1]], `data-icon="${m[1]}" is in ICONS`);
    for (const m of src.matchAll(/data-lucide="([a-z0-9-]+)"/g)) assert.ok(L[pascal(m[1])], `data-lucide="${m[1]}" exists`);
});

test('no runtime call to ElevenLabs; audio comes from the self-hosted manifest', () => {
    assert.doesNotMatch(src, /elevenlabs\.io/i);
    assert.match(src, /'\/assets\/audio\/privacy-security\/manifest\.json'/);
    assert.equal((src.match(/<audio id=/g) || []).length, 1, 'one <audio> element');
    assert.doesNotMatch(src.slice(src.indexOf('<main id="lab">'), src.indexOf('</main>')), /scenarios<\/strong>/, 'the badge states no scenario count');
});

test('no element inside #lab gets a listener of its own (Restart would drop it)', () => {
    const lab = src.slice(src.indexOf('<main id="lab">'), src.indexOf('</main>'));
    const ids = [...lab.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(ids.includes('perm-check') && ids.length > 20, 'found the ids inside #lab');
    for (const id of ids) {
        const e = id.replace(/[-]/g, '\\-');
        assert.doesNotMatch(src, new RegExp(`(\\$\\('#${e}'\\)|getElementById\\('${e}'\\))\\s*\\.(addEventListener|on[a-z]+\\s*=)`), `#${id}: handle its events on the document`);
    }
});

// AA-38 audio: Jodi v1.0 clips cut from William's two recorded FLACs by
// scripts/cut-ps-audio.mjs. Every line id the page can show has a clip; names are
// <id-with-dashes>-<first 8 of sha256>.mp3, so a changed clip always gets a new name
// (mp3s are cached for a year).
test('the audio manifest covers every Jodi line with a real, correctly named clip', async () => {
    const { createHash } = await import('node:crypto');
    const dir = new URL('../public/assets/audio/privacy-security/', import.meta.url);
    const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8'));
    assert.deepEqual(Object.keys(manifest).sort(), Object.keys(P.JODI_LINES).sort(), 'one clip per line id, all 40');
    const files = new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.mp3')));
    for (const [id, p] of Object.entries(manifest)) {
        const m = p.match(/^\/assets\/audio\/privacy-security\/([a-z0-9-]+)-([0-9a-f]{8})\.mp3$/);
        assert.ok(m, `${id}: ${p} is a self-hosted, hashed mp3 path`);
        assert.equal(m[1], id.replace(/\./g, '-'), `${id}: file name matches its id`);
        const bytes = fs.readFileSync(new URL(`${m[1]}-${m[2]}.mp3`, dir));
        assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 8), m[2], `${id}: hash in the name matches the file`);
        files.delete(`${m[1]}-${m[2]}.mp3`);
    }
    assert.deepEqual([...files], [], 'no mp3 in the folder that the manifest does not use');
    const ts = JSON.parse(fs.readFileSync(new URL('../scripts/ps-jodi-audio-timestamps.json', import.meta.url), 'utf8'));
    assert.deepEqual(Object.keys(LINES).filter((id) => !ts[id]), ['live.tell', 'live.homework'], 'only the live board\'s lines were rendered on their own');
    for (const [id, t] of Object.entries(ts)) assert.equal(t.text, LINES[id], `${id}: the recorded text is the line's text`);
});

// AA-39: the Listen/Read card on every fresh start (real page in Chromium; see the fixture).
import { startCardTests } from './fixtures/start-card-browser.mjs';
startCardTests({ lab: 'privacy-security', midLab: (c1) => ({ v: 2, highestUnlocked: 1, state: JSON.stringify({ answers: { c1 } }) }) });
