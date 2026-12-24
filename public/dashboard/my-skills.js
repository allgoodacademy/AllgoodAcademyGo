// THE MY SKILLS BAR (AA-206, IC1): the cream bar under the hero on a student's Home, and the panel
// it opens in place. Design "I Can panel v1.2", the slim bar, approved by William 2026-12-24. It
// replaced the "My badges" link there; My badges is still in the avatar menu, on Profile and as
// "See my badges" in the panel. The rules (what counts, the order goals are offered in, the
// words) are /dashboard/my-skills-core.js, over the same read My badges and the lesson tiles use
// (/dashboard/skill-tiles.js load()). Loaded by showcase.js the first time a student's Home draws.
//
//   the bar    no skills yet  bulb, "What do you want to be able to say?", three skills, More
//              has skills     small boxes, "I can say 4 things now", My skills
//              has a goal     the badge, the canDo line, "My goal, 1 of 2 lessons", Start, My skills
//              missed it      "Not there yet, and that's okay. Here's another way.", the other lesson
//              earned         "Now you can say it:", once, then the goal is cleared
//   the panel  the chart (a row an area, a box a skill) > one area's lines > one line's lessons;
//              or the pick view, three goals at a time. One of them on screen at a time.
//
// THE GOAL is one skill id and when it was picked: users/{uid}.skillGoal = { skill, at }
// (AuthCore.setSkillGoal, firestore.rules skillGoalOk). Never typed text. Their class's teacher
// can see it, so the bar and the pick view say so, only to a student who is in a class.
// ACTIVITY TRACKING OFF (this browser, or the account): the goal stays in this browser
// (ag_skill_goal), nothing is written to the profile and no event is sent. A teacher looking at
// the student side (aa_asstu) is kept off the record the same way.
//
// EVENTS (Telemetry.note, one event each, no visit; docs/data-dictionary.md): skills_bar_show
// (once per visit), skills_bar_open, goal_set, goal_start, goal_earned, goal_cleared.
import * as ST from '/dashboard/skill-tiles.js';
import { nextFor, moduleName } from '/js/skill-badges.js';
import { badgeStates } from '/js/skill-badges-core.js';
import { badgeHTML, statusLine } from '/js/skill-badge.js';
import { studentFacts, chart, boxes, finishesAll, insight, lessonsFor, goalOrder, picks, readGoal, missedSince, canStillEarn, goalable, PICKS, NEED } from '/dashboard/my-skills-core.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const OPEN_KEY = 'ag_skills_bar';            // '1' while the bar is left open, on this device only
const GOAL_KEY = 'ag_skill_goal';            // the goal, only while activity tracking is off
const SEEN_KEY = 'ag_skills_bar_seen';       // skills_bar_show went out this visit (sessionStorage)
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const put = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
const asTeacherLook = () => { try { return sessionStorage.getItem('aa_asstu') === '1'; } catch (e) { return false; } };

let host = null;
let H = null;                // showcase.js's helpers: { d(), announce(text), label(id) }
let open = get(OPEN_KEY) === '1';
let view = 'map';            // 'map' | 'area' | 'pick'
let areaId = '';
let lineId = '';             // the line that is open in the area view
let page = 0;                // which three goals the pick view shows
let picking = false;         // the pick view was asked for (a new student's panel opens on it)
let seeAll = false;          // a new student asked for the chart instead
let won = null;              // the goal earned since last time, shown for this visit
let allowed = false;         // AuthCore.activityAllowed(), asked before every draw
let M = null;                // this draw's model
let html = '';

const offRecord = () => !allowed || asTeacherLook();
function note(name, meta = {}) {
    if (offRecord()) return Promise.resolve(false);
    const go = () => { try { return Promise.resolve(window.Telemetry.note(name, meta)).catch(() => false); } catch (e) { return Promise.resolve(false); } };
    return window.Telemetry && window.Telemetry.note ? go() : import('/js/telemetry.js').then(go).catch(() => false);
}

