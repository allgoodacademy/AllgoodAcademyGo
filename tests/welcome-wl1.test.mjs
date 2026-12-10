// THE WELCOME PATH (WL1, AA-89): what it counts and what it shows.
//   - every new virtual path is built only by /dashboard/welcome-core.js count(), and each
//     action counts exactly once (the counter is stubbed: nothing is sent anywhere);
//   - the teacher tour's Help events become /welcome/tour/<step>/ and /welcome/tour/skip/;
//   - stripFor() and nudgeFor() pick the return-visit strip and the one-time save nudge;
//   - each page calls count() for its own action exactly once, and every path passes the
//     counter's own rules (pageview.js pathKey, firestore.rules #18's path pattern).
// Run: node --test tests/welcome-wl1.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathFor, count, setRecorder, tourCount, stripFor, nudgeFor, SIGN_UP, TOUR_ID } from '../public/dashboard/welcome-core.js';
import { pathKey } from '../public/js/pageview.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const stub = () => { const sent = []; setRecorder((p) => sent.push(p)); return sent; };

const ALL = [
    [['shown'], '/welcome/'],
    [['pick', 'student'], '/welcome/student/'],
    [['pick', 'teacher'], '/welcome/teacher/'],
    [['join'], '/welcome/join/'],
    [['tour', 1], '/welcome/tour/1/'],
    [['tour', 2], '/welcome/tour/2/'],
    [['tour', 3], '/welcome/tour/3/'],
    [['tour-skip'], '/welcome/tour/skip/'],
    [['remind', 'teacher'], '/welcome/remind/teacher/'],
    [['remind', 'student'], '/welcome/remind/student/'],
    [['remind-act', 'teacher', 'signup'], '/welcome/remind/teacher/signup/'],
    [['remind-act', 'teacher', 'signin'], '/welcome/remind/teacher/signin/'],
    [['remind-act', 'teacher', 'later'], '/welcome/remind/teacher/later/'],
    [['remind-act', 'student', 'save'], '/welcome/remind/student/save/'],
    [['remind-act', 'student', 'later'], '/welcome/remind/student/later/'],
    [['switch', 'teacher'], '/welcome/switch/teacher/'],
    [['switch', 'student'], '/welcome/switch/student/'],
];

test('each action counts its virtual path exactly once', () => {
    for (const [args, path] of ALL) {
        const sent = stub();
        assert.equal(count(...args), path);
        assert.deepEqual(sent, [path], `${args.join(' ')} → ${path}`);
    }
});

test('the AA-45 paths are unchanged', () => {
    assert.equal(pathFor('shown'), '/welcome/');
    assert.equal(pathFor('pick', 'student'), '/welcome/student/');
    assert.equal(pathFor('pick', 'teacher'), '/welcome/teacher/');
});

test('anything else counts nothing (no free text can become a path)', () => {
    const bad = [['pick', 'admin'], ['tour', 4], ['tour', '1/../x'], ['remind', 'parent'], ['remind-act', 'student', 'signup'],
        ['remind-act', 'teacher', 'save'], ['switch', ''], ['welcome'], [''], ['remind-act', 'teacher', 'Sign Up']];
    for (const args of bad) {
        const sent = stub();
        assert.equal(count(...args), null, args.join(' '));
        assert.deepEqual(sent, []);
    }
});

test('every path is one the counter and firestore.rules #18 accept', () => {
    const rule = /^\/([a-z0-9_-]+\/){0,5}$/;
    for (const [, path] of ALL) {
        assert.ok(rule.test(path), path);
        assert.ok(pathKey(path), path);
    }
    assert.equal(pathKey('/welcome/remind/teacher/signup/'), 'welcome~remind~teacher~signup');
});

test('the teacher tour: a step counts when shown, leaving early counts a skip, finishing adds nothing', () => {
    const sent = stub();
    const events = [
        { tour: TOUR_ID, event: 'start', step: 1 }, { tour: TOUR_ID, event: 'step', step: 2 },
        { tour: TOUR_ID, event: 'step', step: 3 }, { tour: TOUR_ID, event: 'done', step: 3 },
        { tour: 'first5', event: 'start', step: 1 },   // another tour: not the welcome's
    ];
    for (const e of events) { const c = tourCount(e); if (c) count(...c); }
    assert.deepEqual(sent, ['/welcome/tour/1/', '/welcome/tour/2/', '/welcome/tour/3/']);
    const sent2 = stub();
    for (const e of [{ tour: TOUR_ID, event: 'start', step: 1 }, { tour: TOUR_ID, event: 'exit', step: 1 }]) { const c = tourCount(e); if (c) count(...c); }
    assert.deepEqual(sent2, ['/welcome/tour/1/', '/welcome/tour/skip/']);
});

