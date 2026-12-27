// DASHBOARD SEARCH (AA-160, SR1, 2026-12-21). One box in the Showcase's top bar, for students and
// teachers: type in plain words and land on the right lesson, badge, Help article, tour or class.
// Empty, it suggests up to 4 next steps for where this person is on the happy path.
//
// Mounted by /dashboard/showcase.js (start()) into #sc-srch, between the tabs and the ? button.
// The rules (matching, ranking, the guardrail, suggestions, what an event may carry) are
// /js/search-core.js, unit-tested; this file draws, listens and acts. The index is
// /data/search-index.json (scripts/build-search-index.mjs), fetched the first time the box is
// used; the person's own classes and badge states are added here.
//
// PLACE. In the bar, a box (the "/" hint shows while it's empty). Where the bar has no room
// (≤ 420 px, and wherever fit() below measures the bar too crowded for it) it is a
// magnifying-glass button that opens the box across the top of the screen. "/" opens it from
// anywhere outside a text field; Esc closes it.
//
// KEYBOARD AND ROLES (WCAG 2.1 AA; the APG combobox with a listbox). The input is
// role=combobox with aria-expanded, aria-controls and aria-activedescendant; the panel's list is
// role=listbox, its groups role=group with a label, and every pressable thing is role=option,
// including a row's second action (Read, Assign, Copy code), which sits beside it as its own
// option: ↑ ↓ move through all of them, Enter presses the one marked, Esc closes. Focus never
// leaves the box while the list is open. A polite live region says how many results there are.
//
// ACTIONS. A lesson opens its page (the Showcase's openDetail). A Help result reads the article
// in the Help panel, or, when it has a tour, "Show me" starts the tour in place (window.AgHelp).
// A teacher's Assign is the Showcase's own Assign sheet (data-t="assign"), a class switches to
// it (data-t="switch"). A badge opens My badges. Suggestions do what the Next step card's do
// (Help's pointer, a tour, a tab).
//
// DATA (Learning Engineer + Security & Compliance; docs/data-dictionary.md, Help Center events).
// Four events, through Help's stream (window.AgHelp.searchEvent, module 'help'):
// search_open { source, count }, search_result_click { itemType, id, rank, action },
// search_no_results {} and suggest_click { id, rank }. A STUDENT's never carry what they typed
// (search-core.js eventMeta() drops it, and help.js runs it again); a teacher's search_no_results
// carries the query, 80 characters at most. Nothing else leaves the device: matching runs here.
import { engine, withExtra, search, grouped, suggestions, boosts, EXAMPLES } from '/js/search-core.js';
import { PTR } from '/dashboard/nextstep-core.js';
import { dueLabel } from '/js/due-date.js';

const html = document.documentElement;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SIGN_UP = '/mission-control/?new=1';
const NO_RESULTS_MS = 900;
const ICON = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17h.01"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    badge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 21l5-2.5 5 2.5-1.5-7"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 4.5v15l13-7.5z"/></svg>',
};
const BADGE_WORD = { earned: 'Earned', 'on-its-way': 'On its way', 'not-yet': 'Not yet' };

let C = null;          // the Showcase's hooks (showcase.js)
let box, input, pop, list, live, btn, wrap;
let ENG = null, engP = null;   // the engine, once the index has loaded
let BADGES = null, badgesP = null;   // a student's badge states (skill-badges.js), once asked
let open = false, opts = [], act = -1, lastSource = 'click', noResT = 0, noResSaid = '';
let opener = null;     // where focus goes back to when the full-width box closes
let nextSource = '';   // how the box is being opened ('slash', 'button'), read by its focus handler

const D = () => window.agDash;
const teacher = () => html.classList.contains('ag-sc-teacher');
const face = () => (teacher() ? 'teacher' : 'student');
const narrow = () => !!btn && getComputedStyle(btn).display !== 'none';
const event = (name, meta) => { try { if (window.AgHelp && window.AgHelp.searchEvent) window.AgHelp.searchEvent(name, meta); } catch (e) { /* telemetry never breaks search */ } };

