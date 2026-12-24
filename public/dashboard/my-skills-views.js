// THE MY SKILLS PANEL'S THREE VIEWS (AA-206, IC1, design v2.1): what Chart, Growth and Cards draw, and
// one area's skills. Strings only: no DOM, no Firebase and no reading of its own, so
// tests/my-skills.test.mjs draws every view and compares their numbers. my-skills.js puts them on the
// page, one at a time, each inside a try/catch: a view that throws never takes the bar with it.
//
// Every function takes the draw's model, M (my-skills.js model()): c (my-skills-core.js chart()),
// goal, name(id), canDo(id), next(b), finisher; and ui, what the student pressed: ask, range, sel,
// all, line.
//
// STATES are never color alone: gold is earned, half gold is one lesson to go, a solid muted box is
// not yet, and the words are always beside them. The medal here has a solid ring in every state (the
// dashed one, /js/skill-badge.js, stays on My badges and the finish card).
import { AREAS } from '../js/skill-badges-core.js';
import { QUESTIONS, NEED, DAY, answer, growth, months, group, nextMark } from './my-skills-core.js';

export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dayText = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const areaBy = (id) => AREAS.find((a) => a.id === id) || AREAS[0];
const GOLD = '#F2C879', MUTED = '#5B7589';

export function medal(areaId, state, w) {
    const a = areaBy(areaId);
    const won = state === 'earned';
    return `<span class="mk-med" aria-hidden="true"><svg viewBox="4 0 112 ${won ? 140 : 112}" width="${w}" height="${Math.round((w * (won ? 140 : 112)) / 112)}" focusable="false">${won ? `<path d="M40 82L28 134L42 126L50 138L60 96Z" fill="${a.color}"/><path d="M80 82L92 134L78 126L70 138L60 96Z" fill="${a.shade}"/>` : ''}<circle cx="60" cy="56" r="48" fill="none" stroke="${won ? GOLD : MUTED}" stroke-width="10"/>${state === 'on-its-way' ? `<path d="M60 8A48 48 0 0 1 60 104" fill="none" stroke="${GOLD}" stroke-width="10"/>` : ''}<circle cx="60" cy="56" r="39" fill="#FBF6EE"/><image href="/assets/icons/${a.icon}" x="35" y="31" width="50" height="50"/></svg></span>`;
}
const areaMedal = (a, w) => medal(a.area.id, a.done ? 'earned' : a.skills.some((b) => b.state === 'on-its-way') ? 'on-its-way' : 'not-yet', w);
export const pips = (have) => `<span class="mk-pips" aria-hidden="true">${Array.from({ length: NEED }, (_, k) => `<i${k < have ? ' class="y"' : ''}></i>`).join('')}</span>`;
const SEG = { earned: ' e', 'on-its-way': ' h', 'not-yet': '' };
const segs = (a) => `<span class="t" aria-hidden="true">${a.skills.map((b) => `<i class="mk-sg${SEG[b.state]}"></i>`).join('')}</span>`;
const KEY = '<p class="mk-key"><span><i class="mk-sg e"></i>Earned</span><span><i class="mk-sg h"></i>One lesson to go</span><span><i class="mk-sg"></i>Not yet</span></p>';
const words = (b) => (b.state === 'earned' ? `Earned${b.earnedAt ? ` ${dayText(b.earnedAt)}` : ''}` : b.state === 'on-its-way' ? `${b.have} of ${NEED} lessons` : 'Not yet');
// Said after "4 of 7", so a button's name is the words on it and then this.
const andSays = (a) => `<span class="sr"> earned${a.near ? `, ${a.near} one lesson away` : ''}</span>`;
const sentence = (lead, rest) => `<b>${esc(lead)}</b>${rest ? ` ${esc(rest)}` : ''}`;
const chips = (label, attr, all, on) => `<div class="mk-chips" role="group" aria-label="${label}">${all.map(([id, w]) => `<button type="button" class="mk-chip" data-mk-${attr}="${id}" aria-pressed="${id === on}">${esc(w)}</button>`).join('')}</div>`;

