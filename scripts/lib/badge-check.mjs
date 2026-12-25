// The [badges] invariant (SB1, AA-141, 2026-12-20), run by scripts/check-invariants.js.
// A skill badge is Earned only by a first-try right answer in two different moments: every
// Earned skill has two (or more) first-try-right items from two different modules, each a
// counted item (registry `items`) tagged with that skill. Never for a skill with no badge
// (sel.self.trusted-adult, sel.self.reach-out, any classTotalsOnly skill). Checked on
//   - every sample student of the demo's seed (scripts/demo-seed/seed.json), their answers read
//     the way /js/skill-badges.js reads them (game_scores → scenario_attempts), and
//   - 400 made-up students with random answers on every tagged lab, Challenge and Estampa,
//     replays, Present-mode and older-version answers included (a fixed seed, so it repeats), and
//   - AA-154 (BD1): a student who finished everything, wrong on every first try and right only on
//     a replay, who must have no skill badge (milestones and finishing never earn one).
//   - AA-208 (TA1): second chances. Half the made-up students also have answers to the questions in
//     public/data/second-questions.json, right and wrong, for lessons missed, passed and never
//     played. One counts only when it is right, for a lesson they answered, and never twice for one lesson.
// Prints one JSON line: { breaks: [text...], checked }.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const core = await import('../../public/js/skill-badges-core.js');
const { MODULE_DATA } = await import('../../public/mission-control/module-data.js');
const registry = JSON.parse(readFileSync(ROOT + 'public/data/modules-registry.json', 'utf8')).modules;
const catalog = JSON.parse(readFileSync(ROOT + 'public/data/skills.json', 'utf8')).skills;

const { questions } = JSON.parse(readFileSync(ROOT + 'public/data/second-questions.json', 'utf8'));

const tagged = registry.filter((m) => m.items && !m.retired);
const metas = tagged.map((m) => MODULE_DATA[m.id]).filter(Boolean);
const items = core.itemSkills(registry);

// states: badgeStates() for one student; firstTries: what they were made from.
export function checkStudent(label, states, firstTries, secondTries = []) {
    const breaks = [];
    const second = new Set(secondTries.filter((t) => t.right).map((t) => `${t.id}|${t.skill}|${t.lesson}`));
    const answered = core.answeredSet(firstTries);
    const right = new Set(firstTries.filter((f) => f.right).map((f) => `${f.module}|${f.key}`));
    for (const b of states) {
        if (core.NO_BADGE.has(b.id) || (catalog[b.id] && catalog[b.id].classTotalsOnly)) breaks.push(`${label}: a badge for ${b.id}, which has none`);
        if (b.state !== 'earned') {
            if (b.state === 'on-its-way' && new Set(b.shownIn.map((s) => s.module)).size !== 1) breaks.push(`${label}: ${b.id} is On its way with ${b.shownIn.length} moments`);
            continue;
        }
        const mods = new Set(b.shownIn.map((s) => s.module));
        if (mods.size < core.NEED) breaks.push(`${label}: ${b.id} is Earned from ${mods.size} module(s)`);
        for (const s of b.shownIn) {
            const k = `${s.module}|${s.key}`;
            if (s.second && !(second.has(`${s.second}|${b.id}|${s.module}`) && answered.has(k))) breaks.push(`${label}: ${b.id} counts ${s.second} for ${s.module}, which was not a right second chance there`);
            if (!s.second && !right.has(k)) breaks.push(`${label}: ${b.id} counts ${k}, which was not right on the first try`);
            if (!(items.get(k) || []).includes(b.id)) breaks.push(`${label}: ${b.id} counts ${k}, which is not tagged with it`);
        }
    }
    return breaks;
}

