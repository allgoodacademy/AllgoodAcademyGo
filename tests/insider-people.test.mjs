// PEOPLE (AA-116, PP1): the pure part of Insider's names and profiles (public/insider/people.js).
// A teacher is never shown as a generated nickname ("Brave Hawk 62"): their real name, else
// their email. A class is named, with its code after. A student's work lists what their class
// was assigned with Mission Control's own status, and only the modules they actually opened.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    isGeneratedNickname, NICK_ADJECTIVES, NICK_ANIMALS, displayNameOf, emailLineOf, autoNicknameOf,
    classLabel, classLabelText, profileHref, studentWhere, studentWork, openedModules, crumbs, realEmail,
} from '../public/insider/people.js';
import { MODULE_DATA } from '../public/mission-control/module-data.js';

const registry = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8'));
const registryById = new Map(registry.modules.map((m) => [m.id, m]));
const DAY = 864e5;
const NOW = Date.UTC(2026, 11, 18, 15);
const ts = (ms) => ({ seconds: Math.floor(ms / 1000) });

test("the nickname rule is auth-core.js's, word for word (no drift)", () => {
    const src = readFileSync(new URL('../public/js/auth-core.js', import.meta.url), 'utf8');
    const list = (name) => JSON.parse(new RegExp(`const ${name} = (\\[[^\\]]+\\]);`).exec(src)[1].replace(/'/g, '"'));
    assert.deepEqual(NICK_ADJECTIVES, list('ADJECTIVES'));
    assert.deepEqual(NICK_ANIMALS, list('ANIMALS'));
    assert.match(src, /const m = \/\^\(\\w\+\) \(\\w\+\) \(\\d\{2\}\)\$\/\.exec\(String\(name \|\| ''\)\);/, 'the same pattern');
    assert.ok(isGeneratedNickname('Brave Hawk 62'));
    assert.ok(!isGeneratedNickname('Brave Hawk'));
    assert.ok(!isGeneratedNickname('Ms. Belcher'));
    assert.ok(!isGeneratedNickname('Brave Eagle 62'), 'Eagle is not one of the animals');
});

test('a teacher: real name, else email, never "Brave Hawk 62"; the email is the second line', () => {
    const nick = { role: 'teacher', displayName: 'Brave Hawk 62', email: 'kbelcher@school.org' };
    assert.equal(displayNameOf(nick), 'kbelcher@school.org');
    assert.equal(emailLineOf(nick), 'kbelcher@school.org', 'the email is always the second line');
    assert.equal(autoNicknameOf(nick), 'Brave Hawk 62', 'the nickname moves to Account');
    const named = { role: 'teacher', displayName: 'Ms. Belcher', email: 'kbelcher@school.org' };
    assert.equal(displayNameOf(named), 'Ms. Belcher');
    assert.equal(emailLineOf(named), 'kbelcher@school.org');
    assert.equal(autoNicknameOf(named), '');
    // Auth's own name (the New users panel's listUsers data) wins over the email.
    assert.equal(displayNameOf(nick, { authName: 'Kate Belcher' }), 'Kate Belcher');
    assert.equal(displayNameOf(nick, { authName: 'Swift Owl 10' }), 'kbelcher@school.org', 'not another nickname');
    // The rollup's role overrides the profile's.
    assert.equal(displayNameOf({ role: 'student', displayName: 'Calm Fox 11', email: 't@x.org' }, { teacher: true }), 't@x.org');
    // A New users row ({ name, email, role }).
    assert.equal(displayNameOf({ name: 'Bold Wolf 33', email: 'a@b.org', role: 'teacher' }), 'a@b.org');
    // Placeholders and save-code emails are not names or addresses.
    assert.equal(displayNameOf({ role: 'teacher', displayName: 'Guest', email: 'x@save.allgoodacademy.com' }), 'Guest');
    assert.equal(displayNameOf({ role: 'teacher', displayName: '', email: '' }), 'Teacher');
    assert.equal(realEmail('ab12@save.allgoodacademy.com'), '');
});

test('a student keeps their nickname (no email, by design)', () => {
    assert.equal(displayNameOf({ role: 'student', displayName: 'Brave Hawk 62', email: '' }), 'Brave Hawk 62');
    assert.equal(displayNameOf({ role: 'student', displayName: 'Jonathan' }), 'Jonathan');
    assert.equal(displayNameOf({ role: 'student' }), '—');
    assert.equal(displayNameOf(null), '—');
});

test("a class by name: its own name, else \"<teacher>'s class\", the code after it", () => {
    assert.deepEqual(classLabel({ code: 'L7TKWQ', name: '', teacherName: 'Brave Hawk 62' }, 'Ms. Belcher'), { name: "Ms. Belcher's class", code: 'L7TKWQ' });
    assert.equal(classLabelText({ code: 'L7TKWQ', name: 'Period 3' }, 'Ms. Belcher'), 'Period 3 · L7TKWQ');
    // Teacher not loaded: the class doc's teacherName, unless it is a nickname.
    assert.equal(classLabel({ code: 'AB', teacherName: 'Mr. Okafor' }).name, "Mr. Okafor's class");
    assert.equal(classLabel({ code: 'AB', teacherName: 'Brave Hawk 62' }).name, 'Class AB');
    assert.deepEqual(classLabel(null), { name: '', code: '' });
});

test('profile links: #/teachers/<uid> or #/students/<uid>', () => {
    assert.equal(profileHref('abc', true), '#/teachers/abc');
    assert.equal(profileHref('abc', false), '#/students/abc');
    assert.equal(profileHref('a/b', false), '#/students/a%2Fb');
});

test('where a student is, in one sentence', () => {
    assert.equal(studentWhere(null).tone, 'none');
    assert.deepEqual(studentWhere({ nextKey: 'start', days: 4, tone: 'amber' }), { tone: 'amber', text: "Hasn't started a module yet · 4 days" });
    assert.equal(studentWhere({ nextKey: 'finish', days: 0, tone: 'teal' }).text, 'Started a module, nothing finished yet · since today');
    assert.equal(studentWhere({ nextKey: 'done', days: 0, tone: 'done' }).tone, 'done');
});

test("their work: The Dig assigned, not opened: Not started with its due day (Mission Control's itemStatus)", () => {
    const cl = { code: 'L7TKWQ', name: '', teacherUid: 't1', assignedModules: [], assignedGames: [], assignedSims: ['the-dig'], assignedDue: { 'the-dig': '2026-12-20' } };
    const record = { uid: 's1', name: 'Jonathan', sessions: [], scores: [], progress: [] };
    const [w] = studentWork({ record, classes: [{ cl, teacherName: 'Ms. Belcher' }], registryById, moduleData: MODULE_DATA, now: NOW });
    assert.equal(w.label.name, "Ms. Belcher's class");
    assert.deepEqual(w.items.map((x) => [x.id, x.name, x.status, x.due]), [['the-dig', 'The Dig', 'Not started', '2026-12-20']]);
    // Step 3 of The Dig: In progress, with Mission Control's own words.
    const play = { sessionId: 'x', uid: 's1', module: 'the-dig', stream: 'dig', maxStep: 3, completed: false, startedAt: ts(NOW - 3600e3), lastSeenAt: ts(NOW - 3000e3), activeMs: 60000 };
    const [w2] = studentWork({ record: { ...record, sessions: [play] }, classes: [{ cl }], registryById, moduleData: MODULE_DATA, now: NOW });
    assert.equal(w2.items[0].status, 'In progress');
    assert.equal(w2.items[0].label, 'Step 3 of 7');
    assert.deepEqual(studentWork({ record, classes: [], registryById, moduleData: MODULE_DATA, now: NOW }), []);
});

test('only the modules they opened, newest first; never a row per catalogue module', () => {
    const s = (module, h, extra = {}) => ({ sessionId: `${module}${h}`, module, maxStep: 2, stepsTotal: 8, startMs: NOW - h * 3600e3, lastMs: NOW - h * 3600e3 + 600e3, activeMs: 120000, ...extra });
    const rows = openedModules({
        sessions: [s('el-viaje', 30), s('el-viaje', 5, { maxStep: 8, completed: true }), s('the-dig', 2)],
        scores: [{ gameName: 'Mind Mayhem', percentage: 80, lastUpdated: ts(NOW - 50 * 3600e3) }, { gameName: 'Mind Mayhem', percentage: 95, lastUpdated: ts(NOW - 49 * 3600e3) }],
        progress: [{ slug: 'la-selva', step: 4, ms: NOW - 72 * 3600e3 }],
    }, { moduleOf: (x) => (x.gameName === 'Mind Mayhem' ? 'mind-mayhem' : null), stepsOf: (id) => (id === 'la-selva' ? 12 : 0) });
    assert.deepEqual(rows.map((r) => r.id), ['the-dig', 'el-viaje', 'mind-mayhem', 'la-selva']);
    const viaje = rows.find((r) => r.id === 'el-viaje');
    assert.deepEqual([viaje.sessions, viaje.finished, viaje.furthest, viaje.steps, viaje.activeMs], [2, true, 8, 8, 240000]);
    assert.equal(rows.find((r) => r.id === 'mind-mayhem').best, 95);
    assert.deepEqual([rows.find((r) => r.id === 'la-selva').furthest, rows.find((r) => r.id === 'la-selva').steps], [4, 12]);
    assert.deepEqual(openedModules({}), [], 'nothing opened, nothing listed');
});

test('breadcrumb: People › teacher › class › student, the page itself last and not a link', () => {
    const c = crumbs({ teacher: { label: 'Ms. Belcher', href: '#/teachers/t1' }, klass: { label: "Ms. Belcher's class · L7TKWQ", href: '#/classrooms/L7TKWQ' }, person: { label: 'Jonathan' } });
    assert.deepEqual(c.map((x) => x.label), ['People', 'Ms. Belcher', "Ms. Belcher's class · L7TKWQ", 'Jonathan']);
    assert.deepEqual(c.map((x) => x.href), ['#/people', '#/teachers/t1', '#/classrooms/L7TKWQ', null]);
    assert.deepEqual(crumbs({ person: { label: 'Ms. Belcher', href: '#/x' } }).map((x) => x.href), ['#/people', null]);
});

test('index.html: no person name opens the drawer any more', () => {
    const html = readFileSync(new URL('../public/insider/index.html', import.meta.url), 'utf8');
    assert.doesNotMatch(html, /openUserDrawer/, 'the people drawer is retired');
    assert.doesNotMatch(html, /#\/users\/\$\{/, 'no link builds #/users/<uid>');
    assert.doesNotMatch(html, /'#\/people\/'\$\{|#\/people\/\$\{/, 'no link builds #/people/<uid>');
    assert.doesNotMatch(html, /data-student="[^"]*" aria-haspopup="dialog"/, 'class pages link to the profile');
    assert.match(html, /student: \(\) => renderStudent\(arg\)/);
    // Old links redirect by role.
    assert.match(html, /if \(\(page === 'users' && arg\) \|\| wrongRole\) \{ history\.replaceState\(null, '', personHref\(arg\)\)/);
});