/* Right of the tabs: how far to the next mark. */
export function markHTML(c) {
    const m = nextMark(c.earned.length, c.skills.length);
    if (m.all) return '<p class="mk-next"><b>Every skill earned.</b></p>';
    const dots = Array.from({ length: m.at - m.from }, (_, k) => `<i${k < c.earned.length - m.from ? ' class="y"' : ''}></i>`).join('');
    return `<p class="mk-next"><span class="mk-five" aria-hidden="true">${dots}</span><span><b>${m.left} more</b> to reach ${m.at} skills</span></p>`;
}

// ---------------------------------------------------------------- one skill, one area ------
export function lineHTML(b, M, ui) {
    const on = ui.line === b.id;
    let more = '';
    if (on) {
        const n = b.state === 'earned' ? null : M.next(b);
        const mine = M.goal && M.goal.skill === b.id;
        const lesson = n ? `<span class="mk-nx">Next lesson: <a class="mk-link" href="${esc(n.row.url)}" data-name="${esc(n.row.name)}" data-mk-start="${esc(b.id)}" data-mk-mod="${esc(n.module)}">${esc(M.lesson(n.row))}</a></span>` : '';
        const act = b.state === 'earned' ? '<span>This one\'s yours for good.</span>'
            : !n ? '<span>No other lesson checks this one yet.</span>'
                : mine ? `<span>This is your mission right now.</span>${lesson}`
                    : `${M.can(b) ? `<button type="button" class="mk-btn mk-go" data-mk-goal="${esc(b.id)}" data-from="line">Make it my mission</button>` : ''}${lesson}${M.seen && M.can(b) ? '<span>Your teacher can see your mission.</span>' : ''}`;
        more = `<div class="mk-more" id="mk-more"><p>${esc(M.canDo(b.id))}</p>${act}</div>`;
    }
    return `<li><button type="button" class="mk-line" data-mk-line="${esc(b.id)}" aria-expanded="${on}"${on ? ' aria-controls="mk-more"' : ''}><span class="n">${esc(M.name(b.id))}</span>${pips(b.have)}<span class="s">${words(b)}</span></button>${more}</li>`;
}
export function areaHTML(M, ui) {
    const a = M.c.areas.find((x) => x.area.id === ui.area);
    return `<div class="mk-dh"><button type="button" class="mk-btn" data-mk="back"><span aria-hidden="true">‹</span> Back</button><h3 id="mk-view" tabindex="-1">${esc(a.area.name)}: ${a.done} of ${a.total} earned</h3></div>
        ${a.total ? `<ul class="mk-ls" role="list">${a.skills.map((b) => lineHTML(b, M, ui)).join('')}</ul>` : '<p class="mk-ins">Lessons to try. No badges yet.</p>'}`;
}

// ---------------------------------------------------------------- Chart --------------------
function chartView(M, ui) {
    const a = answer(M.c, ui.ask, M.finisher);
    return `<div class="mk-qrow">${chips('Ask the chart', 'ask', QUESTIONS.map((q) => [q.id, q.words]), ui.ask)}<p class="mk-ins">${sentence(a.lead, a.rest)}</p></div>
        <ul class="mk-bars" role="list">${a.order.map((x) => `<li><button type="button" class="mk-row${a.hi.includes(x.area.id) ? ' hi' : ''}" id="mk-a-${x.area.id}" data-mk-area="${x.area.id}">${areaMedal(x, 30)}<span class="n">${esc(x.area.name)}</span>${segs(x)}<span class="c">${x.done} of ${x.total}${andSays(x)}</span></button></li>`).join('')}</ul>${KEY}`;
}