// ------------------------------------------------------------------ data ---------------------
function loadIndex() {
    if (!engP) {
        engP = fetch('/data/search-index.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`index ${r.status}`))))
            .then((j) => { ENG = engine(j); return ENG; })
            .catch((e) => { engP = null; throw e; });
    }
    return engP;
}
// A student's badge states, read once (the same read My badges makes; nothing is written).
function loadStudentBadges() {
    if (teacher() || !D() || !D().uid) return Promise.resolve(null);
    if (!badgesP) {
        badgesP = import('/js/skill-badges.js').then(async (m) => {
            const all = await m.loadBadges();
            BADGES = { all, states: new Map(all.states.map((b) => [b.id, b])), nextFor: m.nextFor };
            return BADGES;
        }).catch(() => { badgesP = null; return null; });
    }
    return badgesP;
}
function studentClasses() {
    const d = D();
    return d.classes && d.classes.length ? d.classes : (d.classInfo ? [d.classInfo] : []);
}
// id -> { due, extra } for everything a student's teachers assigned.
function assignedMap() {
    const m = new Map();
    if (teacher()) return m;
    for (const ci of studentClasses()) for (const it of ci.items || []) {
        const i = C.byId(it.id);
        const id = i ? i.id : it.id;
        if (!m.has(id)) m.set(id, it);
    }
    return m;
}
function teacherApi() { const t = window.agTeacher; return t && t.ready ? t : null; }

// The person's own things, searchable as documents.
function extraDocs() {
    const out = [];
    if (teacher()) {
        const d = D();
        if (d && d.teacherMode === 'preview') {
            out.push({ g: 'help', who: 'teacher', id: 'make-class', title: 'Make your free class', kw: 'create class sign up start new account class code students join',
                line: d.noClass ? 'Name it and you get a new code for your students.' : 'About a minute: sign in with Google or email, name your class, get a code.', act: { kind: 'signup' } });
        }
        const t = teacherApi();
        if (t) {
            out.push({ g: 'help', who: 'teacher', id: 'students-in', title: 'Get your students in', kw: 'add students invite join class code share projector poster on screen',
                line: `Put your class code ${t.code} on the projector. Students type it at allgoodacademy.com/join.`, act: { kind: 'point', ptr: 'code' } });
            for (const c of t.classes) {
                out.push({ g: 'class', who: 'teacher', id: c.code, title: c.name || c.code, kw: `class ${c.code} period section`, body: '', code: c.code, current: c.code === t.code });
            }
        }
    }
    return out;
}

// ------------------------------------------------------------------ markup -------------------
function frame() {
    wrap.innerHTML = `
        <button class="sc-iconbtn sc-srch-btn" type="button" id="sc-srch-btn" aria-label="Search" aria-expanded="false" aria-controls="sc-srch-box">${ICON.search}</button>
        <div class="sc-srch-box" id="sc-srch-box" role="search">
            <span class="sc-srch-i">${ICON.search}</span>
            <label class="sr" for="sc-srch-q" id="sc-srch-l"></label>
            <input id="sc-srch-q" type="text" role="combobox" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"
                aria-autocomplete="list" aria-expanded="false" aria-controls="sc-srch-list" aria-describedby="sc-srch-hint" placeholder="Search">
            <kbd class="sc-srch-k" aria-hidden="true">/</kbd>
            <button class="sc-srch-x" type="button" id="sc-srch-x" aria-label="Clear search" hidden>${ICON.close}</button>
            <button class="sc-srch-done" type="button" id="sc-srch-done">Close<span class="sr"> search</span></button>
        </div>
        <div class="sc-srch-pop" id="sc-srch-pop" hidden>
            <div id="sc-srch-list" role="listbox" aria-labelledby="sc-srch-lh"><span class="sr" id="sc-srch-lh">Search results</span></div>
            <div class="sc-srch-foot" id="sc-srch-foot"></div>
        </div>
        <p class="sr" id="sc-srch-hint">Type to search. Up and down arrows move through the results, Enter opens one, Escape closes.</p>
        <p class="sr" id="sc-srch-live" role="status" aria-live="polite"></p>`;
    btn = wrap.querySelector('#sc-srch-btn');
    box = wrap.querySelector('#sc-srch-box');
    input = wrap.querySelector('#sc-srch-q');
    pop = wrap.querySelector('#sc-srch-pop');
    list = wrap.querySelector('#sc-srch-list');
    live = wrap.querySelector('#sc-srch-live');
    label();
}
function label() {
    const l = wrap.querySelector('#sc-srch-l');
    const t = teacher() ? 'Search help, lessons and your classes' : 'Search lessons, badges and help';
    if (l.textContent !== t) l.textContent = t;
}

// One result row: a main option, and maybe a second action as its own option.
let n = 0;
const oid = () => `sc-srch-o${n++}`;
function opt(cls, inner, data, label) {
    const id = oid();
    opts.push(id);
    return `<div class="sc-srch-o ${cls}" role="option" id="${id}" aria-selected="false" ${data}${label ? ` aria-label="${esc(label)}"` : ''}>${inner}</div>`;
}
const attrs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
function thumb(doc) {
    const i = C.byId(doc.id);
    const src = (i && i.thumb) || '';
    return src ? `<span class="sc-srch-art" aria-hidden="true"><img src="${esc(src)}" alt="" width="64" height="36" decoding="async"></span>` : `<span class="sc-srch-ic" aria-hidden="true">${ICON.play}</span>`;
}
function lessonRow(h, rank, assigned) {
    const d = h.doc;
    const a = assigned.get(d.id);
    const tags = [`<span class="sc-srch-tag">${esc([d.kind, String(d.minutes || '').replace(' (our estimate)', '')].filter(Boolean).join(' · '))}</span>`];
    if (a) tags.push(`<span class="sc-srch-tag on">${esc(a.due ? dueLabel(a.due) : a.extra ? 'Just for you' : 'Assigned')}</span>`);
    const line = d.cando || d.blurb || d.packName;
    const es = d.type === 'story' || d.type === 'estampa' || /^(es|la|el)-/.test(d.id) ? ' lang="es"' : '';
    let row = opt('main', `${thumb(d)}<span class="sc-srch-tx"><b${es}>${esc(d.title)}</b>${line ? `<small>${esc(line)}</small>` : ''}</span><span class="sc-srch-tags">${tags.join('')}</span>`,
        attrs({ g: 'lesson', id: d.id, rank, action: 'open', url: d.url }));
    const t = teacherApi();
    if (teacher() && t && !t.readOnly) {
        row += opt('chip', 'Assign', `${attrs({ g: 'lesson', id: d.id, rank, action: 'assign' })} data-t="assign" data-tid="${esc(d.id)}"`, `Assign ${d.title}`);
    } else if (teacher() && D().teacherMode === 'preview') {
        row += opt('chip', 'Assign', attrs({ g: 'lesson', id: d.id, rank, action: 'assign-preview' }), `Assign ${d.title}`);
    }
    return `<div class="sc-srch-row" role="none">${row}</div>`;
}
function helpRow(h, rank) {
    const d = h.doc;
    const preview = D() && D().teacherMode === 'preview';
    const tour = d.tour && !(d.needsClass && preview) ? d.tour : '';
    const own = d.act;   // a run-time document (Get your students in, Make your free class)
    const showMe = tour || (own && own.kind === 'point');
    const main = own ? { g: 'help', id: d.id, rank, action: own.kind === 'signup' ? 'signup' : 'show', kind: own.kind, ptr: own.ptr }
        : tour ? { g: 'help', id: d.id, rank, action: 'tour', tour } : { g: 'help', id: d.id, rank, action: 'read', article: d.id };
    const pill = showMe ? `<span class="sc-srch-show" aria-hidden="true">Show me</span>` : '';
    let row = opt('main', `<span class="sc-srch-ic" aria-hidden="true">${ICON.help}</span><span class="sc-srch-tx"><b>${esc(d.title)}</b>${d.line ? `<small>${esc(d.line)}</small>` : ''}</span>${pill}`,
        attrs(main), showMe ? `Show me: ${d.title}` : undefined);
    if (tour) row += opt('chip', 'Read', attrs({ g: 'help', id: d.id, rank, action: 'read', article: d.id }), `Read: ${d.title}`);
    return `<div class="sc-srch-row" role="none">${row}</div>`;
}
function badgeRow(h, rank) {
    const d = h.doc;
    const b = BADGES && BADGES.states.get(d.id);
    const state = b ? b.state : '';
    const line = state === 'on-its-way' ? 'On its way: right the first time in 1 of 2 lessons.' : state === 'earned' ? `Earned. ${d.body}` : d.body;
    return `<div class="sc-srch-row" role="none">${opt('main', `<span class="sc-srch-ic${state ? ` ${state}` : ''}" aria-hidden="true">${ICON.badge}</span><span class="sc-srch-tx"><b>${esc(d.title)}</b><small>${esc(line)}</small></span>${state ? `<span class="sc-srch-tags"><span class="sc-srch-tag${state === 'earned' ? ' on' : ''}">${esc(BADGE_WORD[state])}</span></span>` : ''}`,
        attrs({ g: 'badge', id: d.id, rank, action: 'badges' }))}</div>`;
}
function classRow(h, rank) {
    const d = h.doc;
    const ini = (d.title || d.code).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    let row = opt('main', `<span class="sc-srch-ic cls" aria-hidden="true">${esc(ini)}</span><span class="sc-srch-tx"><b>${esc(d.title)}</b><small>Class code ${esc(d.code)}${d.current ? ' · the class you\u2019re in' : ''}</small></span>`,
        d.current ? attrs({ g: 'class', id: d.code, rank, action: 'class' }) : `${attrs({ g: 'class', id: d.code, rank, action: 'switch' })} data-t="switch" data-code="${esc(d.code)}"`,
        d.current ? `Open ${d.title}` : `Switch to ${d.title}`);
    if (d.current) row += opt('chip', 'Copy code', `${attrs({ g: 'class', id: d.code, rank, action: 'copy' })} data-t="copy"`, `Copy class code ${d.code}`);
    return `<div class="sc-srch-row" role="none">${row}</div>`;
}
const ROWS = { lesson: lessonRow, help: helpRow, badge: badgeRow, class: classRow };

// ------------------------------------------------------------------ drawing ------------------
function setList(inner, foot, said) {
    opts = [];
    n = 0;
    list.innerHTML = `<span class="sr" id="sc-srch-lh">${inner.title}</span>${inner.body()}`;
    list.setAttribute('aria-labelledby', 'sc-srch-lh');
    wrap.querySelector('#sc-srch-foot').innerHTML = foot;
    act = -1;
    input.removeAttribute('aria-activedescendant');
    say(said);
}
function say(t) { if (live.textContent !== t) { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); } }
const footKeys = '<span class="sc-srch-keys"><kbd>↑</kbd> <kbd>↓</kbd> to move · <kbd>Enter</kbd> to open</span>';
function foot(lessons) {
    return `${footKeys}${lessons ? '<span>Times are our estimates.</span>' : ''}${teacher() ? '' : '<span>What you type stays on this device.</span>'}`;
}

