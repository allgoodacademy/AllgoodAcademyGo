// START A NEW SEMESTER (AA-185, RK1): when the card shows (restart-core.js: the windows, whose
// turn it is, Keep my class), the first lessons it offers, and the results file (results-file.js).
// No browser: the walk is tests/restart-kit-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WINDOWS, windowAt, restartCard, canStart, firstLessons, freshName, SUBJECT_FOCUS, NAME_MAX } from '../public/dashboard/restart-core.js';
import { SUBJECTS } from '../public/dashboard/focus-core.js';
import { csvCell, firstTryCount, resultsCsv, resultsFileName, rosterCsv } from '../public/mission-control/results-file.js';
import { studentFromRaw, itemFromRegistry } from '../public/mission-control/derive.js';
import { MODULE_DATA } from '../public/mission-control/module-data.js';
import { T_ACTION_META } from '../public/mission-control/track.js';

const json = (p) => JSON.parse(readFileSync(new URL(`../public/data/${p}`, import.meta.url)));
const REG = json('modules-registry.json');
const registry = REG.modules, packs = REG.packs, catalog = json('skills.json');
const at = (y, m, d, h = 12, mi = 0) => new Date(y, m - 1, d, h, mi).getTime();
const NOW = at(2027, 1, 5);
const T = (o = {}) => ({ students: 3, createdAt: at(2026, 9, 2), readOnly: false, pro: false, classes: 1, ...o });

test('the windows: January 4 to February 12 and August 1 to September 30, both days included', () => {
    assert.deepEqual(WINDOWS.map((w) => [w.from, w.to]), [[[1, 4], [2, 12]], [[8, 1], [9, 30]]]);
    const on = (t) => (windowAt(t) || {}).id || null;
    assert.equal(on(at(2027, 1, 3, 23, 59)), null);
    assert.equal(on(at(2027, 1, 4, 0, 0)), '2027-january');
    assert.equal(on(at(2027, 2, 12, 23, 59)), '2027-january');
    assert.equal(on(at(2027, 2, 13, 0, 0)), null);
    assert.equal(on(at(2027, 7, 31, 23, 59)), null);
    assert.equal(on(at(2027, 8, 1, 0, 0)), '2027-fall');
    assert.equal(on(at(2027, 9, 30, 23, 59)), '2027-fall');
    assert.equal(on(at(2027, 10, 1, 0, 0)), null);
    assert.equal(on(at(2028, 1, 10)), '2028-january', 'every year, its own window');
});

test('the card: a class from before the window with at least one student, and only then', () => {
    const show = (o = {}, x = {}) => restartCard({ t: T(o), now: NOW, ...x });
    assert.deepEqual(show(), { window: '2027-january' });
    assert.ok(show({ createdAt: 0 }), 'a class from before we kept the date');
    assert.equal(show({ createdAt: at(2027, 1, 4, 9) }), null, 'a class made in the window');
    assert.ok(show({ createdAt: at(2027, 1, 3, 23) }), 'made the day before it opened');
    assert.equal(show({ students: 0 }), null, 'nobody in it');
    assert.equal(show({ readOnly: true }), null);
    assert.equal(show({ classes: 2 }), null, 'Pro ended with two classes: Free cannot make another');
    assert.ok(show({ classes: 4, pro: true }));
    assert.equal(show({}, { now: at(2026, 12, 23) }), null, 'before the window');
    assert.equal(show({}, { asStudent: true }), null);
    assert.equal(show({}, { busy: true }), null, 'another card is up');
    assert.equal(restartCard({ now: NOW }), null);
    assert.equal(canStart(T({ readOnly: true, pro: true })), false);
});

test('Keep my class and a finished restart hide it for that window, and the next one asks again', () => {
    for (const choice of ['keep', 'done']) {
        const record = { window: '2027-january', choice };
        assert.equal(restartCard({ t: T(), record, now: NOW }), null);
        assert.equal(restartCard({ t: T(), record, now: at(2027, 2, 12) }), null);
        assert.deepEqual(restartCard({ t: T(), record, now: at(2027, 8, 20) }), { window: '2027-fall' });
    }
});

