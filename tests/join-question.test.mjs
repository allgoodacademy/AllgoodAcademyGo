// THE RETURNING-STUDENT QUESTION (AA-140, DS1): public/js/join-question.js's pure helpers,
// the join_q event's shape, the hand-off to the save code entry, Insider's "Possible duplicate"
// rule, and that both surfaces use them. The browser walk is tests/demo-personas.test.mjs
// (s-device answers Yes and joins BELL3P as herself; s-code answers No).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { possibleDuplicates } from '../public/insider/people.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// The module imports Firestore from gstatic; the pure part needs none of it. Load a copy with
// that one import replaced by stubs.
const src = read('public/js/join-question.js');
const FS_IMPORT = /import \{[^}]+\} from 'https:\/\/www\.gstatic\.com\/firebasejs\/[^']+\/firebase-firestore\.js';/;
assert.match(src, FS_IMPORT, 'the Firestore import is where the test expects it');
const dir = mkdtempSync(join(tmpdir(), 'jq-'));
const file = join(dir, 'join-question.mjs');
writeFileSync(file, src.replace(FS_IMPORT, 'const doc = () => {}, getDoc = doc, getDocs = doc, addDoc = doc, collection = doc, query = doc, limit = doc, serverTimestamp = doc;'));
const JQ = await import(pathToFileURL(file).href);
rmSync(dir, { recursive: true, force: true });

function memoryStorage() {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), raw: m };
}

test('a save code has the three-words-and-digits shape; a class code never does', () => {
    for (const s of ['ACORN-BADGER-BEACON-4821', 'acorn badger beacon 4821', ' maple.river.comet.0007 ', 'Acorn_Badger_Beacon_4821']) {
        assert.ok(JQ.looksLikeSaveCode(s), s);
    }
    for (const c of ['BELL3P', 'RVR4TH', 'OKF2ND', 'MAPLE-42', 'bell3p', '', null, 'ACORN-BADGER-4821', 'ACORN-BADGER-BEACON-482', 'ACORNBADGERBEACON4821', 'A-B-C-1234']) {
        assert.ok(!JQ.looksLikeSaveCode(c), String(c));
    }
});

test('a fresh device: no session, or an anonymous one with no class, no chosen name and no progress', () => {
    const anon = { uid: 'u1', isAnonymous: true };
    const gen = (n) => /^Swift Falcon \d\d$/.test(n);
    assert.equal(JQ.isFreshDevice({ user: null }), true, 'no session at all');
    assert.equal(JQ.isFreshDevice({ user: anon }), true, 'a session and nothing else');
    assert.equal(JQ.isFreshDevice({ user: anon, profile: { displayName: 'Swift Falcon 42' }, isGenerated: gen }), true, 'a made-up nickname is no one');
    assert.equal(JQ.isFreshDevice({ user: { uid: 'u2', isAnonymous: false } }), false, 'a saved student or a teacher');
    assert.equal(JQ.isFreshDevice({ user: anon, profile: { classroomCode: 'BELL3P' } }), false, 'in a class');
    assert.equal(JQ.isFreshDevice({ user: anon, profile: { role: 'teacher' } }), false, 'a teacher');
    assert.equal(JQ.isFreshDevice({ user: anon, profile: { displayName: 'Faith O.' }, isGenerated: gen }), false, 'chose a name');
    assert.equal(JQ.isFreshDevice({ user: anon, hasProgress: true }), false, 'has progress');
});

test('a browser that never had a session is new for certain', () => {
    const s = memoryStorage();
    assert.equal(JQ.neverHadSession(s), true);
    s.setItem('ag_signed_in', '1');
    assert.equal(JQ.neverHadSession(s), false);
});

