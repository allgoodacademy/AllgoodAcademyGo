/* THE HELP CENTER ENGINE (storyboard: claude/help-center-storyboard-v1.0.md).
 *
 * One module, two places:
 *   - /help/            <div id="agh-page"> becomes the whole help center (page mode).
 *   - / (dashboard)     the ? button in the Showcase's top bar (#sc-help, drawn by
 *                       /dashboard/showcase.js, next to Comms) opens a panel on the right
 *                       (panel mode): "Help on this page", the articles for the tab you're on.
 * Content lives in /help/help-data.js. This file only renders it, runs the "Show me" tours,
 * performs the "do it for me" shortcuts and records help telemetry.
 *
 * RULES THIS FILE KEEPS
 *   - A tour never presses anything. It rings the real button and moves on when the person
 *     presses it. Shortcuts only do things that change nothing (copy, show, open).
 *   - Keyboard: the panel and the tour keep focus to themselves (Tab cycles; a tour cycles
 *     between its card and what it rings), and Esc closes the panel or exits the tour.
 *     A tour's ring and card move into an open modal <dialog> (the product page, the Assign
 *     sheet), so they stay above it and can be pressed.
 *   - A tour never strands anyone, and its card never hides at a step it explains (AA-127).
 *     When what a step points at is under an open dialog: if the step can be done inside that
 *     dialog (`inside`), the card moves into it and says how; if the dialog must close first
 *     (`close`, or any other dialog), the card says so and rings its close control. A step
 *     can name a `pause` (the Welcome tour: a teacher's student view): the ring goes, the card
 *     says exactly how to get back, and the tour resumes at the same step when they do.
 *   - Search words are recorded only for a teacher (panel mode, teacher views present),
 *     max 80 characters, with anything like an email or a 5+ digit number removed. For
 *     everyone else: only whether the search found anything, and how many results.
 *   - Telemetry: module 'help', stream 'help' (off the core funnel). Insider's Help page
 *     reads it. "Did it work?": the dashboard announces real successes on window
 *     ('ag:track', detail { name }); a success within 10 minutes of an article or tour
 *     about that job is recorded as help_success.
 */
import { ARTICLES as ALL_ARTICLES, GROUPS, ON_VIEW, POLICY_GROUP, SHORTCUTS, TOURS, SUCCESS } from '/help/help-data.js';
import { point, stop as stopPoint, active as pointing } from '/help/pointer.js';
import { eventMeta as searchEventMeta } from '/js/search-core.js';

// An article about a lesson that waits for its launch (`waits`: its lesson id, AA-262) is written, and shown to nobody until the lesson opens.
const ARTICLES = ALL_ARTICLES.filter((a) => !a.waits);
const BY_ID = new Map(ARTICLES.map((a) => [a.id, a]));
const PAGE = document.getElementById('agh-page');
const MODE = PAGE ? 'page' : 'panel';
const RECENT_KEY = 'agh_recent_v1';
const TEN_MIN = 10 * 60 * 1000;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
// The Showcase (/dashboard/showcase.js): html.ag-sc-teacher is its teacher face. The tab on
// screen is the .sc-view not hidden; in Class, the Mission Control pane not hidden
// (class = Overview, students, reports, guides).
const isTeacherPage = () => document.documentElement.classList.contains('ag-sc-teacher');
// A teacher preview (picked "I'm a teacher", no class yet): tours marked `needsClass` aren't
// offered there (AA-132: "Your first 5 minutes" pointed at a class pill that doesn't exist yet).
// Only teachers can message us (AA-193). On /help/ that is the For teachers tab.
const canMessage = () => (MODE === 'panel' ? isTeacherPage() : S.who === 'teacher');
const ASK_TEACHER = '<span class="agh-note">Still stuck? Ask your teacher.</span>';
const isPreview = () => isTeacherPage() && !!window.agDash && window.agDash.teacherMode === 'preview';
const SIGN_UP = '/mission-control/?new=1';
const forWho = (a) => ({ teacher: 'Teachers', student: 'Students' }[a.who] || 'Everyone');
const isFor = (a, who) => a.who === who || a.who === 'any';
const currentView = () => {
    const v = document.querySelector('.sc-view:not([hidden])');
    if (!v) return location.hash.slice(1) || 'home';
    if (v.dataset.v === 'class') { const p = document.querySelector('.sc-cpane:not([hidden])'); return p ? p.dataset.pane : 'class'; }
    return v.dataset.v;
};
const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert]');
// A selector, or a list of them tried in order: the first that matches something visible.
const firstVisible = (sel) => {
    for (const one of [].concat(sel || [])) { try { const el = [...document.querySelectorAll(one)].find(visible); if (el) return el; } catch (e) { /* bad selector */ } }
    return null;
};
const allVisible = (sel) => [].concat(sel || []).flatMap((one) => { try { return [...document.querySelectorAll(one)].filter(visible); } catch (e) { return []; } });
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
// The open modal <dialog> on top, if any: what's under it can't be pressed. Two can be open
// (the Assign sheet over a product page) and DOM order isn't stacking order, so the one
// holding focus wins (showModal() moves focus into it), then the last one we picked.
let lastModal = null;
function topModal() {
    const open = [...document.querySelectorAll('dialog[open]')].filter((d) => { try { return d.matches(':modal'); } catch (e) { return true; } });
    if (!open.length) { lastModal = null; return null; }
    const a = document.activeElement;
    const withFocus = open.find((d) => d.contains(a) && !(TOUR.card && TOUR.card.contains(a)));
    lastModal = withFocus || (open.includes(lastModal) ? lastModal : open[open.length - 1]);
    return lastModal;
}

