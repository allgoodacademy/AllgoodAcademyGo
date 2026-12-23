// SEARCH RULES (AA-160, SR1): public/js/search-core.js against the real index
// (public/data/search-index.json, scripts/build-search-index.mjs). The walk is
// tests/search-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
    engine, withExtra, search, grouped, suggestions, boosts, eventMeta, cleanQuery, editDistance, words,
    BOOST_MAX, EVENTS, EVENT_KEYS, EXAMPLES, keyOf,
} from '../public/js/search-core.js';

const INDEX = JSON.parse(readFileSync(new URL('../public/data/search-index.json', import.meta.url), 'utf8'));
const ENG = engine(INDEX);
const ids = (q, face = 'student', opts = {}) => search(ENG, q, { face, ...opts }).map((h) => keyOf(h.doc));

test('the index is current (build-search-index --check)', () => {
    execFileSync(process.execPath, [new URL('../scripts/build-search-index.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' });
});

test('"delete a class" ranks its Help article first (the guardrail\'s example)', () => {
    assert.equal(ids('delete a class', 'teacher')[0], 'help:more-classes');
    assert.equal(ids('how do I delete a class?', 'teacher')[0], 'help:more-classes');
});

test('plain words, synonyms and typos find the right thing', () => {
    assert.ok(ids('scam texts').slice(0, 3).includes('lesson:take-the-bait'), 'scam texts');
    assert.ok(ids('phising').includes('lesson:take-the-bait'), 'a typo of a synonym (phishing ~ scam)');
    assert.ok(ids('fake text').includes('lesson:take-the-bait'), 'fake text ~ scam');
    assert.ok(ids('read the signl').includes('lesson:read-the-signal'), 'a typo');
    assert.equal(ids('save my progress')[0], 'help:save');
    assert.ok(ids('ser o estar').includes('lesson:ser-o-estar'), 'Spanish, without the ¿?');
    for (const q of ['kick out', 'delete a student', 'wrong student', 'remove a student']) assert.equal(ids(q, 'teacher')[0], 'help:remove-student', q);   // AA-187
    assert.equal(ids('add students to my class', 'teacher')[0], 'help:first-5-minutes');
    assert.deepEqual(ids('zzzz'), [], 'nonsense finds nothing');
    assert.deepEqual(ids(''), []);
});

test('each face sees its own Help', () => {
    assert.ok(ids('save my progress', 'teacher').every((k) => k !== 'help:save'), 'a teacher never gets a student article');
    assert.ok(ids('delete a class', 'student').every((k) => k !== 'help:more-classes'), 'a student never gets a teacher article');
});

test('typo tolerance is bounded: short words need exact, a different first letter never matches', () => {
    assert.equal(editDistance('scam', 'scan'), 1);
    assert.equal(editDistance('phising', 'phishing'), 1);
    assert.equal(editDistance('ab', 'ba'), 1, 'a swap is one edit');
    assert.deepEqual(words('How do I delete a class?'), ['delete', 'class']);
});

test('the happy-path boost only breaks near-ties (guardrail: relevance first)', () => {
    const plain = search(ENG, 'scam');
    assert.ok(plain.length >= 2);
    const last = plain.at(-1), first = plain[0];
    // A full boost for the last result cannot pass a first that is more than BOOST_MAX better.
    const boosted = search(ENG, 'scam', { boost: new Map([[keyOf(last.doc), 1]]) });
    if (first.score > last.score * (1 + BOOST_MAX)) assert.equal(keyOf(boosted[0].doc), keyOf(first.doc), 'a clearly better match stays first');
    // And "delete a class" stays first whatever is boosted.
    const all = new Map(search(ENG, 'delete a class', { face: 'teacher' }).map((h) => [keyOf(h.doc), 1]));
    all.delete('help:more-classes');
    assert.equal(keyOf(search(ENG, 'delete a class', { face: 'teacher', boost: all })[0].doc), 'help:more-classes');
    // A real near-tie is broken by the boost.
    const eng = withExtra(engine({ docs: [] }), [
        { g: 'help', id: 'a', title: 'Join your class', who: 'student' },
        { g: 'help', id: 'b', title: 'Join your class', who: 'student' },
    ]);
    assert.equal(search(eng, 'join class', { boost: new Map([['help:b', 1]]) })[0].doc.id, 'b');
});

test('groups: capped, ordered by their best result, with the face\'s titles', () => {
    const g = grouped(search(ENG, 'scam texts'), 'student');
    assert.equal(g[0].title, 'Lessons');
    assert.ok(g.every((x) => x.list.length <= 4));
    const t = grouped(search(ENG, 'delete a class', { face: 'teacher' }), 'teacher');
    assert.equal(t[0].title, 'Help and tours');
    assert.equal(EXAMPLES.student.length, 3);
    assert.equal(EXAMPLES.teacher.length, 3);
    for (const face of ['student', 'teacher']) for (const e of EXAMPLES[face]) assert.ok(search(ENG, e, { face }).length, `the example "${e}" finds something`);
});

test('suggestions follow the happy-path stage, 4 at most', () => {
    const s = (f) => suggestions(f).map((x) => x.id);
    assert.deepEqual(s({ face: 'teacher', mode: 'preview' }).slice(0, 2), ['try-lesson', 'make-class'], 'a new teacher');
    assert.equal(s({ face: 'teacher', mode: 'signed-in', step: 'code', students: 0, hasClass: true })[0], 'students-in', 'no students yet');
    assert.equal(s({ face: 'teacher', mode: 'signed-in', step: '', students: 3, assigned: 0, hasClass: true })[0], 'assign-first', 'students, nothing assigned');
    const r = s({ face: 'teacher', mode: 'signed-in', step: 'results', students: 3, assigned: 1, started: 2, nx: { id: 'read-the-signal', name: 'Read the Signal' } });
    assert.deepEqual(r.slice(0, 2), ['see-results', 'assign-next'], 'first results in');
    assert.equal(s({ face: 'teacher', mode: 'signed-in', step: 'results', waiting: true, students: 3, assigned: 1, started: 0 })[0], 'code-again', 'waiting on students');
    const st = s({ face: 'student', inClass: true, next: { id: 'a', name: 'A' }, going: { id: 'b', name: 'B' }, onItsWay: { id: 'x', name: 'X', go: null } });
    assert.deepEqual(st.slice(0, 3), ['next-assignment', 'keep-going', 'badge-on-its-way'], 'a student: assignment, where they left off, a badge on its way');
    assert.ok(s({ face: 'student', inClass: false, startHere: { id: 'r', name: 'R' } }).includes('join-class'));
    for (const f of [{ face: 'teacher', mode: 'preview' }, { face: 'teacher', mode: 'signed-in', students: 0 }, { face: 'student', inClass: false, startHere: { id: 'r', name: 'R' } }]) assert.ok(suggestions(f).length <= 4);
    const b = boosts({ suggested: suggestions({ face: 'teacher', mode: 'preview' }), assigned: ['x'] });
    assert.equal(b.get('help:privacy'), 1);
    assert.equal(b.get('lesson:x'), 1);
});

test('INVARIANT: a student\'s search events never carry what they typed', () => {
    for (const name of EVENTS) {
        const m = eventMeta(name, { q: 'my secret search', source: 'slash', count: 3, itemType: 'lesson', id: 'a', rank: 1, action: 'open', extra: 'x' }, { teacher: false });
        assert.equal('q' in m, false, `${name}: no q`);
        assert.equal(JSON.stringify(m).includes('secret'), false);
        assert.ok(Object.keys(m).every((k) => EVENT_KEYS[name].includes(k)), `${name}: only its own keys`);
    }
    assert.equal(eventMeta('help_search', { q: 'x' }), null, 'not a search event');
});

test('a teacher\'s no-results event carries the query, 80 characters at most, masked', () => {
    assert.deepEqual(eventMeta('search_no_results', { q: 'roster import' }, { teacher: true }), { q: 'roster import' });
    assert.deepEqual(eventMeta('search_no_results', { q: 'x'.repeat(81) }, { teacher: true }), {}, 'over 80: dropped, not cut');
    assert.equal(cleanQuery('email ms.ortiz@school.org 1234567'), 'email [email] [number]');
    assert.equal('q' in eventMeta('search_result_click', { q: 'x', id: 'a' }, { teacher: true }), false, 'only no-results carries it');
});

test('every search event and key is on the event allowlist and in the data dictionary', async () => {
    const meta = readFileSync(new URL('../public/js/event-meta.js', import.meta.url), 'utf8');
    for (const k of new Set(Object.values(EVENT_KEYS).flat())) assert.match(meta, new RegExp(`\\b${k}\\b`), `event-meta.js allows ${k}`);
    const dict = readFileSync(new URL('../docs/data-dictionary.md', import.meta.url), 'utf8');
    for (const e of EVENTS) assert.match(dict, new RegExp(`\`${e}\``), `the dictionary has ${e}`);
});
