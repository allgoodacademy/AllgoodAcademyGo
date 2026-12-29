// Shared learning-analytics telemetry for every Allgood Academy module.
//
// Load AFTER auth-core.js on any module page:
//   <script type="module" src="/js/telemetry.js"></script>
//
// then, from the module's own script, one call to describe the module and a
// handful of one-liners at the moments that matter:
//
//   window.Telemetry.init({ module: 'privacy-security', gameName: 'Privacy & Security', stepsTotal: 6 });
//   window.Telemetry.plan(18);                     // revise stepsTotal once the real total is known
//   window.Telemetry.step(3);                      // learner reached step/case/page 3 (1-indexed)
//   window.Telemetry.choice({ scenarioIndex, choiceIndex, score, effectiveness, category });
//   window.Telemetry.complete({ finalScore, percentage, rank, summary: { ... } });
//   window.Telemetry.summary({ correct, scenariosPlayed, categories });  // session-doc roll-up
//   window.Telemetry.restart();                    // replay in the same tab: new session doc
//   window.Telemetry.track('any_custom_event', { ...meta });
//
// Two flat, top-level Firestore collections are written (see firestore.rules #10/#11):
//
//   artifacts/{appId}/sessions/{sessionId}
//     One document per module visit. Holds the things Insider's Courses page needs to
//     compute time-on-task, drop-off, and completion rate WITHOUT scanning an event
//     log: uid, module, startedAt, lastSeenAt, activeMs (attention, not an open page —
//     see TIME ON SCREEN below), maxStep / stepsTotal, completed, device,
//     entry (dashboard / lab-hub / direct / external). It is rewritten in place at most
//     every 45 s while the tab is visible, so a 20-minute visit costs ~30 writes, not
//     hundreds. A hidden tab writes once, at the moment it is hidden, and then nothing
//     until it is visible again: lastSeenAt is the last moment the page was on screen. A module may
//     also attach a `summary` map (see summary() below) — that is where the four games
//     put the per-category roll-up a teacher's Mission Control roster reads back, since
//     the event stream itself is admin-only.
//
//   artifacts/{appId}/events/{autoId}
//     Append-only event stream: module_open, step, choice, module_complete, plus any
//     custom track() call. Every event carries uid, module, sessionId, step and a
//     small meta object. This is the raw material for trend lines and for any later
//     export to BigQuery / Looker Studio (see docs/insider-analytics.md).
//
// STREAMS. Every session and event carries a `stream`, which says which product the
// visit belongs to. It defaults to 'core' — the site's own funnel: the four games, the
// GoodBlocks, the Challenges, everything a Lab Pack report or a conversion rate is
// computed from. A module passing `stream` at init() opts OUT of that population.
//
// There is one such module today: Pattern Lab (stream: 'pattern-lab'), the free
// CogAT-style practice diagnostic. It is deliberately outside the funnel — its visitors
// arrive from search, not from the dashboard, and they are not on their way to a
// GoodBlock. Counting its sessions as game sessions would inflate "module visits" and
// deflate the game→GoodBlock conversion rate, which is the number the whole funnel
// thesis rests on. public/insider/index.html partitions non-'core' streams out of its
// data BEFORE it computes anything, so an excluded stream cannot leak into a metric by
// somebody forgetting a filter one page later.
//
// A stream is a reporting population, NOT a permission boundary and NOT a second pipe:
// the collections, the rules and the writes are identical. Adding one is a decision about
// which numbers a product belongs in, so add one deliberately — and tell Insider about it.
//
// Privacy: nothing here writes a name or email — only the uid already used by every
// other per-user collection, plus role/isGuest flags copied from the account so Insider
// can segment without a join (and isTest: true for an account an admin marked as a test
// account, so Insider can leave it out of every figure). Events are forwarded to Google Analytics only for a real
// (non-anonymous) account on a page that already loaded gtag — never for a student, who
// is always anonymous. See the COPPA note in docs/insider-analytics.md.
//
// WHEN A SESSION COUNTS. The session document is opened at the visitor's FIRST
// INTERACTION (first tap or keypress, a step() past step 1, a choice() or complete()), not on
// page load. Until 2026-11 a tap-to-power-up screen stood in front of every lesson and a
// session only began after it; content now renders immediately, and counting page loads
// would fill Insider with bounces. Gating on the first interaction keeps "a session" the
// same population on both sides of the cutover (docs/insider-analytics.md).
//
// TIME ON SCREEN (activeMs, AA-78). Visible time counts only while there is evidence of a
// person: an interaction (pointerdown, keydown, touchstart, wheel or scroll) in the last
// IDLE_MS, or audio playing (any <audio>/<video>, a detached new Audio() the page played, or
// speech synthesis). A lesson left open on a projector stops counting two minutes after the
// last touch. Opening the page counts as the first interaction, so reading the opening card
// before the first tap is counted (a page nobody touches never opens a session at all).
// While nothing counts, nothing is dirty, so an idle visible tab writes nothing either.
//
// THE REPORTING CONTRACT, v1 (AA-80, 2026-12-09; docs/insider-analytics.md §0).
//   - `schema: 1` on every session and event written from here, so a reader can tell the
//     rows written under this contract from the ones before it.
//   - `lastActionAt` on the session: the server time of the visit's last LEARNING ACTION,
//     a step past the first, an answer (choice), finishing (complete), or a custom event
//     named as one (ACTION_EVENT below: a prediction, an attempt, an explanation, a
//     transfer answer, a round, a gate locked in, a Real or Bait? call). Never set on load,
//     a sign-in or an open tab. It rides on the next session write (at most FLUSH_INTERVAL_MS
//     later), so it costs no extra writes. metrics.js lastActionMs() reads it.
//   - `meta` is cleaned to /js/event-meta.js (cleanMeta) before an event is written, so it
//     always matches what firestore.rules #11 accepts: one stray field is dropped with a
//     console warning, never the whole event.
//   - A module's row in public/data/modules-registry.json lists the events it sends
//     (`events`), its mastery rule (`mastery`) and its evidence map (`evidence`);
//     scripts/check-modules.js keeps `events` honest against the page.
//
// ONE VISIT, ONE SESSION DOC. The doc is opened once the visitor has engaged AND the
// account is known (handleUser), and only one open is ever in flight (state.opening).
// Before AA-80 a tap that landed while the account was still loading opened a doc, and the
// account arriving opened a second (`<id>_2`) before the first write had come back: the
// first stayed behind nearly empty and every later write went to the second.

