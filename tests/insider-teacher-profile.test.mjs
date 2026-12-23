// TEACHER PROFILE (AA-114, TP1): the pure part of Insider's #/teachers/<uid> page and the
// class page's summary (public/insider/teacher-profile.js). Started / finished per assignment
// must be Mission Control's own itemStatus (a simulation from its own stream), the "assigned
// after students joined" warning must fire only when nobody has opened the work, and the
// one-sentence "where they are" must read the way William asked for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classAssignments, classSummary, whereSentence, calendarDays, teacherSource, isTeacherFilter, TEACHER_FILTER_WORDS } from '../public/insider/teacher-profile.js';
import { MODULE_DATA } from '../public/mission-control/module-data.js';

const registry = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8'));
const registryById = new Map(registry.modules.map((m) => [m.id, m]));
const DAY = 864e5;
const NOW = Date.UTC(2026, 11, 18, 15);
const ts = (ms) => ({ seconds: Math.floor(ms / 1000) });

// The emulator walk's class: 17 students joined over a week, The Dig assigned after.
function digClass(extra = {}) {
    return {
        code: 'TPDIG1', name: 'Period 3', createdAt: ts(NOW - 9 * DAY), firstAssignedAt: ts(NOW - 1 * DAY),
        assignedModules: [], assignedGames: [], assignedSims: ['the-dig'], assignedDue: { 'the-dig': '2026-12-19' }, ...extra,
    };
}
const roster = (n, f = () => ({})) => Array.from({ length: n }, (_, i) => ({ uid: `s${i}`, name: `Student ${i}`, joinedMs: NOW - 8 * DAY + i * 3600e3, sessions: [], scores: [], progress: [], ...f(i) }));