/* ================= telemetry ================= */
const TEL = { started: false, ready: false, queue: [] };
function telStart() {
    if (TEL.started) return; TEL.started = true;
    const go = () => {
        try {
            // Only the /help/ page is a page load; the panel (and its tours) on the dashboard or a
            // module page must not count a view of that page (WL1).
            window.Telemetry.init({ module: 'help', gameName: 'Help Center', stream: 'help', pageView: MODE === 'page' });
            if (MODE === 'page' && window.AuthCore && window.AuthCore.anonymousSessionOnly) window.AuthCore.anonymousSessionOnly().catch(() => {});
            TEL.ready = true; const q = TEL.queue; TEL.queue = []; q.forEach(([n, m]) => window.Telemetry.track(n, m));
        } catch (e) { /* telemetry never breaks help */ }
    };
    const wait = (n) => { if (window.Telemetry && window.AuthCore) go(); else if (n < 200) setTimeout(() => wait(n + 1), 50); };
    if (!window.Telemetry) import('/js/telemetry.js').catch(() => {});
    wait(0);
}
function track(name, meta) {
    telStart();
    // A tour's progress is also announced on window ('agh:tour', detail { tour, event, step }),
    // so the dashboard can follow its own tours (WL1: the teacher tour's welcome counts).
    if (name === 'help_tour') { try { window.dispatchEvent(new CustomEvent('agh:tour', { detail: { tour: meta.tour, event: meta.event, step: meta.step } })); } catch (e) { /* old browser */ } }
    const m = Object.assign({ mode: MODE, view: MODE === 'panel' ? currentView() : 'help-page', role: MODE === 'panel' ? (isTeacherPage() ? 'teacher' : 'student') : 'unknown' }, meta || {});
    if (TEL.ready) { try { window.Telemetry.track(name, m); } catch (e) {} } else TEL.queue.push([name, m]);
}
function cleanQuery(q) {
    return String(q).slice(0, 80).replace(/\S+@\S+/g, '[email]').replace(/\d{5,}/g, '[number]').trim();
}

/* "Did it work?": remember what help was used for which job; credit it if the job gets done soon. */
function remember(key, article, via) {
    if (!key) return;
    try { const r = JSON.parse(localStorage.getItem(RECENT_KEY) || '{}'); r[key] = { article, via, at: Date.now() }; localStorage.setItem(RECENT_KEY, JSON.stringify(r)); } catch (e) {}
}
window.addEventListener('ag:track', (e) => {
    const key = SUCCESS[e.detail && e.detail.name]; if (!key) return;
    try {
        const r = JSON.parse(localStorage.getItem(RECENT_KEY) || '{}'); const hit = r[key];
        if (hit && Date.now() - hit.at <= TEN_MIN) { track('help_success', { key, article: hit.article, via: hit.via, ms: Date.now() - hit.at }); delete r[key]; localStorage.setItem(RECENT_KEY, JSON.stringify(r)); }
    } catch (err) {}
});

/* ================= search ================= */
const STOP = new Set(['how', 'do', 'i', 'the', 'a', 'an', 'to', 'my', 'can', 'is', 'of', 'in', 'on', 'for', 'and', 'or', 'what', 'where', 'it', 'me', 'with']);
function search(q, who) {
    const toks = q.toLowerCase().replace(/[^a-z0-9ñáéíóú\s-]/g, ' ').split(/\s+/).filter((t) => t.length > 1 && !STOP.has(t));
    if (!toks.length) return [];
    // Students on the dashboard only ever see student answers; teachers (and the public page) see both, tagged.
    const pool = MODE === 'panel' && who === 'student' ? ARTICLES.filter((a) => isFor(a, 'student')) : ARTICLES;
    return pool.map((a) => {
        const title = a.title.toLowerCase(), words = (a.words || '').toLowerCase(), body = a.steps.join(' ').toLowerCase() + ' ' + (a.tip || '').toLowerCase();
        let s = 0;
        toks.forEach((t) => { const stem = t.length > 4 ? t.slice(0, -1) : t; if (title.includes(stem)) s += 3; if (words.includes(stem)) s += 2; if (body.includes(stem)) s += 1; });
        if (s && isFor(a, who)) s += 2;
        return { a, s };
    }).filter((x) => x.s >= 2).sort((x, y) => y.s - x.s).slice(0, 6).map((x) => x.a);
}