// ---------------------------------------------------------------- the goal, stored ---------
function storedGoal(d) {
    if (!offRecord()) return (d.profile || {}).skillGoal || null;
    try { const g = JSON.parse(get(GOAL_KEY) || 'null'); return g && g.uid === (d.uid || '') ? g : null; } catch (e) { return null; }
}
async function storeGoal(d, skill) {
    if (offRecord()) { put(GOAL_KEY, skill ? JSON.stringify({ uid: d.uid || '', skill, at: Date.now() }) : null); return true; }
    const before = (d.profile || {}).skillGoal || null;
    if (d.profile) { if (skill) d.profile.skillGoal = { skill, at: Date.now() }; else delete d.profile.skillGoal; }
    try {
        if (await window.AuthCore.setSkillGoal(skill)) return true;
    } catch (e) { console.warn('[MySkills] goal not saved', e && e.code); }
    if (d.profile) { if (before) d.profile.skillGoal = before; else delete d.profile.skillGoal; }
    return false;
}
async function setGoal(skill, from) {
    const d = H.d();
    if (!M || !goalable(skill, M.all.catalog)) return;
    const was = M.goal ? M.goal.skill : '';
    won = null; page = 0;
    close(false);
    const saving = storeGoal(d, skill);
    draw();
    const start = host.querySelector('.mk-act .mk-go') || host.querySelector('#mk-toggle');
    if (start) start.focus({ preventScroll: true });
    H.announce(`Goal set: ${name(skill)}`);
    if (await saving) note('goal_set', { skill, from, ...(was && was !== skill ? { source: was } : {}) });
    else { draw(); H.announce('Your goal couldn\'t be saved just now. Try again in a minute.'); }
}
async function clearGoal() {
    const was = M.goal && M.goal.skill;
    if (!was) return;
    const saving = storeGoal(H.d(), null);
    draw('mk-view');
    H.announce('Goal removed.');
    if (await saving) note('goal_cleared', { skill: was }); else draw();
}

// ---------------------------------------------------------------- the model ----------------
const cat = (id) => (M && M.all.catalog[id]) || {};
const name = (id) => cat(id).studentName || cat(id).name || id;
const canDo = (id) => cat(id).canDo || name(id);

function model(d) {
    let all = ST.badges();
    // Tracking off: no answers are kept, so there is nothing to count. Every skill reads Not yet.
    if (!allowed) all = { ...all, firstTries: [], answered: new Set(), states: badgeStates({ registry: all.registry, catalog: all.catalog }) };
    const f = studentFacts(d);
    const c = chart(all);
    const goal = readGoal(storedGoal(d), all);
    return { all, f, c, goal, off: !allowed, seen: f.inClass && !offRecord() };
}
const nextLesson = (b) => nextFor(b, M.all, M.f);

// ---------------------------------------------------------------- pieces -------------------
const said = (id) => `\u201C${esc(canDo(id))}\u201D`;
const goLink = (n, skill, cls = 'mk-go') => `<a class="mk-btn ${cls}" href="${esc(n.row.url)}" data-name="${esc(n.row.name)}" data-mk-start="${esc(skill)}" data-mk-mod="${esc(n.module)}">Start ${esc(moduleName(n.row))}</a>`;
const box = (state, area) => `<i class="mk-box ${state}" style="--mk-a:${area.shade}"></i>`;
const NEUTRAL = { shade: '#2D6473' };
const toggle = (words, cls = '') => `<button type="button" class="mk-btn${cls}" id="mk-toggle" aria-expanded="${open}" aria-controls="mk-panel">${open ? 'Close' : words}</button>`;
const OFF_SAYS = 'Skill badges aren\'t available right now. You can still pick a goal and play every lesson.';
const TEACHER_SEES = 'Your teacher can see this.';