test('the new class\'s name: the old one on Free, with the term on Pro', () => {
    assert.equal(freshName(' Period 3 ', false, NOW), 'Period 3');
    assert.equal(freshName('Period 3', true, NOW), 'Period 3 \u00b7 Spring 2027');
    assert.equal(freshName('Period 3 \u00b7 Spring 2027', true, at(2027, 8, 3)), 'Period 3 \u00b7 Fall 2027');
    assert.equal(freshName('Period 3', true, at(2026, 12, 23)), 'Period 3 \u00b7 Spring 2027');
    assert.ok(freshName('x'.repeat(80), true, NOW).length <= NAME_MAX);
    assert.equal(freshName('', true, NOW), 'Spring 2027');
});

test('the first lessons: The Dig, Start It, Plan It, Finish It, and the one that fits', () => {
    const pick = (o = {}) => firstLessons({ catalog, registry, packs, ...o });
    assert.deepEqual(pick(), [{ id: 'the-dig', why: 'the-dig' }, { id: 'start-it', why: 'start-it' }, { id: 'social-intelligence', why: 'popular' }]);
    assert.deepEqual(pick({ focus: { skills: ['dc.brand.audience'] }, teaching: { subject: 'Math' } })[2], { id: 'professional-brand', why: 'focus' }, 'focus skills before the class type');
    assert.equal(pick({ focus: { skills: [], packs: [], notSure: true } })[2].why, 'popular');
    assert.deepEqual(pick({ teaching: { subject: 'Spanish' } })[2], { id: 'el-viaje', why: 'subject' });
    for (const s of Object.keys(SUBJECT_FOCUS)) {
        assert.ok(SUBJECTS.includes(s), `${s} is one of the focus sheet's class types`);
        const p = pick({ teaching: { subject: s } });
        assert.equal(new Set(p.map((x) => x.id)).size, 3, s);
        assert.equal(p[2].why, 'subject', `${s} finds its lesson`);
    }
    assert.equal(pick({ teaching: { subject: 'Other' } })[2].why, 'popular');
    assert.equal(pick({ catalog: null }).length, 3, 'still three while the skill list loads');
});

test('a cell can never run as a formula, and quotes and accents survive', () => {
    assert.equal(csvCell('Sof\u00eda "Sofi" N\u00fa\u00f1ez'), '"Sof\u00eda ""Sofi"" N\u00fa\u00f1ez"');
    for (const bad of ['=1+1', '+1', '-1', '@SUM(A1)', '\t=1', '\r=1', ' =1', '\u00a0=1', '\uff1d1+1', '\uff0b1', '\uff0d1', '\uff201', '\n=1']) assert.equal(csvCell(bad)[1], "'", JSON.stringify(bad));
    assert.equal(csvCell('a-b = c'), '"a-b = c"', 'only at the front');
    assert.equal(csvCell(null), '""');
});

// A small reader for what we wrote: rows of cells, the byte order mark off.
function parse(csv) {
    const rows = [[]]; let cell = '', q = false;
    for (let i = 0; i < csv.length; i++) {
        const c = csv[i];
        if (q) { if (c === '"' && csv[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; } else if (c === '"') q = true;
        else if (c === ',') { rows[rows.length - 1].push(cell); cell = ''; } else if (c === '\r') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); i++; }
    }
    return rows.slice(0, -1);
}
const itemOf = (id) => itemFromRegistry(registry.find((m) => m.id === id), id, MODULE_DATA);
const choice = (i, score, ms, extra = {}) => ({ event: 'choice', module: 'social-intelligence', ts: ms, clientTs: ms, meta: { scenarioIndex: i, choiceIndex: 0, score, labVersion: 2, ...extra } });
function student(uid, name, { assigned = [], progress = {}, events = [] } = {}) {
    return studentFromRaw({ row: { uid, displayName: name }, scores: [], attempts: [], progress, sessions: [], gameSessions: [], events },
        { trackable: assigned.filter((x) => MODULE_DATA[x]), modules: assigned.filter((x) => x === 'social-intelligence'), games: [], sims: assigned.filter((x) => x !== 'social-intelligence') }, MODULE_DATA, NOW, itemOf);
}

