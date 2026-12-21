// THE WHAT'S NEXT CARD (AA-139, NX1): which lesson it picks (derive.js whatsNext, the three
// rules, 0–3), when it shows (nextstep-core.js nxCard), the deploy-time ranking
// (scripts/ci/build-assign-ranking.mjs) and Insider's funnel (help-funnel.js nxFunnel).
// No browser: the walk is tests/whats-next-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { whatsNext } from '../public/mission-control/derive.js';
import { nxCard, underway, BACK_MS, OLD_MS } from '../public/dashboard/nextstep-core.js';
import { rankAssigned } from '../scripts/ci/build-assign-ranking.mjs';
import { nxFunnel } from '../public/insider/help-funnel.js';
import { T_ACTION_META, FIRST_PARTY_ONLY } from '../public/mission-control/track.js';

const registry = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url))).modules;
const skills = JSON.parse(readFileSync(new URL('../public/data/skills.json', import.meta.url))).skills;
const pick = (o) => whatsNext({ registry, skills, ...o });
const NOW = Date.UTC(2026, 11, 19, 15);

test('rule 0: a Lab teaching one of the class\'s focus skills comes before the pack, by its teacher name', () => {
    const p = pick({ assigned: ['social-intelligence'], focus: ['dc.brand.audience'] });
    assert.deepEqual([p.rule, p.id, p.why], [0, 'professional-brand', 'Teaches Know who can see it, one of your focus skills'], 'ahead of rule 1 (privacy-security)');
    // A Lab before a Challenge (which carries its whole pack's skills), then the most focus skills; the why names the first, in her order, that it teaches.
    const q = pick({ assigned: ['the-dig'], focus: ['dc.safety.spot-scam', 'sel.social.right-room', 'dc.ethics.credit-creators'] });
    assert.equal(q.id, 'professional-brand');
    assert.equal(q.why, `Teaches ${skills['sel.social.right-room'].name}, one of your focus skills`);
    // Already assigned: the next Lab that teaches one; none left: rule 1 as before.
    assert.equal(pick({ assigned: ['professional-brand'], focus: ['sel.social.right-room'] }).id, 'social-intelligence');
    const c = pick({ assigned: ['social-intelligence', 'privacy-security'], focus: ['dc.safety.spot-scam'] });
    assert.deepEqual([c.rule, c.id], [0, 'ddc'], 'no Lab left that teaches it: the Challenge');
    const r = pick({ assigned: ['social-intelligence', 'privacy-security', 'ddc'], focus: ['dc.safety.spot-scam'] });
    assert.deepEqual([r.rule, r.id], [1, 'digital-citizenship'], 'nothing unassigned teaches it: rule 1');
    assert.equal(pick({ assigned: ['social-intelligence'], focus: [] }).rule, 1, 'no focus skills: rule 1');
    assert.equal(pick({ assigned: ['social-intelligence'], focus: ['not.a.skill'] }).rule, 1, 'an unknown skill is skipped');
    // A Lab before a Challenge; never a game, sim or video, even if tagged.
    const reg = [
        { id: 'c1', name: 'C', type: 'challenge', url: '/c/', items: { 1: { skills: ['x.y'] } } },
        { id: 'g1', name: 'G', type: 'game', url: '/g/', items: { 1: { skills: ['x.y'] } } },
        { id: 'l1', name: 'L', type: 'lab', url: '/l/', items: { 1: { skills: ['x.y'] } } },
    ];
    const sk = { 'x.y': { name: 'Teacher name', studentName: 'Student name' } };
    assert.deepEqual(['id', 'why'].map((k) => whatsNext({ registry: reg, skills: sk, focus: ['x.y'] })[k]), ['l1', 'Teaches Teacher name, one of your focus skills'], 'the teacher\'s name, not the student\'s');
    assert.equal(whatsNext({ registry: reg, skills: sk, focus: ['x.y'], assigned: ['l1'] }).id, 'c1');
});