function barHTML() {
    const { goal, c, off } = M;
    const bulb = '<img class="mk-bulb" src="/assets/brand/allgood-lightbulb.svg" alt="" width="38" height="38">';
    const lay = (state, pic, words, act) => `<div class="mk-bar" data-state="${state}"><div class="mk-pic" aria-hidden="true">${pic}</div><div class="mk-say">${words}</div><div class="mk-act">${act}</div></div>`;
    if (won) {
        return lay('won', badgeHTML(won.skill, 'earned', { size: 56 }),
            `<p class="s">Now you can say it:</p><p class="t">${said(won.skill)}</p><p class="s">You got it right on the first try in ${won.b.shownIn.map((s) => esc(modName(s.module))).join(' and ')}. It's yours to keep.</p>`,
            `<button type="button" class="mk-btn mk-go" data-mk="pick">Pick my next one</button>${toggle('See all my skills')}`);
    }
    if (goal) {
        const medal = badgeHTML(goal.skill, goal.b.state, { size: 40 });
        const n = nextLesson(goal.b);
        const steps = `<span class="mk-two" aria-hidden="true">${[0, 1].map((k) => box(k < goal.b.have ? 'full' : 'none', NEUTRAL)).join('')}</span>`;
        const mine = off ? 'My goal, kept on this device' : `My goal, ${goal.b.have} of ${NEED} lessons`;
        const line = `<p class="t">${said(goal.skill)}</p><p class="s">${mine} ${off ? '' : steps}${M.seen ? `<span class="mk-see">${TEACHER_SEES}</span>` : ''}</p>`;
        if (!n) return lay('stuck', medal, `${line}<p class="s">No other lesson checks this one yet.</p>`, `<button type="button" class="mk-btn mk-go" data-mk="pick">Pick another goal</button>${toggle('My skills')}`);
        if (missedSince(goal, M.all)) return lay('missed', medal, `<p class="s"><b>Not there yet, and that's okay. Here's another way.</b></p>${line}`, goLink(n, goal.skill) + toggle('My skills'));
        return lay('goal', medal, line, goLink(n, goal.skill) + toggle('My skills'));
    }
    const e = c.earned.length;
    const w = c.near.length;
    if (!e && !w) {
        const three = goalOrder(M.all, M.f).slice(0, PICKS);
        return lay('new', bulb, `<p class="t">What do you want to be able to say?</p><p class="s">Pick one and we'll show you the lesson.${M.seen ? ' Your teacher can see your goal.' : ''}</p>`,
            `<ul class="mk-pills" role="list" aria-label="Skills to pick from">${three.map((b) => `<li><button type="button" class="mk-btn mk-pill" data-mk-goal="${esc(b.id)}" data-from="bar">${esc(name(b.id))}</button></li>`).join('')}</ul>${toggle('More')}`);
    }
    const n = boxes(e, w);
    const dots = `<span class="mk-dots">${[...c.earned.slice(0, n.full).map((b) => box('full', areaFor(b))), ...c.near.slice(0, n.half).map((b) => box('half', areaFor(b)))].join('')}</span>`;
    const words = e ? `<p class="t">I can say ${e} ${e === 1 ? 'thing' : 'things'} now</p>${w ? `<p class="s">${w} more ${w === 1 ? 'is' : 'are'} one lesson away</p>` : ''}`
        : '<p class="t">One lesson from my first one</p>';
    return lay('has', dots, words, toggle('My skills'));
}
const areaFor = (b) => (M.c.areas.find((a) => a.area.id === b.area) || { area: NEUTRAL }).area;
const modName = (id) => { const r = M.all.registry.find((m) => m.id === id); return r ? moduleName(r) : id; };

