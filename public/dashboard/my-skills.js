// THE MY SKILLS BAR (AA-206, IC1; design "My skills panel v2.1", approved by William 2026-12-24): the
// slim bar under the hero on a student's Home, and the panel it opens in place. It replaced the "My
// badges" link there; My badges is still in the avatar menu, on Profile and as "See my badges" in
// the panel. The rules (what counts, the sentences, the line's points) are my-skills-core.js; what
// each view draws is my-skills-views.js; both stand on the one read My badges and the lesson tiles
// use (/dashboard/skill-tiles.js load()). Loaded by showcase.js the first time a student's Home draws.
//
//   the bar    no mission     "What do you want to be able to do?", three skills, My skills
//              a mission      the medal, the canDo line, "My mission, 1 of 2 lessons", Start, My skills
//              missed it      "Not there yet, and that's okay. A new question opens tomorrow.", and on a
//                             later day "Try it again" (below). A skill with no questions: "Here's
//                             another way.", the other lesson
//              earned         "Now you can say it:", once, then the mission is cleared
//   the panel  tabs: Chart, Growth, Cards (which are on: site-config.js SKILL_VIEWS; one left, no
//              tabs) > one area's skills > one skill; or the pick view, three missions at a time.
//              It opens on Chart, then on the last view used on this device.
//
// A VIEW THAT THROWS shows "This view isn't loading. Try another one." The bar, Start and Home's
// rows never depend on a view.
//
// THE MISSION (students read "mission"; the field, the events and teachers' screens say "goal") is
// one skill id and when it was picked: users/{uid}.skillGoal = { skill, at }
// (AuthCore.setSkillGoal, firestore.rules skillGoalOk). Never typed text. Their class's teacher
// can see it, so the bar and the pick view say so, only to a student who is in a class.
// ACTIVITY TRACKING OFF (this browser, or the account): the goal stays in this browser
// (ag_skill_goal), nothing is written to the profile and no event is sent. A teacher looking at
// the student side (aa_asstu) is kept off the record the same way.
//
// TRY IT AGAIN (AA-208, TA1; design "Try it again v1.0"): one new question about a missed skill, in
// the panel, on a later day. When it is offered and what a right answer counts for is
// skill-badges-core.js secondChance() and badgeStates(); the questions are /data/second-questions.json;
// the answer is stored once by skill-badges.js saveSecondTry(), and nothing on the page changes until
// it is. Never offered with activity tracking off, to a teacher looking, or with SECOND_TRIES off.
//
// EVENTS (Telemetry.note, one event each, no visit; docs/data-dictionary.md): skills_bar_show
// (once per visit), skills_bar_open, skills_view (which view: once per visit for the one the panel
// opens on, then on each switch), second_try_open, second_try_answer, goal_set, goal_start, goal_earned, goal_cleared.
import * as ST from '/dashboard/skill-tiles.js';
import { nextFor, moduleName, saveSecondTry } from '/js/skill-badges.js';
import { badgeStates, areaOf, dayKey } from '/js/skill-badges-core.js';
import { studentFacts, chart, finishesAll, goalOrder, picks, readGoal, missedSince, canFinish, secondChance, reviewOf, nextMark, goalable, viewsOn, openingView, answer, PICKS, NEED } from '/dashboard/my-skills-core.js';
import { DRAW, CAP, NOT_YET, NO_MORE, againSays, reviewLink, tryHTML, esc, medal, pips, markHTML, areaHTML, lineChart } from '/dashboard/my-skills-views.js';

const OPEN_KEY = 'ag_skills_bar';            // '1' while the bar is left open, on this device only
const VIEW_KEY = 'ag_skills_view';           // the last view used, on this device only
const GOAL_KEY = 'ag_skill_goal';            // the goal, only while activity tracking is off
const SEEN_KEY = 'ag_skills_bar_seen';       // skills_bar_show went out this visit (sessionStorage)
const VIEWED_KEY = 'ag_skills_view_seen';    // so did skills_view for the view the panel opened on
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const put = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
const asTeacherLook = () => { try { return sessionStorage.getItem('aa_asstu') === '1'; } catch (e) { return false; } };