test('rule 1: the next lesson in the same Lab Pack, in its order, the Challenge last', () => {
    const p = pick({ assigned: ['social-intelligence'] });
    assert.equal(p.rule, 1);
    assert.equal(p.id, 'privacy-security');
    assert.equal(p.why, 'Next in Digital Decisions');
    assert.ok(p.builds.includes('Spot a scam'), 'it names the skills the lesson builds');
    assert.equal(pick({ assigned: ['social-intelligence', 'privacy-security', 'digital-citizenship', 'professional-brand'] }).id, 'ddc', 'the Challenge after every lab');
    assert.equal(pick({ assigned: ['money-as-a-skill'] }).why, 'Next in Real World Ready');
    // The most recently listed item's pack goes first.
    assert.equal(pick({ assigned: ['social-intelligence', 'money-as-a-skill'] }).id, 'conflict-has-a-winner');
});

test('rule 2: a lesson that builds the class\'s weakest skill, when the pack is done or there is none', () => {
    const dd = ['social-intelligence', 'privacy-security', 'digital-citizenship', 'ddc'];
    const p = pick({ assigned: [...dd, 'read-the-signal'].filter(Boolean), weakSkills: [{ id: 'dc.brand.audience', share: 0.4 }] });
    // professional-brand is the one Digital Decisions lab left, so rule 1 still picks it first.
    assert.equal(p.rule, 1);
    const q = pick({ assigned: ['the-dig'], weakSkills: [{ id: 'dc.safety.spot-scam', share: 0.3 }, { id: 'dc.brand.audience', share: 0.5 }] });
    assert.equal(q.rule, 2);
    assert.equal(q.id, 'privacy-security');
    assert.equal(q.why, 'Builds Spot a scam, where your class scored lowest');
    assert.equal(pick({ assigned: ['the-dig'], weakSkills: [{ id: 'not.a.skill' }] }), null, 'an unknown skill picks nothing');
});

test('rule 3: the most-assigned lesson she hasn\'t assigned; nothing when there is nothing', () => {
    const p = pick({ assigned: ['the-dig'], ranking: ['the-dig', 'money-as-a-skill', 'watercycle'] });
    assert.deepEqual([p.rule, p.id, p.why], [3, 'money-as-a-skill', 'Most teachers assign this next']);
    assert.equal(pick({ assigned: ['the-dig'], ranking: [] }), null);
    // No row is retired today (AA-155 brought Jolene's Lemonade back as a sim), so add one.
    const withRetired = registry.concat([{ id: 'old-retired-lab', name: 'Old Lab', type: 'lab', retired: true, skillTags: [] }]);
    assert.equal(pick({ registry: withRetired, assigned: ['the-dig'], ranking: ['pattern-lab', 'old-retired-lab', 'nope'] }), null, 'hidden, retired and unknown ids are skipped');
});

test('never something hidden, retired, already assigned, or one nivel of a series', () => {
    const series = registry.find((m) => m.series);
    assert.ok(series, 'the registry has a series row to test with');
    assert.equal(pick({ assigned: ['the-dig'], ranking: [series.id] }), null);
    const all = registry.filter((m) => !m.retired && !m.hidden).map((m) => m.id);
    assert.equal(pick({ assigned: all, ranking: all, weakSkills: [{ id: 'dc.safety.spot-scam' }] }), null);
});

const T = (o = {}) => ({ assigned: 1, started: 17, firstResultAt: NOW - 2 * 864e5, className: '3rd period', items: [{ n: 20, done: 17 }], ...o });
const P = { id: 'privacy-security', name: 'Privacy & Security', rule: 1, why: 'Next in Digital Decisions', builds: [] };
const card = (o = {}) => nxCard({ mode: 'signed-in', s: { reportsSeen: NOW }, t: T(), pick: P, now: NOW, ...o });

