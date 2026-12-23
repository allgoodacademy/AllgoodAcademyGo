// THE NEXT STEP CARD'S DECISIONS (AA-132, NS1): public/dashboard/nextstep-core.js, and Insider's
// "Next step card" funnel (public/insider/help-funnel.js nsFunnel). No browser: the walk is
// tests/next-step-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStep, startHidden, PTR, OLD_MS } from '../public/dashboard/nextstep-core.js';
import { nsFunnel } from '../public/insider/help-funnel.js';

const NOW = Date.UTC(2026, 11, 19, 15);
const T = (o = {}) => ({ code: 'ABCD', teacherName: 'Ms. Lee', students: 0, assigned: 0, started: 0, firstResultAt: 0, ...o });
const cur = (r) => r && r.cur && `${r.cur.n}:${r.cur.id}${r.cur.waiting ? ':waiting' : ''}`;

test('the preview: try a lesson, then make your free class', () => {
    assert.equal(cur(nextStep({ mode: 'preview' })), '1:try');
    assert.equal(cur(nextStep({ mode: 'preview', s: { tried: 1 } })), '2:class');
    const r = nextStep({ mode: 'preview' });
    assert.deepEqual(r.steps.map((x) => x.n), [1, 2, 3, 4], 'four dots');
});

test('DL1: signed in with no class: make one, whatever the card remembers; Not now still works', () => {
    for (const s of [{}, { tried: 1 }, { hidden: 1, codeShown: 1, reportsSeen: 1 }]) assert.equal(cur(nextStep({ mode: 'preview', noClass: true, s })), '2:class');
    assert.ok(!/sign in/i.test(nextStep({ mode: 'preview', noClass: true }).cur.why), 'she is signed in already');
    assert.equal(nextStep({ mode: 'preview', noClass: true, later: true }), null);
});

test('signed in: code, then one lesson, then waiting, then results, then ✓', () => {
    const go = (t, s = {}, o = {}) => cur(nextStep({ mode: 'signed-in', t: T(t), s, now: NOW, ...o }));
    assert.equal(go({}), '2:code');
    assert.equal(go({}, { codeShown: 1 }), '3:assign');
    assert.equal(go({ students: 3 }), '3:assign', 'a student joining also gets them in');
    assert.equal(go({ assigned: 1 }, { codeShown: 1 }), '4:results:waiting');
    assert.equal(go({ assigned: 1, students: 2, started: 1 }), '4:results');
    const done = nextStep({ mode: 'signed-in', t: T({ assigned: 1, students: 2, started: 1 }), s: { reportsSeen: 1 }, justDone: true, now: NOW });
    assert.ok(done && done.cur === null, '✓ right after Reports opened');
    assert.equal(nextStep({ mode: 'signed-in', t: T({ assigned: 1, students: 2, started: 1 }), s: { reportsSeen: 1 }, now: NOW }), null, 'results + Reports seen: no card on a later visit');
});

test('the words: counts once, the code, the teacher\'s name, nobody yet', () => {
    const w = (t) => nextStep({ mode: 'signed-in', t: T({ assigned: 1, ...t }), s: { codeShown: 1 }, now: NOW }).cur.why;
    assert.match(w({ students: 1 }), /^1 student has joined; nobody has started yet\./);
    assert.match(w({ students: 0 }), /^Nobody has joined yet\. Their results show up here as soon as one starts\.$/);
    assert.match(w({ students: 4, started: 3 }), /^3 students have started\./);
    assert.match(nextStep({ mode: 'signed-in', t: T(), now: NOW }).cur.why, /<b>ABCD<\/b>/);
    assert.match(nextStep({ mode: 'signed-in', t: T({ teacherName: '<x>' }), s: { codeShown: 1 }, now: NOW }).cur.why, /From &lt;x&gt;,/, 'names are escaped');
});

test('hidden: a teacher\'s student view, Hide this, Not now, a student, old results', () => {
    assert.equal(nextStep({ mode: 'preview', asStudent: true }), null);
    assert.equal(nextStep({ mode: 'preview', s: { hidden: 1 } }), null);
    assert.equal(nextStep({ mode: 'preview', later: true }), null);
    assert.equal(nextStep({ mode: '' }), null);
    assert.equal(nextStep({ mode: 'signed-in', t: T({ firstResultAt: NOW - OLD_MS - 1, assigned: 1, started: 1 }), now: NOW }), null, 'results from 7+ days ago');
    assert.ok(nextStep({ mode: 'signed-in', t: T({ firstResultAt: NOW - 864e5, assigned: 1, started: 1 }), now: NOW }), 'yesterday\'s first result still shows');
    assert.equal(startHidden({ t: T({ firstResultAt: NOW - 8 * 864e5 }), now: NOW }), true, 'Ms. Rivera starts at ✓, hidden');
    assert.equal(startHidden({ t: T({ started: 2 }), s: { reportsSeen: 1 }, now: NOW }), true);
    assert.equal(startHidden({ t: T(), now: NOW }), false);
});

test('every Show me points somewhere, the Assign sheet last', () => {
    for (const r of [nextStep({ mode: 'preview' }), nextStep({ mode: 'signed-in', t: T(), now: NOW })]) {
        r.steps.filter((x) => x.ptr).forEach((x) => assert.ok(PTR[x.ptr] && PTR[x.ptr].length, x.id));
    }
    assert.equal(PTR.assign.at(-1).sel, '#sc-assign [data-asdone]');
    assert.equal(PTR.results.at(-1).mark, 'reportsSeen');
});

test('Insider\'s Next step funnel counts different teachers per column', () => {
    const e = (uid, step, event) => ({ uid, meta: { step, event } });
    const rows = nsFunnel([e('a', 'code', 'show'), e('a', 'code', 'show'), e('b', 'code', 'show'), e('a', 'code', 'go'), e('a', 'code', 'done'), e('b', 'code', 'later'), e('a', 'assign', 'show')]);
    assert.deepEqual(rows.find((r) => r.step === 'code'), { step: 'code', label: '2 · Get your students in', show: 2, go: 1, done: 1, later: 1 });
    assert.equal(rows.find((r) => r.step === 'assign').show, 1);
    assert.deepEqual(rows.map((r) => r.step), ['try', 'class', 'code', 'assign', 'results']);
});
