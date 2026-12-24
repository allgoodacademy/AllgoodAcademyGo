#!/usr/bin/env node
// Generates public/mission-control/module-data.js — the step titles and choice text Mission
// Control needs to turn a stored scenario_attempts document back into the words a student
// actually saw on screen.
//
// Nothing here is authored by hand. Every value is extracted from the module that owns it:
//
//   SCENARIO_DATA  in public/educational-games/digital-decisions/index.html  (the Challenge)
//   SCENARIO_DATA  in public/educational-games/ai-decisions/index.html       (AI Decisions Challenge)
//   SCENARIO_DATA  in public/educational-games/real-world-ready/index.html   (Real World Ready Challenge)
//   SCENARIO_DATA  in public/educational-games/room-to-think/index.html      (Room to Think Challenge)
//   CASE_TITLES    in each lab's index.html                                  (step names)
//   CASE_CHOICES   in each lab's index.html                                  (choice text)
//   Telemetry.init({ stepsTotal })                                           (how many steps)
//
// That matters because choice text drifts: a scenario gets reworded, an option is reordered,
// and a dashboard holding its own copy starts confidently attributing the wrong sentence to a
// student. Run this after touching any of those arrays; scripts/check-modules.js fails if the
// generated file is stale.
//
// No dependencies. Run with `node scripts/build-mission-control-data.js`.
//   --check   exit 1 instead of writing if the file on disk is out of date
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// Pulls one array literal out of a source file by walking brackets from `const NAME = [`,
// so nested arrays/objects and any brackets inside strings don't end it early.
function extractArrayLiteral(src, name, where) {
  // An array, or (SCENARIO_CHANGED_V1) an object: whichever bracket follows the `=`.
  let start = src.indexOf(`const ${name} = [`);
  if (start === -1) start = src.indexOf(`const ${name} = {`);
  if (start === -1) throw new Error(`${where}: const ${name} = [ not found`);
  const open = src.indexOf('= ', start) + 2;
  const [op, cl] = src[open] === '{' ? ['{', '}'] : ['[', ']'];
  let depth = 0, inStr = null, esc = false;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (esc) { esc = false; continue; }
    if (inStr) {
      if (c === '\\') esc = true;
      else if (c === inStr) inStr = null;
      continue;
    }
    // Comments are skipped whole (AA-143): the Real World Ready and Room to Think Challenges
    // label each scenario with a `// M1 — …` line, and an apostrophe in one ("You're") would
    // otherwise open a string that never closes.
    if (c === '/' && src[i + 1] === '/') { const nl = src.indexOf('\n', i); i = nl === -1 ? src.length : nl; continue; }
    if (c === '/' && src[i + 1] === '*') { const end = src.indexOf('*/', i + 2); i = end === -1 ? src.length : end + 1; continue; }
    if (c === '"' || c === "'" || c === '`') { inStr = c; continue; }
    if (c === op) depth++;
    else if (c === cl) { depth--; if (depth === 0) return src.slice(open, i + 1); }
  }
  throw new Error(`${where}: const ${name} = ${op} is never closed`);
}

// The extracted text is a plain data literal from a file this repo controls, so evaluating it
// is how it becomes data. Nothing user-supplied reaches here.
function evalArray(literal, where) {
  try {
    // eslint-disable-next-line no-new-func
    return new Function(`return (${literal});`)();
  } catch (e) {
    throw new Error(`${where}: array literal did not parse — ${e.message}`);
  }
}

