/* AA-145 (SK5, 2026-12-20): the five Español historias as skill evidence.
   Run: node --test tests/skills-historias.test.mjs

   The registry's real `items` and the real skill catalog. A historia's Puerta counts by its
   `choice` event (category 'gate', puerta:<n>), an El amanecer pause question by its part and
   question (part:<chapter>.<question>), and El Mundial's Embarque and Aduana by the student's own
   saved checks (emb:<slot>, adu:<slot>): the two phases are separate items of the same skill. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    skillSplits, firstRounds, storyCheckRounds, skillItemsFor, questionSlug, reteachFirst, nextForSkill,
} from '../public/mission-control/derive.js';
import { MODULE_DATA } from '../public/mission-control/module-data.js';
import { itemSkills, modulesBySkill } from '../public/js/skill-badges-core.js';

const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const REG = json('../public/data/modules-registry.json').modules;
const CAT = json('../public/data/skills.json').skills;
const ROW = Object.fromEntries(REG.map((m) => [m.id, m]));
const HISTORIAS = ['el-viaje', 'el-mundial', 'la-selva', 'la-habana', 'el-amanecer'];

let clock = 1000;
const ev = (event, module, meta) => ({ event, module, meta, ts: (clock += 1000) });
const gate = (module, n, score, extra = {}) => ev('choice', module, { scenarioIndex: n, choiceIndex: 0, score, category: 'gate', ...extra });
const fork = (module) => ev('choice', module, { scenarioIndex: 'f1', choiceIndex: 1, category: 'fork' });
const pause = (part, question, correct) => ev('historia_pause_answer', 'el-amanecer', { part, itemType: 'choose', question, pick: 'x', correct });
// A student as Mission Control holds them: events, and raw.progress (module_progress docs).
const stu = (uid, events, checks) => ({ uid, name: uid, modules: {}, events, raw: { progress: checks ? { 'el-mundial': { checks } } : {} } });
const skillOf = (res, id) => res.skills.find((k) => k.id === id);
const five = ['a', 'b', 'c', 'd', 'e'];
const MC = 'es.verb.past.meaning-change';
const BE = 'es.grammar.past.background-event';

test('every historia is tagged, every key names catalog skills, and Estampas are untouched', () => {
    for (const id of HISTORIAS) {
        const items = ROW[id].items;
        assert.ok(items && Object.keys(items).length, `${id} has items`);
        for (const [k, it] of Object.entries(items)) {
            assert.match(k, /^(puerta|part|emb|adu):/, `${id} ${k}`);
            for (const s of it.skills) assert.ok(CAT[s] && s.startsWith('es.'), `${id} ${k}: ${s} is an es.* catalog skill`);
        }
    }
    // Every scored Puerta in a story's report.json is tagged.
    for (const id of ['el-viaje', 'el-mundial', 'la-selva', 'la-habana']) {
        const rep = json(`../public/espanol/${id}/report.json`);
        for (const p of [...rep.puertas, ...((rep.older || {}).puertas || [])]) assert.ok(ROW[id].items[`puerta:${p.n}`], `${id} Puerta ${p.n}`);
    }
    // El Mundial: each Embarque slot and its Aduana twin name the same skills (growth per skill).
    const m = ROW['el-mundial'].items;
    for (const n of [1, 2, 3, 4, 5]) assert.deepEqual(m[`emb:s${n}`].skills, m[`adu:s${n}`].skills, `slot ${n}`);
    // Each new skill carries ACTFL Communication codes only (AA-159, C&LS standards pass: checked
    // against ACTFL's own World-Readiness Standards, not limited to the coverage map).
    const map = readFileSync(new URL('../docs/goodblocks/espanol-coverage-map.md', import.meta.url), 'utf8');
    const NEW = ['es.culture.ar.vos', 'es.register.tu-usted', 'es.verb.conditional', 'es.grammar.tener-que', 'es.grammar.hay', 'es.time.day-parts', BE, MC, 'es.verb.subjunctive.unknown'];
    for (const s of NEW) {
        const row = map.split('\n').find((l) => l.startsWith(`| \`${s}\` |`));
        assert.ok(row, `${s} has a row in the coverage map`);
        assert.ok(CAT[s].standards.length >= 1, s);
        for (const c of CAT[s].standards) assert.match(c, /^ACTFL (Interpretive|Interpersonal) Communication$/, `${s}: ${c}`);
    }
});

test('El Mundial\'s first version: an answer set shows its skills on the Skills card, Embarque and Aduana counted separately', () => {
    // Five students. At Embarque, slot 4 (conocía vs. conocí) is right for 1 of 5; at the Aduana, 4 of 5.
    const students = five.map((u, i) => stu(u,
        [gate('el-mundial', 1, 1), gate('el-mundial', 2, i < 3 ? 1 : 0), gate('el-mundial', 4, 1), fork('el-mundial')],
        { form: i % 2 ? 'B' : 'A', emb: [1, 1, 0, i === 0 ? 1 : 0, 0], adu: [1, 1, 1, i < 4 ? 1 : 0, 1], embDone: true, aduDone: true }));
    const items = skillItemsFor(REG, ['el-mundial'], MODULE_DATA);
    assert.deepEqual(Object.keys(items), ['el-mundial'], 'El Mundial is on the Skills card once assigned');
    const res = skillSplits(MODULE_DATA, items, students);

    const k = skillOf(res, MC);
    assert.ok(k, 'Verbs that change meaning is on the card');
    assert.equal(k.students, 5);
    assert.equal(k.enough, true);
    const at = Object.fromEntries(k.items.map((x) => [x.step, x]));
    // Embarque and Aduana are separate items: the before and the after, per skill.
    assert.equal(at['emb:s4'].right, 1); assert.equal(at['emb:s4'].checks, 5);
    assert.equal(at['adu:s4'].right, 4); assert.equal(at['adu:s4'].checks, 5);
    assert.equal(at['puerta:2'].right, 3);
    assert.equal(at['puerta:4'].right, 5);
    // Puertas 2 and 4, slots 1, 2 and 4 in both phases: 8 checks a student.
    assert.equal(k.checks, 40);

    // Puerta 1 is vos; slots 3 and 5 are scene or event: none right at Embarque, all at the Aduana.
    assert.equal(skillOf(res, 'es.culture.ar.vos').right, 5);
    const be = Object.fromEntries(skillOf(res, BE).items.map((x) => [x.step, x.right]));
    assert.equal(be['emb:s3'], 0);
    assert.equal(be['adu:s3'], 5);
    // Scene or event is at 50% (10 of 20), so it is what to reteach first; every El Mundial item for it is retired, so none is named (AA-287).
    const re = reteachFirst(res, CAT);
    assert.ok(re);
    assert.equal(re.skill.id, BE);
    assert.ok(!re.where || !(ROW[re.where.module].items[re.where.step] || {}).retired, `sent to a retired item: ${JSON.stringify(re.where)}`);
});

test('an unfinished Aduana does not count; Embarque does', () => {
    const s = stu('a', [], { form: 'A', emb: [1, 1, 1, 1, 1], adu: [0, 0], embDone: true, aduDone: false });
    const keys = storyCheckRounds(s, 'el-mundial').map((r) => r.key);
    assert.deepEqual(keys, ['emb:s1', 'emb:s2', 'emb:s3', 'emb:s4', 'emb:s5']);
    assert.deepEqual(storyCheckRounds(stu('b', []), 'el-mundial'), []);
});

test('a Puerta counts once, its first answer; forks never count', () => {
    const s = stu('a', [gate('la-habana', 1, 0), gate('la-habana', 1, 1), fork('la-habana')]);
    const r = firstRounds(s, 'la-habana');
    assert.deepEqual(r.map((x) => [x.key, x.correct]), [['puerta:1', false]]);
    const k = skillOf(skillSplits(MODULE_DATA, { 'la-habana': ROW['la-habana'].items }, [s]), 'es.grammar.ser-estar');
    assert.equal(k.checks, 1);
    assert.equal(k.right, 0);
});

test('La Habana V2: every id keeps its meaning; a retired Puerta still counts for who answered it, and is never offered again (AA-267)', () => {
    const items = ROW['la-habana'].items;
    assert.deepEqual(Object.keys(items).sort(), ['puerta:1', 'puerta:2', 'puerta:3', 'puerta:4', 'puerta:5', 'puerta:6']);
    assert.deepEqual(Object.keys(items).filter((k) => items[k].retired).sort(), ['puerta:1', 'puerta:2']);
    for (const it of Object.values(items)) assert.deepEqual(it.skills, ['es.grammar.ser-estar']);
    const v2 = (n, score) => ({ ...gate('la-habana', n, score), meta: { ...gate('la-habana', n, score).meta, v: 2 } });
    const old = stu('a', [gate('la-habana', 1, 1), gate('la-habana', 2, 0)]), now = stu('b', [v2(5, 1), v2(6, 1), v2(3, 0), v2(4, 1)]);
    const k = skillOf(skillSplits(MODULE_DATA, { 'la-habana': items }, [old, now]), 'es.grammar.ser-estar');
    assert.deepEqual([k.right, k.checks], [4, 6]);
});

test('El Mundial V2: four stops, one skill; the first version\'s items are retired but still count, and its checks are never read from the new story (AA-287)', () => {
    const items = ROW['el-mundial'].items, live = Object.keys(items).filter((k) => !items[k].retired);
    assert.deepEqual(live.sort(), ['puerta:6', 'puerta:7', 'puerta:8', 'puerta:9']);
    for (const k of live) assert.deepEqual(items[k].skills, [MC]);
    const v2 = { v: 2, form: 'A', emb: [1, 1, 0, 1], adu: [1, 1, 1, 1], embDone: true, aduDone: true };
    assert.deepEqual(storyCheckRounds(stu('a', [], v2), 'el-mundial'), [], 'the new four questions are not the old five slots');
    const half = stu('b', [], v2); half.raw.progress['el-mundial'].v1 = { checks: { form: 'A', emb: [1, 0, 1, 1, 0], adu: [], embDone: true, aduDone: false } };
    assert.deepEqual(storyCheckRounds(half, 'el-mundial').map((r) => r.key), ['emb:s1', 'emb:s2', 'emb:s3', 'emb:s4', 'emb:s5'], 'a first version kept under v1 still counts');
    const k = skillOf(skillSplits(MODULE_DATA, { 'el-mundial': items }, [stu('c', [gate('el-mundial', 2, 1), gate('el-mundial', 6, 0, { v: 2 })])]), MC);
    assert.deepEqual([k.right, k.checks], [1, 2]);
});

test('El Viaje V2: four stops, one skill; what left the story keeps its history but is never offered again (AA-288)', () => {
    const items = ROW['el-viaje'].items, live = Object.keys(items).filter((k) => !items[k].retired);
    assert.deepEqual(live.sort(), ['puerta:6', 'puerta:7', 'puerta:8', 'puerta:9']);
    for (const k of live) assert.deepEqual(items[k].skills, [BE]);
    for (const id of ['es.register.tu-usted', 'es.verb.conditional', 'es.verb.subjunctive.unknown']) {
        // Español, Level 1 teaches tú and usted (AA-268), so that one has somewhere to go again. Never back to El Viaje.
        const next = nextForSkill(id, { registry: REG, skills: CAT });
        assert.equal(next && next.module, id === 'es.register.tu-usted' ? 'espanol-n1-u1' : null, `${id}: where to send someone`);
        const at = CAT[id].reteach.step, k = skillOf(skillSplits(MODULE_DATA, { 'el-viaje': items }, five.map((u) => stu(u, [gate('el-viaje', Number(at.split(':')[1]), 1)]))), id);
        assert.deepEqual([k.right, k.checks], [5, 5], `${id}: old answers still count`);
    }
    const n = nextForSkill(BE, { registry: REG, skills: CAT });
    assert.deepEqual([n.module, n.key], ['el-viaje', 'puerta:6']);
});

test('El amanecer: each pause question counts by chapter and question, its first try', () => {
    assert.equal(questionSlug('¿Qué tenemos que hacer con la basura?'), 'que-tenemos-que-hacer-con-la-basura');
    const s = stu('a', [
        pause('c4', 'Toca la roca grande.', false), pause('c4', 'Toca la roca grande.', true),
        pause('c4', 'Toca la roca gris.', true),
        pause('c7', 'No hay luz. ¿Qué tenemos que usar?', true),
    ]);
    const res = skillSplits(MODULE_DATA, { 'el-amanecer': ROW['el-amanecer'].items }, [s]);
    assert.deepEqual([skillOf(res, 'es.adj.size').right, skillOf(res, 'es.adj.size').checks], [0, 1], 'the first try at the big rock was wrong');
    assert.equal(skillOf(res, 'es.adj.color').right, 1);
    assert.equal(skillOf(res, 'es.grammar.hay').right, 1);
    assert.equal(skillOf(res, 'es.grammar.tener-que').right, 1);
});

test('Estampas niveles stay off the card; historias stay out of badges for now', () => {
    assert.deepEqual(Object.keys(skillItemsFor(REG, ['estampas-heredia-n1', 'la-selva'], MODULE_DATA)), ['la-selva']);
    const badgeItems = [...itemSkills(REG).keys()];
    for (const id of HISTORIAS) assert.ok(!badgeItems.some((k) => k.startsWith(`${id}|`)), `${id} is not counted for badges`);
    assert.ok(badgeItems.some((k) => k.startsWith('estampas-heredia-n1|')), 'Estampas still count for badges');
    assert.ok(!(modulesBySkill(REG).get('es.grammar.tener-que')), 'a historia-only skill has no badge module');
});
