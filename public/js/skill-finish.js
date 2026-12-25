// THE MOMENT A SKILL IS SHOWN (AA-141, SB1, design "Skill badges v1.0", approved 2026-12-19).
// Loaded by /js/telemetry.js complete() on a page with a [data-skill-finish] slot: the labs' end
// screen (/jsh/shared/lab-end.js), the four Challenges' results, an Estampa's end. It reads the
// student's own answers (/js/skill-badges.js) and fills the slot:
//
//   - a finish that EARNS a skill: one cream card (#FBF6EE, border #E8DFCE): the badge (a gentle
//     rise, none under reduced motion), "Badge earned · [area]", the skill's name (Gelasio),
//     its Can-Do line, a short line from Jodi (she names what they did, never grades), "Earned in:
//     [module, step] · [module, step]", and two buttons: See my badges (the one action, orange)
//     and Keep going (outline). Two or more earned in one finish: "N badges earned!" with
//     each badge. One card per finish at most.
//   - a finish that moves a skill to On its way: one quiet line, "On its way: [skill]. One more:
//     [module]."
//
// "This finish" (skill-badges-core.js finishNews): the earning moment is in this module and was
// answered in this visit. Never for a teacher, never in Present mode (the class's answers are not
// the student's). Records badge_earned { skill } once per skill on this device (a re-render or a
// second finish screen never counts it twice) and badge_next_click { skill, moduleId }.
import { finishNews, areaOf, NEED } from '/js/skill-badges-core.js';
import { loadBadges, nextFor, moduleName } from '/js/skill-badges.js';
import { badgeHTML } from '/js/skill-badge.js';

const TOLD_KEY = 'ag_badges_told';
const WAIT_MS = 1500;   // the last answer's own write is usually still on its way
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let done = false;

function presenting() {
    try {
        const q = new URLSearchParams(location.search);
        const m = (q.get('mode') || '').toLowerCase();
        return m === 'presentar' || m === 'class' || q.get('present') === '1' || location.hash === '#present'
            || document.body.classList.contains('present') || document.documentElement.classList.contains('presentar');
    } catch (e) { return false; }
}
function told() { try { return new Set(JSON.parse(localStorage.getItem(TOLD_KEY) || '[]')); } catch (e) { return new Set(); } }
function remember(ids) {
    try { const s = told(); ids.forEach((i) => s.add(i)); localStorage.setItem(TOLD_KEY, JSON.stringify([...s].slice(-200))); } catch (e) { /* storage blocked */ }
}

/* Where it was shown, in words: "Privacy & Security, Case 3", "Digital Decisions, scenario 12",
   or an Estampa's name. */
export function placeName(s, all) {
    const row = all.registry.find((m) => m.id === s.module);
    const meta = all.moduleData[s.module];
    const name = row ? moduleName(row) : s.module;
    if (s.second) return `${name}, a new question`;   // AA-208: a second chance
    if (!meta || !/^\d+$/.test(s.key)) return name;
    return meta.kind === 'challenge' ? `${name}, scenario ${Number(s.key) + 1}` : `${name}, Case ${Number(s.key) + 1}`;
}

/* Jodi names what they did; she never grades. */
export function jodiLine(b, all) {
    const there = all.registry.find((m) => m.id === b.shownIn[0].module);
    if (b.shownIn[0].second) return `You went back for ${there ? there.name : 'an earlier lesson'}, and here you made the strong call the first time. That's not luck, honey. That's you.`;
    return `You made the strong call the first time, in ${there ? there.name : 'an earlier lesson'} and again here. That's not luck, honey. That's you.`;
}

