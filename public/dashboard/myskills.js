// MY SKILLS (AA-141, SB1, design "Skill badges v1.0", approved by William 2026-12-19): the
// student's skill badges, on the dashboard's night theme, at #skills. Loaded by showcase.js only
// when the page opens; drawn from the student's own answers (/js/skill-badges.js), so it works the
// same saved or not (an unsaved student's badges live on their account on this device, like their
// progress). Students only: a teacher keeps Mission Control's Skills card.
//
//   header   "You've shown N skills. M more are on their way. Each one shows where to go next."
//   chips    All, then only the areas this student has a badge in (pills, 44 px, aria-pressed)
//   grid     earned (newest first), on its way (newest first), then at most 4 Not yet from modules
//            their class has or they opened. Each card: the badge, the status line, the skill's
//            student name, its Can-Do line, and either where it was shown (earned) or ONE
//            "[Start/Play] [module] →" button to the next item that would count (derive.js
//            nextForSkill: their teacher's assignment first). Nothing is locked behind a badge.
//   empty    "Finish a lesson and your first skills show up here."
// Records myskills_open and badge_next_click { skill, moduleId } with Telemetry.note() (one event,
// no visit: the dashboard is not a module).
import { mySkillsList, AREAS, areaOf } from '/js/skill-badges-core.js';
import { loadBadges, nextFor, goLabel, moduleName } from '/js/skill-badges.js';
import { badgeHTML, statusLine } from '/js/skill-badge.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const dayText = (ms) => (ms ? new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
let filter = 'all';
let last = null;   // { all, list } from the last load, for re-drawing on a chip press

function note(name, meta) {
    const go = () => { try { window.Telemetry.note(name, meta); } catch (e) { /* never breaks the page */ } };
    if (window.Telemetry && window.Telemetry.note) go();
    else import('/js/telemetry.js').then(go).catch(() => {});
}

/* What the dashboard knows about this student: their teachers' assignments, what they opened. */
function facts(d) {
    const classes = (d.classes && d.classes.length) ? d.classes : (d.classInfo ? [d.classInfo] : []);
    const assigned = [...new Set(classes.flatMap((c) => (c.items || []).map((it) => it.id)))];
    const opened = d.status ? [...d.status.keys()] : [];
    const reg = new Map((d.registry || []).map((m) => [m.id, m]));
    const startedPacks = [...new Set(opened.map((id) => reg.get(id) && reg.get(id).pack).filter(Boolean))];
    return { assigned, opened, startedPacks };
}

function card(b, all, f) {
    const k = all.catalog[b.id] || {};
    const area = areaOf(b.id);
    const date = b.state === 'earned' ? dayText(b.earnedAt) : '';
    let tail = '';
    if (b.state === 'earned') {
        const names = b.shownIn.map((s) => { const r = all.registry.find((m) => m.id === s.module); return r ? moduleName(r) : s.module; });
        tail = `<p class="ms-where">You showed it in ${esc(names.join(' + '))}</p>`;
    } else {
        const n = nextFor(b, all, f);
        if (n) tail = `<a class="ms-go" href="${esc(n.row.url)}" data-ms-go="${esc(b.id)}" data-ms-mod="${esc(n.module)}">${esc(goLabel(n.row))} <span aria-hidden="true">→</span></a>`;
    }
    return `<li class="ms-card" data-skill="${esc(b.id)}" data-state="${b.state}" data-area="${area.id}">
        <div class="ms-top">${badgeHTML(b.id, b.state, { size: 72, extraClass: 'sb-night' })}
            <div><p class="ms-status">${esc(statusLine(b, date))}</p><h3>${esc(k.studentName || k.name || b.id)}</h3></div></div>
        <p class="ms-cando">${esc(k.canDo || '')}</p>${tail}</li>`;
}

function draw(host, d) {
    const { all, list, f } = last;
    const earned = all.states.filter((b) => b.state === 'earned').length;
    const onWay = all.states.filter((b) => b.state === 'on-its-way').length;
    const areas = AREAS.filter((a) => list.some((b) => b.area === a.id && b.state !== 'not-yet'));
    if (filter !== 'all' && !areas.some((a) => a.id === filter)) filter = 'all';
    const shown = filter === 'all' ? list : list.filter((b) => b.area === filter);
    const chips = areas.length > 1 ? `<div class="ms-chips" role="group" aria-label="Show skills from">
        <button type="button" class="ms-chip" data-ms-area="all" aria-pressed="${filter === 'all'}">All</button>
        ${areas.map((a) => `<button type="button" class="ms-chip" data-ms-area="${a.id}" aria-pressed="${filter === a.id}">${esc(a.name)}</button>`).join('')}</div>` : '';
    const lede = earned || onWay
        ? `You've shown <b>${plural(earned, 'skill', 'skills')}</b>. <b>${onWay} more</b> ${onWay === 1 ? 'is' : 'are'} on ${onWay === 1 ? 'its' : 'their'} way. Each one shows where to go next.`
        : 'A skill shows here once you get it right the first time in two different lessons.';
    const body = earned || onWay || list.length
        ? `<ul class="ms-grid" role="list" aria-label="My skills">${shown.map((b) => card(b, all, f)).join('')}</ul>`
        : '';
    const empty = !earned && !onWay ? '<p class="ms-empty">Finish a lesson and your first skills show up here.</p>' : '';
    host.innerHTML = `<div class="ms-wrap"><div class="sc-page-h ms-head"><h1 id="sc-skills-t" tabindex="-1">My skills</h1><p>${lede}</p></div>
        ${chips}${empty}${body}
        <p><a class="ms-link" href="/help/#a/skills-and-badges">How skills and badges work</a></p></div>`;
}

/* Draw My skills into `host`. d: window.agDash. */
export async function render(host, d, { focus = false } = {}) {
    if (!host.dataset.wired) {
        host.dataset.wired = '1';
        host.addEventListener('click', (e) => {
            const chip = e.target.closest && e.target.closest('[data-ms-area]');
            if (chip && last) { filter = chip.dataset.msArea; draw(host, d); const again = host.querySelector(`[data-ms-area="${filter}"]`); if (again) again.focus(); return; }
            const go = e.target.closest && e.target.closest('[data-ms-go]');
            if (go) note('badge_next_click', { skill: go.dataset.msGo, moduleId: go.dataset.msMod });
        });
    }
    if (!last) host.innerHTML = '<div class="ms-wrap"><div class="sc-page-h ms-head"><h1 id="sc-skills-t" tabindex="-1">My skills</h1><p>Looking at what you\'ve done…</p></div></div>';
    if (focus) { const h = host.querySelector('h1'); if (h) h.focus({ preventScroll: true }); }
    let all;
    try { all = await loadBadges(); } catch (e) {
        host.innerHTML = '<div class="ms-wrap"><div class="sc-page-h ms-head"><h1 id="sc-skills-t" tabindex="-1">My skills</h1><p>Your skills couldn\'t load just now. Try again in a minute.</p></div></div>';
        return;
    }
    const f = facts(d);
    const near = new Set([...f.assigned, ...f.opened]);
    const list = mySkillsList(all.states, near, all.bySkill);
    last = { all, list, f };
    draw(host, d);
    if (focus) { const h = host.querySelector('h1'); if (h) h.focus({ preventScroll: true }); }
    note('myskills_open', {});
    return { list, states: all.states };
}
