// SKILL BADGES, THE RULES (AA-141, SB1, design approved by William 2026-12-19). Pure: no DOM, no
// Firebase, so tests/skill-badges.test.mjs and scripts/lib/badge-check.mjs (check-invariants
// [badges]) import this exact file. The page code is /js/skill-badges.js (reading the student's
// own answers) and /js/skill-badge.js (drawing a badge).
//
// A badge is never stored: it is worked out at read time from answers the student
// already has: a lab's or Challenge's scenario_attempts under their own game_scores, and an
// Estampa's `choice` events (their own, firestore.rules #11c). Each answered item is joined to its
// skills through the registry row's `items` (docs/skills.md), exactly as Mission Control's Skills
// card joins a class's answers.
//
// THE RULES (Curriculum & Learning Science, approved 2026-12-19; Playbook: skill-badges.md):
//   1. EARNED: the student got the skill right on the FIRST TRY in TWO DIFFERENT MOMENTS: two
//      different modules (a lab and its Challenge are two modules). Only "Proves" items count:
//      the items a registry row tags (`items`), never a Practices-only lab (`skillRole`).
//      One lucky answer never earns it, and two in the same module are still one moment.
//      THE ONE OTHER WAY to a moment is a SECOND CHANCE (AA-208, TA1, approved 2026-12-24; below): a
//      lesson that checked the skill was missed, and on a later day the student gets a NEW question
//      about it right, first pick. That counts as the missed lesson's moment, dated that day. It never
//      adds to a lesson that counts already, and a badge still takes two different lessons.
//   2. ON ITS WAY: one such moment so far ("1 of 2"). NOT YET: none.
//   3. Never lost, never ranked. Once earned, always earned: a later wrong answer changes nothing
//      (only first tries count, and a first try never changes; a second chance never changes one).
//   4. No badge for the hard-feelings skills (NO_BADGE, and anything the catalog marks
//      classTotalsOnly): they never appear on My badges.
//   5. Words: "Badge earned", "On its way · n of 2 lessons", "Not yet". Never "mastered", a grade or a score.
//
// A FIRST TRY, per item (a module and one of its counted steps or item ids):
//   lab / Challenge   the earliest graded pass at that step: the attempts of the earliest play
//                     (one game_scores session) that are not a replay. Right when every graded
//                     answer in it is the best one (score 3), so a Case that grades five messages
//                     is right only when all five are. A later play, a restart (replay: true) and
//                     an answer from an older lab version never count. Present mode answers
//                     (mode 'class') are the class's, not the student's, and never count.
//   Skills Lab        the first go at an on-your-own story (sims with no `skills` on their items
//                     feed no badge).
//   Estampa           the answer the player marked firstTry (attempt 1), right when correct.

export const NEED = 2;                       // moments (different modules) to earn a badge
export const NO_BADGE = new Set(['sel.self.trusted-adult', 'sel.self.reach-out']);
export const NOT_YET_MAX = 4;                // Not yet cards shown on My badges, at most

/* THE AREAS: the badge's color, shade and icon, by skill id prefix (docs/skills.md, "Badge
   areas"). Colors from the Brand Locker tokens; text in an area color uses the shade (every
   shade passes 4.5:1 on white). Green is never an area color. */
