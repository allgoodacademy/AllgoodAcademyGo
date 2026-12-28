// SKILL TILES (AA-159, ST1, design "Skill tiles prototype v1.3", William v1.1).
// A Lab, a Challenge or a game that teaches badge skills gets a MEDAL PICTURE in place of its
// thumbnail, on its tile and in its pop-up. Loaded by showcase.js. Nothing here reads or stores
// anything new: a student's medals are their real badge states (the same read as My badges,
// /js/skill-badges.js loadBadges), a teacher's are the Earned shape.
//
//   Who gets a medal   type lab / challenge / game (not a Práctica game: practiceFor) that names at
//                      least one badgeable skill (registry `items` or `practicesSkills`). Historias,
//                      Estampas, Práctica games, sims, videos and anything untagged keep their art.
//   The picture        flat. Background = the lead skill's AREA shade, a diagonal band (#0F1923,
//                      .22) from ~52% across, the lead medal (badgeHTML, never a new drawing) and up
//                      to two smaller ones, other areas first. Decorative: the words are the tile's
//                      accessible name and the pop-up's rows.
//                      A registry row with `tilePicture: true` (AA-177: the four AI Decisions Labs,
//                      whose skills share one area, so their medal pictures all looked alike) shows
//                      its own thumbnail instead, with the lead medal small in the corner.
//   Lead skill         student: first skill, in item order, that is On its way, else first Not yet,
//                      else first. Teacher: first of the class's focus skills (AA-134), else first.
//   Words              statusLine() from /js/skill-badge.js, nothing else. Never a score or a rank.
//   Teacher numbers    agTeacher.classSkills(id) (Reports → Skills' own count, skillSplits).
import { areaOf, badgeable } from '/js/skill-badges-core.js';
import { badgeHTML, statusLine } from '/js/skill-badge.js';
import { loadStatic, loadBadges, loadQuestions, withSecondTry } from '/js/skill-badges.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MEDAL_TYPES = new Set(['lab', 'challenge', 'game']);
export const MIN_FINISHED = 5;     // same as Reports → Skills (derive.js SKILL_MIN_STUDENTS)

let CAT = null;          // skills.json `skills`
let REG = new Map();     // registry rows by id
let STATES = new Map();  // skill id -> badgeStates entry (students)
let loading = null;
let loadedAs = '';       // 'teacher' (catalog only) or 'student' (their badge states too)
let ALL = null;         // the student's whole loadBadges() answer: the My skills bar draws from this same read (AA-206)
let failed = false;

/* Read the catalog (and, for a student, their badge states). Resolves true once there is something
   new to draw. A failed read leaves every tile on its thumbnail. Read once; again when a teacher's
   look turns into a student's, and when `fresh` asks (back from a lesson to a kept page, AA-206). */
export function load({ teacher, fresh = false }) {
    if (!loading || fresh || (!teacher && loadedAs === 'teacher')) {
        loadedAs = teacher ? 'teacher' : 'student';
        failed = false;
        loading = (async () => {
            try {
                if (teacher) {
                    const st = await loadStatic();
                    CAT = st.catalog; REG = new Map(st.registry.map((m) => [m.id, m]));
                } else {
                    const all = await loadBadges();
                    all.questions = await loadQuestions(all);   // Try it again (AA-208)
                    ALL = all;
                    CAT = all.catalog; REG = new Map(all.registry.map((m) => [m.id, m]));
                    STATES = new Map(all.states.map((b) => [b.id, b]));
                }
                return true;
            } catch (e) { failed = true; console.warn('[SkillTiles] unavailable', e && e.message); return false; }
        })();
    }
    return loading;
}
export const ready = () => !!CAT;
export const badges = () => ALL;
/* A second chance was just answered (AA-208): the same answer, with it counted. */
export function addSecondTry(t) {
    ALL = withSecondTry(ALL, t);
    STATES = new Map(ALL.states.map((b) => [b.id, b]));
}
export const badgesFailed = () => failed;

/* A student's badge for a skill. A skill with no entry has no counted item yet: Not yet. */
const stateOf = (id) => STATES.get(id) || { id, state: 'not-yet', have: 0, earnedAt: null, shownIn: [] };

