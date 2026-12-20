// TEACHER DEMAND (FS2, AA-135): the pure part of Insider's #/teachers/demand page
// (public/insider/teacher-demand.js) and the range it adds (range.js "This school year").
// The seed is the work item's: 6 classes, 4 with a class type, 3 with focus skills, 2 with gap
// texts, 1 test class. The same seed is walked in a browser by
// tests/insider-teacher-demand-walk.test.mjs (npm run test:teacher-demand).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// teacher-demand.js imports focus-core.js by its site path; give Node the file.
const src = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8');
const focusUrl = `data:text/javascript;base64,${Buffer.from(src('dashboard/focus-core.js')).toString('base64')}`;
const TD = await import(`data:text/javascript;base64,${Buffer.from(src('insider/teacher-demand.js').replace("'/dashboard/focus-core.js'", JSON.stringify(focusUrl))).toString('base64')}`);
const RG = await import('../public/insider/range.js');
const { skillSplits } = await import('../public/mission-control/derive.js');
const { MODULE_DATA } = await import('../public/mission-control/module-data.js');
export const registry = JSON.parse(src('data/modules-registry.json')).modules;
const catalog = JSON.parse(src('data/skills.json'));

const DAY = 864e5, NOW = Date.UTC(2026, 11, 20, 15);
const SCAM = 'dc.safety.spot-scam', PAUSE = 'sel.self.pause-reply';
/* THE SEED (also the walk's). Classes made 5 to 60 days ago, one 200 days ago.
     DEMA  Rivera  Advisory / SEL · 6–8   picked Spot a scam + Pause; assigned Privacy & Security   gap "How to email a teacher."
     DEMB  Okafor  ELA · 6–8, 9–12        picked Spot a scam; assigned ONLY Social Intelligence      gap "Test anxiety before state testing."
     DEMC  Okafor  Science (no grade)     picked Pause + topic ai-decisions; assigned Social Intelligence + Thinking with AI
     DEMD  Chen    (no subject) · 3–5     "Not sure yet"                       made 200 days ago
     DEME  Chen    nothing said, nothing picked
     DEMT  QA      a TEST teacher's class with everything filled in: appears nowhere */
export function seed(now = NOW) {
    const users = {
        t_rivera: { role: 'teacher', name: 'Ms. Rivera', teaching: { DEMA: { subject: 'Advisory / SEL', grades: ['6\u20138'], gap: 'How to email a teacher.' } } },
        t_okafor: { role: 'teacher', name: 'Mr. Okafor', teaching: { DEMB: { subject: 'ELA', grades: ['6\u20138', '9\u201312'], gap: ' Test anxiety before state testing. ' }, DEMC: { subject: 'Science', grades: [], gap: '' } } },
        t_chen: { role: 'teacher', name: 'Mx. Chen', teaching: { DEMD: { subject: '', grades: ['3\u20135'], gap: '' } } },
        t_qa: { role: 'teacher', name: 'QA Teacher', isTest: true, teaching: { DEMT: { subject: 'Math', grades: ['9\u201312'], gap: 'A test ask that must never show.' } } },
    };
    const cl = (code, teacherUid, daysAgo, focus, assignedModules = []) => ({ code, teacherUid, createdMs: now - daysAgo * DAY, focus, assignedModules, assignedGames: [], assignedSims: [] });
    const classes = [
        cl('DEMA', 't_rivera', 5, { skills: [SCAM, PAUSE], packs: [], notSure: false }, ['privacy-security']),
        cl('DEMB', 't_okafor', 10, { skills: [SCAM], packs: [], notSure: false }, ['social-intelligence']),
        cl('DEMC', 't_okafor', 20, { skills: [PAUSE], packs: ['ai-decisions'], notSure: false }, ['social-intelligence', 'thinking-with-ai']),
        cl('DEMD', 't_chen', 200, { skills: [], packs: [], notSure: true }),
        cl('DEME', 't_chen', 60, undefined),
        cl('DEMT', 't_qa', 3, { skills: [SCAM, PAUSE, 'dc.security.passwords'], packs: ['room-to-think'], notSure: false }, ['privacy-security']),
    ];
    return { users, classes };
}
const run = (over = {}) => { const s = seed(); return TD.demand({ ...s, registry, catalog, ...over }); };