// The suggestions: the person's stage, from what the dashboard already has.
function facts() {
    const d = D();
    if (teacher()) {
        const t = teacherApi();
        const st = window.agNextStep && window.agNextStep.stage ? window.agNextStep.stage() : null;
        let started = 0;
        if (t) t.assignedIds().forEach((id) => { started = Math.max(started, t.progress(id).started); });
        return { face: 'teacher', mode: d.teacherMode || 'preview', noClass: !!d.noClass, step: st ? st.step : '', waiting: !!(st && st.waiting), nx: st && st.nx,
            hasClass: !!t, students: t ? t.students.length : 0, assigned: t ? t.assignedIds().length : 0, started };
    }
    const a = assignedMap();
    let next = null;
    for (const id of a.keys()) {
        const i = C.byId(id);
        if (!i) continue;
        const p = C.progress(i);
        if (!p || p.state !== 'done') { next = { id: i.id, name: i.name }; break; }
    }
    const g = C.keepGoing()[0];
    let onItsWay = null;
    if (BADGES) {
        const b = [...BADGES.states.values()].find((x) => x.state === 'on-its-way');
        if (b) {
            const k = BADGES.all.catalog[b.id] || {};
            let go = null;
            try {
                const classes = studentClasses();
                const nx = BADGES.nextFor(b, BADGES.all, { assigned: [...new Set(classes.flatMap((c) => (c.items || []).map((it) => it.id)))], startedPacks: [] });
                const i = nx && C.byId(nx.module);
                if (i) go = { id: i.id, name: i.name };
            } catch (e) { /* no next step for this one */ }
            onItsWay = { id: b.id, name: k.studentName || k.name || b.id, go };
        }
    }
    const sh = C.byId(d.start && d.start.lead);
    return { face: 'student', inClass: studentClasses().length > 0, next, going: g && !(next && g.id === next.id) ? { id: g.id, name: g.name } : null, onItsWay, startHere: sh ? { id: sh.id, name: sh.name } : null };
}
let SUGG = [];
function drawSuggestions() {
    SUGG = suggestions(facts());
    setList({ title: 'Suggested for you', body: () => `<div role="group" aria-labelledby="sc-srch-gs"><div class="sc-srch-gh" role="presentation" id="sc-srch-gs">Suggested for you</div>${SUGG.map((s, k) => {
        const a = s.act;
        const data = a.kind === 'assign' ? `${attrs({ sugg: s.id, rank: k + 1, kind: a.kind })} data-t="assign" data-tid="${esc(a.id)}"` : attrs({ sugg: s.id, rank: k + 1, kind: a.kind, ptr: a.ptr, tour: a.tour, article: a.article, view: a.view, tab: a.tab, id: a.id });
        return `<div class="sc-srch-row" role="none">${opt('main sugg', `<span class="sc-srch-ic" aria-hidden="true">${ICON.next}</span><span class="sc-srch-tx"><b>${esc(s.title)}</b><small>${esc(s.line)}</small></span>`, data)}</div>`;
    }).join('')}</div>` }, foot(), SUGG.length ? `${SUGG.length} suggestions. Use the down arrow to hear them.` : '');
}
function drawResults(q) {
    if (!ENG) { setList({ title: 'Search results', body: () => '<p class="sc-srch-empty">Looking…</p>' }, foot(), ''); return; }
    const assigned = assignedMap();
    const sugg = SUGG.length ? SUGG : suggestions(facts());
    const going = C.keepGoing().map((i) => i.id);
    const eng = withExtra(ENG, extraDocs());
    const hits = search(eng, q, { face: face(), boost: boosts({ suggested: sugg, assigned: [...assigned.keys()], going }) });
    const groups = grouped(hits, face());
    if (!groups.length) { drawEmpty(q); return; }
    clearTimeout(noResT);
    let rank = 0;
    const total = groups.reduce((s, g) => s + g.list.length, 0);
    setList({ title: 'Search results', body: () => groups.map((g, gi) => `<div role="group" aria-labelledby="sc-srch-g${gi}"><div class="sc-srch-gh" role="presentation" id="sc-srch-g${gi}">${esc(g.title)}</div>${g.list.map((h) => ROWS[g.g](h, ++rank, assigned)).join('')}</div>`).join('') },
        foot(groups.some((g) => g.list.some((h) => h.doc.g === 'lesson'))), `${total} result${total === 1 ? '' : 's'}.`);
}
function drawEmpty(q) {
    const ex = EXAMPLES[face()];
    const tell = teacher() ? `<div role="group" aria-labelledby="sc-srch-gt"><div class="sc-srch-gh" role="presentation" id="sc-srch-gt">Still not there?</div><div class="sc-srch-row" role="none">${opt('main tell', `<span class="sc-srch-ic" aria-hidden="true">${ICON.next}</span><span class="sc-srch-tx"><b>Tell us what you were looking for</b><small>It goes straight to the team. We read every note.</small></span>`, attrs({ tell: '1' }))}</div></div>` : '';
    setList({ title: 'No match', body: () => `<p class="sc-srch-empty"><b>No match for that.</b> Try one of these:</p>
        <div role="group" aria-label="Example searches" class="sc-srch-exs">${ex.map((e) => `<div class="sc-srch-row" role="none">${opt('chip ex', esc(e), attrs({ example: e }), `Search for ${e}`)}</div>`).join('')}</div>${tell}` },
    foot(), 'No match. Try one of the example searches.');
    // Recorded once the person stops typing (a teacher's query rides along; a student's never does).
    clearTimeout(noResT);
    noResT = setTimeout(() => {
        if (!open || input.value.trim() !== q.trim() || noResSaid === q.trim()) return;
        noResSaid = q.trim();
        event('search_no_results', { q });
    }, NO_RESULTS_MS);
}
// The same words drawn again (badges or a class arriving late) keep the marked option and the
// scroll (AA-173). By what the option does, not by its place: a late badge can add rows above it.
let drawnQ = null;
const optKey = (el) => { const s = el.dataset; return [s.g, s.id, s.action, s.sugg, s.example, s.tell].map((v) => v || '').join('|'); };
function keepMark(was, scroll) {
    pop.scrollTop = scroll;
    if (!was) return;
    const k = opts.findIndex((id) => { const el = document.getElementById(id); return el && optKey(el) === was; });
    if (k >= 0) mark(k);
}
function draw() {
    label();
    const q = input.value;
    const cur = q === drawnQ && act >= 0 && document.getElementById(opts[act]);
    const was = cur ? optKey(cur) : '';
    const scroll = q === drawnQ ? pop.scrollTop : 0;
    drawnQ = q;
    wrap.querySelector('#sc-srch-x').hidden = !q;
    if (!q.trim()) drawSuggestions(); else drawResults(q);
    place();
    keepMark(was, scroll);
}