test('the results file: every student and lesson, first tries counted once, nothing else about them', () => {
    const students = [
        student('uid-a', 'Sof\u00eda N\u00fa\u00f1ez', { assigned: ['social-intelligence', 'the-dig'], progress: { 'social-intelligence': { highestUnlocked: 2 } },
            events: [choice(1, 3, 1), choice(1, 0, 2, { replay: true }), choice(2, 1, 3)] }),
        student('uid-b', '=HYPERLINK("http://x")', { assigned: ['social-intelligence'] }),
        student('uid-c', 'Leo'),
    ];
    const csv = resultsCsv({ students, itemOf, rowOf: (id) => registry.find((m) => m.id === id), moduleData: MODULE_DATA, catalog: catalog.skills });
    assert.equal(csv[0], '\ufeff', 'the mark Excel needs for the accents');
    assert.deepEqual([...Buffer.from(csv).subarray(0, 3)], [0xef, 0xbb, 0xbf]);
    assert.deepEqual(parse(csv.slice(1)), [
        ['Student', 'Lesson', 'Status', 'Right on the first try'],
        ['Sof\u00eda N\u00fa\u00f1ez', 'Social Intelligence', 'Started', '1 of 2'],
        ['Sof\u00eda N\u00fa\u00f1ez', 'The Dig', 'Not started', ''],
        ['\'=HYPERLINK("http://x")', 'Social Intelligence', 'Not started', ''],
        ['Leo', 'Nothing assigned', '', ''],
    ]);
    assert.ok(!/uid-|@/.test(csv), 'no ids, no emails');
});

test('a class-totals-only question stays out of a student\'s first tries', () => {
    const s = student('u', 'Leo', { assigned: ['social-intelligence'], events: [choice(1, 3, 1), choice(2, 3, 2)] });
    const row = { items: { 1: { skills: ['private'] }, 2: { skills: ['open'] } } };
    const f = firstTryCount(s, 'social-intelligence', row, { moduleData: MODULE_DATA, catalog: { private: { classTotalsOnly: true }, open: {} } });
    assert.deepEqual(f, { right: 1, tries: 1 });
});

test('the file name says the class and the day', () => {
    assert.equal(resultsFileName('Espa\u00f1ol \u00b7 3\u00ba', NOW), 'allgood-results-espanol-3-2027-01-05.csv');
    assert.equal(resultsFileName('', NOW), 'allgood-results-class-2027-01-05.csv');
});

test('telemetry carries the step and the lesson, nothing else', () => {
    assert.deepEqual(T_ACTION_META.restart_kit, ['event', 'itemId']);
});

/* AA-177: the class list's Export CSV. A 13+ student who saved with Google has an email on file. */
test('the roster file has no Email column and no email, even when the student record holds one', () => {
    const itemOf = (id) => itemFromRegistry(registry.find((m) => m.id === id));
    const id = 'privacy-security';
    const students = [
        { name: 'Ana', lastActive: at(2026, 12, 1), mine: { modules: [id] }, modules: { [id]: { completed: true, maxStep: 6, meta: { stepsTotal: 6 } } }, raw: { row: { email: 'ana@example.com' } }, email: 'ana@example.com' },
        { name: 'Ben "B"', lastActive: 0, mine: { modules: [] }, modules: {}, raw: { row: { email: 'ben@example.com' } } },
    ];
    const csv = rosterCsv({ students, cols: [id], itemOf, moduleData: MODULE_DATA });
    const [head, ana, ben] = csv.split('\n');
    assert.equal(head, '"Name","Last Active","Privacy & Security"');
    assert.equal(ana, `"Ana","${new Date(at(2026, 12, 1)).toISOString()}","completed"`);
    assert.equal(ben, '"Ben ""B""","never","not_assigned"');
    assert.doesNotMatch(csv, /email|@/i);
});

test('Mission Control drops a student\'s email where it reads the class, and names no other', () => {
    const src = readFileSync(new URL('../public/mission-control/teacher.js', import.meta.url), 'utf8');
    assert.match(src, /const \{ email, \.\.\.row \} = snap\.data\(\);\s*return \{ uid, \.\.\.row,/, 'the class read leaves the email behind');
    const uses = [...src.matchAll(/[\w.()[\]]*\.email\b/g)].map((m) => m[0]).filter((s) => !/state\.user\.email|^user\.email/.test(s));
    assert.deepEqual(uses, [], 'the only email Mission Control reads is the signed-in teacher\'s own');
});