// ---------------------------------------------------------------- Growth -------------------
export const RANGES = [['all', 'Since I started'], ['weeks', 'Last 4 weeks']];
function growthView(M, ui) {
    const e = M.c.earned.length;
    const m = months(M.c.earned);
    return `<div class="mk-qrow">${chips('Show', 'range', RANGES, ui.range)}${e ? '' : '<p class="mk-ins">Get a skill right in two different lessons and your line starts here.</p>'}</div>
        <div class="mk-grow"><div class="mk-stats"><p class="mk-stat" data-n="earned"><b>${e}</b><span>${e === 1 ? 'skill' : 'skills'} earned</span></p><p class="mk-stat" data-n="month"><b>${m.now ? `+${m.now}` : '0'}</b><span>${e ? `in ${m.name}. ${m.beforeName} was ${m.before ? `+${m.before}` : '0'}.` : 'this month'}</span></p></div><div><div class="mk-ch" id="mk-ch"></div>${e ? `<p class="mk-cap" id="mk-cap">${CAP}</p>` : ''}</div></div>
        <div class="mk-ach" role="group" aria-label="See skills by area">${M.c.areas.map((x) => `<button type="button" id="mk-a-${x.area.id}" data-mk-area="${x.area.id}">${areaMedal(x, 28)}<span><b>${esc(x.area.name)}</b> <span class="c">${x.done} of ${x.total}${andSays(x)}</span></span></button>`).join('')}</div>`;
}
export const CAP = 'Press a medal to see what you earned.';
const HIGH = 184, GAP = 44;                  // px; GAP is also the medals' target size
/* The line itself, drawn once its width is known. Every medal is a button over the drawing. */
export function lineChart(M, ui, width) {
    const w = Math.max(240, Math.round(width));
    const g = growth(M.c.earned, { range: ui.range });
    const mark = nextMark(g.total, M.c.skills.length);
    // "My mission" at the mark, only when finishing it is what reaches the mark.
    const ring = M.goal && M.goal.b.state === 'on-its-way' && mark.left === 1;
    const x0 = 30, x1 = w - (ring ? 92 : 24), top = mark.at + (mark.at < 10 ? 1 : mark.at * 0.12);
    const y = (v) => Math.round((HIGH - 26 - (v * (HIGH - 44)) / top) * 10) / 10;
    const X = (t) => Math.round((x0 + ((t - g.t0) / (g.t1 - g.t0)) * (x1 - x0)) * 10) / 10;
    const step = Math.max(1, mark.at <= 6 ? 2 : Math.ceil(mark.at / 15) * 5);
    let o = '';
    for (let v = 0; v < mark.at; v += step) o += `<path d="M${x0} ${y(v)}H${w}" stroke="#fff" opacity=".1"/><text x="${x0 - 9}" y="${y(v) + 5}" text-anchor="end">${v}</text>`;
    o += `<path d="M${x0} ${y(mark.at)}H${w}" stroke="${GOLD}" opacity=".55"/><text class="g" x="${x0 + 4}" y="${y(mark.at) - 7}">${mark.all ? `Every skill: ${mark.at}` : `Next mark: ${mark.at} skills`}</text>`;
    const ticks = w < 420 ? [0, 1] : [0, 1 / 3, 2 / 3, 1];
    const long = g.t1 - g.t0 > 300 * DAY;
    const tick = (t) => (long ? new Date(t).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : dayText(t));
    for (const k of ticks) o += `<text x="${x0 + k * (x1 - x0)}" y="${HIGH - 4}" text-anchor="${k ? 'middle' : 'start'}">${k === 1 ? 'Today' : tick(g.t0 + k * (g.t1 - g.t0))}</text>`;
    const svg = (says, inner) => `<svg viewBox="0 0 ${w} ${HIGH}" width="${w}" height="${HIGH}" role="img" aria-label="${esc(says)}">${o}${inner}</svg>`;
    if (!g.total) return svg('No skills earned yet', `<circle cx="${x0}" cy="${y(0)}" r="6" fill="${GOLD}"/>`);
    let line = `M${x0} ${y(g.base)}`;
    for (const p of g.points) line += `H${X(p.t)}V${y(p.n)}`;
    line += `H${x1}`;
    let end = '';
    if (ring) {
        const gx = w - 34;
        end = `<path d="M${x1} ${y(g.total)}L${gx - 16} ${y(mark.at) + 6}" stroke="${GOLD}" stroke-width="2" opacity=".5"/><circle cx="${gx}" cy="${y(mark.at)}" r="15" fill="#16263A" stroke="${GOLD}" stroke-width="3"/><text class="w" x="${gx}" y="${y(mark.at) + 5}" text-anchor="middle">${mark.at}</text><text x="${gx}" y="${y(mark.at) + 34}" text-anchor="middle">My mission</text>`;
    }
    const from = g.base ? `${g.base} at the start, ` : '';
    const dots = group(g.points, (p) => X(p.t), GAP).map((k) => {
        const a = k.points[0], z = k.points[k.points.length - 1];
        const when = dayText(a.t) === dayText(z.t) ? dayText(z.t) : `${dayText(a.t)} to ${dayText(z.t)}`;
        const names = k.points.map((p) => M.name(p.b.id)).join(', ');
        const says = `${when}: ${names}. That made ${k.n}.`;
        const pic = k.points.length > 1 ? `<span class="k">${k.points.length}</span>` : `<img src="/assets/icons/${areaBy(z.b.area).icon}" alt="" width="18" height="18">`;
        return `<button type="button" class="mk-dot" style="left:${k.x - GAP / 2}px;top:${y(k.n) - GAP / 2}px" data-count="${k.points.length}" data-says="${esc(says)}" aria-label="${esc(says)}"><span>${pic}</span></button>`;
    }).join('');
    return svg(`${from}${g.total} ${g.total === 1 ? 'skill' : 'skills'} earned by today`, `<path d="${line}V${y(0)}H${x0}Z" fill="${GOLD}" opacity=".12"/><path d="${line}" fill="none" stroke="${GOLD}" stroke-width="3" stroke-linejoin="round" data-last="${g.points.length ? g.points[g.points.length - 1].n : g.base}"/>${end}`) + dots;
}