test('the seed: 6 classes, 5 counted (the test class appears nowhere), 4 with a class type, 3 with focus skills, 2 gap texts', () => {
    const d = run();
    assert.deepEqual(d.codes, ['DEMA', 'DEMB', 'DEMC', 'DEMD', 'DEME']);
    const t = d.tiles;
    assert.deepEqual([t.classes, t.teachers], [5, 3], 'Classes made, by N teachers');
    assert.deepEqual([t.told, t.toldPct], [4, 80], 'Told us what the class is');
    assert.deepEqual([t.picked, t.pickedPct, t.notSure], [3, 60, 1], 'Picked focus skills; Not sure yet is counted separately');
    assert.equal(t.avgSkills.toFixed(1), '1.3', '(2 + 1 + 1) skills over the 3 classes that picked skills');
    assert.equal(d.skills.reduce((a, k) => a + k.classes, 0), 4);
    assert.deepEqual([t.asked, t.built], [2, 0]);
    assert.deepEqual(d.subjects, [{ label: 'Advisory / SEL', count: 1 }, { label: 'ELA', count: 1 }, { label: 'Science', count: 1 }]);
    assert.deepEqual(d.grades, [{ label: '6\u20138', count: 2 }, { label: '3\u20135', count: 1 }, { label: '9\u201312', count: 1 }], 'a class can have more than one');
    assert.deepEqual(d.topics, [{ label: 'Using AI well', count: 1 }]);
    assert.deepEqual(d.gaps.map((g) => [g.text, g.count, g.labels]), [
        ['How to email a teacher.', 1, ['Advisory / SEL \u00b7 6\u20138']],
        ['Test anxiety before state testing.', 1, ['ELA \u00b7 6\u20138, 9\u201312']],
    ]);
    const all = JSON.stringify(d);
    assert.ok(!/DEMT|t_qa|test ask|Math|room-to-think|Thinking it through/.test(all), 'nothing of the test class is anywhere in the figures');
    assert.ok(!d.skills.some((k) => k.id === 'dc.security.passwords'));
    // Show test data brings it back.
    assert.equal(run({ showTest: true }).tiles.classes, 6);
});

test('Said vs. did: Spot a scam + Privacy & Security counts as did; Spot a scam + only Social Intelligence does not', () => {
    const d = run();
    const scam = d.skills.find((k) => k.id === SCAM);
    assert.equal(scam.name, 'Spot a scam');
    assert.deepEqual(scam.taughtIn.map((m) => m.name), ['Privacy & Security']);
    assert.deepEqual([scam.classes, scam.did, scam.low], [2, 1, false], '1 of 2 assigned it: DEMA did, DEMB did not; exactly half is not under half');
    const pause = d.skills.find((k) => k.id === PAUSE);
    assert.deepEqual(pause.taughtIn.map((m) => m.name), ['Social Intelligence']);
    assert.deepEqual([pause.classes, pause.did, pause.low], [2, 1, false], 'DEMC assigned Social Intelligence; DEMA did not');
    assert.deepEqual(d.skills.map((k) => k.name), ['Pause before replying', 'Spot a scam'], 'most picked first, then by name');
    // Under half is the warn pill: DEMC drops Social Intelligence, so nobody who picked Pause assigned it.
    const w = seed(); w.classes[2].assignedModules = ['thinking-with-ai'];
    assert.deepEqual((({ did, low }) => [did, low])(TD.demand({ ...w, registry, catalog }).skills.find((k) => k.id === PAUSE)), [0, true]);
    // Assign the right Lab to DEMB and it counts.
    const s = seed(); s.classes[1].assignedModules.push('privacy-security');
    assert.equal(TD.demand({ ...s, registry, catalog }).skills.find((k) => k.id === SCAM).did, 2);
});

test('the range: classes made in it; a class with no date only in All time; This school year starts August 1', () => {
    assert.equal(RG.schoolYearStart('2026-12-20'), '2026-08-01');
    assert.equal(RG.schoolYearStart('2027-05-03'), '2026-08-01');
    assert.equal(RG.schoolYearStart('2026-08-01'), '2026-08-01');
    assert.equal(RG.schoolYearStart('2026-07-31'), '2025-08-01');
    assert.deepEqual(RG.parseChoice('year'), { kind: 'year' });
    const b = RG.bounds({ kind: 'year' }, '2026-12-20');
    assert.deepEqual([b.from, b.to, b.days, b.prevFrom, b.prevTo], ['2026-08-01', '2026-12-20', 142, '2025-08-01', '2025-12-20']);
    assert.equal(RG.bounds({ kind: 'year' }, '2028-02-29').prevTo, '2027-02-28');
    assert.deepEqual(RG.DEMAND_PRESETS.map((p) => p[1]), ['Last 30 days', 'This school year', 'All time']);
    assert.equal(RG.hashWithRange('#/teachers/demand', { kind: 'year' }), '#/teachers/demand?range=year');
    // Last 30 days: DEMA, DEMB, DEMC. This school year (from Aug 1): plus DEME. All time: plus DEMD.
    assert.deepEqual(run({ fromMs: NOW - 29 * DAY }).codes, ['DEMA', 'DEMB', 'DEMC']);
    assert.deepEqual(run({ fromMs: RG.dayMs('2026-08-01') }).codes, ['DEMA', 'DEMB', 'DEMC', 'DEME']);
    const s = seed(); s.classes[4].createdMs = 0;
    assert.ok(!TD.demand({ ...s, registry, catalog, fromMs: RG.dayMs('2026-08-01') }).codes.includes('DEME'));
    assert.ok(TD.demand({ ...s, registry, catalog }).codes.includes('DEME'));
});