// ------------------------------------------------------------------ open / close -------------
function place() {
    if (!open) return;
    const vw = document.documentElement.clientWidth;
    const top = document.getElementById('sc-top');
    const tb = narrow() ? box.getBoundingClientRect().bottom : (top ? top.getBoundingClientRect().bottom : 64);
    const w = Math.min(640, vw - 16);
    const r = box.getBoundingClientRect();
    // Opened from the button, the box sits across the top (a phone) or at the top right, 720 px
    // at most (a crowded bar on a wide screen): the list takes the box's width and left edge.
    const left = narrow() ? r.left : Math.max(8, Math.min(r.right - w, vw - w - 8));
    pop.style.left = `${left}px`;
    pop.style.width = `${narrow() ? r.width : w}px`;
    pop.style.top = `${Math.round(tb + 6)}px`;
    pop.style.maxHeight = `${Math.max(160, window.innerHeight - tb - 18)}px`;
}
function openPanel(source) {
    if (open) return;
    open = true;
    lastSource = source || lastSource;
    pop.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    wrap.classList.add('on');
    drawnQ = null;   // a fresh opening starts with nothing marked
    draw();
    event('search_open', { source: lastSource, count: input.value.trim() ? 0 : SUGG.length });
    loadIndex().then(() => { if (open && input.value.trim()) draw(); }).catch(() => { if (open && input.value.trim()) setList({ title: 'Search results', body: () => '<p class="sc-srch-empty">Search couldn\u2019t load just now. Try again in a minute.</p>' }, foot(), 'Search could not load.'); });
    loadStudentBadges().then(() => { if (open) draw(); });
}
function closePanel({ focusBack = false } = {}) {
    clearTimeout(noResT);
    if (!open && !wrap.classList.contains('open')) return;
    open = false;
    pop.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    wrap.classList.remove('on');
    if (wrap.classList.contains('open')) {
        wrap.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        if (focusBack) (opener && document.contains(opener) && opener.getClientRects().length ? opener : btn).focus();
    }
    refit();
}
function openWide(source) {
    opener = document.activeElement;
    wrap.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    nextSource = source;
    input.focus();
    openPanel(source);
}
function focusSearch(source) {
    if (narrow()) { openWide(source); return; }
    nextSource = source;
    input.focus();
    input.select();
    openPanel(source);
}

