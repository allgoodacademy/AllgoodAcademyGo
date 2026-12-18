// AA-117 (TA1): a teacher's activity, recorded first-party and read back as a timeline.
// Run: node --test tests/teacher-activity.test.mjs
//
//   - Mission Control's track() (public/mission-control/track.js → telemetry.js's teacher
//     channel) writes ONE teacher-stream t_action for a signed-in teacher, with only the
//     action's allowlisted meta; for a student, a guest or an anonymous session it writes
//     nothing first-party.
//   - Views: t_view on open, t_view_end with the visible time on leave (a hidden tab stops
//     the clock and reopens the view when it is shown again).
//   - t_preview: one per module page, for a teacher only, joined to the module's session.
//   - The pure timeline (public/insider/teacher-activity.js): entries, visits with their
//     summary line, "Stopped here", and the across-teachers table.
//
// Same harness as tests/telemetry-contract.test.mjs: a small fake DOM, a fake AuthCore,
// Firestore swapped for recorders, node:test's mock clock.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { loadTelemetry } from './fixtures/load-telemetry.mjs';
import { META } from '../public/js/event-meta.js';
import { recordAction, gaParams } from '../public/mission-control/track.js';
import { teacherEntries, groupVisits, markStopped, viewFunnel, timeRange, VISIT_GAP_MS } from '../public/insider/teacher-activity.js';

const T0 = Date.parse('2026-12-17T19:57:00Z');   // 1:57 PM in Chicago
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: T0 });
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (X11; CrOS x86_64) Chrome/130' }, configurable: true });
globalThis.sessionStorage = { getItem: () => null, setItem: () => {} };
const settle = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const ALLOWED = new Set(META.keys);

/* A fresh telemetry.js on a fake page, signed in as `user` with profile `account`. */
let instance = 0;
async function page({ user, account, path = '/', search = '' }) {
    const listeners = {};
    const on = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
    const fire = (type) => (listeners[type] || []).slice().forEach((fn) => fn({ type }));
    globalThis.document = {
        visibilityState: 'visible', referrer: '', title: 'Test', addEventListener: on, querySelectorAll: () => [],
        body: { classList: { contains: () => false } }, documentElement: { classList: { contains: () => false } },
    };
    globalThis.window = {
        location: { search, host: 'allgoodacademy.com', pathname: path, hash: '' },
        addEventListener: on,
        AuthCore: {
            db: {}, appId: 'allgood-academy', auth: { currentUser: user },
            onAuthStateChanged: (_auth, cb) => { if (user) cb(user); },
            getAccount: async () => account,
            markEngaged: () => {},
        },
    };
    const events = [], sessions = [];
    globalThis.__fs = {
        doc: (_db, ...p) => ({ path: p.join('/') }),
        collection: (_db, ...p) => ({ path: p.join('/') }),
        serverTimestamp: () => '__server__',
        setDoc: async (ref, data) => { sessions.push({ ref: ref.path, data }); },
        addDoc: async (col, data) => { events.push({ col: col.path, ...data }); return { id: `e${events.length}` }; },
    };
    await loadTelemetry(`teacher-activity-${++instance}`);
    const setVisibility = (v) => { globalThis.document.visibilityState = v; fire('visibilitychange'); };
    return { T: globalThis.window.Telemetry, events, sessions, fire, setVisibility };
}
const TEACHER = { user: { uid: 'teach-1', isAnonymous: false }, account: { role: 'teacher', isGuest: false, isTest: false } };
const STUDENT = { user: { uid: 'kid-1', isAnonymous: true }, account: { role: 'student', isGuest: true } };
const SAVED_STUDENT = { user: { uid: 'kid-2', isAnonymous: false }, account: { role: 'student', isGuest: true } };
const GUEST_TEACHERISH = { user: { uid: 'g-1', isAnonymous: true }, account: { role: 'teacher', isGuest: false } };

test('track() from a teacher writes one teacher-stream t_action with only allowlisted meta', async () => {
    const p = await page(TEACHER);
    window.Telemetry = p.T;
    const params = { scope: 'class', count: 1, items: ['the-dig'], billing: 'year', email: 'x@school.org', note: 'typed text' };
    assert.equal(await recordAction('content_assigned', params), true);
    await settle();
    assert.equal(p.events.length, 1);
    const e = p.events[0];
    assert.equal(e.col, 'artifacts/allgood-academy/events');
    assert.equal(e.stream, 'teacher');
    assert.equal(e.event, 't_action');
    assert.equal(e.uid, 'teach-1');
    assert.equal(e.role, 'teacher');
    assert.equal(e.isGuest, false);
    assert.equal(e.module, 'mission-control');
    assert.deepEqual(e.meta, { scope: 'class', count: 1, items: ['the-dig'], action: 'content_assigned' });
    for (const k of Object.keys(e.meta)) assert.ok(ALLOWED.has(k), `meta.${k} is on the allowlist`);
    assert.ok(!('email' in e) && !('displayName' in e), 'no name or email on the event');
    // No session document, no page view: the teacher channel is not the learning pipe.
    assert.equal(p.sessions.length, 0);
    // GA's params are what they were before AA-117.
    assert.deepEqual(gaParams(params), { scope: 'class', billing: 'year', email: 'x@school.org', note: 'typed text' });
});

