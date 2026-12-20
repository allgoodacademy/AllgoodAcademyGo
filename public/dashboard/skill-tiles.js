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
//   Lead skill         student: first skill, in item order, that is On its way, else first Not yet,
//                      else first. Teacher: first of the class's focus skills (AA-134), else first.
//   Words              statusLine() from /js/skill-badge.js, nothing else. Never a score or a rank.
//   Teacher numbers    agTeacher.classSkills(id) (Reports → Skills' own count, skillSplits).
import { areaOf, badgeable } from '/js/skill-badges-core.js';
import { badgeHTML, statusLine } from '/js/skill-badge.js';
import { loadStatic, loadBadges } from '/js/skill-badges.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MEDAL_TYPES = new Set(['lab', 'challenge', 'game']);
export const MIN_FINISHED = 5;     // same as Reports → Skills (derive.js SKILL_MIN_STUDENTS)

let CAT = null;          // skills.json `skills`
let REG = new Map();     // registry rows by id
let STATES = new Map();  // skill id -> badgeStates entry (students)
let loading = null;

/* Read the catalog (and, for a student, their badge states). Resolves true once there is something
   new to draw. A failed read leaves every tile on its thumbnail. */
export function load({ teacher }) {
    if (!loading) {
        loading = (async () => {
            try {
                if (teacher) {
                    const st = await loadStatic();
                    CAT = st.catalog; REG = new Map(st.registry.map((m) => [m.id, m]));
                } else {
                    const all = await loadBadges();
                    CAT = all.catalog; REG = new Map(all.registry.map((m) => [m.id, m]));
                    STATES = new Map(all.states.map((b) => [b.id, b]));
                }
                return true;
            } catch (e) { console.warn('[SkillTiles] unavailable', e && e.message); return false; }
        })();
    }
    return loading;
}
export const ready = () => !!CAT;

/* A student's badge for a skill. A skill with no entry has no counted item yet: Not yet. */
const stateOf = (id) => STATES.get(id) || { id, state: 'not-yet', have: 0, earnedAt: null, shownIn: [] };

/* The badge skills an item teaches, in item order. [] when it gets no medal. */
export function skillsOf(item) {
    if (!CAT || !item || !MEDAL_TYPES.has(item.type) || item.practiceFor) return [];
    const row = REG.get(item.id);
    if (!row) return [];
    const ids = [];
    for (const it of Object.values(row.items || {})) for (const s of (it && it.skills) || []) ids.push(s);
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

const AREA_BAR = (id) => areaOf(id).color;
/* A teacher's pop-up section. `cls` is agTeacher.classSkills(id) for an assigned item, else null.
   `className` the class's name. */
export function teacherSection(item, { focus = [], assigned = false, cls = null, className = '' } = {}) {
    const v = view(item, { teacher: true, focus });
    if (!v) return '';
    const chip = (id) => (focus.includes(id) ? ' <span class="st-chip">Your focus</span>' : '');
    const plain = v.ids.map((id) => {
        const k = CAT[id] || {};
        return `<li class="st-row-s" data-skill="${esc(id)}">${badgeHTML(id, 'earned', { size: 44 })}
            <span class="st-txt"><b>${esc(k.name || id)}${chip(id)}</b><span>${esc(k.canDo || '')}</span></span></li>`;
    }).join('');
    if (!assigned || !cls) {
        return `<section class="st-sec" aria-labelledby="st-h"><h3 id="st-h">Skills it teaches</h3><ul class="st-list" role="list">${plain}</ul></section>`;
    }
    const pct = cls.n ? Math.round((cls.finished / cls.n) * 100) : 0;
    const head = `<p class="st-fin"><b>${cls.finished} of ${cls.n} finished</b></p>
        <span class="st-bar" aria-hidden="true"><i style="width:${Math.max(3, pct)}%"></i></span>`;
    if (cls.finished < MIN_FINISHED) {
        return `<section class="st-sec" aria-labelledby="st-h"><h3 id="st-h">How ${esc(className)} is doing</h3>${head}
            <p class="st-nem">Not enough yet. Skill results show once ${MIN_FINISHED} students finish. ${cls.finished} of ${cls.n} so far.</p></section>
            <section class="st-sec" aria-labelledby="st-h2"><h3 id="st-h2">Skills it teaches</h3><ul class="st-list" role="list">${plain}</ul></section>`;
    }
    if (!cls.skills.length) {
        // A lesson with no first-try checks of its own: the count of who finished, and its skills.
        return `<section class="st-sec" aria-labelledby="st-h"><h3 id="st-h">How ${esc(className)} is doing</h3>${head}</section>
            <section class="st-sec" aria-labelledby="st-h2"><h3 id="st-h2">Skills it teaches</h3><ul class="st-list" role="list">${plain}</ul></section>`;
    }
    const by = new Map(cls.skills.map((s) => [s.id, s]));
    const re = cls.reteach ? `<p class="st-re"><b>Reteach first:</b> ${esc(nameOf(cls.reteach, true))}</p>` : '';
    const rows = v.ids.map((id) => {
        const k = CAT[id] || {};
        const s = by.get(id);
        const have = s && s.checks;
        const share = have ? Math.round((s.right / s.checks) * 100) : 0;
        return `<li class="st-row-s st-has" data-skill="${esc(id)}">${badgeHTML(id, 'earned', { size: 44 })}
            <span class="st-txt"><b>${esc(k.name || id)}${chip(id)}</b><span>${esc(k.canDo || '')}</span>
                <span class="st-meter"><span class="st-bar" aria-hidden="true"><i style="width:${share}%;background:${AREA_BAR(id)}"></i></span><em>${have ? `${s.right} of ${s.checks}` : 'No checks yet'}</em></span></span></li>`;
    }).join('');
    return `<section class="st-sec" aria-labelledby="st-h"><h3 id="st-h">How ${esc(className)} is doing</h3>${head}${re}</section>
        <section class="st-sec" aria-labelledby="st-h2"><h3 id="st-h2">Skills it teaches</h3><ul class="st-list" role="list">${rows}</ul>
        <p class="st-fine">Right on the first try, of students who finished.</p></section>`;
}
