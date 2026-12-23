// THE NEXT STEP CARD (AA-132, NS1, approved by William in the mockup 2026-12-19). Loaded by
// /dashboard/index.html after the Showcase and Help. A card at the top of a teacher's Home that
// shows ONE step at a time ("Next step · N of 4", four dots, a title, one line of why, a main
// button and "Not now"). Its "Show me" rings the real button with the words right beside it
// (Help's pointer, /help/pointer.js, through window.AgHelp.point). What step it is, and when
// the card shows at all, is /dashboard/nextstep-core.js (no DOM, unit-tested).
//
// It never shows to a student, or in a teacher's student view (aa_asstu). It replaces the
// Welcome tour's auto-start (that tour stays in Help).
//
// Storage: localStorage aa_ns_v1 only (tried / codeShown / reportsSeen / hidden / seenAt / inviteAsked; device-only,
// never sent). "Not now" hides it until the next visit (a page load), in memory.
// Step 3 (AA-134): "What should they work on?" opens the focus sheet (window.AAFocus,
// /dashboard/focus.js) instead of a pointer; once a focus is saved, "See the lesson" opens its
// suggestions.
// Telemetry: ns_step { step, event: show | go | done | later } through Help's stream
// (window.AgHelp.nsStep), which records it only from a teacher's face.
//
// WHAT'S NEXT (AA-139, NX1): once getting started is done, the same place shows ONE suggested
// lesson ("What's next", or "Pick up where you left off" after 14+ days away), with a why line,
// Assign to <class> (the Showcase's own Assign sheet, Whole class picked), See other options
// (Labs) and Not now. When it shows is nxCard() in nextstep-core.js; which lesson is
// whatsNext() in /mission-control/derive.js. Rule 3 reads /data/assign-ranking.json, written at
// deploy time (scripts/ci/build-assign-ranking.mjs); the repo's copy is empty, so elsewhere rule 3 never picks.
// Telemetry: nx_card { event: show | assign | other | later, rule, itemId } as a t_action on
// the teacher stream (window.agTeacher.trackNx), a signed-in teacher's only.
//
// THE INVITE ASK (AA-186, IC1): under the What's next card's buttons, once ever on this device,
// "Know another teacher who'd like this?" with Copy a message to send (the sheet, invite.js) and
// its own Not now. aa_ns_v1.inviteAsked is stamped the first time it shows on Home.
//
// START A NEW SEMESTER (AA-185, RK1): last in line for the same place. In its two windows, when
// neither card above is up (or she pressed Not now on it), a teacher whose class is from before the
// window sees "Starting a new semester?". When is restartCard() in restart-core.js; Start fresh
// opens the sheet (/dashboard/restart.js); Keep my class is saved on her profile for the window.
import { KEY, PTR, nextStep, startHidden, nxCard } from '/dashboard/nextstep-core.js';
import { ASK, askNow } from '/dashboard/invite-core.js';
import { restartCard } from '/dashboard/restart-core.js';

const html = document.documentElement;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function mark(k) {
    const s = read();
    if (s[k]) return;
    s[k] = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked: the card just forgets */ }
    if (k === 'reportsSeen') justDone = true;
    draw();
}
const asStudent = () => { try { return sessionStorage.getItem('aa_asstu') === '1'; } catch (e) { return false; } };
const ns = (step, event) => { if (window.AgHelp && window.AgHelp.nsStep) window.AgHelp.nsStep(step, event); };

let later = false;       // "Not now" on this visit
let justDone = false;    // Reports opened on this visit: the ✓ shows once, then Hide this
let checkedOld = false;  // asked once per load: a teacher from before the card starts hidden
const seen = new Set();  // steps whose 'show' was recorded on this visit
let lastCur = null;      // the step on screen, to record its 'done' when it moves on
const LAST_SEEN = read().seenAt || 0;   // when this device last opened a teacher's Home
let seenStamped = false;
let whatsNext = null;    // derive.js whatsNext(), loaded once a signed-in teacher is here
let nxFailed = false;    // it couldn't load: no What's next card on this visit
let ranking = null;      // /data/assign-ranking.json ids, most teachers first ([] without it)
let kept = false;        // Keep my class pressed on this visit (its save may still be on its way)
let rkSeen = false;      // the new semester card's 'show' was recorded on this visit
const nxSeen = new Set(); // suggestions whose 'show' was recorded on this visit