test('a uid is never a "Where they are now" filter word', () => {
    for (const w of ['terms', 'class', 'student', 'assign', 'active', 'done', 'stuck']) assert.ok(isTeacherFilter(w), w);
    assert.equal(isTeacherFilter('Xy12AbC9uid'), false);
    assert.equal(isTeacherFilter(''), false);
    // Insider's OB.teacher.next keys are all here (index.html).
    const html = readFileSync(new URL('../public/insider/index.html', import.meta.url), 'utf8');
    const next = /next: \{ (terms: [^}]+)\}/.exec(html)[1];
    for (const k of [...next.matchAll(/(\w+): '/g)].map((m) => m[1])) assert.ok(TEACHER_FILTER_WORDS.includes(k), `OB.teacher.next ${k} missing`);
});

test('classAssignments: lessons, games, then sims, each with its due day, no repeats', () => {
    const got = classAssignments({ assignedModules: ['a'], assignedGames: ['g'], assignedSims: ['the-dig', 'a'], assignedDue: { 'the-dig': '2026-12-19', g: 5 } });
    assert.deepEqual(got, [{ id: 'a', due: null }, { id: 'g', due: null }, { id: 'the-dig', due: '2026-12-19' }]);
    assert.deepEqual(classAssignments({}), []);
});

test('The Dig assigned after 17 joined, nobody opened it: started 0 of 17, finished 0 of 17, and the warning', () => {
    const sum = classSummary({ cl: digClass(), students: roster(17), registryById, moduleData: MODULE_DATA, now: NOW });
    assert.equal(sum.joined, 17);
    assert.equal(sum.items.length, 1);
    const [dig] = sum.items;
    assert.equal(dig.name, 'The Dig');
    assert.equal(dig.due, '2026-12-19');
    assert.deepEqual([dig.started, dig.finished, dig.n], [0, 0, 17]);
    assert.equal(sum.firstJoinedMs, NOW - 8 * DAY);
    assert.equal(sum.lastJoinedMs, NOW - 8 * DAY + 16 * 3600e3);
    assert.equal(sum.warning.joinedBefore, 17);
    assert.equal(sum.warning.text, 'Assigned after 17 students joined. None have opened it yet.');
    assert.equal(sum.lastActivityMs, 0);
});

test("started and finished come from the sim's own stream (Mission Control's simProgress)", () => {
    const play = (step, done) => ({ sessionId: `x${step}${done}`, module: 'the-dig', stream: 'dig', maxStep: step, completed: done, startedAt: ts(NOW - 3600e3), lastSeenAt: ts(NOW - 3000e3), activeMs: 60000, lastActionAt: ts(NOW - 3000e3) });
    const students = roster(5, (i) => ({ sessions: i === 0 ? [play(7, true)] : i === 1 ? [play(3, false)] : i === 2 ? [{ ...play(0, false), stream: 'core', module: 'other' }] : [] }));
    const sum = classSummary({ cl: digClass(), students, registryById, moduleData: MODULE_DATA, now: NOW });
    const [dig] = sum.items;
    assert.equal(dig.started, 2, 'step 3 and finished count as started; another module does not');
    assert.equal(dig.finished, 1);
    assert.equal(dig.per.s1.label, 'Step 3 of 7');
    assert.equal(sum.warning, null, 'someone opened it, so no warning');
    assert.ok(sum.lastActivityMs > 0);
});

test('no warning when the students joined after it was assigned, or nothing is assigned', () => {
    const late = roster(3, () => ({ joinedMs: NOW - 1000 }));
    assert.equal(classSummary({ cl: digClass(), students: late, registryById, moduleData: MODULE_DATA, now: NOW }).warning, null);
    const none = classSummary({ cl: digClass({ assignedSims: [], firstAssignedAt: null }), students: roster(3), registryById, moduleData: MODULE_DATA, now: NOW });
    assert.equal(none.items.length, 0);
    assert.equal(none.warning, null);
    const one = classSummary({ cl: digClass(), students: roster(1), registryById, moduleData: MODULE_DATA, now: NOW });
    assert.equal(one.warning.text, 'Assigned after 1 student joined. None has opened it yet.');
});

test('where they are: stuck with days, all set with counts, not in the rollup', () => {
    assert.deepEqual(whereSentence({ nextKey: 'student', days: 4, tone: 'amber' }, [], NOW), { tone: 'amber', text: 'Stuck at: class made, no students yet · 4 days' });
    assert.equal(whereSentence({ nextKey: 'class', days: 0, tone: 'teal' }, [], NOW).text, 'Stuck at: no class yet · since today');
    assert.equal(whereSentence({ nextKey: 'assign', days: 1, tone: 'teal' }, [], NOW).text, 'Stuck at: students joined, nothing assigned · since yesterday');
    const sum = { joined: 17, items: [{ name: 'The Dig', started: 3 }], lastActivityMs: NOW - 3600e3, lastAssignedMs: NOW - 3600e3 };
    assert.equal(whereSentence({ nextKey: 'done', days: 0, tone: 'done' }, [sum], NOW).text, 'All set: 17 students, 1 assignment, active today on assigned work.');
    assert.equal(whereSentence(null, [], NOW).tone, 'none');
});

// AA-116 (PP1): L7TKWQ read "All set" on Dec 18 while nobody had opened The Dig. The rollup's
// "students active" step counts any learning action; "All set" now needs assigned work opened.
test('"All set" needs a student to have opened something assigned', () => {
    const done = { nextKey: 'done', days: 0, tone: 'done' };
    const quiet = { joined: 17, items: [{ name: 'The Dig', started: 0 }], lastActivityMs: NOW - 3600e3, lastAssignedMs: 0 };
    assert.deepEqual(whereSentence(done, [quiet], NOW), { tone: 'amber', text: 'Students joined · nobody has opened The Dig yet' });
    const two = { ...quiet, items: [{ name: 'The Dig', started: 0 }, { name: 'El Viaje', started: 0 }] };
    assert.equal(whereSentence(done, [two], NOW).text, 'Students joined · nobody has opened The Dig or El Viaje yet');
    const three = { ...quiet, items: [{ name: 'A', started: 0 }, { name: 'B', started: 0 }, { name: 'C', started: 0 }] };
    assert.equal(whereSentence(done, [three], NOW).text, 'Students joined · nobody has opened any of the 3 assignments yet');
    // Opened, but the newest activity on assigned work is older than on something else: say so.
    const opened = { joined: 2, items: [{ name: 'The Dig', started: 1 }], lastActivityMs: NOW - 3600e3, lastAssignedMs: NOW - 3 * DAY };
    assert.equal(whereSentence(done, [opened], NOW).text, 'All set: 2 students, 1 assignment, active 3 days ago on assigned work.');
    const elsewhere = { ...opened, lastAssignedMs: 0 };
    assert.equal(whereSentence(done, [elsewhere], NOW).text, 'All set: 2 students, 1 assignment, active today, on something not assigned.');
});

test('classSummary: lastAssignedMs counts only sessions of assigned work', () => {
    const play = (module, stream, h) => ({ sessionId: `${module}${h}`, module, stream, maxStep: 2, startedAt: ts(NOW - h * 3600e3), lastSeenAt: ts(NOW - h * 3600e3), lastActionAt: ts(NOW - h * 3600e3), activeMs: 60000 });
    const students = roster(2, (i) => ({ sessions: i === 0 ? [play('other-lab', 'core', 1)] : [play('the-dig', 'dig', 5)] }));
    const sum = classSummary({ cl: digClass(), students, registryById, moduleData: MODULE_DATA, now: NOW });
    assert.ok(sum.lastActivityMs >= NOW - 1.5 * 3600e3, 'any activity: the newest session');
    assert.ok(sum.lastAssignedMs > 0 && sum.lastAssignedMs <= NOW - 4.5 * 3600e3, 'assigned work only: The Dig, five hours ago');
});

test("where they came from: Growth's rule (article, else first visit, else not recorded)", () => {
    assert.deepEqual(teacherSource({ signupSource: 'article:the-dig' }, []), { group: 'blog', label: 'Blog', detail: 'How I Build: the-dig' });
    const s = (ms, source) => ({ startedAt: ts(ms), source });
    assert.equal(teacherSource({}, [s(NOW, { src: 'fb' }), s(NOW - DAY, { utmSource: 'tpt' })]).label, 'TPT', 'the earliest visit wins');
    assert.equal(teacherSource({}, [s(NOW, { refHost: 'www.teacherspayteachers.com' })]).label, 'TPT');
    assert.equal(teacherSource({}, [s(NOW, {})]).label, 'Direct / email');
    assert.equal(teacherSource({}, []).label, 'Not recorded');
    // AA-186: signed up from another teacher's invite link, or first seen through one.
    assert.deepEqual(teacherSource({ signupSource: 'invite:the-dig' }, [s(NOW, { src: 'fb' })]), { group: 'invite', label: 'Teacher invite', detail: 'Lesson: the-dig' });
    const inv = { utmSource: 'teacher', utmMedium: 'invite', utmCampaign: 'the-dig' };
    assert.equal(teacherSource({}, [s(NOW, inv)]).label, 'Teacher invite');
    assert.equal(teacherSource({}, [s(NOW, { ...inv, src: 'test' })]).label, 'Other tags', '?src= still wins');
    assert.equal(teacherSource({}, [s(NOW, { utmSource: 'teacher' })]).label, 'Other tags', 'not without the medium');
});

test('AA-116b: days by the calendar, so a step made Dec 17 is "since yesterday" on Dec 18, not "since today"', () => {
    const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(); // local time, as the page sees it
    assert.equal(calendarDays(at(17, 19), at(18, 9)), 1, '14 hours, but yesterday');
    assert.equal(calendarDays(at(18, 0, 5), at(18, 23, 50)), 0, 'the same day');
    assert.equal(calendarDays(at(17, 23, 59), at(18, 0, 1)), 1, 'two minutes, across midnight');
    assert.equal(calendarDays(at(11, 12), at(18, 9)), 7);
    assert.equal(calendarDays(0, at(18, 9)), null);
    assert.equal(calendarDays(at(19, 9), at(18, 9)), 0, 'a clock a little ahead is never negative');
    assert.equal(whereSentence({ nextKey: 'class', days: calendarDays(at(17, 19), at(18, 9)), tone: 'teal' }, [], at(18, 9)).text, 'Stuck at: no class yet · since yesterday');
    // Insider's onboarding() (every "Where they are" and People's chip) counts days the same way.
    const page = readFileSync(new URL('../public/insider/index.html', import.meta.url), 'utf8');
    assert.match(page, /const days = calendarDays\(lastMs, now\);/);
    assert.doesNotMatch(page, /const days = lastMs \? Math\.floor\(\(now - lastMs\) \/ DAY\)/);
});