let host = null;
let H = null;                // showcase.js's helpers: { d(), announce(text), label(id) }
let open = get(OPEN_KEY) === '1';
const ON = viewsOn(window.AG_CONFIG && window.AG_CONFIG.SKILL_VIEWS);
let view = openingView(get(VIEW_KEY), ON);
// What the student pressed: the chart's question, Growth's range, the card and whether all of its
// rows show, the area whose skills are open (Chart, Growth) and the skill that is open.
const START = { ask: 'strongest', range: 'all', sel: '', all: false, area: '', line: '' };
let ui = { ...START };
let page = 0;                // which three missions the pick view shows
let picking = false;         // the pick view was asked for
let trying = null;           // Try it again: { skill, q, lesson, mine, busy, say, done }
let won = null;              // the goal earned since last time, shown for this visit
let allowed = false;         // AuthCore.activityAllowed(), asked before every draw
let M = null;                // this draw's model
let html = '';

// True the first time in this visit (a blocked sessionStorage counts as not the first).
const firstTime = (k) => { try { const was = sessionStorage.getItem(k) === '1'; sessionStorage.setItem(k, '1'); return !was; } catch (e) { return false; } };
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
    H.announce(`Your mission: ${name(skill)}`);
    if (await saving) note('goal_set', { skill, from, ...(was && was !== skill ? { source: was } : {}) });
    else { draw(); H.announce('Your mission couldn\'t be saved just now. Try again in a minute.'); }
}
async function clearGoal() {
    const was = M.goal && M.goal.skill;
    if (!was) return;
    const saving = storeGoal(H.d(), null);
    draw('mk-view');
    H.announce('Mission removed.');
    if (await saving) note('goal_cleared', { skill: was }); else draw();
}

// ---------------------------------------------------------------- the model ----------------
const cat = (id) => (M && M.all.catalog[id]) || {};
const name = (id) => cat(id).studentName || cat(id).name || id;
const canDo = (id) => cat(id).canDo || name(id);
const areaId = (id) => (areaOf(id) || {}).id;

function model(d) {
    let all = ST.badges();
    // Tracking off: no answers are kept, so there is nothing to count. Every skill reads Not yet.
    if (!allowed) all = { ...all, firstTries: [], answered: new Set(), states: badgeStates({ registry: all.registry, catalog: all.catalog }) };
    if (offRecord() || !all.questions) all = { ...all, questions: [] };
    const f = studentFacts(d);
    const c = chart(all);
    const goal = readGoal(storedGoal(d), all);
    const fin = finishesAll(c.near, all, f);
    return { all, f, c, goal, off: !allowed, seen: f.inClass && !offRecord(), finisher: fin ? moduleName(fin) : '',
        name, canDo, lesson: moduleName, next: (b) => nextFor(b, all, f), can: (b) => goalable(b.id, all.catalog) && canFinish(b, all),
        again: (b) => secondChance(b, all), review: (q) => reviewOf(q, all), triedToday: (b) => (all.secondTries || []).some((t) => t.skill === b.id && dayKey(t.ms) === dayKey(Date.now())) };
}

// ---------------------------------------------------------------- the bar ------------------
const said = (id) => `\u201C${esc(canDo(id))}\u201D`;
const goLink = (n, skill) => `<a class="mk-btn mk-go" href="${esc(n.row.url)}" data-name="${esc(n.row.name)}" data-mk-start="${esc(skill)}" data-mk-mod="${esc(n.module)}">Start ${esc(moduleName(n.row))}</a>`;
const toggle = () => `<button type="button" class="mk-btn" id="mk-toggle" aria-expanded="${open}" aria-controls="mk-panel">${open ? 'Close' : M.c.earned.length ? `My skills: ${M.c.earned.length}` : 'My skills'}</button>`;
const OFF_SAYS = 'Skill badges aren\'t available right now. You can still pick a mission and play every lesson.';
const modName = (id) => { const r = M.all.registry.find((m) => m.id === id); return r ? moduleName(r) : id; };

