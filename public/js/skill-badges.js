// A STUDENT'S SKILL BADGES, READ FROM THEIR OWN ANSWERS (AA-141, SB1). Used by My badges
// (/dashboard/mybadges.js) and the finish card (/js/skill-finish.js). The rules are
// /js/skill-badges-core.js; "where to go next" is derive.js nextForSkill(), the definition the
// teacher's What's next card uses too.
//
// WHAT IT READS (the signed-in student's own documents only; its one write is saveSecondTry):
//   - users/{uid}/game_scores, and under each one of a tagged lab or Challenge its
//     scenario_attempts: the owner may read everything under their own users/{uid}
//     (firestore.rules #2b). Mission Control reads the same documents for a class.
//   - their own module_progress of a tagged Skills Lab (AA-166), under the same rule.
//   - their own `choice` events of a tagged Estampa nivel (firestore.rules #11c, AA-141: a
//     signed-in student reads their own Español `choice` events, nothing else). One query, pinned
//     to their uid, event 'choice' and stream 'espanol', as the rule requires.
//   - their own users/{uid}/second_tries (AA-208): their answers to Try it again questions.
// An unsaved student is an anonymous account like every other (auth-core.js), so their badges
// come from the same documents and live on that account, as their progress does. With no account
// at all (sign-in blocked), every badge is Not yet.
import { badgeStates, firstTriesFromAttempts, firstTriesFromEvents, firstTriesFromRecord, secondTriesFrom, missedLessons, itemSkills, answeredSet, modulesBySkill, skipsBadges } from '/js/skill-badges-core.js';

const FS = 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
let staticP = null;

/* The registry, the catalog and module-data.js's metas, once per page. */
export function loadStatic() {
    if (!staticP) {
        staticP = Promise.all([
            fetch('/data/modules-registry.json').then((r) => r.json()).then((d) => d.modules || []),
            fetch('/data/skills.json').then((r) => r.json()).then((d) => d.skills || {}),
            import('/mission-control/module-data.js').then((m) => m.MODULE_DATA || {}),
            import('/mission-control/derive.js'),
        ]).then(([registry, catalog, moduleData, derive]) => ({ registry, catalog, moduleData, derive }))
            .catch((e) => { staticP = null; throw e; });
    }
    return staticP;
}

async function currentUser() {
    if (!window.AuthCore) { try { await import('/js/auth-core.js'); } catch (e) { return null; } }
    const c = window.AuthCore;
    if (!c || !c.auth) return null;
    if (c.auth.currentUser) return c.auth.currentUser;
    try { return c.waitForAuthReady ? await c.waitForAuthReady(6000) : null; } catch (e) { return null; }
}

/* The student's first tries, every tagged lab, Challenge and Estampa. */
export async function loadFirstTries(st) {
    const user = await currentUser();
    const c = window.AuthCore;
    if (!user || !c || !c.db) return { signedIn: false, firstTries: [], secondTries: null };
    const fs = await import(FS);
    const tagged = st.registry.filter((m) => m && m.items && !m.retired && !skipsBadges(m));
    const metas = tagged.map((m) => st.moduleData[m.id]).filter(Boolean);
    const byName = new Map();
    metas.forEach((m) => (m.gameNames || []).forEach((n) => byName.set(n, m)));
    const now = Date.now();
    // Unreadable is null, not none: a used question must never be offered again.
    const second = fs.getDocs(fs.collection(c.db, 'artifacts', c.appId, 'users', user.uid, 'second_tries'))
        .then((s) => secondTriesFrom(s.docs.map((d) => ({ ...d.data(), id: d.id })), now))
        .catch((e) => { console.warn('[SkillBadges] second chances unavailable', e && e.code); return null; });
    const attempts = [];
    try {
        const scores = await fs.getDocs(fs.collection(c.db, 'artifacts', c.appId, 'users', user.uid, 'game_scores'));
        await Promise.all(scores.docs.filter((d) => byName.has(d.data().gameName)).map(async (d) => {
            try {
                const a = await fs.getDocs(fs.collection(d.ref, 'scenario_attempts'));
                a.docs.forEach((x) => attempts.push({ ...x.data(), gameName: d.data().gameName, scoreId: d.id }));
            } catch (e) { /* one play unreadable: the rest still count */ }
        }));
    } catch (e) { console.warn('[SkillBadges] answers unavailable', e && e.code); }
    let firstTries = [];
    for (const meta of metas) firstTries = firstTries.concat(firstTriesFromAttempts(meta, attempts, now));
    // Skills Labs (AA-166): a sim whose items name `skills` keeps its first tries in module_progress.
    for (const m of tagged.filter((x) => x.type === 'sim' && Object.values(x.items).some((it) => it && it.skills))) {
        try {
            const d = await fs.getDoc(fs.doc(c.db, 'artifacts', c.appId, 'users', user.uid, 'module_progress', m.id));
            if (d.exists()) firstTries = firstTries.concat(firstTriesFromRecord(m.id, d.data()));
        } catch (e) { console.warn('[SkillBadges] Skills Lab answers unavailable', e && e.code); }
    }
    // Estampas: items keyed by id, answered in `choice` events (their own: rule #11c).
    const estampas = tagged.filter((m) => m.series && !st.moduleData[m.id]).map((m) => m.id).slice(0, 30);
    if (estampas.length) {
        try {
            const ev = await fs.getDocs(fs.query(fs.collection(c.db, 'artifacts', c.appId, 'events'),
                fs.where('uid', '==', user.uid), fs.where('event', '==', 'choice'), fs.where('stream', '==', 'espanol'),
                fs.where('module', 'in', estampas)));
            firstTries = firstTries.concat(firstTriesFromEvents(ev.docs.map((d) => d.data()), now));
        } catch (e) { console.warn('[SkillBadges] Estampas answers unavailable', e && e.code); }
    }
    return { signedIn: true, firstTries, secondTries: await second };
}