/* ================= rendering ================= */
function item(a, showTag) {
    return `<li><a href="${MODE === 'page' ? `#a/${a.id}` : '#'}" data-agh-art="${a.id}"><span>${esc(a.title)}</span>${showTag ? `<span class="agh-tag">${forWho(a)}</span>` : `<small>${esc(a.read)}</small>`}</a></li>`;
}
// An article's links. One to another article opens it here; any other page opens in a new tab from
// the panel, so nobody loses their place on the dashboard.
function linksHTML(a) {
    if (!a.links) return '';
    return `<ul class="agh-links">${a.links.map((l) => {
        const art = /^#a\/([a-z0-9-]+)$/.exec(l.href);
        const how = art ? ` data-agh-art="${art[1]}"` : MODE === 'panel' && l.href.startsWith('/') ? ' target="_blank" rel="noopener"' : '';
        return `<li><a href="${esc(l.href)}"${how}>${esc(l.label)}${how.includes('_blank') ? ' ↗' : ''}</a></li>`;
    }).join('')}</ul>`;
}
function articleHTML(a) {
    const tour = a.tour && TOURS[a.tour];
    const noClass = !!(tour && tour.needsClass && MODE === 'panel' && isPreview());
    const showMe = noClass ? `<a class="agh-btn" href="${SIGN_UP}">Make your free class first</a>` : tour ? (MODE === 'page'
        ? `<a class="agh-btn" href="/?help-tour=${a.tour}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><polygon points="7 4 20 12 7 20 7 4"/></svg>Show me</a>`
        : `<button class="agh-btn" type="button" data-agh-tour="${a.tour}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><polygon points="7 4 20 12 7 20 7 4"/></svg>Show me</button>`) : '';
    const cuts = (a.shortcuts || []).filter((id) => SHORTCUTS[id] && (MODE === 'page' || SHORTCUTS[id].who === 'any' || (SHORTCUTS[id].who === 'teacher') === isTeacherPage())).map((id) => MODE === 'page'
        ? `<a class="agh-btn ghost" href="/?help-do=${id}">${esc(SHORTCUTS[id].label)}</a>`
        : `<button class="agh-btn ghost" type="button" data-agh-do="${id}">${esc(SHORTCUTS[id].label)}</button>`).join('');
    const acts = showMe + cuts;
    // Students can't message us (AA-193): their articles say to ask a teacher, with no button.
    const stuck = a.who === 'student' || (MODE === 'panel' && !isTeacherPage()) ? ASK_TEACHER : MODE === 'page' ? `<a class="agh-link" href="/for-teachers/#message" data-agh-stuck="${a.id}">Still stuck? Message us</a>` : `<button class="agh-link" type="button" data-agh-stuck="${a.id}">Still stuck? Message us</button>`;
    return `<article class="agh-art" data-agh-current="${a.id}">
        <button class="agh-back" type="button" data-agh-home>← ${MODE === 'page' ? 'All help' : 'Help'}</button>
        <div><h3>${esc(a.title)}</h3><div class="agh-meta">${esc(a.read)} · ${forWho(a)}</div></div>
        ${acts ? `<div class="agh-acts">${acts}</div>` : ''}
        ${a.policy ? a.steps.map((s) => `<p class="agh-p">${md(s)}</p>`).join('') : `<ol class="agh-steps">${a.steps.map((s) => `<li>${md(s)}</li>`).join('')}</ol>`}
        ${a.tip ? `<div class="agh-tip"><b>Good to know:</b> ${md(a.tip)}</div>` : ''}
        ${linksHTML(a)}
        <div class="agh-vote" id="agh-vote"><span>Did this help?</span><button type="button" data-agh-vote="up" aria-label="Yes, this helped">👍</button><button type="button" data-agh-vote="down" aria-label="No, this didn't help">👎</button></div>
        <div>${stuck}</div>
    </article>`;
}
function homeHTML(who, q) {
    const results = q ? search(q, who) : null;
    const searchBox = `<div class="agh-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="agh-q" type="search" autocomplete="off" placeholder="What do you need help with?" aria-label="Search help" value="${esc(q || '')}"></div>`;
    const tabs = (MODE === 'page' || isTeacherPage()) ? `<div class="agh-tabs" role="group" aria-label="Help for"><button type="button" data-agh-who="teacher" aria-pressed="${who === 'teacher'}">For teachers</button><button type="button" data-agh-who="student" aria-pressed="${who === 'student'}">For students</button></div>` : '';
    if (results) {
        const body = results.length
            ? `<p class="agh-k">${results.length} result${results.length === 1 ? '' : 's'}</p><ul class="agh-list">${results.map((a) => item(a, true)).join('')}</ul>`
            : `<div class="agh-empty"><b>No answer for that yet.</b> We've noted it, so we know to write one. ${canMessage() ? `Meanwhile, ${MODE === 'page' ? '<a class="agh-link" href="/for-teachers/#message" data-agh-stuck="search">message us</a>' : '<button class="agh-link" type="button" data-agh-stuck="search">message us</button>'} and we'll help.` : ASK_TEACHER}</div>`;
        return searchBox + body;
    }
    let onPage = '';
    if (MODE === 'panel') {
        const ids = (ON_VIEW[who] || {})[currentView()] || [];
        if (ids.length) onPage = `<p class="agh-k">On this page</p><ul class="agh-list">${ids.map((id) => BY_ID.get(id)).filter(Boolean).map((a) => item(a)).join('')}</ul>`;
    }
    const groups = GROUPS[who].map((g) => {
        // On /help/ the policies are everyone's, whole, under either tab.
        const isPolicies = MODE === 'page' && g === POLICY_GROUP;
        const list = ARTICLES.filter((a) => a.group === g && (isPolicies || isFor(a, who)));
        const intro = isPolicies ? '<p class="agh-policies">The rules we keep, in plain English. The full legal versions are the <a href="/privacy.html">Privacy Policy</a> and the <a href="/terms.html">Terms</a>. Principal or IT? <a href="/for-schools/">One page has your answers</a>.</p>' : '';
        return list.length ? `<div class="agh-grp">${MODE === 'page' ? `<h2${isPolicies ? ' id="policies" tabindex="-1"' : ''}>${esc(g)}</h2>${intro}` : `<p class="agh-k">${esc(g)}</p>`}<ul class="agh-list">${list.map((a) => item(a)).join('')}</ul></div>` : '';
    }).join('');
    return searchBox + tabs + onPage + (MODE === 'page' ? `<div class="agh-cols">${groups}</div>` : groups);
}

