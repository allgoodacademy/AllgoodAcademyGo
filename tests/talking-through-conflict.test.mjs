// Talking Through Conflict (AA-255, TC1): the rules with no browser. Part of `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import * as L from '../public/js/live-core.js';
import { itemLevel, levelsOf, buildCatalog, firstRounds } from '../public/mission-control/derive.js';

const ID = 'talking-through-conflict', DIR = new URL(`../public/simulations/${ID}/`, import.meta.url);
const file = (f) => readFileSync(new URL(f, DIR), 'utf8'), json = (p) => JSON.parse(readFileSync(new URL(`../public/data/${p}`, import.meta.url), 'utf8'));
const LEVELS = createRequire(import.meta.url)(new URL('model.js', DIR).pathname), REG = json('modules-registry.json').modules;
const ROW = REG.find((m) => m.id === ID), SIM = json('simulations.json').simulations.find((s) => s.id === ID), SKILLS = json('skills.json').skills;
const list = (name) => new Function(`return ${new RegExp(`${name}=(\\[[^\\]]*\\])`).exec(file('shell.js'))[1]}`)();
const straight = (s) => s.replace(/’/g, "'");

test('model.js is the approved v2.1, word for word', () => {
    // Every line and reply. New words need a new approval, then a new hash here.
    assert.equal(createHash('sha256').update(readFileSync(new URL('model.js', DIR))).digest('hex'), '39a709c2a6ab74864cf584c3f3c80f246b77322e3bb44991182450ad2a8570da');
});
test('the two research lines and who is who', () => {
    assert.match(LEVELS[0].src, /25 experiments .* no steady sign .* asking in conversation did help\. \(Eyal, Steffel and Epley, 2018\)/);
    assert.match(LEVELS[3].src, /with adults, people expected talks like these to go worse than they really did\. \(Dungan and Epley, 2024\)/);
    assert.deepEqual(LEVELS.map((l) => l.who), ['sarah', 'marcus', 'sarah', 'marcus', 'marcus'], 'Sarah is late in level 3, Marcus runs the show in level 4');
});
test('every line leads somewhere, and every conversation ends', () => {
    for (const l of LEVELS) for (const v of l.vars || ['']) {
        const node = (k) => l.n[k] || l.n[`${k}-${v}`], seen = new Set();
        const go = (k, d) => { const n = node(k); assert.ok(n, `${l.id}: no "${k}"`); assert.ok(d < 9, `${l.id} never ends`); seen.add(k); if (!n.end) n.r.forEach((r) => go(r[1], d + 1)); };
        go('hi', 0); assert.equal(l.n.hi.r.length, 3);
    }
});
test('the registry row: five levels, live, on its own stream, five votes with no right answer', () => {
    assert.deepEqual([ROW.type, ROW.pack, ROW.classFormat, ROW.stream, ROW.eventPrefix, ROW.stepsTotal], ['sim', null, 'live', 'talk', 'sim', 5]);
    assert.deepEqual(ROW.levels.map((l) => [l.key, l.slug, l.name]), ['ask-first', 'called-a-name', 'speak-up', 'ask-for-it', 'take-feedback'].map((s, i) => [String(i + 1), s, LEVELS[i].title]));
    assert.deepEqual(ROW.liveStops, LEVELS.map((l) => ({ id: l.id, title: l.title, choices: ['line-1', 'line-2', 'line-3'], answer: null, words: Object.fromEntries(l.n.hi.r.map((r, i) => [`line-${i + 1}`, r[0]])), skill: null })));
    assert.deepEqual([SIM.subject, SIM.topic, SIM.grades, SIM.steps.length], ['Conflict resolution', undefined, 'Grades 6–10', 5]);   // no topic: it would repeat the subject on the lesson's card
    assert.equal(SIM.minutes, 'About 5 min a level');   // the page adds "(our estimate)"
    assert.match(file('index.html'), /<title>Talking Through Conflict: A Simulation for Middle and High School<\/title>/);
});
test('what counts: six questions, first try; level 3 is never right or wrong', () => {
    const count = list('COUNTS'), just = list('JUST'), asks = LEVELS.flatMap((l) => ['pre', 'cost', 'post', 'post2', 'next'].map((k) => l[k] && l[k].id)).filter(Boolean);
    assert.deepEqual(count, ['l1-know', 'l1-new', 'l2-new', 'l4-new', 'l5-sort', 'l5-new']); assert.deepEqual(Object.keys(ROW.items), count);
    assert.deepEqual(just, ['l3-cost', 'l3-new']); assert.ok([...count, ...just].every((k) => asks.includes(k)));
    const by = { 'l1-know': 'sel.decide.know-or-guess', 'l1-new': 'sel.social.open-question', 'l2-new': 'sel.social.past-label', 'l4-new': 'sel.social.clear-ask', 'l5-sort': 'sel.self.sort-feedback', 'l5-new': 'sel.self.sort-feedback' };
    assert.deepEqual(Object.fromEntries(Object.entries(ROW.items).map(([k, v]) => [k, v.skills.join()])), by);
    for (const s of LEVELS.flatMap((l) => l.skills)) assert.equal(SKILLS[s.id].canDo, straight(s.can), s.id);
    // Read back as a teacher's report reads it: one round per question, and nothing from level 3.
    const e = (item, match, firstTry, at) => ({ event: 'sim_check', module: ID, stream: 'talk', meta: { item, match, firstTry }, clientTs: at });
    const rounds = firstRounds({ events: [e('l1-know', 0, true, 1), e('l1-know', 1, false, 2), e('l5-sort', 1, true, 3), { event: 'sim_predict', module: ID, stream: 'talk', meta: { item: 'l3-cost' }, clientTs: 4 }] }, ID);
    assert.deepEqual(rounds.map((r) => [r.key, r.correct]), [['l1-know', false], ['l5-sort', true]]);
    assert.deepEqual(Object.keys(ROW.items).map(itemLevel), ['1', '1', '2', '4', '5', '5']); assert.equal(itemLevel('4:tabs'), '4');
});
test('levels done, from the student\'s own record', () => {
    const got = levelsOf({ raw: { progress: { [ID]: { state: JSON.stringify({ done: { 2: 'Done', 4: 'Done' } }) } } } }, ROW);
    assert.deepEqual([got.done, got.quick, got.levels.filter((l) => l.result).map((l) => l.slug)], [2, null, ['called-a-name', 'ask-for-it']]);
});
test('a vote with no right answer: the split, never a share who were right; other votes unchanged', () => {
    const stop = ROW.liveStops[0], { rows, again } = L.reportRows({ curious: { r1: { 'line-1': 3, 'line-2': 7 }, r2: { 'line-1': 9, 'line-3': 1 } } }, ROW.liveStops);
    assert.equal(again, null); assert.equal(rows.length, 1); assert.equal(rows[0].first, undefined);
    assert.deepEqual(rows[0].lines.map((l) => [l.words, l.first, l.second]), [[stop.words['line-1'], 3, 9], [stop.words['line-2'], 7, 0], [stop.words['line-3'], 0, 1]]);
    assert.equal(L.bestMove(rows), null, 'nothing "went up"');
    assert.doesNotMatch(L.splitTable(rows[0], 'x'), /right|match|best|%/i);
    assert.deepEqual(L.topOf({ a: 2, b: 5, c: 5 }), ['b', 'c']); assert.deepEqual(L.topOf({ a: 0 }), []); assert.deepEqual(L.topOf(undefined), []);
});
test('out: on every public surface, for every teacher; hiding it again takes it off the catalog', () => {
    assert.ok(!('hidden' in ROW));
    const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
    for (const p of ['public/sitemap.xml', 'public/for-teachers/index.html', 'public/for-teachers/standards/index.html', 'public/data/search-index.json']) assert.match(read(p), /talking-through-conflict/, p);
    assert.doesNotMatch(file('index.html'), /noindex/);
    const ids = (reg, o) => JSON.stringify(buildCatalog(reg, o)); assert.ok(ids(REG).includes(ID)); assert.ok(!ids(REG, { preview: true }).includes('pattern-lab'));
    const off = REG.map((m) => (m.id === ID ? { ...m, hidden: true } : m)); assert.ok(!ids(off).includes(ID)); assert.ok(ids(off, { preview: true }).includes(ID));
    assert.match(/<main id="hub-plain">[\s\S]*?<\/main>/.exec(read('public/simulations/index.html'))[0], /talking-through-conflict/, 'and in the plain list on /simulations/');
});
test('who may preview it: an admin or a UAT-TEST teacher who asked', () => {
    const src = readFileSync(new URL('../public/js/site-config.js', import.meta.url), 'utf8');
    const cfg = (search) => { const s = {}, w = { location: { hostname: 'allgoodacademy.com', search, href: '', pathname: '/' }, sessionStorage: { getItem: (k) => s[k] || null, setItem(k, v) { s[k] = v; } } }; w.window = w; new Function('window', 'location', 'sessionStorage', src)(w, w.location, w.sessionStorage); return w.AG_CONFIG; };
    const uat = { uid: 'u', email: 'uat-test-2026-12-27@example.com' }, some = { uid: 's', email: 'teacher@school.org', emailVerified: true };
    assert.deepEqual([cfg('').previewFor(uat), cfg('?live=preview').previewFor(uat), cfg('?live=preview').previewFor(some), cfg('?live=preview').previewFor(null)], [false, true, false, false]);
});
test('nothing typed, nothing from outside but the site\'s own Firebase, and no word in an event', () => {
    const all = ['index.html', 'shell.js', 'play.js', 'lesson.css'].map(file).join('\n');
    assert.doesNotMatch(all, /<input|<textarea|contenteditable|prompt\(/i);
    const hosts = [...all.matchAll(/(?:src|href|import\(|fetch\(|url\()\s*=?\s*["'(]*(https?:\/\/[^"')]+)/g)].map((x) => x[1]).filter((u) => !u.startsWith('https://allgoodacademy.com'));
    assert.deepEqual([...new Set(hosts)], ['https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js']);
});
