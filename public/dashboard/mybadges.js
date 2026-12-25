// SKILL BADGES, THE FIRST SECTION OF MY BADGES (AA-154, BD1; was AA-141's My skills page, design
// "Skill badges v1.0", approved by William 2026-12-19). The page is /dashboard/#badges: its heading,
// the Milestone badges section and the old #skills redirect are /dashboard/showcase.js. This file
// draws only the skill badges, into #sc-skills, on the dashboard's night theme. Loaded by
// showcase.js only when the page opens; drawn from the student's own answers (/js/skill-badges.js),
// so it works the same saved or not (an unsaved student's badges live on their account on this
// device, like their progress). Students only: a teacher keeps Mission Control's Skills card.
//
// GUARDRAIL (Curriculum & Learning Science): a skill badge is earned only by proof, first-try right
// answers (/js/skill-badges-core.js). Nothing here reads a finish, a score or a milestone.
//
//   lede     y counts only skills that can be earned (two lessons check them), plus any already
//            earned (AA-206), the same count as the My skills bar on Home.
//            "x of y earned. Get a skill right on the first try in two different lessons to earn its badge. You keep it for good."
//   chips    All, then only the areas this student has a badge in (pills, 44 px, aria-pressed)
//   grid     earned (newest first), on its way (newest first), then at most 4 Not yet from modules
//            their class has or they opened. Each card: the badge, the status line, the skill's
//            student name, its Can-Do line, how it's earned (where it was shown, or what's left)
//            and, when not earned, ONE "[Start/Play] [module] →" button to the next item that
//            would count (derive.js nextForSkill: their teacher's assignment first). Nothing is
//            locked behind a badge.
//   empty    "Finish a lesson and your first skills show up here."
// Records myskills_open (the event keeps its AA-141 name: it now means "opened My badges") and
// badge_next_click { skill, moduleId } with Telemetry.note() (one event, no visit: the dashboard is
// not a module).
import { mySkillsList, AREAS, areaOf, earnableSkills, countable, secondChance } from '/js/skill-badges-core.js';
import { loadBadges, loadQuestions, nextFor, goLabel, moduleName } from '/js/skill-badges.js';
import { badgeHTML, statusLine } from '/js/skill-badge.js';
import { studentFacts as facts } from '/dashboard/my-skills-core.js';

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

function card(b, all, f) {
    const k = all.catalog[b.id] || {};
    const area = areaOf(b.id);
    const date = b.state === 'earned' ? dayText(b.earnedAt) : '';
    let tail = '';
    if (b.state === 'earned') {
        const names = b.shownIn.map((s) => { const r = all.registry.find((m) => m.id === s.module); return r ? moduleName(r) : s.module; });
        tail = `<p class="ms-where">Earned in ${esc(names.join(' + '))}</p>`;
    } else {
        const n = nextFor(b, all, f);
        const c = secondChance(b, all);       // AA-208: the question itself opens on Home
        tail = `<p class="ms-how">${b.state === 'on-its-way' ? `Right ${b.shownIn[0].second ? '' : 'on the first try '}in 1 of 2 lessons. One more earns the badge.` : 'Get it right on the first try in 2 different lessons.'}</p>`;
        if (n) tail += `<a class="ms-go" href="${esc(n.row.url)}" data-ms-go="${esc(b.id)}" data-ms-mod="${esc(n.module)}">${esc(goLabel(n.row))} <span aria-hidden="true">→</span></a>`;
        if (c && c.left) tail += `<p class="ms-how">${c.ready ? 'A new question for this one is ready in My skills, on Home.' : 'A new question for this one opens tomorrow in My skills, on Home.'}</p>`;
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
        ? `<b>${earned} of ${countable(all.states, earnableSkills(all.registry, all.catalog)).length}</b> earned. Get a skill right on the first try in two different lessons to earn its badge. You keep it for good.`
        : '';
    const body = earned || onWay || list.length
        ? `<ul class="ms-grid" role="list" aria-label="Skill badges">${shown.map((b) => card(b, all, f)).join('')}</ul>`
        : '';
    const empty = !earned && !onWay ? '<p class="ms-empty">Finish a lesson and your first skills show up here.</p>' : '';
    host.innerHTML = `${lede ? `<p class="bd-lede">${lede}</p>` : ''}${chips}${empty}${body}`;
}

/* Draw the skill badges into `host`. d: window.agDash. */
export async function render(host, d) {
    if (!host.dataset.wired) {
        host.dataset.wired = '1';
        host.addEventListener('click', (e) => {
            const chip = e.target.closest && e.target.closest('[data-ms-area]');
            if (chip && last) { filter = chip.dataset.msArea; draw(host, d); const again = host.querySelector(`[data-ms-area="${filter}"]`); if (again) again.focus(); return; }
            const go = e.target.closest && e.target.closest('[data-ms-go]');
            if (go) note('badge_next_click', { skill: go.dataset.msGo, moduleId: go.dataset.msMod });
        });
    }
    // AA-192: a skill badge is proof from recorded answers. With activity tracking off none are
    // kept, so there is nothing to show and nothing to work toward: say so, plainly.
    const core = window.AuthCore;
    if (core && core.activityAllowed && !(await core.activityAllowed())) {
        host.innerHTML = '<p class="bd-lede">Skill badges aren\'t available right now. You can still play every lesson.</p>';
        return;
    }
    if (!last) host.innerHTML = '<p class="bd-lede">Looking at what you\'ve done…</p>';
    let all;
    try { all = await loadBadges(); all.questions = await loadQuestions(all); } catch (e) {
        host.innerHTML = '<p class="bd-lede">Your skill badges couldn\'t load just now. Try again in a minute.</p>';
        return;
    }
    const f = facts(d);
    const near = new Set([...f.assigned, ...f.opened]);
    const list = mySkillsList(all.states, near, all.bySkill);
    last = { all, list, f };
    draw(host, d);
    note('myskills_open', {});
    return { list, states: all.states };
}