/* ================= state shared by both modes ================= */
const S = { who: 'teacher', q: '', article: null, openedAt: 0, visibleMs: 0, lastVis: 0, maxScroll: 0 };
function scroller() { return MODE === 'page' ? document.scrollingElement : document.querySelector('.agh-pb'); }
function startRead(id) { S.article = id; S.openedAt = Date.now(); S.visibleMs = 0; S.lastVis = document.visibilityState === 'visible' ? Date.now() : 0; S.maxScroll = 0; }
function endRead() {
    if (!S.article) return;
    if (S.lastVis) S.visibleMs += Date.now() - S.lastVis;
    track('help_read', { article: S.article, secs: Math.round(S.visibleMs / 1000), scroll: Math.round(S.maxScroll * 100) });
    S.article = null;
}
document.addEventListener('visibilitychange', () => {
    if (!S.article) return;
    if (document.visibilityState === 'hidden') { if (S.lastVis) S.visibleMs += Date.now() - S.lastVis; S.lastVis = 0; }
    else S.lastVis = Date.now();
});
window.addEventListener('pagehide', endRead);
function onScroll() {
    const el = scroller(); if (!el || !S.article) return;
    const max = el.scrollHeight - el.clientHeight;
    S.maxScroll = Math.max(S.maxScroll, max > 0 ? el.scrollTop / max : 1);
}
let searchTimer = null;
function searched(q) {
    clearTimeout(searchTimer);
    if (!q.trim()) return;
    searchTimer = setTimeout(() => {
        const n = search(q, S.who).length;
        const teacher = MODE === 'panel' && isTeacherPage();
        track('help_search', teacher ? { q: cleanQuery(q), results: n, found: n > 0 } : { results: n, found: n > 0 });
    }, 900);
}
function openArticle(id, source) {
    const a = BY_ID.get(id); if (!a) return;
    endRead();
    if (a.who !== 'any') S.who = a.who;
    track('help_article', { article: id, source: source || 'browse' });
    remember(a.success, id, 'article');
    startRead(id);
    render(articleHTML(a));
    const sc = scroller(); if (sc) sc.scrollTop = 0;
    focusIn('.agh-art h3');
}
// /help/ redraws its body in place, which drops keyboard and screen reader focus: put it on what was
// just opened. (The panel keeps focus to itself: cycle().)
function focusIn(sel) {
    if (MODE !== 'page') return;
    const el = PAGE.querySelector(sel); if (!el) return;
    if (!el.matches(FOCUSABLE)) el.tabIndex = -1;
    el.focus({ preventScroll: true });
}
function goHome() { endRead(); render(homeHTML(S.who, S.q)); }
function render(html) {
    const host = MODE === 'page' ? PAGE.querySelector('#agh-body') : document.querySelector('.agh-pb');
    if (!host) return;
    host.innerHTML = html;
    const inp = host.querySelector('#agh-q');
    if (inp) inp.addEventListener('input', () => { S.q = inp.value; const pos = inp.selectionStart; render(homeHTML(S.who, S.q)); const again = host.querySelector('#agh-q'); again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) {} searched(S.q); });
}

/* ================= clicks inside help (both modes) ================= */
document.addEventListener('click', (e) => {
    const inHelp = e.target.closest('.agh-panel, #agh-page');
    if (!inHelp) return;
    const art = e.target.closest('[data-agh-art]');
    if (art) { e.preventDefault(); const src = art.closest('.agh-list') && S.q ? 'search' : (art.closest('.agh-list') && art.closest('.agh-list').previousElementSibling && /On this page/.test(art.closest('.agh-list').previousElementSibling.textContent) ? 'on-this-page' : 'browse'); if (MODE === 'page') history.pushState(null, '', `#a/${art.dataset.aghArt}`); openArticle(art.dataset.aghArt, src); return; }
    if (e.target.closest('[data-agh-home]')) { e.preventDefault(); if (MODE === 'page') history.pushState(null, '', '#'); goHome(); focusIn('h1'); return; }
    const w = e.target.closest('[data-agh-who]');
    if (w) { S.who = w.dataset.aghWho; S.q = ''; goHome(); focusIn(`[data-agh-who="${S.who}"]`); return; }
    const v = e.target.closest('[data-agh-vote]');
    if (v) { const id = (e.target.closest('[data-agh-current]') || {}).dataset; track('help_vote', { article: id && id.aghCurrent, vote: v.dataset.aghVote }); $vote(v.dataset.aghVote); return; }
    const st = e.target.closest('[data-agh-stuck]');
    if (st) { track('help_stuck', { article: st.dataset.aghStuck }); if (MODE === 'panel') { e.preventDefault(); closePanel(); doShortcut('open-comms'); } return; }
    const t = e.target.closest('[data-agh-tour]');
    if (t) { e.preventDefault(); closePanel(); startTour(t.dataset.aghTour, 'article'); return; }
    const d = e.target.closest('[data-agh-do]');
    if (d) { e.preventDefault(); const cur = e.target.closest('[data-agh-current]'); doShortcut(d.dataset.aghDo, cur && cur.dataset.aghCurrent); return; }
});
function $vote(v) {
    const box = document.getElementById('agh-vote'); if (!box) return;
    box.innerHTML = v === 'up' ? '<span class="agh-toast">Thanks! Glad it helped.</span>' : '<span class="agh-toast">Thanks for telling us. We\'ll make this one clearer.</span>';
}

/* ================= shortcuts: things that change nothing ================= */
// `click` is one selector or a list pressed in turn (open the class pill, then its Copy).
function doShortcut(id, fromArticle) {
    const s = SHORTCUTS[id]; if (!s) return;
    track('help_shortcut', { shortcut: id, article: fromArticle || null });
    closePanel();
    if (s.call) { if (typeof window[s.call] === 'function') window[s.call](); return; }
    if (s.view && currentView() !== s.view) { location.hash = s.view; }
    const clicks = [].concat(s.click || []);
    let i = 0, tries = 0;
    const go = () => {
        if (i >= clicks.length) return;
        const el = firstVisible(clicks[i]);
        if (el) { el.click(); i += 1; tries = 0; setTimeout(go, 120); } else if (++tries < 40) setTimeout(go, 150);
    };
    setTimeout(go, s.view ? 200 : 0);
}

