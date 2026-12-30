// THE SHOWCASE'S TEACHER FACE (AA-58, storyboard v1.3). Loaded by /dashboard/showcase.js
// when the visitor is a teacher: a signed-in teacher (Mission Control's class) or a teacher
// preview (picked "I'm a teacher", nothing saved yet). It draws, and only draws:
//   - Home: the class hero ("Worth five minutes tomorrow", Open the report, Show join code,
//     Assigned this week), then Assigned to <class>, Could use a check-in, Ready to project
//     and the catalog rows.
//   - The class switcher pill in the top bar and the teacher's avatar menu.
//   - The teacher's product page buttons: Assign… / ✓ Assigned · Edit, Present, Try it, the
//     class progress line and the guide line.
//   - The Assign sheet (one item: whole class or chosen students, optional due date) and the
//     yellow "Assigning to …" banner for starting from students. After a successful assign the
//     sheet stays open on "Assigned" with Also post it in Google Classroom (AA-136, GC1).
//   - The product page's Share to Google Classroom link (AA-136), a signed-in teacher only.
// Everything it shows comes from window.agTeacher, which /mission-control/teacher.js
// publishes, and every write goes through it (teacher.js owns the class, the roster and
// Firestore). The Class tab itself (Overview, Students, Reports) is
// teacher.js's own markup, mounted in #sc-class-host.
//
// Never here: a student's face or photo (initials only), a way for an adult to type text that
// reaches a student, or anything about students on Show on screen.

import { dueChoices, dueLabel, dayOf, isDueDay, ymdOf } from '/js/due-date.js';
import { rowFor, playbookUrl } from '/for-teachers/hub-data.js';
import { GUIDES, GUIDE_FOR_ITEM, GUIDE_BUNDLE, hasGuide } from '/mission-control/plan-config.js';
import { teachUrl } from '/js/live-core.js';
import { SIGN_UP } from '/dashboard/welcome-core.js';
import { shareLink, openShare, copyLink, shareBody, copyText, GC_BODY, GC_COPIED } from '/js/gc-share.js';