const STATE_BOX = { earned: 'full', 'on-its-way': 'half', 'not-yet': 'none' };
function mapHTML() {
    const { c, goal, all, f } = M;
    const fin = finishesAll(c.near, all, f);
    const rows = c.areas.map(({ area, skills, done, total }) => {
        const of = (s) => skills.filter((b) => b.state === s);
        const inOrder = [...of('earned'), ...of('on-its-way'), ...of('not-yet')];
        if (!total) return `<li><p class="mk-row mk-none"><img src="/assets/icons/${area.icon}" alt="" width="24" height="24"><span class="n">${esc(area.name)}</span><span class="b">Lessons to try. No badges yet.</span></p></li>`;
        const way = of('on-its-way').length;
        return `<li><button type="button" class="mk-row" id="mk-a-${area.id}" data-mk-area="${area.id}"><img src="/assets/icons/${area.icon}" alt="" width="24" height="24"><span class="n">${esc(area.name)}</span><span class="b" aria-hidden="true">${inOrder.map((b) => box(STATE_BOX[b.state], area)).join('')}</span><span class="c">${done} of ${total}</span>${way ? `<span class="sr">, ${way} on ${way === 1 ? 'its' : 'their'} way</span>` : ''}<span class="mk-chev" aria-hidden="true">›</span></button></li>`;
    }).join('');
    return `<div class="mk-top"><p class="mk-ins" id="mk-view" tabindex="-1">${esc(M.off ? OFF_SAYS : insight(c, fin ? moduleName(fin) : ''))}</p>
            <button type="button" class="mk-btn" data-mk="pick">${goal ? 'Change my goal' : 'Help me pick a goal'}</button></div>
        <ul class="mk-rows" role="list">${rows}</ul>
        <div class="mk-foot"><p class="mk-key"><span>${box('full', NEUTRAL)} I can say it</span><span>${box('half', NEUTRAL)} One lesson to go</span><span>${box('none', NEUTRAL)} Not yet</span></p>${badgesLink()}</div>`;
}
const badgesLink = () => '<a class="mk-link" href="#badges" data-sc-view="badges">See my badges</a>';

function areaHTML() {
    const a = M.c.areas.find((x) => x.area.id === areaId);
    return `<button type="button" class="mk-link" data-mk="map"><span aria-hidden="true">‹</span> All my skills</button>
        <h3 class="mk-h" id="mk-view" tabindex="-1">${esc(a.area.name)}</h3><p class="mk-sub">Tap a line to see how you get to say it.</p>
        <ul class="mk-lines" role="list">${a.skills.map((b) => {
        const on = b.id === lineId;
        return `<li><button type="button" class="mk-line" data-mk-line="${esc(b.id)}" aria-expanded="${on}"${on ? ' aria-controls="mk-more"' : ''}>${badgeHTML(b.id, b.state, { size: 36 })}<span class="n">${esc(canDo(b.id))}</span><span class="st">${b.state === 'earned' ? 'I can say it' : esc(statusLine(b))}</span></button>${on ? moreHTML(b) : ''}</li>`;
    }).join('')}</ul>`;
}
function moreHTML(b) {
    const ls = lessonsFor(b, M.all, M.f, nextFor);
    const could = canStillEarn(b, M.all.registry, M.all.answered);
    const isGoal = M.goal && M.goal.skill === b.id;
    const todo = ['Learn it and show it here', 'Then show it again here'];
    const steps = ls.map((l, k) => `<li>${box(l.done ? 'full' : 'none', areaFor(b))}<span><b>${esc(moduleName(l.row))}</b><small>${l.done ? 'Right on the first try' : b.have ? 'Show it once more here' : todo[k]}</small></span></li>`).join('');
    const next = ls.find((l) => !l.done);
    let act = '';
    if (b.state !== 'earned') {
        // A lesson that can still count toward it gets a Start; it can be a goal only while the badge is in reach.
        act = !next ? '<p class="mk-sub">No other lesson checks this one yet.</p>'
            : `<div class="mk-act">${goLink(next, b.id, 'mk-solid')}${isGoal ? '<p class="mk-is">This is my goal.</p>' : !could ? '' : `<button type="button" class="mk-btn" data-mk-goal="${esc(b.id)}" data-from="line">Make this my goal</button>`}</div>${!isGoal && could && M.seen ? '<p class="mk-sub">Your teacher can see your goal.</p>' : ''}`;
    }
    return `<div class="mk-more" id="mk-more"><ol class="mk-steps" role="list">${steps}</ol>${act}</div>`;
}