function teacherFacts() {
    const t = window.agTeacher;
    if (!t || !t.ready) return null;
    const ids = t.assignedIds();
    let started = 0;
    ids.forEach((id) => { started = Math.max(started, t.progress(id).started); });
    return {
        code: t.code, teacherName: t.teacherName, readOnly: t.readOnly, className: t.className,
        students: t.students.length, assigned: ids.length, started, ids,
        items: ids.map((id) => t.progress(id)),
        firstResultAt: typeof t.firstResultAt === 'function' ? t.firstResultAt() : 0,
        // AA-134: step 3 asks for the class's focus skills (the sheet is /dashboard/focus.js).
        focus: window.AAFocus && window.AAFocus.ready() ? window.AAFocus.cardFacts() : null,
    };
}
// The What's next card's inputs, loaded once: the picker and the other teachers' ranking.
function loadNx() {
    if (whatsNext !== null) return;
    whatsNext = false;
    import('/mission-control/derive.js').then((m) => { whatsNext = m.whatsNext; draw(); }).catch(() => { nxFailed = true; draw(); /* no card */ });
    fetch('/data/assign-ranking.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null))
        .then((j) => { ranking = (j && Array.isArray(j.items) ? j.items : []).filter((x) => typeof x === 'string'); draw(); })
        .catch(() => { ranking = []; draw(); });
}
function decideNx(t) {
    const d = window.agDash, api = window.agTeacher;
    if (!t || t.readOnly || !whatsNext || ranking === null || !api) return null;
    let pick = null;
    try {
        pick = whatsNext({ registry: d.registry, assigned: t.ids, focus: (api.focus && api.focus.skills) || [], weakSkills: api.weakSkills ? api.weakSkills() : [], ranking, skills: api.skillCatalog || {} });
    } catch (e) { return null; }
    return nxCard({ mode: d.teacherMode, asStudent: asStudent(), s: read(), later, t, pick, lastSeen: LAST_SEEN });
}
function decideRestart(t) {
    const api = window.agTeacher;
    if (!api || !window.AARestart) return null;
    return restartCard({ t: { students: t.students, createdAt: api.createdAt, readOnly: t.readOnly, pro: api.pro, classes: api.classes.length },
        record: api.restart, asStudent: asStudent(), busy: kept || !(nxFailed || (whatsNext && ranking !== null)) });
}
const rk = (event) => { const api = window.agTeacher; if (api && api.track) api.track('restart_kit', { event }); };
const nx = (event, card) => { const api = window.agTeacher; if (api && api.trackNx && card) api.trackNx(event, card.pick.rule, card.pick.id); };
function decide() {
    const d = window.agDash;
    if (!d || !d.ready || !html.classList.contains('ag-sc-teacher') || html.classList.contains('ag-welcome')) return null;
    const t = d.teacherMode === 'signed-in' ? teacherFacts() : null;
    if (t && t.readOnly) return null;
    if (t) {
        loadNx();
        // This visit's Home, for the next visit's "Pick up where you left off".
        if (!seenStamped) { seenStamped = true; const s0 = read(); s0.seenAt = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(s0)); } catch (e) { /* */ } }
    }
    let s = read();
    if (t && !checkedOld) {
        checkedOld = true;
        if (!s.hidden && startHidden({ s, t })) { s.hidden = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* */ } }
    }
    const r = nextStep({ mode: d.teacherMode, noClass: d.noClass, asStudent: asStudent(), s, later, justDone, t });
    // Getting started is behind her (no card, or the ✓): the What's next card takes the place.
    if (t && (!r || !r.cur)) {
        const n = decideNx(t);
        if (n) return { nx: n, steps: [], cur: null };
        const rs = r ? null : decideRestart(t);
        if (rs) return { rs, steps: [], cur: null };
    }
    return r;
}

