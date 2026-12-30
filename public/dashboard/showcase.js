// THE SHOWCASE DASHBOARD (AA-56, storyboard v1.1, approved 2026-12-08): the student
// dashboard as an Apple-TV-style "showcase": a featured hero over the orbit photo, rows that
// scroll sideways with a real thumbnail on every item, tabs across the top (a bottom tab bar
// on phones), a product page for each item, Comms in a side drawer, an account menu on the
// avatar and a Profile page with stats and badges.
//
// THE ONLY DASHBOARD since SC4 (AA-61, 2026-12-09): /dashboard/index.html loads it for everyone,
// and the old tablet-and-rail dashboard (and its ?showcase=0 opt-out) is gone. It draws nothing of
// its own data: everything comes from window.agDash, which the dashboard's module publishes
// (the same registry, simulations.json, espanol.json, this device's progress, the class and
// the save state that today's dashboard reads), and every action calls that page's own code:
// the save flow (/js/student-save.js), joining a class (/js/classroom-join.js), sign-out,
// renaming and Comms (/js/message-hq.js, here in a drawer). The launch log is that page's
// too: every Start button is an <a data-name>, which it records.
//
// Not here, on purpose: the welcome card (index.html, once per device) and the rest of the
// welcome path (WL1, AA-89: the return-visit strip, the save nudge and the teacher tour, all in
// /dashboard/welcome.js). This file only gives them places to stand: the teacher preview's
// "＋ Make my free class" pill (#sc-mkclass), the strip's slot under the top bar (#wl-strip), the
// preview's Home hero (Assign to a class) and the avatar menu's role switch.
//
// TEACHERS (AA-58, SC3): a signed-in teacher or a teacher preview gets this Showcase too, with
// its teacher face (html.ag-sc-teacher): a Class tab second (Mission Control), the class
// switcher pill, Comms (SC4: "Send a note to HQ"), a teacher Home, Assign on the product page.
//
// SEARCH (AA-160, SR1): the search box in the top bar (#sc-srch, before the ? button) is
// /dashboard/search.js, mounted in start(). Its rules are /js/search-core.js.
//
// HELP (SC4): the ? button in the top bar, for everyone, opens /help/help.js's panel ("Help on
// this page"); students also have Help in the avatar menu. help.js finds the button by its id,
// sc-help, and reads the current tab from .sc-view / .sc-cpane. That face is /dashboard/showcase-teacher.js,
// loaded only for teachers; Mission Control's code (/mission-control/teacher.js) mounts its
// Class panes in #sc-class-host and publishes window.agTeacher. window.agShowcase (set in
// start()) is how the dashboard hands teacher.js the Showcase's view hooks.
//
// THUMBNAILS ("The Window", TH1, 2026-12-09): every item's card art is its registry `thumb`, a
// 320x180 SVG file under /assets/thumbs/ (same origin, so a school filter that blocks image
// hosts still lets it through), drawn as <img alt="" decoding="async">: the title under the
// card is the text. Sims and stories take theirs from their registry rows. The rules are the
// Allgood Thumbnail Rules page in Notion; scripts/check-modules.js fails a visible item with no
// thumb, so the generated scenes below (family from `type`, color from `pack`, the registry
// `icon` in the middle) are only a DEV FALLBACK for a row that has none yet. The 24 brand icons
// (showcase-art.js, generated) still draw those scenes, the Lab Pack swatches and badge medals.
//
// PRÁCTICA (TH1): a game with `practiceFor: '<story id>'` also shows in the Español tab's
// Juegos row (hidden when empty), and its product page links back to that story.
//
// ESTAMPAS (AA-118, ES1b, approved by William 2026-12-18): the Español tab is three rows, Juegos
// (practiceFor games), Estampas, Historias, all under the level chips. An Estampa (espanol.json
// `series`: one series place, today Heredia) is ONE tile and ONE page over its niveles: the tile's
// art is the student's current nivel, its badge "Nivel n de 3" (or ✓ Done), a three-part bar, and
// the niveles listed ✓ / ▶ / ○ with their focus lines; the page has Continuar · Nivel n, replays,
// and the three niveles side by side with "You'll practice" (skills-es.json `studentName`). A
// teacher's page is the objective, Assign all 3 levels / Presentar / Try it and the skills table.
// The niveles stay their own registry rows and story cards (tracked, reported and assigned under
// their own ids), but no nivel is a card of its own: BY maps each nivel id to its Estampa, so an
// assigned nivel shows as the one Estampa. A nivel is done when its finish record exists on the
// student's account (game_scores completed, the dashboard's progress read); this browser's
// localStorage ag_estampas_done counts only when there is no account at all (no session).

import { ICONS, JODI } from '/dashboard/showcase-art.js';
import { HUBS, HOME_TITLE, addressOf, viewAt } from '/dashboard/hubs.js';
import * as ST from '/dashboard/skill-tiles.js';
import { dueLabel } from '/js/due-date.js';
import '/espanol/nivel-1/js/unidades.js';   // window.CURSOS: each course's units, their names and pictures
import { count as wlCount, preload as wlPreload, SIGN_UP } from '/dashboard/welcome-core.js';
import { LEADS, firstThisVisit } from '/dashboard/lead-core.js';
import { KEY as NS_KEY } from '/dashboard/nextstep-core.js';
import { cards as people, isOn as personOn, FIRST as PEOPLE_FIRST } from '/world/cards.js';
import { pills as focusPills, suggest as focusSuggest } from '/dashboard/focus-core.js';

const html = document.documentElement;
let TCH = null;                         // /dashboard/showcase-teacher.js, once loaded
const isT = () => html.classList.contains('ag-sc-teacher');
const CLASS_VIEWS = ['class', 'students', 'reports', 'live'];
let classOnShow = null;                 // teacher.js's renderView, via teacherHooks().addViews
const D = () => window.agDash;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NEW_DAYS = 14;
const DAY = 864e5;

// ---------------------------------------------------------------- the art ------------------
const PACK_ART = {
    'digital-decisions': { c: 'var(--color-teal)', d: 'var(--color-teal-deep)', icon: 'citizenship' },
    'real-world-ready': { c: 'var(--color-rwr)', d: 'var(--color-rwr-deep)', icon: 'goal' },
    'room-to-think': { c: 'var(--color-rtt)', d: 'var(--color-rtt-deep)', icon: 'think' },
    'ai-decisions': { c: '#3D5366', d: '#2C3B4A', icon: 'think' },
};
const PACK_FALLBACK = { c: 'var(--color-teal)', d: 'var(--color-teal-deep)', icon: 'lesson' };
// A game's stripes: a color pair per game, the brand's colors in turn.
const GAME_COLORS = [
    ['#5B4B8A', '#463A6E'], ['var(--color-orange)', 'var(--color-orange-deep)'], ['#2E7D52', '#21603E'],
    ['var(--color-rwr)', 'var(--color-rwr-deep)'], ['var(--color-dark-card)', 'var(--color-dark)'], ['var(--color-teal)', 'var(--color-teal-deep)'],
];
const icon = (name, x, y, size) => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 64 64">${ICONS[name] || ICONS.lesson}</svg>`;
const svg = (inner) => `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${inner}</svg>`;

function sceneLab(i) {
    // The schoolhouse: the pack's color, a desk line, the icon on a cream card.
    const p = PACK_ART[i.pack] || PACK_FALLBACK;
    return svg(`<rect width="320" height="180" fill="${p.c}"/><circle cx="250" cy="74" r="118" fill="${p.d}"/>
        <rect x="0" y="146" width="320" height="34" fill="${p.d}"/><rect x="0" y="146" width="320" height="5" fill="#8B6A46" opacity=".9"/>
        <rect x="182" y="30" width="104" height="104" rx="22" fill="var(--color-cream)"/><rect x="182" y="120" width="104" height="14" fill="#F5E6D3"/>
        ${icon(i.icon, 198, 40, 72)}`);
}
function sceneChallenge(i) {
    const p = PACK_ART[i.pack] || PACK_FALLBACK;
    return svg(`<rect width="320" height="180" fill="${p.d}"/>
        <circle cx="160" cy="92" r="150" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="22"/>
        <circle cx="160" cy="92" r="96" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="16"/>
        <circle cx="160" cy="88" r="52" fill="var(--color-cream)"/><circle cx="160" cy="88" r="52" fill="none" stroke="#D4AF6A" stroke-width="5"/>
        ${icon('challenge', 126, 54, 68)}
        <g fill="#D4AF6A"><circle cx="70" cy="46" r="3"/><circle cx="256" cy="40" r="2.5"/><circle cx="268" cy="132" r="3"/><circle cx="52" cy="128" r="2"/></g>`);
}
function sceneGame(i) {
    const [c, d] = GAME_COLORS[i.order % GAME_COLORS.length];
    let stripes = '';
    for (let x = -200; x < 340; x += 34) stripes += `<path d="M${x} 180 L${x + 120} 0 L${x + 137} 0 L${x + 17} 180Z" fill="${d}"/>`;
    return svg(`<rect width="320" height="180" fill="${c}"/>${stripes}
        <g transform="rotate(-8 160 90)"><rect x="104" y="36" width="112" height="112" rx="28" fill="#fff"/>${icon(i.icon, 124, 56, 72)}</g>`);
}
// The dev fallback for a simulation or a story with no `thumb` yet. (The four hand-drawn sim
// scenes that lived here are files now: /assets/thumbs/<id>-v1.svg.)
function sceneSim(i) {
    return svg(`<rect width="320" height="180" fill="var(--color-dark-card)"/><circle cx="160" cy="90" r="64" fill="var(--color-teal-deep)"/>${icon(i.icon, 118, 48, 84)}`);
}
function sceneStory(i) {
    return svg(`<rect width="320" height="180" fill="var(--color-teal-deep)"/>${icon(i.icon || 'travel', 124, 54, 72)}`);
}
const thumbImg = (src) => `<img src="${esc(src)}" alt="" decoding="async" width="320" height="180">`;
const artHTML = (i) => (i.thumb ? thumbImg(i.thumb)
    : ({ lab: sceneLab, challenge: sceneChallenge, game: sceneGame, sim: sceneSim, story: sceneStory }[i.type] || sceneLab)(i));

// UI icons (Lucide shapes, inline so nothing waits for a script).
const UI = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 4.5v15l13-7.5z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    class: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="m15 6-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6"/></svg>',
    comms: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14"/></svg>',
    user: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    // AA-141, AA-154: My badges (a medal).
    badge: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 21l5-2.5 5 2.5-1.5-7"/></svg>',
    join: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 17.5h.01"/></svg>',
    out: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10"/></svg>',
    teachers: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 4h18v12H3zM12 16v4M8 20h8M7 8h6M7 12h9"/></svg>',
    labs: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H4zM20 5.5h-6a2 2 0 0 0-2 2V20a2 2 0 0 1 2-2h6z"/></svg>',
    games: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15.5 12h.01M18 13.5h.01"/></svg>',
    sims: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    espanol: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 6h9M8.5 4v2M6 6c.5 3 3 5.5 6 6.5M11 6c-.6 3-3 6-6.5 7.5M13 20l4-9 4 9M14.3 17.2h5.4"/></svg>',
    videos: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 9.2v5.6l4.8-2.8z"/></svg>',
};

// ---------------------------------------------------------------- the catalog --------------
// One list of everything, in one shape, from the dashboard's own data.
const KIND = { lab: 'Lab', challenge: 'Challenge', game: 'Game', sim: 'Simulation', 'skill-lab': 'Skills Lab', 'your-move': 'Decision-making game', story: 'Historia', estampa: 'Estampa', video: 'Video' };
// A core subject (AA-237, type 'core') is labelled with its subject: "Math".
const kindOf = (i) => i.kindLabel || KIND[i.type];
let ITEMS = [];
let BY = new Map();
let LAUNCHED = new Set();   // names this student opened from the dashboard (users/{uid}/launches)

function buildItems() {
    const d = D();
    const reg = d.registry;
    const regSim = (s) => reg.find((m) => m.type === 'sim' && m.simulationId === s.id) || {};
    const regStory = (s) => reg.find((m) => m.type === 'story' && m.id === s.id) || {};
    let games = 0;
    const mods = d.modules.map((m) => ({
        id: m.id, type: m.type, name: m.name, url: m.url, blurb: m.blurb || '', pack: m.pack, icon: m.icon,
        topic: m.topic || '', minutes: bareTime(d.minutesOf(m)), added: m.added || '', maxScore: m.maxScore, order: m.type === 'game' ? games++ : 0,
        thumb: m.thumb || '', practiceFor: (m.type === 'game' && m.practiceFor) || '', src: m,
        classFormat: m.classFormat || 'solo',   // AA-189: a Lab can be 'live' too
        // A video (AA-129): its series ({ id, name, episode }) draws the Videos tab's rows.
        ...(m.type === 'video' ? { series: m.series || null } : {}),
    }));
    // YOUR MOVE (AA-262): one tile per level, each its own item ('your-move:the-hand', type 'your-move'). The whole game is an
    // item too (WHOLE), in no row: it is what a class is assigned when it is given all five, and what search opens.
    const levelItems = [];
    let whole = null;
    const sims = d.sims.filter((s) => {
        const r = regSim(s);
        if (r.shelf !== 'your-move') return true;
        const base = { type: 'your-move', statusId: r.id, icon: r.icon || 'lesson', learn: [], subject: s.subject || '', grades: s.grades || '', standard: s.standard || '', src: s, classFormat: r.classFormat, hidden: !!s.hidden && !d.preview };
        whole = { ...base, id: r.id, name: r.name, url: r.url, blurb: s.blurb || '', thumb: r.thumb || '', minutes: s.minutes || '', added: s.added || '', levels: r.levels, learn: s.learn || [] };
        r.levels.forEach((l) => levelItems.push({ ...base, id: `${r.id}:${l.slug}`, game: r.id, gameName: r.name, level: l.slug, n: Number(l.key), key: l.key, name: l.name, url: `${r.url}?level=${l.slug}`,
            blurb: l.blurb || '', thumb: l.thumb || '', minutes: `About ${l.minutes} min`, added: s.added || '' }));
        return false;
    }).map((s) => {
        const r = regSim(s);
        // SKILLS LABS (AA-166): a sim on the shelf 'skills-labs' is its own kind here, so it has its own
        // row and is in no Simulations row, tab or filter. So is a core subject (AA-237, shelf 'schoolhouse').
        return { id: r.id || s.id, statusId: r.id || s.id, type: r.shelf === 'skills-labs' ? 'skill-lab' : r.shelf === 'schoolhouse' ? 'core' : 'sim', ...(r.shelf === 'schoolhouse' ? { kindLabel: r.subject } : {}), name: s.name, url: s.url, blurb: s.blurb || '', icon: r.icon || 'lesson', thumb: r.thumb || '', learn: s.learn || [], note: s.note || '',
            subject: s.subject || '', topic: s.topic || '', grades: s.grades || '', standard: s.standard || '', minutes: s.minutes || '', added: s.added || '', src: s,
            hidden: !!s.hidden && !d.preview,   // AA-255: not out yet: in BY (an assigned one opens), never in ITEMS
            levels: r.levels || [],   // AA-220: a link to each, for a teacher
            classFormat: r.classFormat || 'solo' };   // AA-188: 'live' has Teach it live
    });
    const stories = d.stories.map((s) => ({
        id: s.id, type: 'story', name: s.name, url: s.url, blurb: s.blurb || '', icon: regStory(s).icon || 'travel', thumb: regStory(s).thumb || '', place: s.place || '',
        level: s.level || '', focus: s.focus || '', minutes: s.minutes || '', added: s.added || '', src: s,
        course: regStory(s).course || null, teacher: (regStory(s).course && regStory(s).teacher) || null, row: regStory(s), kindLabel: regStory(s).course ? 'Curso' : '', hidden: !!s.hidden && !d.preview,   // AA-268: not out yet, as a simulation above
    }));
    // ESTAMPAS (AA-118): one item per series place, over its niveles (registry `series`, in
    // order). The niveles leave the catalog: no nivel is a card of its own anywhere.
    const nivelOf = new Map();
    const estampas = (d.series || []).map((s) => {
        const rows = reg.filter((m) => m.type === 'story' && m.series && m.series.id === s.series.id && m.series.place === s.series.place && !m.retired && !m.hidden)
            .sort((a, b) => a.series.level - b.series.level);
        const niveles = rows.map((r) => {
            const st = stories.find((x) => x.id === r.id);
            if (!st) return null;
            const skills = [...new Set(Object.values(r.items || {}).flatMap((it) => it.skills || []))];
            return { ...st, n: r.series.level, nivelName: st.src.nivelName || '', skills, row: r };
        }).filter(Boolean);
        if (!niveles.length) return null;
        const e = { id: s.id, type: 'estampa', name: s.name, blurb: s.blurb || '', icon: 'travel', place: s.place || '', level: s.level || '',
            minutes: s.minutes || '', perLevel: s.perLevel || '', added: s.added || '', mapUrl: s.url, teacher: s.teacher || null, niveles, src: s };
        niveles.forEach((nv) => nivelOf.set(nv.id, e));
        Object.assign(e, estState(e));
        return e;
    }).filter(Boolean);
    ITEMS = [...mods, ...sims.filter((i) => !i.hidden), ...levelItems.filter((i) => !i.hidden), ...stories.filter((i) => !nivelOf.has(i.id) && !i.hidden), ...estampas];
    BY = new Map([...ITEMS, ...[...sims, ...levelItems, ...stories].filter((i) => i.hidden)].map((i) => [i.id, i]));
    for (const [id, e] of nivelOf) BY.set(id, e);
    if (whole) BY.set(whole.id, whole);
}

// ---------------------------------------------------------------- estampas -----------------
// A nivel is done when this student's account has its finish record (game_scores completed:
// the dashboard's progress read, status 'done'). A browser with no account at all (no session:
// sign-in blocked) falls back to the niveles the player marked done here (ag_estampas_done).
// Saving links a sign-in onto the same account (student-save.js), so finished niveles carry over.
function guestDone() {
    if (D().uid) return {};
    try { return JSON.parse(localStorage.getItem('ag_estampas_done') || '{}') || {}; } catch (e) { return {}; }
}
function estState(e) {
    const st = D().status;
    const ls = guestDone();
    const done = e.niveles.map((nv) => (st.get(nv.id) || {}).state === 'done' || !!ls[nv.id]);
    const started = e.niveles.map((nv, k) => done[k] || st.has(nv.id));
    const cur = done.indexOf(false);           // the first unfinished nivel; -1 once all are done
    const at = Math.max(0, ...e.niveles.map((nv) => (st.get(nv.id) || {}).at || 0));
    const show = e.niveles[cur < 0 ? 0 : cur];
    const lastDone = done.lastIndexOf(true);
    return { done, started, cur, at, url: show.url, thumb: show.thumb || '', startName: show.name, lastDone };
}
const nOf = (e) => e.niveles.length;
const allDone = (e) => e.cur < 0;
// "Nivel 2 de 3", or "✓ Done" once every nivel is finished.
const estBadge = (e) => (allDone(e) ? '✓ Done' : `Nivel ${e.niveles[e.cur].n} de ${nOf(e)}`);
// The three-part bar: a done nivel is full, the current one shows how far into it.
function estBar(e, cls = 'sc-esbar') {
    const st = D().status;
    return `<span class="${cls}" aria-hidden="true">${e.niveles.map((nv, k) => {
        if (e.done[k]) return '<i class="on"></i>';
        const s = st.get(nv.id);
        const pct = k === e.cur && s && s.steps ? Math.round((s.steps.n / s.steps.of) * 100) : 0;
        return `<i${pct ? ` style="--p:${Math.min(96, Math.max(8, pct))}%"` : ''}></i>`;
    }).join('')}</span>`;
}
// ✓ done, ▶ next, ○ later.
const nivState = (e, k) => (e.done[k] ? 'done' : k === e.cur ? 'next' : 'later');
const NIV_WORD = { done: 'done', next: 'next', later: 'later' };
const NIV_MARK = { done: '✓', next: '▶', later: '' };
const estCta = (e) => (allDone(e) ? `Otra vez · Nivel ${e.niveles[0].n}` : `${e.done.some(Boolean) ? 'Continuar' : 'Empezar'} · Nivel ${e.niveles[e.cur].n}`);
// "Level 1 done · Level 2 started"
function estLine(e) {
    if (allDone(e)) return `All ${nOf(e)} levels done`;
    const d = e.niveles.filter((nv, k) => e.done[k]).map((nv) => nv.n);
    const parts = [];
    if (d.length) parts.push(`${d.length === 1 ? 'Level' : 'Levels'} ${d.length === 1 ? d[0] : `${d.slice(0, -1).join(', ')} and ${d[d.length - 1]}`} done`);
    const c = e.niveles[e.cur];
    if (e.started[e.cur]) parts.push(`Level ${c.n} started`);
    else if (d.length) parts.push(`Level ${c.n} next`);
    return parts.join(' · ') || 'Not started yet';
}