import {
    doc, setDoc, addDoc, collection, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { cleanMeta } from './event-meta.js';
import { deviceOff } from './activity-off.js';

// The schema every session and event written here carries (the contract above).
const SCHEMA = 1;
// Custom events that are learning actions (they set the session's lastActionAt). The core
// ones (step past 1, choice, complete) are handled where they are sent.
const ACTION_EVENT = /(^|_)(prediction|attempt|explanation|transfer|round|gate_lock)$|^real_or_bait$/;

// The session doc is rewritten at most this often, and only when something changed
// (visible time, a step, a summary). A hidden tab changes nothing, so it writes nothing:
// its last write is the forced one at the moment it was hidden (AA-67).
const FLUSH_INTERVAL_MS = 45 * 1000;
const TICK_MS = 5 * 1000;              // how often active time is accumulated locally
const IDLE_MS = 2 * 60 * 1000;         // visible time stops counting this long after the last interaction
const INTERACTION_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll'];

const state = {
    configured: false,
    module: null,
    gameName: null,
    stream: 'core',       // reporting population — see the STREAMS note above
    stepsTotal: null,
    baseSessionId: null,
    sessionId: null,
    sessionSeq: 0,
    uid: null,
    account: null,        // { role, isGuest }
    accountReady: false,  // the account for state.uid has been read (never set on a failed read)
    sessionOpen: false,   // session doc exists for the current uid
    opening: null,        // the one in-flight openSession() write, if any
    actionPending: false, // a learning action not yet written as lastActionAt
    engaged: false,       // the visitor has interacted — see WHEN A SESSION COUNTS
    activeMs: 0,
    lastVisibleAt: null,
    lastInteractionAt: null,  // local only, never written: see TIME ON SCREEN
    lastFlushAt: 0,
    maxStep: 0,
    completed: false,
    dirty: false,
    pending: [],          // events queued before a signed-in user exists
    entry: null,
    source: {},
    device: null,
    flushing: false,
    summary: null,       // per-module end-of-session roll-up merged onto the session doc
};

function core() { return window.AuthCore || null; }

// --- ACTIVITY TRACKING OFF (AA-192, PO1): the one gate. A parent said no, on this browser (the
// button on /privacy.html, /js/activity-off.js) or for this account (users/{uid}.activityOff, set
// by an admin). Every Telemetry.* call stays safe and does nothing. Checked before every write,
// not once per page, so a switch turned on in another tab stops this one too.
//   - The account isn't read yet, or can't be: nothing is written; events wait in `pending`.
//   - Off: nothing is written and nothing waits.
// Finishing still works: complete() records the finish in module_progress (game-finish.js), which
// is progress, not activity.
const PENDING_MAX = 500;
function isOff() { return deviceOff() !== false || !!(state.account && state.account.activityOff === true); }
function mayWrite() { return !isOff() && state.accountReady; }

// The rules refused a write: the account may have been switched off since it was read.
let rechecking = false;
async function onRefused(e) {
    if (!e || e.code !== 'permission-denied' || rechecking || !state.uid) return;
    rechecking = true;
    try {
        const uid = state.uid, c = core();
        const acct = c && c.getAccount ? await c.getAccount(uid) : null;
        if (acct && acct.activityOff === true && state.uid === uid && state.account) { state.account.activityOff = true; state.pending = []; }
    } catch (err) { /* still unknown: the next refusal asks again */ } finally { rechecking = false; }
}

function detectEntry() {
    try {
        const params = new URLSearchParams(window.location.search);
        if (params.has('dashboard_uid')) return 'dashboard';
        const ref = document.referrer || '';
        if (!ref) return 'direct';
        const refUrl = new URL(ref);
        if (refUrl.host !== window.location.host) return 'external';
        if (refUrl.pathname === '/' || refUrl.pathname === '/index.html' || refUrl.pathname.startsWith('/dashboard')
            || ['/jsh/', '/educational-games/', '/simulations/'].includes(refUrl.pathname)) return 'dashboard';   // the dashboard's other addresses (AA-264)
        if (refUrl.pathname.startsWith('/jsh/digital-decisions-lab/') && refUrl.pathname.split('/').filter(Boolean).length === 2) return 'lab-hub';
        return 'site';
    } catch (e) {
        return 'unknown';
    }
}

// Where the visit came from: ?src=, utm_source/medium/campaign and the referrer's HOST,
// each sanitised to [a-z0-9._-] (max 40, else 'other'). The site nav records it once per
// visit in sessionStorage ('ag_src'); a page without the nav computes it here. Cookie-free,
// nothing personal. firestore.rules (sourceOk) enforces the same shape.
function detectSource() {
    const clean = (v) => { v = String(v || '').toLowerCase(); return /^[a-z0-9._-]{1,40}$/.test(v) ? v : (v ? 'other' : ''); };
    let o = null;
    try { o = JSON.parse(sessionStorage.getItem('ag_src') || 'null'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') {
        const q = new URLSearchParams(window.location.search);
        let refHost = '';
        try { const h = document.referrer ? new URL(document.referrer).host : ''; refHost = h && h !== window.location.host ? clean(h) : ''; } catch (e) { refHost = ''; }
        o = { src: clean(q.get('src')), utmSource: clean(q.get('utm_source')), utmMedium: clean(q.get('utm_medium')), utmCampaign: clean(q.get('utm_campaign')), refHost };
        try { sessionStorage.setItem('ag_src', JSON.stringify(o)); } catch (e) { /* storage blocked */ }
    }
    const out = {};
    for (const k of ['src', 'utmSource', 'utmMedium', 'utmCampaign', 'refHost']) {
        const v = clean(o[k]);
        if (v) out[k] = v;
    }
    return out;
}

function detectDevice() {
    const ua = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(ua)) return 'tablet';
    if (/Mobi|Android|iPhone/i.test(ua)) return 'mobile';
    return 'desktop';
}

function newSessionId() {
    // Reuse the module's own window.sessionId when it has one, so game_scores/{sessionId}
    // and sessions/{sessionId} line up one-to-one for the same visit.
    if (!state.baseSessionId) {
        state.baseSessionId = window.sessionId || ('session_' + Date.now() + '_' + Math.floor(Math.random() * 1000));
    }
    state.sessionSeq += 1;
    return state.sessionSeq === 1 ? state.baseSessionId : `${state.baseSessionId}_${state.sessionSeq}`;
}

function sessionRef() {
    const c = core();
    return doc(c.db, 'artifacts', c.appId, 'sessions', state.sessionId);
}

function eventsCol() {
    const c = core();
    return collection(c.db, 'artifacts', c.appId, 'events');
}

function accountFlags() {
    const a = state.account || {};
    return {
        role: a.role || 'student',
        isGuest: !!a.isGuest,
        // Only ever present as true: a test account (marked in Insider > Users).
        ...(a.isTest === true ? { isTest: true } : {}),
    };
}

// Opens the visit's session doc. Single-flight: while one open is in flight every other
// caller gets the same promise, so one visit can never write two docs (see ONE VISIT above).
function openSession() {
    if (!mayWrite()) return Promise.resolve();
    if (!state.uid || !state.configured || !state.engaged || !state.accountReady || state.sessionOpen) return Promise.resolve();
    if (state.opening) return state.opening;
    const uid = state.uid;
    state.sessionId = newSessionId();
    const ref = sessionRef();
    const action = takeAction();
    state.opening = (async () => {
        try {
            await setDoc(ref, sessionFields(action));
            // A uid that changed meanwhile gets its own doc (handleUser); this one is done.
            if (state.uid === uid) {
                state.sessionOpen = true;
                state.lastFlushAt = Date.now();
            }
        } catch (e) {
            if (action) state.actionPending = true;
            console.warn('[Telemetry] could not open session doc', e);
            onRefused(e);
        } finally {
            state.opening = null;
        }
    })();
    return state.opening;
}

function sessionFields(action) {
    return {
        schema: SCHEMA,
        uid: state.uid,
        ...accountFlags(),
        module: state.module,
        gameName: state.gameName,
        stream: state.stream,
        sessionId: state.sessionId,
        stepsTotal: state.stepsTotal,
        startedAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
        activeMs: state.activeMs,
        maxStep: state.maxStep,
        completed: state.completed,
        device: state.device,
        entry: state.entry,
        source: state.source,
        ...(action ? { lastActionAt: serverTimestamp() } : {}),
        ...(state.summary ? { summary: state.summary } : {}),
    };
}

// A learning action happened: the next session write carries lastActionAt.
function noteAction() {
    state.actionPending = true;
    state.dirty = true;
}
// Claimed by the write about to carry it (put back if that write fails), so an action that
// lands while the write is in flight is still pending for the next one.
function takeAction() {
    const a = state.actionPending;
    state.actionPending = false;
    return a;
}

async function flushSession(force) {
    if (!mayWrite()) return;
    if (!state.sessionOpen || state.flushing) return;
    // Unforced (the 5-second tick): write only what changed, and no more than once per
    // FLUSH_INTERVAL_MS. There is deliberately no "nothing changed but it has been a while,
    // write anyway" branch: lastSeenAt is the "last active" of every session written before
    // AA-80 (newer ones carry lastActionAt), and a tab left open in the background must not
    // keep moving it (AA-67, docs/insider-analytics.md §0).
    if (!force && (!state.dirty || (Date.now() - state.lastFlushAt) < FLUSH_INTERVAL_MS)) return;
    state.flushing = true;
    const action = takeAction();
    try {
        await setDoc(sessionRef(), {
            lastSeenAt: serverTimestamp(),
            activeMs: Math.round(state.activeMs),
            maxStep: state.maxStep,
            completed: state.completed,
            ...(action ? { lastActionAt: serverTimestamp() } : {}),
            ...(state.summary ? { summary: state.summary } : {}),
        }, { merge: true });
        state.dirty = state.actionPending;   // an action that landed during the write still has to go
        state.lastFlushAt = Date.now();
    } catch (e) {
        if (action) state.actionPending = true;
        console.warn('[Telemetry] session flush failed', e);
        onRefused(e);
    } finally {
        state.flushing = false;
    }
}

async function writeEvent(evt) {
    if (!mayWrite()) return;
    try {
        await addDoc(eventsCol(), {
            schema: SCHEMA,
            uid: state.uid,
            ...accountFlags(),
            module: state.module,
            gameName: state.gameName,
            stream: state.stream,
            sessionId: state.sessionId,
            event: evt.event,
            step: evt.step,
            meta: evt.meta,
            device: state.device,
            entry: state.entry,
            ts: serverTimestamp(),
            clientTs: evt.clientTs,
        });
    } catch (e) {
        console.warn('[Telemetry] event write failed', evt.event, e);
        onRefused(e);
    }
}

function forwardToGA(event, meta) {
    if (typeof window.gtag !== 'function') return;
    // Never forward analytics for an anonymous session, on any page. Every student is
    // anonymous, and GA/gtag is outside this module's control once fired (cookies,
    // IP-derived geo). An unknown account counts as anonymous.
    if (!state.account || state.account.isGuest !== false) return;
    try {
        window.gtag('event', event, { module_name: state.gameName || state.module, ...(meta || {}) });
    } catch (e) { /* ignore */ }
}

function enqueue(event, meta) {
    // Cleaned to the allowlist now, so what is queued is what will be written.
    const clean = cleanMeta(meta, (key, why) => console.warn(`[Telemetry] ${event}: meta.${key} left out: ${why}`));
    const evt = { event, meta: clean, step: state.maxStep, clientTs: Date.now() };
    forwardToGA(event, meta);
    if (isOff()) { state.pending = []; return; }
    if (state.uid && state.sessionOpen) {
        writeEvent(evt);
    } else if (state.pending.length < PENDING_MAX) {
        state.pending.push(evt);
    }
}

async function drainPending() {
    if (!state.uid || !state.sessionOpen) return;
    const queued = state.pending.splice(0);
    for (const evt of queued) await writeEvent(evt);
}

// --- active time: visible AND attended (see TIME ON SCREEN) ---

// Media the page has played. The Español stories play through a detached `new Audio()`,
// which no querySelectorAll can find, so play() is wrapped once to remember the element.
const playedMedia = new Set();
function trackMediaPlay() {
    const P = window.HTMLMediaElement && window.HTMLMediaElement.prototype;
    if (!P || typeof P.play !== 'function' || P.play.__agTelemetry) return;
    const original = P.play;
    const play = function (...args) { playedMedia.add(this); return original.apply(this, args); };
    play.__agTelemetry = true;
    P.play = play;
}

function audioPlaying() {
    try {
        if (window.speechSynthesis && window.speechSynthesis.speaking) return true;
        const inPage = document.querySelectorAll ? Array.from(document.querySelectorAll('audio, video')) : [];
        for (const m of [...inPage, ...playedMedia]) {
            if (m && m.paused === false && m.ended !== true) return true;
        }
        // Forget detached elements that have stopped, so the set stays small.
        for (const m of playedMedia) if (m.paused && !m.isConnected) playedMedia.delete(m);
    } catch (e) { /* treat as silent */ }
    return false;
}

function noteInteraction() { state.lastInteractionAt = Date.now(); }

function accumulate() {
    if (document.visibilityState === 'visible' && state.lastVisibleAt) {
        const now = Date.now();
        const from = state.lastVisibleAt;
        let counted;
        if (audioPlaying()) {
            counted = now - from;                      // listening counts, input or not
        } else {
            const attendedUntil = state.lastInteractionAt == null ? from : state.lastInteractionAt + IDLE_MS;
            counted = Math.max(0, Math.min(now, attendedUntil) - from);
        }
        state.lastVisibleAt = now;
        if (counted > 0) {
            state.activeMs += counted;
            state.dirty = true;
        }
    }
}

function onVisibilityChange() {
    if (document.visibilityState === 'visible') {
        state.lastVisibleAt = Date.now();
    } else {
        accumulate();
        state.lastVisibleAt = null;
        flushSession(true);
    }
}

function startClock() {
    if (document.visibilityState === 'visible') state.lastVisibleAt = Date.now();
    noteInteraction();   // opening the page is the first interaction (see TIME ON SCREEN)
    trackMediaPlay();
    INTERACTION_EVENTS.forEach((type) => {
        document.addEventListener(type, noteInteraction, { capture: true, passive: true });
    });
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', () => { accumulate(); flushSession(true); });
    setInterval(() => { accumulate(); flushSession(false); }, TICK_MS);
}

// --- auth wiring: a session belongs to a uid, and the uid can change mid-visit
// (silent anonymous power-up → real Google sign-in on a different account). When it
// does, the old session doc is left as-is (its update rule is owner-only) and a new
// one is opened for the new uid, carrying the same in-memory counters forward.
//
// The account is read before anything is written (it says whether activity is off, and whether
// this is a test account). A read that fails is tried again, further and further apart, for as long
// as the page is open: until it answers, nothing is recorded.
const ACCOUNT_RETRY_MS = [1000, 3000, 10000, 30000, 60000];
async function readAccount(user) {
    for (let n = 0; ; n++) {
        try {
            const c = core();
            const acct = c && c.getAccount ? await c.getAccount(user.uid) : null;
            // A student who saved their progress signs in with a save code or Google but is
            // still a guest (profile isGuest: true) — recorded, and kept away from GA, as before.
            return acct ? { role: acct.role, isGuest: !!user.isAnonymous || acct.isGuest, isTest: acct.isTest === true, activityOff: acct.activityOff === true } : { isGuest: !!user.isAnonymous };
        } catch (e) {
            const wait = ACCOUNT_RETRY_MS[Math.min(n, ACCOUNT_RETRY_MS.length - 1)];
            console.warn(`[Telemetry] account not read; nothing is recorded until it is (next try in ${wait / 1000} s)`, e && e.code);
            await new Promise((r) => { const t = setTimeout(r, wait); if (t && t.unref) t.unref(); });
            if (state.uid !== user.uid) return null;
        }
    }
}
async function handleUser(user) {
    if (!user) return;
    if (state.uid === user.uid) return;
    state.uid = user.uid;
    state.sessionOpen = false;
    state.accountReady = false;
    // An open for the previous uid still in flight finishes first (it will not mark this
    // uid's session open), so the open below is never handed that promise.
    if (state.opening) await state.opening;
    state.account = null;
    const account = await readAccount(user);
    if (state.uid !== user.uid) return;   // another sign-in overtook this one
    state.account = account;
    state.accountReady = true;
    if (isOff()) { state.pending = []; return; }
    maybeTeacherPreview(user);
    await openSession();
    await drainPending();
}

// The first interaction: the session document opens now (if the uid is known) or as soon
// as it is. Also tells AuthCore, which writes the student's profile at the same moment.
function engage() {
    if (state.engaged) return;
    state.engaged = true;
    const c = core();
    if (c && c.markEngaged) c.markEngaged();
    openSession().then(drainPending);
}

function listenForAuth() {
    const c = core();
    if (!c) { console.warn('[Telemetry] AuthCore not loaded — telemetry disabled on this page'); return; }
    c.onAuthStateChanged(c.auth, (user) => { handleUser(user); });
}

// --- THE TEACHER CHANNEL (AA-117, TA1) ------------------------------------------------------
// A teacher's path through the product: which dashboard and Mission Control views they
// opened, how long each was on screen, the named actions they took there (the Mission
// Control track() names) and the modules they previewed or presented. Insider's teacher
// profile reads it back as a timeline, so William can see where teachers stop or get stuck.
//
// It is NOT the learning pipe above: no init(), no session document, no page view. Each call
// writes one event to the same events collection with stream: 'teacher' (so every learner
// figure, which already drops role: 'teacher' rows and non-core streams, never sees it), a
// per-tab visit id as its sessionId, and meta cleaned to /js/event-meta.js like any event.
//
// WHO. Only a signed-in, NON-anonymous account whose profile says role: 'teacher' (and is not
// a guest). Anyone else: nothing is written, not even a failed attempt. firestore.rules #11
// enforces the same thing on the server (teacherStreamOk), so a student uid cannot write a
// teacher-stream event whatever a page does.
//
// WHAT, and what not. Event names and short codes only: t_view { view } on open, t_view_end
// { view, ms } on leave (ms = time the tab was visible), t_action { action, ...the action's
// own allowlisted keys }, t_preview { present } (module = the module previewed), and a module's
// own named event through teacher.track (AA-129: video_present { mode }). Never typed
// text, keystrokes, pointer positions, recordings, or anything about the teacher's students.
//
// COST. A view is two writes (open, leave; a tab hidden and shown again is a leave and a new
// open), an action one. A 20-minute Mission Control visit is typically 30–60 writes; a page
// load never writes more than TEACHER_MAX_EVENTS.
const TEACHER_STREAM = 'teacher';
const TEACHER_MAX_EVENTS = 200;
const teacherState = {
    uid: null, gate: null,   // the account check for the uid it was made for
    visitId: null,           // one per page load: every view/action's sessionId
    sent: 0,
    view: null, viewSince: 0, resume: null, wired: false,
    inflight: new Set(),
    previewed: false,
};

function teacherVisitId() {
    if (!teacherState.visitId) teacherState.visitId = 'tv_' + Date.now() + '_' + Math.floor(Math.random() * 1e6);
    return teacherState.visitId;
}

// The signed-in account, if (and only if) it is a real teacher. A negative answer is not kept,
// so a teacher who just finished sign-up (role written a moment ago) is recognised next call.
function teacherGate() {
    const c = core();
    const user = c && c.auth && c.auth.currentUser;
    if (!user || user.isAnonymous || !c.getAccount) return Promise.resolve(null);
    if (teacherState.uid !== user.uid || !teacherState.gate) {
        teacherState.uid = user.uid;
        teacherState.gate = c.getAccount(user.uid)
            .then((a) => (a && a.role === 'teacher' && !a.isGuest ? { uid: user.uid, isTest: a.isTest === true } : null))
            .catch(() => null)
            .then((ok) => { if (!ok && teacherState.uid === user.uid) teacherState.gate = null; return ok; });
    }
    return teacherState.gate;
}

function teacherWrite(event, meta, { module = 'teacher', gameName, sessionId, account } = {}) {
    // The time it happened, taken now: the account check below is async, and a view's
    // t_view_end must not land after the next t_view.
    const clientTs = Date.now();
    if (deviceOff() !== false) return Promise.resolve(false);   // AA-192: off on this browser, for whoever uses it
    const visit = sessionId || teacherVisitId();
    const seq = (teacherState.seq = (teacherState.seq || 0) + 1);   // order within this page, for events in the same ms
    const p = (async () => {
        const acct = account || await teacherGate();
        if (!acct || !acct.uid) return false;
        if (teacherState.sent >= TEACHER_MAX_EVENTS) return false;
        teacherState.sent += 1;
        const clean = cleanMeta(meta, (key, why) => console.warn(`[Telemetry] ${event}: meta.${key} left out: ${why}`));
        try {
            await addDoc(eventsCol(), {
                schema: SCHEMA,
                uid: acct.uid,
                role: 'teacher',
                isGuest: false,
                ...(acct.isTest ? { isTest: true } : {}),
                module: String(module).slice(0, 120),
                ...(gameName ? { gameName: String(gameName).slice(0, 120) } : {}),
                stream: TEACHER_STREAM,
                sessionId: visit,
                event,
                step: seq,
                meta: clean,
                device: detectDevice(),
                ts: serverTimestamp(),
                clientTs,
            });
            return true;
        } catch (e) {
            console.warn('[Telemetry] teacher event write failed', event, e && e.code);
            return false;
        }
    })();
    teacherState.inflight.add(p);
    p.finally(() => teacherState.inflight.delete(p));
    return p;
}

let teacherModule = 'teacher';
function endTeacherView({ keepForResume = false } = {}) {
    const view = teacherState.view;
    if (!view) return Promise.resolve(false);
    const ms = teacherState.viewSince ? Date.now() - teacherState.viewSince : 0;
    teacherState.view = null;
    teacherState.viewSince = 0;
    if (keepForResume) teacherState.resume = view;
    return teacherWrite('t_view_end', { view, ms: Math.max(0, Math.round(ms)) }, { module: teacherModule });
}
function wireTeacherView() {
    if (teacherState.wired) return;
    teacherState.wired = true;
    // Hidden: the view ends there (its ms is visible time only). Shown again: it reopens.
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') endTeacherView({ keepForResume: true });
        else if (teacherState.resume && !teacherState.view) { const v = teacherState.resume; teacherState.resume = null; teacherView(v); }
    });
    window.addEventListener('pagehide', () => endTeacherView());
}
// A view opened (one t_view). The previous one, if any, ends first (its t_view_end).
function teacherView(name, { module } = {}) {
    const view = String(name || '').slice(0, 120);
    if (!view) return Promise.resolve(false);
    if (module) teacherModule = String(module);
    wireTeacherView();
    if (teacherState.view === view) return Promise.resolve(false);
    endTeacherView();
    teacherState.resume = null;
    if (document.visibilityState === 'hidden') { teacherState.resume = view; return Promise.resolve(false); }
    teacherState.view = view;
    teacherState.viewSince = Date.now();
    return teacherWrite('t_view', { view }, { module: teacherModule });
}
// A named action (one t_action). `meta` is the action's own keys (scope, count, guide, ...).
function teacherAction(name, meta, { module } = {}) {
    const action = String(name || '').slice(0, 120);
    if (!action) return Promise.resolve(false);
    return teacherWrite('t_action', { ...(meta || {}), action }, { module: module || teacherModule });
}
// A teacher-stream event of a module's own (AA-129: Watch + Answer's `video_present`, one per
// Present-to-class run). Same gate and write as every teacher event: nothing for a student, a
// guest or an anonymous session, and nothing about the teacher's students. `module` names the
// module presented. Keep the name literal at the call site, so check-invariants sees it.
function teacherTrack(name, meta, { module, gameName } = {}) {
    const event = String(name || '').slice(0, 80);
    if (!event) return Promise.resolve(false);
    return teacherWrite(event, meta || {}, { module: module || teacherModule, gameName });
}
// The writes still in flight, for a page about to navigate away (at most `ms` to wait).
function teacherSettle(ms = 1500) {
    const all = Promise.allSettled([...teacherState.inflight]);
    return Promise.race([all, new Promise((r) => setTimeout(r, ms))]);
}
// A module page opened by a teacher: one t_preview, joined to the module's own session by
// its session id (the session carries the time on screen). Presenting = the page's present
// or Presentar mode (?mode=presentar | class, ?present=1, #present).
function isPresenting() {
    try {
        const q = new URLSearchParams(window.location.search);
        const mode = (q.get('mode') || '').toLowerCase();
        return mode === 'presentar' || mode === 'class' || q.get('present') === '1' || window.location.hash === '#present'
            || document.body.classList.contains('present') || document.documentElement.classList.contains('presentar');
    } catch (e) { return false; }
}
function maybeTeacherPreview(user) {
    const a = state.account;
    if (teacherState.previewed || !user || user.isAnonymous || !a || a.role !== 'teacher' || a.isGuest) return;
    if (!state.configured || state.stream === 'help') return;   // Help is not a module
    teacherState.previewed = true;
    if (!state.baseSessionId) state.baseSessionId = window.sessionId || ('session_' + Date.now() + '_' + Math.floor(Math.random() * 1000));
    teacherWrite('t_preview', { present: isPresenting() }, {
        module: state.module, gameName: state.gameName, sessionId: state.sessionId || state.baseSessionId,
        account: { uid: user.uid, isTest: a.isTest === true },
    });
}