/* The badge skills an item teaches, in item order. [] when it gets no medal. */
export function skillsOf(item) {
    if (!CAT || !item || !MEDAL_TYPES.has(item.type) || item.practiceFor) return [];
    const row = REG.get(item.id);
    if (!row) return [];
    const ids = [];
    for (const it of Object.values(row.items || {})) for (const s of (it && !it.retired && it.skills) || []) ids.push(s);
    for (const s of row.practicesSkills || []) ids.push(s);
    return [...new Set(ids)].filter((id) => badgeable(id, CAT));
}
export const hasMedal = (item) => skillsOf(item).length > 0;

/* The view of one item: lead skill, the smaller medals and every row, in item order. */
export function view(item, { teacher = false, focus = [] } = {}) {
    const ids = skillsOf(item);
    if (!ids.length) return null;
    const stateFor = (id) => (teacher ? { id, state: 'earned', have: 2, shownIn: [] } : stateOf(id));
    let lead;
    if (teacher) lead = ids.find((id) => focus.includes(id)) || ids[0];
    else lead = ids.find((id) => stateOf(id).state === 'on-its-way') || ids.find((id) => stateOf(id).state === 'not-yet') || ids[0];
    const rest = ids.filter((id) => id !== lead);
    const leadArea = areaOf(lead).id;
    // Other areas first, then the rest, in item order; at most two.
    const minis = [...rest.filter((id) => areaOf(id).id !== leadArea), ...rest.filter((id) => areaOf(id).id === leadArea)].slice(0, 2);
    return { ids, lead, minis, stateFor, focus: ids.filter((id) => focus.includes(id)) };
}
const nameOf = (id, teacher) => { const k = (CAT && CAT[id]) || {}; return teacher ? (k.name || id) : (k.studentName || k.name || id); };

/* The medal picture. scale 1 = tile (lead 86, minis 46); the pop-up uses 1.35. */
export function artHTML(item, { teacher = false, focus = [], scale = 1 } = {}) {
    const v = view(item, { teacher, focus });
    if (!v) return '';
    const a = areaOf(v.lead);
    const px = (n) => Math.round(n * scale);
    const mini = (id) => `<span class="st-mini">${badgeHTML(id, v.stateFor(id).state, { size: px(46) })}</span>`;
    const [m1, m2] = v.minis;
    if (item.thumb && (REG.get(item.id) || {}).tilePicture) {
        return `<img src="${esc(item.thumb)}" alt="" decoding="async" width="320" height="180"><span class="st-pin">${badgeHTML(v.lead, v.stateFor(v.lead).state, { size: px(40) })}</span>`;
    }
    return `<span class="st-art" style="--st-c:${a.shade}">`
        + `<span class="st-band"></span><span class="st-row">${m2 ? mini(m1) : ''}<span class="st-lead">${badgeHTML(v.lead, v.stateFor(v.lead).state, { size: px(86) })}</span>${m2 ? mini(m2) : (m1 ? mini(m1) : '')}</span></span>`;
}

/* Words for a student's tile: "<student name>: <status>". Read once after the title. */
export function tileWords(item) {
    const v = view(item, { teacher: false });
    if (!v) return '';
    return `${nameOf(v.lead, false)}: ${statusLine(v.stateFor(v.lead))}`;
}
/* A teacher's "Your focus" flag: this item teaches a skill the class is working on. */
export function teachesFocus(item, focus = []) {
    return skillsOf(item).some((id) => focus.includes(id));
}

