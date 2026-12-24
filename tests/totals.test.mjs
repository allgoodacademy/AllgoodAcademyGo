// TOTALS ONLY (AA-193): functions/totals.js, the figures an AI tool may read; the page over them
// (public/insider/totals.js); and the switch for its account (scripts/totals-account.js).
// The rollup's own output is checked by check-invariants [totals].
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const T = require('../functions/totals.js');
const { switchTotals } = require('../scripts/totals-account.js');
const { renderTotals, FEW_TEXT } = await import('../public/insider/totals.js');

test('a count is rounded down to 5; 0 to 4 are all "too few"', () => {
    assert.deepEqual([0, 1, 4, 5, 9, 10, 23].map(T.count), [null, null, null, 5, 5, 10, 20]);
});

test('no group of 1 to 4 can be worked out by subtracting one figure from another', () => {
    // Whatever two nested counts are shown, both "nobody" and "somebody" stay possible for the
    // difference whenever it could be 1 to 4 students.
    const real = Array.from({ length: 60 }, (_, i) => i);
    const seen = new Map();
    for (const all of real) for (const part of real) if (part <= all) {
        const k = `${T.count(all)}|${T.count(part)}`;
        if (!seen.has(k)) seen.set(k, new Set());
        seen.get(k).add(all - part);
    }
    for (const [k, diffs] of seen) {
        const small = [...diffs].filter((d) => d >= 1 && d <= 4);
        if (small.length) assert.ok(diffs.has(0) || Math.max(...diffs) >= 5, `${k} pins a difference to 1 to 4`);
        assert.ok(small.length !== 1 || diffs.size > 1, `${k} gives one exact small difference`);
    }
});

test('right on the first try: hidden when the right or the wrong side is 1 to 4 students', () => {
    assert.equal(T.rightShare(3, 4), null);
    assert.equal(T.rightShare(18, 20), null, '2 wrong');
    assert.equal(T.rightShare(3, 20), null, '3 right');
    assert.equal(T.rightShare(5, 11), 50);
    assert.equal(T.rightShare(20, 20), 100);
    assert.equal(T.rightShare(0, 6), 0);
});

test('a rating needs 5 raters and is a half star', () => {
    assert.equal(T.halfStar(4.2, 4), null);
    assert.equal(T.halfStar(4.2, 5), 4);
    assert.equal(T.halfStar(4.3, 8), 4.5);
});

test('an id or step that came with an answer is never copied', () => {
    const stop = { answered: 9, right: 0 };
    const rows = T.questionRows({ kind: 'video', ranges: { 0: { stops: { s2: stop, s1: stop, 'my name is Sam': stop } } } }, 4);
    assert.deepEqual(rows.map((q) => q.title), ['Stop 1', 'Stop 2']);
    const pred = (step) => ({ step, firstStudents: 9, firstRight: 0 });
    assert.deepEqual(T.questionRows({ kind: 'predictions', ranges: { 0: [pred(2), pred(99), pred('Sam'), pred(1)] } }, 4).map((q) => q.title), ['Prediction 1', 'Prediction 2']);
    assert.deepEqual(T.questionRows({ kind: 'answers', ranges: { 0: [{ key: '|7', step: 7, title: '', firstStudents: 9, firstRight: 9, graded: true }] } }, 4), []);
});

test('questions come in the lesson\'s order, not hardest first', () => {
    const q = (step, right) => ({ key: `|${step}`, step, title: `Q${step}`, graded: true, firstStudents: 9, firstRight: right });
    assert.deepEqual(T.questionRows({ kind: 'answers', ranges: { 0: [q(2, 1), q(0, 3), q(1, 9)] } }, 3).map((x) => x.title), ['Q0', 'Q1', 'Q2']);
});

test('the page: too few in words, and every value escaped', () => {
    const R = (o) => Object.fromEntries(T.RANGES.map((r) => [r, { ...o }]));
    const html = renderTotals({
        overview: { asOf: 1, ranges: R({ learners: 25, finished: null, returning: 5, raters: null, rating: null }), teachers: 3, classes: 2, classesOfFive: 1 },
        modules: { modules: [{ id: 'a', name: '<b>A', type: 'lab', ranges: R({ started: 5, finished: null, raters: null, rating: null }) }] },
        questions: { modules: [] }, range: 30, esc: (s) => String(s).replace(/</g, '&lt;'), stamp: () => 'today',
    });
    assert.ok(html.includes(FEW_TEXT) && html.includes('&lt;b>A') && !html.includes('<b>A') && !/null|undefined|NaN/.test(html));
    assert.match(renderTotals({ esc: String, stamp: String }), /No totals yet/);
});

test('the switch: only a new email-and-password account that is nobody\'s', async () => {
    const make = ({ user, taken = null }) => {
        const did = [];
        const ref = (c) => ({ doc: () => ({ get: async () => ({ exists: taken === c }) }), where: () => ({ limit: () => ({ get: async () => ({ empty: taken !== c }) }) }) });
        return { did, auth: { getUserByEmail: async () => { if (!user) throw Object.assign(new Error('x'), { code: 'auth/user-not-found' }); return user; }, setCustomUserClaims: async (u, c) => did.push(c), revokeRefreshTokens: async () => did.push('revoked') }, db: { collection: () => ({ doc: () => ({ collection: ref }) }) } };
    };
    const pw = { uid: 'u', providerData: [{ providerId: 'password' }], customClaims: { other: 1 } };
    const ok = make({ user: pw });
    await switchTotals({ ...ok, email: 'bot@example.com', on: true });
    assert.deepEqual(ok.did, [{ other: 1, totals: true }, 'revoked']);
    const off = make({ user: { ...pw, customClaims: { totals: true } } });
    await switchTotals({ ...off, email: 'bot@example.com', on: false });
    assert.deepEqual(off.did, [{}, 'revoked']);
    const refused = async (m, email = 'bot@example.com') => { await assert.rejects(switchTotals({ ...m, email, on: true })); assert.deepEqual(m.did, []); };
    await refused(make({ user: pw }), 'learning@allgoodacademy.com');
    await refused(make({ user: pw }), 'quiet-fox@save.allgoodacademy.com');
    await refused(make({ user: null }));
    await refused(make({ user: { ...pw, providerData: [{ providerId: 'google.com' }, { providerId: 'password' }] } }));
    for (const c of ['users', 'teacher_plans', 'classrooms', 'classroom_members']) await refused(make({ user: pw, taken: c }));
});