export function fromSeed(docs, now) {
    const at = (v) => (v && v.__rel != null ? now + v.__rel : v);
    const games = new Map(), byUid = new Map();
    for (const [p, d] of docs) { const m = p.match(/users\/([^/]+)\/game_scores\/([^/]+)$/); if (m) games.set(`${m[1]}/${m[2]}`, d.gameName); }
    for (const [p, d] of docs) {
        const m = p.match(/users\/([^/]+)\/game_scores\/([^/]+)\/scenario_attempts\//);
        if (!m) continue;
        const l = byUid.get(m[1]) || byUid.set(m[1], []).get(m[1]);
        l.push({ ...d, timestamp: at(d.timestamp), gameName: games.get(`${m[1]}/${m[2]}`), scoreId: m[2] });
    }
    return byUid;
}

function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

export function run() {
    const breaks = []; let checked = 0, earned = 0, chances = 0;
    const check = (label, firstTries, secondTries = []) => {
        const states = core.badgeStates({ firstTries, secondTries, registry, catalog });
        checked += states.length;
        earned += states.filter((b) => b.state === 'earned').length;
        breaks.push(...checkStudent(label, states, firstTries, secondTries));
        chances += states.filter((b) => b.state === 'earned' && b.shownIn.some((s) => s.second)).length;
    };
    // 1. The demo's sample students.
    const now = Date.now();
    const seed = JSON.parse(readFileSync(ROOT + 'scripts/demo-seed/seed.json', 'utf8'));
    for (const [uid, attempts] of fromSeed(seed.docs, now)) {
        let ft = [];
        for (const meta of metas) ft = ft.concat(core.firstTriesFromAttempts(meta, attempts, now));
        check(`demo ${uid}`, ft);
    }
    // 2. Made-up students.
    const r = rng(141);
    for (let i = 0; i < 400; i++) {
        const attempts = [], events = [];
        for (const meta of metas) {
            if (r() < 0.4) continue;
            const plays = 1 + Math.floor(r() * 2);
            for (let p = 0; p < plays; p++) {
                const sid = `s${i}_${meta.id}_${p}`, t0 = now - (10 - p) * 864e5;
                for (let step = 0; step < (meta.stepsTotal || 8); step++) {
                    if (r() < 0.3) continue;
                    const a = { gameName: meta.gameNames[0], scoreId: sid, scenarioIndex: step + (meta.indexBase || 0), score: [0, 1, 3, 3][Math.floor(r() * 4)], timestamp: t0 + step * 6e4 };
                    if (meta.labVersion) a.labVersion = r() < 0.1 ? meta.labVersion - 1 : meta.labVersion;
                    if (r() < 0.1) a.replay = true;
                    if (r() < 0.05) a.mode = 'class';
                    attempts.push(a);
                }
            }
        }
        for (const m of tagged.filter((x) => x.series && !MODULE_DATA[x.id])) {
            if (r() < 0.5) continue;
            for (const itemId of Object.keys(m.items)) {
                if (r() < 0.3) continue;
                const first = r() < 0.8;
                events.push({ event: 'choice', module: m.id, ts: now - Math.floor(r() * 1e8), meta: { itemId, firstTry: first, correct: r() < 0.6, ...(r() < 0.05 ? { mode: 'class' } : {}) } });
            }
        }
        let ft = core.firstTriesFromEvents(events, now);
        for (const meta of metas) ft = ft.concat(core.firstTriesFromAttempts(meta, attempts, now));
        check(`made-up student ${i}`, ft, i % 2 ? questions.filter(() => r() < 0.6).map((q) => ({ id: q.id, skill: q.skill, lesson: q.lessons[Math.floor(r() * 2)], choice: 0, right: r() < 0.6, ms: now + Math.floor(r() * 1e8) })) : []);
    }
    // 3. AA-154 (BD1): finishing never earns a skill badge. A student who finished every tagged
    //    module (completed game_scores) but whose first try was never right earns none, however
    //    many milestones those finishes bring; and the rules file reads no finish at all.
    {
        const attempts = [];
        for (const meta of metas) for (let step = 0; step < (meta.stepsTotal || 8); step++) {
            attempts.push({ gameName: meta.gameNames[0], scoreId: `fin_${meta.id}`, scenarioIndex: step + (meta.indexBase || 0), score: 1, timestamp: now - 864e5 + step, ...(meta.labVersion ? { labVersion: meta.labVersion } : {}) });
            attempts.push({ gameName: meta.gameNames[0], scoreId: `fin2_${meta.id}`, scenarioIndex: step + (meta.indexBase || 0), score: 3, timestamp: now + step, ...(meta.labVersion ? { labVersion: meta.labVersion } : {}) });
        }
        let ft = [];
        for (const meta of metas) ft = ft.concat(core.firstTriesFromAttempts(meta, attempts, now));
        const states = core.badgeStates({ firstTries: ft, registry, catalog });
        checked += states.length;
        const got = states.filter((b) => b.state !== 'not-yet').map((b) => b.id);
        if (got.length) breaks.push(`a student who finished everything with no right first try has skill badges: ${got.slice(0, 5).join(', ')}`);
        const src = readFileSync(ROOT + 'public/js/skill-badges-core.js', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
        if (/\bcompleted\b|finalScore|badgeThreshold|milestone/i.test(src)) breaks.push('public/js/skill-badges-core.js reads a finish or a milestone: skill badges come from first tries only');
    }
    if (!chances) breaks.push('no made-up student earned a badge on a second chance: the check proves nothing');
    if (!earned) breaks.push('no student earned a single badge: the check proves nothing');
    return { breaks, checked };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(run()));