test('track() from a student, a saved student or an anonymous session writes nothing first-party', async () => {
    for (const who of [STUDENT, SAVED_STUDENT, GUEST_TEACHERISH, { user: null, account: null }]) {
        const p = await page(who);
        window.Telemetry = p.T;
        assert.equal(await recordAction('class_created', {}), false);
        assert.equal(await p.T.teacher.view('mc:assign'), false);
        await settle();
        assert.equal(p.events.length, 0, `nothing written for ${who.user ? who.user.uid : 'no user'}`);
    }
});

test('a view: t_view on open, t_view_end with its visible time; hidden stops the clock and reopens on show', async () => {
    const p = await page(TEACHER);
    await p.T.teacher.view('mc:assign', { module: 'mission-control' });
    mock.timers.tick(5000);
    p.setVisibility('hidden');
    await settle();
    mock.timers.tick(60000);   // hidden: not counted
    p.setVisibility('visible');
    await settle();
    mock.timers.tick(2000);
    await p.T.teacher.view('mc:reports');
    await settle();
    const seq = p.events.map((e) => [e.event, e.meta.view, e.meta.ms]);
    assert.deepEqual(seq, [
        ['t_view', 'mc:assign', undefined],
        ['t_view_end', 'mc:assign', 5000],
        ['t_view', 'mc:assign', undefined],
        ['t_view_end', 'mc:assign', 2000],
        ['t_view', 'mc:reports', undefined],
    ]);
    assert.ok(p.events.every((e) => e.stream === 'teacher' && e.sessionId === p.events[0].sessionId), 'one visit id per page load');
    // The same view again is not a new open.
    assert.equal(await p.T.teacher.view('mc:reports'), false);
});

test('t_preview: a teacher opening a module page tags it once (present when presenting); a student never', async () => {
    const t = await page({ ...TEACHER, path: '/simulations/the-dig/', search: '?present=1' });
    window.sessionId = undefined;
    t.T.init({ module: 'the-dig', gameName: 'The Dig', stepsTotal: 7, stream: 'dig', pageView: false });
    await settle();
    const prev = t.events.filter((e) => e.stream === 'teacher');
    assert.equal(prev.length, 1);
    assert.equal(prev[0].event, 't_preview');
    assert.equal(prev[0].module, 'the-dig');
    assert.deepEqual(prev[0].meta, { present: true });
    assert.ok(prev[0].sessionId, 'joined to the module session by id');

    const s = await page({ ...STUDENT, path: '/simulations/the-dig/' });
    s.T.init({ module: 'the-dig', gameName: 'The Dig', stepsTotal: 7, stream: 'dig', pageView: false });
    await settle();
    assert.equal(s.events.filter((e) => e.stream === 'teacher').length, 0);
});

// ---- the timeline (pure) ----------------------------------------------------------------
const NAMES = { 'the-dig': 'The Dig' };
const nameOf = (id) => NAMES[id] || '';
const at = (min) => T0 + min * 60000;
const ev = (min, event, meta = {}, extra = {}) => ({ uid: 'teach-1', stream: 'teacher', sessionId: 'tv_1', event, meta, ts: { toMillis: () => at(min) }, ...extra });
const WALK = [
    ev(0, 't_action', { action: 'class_created' }),
    ev(1, 't_view', { view: 'mc:class:L7TKWQ' }), ev(3, 't_view_end', { view: 'mc:class:L7TKWQ', ms: 120000 }),
    ev(3, 't_view', { view: 'mc:assign' }),
    ev(5, 't_action', { action: 'content_assigned', scope: 'class', count: 1, items: ['the-dig'] }),
    ev(6, 't_view_end', { view: 'mc:assign', ms: 180000 }),
    { uid: 'teach-1', stream: 'help', event: 'help_open', meta: {}, ts: at(7) },
    { uid: 'teach-1', stream: 'help', event: 'help_search', meta: { q: 'how do', results: 2 }, ts: at(7.1) },
    { uid: 'teach-1', stream: 'help', event: 'help_search', meta: { q: 'how do students join', results: 3 }, ts: at(7.15) },
    { uid: 'teach-1', stream: 'help', event: 'help_open', meta: {}, ts: at(12) },
    ev(15, 't_preview', { present: false }, { module: 'the-dig', gameName: 'The Dig', sessionId: 'sess-dig' }),
];
const SESSIONS = [{ sessionId: 'sess-dig', module: 'the-dig', activeMs: 60000 }];

