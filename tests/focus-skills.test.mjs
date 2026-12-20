// CLASS FOCUS SKILLS (AA-134, FS1): the rules in public/dashboard/focus-core.js and the weekly
// ask cap in public/mission-control/checkin.js, on the real registry and skill catalog. No
// browser: the walk is tests/focus-skills-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as F from '../public/dashboard/focus-core.js';
import { askAllowed, askShownPatch, WEEK_MS } from '../public/mission-control/checkin.js';

const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const registry = json('../public/data/modules-registry.json').modules;
const catalog = json('../public/data/skills.json');
const packs = [
    { id: 'digital-decisions', name: 'Digital Decisions' },
    { id: 'real-world-ready', name: 'Real World Ready' },
    { id: 'room-to-think', name: 'Room to Think' },
    { id: 'ai-decisions', name: 'AI Decisions' },
];
const ctx = { catalog, registry, packs };
const NOW = Date.UTC(2026, 11, 19, 15);

test('the picker: every tagged non-Spanish skill, in the four groups, none twice', () => {
    const g = F.groups(catalog, registry);
    assert.deepEqual(g.map((x) => x.name), ['Getting along', 'Staying safe online', 'Checking what\u2019s true', 'What you post', 'Using AI well']);
    const ids = g.flatMap((x) => x.ids);
    assert.equal(new Set(ids).size, ids.length, 'no skill twice');
    assert.deepEqual([...ids].sort(), F.pickable(catalog, registry).sort(), 'every pickable skill is in a group');
    assert.ok(ids.every((id) => !id.startsWith('es.')), 'no Spanish skills');
    ids.forEach((id) => { assert.ok(catalog.skills[id].name && catalog.skills[id].canDo && catalog.skills[id].studentName, id); });
});

test('More topics come from the registry: packs whose labs have no items yet', () => {
    const t = F.topics(registry, packs);
    // AI Decisions' labs carry items since AA-142, so it is skills now, not a topic.
    assert.deepEqual(t.map((x) => x.id), ['real-world-ready', 'room-to-think']);
    assert.equal(t.find((x) => x.id === 'real-world-ready').lab, 'money-as-a-skill');
    assert.equal(t.find((x) => x.id === 'room-to-think').lab, 'ten-voices-one-source');
    // Once a pack's labs carry items, it drops out.
    const tagged = registry.map((m) => (m.id === 'money-as-a-skill' ? { ...m, items: { 1: { skills: ['sel.self.pause-reply'] } } } : m));
    assert.ok(!F.topics(tagged, packs).some((x) => x.id === 'real-world-ready'));
});

test('suggest: ranked by skills taught, ties by pack and registry order', () => {
    const two = F.suggest({ skills: ['dc.safety.spot-scam', 'sel.self.pause-reply'] }, ctx);
    assert.deepEqual(two.map((x) => x.id), ['social-intelligence', 'privacy-security'], 'Spot a scam + Pause before replying');
    assert.equal(F.lead(two), 'Start here', 'a tie reads Start here');
    const best = F.suggest({ skills: ['sel.social.right-room', 'dc.brand.audience'] }, ctx);
    assert.equal(best[0].id, 'professional-brand');
    assert.deepEqual(best[0].hit, ['sel.social.right-room', 'dc.brand.audience']);
    assert.equal(F.lead(best), 'Best match');
    const rivera = F.suggest({ skills: ['dc.safety.spot-scam', 'sel.self.pause-reply', 'dc.info.check-source'] }, ctx);
    assert.deepEqual(rivera.map((x) => x.id), ['social-intelligence', 'privacy-security', 'digital-citizenship']);
    // A focus saved with AI Decisions as a topic (before AA-142 tagged it) still gets its first Lab.
    const topic = F.suggest({ packs: ['ai-decisions'] }, ctx);
    assert.deepEqual(topic.map((x) => x.id), ['thinking-with-ai']);
    const rwr = F.suggest({ packs: ['real-world-ready'] }, ctx);
    assert.deepEqual(rwr.map((x) => x.id), ['money-as-a-skill']);
    const ai = F.suggest({ skills: ['dc.ai.check-claims', 'dc.info.verify-citations'] }, ctx);
    assert.equal(ai[0].id, 'fact-checking-ai', 'the AI skills point at the AI labs');
    const unsure = F.suggest({ notSure: true }, ctx);
    assert.deepEqual(unsure, [{ id: 'social-intelligence', popular: true }]);
    assert.equal(F.lead(unsure), 'Most teachers start here');
    assert.deepEqual(F.suggest({}, ctx), []);
});