// --- public API ---
function init({ module: moduleSlug, gameName, stepsTotal, stream, pageView = true } = {}) {
    if (state.configured) return;
    state.configured = true;
    state.module = moduleSlug || window.location.pathname;
    state.gameName = gameName || document.title;
    // Anything that is not a non-empty string stays 'core'. A typo must not silently
    // remove a module from the funnel — the default has to be "counted".
    state.stream = (typeof stream === 'string' && stream.trim()) ? stream.trim() : 'core';
    state.stepsTotal = typeof stepsTotal === 'number' ? stepsTotal : null;
    state.entry = detectEntry();
    state.source = detectSource();
    state.device = detectDevice();
    enqueue('module_open', { entry: state.entry, device: state.device });
    // One anonymous, cookie-free page-view count for this module page (no uid: /js/pageview.js).
    // `pageView: false` is for a caller that is not a page of its own: Help's panel starts
    // telemetry on whatever page it opens on (the dashboard at /, during a tour), and that is
    // not a page load (WL1, AA-89). Only a real page load counts.
    if (pageView !== false) import('/js/pageview.js').then((p) => p.recordPageView()).catch(() => {});
    ['pointerdown', 'keydown'].forEach((type) => {
        document.addEventListener(type, engage, { once: true, capture: true, passive: true });
    });
    startClock();
    listenForAuth();
}