test('join_q: one of three constants, exactly the keys rule #11 allows, nothing typed', () => {
    assert.deepEqual([...JQ.JOIN_ANSWERS], ['saved', 'new', 'didnt_save']);
    const e = JQ.joinQEvent('saved', { uid: 'u1', sessionId: 'join_1', clientTs: 5 });
    const allowed = ['schema', 'uid', 'role', 'ageTier', 'isGuest', 'isTest', 'module', 'gameName', 'stream', 'sessionId', 'event', 'step', 'meta', 'device', 'entry', 'ts', 'clientTs'];
    assert.deepEqual(Object.keys(e).filter((k) => !allowed.includes(k)), [], 'keys outside firestore.rules #11');
    assert.equal(e.event, 'join_q');
    assert.equal(e.stream, 'join', 'off every learner funnel');
    assert.deepEqual(e.meta, { answer: 'saved' }, 'the answer and nothing else');
    const rules = read('firestore.rules');
    assert.match(rules, /'\^\(action\|activeMs\|answer\|/, "'answer' is already an allowed meta key (no rules change)");
    assert.match(read('public/js/event-meta.js'), /"answer"/);
});

test('the hand-off: class code kept, a typed save code read once, never anything else', () => {
    const s = memoryStorage();
    assert.equal(JQ.readHandoff(s), null);
    JQ.writeHandoff({ c: 'bell-3p', s: 'acorn badger beacon 4821' }, s);
    assert.deepEqual(JQ.readHandoff(s), { c: 'BELL3P', s: 'acorn badger beacon 4821', after: true });
    assert.equal(JQ.takeSaveCode(s), 'acorn badger beacon 4821');
    assert.equal(JQ.takeSaveCode(s), '', 'read once');
    assert.deepEqual(JQ.readHandoff(s), { c: 'BELL3P', s: '', after: true }, 'the class code stays for after the restore');
    JQ.writeHandoff({ s: 'not a save code at all' }, s);
    assert.equal(JQ.readHandoff(s).s, '', 'only a save code shape is carried');
    JQ.clearHandoff(s);
    assert.equal(JQ.readHandoff(s), null);
    s.setItem(JQ.HANDOFF_KEY, '{nope');
    assert.equal(JQ.readHandoff(s), null, 'garbage reads as none');
});

test('classroom-join refuses a save code before any network, with reason save_code', () => {
    const cj = read('public/js/classroom-join.js');
    assert.match(cj, /import \{ looksLikeSaveCode \} from '\/js\/join-question\.js';/);
    const body = cj.slice(cj.indexOf('export async function joinClassroom'));
    assert.ok(body.indexOf("reason: 'save_code'") < body.indexOf('startSession'), 'checked before a session or a read');
});

test('both surfaces ask the question, with the same words, and /join/ never loads the save module', () => {
    const join = read('public/join/index.html');
    const dash = read('public/dashboard/index.html');
    for (const [name, html] of [['/join/', join], ['dashboard', dash]]) {
        assert.match(html, /Have you used Allgood Academy before\?/, `${name}: the question`);
        assert.match(html, />Yes, I have a save code</, `${name}: Yes`);
        assert.match(html, />No, I'm new</, `${name}: No`);
        assert.match(html, />I used it before but didn't save</, `${name}: the small link`);
        assert.match(html, /\/js\/join-question\.js/, `${name}: uses the one module`);
    }
    assert.ok(dash.includes(JQ.DIDNT_SAVE_NOTE), "the dashboard's note is DIDNT_SAVE_NOTE word for word");
    assert.doesNotMatch(join, /student-save\.js/, 'saving and opening a save stay on the dashboard');
    assert.match(join, /id="code"[^>]*maxlength="48"/, 'a save code fits in the class box, so it can be caught');
    assert.match(dash, /id="pu-code"[^>]*maxlength="48"/);
});

test('Possible duplicate: same nickname, different days, one idle since the later join', () => {
    const D = 864e5, t0 = Date.UTC(2026, 11, 1, 15);
    const rows = [
        { uid: 'jada1', name: 'Jada B.', joinedMs: t0, lastMs: t0 + 3600e3 },             // played on day 1, then nothing
        { uid: 'jada2', name: 'jada  b.', joinedMs: t0 + 2 * D, lastMs: t0 + 2 * D + 60e3 }, // a new device, two days later
        { uid: 'sam1', name: 'Sam', joinedMs: t0, lastMs: t0 + 5 * D },                    // both active after the later join
        { uid: 'sam2', name: 'Sam', joinedMs: t0 + 3 * D, lastMs: t0 + 4 * D },
        { uid: 'leo1', name: 'Leo', joinedMs: t0, lastMs: 0 },                              // same day: two Leos in one class
        { uid: 'leo2', name: 'Leo', joinedMs: t0 + 600e3, lastMs: 0 },
        { uid: 'gen1', name: 'Swift Falcon 42', joinedMs: t0, lastMs: 0 },                  // a made-up name is no one's
        { uid: 'gen2', name: 'Swift Falcon 42', joinedMs: t0 + 2 * D, lastMs: 0 },
        { uid: 'unk1', name: 'Ana', joinedMs: 0, lastMs: 0 },                               // join date unknown
        { uid: 'unk2', name: 'Ana', joinedMs: t0 + 2 * D, lastMs: 0 },
    ];
    const d = possibleDuplicates(rows);
    assert.deepEqual([...d.keys()].sort(), ['jada1', 'jada2']);
    assert.deepEqual(d.get('jada1'), ['jada2']);
    // The newer row idle instead of the older one is flagged too.
    const d2 = possibleDuplicates([
        { uid: 'a', name: 'Mia', joinedMs: t0, lastMs: t0 + 9 * D },
        { uid: 'b', name: 'Mia', joinedMs: t0 + 2 * D, lastMs: 0 },
    ]);
    assert.deepEqual([...d2.keys()].sort(), ['a', 'b']);
    assert.equal(possibleDuplicates([]).size, 0);
});