test('Wanted, not built yet: exact match after trimming only; a built ask leaves the list; new words are a new ask', () => {
    const s = seed();
    s.users.t_chen.teaching.DEME = { subject: '', grades: [], gap: 'How to email a teacher.' };
    s.users.t_chen.teaching.DEMD.gap = 'how to email a teacher.';   // different capital: its own row
    let d = TD.demand({ ...s, registry, catalog });
    const g = d.gaps.find((x) => x.text === 'How to email a teacher.');
    assert.deepEqual([g.count, g.teachers, g.labels], [2, ['t_rivera', 't_chen'], ['Advisory / SEL \u00b7 6\u20138', 'Class type not given']]);
    assert.equal(d.gaps[0], g, 'most asked first');
    assert.equal(d.gaps.length, 3, 'no fuzzy matching: the lower-case line is separate');
    // Mark built: one request per teacher who asked, nothing typed.
    assert.deepEqual(TD.builtRequests(g, 'social-intelligence'), [
        { to: { kind: 'teacher', uid: 't_rivera' }, template: { kind: 'gap_built', codes: ['DEMA'], moduleId: 'social-intelligence' } },
        { to: { kind: 'teacher', uid: 't_chen' }, template: { kind: 'gap_built', codes: ['DEME'], moduleId: 'social-intelligence' } },
    ]);
    Object.assign(s.users.t_rivera.teaching.DEMA, { gapBuiltAs: 'social-intelligence', gapBuiltFor: 'How to email a teacher.' });
    d = TD.demand({ ...s, registry, catalog });
    assert.deepEqual(d.gaps.find((x) => x.text === 'How to email a teacher.').teachers, ['t_chen'], 'the built ask is gone, the other teacher\'s stays');
    assert.deepEqual([d.tiles.asked, d.tiles.built], [4, 1]);
    s.users.t_rivera.teaching.DEMA.gap = 'Spotting AI-made photos.';
    assert.ok(TD.demand({ ...s, registry, catalog }).gaps.some((x) => x.text === 'Spotting AI-made photos.'), 'new words after a build are a new ask');
    const choices = TD.builtChoices(registry);
    assert.equal(choices[0].type, 'lab');
    assert.ok(choices.every((m) => { const r = registry.find((x) => x.id === m.id); return r.url && !r.retired && !r.hidden; }));
});

test('Right on the first try: Mission Control\'s skillSplits per class, pooled across the classes that picked the skill; under 5 students is not enough', () => {
    const meta = MODULE_DATA['privacy-security'];
    const row = registry.find((m) => m.id === 'privacy-security');
    const step = Number(Object.entries(row.items).find(([, it]) => it.skills.includes(SCAM))[0]);
    const student = (uid, score) => ({ uid, modules: { [meta.id]: { attempts: { [step]: [{ scenarioIndex: step + meta.indexBase, choiceIndex: 0, score, labVersion: meta.labVersion, timestamp: { seconds: 1 } }] } } } });
    const s = seed();
    const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((u, i) => student(u, i < 3 ? 3 : 0));
    const split = TD.classSplit(skillSplits, MODULE_DATA, registry, s.classes[0], six);
    const mc = skillSplits(MODULE_DATA, { 'privacy-security': row.items }, six).skills.find((k) => k.id === SCAM);
    assert.deepEqual(split[SCAM], { right: mc.right, checks: mc.checks, students: mc.students }, 'the class\'s numbers are its Reports → Skills numbers');
    assert.equal(split[SCAM].students, 6);
    // DEMB assigned only Social Intelligence: no first tries on Spot a scam from it.
    assert.equal(TD.classSplit(skillSplits, MODULE_DATA, registry, s.classes[1], six)[SCAM], undefined);
    let k = TD.demand({ ...s, registry, catalog, splits: { DEMA: split } }).skills.find((x) => x.id === SCAM);
    assert.equal(k.share, mc.right / mc.checks);
    assert.equal(TD.sharePct(k.share), `${Math.round((mc.right / mc.checks) * 100)}%`);
    const few = TD.classSplit(skillSplits, MODULE_DATA, registry, s.classes[0], six.slice(0, 4));
    k = TD.demand({ ...s, registry, catalog, splits: { DEMA: few } }).skills.find((x) => x.id === SCAM);
    assert.deepEqual([k.share, k.enough, k.students], [null, false, 4], 'Not enough yet');
    assert.deepEqual([TD.MIN_STUDENTS, TD.WARN_BELOW], [5, 0.5]);
});