export const AREAS = [
    { id: 'people', name: 'People skills', prefixes: ['sel.social.', 'sel.conflict.'], color: '#357889', shade: '#2D6473', icon: 'aa-icon-messages.svg' },
    { id: 'self', name: 'Self and study', prefixes: ['sel.self.', 'sel.decide.'], color: '#9B3B5A', shade: '#7A2B45', icon: 'aa-icon-think.svg' },
    { id: 'safe', name: 'Staying safe', prefixes: ['dc.safety.', 'dc.privacy.', 'dc.security.'], color: '#6D5EC4', shade: '#5B4B8A', icon: 'aa-icon-privacy.svg' },
    { id: 'info', name: 'Checking information', prefixes: ['dc.info.'], color: '#2B5FA8', shade: '#1E4680', icon: 'aa-icon-perspective.svg' },
    // aa-icon-hint.svg until the Art Director draws the AI icon (follow-up).
    { id: 'ai', name: 'Using AI well', prefixes: ['dc.ai.'], color: '#CF4616', shade: '#B23A0F', icon: 'aa-icon-hint.svg' },
    { id: 'device', name: 'Using a computer', prefixes: ['dc.device.'], color: '#4A5A78', shade: '#35425C', icon: 'aa-icon-lesson.svg' },
    { id: 'name', name: 'Your name online', prefixes: ['dc.brand.', 'dc.ethics.'], color: '#7C3D8E', shade: '#5E2C6E', icon: 'aa-icon-professional-brand.svg' },
    { id: 'money', name: 'Money', prefixes: ['fin.'], color: '#C97D1A', shade: '#A15E0D', icon: 'aa-icon-money.svg' },
    { id: 'science', name: 'Science', prefixes: ['sci.'], color: '#1C2E3A', shade: '#0F1923', icon: 'aa-icon-seasons.svg' },
    { id: 'es', name: 'Español', prefixes: ['es.'], color: '#B0773A', shade: '#8B5A2B', icon: 'aa-icon-travel.svg' },
];
export function areaOf(skillId) {
    const id = String(skillId || '');
    return AREAS.find((a) => a.prefixes.some((p) => id.startsWith(p))) || null;
}

/* May this skill ever show as a badge? In the catalog, in an area, not a hard-feelings skill. */
export function badgeable(id, catalog = {}) {
    const k = catalog[id];
    return !!k && !NO_BADGE.has(id) && k.classTotalsOnly !== true && !!areaOf(id);
}

/* The registry's counted items: `${module}|${key}` -> [skill ids]. Only live rows with `items`
   (a Practices-only lab has none). Game rounds and video stops (AA-144) count on the teacher's
   Skills card but not yet for badges: this page reads no game or video answers, so a badge they
   fed could only ever say Not yet. Labs, Challenges and Estampas only, until it does. The
   historias (a story with no series, AA-145) are skipped for the same reason: their Puertas,
   pause questions and Embarque → Aduana are read nowhere on this page yet. */
export const BADGE_TYPES_SKIPPED = new Set(['game', 'video']);
export const skipsBadges = (m) => !!m && (BADGE_TYPES_SKIPPED.has(m.type) || (m.type === 'story' && !m.series));
export function itemSkills(registry = []) {
    const out = new Map();
    for (const m of registry) {
        if (!m || !m.id || m.retired || !m.items || skipsBadges(m)) continue;
        for (const [key, it] of Object.entries(m.items)) {
            const ids = ((it && it.skills) || []).filter(Boolean);
            if (ids.length) out.set(`${m.id}|${key}`, ids);
        }
    }
    return out;
}

const ms = (v) => {
    if (v == null) return 0;
    if (typeof v === 'number') return v;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.seconds === 'number') return v.seconds * 1000 + Math.round((v.nanoseconds || 0) / 1e6);
    if (v instanceof Date) return v.getTime();
    const p = Date.parse(v);
    return Number.isNaN(p) ? 0 : p;
};

/* A lab's or Challenge's first tries, from its scenario_attempts documents.
     meta      { id, gameNames, indexBase, stepsTotal, labVersion? } (module-data.js MODULE_DATA)
     attempts  [{ gameName, scoreId (the game_scores document), scenarioIndex, score, replay?,
                 labVersion?, mode?, timestamp }]; a pending write's timestamp may be null:
                 it is taken as `now` (it was just made).
   Returns [{ module, key, right, ms }], one per step the student answered (graded). */
export function firstTriesFromAttempts(meta, attempts = [], now = Date.now()) {
    if (!meta || !meta.id) return [];
    const names = new Set(meta.gameNames || []);
    const base = meta.indexBase || 0;
    const byStep = new Map();
    for (const a of attempts) {
        if (!a || !names.has(a.gameName) || typeof a.scenarioIndex !== 'number' || typeof a.score !== 'number') continue;
        if (a.mode === 'class') continue;                                   // Present mode: the class's answer
        if (meta.labVersion && (Number(a.labVersion) || 1) !== meta.labVersion) continue;   // an older lab version
        const step = a.scenarioIndex - base;
        if (step < 0 || step >= (meta.stepsTotal || Infinity)) continue;
        const row = { score: a.score, replay: a.replay === true, play: String(a.scoreId || ''), t: ms(a.timestamp) || now };
        (byStep.get(step) || byStep.set(step, []).get(step)).push(row);
    }
    const out = [];
    for (const [step, rows] of byStep) {
        rows.sort((x, y) => x.t - y.t);
        // The earliest play at this step; inside it, every answer that is not a replay.
        const firstPlay = rows[0].play;
        let pass = rows.filter((r) => r.play === firstPlay && !r.replay);
        if (!pass.length) pass = rows.slice(0, 1);
        out.push({ module: meta.id, key: String(step), right: pass.every((r) => r.score >= 3), ms: pass[0].t });
    }
    return out;
}

