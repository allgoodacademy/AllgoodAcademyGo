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
// Storage: localStorage aa_ns_v1 only (tried / codeShown / reportsSeen / hidden; device-only,
// never sent). "Not now" hides it until the next visit (a page load), in memory.
// Step 3 (AA-134): "What should they work on?" opens the focus sheet (window.AAFocus,
// /dashboard/focus.js) instead of a pointer; once a focus is saved, "See the lesson" opens its
// suggestions.
// Telemetry: ns_step { step, event: show | go | done | later } through Help's stream
// (window.AgHelp.nsStep), which records it only from a teacher's face.
import { KEY, PTR, nextStep, startHidden } from '/dashboard/nextstep-core.js';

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

function teacherFacts() {
    const t = window.agTeacher;
    if (!t || !t.ready) return null;
    const ids = t.assignedIds();
    let started = 0;
    ids.forEach((id) => { started = Math.max(started, t.progress(id).started); });
    return {
        code: t.code, teacherName: t.teacherName, readOnly: t.readOnly,
        students: t.students.length, assigned: ids.length, started,
        firstResultAt: typeof t.firstResultAt === 'function' ? t.firstResultAt() : 0,
        // AA-134: step 3 asks for the class's focus skills (the sheet is /dashboard/focus.js).
        focus: window.AAFocus && window.AAFocus.ready() ? window.AAFocus.cardFacts() : null,
    };
}
function decide() {
    const d = window.agDash;
    if (!d || !d.ready || !html.classList.contains('ag-sc-teacher') || html.classList.contains('ag-welcome')) return null;
    const t = d.teacherMode === 'signed-in' ? teacherFacts() : null;
    if (t && t.readOnly) return null;
    let s = read();
    if (t && !checkedOld) {
        checkedOld = true;
        if (!s.hidden && startHidden({ s, t })) { s.hidden = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* */ } }
    }
    return nextStep({ mode: d.teacherMode, asStudent: asStudent(), s, later, justDone, t });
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
    const curId = r ? (r.cur ? r.cur.id : 'all') : null;
    if (lastCur && curId && lastCur !== curId && r.steps.some((x) => x.id === lastCur && x.done)) ns(lastCur, 'done');
    if (curId) lastCur = curId;
    if (!r) { lastKey = ''; return; }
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
function onClick(e) {
    const b = e.target.closest('[data-ns]');
    if (!b) return;
    const r = decide();
    const cur = r && r.cur;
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
window.agNextStep = { redraw: draw };
