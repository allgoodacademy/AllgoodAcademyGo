/* AA-144 (SK4, 2026-12-20): game rounds and video check stops as skill evidence.
   Run: node --test tests/skills-games-videos.test.mjs

   The registry's real `items` and the real skill catalog, so a re-tag that breaks these numbers
   fails here. A game round counts once per scenario (its first answer), keyed by its category or,
   where a scenario is tagged on its own, by its scenario id; a video counts its check stops only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    skillSplits, firstRounds, roundKeyFor, roundCategory, skillItemsFor, isRoundItems, reteachFirst, skillTotalsOnly,
    SKILL_MIN_STUDENTS,
} from '../public/mission-control/derive.js';
import { MODULE_DATA } from '../public/mission-control/module-data.js';
import { itemSkills, badgeable } from '../public/js/skill-badges-core.js';

const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const REG = json('../public/data/modules-registry.json').modules;
const CAT = json('../public/data/skills.json').skills;
const ROW = Object.fromEntries(REG.map((m) => [m.id, m]));
const ITEMS = (id) => ROW[id].items;

let clock = 1000;
const ev = (event, module, meta) => ({ event, module, meta, ts: (clock += 1000) });
const rts = (id, category, correct) => ev('choice', 'read-the-signal', { scenarioIndex: 0, scenarioId: id, answer: 'x', correct, category });
const stu = (uid, events) => ({ uid, name: uid, modules: {}, events });
const skillOf = (res, id) => res.skills.find((k) => k.id === id);
const five = ['a', 'b', 'c', 'd', 'e'];

test('a class with Read the Signal rounds shows "Spot a scam" fed by the game', () => {
    const students = five.map((u, i) => stu(u, [rts('school-rewards-phishing', 'phishing', i < 4), rts('mom-milk-text', 'safe-recognition', true)]));
    const res = skillSplits(MODULE_DATA, { 'read-the-signal': ITEMS('read-the-signal') }, students);
    const k = skillOf(res, 'dc.safety.spot-scam');
    assert.ok(k, 'the skill is on the card');
    assert.equal(k.checks, 10);
    assert.equal(k.right, 9);
    assert.equal(k.students, 5);
    assert.equal(k.enough, true);
    const byKey = Object.fromEntries(k.items.filter((x) => x.checks).map((x) => [x.step, x.right]));
    assert.deepEqual(byKey, { 'cat:phishing': 4, 'cat:safe-recognition': 5 });
});

test('a replayed scenario counts once: its first answer', () => {
    const s = stu('a', [rts('school-rewards-phishing', 'phishing', false), rts('school-rewards-phishing', 'phishing', true), rts('school-rewards-phishing', 'phishing', true)]);
    assert.equal(firstRounds(s, 'read-the-signal').length, 1);
    const k = skillOf(skillSplits(MODULE_DATA, { 'read-the-signal': ITEMS('read-the-signal') }, [s]), 'dc.safety.spot-scam');
    assert.equal(k.checks, 1);
    assert.equal(k.right, 0, 'the first try was wrong; a later right answer adds nothing');
    // Two different scenarios of one category are two checks.
    const two = stu('b', [rts('school-rewards-phishing', 'phishing', true), rts('it-support-phishing', 'phishing', true)]);
    assert.equal(skillOf(skillSplits(MODULE_DATA, { 'read-the-signal': ITEMS('read-the-signal') }, [two]), 'dc.safety.spot-scam').checks, 2);
});

test('a scenario tagged on its own wins over its category; an untagged scenario never counts', () => {
    const items = ITEMS('read-the-signal');
    // Read the Signal's `social` is tagged by scenario (C&LS, 2026-12-19), never as a category.
    assert.equal(items['cat:social'], undefined);
    const want = {
        'jordan-group-chat-screenshot': 'sel.social.upstander', 'dominic-old-screenshots': 'sel.social.upstander',
        'jasmine-rumor-forward': 'sel.social.upstander', 'anonymous-ngl-bullying': 'dc.safety.report-block',
        'sofia-license-home-address': 'dc.safety.data-grab', 'aiden-ai-essay-tool': 'dc.ai.follow-class-rule',
    };
    for (const [id, skill] of Object.entries(want)) assert.deepEqual(items[`scn:${id}`].skills, [skill], id);
    assert.equal(roundKeyFor(items, { id: 'class-groupchat-lab-answers', cat: 'social' }), null, 'asking for lab answers stays untagged');
    assert.equal(roundKeyFor(items, { id: 'maya-netflix-login', cat: 'privacy' }), null, 'sharing a login fits no skill');
    assert.equal(roundKeyFor(items, { id: 'tiktok-contacts-permission', cat: 'privacy' }), 'scn:tiktok-contacts-permission');
    const s = stu('a', [rts('aiden-ai-essay-tool', 'social', true), rts('class-groupchat-lab-answers', 'social', true)]);
    const res = skillSplits(MODULE_DATA, { 'read-the-signal': items }, [s]);
    assert.equal(skillOf(res, 'dc.ai.follow-class-rule').checks, 1);
    assert.equal(res.skills.reduce((n, k) => n + k.checks, 0), 1, 'the lab-answers round counted nowhere');
});

test('a bank category is matched lowercased with dashes (Money Moves writes "Financial Conversations")', () => {
    assert.equal(roundCategory('Income vs. Expenses'), 'income-vs-expenses');
    assert.equal(roundCategory('Financial Conversations'), 'financial-conversations');
    const s = stu('a', [ev('choice', 'money-moves', { scenarioIndex: 0, scenarioId: 'you-your-bank-charges-you-a', correct: true, category: 'Financial Conversations' })]);
    assert.equal(skillOf(skillSplits(MODULE_DATA, { 'money-moves': ITEMS('money-moves') }, [s]), 'fin.money.ask').right, 1);
});

test('a video check stop feeds its skill; an opinion stop never does', () => {
    const vid = (stop, correct) => ev('video_stop_answer', 'wybdt-ep2', { stop, choices: ['quiz'], ...(correct === undefined ? {} : { correct }) });
    const students = five.map((u, i) => stu(u, [vid('s1'), vid('s3', i !== 0), vid('s4'), vid('s3', true)]));
    const res = skillSplits(MODULE_DATA, { 'wybdt-ep2': ITEMS('wybdt-ep2') }, students);
    const k = skillOf(res, 'sel.self.quiz-yourself');
    assert.equal(k.checks, 5, 'one check per student: s3 once (a rewatch answer adds nothing), the opinion stops none');
    assert.equal(k.right, 4);
    assert.equal(res.skills.length, 1);
    // Even a key on an opinion stop could not count: it sends no `correct`.
    assert.equal(firstRounds(stu('z', [vid('s1')]), 'wybdt-ep2').length, 0);
    // Only check stops are tagged.
    for (const id of ['wybdt-ep1', 'wybdt-ep2']) {
        const w = json(`../public${ROW[id].url}watch.json`);
        const checks = new Set(w.stops.filter((x) => x.kind === 'check').map((x) => `stop:${x.id}`));
        for (const key of Object.keys(ITEMS(id))) assert.ok(checks.has(key), `${id} ${key} is a check stop`);
    }
    assert.deepEqual(ITEMS('wybdt-ep1')['stop:s3'].skills, ['sel.self.first-ten-minutes']);
});

test('Take the Bait\'s Real or Bait answers and ¿Ser o estar? rounds feed their skills; Present mode never counts', () => {
    const ttb = stu('a', [ev('real_or_bait', 'take-the-bait', { level: 1, itemId: 'L1-q1', correct: true }), ev('real_or_bait', 'take-the-bait', { level: 1, itemId: 'L1-q1', correct: false })]);
    assert.equal(skillOf(skillSplits(MODULE_DATA, { 'take-the-bait': ITEMS('take-the-bait') }, [ttb]), 'dc.safety.spot-scam').right, 1);
    const soe = stu('b', [
        ev('soe_round', 'ser-o-estar', { round: 1, item: 'p1a', pick: 'es', match: 1, classMode: false }),
        ev('soe_round', 'ser-o-estar', { round: 2, item: 'p1b', pick: 'es', match: 0, classMode: false }),
        ev('soe_round', 'ser-o-estar', { round: 3, item: 's1', pick: 'es', match: 1, classMode: true }),
    ]);
    const k = skillOf(skillSplits(MODULE_DATA, { 'ser-o-estar': ITEMS('ser-o-estar') }, [soe]), 'es.grammar.ser-estar');
    assert.equal(k.checks, 2);
    assert.equal(k.right, 1);
    const items = json('../public/espanol/ser-o-estar/items.json');
    assert.equal(Object.keys(ITEMS('ser-o-estar')).length, items.length, 'every ¿Ser o estar? item is tagged');
});

test('"Reach out" (sel.self.reach-out): Before You Send\'s 8 vulnerability rounds, class totals only, no badge', () => {
    const RO = 'sel.self.reach-out';
    assert.equal(CAT[RO].classTotalsOnly, true);
    assert.equal(CAT[RO].studentName, 'Reach out');
    assert.deepEqual(CAT[RO].standards, ['CASEL Self-Awareness', 'CASEL Relationship Skills']);
    assert.deepEqual(ITEMS('before-you-send')['cat:vulnerability'].skills, [RO]);
    const students = five.map((u) => stu(u, [ev('choice', 'before-you-send', { scenarioIndex: 0, scenarioId: 'nadia-crush-confession', choice: 'send', bestChoice: 'send', correct: true, category: 'vulnerability' })]));
    const k = skillOf(skillSplits(MODULE_DATA, { 'before-you-send': ITEMS('before-you-send') }, students), RO);
    assert.equal(k.checks, 5);
    assert.equal(skillTotalsOnly(k, CAT), true, 'never shown student by student');
    assert.equal(badgeable(RO, CAT), false);
});

test('Pattern Lab is never tagged; every game row but it and every video carries round items', () => {
    assert.equal(ROW['pattern-lab'].items, undefined);
    for (const id of ['read-the-signal', 'before-you-send', 'the-rumor-mill', 'money-moves', 'take-the-bait', 'ser-o-estar', 'wybdt-ep1', 'wybdt-ep2']) {
        assert.ok(isRoundItems(ITEMS(id)), `${id} is keyed by round or stop`);
    }
});

test('skillItemsFor: the Skills card reads assigned labs, Challenges, games and videos; never Estampas niveles', () => {
    const assigned = ['privacy-security', 'read-the-signal', 'wybdt-ep1', 'estampas-heredia-n1', 'pattern-lab'];
    const got = skillItemsFor(REG, assigned, MODULE_DATA);
    assert.deepEqual(Object.keys(got).sort(), ['privacy-security', 'read-the-signal', 'wybdt-ep1']);
    assert.deepEqual(Object.keys(skillItemsFor(REG, ['the-rumor-mill'], MODULE_DATA)), ['the-rumor-mill']);
    assert.deepEqual(skillItemsFor(REG, [], MODULE_DATA), {});
});

test('reteachFirst points at the game round where most missed it', () => {
    const students = five.map((u) => stu(u, [
        ev('choice', 'the-rumor-mill', { scenarioIndex: 0, scenarioId: 'school-library-the-library-will-be-closed', choice: 'stop', correct: false, category: 'accuracy' }),
    ]));
    const res = skillSplits(MODULE_DATA, { 'the-rumor-mill': ITEMS('the-rumor-mill') }, students);
    const r = reteachFirst(res, CAT);
    assert.equal(r.skill.id, 'dc.info.check-accuracy');
    assert.deepEqual([r.where.module, r.where.step], ['the-rumor-mill', 'cat:accuracy']);
    assert.ok(students.length >= SKILL_MIN_STUDENTS);
});

test('badges are unchanged: no game or video item counts toward a badge yet', () => {
    const keys = [...itemSkills(REG).keys()];
    for (const id of ['read-the-signal', 'ser-o-estar', 'wybdt-ep1']) assert.ok(!keys.some((k) => k.startsWith(`${id}|`)), id);
    assert.ok(keys.some((k) => k.startsWith('privacy-security|')));
});