test('clean: at most 3 catalog skills, known packs, not sure only alone', () => {
    assert.deepEqual(F.clean({ skills: ['dc.safety.spot-scam', 'x.y', 'es.ser.identity', 'sel.self.pause-reply', 'dc.info.check-source', 'dc.brand.audience'], packs: ['nope', 'ai-decisions'], notSure: true }, catalog, registry),
        { skills: ['dc.safety.spot-scam', 'sel.self.pause-reply', 'dc.info.check-source'], packs: ['ai-decisions'], notSure: false });
    assert.deepEqual(F.clean({ notSure: true }, catalog, registry), { skills: [], packs: [], notSure: true });
    assert.deepEqual(F.cleanTeaching({ subject: 'Advisory / SEL', grades: ['6\u20138', 'K'], gap: '  group   work ' + 'x'.repeat(200) }).grades, ['6\u20138']);
    assert.equal(F.cleanTeaching({ subject: 'Basket weaving' }).subject, '');
    assert.equal(F.cleanTeaching({ gap: 'y'.repeat(300) }).gap.length, F.GAP_MAX);
});

test('pills: teacher names, student names, topic names', () => {
    const f = { skills: ['dc.safety.spot-scam', 'sel.self.pause-reply'], packs: ['ai-decisions'] };
    assert.deepEqual(F.pills(f, ctx).map((p) => p.name), ['Spot a scam', 'Pause before replying', 'Using AI well']);
    assert.deepEqual(F.pills(f, { ...ctx, student: true }).map((p) => p.name), ['Spot a scam', 'Three seconds first', 'Using AI well']);
});

test('the Comms ask: teachers only, no focus, card not asking, not stopped, weekly cap', () => {
    const base = { teacher: true, code: 'ABC123', className: '3rd period', focus: null, nsHidden: false, assigned: ['social-intelligence'], asks: {} };
    assert.deepEqual(F.commsAsk(base), { id: 'focus-ask-ABC123', title: 'What is 3rd period working on this term?',
        body: 'Pick 1\u20133 skills in about a minute. Their Home shows them first, and we\u2019ll suggest the lesson that teaches them.' });
    assert.equal(F.commsAsk({ ...base, teacher: false }), null, 'never a student');
    assert.equal(F.commsAsk({ ...base, readOnly: true }), null);
    assert.equal(F.commsAsk({ ...base, focus: { skills: ['dc.safety.spot-scam'] } }), null, 'gone once a focus is saved');
    assert.equal(F.commsAsk({ ...base, assigned: [] }), null, 'the Next step card is still asking');
    assert.ok(F.commsAsk({ ...base, assigned: [], nsHidden: true }), 'the card is hidden');
    assert.ok(F.commsAsk({ ...base, assigned: [], asks: { focusLater: 1 } }), 'Not now on the sheet');
    assert.equal(F.commsAsk({ ...base, allowed: false }), null, 'a check-in this week');
    // Two Not nows stop it until a new module is assigned.
    let asks = { ...F.laterPatch({}, ['social-intelligence']) };
    assert.deepEqual(asks, { focusLater: 1 });
    asks = { ...asks, ...F.laterPatch(asks, ['social-intelligence']) };
    assert.deepEqual(asks, { focusLater: 2, focusStopIds: ['social-intelligence'] });
    assert.equal(F.commsAsk({ ...base, asks }), null, 'stopped after two Not nows');
    assert.ok(F.commsAsk({ ...base, asks, assigned: ['social-intelligence', 'privacy-security'] }), 'back after a new module');
    assert.deepEqual(F.laterPatch(asks, ['social-intelligence', 'privacy-security']), { focusLater: 1 }, 'and the count starts again');
});

test('one ask a week, shared by the check-in and the focus ask', () => {
    assert.equal(askAllowed('focus', {}, NOW), true);
    assert.equal(askAllowed('focus', { checkinAt: NOW - 864e5 }, NOW), false, 'a check-in this week: no focus ask');
    assert.equal(askAllowed('checkin', { focusAt: NOW - 864e5 }, NOW), false, 'and the reverse');
    assert.equal(askAllowed('checkin', { checkinAt: NOW - 2 * 864e5, focusAt: NOW - 864e5 }, NOW), true, 'the one shown first holds the week');
    assert.equal(askAllowed('focus', { checkinAt: NOW - 2 * 864e5, focusAt: NOW - 864e5 }, NOW), false, 'the later one waits');
    assert.equal(askAllowed('focus', { checkinAt: NOW - 864e5, focusAt: NOW - 30 * 864e5 }, NOW), false, 'an old ask holds nothing');
    assert.equal(askAllowed('focus', { checkinAt: NOW - WEEK_MS - 1 }, NOW), true, 'a week later');
    assert.deepEqual(askShownPatch('focus', {}, NOW), { focusAt: NOW });
    assert.equal(askShownPatch('focus', { focusAt: NOW - 864e5 }, NOW), null, 'recorded once a week');
});