/* Start a fresh session document for a replay in the same tab.
 *
 * GoodBlocks and Challenges are finish-once, so one session doc per page load was
 * always enough. The four standalone games are not: Play Again is their core loop, and
 * the bespoke game_sessions writer they replaced wrote one document per play-through.
 * Without this, every round after the first would be invisible — complete() no-ops once
 * `completed` is set, and the session doc would keep only the first round's numbers.
 *
 * Carries nothing forward except the module description and the uid: the new doc gets
 * its own activeMs, maxStep, completed flag and summary, exactly like a fresh visit.
 * The previous document is left untouched (its update rule is owner-only, and it is a
 * real record of a real round). */
function restart() {
    if (!state.configured) return;
    flushSession(true);
    state.sessionOpen = false;
    state.activeMs = 0;
    state.lastVisibleAt = document.visibilityState === 'visible' ? Date.now() : null;
    state.maxStep = 0;
    state.completed = false;
    state.summary = null;
    state.dirty = false;
    state.actionPending = false;
    // A first open still in flight (a replay seconds into a visit) finishes before the new one.
    (state.opening || Promise.resolve()).then(() => { state.sessionOpen = false; return openSession(); }).then(drainPending);
    enqueue('module_open', { entry: state.entry, device: state.device, replay: true });
}