/* An Estampa's first tries, from the student's own `choice` events ({ module, meta: { itemId,
   firstTry, correct, mode }, ts | clientTs }). */
export function firstTriesFromEvents(events = [], now = Date.now()) {
    const best = new Map();
    for (const e of events) {
        if (!e || e.event !== 'choice' || !e.module || !e.meta || !e.meta.itemId || e.meta.firstTry !== true) continue;
        if (e.meta.mode === 'class') continue;
        const k = `${e.module}|${e.meta.itemId}`;
        const t = ms(e.ts) || Number(e.clientTs) || now;
        const had = best.get(k);
        if (!had || t < had.ms) best.set(k, { module: e.module, key: String(e.meta.itemId), right: e.meta.correct === true, ms: t });
    }
    return [...best.values()];
}

/* A Skills Lab's first tries (AA-166), from the student's own module_progress/{id}: its `state` is a
   JSON string whose `first` maps an item id to [right 1|0, ms], written once per item. */
export function firstTriesFromRecord(module, data) {
    let first = null;
    try { first = JSON.parse((data && data.state) || 'null').first; } catch (e) { /* no record, or not JSON */ }
    if (!first || typeof first !== 'object') return [];
    return Object.entries(first).filter(([, v]) => Array.isArray(v) && (v[0] === 1 || v[0] === 0))
        .map(([key, v]) => ({ module, key, right: v[0] === 1, ms: Number(v[1]) || 0 }));
}

/* A SECOND CHANCE'S ANSWER (AA-208): the student's own users/{uid}/second_tries/{question id}
   documents ({ skill, lesson, choice, right, at }) as [{ id, skill, lesson, choice, right, ms }],
   oldest first. Kept apart from first tries on purpose: they are never in firstTries or answeredSet,
   and Mission Control's numbers never read them. */
export function secondTriesFrom(docs = [], now = Date.now()) {
    return docs.filter((d) => d && d.id && typeof d.skill === 'string' && typeof d.lesson === 'string')
        .map((d) => ({ id: String(d.id), skill: d.skill, lesson: d.lesson, choice: Number(d.choice) || 0, right: d.right === true, ms: ms(d.at) || now }))
        .sort((a, b) => a.ms - b.ms);
}

/* The lessons that checked this skill and were missed: at least one of its items for the skill was
   answered and none was right on the first try. Returns [{ lesson, ms }], ms the first miss there,
   the one missed first at the front. */
export function missedLessons(skill, firstTries = [], items = new Map()) {
    const by = new Map();
    for (const f of firstTries) {
        if (!f || !(items.get(`${f.module}|${f.key}`) || []).includes(skill)) continue;
        const l = by.get(f.module) || by.set(f.module, { lesson: f.module, ms: f.ms, right: false }).get(f.module);
        l.right = l.right || f.right;
        l.ms = Math.min(l.ms, f.ms);
    }
    return [...by.values()].filter((l) => !l.right).sort((a, b) => a.ms - b.ms).map(({ lesson, ms: t }) => ({ lesson, ms: t }));
}

/* EVERY BADGE'S STATE. firstTries: [{ module, key, right, ms }] (both kinds above, together);
   secondTries: secondTriesFrom(). A shownIn moment from a second chance carries `second: <question id>`.
   Returns one entry per badgeable skill any counted item names:
     { id, area, state: 'earned' | 'on-its-way' | 'not-yet', have: 0..NEED, earnedAt (ms, or null),
       shownIn: [{ module, key, ms }] (the earliest right first try in each module, oldest first,
       at most NEED: where it was shown) }
   Sorted: earned (newest first), then on its way (newest first), then not yet (catalog order). */