test('when it shows: results seen, nothing underway; it replaces "You\'re all set"', () => {
    const c = card();
    assert.equal(c.kicker, 'What\u2019s next');
    assert.equal(c.go, 'Assign to 3rd period');
    assert.equal(c.back, false);
    assert.equal(card({ s: {} }), null, 'Reports not opened yet');
    assert.ok(card({ s: { hidden: 1 } }), 'the Next step card hidden counts as past getting started');
    assert.ok(card({ s: {}, t: T({ firstResultAt: NOW - OLD_MS }) }), 'first results a week or more old count too');
    assert.equal(card({ t: T({ started: 0 }) }), null, 'no results yet');
    assert.equal(card({ t: T({ items: [{ n: 20, done: 17 }, { n: 20, done: 2 }] }) }), null, 'a second lesson still underway');
    assert.equal(card({ t: T({ items: [{ n: 20, done: 14 }] }) }), null, 'under 3 in 4 finished is still underway');
    assert.equal(underway([{ n: 4, done: 3 }, { n: 0, done: 0 }]), 1, 'an item nobody is on is underway');
    assert.equal(card({ pick: null }), null, 'no suggestion, no card');
});

test('hidden: Not now, a student view, a preview; "Pick up where you left off" after 14 days', () => {
    assert.equal(card({ later: true }), null);
    assert.equal(card({ asStudent: true }), null);
    assert.equal(card({ mode: 'preview' }), null);
    assert.equal(card({ lastSeen: NOW - BACK_MS + 1 }).back, false);
    const back = card({ lastSeen: NOW - BACK_MS });
    assert.equal(back.kicker, 'Pick up where you left off');
    assert.equal(back.pick, P, 'the same suggestion');
});

test('the ranking: ids only, 3+ real teachers, most first', () => {
    const cls = [
        { teacherUid: 'a', assignedModules: ['social-intelligence'], assignedSims: ['the-dig'] },
        { teacherUid: 'a', assignedModules: ['social-intelligence'] },
        { teacherUid: 'b', assignedModules: ['social-intelligence'], assignedSims: ['the-dig'] },
        { teacherUid: 'c', assignedModules: ['social-intelligence'], assignedGames: ['read-the-signal'], assignedSims: ['the-dig'] },
        { teacherUid: 'd', assignedModules: ['social-intelligence'], assignedGames: ['read-the-signal'] },
        { teacherUid: 't', assignedGames: ['read-the-signal'] },
        { teacherUid: 'e', isTest: true, assignedGames: ['read-the-signal'] },
    ];
    assert.deepEqual(rankAssigned(cls, new Set(['t'])), ['social-intelligence', 'the-dig']);
    assert.deepEqual(rankAssigned(cls, new Set()), ['social-intelligence', 'read-the-signal', 'the-dig'], 'tie by id');
});

test('Insider\'s funnel and the teacher-stream contract', () => {
    const ev = (uid, meta) => ({ uid, event: 't_action', meta: { action: 'nx_card', ...meta } });
    const rows = [
        ev('a', { event: 'show', rule: 1, itemId: 'privacy-security' }), ev('a', { event: 'show', rule: 1, itemId: 'privacy-security' }),
        ev('a', { event: 'assign', rule: 1, itemId: 'privacy-security' }),
        { uid: 'a', event: 't_action', meta: { action: 'content_assigned', scope: 'class', itemId: 'privacy-security' } },
        ev('b', { event: 'show', rule: 1, itemId: 'privacy-security' }), ev('b', { event: 'later', rule: 1, itemId: 'privacy-security' }),
        ev('c', { event: 'show', rule: 3, itemId: 'the-dig' }), ev('c', { event: 'assign', rule: 3, itemId: 'the-dig' }),
    ];
    const f = nxFunnel(rows);
    assert.deepEqual(f.find((x) => x.rule === 1), { rule: 1, label: '1 · Next in the same Lab Pack', show: 2, assign: 1, assigned: 1, other: 0, later: 1 });
    const f3 = f.find((x) => x.rule === 3);
    assert.deepEqual([f3.show, f3.assign, f3.assigned], [1, 1, 0], 'pressed Assign but never assigned it');
    assert.deepEqual(f.map((x) => x.rule), [0, 1, 2, 3], 'rule 0 has its own row');
    assert.deepEqual(T_ACTION_META.nx_card, ['event', 'rule', 'itemId']);
    ['event', 'rule', 'itemId'].forEach((k) => assert.ok(FIRST_PARTY_ONLY.includes(k), `${k} stays out of GA`));
});