// ---------------------------------------------------------------- the pop-up ---------------
export function studentSection(item) {
    const v = view(item, { teacher: false });
    if (!v) return '';
    const rows = v.ids.map((id) => {
        const k = CAT[id] || {};
        const b = stateOf(id);
        return `<li class="st-row-s" data-skill="${esc(id)}" data-state="${b.state}">${badgeHTML(id, b.state, { size: 44 })}
            <span class="st-txt"><b>${esc(k.studentName || k.name || id)}</b><span>${esc(k.canDo || '')}</span><em>${esc(statusLine(b))}</em></span></li>`;
    }).join('');
    return `<section class="st-sec" aria-labelledby="st-h"><h3 id="st-h">You'll practice</h3>
        <p class="st-intro">Get a skill right on the first try in two different lessons to earn its badge. You keep it for good.</p>
        <ul class="st-list" role="list">${rows}</ul></section>`;
}
/* Facts: "Badges earned: x of y" (students). */
export function earnedFact(item) {
    const v = view(item, { teacher: false });
    if (!v) return null;
    const n = v.ids.filter((id) => stateOf(id).state === 'earned').length;
    return ['Badges earned', `${n} of ${v.ids.length}`];
}


// ---------------------------------------------------------------- standards (teacher) -----
// skills.json `standards` per skill: codes only, never a written-out statement (Curriculum &
// Learning Science has to verify a source for those first). A framework is the code's first word.
const FW_ORDER = ['CASEL', 'ISTE', 'CSTA', 'CCSS', 'ACTFL', 'PFE', 'NGSS'];
// "PFE" is ours, for the National Standards for Personal Financial Education: a teacher reads it written out.
const said = (c) => String(c).replace(/^PFE\b/, 'National Standards for Personal Financial Education');
const stdsOf = (id) => ((CAT && CAT[id] && CAT[id].standards) || []);
const fwOf = (code) => String(code).split(' ')[0];
/* The lesson's standards: every code once, the codes that every skill shares (only when there are
   two or more skills), and each skill's own. */
export function lessonStandards(item) {
    const ids = skillsOf(item);
    const all = [...new Set(ids.flatMap(stdsOf))];
    const common = ids.length > 1 ? all.filter((c) => ids.every((id) => stdsOf(id).includes(c))) : [];
    const frameworks = [...new Set(all.map(fwOf))].sort((a, b) => {
        const x = FW_ORDER.indexOf(a), y = FW_ORDER.indexOf(b);
        return (x < 0 ? 99 : x) - (y < 0 ? 99 : y);
    });
    return { ids, all, common, frameworks };
}
/* "Case 2" / "Cases 1, 3": where the lesson teaches this skill, from the registry `items` keys.
   A Challenge's keys start at 0 and its pieces are "moments". A game has no numbered cases. */
export function caseLabel(item, id) {
    const row = REG.get(item.id);
    if (!row || item.type === 'game') return '';
    const base = item.type === 'challenge' ? 1 : 0;
    const ns = Object.entries(row.items || {})
        .filter(([k, it]) => /^\d+$/.test(k) && it && (it.skills || []).includes(id))
        .map(([k]) => Number(k) + base).sort((a, b) => a - b);
    if (!ns.length) return '';
    const w = item.type === 'challenge' ? 'Moment' : 'Case';
    return `${w}${ns.length > 1 ? 's' : ''} ${ns.join(', ')}`;
}
const chips = (codes, label = true) => (codes.length
    ? `<span class="st-stds">${label ? '<span class="sr">Standards: </span>' : ''}${codes.map((c) => `<span class="st-std">${esc(said(c))}</span>`).join(' ')}</span>` : '');
/* The facts-list row: "6 · CASEL, ISTE, CSTA". */
export function standardsFact(item) {
    if (!CAT) return null;
    const { all, frameworks } = lessonStandards(item);
    return all.length ? ['Standards', `${all.length} · ${frameworks.map(said).join(', ')}`] : null;
}
/* "Copy for lesson plan": plain text. The lesson name and minutes, then a line per skill: its I can
   line and its standard codes. */
export function planText(item) {
    const v = view(item, { teacher: true });
    if (!v) return '';
    const head = [item.name, item.minutes && (item.type === 'video' || /our estimate/.test(item.minutes) ? item.minutes : `${item.minutes} (our estimate)`)].filter(Boolean).join(' · ');
    const lines = v.ids.map((id) => {
        const k = CAT[id] || {};
        const codes = stdsOf(id);
        return `- ${k.canDo || nameOf(id, true)}${codes.length ? ` (${codes.map(said).join(', ')})` : ''}`;
    });
    return [head, ...lines].join('\n');
}