/* Revise stepsTotal after init(), for a module that does not know its own length yet.
 *
 * Every module until now did: a GoodBlock has a fixed case count, a Challenge a fixed
 * scenario count, a game a fixed round size. Pattern Lab does not — the learner picks a
 * 9-, 18- or 27-item session on the opening screen, after the page has already opened,
 * and picks again on every replay. Without this, a 9-item session would be recorded
 * against a 27-step denominator and complete() would backfill maxStep to 27, reporting
 * progress through steps nobody ever saw.
 *
 * Call it once the real total is known and before the first step(). */
function plan(stepsTotal) {
    if (!state.configured || typeof stepsTotal !== 'number' || !(stepsTotal > 0)) return;
    state.stepsTotal = stepsTotal;
    state.dirty = true;
    flushSession(true);
}

function track(event, meta) {
    if (!state.configured) return;
    const name = String(event);
    if (ACTION_EVENT.test(name)) noteAction();
    enqueue(name, meta || {});
}

/* Something the student did was NOT saved (RT1, AA-101: a rating, today). One `error` event
 * with codes only, from the /js/event-meta.js keys (failReason, source): never the text the
 * student typed, never the rating itself. Not a learning action: it sets no lastActionAt.
 * Queued like every event until the page has a session, so a failure with no session at all
 * reaches only the console (the caller logs it there too). */