let C = null;                  // showcase.js's toolkit, from init()
const T = () => (window.agTeacher && window.agTeacher.ready ? window.agTeacher : null);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const SIGN_IN = '/mission-control/';
// WL1 (AA-89): every "Make my free class" in a teacher preview goes to Mission Control's
// create-account mode (/mission-control/?new=1), then its first-class screen.
const isPreview = () => !window.agTeacher && C.D() && C.D().teacherMode === 'preview';
const ICON = {
    screen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 17.5h.01"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14"/><path d="m21 3-7 18-4-7-7-4z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};

export function init(ctx) { C = ctx; gcLoadSkills(); }

// ---------------------------------------------------------------- small helpers -------------
const tent = (initials) => `<span class="sc-tent" aria-hidden="true">${esc(initials)}</span>`;
const dueDayLong = (ymd) => { const d = dayOf(ymd); return d ? d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : ''; };
function whoLine(w) {
    if (!w || !w.assigned) return '';
    const who = w.whole ? 'Whole class' : plural(w.uids.length, 'student');
    return `${who}${w.due ? ` · ${dueLabel(w.due).replace(/^Due/, 'due')}` : ''}`;
}
function guideOf(i) {
    const gid = GUIDE_FOR_ITEM[i.id] || ((i.type === 'lab' || i.type === 'challenge') ? i.pack : gameOf(i));
    return GUIDES.find((g) => g.id === gid && hasGuide(g)) || null;
}
// AN ESTAMPA (AA-118) is assigned as its niveles: "Assign all 3 levels" writes each nivel's id
// through the same api.assign (Mission Control's setItemAssignment), in order, so every report,
// rollup and rule keeps working per nivel and existing single-story assignments are untouched.
// Who has it is read across the niveles (they are assigned together); a student sees ONE item.
const nivIds = (i) => (i && i.type === 'estampa' ? i.niveles.map((nv) => nv.id) : null);
function who(i) {
    const t = T();
    if (!t || !i) return null;
    const ids = nivIds(i);
    if (i.type === 'your-move') {
        const w = t.whoFor(i.game || i.id);
        // `has`: what is assigned now ('' the whole game, or a level's slug), whichever tile she opened.
        return w && { ...w, has: w.assigned ? w.mode || '' : null, assigned: w.assigned && (i.level ? !w.mode || w.mode === i.level : !w.mode) };
    }
    if (!ids) return t.whoFor(i.id);
    const ws = ids.map((id) => t.whoFor(id)).filter(Boolean);
    if (!ws.length) return null;
    const on = ws.filter((w) => w.assigned);
    return { whole: on.length > 0 && on.every((w) => w.whole), uids: [...new Set(on.flatMap((w) => w.uids))], due: (on.find((w) => w.due) || {}).due || '', assigned: on.length > 0 };
}
async function assignItem(i, opts) {
    const ids = nivIds(i);
    if (!ids) return T().assign(gameOf(i), opts);
    for (const id of ids) await T().assign(id, opts);
    return undefined;
}
// Class progress and reports stay per nivel (ES2 brings the Estampa's own): its first nivel stands in.
const firstId = (i) => (nivIds(i) ? nivIds(i)[0] : gameOf(i));
// YOUR MOVE (AA-262): a level's tile belongs to one lesson, and that lesson is what is assigned, with the level beside it
// (setItemAssignment's `mode`). gameOf(): the id Mission Control knows. shownAs(): the item for what is assigned now.
function gameOf(i) { return i.game || i.id; }
function shownAs(i) {
    const w = i.type === 'your-move' && !i.level ? T() && T().whoFor(i.id) : null;
    return (w && w.assigned && w.mode && C.BY().get(`${i.id}:${w.mode}`)) || i;
}
function presentHref(i) {
    if (i.type === 'estampa') {
        const nv = i.niveles[0];
        const t = T();
        return (t && t.presentUrl(nv.id)) || `${nv.url}?mode=presentar`;
    }
    if (i.type === 'sim' || i.type === 'skill-lab' || i.type === 'core' || i.type === 'your-move') return i.src && i.src.present ? `${i.url}#present` : '';
    // A practice game with `present: true` (¿Ser o estar?, AA-66) opens with Present mode on
    // (#present, as on the sims; AA-60 VS2). The page turns it on for a teacher account only.
    if (i.type === 'game') return i.src && i.src.present ? `${i.url}#present` : '';
    // A video (AA-129): Present to class, full screen with big controls; nothing saved for students.
    if (i.type === 'video') return i.src && i.src.present ? `${i.url}?clase=1` : '';
    if (i.type !== 'story') return '';
    const t = T();
    if (i.course) return '';   // an Español course has no Present mode: its Teach it live is its own button (AA-268)
    const u = t && t.presentUrl(i.id);
    return u || `${i.url}?mode=presentar`;
}
const presentable = (i) => !!presentHref(i);

// ---------------------------------------------------------------- the top bar ---------------
// The class switcher pill: class name and code; opens Your classes, New class (Pro), the code
// with Copy, Show the code on screen and Print the join poster.
export function renderTop() {
    const host = $('sc-clsw');
    if (!host) return;
    const t = T();
    if (!t) { host.hidden = true; return; }
    host.hidden = false;
    const btn = $('sc-cls-btn');
    btn.querySelector('.cn').textContent = t.className;
    btn.querySelector('.cc').textContent = t.code;
        if (!$('sc-clsmenu').hidden) $('sc-clsmenu').innerHTML = clsMenuHTML();
}
function clsMenuHTML() {
    const t = T();
    const rows = t.classes.map((c) => `<button class="sc-ai" type="button" data-t="switch" data-code="${esc(c.code)}"${c.code === t.code ? ' aria-current="true"' : ''}>
        <span class="sc-dotg${c.code === t.code ? '' : ' off'}" aria-hidden="true"></span><span class="grow">${esc(c.name)}${c.readOnly ? ' <small>· read-only</small>' : ''}</span><em>${esc(c.code)}</em></button>`).join('');
    return `<div class="sc-acct-h"><div><b id="sc-clsmenu-h">Your classes</b><small>Switching changes what you see here</small></div></div>
        ${rows}
        <button class="sc-ai" type="button" data-t="newclass">${ICON.plus}New class${t.pro ? '' : '<em class="sc-pro">Pro</em>'}</button>
        ${t.readOnly ? '' : '<button class="sc-ai" type="button" data-t="rename"><span class="sc-ico" aria-hidden="true"></span>Rename this class</button>'}
        ${t.readOnly || !window.AARestart ? '' : '<button class="sc-ai" type="button" data-t="restart"><span class="sc-ico" aria-hidden="true"></span>Start a new semester</button>'}
        <button class="sc-ai" type="button" data-t="delete"><span class="sc-ico" aria-hidden="true"></span>Delete this class</button>
        <div class="sc-aset sc-cmcode"><span>Class code <b>${esc(t.code)}</b></span><button class="sc-mini" type="button" data-t="copy">Copy<span class="sr"> the class code</span></button></div>
        <button class="sc-ai" type="button" data-t="wall">${ICON.screen}Show the code on screen</button>
        <button class="sc-ai" type="button" data-t="print">${ICON.print}Print the join poster</button>`;
}
function openClsMenu() {
    const m = $('sc-clsmenu');
    m.innerHTML = clsMenuHTML();
    m.hidden = false;
    $('sc-cls-btn').setAttribute('aria-expanded', 'true');
    const cur = m.querySelector('[aria-current]') || m.querySelector('.sc-ai');
    if (cur) cur.focus();
}
export function closeClsMenu(focusBtn) {
    const m = $('sc-clsmenu');
    if (!m || m.hidden) return false;
    m.hidden = true;
    $('sc-cls-btn').setAttribute('aria-expanded', 'false');
    if (focusBtn) $('sc-cls-btn').focus();
    return true;
}

// The avatar menu: Teaching guides (/for-teachers/, AA-261), Plan & billing, Invite a colleague (AA-186), Help Center, Motion, Sign out. Comms and
// the ? (Help on this page) are buttons in the top bar (showcase.js).
export function acctHTML(seg, motion) {
    const t = T();
    const d = C.D();
    const name = (t && t.teacherName) || d.name || (isPreview() ? 'Teacher preview' : 'Teacher');
    const sub = t ? `${t.className} · ${t.pro ? 'Pro' : 'Free plan'}` : (isPreview() ? (d.noClass ? 'No class yet' : 'Not signed in') : 'Loading your class…');
    const initial = esc(name.charAt(0).toUpperCase());
    const plan = isPreview()
        ? `<a class="sc-ai" href="${SIGN_UP}">${ICON.plus}Make my free class</a>`
        : (t && t.pro
            ? `<a class="sc-ai" href="${esc(t.billingUrl())}" target="_blank" rel="noopener">${ICON.card}Plan &amp; billing<em>Pro</em></a>`
            : `<button class="sc-ai" type="button" data-t="plan">${ICON.card}Plan &amp; billing<em>Free</em></button>`);
    return `<div class="sc-acct-h"><span class="sc-av big" aria-hidden="true">${initial}</span><div><b id="sc-acct-name">${esc(name)}</b><small>${esc(sub)}</small></div></div>
        ${isPreview() ? '' : `<a class="sc-ai" href="/for-teachers/">${ICON.book}Teaching guides</a>`}
        ${plan}
        <button class="sc-ai" type="button" data-t="invite">${ICON.send}Invite a colleague</button>
        <a class="sc-ai" href="/help/">${ICON.help}Help Center</a>
        ${isPreview() && !d.noClass ? `<button class="sc-ai" type="button" data-acct="switch">${C.UI.user}I'm a student, switch</button>` : ''}
        ${seg('motion', 'Motion', [['full', 'Full'], ['less', 'Less']], motion)}
        <button class="sc-ai out" type="button" data-acct="signout">${C.UI.out}Sign out on this device</button>`;
}
export const avatarLetter = () => {
    const t = T();
    const n = (t && t.teacherName) || C.D().name || 'T';
    return esc(n.charAt(0).toUpperCase());
};

// ---------------------------------------------------------------- Home ----------------------
export function renderHero() {
    const inEl = $('sc-hero-in');
    $('sc-hero-nav').innerHTML = '';
    const t = T();
    // A teacher preview's hero is the students' own (showcase.js renderHero, WL1).
    if (!t) {
        inEl.innerHTML = `<div class="sc-slide sc-tslide"><div class="sc-hero-txt"><p class="sc-eyebrow"><i aria-hidden="true"></i>Mission Control · Your class</p>
            <h1 id="sc-hero-title" tabindex="-1">Loading your class…</h1></div></div>`;
        return;
    }
    const { n, active } = t.activeThisWeek();
    const ids = t.assignedIds();
    const r = t.reteach();
    const reportId = (r && r.id) || ids[0] || '';
    const h1 = n ? `${active} of ${n} active this week` : 'Nobody has joined yet';
    const blurb = r
        ? `<b class="sc-wfm">Worth five minutes tomorrow:</b> <span${r.lang ? ` lang="${r.lang}"` : ''}>${esc(r.text)}</span> <span class="sc-faint">(<span${r.lang ? ` lang="${r.lang}"` : ''}>${esc(r.name)}</span>)</span>`
        : (n ? 'Once students answer, the choice most of them missed shows here, ready to talk through.'
            : 'Put the code on the board. Students go to allgoodacademy.com/join and type it. No accounts.');
    const rows = C.dedupe(ids).map(shownAs).slice(0, 4).map((i) => {
        const id = firstId(i);
        const p = t.progress(id);
        const w = who(i);
        const pct = p.n ? Math.round((p.done / p.n) * 100) : 0;
        return `<button class="sc-arow" type="button" data-t="report" data-tid="${esc(id)}"><span class="sc-th" aria-hidden="true">${C.artHTML(i)}</span>
            <span class="grow"><b${i.type === 'story' || i.type === 'estampa' ? ' lang="es"' : ''}>${esc(i.name)}</b><small>${p.done} of ${p.n} ${p.verb}${w && w.due ? ` · ${esc(dueLabel(w.due))}` : ''}</small><span class="sc-bar" aria-hidden="true"><i style="width:${Math.max(3, pct)}%"></i></span></span><span class="n" aria-hidden="true">›</span></button>`;
    }).join('');
    inEl.innerHTML = `<div class="sc-slide sc-tslide"><div class="sc-hero-txt">
        <p class="sc-eyebrow"><i aria-hidden="true"></i>Mission Control · ${esc(t.className)}</p>
        <h1 id="sc-hero-title" tabindex="-1">${esc(h1)}</h1>
        <p class="sc-meta"><span>${plural(n, 'student')}</span><span>${plural(ids.length, 'thing')} assigned</span><span>${(() => { const c = t.flagCounts(); return `${c.quiet} quiet · ${c.struggling} need${c.struggling === 1 ? 's' : ''} support`; })()}</span></p>
        <p class="sc-blurb">${blurb}</p>
        <div class="sc-btns">${reportId ? `<button class="sc-btn go" type="button" data-t="report" data-tid="${esc(reportId)}">Open the report</button>` : `<button class="sc-btn go" type="button" data-t="class">Open my class</button>`}
            <button class="sc-btn ghost" type="button" data-t="wall">${ICON.screen}Show join code</button></div>
    </div>
    <div class="sc-hero-stat"><h2>Assigned this week</h2>${rows || '<p class="sc-faint">Nothing yet. Open anything below and press Assign.</p>'}</div></div>`;
}

// ---------------------------------------------------------------- skill tiles (AA-159) ------
// The class's focus skills (AA-134): a teacher tile's lead medal, and its "Your focus" flag.
export const focusIds = () => { const t = window.agTeacher; return (t && t.focus && t.focus.skills) || []; };
// An assigned tile's meta line: "x of y finished" ("played" for a game).
export function tileMeta(i) {
    const t = T();
    const w = who(i);
    if (!t || !w || !w.assigned || i.type === 'estampa') return '';
    const p = t.progress(gameOf(i));
    return `${p.done} of ${p.n} ${p.verb}`;
}
// The pop-up's skills section: "Skills it teaches", or "How <class> is doing" when it is assigned.
export function skillSection(i) {
    const t = T();
    if (!t || !C.ST.ready() || !C.ST.hasMedal(i)) return '';
    const w = who(i);
    const assigned = !!(w && w.assigned);
    let cls = null;
    if (assigned) {
        const p = t.progress(i.id);
        const s = t.classSkills ? t.classSkills(i.id) : null;
        cls = { n: p.n, finished: p.done, skills: s ? s.skills : [], reteach: s ? s.reteach : null };
    }
    return C.ST.teacherSection(i, { focus: focusIds(), assigned, cls, className: t.className });
}

export function homeRows() {
    const t = T();
    const d = C.D();
    let out = '';
    if (t) {
        const opts = {};
        const assigned = C.dedupe(t.assignedIds()).map(shownAs);
        assigned.forEach((i) => { const w = who(i); opts[i.id] = { assigned: w && w.due ? dueLabel(w.due) : (w && !w.whole ? plural(w.uids.length, 'student') : 'Whole class') }; });
        // AA-134: "<class> is working on" (the class's focus skills), drawn by /dashboard/focus.js.
        if (window.AAFocus) out += window.AAFocus.stripHtml();
        out += C.row(`Assigned to ${t.className}`, assigned, { note: 'Tap one for class progress', opts });
        out += C.schoolhouseRow({ all: 'labs', where: 'home' });
        const ck = t.checkIns();
        if (ck.length) {
            out += `<section class="sc-shelf" aria-labelledby="sc-ck-h"><div class="sc-shelf-h"><h2 id="sc-ck-h">Could use a check-in</h2><span class="note">Most useful first. Not grades, just where to look.</span>
                <a class="all" href="/#students" data-sc-view="students">All students</a></div>
                <div class="sc-people">${ck.slice(0, 12).map((s) => `<button class="sc-pcard" type="button" data-t="student" data-uid="${esc(s.uid)}">${tent(s.initials)}<span><b>${esc(s.name)}</b><small>${esc([s.labels.join(' and '), s.reason].filter(Boolean).join(': '))}</small></span></button>`).join('')}</div></section>`;
        }
    }
    if (!t) out += C.schoolhouseRow({ all: 'labs', where: 'home' });
    out += C.row('Ready to project', C.ITEMS().filter((i) => presentable(i) && !(i.n > 1)), { note: 'Present mode for the whole class', wide: true });
    for (const p of d.packs) out += C.row(p.name, C.packItems(p.id), { note: 'Lab Pack', all: 'labs' });
    out += C.skillLabsRow({ all: 'labs' });
    out += C.yourMoveRow();
    out += C.row('Quick games', C.of('game'), { note: '10 minutes or less', all: 'games' });
    out += C.row('Simulations', C.of('sim'), { all: 'sims', wide: true });
    out += C.row('Estampas', C.of('estampa'), { all: 'espanol', wide: true, lang: 'es' });
    out += C.row('Historias en español', C.levelsFirst(C.of('story')), { all: 'espanol', wide: true });
    out += C.row('Videos', C.of('video'), { note: 'Stops to answer, or present to the class', all: 'videos', wide: true });
    out += C.peopleRow({ enter: true });   // AA-300: the world's stories, and the way in to it
    return out;
}
// Cards elsewhere (Labs, Games…) carry the same "Assigned" badge.
export function cardOpts(i) {
    const w = who(i);
    if (!w || !w.assigned) return {};
    return { assigned: w.due ? dueLabel(w.due) : 'Assigned' };
}

// The Class tab before teacher.js is in (a preview, or still loading).
export function classPlaceholder() {
    if (isPreview()) {
        return `<div class="sc-tempty sc-tcenter"><h2>Make a free class to see this</h2><p>Your class code, what you've assigned, and who's quiet or needs support. It takes about a minute.</p>
            <a class="sc-btn go" href="${SIGN_UP}">Make my free class</a>
            ${C.D().noClass ? '' : `<p class="sc-tsign">Already have one? <a href="${SIGN_IN}">Sign in</a></p>`}</div>`;
    }
    return '<p class="sc-tempty" role="status">Loading your class…</p>';
}

// ---------------------------------------------------------------- the product page ----------
// Teach it live (AA-188): the main button on a lesson the live kit runs, for a teacher with a class.
function teachLiveBtn(i) {
    const t = T(), cfg = window.AG_CONFIG;
    if (isPreview() || !t || !t.ready || !t.code || t.readOnly || i.classFormat !== 'live') return '';
    const url = teachUrl(i.id);
    if (!url || !cfg || !cfg.teachLiveFor || !cfg.teachLiveFor(window.AuthCore && window.AuthCore.auth.currentUser, i.id)) return '';
    return `<a class="sc-btn go" href="${esc(url)}" data-name="${esc(i.name)}">${ICON.screen}<span>Teach it live</span><span class="sr">: ${esc(i.name)}</span></a>`;
}
// The Assign button, on a lesson's page, on a core subject's card (AA-237), which passes an id, and on a course's tile, which also
// says which unit: "Assign Unit 1…", then "✓ Assigned · Edit" with who has it in the hidden words.
export function assignButton(i, id = '', unit = '') {
    const t = T();
    const est = i.type === 'estampa';
    const a = id ? ` id="${esc(id)}"` : '';
    const what = est ? `Assign all ${i.niveles.length} levels` : unit ? `Assign ${unit}…` : 'Assign…';
    if (isPreview()) return `<a class="sc-btn go"${a} href="${SIGN_UP}">${what} (make a class first)<span class="sr">: ${esc(i.name)}</span></a>`;
    if (!t) return `<button class="sc-btn go"${a} type="button" disabled>${what}</button>`;
    if (t.readOnly) return '';
    const w = who(i);
    const btn = (cls, html) => `<button class="sc-btn go${cls}"${a} type="button" data-t="assign" data-tid="${esc(i.id)}">${html}<span class="sr">: ${esc(i.name)}</span></button>`;
    if (w && w.assigned) return btn(' on', unit ? `✓ Assigned · Edit<span class="sr">, ${esc(whoLine(w))}</span>` : `✓ Assigned · ${esc(whoLine(w))} · Edit`);
    if (FOR) return btn('', `${est ? `Assign all ${i.niveles.length} levels to` : unit ? `Assign ${unit} to` : 'Assign to'} ${esc(forName())}`);
    return w ? btn('', what) : '';
}
export function detailButtons(i) {
    const live = teachLiveBtn(i);
    const pres = presentHref(i);
    const est = i.type === 'estampa';
    const nm = est ? i.niveles[0].name : i.name;   // the launch log records the nivel that opens
    const present = pres ? `<a class="sc-btn ghost" href="${esc(pres)}" data-name="${esc(nm)}">${ICON.screen}${est ? '<span lang="es">Presentar en clase</span>' : `<span>${i.type === 'game' ? 'Show on screen' : i.type === 'video' ? 'Present to class' : 'Present'}</span>`}<span class="sr"> ${esc(i.name)} to the class</span></a>` : '';
    const tryIt = `<a class="sc-btn ghost" href="${esc(est ? i.niveles[0].url : i.url)}" data-name="${esc(nm)}" data-ns-try>${C.UI.play}<span>${est ? 'Try it yourself' : 'Try it'}</span><span class="sr"> ${esc(i.name)}</span></a>`;
    const assign = assignButton(i);
    // AA-159: "Copy for lesson plan" beside Assign: plain text, the skills' I can lines and standard codes.
    const plan = C.ST.ready() && C.ST.hasMedal(i) ? `<button class="sc-btn ghost" type="button" data-t="plan-copy" data-tid="${esc(i.id)}"><span>Copy for lesson plan</span><span class="sr">: ${esc(i.name)}</span></button>` : '';
    // One main button: with Teach it live there, Assign steps back.
    if (live) return live + assign.replace('sc-btn go', 'sc-btn ghost') + plan + present + tryIt;
    return assign + plan + present + tryIt;
}
// The rest of the lesson's row on /for-teachers/ (AA-261): its playbook, sub plans, answer key and paper
// version, so a teacher on a lesson's page never has to go looking.
function moreGuides(i, shown) {
    const r = rowFor(i);
    if (!r) return '';
    const links = r.playbook ? [`<a href="${esc(playbookUrl(r.item))}">Playbook<span class="sr">: ${esc(r.name)}</span></a>`] : [];
    if (r.sheet) links.push(`<a href="${esc(r.sheet)}">${esc(r.what)}</a>`);
    for (const x of [{ guide: r.guide }, ...(r.more || [])]) {
        if (x.href) { links.push(`<a href="${esc(x.href)}">${esc(x.label)}</a>`); continue; }
        const g = GUIDES.find((y) => y.id === x.guide);
        // A sub plan or escape room. The row's own guide is the Facilitator guide line above, or
        // belongs to the pack's Challenge.
        if (g && g.tptUrl && (g.kind === 'Sub plan' || g.kind === 'Escape room') && !(shown && shown.id === g.id)) links.push(`<a href="${esc(g.tptUrl)}" target="_blank" rel="noopener" data-guide-track="${esc(g.id)}">${esc(g.kind)}: ${esc(g.title)}<span class="sr"> (free, opens TPT)</span></a>`);
    }
    return links.length ? `<p class="sc-tnote">Also for this lesson: ${links.join(' · ')}</p>` : '';
}
// LINKS A TEACHER CAN PASTE (AA-220): one per level (registry `levels`), each with its own Copy button. A core subject (AA-281)
// has one per lesson too, under its level: what it teaches first, the student's title second.
const copyBtn = (id, url, name) => `<button class="sc-mini" type="button" id="${esc(id)}" data-t="level-copy" data-url="${esc(`https://allgoodacademy.com${url}`)}" data-name="${esc(name)}"><span>Copy link</span><span class="sr">: ${esc(name)}</span></button>`;
function levelLinks(i) {
    const levels = i.levels || [];
    if (!levels.length) return '';
    if (i.type !== 'core') return `<details class="sc-levels"><summary>Link to one level</summary><p>Paste a link wherever your class gets its work. It opens that level first.</p><ul>${levels.map((l) => `<li><span>${esc(l.name)}</span>${copyBtn(`sc-lvc-${l.key}`, `${i.url}?level=${l.slug}`, l.name)}</li>`).join('')}</ul></details>`;
    lessonsOff(i);
    return `<details class="sc-levels core"><summary>Link to a level or one lesson</summary><p>Paste a link wherever your class gets its work. Pick a whole level, or just the one lesson a student needs.</p><ul>${levels.map((l) => {
        const list = (l.list || []).filter((x) => !(OFF.get(i.id) || new Set()).has(x.id));
        return `<li><div class="r"><span><b>${esc(l.name)}</b>${l.grades ? `<small>Usually ${esc(l.grades.replace(/^G/, 'g'))}</small>` : ''}</span>${copyBtn(`sc-lvc-${l.key}`, `${i.url}?level=${l.slug}`, l.name)}</div>${list.length ? `
            <button class="sc-lvmore" type="button" id="sc-lvm-${esc(l.key)}" data-t="level-lessons" aria-expanded="false" aria-controls="sc-lvl-${esc(l.key)}"><span class="n">${seeLessons(list.length)}</span><span class="sr"> in ${esc(l.name)}</span>${ICON.chev}</button>
            <ul id="sc-lvl-${esc(l.key)}" hidden>${list.map((x) => `<li class="r" data-lesson="${esc(x.id)}"><span><b>${esc(x.topic || x.name)}</b>${x.topic && x.topic !== x.name ? `<small>${esc(x.name)}</small>` : ''}</span>${copyBtn(`sc-lsc-${x.id}`, `${i.url}#${x.id}`, x.topic || x.name)}</li>`).join('')}</ul>` : ''}</li>`;
    }).join('')}</ul></details>`;
}
const seeLessons = (n) => (n === 1 ? 'See the 1 lesson' : `See the ${n} lessons`);
// One level's lessons at a time. The button she pressed stays where it is when a longer list above it closes.
export function showLessons(btn) {
    if (!btn) return;
    const open = btn.getAttribute('aria-expanded') !== 'true', dlg = $('sc-detail'), top = btn.getBoundingClientRect().top;
    dlg.querySelectorAll('.sc-lvmore').forEach((b) => {
        const on = open && b === btn;
        b.setAttribute('aria-expanded', String(on));
        $(b.getAttribute('aria-controls')).hidden = !on;
    });
    dlg.scrollTop += btn.getBoundingClientRect().top - top;
}
// Lessons switched off in Insider (config/math_lessons, AA-227): no link to one. Read once, when a teacher first opens the
// subject's page; the list is closed then, so a row that goes is gone before she looks. No answer: every lesson shows, as on
// the math page itself, and the lesson's own page still says it is being fixed.
const OFF_DOC = { 'math-with-jodi': 'math_lessons' };
const OFF = new Map();   // subject id -> Set of lesson ids
async function lessonsOff(i) {
    if (!OFF_DOC[i.id] || OFF.has(i.id)) return;
    OFF.set(i.id, new Set());
    try {
        const d = C.D(), { getDoc, doc } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
        const s = await getDoc(doc(d.db, 'artifacts', d.appId, 'config', OFF_DOC[i.id])), off = s.exists() ? s.data().off : [];
        OFF.set(i.id, new Set(Array.isArray(off) ? off : []));
    } catch (e) { OFF.delete(i.id); console.warn('[Showcase] lesson switches not read: every lesson shows', e && e.code); return; }
    const dlg = $('sc-detail');
    if (dlg.dataset.id !== i.id) return;
    dlg.querySelectorAll('.sc-levels [data-lesson]').forEach((li) => {
        if (!OFF.get(i.id).has(li.dataset.lesson)) return;
        const ul = li.parentElement, btn = ul.previousElementSibling;
        li.remove();
        if (ul.children.length) btn.querySelector('.n').textContent = seeLessons(ul.children.length); else { btn.remove(); ul.remove(); }
    });
}
export function detailAfter(i) {
    const t = T();
    let out = '';
    const w = who(i);
    // An Estampa's class view (first-try right, by skill) comes with ES2: no class line here yet.
    if (w && w.assigned && i.type !== 'estampa') {
        const p = t.progress(gameOf(i));
        const pct = p.n ? Math.round((p.done / p.n) * 100) : 0;
        out += `<div class="sc-tclass"><div class="grow"><small>${esc(t.className)} · ${p.done} of ${p.n} ${p.verb}</small><span class="sc-bar" aria-hidden="true"><i style="width:${Math.max(3, pct)}%"></i></span></div>
            <button class="sc-mini" type="button" data-t="report" data-tid="${esc(gameOf(i))}">Open report<span class="sr">: ${esc(i.name)}</span></button></div>`;
    }
    if (t && t.readOnly) out += '<p class="sc-tnote">This class is read-only, so its assignments can\'t change until you renew Pro.</p>';
    // Share to Google Classroom (AA-136): a signed-in teacher with a class, never a preview.
    if (t && t.ready && t.code) out += `<div class="sc-tnote sc-gcline">${gcHTML(i, 'link')}</div>`;
    out += levelLinks(i);
    // The guide line only when this item has a guide (AA-58).
    const g = guideOf(i);
    if (g) {
        const paid = g.tpt && g.tpt !== 'FREE';
        const pro = !!(t && t.pro);
        let line;
        if (g.pdfUrl) line = `free. <button class="sc-linkbtn" type="button" data-guide-pdf="${esc(g.pdfUrl)}" data-guide-id="${esc(g.id)}">Get the lesson plan (PDF)<span class="sr">: ${esc(g.title)} (opens in a new tab)</span></button>`;
        else if (!paid) line = `free on TPT. <a href="${esc(g.tptUrl)}" target="_blank" rel="noopener" data-guide-track="${esc(g.id)}">Get it<span class="sr">: ${esc(g.title)} guide (opens TPT)</span></a>`;
        else if (pro && g.storagePath) line = `included with Pro. <button class="sc-linkbtn" type="button" data-guide-path="${esc(g.storagePath)}" data-guide-id="${esc(g.id)}" data-guide-name="${esc(`Allgood Academy - ${g.title} facilitator guide.pdf`)}">Download PDF<span class="sr">: ${esc(g.title)}</span></button>`;
        else line = `included with Pro · or <a href="${esc(g.tptUrl)}" target="_blank" rel="noopener" data-guide-track="${esc(g.id)}">${esc(g.tpt)} on TPT</a>`;
        out += `<p class="sc-tnote">Facilitator guide: ${line}</p>`;
    }
    out += moreGuides(i, g);
    return out;
}

// ---------------------------------------------------------------- start from students -------
let FOR = null;   // [uid, …] while the yellow banner is up
const nameOf = (uid) => ((T() && T().students.find((s) => s.uid === uid)) || {}).name || 'a student';
const forName = () => (FOR.length === 1 ? nameOf(FOR[0]) : plural(FOR.length, 'student'));
export function startAssignFor(uids) {
    if (!uids || !uids.length) return;
    FOR = uids.slice();
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    const b = $('sc-asbanner');
    b.querySelector('span').textContent = `Assigning to ${forName()}. Pick something below.`;
    b.hidden = false;
    C.go('home', { replace: true });
    window.scrollTo({ top: 0 });
    C.live(`Assigning to ${forName()}. Pick something, then press Assign.`);
    b.querySelector('span').focus();
    C.render();
}
function cancelFor() {
    FOR = null;
    $('sc-asbanner').hidden = true;
    C.render();
}

// ---------------------------------------------------------------- the Assign sheet ----------
let AS = null;          // { id, mode: 'class' | 'some', picks: Set, due, err }
let sheetOpener = null;
export const openAssign = (id) => openSheet(id, $('sc-detail').querySelector('[data-t="assign"]'));
function openSheet(id, opener) {
    const t = T();
    if (!t || t.readOnly) return;
    const i = C.BY().get(id);
    const w = who(i);
    if (!w) return;
    // From the banner, the picked students are added to whoever already has it; an item the
    // whole class has stays whole-class (it already reaches them).
    const some = w.assigned || w.has != null ? !w.whole : !!FOR;
    const had = (w.assigned || w.has != null) && !w.whole ? w.uids : [];
    AS = { id, mode: some ? 'some' : 'class', picks: new Set([...had, ...(FOR || [])]), due: w.due || '', use: i.type === 'your-move' ? (w.assigned ? w.has : i.level || '') : w.mode || 'answer', err: '', busy: false, saved: '' };
    sheetOpener = opener || document.activeElement;
    const dlg = $('sc-assign');
    drawSheet();
    dlg.showModal();
    const first = dlg.querySelector('.sc-opt[aria-pressed="true"]');
    if (first) first.focus();
}
function drawSheet(focusSel) {
    const t = T();
    const i = C.BY().get(AS.id);
    const w = who(i);
    const dlg = $('sc-assign');
    if (AS.saved) { drawSaved(dlg, i, focusSel); return; }
    const students = t.students;
    // AA-132: whole class is always assignable, even before anyone joins (it reaches everyone who
    // joins later; nothing per-student is written).
    const n = AS.mode === 'class' ? Math.max(1, students.length) : AS.picks.size;
    const ck = t.checkIns();
    const ckReason = new Map(ck.map((s) => [s.uid, [s.labels.join(' and '), s.reason].filter(Boolean).join(': ')]));
    const notStarted = t.notStarted(firstId(i));
    const choices = dueChoices();
    if (AS.due && !choices.includes(AS.due)) choices.push(AS.due);
    const target = AS.mode === 'class' ? 'the whole class' : plural(n, 'student');
    const es = i.type === 'story' || i.type === 'estampa' ? ' lang="es"' : '';
    const kind = i.type === 'estampa' ? `${C.KIND.estampa} · all ${i.niveles.length} levels, in order` : C.kindOf(i);
    dlg.innerHTML = `<div class="sc-sheet-h"><h2 id="sc-as-t">Assign</h2><button class="sc-round" type="button" data-asclose aria-label="Close">${C.UI.close}</button></div>
    <div class="sc-sheet-b">
      <div class="sc-asitem"><span class="sc-th" aria-hidden="true">${C.artHTML(i)}</span><span><b${es}>${esc(i.name)}</b><small>${esc(kind)}${i.minutes && i.type !== 'estampa' ? ` · ${esc(i.type === 'video' ? i.minutes : C.estimate(i.minutes))}` : ''}</small></span></div>
      <fieldset><legend>Who</legend>
        <div class="sc-opts">
          <button class="sc-opt" type="button" aria-pressed="${AS.mode === 'class'}" data-asmode="class"><b>Whole class</b><small>${students.length ? `All ${students.length} in ${esc(t.className)}, and anyone who joins later` : `Everyone who joins ${esc(t.className)}`}</small></button>
          <button class="sc-opt" type="button" aria-pressed="${AS.mode === 'some'}" data-asmode="some"><b>Choose students</b><small>${AS.picks.size ? `${AS.picks.size} picked` : 'Just the ones who need it'}</small></button>
        </div>
        ${AS.mode === 'some' ? `<div class="sc-pickbar" role="group" aria-label="Quick pick"><span aria-hidden="true">Quick pick:</span>
            <button class="sc-mini" type="button" data-aspick="check"${ck.length ? '' : ' disabled'}>Could use a check-in (${ck.length})</button>
            <button class="sc-mini" type="button" data-aspick="new"${notStarted.length ? '' : ' disabled'}>Haven't started (${notStarted.length})</button>
            <button class="sc-mini" type="button" data-aspick="clear">Clear</button></div>
          ${students.length ? `<div class="sc-plist" role="group" aria-label="Students">${students.map((s) => `<label class="sc-pl"><input type="checkbox" data-asp="${esc(s.uid)}"${AS.picks.has(s.uid) ? ' checked' : ''}>${tent(s.initials)}<span><b>${esc(s.name)}</b>${ckReason.has(s.uid) ? `<small>${esc(ckReason.get(s.uid))}</small>` : ''}</span></label>`).join('')}</div>`
            : '<p class="sc-faint">Nobody has joined yet. Whole class covers everyone who joins later.</p>'}` : ''}
      </fieldset>
      ${i.type === 'video' ? `<fieldset><legend>How should students use it?</legend>
        <div class="sc-opts sc-opts3">
          ${VIDEO_USE.map(([v, b, sm]) => `<button class="sc-opt" type="button" aria-pressed="${AS.use === v}" data-asuse="${v}"><b>${esc(b)}</b><small>${esc(sm)}</small></button>`).join('')}
        </div>
      </fieldset>` : ''}
      ${i.type === 'your-move' ? `<fieldset><legend>What should they play?</legend>
        <div class="sc-chips sc-duechips">
          ${[['', 'The whole game'], ...levelsIn(i).map((l) => [l.slug, `Level ${l.key}: ${l.name}`])].map(([v, b]) => `<button class="sc-chip" type="button" aria-pressed="${AS.use === v}" data-asuse="${v}">${esc(b)}</button>`).join('')}
        </div>${w.has != null && w.has !== AS.use ? `<p class="sc-faint sc-asnote">This takes the place of what's assigned now: ${esc(playName(i, w.has))}.</p>` : ''}
      </fieldset>` : ''}
      <fieldset><legend>Due <span class="sc-faint">(optional)</span></legend>
        <div class="sc-chips sc-duechips">
          <button class="sc-chip" type="button" data-asdue="" aria-pressed="${!AS.due}">No due date</button>
          ${choices.map((c) => `<button class="sc-chip" type="button" data-asdue="${c}" aria-pressed="${AS.due === c}">${esc(dueDayLong(c))}</button>`).join('')}
          <label class="sc-datepick"><span>Another day</span><input type="date" id="sc-as-date" min="${ymdOf(new Date())}" value="${esc(AS.due)}"></label>
        </div>
      </fieldset>
      <p class="sc-faint sc-asnote">It shows on their Home under "From ${esc(t.teacherName || 'your teacher')}." Students only see their own assignments.</p>
      ${AS.err ? `<p class="sc-aserr" role="alert">${esc(AS.err)}</p>` : ''}
    </div>
    <div class="sc-sheet-f">${w.assigned || w.has != null ? `<button class="sc-btn ghost" type="button" data-asremove${AS.busy ? ' disabled' : ''}>Remove assignment</button>` : '<span></span>'}
      <button class="sc-btn go" type="button" data-asdone${n && !AS.busy ? '' : ' disabled'}>${w.assigned || w.has != null ? 'Save' : 'Assign'} to ${esc(target)}</button></div>`;
    if (focusSel) { const el = dlg.querySelector(focusSel); if (el) el.focus(); }
}
// AFTER A SUCCESSFUL ASSIGN (AA-136, GC1): the sheet says it's done and offers the one next
// thing a Google Classroom teacher wants, Also post it in Google Classroom. Done (or ×, or Esc)
// closes it, as the old auto-close did.
function drawSaved(dlg, i, focusSel) {
    const es = i.type === 'story' || i.type === 'estampa' ? ' lang="es"' : '';
    dlg.innerHTML = `<div class="sc-sheet-h"><h2 id="sc-as-t">Assigned</h2><button class="sc-round" type="button" data-asclose aria-label="Close">${C.UI.close}</button></div>
    <div class="sc-sheet-b">
      <div class="sc-asitem"><span class="sc-th" aria-hidden="true">${C.artHTML(i)}</span><span><b${es}>${esc(i.name)}</b><small>${esc(AS.saved)}</small></span></div>
      <p class="sc-faint sc-asnote">Students see it on their Home. Use Google Classroom? Post it there too: the link carries your class code, so students land right in it.</p>
      ${gcHTML(i, 'sheet')}
    </div>
    <div class="sc-sheet-f"><span></span><button class="sc-btn go" type="button" data-asclose data-assaved>Done</button></div>`;
    const el = dlg.querySelector(focusSel || '[data-gc="share"]');
    if (el) el.focus();
}

// ---------------------------------------------------------------- Share to Google Classroom -
// The button (or the lesson page's link), its status line, and the Copy link fallback, which
// shows only when Google's window didn't open (the browser blocked it).
// /js/gc-share.js opens Google's share page directly: no Google script (AA-148).
// Text only, no logo: Google's branding rules allow only its official Classroom icon, unaltered.
export function gcHTML(i, where) {
    gcLoadSkills();
    const id = firstId(i);
    const label = where === 'sheet' ? 'Also post it in Google Classroom' : 'Share to Google Classroom';
    const cls = where === 'sheet' ? 'sc-btn ghost sc-gcbtn' : 'sc-linkbtn sc-gcbtn';
    return `<div class="sc-gc" data-gc-box="${esc(id)}" data-gc-where="${where}">
        <button class="${cls}" type="button" data-gc="share" data-gc-id="${esc(id)}" data-gc-name="${esc(i.name)}"><span>${label}</span><span class="sr">: ${esc(i.name)}</span></button>
        <button class="sc-btn ghost sc-gcbtn" type="button" data-gc="copy" data-gc-id="${esc(id)}" hidden>Copy link for Classroom<span class="sr">: ${esc(i.name)}</span></button>
        <p class="sc-gcstat" role="status" aria-live="polite"></p>
    </div>`;
}
const gcBox = (btn) => btn.closest('[data-gc-box]');
function gcStatus(box, text) { const p = box && box.querySelector('.sc-gcstat'); if (p) p.textContent = text; }
function gcFallback(box, why) {
    const copy = box.querySelector('[data-gc="copy"]');
    copy.hidden = false;
    gcStatus(box, why);
    copy.focus();
}
const GC_BLOCKED = 'Your browser blocked the Google window. Copy the link and paste it in Classroom.';
// GC2 (AA-149): the lesson's own post (its registry shareCopy plus its skills' canDo lines, from
// /js/gc-share.js shareBody). skills.json is fetched when a share control is first drawn, so the
// click can build the text WITHOUT waiting (openShare must stay in the click's task). Not loaded
// yet, or no row: the post still has the lesson's lines, or at worst GC_BODY.
let gcSkills = null;
let gcSkillsLoading = null;
function gcLoadSkills() {
    if (!gcSkillsLoading) gcSkillsLoading = fetch('/data/skills.json').then((r) => r.json()).then((j) => { gcSkills = j.skills || {}; }).catch(() => { gcSkills = {}; });
}
function gcBody(id) {
    const reg = (window.agDash && window.agDash.registry) || [];
    const row = reg.find((m) => m.id === id);
    return row ? shareBody(row, gcSkills || {}) : GC_BODY;
}
// AA-148: the share half is NOT async. openShare() must run in the same task as the click (the
// browser blocks a window opened any later), and we say "opened" only when it handed back an
// open window. No later look: see /js/gc-share.js on why that would lie.
function gcClick(btn) {
    const t = T();
    if (!t || !t.code) return;
    const box = gcBox(btn);
    const id = btn.dataset.gcId;
    const url = shareLink(t.code, id);
    if (btn.dataset.gc === 'copy') { gcCopy(t, box, id, url, gcBody(id)); return; }
    const r = openShare({ url, title: btn.dataset.gcName || '', body: gcBody(id) });
    // 'popup': the browser blocked it. Anything else (the demo, which opens nothing outside itself): no window was asked for.
    if (!r.ok) { gcFallback(box, r.reason === 'popup' ? GC_BLOCKED : 'Google Classroom can\'t open from here. Copy the link and paste it in Classroom.'); return; }
    box.querySelector('[data-gc="copy"]').hidden = true;
    gcStatus(box, 'Google Classroom opened in a new window. Pick your class there and post it.');
    t.trackShare && t.trackShare(id, 'opened', t.code);
}
async function gcCopy(t, box, id, url, body) {
    const ok = await copyLink(copyText(body, url));
    if (ok) { gcStatus(box, GC_COPIED); t.trackShare && t.trackShare(id, 'fallback_copy', t.code); }
    else gcStatus(box, `Couldn't copy automatically. The link is ${url}`);
}

// Your Move (AA-262): its levels, and the words for one of them or all of it.
const levelsIn = (i) => (C.BY().get(gameOf(i)) || {}).levels || [];
function playName(i, slug) {
    const l = levelsIn(i).find((x) => x.slug === slug);
    return `Your Move: ${l ? l.name : 'the whole game'}`;
}
// A video's "How should students use it?" (AA-129). Answer to finish is the default.
const VIDEO_USE = [
    ['answer', 'Answer to finish', 'The video stops at each question. Students answer to keep going.'],
    ['watch', 'Just watch', 'No stops. Finished when they watch it through.'],
    ['choose', 'Students choose', 'They pick Just watch or Watch + think, and can skip a stop.'],
];
// AA-197: she can close the sheet (Escape) while it saves, which clears AS, or open another
// lesson's. So the answer is written to the sheet that asked, and drawn only if it's still open;
// the toast says what happened either way.
async function saveSheet(remove) {
    const t = T();
    const mine = AS;
    const open = () => AS === mine;
    const i = C.BY().get(mine.id);
    const whole = !remove && mine.mode === 'class';
    const uids = remove || whole ? [] : [...mine.picks];
    if (!remove && !whole && !uids.length) return;
    mine.busy = true; mine.err = '';
    drawSheet();
    try {
        await assignItem(i, { whole, uids, due: remove ? '' : mine.due, ...(i.type === 'video' || i.type === 'your-move' ? { mode: mine.use } : {}) });
        const due = !remove && isDueDay(mine.due) ? ` · ${dueLabel(mine.due).replace(/^Due/, 'due')}` : '';
        const whom = whole ? 'the whole class' : (uids.length === 1 ? nameOf(uids[0]) : plural(uids.length, 'student'));
        const nm = i.type === 'your-move' ? playName(i, remove ? '' : mine.use) : i.name;
        const msg = remove ? `${nm} is no longer assigned.` : `${nm} assigned to ${whom}${due}.`;
        FOR = null;
        $('sc-asbanner').hidden = true;
        if (remove) {
            if (open()) { AS = null; $('sc-assign').close(); }
        } else {
            // AA-136: the sheet stays open on "Assigned", with Also post it in Google Classroom.
            mine.busy = false;
            mine.saved = i.type === 'your-move' ? msg : `Assigned to ${whom}${due}.`;
            if (open()) drawSheet();
        }
        t.toast(msg);
        C.live(msg);
    } catch (e) {
        console.warn('[Showcase] assigning failed', e);
        mine.busy = false;
        mine.err = 'That did not save. Nothing changed. Check your connection and try again.';
        if (open()) drawSheet('[data-asdone]');
        else t.toast(mine.err, true);
    }
}

// "Copy for lesson plan" (AA-159). The label says what happened for a moment, then goes back.
async function copyPlan(btn) {
    const i = C.BY().get(btn.dataset.tid);
    const text = i ? C.ST.planText(i) : '';
    if (!text) return;
    const lab = btn.querySelector('span');
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch (e) { ok = false; }
    btn.dataset.copied = ok ? 'yes' : 'no';
    if (lab) lab.textContent = ok ? 'Copied ✓' : 'Copy failed. Try again';
    C.live(ok ? 'Copied for your lesson plan.' : 'Could not copy. Try again.');
    setTimeout(() => { if (lab) lab.textContent = 'Copy for lesson plan'; delete btn.dataset.copied; }, 1800);
}

// One level's link (AA-220). If the browser won't copy, the link itself takes the button's place so it can be copied by hand.
async function copyLevel(btn) {
    const lab = btn.querySelector('span'), url = btn.dataset.url;
    let ok = true;
    try { await navigator.clipboard.writeText(url); } catch (e) { ok = false; }
    if (lab) lab.textContent = ok ? 'Copied ✓' : url;
    C.live(ok ? `Link to ${btn.dataset.name} copied.` : 'Could not copy. The link is on the button.');
    if (ok) setTimeout(() => { if (lab) lab.textContent = 'Copy link'; }, 1800);
}

// ---------------------------------------------------------------- events --------------------
// Called first by showcase.js for every click inside the Showcase; true = handled.
export function onClick(e) {
    const t = e.target.closest('[data-gc], [data-t], [data-asmode], [data-asuse], [data-aspick], [data-asdue], [data-asdone], [data-asremove], [data-asclose], [data-ascancel], #sc-cls-btn');
    if (!t) {
        if (!e.target.closest('#sc-clsmenu, #sc-cls-btn')) closeClsMenu(false);
        return false;
    }
    if (t.id === 'sc-cls-btn') { if ($('sc-clsmenu').hidden) openClsMenu(); else closeClsMenu(true); return true; }
    if (t.dataset.ascancel !== undefined) { cancelFor(); return true; }
    if (t.dataset.gc) { gcClick(t); return true; }
    if (t.closest('#sc-assign')) return sheetClick(t);
    const a = t.dataset.t;
    if (!a) return false;
    const api = T();
    if (a === 'invite') { C.closeAcct(false); if (window.AAInvite) window.AAInvite.open('menu', $('sc-av')); return true; }
    if (a === 'plan') { C.closeAcct(false); if (api) api.openPro('upgrade'); return true; }
    if (a === 'class') { if (api) api.setTab('overview'); return true; }
    if (a === 'plan-copy') { copyPlan(t); return true; }
    if (a === 'level-copy') { copyLevel(t); return true; }
    if (a === 'level-lessons') { showLessons(t); return true; }
    if (!api) return true;
    if (['switch', 'newclass', 'rename', 'delete', 'restart', 'copy', 'wall', 'print'].includes(a)) closeClsMenu(a === 'copy');
    if (a === 'switch') { if (t.dataset.code !== api.code) api.switchClass(t.dataset.code); return true; }
    if (a === 'newclass') { api.newClass(); return true; }
    if (a === 'rename') { api.rename(); return true; }
    if (a === 'delete') { api.remove(); return true; }
    if (a === 'restart') { if (window.AARestart) window.AARestart.open('menu', $('sc-cls-btn')); return true; }
    if (a === 'copy') { api.copyCode(); return true; }
    if (a === 'wall') { api.showWall(true); return true; }
    if (a === 'print') { api.print(); return true; }
    if (a === 'report') { const dlg = $('sc-detail'); if (dlg.open) dlg.close(); api.openReport(t.dataset.tid); return true; }
    if (a === 'student') { api.openPanel(t.dataset.uid); return true; }
    if (a === 'assign') { openSheet(t.dataset.tid, t); return true; }
    return false;
}
function sheetClick(t) {
    if (!AS) return true;
    const T_ = T();
    if (t.dataset.asclose !== undefined) { $('sc-assign').close(); return true; }
    if (t.dataset.asmode) { AS.mode = t.dataset.asmode; AS.err = ''; drawSheet(`[data-asmode="${AS.mode}"]`); return true; }
    if (t.dataset.asuse !== undefined) { AS.use = t.dataset.asuse; drawSheet(`[data-asuse="${AS.use}"]`); return true; }
    if (t.dataset.aspick !== undefined) {
        const k = t.dataset.aspick;
        if (k === 'clear') AS.picks.clear();
        else if (k === 'check') T_.checkIns().forEach((s) => AS.picks.add(s.uid));
        else if (k === 'new') T_.notStarted(firstId(C.BY().get(AS.id))).forEach((uid) => AS.picks.add(uid));
        drawSheet(`[data-aspick="${k}"]`);
        C.live(`${AS.picks.size} picked`);
        return true;
    }
    if (t.dataset.asdue !== undefined) { AS.due = t.dataset.asdue; drawSheet(`[data-asdue="${AS.due}"]`); return true; }
    if (t.dataset.asdone !== undefined) { saveSheet(false); return true; }
    if (t.dataset.asremove !== undefined) { saveSheet(true); return true; }
    return true;
}
export function wire() {
    const dlg = $('sc-assign');
    dlg.addEventListener('change', (e) => {
        if (!AS) return;
        const c = e.target.closest('[data-asp]');
        if (c) {
            if (c.checked) AS.picks.add(c.dataset.asp); else AS.picks.delete(c.dataset.asp);
            drawSheet(`[data-asp="${CSS.escape(c.dataset.asp)}"]`);
            return;
        }
        if (e.target.id === 'sc-as-date') { AS.due = isDueDay(e.target.value) ? e.target.value : ''; drawSheet('#sc-as-date'); }
    });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => {
        AS = null;
        if (sheetOpener && document.contains(sheetOpener)) sheetOpener.focus();
        else { const d = $('sc-detail'); const b = d && d.open && d.querySelector('[data-t="assign"]'); if (b) b.focus(); }
        sheetOpener = null;
    });
    $('sc-clsmenu').addEventListener('focusout', (e) => {
        if (e.relatedTarget && !$('sc-clsmenu').contains(e.relatedTarget) && e.relatedTarget !== $('sc-cls-btn') && !e.relatedTarget.closest('.agh-tcard')) closeClsMenu(false);
    });
}
export function onEscape() {
    if (closeClsMenu(true)) return true;
    if (FOR && !document.querySelector('dialog[open]')) { cancelFor(); return true; }
    return false;
}
// Re-draw an open product page's teacher bits when the class changes underneath it.
export const sheetOpen = () => !!AS;
export { GUIDE_BUNDLE };