/* ================= the panel (dashboard) ================= */
let panelEl = null, scrimEl = null, opener = null;
function openPanel(articleId) {
    if (panelEl) { if (articleId) openArticle(articleId, 'link'); return; }
    opener = document.activeElement;
    S.who = isTeacherPage() ? 'teacher' : 'student';
    scrimEl = document.createElement('div'); scrimEl.className = 'agh-scrim'; scrimEl.addEventListener('click', closePanel);
    panelEl = document.createElement('aside'); panelEl.className = 'agh-panel'; panelEl.setAttribute('role', 'dialog'); panelEl.setAttribute('aria-modal', 'true'); panelEl.setAttribute('aria-labelledby', 'agh-title');
    panelEl.innerHTML = `<div class="agh-ph"><h2 id="agh-title">Help on this page</h2><button class="agh-x" type="button" aria-label="Close help">×</button></div>
        <div class="agh-pb"></div>
        <div class="agh-pf"><a href="/help/" target="_blank" rel="noopener">Open the Help Center ↗</a>${canMessage() ? '<button class="agh-link" type="button" data-agh-stuck="panel">Still stuck? Message us</button>' : ASK_TEACHER}</div>`;
    document.body.append(scrimEl, panelEl);
    panelEl.querySelector('.agh-x').addEventListener('click', closePanel);
    panelEl.querySelector('.agh-pb').addEventListener('scroll', onScroll, { passive: true });
    track('help_open', {});
    if (articleId) openArticle(articleId, 'link'); else goHome();
    const f = panelEl.querySelector('#agh-q') || panelEl.querySelector('.agh-x'); if (f) f.focus();
}
function closePanel() {
    if (!panelEl) return;
    endRead();
    panelEl.remove(); scrimEl.remove(); panelEl = scrimEl = null;
    if (opener && document.contains(opener)) opener.focus();
}
// Keyboard, in the capture phase so the page's own Esc (closing a menu or a dialog) waits:
// Esc closes the panel or exits the tour; Tab stays inside the panel, or inside the tour
// (its card and what it rings).
function cycle(e, list) {
    if (!list.length) return;
    const i = list.indexOf(document.activeElement);
    if (i === -1) {
        // Inside what the tour rings (a menu, say), Tab moves on its own.
        if (TOUR.card && !TOUR.card.contains(document.activeElement) && tourZone().some((z) => z.contains(document.activeElement))) return;
        e.preventDefault(); list[e.shiftKey ? list.length - 1 : 0].focus(); return;
    }
    e.preventDefault();
    list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length].focus();
}
// What a tour step lets the person reach: what it rings, what it waits for them to press,
// and the menu or sheet those sit in.
function tourZone() {
    if (!TOUR.card || !TOUR.id || !TOUR.active) return [];
    // Inside a dialog (or closing it), the whole dialog is the person's to use.
    if ((TOUR.mode === 'inside' || TOUR.mode === 'close') && topModal()) return [topModal()];
    const st = TOURS[TOUR.id].steps[TOUR.idx];
    return allVisible([].concat(st.target || [], st.click || [])).map((el) => el.closest('[role="menu"], .sc-acct, dialog, .overlay') || el);
}
window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (panelEl) { e.preventDefault(); e.stopImmediatePropagation(); closePanel(); return; }
        // In (or closing) a dialog, Esc is the dialog's: it closes the sheet or the page.
        if (TOUR.active && (TOUR.mode === 'inside' || TOUR.mode === 'close') && topModal()) return;
        if (TOUR.card && !TOUR.card.hidden) { e.preventDefault(); e.stopImmediatePropagation(); endTour(TOUR.active ? 'exit' : 'closed'); }
        return;
    }
    if (e.key !== 'Tab') return;
    if (panelEl) { cycle(e, [...panelEl.querySelectorAll(FOCUSABLE)].filter(visible)); return; }
    if (TOUR.card && !TOUR.card.hidden) {
        const zone = tourZone().flatMap((z) => (z.matches(FOCUSABLE) ? [z] : [...z.querySelectorAll(FOCUSABLE)])).filter(visible);
        cycle(e, [...new Set([...zone, ...TOUR.card.querySelectorAll(FOCUSABLE)])]);
    }
}, true);