function error(meta) {
    if (!state.configured) return;
    enqueue('error', meta || {});
}

function step(n, meta) {
    if (!state.configured || typeof n !== 'number') return;
    // Step 1 is "the page opened at its first step" — every GoodBlock reports it on load —
    // so only a step past the first is evidence of a person.
    if (n > 1) { noteAction(); engage(); }
    if (n > state.maxStep) {
        state.maxStep = n;
        state.dirty = true;
        enqueue('step', { step: n, ...(meta || {}) });
        flushSession(true);
    }
}

// A choice event may carry the skill tag the scenario was authored under, so a
// per-scenario category is recorded on every answer without inventing a new event
// type. `category` is the field games write (their scenario banks already carry one);
// `skillTag` is accepted as a synonym and normalized onto `category` so a reader only
// ever has to look in one place. Everything else passes through untouched.
function choice(meta) {
    const m = { ...(meta || {}) };
    if (m.skillTag != null && m.category == null) m.category = m.skillTag;
    delete m.skillTag;
    noteAction();
    engage();
    track('choice', m);
}

/* Merge an end-of-session roll-up onto THIS visit's session document.
 *
 * The event stream is admin-only by rule (#11), but a teacher can read their own
 * students' session documents (#10b) — so anything Mission Control has to show about
 * a game (best score, per-category breakdown, whether the student clicked through to
 * the recommended lesson) has to live on the session doc, not only in events. This is
 * that channel, and it is why the four games do not need a collection of their own.
 *
 * Merged, not replaced: two calls in one visit combine rather than clobber. */