export function badgeStates({ firstTries = [], secondTries = [], registry = [], catalog = {} } = {}) {
    const items = itemSkills(registry);
    const order = Object.keys(catalog);
    const per = new Map();
    for (const ids of items.values()) for (const id of ids) if (badgeable(id, catalog) && !per.has(id)) per.set(id, new Map());
    for (const f of firstTries) {
        if (!f || !f.right) continue;
        const ids = items.get(`${f.module}|${f.key}`);
        if (!ids) continue;
        for (const id of ids) {
            const mods = per.get(id);
            if (!mods) continue;
            const had = mods.get(f.module);
            if (!had || f.ms < had.ms) mods.set(f.module, { module: f.module, key: f.key, ms: f.ms });
        }
    }
    // A right second chance is the moment of the lesson it was for, if that lesson was answered. The
    // earliest right answer in a lesson is the one that counts, so an earned date never moves later.
    for (const t of secondTries) {
        const mods = t && t.right ? per.get(t.skill) : null;
        if (!mods) continue;
        const f = firstTries.find((x) => x && x.module === t.lesson && (items.get(`${x.module}|${x.key}`) || []).includes(t.skill));
        const had = mods.get(t.lesson);
        if (f && (!had || t.ms < had.ms)) mods.set(t.lesson, { module: t.lesson, key: f.key, ms: t.ms, second: t.id });
    }
    const out = [...per.entries()].map(([id, mods]) => {
        const shown = [...mods.values()].sort((a, b) => a.ms - b.ms);
        const have = Math.min(NEED, shown.length);
        const state = have >= NEED ? 'earned' : have ? 'on-its-way' : 'not-yet';
        return { id, area: areaOf(id).id, state, have, earnedAt: state === 'earned' ? shown[NEED - 1].ms : null, shownIn: shown.slice(0, NEED) };
    });
    const rank = { earned: 0, 'on-its-way': 1, 'not-yet': 2 };
    const at = (b) => (b.state === 'earned' ? b.earnedAt : b.shownIn.length ? b.shownIn[0].ms : 0);
    out.sort((a, b) => rank[a.state] - rank[b.state] || (a.state === 'not-yet' ? order.indexOf(a.id) - order.indexOf(b.id) : at(b) - at(a)));
    return out;
}

/* Every item the student answered at all (right or not): `${module}|${key}`. Routing never sends
   a student back to an item they already answered. */
export function answeredSet(firstTries = []) {
    return new Set(firstTries.map((f) => `${f.module}|${f.key}`));
}

/* WHAT THIS FINISH CHANGED (the finish screen). `since`: when this visit began (ms). A badge is
   NEW when it is earned, its earning moment is in this module, and that moment is from this visit.
   It is ON ITS WAY NOW when its one moment is in this module, from this visit. */
export function finishNews(states = [], module, since = 0) {
    const fresh = (s) => s && !s.second && s.module === module && s.ms >= since;   // a second chance is Home's moment, not a finish
    return {
        earned: states.filter((b) => b.state === 'earned' && fresh(b.shownIn[NEED - 1])),
        onItsWay: states.filter((b) => b.state === 'on-its-way' && fresh(b.shownIn[0])),
    };
}

/* My badges' skill grid: every earned and on-its-way badge, then at most NOT_YET_MAX not-yet ones from
   modules the student's class has or the student opened (`near`: a Set of module ids). */
export function mySkillsList(states = [], near = new Set(), itemsBySkill = null) {
    const has = states.filter((b) => b.state !== 'not-yet');
    const notYet = states.filter((b) => b.state === 'not-yet'
        && (!itemsBySkill || (itemsBySkill.get(b.id) || []).some((m) => near.has(m)))).slice(0, NOT_YET_MAX);
    return [...has, ...notYet];
}

/* skill id -> [module ids] whose counted items name it, registry order. A hidden lesson is not one to be
   sent to, so it makes no skill earnable and is never offered (AA-262). */
export function modulesBySkill(registry = []) {
    const out = new Map();
    for (const [k, ids] of itemSkills(registry.filter((m) => m && !m.hidden))) {
        const mod = k.slice(0, k.indexOf('|'));
        for (const id of ids) {
            const l = out.get(id) || out.set(id, []).get(id);
            if (!l.includes(mod)) l.push(mod);
        }
    }
    return out;
}