/* ================= tours: a ring on the real button, a card that says what to do ================= */
const TOUR = { active: false, id: null, idx: 0, timer: null, ring: null, card: null, missT: 0, lastStepAt: 0, src: '', mode: 'normal', paused: false, assigned: false, seen: null };
function startTour(id, src) {
    const t = TOURS[id]; if (!t || t.who === 'owner') return;   // BI1: Insider's own tour runs only in Insider
    if (TOUR.active) endTour('replaced');
    if (pointing()) stopPoint('tour');
    Object.assign(TOUR, { active: true, id, idx: 0, src: src || 'article', missT: 0, lastStepAt: Date.now(), mode: 'normal', paused: false, assigned: false, seen: new Set([1]) });
    remember((BY_ID.get(t.article) || {}).success, t.article, 'tour');
    TOUR.ring = document.createElement('div'); TOUR.ring.className = 'agh-ring'; TOUR.ring.hidden = true;
    TOUR.card = document.createElement('div'); TOUR.card.className = 'agh-tcard'; TOUR.card.setAttribute('role', 'dialog'); TOUR.card.setAttribute('aria-live', 'polite'); TOUR.card.setAttribute('aria-label', `Tour: ${t.title}`); TOUR.card.tabIndex = -1;
    document.body.append(TOUR.ring, TOUR.card);
    TOUR.card.addEventListener('click', onCardClick);
    track('help_tour', { tour: id, event: 'start', step: 1, source: TOUR.src });
    if (t.who === 'student' && t.steps[0].already === 'saved' && window.agDash && window.agDash.saveState) { finishTour('already'); TOUR.card.focus(); return; }
    drawStep();
    TOUR.card.focus();
    TOUR.timer = setInterval(tick, 250);
}
// A step can also be a plain "look at this" (WL1): `title` (a heading line), `next` (a button
// that moves on) and `actions` (its last buttons: { label, href } goes there, { label, end: true }
// ends the tour). A step with actions has no Exit button: its actions are the ways out.
function drawStep(note) {
    const t = TOURS[TOUR.id], st = t.steps[TOUR.idx];
    TOUR.drawn = TOUR.paused ? 'paused' : TOUR.mode;
    if (TOUR.paused) {
        // Paused (the person stepped away, as the step invited): no Back, no Next, one way out.
        const text = st.pause.text.replace('{n}', TOUR.idx + 1).replace('{of}', t.steps.length);
        TOUR.card.innerHTML = `<div class="agh-tk">${esc(t.title)} · Paused</div>
        <div>${md(text)}</div>
        <div class="agh-tr"><span class="sp"></span><button class="agh-btn ghost" type="button" data-agh-t="exit" style="min-height:38px">Exit tour</button></div>`;
        position();
        return;
    }
    const sub = TOUR.mode === 'inside' ? st.inside : TOUR.mode === 'close' ? (st.close || CLOSE_FIRST) : null;
    const acts = (st.actions || []).map((a, k) => (a.href
        ? `<a class="agh-btn${a.teal ? ' teal' : ''}" href="${esc(a.href)}" data-agh-act="${k}" style="min-height:44px">${esc(a.label)}</a>`
        : `<button class="agh-btn ghost" type="button" data-agh-act="${k}" style="min-height:44px">${esc(a.label)}</button>`)).join('');
    TOUR.card.innerHTML = `<div class="agh-tk">${esc(t.title)} · Step ${TOUR.idx + 1} of ${t.steps.length}</div>
        ${st.title ? `<div class="agh-tt"><b>${esc(st.title)}</b></div>` : ''}
        <div>${md(sub ? sub.text : st.text)}</div>
        ${note ? `<div class="agh-nq">${esc(note)}</div>` : ''}
        ${st.mine && TOUR.mode !== 'close' ? '<div class="agh-mine">This one\'s yours to press.</div>' : ''}
        <div class="agh-tr">${TOUR.idx ? '<button class="agh-link" type="button" data-agh-t="back">Back</button>' : ''}<span class="sp"></span>${st.skip ? `<button class="agh-link" type="button" data-agh-t="skip">${esc(st.skip)}</button>` : ''}${acts || '<button class="agh-btn ghost" type="button" data-agh-t="exit" style="min-height:38px">Exit tour</button>'}${st.next ? `<button class="agh-btn" type="button" data-agh-t="next" style="min-height:38px">${esc(st.next)}</button>` : ''}</div>`;
    position();
}
// When a step's target is under a dialog that declares neither `inside` nor `close` for it.
const CLOSE_FIRST = { text: 'Close this window first, then carry on.' };
// The close control of an open dialog: what the page marks as one, else its first "Close" button.
const closeControl = (dlg, sel) => {
    for (const one of [].concat(sel || [], '[data-close]', '[data-asclose]', 'button[aria-label="Close"]', 'button[aria-label^="Close"]')) {
        const el = [...dlg.querySelectorAll(one)].find(visible); if (el) return el;
    }
    return null;
};
// Where the step stands now: 'paused', 'normal', 'inside' (done in the open dialog), or
// 'close' (the open dialog has to close first).
function stepMode(st) {
    if (st.pause && PAUSE[st.pause.when] && PAUSE[st.pause.when]()) return 'paused';
    const modal = topModal();
    if (!modal) return 'normal';
    const el = firstVisible(st.target);
    if (el && modal.contains(el)) return 'normal';
    if (st.inside && modal.matches(st.inside.dialog)) return 'inside';
    if (st.close && modal.matches(st.close.dialog)) return 'close';
    // Something else is open over the target (it exists, under the dialog): close it first.
    let exists = false; try { exists = !!document.querySelector([].concat(st.target).join(', ')); } catch (e) { /* bad selector */ }
    return exists ? 'close' : 'normal';
}
// Keep the ring and the card on top: inside the open modal dialog, if there is one. A step
// done inside the dialog docks the card in it (`inside.dock`: at the top of its scrolling
// body, in the flow), so it sits beside the controls and covers none of them.
function host() {
    const h = topModal() || document.body;
    if (!TOUR.card) return;
    const st = TOUR.id && TOURS[TOUR.id].steps[TOUR.idx];
    const dock = TOUR.mode === 'inside' && st && st.inside && st.inside.dock && h !== document.body ? h.querySelector(st.inside.dock) : null;
    const had = TOUR.card.contains(document.activeElement);
    if (TOUR.ring.parentNode !== h) h.append(TOUR.ring);
    if (dock) { if (TOUR.card.parentNode !== dock || dock.firstElementChild !== TOUR.card) dock.prepend(TOUR.card); }
    else if (TOUR.card.parentNode !== h) h.append(TOUR.card);
    TOUR.card.classList.toggle('agh-docked', !!dock);
    if (dock) TOUR.card.style.top = '';
    if (had && !TOUR.card.contains(document.activeElement)) TOUR.card.focus();
}
// The card goes where it covers nothing it points at: above when the ring is in the lower
// half (a phone's bottom tab bar), below otherwise; with no ring, above on a phone.
// A card at the top sits under the dashboard's top bar, never over it (AA-127: on a phone the
// paused card covered "Back to teacher view", the one thing it tells the person to press).
function placeCard(r) {
    const up = r ? (r.top + r.height / 2) > innerHeight / 2 : innerWidth <= 640;
    TOUR.card.classList.toggle('agh-up', up);
    const bar = !topModal() && document.getElementById('sc-top');
    const below = up && bar && visible(bar) ? Math.round(bar.getBoundingClientRect().bottom) + 8 : 0;
    TOUR.card.style.top = below > 16 ? below + 'px' : '';
}
function ringOn(el) {
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) el.scrollIntoView({ block: 'center' });
    const r2 = el.getBoundingClientRect();
    Object.assign(TOUR.ring.style, { left: (r2.left - 6) + 'px', top: (r2.top - 6) + 'px', width: (r2.width + 12) + 'px', height: (r2.height + 12) + 'px' });
    TOUR.ring.hidden = false;
    return r2;
}
// The card is never hidden while the tour runs (AA-127): under a dialog it moves into it.
function position() {
    host();
    TOUR.card.hidden = false;
    const st = TOURS[TOUR.id].steps[TOUR.idx];
    if (TOUR.paused) { TOUR.ring.hidden = true; placeCard(null); return null; }
    const modal = topModal();
    if (TOUR.mode === 'inside' || TOUR.mode === 'close') {
        const sub = TOUR.mode === 'inside' ? st.inside : (st.close || {});
        const el = modal && (TOUR.mode === 'inside' ? [...modal.querySelectorAll(sub.target || '')].find(visible) : closeControl(modal, sub.target));
        if (!el) { TOUR.ring.hidden = true; placeCard(null); return null; }
        const r = ringOn(el);
        if (!TOUR.card.classList.contains('agh-docked')) placeCard(r);
        return el;
    }
    const el = firstVisible(st.target);
    if (!el) { TOUR.ring.hidden = true; placeCard(null); return null; }
    placeCard(ringOn(el));
    return el;
}
// Pause conditions, by name (help-data.js `pause.when`).
const PAUSE = {
    // TS1's "See it as a student": the aa_asstu flag is set and the Showcase draws the student face.
    asStudent: () => { let f = false; try { f = sessionStorage.getItem('aa_asstu') === '1'; } catch (e) { /* storage blocked */ } return f && !isTeacherPage(); },
};
const DONE = {
    ticked: () => !!document.querySelector('[data-tick]:checked'),
    // The dashboard announced a saved assignment ('ag:track' content_assigned) during this step.
    assigned: () => TOUR.assigned,
};
window.addEventListener('ag:track', (e) => { if (TOUR.active && e.detail && e.detail.name === 'content_assigned') TOUR.assigned = true; });
function tick() {
    if (!TOUR.active) return;
    const st = TOURS[TOUR.id].steps[TOUR.idx];
    // Paused, or the step moved into (or behind) a dialog: redraw the card for it. A pause and
    // its resume are recorded (help_tour 'pause' / 'resume'), and the miss note never shows.
    const mode = stepMode(st);
    const paused = mode === 'paused';
    if (paused !== TOUR.paused) {
        TOUR.paused = paused;
        track('help_tour', { tour: TOUR.id, event: paused ? 'pause' : 'resume', step: TOUR.idx + 1 });
        TOUR.missT = 0; TOUR.lastStepAt = Date.now();
    }
    if (!paused) TOUR.mode = mode;
    if (TOUR.drawn !== (paused ? 'paused' : TOUR.mode)) { TOUR.drawn = paused ? 'paused' : TOUR.mode; drawStep(); }
    if (paused) { position(); return; }
    const el = position();
    if (st.done && DONE[st.done] && DONE[st.done]()) { next(); return; }
    if (!el && st.empty && Date.now() - TOUR.lastStepAt > 2500 && currentView() === 'students' && !document.querySelector('[data-tick]')) { finishTour('empty', st.empty); return; }
    if (!el && TOUR.mode === 'normal' && Date.now() - TOUR.lastStepAt > 4000 && !TOUR.missT) { TOUR.missT = 1; drawStep(st.miss || 'Can\'t see it? Close anything that\'s open, and make sure you\'re on your dashboard.'); }
}
function next() {
    const t = TOURS[TOUR.id];
    TOUR.idx += 1; TOUR.missT = 0; TOUR.lastStepAt = Date.now(); TOUR.assigned = false;
    if (TOUR.idx >= t.steps.length) { finishTour('done'); return; }
    track('help_tour', { tour: TOUR.id, event: 'step', step: TOUR.idx + 1 });
    TOUR.seen.add(TOUR.idx + 1);
    TOUR.mode = stepMode(t.steps[TOUR.idx]); if (TOUR.mode === 'paused') TOUR.mode = 'normal';
    drawStep();
}
function finishTour(how, msg) {
    const t = TOURS[TOUR.id];
    // AA-127: a finish always follows its last step's event in the record, so Insider's
    // funnel can never show Finished above the last step.
    if (how === 'done' && TOUR.seen && !TOUR.seen.has(t.steps.length)) track('help_tour', { tour: TOUR.id, event: 'step', step: t.steps.length });
    track('help_tour', { tour: TOUR.id, event: how, step: Math.min(TOUR.idx + 1, t.steps.length) });
    clearInterval(TOUR.timer); TOUR.ring.hidden = true; TOUR.card.hidden = false; TOUR.card.classList.remove('agh-docked');
    if (TOUR.card.parentNode !== (topModal() || document.body)) (topModal() || document.body).append(TOUR.card);
    const text = how === 'done' ? t.doneText : how === 'already' ? 'You\'re already saved ✓. Your save code is in **My profile** (press your initial at the top right).' : msg;
    TOUR.card.innerHTML = `<div class="agh-tk">${esc(t.title)}${how === 'done' ? ' · Done ✓' : ''}</div><div>${md(text || '')}</div><div class="agh-tr"><span class="sp"></span><button class="agh-btn" type="button" data-agh-t="close" style="min-height:38px">Close</button></div>`;
    TOUR.active = false;
    const c = TOUR.card.querySelector('[data-agh-t="close"]'); if (c) c.focus();
}
function endTour(how) {
    if (TOUR.id && TOUR.active) track('help_tour', { tour: TOUR.id, event: how || 'exit', step: TOUR.idx + 1 });
    clearInterval(TOUR.timer);
    const hadFocus = TOUR.card && TOUR.card.contains(document.activeElement);
    if (TOUR.ring) TOUR.ring.remove(); if (TOUR.card) TOUR.card.remove();
    Object.assign(TOUR, { active: false, ring: null, card: null, paused: false, mode: 'normal' });
    // Focus goes back to the ? button (or the page's main region) rather than the void.
    if (hadFocus) { const back = firstVisible(['#sc-help', '#sc-main']); if (back) back.focus(); }
}
function onCardClick(e) {
    const act = e.target.closest('[data-agh-act]');
    if (act) {
        const a = (TOURS[TOUR.id].steps[TOUR.idx].actions || [])[+act.dataset.aghAct];
        if (!a) return;
        const nSteps = TOURS[TOUR.id].steps.length;
        if (TOUR.seen && !TOUR.seen.has(nSteps)) track('help_tour', { tour: TOUR.id, event: 'step', step: nSteps });
        track('help_tour', { tour: TOUR.id, event: 'done', step: TOUR.idx + 1 });
        TOUR.active = false;
        // A link goes where it points (the tour is over); "end" just closes the card.
        if (!a.href) endTour('done');
        return;
    }
    const b = e.target.closest('[data-agh-t]'); if (!b) return;
    const k = b.dataset.aghT;
    if (k === 'exit') endTour('exit');
    else if (k === 'close') endTour('closed');
    else if (k === 'next') next();
    else if (k === 'back') { TOUR.idx = Math.max(0, TOUR.idx - 1); TOUR.lastStepAt = Date.now(); TOUR.missT = 0; TOUR.assigned = false; TOUR.mode = stepMode(TOURS[TOUR.id].steps[TOUR.idx]); if (TOUR.mode === 'paused') TOUR.mode = 'normal'; drawStep(); }
    else if (k === 'skip') { track('help_tour', { tour: TOUR.id, event: 'skip', step: TOUR.idx + 1 }); next(); }
}
// The person does the step: a click on what the step asks for moves the tour on.
document.addEventListener('click', (e) => {
    if (!TOUR.active || e.target.closest('.agh-tcard, .agh-panel')) return;
    // Paused, or the step is being done in (or by closing) a dialog: nothing there is a miss.
    if (TOUR.paused) return;
    if (TOUR.mode !== 'normal' && topModal() && topModal().contains(e.target)) return;
    const st = TOURS[TOUR.id].steps[TOUR.idx];
    if ((st.click || []).some((sel) => e.target.closest(sel))) { setTimeout(next, 120); return; }
    // Pressing what's ringed (opening the class pill, say), using its menu, or anything the
    // step lists in `also` (ticking one more student) isn't a miss.
    if ((st.also || []).some((sel) => e.target.closest(sel))) return;
    // A "look at this" step (next / actions) asks nothing of the page: no "Not quite".
    if (st.next || st.actions) return;
    if (tourZone().some((z) => z.contains(e.target)) || allVisible(st.target).some((el) => el.contains(e.target))) return;
    if (!st.done && firstVisible(st.target)) { TOUR.missT = 2; drawStep('Not quite. Look for the ring.'); }
}, true);
window.addEventListener('resize', () => { if (TOUR.active) position(); });