const names_ = (l) => l.map((s) => esc(modName(s.module))).join(' and ');
// "on the first try in X and Y", or "on the first try in X and on a new question about Y".
function shownWords(b) {
    const first = b.shownIn.filter((s) => !s.second), again = b.shownIn.filter((s) => s.second);
    return [first.length ? `on the first try in ${names_(first)}` : '', again.length ? `on a new question for ${names_(again)}` : ''].filter(Boolean).join(' and ');
}
/* The bar while a question is open: the skill it is about, whether or not it is the mission. */
function tryBar(lay) {
    const b = M.all.states.find((x) => x.id === trying.skill);
    const { done } = trying;
    const c = done && M.again(b);
    const won_ = done && b.state === 'earned';
    const says = done && !won_ && c && c.left ? ' <span>A different question opens tomorrow.</span>' : '';
    const words = `<p class="t">${esc(canDo(b.id))}</p><p class="s">${won_ ? 'Now you can say it.' : trying.mine ? 'My mission' : ''} ${pips(b.have)} ${b.have} of ${NEED} lessons.${says}</p>`;
    const pick = (w) => `<button type="button" class="mk-btn mk-go" data-mk="pick">${w}</button>`;
    const pic = medal(areaId(b.id), b.state, 44);
    if (won_) return lay('try', pic, words, M.goal ? '' : pick('Pick my next mission'), `<button type="button" class="mk-btn" data-mk="skills">My skills: ${M.c.earned.length}</button>`);
    return lay('try', pic, words, done && !(c && c.left) && !M.next(b) ? pick('Pick another mission') : '');
}

function barHTML() {
    const { goal, c, off } = M;
    const lay = (state, pic, words, act, end = toggle()) => `<div class="mk-bar" data-state="${state}"><div class="mk-pic">${pic}</div><div class="mk-say">${words}</div><div class="mk-act">${act}${end}</div></div>`;
    if (trying) return tryBar(lay);
    if (won) {
        return lay('won', medal(areaId(won.skill), 'earned', 48),
            `<p class="s">Now you can say it:</p><p class="t">${said(won.skill)}</p><p class="s">You got it right ${shownWords(won.b)}. It's yours to keep.</p>`,
            '<button type="button" class="mk-btn mk-go" data-mk="pick">Pick my next one</button>');
    }
    if (goal) {
        const pic = medal(areaId(goal.skill), goal.b.state, 44);
        const n = M.next(goal.b);
        const c2 = M.again(goal.b);
        const line = `<p class="t">${esc(canDo(goal.skill))}</p><p class="s">${off ? 'My mission, kept on this device.' : `My mission ${pips(goal.b.have)} ${goal.b.have} of ${NEED} lessons.`}${M.seen ? ' <span>Your teacher can see this.</span>' : ''}</p>`;
        if (c2 && c2.left) {
            const says = `${line}<p class="s">${againSays(c2, M.triedToday(goal.b))}</p>`;
            if (c2.ready) return lay('again', pic, says, `<button type="button" class="mk-btn mk-go" data-mk-try="${esc(goal.skill)}" data-from="bar">Try it again</button>`);
            return lay('wait', pic, says, n ? goLink(n, goal.skill) : reviewLink(M.review(c2.question), undefined, 'mk-btn'));
        }
        if (!n) return lay('stuck', pic, `${line}<p class="s">${c2 ? NO_MORE : 'No other lesson checks this one yet.'}</p>`, '<button type="button" class="mk-btn mk-go" data-mk="pick">Pick another mission</button>');
        if (missedSince(goal, M.all)) return lay('missed', pic, `<p class="s"><b>Not there yet, and that's okay. Here's another way.</b></p>${line}`, goLink(n, goal.skill));
        return lay('goal', pic, line, goLink(n, goal.skill));
    }
    const three = goalOrder(M.all, M.f).slice(0, PICKS);
    const state = c.earned.length || c.near.length ? 'has' : 'new';
    if (!three.length) {
        return lay(state, medal(c.areas[0].area.id, 'earned', 44), c.earned.length === c.skills.length ? '<p class="t">Every skill earned.</p><p class="s">New lessons add more.</p>'
            : '<p class="t">There are no more missions to pick right now.</p><p class="s">New lessons add more.</p>', '');
    }
    return lay(state, medal(three[0].area, three[0].state, 44), `<p class="t">What do you want to be able to do?</p><p class="s">Pick a mission and we'll show you the lesson.${M.seen ? ' Your teacher can see your mission.' : ''}</p>`,
        `<ul class="mk-pills" role="list" aria-label="Missions to pick from">${three.map((b) => `<li><button type="button" class="mk-btn" data-mk-goal="${esc(b.id)}" data-from="bar">${esc(name(b.id))}</button></li>`).join('')}</ul>`);
}