const of = (type) => ITEMS.filter((i) => i.type === type);
// Items for a list of ids, each once: the three niveles of one Estampa are one item (AA-118).
const dedupe = (ids) => ids.map((id) => BY.get(id)).filter((x, k, a) => x && a.indexOf(x) === k);
const packName = (id) => ((D().packs.find((p) => p.id === id) || {}).name || '');
const isNew = (i) => { const t = Date.parse(`${i.added || ''}T00:00:00`); return !!t && Date.now() - t < NEW_DAYS * DAY; };

const sum = (list) => list.reduce((a, b) => a + b, 0);
// This device's progress on one item: { state: 'go' | 'done', pct (0-100 or null), line }.
function progressOf(i) {
    if (i.type === 'estampa') {
        if (!i.started.some(Boolean)) return null;
        const n = i.done.filter(Boolean).length;
        if (allDone(i)) return { state: 'done', pct: 100, line: 'Done' };
        return { state: 'go', pct: Math.round((n / nOf(i)) * 100), line: estBadge(i), at: i.at };
    }
    const s = D().status.get(i.statusId || i.id);
    if (!s) return null;
    // Your Move: a level is done or not (one left in the middle starts again); the whole game is how many are done.
    if (i.type === 'your-move') {
        const done = s.levels || [];
        if (i.level) return done.includes(i.key) ? { state: 'done', pct: 100, line: 'Done' } : null;
        return done.length >= i.levels.length ? { state: 'done', pct: 100, line: 'Done' } : done.length ? { state: 'go', pct: Math.round((done.length / i.levels.length) * 100), line: `${done.length} of ${i.levels.length} levels done`, at: s.at || 0 } : null;
    }
    // A core subject (AA-237) counts the lessons practiced. Its first finished set is what a class sees as done.
    if (i.type === 'core') {
        const n = sum(Object.values(s.lessons || {}));
        const total = sum(i.levels.map((l) => l.lessons || 0));
        const line = !n ? 'Started' : total ? `${n} of ${total} lessons practiced` : `${n} ${n === 1 ? 'lesson' : 'lessons'} practiced`;
        return s.state === 'done' ? { state: 'done', pct: 100, line } : { state: 'go', pct: null, line, at: s.at || 0 };
    }
    let pct = null;
    let line = 'In progress';
    if (i.type === 'story' && s.steps) { pct = Math.round((s.steps.n / s.steps.of) * 100); line = `${i.course ? 'Stop' : 'Scene'} ${s.steps.n} of ${s.steps.of}`; }
    else if ((i.type === 'skill-lab' || i.type === 'sim') && s.steps) { pct = Math.round((s.steps.n / s.steps.of) * 100); line = `${s.steps.n} of ${s.steps.of} steps done`; }
    else if (s.frac != null) { pct = Math.round(s.frac * 100); line = i.type === 'video' ? `${pct}% watched` : `${pct}% done`; }
    else if (s.best != null && i.maxScore) { pct = Math.round((s.best / i.maxScore) * 100); line = `Best so far: ${s.best} of ${i.maxScore}`; }
    if (s.state === 'done') return { state: 'done', pct: 100, line: i.type === 'challenge' && s.best != null ? `Done · ${s.best}/${i.maxScore}` : 'Done' };
    return { state: 'go', pct, line, at: s.at || 0 };
}

function sub(i) {
    if (i.type === 'lab' || i.type === 'challenge') return [packName(i.pack), i.minutes].filter(Boolean).join(' · ');
    if (i.type === 'story') return [i.place.split(/ · |, /)[0], i.level].filter(Boolean).join(' · ');
    if (i.type === 'estampa') return [i.place, i.level, i.minutes].filter(Boolean).join(' · ');
    if (i.type === 'sim' || i.type === 'skill-lab') {
        const p = isT() ? null : progressOf(i);
        return p && p.state === 'go' && p.pct != null ? p.line : [i.type === 'sim' && (i.topic || i.subject), i.minutes].filter(Boolean).join(' · ');
    }
    if (i.type === 'core') { const p = isT() ? null : progressOf(i); return p ? p.line : `${i.levels.length} levels · ${i.minutes}`; }
    if (i.type === 'your-move') { const p = isT() ? null : progressOf(i); return i.level ? `Level ${i.n} · ${i.minutes}` : p && p.state === 'go' ? p.line : `${i.levels.length} levels · ${i.minutes}`; }
    if (i.type === 'video') return [i.series ? `Episode ${i.series.episode}` : '', i.minutes].filter(Boolean).join(' · ');
    return `Game · ${i.minutes || 'about 10 min'}`;
}

// Lesson times are our estimates until we have real data. A list says so once for the page; a place that
// gives one lesson's time says it here. A video's time is its real length, so it never does.
const bareTime = (t) => String(t || '').replace(' (our estimate)', '');   // the registry's Challenge times carry the words; a list's one line says them
const estimate = (t) => (!t || /our estimate/.test(t) ? t || '' : `${t} (our estimate)`);