/* ================= start-up ================= */
if (MODE === 'page') {
    PAGE.innerHTML = `<h1>How can we help?</h1><p class="agh-lede">Short answers for teachers and students. Teachers: stuck on something that's not here? <a class="agh-link" href="/for-teachers/#message">Message us</a> and we'll write it.</p><div id="agh-body"></div>`;
    const params = new URLSearchParams(location.search);
    S.who = params.get('for') === 'student' ? 'student' : 'teacher';
    const route = () => {
        // /policies/ redirects here as /help/?policies and the browser keeps the old anchor, so
        // /policies/#pro-billing arrives as /help/?policies#pro-billing (AA-191). Those anchors are
        // article ids; the address becomes the one to share from now on.
        const old = BY_ID.get(location.hash.slice(1));
        const fromPolicies = new URLSearchParams(location.search).has('policies');
        if (old && old.group === POLICY_GROUP) history.replaceState(null, '', `/help/#a/${old.id}`);
        else if (fromPolicies) history.replaceState(null, '', '/help/#policies');
        const m = location.hash.match(/^#a\/([a-z0-9-]+)/);
        if (m && BY_ID.has(m[1])) { openArticle(m[1], 'link'); return; }
        goHome();
        if (location.hash === '#policies') { focusIn('#policies'); PAGE.querySelector('#policies').scrollIntoView(); }
    };
    window.addEventListener('popstate', route);
    window.addEventListener('scroll', onScroll, { passive: true });
    route();
    track('help_open', {});
} else {
    // The ? button is the Showcase's (#sc-help, next to Comms in the top bar): showcase.js
    // calls window.AgHelp.open(). Students also have Help in their avatar menu.
    // Links from /help/: ?help-tour=<id> starts a tour, ?help-do=<id> runs a shortcut, ?help=<article> opens one.
    const params = new URLSearchParams(location.search);
    const tourId = params.get('help-tour'), doId = params.get('help-do'), artId = params.get('help');
    if (tourId || doId || artId) {
        const strip = () => { const u = new URL(location.href); ['help-tour', 'help-do', 'help'].forEach((k) => u.searchParams.delete(k)); history.replaceState(null, '', u.pathname + u.search + u.hash); };
        let tries = 0;
        const ready = () => {
            const t = tourId && TOURS[tourId];
            const teacherReady = isTeacherPage() && !!(window.agTeacher && window.agTeacher.ready);
            // A tour marked `preview` (WL1's teacher tour) runs in a teacher preview too.
            const needTeacher = (t && t.who === 'teacher' && !t.preview) || (doId && SHORTCUTS[doId] && SHORTCUTS[doId].who === 'teacher');
            const meReady = !!(window.agDash && window.agDash.ready) && !!document.getElementById('sc-help');
            if ((needTeacher ? teacherReady : meReady) || ++tries > 60) {
                strip();
                if (t) { if (needTeacher && !teacherReady) { openPanel(t.article); return; } startTour(tourId, 'help-page'); }
                else if (doId) doShortcut(doId, 'help-page');
                else if (artId) openPanel(artId);
                return;
            }
            setTimeout(ready, 250);
        };
        ready();
    }
}
/* ================= the Next step card's pointer and its events (AA-132) ================= */
// ns_step: { step: 'try'|'class'|'code'|'assign'|'results', event: 'show'|'go'|'done'|'later' }.
// A teacher's only: never recorded from a student's face (or a teacher's student view).
const NS_STEPS = ['try', 'class', 'code', 'assign', 'results'], NS_EVENTS = ['show', 'go', 'done', 'later'];
function nsStep(step, event) {
    if (MODE !== 'panel' || !isTeacherPage() || !NS_STEPS.includes(step) || !NS_EVENTS.includes(event)) return;
    track('ns_step', { step, event });
}
/* ================= dashboard search's events (AA-160, SR1) ================= */
// search_open, search_result_click, search_no_results, suggest_click, from /dashboard/search.js.
// Cleaned again here by search-core.js eventMeta(): from anyone but a teacher's face, never the
// query. A teacher's search_no_results keeps it (80 characters at most, emails and long numbers
// masked), as help_search does.
function searchEvent(name, meta) {
    if (MODE !== 'panel') return;
    const m = searchEventMeta(name, meta || {}, { teacher: isTeacherPage() });
    if (m) track(name, m);
}
window.AgHelp = { open: openPanel, tour: startTour, point, stopPoint, pointing, nsStep, searchEvent };