// ---------------------------------------------------------------- the panel ----------------
const TAB = { chart: 'Chart', growth: 'Growth', cards: 'Cards' };
const BROKEN = '<p class="mk-ins mk-broken">This view isn\'t loading. Try another one.</p>';
function safely(draw_) {
    try { return draw_(); } catch (e) { console.warn('[MySkills] view', view, e && e.message); return BROKEN; }
}
function viewHTML() {
    if (!ui.sel) ui.sel = (M.goal && areaId(M.goal.skill)) || answer(M.c, 'strongest').order[0].area.id;
    return safely(() => (ui.area && view !== 'cards' && M.c.areas.some((a) => a.area.id === ui.area) ? areaHTML(M, ui) : DRAW[view](M, ui)));
}
function panelHTML() {
    if (trying) {
        const b = M.all.states.find((x) => x.id === trying.skill), c = M.again(b), count = M.c.earned.length;
        return tryHTML(M, { ...trying, b, count, onMark: nextMark(count, M.c.skills.length).from === count, left: c ? c.left : 0 });
    }
    if (picking) return pickHTML();
    const tabs = ON.length > 1 ? `<div class="mk-tabs" role="tablist" aria-label="How to see my skills">${ON.map((v) => `<button type="button" role="tab" id="mk-tab-${v}" aria-controls="mk-vw" data-mk-tab="${v}" aria-selected="${v === view}" tabindex="${v === view ? 0 : -1}">${TAB[v]}</button>`).join('')}</div>` : '';
    return `<div class="mk-top">${tabs}${safely(() => markHTML(M.c))}</div>
        ${M.off ? `<p class="mk-sub">${OFF_SAYS}</p>` : ''}
        <div class="mk-vw" id="mk-vw" data-view="${view}"${tabs ? ` role="tabpanel" aria-labelledby="mk-tab-${view}"` : ''}>${viewHTML()}</div>
        <div class="mk-foot"><button type="button" class="mk-link" data-mk="pick">${M.goal ? 'Change my mission' : 'Help me pick a mission'}</button><a class="mk-link" href="#badges" data-sc-view="badges">See my badges</a></div>`;
}
function pickHTML() {
    const { goal } = M;
    const order = goalOrder(M.all, M.f, goal ? goal.skill : '');
    const three = picks(order, page);
    const cards = three.map((b) => {
        const n = M.next(b);
        const bits = n ? H.label(n.module) : {};
        const mins = bits.minutes ? (/^about/i.test(bits.minutes) ? bits.minutes.toLowerCase() : `about ${bits.minutes}`) : '';
        return `<li class="mk-card"><div class="mk-ct">${medal(b.area, b.state, 40)}<h4 id="mk-c-${esc(b.id)}">${esc(canDo(b.id))}</h4></div>
            <p>${!n ? againSays(M.again(b), M.triedToday(b)) : `${b.have ? 'One lesson to go: ' : 'Starts with '}<b>${esc(moduleName(n.row))}</b>`}${[bits.kind === 'Challenge' ? '' : bits.kind, mins].filter(Boolean).map((x) => `, ${esc(x)}`).join('')}</p>
            <button type="button" class="mk-btn" data-mk-goal="${esc(b.id)}" data-from="pick" aria-describedby="mk-c-${esc(b.id)}">Make it my mission</button></li>`;
    }).join('');
    return `<div class="mk-dh"><button type="button" class="mk-btn" data-mk="back"><span aria-hidden="true">‹</span> Back</button><h3 id="mk-view" tabindex="-1">Pick a mission</h3></div>
        ${M.off ? `<p class="mk-sub">${OFF_SAYS}</p>` : ''}
        ${M.seen ? '<p class="mk-sub">Your teacher can see your mission.</p>' : ''}
        ${three.length ? `<ul class="mk-cards" role="list">${cards}</ul><p class="mk-sub">Times are our estimates.</p>` : '<p class="mk-sub">There are no more missions to pick right now. New lessons add more.</p>'}
        <div class="mk-act">${order.length > PICKS ? '<button type="button" class="mk-btn" data-mk="others">Show me 3 others</button>' : ''}${goal ? '<button type="button" class="mk-link" data-mk="clear">Remove my mission</button>' : ''}</div>`;
}
/* Growth's line needs the width it has: drawn after the page is, and again when that changes. */
function drawLine() {
    const el = host && host.querySelector('#mk-ch');
    if (!el || !M || !el.clientWidth || el.dataset.w === String(el.clientWidth)) return;
    try { el.innerHTML = lineChart(M, ui, el.clientWidth); el.dataset.w = el.clientWidth; } catch (e) { console.warn('[MySkills] growth', e && e.message); host.querySelector('#mk-vw').innerHTML = BROKEN; }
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
        out = `<section class="mk" aria-labelledby="mk-h"><h2 class="sr" id="mk-h">My skills</h2>${barHTML()}<div class="mk-panel" id="mk-panel"${open ? '' : ' hidden'}>${open ? panelHTML() : ''}</div></section>`;
    }
    host.dataset.ready = '1';
    if (out !== html) {
        // A redraw keeps focus where it was: the same control, found again by what it does.
        const a = host.contains(document.activeElement) ? document.activeElement : null;
        const at = a && (a.id ? `#${a.id}` : ['mk', 'mkTry', 'mkPick', 'mkGoal', 'mkLine', 'mkArea', 'mkAsk', 'mkRange', 'mkCard', 'mkStart'].filter((k) => a.dataset[k]).map((k) => `[data-${k.replace(/[A-Z]/g, (x) => `-${x.toLowerCase()}`)}="${CSS.escape(a.dataset[k])}"]`)[0]);
        html = out;
        host.innerHTML = out;
        drawLine();
        const again = !focusId && at && host.querySelector(at);
        if (again) again.focus({ preventScroll: true });
    }
    if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus({ preventScroll: true }); if (el.scrollIntoView && (el.getBoundingClientRect().top < 80 || el.getBoundingClientRect().top > window.innerHeight - 260)) el.scrollIntoView({ block: 'center' }); } }
}
function close(redraw = true) {
    open = false; picking = false; trying = null; page = 0;
    ui = { ...START };
    put(OPEN_KEY, null);
    if (redraw) draw('mk-toggle');
}
// The view the panel opens on is counted once a visit, whichever way it opened.
function countView() { if (open && !picking && !trying && M && H.onScreen() && !offRecord() && firstTime(VIEWED_KEY)) note('skills_view', { view }); }
function openTo(pick) {
    const was = open;
    open = true;
    put(OPEN_KEY, '1');
    picking = pick; trying = null;
    if (!was) note('skills_bar_open');
    draw(pick ? 'mk-view' : 'mk-toggle');
    countView();
}
// ---------------------------------------------------------------- Try it again (AA-208) ----
function openTry(skill, from) {
    const b = M.all.states.find((x) => x.id === skill);
    const c = b && M.again(b);
    if (!c || !c.left || !c.ready) { draw(); return; }
    trying = { skill, q: c.question, lesson: c.lesson, mine: !!M.goal && M.goal.skill === skill, busy: false, say: '', done: null };
    won = null; picking = false; open = true;
    draw('mk-sit');
    note('second_try_open', { skill, itemId: c.question.id, from });
}
const SAVE_MS = 12000;
async function answerTry(k) {
    const t = trying;
    const choice = t && !t.busy && !t.done && t.q.choices[k];
    if (!choice) return;                     // a second tap, or one already answered
    t.busy = true; t.say = 'Saving your answer…';
    draw();
    const one = { id: t.q.id, skill: t.skill, lesson: t.lesson, choice: k, right: choice.score === 3 };
    let kept = null;
    try {
        kept = await Promise.race([saveSecondTry(one), new Promise((_, no) => setTimeout(() => no(new Error('too slow')), SAVE_MS))]);
    } catch (e) { console.warn('[MySkills] answer not saved', e && (e.code || e.message)); }
    t.busy = false;
    if (!kept) {
        t.say = 'Your answer didn\'t save. Try again in a minute.';
        if (trying === t) draw();
        return;
    }
    t.say = '';
    t.done = kept;                           // another tab may have answered first: that one counts
    ST.addSecondTry(kept);
    if (!kept.already) note('second_try_answer', { skill: t.skill, itemId: t.q.id, right: kept.right });
    if (trying !== t) { draw(); return; }
    draw('mk-fb');
    H.announce(t.q.choices[kept.choice].jodi);
}
function switchTo(v) {
    if (!ON.includes(v)) return;
    const moved = v !== view;
    view = v; ui.area = ''; ui.line = '';
    if (moved) { put(VIEW_KEY, v); note('skills_view', { view: v }); }
    draw(`mk-tab-${v}`);
}