// ------------------------------------------------------------------ keys and actions ---------
function mark(k) {
    const els = opts.map((id) => document.getElementById(id)).filter(Boolean);
    if (!els.length) return;
    act = (k + els.length) % els.length;
    els.forEach((el, i) => el.setAttribute('aria-selected', String(i === act)));
    const el = els[act];
    input.setAttribute('aria-activedescendant', el.id);
    el.scrollIntoView({ block: 'nearest' });
}
function onKey(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!open) openPanel('keys');
        const els = opts.length;
        if (!els) return;
        mark(act < 0 ? (e.key === 'ArrowDown' ? 0 : els - 1) : act + (e.key === 'ArrowDown' ? 1 : -1));
        return;
    }
    if (e.key === 'Home' && open && act >= 0) { e.preventDefault(); mark(0); return; }
    if (e.key === 'End' && open && act >= 0) { e.preventDefault(); mark(opts.length - 1); return; }
    if (e.key === 'Enter') {
        if (!open) { openPanel('keys'); return; }
        e.preventDefault();
        const id = act >= 0 ? opts[act] : opts[0];
        const el = id && document.getElementById(id);
        if (el) el.click();
        return;
    }
    if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (open && !wrap.classList.contains('open')) { closePanel(); return; }
        if (wrap.classList.contains('open')) { closePanel({ focusBack: true }); return; }
        if (input.value) { input.value = ''; draw(); }
        return;
    }
    if (e.key === 'Tab' && open && !wrap.classList.contains('open')) closePanel();
}
function onPick(e) {
    const o = e.target.closest('.sc-srch-o');
    if (!o) return;
    const s = o.dataset;
    const rank = Number(s.rank) || 0;
    // Example searches fill the box and search.
    if (s.example) { input.value = s.example; input.focus(); draw(); return; }
    if (s.tell) {
        event('search_result_click', { itemType: 'feedback', id: 'tell-us', rank: 0, action: 'feedback' });
        closePanel({ focusBack: true });
        if (window.openComms) window.openComms();
        return;
    }
    if (s.sugg) {
        event('suggest_click', { id: s.sugg, rank });
        // data-t="assign" is the Showcase's own: it opens the Assign sheet after this.
        if (s.kind === 'assign') { closePanel(); return; }
        closePanel();
        perform({ kind: s.kind, ptr: s.ptr, tour: s.tour, article: s.article, view: s.view, tab: s.tab, id: s.id });
        return;
    }
    event('search_result_click', { itemType: s.g, id: s.id, rank, action: s.action });
    // The Showcase's own buttons (Assign, switch class, Copy code) carry on to its click handler.
    if (o.dataset.t) { closePanel(); return; }
    closePanel();
    if (s.g === 'lesson') {
        if (s.action === 'assign-preview') { perform({ kind: 'open', id: s.id }); return; }
        perform({ kind: 'open', id: s.id, url: s.url });
        return;
    }
    if (s.g === 'help') {
        if (s.action === 'tour') perform({ kind: 'tour', tour: s.tour });
        else if (s.action === 'signup') perform({ kind: 'signup' });
        else if (s.action === 'show') perform({ kind: s.kind, ptr: s.ptr });
        else perform({ kind: 'article', article: s.article || s.id });
        return;
    }
    if (s.g === 'badge') { perform({ kind: 'view', view: 'badges' }); return; }
    if (s.g === 'class') { const t = teacherApi(); if (t) t.setTab('overview'); }
}
function perform(a) {
    const help = window.AgHelp;
    switch (a.kind) {
        case 'open': if (!C.openDetail(a.id, focusTarget()) && a.url) window.location.href = a.url; break;
        case 'tour': if (help) help.tour(a.tour, 'search'); break;
        case 'article': if (help) help.open(a.article); break;
        case 'point': if (help && help.point && PTR[a.ptr]) help.point(PTR[a.ptr], { onEnd: () => { if (window.agNextStep) window.agNextStep.redraw(); } }); break;
        case 'signup': window.location.href = SIGN_UP; break;
        case 'tab': { const t = teacherApi(); if (t) t.setTab(a.tab); break; }
        case 'view': C.show(a.view); break;
        default: break;
    }
}
// Where focus goes when a product page opened from search closes: the box, or its button.
const focusTarget = () => (narrow() ? btn : input);