/* What the answers add up to. Every page's numbers come from here. */
function worked(st, { signedIn, firstTries, secondTries }) {
    const states = badgeStates({ firstTries, secondTries: secondTries || [], registry: st.registry, catalog: st.catalog });
    return { ...st, signedIn, states, firstTries, secondTries, answered: answeredSet(firstTries), bySkill: modulesBySkill(st.registry) };
}
/* Everything a page needs: { registry, catalog, derive, states, firstTries, secondTries, answered, bySkill }. */
export async function loadBadges() {
    const st = await loadStatic();
    return worked(st, await loadFirstTries(st));
}

// ---------------------------------------------------------------- Try it again (AA-208) -----
const QUESTIONS_URL = '/data/second-questions.json';
/* The questions, only when this student has missed a skill they haven't earned, and only while
   site-config.js SECOND_TRIES is on. [] otherwise, or when the file won't load: then nothing is
   offered and every page is as it was. */
export async function loadQuestions(all) {
    if (!(window.AG_CONFIG && window.AG_CONFIG.SECOND_TRIES) || !all.secondTries) return [];
    const items = itemSkills(all.registry);
    if (!all.states.some((b) => b.state !== 'earned' && missedLessons(b.id, all.firstTries, items).length)) return [];
    try {
        const r = await fetch(QUESTIONS_URL);
        const d = await r.json();
        return r.ok && Array.isArray(d.questions) ? d.questions : [];
    } catch (e) { console.warn('[SkillBadges] questions unavailable', e && e.message); return []; }
}
/* One answer: users/{uid}/second_tries/{question id}, written once and never changed (firestore.rules
   #2c). Resolves to the answer that counts, in secondTriesFrom()'s shape: this one, or the one
   already stored when another tab got there first. Rejects when nothing was saved; a transaction
   never leaves a write waiting to land later. */
export async function saveSecondTry({ id, skill, lesson, choice, right }) {
    const c = window.AuthCore;
    const user = c && c.auth && c.auth.currentUser;
    if (!user || !(await c.activityAllowed(user))) throw new Error('not recorded');
    const fs = await import(FS);
    const ref = fs.doc(c.db, 'artifacts', c.appId, 'users', user.uid, 'second_tries', id);
    const had = await fs.runTransaction(c.db, async (t) => {
        const d = await t.get(ref);
        if (d.exists()) return d.data();
        t.set(ref, { skill, lesson, choice, right, at: fs.serverTimestamp() });
        return null;
    });
    return { ...secondTriesFrom([{ ...(had || { skill, lesson, choice, right }), id }])[0], already: !!had };
}
/* The same loadBadges() answer with one more second chance in it, worked out the same way. */
export function withSecondTry(all, t) {
    const secondTries = [...(all.secondTries || []).filter((x) => x.id !== t.id), t];
    return { ...worked(all, { signedIn: all.signedIn, firstTries: all.firstTries, secondTries }), questions: all.questions };
}

/* Where to go next for one badge: derive.js nextForSkill() with this student's facts.
   assigned: module ids from their teacher(s); startedPacks: pack slugs they started. */
export function nextFor(b, all, { assigned = [], startedPacks = [] } = {}) {
    if (!b || b.state === 'earned') return null;
    return all.derive.nextForSkill(b.id, {
        registry: all.registry, skills: all.catalog, assigned, startedPacks,
        answered: all.answered, skipModules: new Set(b.shownIn.map((s) => s.module)),
        allow: (row) => !skipsBadges(row),   // AA-144, AA-145: badges count no game, video or historia yet
    });
}

/* A module's name as a student reads it: a Challenge says so ("Digital Decisions Challenge"). */
export function moduleName(row) {
    return row.type === 'challenge' && !/challenge/i.test(row.name) ? `${row.name} Challenge` : row.name;
}

/* The button's words: "Play" for a Challenge or game, "Start" otherwise. */
export function goLabel(row) {
    const verb = row.type === 'challenge' || row.type === 'game' ? 'Play' : 'Start';
    return `${verb} ${moduleName(row)}`;
}