function pickHTML() {
    const { c, goal } = M;
    const fresh = !c.earned.length && !c.near.length;
    const order = goalOrder(M.all, M.f, goal ? goal.skill : '');
    const three = picks(order, page);
    const cards = three.map((b) => {
        const n = nextLesson(b);
        const bits = H.label(n.module);
        const mins = bits.minutes ? (/^about/i.test(bits.minutes) ? bits.minutes.toLowerCase() : `about ${bits.minutes}`) : '';
        return `<li class="mk-card"><div class="mk-ct">${badgeHTML(b.id, b.state, { size: 40 })}<h4 id="mk-c-${esc(b.id)}">${said(b.id)}</h4></div>
            <p>${b.have ? 'One lesson to go: ' : 'Starts with '}<b>${esc(moduleName(n.row))}</b>${[bits.kind === 'Challenge' ? '' : bits.kind, mins].filter(Boolean).map((x) => `, ${esc(x)}`).join('')}</p>
            <button type="button" class="mk-btn" data-mk-goal="${esc(b.id)}" data-from="pick" aria-describedby="mk-c-${esc(b.id)}">I want to say this</button></li>`;
    }).join('');
    return `<button type="button" class="mk-link" data-mk="map"><span aria-hidden="true">‹</span> ${fresh ? 'See every skill' : 'All my skills'}</button>
        <h3 class="mk-h" id="mk-view" tabindex="-1">What do you want to be able to say?</h3>
        ${M.off ? `<p class="mk-sub">${OFF_SAYS}</p>` : ''}
        ${M.seen ? '<p class="mk-sub">Your teacher can see your goal.</p>' : ''}
        ${three.length ? `<ul class="mk-cards" role="list">${cards}</ul>` : '<p class="mk-sub">There are no more skills to pick right now. New lessons add more.</p>'}
        <div class="mk-act">${order.length > PICKS ? '<button type="button" class="mk-btn" data-mk="others">Show me 3 others</button>' : ''}${goal ? '<button type="button" class="mk-link" data-mk="clear">Remove my goal</button>' : ''}</div>`;
}
function panelHTML() {
    const fresh = !M.c.earned.length && !M.c.near.length && !M.goal && !won;
    if (picking || (fresh && !seeAll && view !== 'area')) return pickHTML();
    return view === 'area' && M.c.areas.some((a) => a.area.id === areaId) ? areaHTML() : mapHTML();
}

// ---------------------------------------------------------------- drawing ------------------
function draw(focusId = '') {
    const d = H.d();
    M = ST.badges() ? model(d) : null;
    let out;
    if (!M) out = '<section class="mk" aria-label="My skills"><div class="mk-bar" data-state="failed"><div class="mk-say"><p class="s">Your skills couldn\'t load just now. Try again in a minute.</p></div></div></section>';
    else {
        // The goal was earned since they were last here: say so for this visit, and clear it.
        if (M.goal && M.goal.b.state === 'earned' && H.onScreen()) {
            won = M.goal; M.goal = null;
            const { skill } = won;
            storeGoal(d, null).then((ok) => { if (ok) note('goal_earned', { skill }); });
        }
        out = `<section class="mk" aria-labelledby="mk-h"><h2 class="sr" id="mk-h">What I can say so far</h2>${barHTML()}<div class="mk-panel" id="mk-panel"${open ? '' : ' hidden'}>${open ? panelHTML() : ''}</div></section>`;
    }
    host.dataset.ready = '1';
    if (out !== html) {
        // A redraw keeps focus where it was: the same control, found again by what it does.
        const a = host.contains(document.activeElement) ? document.activeElement : null;
        const at = a && (a.id ? `#${a.id}` : ['mk', 'mkGoal', 'mkLine', 'mkStart'].filter((k) => a.dataset[k]).map((k) => `[data-${k.replace(/[A-Z]/g, (x) => `-${x.toLowerCase()}`)}="${CSS.escape(a.dataset[k])}"]`)[0]);
        html = out;
        host.innerHTML = out;
        const again = !focusId && at && host.querySelector(at);
        if (again) again.focus({ preventScroll: true });
    }
    if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus({ preventScroll: true }); if (el.scrollIntoView && el.getBoundingClientRect().top < 80) el.scrollIntoView({ block: 'center' }); } }
}
function close(redraw = true) {
    open = false; view = 'map'; lineId = ''; picking = false; seeAll = false; page = 0;
    put(OPEN_KEY, null);
    if (redraw) draw('mk-toggle');
}
function openTo(what) {
    const was = open;
    open = true;
    put(OPEN_KEY, '1');
    picking = what === 'pick';
    if (!was) note('skills_bar_open');
    draw('mk-view');
}

