// SKILL BADGES (AA-141, SB1): the rules (public/js/skill-badges-core.js), the shared "where to go
// next" (derive.js nextForSkill, also the teacher's What's next rule 2) and the pieces that must
// stay wired (the finish slots, the meta key, the own-events rule). No browser: the walk is
// tests/skill-badges-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    badgeStates, firstTriesFromAttempts, firstTriesFromEvents, firstTriesFromRecord, finishNews, mySkillsList, modulesBySkill,
    areaOf, badgeable, AREAS, NO_BADGE, NEED, NOT_YET_MAX,
} from '../public/js/skill-badges-core.js';
import { nextForSkill, skillProveItems } from '../public/mission-control/derive.js';
import { MODULE_DATA } from '../public/mission-control/module-data.js';
import { META } from '../public/js/event-meta.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const registry = JSON.parse(read('public/data/modules-registry.json')).modules;
const catalog = JSON.parse(read('public/data/skills.json')).skills;
const rowOf = (id) => registry.find((m) => m.id === id);

// A skill fed by Privacy & Security AND the Digital Decisions Challenge (a growth pair).
const PS = MODULE_DATA['privacy-security'];
const DDC = MODULE_DATA.ddc;
const SKILL = 'dc.safety.spot-scam';
const psStep = Number(Object.entries(rowOf('privacy-security').items).find(([, it]) => it.skills.includes(SKILL))[0]);
const psSteps = Object.entries(rowOf('privacy-security').items).filter(([, it]) => it.skills.includes(SKILL)).map(([k]) => Number(k));
const ddcStep = Number(Object.entries(rowOf('ddc').items).find(([, it]) => it.skills.includes(SKILL))[0]);
const T = Date.UTC(2026, 11, 18, 15);
const att = (meta, step, score, o = {}) => ({ gameName: meta.gameNames[0], scoreId: o.play || 'p1', scenarioIndex: step + meta.indexBase, score,
    ...(meta.labVersion ? { labVersion: meta.labVersion } : {}), timestamp: o.t || T, ...(o.replay ? { replay: true } : {}), ...(o.mode ? { mode: o.mode } : {}) });
const states = (attempts, events = []) => {
    const ft = [...firstTriesFromAttempts(PS, attempts.filter((a) => PS.gameNames.includes(a.gameName))),
        ...firstTriesFromAttempts(DDC, attempts.filter((a) => DDC.gameNames.includes(a.gameName))), ...firstTriesFromEvents(events)];
    return badgeStates({ firstTries: ft, registry, catalog });
};
const of = (list, id = SKILL) => list.find((b) => b.id === id);

test('the skill used here is a real growth pair (a lab and its Challenge)', () => {
    assert.ok(catalog[SKILL]);
    assert.ok(Number.isInteger(psStep) && Number.isInteger(ddcStep));
});

test('one right answer: On its way, 1 of 2', () => {
    const b = of(states([att(PS, psStep, 3)]));
    assert.equal(b.state, 'on-its-way');
    assert.equal(b.have, 1);
    assert.equal(b.shownIn[0].module, 'privacy-security');
});

test('two right answers in the same module: still On its way', () => {
    const list = psSteps.length > 1 ? psSteps : [psStep, psStep];
    const b = of(states(list.map((s, i) => att(PS, s, 3, { t: T + i * 1000 }))));
    assert.equal(b.state, 'on-its-way');
    assert.equal(b.have, 1, 'one module is one moment, however many items in it');
});

test('a lab and its Challenge, both first try right: Earned, when the second one came', () => {
    const b = of(states([att(PS, psStep, 3, { t: T }), att(DDC, ddcStep, 3, { t: T + 86400000 })]));
    assert.equal(b.state, 'earned');
    assert.equal(b.earnedAt, T + 86400000);
    assert.deepEqual(b.shownIn.map((s) => s.module), ['privacy-security', 'ddc']);
});