let card = null, lastKey = '';
function place() {
    const hero = $('sc-hero');
    if (!hero) return null;
    if (!card) {
        card = document.createElement('section');
        card.className = 'ns-card';
        card.id = 'ns-card';
        card.setAttribute('aria-labelledby', 'ns-t');
        card.addEventListener('click', onClick);
    }
    if (card.nextElementSibling !== hero) hero.before(card);
    return card;
}
function draw() {
    const r = decide();
    const c = r ? place() : card;
    html.classList.toggle('ns-on', !!r);
    html.classList.toggle('ns-code', !!(r && r.cur && r.cur.id === 'code'));
    if (!c) return;
    c.hidden = !r;
    // The step that was on screen is done when the card moves past it.
    const curId = r ? (r.nx ? 'nx' : r.rs ? 'rs' : r.cur ? r.cur.id : 'all') : null;
    if (lastCur && curId && lastCur !== curId && r.steps.some((x) => x.id === lastCur && x.done)) ns(lastCur, 'done');
    if (curId) lastCur = curId;
    if (!r) { lastKey = ''; return; }
    if (r.nx) { drawNx(c, r.nx); return; }
    if (r.rs) { drawRestart(c); return; }
    const cur = r.cur;
    const onHome = !!document.querySelector('.sc-view[data-v="home"]:not([hidden])');
    if (cur && onHome && !seen.has(cur.id + (cur.waiting ? '-w' : ''))) { seen.add(cur.id + (cur.waiting ? '-w' : '')); ns(cur.id, 'show'); }
    const key = JSON.stringify([curId, cur && cur.why, cur && cur.waiting]);
    if (key === lastKey) return;
    lastKey = key;
    const hadFocus = c.contains(document.activeElement);
    if (!cur) {
        c.innerHTML = `<div class="ns-k"><span>Getting started \u00b7 done \u2713</span></div>
            <h2 class="ns-t" id="ns-t">You\u2019re all set.</h2>
            <p class="ns-w">Your class is in, your first lesson is out, and you\u2019ve seen what they did. The ? button has help any time.</p>
            <div class="ns-b"><button type="button" class="ns-ghost" data-ns="hide">Hide this</button></div>`;
    } else {
        const dots = r.steps.map((x) => `<i class="${x.done ? 'd' : x.id === cur.id ? 'c' : ''}"></i>`).join('');
        c.innerHTML = `<div class="ns-k"><span>Next step \u00b7 ${cur.n} of 4</span><span class="ns-dots" aria-hidden="true">${dots}</span></div>
            <h2 class="ns-t" id="ns-t">${esc(cur.title)}</h2>
            <p class="ns-w">${cur.why}</p>
            <div class="ns-b"><button type="button" class="ns-go" data-ns="go">${esc(cur.go)}</button><button type="button" class="ns-ghost" data-ns="later">Not now</button></div>`;
    }
    if (hadFocus) { const b = c.querySelector('[data-ns]'); if (b) b.focus(); }
}
// The What's next card. Assign carries the Showcase's own data-t="assign" (its Assign sheet,
// Whole class picked) and See other options its data-sc-view="labs": this card only records.
let nxLive = null;
let askShown = false, askAnswered = false;   // the invite ask, on this visit
function inviteAsk(onHome) {
    if (!window.AAInvite || !askNow({ asked: read().inviteAsked, shownThisVisit: askShown, answered: askAnswered })) return false;
    if (askShown) return true;
    if (!onHome) return false;
    const s = read();
    s.inviteAsked = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked */ }
    // "Once only" can't be kept without storage, so then it isn't asked at all.
    askShown = !!read().inviteAsked;
    askAnswered = !askShown;
    return askShown;
}
function drawNx(c, n) {
    const p = n.pick;
    const onHome = !!document.querySelector('.sc-view[data-v="home"]:not([hidden])');
    const fresh = !nxSeen.has(p.id);
    if (onHome && fresh) { nxSeen.add(p.id); nx('show', n); }
    const ask = inviteAsk(onHome);
    const key = JSON.stringify(['nx', p.id, p.why, n.kicker, n.go, ask]);
    // Drawn already (say, while she was on Reports): still say it the first time Home shows it.
    if (key === lastKey) { if (onHome && fresh) sayNx(c, n); return; }
    lastKey = key;
    const hadFocus = c.contains(document.activeElement);
    const builds = p.builds.length ? `<p class="ns-sk">Builds: ${p.builds.slice(0, 3).map(esc).join(' \u00b7 ')}${p.builds.length > 3 ? ` and ${p.builds.length - 3} more` : ''}</p>` : '';
    c.innerHTML = `<div class="ns-k"><span>${esc(n.kicker)}</span></div>
        <h2 class="ns-t" id="ns-t">${esc(p.name)}</h2>
        <p class="ns-w">${esc(p.why)}.</p>${builds}
        <div class="ns-b"><button type="button" class="ns-go" data-ns="nx-assign" data-t="assign" data-tid="${esc(p.id)}">${esc(n.go)}</button><button type="button" class="ns-ghost" data-ns="nx-other" data-sc-view="labs">See other options</button><button type="button" class="ns-ghost" data-ns="later">Not now</button></div>
        ${ask ? `<div class="ns-inv" role="group" aria-labelledby="ns-inv-t"><p id="ns-inv-t">${ASK}</p><div class="ns-b"><button type="button" class="ns-ghost" data-ns="inv-go">Copy a message to send</button><button type="button" class="ns-ghost" data-ns="inv-later">Not now<span class="sr">, don\u2019t invite another teacher</span></button></div></div>` : ''}`;
    if (fresh && onHome) sayNx(c, n);
    if (hadFocus) { const b = c.querySelector('[data-ns]'); if (b) b.focus(); }
}
function drawRestart(c) {
    const onHome = !!document.querySelector('.sc-view[data-v="home"]:not([hidden])');
    if (onHome && !rkSeen) { rkSeen = true; rk('show'); }
    if (lastKey === 'rs') return;
    lastKey = 'rs';
    const hadFocus = c.contains(document.activeElement);
    c.innerHTML = `<div class="ns-k"><span>New semester</span></div>
        <h2 class="ns-t" id="ns-t">Starting a new semester?</h2>
        <p class="ns-w">Save your results, get a fresh class and code, and pick a first lesson.</p>
        <div class="ns-b"><button type="button" class="ns-go" data-ns="rk-start">Start fresh</button><button type="button" class="ns-ghost" data-ns="rk-keep">Keep my class</button></div>`;
    if (hadFocus) { const b = c.querySelector('[data-ns]'); if (b) b.focus(); }
}
async function keepClass(windowId) {
    const api = window.agTeacher;
    rk('keep');
    kept = true;
    draw();
    const h = $('sc-hero-title');
    if (h) h.focus({ preventScroll: true });
    try { await api.saveRestart(windowId, 'keep'); }
    catch (e) { console.warn('[Next step] Keep my class', e && e.code); api.toast('That did not save, so the card may come back. Nothing changed in your class.', true); }
}
// Said once when it first shows on Home (a polite live region that already exists, so it is heard).
function sayNx(c, n) {
    if (!nxLive) { nxLive = document.createElement('p'); nxLive.className = 'sr'; nxLive.id = 'ns-live'; nxLive.setAttribute('aria-live', 'polite'); }
    if (nxLive.parentNode !== c.parentNode) c.parentNode.append(nxLive);   // inside the Showcase, where .sr applies
    nxLive.textContent = '';
    setTimeout(() => { nxLive.textContent = `${n.kicker}: ${n.pick.name}. ${n.pick.why}.`; }, 50);
}
function onClick(e) {
    const b = e.target.closest('[data-ns]');
    if (!b) return;
    if (b.dataset.ns === 'nx-assign' || b.dataset.ns === 'nx-other') {
        // Recorded here; the Showcase's own click handler (on document) then does the rest.
        nx(b.dataset.ns === 'nx-assign' ? 'assign' : 'other', decideNxNow());
        return;
    }
    if (b.dataset.ns === 'inv-go') { window.AAInvite.open('next', b, () => { askAnswered = true; draw(); }); return; }
    if (b.dataset.ns === 'inv-later') { askAnswered = true; draw(); return; }
    const r = decide();
    const cur = r && r.cur;
    if (b.dataset.ns === 'rk-start') { rk('start'); window.AARestart.open('card', b); return; }
    if (b.dataset.ns === 'rk-keep') { if (r && r.rs) keepClass(r.rs.window); return; }
    if (b.dataset.ns === 'go' && cur && cur.act && window.AAFocus) {
        ns(cur.id, 'go');
        window.AAFocus.open(cur.act, 'nextstep', b);
        return;
    }
    if (b.dataset.ns === 'go' && cur && PTR[cur.ptr] && window.AgHelp && window.AgHelp.point) {
        ns(cur.id, 'go');
        window.AgHelp.point(PTR[cur.ptr], { onMark: mark, onEnd: () => draw() });
        return;
    }
    if (b.dataset.ns === 'later') {
        if (r && r.nx) nx('later', r.nx);
        if (cur) ns(cur.id, 'later');
        later = true;
        draw();
        const h = $('sc-hero-title');
        if (h) h.focus({ preventScroll: true });
        return;
    }
    if (b.dataset.ns === 'hide') { mark('hidden'); const h = $('sc-hero-title'); if (h) h.focus({ preventScroll: true }); }
}