function onClick(e) {
    const t = e.target.closest('#mk-toggle, [data-mk], [data-mk-goal], [data-mk-area], [data-mk-line], [data-mk-start]');
    if (!t || !M) return;
    if (t.dataset.mkStart) { onStart(e, t); return; }
    if (t.dataset.mkGoal) { setGoal(t.dataset.mkGoal, t.dataset.from); return; }
    if (t.dataset.mkArea) { view = 'area'; areaId = t.dataset.mkArea; lineId = ''; draw('mk-view'); return; }
    if (t.dataset.mkLine) { lineId = lineId === t.dataset.mkLine ? '' : t.dataset.mkLine; draw(); return; }
    if (t.id === 'mk-toggle') { if (open) close(); else openTo('map'); return; }
    if (t.dataset.mk === 'pick') { page = 0; openTo('pick'); return; }
    if (t.dataset.mk === 'map') {
        const from = view === 'area' && !picking ? `mk-a-${areaId}` : 'mk-view';
        picking = false; seeAll = true; view = 'map'; lineId = '';
        draw(from);
        return;
    }
    if (t.dataset.mk === 'others') {
        page += 1;
        draw();
        const order = goalOrder(M.all, M.f, M.goal ? M.goal.skill : '');
        H.announce(`Three others: ${picks(order, page).map((b) => name(b.id)).join(', ')}`);
        return;
    }
    if (t.dataset.mk === 'clear') clearGoal();
}
// goal_start leaves with the page: a plain click waits for it, 0.8 s at the very most (as the
// landing lead's launch does, index.html).
function onStart(e, a) {
    if (!M.goal || M.goal.skill !== a.dataset.mkStart) return;
    const sent = note('goal_start', { skill: a.dataset.mkStart, moduleId: a.dataset.mkMod });
    if (offRecord() || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    Promise.race([sent, new Promise((r) => setTimeout(r, 800))]).then(() => { window.location.href = a.href; });
}

/* Draw the bar into `el`. `helpers`: d() window.agDash, announce(text), label(moduleId) ->
   { kind, minutes }, onScreen(): Home is showing with nothing over it. Called on every dashboard
   redraw; it changes the page only when there is something new to show. */
export async function render(el, helpers) {
    H = helpers;
    if (host !== el) { host = el; host.addEventListener('click', onClick); }
    const d = H.d();
    if (!d || !d.settled || !(ST.badges() || ST.badgesFailed())) return;   // the placeholder keeps the height
    // Asked on every draw: an account that couldn't be read is asked about again (it fails closed).
    const core = window.AuthCore;
    allowed = core && core.activityAllowed ? await core.activityAllowed() : false;
    if (!offRecord()) put(GOAL_KEY, null);
    if (!H.onScreen() && !host.dataset.ready) return;
    draw();
    if (M && H.onScreen() && !offRecord()) {
        let seen = false;
        try { seen = sessionStorage.getItem(SEEN_KEY) === '1'; sessionStorage.setItem(SEEN_KEY, '1'); } catch (e) { seen = true; }
        if (!seen) note('skills_bar_show');
    }
}