test('a retry never counts: a later play, a restart (replay) or a second try after a miss', () => {
    // First try wrong in the lab; the restart got it right: not shown in the lab.
    let b = of(states([att(PS, psStep, 0, { t: T }), att(PS, psStep, 3, { t: T + 5000, replay: true }), att(DDC, ddcStep, 3, { t: T + 9000 })]));
    assert.equal(b.state, 'on-its-way', 'only the Challenge counts');
    assert.deepEqual(b.shownIn.map((s) => s.module), ['ddc']);
    // The Challenge played twice: the second play's right answer is not a first try.
    b = of(states([att(DDC, ddcStep, 1, { play: 'a', t: T }), att(DDC, ddcStep, 3, { play: 'b', t: T + 86400000 }), att(PS, psStep, 3, { t: T + 2 * 86400000 })]));
    assert.equal(b.state, 'on-its-way');
    assert.deepEqual(b.shownIn.map((s) => s.module), ['privacy-security']);
});

test('Present mode answers are the class\'s, not the student\'s; an older lab version never counts', () => {
    assert.equal(of(states([att(PS, psStep, 3, { mode: 'class' })])).state, 'not-yet');
    if (PS.labVersion) {
        const old = { ...att(PS, psStep, 3), labVersion: PS.labVersion - 1 || undefined };
        if (PS.labVersion > 1) assert.equal(of(states([old])).state, 'not-yet');
    }
});

test('a Case that grades several items is right only when all of them are', () => {
    const multi = { ...att(PS, psStep, 3) };
    const b = of(states([multi, { ...att(PS, psStep, 1), timestamp: T + 1 }]));
    assert.equal(b.state, 'not-yet', 'one of the first pass missed: not shown');
});

test('never lost: a later wrong answer changes nothing once earned', () => {
    const b = of(states([att(PS, psStep, 3, { t: T }), att(DDC, ddcStep, 3, { t: T + 1000 }), att(DDC, ddcStep, 0, { play: 'later', t: T + 9e9 })]));
    assert.equal(b.state, 'earned');
});

test('the hard-feelings skills never show, whatever the answers', () => {
    assert.ok(NO_BADGE.has('sel.self.trusted-adult') && NO_BADGE.has('sel.self.reach-out'));
    assert.equal(badgeable('sel.self.trusted-adult', catalog), false);
    // Every item feeding trusted-adult, answered right in every module that has one.
    const all = [];
    for (const m of registry.filter((r) => r.items)) {
        const meta = MODULE_DATA[m.id]; if (!meta) continue;
        for (const [k, it] of Object.entries(m.items)) if (it.skills.includes('sel.self.trusted-adult')) all.push(...firstTriesFromAttempts(meta, [att(meta, Number(k), 3, { play: m.id })]));
    }
    assert.ok(all.length >= 2, 'the test answers it in at least two modules');
    const list = badgeStates({ firstTries: all, registry, catalog });
    assert.equal(list.some((b) => NO_BADGE.has(b.id)), false);
    assert.equal(mySkillsList(list, new Set(registry.map((r) => r.id)), modulesBySkill(registry)).some((b) => NO_BADGE.has(b.id)), false);
});

test('Estampas: the first-try answer from the student\'s own choice events', () => {
    const n1 = rowOf('estampas-heredia-n1'), n2 = rowOf('estampas-heredia-n2');
    const shared = Object.values(n1.items).flatMap((i) => i.skills).find((k) => Object.values(n2.items).some((i) => i.skills.includes(k)) && badgeable(k, catalog));
    assert.ok(shared, 'niveles 1 and 2 share a skill');
    const item = (row) => Object.entries(row.items).find(([, i]) => i.skills.includes(shared))[0];
    const ev = (row, firstTry, correct, t) => ({ event: 'choice', module: row.id, meta: { itemId: item(row), firstTry, correct }, clientTs: t });
    let b = of(badgeStates({ firstTries: firstTriesFromEvents([ev(n1, true, true, T), ev(n2, false, true, T + 9)]), registry, catalog }), shared);
    assert.equal(b.state, 'on-its-way', 'a second try in nivel 2 is not a first try');
    b = of(badgeStates({ firstTries: firstTriesFromEvents([ev(n1, true, true, T), ev(n2, true, true, T + 9)]), registry, catalog }), shared);
    assert.equal(b.state, 'earned');
});