// ---------------------------------------------------------------- Cards --------------------
export const ROWS = 4;
function cardsView(M, ui) {
    const { c } = M;
    const e = c.earned.length, n = c.near.length;
    const says = c.skills.length === e ? ['You\'ve earned every skill.', '']
        : !e && !n ? [`${c.skills.length} skills to go after.`, 'Tap a card to see what\'s in it.']
            : [e ? `${e} ${e === 1 ? 'skill' : 'skills'} earned.` : 'No skills earned yet.', n ? `${n}${e ? ' more' : ''} ${n === 1 ? 'is' : 'are'} one lesson away.` : ''];
    const s = c.areas.find((a) => a.area.id === ui.sel) || c.areas[0];
    return `<p class="mk-ins mk-alone">${sentence(...says)}</p>
        <div class="mk-split"><ul class="mk-tiles" role="list">${c.areas.map((a) => `<li><button type="button" class="mk-tile" data-mk-card="${a.area.id}" aria-pressed="${a === s}"><span class="h"><span class="num">${a.done} <small>of ${a.total}</small>${andSays(a)}</span>${areaMedal(a, 44)}</span><span class="n">${esc(a.area.name)}</span>${segs(a)}</button></li>`).join('')}</ul>
        <div class="mk-side"><h3 id="mk-side">${esc(s.area.name)}</h3>${s.total ? `<ul role="list">${(ui.all ? s.skills : s.skills.slice(0, ROWS)).map((b) => lineHTML(b, M, ui)).join('')}</ul>` : '<p>Lessons to try. No badges yet.</p>'}${s.total > ROWS ? `<button type="button" class="mk-btn" data-mk="all" aria-expanded="${!!ui.all}">${ui.all ? 'Show fewer' : `Show all ${s.total}`}</button>` : ''}</div></div>${KEY}`;
}

export const DRAW = { chart: chartView, growth: growthView, cards: cardsView };