// ---------------------------------------------------------------- cards and rows -----------
// A Historia's focus line, and a practice game's ("Practica: ser vs. estar"), under the title.
function focusLine(i) {
    if (i.type === 'story' && i.focus) return `<span class="f" lang="es">${esc(i.focus)}</span>`;
    const st = i.type === 'game' && i.practiceFor && BY.get(i.practiceFor);
    if (st && st.type === 'story' && st.focus) return `<span class="f" lang="es">Practica: ${esc(st.focus.charAt(0).toLowerCase() + st.focus.slice(1))}</span>`;
    return '';
}
// ONE TILE PER ESTAMPA (AA-118): the current nivel's art, "Nivel n de 3" (or ✓ Done), the
// three-part bar, and the niveles ✓ / ▶ / ○ with their focus lines.
function estampaCard(i, opts = {}) {
    if (TCH && isT() && !opts.assigned) opts = { ...opts, ...TCH.cardOpts(i) };
    const t = isT();
    let badge = '';
    let said = '';
    if (opts.assigned) { badge = `<span class="sc-badge due">${esc(opts.assigned)}</span>`; said = opts.assigned.toLowerCase(); }
    else if (!t) badge = `<span class="sc-badge${allDone(i) ? ' done' : ' lvl'}" lang="${allDone(i) ? 'en' : 'es'}">${esc(estBadge(i))}</span>`;
    if (!t) said = [allDone(i) ? 'all levels done' : `Nivel ${i.niveles[i.cur].n} de ${nOf(i)}`, said].filter(Boolean).join(', ');
    const list = i.niveles.map((nv, k) => {
        const s = t ? 'later' : nivState(i, k);
        return `<span class="nv ${t ? 'plain' : s}"><span class="m">${t ? '' : NIV_MARK[s]}</span><b lang="es">Nivel ${nv.n}</b> <span lang="es">${esc(nv.focus)}</span></span>`;
    }).join('');
    // In a row of mixed kinds (AA-177) the card is the size of its neighbours: the bar, the badge and
    // the hidden words say the same thing as the list, which its own row and its page still show.
    const where = t ? '' : `: ${i.niveles.map((nv, k) => `Nivel ${nv.n} ${NIV_WORD[nivState(i, k)]}`).join(', ')}`;
    return `<button class="sc-card${opts.compact ? '' : ' sc-ecard'}" type="button" data-id="${esc(i.id)}">
        <span class="sc-art" aria-hidden="true">${artHTML(i)}<span class="sc-kind">${KIND.estampa}</span>${badge}${t ? '' : estBar(i)}</span>
        <span class="sc-cap">${whyLine(opts)}<span class="t" lang="es">${esc(i.name)}</span><span class="s">${esc(sub(i))}</span>
            ${opts.compact ? '' : `<span class="sc-nlist" aria-hidden="true">${list}</span>`}<span class="sr">, ${KIND.estampa}${said ? `, ${esc(said)}` : ''}${esc(where)}</span></span>
    </button>`;
}
// Why a lesson is in Up next (AA-206): "From Ms. Adeyemi · Due Fri", "Keep going", "Something new".
const whyLine = (o) => (o.why ? `<span class="w">${esc(o.why)}</span>` : '');
function card(i, opts = {}) {
    if (i.type === 'estampa') return estampaCard(i, opts);
    if (TCH && isT() && !opts.assigned) opts = { ...opts, ...TCH.cardOpts(i) };
    const p = isT() ? null : progressOf(i);
    let badge = '';
    let said = p ? (p.state === 'done' ? 'done' : (p.pct != null ? `${p.pct} percent done` : 'in progress')) : 'not started';
    if (p && p.state === 'done') badge = '<span class="sc-badge done">✓ Done</span>';
    else if (opts.assigned) { badge = `<span class="sc-badge due">${esc(opts.assigned)}</span>`; said += `, ${opts.assigned.toLowerCase()}`; }
    else if (!p && isNew(i)) { badge = '<span class="sc-badge new">New</span>'; said += ', new'; }
    if (isT() && !opts.assigned) said = '';
    const bar = p && p.state === 'go' && p.pct != null ? `<span class="sc-pbar" aria-hidden="true"><i style="width:${Math.max(4, Math.min(100, p.pct))}%"></i></span>` : '';
    const es = i.type === 'story' ? ' lang="es"' : '';
    // AA-159: a lesson that teaches badge skills shows a medal picture instead of its thumbnail.
    const t = isT();
    const medal = ST.ready() && ST.hasMedal(i);
    const focus = t && TCH ? TCH.focusIds() : [];
    const art = medal ? ST.artHTML(i, { teacher: t, focus }) : artHTML(i);
    const flag = medal && t && ST.teachesFocus(i, focus) ? '<span class="st-flag">Your focus</span>' : '';
    const meta = (t && opts.assigned && TCH && TCH.tileMeta(i)) || sub(i);
    // The accessible name starts with the visible title (axe label-content-name-mismatch); the
    // art and its badges are decoration, re-said once in the hidden tail.
    const words = medal && !t ? `. ${ST.tileWords(i)}` : '';
    return `<button class="sc-card" type="button" data-id="${esc(i.id)}"${medal ? ' data-medal' : ''}>
        <span class="sc-art" aria-hidden="true">${art}<span class="sc-kind">${kindOf(i)}</span>${badge}${flag}${bar}</span>
        <span class="sc-cap">${whyLine(opts)}<span class="t"${es}>${esc(i.name)}</span><span class="s">${esc(meta)}</span>${opts.compact ? '' : focusLine(i)}<span class="sr">${esc(words)}, ${kindOf(i)}${said ? `, ${esc(said)}` : ''}</span></span>
    </button>`;
}
// JODI'S SCHOOLHOUSE (AA-237, MJ3): the core subjects, one wide card each, with the levels inside. The title is a link to the
// page and covers the card; each level is its own link (?level=), and Details and Assign sit above the cover. `where` keeps
// the ids apart on Home and Labs, so a redraw can put the focus back. A second subject is a second card, with no new code.
function coreCard(i, where) {
    const t = isT();
    const p = t ? null : progressOf(i);
    const o = t && TCH ? TCH.cardOpts(i) : {};
    const id = `sc-core-${where}-${i.id}`;
    const nm = `data-name="${esc(i.name)}"${t ? ' data-ns-try' : ''}`;   // the launch log
    const got = (!t && (D().status.get(i.statusId) || {}).lessons) || {};
    const badge = o.assigned ? `<span class="sc-badge due">${esc(o.assigned)}</span>` : !p && isNew(i) ? '<span class="sc-badge new">New</span>' : '';
    const levels = i.levels.map((l) => {
        const n = got[l.key] || 0;
        const all = n > 0 && n >= l.lessons;
        const count = n && l.lessons ? `${n} of ${l.lessons} practiced` : l.lessons ? `${l.lessons} lessons` : '';
        return `<li><a class="sc-lv${n ? all ? ' done' : ' on' : ''}" id="${id}-${esc(l.key)}" href="${esc(i.url)}?level=${esc(l.slug)}" ${nm}>
            <span class="n"><span class="sr">Level </span>${esc(l.key)}${all ? '<i aria-hidden="true">✓</i>' : ''}<span class="sr">: </span></span><b>${esc(l.topic || l.name.replace(/^Level \d+: /, ''))}</b><small>${l.place ? `<span class="pl">${esc(l.place)}<span class="sr">, </span></span>` : ''}${count ? `<span>${esc(count)}</span>` : ''}</small></a></li>`;
    }).join('');
    return `<article class="sc-core" aria-labelledby="${id}-t"><div class="sc-core-in">
        <div class="sc-core-l">
            <div class="sc-art" aria-hidden="true">${artHTML(i)}<span class="sc-kind">${esc(kindOf(i))}</span>${badge}</div>
            <div class="sc-core-txt"><h3 id="${id}-t"><a id="${id}" href="${esc(i.url)}" ${nm}>${esc(i.name)}</a></h3>
                <p class="b">${esc(i.blurb)}</p>${p ? `<p class="p">${esc(p.line)}</p>` : ''}
                <div class="sc-core-b">${t && TCH ? TCH.assignButton(i, `${id}-assign`) : ''}<button class="sc-btn ghost" type="button" id="${id}-more" data-open="${esc(i.id)}">Details<span class="sr"> about ${esc(i.name)}</span></button></div></div>
        </div>
        <ol class="sc-lvs" role="list">${levels}</ol>
    </div></article>`;
}
function schoolhouseRow({ all = '', where = 'labs' } = {}) {
    const items = of('core');
    if (!items.length) return '';
    const h = `sc-core-${where}-h`;
    return `<section class="sc-shelf" aria-labelledby="${h}">
        <div class="sc-shelf-h"><h2 id="${h}">Jodi's Schoolhouse</h2><span class="note">Core subjects, one skill at a time</span>${all ? `<a class="all" href="${addr(all)}" data-sc-view="${all}">See all<span class="sr"> Jodi's Schoolhouse</span></a>` : ''}</div>
        <div class="sc-cores">${items.map((i) => coreCard(i, where)).join('')}</div>
    </section>`;
}
// A COURSE (AA-268): an Español unit that runs for weeks (registry `course: { level, unit }`). ONE TILE PER COURSE LEVEL, first on
// the Español tab, with a stop for each of its units; each unit keeps its own pop-up. A unit opens on its stop when its registry
// row does, with no new code. The units' names and pictures are /espanol/nivel-1/js/unidades.js, which the course's menu reads too.
const isCourse = (i) => i.type === 'story' && !!i.course;
// "Español, Level 1 · Unidad 1: ¡Hola!": the course, and the unit in it.
const courseName = (i) => { const [name, unit = ''] = i.name.split(' · '); return { name: `<span lang="es">${esc(name.split(',')[0])}</span>${esc(name.slice(name.split(',')[0].length))}`, unit }; };
// The hub's card picture: drawn to be cropped, with nothing under the badge.
const courseArt = (i) => `<img src="${esc(i.src.art)}" alt="" decoding="async" width="400" height="250">`;
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const countWord = (n) => COUNT[n] || String(n);
// Home's Historias row: one card for the level, about the unit its tile opens on.
function levelsFirst(list) {
    const units = list.filter(isCourse);
    const levels = [...new Set(units.map((i) => i.course.level))].sort((a, b) => a - b);
    return [...levels.map((l) => {
        const open = units.filter((i) => i.course.level === l).sort((a, b) => a.course.unit - b.course.unit);
        const n = opensOn(open, unitsOf(l, open));
        const i = open.find((x) => x.course.unit === n) || open[open.length - 1];
        const [name, unit] = i.name.split(' · ');
        return { ...i, name, place: unit };
    }), ...list.filter((i) => !isCourse(i))];
}
const unitsOf = (level, open) => (window.CURSOS || {})[level] || open.map((i) => ({ name: courseName(i).unit.replace(/^Unidad \d+: /, ''), pic: i.src.art }));
// The stop a tile opens on. A teacher: the latest unit her class has, or the first. A student: a later unit a teacher assigned, or
// the one they're in, or the next one; once every open unit is done, the next stop, which isn't open yet.
function opensOn(open, units) {
    const last = (list) => list[list.length - 1];
    if (isT()) return (last(open.filter((i) => TCH && TCH.cardOpts(i).assigned)) || open[0]).course.unit;
    const left = open.filter((i) => !isFinished(i));
    if (!left.length) {
        const next = units.findIndex((u, k) => !open.some((i) => i.course.unit === k + 1));
        return next < 0 ? last(open).course.unit : next + 1;
    }
    const at = (i) => (progressOf(i) || {}).at || 0;
    const now = left.filter(progressOf).sort((a, b) => at(b) - at(a))[0] || left[0];
    const d = D();
    const given = (d.classes && d.classes.length ? d.classes : [d.classInfo]).flatMap((ci) => classItems(ci).map((x) => x.i));
    const later = last(left.filter((i) => given.includes(i)));
    return later && later.course.unit > now.course.unit ? later.course.unit : now.course.unit;
}
// The week a student is in, from their saved place and the course's own list of stops (its report.json): the first week with a stop
// still to do. Practice days run alongside the next week, so a week's practice counts once it has begun, as it does in the course.
// 0 until the list is here: the tile says the count alone.
const COURSE_WEEKS = new Map();
function weekOf(i) {
    const { place } = D().status.get(i.id) || {};
    if (!place) return 0;
    if (!COURSE_WEEKS.has(i.id)) {
        COURSE_WEEKS.set(i.id, null);
        fetch(`${i.url}report.json`).then((r) => r.json()).then((j) => { COURSE_WEEKS.set(i.id, j.weeks.map((w) => w.stops.map((s) => s.id))); render(); }).catch(() => { /* no week shown */ });
    }
    const weeks = COURSE_WEEKS.get(i.id);
    if (!weeks) return 0;
    const past = (id, w) => place.done.includes(id) || (id[0] === 'h' && place.days.includes(w));
    const next = weeks.findIndex((ids, k) => !ids.every((id) => past(id, k + 1))) + 1 || weeks.length;
    // Done with a class and not alone, a stop is not in `done`: never say an earlier week than the furthest one they've begun.
    return Math.max(next, ...weeks.map((ids, k) => (ids.some((id) => past(id, k + 1)) ? k + 1 : 0)));
}
// The stop someone tapped, by level, until the class in the menu changes. Otherwise a tile opens where opensOn() says.
const PICKED = new Map();
const classNow = () => (isT() && window.agTeacher && window.agTeacher.code) || '';
// Every unit's words sit in one place, on top of each other, so the tile is as tall as its longest and nothing under it moves.
function courseTile(level, open) {
    const t = isT();
    const units = unitsOf(level, open);
    const home = opensOn(open, units);
    if (PICKED.has(level) && PICKED.get(level).code !== classNow()) PICKED.delete(level);
    const n = PICKED.has(level) ? PICKED.get(level).n : home;
    const id = `sc-curso-${level}`;
    const { name } = courseName(open[0]);
    const allDoneHere = !t && open.every(isFinished);
    const item = (k) => open.find((i) => i.course.unit === k);
    const pic = (k) => { const i = item(k); return i ? i.src.art : units[k - 1].pic; };
    const panels = units.map((u, x) => {
        const k = x + 1;
        const i = item(k);
        const p = i && !t ? progressOf(i) : null;
        const done = !!p && p.state === 'done';
        const going = !!p && !done;
        let status = 'Not open yet';
        let blurb = 'This stop is still being built.';
        let bar = '';
        let btns = '';
        if (i) {
            status = i.minutes.split(', ').reverse().join(', ');   // "4 weeks, 1 hour a week"
            blurb = t && i.teacher ? i.teacher.card : i.src.tile || i.blurb;
            if (done) status = '✓ Done';
            if (going) {
                const s = (D().status.get(i.id) || {}).steps || { n: 0, of: i.row.stepsTotal };
                const w = weekOf(i);
                status = `${s.n} of ${s.of} done${w ? ` · Week ${w}` : ''}`;
                bar = `<span class="sc-bar" aria-hidden="true"><i style="width:${Math.round((s.n / s.of) * 100)}%"></i></span>`;
            }
            btns = t ? (TCH ? TCH.assignButton(i, `sc-curso-${i.id}-assign`, `Unit ${k}`) : '')
                + `<button class="sc-btn ghost" type="button" id="sc-curso-${i.id}-see" data-open="${esc(i.id)}">See the course<span class="sr">: ${esc(i.name)}</span></button>`
                : `<a class="sc-btn go" id="sc-curso-${i.id}-go" href="${esc(i.url)}" data-name="${esc(i.name)}">${done ? 'Play it again' : going ? 'Keep going' : 'Start'}<span class="sr">: ${esc(i.name)}</span></a>`;
        } else if (allDoneHere && k === home) blurb = 'You finished every unit that\'s open. This is your next stop.';
        return `<div class="sc-ct-p${k === n ? ' on' : ''}" data-n="${k}" data-pic="${esc(pic(k))}">
            <div class="tx"><h3>${name}</h3><p class="u" lang="es">Unidad ${k}: ${esc(u.name)}</p><p class="b">${esc(blurb)}</p></div>
            <div class="ac">${bar}<p class="st">${esc(status)}</p>${btns ? `<div class="sc-btns">${btns}</div>` : ''}</div>
        </div>`;
    }).join('');
    const stops = units.map((u, x) => {
        const k = x + 1;
        const i = item(k);
        const done = !!i && !t && isFinished(i);
        const given = !!i && t && !!TCH && !!TCH.cardOpts(i).assigned;
        const say = !i ? ', not open yet' : done ? ', done' : given ? ', assigned' : '';
        return `<li><button class="sc-stop${i ? ' open' : ''}${done || given ? ' ok' : ''}" type="button" id="${id}-s${k}" data-stop="${k}" data-lvl="${level}" aria-pressed="${k === n}">
            <span class="pc" aria-hidden="true"><img src="${esc(pic(k))}" alt="" loading="lazy" decoding="async" width="54" height="54"><i>${done || given ? '✓' : k}</i></span>
            <span><span class="sr">Unit ${k}, </span><span lang="es">${esc(u.name)}</span><span class="sr">${say}</span></span></button></li>`;
    }).join('');
    return `<article class="sc-curso" id="${id}" aria-label="${esc(open[0].name.split(' · ')[0])}">
        <img class="sc-ct-art" src="${esc(pic(n))}" alt="" decoding="async" width="400" height="250">
        <div class="sc-ct-tx">
            <div class="sc-ct-ps">${panels}</div>
            <div class="sc-rail" id="${id}-rail"><ol class="sc-stops" role="list" aria-label="The ${countWord(units.length)} units" style="--n:${units.length}">${stops}</ol></div>
        </div>
    </article>`;
}
// A stop was tapped: the picture, the words and the buttons change in place. The stops stay put, and so does the focus.
function pickStop(b) {
    const tile = b.closest('.sc-curso');
    PICKED.set(Number(b.dataset.lvl), { n: Number(b.dataset.stop), code: classNow() });
    tile.querySelectorAll('[data-stop]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    tile.querySelectorAll('.sc-ct-p').forEach((x) => x.classList.toggle('on', x.dataset.n === b.dataset.stop));
    tile.querySelector('.sc-ct-art').src = tile.querySelector('.sc-ct-p.on').dataset.pic;
    const rail = tile.querySelector('.sc-rail');
    RAILS.set(rail.id, { at: b.dataset.stop, x: rail.scrollLeft });
}
// On a phone the stops swipe sideways: the one that's showing starts in view, and a redraw leaves the row where it was.
const RAILS = new Map();
function placeRails() {
    root.querySelectorAll('.sc-rail').forEach((r) => {
        const on = r.querySelector('[aria-pressed="true"]');
        if (!r.clientWidth || !on) return;   // its tab is closed: again when it opens (show())
        const was = RAILS.get(r.id);
        if (!was || was.at !== on.dataset.stop) RAILS.set(r.id, { at: on.dataset.stop, x: on.offsetLeft - (r.clientWidth - on.offsetWidth) / 2 });
        r.scrollLeft = RAILS.get(r.id).x;
        if (!r.dataset.wired) { r.addEventListener('scroll', () => { if (r.clientWidth) RAILS.get(r.id).x = r.scrollLeft; }, { passive: true }); r.dataset.wired = '1'; }
    });
}
let rowN = 0;
function row(title, items, { note = '', all = '', wide = false, opts = {}, lang = '', hid = '', lead = '' } = {}) {
    if (!items.length) return '';
    const id = `sc-r${rowN++}`;
    const h = hid || `${id}-h`;
    // AA-177: one tall card (an Estampa's list of niveles, a Historia's focus pill) stretched the
    // whole row and left a gap under the rest, so a row of mixed kinds draws every card the same size.
    const compact = new Set(items.map((x) => x.type)).size > 1;
    return `<section class="sc-shelf" aria-labelledby="${h}">
        <div class="sc-shelf-h"><h2 id="${h}"${lang ? ` lang="${lang}"` : ''}>${esc(title)}</h2>${note ? `<span class="note">${esc(note)}</span>` : ''}${all ? `<a class="all" href="${addr(all)}" data-sc-view="${all}">See all<span class="sr"> ${esc(title)}</span></a>` : ''}</div>${lead}
        <button class="sc-scroll l" type="button" data-row="${id}" data-dir="-1" tabindex="-1" aria-hidden="true">${UI.left}</button>
        <div class="sc-row${wide ? ' wide' : ''}${compact ? ' mixed' : ''}" id="${id}">${items.map((x) => card(x, { ...opts[x.id], compact })).join('')}</div>
        <button class="sc-scroll r" type="button" data-row="${id}" data-dir="1" tabindex="-1" aria-hidden="true">${UI.right}</button>
    </section>`;
}
const grid = (items, wide) => `<div class="sc-grid${wide ? ' wide' : ''}">${items.map((x) => card(x)).join('')}</div>`;

// ---------------------------------------------------------------- the frame ----------------
// 'badges' (AA-154, BD1): My badges, a student's page with no tab of its own (Home, the account
// menu, Profile and Comms link to it). ONE page, two sections: Skill badges (drawn by
// /dashboard/mybadges.js, from first-try answers) and Milestone badges (drawn here, from finishing:
// agDash.badges()). #skills, AA-141's separate My skills page, now lands here.
// William's words for Jodi, under the simulations. A string of its own: the kid-safe check cleared this exact line.
const SIMS_QUOTE = 'The best class I ever had started with my teacher asking us to guess, and then proving half of us wrong. Nobody felt dumb. We just wanted to know why.';
const VIEWS = ['home', 'class', 'labs', 'games', 'sims', 'espanol', 'videos', 'profile', 'badges'];
// The bar, tab by tab. The For teachers pages carry the same one, generated (nav/app-bar.js); a change
// here is a change there too (tests/app-bar.test.mjs). 'teachers' is a page of its own (AA-261), so its tab is
// a plain link. Class is the teacher's side only; For teachers (sc-aonly) shows signed out too, never to a student.
const PAGE_TABS = { teachers: '/for-teachers/' };
const TABS = [['home', 'Home', 'Home'], ['class', 'Class', 'Class'], ['teachers', 'For teachers', 'Teach'], ['labs', 'Labs', 'Labs'], ['games', 'Games', 'Games'], ['sims', 'Simulations', 'Sims'], ['espanol', 'Español', 'Español'], ['videos', 'Videos', 'Videos']];
let VIEW = 'home';
let root = null;

function frame() {
    root = document.createElement('div');
    root.id = 'sc';
    root.className = 'sc';
    root.innerHTML = `
    <a class="sc-skip" href="#sc-main" data-skip>Skip to content</a>
    <header class="sc-top" id="sc-top">
        <a class="sc-brand" href="${addr('home')}" data-sc-view="home"><img src="/assets/brand/allgood-lightbulb.svg" alt="" width="26" height="26"><span>Allgood Academy</span></a>
        <nav class="sc-tabs" aria-label="Dashboard">
            ${TABS.map(([v, long, short]) => `<a class="sc-tab${v === 'class' ? ' sc-tonly' : PAGE_TABS[v] ? ' sc-aonly' : ''}" ${PAGE_TABS[v] ? `href="${PAGE_TABS[v]}"` : `href="${addr(v)}" data-sc-view="${v}"`}${v === 'espanol' ? ' lang="es"' : ''}>${UI[v]}<span class="lf">${long}</span><span class="ls" aria-hidden="true">${short}</span></a>`).join('')}
        </nav>
        <div class="sc-me">
            <div class="sc-clsw sc-tonly" id="sc-clsw" hidden><button class="sc-clsbtn" type="button" id="sc-cls-btn" aria-expanded="false" aria-controls="sc-clsmenu"><span class="sc-dotg" aria-hidden="true"></span><span class="cn"></span> <span class="cc"></span><span class="sr">: switch class or show the code</span>${UI.chev}</button></div>
            <button class="sc-savepill sc-sonly" type="button" id="sc-savepill" hidden>${UI.save}<span>Save my progress</span></button>
            <a class="sc-signin sc-oonly" id="sc-signin" href="/mission-control/">Teacher sign in</a>
            <a class="sc-mkpill sc-tonly" id="sc-mkclass" href="${SIGN_UP}" hidden><span aria-hidden="true">＋</span><span class="t">Make my free class</span></a>
            <button class="sc-mkpill" id="sc-asstu" type="button" hidden><span class="t">See it as a student</span></button>
            <div class="sc-srch" id="sc-srch"></div>
            <button class="sc-iconbtn" type="button" id="sc-help" aria-haspopup="dialog" aria-label="Help on this page">${UI.help}</button>
            <button class="sc-iconbtn sc-tonly" type="button" id="sc-comms" aria-haspopup="dialog" aria-label="Comms">${UI.comms}<span class="sc-ndot" id="sc-ndot" aria-hidden="true" hidden></span></button>
            <button class="sc-av" type="button" id="sc-av" aria-expanded="false" aria-controls="sc-acct" aria-label="Account menu">?</button>
        </div>
        <div class="sc-acct" id="sc-acct" role="group" aria-labelledby="sc-acct-name" hidden></div>
        <div class="sc-acct sc-clsmenu" id="sc-clsmenu" role="group" aria-labelledby="sc-clsmenu-h" hidden></div>
    </header>
    <section class="wl-strip" id="wl-strip" aria-label="Welcome back" hidden></section>
    <div class="sc-asbanner" id="sc-asbanner" hidden><span tabindex="-1"></span><button class="sc-mini" type="button" data-ascancel>Cancel<span class="sr"> assigning</span></button></div>
    <dialog class="sc-sheet" id="sc-assign" aria-labelledby="sc-as-t"></dialog>
    <dialog class="sc-drawer" id="comms-drawer" aria-labelledby="comms-title"></dialog>
    <dialog class="sc-detail" id="sc-detail" aria-labelledby="sc-d-title"></dialog>
    <main id="sc-main" tabindex="-1">
        <section class="sc-view" data-v="home" aria-labelledby="sc-hero-title">
            <div class="sc-livenow" id="sc-live-now" aria-live="polite"></div>
            <div class="sc-hero" id="sc-hero"><div class="sc-hero-bg"></div><div class="sc-hero-in" id="sc-hero-in"><h1 class="sr" id="sc-hero-title" tabindex="-1">Home</h1></div><div class="sc-hero-nav" id="sc-hero-nav"></div></div>
            <p class="sc-class-new" id="sc-class-new" aria-live="polite"></p>
            <div class="sc-skillbar sc-sonly" id="sc-skillbar"></div>
            <div id="sc-home-rows"></div>
            <p class="sc-est sc-home-est">Lesson times are our estimates.</p>
        </section>
        <section class="sc-view" data-v="class" aria-labelledby="sc-class-t" hidden>
            <div class="sc-page-h"><h1 id="sc-class-t" tabindex="-1">Mission Control</h1><p id="sc-class-p"></p></div>
            <div id="sc-class-host"></div>
        </section>
        <section class="sc-view" data-v="labs" aria-labelledby="sc-labs-t" hidden>
            <div class="sc-page-h"><h1 id="sc-labs-t" tabindex="-1">Labs</h1><p><b>Short labs with Jodi. Real choices, real consequences.</b> Each Lab Pack is a few short labs, then a Challenge that shows where you actually land. Every choice plays out, and Jodi explains why without marking anyone wrong. Nothing is locked: start anywhere. Times are our estimates.</p></div>
            <div id="sc-labs-rows"></div>
        </section>
        <section class="sc-view" data-v="games" aria-labelledby="sc-games-t" hidden>
            <div class="sc-page-h"><h1 id="sc-games-t" tabindex="-1">Games</h1><p><b>Play. Practice. Actually get better.</b> Games that teach by doing, not by telling. Quick games, about 5 to 10 minutes (our estimate). Each one ends by pointing you at the lesson for whatever it found you need.</p></div>
            <div id="sc-games-grid"></div>
            <div id="sc-games-ch"></div>
        </section>
        <section class="sc-view" data-v="sims" aria-labelledby="sc-sims-t" hidden>
            <div class="sc-page-h"><h1 id="sc-sims-t" tabindex="-1">Simulations</h1><p><b>Guess first. Then find out why.</b> Change one thing, watch what happens, and figure out why. Times are our estimates.</p></div>
            <div class="sc-chips" id="sc-sim-chips" role="group" aria-label="Filter by subject"></div>
            <div id="sc-sims-grid"></div>
            <figure class="sc-say"><img alt="" src="${JODI}" width="56" height="56"><blockquote><p>${SIMS_QUOTE}</p><p>That's what these are for. Guess out loud, test it, and figure it out together.</p></blockquote><figcaption>Jodi</figcaption></figure>
        </section>
        <section class="sc-view" data-v="espanol" aria-labelledby="sc-es-t" hidden>
            <div class="sc-page-h"><h1 id="sc-es-t" tabindex="-1" lang="es">Español</h1><p>A full course, quick games, short scenes and stories from real trips. Times are our estimates. <a href="/espanol/">Visit the <span lang="es">Español</span> hub</a></p></div>
            <div class="sc-chips" id="sc-es-chips" role="group" aria-label="Filter by level"></div>
            <div id="sc-es-cursos"></div>
            <div id="sc-es-games"></div>
            <div id="sc-es-estampas"></div>
            <div id="sc-es-grid"></div>
        </section>
        <section class="sc-view" data-v="videos" aria-labelledby="sc-vid-t" hidden>
            <div class="sc-page-h"><h1 id="sc-vid-t" tabindex="-1">Videos</h1><p>Short videos that stop to ask you something. Watch straight through, or answer along the way.</p></div>
            <div id="sc-videos-rows"></div>
        </section>
        <section class="sc-view" data-v="profile" aria-labelledby="sc-prof-t" hidden>
            <div id="sc-profile"></div>
        </section>
        <section class="sc-view" data-v="badges" aria-labelledby="sc-badges-t" hidden>
            <div class="ms-wrap">
                <div class="sc-page-h ms-head"><h1 id="sc-badges-t" tabindex="-1">My badges</h1>
                    <p>Two kinds. <b>Skill badges</b> show what you can do. <b>Milestone badges</b> count what you've finished.</p></div>
                <div class="bd-jump" role="group" aria-label="Go to"><button type="button" class="ms-chip" data-bd-jump="sc-skb-h">Skill badges</button><button type="button" class="ms-chip" data-bd-jump="sc-mil-h">Milestone badges</button></div>
                <section class="bd-sec" aria-labelledby="sc-skb-h"><h2 id="sc-skb-h" class="bd-h" tabindex="-1">Skill badges</h2>
                    <p class="bd-rule">Get a skill right on the first try in two different lessons to earn its badge. You keep it for good. Finishing alone never earns one.</p>
                    <div id="sc-skills"></div></section>
                <section class="bd-sec" aria-labelledby="sc-mil-h"><h2 id="sc-mil-h" class="bd-h" tabindex="-1">Milestone badges</h2>
                    <p class="bd-rule">You earn these by finishing things. They never change a skill badge.</p>
                    <div id="sc-milestones"></div></section>
                <p><a class="ms-link" href="/help/#a/skills-and-badges">How badges work</a></p>
            </div>
        </section>
        <footer class="sc-foot"><a href="/about/">About Allgood Academy</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a></footer>
    </main>
    <div class="sc-live sr" id="sc-live" role="status" aria-live="polite"></div>`;
    document.body.insertBefore(root, document.body.firstChild);
    // /jsh/ and the others come with a plain list of their lessons (build-hubs.js). It waits, unseen, under its tab's
    // heading until the real rows are drawn (dropPlain). A network that blocks or stalls the database never gets
    // rows, so after 6 seconds the list shows and every lesson can still be opened.
    const plain = $('hub-plain'), view = plain && root.querySelector(`.sc-view[data-v="${html.dataset.hub}"]`);
    if (view) {
        const list = document.createElement('div'); list.id = 'hub-plain'; list.className = 'in-tab'; list.innerHTML = plain.innerHTML;
        list.querySelectorAll('.hub-home, h1, h1 + p').forEach((e) => e.remove());
        plain.remove(); view.querySelector('.sc-page-h').after(list);
    }
    behindCard = html.classList.contains('ag-welcome');
    if (behindCard) root.inert = true;
}

let behindCard = false;   // held still behind the welcome card (its going lets go: wire())

// ---------------------------------------------------------------- views --------------------
// Each tab has an address (hubs.js): /jsh/, /educational-games/ and /simulations/ for three of them,
// / with a hash for the rest. Moving to a tab puts its address in the bar as a step of its own, so Back
// and Forward go tab by tab; ?query stays. replace: the move wasn't the person's own press.
const BASE = new URL('..', import.meta.url).pathname;   // where the site starts: hubs.js
const addr = (v) => addressOf(v, BASE);
function go(v, { replace = false, state = null, ...opts } = {}) {
    const [path, hash] = addr(v).split('#');
    const to = path + location.search + (hash ? `#${hash}` : '');
    if (to !== location.pathname + location.search + location.hash) history[replace ? 'replaceState' : 'pushState'](state, '', to);
    show(v, opts);
}
let AT = '';   // the view asked for last, so one move is shown once
function show(v, { focus = false, scroll = true } = {}) {
    AT = v;
    // The Class tab's sections are hashes of their own (#class, #students, #reports,
    // #live), as they were in Mission Control; for a student they are just Home.
    let sub = null;
    if (CLASS_VIEWS.includes(v)) { if (isT()) { sub = v; v = 'class'; } else v = 'home'; }
    // The world (#world, #world/fiji) opens over Home, which stays as it was underneath.
    const story = worldAt(v);
    if (SPACE && SPACE.isOpen() && !flying) SPACE.hide();
    if (story === null) closeWorld(); else if (VIEW === 'home') scroll = false;
    VIEW = VIEWS.includes(v) && (v !== 'class' || isT()) && (v !== 'badges' || !isT()) ? v : 'home';
    root.querySelectorAll('.sc-view').forEach((s) => { s.hidden = s.dataset.v !== VIEW; });
    root.querySelectorAll('.sc-tab').forEach((t) => {
        if (t.dataset.scView === VIEW) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    if (scroll) window.scrollTo({ top: 0 });
    if (sub && classOnShow) classOnShow(sub);
    if (VIEW === 'badges') { renderMilestones(); renderSkills(); }
    if (VIEW === 'home') skillBar();
    // Says which view is showing. Only Mission Control (loaded for a signed-in teacher
    // alone) listens, for the teacher's activity timeline (AA-117); a student's page has no
    // listener, so this records nothing for them.
    try { window.dispatchEvent(new CustomEvent('ag:view', { detail: { view: VIEW, sub } })); } catch (e) { /* old browser */ }
    // teacher.js reads tabTitle, and leaves the class's own title in classTitle.
    if (HUBS[VIEW]) html.dataset.tabTitle = '1'; else delete html.dataset.tabTitle;
    document.title = HUBS[VIEW] ? HUBS[VIEW].title : html.dataset.classTitle || HOME_TITLE;
    if (story !== null) { document.title = WORLD_TITLE; openWorld(story); }
    else if (focus) {
        const h = root.querySelector(`.sc-view[data-v="${VIEW}"] h1`);
        if (h) h.focus({ preventScroll: true });
    }
    wireRows();
    placeRails();
}
function viewFromHash() {
    const h = location.hash.replace(/^#/, '');
    if (!h) return viewAt(location.pathname, BASE);
    // AA-154: My skills folded into My badges; an old #skills link lands there.
    if (h === 'skills') { history.replaceState(null, '', '#badges'); return 'badges'; }
    return { save: 'profile', packs: 'labs' }[h] || h;
}

// ---------------------------------------------------------------- the world (AA-300) -------
// /#world is the map and /#world/fiji one story. They open over Home, so the Home tab stays lit and
// Back returns to the same card. The world's code, map and pictures load here, the first time somebody
// opens it, and the view from space the first time it is due or asked for: never with Home.
const WORLD_TITLE = 'The Allgood Academy world';
const worldAt = (v) => { const m = /^world(?:\/([a-z0-9-]*))?$/.exec(v || ''); return m ? m[1] || '' : null; };   // null: not the world; '': the map
let WORLD = null, worldLoading = null, worldUp = false, worldSeen = false;
let SPACE = null, spaceLoading = null, flying = false;
let opener = '';         // the id of the Home button that opened it
// The four counts: one event each, with the story's id and nothing else (/js/telemetry.js note()).
// Never for a teacher, a teacher looking around, or a student whose activity is off (note() checks).
function worldNote(what, id) {
    if (isT() || asStudentFlag()) return Promise.resolve(false);
    const T = () => window.Telemetry;
    const send = () => (what === 'open' ? T().note('world_open', {}, 'world')
        : what === 'story' ? T().note('world_story_open', { item: id }, 'world')
        : what === 'finish' ? T().note('world_story_finish', { item: id }, 'world')
        : T().note('world_lesson_open', { item: id }, 'world'));
    return (T() && T().note ? send() : import('/js/telemetry.js').then(send)).catch(() => false);
}
function loadWorld() {
    if (!worldLoading) {
        worldLoading = import('/world/world.js').then((m) => m.mount({
            base: BASE,
            go: (id) => go(`world/${id}`, { state: 'map' }),
            back: leaveStory,
            space: () => openSpace(),
            count: worldNote,
        })).then((w) => { WORLD = w; return w; }, (e) => { worldLoading = null; throw e; });
    }
    return worldLoading;
}
async function openWorld(id) {
    if (id && !personOn(id)) { go('world', { replace: true, state: history.state }); return null; }   // no such story, or it is off
    let w;
    try { w = await loadWorld(); } catch (e) {
        console.error('[Showcase] the world', e);
        if (worldAt(AT) !== null) { go('home', { replace: true }); backToOpener(); }
        return null;
    }
    if (worldAt(AT) !== id) return null;   // they moved on while it loaded
    const fresh = !worldUp;
    worldUp = true;
    html.classList.add('ag-world');
    $('sc-main').inert = true;
    w.open();
    if (id) w.story(id, fresh);
    else {
        if (!worldSeen) { worldSeen = true; worldNote('open'); }
        if (!w.shut() && !flying) w.top();
    }
    return w;
}
function closeWorld() {
    if (!worldUp) return;
    worldUp = worldSeen = false;
    WORLD.close();
    html.classList.remove('ag-world');
    $('sc-main').inert = false;
}
// × or "Back to the map": back to what opened the story (a card on Home, or the map). A story opened
// from a link has nothing behind it, so it opens the map.
function leaveStory() {
    if (history.state === 'home' || history.state === 'map') history.back();
    else go('world', { replace: true });
}
function backToOpener() {
    const el = opener && $(opener);
    const to = el && el.getClientRects().length ? el : $('sc-hero-title');
    opener = '';
    if (to) to.focus({ preventScroll: true });
}
function loadSpace() {
    if (!spaceLoading) {
        spaceLoading = import('/world/space.js').then((m) => m.mount({
            toWorld: async () => { flying = true; try { go('world', { state: 'home' }); return await loadWorld(); } finally { flying = false; } },
            toHome: (focus) => {
                if (focus) { const h = $('sc-hero-title'); if (h) h.focus({ preventScroll: true }); return; }
                flying = true;
                go('home');
                flying = false;
            },
        })).then((s) => { SPACE = s; return s; }, (e) => { spaceLoading = null; throw e; });
    }
    return spaceLoading;
}
function openSpace() { loadSpace().then((s) => s.show(true)).catch((e) => console.error('[Showcase] the view from space', e)); }
// THE OPENING: the view from space fills the screen once on a device, and only for a student who came to
// plain / with no class, nothing assigned and nothing in progress. The welcome card goes first when it is
// due. Never on a class link, a code, a lesson's or a tab's address, never in the persona demo and never for a
// teacher. Storage blocked: it could not be remembered, so it is not shown.
const SPACE_KEY = 'ag_space_seen';
let spaceOff = false;     // decided for this page load
const plainHome = () => location.pathname === '/' && !location.hash && [...new URLSearchParams(location.search).keys()].every((k) => k === 'src' || /^utm_/.test(k));
function spaceDue() {
    const d = D();
    if (spaceOff || !d || !d.settled) return;
    const ls = (() => { try { const was = localStorage.getItem(SPACE_KEY); localStorage.setItem(`${SPACE_KEY}_t`, '1'); localStorage.removeItem(`${SPACE_KEY}_t`); return was === '1' ? 'seen' : 'ok'; } catch (e) { return ''; } })();
    const sheet = $('save-modal');
    const no = ls !== 'ok' || !plainHome() || isT() || d.teacher || asStudentFlag() || d.foundSave
        || (d.classes || []).length || d.classInfo || (d.live || []).length || (d.profile || {}).classroomCode || keepGoing().length
        || (sheet && !sheet.hidden && sheet.getClientRects().length) || $('sc-detail').open;
    if (no) { spaceOff = ls !== 'ok' || !html.classList.contains('ag-welcome'); return; }
    if (html.classList.contains('ag-welcome')) { loadSpace().catch(() => {}); return; }   // behind the card, ready for its answer
    if (readLS('ag_role') !== 'student') return;
    try { if (sessionStorage.getItem('ag_join_restore')) { spaceOff = true; return; } } catch (e) { /* storage blocked */ }
    spaceOff = true;
    loadSpace().then((s) => {
        if (touched || AT !== 'home' || isT()) return;   // already busy on Home: leave them to it
        try { localStorage.setItem(SPACE_KEY, '1'); } catch (e) { /* storage blocked */ }
        s.show(false);
    }).catch((e) => console.warn('[Showcase] the view from space', e));
}
let touched = false;      // pressed, typed or scrolled on Home itself (the welcome card's own press aside)
['pointerdown', 'keydown', 'wheel'].forEach((k) => window.addEventListener(k, () => { if (!html.classList.contains('ag-welcome')) touched = true; }, { passive: true, capture: true }));

// ---------------------------------------------------------------- home ---------------------
let HERO = [];
let heroAt = 0;
function pickHero() {
    const d = D();
    const slides = [];
    const used = new Set();
    // 1. Keep going: the most recent thing in progress. With nothing in progress, this device's
    // landing lead (AA-174). The other lead is on no slide, so the two groups stay clean.
    LEADS.forEach((id) => { if (id !== d.start.lead) used.add(id); });
    const going = keepGoing()[0];
    if (going) slides.push({ i: going, eyebrow: 'Keep going', cta: going.type === 'estampa' ? estCta(going) : going.type === 'story' ? 'Continuar' : 'Resume' });
    else {
        const first = BY.get(d.start.lead);
        if (first) slides.push({ i: first, eyebrow: 'Start here', cta: `Play ${first.name}`, lead: true });
    }
    slides.forEach((s) => used.add(s.i.id));
    // 2. The newest: anything added in the last 14 days, else the newest Lab.
    const recent = ITEMS.filter((i) => isNew(i) && !used.has(i.id) && !(i.n > 1)).sort((a, b) => b.added.localeCompare(a.added))[0];
    const newestLab = [...of('lab')].reverse().find((i) => !used.has(i.id));
    const fresh = recent || newestLab;
    if (fresh) { slides.push({ i: fresh, eyebrow: recent ? (fresh.type === 'story' ? 'Nueva historia' : 'New') : 'Newest Lab', cta: ctaFor(fresh) }); used.add(fresh.id); }
    // 3. A featured simulation: the newest one not already shown.
    const sim = [...of('sim')].reverse().find((i) => !used.has(i.id));
    if (sim) slides.push({ i: sim, eyebrow: 'Try a simulation', cta: ctaFor(sim) });
    return slides;
}
function ctaFor(i) {
    if (i.type === 'estampa') return estCta(i);
    const p = progressOf(i);
    const es = i.type === 'story';
    if (i.type === 'video') return p && p.state === 'done' ? 'Watch again' : p ? 'Keep watching' : 'Watch';
    if (p && p.state === 'done') return es ? 'Otra vez' : 'Play again';
    if (p) return es ? 'Continuar' : 'Resume';
    return es ? 'Empezar' : 'Start';
}
// `attrs`: extra attributes (AA-132: data-ns-try marks a teacher preview's Try it for the Next step card).
function startLink(i, label, cls = 'sc-btn go', attrs = '') {
    const es = (i.type === 'story' || i.type === 'estampa') && /^(Empezar|Continuar|Otra vez)( · Nivel \d+)?$/.test(label) ? ' lang="es"' : '';
    // An Estampa starts its current nivel: the launch log records that nivel's own name.
    const name = i.type === 'estampa' ? i.startName : i.name;
    return `<a class="${cls}" href="${esc(i.url)}" data-name="${esc(name)}"${attrs ? ` ${attrs}` : ''}>${UI.play}<span${es}>${esc(label)}</span><span class="sr"> ${esc(i.name)}</span></a>`;
}
// A Challenge played by topic (registry `topics`, AA-176): each topic's own link, so a student is in
// its first situation in two taps from Home. Students only; a teacher's buttons are detailButtons.
function topicLinks(i) {
    const topics = (i.src && i.src.topics) || [];
    if (isT() || !topics.length) return '';
    return `<p id="sc-topics-h">Or go straight to a topic:</p>
        <ul class="sc-topics" aria-labelledby="sc-topics-h">${topics.map((t) => `<li><a class="sc-btn ghost" href="${esc(i.url)}?topic=${esc(t.id)}" data-name="${esc(i.name)}">${esc(t.name)}</a></li>`).join('')}</ul>`;
}
// A teacher preview (WL1) sees the students' own hero with Try it and Assign to a class (the
// sign-up path). Until she has tried a lesson, Try it is the main button and comes first (AA-174);
// after that, Assign is. "Tried" is the Next step card's own memory (/dashboard/nextstep.js).
const previewing = () => isT() && D().teacherMode === 'preview';
const hasTried = () => { try { return !!(JSON.parse(localStorage.getItem(NS_KEY)) || {}).tried; } catch (e) { return false; } };
function previewBtns(i, attrs) {
    const tried = hasTried();
    const assign = `<a class="sc-btn ${tried ? 'go' : 'ghost'}" href="${SIGN_UP}">Assign to a class<span class="sr">: ${esc(i.name)}. Make a free class first</span></a>`;
    const tryIt = startLink(i, 'Try it', `sc-btn ${tried ? 'ghost' : 'go'}`, `data-ns-try${attrs ? ` ${attrs}` : ''}`);
    return tried ? assign + tryIt : tryIt + assign;
}
// THE LEAD'S TWO COUNTS (AA-174): shown and pressed, each once per visit, never for a ?lead= test.
// Shown means a person could see it: its title is in the window with nothing over it (the welcome
// card, a sheet, another view), so it is looked for until it is, not counted when it is drawn.
let leadTimer = 0;
const leadUp = () => { const h = HERO[0]; return !!(h && h.lead) && !D().start.forced; };
function countLead(what) {
    const id = D().start.lead;
    if (firstThisVisit(what)) wlCount('lead', id, what === 'play' ? 'play' : '');
}
function leadOnScreen() {
    const t = $('sc-hero-title');
    if (heroAt !== 0 || !t || document.visibilityState !== 'visible' || html.classList.contains('ag-welcome')) return false;
    const r = t.getBoundingClientRect();
    if (!r.width) return false;
    const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!at && !!at.closest('#sc-hero-in');
}
function watchLead() {
    if (!leadUp() || leadTimer) return;
    wlPreload();
    leadTimer = setInterval(() => {
        // A signed-in teacher's Home has her class hero in its place.
        const mine = leadUp() && !(isT() && !previewing());
        if (mine && !(D().settled && leadOnScreen())) return;
        clearInterval(leadTimer);
        leadTimer = mine ? -1 : 0;   // -1: counted, nothing left to look for
        if (mine) countLead('shown');
    }, 500);
}
// A STUDENT'S HERO (AA-300): the world, and one button for a lesson. That button does what the slides'
// first one did: the lesson in progress, or this device's landing lead with the same mark and counts.
function renderWorldHero() {
    const inEl = $('sc-hero-in'), nav = $('sc-hero-nav');
    if (!D().ready) { inEl.innerHTML = '<h1 class="sr" id="sc-hero-title" tabindex="-1">Home</h1>'; nav.innerHTML = ''; return; }
    heroAt = 0;
    HERO = pickHero().slice(0, 1).filter((h) => h.lead || h.eyebrow === 'Keep going');
    const h = HERO[0], i = h && h.i;
    const es = i && (i.type === 'story' || i.type === 'estampa') ? ' lang="es"' : '';
    const out = `<div class="sc-slide"><div class="sc-hero-txt"><h1 id="sc-hero-title" tabindex="-1">Where to today?</h1>
        <p class="sc-blurb">Lessons, games and people to meet, all in one world.</p>
        <div class="sc-btns"><button class="sc-btn go" type="button" id="sc-world-go" data-world>Step into the world</button>${i ? `<a class="sc-btn ghost" id="sc-hero-start" href="${esc(i.url)}" data-name="${esc(i.type === 'estampa' ? i.startName : i.name)}"${h.lead && !D().start.forced ? ' data-place="lead"' : ''}>${h.lead ? 'Start here' : 'Keep going'}: <span${es}>${esc(i.name)}</span></a>` : ''}</div></div></div>`;
    if (inEl.dataset.now !== out || !inEl.querySelector('#sc-world-go')) { inEl.dataset.now = out; inEl.innerHTML = out; }
    if (!nav.querySelector('[data-space]')) nav.innerHTML = '<button class="sc-orb" type="button" id="sc-space-go" data-space>See it from space</button>';
    watchLead();
}
// PEOPLE YOU'LL MEET (AA-300): the world's short true stories, from /world/cards.js. A teacher's row also
// has the way in to the world itself, which a student's hero has.
let everyone = false;
function peopleRow({ enter = false } = {}) {
    const all = people();
    if (!all.length) return '';
    const more = all.length > PEOPLE_FIRST;
    return `<section class="ppl" aria-labelledby="ppl-h"><div class="ppl-h"><h2 id="ppl-h">People you’ll meet<span>Short true stories</span></h2>
        <div>${enter ? '<button type="button" id="ppl-world" data-world>Step into the world</button>' : ''}${more ? `<button type="button" id="ppl-all" data-everyone aria-expanded="${everyone}">${everyone ? 'Show fewer' : `See all ${all.length}`}</button>` : ''}</div></div>
        <div class="g${everyone ? ' every' : ''}">${all.map((c) => `<button type="button" id="ppl-${c.id}" data-meet="${c.id}"><img src="/world/s/${c.pic}-t.webp" alt="" width="640" height="480" loading="lazy" decoding="async" style="object-position:${c.pos}"><b>${esc(c.title)}</b><span>${esc(c.place)}</span></button>`).join('')}</div></section>`;
}
function renderHero() {
    if (!isT()) { renderWorldHero(); return; }
    const inEl = $('sc-hero-in');
    const nav = $('sc-hero-nav');
    delete inEl.dataset.now;
    if (!D().ready) { inEl.innerHTML = '<h1 class="sr" id="sc-hero-title" tabindex="-1">Home</h1>'; nav.innerHTML = ''; return; }
    HERO = pickHero();
    if (heroAt >= HERO.length) heroAt = 0;
    const name = D().chosenName;
    inEl.innerHTML = HERO.map((h, k) => {
        const i = h.i;
        const p = progressOf(i);
        const es = i.type === 'story' || i.type === 'estampa' ? ' lang="es"' : '';
        const meta = [kindOf(i), i.type === 'game' ? (i.minutes || 'about 10 min') : sub(i), i.type === 'lab' ? 'Jodi teaches it' : ''].filter(Boolean);
        const line = h.eyebrow === 'Keep going' && p ? p.line : '';
        const place = h.lead && !D().start.forced ? 'data-place="lead"' : '';   // the launch log records it
        return `<div class="sc-slide" role="group" aria-roledescription="slide" aria-label="${k + 1} of ${HERO.length}"${k === heroAt ? '' : ' hidden'}>
            <div class="sc-hero-txt">
                <p class="sc-eyebrow"><i aria-hidden="true"></i>${esc(h.eyebrow)}${k === 0 && name ? `<span class="sr">, ${esc(name)}</span>` : ''}</p>
                ${k === heroAt ? `<h1 id="sc-hero-title" tabindex="-1"${es}>${esc(i.name)}</h1>` : `<h2 class="sc-h1"${es}>${esc(i.name)}</h2>`}
                <p class="sc-meta">${meta.map((m) => `<span>${esc(m)}</span>`).join('')}</p>
                <p class="sc-blurb">${esc(i.blurb)}</p>
                ${p && p.state === 'go' ? `<div class="sc-hprog">${p.pct != null ? `<span class="sc-bar" aria-hidden="true"><i style="width:${Math.max(4, p.pct)}%"></i></span>` : ''}<span>${esc(line)}</span></div>` : (line ? `<p class="sc-hline">${esc(line)}</p>` : '')}
                <div class="sc-btns">${previewing() ? previewBtns(i, place) : startLink(i, h.cta, 'sc-btn go', place)}<button class="sc-btn ghost" type="button" data-open="${esc(i.id)}">Details<span class="sr"> about ${esc(i.name)}</span></button></div>
            </div>
            <div class="sc-hero-art sc-art" aria-hidden="true">${artHTML(i)}</div>
        </div>`;
    }).join('');
    nav.innerHTML = HERO.length > 1 ? `<div class="sc-dots">${HERO.map((h, k) => `<button class="sc-dot" type="button" data-dot="${k}" aria-label="Featured ${k + 1} of ${HERO.length}: ${esc(h.i.name)}"${k === heroAt ? ' aria-current="true"' : ''}></button>`).join('')}</div>
        <button class="sc-round" type="button" data-hero="-1" aria-label="Previous featured item">${UI.left}</button>
        <button class="sc-round" type="button" data-hero="1" aria-label="Next featured item">${UI.right}</button>` : '';
    watchLead();
}
function goHero(k, focusSel) {
    heroAt = (k + HERO.length) % HERO.length;
    renderHero();
    if (focusSel) { const el = $('sc-hero-nav').querySelector(focusSel); if (el) el.focus(); }
    const h = HERO[heroAt];
    if (h) $('sc-live').textContent = `Featured ${heroAt + 1} of ${HERO.length}: ${h.i.name}`;
}
function keepGoing() {
    return ITEMS.map((i) => ({ i, p: progressOf(i) })).filter((x) => x.p && x.p.state === 'go').sort((a, b) => (b.p.at || 0) - (a.p.at || 0)).map((x) => x.i);
}
// YOUR CLASS IS LIVE (AA-188, TL1): above everything on a student's Home while their teacher is
// teaching a lesson live. Drawn only when it changes, so it is read out once. A teacher's own live class
// (AA-217) links to her private view instead; window.agTeacher.live is empty while that switch is off.
function renderLive() {
    const host = $('sc-live-now');
    if (!host) return;
    const put = (out) => { if (host.dataset.now !== out) { host.dataset.now = out; host.innerHTML = out; } };
    const d = D();
    if (isT()) {
        const mine = !previewing() && window.agTeacher ? window.agTeacher.live || [] : [];
        put(mine.map((l) => `<div class="sc-livecard"><div><p class="k">You're live${l.className ? ` · ${esc(l.className)}` : ''}</p><h2>${esc(l.name)}</h2></div><a class="sc-btn go" href="#live" data-sc-view="live">See who has answered</a></div>`).slice(0, 1).join(''));
        return;
    }
    const list = d.live || [];
    const teacher = (code) => ((d.classes || []).find((c) => c.code === code) || {}).teacher || '';
    const out = list.map((l) => `<div class="sc-livecard"><div><p class="k">Your class is live${teacher(l.code) ? ` · ${esc(teacher(l.code))}` : ''}</p><h2>${esc(l.name)}</h2></div><a class="sc-btn go" href="${esc(l.url)}" data-name="${esc(l.name)}">Join now<span class="sr">: ${esc(l.name)}, live with your class</span></a></div>`).join('');
    put(out);
}
function renderHome() {
    if (TCH && isT()) {
        $('sc-class-new').textContent = '';
        renderLive();
        if (previewing()) renderHero(); else TCH.renderHero();
        $('sc-home-rows').innerHTML = TCH.homeRows();
        return;
    }
    renderHero();
    const d = D();
    renderLive();
    const classes = d.classes && d.classes.length ? d.classes : (d.classInfo ? [d.classInfo] : []);
    // LA1 (AA-113): set only when it changes, so a re-render never reads it out again.
    const line = (classes.length && d.classNew) || '';
    if ($('sc-class-new').textContent !== line) $('sc-class-new').textContent = line;
    // AA-206 (IC1): the My skills bar sits right under the hero (it replaced AA-141's "My badges" link).
    skillBar();
    loadFocusCat(classes);
    let out = '';
    // SEVERAL CLASSES (AA-151, MC1): one "From <teacher>" row per class, each under its own teacher,
    // never mixed, with that teacher's focus skills in its heading. One class or none: "Up next".
    if (classes.length > 1) {
        const given = classes.some(asked);
        if (!given) out += peopleRow();
        classes.forEach((ci, k) => { out += teacherRow(ci, k); });
        if (given) out += peopleRow();
        out += row('Keep going', keepGoing());
        out += row('New on Allgood Academy', freshItems());
    } else {
        // AA-300: her teacher's work comes before the people; with none, the people come first.
        const given = asked(classes[0]);
        out += given ? upNext(classes[0]) + peopleRow() : peopleRow() + upNext(classes[0]);
    }
    out += schoolhouseRow({ all: 'labs', where: 'home' });
    for (const p of d.packs) {
        const items = packItems(p.id);
        if (!items.length) continue;
        const labs = items.filter((i) => i.type === 'lab');
        const done = labs.filter((i) => d.isDone(i.src)).length;
        out += row(p.name, items, { note: `Lab Pack · ${done} of ${labs.length} Labs done`, all: 'labs' });
    }
    out += skillLabsRow({ all: 'labs' });
    out += yourMoveRow();
    out += row('Quick games', of('game'), { note: '10 minutes or less', all: 'games' });
    out += row('Simulations', of('sim'), { all: 'sims', wide: true });
    out += row('Estampas', of('estampa'), { all: 'espanol', wide: true, lang: 'es' });
    out += row('Historias en español', levelsFirst(of('story')), { all: 'espanol', wide: true });
    out += row('Videos', videoList(), { note: 'A few minutes each', all: 'videos', wide: true });
    $('sc-home-rows').innerHTML = out;
}
// THE MY SKILLS BAR (AA-206, IC1): /dashboard/my-skills.js, loaded the first time a student's Home
// draws and never for a teacher. Until it has something to say, #sc-skillbar keeps its height.
let SB = null;
let sbLoading = null;
function homeOnScreen() { return VIEW === 'home' && !isT() && !html.classList.contains('ag-welcome') && document.visibilityState !== 'hidden'; }
function skillBar() {
    if (isT() || VIEW !== 'home') return;
    if (!SB) {
        if (!sbLoading) sbLoading = import('/dashboard/my-skills.js').then((m) => { SB = m; skillBar(); }).catch((e) => { sbLoading = null; console.warn('[Showcase] My skills bar', e && e.message); });
        return;
    }
    SB.render($('sc-skillbar'), {
        d: D,
        announce: (t) => { $('sc-live').textContent = t; },
        label: (id) => { const i = BY.get(id); return i ? { kind: kindOf(i), minutes: i.minutes || '' } : {}; },
        onScreen: homeOnScreen,
    });
}

// ---------------------------------------------------------------- Up next (AA-206, IC1) -----
// One row where there were three ("<Teacher> wants you to work on", "From <teacher>", "Keep going"),
// and the "New on Allgood Academy" row with them. Each lesson once, with one small reason over its
// name: unfinished work from their teacher first (soonest due date first), then what they started,
// then something new (at most UP_NEW), then the teacher's work they already finished. The class's
// focus skills (AA-134, classrooms/{code}.focus) are pills in the row's heading, in student
// wording; nothing is required or locked.
const UP_NEW = 4;
const teacherOf = (ci) => ci.teacher || 'Your teacher';
// A class's assignments as cards: [{ i, due }], in the teacher's order, each lesson once.
function classItems(ci) {
    const out = [];
    for (const it of (ci && ci.items) || []) {
        const i = (it.level && BY.get(`${it.id}:${it.level}`)) || BY.get(it.id) || ITEMS.find((x) => x.url === it.url);   // `level`: one level of Your Move (AA-262)
        if (i && !out.some((x) => x.i === i)) out.push({ i, due: it.due || '', extra: !!it.extra });
    }
    return out;
}
const isFinished = (i) => { const p = progressOf(i); return !!p && p.state === 'done'; };
// Anything added in the last 14 days, then the newest simulation, game and story not opened yet.
function freshItems() {
    const d = D();
    const unopened = (list) => [...list].reverse().find((i) => !d.status.has(i.id) && !(i.type === 'sim' && LAUNCHED.has(i.name)));
    // A game with a tile per level (AA-262) is one new thing: its first level.
    // A core subject (AA-237) has its own row right under this one, so it isn't listed twice.
    return [...ITEMS.filter((i) => isNew(i) && i.type !== 'core' && !(i.n > 1)).sort((a, b) => b.added.localeCompare(a.added)), unopened(of('sim')), unopened(of('game')), unopened(of('story'))]
        .filter((x, k, a) => x && a.indexOf(x) === k);
}
let FOCUS_CAT = null;
let focusCatLoading = null;
const hasFocus = (ci) => !!(ci && ci.focus && ((ci.focus.skills || []).length || (ci.focus.packs || []).length));
function loadFocusCat(classes) {
    if (FOCUS_CAT || focusCatLoading || !classes.some(hasFocus)) return;
    focusCatLoading = fetch('/data/skills.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => ({ skills: {} })).then((j) => { FOCUS_CAT = j; render(); });
}
const focusCtx = () => ({ catalog: FOCUS_CAT, registry: D().registry || [], packs: D().packs || [] });
// "Ms. Adeyemi wants you to work on: Spot a scam", for a row's heading. '' with no focus.
function focusLead(ci, k = 0) {
    if (!hasFocus(ci) || !FOCUS_CAT) return '';
    const pills = focusPills(ci.focus, { ...focusCtx(), student: true });
    if (!pills.length) return '';
    const id = k ? `fx-stu-h-${k + 1}` : 'fx-stu-h';
    return `<div class="fx-stu" data-class="${esc(ci.code || '')}"><p id="${id}">${esc(teacherOf(ci))} wants you to work on:</p><ul class="fx-stu-p" role="list" aria-labelledby="${id}">${pills.map((p) => `<li class="fx-pill">${esc(p.name)}</li>`).join('')}</ul></div>`;
}
// The Labs that teach a class's focus, best first (focus-core.js suggest()).
const focusLabs = (ci) => (hasFocus(ci) && FOCUS_CAT ? focusSuggest(ci.focus, focusCtx()).filter((x) => !x.popular).map((x) => BY.get(x.id)).filter(Boolean) : []);
function upNext(ci) {
    const items = [];
    const opts = {};
    const add = (i, why) => { if (i && !items.includes(i)) { items.push(i); opts[i.id] = { why }; } };
    const mine = classItems(ci);
    const from = ci ? (ci.teacher ? `From ${ci.teacher}` : 'From your teacher') : '';
    const why = (x) => [from, x.extra ? 'Just for you' : '', x.due && !isFinished(x.i) ? dueLabel(x.due) : ''].filter(Boolean).join(' \u00B7 ');
    mine.filter((x) => !isFinished(x.i)).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).forEach((x) => add(x.i, why(x)));
    const done = mine.filter((x) => isFinished(x.i));
    keepGoing().forEach((i) => add(i, 'Keep going'));
    const fresh = [...focusLabs(ci).filter((i) => !progressOf(i)), ...freshItems()].filter((i, k, a) => a.indexOf(i) === k && !items.includes(i) && !done.some((x) => x.i === i));
    fresh.slice(0, UP_NEW).forEach((i) => add(i, 'Something new'));
    done.forEach((x) => add(x.i, why(x)));
    return row('Up next', items, { note: ci ? `Your class: ${ci.name}` : '', opts, hid: 'sc-upnext-h', lead: focusLead(ci) });
}
// Her teacher asked for something: work, or the skills to work on. Then that row is the first on Home (AA-300).
const asked = (ci) => classItems(ci).length > 0 || hasFocus(ci);
// Several classes: one row per teacher. "From Ms. Rivera \u00B7 Math" when the class has a name.
function teacherRow(ci, k) {
    const who = ci.teacher ? `From ${ci.teacher}` : 'From your teacher';
    const mine = classItems(ci);
    const opts = {};
    // A due date (AA-58) says when; otherwise who it is for.
    mine.forEach((x) => { opts[x.i.id] = { assigned: x.due ? dueLabel(x.due) : (x.extra ? 'Just for you' : 'Assigned') }; });
    const lead = focusLead(ci, k);
    // A class with a focus and nothing assigned yet: the Labs that teach it, so the row is not empty.
    const items = mine.length ? mine.map((x) => x.i) : (lead ? focusLabs(ci).filter((x, n, a) => a.indexOf(x) === n).slice(0, UP_NEW) : []);
    return row(ci.label ? `${who} \u00B7 ${ci.label}` : who, items, { note: `Your class: ${ci.name}`, opts, lead });
}
// Skills Labs (AA-166): right after the Lab Packs, on Home (both faces) and the Labs tab.
const skillLabsRow = (o = {}) => row('Skills Labs', of('skill-lab'), { note: 'Getting things done and making decisions', ...o });
// Your Move (AA-262): its own row right after Skills Labs, five tiles, one per level. Home only: it has no tab.
const yourMoveRow = () => row('Your Move', of('your-move'), { note: 'A decision-making game' });
function packItems(id) {
    const items = ITEMS.filter((i) => i.pack === id && (i.type === 'lab' || i.type === 'challenge'));
    return items.sort((a, b) => (a.type === 'challenge') - (b.type === 'challenge'));
}

// ---------------------------------------------------------------- tabs ---------------------
function dropPlain() { const p = $('hub-plain'); if (p && $('sc-labs-rows').children.length) p.remove(); }
function renderLabs() {
    const d = D();
    $('sc-labs-rows').innerHTML = schoolhouseRow() + d.packs.map((p) => {
        const items = packItems(p.id);
        if (!items.length) return '';
        const labs = items.filter((i) => i.type === 'lab');
        const done = labs.filter((i) => d.isDone(i.src)).length;
        const ch = items.filter((i) => i.type === 'challenge').length;
        const art = PACK_ART[p.id] || PACK_FALLBACK;
        const h = `sc-pack-${p.id}`;
        return `<div class="sc-pack">
            <div class="sc-pack-h"><span class="sw" style="background:${art.c}" aria-hidden="true"><svg viewBox="0 0 64 64" focusable="false">${ICONS[art.icon]}</svg></span>
                <div><h2 id="${h}">${esc(p.name)}</h2><span class="pr">${p.start ? `${esc(p.start)} · ` : ''}${labs.length} Labs${ch ? ' + a Challenge' : ''} · ${done} of ${labs.length} Labs done</span>
                <span class="tag">${esc(p.tagline || '')} <a href="${esc(p.hub)}">About this pack<span class="sr">: ${esc(p.name)}</span></a></span></div>
                <span class="mini" aria-hidden="true"><i style="width:${labs.length ? Math.round((done / labs.length) * 100) : 0}%"></i></span></div>
            ${row(p.name, items, { hid: h }).replace(/<div class="sc-shelf-h">[\s\S]*?<\/div>/, '')}
        </div>`;
    }).join('');
    $('sc-labs-rows').insertAdjacentHTML('beforeend', skillLabsRow());
    // Challenges that belong to no pack, if one is ever added.
    const loose = of('challenge').filter((i) => !d.packs.some((p) => p.id === i.pack));
    if (loose.length) $('sc-labs-rows').insertAdjacentHTML('beforeend', row('More Challenges', loose));
}
let SIM_F = '';
let ES_F = '';
function renderSims() {
    const subjects = [...new Set(of('sim').map((i) => i.subject).filter(Boolean))];
    $('sc-sim-chips').innerHTML = ['', ...subjects].map((s) => `<button class="sc-chip" type="button" data-simf="${esc(s)}" aria-pressed="${s === SIM_F}">${esc(s || 'All')}</button>`).join('');
    $('sc-sims-grid').innerHTML = grid(of('sim').filter((i) => !SIM_F || i.subject === SIM_F), true);
}
// The Español tab (AA-118): Cursos (AA-268), Juegos, Estampas, Historias, in that order, each under a
// Spanish heading with a short English note; the level chips filter all four. A course is not a historia. row() draws nothing for an
// empty list, so a level with no games or no Estampas just shows fewer rows.
const ES_LEVELS = ['Novato', 'Intermedio', 'Avanzado'];
const levelOf = (i) => (i.type === 'game' ? (i.src && i.src.level) || '' : i.level);
function renderEs() {
    const games = practiceGames();
    const all = [...games, ...of('estampa'), ...of('story')];
    const levels = [...new Set(all.map(levelOf).filter(Boolean))].sort((a, b) => (ES_LEVELS.indexOf(a) + 1 || 9) - (ES_LEVELS.indexOf(b) + 1 || 9));
    if (ES_F && !levels.includes(ES_F)) ES_F = '';
    $('sc-es-chips').innerHTML = ['', ...levels].map((s) => `<button class="sc-chip" type="button" data-esf="${esc(s)}" aria-pressed="${s === ES_F}" lang="es">${esc(s || 'Todas')}</button>`).join('');
    const pick = (list) => list.filter((i) => !ES_F || levelOf(i) === ES_F);
    const cursos = pick(of('story').filter(isCourse));
    const levelsOf = [...new Set(cursos.map((i) => i.course.level))].sort((a, b) => a - b).map((l) => courseTile(l, cursos.filter((i) => i.course.level === l).sort((a, b) => a.course.unit - b.course.unit)));
    $('sc-es-cursos').innerHTML = cursos.length ? `<section class="sc-shelf" aria-labelledby="sc-es-cursos-h"><div class="sc-shelf-h"><h2 id="sc-es-cursos-h" lang="es">${levelsOf.length > 1 ? 'Cursos' : 'Curso'}</h2><span class="note">Start from zero, one week at a time</span></div><div class="sc-cursos">${levelsOf.join('')}</div></section>` : '';
    placeRails();
    $('sc-es-games').innerHTML = row('Juegos', pick(games), { note: 'Quick practice, 5 to 10 minutes', lang: 'es', hid: 'sc-es-games-h' });
    $('sc-es-estampas').innerHTML = row('Estampas', pick(of('estampa')), { note: 'One scene, three levels. Keep going until all three are done.', lang: 'es', wide: true, hid: 'sc-es-estampas-h' });
    const st = pick(of('story').filter((i) => !isCourse(i)));
    $('sc-es-grid').innerHTML = st.length ? `<section class="sc-shelf" aria-labelledby="sc-es-historias-h"><div class="sc-shelf-h"><h2 id="sc-es-historias-h" lang="es">Historias</h2><span class="note">Stories from real trips, where your Spanish decides what happens</span></div>${grid(st)}</section>` : '';
}
// THE VIDEOS TAB (AA-129): one row per series (registry `series.id`), its episodes in order.
// A new series is a new row with no new code.
function videoList() {
    return of('video').slice().sort((a, b) => ((a.series && a.series.name) || '').localeCompare((b.series && b.series.name) || '') || ((a.series && a.series.episode) || 0) - ((b.series && b.series.episode) || 0));
}
function seriesOf(i) {
    return videoList().filter((x) => x.series && i.series && x.series.id === i.series.id);
}
function renderVideos() {
    const groups = [];
    for (const i of videoList()) {
        const k = (i.series && i.series.id) || i.id;
        let g = groups.find((x) => x.k === k);
        if (!g) groups.push(g = { k, name: (i.series && i.series.name) || i.name, items: [] });
        g.items.push(i);
    }
    $('sc-videos-rows').innerHTML = groups.map((g) => row(g.name, g.items, { note: `${g.items.length} ${g.items.length === 1 ? 'episode' : 'episodes'}`, wide: true, hid: `sc-vid-${g.k}-h` })).join('')
        || '<p class="sc-empty">No videos yet.</p>';
}
// Games that practise an Español story (registry `practiceFor`, a story id that exists).
const practiceGames = () => of('game').filter((i) => i.practiceFor && BY.has(i.practiceFor) && BY.get(i.practiceFor).type === 'story');

// ---------------------------------------------------------------- the product page ---------
let detailOpener = null;
function openDetail(id, opener, keepFocus = false) {
    const i = BY.get(id);
    if (!i) return;
    const dlg = $('sc-detail');
    if (!dlg.open) detailOpener = opener || document.activeElement;
    if (i.type === 'estampa') { openWithSkills(i, dlg, keepFocus, drawEstampa); return; }
    if (isCourse(i)) { openWithSkills(i, dlg, keepFocus, drawCourse); return; }
    const p = progressOf(i);
    const es = i.type === 'story';
    const inPack = (i.type === 'lab' || i.type === 'challenge') && i.pack && packName(i.pack);
    const vid = i.type === 'video';
    const ym = i.type === 'your-move';
    const more = inPack ? packItems(i.pack).filter((x) => x.id !== id) : vid ? seriesOf(i).filter((x) => x.id !== id) : of(i.type).filter((x) => x.id !== id && !isCourse(x));
    const moreTitle = inPack ? `More in ${packName(i.pack)}` : es ? 'Más historias' : vid && i.series ? `More from ${i.series.name}` : ym ? (i.level ? 'More levels' : 'The five levels') : i.type === 'core' ? "More in Jodi's Schoolhouse" : `More ${kindOf(i).toLowerCase()}s`;
    const facts = [['Type', kindOf(i)], ['Time', i.type === 'video' ? i.minutes : estimate(i.minutes)]];
    if (inPack) facts.push(['Lab Pack', packName(i.pack)]);
    const simLike = i.type === 'sim' || i.type === 'skill-lab' || i.type === 'core' || ym;
    if (ym && i.level) facts.push(['Game', `${i.gameName}, Level ${i.n} of 5`]);
    if (simLike) facts.push(['Subject', i.subject], ...(i.topic ? [['Topic', i.topic]] : []), ['Grades', i.grades], ['Standard', i.standard]);
    if (es) facts.push(['Place', i.place], ['Level', i.level], ['Focus', i.focus]);
    if (vid && i.series) facts.push(['Series', i.series.name], ['Episode', String(i.series.episode)], ['Captions', 'On, and a transcript']);
    if (i.type === 'challenge' && i.src.badgeThreshold) facts.push(['Badge', `Score ${i.src.badgeThreshold}+ of ${i.maxScore}`]);
    if (!isT()) facts.push(['Your progress', p ? p.line : 'Not started']);
    // AA-159: a lesson with badge skills: the medal picture, "You'll practice" and "Badges earned".
    const stMedal = ST.ready() && ST.hasMedal(i);
    const stFocus = isT() && TCH ? TCH.focusIds() : [];
    if (stMedal && !isT()) { const f = ST.earnedFact(i); if (f) facts.push(f); }
    // The teacher tile (registry `teacher`, AID1): teacher view only. Students get the student
    // blurb and never a grade level.
    const tt = isT() && i.src && i.src.teacher;
    // AA-159: a teacher sees the skills' standards as a count with the frameworks named. The lesson's
    // own curated codes (registry `teacher.standards`, AID1) stay, under "Lesson standards".
    const stStd = stMedal && isT() ? ST.standardsFact(i) : null;
    if (stStd) facts.push(stStd);
    if (tt && tt.standards && tt.standards.length) facts.push([stStd ? 'Lesson standards' : 'Standards', standardsLine(i)]);
    const learn = simLike ? i.learn || [] : (i.topic ? [i.topic] : []);
    const learnH = simLike ? "You'll figure out" : 'The topic';
    const linksOpen = keepFocus && !!dlg.querySelector('.sc-levels[open]');   // a redraw underneath her keeps the level links open (AA-220)
    const lessonsOpen = linksOpen && dlg.querySelector('.sc-lvmore[aria-expanded="true"]'), openLevel = lessonsOpen ? lessonsOpen.id : '';   // and the level whose lessons she is reading (AA-281)
    dlg.innerHTML = `<button class="sc-round sc-d-close" type="button" data-close aria-label="Close">${UI.close}</button>
        <div class="sc-d-head">
            <div class="sc-d-txt">
                <p class="sc-eyebrow"><i aria-hidden="true"></i>${kindOf(i)}${inPack ? ` · ${esc(packName(i.pack))}` : ''}${vid && i.series ? ` · ${esc(i.series.name)}` : ''}</p>
                <h2 id="sc-d-title"${es || i.practiceFor ? ' lang="es"' : ''}>${esc(i.name)}</h2>
                ${tt ? teacherTile(i, tt) : `<p>${esc(i.blurb)}</p>`}
                ${practiceLine(i)}
                <div class="sc-btns">${TCH && isT() ? TCH.detailButtons(i) : startLink(i, ctaFor(i))}</div>
                ${topicLinks(i)}
                ${TCH && isT() ? TCH.detailAfter(i) : ''}
                ${i.type === 'lab' ? `<p class="sc-jodi"><img alt="" src="${JODI}" width="36" height="36"><span>${i.src && i.src.audio ? 'Jodi teaches this one. Listen or read: your choice.' : 'Jodi teaches this one.'}</span></p>` : ''}
            </div>
            <div class="sc-art" aria-hidden="true">${stMedal ? ST.artHTML(i, { teacher: isT(), focus: stFocus, scale: 1.35 }) : artHTML(i)}</div>
        </div>
        <div class="sc-d-info">
            <div>${learn.length ? `<div class="sc-learn"><h3>${learnH}</h3><ul>${learn.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}${simLike && i.note ? `<p class="sc-simnote">${esc(i.note)}</p>` : ''}</div>
            <dl class="sc-facts">${facts.filter(([, v]) => v).map(([a, b]) => `<dt>${esc(a)}</dt><dd${es && (a === 'Level' || a === 'Focus') ? ' lang="es"' : ''}>${esc(b)}</dd>`).join('')}</dl>
        </div>
        ${stMedal ? `<div class="sc-d-skills">${isT() ? (TCH ? TCH.skillSection(i) : '') : ST.studentSection(i)}</div>` : ''}
        <div class="sc-d-more">${row(moreTitle, more, { lang: es ? 'es' : '' })}</div>`;
    if (linksOpen && dlg.querySelector('.sc-levels')) dlg.querySelector('.sc-levels').open = true;
    if (openLevel && TCH) TCH.showLessons($(openLevel));
    dlg.dataset.id = id;
    if (!dlg.open) dlg.showModal();
    if (!keepFocus) dlg.scrollTop = 0;
    if (!keepFocus) { const go = dlg.querySelector('.sc-btn.go'); if (go) go.focus(); }
    wireRows(dlg);
}

// THE ESTAMPA'S PAGE (AA-118). A student's: Continuar · Nivel n (the first unfinished nivel), a
// replay of the last finished one, and the three niveles side by side, each with "You'll practice"
// in plain words (skills-es.json studentName), each one playable (a finished one replays). A
// teacher's: the objective, the level and grades line, Assign all 3 levels / Presentar / Try it,
// and the skills table (skill · levels · Can-Do). Class data waits for ES2.
let SKILLS = null;   // /data/skills-es.json's skills, once loaded
let skillsLoading = null;
function loadSkills() {
    if (!skillsLoading) skillsLoading = fetch('/data/skills-es.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => j.skills || {}).catch(() => ({})).then((sk) => { SKILLS = sk; return sk; });
    return skillsLoading;
}
function openWithSkills(i, dlg, keepFocus, drawIt) {
    const draw = (sk) => {
        drawIt(i, dlg, sk);
        dlg.dataset.id = i.id;
        if (!dlg.open) dlg.showModal();
        if (!keepFocus) { dlg.scrollTop = 0; const go = dlg.querySelector('.sc-btn.go'); if (go) go.focus(); }
    };
    // Synchronous once the skills are in, so a redraw (the class changed) keeps focus in place.
    if (SKILLS) draw(SKILLS); else loadSkills().then(draw);
}
// THE COURSE'S PAGE (AA-268): what it practices (each skill's own Can-Do line), its weeks, and for a teacher its standards.
// CHECKED AND PRACTICED STAY APART: `teacher.checked` is what the checkpoint scores, `teacher.practiced` is said here and on
// /for-teachers/standards/ and goes nowhere else (no skill, report or evidence). Standards by name only, never ACTFL's own
// Can-Do statements, whose terms bar commercial use.
function drawCourse(i, dlg, sk) {
    const t = isT();
    const tt = (t && i.teacher) || null;
    const p = t ? null : progressOf(i);
    const { name, unit } = courseName(i);
    const items = Object.values(i.row.items || {});
    const skills = [...new Set(items.flatMap((x) => x.skills || []))].map((id) => (sk[id] || {}).canDo).filter(Boolean);
    const weeks = i.course.weekNames;
    const std = (x, tag, cls) => `<li><span class="tag${cls}">${tag}</span><b>${esc(x.code.replace(/^ACTFL /, ''))}</b><span>${esc(x.how)}</span></li>`;
    const books = tt && tt.workbooks ? tt.workbooks.map((u, k) => `<a href="${esc(u)}" target="_blank" rel="noopener">Week ${k + 1}<span class="sr"> workbook (PDF, opens in a new tab)</span></a>`).join(' ') : '';
    const say = tt && tt.phrases ? `<button class="sc-btn ghost" type="button" data-phrases="${esc(tt.phrases)}">Say it in Spanish</button>` : '';
    const inside = [...(books ? [['Print', `A workbook for each week<span class="wb">${books}</span>`]] : []), ['Videos', 'One a week, about 2 minutes'], ['Practice', 'Four short days a week']];
    dlg.innerHTML = `<button class="sc-round sc-d-close" type="button" data-close aria-label="Close">${UI.close}</button>
        <div class="sc-d-head sc-c-head">
            <div class="sc-d-txt">
                <p class="sc-eyebrow" lang="es"><i aria-hidden="true"></i>Curso</p>
                <h2 id="sc-d-title">${name}</h2>
                <p class="u" lang="es">${esc(unit)}</p>
                <p>${esc(tt ? tt.objective : i.blurb)}</p>
                <p class="sc-tmeta">${esc([tt ? `Grades ${tt.grades}` : '', estimate(i.minutes)].filter(Boolean).join(' · '))}</p>
                ${t ? '' : `<p class="sc-eprog">${p && p.state === 'go' && p.pct != null ? `<span class="sc-bar" aria-hidden="true"><i style="width:${Math.max(4, p.pct)}%"></i></span>` : ''}<span>${esc(p ? p.line : 'Not started')}</span></p>`}
                <div class="sc-btns">${TCH && t ? TCH.detailButtons(i) : startLink(i, ctaFor(i))}${say}</div>
                ${TCH && t ? TCH.detailAfter(i) : ''}
            </div>
            <div class="sc-art" aria-hidden="true">${courseArt(i)}</div>
        </div>
        <div class="sc-c-info">
            <div>
                ${skills.length ? `<h3>${t ? 'What students practice' : "You'll practice"}</h3><ul class="sc-c-sk" role="list">${skills.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
                <h3>The ${countWord(weeks.length)} weeks</h3>
                <dl class="sc-c-dl">${weeks.map((w, k) => `<dt lang="es">Semana ${k + 1}</dt><dd><span lang="es">${esc(w)}</span>${k === weeks.length - 1 ? `, and a ${countWord(items.length)}-question check` : ''}</dd>`).join('')}</dl>
            </div>
            <div>
                ${tt ? `<h3>Standards</h3><ul class="sc-c-std" role="list">${tt.checked.map((x) => std(x, `Checked in Week ${weeks.length}`, '')).join('')}${tt.practiced.map((x) => std(x, 'Practiced, not scored', ' pr')).join('')}</ul><p class="src">${esc(tt.source)}</p>` : ''}
                <h3>Also inside</h3>
                <dl class="sc-c-dl">${inside.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
            </div>
        </div>
        <div class="sc-d-more">${row('Más cursos', levelsFirst(of('story').filter((x) => isCourse(x) && x.course.level !== i.course.level)), { lang: 'es' })}</div>`;
    // "Say it in Spanish" (AA-268): the unit's phrase page, for teachers. Its file is fetched on the first press.
    const sayBtn = dlg.querySelector('[data-phrases]');
    if (sayBtn) sayBtn.onclick = () => {
        if (window.MAESTRA) { window.MAESTRA.open(); return; }
        const s = document.createElement('script');
        s.src = sayBtn.dataset.phrases; s.onload = () => window.MAESTRA.open(); s.onerror = () => s.remove();
        document.head.append(s);
    };
    wireRows(dlg);
}
function drawEstampa(i, dlg, sk) {
    const t = isT();
    const nameOfSkill = (id, k) => (sk[id] && sk[id][k]) || '';
    const close = `<button class="sc-round sc-d-close" type="button" data-close aria-label="Close">${UI.close}</button>`;
    const facts = [['Type', `Estampa (${nOf(i)} levels)`], ['Time', estimate(i.perLevel)], ['Level', i.level]];
    const factsHTML = `<dl class="sc-facts sc-efacts">${facts.filter(([, v]) => v).map(([a, b]) => `<dt>${esc(a)}</dt><dd${a === 'Level' ? ' lang="es"' : ''}>${esc(b)}</dd>`).join('')}</dl>`;
    if (t) {
        // Every skill the niveles' items name, in order of first use, with the niveles that check it.
        const rows = [];
        for (const nv of i.niveles) for (const id of nv.skills) {
            let r = rows.find((x) => x.id === id);
            if (!r) rows.push(r = { id, levels: [] });
            if (!r.levels.includes(nv.n)) r.levels.push(nv.n);
        }
        const tt = i.teacher || {};
        const first = i.niveles[0];
        dlg.innerHTML = `${close}
        <div class="sc-d-head">
            <div class="sc-d-txt">
                <p class="sc-eyebrow"><i aria-hidden="true"></i>${KIND.estampa} · ${esc(i.place)} · Teacher view</p>
                <h2 id="sc-d-title" lang="es">${esc(i.name)}</h2>
                ${tt.objective ? `<p class="sc-tobj"><b>Objective:</b> ${esc(tt.objective)}</p>` : `<p>${esc(i.blurb)}</p>`}
                ${tt.line ? `<p class="sc-tmeta">${esc(tt.line)}</p>` : ''}
                <div class="sc-btns">${TCH ? TCH.detailButtons(i) : ''}</div>
                <p class="sc-tnote">Students see it once on their dashboard and move through the levels in order. One assignment, not three.</p>
                ${TCH ? TCH.detailAfter(i) : ''}
            </div>
            <div class="sc-art" aria-hidden="true">${first && first.thumb ? thumbImg(first.thumb) : artHTML(i)}</div>
        </div>
        <section class="sc-eskills" aria-labelledby="sc-esk-h"><h3 id="sc-esk-h">Skills it checks</h3>
            <div class="sc-tablewrap"><table class="sc-table"><thead><tr><th scope="col">Skill</th><th scope="col">Levels</th><th scope="col">Can-do for students</th></tr></thead>
            <tbody>${rows.map((r) => `<tr><th scope="row">${esc(nameOfSkill(r.id, 'name') || r.id)}</th><td>${r.levels.join(' · ')}</td><td>${esc(nameOfSkill(r.id, 'canDo'))}</td></tr>`).join('')}</tbody></table></div>
        </section>`;
        wireRows(dlg);
        return;
    }
    const cur = allDone(i) ? i.niveles[0] : i.niveles[i.cur];
    const replay = !allDone(i) && i.lastDone >= 0 ? i.niveles[i.lastDone] : null;
    const btns = `${startLink(i, estCta(i))}${replay ? `<a class="sc-btn ghost" href="${esc(replay.url)}" data-name="${esc(replay.name)}">Replay Level ${replay.n}<span class="sr">: <span lang="es">Nivel ${replay.n} · ${esc(replay.nivelName)}</span></span></a>` : ''}`;
    const cards = i.niveles.map((nv, k) => {
        const s = nivState(i, k);
        const tag = { done: '✓ Done', next: 'Up next', later: 'Later' }[s];
        const skills = nv.skills.map((id) => nameOfSkill(id, 'studentName')).filter(Boolean);
        const verb = s === 'done' ? 'play it again' : s === 'next' ? 'up next' : 'later';
        return `<li class="sc-nv ${s}">
            <span class="sc-art" aria-hidden="true">${nv.thumb ? thumbImg(nv.thumb) : ''}</span>
            <div class="sc-nv-h"><h4><a href="${esc(nv.url)}" data-name="${esc(nv.name)}" lang="es">Nivel ${nv.n} · ${esc(nv.nivelName)}</a></h4><span class="sc-nv-tag ${s}" aria-hidden="true">${tag}</span><span class="sr">, ${verb}</span></div>
            <p class="sc-nv-p">You'll practice</p>
            <ul class="sc-nv-sk">${skills.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </li>`;
    }).join('');
    dlg.innerHTML = `${close}
    <div class="sc-d-head">
        <div class="sc-d-txt">
            <p class="sc-eyebrow"><i aria-hidden="true"></i>${KIND.estampa} · ${esc(i.place)}</p>
            <h2 id="sc-d-title" lang="es">${esc(i.name)}</h2>
            <p>${esc(i.blurb)}</p>
            <div class="sc-eprog">${estBar(i, 'sc-esbar big')}<span>${esc(estLine(i))}</span></div>
            <div class="sc-btns">${btns}</div>
            ${factsHTML}
        </div>
        <div class="sc-art" aria-hidden="true">${cur.thumb ? thumbImg(cur.thumb) : artHTML(i)}<span class="sc-badge${allDone(i) ? ' done' : ' lvl'}">${esc(estBadge(i))}</span></div>
    </div>
    <section class="sc-eniv" aria-labelledby="sc-eniv-h"><h3 id="sc-eniv-h">The ${nOf(i) === 3 ? 'three' : nOf(i)} levels</h3><p class="note">Play them in order. What each one checks:</p>
        <ol class="sc-nvs">${cards}</ol></section>`;
}

// The teacher tile: objective, "Grades 6–8 · 15 min · 6 Cases", and the note when there is one.
function teacherTile(i, t) {
    const size = `${t.cases} ${i.type === 'challenge' ? 'moments' : i.type === 'video' ? (t.cases === 1 ? 'stop' : 'stops') : (t.cases === 1 ? 'Case' : 'Cases')}`;
    const meta = [`Grades ${t.grades}`, i.minutes, size].filter(Boolean).join(' · ');
    return `<p class="sc-tobj">${esc(t.objective)}</p><p class="sc-tmeta">${esc(meta)}</p>${t.note ? `<p class="sc-tcnote">${esc(t.note)}</p>` : ''}`;
}
// "ISTE 1.3.b · CCSS W.6.8, W.7.8, W.8.8": the teacher block's codes, grouped by framework.
function standardsLine(i) {
    const fw = new Map(((i.src && i.src.skillTags) || []).map((x) => [x.code || x.tag, x.framework]));
    const groups = new Map();
    for (const c of i.src.teacher.standards) {
        const f = (fw.get(c) || '').toUpperCase();
        if (!groups.has(f)) groups.set(f, []);
        groups.get(f).push(c);
    }
    return [...groups].map(([f, cs]) => `${f ? `${f} ` : ''}${cs.join(', ')}`).join(' · ');
}

// A Práctica game's product page names its story and opens that story's page (TH1).
function practiceLine(i) {
    const st = i.practiceFor && BY.get(i.practiceFor);
    if (!st || st.type !== 'story') return '';
    return `<p class="sc-practice" lang="es">Una práctica de <a href="${esc(st.url)}" data-open="${esc(st.id)}"><i>${esc(st.name)}</i></a></p>`;
}

// ---------------------------------------------------------------- account menu -------------
function acctHTML() {
    const d = D();
    const motion0 = window.AG_MOTION ? (window.AG_MOTION.get() || (window.AG_MOTION.device ? 'less' : 'full')) : 'full';
    const seg0 = (key, label, vals, cur) => `<div class="sc-aset"><span id="sc-l-${key}">${label}</span><div class="sc-seg" role="group" aria-labelledby="sc-l-${key}">${vals.map(([v, t]) => `<button type="button" data-set="${key}" data-val="${v}" aria-pressed="${v === cur}">${t}</button>`).join('')}</div></div>`;
    if (TCH && isT()) return TCH.acctHTML(seg0, motion0);
    const name = d.name || 'Welcome';
    const ci = d.classInfo;
    const n = (d.classes || []).length;
    const cls = n > 1 ? `In ${n} classes` : ci ? ci.name : (d.profile.classroomCode && !d.classGone ? 'In a class' : 'Not in a class yet');
    const saved = d.saveState;
    const voice = readLS(VOICE_KEY) === 'read' ? 'read' : 'listen';
    const motion = window.AG_MOTION ? (window.AG_MOTION.get() || (window.AG_MOTION.device ? 'less' : 'full')) : 'full';
    const seg = (key, label, vals, cur, lang) => `<div class="sc-aset"><span id="sc-l-${key}">${label}</span><div class="sc-seg" role="group" aria-labelledby="sc-l-${key}">${vals.map(([v, t]) => `<button type="button" data-set="${key}" data-val="${v}" aria-pressed="${v === cur}">${t}</button>`).join('')}</div></div>`;
    return `<div class="sc-acct-h"><span class="sc-av big" aria-hidden="true">${initial()}</span><div><b id="sc-acct-name">${esc(name)}</b><small>${esc(cls)}</small></div></div>
        <button class="sc-ai" type="button" data-acct="profile">${UI.user}My profile</button>
        <button class="sc-ai" type="button" data-acct="badges">${UI.badge}My badges</button>
        <button class="sc-ai" type="button" data-acct="save">${UI.save}Save my progress<em>${saved ? 'Saved ✓' : 'This device only'}</em></button>
        <button class="sc-ai" type="button" data-acct="join">${UI.join}${d.profile.classroomCode && !d.classGone ? 'Join another class' : 'Join a class'}</button>
        ${seg('voice', "Jodi's voice", [['listen', 'Listen'], ['read', 'Read']], voice)}
        ${seg('motion', 'Motion', [['full', 'Full'], ['less', 'Less']], motion)}
        <button class="sc-ai" type="button" data-acct="help">${UI.help}Help</button>
        <button class="sc-ai" type="button" data-acct="switch">${UI.class}I'm a teacher, switch</button>
        <button class="sc-ai out" type="button" data-acct="signout">${UI.out}Sign out on this device</button>`;
}
function openAcct() {
    const m = $('sc-acct');
    m.innerHTML = acctHTML();
    m.hidden = false;
    $('sc-av').setAttribute('aria-expanded', 'true');
    m.querySelector('.sc-ai').focus();
}
function closeAcct(focusAv) {
    const m = $('sc-acct');
    if (m.hidden) return;
    m.hidden = true;
    $('sc-av').setAttribute('aria-expanded', 'false');
    if (focusAv) $('sc-av').focus();
}
const readLS = (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const writeLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
// Jodi's voice (Listen / Read): the key the four Labs and The Dig read. Until AA-83 this setting
// wrote ag_jodi_voice, which nothing read, so a choice made here is copied over once.
const VOICE_KEY = 'aa_jodi_voice';
(() => {
    try {
        const old = localStorage.getItem('ag_jodi_voice');
        if (old === null) return;
        if (localStorage.getItem(VOICE_KEY) === null && (old === 'listen' || old === 'read')) localStorage.setItem(VOICE_KEY, old);
        localStorage.removeItem('ag_jodi_voice');
    } catch (e) { /* storage blocked */ }
})();
// The avatar: the first letter of the student's name, or a person when there is no name yet.
const initial = () => { if (TCH && isT()) return TCH.avatarLetter(); const n = D().name; return n ? esc(n.charAt(0).toUpperCase()) : `<span class="sc-noname">${UI.user}</span>`; };

// ---------------------------------------------------------------- profile ------------------
// Badge medals use the same 24 icons as the thumbnails.
const BADGE_ICON = { footprints: 'lesson', flame: 'plan', award: 'badge', 'gamepad-2': 'vote', joystick: 'goal', trophy: 'challenge', 'book-open': 'travel', leaf: 'wildlife', clapperboard: 'think' };
const badgeId = (b) => b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function badgeIcon(b) {
    if (b.icon === 'book-open-check') { const p = D().packs.find((x) => b.name.startsWith(x.name)); return (PACK_ART[p && p.id] || PACK_FALLBACK).icon; }
    return BADGE_ICON[b.icon] || 'badge';
}
let showCode = false;
function renderProfile() {
    const d = D();
    const name = d.chosenName || d.name;
    const ci = d.classInfo;
    // A class deleted by its teacher (classGone) is no class: the card offers the join form.
    const inClass = !!d.profile.classroomCode && !d.classGone;
    const done = (list) => list.filter((i) => d.isDone(i.src)).length;
    const labs = of('lab'); const chs = of('challenge'); const games = of('game'); const sims = of('sim'); const stories = of('story');
    const tried = sims.filter((i) => LAUNCHED.has(i.name) || d.status.has(i.id)).length;
    const tile = (n, total, label, lang) => `<div class="sc-st"><b>${n}<small> / ${total}</small></b><span${lang ? ` lang="${lang}"` : ''}>${label}</span></div>`;
    const badges = d.badges();
    const earned = badges.filter((b) => b.earned).length;
    const code = d.saveCode;
    let save;
    if (!d.saveState) {
        save = `<div class="sc-pc"><h2>Your progress is saved on this device only</h2>
            <p>Save it to pick up on any computer, phone or Chromebook. A save code needs just a first name, no email.</p>
            <div class="sc-btns"><button class="sc-btn go sm" type="button" data-prof="save">Save my progress</button><button class="sc-link" type="button" data-prof="have">I have a save code</button></div></div>`;
    } else if (d.saveState === 'code') {
        save = `<div class="sc-pc ok"><h2>Saved ✓ with your save code</h2>
            <p>On another device, open your dashboard and choose "I have a save code."</p>
            ${code ? `<p class="sc-code"><span>${showCode ? esc(code) : '••••-••••-••••-••••'}</span>
                <button class="sc-link" type="button" data-prof="show" aria-pressed="${showCode}">${showCode ? 'Hide' : 'Show'}</button>
                <button class="sc-link" type="button" data-prof="copy">Copy</button></p>
            <p class="small">Only shown on this device. Keep it somewhere safe: anyone with it can open your progress.</p>`
            : '<p class="small">This device doesn\'t have your code stored. Use the copy you wrote down.</p>'}</div>`;
    } else {
        save = `<div class="sc-pc ok"><h2>Saved ✓ with Google</h2><p>Sign in with Google on any device to pick up where you left off.</p></div>`;
    }
    // AA-151 (MC1): one card per class, each with the name THAT teacher sees and its own Leave,
    // then a way to join another class. One class reads as before.
    const joinForm = `<form class="sc-join" id="sc-join" novalidate><input class="sc-inp code" id="sc-join-code" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Class code" aria-label="Class code">
            <button class="sc-btn go sm" type="submit">Join</button></form><p class="msg" id="sc-join-msg" role="status" aria-live="polite"></p>`;
    const list = (d.classes && d.classes.length) ? d.classes : (ci ? [ci] : []);
    const endDot = (t) => (/[.!?]$/.test(t) ? '' : '.');   // "Mia T." is not followed by a second dot
    const classCard = (c, k) => { const who = c.nickname || d.profile.displayName || name || ''; return `<div class="sc-pc"${k ? '' : ' id="sc-class-card"'}><h2>${esc(c.name)}</h2>
            <p>${c.teacher ? esc(c.teacher) : 'Your teacher'} sees what you finish, not what you type, under the name <b>${esc(who)}</b>${endDot(who)}</p>
            <div class="sc-btns"><button class="sc-btn ghost sm" type="button" data-prof="leave" data-code="${esc(c.code)}">Leave this class<span class="sr">: ${esc(c.name)}</span></button></div></div>`; };
    const cls = inClass && list.length
        ? list.map(classCard).join('') + `<div class="sc-pc"><h2>Join another class</h2>
            <p>Got a code from another teacher? You stay in ${list.length > 1 ? 'these classes' : 'this class'} too.</p>${joinForm}</div>`
        : inClass
        ? `<div class="sc-pc" id="sc-class-card"><h2>You're in a class</h2>
            <p>Your teacher sees what you finish, not what you type.</p>
            <div class="sc-btns"><button class="sc-btn ghost sm" type="button" data-prof="leave">Leave this class</button></div></div>`
        : `<div class="sc-pc" id="sc-class-card"><h2>Not in a class yet</h2>
            <p>Got a class code from your teacher? Join, and what they assign shows up on Home. Your teacher sees what you finish, not what you type.</p>
            ${joinForm}</div>`;
    $('sc-profile').innerHTML = `<div class="sc-prof-h"><span class="sc-av huge" aria-hidden="true">${initial()}</span>
            <div><h1 id="sc-prof-t" tabindex="-1">${esc(name || 'Your profile')}</h1><p>${esc(list.length > 1 ? `In ${list.length} classes` : ci ? ci.name : inClass ? 'In a class' : 'Not in a class yet')}
            · <button class="sc-link" type="button" data-prof="rename">Change my name</button></p>
            <form class="sc-rename" id="sc-rename" hidden><label for="sc-rename-in">Your first name or a nickname. No last names.</label>
            <span class="sc-join"><input class="sc-inp" id="sc-rename-in" maxlength="24" autocomplete="off" value="${esc(d.chosenName)}">
            <button class="sc-btn go sm" type="submit">Save</button><button class="sc-link" type="button" data-prof="rename-x">Cancel</button></span></form>
            <p class="msg" id="sc-rename-msg" role="status" aria-live="polite"></p></div></div>
        <div class="sc-pcards">${d.teacher ? '' : save}${cls}</div>
        <h2 class="sc-sub-h">Your progress</h2>
        <div class="sc-stats">${tile(done(labs), labs.length, 'Labs done')}${tile(done(chs), chs.length, 'Challenges passed')}${tile(done(games), games.length, 'Games finished')}
            ${tile(tried, sims.length, 'Simulations tried')}${tile(done(stories), stories.length, 'Historias', 'es')}</div>
        <h2 class="sc-sub-h">Badges</h2>
        <p class="sc-mslink sc-prof-badges"><a href="#badges" data-sc-view="badges">My badges: ${earned} of ${badges.length} milestones, and your skill badges <span aria-hidden="true">→</span></a></p>`;
}

// ---------------------------------------------------------------- my badges ----------------
// AA-154 (BD1): ONE page, two sections. Skill badges: /dashboard/mybadges.js (AA-141's My skills),
// loaded the first time the page opens. Milestone badges: agDash.badges(), drawn here, redrawn with
// everything else. Students only. Every badge says how it's earned, on the badge.
let MS = null;
function renderSkills() {
    const host = $('sc-skills');
    // Opened before the dashboard published its data (a #badges link on load): render() draws it
    // once agDash is there.
    if (!host || isT() || !D()) return;
    (MS || (MS = import('/dashboard/mybadges.js'))).then((m) => m.render(host, D())).catch((e) => { MS = null; console.warn('[Showcase] skill badges', e); });
}
function renderMilestones() {
    const host = $('sc-milestones');
    const d = D();
    if (!host || isT() || !d) return;
    const badges = d.badges();
    const earned = badges.filter((b) => b.earned).length;
    host.innerHTML = `<p class="bd-count">${earned} of ${badges.length} earned</p>
        <ul class="bd-grid" role="list" aria-label="Milestone badges">${badges.map((b) => `<li class="sc-medal bd-medal${b.earned ? '' : ' off'}" data-badge="${esc(badgeId(b))}" data-earned="${b.earned}">
            <span class="m" aria-hidden="true"><svg viewBox="0 0 64 64" focusable="false">${ICONS[badgeIcon(b)]}</svg></span>
            <b>${esc(b.name)}</b><span class="bd-status">${esc(b.status)}</span><small class="bd-how">${esc(b.how)}</small></li>`).join('')}</ul>`;
}

// ---------------------------------------------------------------- the top bar --------------
function renderTop() {
    const d = D();
    const av = $('sc-av');
    av.innerHTML = initial();
    av.setAttribute('aria-label', `${d.name || 'You'}: account menu`);
    // The save pill: only once there is something worth keeping (today's AA-44 rule).
    $('sc-savepill').hidden = !!d.saveState || d.teacher || !d.status.size;
    // WL1: a teacher preview's pill, where a student's "Save my progress" sits. A signed-in
    // teacher keeps the class switcher (showcase-teacher.js).
    $('sc-mkclass').hidden = d.teacherMode !== 'preview';
    // TS1 (AA-122): "See it as a student", for a teacher preview only, and "Back to teacher
    // view" in the student view it flipped into (the sessionStorage flag aa_asstu marks that
    // one). A signed-in teacher and a real student never get it.
    const flipped = asStudentFlag() && !d.teacher;
    const asstu = $('sc-asstu');
    asstu.hidden = !((d.teacherMode === 'preview' && !d.noClass) || flipped);
    asstu.querySelector('.t').textContent = d.teacherMode === 'preview' ? 'See it as a student' : 'Back to teacher view';
    if (TCH && isT()) TCH.renderTop();
}

// ---------------------------------------------------------------- rows: scroll buttons -----
function wireRows(scope = root) {
    scope.querySelectorAll('.sc-row').forEach((r) => {
        const sh = r.parentElement;
        const upd = () => {
            const l = sh.querySelector(':scope > .sc-scroll.l');
            const rb = sh.querySelector(':scope > .sc-scroll.r');
            if (!l || !rb) return;
            l.hidden = r.scrollLeft < 8;
            rb.hidden = r.scrollLeft + r.clientWidth >= r.scrollWidth - 8;
        };
        if (!r.dataset.wired) { r.addEventListener('scroll', upd, { passive: true }); r.dataset.wired = '1'; }
        upd();
    });
}

// ---------------------------------------------------------------- render all ---------------
// The dashboard publishes again whenever its state changes (progress read, class loaded,
// saved). Redraw everything, then put focus back on the same card if it was on one.
let pending = false;
let stKicked = '';      // AA-159: who the skill tiles' read was for: 't' (the catalog) or 's' (their badge states too)
function render() {
    if (pending || !root) return;
    pending = true;
    requestAnimationFrame(() => {
        pending = false;
        const d = D();
        if (!d) return;
        if (d.teacher && !isT()) html.classList.add('ag-sc-teacher');
        // Someone is here after all: a role, a teacher, or a save (AA-264).
        if (isT() || d.saveState || readLS('ag_role')) html.classList.remove('ag-sc-out');
        if (isT() && !TCH) { loadTeacher(); return; }
        const a = document.activeElement;
        const key = a && root.contains(a) && !$('sc-detail').contains(a)
            ? { id: a.dataset && a.dataset.id, row: a.closest('[id^="sc-r"], .sc-grid') && [...root.querySelectorAll('.sc-row, .sc-grid')].indexOf(a.closest('.sc-row, .sc-grid')), sel: a.id ? `#${a.id}` : '' }
            : null;
        rowN = 0;
        buildItems();
        if (!stKicked || (stKicked === 't' && !isT())) { stKicked = isT() ? 't' : 's'; ST.load({ teacher: isT() }).then((ok) => { if (ok) render(); else skillBar(); }); }
        renderTop();
        renderHome();
        renderLabs();
        $('sc-games-grid').innerHTML = grid(of('game'));
        $('sc-games-ch').innerHTML = row('Challenges', of('challenge'), { note: 'A set of real situations, scored', hid: 'sc-games-ch-h' });
        renderSims();
        dropPlain();
        renderEs();
        renderVideos();
        if (!isT() && !profileBusy()) renderProfile();
        if (!isT() && VIEW === 'badges') { renderMilestones(); if (!$('sc-skills').dataset.wired) renderSkills(); }
        if (isT()) renderClassHead();
        // An open product page keeps up with the class (Assigned ✓, progress).
        const det = $('sc-detail');
        if (isT() && det.open && det.dataset.id) {
            const f = det.contains(document.activeElement) ? document.activeElement : null;
            const sel = f && (f.id ? `#${CSS.escape(f.id)}` : f.dataset.t ? `[data-t="${f.dataset.t}"]` : (f.dataset.id ? `[data-id="${CSS.escape(f.dataset.id)}"]` : ''));
            openDetail(det.dataset.id, null, true);
            const again = sel && det.querySelector(sel);
            if (again) again.focus({ preventScroll: true });
        }
        if (!$('sc-acct').hidden) { $('sc-acct').innerHTML = acctHTML(); }
        wireRows();
        if (key) {
            let el = key.sel ? root.querySelector(key.sel) : null;
            if (!el && key.id) {
                const scopes = [...root.querySelectorAll('.sc-row, .sc-grid')];
                const scope = scopes[key.row];
                el = (scope && scope.querySelector(`[data-id="${CSS.escape(key.id)}"]`)) || root.querySelector(`[data-id="${CSS.escape(key.id)}"]`);
            }
            if (el && el !== document.activeElement) el.focus({ preventScroll: true });
        }
        spaceDue();
        if (d.ready && window.Comms) window.Comms.setBadges(d.badges().filter((b) => b.earned).map((b) => ({ id: badgeId(b), name: b.name })));
    });
}
// Don't redraw Profile under a student who is typing a code or a name.
const profileBusy = () => { const a = document.activeElement; return !!(a && a.matches && a.matches('#sc-profile input')); };

// Most simulations save only a finish, so the Profile tile also counts the ones opened from the
// dashboard: this student's own launch log (none with activity tracking off, AA-192).
async function loadLaunches() {
    const d = D();
    if (!d || !d.uid) return;
    try {
        const { getDocs, collection } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
        const snap = await getDocs(collection(d.db, 'artifacts', d.appId, 'users', d.uid, 'launches'));
        LAUNCHED = new Set(snap.docs.map((x) => x.data().courseName).filter(Boolean));
        render();
    } catch (e) { /* the tile just reads 0 */ }
}

// ---------------------------------------------------------------- events -------------------
function wire() {
    document.addEventListener('click', (e) => {
        if (!root || !root.isConnected) return;
        if (e.target.closest('[data-skip]')) { e.preventDefault(); $('sc-main').focus(); return; }
        if (TCH && isT() && (root.contains(e.target) || $('sc-detail').contains(e.target)) && TCH.onClick(e)) { closeAcct(false); return; }
        if (e.target.closest('.sc-levels')) return;   // opens and closes itself; the dialog's own data-id would redraw it shut
        // Mission Control's own markup (the Class tab) has its own clicks; only its section
        // links (data-sc-view) are ours.
        if (e.target.closest('#sc-class-host') && !e.target.closest('[data-sc-view]')) return;
        const t = e.target.closest('[data-world], [data-meet], [data-space], [data-everyone], [data-sc-view], [data-id], [data-stop], [data-open], [data-dot], [data-hero], [data-row], [data-close], [data-simf], [data-esf], [data-acct], [data-set], [data-prof], #sc-av, #sc-help, #sc-comms, #sc-savepill, #sc-asstu');
        if (!t || !(root.contains(t) || document.getElementById('sc-detail').contains(t))) {
            // A help tour's card (help.js) can sit beside an open menu without closing it.
            if (!e.target.closest('#sc-acct, #sc-av, .agh-tcard')) closeAcct(false);
            return;
        }
        if (t.dataset.world !== undefined) { opener = t.id; go('world', { state: 'home' }); return; }
        if (t.dataset.meet) { opener = t.id; go(`world/${t.dataset.meet}`, { state: 'home' }); return; }
        if (t.dataset.space !== undefined) { openSpace(); return; }
        if (t.dataset.everyone !== undefined) {
            everyone = !everyone;
            t.textContent = everyone ? 'Show fewer' : `See all ${people().length}`;
            t.setAttribute('aria-expanded', everyone);
            t.closest('.ppl').querySelector('.g').classList.toggle('every', everyone);
            return;
        }
        if (t.dataset.scView) {
            e.preventDefault();
            const dlg = $('sc-detail'); if (dlg.open) dlg.close();
            go(t.dataset.scView, { focus: true });
            return;
        }
        if (t.dataset.id) { openDetail(t.dataset.id, t); return; }
        if (t.dataset.stop) { pickStop(t); return; }
        if (t.dataset.open) { if (t.tagName === 'A') e.preventDefault(); openDetail(t.dataset.open, t); return; }
        if (t.dataset.dot) { goHero(+t.dataset.dot, `[data-dot="${t.dataset.dot}"]`); return; }
        if (t.dataset.hero) { goHero(heroAt + Number(t.dataset.hero), `[data-hero="${t.dataset.hero}"]`); return; }
        if (t.dataset.row) { const r = $(t.dataset.row); r.scrollBy({ left: Number(t.dataset.dir) * r.clientWidth * 0.85, behavior: 'smooth' }); return; }
        if (t.dataset.close !== undefined) { t.closest('dialog').close(); return; }
        if (t.dataset.simf !== undefined) { SIM_F = t.dataset.simf; renderSims(); wireRows(); $('sc-sim-chips').querySelector(`[data-simf="${CSS.escape(SIM_F)}"]`).focus(); return; }
        if (t.dataset.esf !== undefined) { ES_F = t.dataset.esf; renderEs(); wireRows(); $('sc-es-chips').querySelector(`[data-esf="${CSS.escape(ES_F)}"]`).focus(); return; }
        if (t.id === 'sc-av') { if ($('sc-acct').hidden) openAcct(); else closeAcct(true); return; }
        if (t.id === 'sc-help') { closeAcct(false); openHelp(); return; }
        if (t.id === 'sc-comms') { closeAcct(false); window.openComms(); return; }
        if (t.id === 'sc-savepill') { D().openSave('save'); return; }
        if (t.id === 'sc-asstu') { asStudent(); return; }
        if (t.dataset.acct) { acctAction(t.dataset.acct); return; }
        if (t.dataset.set) { setting(t.dataset.set, t.dataset.val, t); return; }
        if (t.dataset.prof) profAction(t.dataset.prof, t);
    });
    document.addEventListener('keydown', (e) => {
        if (!root || !root.isConnected) return;
        if (e.key === 'Escape' && !$('sc-acct').hidden) { e.preventDefault(); closeAcct(true); return; }
        if (e.key === 'Escape' && TCH && isT() && TCH.onEscape()) { e.preventDefault(); return; }
        // ← → move along a row, like the remote.
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const c = document.activeElement && document.activeElement.closest && document.activeElement.closest('.sc-card');
        if (!c) return;
        const sib = e.key === 'ArrowRight' ? c.nextElementSibling : c.previousElementSibling;
        if (sib && sib.classList.contains('sc-card')) {
            e.preventDefault();
            sib.focus();
            sib.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        }
    });
    // Tabbing out of the account menu closes it (not to a help tour's card).
    $('sc-acct').addEventListener('focusout', (e) => {
        if (e.relatedTarget && !$('sc-acct').contains(e.relatedTarget) && e.relatedTarget !== $('sc-av') && !e.relatedTarget.closest('.agh-tcard')) closeAcct(false);
    });
    const det = $('sc-detail');
    det.addEventListener('click', (e) => { if (e.target === det) det.close(); });
    det.addEventListener('close', () => { if (detailOpener && document.contains(detailOpener)) detailOpener.focus(); detailOpener = null; });
    const drawer = $('comms-drawer');
    drawer.addEventListener('click', (e) => { if (e.target === drawer) window.closeComms(); });
    drawer.addEventListener('close', () => {
        if (toBadges) { toBadges = false; return; }
        const b = $('sc-comms'); if (b) b.focus();
    });
    document.addEventListener('comms:unread', (e) => setUnread((e.detail || {}).count || 0));
    document.addEventListener('comms:badges', () => {
        toBadges = true;
        go('badges');
        const h = $('sc-mil-h');
        if (h) { h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    });
    // My badges' "Go to" buttons: scroll to a section and put focus on its heading (no hash: the
    // hash is the view).
    root.addEventListener('click', (e) => {
        const j = e.target.closest && e.target.closest('[data-bd-jump]');
        if (!j) return;
        const h = $(j.dataset.bdJump);
        if (h) { h.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); h.focus({ preventScroll: true }); }
    });
    window.addEventListener('ag:live', renderLive);
    // Back, Forward, or a hash typed or linked: a hash change fires both events, so AT keeps it to one.
    const moved = () => {
        const v = viewFromHash();
        if (v === AT || !(VIEWS.includes(v) || CLASS_VIEWS.includes(v) || worldAt(v) !== null)) return;
        const dlg = $('sc-detail'); if (dlg.open) dlg.close();
        // Out of the world and back to Home: the page is where it was, on the card or button that opened it.
        if (v === 'home' && worldAt(AT) !== null) { show(v, { scroll: false }); backToOpener(); return; }
        show(v, { focus: true });
    };
    window.addEventListener('popstate', moved);
    window.addEventListener('hashchange', moved);
    window.addEventListener('resize', () => { wireRows(); placeRails(); });
    const onScroll = () => { const top = $('sc-top'); if (top) top.classList.toggle('solid', window.scrollY > 40); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('ag:dash', render);
    document.addEventListener('visibilitychange', skillBar);   // opened in a background tab
    // Back from a lesson to a page the browser kept: the preview's buttons may have swapped.
    window.addEventListener('pageshow', (e) => {
        if (!e.persisted || !D()) return;
        render();
        if (!isT()) ST.load({ teacher: false, fresh: true }).then((ok) => { if (ok) render(); });   // AA-206: a skill may have been shown in it
    });
    root.addEventListener('click', (e) => { if (e.target.closest('a[data-place="lead"]')) countLead('play'); });
    // A teacher picked on the welcome screen: the Showcase's teacher face (a preview).
    window.addEventListener('ag:role', (e) => {
        const teacher = (e.detail || {}).role === 'teacher';
        html.classList.toggle('ag-sc-teacher', teacher);
        html.classList.remove('ag-sc-out');
        rolePicked = true;
        // The code row's own join sheet comes next, so the space view waits for another day.
        if (teacher || (e.detail || {}).via === 'join') spaceOff = true;
        render();
    });
    // The welcome screen: Showcase sits behind it, inert, until it goes; then focus lands on Home.
    new MutationObserver(() => {
        if (!root || html.classList.contains('ag-welcome')) return;
        spaceDue();
        // Only the welcome card's own hold: a story or the view from space (AA-300) holds it for itself.
        if (behindCard) {
            behindCard = false;
            root.inert = false;
            skillBar();
            if (rolePicked) {
                window.scrollTo(0, 0);
                const h = $('sc-hero-title');
                if (h) h.focus({ preventScroll: true });
            }
        }
    }).observe(html, { attributes: true, attributeFilter: ['class'] });
}
let toBadges = false;    // "See my badges" in Comms: focus goes to the badges, not back to Comms
let rolePicked = false;  // the welcome screen was answered just now (not put away on load)
function setUnread(n) {
    const dot = $('sc-ndot');
    const btn = $('sc-comms');
    if (!dot || !btn) return;
    dot.hidden = !n;
    dot.textContent = n > 9 ? '9+' : String(n || '');
    btn.setAttribute('aria-label', n ? `Comms, ${n} new` : 'Comms');
}
function acctAction(a) {
    const d = D();
    closeAcct(true);
    if (a === 'profile') { go('profile', { focus: true }); return; }
    if (a === 'badges') { go('badges', { focus: true }); return; }
    if (a === 'save') {
        if (d.saveState) { go('profile', { focus: true }); return; }
        d.openSave('save');
        return;
    }
    if (a === 'join') {
        history.replaceState(null, '', '#profile');
        show('profile');
        const target = $('sc-join-code') || $('sc-class-card').querySelector('button');
        if (target) { target.focus({ preventScroll: true }); (target.closest('.sc-pc') || $('sc-class-card')).scrollIntoView({ block: 'center' }); }
        return;
    }
    if (a === 'help') { openHelp(); return; }
    if (a === 'switch') { switchRole(); return; }
    if (a === 'signout') d.openSignOut($('sc-av'));
}
// WL1: "I'm a teacher, switch" / "I'm a student, switch". Sets ag_role (the dashboard's own
// 'ag:role' listener stores it and redraws); switching to teacher shows the Next step card
// (/dashboard/nextstep.js, AA-132). Counted as /welcome/switch/<role>/.
function switchRole() {
    const role = isT() ? 'student' : 'teacher';
    wlCount('switch', role);
    window.dispatchEvent(new CustomEvent('ag:role', { detail: { role, via: 'switch' } }));
    $('sc-live').textContent = role === 'teacher' ? 'Switched to teacher preview.' : 'Switched to the student dashboard.';
    window.scrollTo({ top: 0 });
    const h = $('sc-hero-title');
    if (VIEW !== 'home') { go('home', { replace: true }); }
    requestAnimationFrame(() => { const h2 = $('sc-hero-title'); if (h2) h2.focus({ preventScroll: true }); else if (h) h.focus(); });
}
// TS1 (AA-122): the teacher preview's "See it as a student" pill and its way back. The same
// 'ag:role' event as the switch above (the dashboard stores ag_role, so a reload stays put),
// but counted nowhere and with no tour. aa_asstu (sessionStorage) remembers that this student
// view is a teacher's look, so the pill can offer the way back.
const ASSTU_KEY = 'aa_asstu';
function asStudentFlag() { try { return sessionStorage.getItem(ASSTU_KEY) === '1'; } catch (e) { return false; } }
function asStudent() {
    const toStudent = D().teacherMode === 'preview';
    try { if (toStudent) sessionStorage.setItem(ASSTU_KEY, '1'); else sessionStorage.removeItem(ASSTU_KEY); } catch (e) { /* storage blocked */ }
    window.dispatchEvent(new CustomEvent('ag:role', { detail: { role: toStudent ? 'student' : 'teacher', via: 'switch' } }));
    $('sc-live').textContent = toStudent ? 'Showing exactly what a student sees.' : 'Back to teacher preview.';
    if (VIEW !== 'home') { go('home', { replace: true }); }
    window.scrollTo({ top: 0 });
}
// The ? panel is /help/help.js (loaded by index.html after this module).
function openHelp() { if (window.AgHelp) window.AgHelp.open(); }
function setting(key, val, btn) {
    if (key === 'voice') writeLS(VOICE_KEY, val === 'read' ? 'read' : 'listen');
    if (key === 'motion' && window.AG_MOTION) window.AG_MOTION.set(val === 'less' ? 'less' : 'full');
    btn.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
}
async function profAction(a, btn) {
    const d = D();
    if (a === 'save' || a === 'have') { d.openSave(a); return; }
    if (a === 'show') { showCode = !showCode; renderProfile(); const t = $('sc-profile').querySelector('[data-prof="show"]'); if (t) t.focus(); return; }
    if (a === 'copy') {
        const code = d.saveCode;
        if (!code) return;
        try { await navigator.clipboard.writeText(code); btn.textContent = 'Copied ✓'; } catch (e) { btn.textContent = 'Select it and copy'; }
        setTimeout(() => { btn.textContent = 'Copy'; }, 1600);
        return;
    }
    if (a === 'leave') { d.leaveClass(btn && btn.dataset.code); return; }
    if (a === 'rename') { $('sc-rename').hidden = false; btn.hidden = true; $('sc-rename-in').focus(); return; }
    if (a === 'rename-x') { $('sc-rename').hidden = true; const r = $('sc-profile').querySelector('[data-prof="rename"]'); if (r) { r.hidden = false; r.focus(); } }
}
function wireForms() {
    root.addEventListener('submit', async (e) => {
        const f = e.target;
        if (f.id === 'sc-join') {
            e.preventDefault();
            const btn = f.querySelector('button');
            await D().join($('sc-join-code').value, $('sc-join-msg'), btn);
            return;
        }
        if (f.id === 'sc-rename') {
            e.preventDefault();
            const msg = $('sc-rename-msg');
            const btn = f.querySelector('button[type="submit"]');
            const val = $('sc-rename-in').value;
            if (!val.trim()) { msg.className = 'msg bad'; msg.textContent = 'Type a first name or nickname.'; return; }
            btn.disabled = true;
            const ok = await D().rename(val);
            btn.disabled = false;
            if (!ok) { msg.className = 'msg bad'; msg.textContent = "We couldn't save your name just now. Check your internet connection and try again."; return; }
            renderProfile();
            const m2 = $('sc-rename-msg');
            m2.className = 'msg ok';
            m2.textContent = `Saved. You're ${D().chosenName}.`;
            const h = $('sc-prof-t'); if (h) h.focus();
        }
    });
}

// ---------------------------------------------------------------- teachers -----------------
// The teacher face loads once we know this is a teacher (the <head> script's guess, or the
// profile), then everything redraws with it.
let teacherLoading = null;
function loadTeacher() {
    if (!teacherLoading) {
        teacherLoading = import('/dashboard/showcase-teacher.js').then((m) => {
            m.init({ D, estimate, peopleRow, BY: () => BY, ITEMS: () => ITEMS, of, row, card, artHTML, ST, packItems, levelsFirst, schoolhouseRow, skillLabsRow, yourMoveRow, KIND, kindOf, UI, go, render, closeAcct, dedupe,
                live: (msg) => { const l = $('sc-live'); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 30); } } });
            m.wire();
            TCH = m;
            render();
        }).catch((e) => console.error('[Showcase] teacher face', e));
    }
    return teacherLoading;
}
// The Class tab's heading: Mission Control and the class name, then its code (teacher.js keeps
// the details below it). William, SC4: Mission Control keeps its name.
function renderClassHead() {
    const t = window.agTeacher;
    const h = $('sc-class-t');
    const p = $('sc-class-p');
    if (!h) return;
    const host = $('sc-class-host');
    if (t && t.ready) {
        h.textContent = `Mission Control · ${t.className}`;
        p.innerHTML = `${t.students.length} ${t.students.length === 1 ? 'student' : 'students'} · Code <b class="sc-code-inline">${esc(t.code)}</b> · ${t.pro ? '<span class="sc-pro">Pro</span>' : 'Free plan'}`;
    } else {
        h.textContent = 'Mission Control';
        p.textContent = '';
    }
    if (TCH && !window.agTeacher && !host.querySelector('.mcx')) host.innerHTML = TCH.classPlaceholder();
}
// What /mission-control/teacher.js gets from the dashboard (index.html startTeacher()):
// addViews, showView, renderCatalog and startAssignFor.
function teacherHooks() {
    return {
        addViews(names, onShow) {
            classOnShow = onShow;
            const v = viewFromHash();
            if (CLASS_VIEWS.includes(v)) show(v, { scroll: false });
        },
        showView(view, { focus = false } = {}) {
            const dlg = $('sc-detail'); if (dlg && dlg.open) dlg.close();
            go(view, { focus, replace: true });
        },
        renderCatalog() { render(); },
        openAssign(id) { openDetail(id); loadTeacher().then(() => TCH && TCH.openAssign(id)); },   // a playbook's Assign it (AA-261)
        openDetail(id) { openDetail(id); },   // a rescue note's "Open a lesson" (AA-182)
        // Also post it in Google Classroom, for one assigned lesson (AA-185, the last screen of
        // Start a new semester): the Assign sheet's own control, its clicks handled as there.
        gcControl(id) { return TCH && BY.get(id) ? TCH.gcHTML(BY.get(id), 'sheet') : ''; },
        startAssignFor(uids) { loadTeacher().then(() => TCH && TCH.startAssignFor(uids)); },
    };
}

// ---------------------------------------------------------------- start --------------------
function start() {
    if (!html.classList.contains('ag-showcase')) return;
    frame();
    wire();
    wireForms();
    window.agShowcase = { teacherHooks };
    window.dispatchEvent(new CustomEvent('ag:showcase'));
    // SEARCH (AA-160, SR1): the box in the top bar, /dashboard/search.js. It reads the catalog and
    // opens things through these hooks, so it never draws an item or a page of its own.
    import('/dashboard/search.js').then((m) => m.mount($('sc-srch'), {
        byId: (id) => BY.get(id),
        progress: progressOf,
        keepGoing,
        openDetail(id, opener) { if (!BY.has(id)) return false; openDetail(id, opener); return true; },
        show(v) { const dlg = $('sc-detail'); if (dlg.open) dlg.close(); go(v, { focus: true }); },
    })).catch((e) => console.warn('[Showcase] search', e));
    if (isT()) loadTeacher();
    // Comms, in the drawer. Its button is the teacher's side only (AA-193: students can't write to us).
    if (window.Comms) window.Comms.useDrawer($('comms-drawer'));
    if (window.Comms) setUnread(window.Comms.unread());
    show(viewFromHash(), { scroll: false });
    if (D()) render();
    // The launch log needs the session; it is there once the dashboard has read progress.
    const once = () => { if (D() && D().ready && D().uid) { window.removeEventListener('ag:dash', once); loadLaunches(); } };
    window.addEventListener('ag:dash', once);
    once();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