function stepsTotalOf(src, where) {
  const m = src.match(/Telemetry\.init\(\{[^}]*stepsTotal:\s*(\d+)/);
  if (!m) throw new Error(`${where}: Telemetry.init({ ... stepsTotal }) not found`);
  return Number(m[1]);
}

function gameNameOf(src, where) {
  const m = src.match(/Telemetry\.init\(\{[^}]*gameName:\s*'([^']+)'/);
  if (!m) throw new Error(`${where}: Telemetry.init({ ... gameName }) not found`);
  return m[1];
}

function moduleSlugOf(src, where) {
  const m = src.match(/Telemetry\.init\(\{\s*module:\s*'([^']+)'/);
  if (!m) throw new Error(`${where}: Telemetry.init({ module }) not found`);
  return m[1];
}

// --- the Challenge -----------------------------------------------------------------------
// Each scenario is one step. DDC writes scenarioIndex 1-BASED (see logScenarioAttempt), which
// is the one place the two shapes differ, so it is recorded rather than assumed downstream.
const topicsOf = (id) => JSON.parse(read('public/data/modules-registry.json')).modules.find((m) => m.id === id).topics
  .map((t) => ({ id: t.id, key: t.id.replace(/-/g, '_'), name: t.name }));
function checkTopics(m, file) {
  for (const s of m.steps) {
    if (!m.topics.some((t) => t.key === s.category)) throw new Error(`${file}: no registry topic for category '${s.category}'`);
  }
}
// A Challenge whose questions changed keeps the old ones, frozen in a JSON file: the page writes
// labVersion: MC_VERSION on every new attempt, the same field a rebuilt lab uses, and an attempt
// without it is read against those frozen words.
function keepFirstVersion(m, src, file, frozenFile) {
  const mcVersion = Number((src.match(/const MC_VERSION = (\d+);/) || [])[1]);
  if (!(mcVersion > 1)) throw new Error(`${file}: ${frozenFile} exists but no \`const MC_VERSION = N;\` (N > 1)`);
  const old = JSON.parse(read(frozenFile));
  if (old.steps.length !== m.stepsTotal) throw new Error(`${frozenFile}: ${old.steps.length} steps, expected ${m.stepsTotal}`);
  m.labVersion = mcVersion;
  m.versions = { 1: { stepsTotal: old.steps.length, steps: old.steps } };
}

const DDC_FILE = 'public/educational-games/digital-decisions/index.html';
const ddcSrc = read(DDC_FILE);
const scenarios = evalArray(extractArrayLiteral(ddcSrc, 'SCENARIO_DATA', DDC_FILE), DDC_FILE);

const ddc = {
  id: 'ddc',
  name: 'Digital Decisions Challenge',
  // AA-176: played one topic at a time, in any order. `key` is a step's category.
  topics: topicsOf('ddc'),
  slug: moduleSlugOf(ddcSrc, DDC_FILE),
  gameNames: [gameNameOf(ddcSrc, DDC_FILE)],
  kind: 'challenge',
  indexBase: 1,
  stepsTotal: stepsTotalOf(ddcSrc, DDC_FILE),
  steps: scenarios.map((s) => ({
    title: s.title,
    category: s.cat,
    choices: s.choices.map((c) => ({ text: c.text, score: c.score, effectiveness: c.effectiveness })),
  })),
};
checkTopics(ddc, DDC_FILE);
if (ddc.steps.length !== ddc.stepsTotal) {
  throw new Error(`${DDC_FILE}: SCENARIO_DATA has ${ddc.steps.length} scenarios but Telemetry.init says stepsTotal ${ddc.stepsTotal}`);
}
// dd-v3 (AA-47) changed what some choiceIndexes mean (PB-3 swapped two options; six items
// have new ones): an attempt without labVersion is read against the frozen dd-v2 words.
keepFirstVersion(ddc, ddcSrc, DDC_FILE, 'scripts/ddc-dd-v2-steps.json');

// --- the labs ----------------------------------------------------------------------------
// Labs write scenarioIndex 0-BASED: it is the same pageIndex markReady() takes, so Case N
// lands at index N-1. A null entry in CASE_CHOICES is a Case with nothing to grade (the intro
// montage and the handoff), and stays null here rather than becoming an empty option list.
const LAB_IDS = ['social-intelligence', 'privacy-security', 'professional-brand', 'digital-citizenship'];
const LAB_NAMES = {
  'social-intelligence': 'Social Intelligence',
  'privacy-security': 'Privacy & Security',
  'professional-brand': 'Professional Brand',
  'digital-citizenship': 'Digital Citizenship',
};

// AA-204: the Real World Ready labs, rebuilt on the same contract. Their first build never
// logged a choice, so they carry no CASE_CHOICES_V1 (their attempts' labVersion 2 needs no old list).
const RWR_LAB_IDS = ['money-as-a-skill', 'conflict-has-a-winner', 'reading-the-room'];
Object.assign(LAB_NAMES, {
  'money-as-a-skill': 'Money as a Skill',
  'conflict-has-a-winner': 'Conflict Has a Winner',
  'reading-the-room': 'Reading the Room',
});

// AID1 (AA-106): the AI Decisions labs use the same CASE_TITLES / CASE_CHOICES contract.
const AI_LAB_IDS = ['thinking-with-ai', 'fact-checking-ai', 'ai-companions', 'creating-with-ai'];
Object.assign(LAB_NAMES, {
  'thinking-with-ai': 'Thinking with AI',
  'fact-checking-ai': 'Fact-Checking AI',
  'ai-companions': 'AI Companions & Real Friends',
  'creating-with-ai': 'Creating with AI',
});
const LAB_DIRS = Object.fromEntries([
  ...LAB_IDS.map((id) => [id, 'digital-decisions-lab']),
  ...AI_LAB_IDS.map((id) => [id, 'ai-decisions-lab']),
  ...RWR_LAB_IDS.map((id) => [id, 'real-world-ready-lab']),
]);

const labs = [...LAB_IDS, ...AI_LAB_IDS, ...RWR_LAB_IDS].map((id) => {
  const file = `public/jsh/${LAB_DIRS[id]}/${id}/index.html`;
  const src = read(file);
  const titles = evalArray(extractArrayLiteral(src, 'CASE_TITLES', file), file);
  const choices = evalArray(extractArrayLiteral(src, 'CASE_CHOICES', file), file);
  const stepsTotal = stepsTotalOf(src, file);

  if (titles.length !== stepsTotal) {
    throw new Error(`${file}: CASE_TITLES has ${titles.length} entries but Telemetry.init says stepsTotal ${stepsTotal}`);
  }
  if (choices.length !== stepsTotal) {
    throw new Error(`${file}: CASE_CHOICES has ${choices.length} entries but Telemetry.init says stepsTotal ${stepsTotal} — every Case needs an entry, null for the ungraded ones`);
  }

  // A lab rebuilt in place can keep its old choices readable (Privacy & Security v2, AA-38):
  // the page declares LAB_VERSION and the old CASE_TITLES_V1 / CASE_CHOICES_V1, every new
  // attempt carries labVersion, and an attempt without it is read against versions["1"].
  const versioned = src.includes('const CASE_CHOICES_V1 = [');
  let extra = {};
  if (versioned) {
    const labVersion = Number((src.match(/const LAB_VERSION = (\d+);/) || [])[1]);
    if (!(labVersion > 1)) throw new Error(`${file}: has CASE_CHOICES_V1 but no \`const LAB_VERSION = N;\` (N > 1)`);
    const t1 = evalArray(extractArrayLiteral(src, 'CASE_TITLES_V1', file), file);
    const c1 = evalArray(extractArrayLiteral(src, 'CASE_CHOICES_V1', file), file);
    if (t1.length !== c1.length) throw new Error(`${file}: CASE_TITLES_V1 and CASE_CHOICES_V1 differ in length`);
    extra = {
      labVersion,
      versions: { 1: { stepsTotal: t1.length, steps: t1.map((title, i) => ({ title, category: null, choices: c1[i] ? c1[i].map((text) => ({ text, score: null, effectiveness: null })) : null })) } },
    };
  }

  return {
    id,
    name: LAB_NAMES[id],
    slug: moduleSlugOf(src, file),
    gameNames: [gameNameOf(src, file)],
    kind: 'lab',
    indexBase: 0,
    stepsTotal,
    steps: titles.map((title, i) => ({
      title,
      category: null,
      choices: choices[i] ? choices[i].map((text) => ({ text, score: null, effectiveness: null })) : null,
      // A Case the page commits with meta teacherView:"class-only" (AI Companions Case 5) is
      // shown to teachers as class totals only, never by student name.
      ...(classOnlyIndexes(src).includes(i) ? { classOnly: true } : {}),
    })),
    ...extra,
  };
});

// commit("cN", v, <index>, { teacherView: "class-only" }) in a lab's source.
function classOnlyIndexes(src) {
  const out = [];
  const re = /commit\("c\d+",\s*\w+,\s*(\d+),\s*\{[^}]*teacherView:\s*"class-only"/g;
  let m;
  while ((m = re.exec(src))) out.push(Number(m[1]));
  return out;
}

// --- AI Decisions Challenge (AID1, AA-106) -------------------------------------------------
// Same shape as the DDC: 1-based scenarioIndex, canonical choiceIndex into opts[].
const AIC_FILE = 'public/educational-games/ai-decisions/index.html';
const aicSrc = read(AIC_FILE);
const aicScenarios = evalArray(extractArrayLiteral(aicSrc, 'SCENARIO_DATA', AIC_FILE), AIC_FILE);
const aic = {
  id: 'aic',
  name: 'AI Decisions',
  slug: moduleSlugOf(aicSrc, AIC_FILE),
  gameNames: [gameNameOf(aicSrc, AIC_FILE)],
  kind: 'challenge',
  indexBase: 1,
  stepsTotal: stepsTotalOf(aicSrc, AIC_FILE),
  steps: aicScenarios.map((s) => ({
    title: s.ask,
    category: s.cat,
    choices: s.opts.map((o) => ({ text: o.t, score: o.s, effectiveness: o.s === 3 ? 'most-effective' : o.s === 1 ? 'less-effective' : 'least-effective' })),
  })),
};
if (aic.steps.length !== aic.stepsTotal) {
  throw new Error(`${AIC_FILE}: SCENARIO_DATA has ${aic.steps.length} scenarios but Telemetry.init says stepsTotal ${aic.stepsTotal}`);
}
// AIF1 (AA-109) changed some moments' words. The page keeps the old ask and options of each
// changed moment in SCENARIO_CHANGED_V1 (by id) beside LAB_VERSION, and every new attempt
// carries labVersion; an attempt without it is read against versions["1"].
if (aicSrc.includes('const SCENARIO_CHANGED_V1 = {')) {
  const labVersion = Number((aicSrc.match(/const LAB_VERSION = (\d+);/) || [])[1]);
  if (!(labVersion > 1)) throw new Error(`${AIC_FILE}: has SCENARIO_CHANGED_V1 but no \`const LAB_VERSION = N;\` (N > 1)`);
  const changed = evalArray(extractArrayLiteral(aicSrc, 'SCENARIO_CHANGED_V1', AIC_FILE), AIC_FILE);
  for (const id of Object.keys(changed)) {
    if (!aicScenarios.some((s) => s.id === id)) throw new Error(`${AIC_FILE}: SCENARIO_CHANGED_V1 names ${id}, which SCENARIO_DATA doesn't have`);
  }
  aic.labVersion = labVersion;
  aic.versions = { 1: { stepsTotal: aic.stepsTotal, steps: aicScenarios.map((s, i) => {
    const old = changed[s.id];
    if (!old) return aic.steps[i];
    return { title: old.ask, category: s.cat, choices: old.opts.map((o) => ({ text: o.t, score: o.s, effectiveness: o.s === 3 ? 'most-effective' : o.s === 1 ? 'less-effective' : 'least-effective' })) };
  }) } };
}

// --- Real World Ready and Room to Think Challenges (AA-143, SK3) ---------------------------
// The DDC's own shape: SCENARIO_DATA { title, cat, choices: [{ text, score, effectiveness }] },
// one step per scenario, scenarioIndex 1-BASED (selectScenarioChoice(sIdx) is the position in
// SCENARIO_DATA plus one) and choiceIndex into the authored choices. Room to Think deals the
// scenarios and rotates the options for display only; both stay keyed on the authored order.
// Their id is the registry row id, which is also their Telemetry.init({ module }).
function challengeFrom(file, id, name) {
  const src = read(file);
  const list = evalArray(extractArrayLiteral(src, 'SCENARIO_DATA', file), file);
  const m = {
    id,
    name,
    slug: moduleSlugOf(src, file),
    gameNames: [gameNameOf(src, file)],
    kind: 'challenge',
    indexBase: 1,
    stepsTotal: stepsTotalOf(src, file),
    steps: list.map((s) => ({
      // The words the student saw: a title can end " Question: What do you do?", which the
      // Room to Think page cuts off before showing the scene (getScenarioTemplate), so this does too.
      title: src.includes('title.split(" Question:")[0]') ? s.title.split(' Question:')[0] : s.title,
      category: s.cat,
      choices: s.choices.map((c) => ({ text: c.text, score: c.score, effectiveness: c.effectiveness })),
    })),
  };
  if (m.slug !== id) throw new Error(`${file}: Telemetry.init module '${m.slug}' is not the registry id '${id}'`);
  if (m.steps.length !== m.stepsTotal) throw new Error(`${file}: SCENARIO_DATA has ${m.steps.length} scenarios but Telemetry.init says stepsTotal ${m.stepsTotal}`);
  return m;
}
// AA-204: rw-v2 is a new set of 24 situations, played by topic; the first set is frozen.
const RWR_FILE = 'public/educational-games/real-world-ready/index.html';
const rwr = challengeFrom(RWR_FILE, 'rwr-challenge', 'Real World Ready');
rwr.topics = topicsOf('rwr-challenge');
checkTopics(rwr, RWR_FILE);
keepFirstVersion(rwr, read(RWR_FILE), RWR_FILE, 'scripts/rwr-v1-steps.json');
// Every question changed, so derive.js counts topic progress only from this set.
rwr.challengeVersion = (read(RWR_FILE).match(/const CHALLENGE_VERSION\s*=\s*['"]([^'"]+)['"]/) || [])[1];
if (!rwr.challengeVersion) throw new Error(`${RWR_FILE}: no CHALLENGE_VERSION`);
const rtt = challengeFrom('public/educational-games/room-to-think/index.html', 'rtt-challenge', 'Room to Think');

// --- emit --------------------------------------------------------------------------------
const modules = {};
for (const m of [ddc, ...labs, aic, rwr, rtt]) modules[m.id] = m;

const out = `// GENERATED FILE — DO NOT EDIT BY HAND.
// Produced by scripts/build-mission-control-data.js from the modules themselves:
// SCENARIO_DATA in the four Challenges, and CASE_TITLES / CASE_CHOICES in each
// lab. Edit those arrays and re-run the script; \`node scripts/check-modules.js\` fails if
// this file has drifted from them.
//
// indexBase records how each module numbers the scenarioIndex it writes to
// scenario_attempts: every Challenge is 1-based, every lab is 0-based.
export const MODULE_DATA = ${JSON.stringify(modules, null, 2)};

export default MODULE_DATA;
`;

const OUT_FILE = 'public/mission-control/module-data.js';
const outPath = path.join(root, OUT_FILE);

if (process.argv.includes('--check')) {
  const current = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : '';
  if (current !== out) {
    console.error(`${OUT_FILE} is out of date — run: node scripts/build-mission-control-data.js`);
    process.exit(1);
  }
  console.log(`${OUT_FILE} is up to date.`);
} else {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, out);
  const graded = Object.values(modules).reduce((n, m) => n + m.steps.filter((s) => s.choices).length, 0);
  console.log(`Wrote ${OUT_FILE} — ${Object.keys(modules).length} modules, ${graded} graded steps.`);
}