test('Where teachers answer: class type from the classes; Next step 3 and the Comms ask from the FS1 events, by teacher, test teachers left out', () => {
    const ev = (uid, action, source, daysAgo = 1) => ({ uid, event: 't_action', meta: { action, source }, ms: NOW - daysAgo * DAY });
    const events = [
        ev('t_rivera', 'focus_open', 'nextstep'), ev('t_rivera', 'focus_save', 'nextstep'),
        ev('t_okafor', 'focus_open', 'nextstep'), ev('t_okafor', 'focus_later', 'nextstep'),
        ev('t_chen', 'focus_open', 'nextstep'), ev('t_chen', 'focus_save', 'nextstep'),     // her saved focus is "Not sure yet" (DEMD)
        ev('t_okafor', 'focus_open', 'comms'), ev('t_okafor', 'focus_save', 'comms'),
        ev('t_chen', 'focus_open', 'comms', 90),
        ev('t_qa', 'focus_open', 'nextstep'), ev('t_qa', 'focus_save', 'comms'),
        ev('t_rivera', 'focus_open', 'home'), { uid: 't_rivera', event: 't_view', meta: { view: 'mc:focus' }, ms: NOW },
    ];
    let f = run({ events }).funnel;
    assert.deepEqual(f.classType, { answered: 4, of: 5, skipped: 1 });
    assert.deepEqual(f.nextStep, { opened: 3, saved: 2, later: 1, notSure: 1 });
    assert.deepEqual(f.comms, { opened: 2, saved: 1, later: 0, notSure: 0 });
    f = run({ events, fromMs: NOW - 29 * DAY }).funnel;
    assert.deepEqual(f.comms, { opened: 1, saved: 1, later: 0, notSure: 0 }, 'the 90-day-old open is outside Last 30 days');
    assert.deepEqual(f.classType, { answered: 3, of: 3, skipped: 0 });
});

test('the page: its hash is a page, the three chips, each section\'s definition line, live labels, and Mark built previews before it sends', () => {
    const html = src('insider/index.html');
    const a = html.indexOf('function renderDemand() {'), b = html.indexOf('function renderPeople() {');
    assert.ok(a > 0 && b > a);
    const page = html.slice(a, b);
    for (const title of ['What the classes are', 'Grade bands', 'Topics picked (skills not listed yet)', 'Skills teachers picked, and how their classes are doing', 'Wanted, not built yet', 'Where teachers answer']) assert.ok(page.includes(`'${title}'`), title);
    assert.match(page, /RG\.DEMAND_PRESETS\.map/);
    assert.match(page, /Teacher data only\. Nothing here is about a student\./);
    assert.match(page, /callFn\('adminMessageTeachers', \{ \.\.\.r, dryRun: true \}\)/, 'the preview is the callable\'s dry run');
    assert.ok(page.indexOf('dryRun: true') < page.indexOf('dryRun: false'), 'preview first');
    assert.match(page, /This sends <strong>\$\{plural\(n, 'notice', 'notices'\)\}<\/strong> to <strong>/, 'the recipient count is shown before sending');
    assert.ok(!/<textarea|type="text"/.test(page), 'nothing can be typed on the page or in Mark built');
    assert.match(html, /case 'demand': return \['users', 'classrooms', demandEventsKey\(\), \.\.\.demandAttemptKeys\(\)\];/, 'live sources only, no rollup');
    // The definitions are written down.
    assert.match(readFileSync(new URL('../docs/insider-analytics.md', import.meta.url), 'utf8'), /## Teacher demand \(FS2, AA-135\)/);
});