test('teacherEntries: views with their time, actions in words, help searches (last of a run), previews with time', () => {
    const list = teacherEntries({ events: WALK, sessions: SESSIONS, nameOf });
    const asc = list.slice().reverse().map((e) => [e.label, e.durationMs]);
    assert.deepEqual(asc, [
        ['Made a class', null],
        ['Opened Class overview (L7TKWQ)', 120000],
        ['Opened Assign', 180000],
        ['Assigned The Dig to the class', null],
        ['Opened Help', null],
        ["Searched Help: 'how do students join'", null],
        ['Opened Help', null],
        ['Previewed The Dig', 60000],
    ]);
    assert.ok(list.every((e) => typeof e.ms === 'number' && e.kind && 'detail' in e), 'activity.js shape { ms, kind, label, detail, durationMs }');
});

test('groupVisits: one visit, its steps in order, and the summary line', () => {
    const visits = groupVisits(teacherEntries({ events: WALK, sessions: SESSIONS, nameOf }), { timeZone: 'America/Chicago' });
    assert.equal(visits.length, 1);
    assert.equal(visits[0].entries[0].label, 'Made a class');
    assert.equal(visits[0].summary, 'Dec 17, 1:57–2:13 PM · 16 min · made a class, assigned The Dig, previewed The Dig, opened Help twice');
    // A 30-minute gap starts a new visit.
    const later = [...WALK, ev(15 + 31 + 1, 't_view', { view: 'dashboard' })];
    assert.equal(groupVisits(teacherEntries({ events: later, sessions: SESSIONS, nameOf })).length, 2);
    assert.equal(VISIT_GAP_MS, 30 * 60000);
});

test('markStopped: the last thing before 3+ quiet days, between visits and up to now', () => {
    const events = [...WALK, ev(60 * 24 * 5, 't_view', { view: 'mc:reports' })];   // back 5 days later
    const visits = markStopped(groupVisits(teacherEntries({ events, sessions: SESSIONS, nameOf })), at(60 * 24 * 5 + 10));
    const first = visits[visits.length - 1];
    assert.equal(first.entries[first.entries.length - 1].label, 'Previewed The Dig');
    assert.equal(first.entries[first.entries.length - 1].stopped, true);
    assert.equal(first.quietDays, 4);
    assert.ok(!visits[0].entries.some((e) => e.stopped), 'the latest visit is 10 minutes old: not quiet');
    const quietNow = markStopped(groupVisits(teacherEntries({ events: WALK, sessions: SESSIONS, nameOf })), at(60 * 24 * 3 + 20));
    assert.equal(quietNow[0].entries.at(-1).stopped, true);
    assert.equal(quietNow[0].quietUntilNow, true);
});

test('timeRange keeps one AM/PM when both ends share it', () => {
    assert.equal(timeRange(at(0), at(23), 'America/Chicago'), '1:57–2:20 PM');
    assert.equal(timeRange(Date.parse('2026-12-17T17:50:00Z'), Date.parse('2026-12-17T18:10:00Z'), 'America/Chicago'), '11:50 AM–12:10 PM');
});

test('viewFunnel: teachers who opened each view in 30 days, and how many did its next step in the same visit', () => {
    const other = (min, event, meta) => ({ ...ev(min, event, meta), uid: 'teach-2' });
    const old = { ...ev(-60 * 24 * 40, 't_view', { view: 'mc:guides' }), uid: 'teach-3' };
    const rows = viewFunnel([...WALK, other(0, 't_view', { view: 'mc:assign' }), other(45, 't_action', { action: 'content_assigned' }), other(1, 't_view', { view: 'mc:class:ZZ9XYZ' }), old], { now: at(60) });
    const by = Object.fromEntries(rows.map((r) => [r.view, r]));
    assert.deepEqual([by['mc:assign'].opened, by['mc:assign'].next], [2, 1], 'teach-2 assigned 44 minutes later: a new visit, not the next step');
    assert.deepEqual([by['mc:class'].opened, by['mc:class'].next], [2, 1], 'every class overview is one row');
    assert.equal(by['mc:guides'], undefined, 'outside 30 days');
    assert.equal(by['mc:assign'].nextWords, 'assigned something');
});

test('a visit with only a message says so, not "opened the dashboard"', async () => {
    const { groupVisits } = await import('../public/insider/teacher-activity.js');
    const [v] = groupVisits([{ ms: Date.UTC(2026, 11, 16, 20, 40), kind: 'message', label: 'Sent a message', detail: 'Teacher portal', durationMs: 0 }], { timeZone: 'America/Chicago' });
    assert.match(v.summary, / · sent a message$/);
});