// ------------------------------------------------------------------ mount --------------------
// FIT (TR1, "the top bar fits"). How crowded the bar is depends on the face, the class pill's
// name and the pills shown, so the box measures it instead of guessing at widths: the full box,
// then a narrower one, then the magnifying-glass button, then that button with the bar's
// words collapsed (where text renders wider, as on CI's Linux runners), whichever is the first that leaves
// nothing in .sc-me off the screen or over the tabs. (At 420px and under, the CSS alone makes it
// the button.) Never while the box is open across the top.
function crowded() {
    const top = wrap.closest('.sc-top');
    if (!top) return false;
    const tabs = top.querySelector('.sc-tabs');
    const tb = tabs && getComputedStyle(tabs).position !== 'fixed' && tabs.getClientRects().length ? tabs.getBoundingClientRect() : null;
    const me = wrap.closest('.sc-me');
    // The logo needs clear space before the menu too (AA-177).
    const word = top.querySelector('.sc-brand');
    if (tb && word) {
        const r = word.getBoundingClientRect();
        if (Math.max(r.right, r.left + word.scrollWidth) > tb.left - 8 && r.top < tb.bottom - 1 && tb.top < r.bottom - 1) return true;
    }
    // Inside the bar's own padding, not just on the screen, so the avatar never sits on the edge.
    const right = Math.min(innerWidth, top.getBoundingClientRect().right - (parseFloat(getComputedStyle(top).paddingRight) || 0));
    for (const el of (me ? me.children : [])) {
        if (el.hidden || !el.getClientRects().length) continue;
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        if (r.right > right + 0.5 || r.left < -0.5) return true;
        if (tb && r.left < tb.right - 1 && tb.left < r.right - 1 && r.top < tb.bottom - 1 && tb.top < r.bottom - 1) return true;
    }
    return false;
}
const FITS = ['wide', 'mid', 'btn', 'word', 'tight'], FIT_TRIES = 4;
let fitKey = null, fitTries = 0, fontsN = 0;
// What decides how much room the bar needs: the window, the face, the fonts, and what .sc-me holds.
function barKey() {
    const me = wrap.closest('.sc-me');
    return [innerWidth, face(), fontsN, ...[...(me ? me.children : [])].filter((el) => !el.contains(wrap))
        .map((el) => `${el.hidden}${el.querySelectorAll('[hidden]').length}${el.textContent}`)].join('|');
}
function fit() {
    // Never while the box is in use: hiding a focused box would drop the person's focus.
    if (!wrap || open || wrap.classList.contains('open') || document.activeElement === input) return;
    const top = wrap.closest('.sc-top');
    // Each try starts from the widest layout, and changing the layout can move the bar a frame
    // late, which asks for another fit: with text a little wider than usual that never ended
    // (CI caught it, AA-177). So the same bar gets FIT_TRIES fresh tries, then only tightens.
    const key = barKey();
    if (key !== fitKey) { fitKey = key; fitTries = 0; }
    const from = ++fitTries > FIT_TRIES ? Math.max(0, FITS.indexOf(wrap.dataset.fit)) : 0;
    for (const f of FITS.slice(from)) {
        wrap.dataset.fit = f;
        // Last: the bar's own next collapse steps at once (the wordmark's words, the pills' words,
        // tighter gaps: showcase.css "tight"), where text renders wider than usual.
        // Just before it, the wordmark's words alone (AA-177), so the pills keep theirs.
        if (top) { top.classList.toggle('sc-srch-word', f === 'word'); top.classList.toggle('sc-srch-tight', f === 'tight'); }
        if (f === 'tight' || !crowded()) break;
    }
}
let fitQ = 0;
function refit() { if (!fitQ) fitQ = requestAnimationFrame(() => { fitQ = 0; fit(); }); }