/* WHICH SKILLS CAN BE EARNED (AA-206, IC1): badgeable, and counted by at least NEED different
   modules, worked out from the registry (never a typed list). The bar on Home, its chart, goals and
   My badges' total all use this one set. A skill already earned always stays (countable). */
export function earnableSkills(registry = [], catalog = {}) {
    return new Set([...modulesBySkill(registry)].filter(([id, mods]) => mods.length >= NEED && badgeable(id, catalog)).map(([id]) => id));
}
export const countable = (states = [], earnable = new Set()) => states.filter((b) => b.state === 'earned' || earnable.has(b.id));

/* The lessons that could still count toward a badge: a module it was not shown in yet, with a
   counted item the student has not answered, in a lesson they can be sent to (the same rows
   derive.js nextForSkill() may pick). canStillEarn: enough of them are left. */
export function openModules(b, registry = [], answered = new Set()) {
    const shown = new Set(b.shownIn.map((s) => s.module));
    const out = [];
    // A retired item (La Habana's Puertas 1 and 2) still counts for those who answered it, but can't be answered now.
    const gone = new Set(registry.flatMap((m) => Object.entries((m && m.items) || {}).filter(([, it]) => it && it.retired).map(([key]) => `${m.id}|${key}`)));
    for (const [k, ids] of itemSkills(registry.filter((m) => m && !m.hidden && !m.skillRole))) {
        if (gone.has(k)) continue;
        const mod = k.slice(0, k.indexOf('|'));
        if (ids.includes(b.id) && !shown.has(mod) && !answered.has(k) && !out.includes(mod)) out.push(mod);
    }
    return out;
}
export const canStillEarn = (b, registry, answered) => b.state !== 'earned' && b.have + openModules(b, registry, answered).length >= NEED;

/* TRY IT AGAIN (AA-208, TA1): is there a second chance for this skill, and is it today?
     b     a badgeStates() entry
     all   { firstTries, secondTries, questions, registry } (loadBadges(); questions from
           public/data/second-questions.json). No questions or no readable second tries: never.
     tz    a time zone name; left out on the page, which means the student's own
   null          nothing to offer: earned, no question about it, or no missed lesson left to fill
   { left: 0 }   every question about it is used
   { left, lesson, question, ready }   the next question, for the lesson missed first. ready: today is a
                 later calendar date than the newest miss of the skill, in a lesson or here (and than
                 any second chance at it: one question per skill per day). */
export const dayKey = (t, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
export function secondChance(b, all, { now = Date.now(), tz } = {}) {
    if (!b || b.state === 'earned' || !all || !Array.isArray(all.secondTries)) return null;
    const mine = (all.questions || []).filter((q) => q.skill === b.id);
    const items = itemSkills(all.registry);
    const shown = new Set(b.shownIn.map((s) => s.module));
    const missed = missedLessons(b.id, all.firstTries, items).filter((l) => !shown.has(l.lesson) && mine.some((q) => q.lessons.includes(l.lesson)));
    if (!missed.length) return null;
    const used = new Set(all.secondTries.map((t) => t.id));
    const fresh = mine.filter((q) => !used.has(q.id));
    const { lesson } = missed[0];
    const question = fresh.find((q) => q.lessons.includes(lesson));
    if (!question) return { left: 0 };
    const last = Math.max(...all.firstTries.filter((f) => !f.right && (items.get(`${f.module}|${f.key}`) || []).includes(b.id)).map((f) => f.ms),
        ...all.secondTries.filter((t) => t.skill === b.id).map((t) => t.ms));
    return { left: fresh.length, lesson, question, ready: dayKey(now, tz) > dayKey(last, tz) };
}
/* canStillEarn, with second chances: a missed lesson counts while there is a question for it. */
export function canFinish(b, all) {
    if (b.state === 'earned') return false;
    const open = openModules(b, all.registry, all.answered);
    const c = secondChance(b, all);
    const shown = new Set([...open, ...b.shownIn.map((s) => s.module)]);
    const again = c && c.left ? missedLessons(b.id, all.firstTries, itemSkills(all.registry)).filter((l) => !shown.has(l.lesson)).length : 0;
    return b.have + open.length + Math.min(again, c ? c.left : 0) >= NEED;
}
