// THE LANDING LEAD (AA-174, LD1): the picker, its counter paths, and the rollup's figures.
// Run: node --test tests/lead.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { LEADS, KEY, COUNT_FROM, DECIDE_AT, pickLead, firstThisVisit } from '../public/dashboard/lead-core.js';
import * as lead from '../public/dashboard/lead-core.js';
import { pathFor } from '../public/dashboard/welcome-core.js';
import { nextStep } from '../public/dashboard/nextstep-core.js';
import { suggestions } from '../public/js/search-core.js';
import { buildCatalog } from '../public/insider/registry.js';

const { compute } = createRequire(import.meta.url)('../functions/rollups.js');
const registry = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8'));
const store = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const blocked = () => { throw new Error('SecurityError'); };
// A small seeded generator, so 50/50 is checked on the same draws every time.
function seeded(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test('both leads are live registry modules with a page', () => {
    assert.deepEqual(LEADS, ['the-dig', 'start-it']);
    for (const id of LEADS) { const m = registry.modules.find((x) => x.id === id); assert.ok(m && m.url && !m.hidden && !m.retired, id); }
});

test('about 50/50 over many devices', () => {
    const random = seeded(174), n = { 'the-dig': 0, 'start-it': 0 };
    for (let i = 0; i < 20000; i++) { const s = store(); n[pickLead({ storage: () => s, random }).id]++; }
    assert.ok(Math.abs(n['the-dig'] / 20000 - 0.5) < 0.02, JSON.stringify(n));
    assert.equal(pickLead({ storage: () => store(), random: () => 0 }).id, 'the-dig');
    assert.equal(pickLead({ storage: () => store(), random: () => 0.999999 }).id, 'start-it');
});

test('a device keeps its lead; a stored value that is not a lead is picked again', () => {
    const s = store();
    const first = pickLead({ storage: () => s, random: () => 0.9 }).id;
    for (let i = 0; i < 50; i++) assert.equal(pickLead({ storage: () => s, random: () => 0.1 }).id, first);
    const old = store({ [KEY]: 'read-the-signal' });
    assert.equal(pickLead({ storage: () => old, random: () => 0 }).id, 'the-dig');
    assert.equal(old.m.get(KEY), 'the-dig');
});

test('blocked storage still gives a lead, and never throws', () => {
    assert.deepEqual(pickLead({ storage: blocked, random: () => 0.9 }), { id: 'start-it', forced: false });
    const readOnly = { getItem: () => null, setItem: blocked };
    assert.equal(pickLead({ storage: () => readOnly, random: () => 0 }).id, 'the-dig');
    assert.equal(firstThisVisit('shown', blocked), true);
});

test('?lead= forces one for the page load, remembers nothing, and ignores anything else', () => {
    const s = store({ [KEY]: 'the-dig' });
    assert.deepEqual(pickLead({ search: '?lead=start-it&src=test', storage: () => s }), { id: 'start-it', forced: true });
    assert.equal(s.m.get(KEY), 'the-dig');
    assert.deepEqual(pickLead({ search: '?lead=read-the-signal', storage: () => s }), { id: 'the-dig', forced: false });
});

test('shown and pressed count once a visit, on their own paths', () => {
    const s = store();
    assert.deepEqual([firstThisVisit('shown', () => s), firstThisVisit('shown', () => s), firstThisVisit('play', () => s)], [true, false, true]);
    for (const id of LEADS) {
        assert.equal(pathFor('lead', id), `/welcome/lead/${id}/`);
        assert.equal(pathFor('lead', id, 'play'), `/welcome/lead/${id}/play/`);
    }
    assert.equal(pathFor('lead', 'read-the-signal'), null);
    assert.equal(pathFor('lead', 'the-dig', 'x'), null);
});

test('the words: no 2-minute promise, and search names the lead without the old line', () => {
    const c = nextStep({ mode: 'preview', s: {} }).cur;
    assert.equal(c.why, 'Try the first few minutes of a lesson the way a student would. No account needed.');
    const row = suggestions({ face: 'student', inClass: true, startHere: { id: 'the-dig', name: 'The Dig' } }).find((x) => x.id === 'start-here');
    assert.equal(row.title, 'Start here: The Dig');
    assert.doesNotMatch(JSON.stringify([row, suggestions({ face: 'teacher', mode: 'preview' })]), /Safe or not safe|2 minutes/);
});

test('the rollup: students only, from the lead only, after the press; test data and page views apart', () => {
    const DAY = 864e5, NOW = Date.parse('2027-01-20T12:00:00Z'), at = (d, min = 0) => NOW - d * DAY + min * 60e3;
    const dig = '/simulations/the-dig/', sit = '/jsh/skills-labs/start-it-plan-it-finish-it/';
    const L = (uid, targetUrl, ms, x = { place: 'lead' }) => ({ uid, courseName: 'n', targetUrl, timestamp: ms, ...x });
    const S = (uid, stream, ms, x = {}) => ({ id: `${uid}${ms}`, sessionId: `${uid}${ms}`, uid, module: stream, stream, startedAt: ms, lastSeenAt: ms, ...x });
    const pv = (path, count, src = '', d = 2) => ({ day: new Date(at(d)).toISOString().slice(0, 10), path, src, utmSource: '', utmMedium: '', utmCampaign: '', refHost: '', device: 'desktop', count });
    const raw = {
        scores: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], articleDaily: [],
        users: [...'abcdefgh'].map((uid) => ({ uid, role: 'student' })).concat({ uid: 'q', role: 'student', isTest: true }, { uid: 't', role: 'teacher' }),
        launches: [
            L('a', dig, at(3)), L('a', dig, at(2)),           // started, finished on a later day: one student
            L('b', dig, at(3)),                               // started only
            L('c', dig, at(3)),                               // pressed, never began
            L('d', dig, at(3), {}),                           // opened from a row, not the lead
            L('e', dig, at(3), { place: 'lead', preview: true }),   // a teacher looking around
            L('f', dig, at(3)),                               // finished it before the press, not since
            L('g', dig, at(18)),                              // before Jan 5: in 30 days, not in the decision
            L('h', sit, at(1)),
            L('q', dig, at(1)), L('t', dig, at(1)),
        ],
        sessions: [
            S('a', 'dig', at(3, 1)), S('a', 'dig', at(1), { completed: true }), S('b', 'dig', at(3, 1)), S('d', 'dig', at(3, 1), { completed: true }),
            S('e', 'dig', at(3, 1), { completed: true }), S('f', 'dig', at(5), { completed: true }), S('g', 'dig', at(18, 1), { completed: true }),
            S('h', 'start-it', at(1, 1), { completed: true }), S('q', 'dig', at(1, 1), { completed: true }), S('t', 'dig', at(1, 1), { completed: true }),
        ],
        pageviews: [pv('/welcome/lead/the-dig/', 40), pv('/welcome/lead/the-dig/play/', 9), pv('/welcome/lead/start-it/', 38), pv('/welcome/lead/the-dig/', 5, 'test'), pv('/espanol/', 7)],
    };
    const catalog = { ...buildCatalog(registry), lead };
    const out = compute(raw, catalog, NOW).sources;
    const row = (rows, id) => { const { shown, pressed, started, finished } = rows.find((r) => r.id === id); return [shown, pressed, started, finished]; };
    assert.deepEqual(row(out.ranges[7].leads, 'the-dig'), [40, 9, 2, 1]);
    assert.deepEqual(row(out.ranges[7].leads, 'start-it'), [38, 0, 1, 1]);
    assert.deepEqual(row(out.ranges[30].leads, 'the-dig'), [40, 9, 3, 2]);
    assert.deepEqual([out.leadsSince.from, out.leadsSince.decideAt], [COUNT_FROM, DECIDE_AT]);
    assert.deepEqual(row(out.leadsSince.rows, 'the-dig'), [40, 9, 2, 1]);
    assert.equal(out.ranges[7].views, 7, 'the lead counts are not page views');
    assert.deepEqual(row(compute(raw, catalog, NOW, { withTest: true }).sources.ranges[7].leads, 'the-dig').slice(2), [3, 2]);
});