// Done on their own, not only from the pointer:
//   tried      Try it (the hero's or a lesson page's) or "See it as a student", in the preview
//   codeShown  the code wall opened
//   reportsSeen  Reports opened once a student has started
document.addEventListener('click', (e) => {
    const d = window.agDash;
    if (!d || d.teacherMode !== 'preview' || !html.classList.contains('ag-sc-teacher')) return;
    if (e.target.closest('[data-ns-try], #sc-asstu')) mark('tried');
}, true);
function watch() {
    const d = window.agDash;
    if (d && d.teacherMode === 'signed-in' && html.classList.contains('ag-sc-teacher')) {
        const wall = $('wall');
        if (wall && !wall.hidden && !read().codeShown) mark('codeShown');
        const reports = document.querySelector('.sc-cpane[data-pane="reports"]:not([hidden])');
        const v = document.querySelector('.sc-view[data-v="class"]:not([hidden])');
        const t = teacherFacts();
        if (reports && v && t && t.started > 0 && !read().reportsSeen) mark('reportsSeen');
    }
    draw();
}
['ag:dash', 'ag:teacher', 'ag:role', 'hashchange'].forEach((ev) => window.addEventListener(ev, () => setTimeout(watch, 0)));
setInterval(watch, 500);
watch();
function decideNxNow() { const r = decide(); return r && r.nx; }
// AA-160 (SR1): search's "Suggested for you" reads the same stage as this card: the step on
// screen (try | class | code | assign | results; '' when there is no card), whether it is the
// waiting one, and the What's next pick. Read only; it records nothing.
function stage() {
    const r = decide();
    if (!r) return null;
    return { step: r.cur ? r.cur.id : '', waiting: !!(r.cur && r.cur.waiting), nx: r.nx ? { id: r.nx.pick.id, name: r.nx.pick.name } : null };
}
window.agNextStep = { redraw: draw, stage };