export function mount(host, hooks) {
    wrap = host;
    C = hooks;
    frame();
    input.addEventListener('focus', () => { openPanel(nextSource || 'click'); nextSource = ''; });
    input.addEventListener('input', () => { if (!open) openPanel('typing'); draw(); });
    input.addEventListener('keydown', onKey);
    input.addEventListener('blur', () => refit());
    input.addEventListener('click', () => { if (!open) openPanel('click'); });
    btn.addEventListener('click', () => openWide('button'));
    wrap.querySelector('#sc-srch-x').addEventListener('click', () => { input.value = ''; input.focus(); draw(); });
    wrap.querySelector('#sc-srch-done').addEventListener('click', () => closePanel({ focusBack: true }));
    // Pressing an option never takes focus from the box.
    pop.addEventListener('mousedown', (e) => { if (e.target.closest('.sc-srch-o')) e.preventDefault(); });
    pop.addEventListener('click', onPick);
    pop.addEventListener('mousemove', (e) => {
        const o = e.target.closest('.sc-srch-o');
        if (!o) return;
        const k = opts.indexOf(o.id);
        if (k >= 0 && k !== act) mark(k);
    });
    // Leaving the search (a click or Tab elsewhere) closes the list.
    document.addEventListener('pointerdown', (e) => { if (open && !wrap.contains(e.target)) closePanel(); }, true);
    wrap.addEventListener('focusout', (e) => { if (open && e.relatedTarget && !wrap.contains(e.relatedTarget)) closePanel(); });
    // "/" from anywhere that isn't a text field, a dialog or the Help panel.
    document.addEventListener('keydown', (e) => {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
        const a = document.activeElement;
        if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
        if (document.querySelector('dialog[open], .agh-panel') || html.classList.contains('ag-welcome')) return;
        e.preventDefault();
        focusSearch('slash');
    });
    window.addEventListener('resize', () => { if (open) place(); fit(); refit(); });
    // The bar changes under the box (a class pill, the save pill, the teacher's face): fit again.
    const me = wrap.closest('.sc-me');
    if (me && window.MutationObserver) {
        new MutationObserver((list) => { if (list.some((m) => !wrap.contains(m.target))) refit(); })
            .observe(me, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });
        new MutationObserver(refit).observe(html, { attributes: true, attributeFilter: ['class'] });
    }
    // Chromium can apply the bar's own :has() rules a frame late (showcase.css, AA-140), which
    // moves things after a fit: watch the bar's size too. fit() only tightens
    // after a few tries on the same bar, so this settles.
    // Web fonts arriving late widen the tabs and push the buttons right without resizing .sc-me,
    // so every part of the bar is watched, and the fonts too (CI caught it, AA-160).
    const bar = me && me.closest('.sc-top');
    if (bar && window.ResizeObserver) { const ro = new ResizeObserver(refit); [bar, ...bar.children, ...me.children].forEach((el) => ro.observe(el)); }
    if (document.fonts) { document.fonts.ready.then(refit); document.fonts.addEventListener('loadingdone', () => { fontsN++; refit(); }); }
    refit();
    window.addEventListener('scroll', () => { if (open) place(); }, { passive: true });
    ['ag:dash', 'ag:teacher', 'ag:role'].forEach((ev) => window.addEventListener(ev, () => { label(); if (open) draw(); }));
}