const AREA_BAR = (id) => areaOf(id).color;
/* A teacher's pop-up section. `cls` is agTeacher.classSkills(id) for an assigned item, else null.
   `className` the class's name. */
export function teacherSection(item, { focus = [], assigned = false, cls = null, className = '' } = {}) {
    const v = view(item, { teacher: true, focus });
    if (!v) return '';
    const chip = (id) => (focus.includes(id) ? ' <span class="st-chip">Your focus</span>' : '');
    const std = lessonStandards(item);
    const every = std.common.length ? `<p class="st-every"><b>Every skill here:</b> ${chips(std.common, false)}</p>` : '';
    const own = (id) => chips(stdsOf(id).filter((c) => !std.common.includes(c)));
    const cs = (id) => { const c = caseLabel(item, id); return c ? ` <span class="st-case">${esc(c)}</span>` : ''; };
    const plain = every + `<ul class="st-list" role="list">` + v.ids.map((id) => {
        const k = CAT[id] || {};
        return `<li class="st-row-s" data-skill="${esc(id)}">${badgeHTML(id, 'earned', { size: 44 })}
            <span class="st-txt"><b>${esc(k.name || id)}${chip(id)}${cs(id)}</b><span>${esc(k.canDo || '')}</span>${own(id)}</span></li>`;
    }).join('') + '</ul>';
    if (!assigned || !cls) {
        return `<section class="st-sec" aria-labelledby="st-h"><h3 id="st-h">Skills it teaches</h3>${plain}</section>`;
    }
    const pct = cls.n ? Math.round((cls.finished / cls.n) * 100) : 0;
    const head = `<p class="st-fin"><b>${cls.finished} of ${cls.n} finished</b></p>
        <span class="st-bar" aria-hidden="true"><i style="width:${Math.max(3, pct)}%"></i></span>`;
    if (cls.finished < MIN_FINISHED) {
        return `<section class="st-sec" aria-labelledby="st-h"><h3 id="st-h">How ${esc(className)} is doing</h3>${head}
            <p class="st-nem">Not enough yet. Skill results show once ${MIN_FINISHED} students finish. ${cls.finished} of ${cls.n} so far.</p></section>
            <section class="st-sec" aria-labelledby="st-h2"><h3 id="st-h2">Skills it teaches</h3>${plain}</section>`;
    }
    if (!cls.skills.length) {
        // A lesson with no first-try checks of its own: the count of who finished, and its skills.
        return `<section class="st-sec" aria-labelledby="st-h"><h3 id="st-h">How ${esc(className)} is doing</h3>${head}</section>
            <section class="st-sec" aria-labelledby="st-h2"><h3 id="st-h2">Skills it teaches</h3>${plain}</section>`;
    }
    const by = new Map(cls.skills.map((s) => [s.id, s]));
    const re = cls.reteach ? `<p class="st-re"><b>Reteach first:</b> ${esc(nameOf(cls.reteach, true))}</p>` : '';
    const rows = v.ids.map((id) => {
        const k = CAT[id] || {};
        const s = by.get(id);
        const have = s && s.checks;
        const share = have ? Math.round((s.right / s.checks) * 100) : 0;
        return `<li class="st-row-s st-has" data-skill="${esc(id)}">${badgeHTML(id, 'earned', { size: 44 })}
            <span class="st-txt"><b>${esc(k.name || id)}${chip(id)}${cs(id)}</b><span>${esc(k.canDo || '')}</span>${own(id)}
                <span class="st-meter"><span class="st-bar" aria-hidden="true"><i style="width:${share}%;background:${AREA_BAR(id)}"></i></span><em>${have ? `${s.right} of ${s.checks} answers` : 'No checks yet'}</em></span></span></li>`;
    }).join('');
    return `<section class="st-sec" aria-labelledby="st-h"><h3 id="st-h">How ${esc(className)} is doing</h3>${head}${re}</section>
        <section class="st-sec" aria-labelledby="st-h2"><h3 id="st-h2">Skills it teaches</h3>${every}<ul class="st-list" role="list">${rows}</ul>
        <p class="st-fine">Answers right on the first try.</p></section>`;
}