function summary(fields) {
    if (!state.configured || !fields || typeof fields !== 'object') return;
    state.summary = { ...(state.summary || {}), ...fields };
    state.dirty = true;
    flushSession(true);
}

function complete(meta) {
    if (!state.configured || state.completed) return;
    noteAction();
    engage();
    state.completed = true;
    if (state.stepsTotal && state.maxStep < state.stepsTotal) state.maxStep = state.stepsTotal;
    state.dirty = true;
    accumulate();
    const m = { ...(meta || {}) };
    // `summary` on a complete() call is roll-up for the session doc, not event meta —
    // lifted out so the event stream keeps its existing shape.
    if (m.summary && typeof m.summary === 'object') {
        state.summary = { ...(state.summary || {}), ...m.summary };
        delete m.summary;
    }
    enqueue('module_complete', { ...m, activeMs: Math.round(state.activeMs) });
    flushSession(true);
    // The one-time "Save your progress?" offer after a student's first finished lesson,
    // Challenge, Español story or simulation (save-offer.js decides; it never shows for games
    // or saved students).
    // Never for Pattern Lab, which is outside the student product. Loaded only here, after
    // completion, so it can never stand in front of content.
    if (state.stream !== 'pattern-lab') {
        // A finished GAME also gets a readable per-student record (games otherwise leave
        // only telemetry, which a student can't read back). See game-finish.js.
        import('/js/game-finish.js').then((g) => g.recordGameFinish({ module: state.module, gameName: state.gameName })).catch(() => {});
        import('/js/save-offer.js').then((o) => o.maybeOffer({ module: state.module, gameName: state.gameName })).catch(() => {});
        // SKILL BADGES (AA-141): the finish card, only on a page with a [data-skill-finish] slot
        // (the labs' end screen, the Challenges' results, an Estampa's end). It reads the
        // student's own answers and writes nothing but its own events. See skill-finish.js.
        // Looked for on the next task, not now: a page may draw its end screen (and the slot)
        // just after calling complete() (the Estampas player does).
        if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
            const mod = state.module;
            setTimeout(() => { if (document.querySelector('[data-skill-finish]')) import('/js/skill-finish.js').then((f) => f.onFinish({ module: mod })).catch(() => {}); }, 0);
        }
        // A stars-only rating for a module with no rating screen of its own (games, simulations,
        // stories). Lessons and Challenges ask on their own last screen. See rating-prompt.js.
        // Until it has decided (it clears this), the save card waits for it (RT2): at most 8 s.
        const hold = (window.__agRatingPending = window.__agRatingPending || {});
        hold.prompt = Date.now() + 8000;
        import('/js/rating-prompt.js').then((r) => r.maybeAsk({ module: state.module, gameName: state.gameName, stream: state.stream }))
            .catch(() => { hold.prompt = 0; });
    }
}