function cardHTML(news, all) {
    const one = news.length === 1;
    const b = news[0];
    const k = all.catalog[b.id] || {};
    const area = areaOf(b.id);
    const badges = news.map((x) => badgeHTML(x.id, 'earned', { size: one ? 96 : 72 })).join('');
    const rise = window.AG_REDUCED_MOTION ? '' : ' sf-rise';
    const body = one
        ? `<p class="sf-kicker" style="color:${area.shade}">Badge earned · ${esc(area.name)}</p>
           <h3 class="sf-name" id="sf-title" tabindex="-1">Badge earned: ${esc(k.studentName || k.name || b.id)}!</h3>
           <p class="sf-cando">${esc(k.canDo || '')}</p>
           <p class="sf-jodi"><span class="sr">Jodi: </span>${esc(jodiLine(b, all))}</p>
           <p class="sf-where">Earned in: ${b.shownIn.map((s) => esc(placeName(s, all))).join(' · ')}</p>`
        : `<p class="sf-kicker">Badges earned</p>
           <h3 class="sf-name" id="sf-title" tabindex="-1">${news.length} badges earned!</h3>
           <ul class="sf-list">${news.map((x) => { const kk = all.catalog[x.id] || {}; return `<li><b>${esc(kk.studentName || kk.name || x.id)}</b> · ${esc(areaOf(x.id).name)}: ${esc(kk.canDo || '')}</li>`; }).join('')}</ul>
           <p class="sf-where">Earned in: ${esc(placeName(news[0].shownIn[NEED - 1], all))}, and before that in other lessons.</p>`;
    return `<section class="sf-card" aria-labelledby="sf-title" data-sf-card>
        <div class="sf-badges${rise}">${badges}</div>${body}
        <div class="sf-btns"><a class="sf-btn go" href="/dashboard/#badges" data-sf-see>See my badges</a><button type="button" class="sf-btn ghost" data-sf-keep>Keep going</button></div>
    </section>`;
}

function lineHTML(list, all) {
    return list.map((b) => {
        const k = all.catalog[b.id] || {};
        const n = nextFor(b, all);
        const more = n ? ` One more: <a href="${esc(n.row.url)}" data-sf-next="${esc(b.id)}" data-sf-mod="${esc(n.module)}">${esc(moduleName(n.row))}</a>.` : '';
        return `<p class="sf-line">On its way: <b>${esc(k.studentName || k.name || b.id)}</b>.${more}</p>`;
    }).join('');
}

function ensureCss() {
    if (document.querySelector('link[href^="/assets/css/skill-badge.css"]')) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/css/skill-badge.css'; document.head.appendChild(l);
}

function track(name, meta) { try { if (window.Telemetry) window.Telemetry.track(name, meta); } catch (e) { /* never breaks the finish */ } }

/* Fill the slot for this finish. Exported for tests; `opts.all` skips the reads. */
export async function onFinish({ module, since, slot, all: given, wait = WAIT_MS } = {}) {
    if (done || presenting() || !module) return null;
    const visitStart = since != null ? since : Math.round(performance.timeOrigin || (Date.now() - performance.now()));
    try {
        const c = window.AuthCore;
        const u = c && c.auth && c.auth.currentUser;
        if (c && c.activityAllowed && !(await c.activityAllowed(u))) return null;   // AA-192: no answers recorded, no badges
        if (u && !u.isAnonymous && c.getAccount) { const a = await c.getAccount(u.uid).catch(() => null); if (a && a.role === 'teacher') return null; }
    } catch (e) { /* a student */ }
    if (wait) await new Promise((r) => setTimeout(r, wait));
    // After the wait: the page has drawn its end screen by now.
    const el = slot || document.querySelector('[data-skill-finish]');
    if (!el) return null;
    let all;
    try { all = given || await loadBadges(); } catch (e) { console.warn('[SkillFinish] badges unavailable', e); return null; }
    // Registry id: the module's telemetry slug may differ (a Challenge's slug, e.g. digital-decisions).
    const id = all.moduleData && !all.registry.some((m) => m.id === module)
        ? (Object.values(all.moduleData).find((m) => m.slug === module) || {}).id || module : module;
    const news = finishNews(all.states, id, visitStart);
    const already = told();
    const earned = news.earned.filter((b) => !already.has(b.id));
    if (!earned.length && !news.onItsWay.length) return { earned: [], onItsWay: [] };
    done = true;
    ensureCss();
    el.innerHTML = (earned.length ? cardHTML(earned, all) : '') + lineHTML(news.onItsWay, all);
    el.hidden = false;
    earned.forEach((b) => track('badge_earned', { skill: b.id }));
    remember(earned.map((b) => b.id));
    el.addEventListener('click', (e) => {
        const keep = e.target.closest && e.target.closest('[data-sf-keep]');
        if (keep) { const card = el.querySelector('[data-sf-card]'); if (card) card.remove(); return; }
        const nx = e.target.closest && e.target.closest('[data-sf-next]');
        if (nx) track('badge_next_click', { skill: nx.dataset.sfNext, moduleId: nx.dataset.sfMod });
    });
    return { earned, onItsWay: news.onItsWay };
}