test('the return-visit strip', () => {
    const base = { firstSession: false, shownThisSession: false, welcomeOpen: false, mode: '', saveState: null, doneCount: 0, name: '' };
    assert.equal(stripFor({ ...base, firstSession: true, mode: 'preview' }), null, 'never on the first visit');
    assert.equal(stripFor({ ...base, shownThisSession: true, mode: 'preview' }), null, 'once per session');
    assert.equal(stripFor({ ...base, welcomeOpen: true, mode: 'preview' }), null);
    assert.deepEqual(stripFor({ ...base, mode: 'preview' }), { kind: 'teacher' });
    assert.equal(stripFor({ ...base, mode: 'signed-in' }), null, 'a signed-in teacher has the class pill');
    assert.deepEqual(stripFor({ ...base, doneCount: 2 }), { kind: 'student', count: 2 });
    assert.equal(stripFor({ ...base, doneCount: 0 }), null, 'nothing finished, nothing to save');
    assert.deepEqual(stripFor({ ...base, saveState: 'code', name: 'Ana' }), { kind: 'saved', name: 'Ana' });
    assert.deepEqual(stripFor({ ...base, saveState: 'google', doneCount: 3 }), { kind: 'saved', name: '' });
});

test('the save nudge: once per device, a not-saved student, the latest finish', () => {
    const done = [{ id: 'a', name: 'Older', at: 1 }, { id: 'b', name: 'Newest', at: 9 }];
    const base = { nudged: false, welcomeOpen: false, mode: '', saveState: null, done };
    assert.equal(nudgeFor(base), 'Newest');
    assert.equal(nudgeFor({ ...base, nudged: true }), null);
    assert.equal(nudgeFor({ ...base, saveState: 'code' }), null);
    assert.equal(nudgeFor({ ...base, mode: 'preview' }), null);
    assert.equal(nudgeFor({ ...base, welcomeOpen: true }), null);
    assert.equal(nudgeFor({ ...base, done: [] }), null);
});

test('each page counts its own action once, only through welcome-core', () => {
    const occurrences = (src, s) => src.split(s).length - 1;
    const dash = read('public/dashboard/index.html');
    assert.equal(occurrences(dash, "count('shown')"), 1);
    assert.equal(occurrences(dash, "count('pick', role)"), 1);
    assert.equal(occurrences(dash, "count('join')"), 1);
    assert.ok(dash.includes("import('/dashboard/welcome-core.js')"), 'the card counts through welcome-core');
    assert.ok(!/recordPageView\('\/welcome/.test(dash), 'no welcome path is typed straight into the counter');
    const sc = read('public/dashboard/showcase.js');
    assert.equal(occurrences(sc, "wlCount('switch', role)"), 1);
    const wl = read('public/dashboard/welcome.js');
    assert.equal(occurrences(wl, "count('remind', who)"), 1);
    assert.equal(occurrences(wl, "count('remind-act', who, act)"), 1);
    assert.equal(occurrences(wl, 'if (c) count(...c)'), 1);
});

test('"Make my free class" goes to Mission Control\'s create mode, which lands on /#class', () => {
    assert.equal(SIGN_UP, '/mission-control/?new=1');
    const mc = read('public/mission-control/index.html');
    assert.ok(mc.includes("get('new') === '1'"));
    assert.ok(mc.includes('window.location.replace(`/${landingSearch()}#class`)'));
    for (const f of ['public/dashboard/showcase-teacher.js', 'public/dashboard/showcase.js', 'public/dashboard/welcome.js']) {
        const src = read(f);
        assert.ok(!/href="\/mission-control\/"[^>]*>(Make my free class|Assign)/.test(src), `${f}: a sign-up button still points at plain sign in`);
    }
});