/* ONE EVENT WITH NO VISIT (AA-141, SB1, 2026-12-20). For a page that is not a module and must not
 * open a session: My badges on the dashboard (myskills_open, badge_next_click; AA-154 kept the AA-141 names). Writes exactly one
 * event in the 'skills' stream (module 'my-skills', no sessionId), so no session-based figure
 * (a visit, a learning action, a module's learners) can ever count it; Insider reads these events
 * by name for the Happy path (functions/rollups.js happyPath). Only for a signed-in account (every
 * student has one, auth-core.js); with none, nothing is written. On a module page, use track(). */
const NOTES = {
    skills: { module: 'my-skills', gameName: 'My skills', stream: 'skills' },
    // The world on Home (AA-300): world_open, and world_story_open / world_story_finish /
    // world_lesson_open with meta.item, the story's id. Never which answer was picked.
    world: { module: 'world', gameName: 'The world', stream: 'world' },
};
async function note(event, meta, as = 'skills') {
    try {
        const c = core();
        const user = c && c.auth && c.auth.currentUser;
        if (!user) return false;
        if (deviceOff() !== false) return false;                // AA-192: off on this browser
        // A read that fails lands in the catch below: not recorded (the account may be off).
        const acct = c.getAccount ? await c.getAccount(user.uid) : null;
        if (acct && acct.activityOff === true) return false;    // AA-192: off for this student
        if (acct && acct.role === 'teacher') return false;   // a teacher's own clicks are not a student's
        const clean = cleanMeta(meta || {}, (key, why) => console.warn(`[Telemetry] ${event}: meta.${key} left out: ${why}`));
        await addDoc(eventsCol(), {
            schema: SCHEMA,
            uid: user.uid,
            role: 'student',
            isGuest: !!user.isAnonymous || !!(acct && acct.isGuest),
            ...(acct && acct.isTest === true ? { isTest: true } : {}),
            ...(NOTES[as] || NOTES.skills),
            event: String(event).slice(0, 60),
            meta: clean,
            device: detectDevice(),
            ts: serverTimestamp(),
            clientTs: Date.now(),
        });
        return true;
    } catch (e) {
        console.warn('[Telemetry] note failed', event, e && e.code);
        return false;
    }
}

window.Telemetry = {
    init, plan, restart, track, step, choice, complete, summary, error, note,
    // The teacher channel (AA-117): see THE TEACHER CHANNEL above. Teachers only.
    teacher: { view: teacherView, action: teacherAction, track: teacherTrack, end: () => endTeacherView(), settle: teacherSettle },
    get stream() { return state.stream; },
    flush: () => flushSession(true),
    get sessionId() { return state.sessionId; },
    get activeMs() { accumulate(); return Math.round(state.activeMs); },
};