test('every badgeable skill has an area; text uses the shade; no area is green', () => {
    for (const id of Object.keys(catalog)) if (!NO_BADGE.has(id)) assert.ok(areaOf(id), `${id} has an area`);
    assert.equal(AREAS.length, 8);
    for (const a of AREAS) assert.doesNotMatch(a.color, /^#[0-9A-F]{2}[89A-F][0-9A-F][0-5][0-9A-F]$/i, `${a.name} is not green`);
    // 4.5:1 on white for every shade.
    const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    for (const a of AREAS) assert.ok(1.05 / (lum(a.shade) + 0.05) >= 4.5, `${a.name} shade ${a.shade} passes 4.5:1 on white`);
});

test('order: earned newest first, then on its way, then not yet; My skills shows at most 4 Not yet, only near ones', () => {
    const list = states([att(PS, psStep, 3, { t: T }), att(DDC, ddcStep, 3, { t: T + 1000 })]);
    const ranks = list.map((b) => b.state);
    assert.deepEqual([...ranks].sort((a, b) => ['earned', 'on-its-way', 'not-yet'].indexOf(a) - ['earned', 'on-its-way', 'not-yet'].indexOf(b)), ranks);
    const near = new Set(['privacy-security']);
    const shown = mySkillsList(list, near, modulesBySkill(registry));
    const notYet = shown.filter((b) => b.state === 'not-yet');
    assert.ok(notYet.length <= NOT_YET_MAX);
    const bySkill = modulesBySkill(registry);
    for (const b of notYet) assert.ok(bySkill.get(b.id).includes('privacy-security'), `${b.id} is from a module near the student`);
});

test('the finish: new when the earning moment is in this module, from this visit', () => {
    const list = states([att(PS, psStep, 3, { t: T }), att(DDC, ddcStep, 3, { t: T + 1000 })]);
    assert.ok(finishNews(list, 'ddc', T + 500).earned.some((b) => b.id === SKILL));
    assert.equal(finishNews(list, 'ddc', T + 5000).earned.some((b) => b.id === SKILL), false, 'from an earlier visit');
    assert.equal(finishNews(list, 'privacy-security', 0).earned.some((b) => b.id === SKILL), false, 'the lab was the first moment, not the earning one');
    const one = states([att(PS, psStep, 3, { t: T })]);
    assert.ok(finishNews(one, 'privacy-security', T - 1).onItsWay.some((b) => b.id === SKILL));
});

test('where to go next: the teacher\'s assignment first, then the reteach, never a module it was shown in or an answered item', () => {
    const skills = catalog;
    const re = skills[SKILL].reteach;
    assert.equal(nextForSkill(SKILL, { registry, skills }).module, re.module, 'the reteach lesson by default');
    assert.equal(nextForSkill(SKILL, { registry, skills, assigned: ['ddc'] }).module, 'ddc', 'a teacher assignment comes first');
    const skip = nextForSkill(SKILL, { registry, skills, skipModules: new Set([re.module]) });
    assert.notEqual(skip.module, re.module, 'a module it was already shown in cannot count again');
    const answered = new Set(skillProveItems(registry, SKILL).map((c) => `${c.module}|${c.key}`));
    assert.equal(nextForSkill(SKILL, { registry, skills, answered }), null, 'nothing left to answer');
    // Never a Practices-only lab.
    for (const id of Object.keys(catalog)) {
        for (const c of skillProveItems(registry, id)) assert.ok(!c.row.skillRole, `${id}: ${c.module} is Practices-only`);
    }
    // A Challenge of a pack the student started comes before another pack's lab.
    const started = nextForSkill(SKILL, { registry, skills, skipModules: new Set([re.module]), startedPacks: ['digital-decisions'] });
    assert.equal(started.row.pack, 'digital-decisions');
});

test('wiring: the finish slots, the meta key, the rule, and the events in the dictionary', () => {
    assert.ok(META.keys.includes('skill'));
    const rules = read('firestore.rules');
    assert.match(rules, /\|sim\|skill\|skill_level\|slideImage\|/);
    assert.match(rules, /11c\. NEW \(AA-141[\s\S]{0,900}allow read: if request\.auth != null\s+&& resource\.data\.get\('uid', NONE\(\)\) == request\.auth\.uid\s+&& resource\.data\.get\('event', NONE\(\)\) == 'choice'\s+&& resource\.data\.get\('stream', NONE\(\)\) == 'espanol';/);
    assert.match(read('public/jsh/shared/lab-end.js'), /data-skill-finish/);
    for (const f of ['digital-decisions', 'ai-decisions', 'real-world-ready', 'room-to-think']) assert.match(read(`public/educational-games/${f}/index.html`), /data-skill-finish/, f);
    assert.match(read('public/js/estampas-player.js'), /data-skill-finish/);
    assert.match(read('public/js/telemetry.js'), /import\('\/js\/skill-finish\.js'\)/);
    const dict = read('docs/data-dictionary.md');
    for (const e of ['badge_earned', 'badge_next_click', 'myskills_open']) assert.match(dict, new RegExp(e));
    // The words: never "mastered", never a score.
    for (const f of ['public/js/skill-finish.js', 'public/dashboard/mybadges.js', 'public/js/skill-badge.js']) assert.doesNotMatch(read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''), /\bmaster(ed|y)\b/i, f);
    assert.equal(NEED, 2);
});

// AA-154 (BD1): My badges is one page, two sections, and the guardrail holds in the code: skill
// badges are worked out from first tries only, never from a finish, a score or a milestone.
test('My badges: skill badges never read finishing; milestones never feed a skill level', () => {
    const strip = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const f of ['public/js/skill-badges-core.js', 'public/dashboard/mybadges.js']) {
        assert.doesNotMatch(strip(f), /\bcompleted\b|finalScore|badgeThreshold|\.badges\(\)|badgeList|milestone/i, `${f} reads only first tries`);
    }
    const sc = read('public/dashboard/showcase.js');
    assert.match(sc, /const VIEWS = \[[^\]]*'badges'/, 'the dashboard has a badges view');
    assert.doesNotMatch(sc, /const VIEWS = \[[^\]]*'skills'/, 'no separate My skills view');
    assert.match(sc, /if \(h === 'skills'\) \{ history\.replaceState\(null, '', '#badges'\); return 'badges'; \}/, '#skills lands on My badges');
    assert.match(sc, /<h2 id="sc-skb-h" class="bd-h" tabindex="-1">Skill badges<\/h2>[\s\S]*<h2 id="sc-mil-h" class="bd-h" tabindex="-1">Milestone badges<\/h2>/, 'two sections, skill badges first');
    assert.match(read('public/js/skill-finish.js'), /href="\/dashboard\/#badges" data-sf-see>See my badges</);
    // Each milestone says how it is earned.
    const dash = read('public/dashboard/index.html');
    const body = dash.slice(dash.indexOf('function badgeList()'), dash.indexOf("// This device's progress"));
    assert.ok(body.length > 200, 'badgeList found');
    assert.doesNotMatch(body, /scenario_attempts|firstTr|skill/i, 'milestones read no answers and touch no skill');
    for (const n of ['Five Historias', 'Every Nivel', 'A Video to the End']) assert.match(body, new RegExp(n), `BD1 milestone ${n}`);
});


test('a Skills Lab (AA-166): first tries come from its own progress record, and feed its three skills', () => {
    const rec = { step: 6, state: JSON.stringify({ first: { 'l1-start': [1, 10], 'l1-plan': [0, 20], junk: 'x' } }) };
    assert.deepEqual(firstTriesFromRecord('start-it', rec), [
        { module: 'start-it', key: 'l1-start', right: true, ms: 10 }, { module: 'start-it', key: 'l1-plan', right: false, ms: 20 }]);
    for (const bad of [null, {}, { state: 'nope' }, { state: '{}' }]) assert.deepEqual(firstTriesFromRecord('start-it', bad), []);
    const reg = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules;
    const catalog = JSON.parse(readFileSync(new URL('../public/data/skills.json', import.meta.url), 'utf8')).skills;
    const st = badgeStates({ firstTries: firstTriesFromRecord('start-it', rec), registry: reg, catalog });
    assert.equal(st.find((b) => b.id === 'sel.self.first-step').state, 'on-its-way');
    assert.equal(st.find((b) => b.id === 'sel.self.order-and-time').state, 'not-yet');
});