const PRESS = '#mk-toggle, [data-mk], [data-mk-goal], [data-mk-area], [data-mk-line], [data-mk-start], [data-mk-tab], [data-mk-ask], [data-mk-range], [data-mk-card], [data-mk-try], [data-mk-pick]';
function onClick(e) {
    const dot = e.target.closest('.mk-dot');
    if (dot) { caption(dot); return; }
    const t = e.target.closest(PRESS);
    if (!t || !M) return;
    const k = t.dataset;
    if (k.mkStart) { onStart(e, t); return; }
    if (k.mkTry) { openTry(k.mkTry, k.from); return; }
    if (k.mkPick) { answerTry(Number(k.mkPick)); return; }
    if (k.mkGoal) { setGoal(k.mkGoal, k.from); return; }
    if (k.mkTab) { switchTo(k.mkTab); return; }
    if (k.mkAsk) { ui.ask = k.mkAsk; draw(); const a = answer(M.c, ui.ask, M.finisher); H.announce(`${a.lead} ${a.rest}`.trim()); return; }
    if (k.mkRange) { ui.range = k.mkRange; draw(); return; }
    if (k.mkArea) { ui.area = k.mkArea; ui.line = ''; draw('mk-view'); return; }
    if (k.mkLine) { ui.line = ui.line === k.mkLine ? '' : k.mkLine; draw(); return; }
    if (k.mkCard) {
        ui.sel = k.mkCard; ui.line = ''; ui.all = false; draw();
        const h = document.getElementById('mk-side');
        // Under the cards on a phone: bring the skills up when they are off the screen.
        if (h) { H.announce(`${h.textContent}: its skills are listed after the cards.`); if (h.getBoundingClientRect().top > window.innerHeight - 140) h.scrollIntoView({ block: 'center' }); }
        return;
    }
    if (t.id === 'mk-toggle') { if (open) close(); else openTo(false); return; }
    if (k.mk === 'pick') { page = 0; openTo(true); return; }
    if (k.mk === 'skills') { trying = null; openTo(false); return; }
    if (k.mk === 'all') { ui.all = !ui.all; draw(); return; }
    if (k.mk === 'back') {
        const from = picking ? '' : `mk-a-${ui.area}`;
        const was = picking;
        picking = false; ui.area = ''; ui.line = '';
        draw(from);
        if (was) { const b = host.querySelector('.mk-foot [data-mk="pick"]'); if (b) b.focus({ preventScroll: true }); countView(); }
        return;
    }
    if (k.mk === 'others') {
        page += 1;
        draw();
        const order = goalOrder(M.all, M.f, M.goal ? M.goal.skill : '');
        H.announce(`Three others: ${picks(order, page).map((b) => name(b.id)).join(', ')}`);
        return;
    }
    if (k.mk === 'clear') clearGoal();
}
// The tabs: arrow keys, Home and End move and switch, and focus stays on the tab.
function onKey(e) {
    const t = e.target.closest && e.target.closest('[data-mk-tab]');
    if (!t) return;
    const at = ON.indexOf(t.dataset.mkTab);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1 + ON.length, Home: 0, End: ON.length - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    switchTo(ON[to % ON.length]);
}
// A medal on the line says what it was under the chart: on hover, focus or a press.
function caption(dot) { const p = host.querySelector('#mk-cap'); if (p) p.textContent = dot ? dot.dataset.says : CAP; }
function onPoint(e) { const dot = e.target.closest && e.target.closest('.mk-dot'); if (dot) caption(dot); }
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
    if (host !== el) {
        host = el;
        host.addEventListener('click', onClick);
        host.addEventListener('keydown', onKey);
        host.addEventListener('mouseover', onPoint);
        host.addEventListener('focusin', onPoint);
        if (window.ResizeObserver) new ResizeObserver(drawLine).observe(host);
    }
    const d = H.d();
    if (!d || !d.settled || !(ST.badges() || ST.badgesFailed())) return;   // the placeholder keeps the height
    // Asked on every draw: an account that couldn't be read is asked about again (it fails closed).
    const core = window.AuthCore;
    allowed = core && core.activityAllowed ? await core.activityAllowed() : false;
    if (offRecord()) trying = null;
    if (!offRecord()) put(GOAL_KEY, null);
    if (!H.onScreen() && !host.dataset.ready) return;
    draw();
    if (M && H.onScreen() && !offRecord()) {
        if (firstTime(SEEN_KEY)) note('skills_bar_show');
        countView();
    }
}
