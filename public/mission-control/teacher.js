/* MISSION CONTROL, INSIDE THE DASHBOARD (2026-11-27, storyboard v2.0, prompt Q).

   One dashboard for everyone. This module is Mission Control's page script, MOVED here from
   /mission-control/index.html, not rewritten: derive.js, module-data.js and plan-config.js
   are untouched, and the functions below are the ones Mission Control has always run.

   The dashboard (/) imports this file ONLY after it has read users/{uid} and found
   role === 'teacher' with a class (see startTeacher() there). A student never downloads it,
   so no teacher view, rail item or overlay exists in a student's page — not even by typing
   #students. The data underneath is protected by firestore.rules regardless (sections 4–6c,
   10b, 11b, 13 and 14 grant every read below to the class's own teacher only); this module
   hiding things is a convenience, never the protection.

   What it adds to the dashboard (the Showcase, since SC4 / AA-61 its only face):
     - the Mission Control panes inside the Showcase's Class tab: Overview (with "Assign
       several"), Students, and Reports (the drill-downs, unchanged). Teacher guides are at /for-teachers/ (AA-261);
     - window.agTeacher, the API the Showcase's teacher face draws the class pill, Home, the
       product pages and the Assign sheet from;
     - the student panel, the Pro panel, the class dialogs, Show on screen and the poster.
   /mission-control/ itself keeps teacher sign-in, sign-up and the consent screen, and sends a
   set-up teacher here (/#class).

   Analytics: no GA4 is loaded here. The dashboard already loads its product property behind
   the ag_account gate for a signed-in teacher; track() sends to whatever window.gtag that
   gate set up, and does nothing when there is none. */
import {
    doc, getDoc, getDocFromServer, getDocs, setDoc, deleteDoc, deleteField, collection, query, where, orderBy, limit, serverTimestamp, Timestamp, writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js';
import { isDueDay, dueLabel } from '/js/due-date.js';
import { asOfLabel } from '/js/as-of.js';
import { MODULE_DATA } from './module-data.js';
import {
    toMillis, relativeTime, initialsOf,
    gameSessionsFromTelemetry, soeSessionsFromScores, drillSoe, SOE_RETEACH_MIN_PLAYERS,
    buildCatalog, assignmentSummary, GAME_MINUTES,
    attentionList, perStepTiming, ACTIVITY_OFF,
    unionAssigned, extrasFromDoc,
    choiceTag, choicesFor, stepOf, drillLesson, drillChallenge, drillGame, levelsOf, itemLevel, QUICK_CHECK, drillSim, skillLabItem, simProgress, drillVideo, videoProgress,
    worthFiveMinutes, checkInReason, capRoster, choiceLevelRows, FLAG_WORDS, flagCounts,
    itemFromRegistry, itemStatus, finishedAt, assignmentForStudent, studentFromRaw, activeThisWeek as activeThisWeekOf,
    skillSplits, reteachFirst, skillTotalsOnly, SKILL_MIN_STUDENTS, skillItemsFor, ROUND_KEY,
} from './derive.js';
import {
    FREE_STUDENT_LIMIT, FREE_CLASS_LIMIT, PRO_CONTACT_EMAIL, PRO_AUTO_ON,
    PRO_PLANS, PRO_DEFAULT_PLAN, PRO_PROMISE, PRO_REFUND_POLICY_URL, STRIPE_PORTAL_LOGIN_URL,
    GUIDES, GUIDE_FOR_ITEM, hasGuide,
} from './plan-config.js';
// The registry loader the games already share: one cached fetch of /data/modules-registry.json.
import { loadRegistry } from '/js/skill-routing.js';
import { reportRows, splitTable } from '/js/live-core.js';
import { badgeStates, firstTriesFromAttempts, firstTriesFromEvents, firstTriesFromRecord, secondTriesFrom, skipsBadges, NEED } from '/js/skill-badges-core.js';
import { createClass as createClassShared } from './classes.js';
import { storyReport, studentStory, courseReport, studentCourse, playedStoryIds, growthReport, presentedGrowth, presentedVote, endSentence } from './espanol-report.js';
// The teacher channel (AA-117): window.Telemetry.teacher. Loading it starts no session and
// counts no page view; it only defines the API (see THE TEACHER CHANNEL in telemetry.js).
import '/js/telemetry.js';
import { recordAction, gaParams } from './track.js';
import { wireGuides } from '/js/guide-actions.js';
// The teacher check-in (TF1, AA-123): when to ask, the three rows, the stored values.
import * as CK from './checkin.js';
// Start a new semester (AA-185, RK1): the results file.
import { resultsCsv, resultsFileName, rosterCsv } from './results-file.js';

// Embarque → Aduana (the growth view and the postcard rubric) is behind a flag, and the flag
// is ON everywhere, production included, since the item bank's review on 2026-11-27
// (PRODUCTION_ESPANOL_CHECKS in /js/site-config.js, which the dashboard loads before this
// module). The rest only matters if that is ever set back to false: an admin account that
// opened the dashboard with ?checks=preview still sees the checks
// (AG_CONFIG.espanolChecksFor). Decided in load(), once the user is known; nothing reads it
// before then.
let CHECKS_ON = !!(window.AG_CONFIG && window.AG_CONFIG.ESPANOL_CHECKS_ON);
const CHECKS_PREVIEW = () => CHECKS_ON && !(window.AG_CONFIG && window.AG_CONFIG.ESPANOL_CHECKS_ON);

const { db, appId, auth, waitForAuthReady } = window.AuthCore;

/* ── the teacher's parts of the dashboard ─────────────────────────────────────
   Inserted once, synchronously, when this module first runs — before any listener below is
   attached, so every $('…') the moved code reaches for already exists. Every element added
   carries data-teacher. The ids are Mission Control's own, so the moved code is unchanged. */
/* THE SHOWCASE FACE (AA-58; the only face since SC4, AA-61). The dashboard's Showcase
   (/dashboard/showcase-teacher.js) draws the class pill, Home, the product pages and the Assign
   sheet from this module's API (window.agTeacher, below), and gives this module one host,
   #sc-class-host, for the Class tab: Mission Control's panes (Overview, Students and Reports).
   The overlays (student panel, Pro panel, class dialogs, poster, Show on
   screen) sit outside the Showcase, over the whole window. */
const MAIN = () => document.getElementById('sc-main');
function mountShowcase() {
    const host = document.getElementById('sc-class-host');
    if (!host) throw new Error('The Showcase has no class host');
    const sub = [['class', 'Overview'], ['students', 'Students'], ['reports', 'Reports']];
    host.innerHTML = `<div class="mcx sc-mcx" data-teacher>
        <div id="class-banner"></div>
        <div id="confirm-email" hidden></div>
        <nav class="sc-ctabs" aria-label="Class sections"><a class="sc-chip" id="chip-live" href="#live" data-sc-view="live" hidden>Live now</a>${sub.map(([v, l]) => `<a class="sc-chip" href="#${v}" data-sc-view="${v}">${l}${v === 'students' ? '<span class="n" id="cnt-students"></span>' : ''}</a>`).join('')}</nav>
        <section class="sc-cpane" data-pane="class" aria-labelledby="cls-title">
          <h2 class="sr" id="cls-title" tabindex="-1">Overview</h2>
          <p class="sub" id="cls-sub"></p>
          <div class="row t-acts"><button class="btn" type="button" data-goto="assign" id="btn-assign-several">Assign several</button><button class="btn ghost" id="btn-print-code" type="button">Print poster</button><button class="btn ghost" type="button" data-wall>Show on screen</button></div>
          <div id="pane-overview"></div>
          <div id="pane-assign" hidden></div>
          <div class="box sc-emails"><h2>Emails from us</h2>
            <p class="emailpref"><label><input type="checkbox" id="updates-toggle"> Email me occasional updates about new simulations and features</label><span id="updates-saved" role="status" aria-live="polite"></span></p>
            <p class="emailpref"><label><input type="checkbox" id="weekly-toggle"> Email me a Friday report on my class's week (only when students played)</label><span id="weekly-saved" role="status" aria-live="polite"></span></p>
            <p class="emailpref"><label><input type="checkbox" id="help-notes-toggle"> Send me a note when a new class has no students yet</label><span id="help-notes-saved" role="status" aria-live="polite"></span></p></div>
        </section>
        <section class="sc-cpane" data-pane="students" aria-labelledby="stu-title" hidden>
          <h2 class="sr" id="stu-title" tabindex="-1">Students</h2>
          <p class="sub">Tap a student to see their work. Tick students to give them extra work.</p>
          <div id="pane-students"></div>
        </section>
        <section class="sc-cpane" data-pane="reports" aria-labelledby="rep-title" hidden>
          <h2 class="sr" id="rep-title" tabindex="-1">Reports</h2>
          <p class="sub">What to reteach first, then the evidence, then each student. Practice, not grades.</p>
          <div id="pane-reports"></div>
        </section>
        <section class="sc-cpane" data-pane="live" aria-labelledby="lv-title" hidden>
          <h2 class="sr" id="lv-title" tabindex="-1">Live now</h2>
          <div id="pane-live"></div>
        </section>
      </div>`;
}
function mountMarkup() {
    if (document.getElementById('mc-overlays')) return;
    if (!document.querySelector('link[href="/mission-control/teacher.css"]')) {
        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = '/mission-control/teacher.css';
        document.head.appendChild(css);
    }
    document.body.classList.add('is-teacher');
    mountShowcase();
    mountOverlays();
}
function mountOverlays() {
    // Overlays: the student panel, Show on screen, the Pro panel, the class dialogs, the
    // poster and a loading note. Outside .stage, so they cover the whole window.
    document.body.insertAdjacentHTML('beforeend', `<div class="mcx" id="mc-overlays" data-teacher>
<div class="t-loading" id="screen-loading" role="status" aria-live="polite" hidden><span class="spinner" aria-hidden="true"></span><span id="loading-note">Loading your class…</span></div>

<!-- THE STUDENT PANEL. Slides in from the right; closes with × or Escape. -->
<div class="scrim" id="scrim" hidden></div>
<aside class="drawer" id="drawer" aria-label="Student" aria-hidden="true" tabindex="-1"></aside>

<!-- SHOW ON SCREEN: the code and the join address, full screen, for a projector. No student
     names may ever appear here. -->
<div class="wall" id="wall" role="dialog" aria-modal="true" aria-label="Class code on screen" hidden>
  <div class="wall-in">
  <p class="wall-k">Join our class</p>
  <p>Go to <b>allgoodacademy.com/join</b> and type</p>
  <div class="big" id="wall-code">—</div>
  <p><span id="wall-class"></span>No account needed.</p>
  <button class="btn" id="btn-hide-wall" type="button">Back to the dashboard</button>
  </div>
</div>

<!-- THE PRO PANEL. Opened from "+ New class", the student limit, a guide, or the choice-level CSV. -->
<div class="modal" id="pro-panel" role="dialog" aria-modal="true" aria-labelledby="pro-title" hidden>
  <div class="mcard">
    <button class="x" id="btn-pro-close" type="button" aria-label="Close">×</button>
    <div class="eyebrow" id="pro-why">Mission Control Pro</div>
    <h2 id="pro-title">Mission Control Pro</h2>
    <p class="sub" style="margin-top:4px">For teachers with more than one class. Students never pay and never need an account — every lesson, game and simulation stays free.</p>
    <div class="cmp" role="table" aria-label="Free and Pro compared">
      <div class="h" role="columnheader"></div><div class="h" role="columnheader">Free</div><div class="h pro" role="columnheader">Pro</div>
      <div role="cell">Classes</div><div role="cell" id="cmp-classes">1</div><div class="pro" role="cell"><b>Unlimited</b></div>
      <div role="cell">Students shown per class</div><div role="cell" id="cmp-students">30</div><div class="pro" role="cell"><b>Unlimited</b></div>
      <div role="cell">Everything students play</div><div role="cell">✓</div><div class="pro" role="cell">✓</div>
      <div role="cell">Step-by-step and choice-level detail</div><div role="cell">✓</div><div class="pro" role="cell">✓</div>
      <div role="cell">Assign to one student or a group</div><div role="cell">✓</div><div class="pro" role="cell">✓</div>
      <div role="cell">Facilitator guides (PDF)</div><div role="cell">Free guides</div><div class="pro" role="cell"><b>Every guide included</b></div>
      <div role="cell">Export choice-level CSV</div><div role="cell">—</div><div class="pro" role="cell">✓</div>
    </div>
    <!-- Monthly or yearly (AA-34): two prices on the one Stripe product. Yearly is selected
         first. Each option's price and link come from plan-config.js (PRO_PLANS). -->
    <div class="billing" role="radiogroup" aria-label="Billing">
      <button class="bopt" type="button" role="radio" data-billing="year" aria-checked="true"><b>Yearly</b> <span class="bprice" data-billing-price="year">$49/year</span> <span class="bbest">best value</span></button>
      <button class="bopt" type="button" role="radio" data-billing="month" aria-checked="false"><b>Monthly</b> <span class="bprice" data-billing-price="month">$7.17/month</span></button>
    </div>
    <div style="display:flex;align-items:center;gap:12px 16px;flex-wrap:wrap">
      <div class="price" id="pro-price">$49/year</div>
      <a class="btn" id="btn-get-pro" href="#" target="_blank" rel="noopener">Get Pro</a>
      <span class="meta" id="pro-soon" hidden>Monthly billing is coming soon. Choose <b>Yearly</b> for now, or email learning@allgoodacademy.com.</span>
      <span class="meta" id="pro-after">Schools can ask for an invoice.</span>
    </div>
    <p class="promise" id="pro-promise"><span id="pro-promise-text"></span> <a id="pro-refund-link" href="/help/#a/pro-billing" target="_blank" rel="noopener">Refund policy</a></p>
  </div>
</div>

<!-- NEW CLASS (Pro) and RENAME. One small dialog, two uses. -->
<div class="modal" id="name-dlg" role="dialog" aria-modal="true" aria-labelledby="name-title" hidden>
  <form class="mcard" id="name-form" style="max-width:440px">
    <button class="x" id="btn-name-close" type="button" aria-label="Close">×</button>
    <h2 id="name-title">New class</h2>
    <label class="field"><span style="font-size:13px;font-weight:700">Class name</span>
      <input type="text" id="name-input" maxlength="60" required autocomplete="off" placeholder="e.g. Period 4 · Digital Citizenship"></label>
    <div class="screen-error" id="name-error" hidden></div>
    <button class="btn" id="btn-name-save" type="submit">Create class</button>
  </form>
</div>

<!-- Delete this class (2026-11-25). Opened from the class menu. -->
<div class="modal" id="del-dlg" role="dialog" aria-modal="true" aria-labelledby="del-title" hidden>
  <div class="mcard" style="max-width:460px">
    <button class="x" id="btn-del-close" type="button" aria-label="Close">×</button>
    <h2 id="del-title">Delete this class?</h2>
    <div id="del-body"></div>
    <div class="screen-error" id="del-error" hidden></div>
    <div id="del-actions" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px"></div>
  </div>
</div>

<!-- One student's menu (AA-187, ⋯ in Class → Students), and its question. -->
<div class="stu-menu" id="stu-menu" role="group" aria-label="Student options" hidden><button type="button" id="btn-stu-remove">Remove from class</button></div>
<div class="modal" id="rm-dlg" role="dialog" aria-modal="true" aria-labelledby="rm-title" aria-describedby="rm-body" hidden>
  <div class="mcard" style="max-width:460px">
    <button class="x" id="btn-rm-close" type="button" aria-label="Close">×</button>
    <h2 id="rm-title">Remove this student?</h2>
    <div id="rm-body">
      <p>They leave your list and reports. They keep their account and everything they've done.</p>
      <p>They can join again with your class code.</p>
    </div>
    <div class="screen-error" id="rm-error" role="alert" hidden></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px"><button class="btn danger" type="button" id="btn-rm-go">Remove</button><button class="btn ghost" type="button" id="btn-rm-cancel">Cancel</button></div>
  </div>
</div>

<!-- The wall poster's print path. Hidden on screen; the ONLY thing that prints (see
     teacher.css, @media print). Populated with the active class so it can never show a
     stale code. -->
<div class="print-sheet" id="print-sheet">
  <div class="p-kicker">Allgood Academy</div>
  <div class="p-class" id="p-class"></div>
  <div class="p-code" id="p-code"></div>
  <div class="p-how">
    Go to <strong>allgoodacademy.com/join</strong> and type this code.
  </div>
  <!-- Filled by renderJoinQr() only when the locally bundled generator loaded; if it
       didn't, the poster still carries the address and the code, which is all a student
       needs. -->
  <div class="p-qr" id="p-qr" hidden></div>
  <div class="p-qr-note" id="p-qr-note" hidden>Or scan to join</div>
  <div class="p-foot">No account needed. Joining is what links your work to your teacher.</div>
</div>
</div>`);
    // The poster's QR generator, bundled locally (no third-party host). Best-effort: the
    // poster works without it.
    if (typeof window.qrcode !== 'function' && !document.querySelector('script[src="/assets/js/qrcode-generator.js"]')) {
        const s = document.createElement('script');
        s.src = '/assets/js/qrcode-generator.js';
        s.onload = () => { if (state.code) renderJoinQr(state.code); };
        document.head.appendChild(s);
    }
    if (window.lucide) window.lucide.createIcons();
}

/* ─────────────────────────────────────────────────────────────────────────────
   Every step title, scenario and choice comes from module-data.js (generated from the
   modules themselves); every assignable item from /data/modules-registry.json; every plan
   number and guide from plan-config.js. Nothing below enumerates a module.
   ───────────────────────────────────────────────────────────────────────────── */

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));
const $ = (id) => document.getElementById(id);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fmtMins = (ms) => {
    const m = Math.round((ms || 0) / 60000);
    if (m < 60) return `${m} min`;
    return `${(m / 60).toFixed(1)} hrs`;
};
const fmtDate = (ms) => (ms ? new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '—');

const ICONS = {
    story: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>',
    lab: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11l3 3v13H5z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
    challenge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/></svg>',
    game: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="7" width="19" height="10" rx="5"/><path d="M7 10v4M5 12h4"/><circle cx="16" cy="11" r=".8"/><circle cx="18" cy="13" r=".8"/></svg>',
    sim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    'your-move': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="4" width="11" height="15" rx="2" transform="rotate(8 14.5 11.5)"/><path d="M6.5 6.5 4.6 7a1.6 1.6 0 0 0-1.1 2l2.6 9.4a1.6 1.6 0 0 0 1.9 1.1"/></svg>',
    core: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 12 5l9 6"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/><path d="M12 5V2"/></svg>',
    'skill-lab': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="4.5" height="12" rx="1"/><rect x="9.75" y="6" width="4.5" height="14" rx="1"/><rect x="16.5" y="4" width="4.5" height="16" rx="1"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="m10 9 5 3-5 3z"/></svg>',
};
const TYPE_LABEL = { lab: 'Lesson', challenge: 'Challenge', game: 'Game', sim: 'Simulation', 'skill-lab': 'Skills Lab', 'your-move': 'Decision-making game', story: 'Español story', video: 'Video' };
// What a teacher is shown: an Español story or a video is tracked as a sim (itemOf) but
// labelled as what it is.
const shownType = (it) => (it && (it.kind === 'story' || it.kind === 'video' || it.kind === 'skill-lab' || it.kind === 'your-move' || it.kind === 'core') ? it.kind : it.type);
// A core subject (AA-237) says its subject: "Math".
const typeLabel = (it) => (it && it.kind === 'core' && it.subject) || (it && it.course && 'Español course') || TYPE_LABEL[shownType(it)] || 'Lesson';
const AVATAR_COLORS = ['#357889', '#CF4616', '#2E7D52', '#5B4B8A', '#8F5E0E', '#204B55'];
function colorForUid(uid) {
    let h = 0;
    for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
    return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
const TAG_CLASS = { BEST: 'b', OK: 'o', RISKY: 'w' };
const tagHtml = (tag) => (tag ? `<span class="mk ${TAG_CLASS[tag]}">${tag}</span>` : '');

/* ── toast ─────────────────────────────────────────────────────────────────── */
let toastTimer = null;
function toast(message, isError = false) {
    let el = $('mc-toast');
    if (!el) {
        el = document.createElement('div');
        el.id = 'mc-toast';
        el.className = 'toast';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        ($('mc-overlays') || document.body).appendChild(el);
    }
    el.textContent = message;
    el.classList.toggle('err', isError);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, isError ? 7000 : 3400);
}

/* ── state ─────────────────────────────────────────────────────────────────── */
const state = {
    user: null,
    me: {},
    plan: { pro: false, expired: false, until: 0 },
    classes: [],             // every class this teacher owns (classrooms where teacherUid == uid)
    marker: undefined,       // teacher_free_class/{uid} data, null when none, undefined when unreadable
    code: null,
    classroom: null,
    readOnly: false,         // an extra class after Pro lapsed
    catalog: null,
    registryById: new Map(),
    extrasByUid: {},
    allStudents: [],         // everyone who joined (progress for all of them is recorded)
    students: [],            // who this plan shows: the first FREE_STUDENT_LIMIT by join time on Free
    hiddenCount: 0,
    sessionsReadable: true,
    eventsReadable: true,
    tab: 'overview',
    drillId: null,           // an assignment open on Overview
    reportTab: null,         // Reports: lessons | challenges | games | sims | espanol
    presented: [],           // this class's presented sessions (Presentar en clase), newest first
    storyCfg: {},
    videoWatch: {},          // id → a video's watch.json (false while loading, null if it could not load)
    soeItems: undefined,   // ¿Ser o estar?'s items.json: undefined (not asked), false (loading), [] or the items
    storyChecks: {},         // story id → its checks.json (flag on only; false loading, null failed)
    rubrics: {},             // `${uid}_${story}` → the teacher's postcard rubric taps (flag on only)            // story id → its report.json (false while loading, null if it failed)
    filter: 'all',           // Students tab: all | check | done
    search: '',
    selected: new Set(),     // Students tab ticks
    scope: null,             // null = whole class; else [uid, ...] the Assign tab is scoped to
    draft: null,             // { modules:Set, games:Set, sims:Set } while editing
    draftBase: null,         // what the draft started from, to count changes
    panelUid: null,
    // The check-in card (TF1, AA-123): modules dismissed this visit, the answers being typed,
    // and the module just sent (its thanks line shows until the next class switch).
    checkinSnoozed: {},        // class code → Set of module ids
    checkinDraft: { id: null, picked: {}, comment: '' },
    checkinSent: null,
    checkinAgain: {},          // MH1: module id → teachers' Again? answers (class_summary, counts only)
};

/* ── screens ──────────────────────────────────────────────────────────────────
   Inside the dashboard there is no separate screen to switch to: while a class loads or
   switches, a small note shows over the page; once it is ready the note goes away.
   Sign-in, sign-up and the consent screen stay on /mission-control/. */
mountMarkup();
function showOnly(id) {
    const loading = id === 'screen-loading';
    $('screen-loading').hidden = !loading;
    MAIN().setAttribute('aria-busy', loading ? 'true' : 'false');
}
// A load that failed: say so where the class banner goes, with a way to try again.
function showGate(title, body, linkText, linkHref) {
    showOnly('app');
    $('class-banner').innerHTML = `<div class="cbanner" role="alert"><span><strong>${esc(title)}</strong> ${esc(body)}</span>
        <a class="btn sm" href="${esc(linkHref)}">${esc(linkText)}</a></div>`;
}

/* CONFIRM YOUR EMAIL (AA-213): a quiet line above the Class tabs for an email-and-password teacher
   whose address isn't confirmed. It locks nothing. Coming back to this tab after opening the link
   takes it away. */
function paintConfirm() {
    const el = $('confirm-email');
    const email = window.AuthCore.emailToConfirm();
    el.hidden = !email;
    if (!email) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="cbanner" data-tone="wait"><span><strong>Confirm your email.</strong> Open the link we send to <span class="addr">${esc(email)}</span>. New accounts need this to get the Friday report. <span id="confirm-said" role="status"></span></span>
        <button class="btn ghost sm" type="button" id="btn-confirm-email">Email me the link</button></div>`;
    $('btn-confirm-email').onclick = async () => {
        const btn = $('btn-confirm-email'), said = $('confirm-said');
        if (btn.getAttribute('aria-disabled') === 'true') return;
        btn.setAttribute('aria-disabled', 'true');   // not `disabled`, which would drop keyboard focus
        said.textContent = 'Sending…';
        try {
            if (await window.AuthCore.recheckTeacherEmail()) { confirmDone(); return; }   // opened on another device
            await window.AuthCore.sendTeacherConfirmEmail();
            said.textContent = 'Sent. If you don\'t see it in a few minutes, check your spam folder.';
        } catch (e) {
            console.warn('[Mission Control] confirm-your-email link not sent', e && e.code);
            said.textContent = e && e.code === 'auth/too-many-requests' ? 'We sent one a moment ago. Check your spam folder, or try again in a few minutes.' : "Couldn't send it. Try again.";
        }
        btn.removeAttribute('aria-disabled');
    };
}
function confirmDone() {
    paintConfirm();
    toast('Your email is confirmed. Thank you.');
}
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || $('confirm-email').hidden) return;
    window.AuthCore.recheckTeacherEmail().then((ok) => { if (ok && !$('confirm-email').hidden) confirmDone(); }).catch(() => { /* offline: the reminder stays */ });
});

/* Analytics: the dashboard's own GA4 (loaded only behind its ag_account gate, i.e. for a
   signed-in teacher) receives these events; with no gtag on the page, nothing is sent.
   Events carry NO uid, email, class code, nickname or student data — only the event name
   and, at most, a content type or guide id.

   FIRST-PARTY TOO (AA-117, TA1). Every track() call is also written to Allgood's own events
   collection as one t_action on the teacher stream (window.Telemetry.teacher: a signed-in
   teacher only; nothing for anyone else), so Insider's teacher profile can show it. Only the
   keys listed for the action in ./track.js (T_ACTION_META) go with it, each on the
   /js/event-meta.js allowlist; the rest of a GA call's params stay with GA. */
// The view a teacher is looking at (one t_view, and a t_view_end with its visible time when
// they leave it). Names: dashboard, dashboard:<tab>, settings, mc:class:<code> (Class
// overview), mc:assign, mc:students, mc:reports, mc:guides (sent by /for-teachers/hub.js), mc:student (the student panel),
// mc:billing (the Pro panel), mc:classes (new / rename / delete class), mc:poster (Show on
// screen), mc:focus (the class focus sheet, AA-134; drawn by /dashboard/focus.js), mc:restart (Start
// a new semester, AA-185; /dashboard/restart.js), mc:live (the private view of a live lesson, AA-217).
let tabView = null;          // the Class tab's own view, to go back to when an overlay closes
function teacherView(name) {
    try { if (window.Telemetry && window.Telemetry.teacher) window.Telemetry.teacher.view(name, { module: 'mission-control' }); } catch (e) { /* never break the page */ }
}
const TAB_VIEW = { assign: 'mc:assign', students: 'mc:students', reports: 'mc:reports', live: 'mc:live' };
function viewOfTab(tab) {
    // The Reports list with the Skills card at its top is its own view (AA-130), so Insider can
    // count Skills views; a drill-down keeps the view it was opened from.
    if (tab === 'reports' && state.skillsShown) return 'mc:reports:skills';
    return TAB_VIEW[tab] || (state.code ? `mc:class:${state.code}` : 'mc:class');
}
// The Reports list was redrawn: when the Skills card came or went, the view changed with it.
function syncReportsView() {
    if (state.tab !== 'reports' || state.drillId || !tabView || !tabView.startsWith('mc:reports')) return;
    const v = viewOfTab('reports');
    if (v !== tabView) { tabView = v; teacherView(v); }
}
const MODAL_VIEW = { 'pro-panel': 'mc:billing', 'name-dlg': 'mc:classes', 'del-dlg': 'mc:classes' };
function overlayClosed() { if (tabView) teacherView(tabView); }
// The dashboard's own views (showcase.js announces each one it shows, 'ag:view'). The Class
// tab's sections are reported by renderView() below, which knows the section.
const DASH_VIEW = { home: 'dashboard', profile: 'settings' };
window.addEventListener('ag:view', (e) => {
    const v = (e.detail || {}).view;
    if (!v || v === 'class') return;
    tabView = DASH_VIEW[v] || `dashboard:${v}`;
    teacherView(tabView);
});
function track(name, fullParams) {
    // classCode (AA-150): the class on screen, offered to every action; only an action whose
    // T_ACTION_META lists it (content_assigned, share_gc) keeps it, and GA never gets it.
    recordAction(name, { classCode: state.code || undefined, ...(fullParams || {}) });
    const params = gaParams(fullParams);   // GA gets what it always did (track.js)
    // The Help Center listens for real successes (assigned, class made, guide downloaded) to
    // credit the article or tour that helped. The name only, never the params.
    try { window.dispatchEvent(new CustomEvent('ag:track', { detail: { name } })); } catch (e) { /* never break the page */ }
    if (typeof window.gtag !== 'function') return;
    // Once the marketing property is configured too, every event names where it goes.
    try { window.gtag('event', name, { ...(params || {}), ...(window.agTeacherFunnelGA ? { send_to: 'G-EN4M7T3BLQ' } : {}), transport_type: 'beacon' }); } catch (e) { /* never break the page */ }
    // The six funnel events also go to the marketing property, when the dashboard switched
    // it on for this signed-in teacher (window.agTeacherFunnelGA, set in startTeacher()).
    const funnel = window.agTeacherFunnelGA;
    if (funnel && FUNNEL_EVENTS.has(name)) {
        try { window.gtag('event', name, { ...(params || {}), send_to: funnel, transport_type: 'beacon' }); } catch (e) { /* never break the page */ }
    }
}
const FUNNEL_EVENTS = new Set(['class_created', 'content_assigned', 'get_pro_click', 'guide_download', 'pro_panel_open', 'product_updates_toggle']);
const createClass = (user, name, opts) => createClassShared(user, name, { ...opts, track });


/* ── the plan ─────────────────────────────────────────────────────────────────
   teacher_plans/{uid}, written only by the admin (Insider) — firestore.rules #13. A read
   that fails (rules not yet deployed, or offline) is treated as the free plan: the page
   never grants itself anything. */
async function readPlan(uid) {
    try {
        const snap = await getDoc(doc(db, 'artifacts', appId, 'teacher_plans', uid));
        if (!snap.exists()) return { pro: false, expired: false, until: 0 };
        const d = snap.data() || {};
        const until = toMillis(d.proUntil);
        const isProPlan = d.plan === 'pro';
        return { pro: isProPlan && until > Date.now(), expired: isProPlan && until > 0 && until <= Date.now(), until };
    } catch (e) {
        console.warn('[Mission Control] plan unreadable — showing the free plan', e && e.code);
        return { pro: false, expired: false, until: 0 };
    }
}

/* Stripe's customer portal login link (prefilled with the teacher's email), or an email to us
   while the portal isn't set up yet. */
function billingUrl() {
    if (STRIPE_PORTAL_LOGIN_URL) {
        const url = new URL(STRIPE_PORTAL_LOGIN_URL);
        if (state.user && state.user.email) url.searchParams.set('prefilled_email', state.user.email);
        return url.toString();
    }
    const subject = encodeURIComponent('Manage my Mission Control Pro billing');
    const body = encodeURIComponent(`Hi! I'd like to change or cancel my Pro plan.\n\nThe email I sign in with: ${(state.user && state.user.email) || ''}\n`);
    return `mailto:${PRO_CONTACT_EMAIL}?subject=${subject}&body=${body}`;
}

/* PRO USE (AA-34). teacher_pro_use/{uid}: when this teacher last used Pro themselves, for
   Insider's refund check ("Pro used since last renewal"). Three timestamps and nothing else:
   lastMissionControlAt (opened Mission Control while Pro), lastProClassAt (created or
   switched to a class beyond the free one), lastGuideAt (downloaded a Pro guide). Never
   anything about students. firestore.rules #13b lets the teacher only stamp a field with
   the server's "now", so a stamp can be added but never moved back or wiped. Best-effort:
   at most once a day per field from this browser, and a failure is ignored. */
async function recordProUse(fields) {
    if (!state.user || !state.plan || !state.plan.pro) return;
    const day = new Date().toISOString().slice(0, 10);
    const due = fields.filter((f) => {
        try { const k = `ag-pro-use:${state.user.uid}:${f}`; if (localStorage.getItem(k) === day) return false; localStorage.setItem(k, day); } catch (e) { /* storage blocked: write anyway */ }
        return true;
    });
    if (!due.length) return;
    try {
        await setDoc(doc(db, 'artifacts', appId, 'teacher_pro_use', state.user.uid), Object.fromEntries(due.map((f) => [f, serverTimestamp()])), { merge: true });
    } catch (e) {
        console.warn('[Mission Control] pro-use stamp not saved', e && e.code);
    }
}

/* Every class this teacher owns, for the switcher. Falls back to the active class alone
   (the legacy single-class teacher, or rules that predate the list grant). */
async function readClasses(uid, activeCode, activeData) {
    let list = [];
    try {
        const snap = await getDocs(query(collection(db, 'artifacts', appId, 'classrooms'), where('teacherUid', '==', uid)));
        list = snap.docs.map((d) => ({ code: d.id, ...d.data() }));
    } catch (e) {
        console.warn('[Mission Control] class list unavailable — showing the active class only', e && e.code);
    }
    if (activeCode && !list.some((c) => c.code === activeCode)) list.push({ code: activeCode, ...(activeData || {}) });
    return list.sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt) || a.code.localeCompare(b.code));
}

/* The free-class marker (#14). A teacher whose class predates the plan has none; the first
   load writes it, naming their earliest class, so "the free class" is known if Pro lapses. */
async function readMarker(uid) {
    try {
        const snap = await getDoc(doc(db, 'artifacts', appId, 'teacher_free_class', uid));
        if (snap.exists()) return snap.data();
        const first = state.classes[0];
        if (!first) return null;
        await setDoc(doc(db, 'artifacts', appId, 'teacher_free_class', uid), { firstClassCode: first.code, createdAt: serverTimestamp() });
        return { firstClassCode: first.code };
    } catch (e) {
        console.warn('[Mission Control] free-class marker unavailable', e && e.code);
        return undefined;
    }
}

const className = (c) => (c && c.name) || (c && c.teacherName ? `${c.teacherName}'s class` : 'Your class');
/* The name a roster row shows (AA-151, MC1): the nickname the student typed for THIS class
   (classroom_members/{code}_{uid}.nickname), else the profile's displayName (rows from before
   MC1), else nothing (buildStudent's own fallback). */
export function rosterName(nickname, displayName) {
    const n = typeof nickname === 'string' ? nickname.trim() : '';
    return n || displayName || '';
}
const isFreeClass = (code) => !state.marker || state.marker.firstClassCode === code;

/* ═════════════════════════════════════════════════════════════════════════════
   LOAD — everything Mission Control shows, for the active class.

   What the rules let a teacher read, and where each figure comes from:
     users/{uid} where classroomCode/role, classroom_members   the roster (#4, #6b)
     users/{uid}/game_scores, scenario_attempts, module_progress (#6)
     sessions where uid == student                              time on task, sims (#10b)
     events where uid == student                                the drill-down (#11b)
   Sessions and events are read ONE STUDENT AT A TIME: a query pinned to one uid stays
   inside Firestore's document-access budget however large the class. Each degrades on a
   denial instead of failing the page.
   ═════════════════════════════════════════════════════════════════════════════ */
async function load() {
    state.loaded = false;
    const user = await waitForAuthReady();
    state.user = user;
    CHECKS_ON = !!(window.AG_CONFIG && typeof window.AG_CONFIG.espanolChecksFor === 'function' && window.AG_CONFIG.espanolChecksFor(user));
    const meSnap = user ? await getDoc(doc(db, 'artifacts', appId, 'users', user.uid)) : null;
    const me = meSnap && meSnap.exists() ? meSnap.data() : {};
    state.me = me;
    // The product-updates choice (opt-in). Missing field = not asked yet = off.
    const upd = $('updates-toggle');
    if (upd && user) {
        upd.checked = !!(me.productUpdates && me.productUpdates.optedIn === true);
        upd.onchange = async () => {
            const said = $('updates-saved');
            try {
                await window.AuthCore.setProductUpdates(user.uid, upd.checked, 'settings');
                said.textContent = upd.checked ? ' Saved — you\'ll get occasional updates.' : ' Saved — no update emails.';
            } catch (e) {
                console.warn('[Mission Control] could not save the updates choice', e && e.code);
                upd.checked = !upd.checked;
                said.textContent = " Couldn't save that. Try again.";
            }
        };
    }
    // The Friday class report (AA-40). On unless the teacher turned it off, here or with the
    // one-click link in a report: both write weeklyReport on this profile.
    const wk = $('weekly-toggle');
    if (wk && user) {
        wk.checked = me.weeklyReport !== false;
        wk.onchange = async () => {
            const said = $('weekly-saved');
            try {
                await window.AuthCore.setWeeklyReport(user.uid, wk.checked);
                track('weekly_report_toggled', { on: wk.checked });
                said.textContent = wk.checked ? ' Saved — reports on Fridays when your class played.' : ' Saved — no Friday reports.';
            } catch (e) {
                console.warn('[Mission Control] could not save the weekly report choice', e && e.code);
                wk.checked = !wk.checked;
                said.textContent = " Couldn't save that. Try again.";
            }
        };
    }
    // The rescue note (AA-182). On unless turned off, here or with the link in the note.
    const hn = $('help-notes-toggle');
    if (hn && user) {
        hn.checked = me.helpNotes !== false;
        hn.onchange = async () => {
            const said = $('help-notes-saved');
            try {
                await window.AuthCore.setHelpNotes(user.uid, hn.checked);
                track('help_notes_toggled', { on: hn.checked });
                said.textContent = hn.checked ? ' Saved — one note if a new class stays empty.' : ' Saved — no notes about empty classes.';
            } catch (e) {
                console.warn('[Mission Control] could not save the help notes choice', e && e.code);
                hn.checked = !hn.checked;
                said.textContent = " Couldn't save that. Try again.";
            }
        };
    }
    // Sign-in, sign-up, consent and the first class all happen on /mission-control/. The
    // dashboard only imports this module for a teacher with a class, so this is the rare
    // case of a session that changed underneath it: send it back to finish there.
    if (me.role !== 'teacher') {
        window.location.replace('/mission-control/');
        return;
    }
    // Her last class was deleted (another tab, or Insider): Home with no class.
    if (!me.classroomCode) { await goHomeWithNoClass(); return; }
    $('loading-note').textContent = 'Loading your class…';
    paintConfirm();

    state.code = me.classroomCode;
    const classSnap = await getDoc(doc(db, 'artifacts', appId, 'classrooms', state.code));
    state.classroom = classSnap.exists() ? classSnap.data() : {};
    const [plan, classes] = await Promise.all([readPlan(user.uid), readClasses(user.uid, state.code, state.classroom)]);
    state.plan = plan;
    state.classes = classes;
    followLive();
    state.marker = await readMarker(user.uid);
    state.readOnly = !state.plan.pro && state.marker != null && state.marker.firstClassCode !== state.code;
    if (state.plan.pro) recordProUse(['lastMissionControlAt', ...(state.marker && state.marker.firstClassCode !== state.code ? ['lastProClassAt'] : [])]);

    const registry = await loadRegistry().catch((e) => {
        console.warn('[Mission Control] module registry unavailable — the Assign tab will say so', e);
        return [];
    });
    state.registryById = new Map(registry.map((m) => [m.id, m]));
    state.catalog = buildCatalog(registry, { preview: !!(window.AG_CONFIG && window.AG_CONFIG.previewFor(window.AuthCore.auth.currentUser)) });
    // The skill catalog (AA-130, SK1): the Skills card's names and Can-Do lines. Best-effort:
    // without it the card is not shown; every other report stands.
    if (!state.skillCatalog) {
        try {
            const sk = await fetch('/data/skills.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null));
            state.skillCatalog = (sk && sk.skills) || null;
        } catch (e) { state.skillCatalog = null; }
    }
    // Each simulation's step names (simulations.json `steps`, AA-58), so a report says how far
    // a student got by name. Best-effort: without it a step reads "Step 3 of 6".
    if (!state.simSteps) {
        state.simSteps = {};
        try {
            const sj = await fetch('/data/simulations.json').then((r) => (r.ok ? r.json() : null));
            (sj && sj.simulations || []).forEach((r) => { if (Array.isArray(r.steps)) state.simSteps[r.id] = r.steps; });
        } catch (e) { /* the numbers stand in */ }
    }

    // Roster: the UNION of the join table and the legacy single-field query. Each is read on
    // its own; losing one costs only the members it alone can see.
    const [memberSnap, legacySnap] = await Promise.all([
        getDocs(query(collection(db, 'artifacts', appId, 'classroom_members'), where('classroomCode', '==', state.code)))
            .catch((e) => { console.warn('[Mission Control] classroom_members query failed', e && e.code); return null; }),
        getDocs(query(collection(db, 'artifacts', appId, 'users'), where('classroomCode', '==', state.code), where('role', '==', 'student')))
            .catch((e) => { console.warn('[Mission Control] legacy roster query failed', e && e.code); return null; }),
    ]);
    if (!memberSnap && !legacySnap) {
        throw new Error('Your roster could not be read. This is a permissions problem, not an empty class — the code is fine to keep sharing.');
    }
    const joinedAt = new Map();
    // AA-151 (MC1): the name THIS class knows the student by, from their membership. A student
    // in two teachers' classes keeps a nickname per class; a row from before MC1 has none and
    // the profile's displayName stands in (rosterName in derive.js).
    const nicknames = new Map();
    if (memberSnap) memberSnap.docs.forEach((d) => {
        joinedAt.set(d.data().uid, toMillis(d.data().joinedAt) || 1);
        if (typeof d.data().nickname === 'string') nicknames.set(d.data().uid, d.data().nickname);
    });
    const memberUids = [...new Set([
        ...(memberSnap ? memberSnap.docs.map((d) => d.data().uid) : []),
        ...(legacySnap ? legacySnap.docs.map((d) => d.id) : []),
    ])].filter((uid) => uid && uid !== state.classroom.teacherUid);

    state.extrasByUid = {};
    try {
        const extraSnap = await getDocs(query(collection(db, 'artifacts', appId, 'classroom_assignments'), where('classroomCode', '==', state.code)));
        extraSnap.docs.forEach((d) => {
            const data = d.data() || {};
            const parsed = extrasFromDoc(data);
            if (parsed && data.uid) state.extrasByUid[data.uid] = { ...parsed, due: dueMapOf(data.due), mode: modeMapOf(data.mode) };
        });
    } catch (e) {
        console.warn('[Mission Control] per-student extras unavailable — showing the class set only', e && e.code);
    }

    // Presented sessions (Presentar en clase): class-level vote counts the teacher saved from
    // the projector. No student is in them. Unreadable is not fatal: the report just omits them.
    state.presented = [];
    try {
        const pSnap = await getDocs(collection(db, 'artifacts', appId, 'classrooms', state.code, 'presented_sessions'));
        state.presented = pSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch (e) {
        console.warn('[Mission Control] presented sessions unavailable', e && e.code);
    }
    // Teach it live (AA-188): the counts each live class left, newest first. No student is in them.
    // The newest 20 only, so the read never grows with the year.
    state.liveClasses = [];
    await readLiveClasses();

    // Postcard rubric taps (Embarque → Aduana, flag on only): the teacher's own notes on a
    // postcard written on paper or in Google Classroom. Only the taps are stored.
    state.rubrics = {};
    if (CHECKS_ON) {
        try {
            const rSnap = await getDocs(collection(db, 'artifacts', appId, 'classrooms', state.code, 'rubric_scores'));
            rSnap.docs.forEach((d) => { state.rubrics[d.id] = d.data(); });
        } catch (e) {
            console.warn('[Mission Control] rubric taps unavailable', e && e.code);
        }
    }

    const rows = (await Promise.all(memberUids.map(async (uid) => {
        try {
            const snap = await getDoc(doc(db, 'artifacts', appId, 'users', uid));
            if (!snap.exists()) return null;
            // A student's email is dropped here, so no screen, file or report below can show it (AA-177).
            const { email, ...row } = snap.data();
            return { uid, ...row, displayName: rosterName(nicknames.get(uid), row.displayName) };
        } catch (e) { return null; }
    }))).filter(Boolean);

    // The class summary (class_summary/{code}, counts only, written by the rollup
    // function) is read FIRST and shown while each student's detail loads, so a teacher sees
    // where the class stands straight away. Missing or unreadable: the plain note is shown.
    const summary = await readClassSummary(state.code);
    state.checkinAgain = (summary && summary.checkinAgain) || {};   // MH1: each module's Again? answers
    $('loading-note').textContent = summary ? summaryLine(summary, rows.length) : `Reading progress for ${plural(rows.length, 'student')}…`;
    state.sessionsReadable = true;
    state.eventsReadable = true;
    const loaded = [];
    // A few at a time, so a 30-student class does not fire 150 requests at once on a Chromebook.
    for (let i = 0; i < rows.length; i += 8) {
        loaded.push(...await Promise.all(rows.slice(i, i + 8).map(loadStudent)));
    }
    loaded.forEach((s) => { s.joinedAt = joinedAt.get(s.uid) || 0; });
    state.allStudents = loaded;
    applyCap();

    state.drillId = null;
    state.selected = new Set();
    state.scope = null;
    resetDraft();
    paintHeader();
    showOnly('app');
    state.loaded = true;
    renderAll();
    // The Class tab opened before the class had loaded: its view is known now.
    if (DEFAULT_TAB[location.hash.slice(1)]) { tabView = viewOfTab(state.tab); teacherView(tabView); }
}

/* The free plan shows the first FREE_STUDENT_LIMIT students by join time. Nobody is ever
   refused, and everyone's progress is recorded either way — see capRoster(). */
function applyCap() {
    const { shown, hidden } = capRoster(state.allStudents, { limit: FREE_STUDENT_LIMIT, pro: state.plan.pro });
    state.students = shown.slice().sort((a, b) => a.name.localeCompare(b.name));
    state.hiddenCount = hidden.length;
}

/* One student's effective assignment: the class set plus their extras. `modules` is the
   trackable subset (MODULE_DATA has step data); `allModules` everything assigned. */
function assignmentFor(uid) {
    return assignmentForStudent(state.classroom || {}, state.extrasByUid[uid] || null, MODULE_DATA);
}

// What a live class voted on, by lesson: the registry's own `liveStops`, or for a series (Math with Jodi, AA-282) its generated
// file, read once, the first time a class of hers needs it: { stops, lessons: Map(id → { name, topic, ask, watch }) }.
const liveSeries = new Map();
async function readLiveSeries(lesson) {
    if (liveSeries.has(lesson)) return;
    // Not state.registryById: her private view can open on a live class before that is filled in, and would never ask again.
    const from = ((await loadRegistry().catch(() => [])).find((m) => m.id === lesson) || {}).liveStopsFrom;
    if (!from) return;
    try {
        const { lessons } = await (await fetch(from)).json();
        liveSeries.set(lesson, { stops: lessons.flatMap((l) => l.stops), lessons: new Map(lessons.map((l) => [l.id, l])) });
    } catch (e) { console.warn('[Mission Control] live lesson names unavailable', e); }
}
const liveStopsOf = (lesson) => ((state.registryById && state.registryById.get(lesson)) || {}).liveStops || (liveSeries.get(lesson) || {}).stops || [];
// What a teacher could say out loud (AA-268): a stop's own `say`, or `liveSay` for the parts after the votes. Optional.
const liveSayOf = (lesson, at) => { const r = (state.registryById && state.registryById.get(lesson)) || {}; return ((r.liveStops || []).find((s) => s.id === at) || {}).say || (r.liveSay || {})[at] || ''; };
const liveLessonOf = (lesson, group) => ((liveSeries.get(lesson) || {}).lessons || new Map()).get(group) || null;
async function readLiveClasses() {
    try {
        const lSnap = await getDocs(query(collection(db, 'artifacts', appId, 'classrooms', state.code, 'live_results'), orderBy('createdAt', 'desc'), limit(20)));
        const got = lSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        await Promise.all([...new Set(got.map((l) => l.lesson))].map(readLiveSeries));
        state.liveClasses = got;
    } catch (e) {
        console.warn('[Mission Control] live classes unavailable', e && e.code);
    }
}
async function readClassSummary(code) {
    try {
        const snap = await getDoc(doc(db, 'artifacts', appId, 'class_summary', code));
        return snap.exists() ? snap.data() : null;
    } catch (e) { return null; }
}
// AA-112 (RB1): the rollup runs twice a week, so the line shows the date when it isn't today
// ("As of Mon Dec 15, 4:00 AM"), never a bare time that reads as today.
function summaryLine(c, rosterCount) {
    const at = asOfLabel(c.asOf);
    const work = c.assignedSlots ? `, ${c.completed} of ${c.assignedSlots} assignments finished` : '';
    return `As of ${at}: ${plural(c.students, 'student')}, ${c.active7} active this week${work}. Reading the detail for ${plural(rosterCount, 'student')}…`;
}

/* THIS TERM BY DEFAULT (2026-11-28). A student's events (each answer, each prediction) are
   read from the start of the current term (August to December, or January to July), not
   from the beginning of time: a class in its second year would otherwise read every answer
   it ever gave on every load. "Show all history" reads everything. Sessions, scores and
   progress are not limited, so nothing a student finished ever disappears. */
function termStart(now = Date.now()) {
    const d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth() >= 7 ? 7 : 0, 1).getTime();
}
function allHistory() { try { return sessionStorage.getItem('mc_all_history') === '1'; } catch (e) { return false; } }
function historyNote() {
    if (!state.eventsReadable) return '';
    const since = new Date(termStart()).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
    return allHistory()
        ? `<p class="note">Showing answers from all time. <button class="linkbtn" type="button" data-history="term">Show this term only</button></p>`
        : `<p class="note">Answer detail is from this term (since ${esc(since)}). What students finished is always all time. <button class="linkbtn" type="button" data-history="all">Show all history</button></p>`;
}
document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-history]');
    if (!b) return;
    try { sessionStorage.setItem('mc_all_history', b.dataset.history === 'all' ? '1' : '0'); } catch (err) { /* storage blocked */ }
    showOnly('screen-loading');
    load();
});

// `all` (AA-185): every answer whatever the term, and a failure that isn't a denial is thrown.
async function readPerStudent(coll, uid, flag, all = false) {
    if (!state[flag]) return null;
    try {
        const base = collection(db, 'artifacts', appId, coll);
        if (coll === 'events' && !all && !allHistory()) {
            const since = Timestamp.fromMillis(termStart());
            try {
                const snap = await getDocs(query(base, where('uid', '==', uid), where('ts', '>=', since)));
                return snap.docs.map((d) => d.data());
            } catch (e) {
                // The (uid, ts) index is not built yet: read them all and keep this term's.
                if (!e || e.code !== 'failed-precondition') throw e;
                const snap = await getDocs(query(base, where('uid', '==', uid)));
                return snap.docs.map((d) => d.data()).filter((x) => toMillis(x.ts) >= termStart());
            }
        }
        const snap = await getDocs(query(base, where('uid', '==', uid)));
        return snap.docs.map((d) => d.data());
    } catch (e) {
        // A real denial will repeat for every student: latch it off. A transient failure
        // does not latch — it would blind the whole page for no reason.
        if (e && e.code === 'permission-denied') state[flag] = false;
        console.warn(`[Mission Control] ${coll} unavailable for one student`, e && e.code);
        if (all && !(e && e.code === 'permission-denied')) throw e;
        return null;
    }
}

// `all` (AA-185): for the results file. All-time answers, and a read that fails throws instead of
// leaving a gap that would look like "Not started".
async function loadStudent(row, all = false) {
    const gap = (e) => { if (all) throw e; return null; };
    const scoresCol = collection(db, 'artifacts', appId, 'users', row.uid, 'game_scores');
    const [scoreSnap, progressSnap, sessions, events, secondSnap] = await Promise.all([
        getDocs(scoresCol).catch(gap),
        getDocs(collection(db, 'artifacts', appId, 'users', row.uid, 'module_progress')).catch(gap),
        readPerStudent('sessions', row.uid, 'sessionsReadable', all),
        // A teacher account on the roster (one who joined this class as a member) has no
        // student answers to show, and firestore.rules 11b refuses their events (AA-117): asking
        // would latch eventsReadable off for the whole class.
        row.role === 'teacher' ? Promise.resolve(null) : readPerStudent('events', row.uid, 'eventsReadable', all),
        // Second chances (AA-208), only for a student with a goal: the one place that shows them is
        // goalPanel(). No report, percent or gradebook number reads them. null: couldn't be read.
        row.skillGoal && !all ? getDocs(collection(db, 'artifacts', appId, 'users', row.uid, 'second_tries')).catch(() => null) : null,
    ]);
    const sess = sessions || [];
    const scores = scoreSnap ? scoreSnap.docs.map((d) => ({ id: d.id, ...d.data() })) : [];
    // scenario_attempts: the drill-down's fallback when events cannot be read.
    const attempts = [];
    if (scoreSnap) {
        await Promise.all(scoreSnap.docs.map(async (sd) => {
            try {
                const aSnap = await getDocs(collection(sd.ref, 'scenario_attempts'));
                aSnap.docs.forEach((a) => attempts.push({ id: a.id, scoreId: sd.id, gameName: sd.data().gameName, ...a.data() }));
            } catch (e) { /* none, or denied — neither is fatal */ }
        }));
    }
    const progress = {};
    if (progressSnap) progressSnap.docs.forEach((d) => { progress[d.id] = d.data(); });
    const fromSessions = gameSessionsFromTelemetry(sess);
    // ¿Ser o estar? also writes game_scores: count those the sessions do not already hold.
    const gameSessions = fromSessions.concat(soeSessionsFromScores(scores, fromSessions));
    // events: null when unreadable; everything below falls back to attempts.
    const raw = { row, scores, attempts, progress, sessions: sess, gameSessions, events,
        secondTries: secondSnap ? secondTriesFrom(secondSnap.docs.map((d) => ({ ...d.data(), id: d.id }))) : null };
    return build(raw);
}

/* buildStudent() plus everything this page adds. Pure over the documents already held,
   so an assignment change re-derives in place without re-reading Firestore. */
function build(raw) {
    const s = studentFromRaw(raw, assignmentFor(raw.row.uid), MODULE_DATA, Date.now(), itemOf);
    s.color = colorForUid(raw.row.uid);
    return s;
}
function rebuild(s) {
    const next = build(s.raw);
    next.joinedAt = s.joinedAt;
    return next;
}
function rebuildAll() {
    state.allStudents = state.allStudents.map(rebuild);
    applyCap();
}

/* ── per-item status for one student ──────────────────────────────────────── */
function itemOf(id) {
    const it = itemFromRegistry(state.registryById.get(id), id, MODULE_DATA);
    // Asked for one level of it (AA-262): her lists and reports say which.
    const lv = levelAsked(id);
    return lv ? { ...it, name: `${it.name}: ${lv.name}` } : it;
}
/* The one level the class, or the chosen students, were asked for; null for the whole thing. */
function levelAsked(id) {
    const m = state.registryById.get(id);
    if (!m || !m.assignByLevel) return null;
    const w = whoFor(id);
    return (w && w.assigned && m.levels.find((l) => l.slug === w.mode)) || null;
}
function statusFor(s, id) {
    return itemStatus(s, itemOf(id));
}
const allAssignedIds = (mine) => [...mine.modules, ...mine.games, ...mine.sims];

/* ═════════════════════════════════════════════════════════════════════════════
   HEADER: class switcher, code, plan
   ═════════════════════════════════════════════════════════════════════════════ */
function paintHeader() {
    const name = className({ ...state.classroom, code: state.code });
    const put = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    put('wall-code', state.code);
    put('wall-class', `${name} · `);
    put('p-code', state.code);
    put('p-class', name);
    renderJoinQr(state.code);
    const cs = $('cls-sub');
    if (cs) cs.innerHTML = `Code <b class="tcode-inline">${esc(state.code)}</b> · students go to <strong>allgoodacademy.com/join</strong> and type it.`;
    // The class's name is the page's title, except on Labs, Games and Simulations, which have their own
    // (AA-264): showcase.js puts it back when someone leaves those tabs.
    const html = document.documentElement;
    html.dataset.classTitle = `${name} — My dashboard`;
    if (!html.dataset.tabTitle) document.title = html.dataset.classTitle;
    // A signed-in teacher: from now on the site menu shows Class and the account button, not
    // "Teacher sign in" (the flag nav/app-bar.js reads on every page).
    try { window.AuthCore.markAccount(); } catch (e) { /* storage blocked */ }

    const banner = $('class-banner');
    if (state.plan.expired) {
        const ended = new Date(state.plan.until).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
        banner.innerHTML = `<div class="cbanner"><span><strong>Your Pro plan ended on ${esc(ended)}.</strong> Nothing is deleted. ${
            state.readOnly ? 'This class is read-only until you renew: you can see everything, but not change what it has assigned.'
                : 'Your free class works as before; your other classes are read-only until you renew.'}</span>
            <button class="btn sm" type="button" data-pro="renew">Renew Pro</button></div>`;
    } else if (state.readOnly) {
        banner.innerHTML = `<div class="cbanner"><span><strong>This class is read-only on the free plan.</strong> Nothing is deleted.</span>
            <button class="btn sm" type="button" data-pro="renew">See Pro</button></div>`;
    } else banner.innerHTML = '';
}

/* ── deleting a class ─────────────────────────────────────────────────────────
   AA-75: the delete runs on the server, in the teacherDeleteClass callable
   (functions/admin-users.js), which only this class's own teacher may call. It removes
   everything that names the class: the class, its roster (classroom_members), the per-student
   extras, rubric marks, Show on screen sessions and the class report (class_summary), and it
   clears the class from every member's profile. It never deletes a student's own records:
   students keep their accounts and everything they did. The browser could not do this itself
   (a teacher may not delete a student's membership, firestore.rules #6b), which is why it used
   to leave the roster and the reports behind.
   The dialog asks the server for a preview first and shows what goes; the real run needs the
   class code typed in. Any class can go (AA-181, DL1). When it's the free class and she has
   others, the server makes another one free (its preview says which: nextFreeClass), and without
   Pro the dialog says so. When it's her only class, she lands on Home with no class, where the
   Next step card says to make one (/dashboard/index.html noClass). */
const fns = getFunctions(auth.app, 'us-central1');
const deleteClassFn = httpsCallable(fns, 'teacherDeleteClass');
let delPreview = null;   // the server's preview for the class in the dialog
const DEL_ROWS = [
    ['classroom_members', (n) => `${plural(n, 'student')} on the roster`],
    ['classroom_assignments', (n) => `${plural(n, 'assignment')} made just for some students`],
    ['rubric_scores', (n) => `${plural(n, 'rubric mark')}`],
    ['presented_sessions', (n) => `${plural(n, 'Show on screen session')}`],
    ['video_tallies', (n) => `${plural(n, 'video stop')} of class answer counts`],
    ['live_results', (n) => `${plural(n, 'live class', 'live classes')} of vote counts`],
    ['class_summary', () => 'the class report'],
];
function delPreviewHtml(r) {
    const rows = DEL_ROWS.filter(([k]) => (r.counts[k] || 0) > 0).map(([k, say]) => `<li>${esc(say(r.counts[k]))}</li>`);
    return rows.length ? `<p style="margin-top:12px"><strong>What goes:</strong></p><ul style="margin:6px 0 0 18px;list-style:disc">${rows.join('')}</ul>`
        : '<p style="margin-top:12px">Nothing else is stored for this class.</p>';
}
// Without Pro, only one class can be changed: say which one that will be, before she confirms.
function freeNextHtml(r) {
    return !state.plan.pro && r.nextFreeClass
        ? `<p style="margin-top:12px"><strong>${esc(r.nextFreeClass.name)}</strong> (${esc(r.nextFreeClass.code)}) becomes your free class, the one you can change.</p>` : '';
}
function openDeleteDialog() {
    const code = state.code;
    const name = className(state.classes.find((c) => c.code === code) || state.classroom);
    $('del-error').hidden = true;
    delPreview = null;
    const n = (state.allStudents || []).length;
    $('del-title').textContent = `Delete ${name}?`;
    $('del-body').innerHTML = `<p>${n ? `${n} student${n === 1 ? ' is' : 's are'} in this class. They keep everything they've done, but they leave the class and their work stops showing here.` : 'No students have joined this class yet.'} What you assigned to it is removed.</p>
        <p>This removes the class, its roster, rubric marks and class reports. Students keep their own accounts.</p>
        <div id="del-preview" role="status" aria-live="polite"><p style="margin-top:12px">Counting what goes…</p></div>
        <p><strong>This can't be undone.</strong> The class code ${esc(code)} stops working.</p>
        <label class="field"><span style="font-size:13px;font-weight:700">Type the class code <span class="tcode-inline">${esc(code)}</span> to delete it</span>
          <input type="text" id="del-confirm" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="64" aria-describedby="del-error"></label>`;
    $('del-actions').innerHTML = '<button class="btn danger" type="button" data-del="go" disabled>Delete class</button><button class="btn ghost" type="button" data-del="close">Cancel</button>';
    const input = $('del-confirm'), go = $('del-actions').querySelector('[data-del="go"]');
    const ready = () => { go.disabled = !(delPreview && input.value.trim().toUpperCase() === code); };
    input.addEventListener('input', ready);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !go.disabled) { e.preventDefault(); go.click(); } });
    deleteClassFn({ code }).then((res) => {
        if (state.code !== code || $('del-dlg').hidden) return;
        delPreview = res.data;
        $('del-preview').innerHTML = delPreviewHtml(delPreview) + freeNextHtml(delPreview);
        ready();
    }).catch((err) => {
        console.warn('[Mission Control] the delete preview failed', err);
        $('del-preview').innerHTML = '';
        $('del-error').textContent = (err && err.code === 'functions/failed-precondition' && err.message) || "Couldn't check this class right now. Please try again.";
        $('del-error').hidden = false;
    });
    openModal('del-dlg', $('del-confirm'));
}
$('del-actions').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    if (b.dataset.del === 'close' || b.dataset.del === 'reload') { closeModal('del-dlg'); return; }
    const code = state.code;
    const typed = ($('del-confirm') || {}).value || '';
    if (!delPreview || typed.trim().toUpperCase() !== code) return;
    const name = className(state.classes.find((c) => c.code === code) || state.classroom);
    b.disabled = true;
    $('del-error').hidden = true;
    let next = null;
    try {
        // The server also moves this profile to the class to show next (the free one, else the
        // oldest) and takes the class out of its `teaching` map (AA-134).
        const { data: done } = await deleteClassFn({ code, dryRun: false, confirm: typed.trim() });
        closeModal('del-dlg');
        track('class_deleted');
        next = done.nextClass;
    } catch (err) {
        console.warn('[Mission Control] deleting the class failed', err);
        $('del-error').textContent = "Couldn't delete the class. Please try again.";
        $('del-error').hidden = false;
        b.disabled = false;
        return;
    }
    await afterDelete(name, next);
});
/* The class is gone; now what she sees next. A Firestore read whose connection is lost waits for
   ever instead of failing, which left her on "Deleting the class…" (AA-268). So past
   DEL_NEXT_MS, or if it fails, she is told the class was deleted and gets a Reload. */
const DEL_NEXT_MS = 20000;
let delStuck = false;   // the dialog is saying that; every way out of it reloads (closeModal)
async function afterDelete(name, next) {
    showOnly('screen-loading');
    $('loading-note').textContent = 'Deleting the class…';
    const opening = next ? load() : goHomeWithNoClass();
    try {
        await within(opening, DEL_NEXT_MS);
    } catch (err) {
        console.warn('[Mission Control] the class was deleted, but what comes next did not load', err);
        sayDeleted(!!next);
        // Only slow: when it does open, the dialog is no longer needed.
        try { await opening; } catch (e) { return; }
        if (!next) return;
        delStuck = false;
        closeModal('del-dlg');
    }
    if (next) toast(`${name} was deleted. Now showing ${className(state.classroom)}.`);
}
function sayDeleted(next) {
    delStuck = true;
    showOnly('app');
    $('del-title').textContent = 'The class was deleted';
    $('del-body').innerHTML = `<p>${next ? "Your next class hasn't loaded yet. " : ''}Reload to go on.</p>`;
    $('del-error').hidden = true;
    $('del-actions').innerHTML = '<button class="btn" type="button" data-del="reload">Reload</button>';
    $('del-dlg').setAttribute('aria-describedby', 'del-body');   // read out with the button focused
    openModal('del-dlg', $('del-actions').querySelector('[data-del="reload"]'));
}
/* Her last class is gone: a fresh Home with no class on it (/dashboard/index.html noClass). The
   Next step card's memory of the old class goes too, so the next class starts at its code. */
function forgetOldClassSteps() {
    try {
        const s = JSON.parse(localStorage.getItem('aa_ns_v1')) || {};
        delete s.codeShown; delete s.reportsSeen;
        localStorage.setItem('aa_ns_v1', JSON.stringify(s));
    } catch (e) { /* storage blocked */ }
}
async function goHomeWithNoClass() {
    forgetOldClassSteps();
    if (window.Telemetry && window.Telemetry.teacher) await window.Telemetry.teacher.settle(1500);
    window.history.replaceState(null, '', '/#home');
    window.location.reload();
}
$('btn-del-close').addEventListener('click', () => closeModal('del-dlg'));

/* ── START A NEW SEMESTER (AA-185, RK1) ───────────────────────────────────────
   The sheet is /dashboard/restart.js; the rules (the dates, who sees the card) are
   /dashboard/restart-core.js. Here: its reads and writes, all of them existing ones. A free
   teacher's class is replaced (teacherDeleteClass with the typed code, then createClass); a Pro
   teacher's stays and a new one is made. */
// "Keep my class" or a finished restart: on her profile, so it holds on every device.
async function saveRestart(windowId, choice) {
    if (!state.user || !windowId) return;
    const had = state.me && state.me.restartKit;
    state.me = { ...state.me, restartKit: { window: windowId, choice, at: Timestamp.now() } };
    try {
        await setDoc(doc(db, 'artifacts', appId, 'users', state.user.uid), { restartKit: { window: windowId, choice, at: serverTimestamp() } }, { merge: true });
    } catch (e) { state.me = { ...state.me, restartKit: had || null }; throw e; }
}
/* Her results, one file, only the students her plan shows, read again now. A class view reads this
   term's answers (termStart), and in January that is nothing yet, so this reads all of them. A read
   that fails stops it: she may be about to delete the class, so never a file with a gap. */
async function saveResults() {
    const full = [];
    for (let i = 0; i < state.students.length; i += 8) {
        full.push(...await Promise.all(state.students.slice(i, i + 8).map((s) => loadStudent(s.raw.row, true))));
    }
    if (!state.sessionsReadable) throw new Error('session times could not be read');
    download(resultsFileName(className(state.classroom)), resultsCsv({
        students: full, itemOf, rowOf: (id) => state.registryById.get(id), moduleData: MODULE_DATA, catalog: state.skillCatalog,
    }));
    return full.length;
}
// A Firestore write made offline waits for ever instead of failing, so a step she is watching has
// an end: past `ms` it counts as failed ('slow'; it may still land later).
const within = (p, ms) => Promise.race([p, new Promise((_, no) => { setTimeout(() => no(Object.assign(new Error('no answer'), { code: 'slow' })), ms); })]);
/* The fresh class. `replace` (free): `typed` is the old class's code, typed. Resolves to
   { code, carried } or throws with `stage`: 'delete' (her class is still there) or 'create' (Pro:
   the old class is as it was; `code` 'slow' when the new one may still appear). A free teacher whose create failed after the delete is already on her way to Home with
   no class, the normal "Make my free class" step: { gone: true }. */
async function freshClass({ name, replace, typed = '', carry = false, windowId = '' }) {
    const fail = (stage, err) => { console.warn(`[Mission Control] new semester: ${stage} failed`, err); return Object.assign(new Error((err && err.message) || stage), { stage, code: err && err.code }); };
    if (state.readOnly || (!replace && !state.plan.pro)) throw fail('create', new Error('not on this plan'));
    const oldCode = state.code;
    // Read before the delete, which takes the class out of `teaching`.
    const f = (state.classroom && state.classroom.focus) || null;
    const ty = (state.me.teaching && state.me.teaching[oldCode]) || null;
    if (replace) {
        try {
            const { data: done } = await deleteClassFn({ code: oldCode, dryRun: false, confirm: typed.trim() });
            track('class_deleted');
            // Another class of hers took its place (made in another tab): Free holds one, so stop there.
            if (done.nextClass) { await load(); return { other: className(state.classroom) }; }
        } catch (e) {
            // Gone already (an earlier try whose reply was lost): carry on and make the new one.
            // Any other failure may have lost only the reply, so ask whether the class is still there.
            if (!e || e.code !== 'functions/not-found') {
                const gone = await within(getDocFromServer(doc(db, 'artifacts', appId, 'classrooms', oldCode)), 10000).then((x) => !x.exists(), () => false);
                if (!gone) throw fail('delete', e);
            }
        }
    }
    let code = '';
    try {
        code = await within(createClass(state.user, name, { needMarker: replace || state.marker === null }), 20000);
    } catch (e) {
        const err = fail('create', e);
        // The class may exist with only the profile write lost: open it rather than strand her.
        const known = new Set(state.classes.map((c) => c.code));
        const made = (await within(readClasses(state.user.uid, '', null), 10000).catch(() => [])).find((c) => !known.has(c.code));
        const opened = made && await within(setDoc(doc(db, 'artifacts', appId, 'users', state.user.uid), { role: 'teacher', classroomCode: made.code }, { merge: true }), 10000).then(() => true, () => false);
        if (opened) code = made.code;
        else if (replace) { await goHomeWithNoClass(); return { gone: true }; }
        else throw err;
    }
    forgetOldClassSteps();
    await saveRestart(windowId, 'done').catch((e) => console.warn('[Mission Control] could not note the restart', e && e.code));
    await load();
    let carried = null;
    if (carry && (f || ty)) {
        try {
            // The "something that isn't here" line stays behind: it was already sent once.
            await saveFocus({ skills: (f && f.skills) || [], packs: (f && f.packs) || [], notSure: !!(f && f.notSure) }, { subject: (ty && ty.subject) || '', grades: (ty && ty.grades) || [], gap: '' });
            carried = true;
            renderAll();
        } catch (e) { console.warn('[Mission Control] the class type did not carry over', e && e.code); carried = false; }
    }
    return { code, carried };
}

/* Switching writes the new code to users/{uid}.classroomCode — the ACTIVE class. The rules
   only accept a class whose teacherUid is this teacher (teacherCodeOk), and every teacher
   grant follows it. */
async function switchClass(code) {
    showOnly('screen-loading');
    $('loading-note').textContent = 'Switching class…';
    try {
        await setDoc(doc(db, 'artifacts', appId, 'users', state.user.uid), { classroomCode: code }, { merge: true });
        await load();
        toast(`Now showing ${className(state.classes.find((c) => c.code === code))}.`);
    } catch (e) {
        console.warn('[Mission Control] switching class failed', e);
        showOnly('app');
        toast("Couldn't switch class. Please try again.", true);
    }
}

let nameMode = 'new';
function openNameDialog(mode) {
    nameMode = mode;
    $('name-title').textContent = mode === 'new' ? 'New class' : 'Rename this class';
    $('btn-name-save').textContent = mode === 'new' ? 'Create class' : 'Save name';
    $('name-input').value = mode === 'rename' ? (state.classroom.name || '') : '';
    $('name-error').hidden = true;
    openModal('name-dlg', $('name-input'));
}
$('name-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('name-input').value.trim();
    const err = $('name-error');
    if (!name) { err.textContent = 'Give the class a name.'; err.hidden = false; return; }
    $('btn-name-save').disabled = true;
    try {
        if (nameMode === 'rename') {
            await setDoc(doc(db, 'artifacts', appId, 'classrooms', state.code), { name }, { merge: true });
            state.classroom.name = name;
            const c = state.classes.find((x) => x.code === state.code); if (c) c.name = name;
            closeModal('name-dlg');
            paintHeader();
            toast('Class renamed.');
        } else {
            closeModal('name-dlg');
            showOnly('screen-loading');
            $('loading-note').textContent = 'Creating your class…';
            await createClass(state.user, name, { needMarker: state.marker === null });
            await load();
            toast(`${name} is ready. Its code is ${state.code}.`);
        }
    } catch (e2) {
        console.warn('[Mission Control] class name write failed', e2);
        if (nameMode === 'new') { showOnly('app'); toast("Couldn't create the class. Please try again.", true); }
        else { err.textContent = "Couldn't save that. Please try again."; err.hidden = false; }
    } finally {
        $('btn-name-save').disabled = false;
    }
});
$('btn-name-close').addEventListener('click', () => closeModal('name-dlg'));

/* ── modals: one at a time, Escape closes, focus returns ───────────────────── */
let lastFocus = null;
function openModal(id, focusEl) {
    lastFocus = document.activeElement;
    $(id).hidden = false;
    (focusEl || $(id).querySelector('button, a, input')).focus();
    if (MODAL_VIEW[id]) teacherView(MODAL_VIEW[id]);
}
function closeModal(id) {
    // Behind this one is a class that is gone, so there is nothing to go back to (sayDeleted).
    if (id === 'del-dlg' && delStuck) { window.location.reload(); return; }
    const was = !$(id).hidden;
    $(id).hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    if (was && MODAL_VIEW[id]) overlayClosed();
}
for (const id of ['pro-panel', 'name-dlg', 'del-dlg', 'rm-dlg']) {
    $(id).addEventListener('click', (e) => { if (e.target === $(id)) closeModal(id); });
}

/* ── the Pro panel ─────────────────────────────────────────────────────────── */
const PRO_WHY = {
    class: 'More than one class is a Pro feature',
    students: `See every student, not just the first ${FREE_STUDENT_LIMIT}`,
    guide: 'Every facilitator guide is included with Pro',
    csv: 'The choice-level CSV is a Pro feature',
    renew: 'Renew Mission Control Pro',
    upgrade: 'Mission Control Pro',
    guides: 'Every facilitator guide is included with Pro',
};
/* The Stripe Payment Link for the chosen billing (monthly or yearly), with what lets the
   founder match the payment to this teacher in Insider: their sign-in email prefilled
   (skipped when there is none) and their uid as client_reference_id. Card details are only
   ever typed on Stripe's own page. */
let billing = PRO_DEFAULT_PLAN;
function checkoutUrl(link) {
    const url = new URL(link);
    const email = state.user && state.user.email;
    if (email) url.searchParams.set('prefilled_email', email);
    if (state.user && state.user.uid) url.searchParams.set('client_reference_id', state.user.uid);
    return url.toString();
}
const anyCheckout = () => Object.values(PRO_PLANS).some((p) => p.checkoutUrl);
function paintBilling() {
    const p = PRO_PLANS[billing] || PRO_PLANS[PRO_DEFAULT_PLAN];
    document.querySelectorAll('#pro-panel [data-billing]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.billing === p.key)));
    document.querySelectorAll('#pro-panel [data-billing-price]').forEach((el) => { el.textContent = PRO_PLANS[el.dataset.billingPrice].label; });
    $('pro-price').textContent = p.label;
    const get = $('btn-get-pro');
    $('pro-soon').hidden = true;
    get.hidden = false;
    if (p.checkoutUrl) {
        get.href = checkoutUrl(p.checkoutUrl);
        get.textContent = state.plan.expired ? 'Renew Pro' : 'Get Pro';
        get.target = '_blank';
        get.rel = 'noopener';
        get.dataset.billing = p.key;
        $('pro-after').textContent = PRO_AUTO_ON
            ? 'Pay by card on Stripe. Pro turns on automatically, usually within a minute.'
            : 'Pay by card on Stripe. We turn Pro on for your account by hand within one business day.';
    } else if (anyCheckout()) {
        // This billing has no Payment Link yet (STRIPE_PRO_MONTHLY_LINK unset): no broken link,
        // just a note. The other option still works.
        get.hidden = true;
        get.removeAttribute('href');
        $('pro-soon').hidden = false;
        $('pro-after').textContent = '';
    } else {
        // No Payment Link at all: never card fields on this page, just an email.
        const subject = encodeURIComponent('Mission Control Pro');
        const body = encodeURIComponent(`Hi! I'd like Mission Control Pro (${p.name.toLowerCase()}).\n\nThe email I sign in with: ${(state.user && state.user.email) || ''}\n`);
        get.href = `mailto:${PRO_CONTACT_EMAIL}?subject=${subject}&body=${body}`;
        get.removeAttribute('target');
        get.textContent = 'Email us to get Pro';
        $('pro-after').textContent = 'We turn Pro on for your account. Schools can ask for an invoice.';
    }
}
document.querySelectorAll('#pro-panel [data-billing]').forEach((b) => b.addEventListener('click', () => { billing = b.dataset.billing; paintBilling(); }));
function openPro(reason) {
    $('pro-why').textContent = PRO_WHY[reason] || 'Mission Control Pro';
    $('cmp-classes').textContent = String(FREE_CLASS_LIMIT);
    $('cmp-students').textContent = String(FREE_STUDENT_LIMIT);
    $('pro-promise-text').textContent = PRO_PROMISE;
    $('pro-refund-link').href = PRO_REFUND_POLICY_URL;
    billing = PRO_DEFAULT_PLAN;
    paintBilling();
    openModal('pro-panel', $('btn-pro-close'));
    track('pro_panel_open', { reason: String(reason || '') });
}
$('btn-pro-close').addEventListener('click', () => closeModal('pro-panel'));
$('btn-get-pro').addEventListener('click', () => track('get_pro_click', { billing: $('btn-get-pro').dataset.billing || '' }));
document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-pro]');
    if (t) { e.preventDefault(); openPro(t.dataset.pro); }
});

/* ── code: poster, show on screen ────────────────────────────────────── */
// The poster's QR: /join/?c=CODE on whichever host serves this page. Best-effort.
function renderJoinQr(code) {
    const host = $('p-qr');
    const note = $('p-qr-note');
    try {
        if (typeof window.qrcode !== 'function') return;
        const qr = window.qrcode(0, 'M');
        qr.addData(`${location.origin}/join/?c=${encodeURIComponent(code)}`);
        qr.make();
        host.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true, title: `Join class ${code}` });
        host.hidden = false;
        note.hidden = false;
    } catch (e) {
        console.warn('[Mission Control] poster QR unavailable', e);
        host.hidden = true;
        note.hidden = true;
    }
}
$('btn-print-code').addEventListener('click', () => { track('poster_printed'); window.print(); });
function showWall(on) {
    const was = !$('wall').hidden;
    $('wall').hidden = !on;
    if (on) { lastFocus = document.activeElement; $('btn-hide-wall').focus(); teacherView('mc:poster'); }
    else { if (lastFocus) lastFocus.focus(); if (was) overlayClosed(); }
}
$('btn-hide-wall').addEventListener('click', () => showWall(false));
/* "Show my code on screen" in a rescue note (AA-182): /js/code-link.js kept the class and where the
   link was. Opens that class's code, switching to it first; a class that isn't hers is ignored. With a lesson ("Open a lesson"), that
   lesson's page opens instead, where Share to Google Classroom carries that class's code. */
async function openLinkedCode() {
    let link = null;
    try { link = JSON.parse(sessionStorage.getItem('ag_wall')); sessionStorage.removeItem('ag_wall'); } catch (e) { /* storage blocked */ }
    if (!link || !state.loaded || !state.classes.some((c) => c.code === link.code)) return;
    if (state.code !== link.code) await switchClass(link.code);
    if (state.code !== link.code || !state.loaded) return;
    track('rescue_open', { via: link.via, ...(link.lesson ? { itemId: link.lesson } : {}) });
    if (link.lesson) api.openDetail(link.lesson);
    else showWall(true);
}

/* ═════════════════════════════════════════════════════════════════════════════
   VIEWS. Mission Control's tabs are dashboard views now, reached from the rail and kept in
   the URL hash: Overview -> #class, Students -> #students, the drill-downs -> #reports.
   (Teacher guides are at /for-teachers/, AA-261; #guides goes there.) "Assign" is no longer a tab: it is Class overview's "Assign
   several" mode, and assigning to one student or a group (from Students) opens the same
   catalog there, exactly as the Assign tab did. setTab() keeps its old names so the moved
   code below still says what it means.
   ═════════════════════════════════════════════════════════════════════════════ */
const VIEW_OF_TAB = { overview: 'class', assign: 'class', students: 'students', reports: 'reports', live: 'live' };
const DEFAULT_TAB = { class: 'overview', students: 'students', reports: 'reports', live: 'live' };
let api = null;          // the dashboard's hooks (showView, renderCatalog), set by start()
let navigatingTo = null; // the tab setTab() asked for, while the dashboard switches view
function setTab(tab, { focus = false } = {}) {
    const view = VIEW_OF_TAB[tab] || 'class';
    navigatingTo = tab;
    if (api) api.showView(view, { focus });
    else renderView(view);
    navigatingTo = null;
}
// The dashboard calls this each time it shows a view. A rail click lands on the view's
// default (Class overview, not a half-finished "Assign several"; the Reports list, not the
// last drill-down); setTab() lands where it asked.
function renderView(view) {
    if (!DEFAULT_TAB[view]) return;
    if (view === 'live' && !liveOn()) view = 'class';
    showPane(view);
    showLiveChip();
    let tab = navigatingTo && VIEW_OF_TAB[navigatingTo] === view ? navigatingTo : DEFAULT_TAB[view];
    if (!navigatingTo && view === 'reports') state.drillId = null;
    state.tab = tab;
    tabView = viewOfTab(tab);
    // The private view needs only her classes, so it doesn't wait for the class to load.
    if (view === 'live' && liveV) liveV.open();
    if (!state.code) return;   // still loading: load() renders (and reports the view) when it is done
    renderTab(tab);
    tabView = viewOfTab(tab);  // after drawing: the Reports list knows now whether it shows Skills
    teacherView(tabView);
    scrollTop();
}
// Showcase (AA-58): the four Class panes sit side by side in the Class tab; show one and
// mark its chip.
function showPane(view) {
    document.querySelectorAll('.sc-cpane').forEach((p) => { p.hidden = p.dataset.pane !== view; });
    document.querySelectorAll('.sc-ctabs [data-sc-view]').forEach((a) => {
        if (a.dataset.scView === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
}
/* THE PRIVATE VIEW OF A LIVE LESSON (AA-217): ./live-view.js, loaded once her classes are known. Its
   chip shows while a class is live, and while the view is open. It never puts a name in an event. */
let liveV = null, liveLoading = null;
const liveOn = () => { const g = window.AG_CONFIG; return !!(g && g.missionControlFor && g.missionControlFor(state.user || auth.currentUser)); };
function showLiveChip() { $('chip-live').hidden = !(liveV && liveV.live.length) && !(liveOn() && location.hash === '#live'); }
async function followLive() {
    if (!liveOn()) return;
    try {
        liveLoading = liveLoading || import('./live-view.js').then((m) => m.mountLive($('pane-live'), {
            cap: (list) => capRoster(list, { limit: FREE_STUDENT_LIMIT, pro: state.plan.pro }),
            stopsOf: liveStopsOf, sayOf: liveSayOf, lessonOf: liveLessonOf, ready: readLiveSeries,
            onList() { showLiveChip(); window.dispatchEvent(new CustomEvent('ag:live')); },
            async openReport(code, lesson) {
                if (state.code !== code) await switchClass(code);
                if (state.code !== code) return;
                await readLiveClasses();
                window.agTeacher.openReport(lesson);
            },
        }));
        liveV = await liveLoading;
        liveV.classes(state.classes.map((c) => ({ code: c.code, name: className(c) })));
        if (location.hash === '#live') liveV.open();
        showLiveChip();
    } catch (e) { liveLoading = null; console.warn('[Mission Control] the live view did not load', e); }
}
function scrollTop() {
    const main = MAIN();
    if (main) main.scrollTop = 0;
    window.scrollTo({ top: 0 });
}

function renderAll() {
    $('cnt-students').textContent = state.allStudents.length || '';
    renderTab(state.tab);
    if (state.panelUid) renderPanel(state.panelUid);
    if (api) api.renderCatalog();   // the cards' Assign / Assigned ✓
}
function renderTab(tab) {
    const assigning = tab === 'assign';
    $('pane-overview').hidden = assigning;
    $('pane-assign').hidden = !assigning;
    { const ta = document.querySelector('.t-acts'); if (ta) ta.hidden = assigning; }
    if (tab === 'overview') renderOverview();
    else if (assigning) renderAssign();
    else if (tab === 'students') renderStudents();
    else if (tab === 'reports') renderReports();
}

/* ═════════════════════════════════════════════════════════════════════════════
   OVERVIEW
   ═════════════════════════════════════════════════════════════════════════════ */
function capBanner() {
    if (state.plan.pro || !state.hiddenCount) return '';
    return `<div class="banner"><span><strong>${state.students.length} of ${state.allStudents.length} students.</strong> Students can always join and play. On the free plan you'll see the first ${FREE_STUDENT_LIMIT} here.</span>
        <button class="btn sm" type="button" data-pro="students">See Pro</button></div>`;
}
function classItems() {
    const c = state.classroom || {};
    return [...(c.assignedModules || []), ...(c.assignedGames || []), ...(c.assignedSims || [])];
}
/* Español (2026-11-27): a link to the /espanol/ hub. The stories themselves are tracked and
   assignable from their cards (Español view, Assign several); this card is only the way in. Icon: Lucide "languages", copied from the bundled
   /assets/js/lucide.min.js. Self-contained; the Mission Control redesign replaces it. */
const ESPANOL_CARD = `<a class="es-card" href="/espanol/">
      <span class="ic" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg></span>
      <span class="meta"><b lang="es">Español</b>Spanish stories for your students, free.</span>
      <span class="chev" aria-hidden="true">›</span></a>`;
/* The class at a glance: the four numbers, Assigned work and Could use a check-in, on the
   Class tab's Overview. */
function renderOverview() {
    const ae = document.activeElement, keep = ae && ae.closest && ae.closest('#ckin') ? ae.id : '';
    $('pane-overview').innerHTML = capBanner() + checkinHtml() + classSummaryHtml() + historyNote() + ESPANOL_CARD;
    if (keep && $(keep)) $(keep).focus();
}

/* TEACHER CHECK-IN (TF1, AA-123, 2026-12-19). A small card at the top of the Overview, never a
   pop-up: once at least half of the students a module was assigned to have finished it, or its
   due date has passed, it asks "How did [module] go with [class]?" with three one-tap rows and
   an optional box. Sending writes, in one batch: teacher_checkins/{code}_{moduleId} (rules #7c:
   only for a class this teacher owns, once; only the admin reads it), a message for Insider's
   Inbox (kind 'checkin') and classrooms/{code}.checkins[moduleId] = 'sent'. "Not now" stores
   'later' (back next visit), and a second one 'never'. checkin.js holds the rules of when. */
function checkinItems() {
    const items = classItems();
    const extraOnly = unionAll().filter((id) => !items.includes(id));
    return [...items.map((id) => [id, false]), ...extraOnly.map((id) => [id, true])].filter(([id]) => state.registryById.has(id)).map(([id, justFor]) => {
        const who = justFor ? state.students.filter((s) => allAssignedIds(s.mine).includes(id)) : state.students;
        const w = whoFor(id);
        return { id, assigned: who.length, done: who.filter((s) => statusFor(s, id).done).length, due: (w && w.due) || '' };
    });
}
const checkinStates = () => ((state.classroom && state.classroom.checkins) || {});
const snoozedHere = () => (state.checkinSnoozed[state.code] || (state.checkinSnoozed[state.code] = new Set()));
const ckClassName = () => { const n = className(state.classroom); return n === 'Your class' ? 'your class' : n; };
/* MH1 (AA-138): her record across every class, with this class as it stands now. */
function checkinPace() {
    const here = { ...(state.classroom || {}), code: state.code };
    const others = (state.classes || []).filter((c) => c.code !== state.code);
    return CK.pace([...others, here]);
}
// Keep the class list in step with this class, so pace() sees what was just written.
function patchClass(patch) {
    state.classroom = { ...state.classroom, ...patch };
    const c = (state.classes || []).find((x) => x.code === state.code);
    if (c) Object.assign(c, patch);
}
const logOf = () => ((state.classroom && state.classroom.checkinLog) || {});
function checkinHtml() {
    if (state.readOnly || !state.code || !state.students.length) return '';
    if (state.checkinSent && state.checkinSent.code === state.code) {
        return `<section class="box ckin" id="ckin" aria-labelledby="ckin-h"><h2 id="ckin-h" class="sr">Check-in sent</h2>
            <p class="ckin-thanks" role="status" aria-live="polite"><b>${esc(state.checkinSent.name)}:</b> ${esc(CK.THANKS)}</p></section>`;
    }
    const it = CK.cardFor(checkinItems(), checkinStates(), snoozedHere(), state.code, checkinPace(), (id) => Number(state.checkinAgain[id]) || 0);
    if (!it) return '';
    // One ask a week (AA-134): not in a week the Comms focus ask was shown first.
    if (!CK.askAllowed('checkin', classAsks())) return '';
    noteAsk('checkin');
    if (it.fresh) checkinShown(it.id, it.row);
    const d = state.checkinDraft.id === it.id ? state.checkinDraft : (state.checkinDraft = { id: it.id, picked: {}, comment: '' });
    const name = itemOf(it.id).name;
    const again = checkinStates()[it.id] === 'later';
    const q = CK.QUESTIONS.find((x) => x.key === it.row);
    const row = `<fieldset class="ckq" role="radiogroup" aria-labelledby="ckq-label"><legend id="ckq-label">${esc(q.ask)}</legend><div class="ckopts">${q.options.map((o) => `<label class="ckopt"><input type="radio" name="ck-${q.key}" id="ck-${q.key}-${o.v}" value="${o.v}"${d.picked[q.key] === o.v ? ' checked' : ''}><span>${esc(o.label)}</span></label>`).join('')}</div></fieldset>`;
    const n = d.comment.length;
    return `<section class="box ckin" id="ckin" aria-labelledby="ckin-h" data-ckin="${esc(it.id)}" data-ckin-row="${esc(it.row)}">
        <div class="boxhead"><div><h2 id="ckin-h">${esc(CK.header(name, ckClassName()))}</h2>
          <p class="sub">${it.why === 'due' ? 'Its due date has passed.' : `${it.done} of ${it.assigned} students finished it.`} One tap, read by the person who builds these. Your students never see it.</p></div>
          <button class="btn ghost sm" type="button" data-ckin-act="later">${again ? "Don't ask about this one again" : 'Not now'}</button></div>
        <form id="ckin-form" novalidate>
          ${row}
          <label class="cklabel" for="ckin-comment">Anything else? <span class="opt">(optional)</span></label>
          <textarea id="ckin-comment" rows="3" maxlength="${CK.COMMENT_MAX}" placeholder="${esc(CK.PLACEHOLDER)}" aria-describedby="ckin-count">${esc(d.comment)}</textarea>
          <p class="note" id="ckin-count">${n} of ${CK.COMMENT_MAX} characters</p>
          <div class="row ckin-send"><button class="btn sm" type="submit" id="ckin-send">Send</button><span id="ckin-status" role="status" aria-live="polite"></span></div>
        </form></section>`;
}
/* CLASS FOCUS SKILLS (AA-134, FS1). The Showcase draws the focus sheet (/dashboard/focus.js);
   these are its writes, like every other one in here.
     classrooms/{code}.focus          { skills (≤3), packs, notSure, setAt }: ids only, students read it
     users/{uid}.teaching.{code}      { subject, grades, gap, at }: the teacher's own profile only
     classrooms/{code}.asks           the weekly ask cap and the focus ask's Not nows (checkin.js) */
const classAsks = () => ((state.classroom && state.classroom.asks) || {});
const askNoted = new Set();   // `${code}:${kind}` written on this load
function noteAsk(kind) {
    const code = state.code;
    if (!code || state.readOnly || askNoted.has(`${code}:${kind}`)) return;
    const patch = CK.askShownPatch(kind, classAsks());
    askNoted.add(`${code}:${kind}`);
    if (!patch) return;
    state.classroom = { ...state.classroom, asks: { ...classAsks(), ...patch } };
    setDoc(doc(db, 'artifacts', appId, 'classrooms', code), { asks: patch }, { merge: true })
        .catch((e) => console.warn('[Mission Control] could not note the ask', e && e.code));
}
async function saveFocus(focus, teaching) {
    const code = state.code;
    const user = state.user;
    if (!code || !user || state.readOnly) throw new Error('read-only');
    const f = { skills: focus.skills, packs: focus.packs, notSure: !!focus.notSure, setAt: serverTimestamp() };
    const t = { subject: teaching.subject || '', grades: teaching.grades || [], gap: teaching.gap || '', at: serverTimestamp() };
    const batch = writeBatch(db);
    batch.set(doc(db, 'artifacts', appId, 'classrooms', code), { focus: f }, { merge: true });
    batch.set(doc(db, 'artifacts', appId, 'users', user.uid), { teaching: { [code]: t } }, { merge: true });
    await batch.commit();
    const now = Timestamp.now();
    state.classroom = { ...state.classroom, focus: { ...f, setAt: now } };
    const c = state.classes.find((x) => x.code === code);
    if (c) c.focus = state.classroom.focus;
    state.me = { ...state.me, teaching: { ...((state.me && state.me.teaching) || {}), [code]: { ...t, at: now } } };
}
async function focusLater(patch) {
    const code = state.code;
    if (!code || state.readOnly) return;
    state.classroom = { ...state.classroom, asks: { ...classAsks(), ...patch } };
    await setDoc(doc(db, 'artifacts', appId, 'classrooms', code), { asks: patch }, { merge: true });
}

/* The first time a card shows: stamp it on the class (her weekly cap and which row it asks) and
   record checkin_shown on the teacher stream. Once per showing: the stamp makes it not fresh. */
function checkinShown(id, row) {
    const cur = logOf()[id] || {};
    // A card shown again after a "Not now" a week ago: a new showing, so its old ending goes,
    // but when it was dismissed stays (laterAt), so two dismissals in a row still pause her.
    const laterAt = cur.out === 'later' ? Number(cur.at) || null : null;
    const entry = { row, shownAt: Date.now(), ...(laterAt ? { laterAt } : {}) };
    patchClass({ checkinLog: { ...logOf(), [id]: entry } });
    track('checkin_shown', { row, moduleId: id });
    setDoc(doc(db, 'artifacts', appId, 'classrooms', state.code), { checkinLog: { [id]: { ...entry, out: deleteField(), at: deleteField(), ...(laterAt ? {} : { laterAt: deleteField() }) } } }, { merge: true })
        .catch((e) => console.warn('[Mission Control] stamping the check-in failed', e && e.code));
}
// How the card ended, on its checkinLog entry: 'sent', 'later' or 'never', and when.
function checkinEnded(id, out) {
    const cur = logOf()[id] || {};
    const entry = { ...cur, out, at: Date.now() };
    patchClass({ checkinLog: { ...logOf(), [id]: entry } });
    return { checkinLog: { [id]: { out, at: entry.at } } };
}
async function checkinDismiss(id) {
    const next = CK.dismissState(checkinStates()[id]);
    const row = (logOf()[id] || {}).row || null;
    snoozedHere().add(id);
    const ended = checkinEnded(id, next);
    patchClass({ checkins: { ...checkinStates(), [id]: next } });
    renderOverview();
    toast(next === 'never' ? "Got it. We won't ask about this one again." : "Not now. We'll ask another time.");
    track('checkin_dismissed', { row, moduleId: id });
    try {
        await setDoc(doc(db, 'artifacts', appId, 'classrooms', state.code), { checkins: { [id]: next }, ...ended }, { merge: true });
    } catch (e) { console.warn('[Mission Control] saving the check-in dismissal failed', e && e.code); }
}
async function checkinSend(id) {
    const d = state.checkinDraft;
    const st = $('ckin-status');
    const box = $('ckin');
    const row = (box && box.dataset.ckinRow) || (logOf()[id] || {}).row;
    const a = CK.answers(row, d.picked, d.comment);
    if (!a.ok) {
        if (st) st.textContent = 'Pick one answer first.';
        const q = CK.QUESTIONS.find((x) => x.key === row);
        const first = q && $(`ck-${q.key}-${q.options[0].v}`);
        if (first) first.focus();
        return;
    }
    const btn = $('ckin-send');
    if (btn) btn.disabled = true;
    if (st) st.textContent = 'Sending…';
    const code = state.code, user = state.user || auth.currentUser;
    const name = itemOf(id).name, cname = className(state.classroom);
    try {
        const batch = writeBatch(db);
        const ref = doc(db, 'artifacts', appId, 'teacher_checkins', CK.checkinId(code, id));
        batch.set(ref, { teacherUid: user.uid, classCode: code, moduleId: id, ...a.data, createdAt: serverTimestamp() });
        batch.set(doc(collection(db, 'artifacts', appId, 'messages')), {
            senderUid: user.uid, senderName: user.displayName || (state.classroom && state.classroom.teacherName) || 'Teacher', senderEmail: user.email || null,
            source: 'Teacher check-in', kind: 'checkin', checkinId: ref.id, moduleId: id, classCode: code,
            message: CK.messageText(name, cname, a.data), timestamp: serverTimestamp(), isGuest: false,
        });
        const ended = checkinEnded(id, 'sent');
        batch.set(doc(db, 'artifacts', appId, 'classrooms', code), { checkins: { [id]: 'sent' }, ...ended }, { merge: true });
        await batch.commit();
        patchClass({ checkins: { ...checkinStates(), [id]: 'sent' } });
        track('checkin_answered', { row, moduleId: id });
        state.checkinDraft = { id: null, picked: {}, comment: '' };
        state.checkinSent = { code, name };
        renderOverview();
        const t = document.querySelector('#ckin .ckin-thanks');
        if (t) { t.tabIndex = -1; t.focus(); }
    } catch (e) {
        console.warn('[Mission Control] sending the check-in failed', e && e.code);
        if (btn) btn.disabled = false;
        if (st) st.textContent = 'That did not send. Your answers are still here: try again.';
    }
}
$('pane-overview').addEventListener('change', (e) => {
    const r = e.target.closest && e.target.closest('#ckin input[type="radio"]');
    if (!r) return;
    state.checkinDraft.picked[r.name.replace(/^ck-/, '')] = r.value;
    const st = $('ckin-status'); if (st) st.textContent = '';
});
$('pane-overview').addEventListener('input', (e) => {
    if (e.target.id !== 'ckin-comment') return;
    state.checkinDraft.comment = e.target.value.slice(0, CK.COMMENT_MAX);
    const c = $('ckin-count'); if (c) c.textContent = `${state.checkinDraft.comment.length} of ${CK.COMMENT_MAX} characters`;
});
$('pane-overview').addEventListener('submit', (e) => {
    if (e.target.id !== 'ckin-form') return;
    e.preventDefault();
    const box = e.target.closest('[data-ckin]');
    if (box) checkinSend(box.dataset.ckin);
});
$('pane-overview').addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ckin-act="later"]');
    const box = b && b.closest('[data-ckin]');
    if (box) checkinDismiss(box.dataset.ckin);
});
// One row of assigned work; tapping it opens that piece of work's report.
function workRow(id, justFor) {
    const students = state.students;
    const it = itemOf(id);
    const who = justFor ? students.filter((s) => allAssignedIds(s.mine).includes(id)) : students;
    const done = who.filter((s) => statusFor(s, id).done).length;
    const np = it.kind === 'story' ? presentedFor(id).length : 0;
    const hint = it.course ? 'see stops, practice days and the checkpoint' : it.kind === 'story' ? `see where the class split${np ? ` · ${plural(np, 'presented session')}` : ''}` : (it.kind === 'video' ? 'see how the class answered' : 'see where they got stuck');
    const pct = who.length ? Math.round(done / who.length * 100) : 0;
    const verb = it.type === 'game' ? 'played' : 'finished';
    const w = whoFor(id);
    const due = w && w.due ? ` · ${dueLabel(w.due).toLowerCase()}` : '';
    return `<button class="wi" type="button" data-drill="${esc(id)}">
        <span class="ic t-${it.type}" aria-hidden="true">${ICONS[shownType(it)] || ICONS.lab}</span>
        <span><b>${esc(it.name)}</b><span class="meta">${typeLabel(it)} · ${esc(minutesText(it))}${justFor ? ` · just for ${plural(who.length, 'student')}` : ' · whole class'}${due} · ${hint}</span></span>
        <span class="prog">${done} of ${who.length} ${verb}<span class="bar" aria-hidden="true"><i style="width:${pct}%"></i></span></span>
        <span class="chev" aria-hidden="true">›</span></button>`;
}
function classSummaryHtml() {
    const items = classItems();
    const students = state.students;
    if (!students.length) return setupSteps(items.length > 0);

    const n = students.length;
    const { active } = activeThisWeekOf(students);   // metrics.js isActive, as the Friday email counts it
    const finishedOne = students.filter((s) => allAssignedIds(s.mine).some((id) => statusFor(s, id).done)).length;
    const weekMs = students.reduce((a, s) => a + s.weekMs, 0);
    const cap = state.plan.pro ? '' : ` <small>of ${FREE_STUDENT_LIMIT}</small>`;
    const stats = `<div class="stats">
        <div class="stat"><div class="k">Students in this class</div><div class="n">${n}${cap}</div>
          ${state.plan.pro ? '<div class="s">Everyone who joined with your code</div>' : `<div class="meter" aria-hidden="true"><i style="width:${Math.min(100, Math.round(n / FREE_STUDENT_LIMIT * 100))}%"></i></div>`}</div>
        <div class="stat"><div class="k">Active this week</div><div class="n">${active} <small>of ${n}</small></div><div class="s">Did some work in the last 7 days</div></div>
        <div class="stat"><div class="k">Finished at least one</div><div class="n">${finishedOne} <small>of ${n}</small></div><div class="s">Of the work you assigned them</div></div>
        <div class="stat"><div class="k">Time on task this week</div><div class="n">${state.sessionsReadable ? (() => { const [v, u] = fmtMins(weekMs).split(' '); return `${esc(v)} <small>${esc(u)}</small>`; })() : '—'}</div><div class="s">Only while the tab was in use</div></div>
      </div>`;

    // Assigned work: the class set, then anything only some students were given.
    const extraOnly = unionAll().filter((id) => !items.includes(id));
    const work = items.length || extraOnly.length
        ? items.map((id) => workRow(id, false)).join('') + extraOnly.map((id) => workRow(id, true)).join('')
        : '<div class="empty">Nothing is assigned yet. <button class="link" type="button" data-goto="assign">Choose work</button>, or tap Assign on any lesson, game or simulation, and it appears here.</div>';

    const checkRows = checkInRows(students);
    const check = checkRows.length
        ? `<div class="check">${checkRows.slice(0, 6).map((r) => `<div class="ck">
              <span><b>${esc(r.name)}</b> ${flagTags(r)}<div class="why">${esc(checkInReason(r))}</div></span>
              <button class="link" type="button" data-open="${esc(r.uid)}">Open</button></div>`).join('')}</div>
           ${checkRows.length > 6 ? `<p class="note"><button class="link" type="button" data-goto="students" data-filter="check">See all ${checkRows.length} on Students</button></p>` : ''}`
        : '<div class="empty">Nobody right now. Everyone is moving at the pace you would expect.</div>';

    return stats + `<div class="cols">
        <div class="box"><div class="boxhead"><div><h2>Assigned work</h2><p class="sub">Tap one to see each step, each choice and who got stuck.${items.length || extraOnly.length ? ' Times are our estimates.' : ''}</p></div>
          ${state.readOnly ? '' : '<button class="btn ghost sm" type="button" data-goto="assign">Assign more</button>'}</div>
          ${work}
          <p class="note">Counts include only students who joined this class. If a student plays a game at home on a device that never joined, it won't show here.</p></div>
        <div class="box"><h2>Could use a check-in</h2><p class="sub">${esc(flagCountLine(students))}. Not grades — just where to look.</p>${check}</div>
      </div>`;
}

/* REPORTS (2026-11-27, prompt R): one tab per kind of work. Each tab lists that kind's
   assigned items for this class (Español also lists a story the class has played without it
   being assigned); tapping one opens today's drill-down for it, unchanged. The last tab is
   remembered per teacher, on this device. */
const REPORT_TABS = [
    { id: 'lessons', label: 'Lessons', none: 'No lessons assigned yet.', from: 'Lab Packs', href: '#packs' },
    { id: 'challenges', label: 'Challenges', none: 'No Challenges assigned yet.', from: 'Lab Packs', href: '#packs' },
    { id: 'games', label: 'Games', none: 'No games assigned yet.', from: 'Games', href: '#games' },
    { id: 'sims', label: 'Simulations', none: 'No simulations assigned yet.', from: 'Simulations', href: '#sims' },
    { id: 'schoolhouse', label: "Jodi's Schoolhouse", none: 'Nothing from Jodi\'s Schoolhouse assigned yet.', from: "Jodi's Schoolhouse", href: '#labs' },
    { id: 'skilllabs', label: 'Skills Labs', none: 'No Skills Labs assigned yet.', from: 'Skills Labs', href: '#labs' },
    { id: 'espanol', label: 'Español', none: 'No Español stories assigned or played yet.', from: 'Español', href: '#espanol' },
    { id: 'videos', label: 'Videos', none: 'No videos assigned yet.', from: 'Videos', href: '#videos' },
];
function reportKindOf(id) {
    const it = itemOf(id);
    if (it.kind === 'story') return 'espanol';
    if (it.kind === 'video') return 'videos';
    if (it.kind === 'skill-lab') return 'skilllabs';
    if (it.kind === 'your-move') return 'yourmove';
    if (it.kind === 'core') return 'schoolhouse';
    if (it.type === 'sim') return 'sims';
    if (it.type === 'game') return 'games';
    return it.type === 'challenge' ? 'challenges' : 'lessons';
}
const stories = () => [...state.registryById.values()].filter((m) => m.type === 'story' && !m.retired);
function reportIds() {
    const out = unionAll();
    for (const id of playedStoryIds(stories(), state.students)) if (!out.includes(id)) out.push(id);
    for (const p of state.presented) if (state.registryById.has(p.story) && !out.includes(p.story)) out.push(p.story);
    for (const l of state.liveClasses || []) if (state.registryById.has(l.lesson) && !out.includes(l.lesson)) out.push(l.lesson);
    return out;
}
const presentedFor = (id) => state.presented.filter((p) => p.story === id);
const reportTabKey = () => `mc_reports_tab_${(state.user && state.user.uid) || 'me'}`;
function reportTab() {
    if (state.reportTab) return state.reportTab;
    let saved = null;
    try { saved = localStorage.getItem(reportTabKey()); } catch (e) { /* storage blocked */ }
    state.reportTab = REPORT_TABS.some((t) => t.id === saved) ? saved : 'lessons';
    return state.reportTab;
}
function setReportTab(id, focus) {
    if (!REPORT_TABS.some((t) => t.id === id)) return;
    state.reportTab = id;
    try { localStorage.setItem(reportTabKey(), id); } catch (e) { /* storage blocked */ }
    renderReports();
    if (focus) { const b = $(`rtab-${id}`); if (b) b.focus(); }
}
function renderReports() {
    const pane = $('pane-reports');
    if (state.drillId) { pane.innerHTML = renderDrill(state.drillId); return; }
    const skills = skillsCardHtml();
    state.skillsShown = !!skills;
    const items = classItems();
    const ids = reportIds();
    const cur = reportTab();
    const tab = REPORT_TABS.find((t) => t.id === cur);
    const mine = ids.filter((id) => reportKindOf(id) === cur);
    const assigned = unionAll();
    const tabs = REPORT_TABS.map((t) => {
        const n = ids.filter((id) => reportKindOf(id) === t.id).length;
        const on = t.id === cur;
        return `<button class="rtab" type="button" role="tab" id="rtab-${t.id}" data-rtab="${t.id}" aria-selected="${on}" aria-controls="rpanel" tabindex="${on ? 0 : -1}"${t.id === 'espanol' ? ' lang="es"' : ''}>${t.label}<span class="n" lang="en">${n}<span class="sr"> to report</span></span></button>`;
    }).join('');
    const body = mine.length
        ? `<div class="box"><h2${cur === 'espanol' ? ' lang="es"' : ''}>${tab.label}</h2><p class="sub">${cur === 'espanol' ? 'Pick a story to see where the class split at each Puerta.' : 'Pick one to see each step, each choice and who got stuck.'}</p>
            ${mine.map((id) => workRow(id, assigned.includes(id) && !items.includes(id))).join('')}
            <p class="note">Counts include only students who joined this class.</p></div>`
        : `<div class="box"><p class="empty">${tab.none} <a class="link" href="${tab.href}">Assign one from ${tab.from}.</a></p></div>`;
    pane.innerHTML = `${skills || goalsCardHtml()}<div class="rtabs" role="tablist" aria-label="Reports, by kind of work">${tabs}</div>
        <div role="tabpanel" id="rpanel" aria-labelledby="rtab-${cur}" tabindex="0">${body}</div>`;
    syncReportsView();
}

/* ═════════════════════════════════════════════════════════════════════════════
   SKILLS (AA-130, SK1, 2026-12-19). The top of the Reports list, when the class has any
   module whose registry row tags its items with skills (Digital Decisions today). The
   teacher's Monday question: what do I reteach, and to whom? Nothing new is collected: the
   choices Reports already reads, joined at read time to the registry's `items` and the skill
   catalog (public/data/skills.json) by derive.js skillSplits(). The numbers are first tries,
   never a grade, and the word "mastery" is never used.
   ═════════════════════════════════════════════════════════════════════════════ */
function skillItems() {
    // Labs and Challenges by step; games by round and videos by check stop (AA-144): derive.js
    // skillItemsFor, the same rule Insider's teacher demand uses.
    return skillItemsFor([...state.registryById.values()], unionAll(), MODULE_DATA);
}
/* Where a reteach points, in a teacher's words: "Case 3", "Scenario 12", "its phishing rounds",
   "one of its rounds", "Stop 2" (AA-144). `title` is what the item asks, when there is one. */
function skillWhere(row, step) {
    const key = String(step);
    if (ROUND_KEY.test(key)) {
        const it = row && row.items && row.items[key];
        if (it && it.teach) return { where: it.teach, title: '', teaches: true };   // the round that teaches it, not the one that checks it (AA-262)
        if (/^(l\d|mon)-/.test(key)) return { where: skillLabItem(key, row && row.items), title: '' };
        const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
        if (kind === 'stop') {
            const n = Number(String(id).replace(/\D+/g, ''));
            return { where: n ? `Stop ${n}` : 'a check stop', title: '' };
        }
        if (kind === 'cat') return { where: `its ${id.replace(/-/g, ' ')} rounds`, title: '' };
        // AA-145, the historias: "Puerta 2", "the stop in chapter 4", "its Aduana, item 3".
        if (kind === 'puerta') return { where: it && it.name ? esc(it.name) : `Puerta ${id}`, title: '' };   // a story in its second version names its stops
        if (kind === 'part') return { where: `the stop in chapter ${String(id).replace(/^c(\d+).*$/, '$1')}`, title: '' };
        if (kind === 'emb' || kind === 'adu') return { where: `its ${kind === 'emb' ? 'Embarque' : 'Aduana'}, item ${String(id).replace(/\D+/g, '')}`, title: '' };
        return { where: 'one of its rounds', title: '' };
    }
    const title = MODULE_DATA[row.id] ? (MODULE_DATA[row.id].steps[step] || {}).title || '' : '';
    return { where: row.type === 'challenge' ? `Scenario ${step + 1}` : `Case ${step + 1}`, title };
}
/* THE SKILL A STUDENT PICKED AS A GOAL (AA-206, IC1): users/{uid}.skillGoal { skill, at }, theirs
   alone to set, change or clear. null with none, with a skill the catalog no longer has, for a
   student whose activity isn't recorded, and for a class-totals-only skill (never a goal). */
function goalOf(s) {
    const g = s && !s.activityOff && s.raw.row.role !== 'teacher' ? s.raw.row.skillGoal : null;
    const k = g && state.skillCatalog && typeof g.skill === 'string' ? state.skillCatalog[g.skill] : null;
    return k && !skillTotalsOnly({ id: g.skill }, state.skillCatalog) ? { id: g.skill, name: k.studentName || k.name, canDo: k.canDo || '', at: toMillis(g.at) } : null;
}
// "1 of 2 lessons": the student's own count (/js/skill-badges.js), from the answers read here, second
// chances included (AA-208). '' when those couldn't be read: no number rather than a wrong one.
function goalHave(s, id) {
    if (!s.raw.secondTries) return '';
    const registry = [...state.registryById.values()];
    let tries = [];
    for (const m of registry) {
        if (!m.items || m.retired || skipsBadges(m)) continue;
        if (MODULE_DATA[m.id]) tries = tries.concat(firstTriesFromAttempts(MODULE_DATA[m.id], s.raw.attempts));
        else if (m.type === 'sim') tries = tries.concat(firstTriesFromRecord(m.id, s.raw.progress[m.id]));
        else if (m.series) tries = tries.concat(firstTriesFromEvents((s.raw.events || []).filter((e) => e.module === m.id)));
    }
    const b = badgeStates({ firstTries: tries, secondTries: s.raw.secondTries, registry, catalog: state.skillCatalog }).find((x) => x.id === id);
    if (!b) return `0 of ${NEED} lessons`;
    const again = b.shownIn.filter((x) => x.second).length;
    return `${b.have >= NEED ? 'Badge earned: ' : ''}${b.have} of ${NEED} lessons${!again ? '' : again === b.have ? `, on ${again === 1 ? 'a second question' : 'second questions'}` : ', one on a second question'}`;
}
function goalPanel(s) {
    const g = goalOf(s);
    if (!g) return '';
    return `<div class="sec">Goal</div>
      <div class="sgoal"><b>${esc(g.canDo)}</b><p class="meta">${[goalHave(s, g.id), g.at ? `picked ${esc(fmtDate(g.at))}` : ''].filter(Boolean).join(' · ')}</p></div>`;
}
/* "Goals students picked", in Reports' Skills card: most picked first, with who. */
function goalsHtml() {
    const by = new Map();
    for (const s of state.students) { const g = goalOf(s); if (g) (by.get(g.id) || by.set(g.id, { g, who: [] }).get(g.id)).who.push(s); }
    const rows = [...by.values()].sort((a, b) => b.who.length - a.who.length || a.g.name.localeCompare(b.g.name));
    return `<div class="sk-goals"><h3>Goals students picked</h3>${rows.length
        ? `<ul>${rows.map(({ g, who }) => `<li><b>${esc(g.name)}</b> <span class="meta">${plural(who.length, 'student')}</span><div>${nameLinks(who)}</div></li>`).join('')}</ul>`
        : '<p class="note">No goals picked yet.</p>'}</div>`;
}
/* A class with students and no skill-tagged work yet: the same card, goals only. A student can pick
   one before anything is assigned, and their bar says "Your teacher can see this" (AA-206).
   state.skillsShown stays false: there are no skill numbers here to have looked at. */
function goalsCardHtml() {
    if (!state.skillCatalog || !state.students.length) return '';
    return `<section class="box sk-card" aria-labelledby="sk-h"><h2 id="sk-h">Skills</h2>${goalsHtml()}</section>`;
}
const skillPct = (x) => `${Math.round(x * 100)}%`;
const skillBand = (x) => (x >= 0.7 ? 'hi' : x >= 0.5 ? 'mid' : 'lo');
/* "Case", "Case or scenario", "Case, game round or video check", "story question": what the card's items are. */
function itemWords(mods) {
    const types = new Set(mods.map((id) => (state.registryById.get(id) || {}).type));
    const words = [];
    if (types.has('lab') || (!types.has('challenge') && !types.has('game') && !types.has('video') && !types.has('story') && !types.has('sim'))) words.push('Case');
    if (types.has('challenge')) words.push('scenario');
    if (types.has('game')) words.push('game round');
    if (types.has('video')) words.push('video check');
    if (mods.some((id) => (state.registryById.get(id) || {}).shelf === 'skills-labs')) words.push('Skills Lab answer');   // AA-166
    if (mods.some((id) => (state.registryById.get(id) || {}).shelf === 'your-move')) words.push('Your Move answer');   // AA-262
    if (mods.some((id) => { const r = state.registryById.get(id) || {}; return r.type === 'sim' && !r.shelf; })) words.push('simulation answer');   // AA-216
    if (types.has('story')) words.push('story question');   // a historia's Puerta, stop or check (AA-145)
    return words.length > 1 ? `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}` : words[0];
}
function skillsCardHtml() {
    const cat = state.skillCatalog;
    const items = skillItems();
    const mods = Object.keys(items);
    if (!cat || !mods.length) return '';
    const res = skillSplits(MODULE_DATA, items, state.students);
    const rows = res.skills.filter((k) => cat[k.id]);
    const nameOf = (k) => cat[k.id].name;
    // Class totals only (AA-142): a hard-feelings skill is never shown student by student.
    const totalsOnly = (k) => skillTotalsOnly(k, cat);
    const re = reteachFirst(res, cat);
    const enoughAny = rows.some((k) => k.enough && k.share != null);
    let first = '';
    if (re) {
        const k = re.skill;
        const lab = re.where ? state.registryById.get(re.where.module) : null;
        // A Challenge's items are scenarios; a lab's are Cases; a game's are rounds; a video's, stops.
        const { where, title, teaches } = lab ? skillWhere(lab, re.where.step) : { where: '', title: '' };
        first = `<div class="sk-re"><p class="sk-rek">Reteach first</p>
            <p class="sk-ret">${esc(nameOf(k))} <span>${skillPct(k.share)} right on the first try</span></p>
            <p>${esc(cat[k.id].canDo)}</p>
            ${lab ? `<p class="sk-use">Use ${esc(lab.name)}, ${where}${title ? `: ${esc(endSentence(title))}` : '.'} ${teaches ? 'That\'s the round that teaches it.' : 'That\'s where most of them missed it.'}</p>` : ''}
            <div class="sk-b">${lab ? `<button class="btn sm" type="button" data-sk-open="${esc(lab.id)}">Open that report</button>` : ''}
              ${totalsOnly(k) ? '' : `<button class="btn ghost sm" type="button" data-sk-who="${esc(k.id)}" aria-controls="sk-grid">Who needs it</button>`}</div>
            ${totalsOnly(k) ? '<p class="note">Shown as class totals only.</p>' : ''}</div>`;
    } else if (enoughAny) {
        first = '<div class="sk-re good"><p class="sk-rek">Nothing urgent</p><p class="sk-ret">Every skill is at 70% or better on the first try.</p></div>';
    }
    const list = rows.map((k) => {
        const v = k.enough && k.share != null
            ? `<span class="sk-bar" aria-hidden="true"><i class="${skillBand(k.share)}" style="width:${Math.round(k.share * 100)}%"></i></span><span class="sk-p">${skillPct(k.share)}<span class="sr"> right on the first try</span></span>`
            : '<span class="sk-few">Not enough yet</span>';
        // AA-144: help next to the thing. A row fed by a game's rounds says so.
        const rounds = k.items.some((it) => it.checks && /^(cat|scn):/.test(String(it.step)) && (state.registryById.get(it.module) || {}).type === 'game');
        return `<li class="sk-row${k.enough ? '' : ' few'}"><div class="sk-n"><b>${esc(nameOf(k))}</b><small>${esc(cat[k.id].canDo)}</small>${rounds ? '<small class="sk-gr">Includes game rounds.</small>' : ''}</div>
            <div class="sk-v">${v}<small>${plural(k.students, 'student')} · ${plural(k.checks, 'check')}${totalsOnly(k) ? ' · class totals only' : ''}</small></div></li>`;
    }).join('');
    const cols = rows.filter((k) => k.checks && !totalsOnly(k));
    const cell = (s, k) => {
        const b = k.byStudent.get(s.uid);
        const name = esc(cat[k.id].studentName || nameOf(k));
        if (!b) return `<td class="na"><span aria-hidden="true">·</span><span class="sr">${name}: not reached yet</span></td>`;
        const cls = b.right === b.checks ? 'y' : b.right === 0 ? 'n' : 'm';
        const mark = { y: '✓', m: '~', n: '✗' }[cls];
        return `<td class="${cls}" data-sk-col="${esc(k.id)}"><span aria-hidden="true">${mark}</span><span class="sr">${name}: ${b.right} of ${b.checks} right on the first try</span></td>`;
    };
    const grid = cols.length && state.students.length ? `<details class="sk-grid" id="sk-grid"><summary>By student</summary>
        <div class="sk-gw" tabindex="0" role="region" aria-label="Skills by student"><table><caption class="sr">Each student's first tries, by skill</caption>
          <thead><tr><th scope="col">Student</th>${cols.map((k) => `<th scope="col" data-sk-col="${esc(k.id)}" title="${esc(cat[k.id].canDo)}">${esc(cat[k.id].studentName || nameOf(k))}</th>`).join('')}</tr></thead>
          <tbody>${state.students.map((s) => `<tr><th scope="row">${esc(s.name)}</th>${cols.map((k) => cell(s, k)).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="note">✓ all first tries right · ~ some · ✗ none yet · · hasn't reached it</p></details>` : '';
    const labs = mods.map((id) => (state.registryById.get(id) || {}).name || id);
    const labLine = labs.length > 1 ? `${labs.slice(0, -1).join(', ')} and ${labs[labs.length - 1]}` : labs[0];
    return `<section class="box sk-card" aria-labelledby="sk-h"><h2 id="sk-h">Skills</h2>
        <p class="sub">From ${esc(labLine)}. Each ${itemWords(mods)} practices a skill. This is the share of your students' answers that were right on the first try, weakest skill first.</p>
        ${first}<ul class="sk-list">${list}</ul>${goalsHtml()}${grid}
        <p class="note">It's a first try, not a grade. Some Cases have several items; skills count each one. A skill needs ${SKILL_MIN_STUDENTS} students before it shows a number.</p></section>`;
}
function setupSteps(hasWork) {
    return `<div class="box"><h2>Set up your class in three steps</h2><p class="sub">Most teachers are ready in about five minutes.</p>
      <div class="steps">
        <div class="stp"><div class="num${hasWork ? ' done' : ''}">${hasWork ? '✓' : '1'}</div><h3>Pick what to assign</h3><p>Lessons, a Challenge, a game or a simulation. You can change it any time.</p>
          ${state.readOnly ? '' : `<button class="btn${hasWork ? ' ghost' : ''} sm" type="button" data-goto="assign">${hasWork ? 'Change work' : 'Choose work'}</button>`}</div>
        <div class="stp"><div class="num">2</div><h3>Share your class code</h3><p>Put it on the board. Students go to allgoodacademy.com/join and type it — no accounts.</p>
          <button class="btn ghost sm" type="button" data-wall>Show code on screen</button></div>
        <div class="stp"><div class="num">3</div><h3>Watch progress here</h3><p>Students appear as they join. Tap any assignment to see exactly where the class got stuck.</p></div>
      </div></div>`;
}
const unionModules = () => unionAssigned((state.classroom && state.classroom.assignedModules) || [], state.extrasByUid);
function unionAll() {
    const out = classItems();
    for (const e of Object.values(state.extrasByUid)) for (const id of [...(e.modules || []), ...(e.games || []), ...(e.sims || [])]) if (!out.includes(id)) out.push(id);
    return out;
}

/* ═════════════════════════════════════════════════════════════════════════════
   THE DRILL-DOWN (Ticket 3). Free on every plan.
   ═════════════════════════════════════════════════════════════════════════════ */
const nameLinks = (list) => list.map((x) => `<button class="link" type="button" data-open="${esc(x.uid)}">${esc(x.name)}</button>`).join(', ');
const funnelRow = (label, num, n, cls = '') => {
    const pct = n ? Math.round(num / n * 100) : 0;
    return `<div class="fr ${cls}"><div class="lab">${label}</div><div class="track" aria-hidden="true"><i style="width:${pct}%"></i></div><div class="num">${num} <small>of ${n}</small></div></div>`;
};
const rateRow = (label, rate) => `<div class="rate"><div>${label}</div><div class="split" aria-hidden="true"><i style="width:${rate}%"></i></div><div class="p">${rate}%</div></div>`;
const talk = (sentence) => (sentence ? `<div class="talk"><b>Worth five minutes tomorrow:</b> ${esc(sentence)}</div>` : '');
const eventsNote = () => (state.eventsReadable ? '' : '<p class="note">Showing each student\'s saved answers. Prediction detail for simulations appears once the teacher read grant for activity events is live.</p>');

function renderDrill(id) {
    const it = itemOf(id);
    // A story the class played without it being assigned reports on everyone.
    const isClass = classItems().includes(id) || !unionAll().includes(id);
    const who = isClass ? state.students : state.students.filter((s) => allAssignedIds(s.mine).includes(id));
    const backTo = REPORT_TABS.find((t) => t.id === reportKindOf(id));
    const head = `<button class="back" type="button" data-back>‹ All ${backTo ? backTo.label : 'assigned work'}</button>
      <div class="dhead"><span class="ic t-${it.type}" aria-hidden="true">${ICONS[shownType(it)] || ICONS.lab}</span>
        <div><div class="eyebrow">${typeLabel(it)}</div><h2${it.kind === 'story' ? ' lang="es"' : ''}>${esc(it.name)}</h2></div>
        ${state.readOnly ? '' : '<button class="btn ghost sm" type="button" data-goto="students">Assign to someone else too</button>'}</div>`;
    let body = '';
    const n = who.length;
    if (!n) body = '<div class="box"><p class="empty">Nobody in this class has this yet.</p></div>';
    else if (it.kind === 'story') body = drillStoryHtml(it, who);
    else if (it.kind === 'video') body = drillVideoHtml(it, who);
    else if (it.type === 'sim') body = drillSimHtml(it, who);
    else if (it.type === 'game') body = drillGameHtml(it, who);
    else if (MODULE_DATA[id] && it.type === 'challenge') body = drillChallengeHtml(MODULE_DATA[id], who, it);
    else if (MODULE_DATA[id]) body = drillLessonHtml(MODULE_DATA[id], who, it);
    else {
        const done = who.filter((s) => statusFor(s, id).done).length;
        const started = who.filter((s) => statusFor(s, id).started).length;
        body = `<div class="box"><h3>How far the class got</h3><p class="sub">Step-by-step detail for this one isn't available yet. Finished and started still are.</p>
          <div class="fun">${funnelRow('Started', started, n)}${funnelRow('Finished', done, n)}</div></div>` + studentsHtml(it, who);
    }
    return head + body;
}

function drillLessonHtml(meta, who, it = null) {
    const d = drillLesson(meta, who);
    const steps = d.steps.map((st) => funnelRow(`<span>${st.index + 1}</span>${esc(st.title)}`, st.reached, d.n)
        + (st.stopped.length ? `<div class="stuck names">Stopped here: ${nameLinks(st.stopped)} ${assignThese(st.stopped)}</div>` : '')).join('');
    const ns = d.notStarted.length ? `<p class="note names">Not started yet: ${nameLinks(d.notStarted)} ${assignThese(d.notStarted)}</p>` : '';
    const checks = d.checks.length
        ? d.checks.map((c) => rateRow(`<b>${esc(c.title)}</b> — ${esc(c.label)} <span class="muted">(${c.attempted} answered)</span>`, c.rate)).join('')
        : '<p class="empty">No answers recorded yet.</p>';
    return reteachHtml(it, worthFiveMinutes(d)) + (it ? liveClassHtml(it) : '')
      + `<div class="box"><h3>How far the class got</h3><p class="sub">Furthest step each student reached. ${d.finished} of ${d.n} finished.</p><div class="fun">${steps}</div>${ns}</div>
      <div class="box"><h3>How they did on each check</h3><p class="sub">Share of students who reached the step and got it on the first try.</p>${checks}
      ${eventsNote()}</div>` + (it ? studentsHtml(it, who) : '');
}

function drillChallengeHtml(meta, who, it = null) {
    const d = drillChallenge(meta, who);
    const groups = d.groups.map((g) => funnelRow(g.topic ? esc(g.topic) : `Scenarios ${g.start}–${g.end}`, g.through, d.n, 'f-ch')).join('');
    const split = d.hardest.length ? d.hardest.map((x) => `<div class="scn">
        <div class="eyebrow" style="color:var(--faint)">Scenario ${x.number}</div>
        <p class="q">${esc(x.title)}</p>
        ${x.options.map((o) => `<div class="ch"><div class="t${o.tag === 'BEST' ? ' best' : ''}">${tagHtml(o.tag)}${esc(o.text)}</div>
            <div class="split" aria-hidden="true"><i style="width:${o.share}%;background:${o.tag === 'BEST' ? 'var(--sage)' : (o.tag === 'OK' ? 'var(--gold)' : 'var(--orange)')}"></i></div><div class="p">${o.share}%</div></div>`).join('')}
        ${x.riskyNames.length ? `<p class="note names" style="margin-top:6px">Picked the risky answer: ${nameLinks(x.riskyNames)} ${assignThese(x.riskyNames)}</p>` : ''}</div>`).join('')
        : `<p class="empty">${d.answeredAny ? 'Nobody picked a risky answer yet.' : 'No answers recorded yet.'}</p>`;
    return reteachHtml(it, worthFiveMinutes(d))
      + `<div class="box"><h3>How far the class got</h3><p class="sub">${meta.topics ? `How many students finished each topic. ${d.finished} of ${d.n} finished all ${meta.stepsTotal} scenarios.` : `${meta.stepsTotal} scenarios, in groups of seven. ${d.finished} of ${d.n} finished.`}</p><div class="fun">${groups}</div></div>
      <div class="box"><h3>Where the class split</h3><p class="sub">The scenarios where the most students picked the risky answer, hardest first. These are judgment calls, not grades.</p>${split}
      ${eventsNote()}</div>` + (it ? studentsHtml(it, who) : '');
}

// An item's time as a teacher reads it: "15 min", or the registry's own words ("About 10 min a topic").
// Both lists that use it say "Times are our estimates" once, so the words come off here.
const minutesText = (it) => (it.minutesText || `${it.minutes} min`).replace(' (our estimate)', '');

function lessonForGame(it) {
    const dest = [...state.registryById.values()].find((m) => m.type === 'lab' && m.url && m.url === it.defaultDestination);
    return dest || null;
}
function drillGameHtml(it, who) {
    if (it.id === 'ser-o-estar') return drillSoeHtml(it, who);
    const d = drillGame(it.id, who);
    const lesson = lessonForGame(it);
    const rows = d.buckets.map((b) => funnelRow(esc(b.label), b.n, d.played, 'f-gm')).join('');
    const low = d.low.length
        ? `<div class="talk"><b>Scored under 50%:</b> <span class="names">${nameLinks(d.low)}</span>.${lesson ? ` The game already pointed them to ${esc(lesson.name)}.` : ''}
            ${lesson && !state.readOnly ? ` <button class="link" type="button" data-assign-lesson="${esc(lesson.id)}" data-uids="${esc(d.low.map((x) => x.uid).join(','))}">Assign ${esc(lesson.name)} to ${d.low.length === 1 ? 'them' : `these ${d.low.length}`}</button>` : ''}</div>`
        : '';
    // No class average (AA-58): the spread and who to help, not one number for the class.
    return reteachHtml(it, d.low.length ? '' : worthFiveMinutes(d, { name: it.name, lessonName: lesson && lesson.name }))
      + `<div class="box"><h3>Best scores</h3><p class="sub">${d.played} of ${d.n} students played.</p>
      ${d.played ? `<div class="fun">${rows}</div>` : '<p class="empty">Nobody in this class has played it yet from a device that joined.</p>'}
      ${low}</div>` + studentsHtml(it, who);
}

/* ¿SER O ESTAR? (AA-66): per student, plays, best out of 10, "Both meanings" (pairs where
   both halves matched in one game) and last played; for the class, one "Reteach this one"
   line once SOE_RETEACH_MIN_PLAYERS students have played. The sentence text comes from the
   game's own items.json, fetched once. */
function soeItems(it) {
    if (state.soeItems !== undefined) return state.soeItems || [];
    state.soeItems = false;
    fetch(`${it.url}items.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).catch(() => []).then((items) => {
        state.soeItems = Array.isArray(items) ? items : [];
        if (state.tab === 'reports' && state.drillId === it.id) renderReports();
    });
    return [];
}
function drillSoeHtml(it, who) {
    const d = drillSoe(who, soeItems(it));
    const r = d.reteach;
    let teach;
    if (r && r.sentence) {
        const verb = r.want ? r.want.split(' · ').pop() : '';
        teach = `<div class="box rteach"><div class="eyebrow">Reteach this one</div>
            <p class="rtext"><i lang="es">${esc(r.sentence.replace(/\.$/, ''))}</i>${r.hint ? ` = ${esc(r.hint.replace(/\.$/, ''))}` : ''}. Only ${r.matched} of ${r.answered} students picked <i lang="es">${esc(verb)}</i> on their first try.${r.saidOther ? ` ${r.saidOther.n === r.answered - r.matched ? 'The rest' : `${r.saidOther.n}`} said ${r.saidOther.mean
                ? `<i lang="es">${esc(r.saidOther.sentence.replace(/\.$/, ''))}</i> = ${esc(endSentence(r.saidOther.mean.replace(/\.$/, '')))}`
                : `<i lang="es">${esc(endSentence(r.saidOther.sentence.replace(/\.$/, '')))}</i>`}` : ''}</p>
            <p class="note">From the sentence with the lowest first-try match, among students who joined this class. Nothing here is written by AI.</p></div>`;
    } else {
        teach = `<div class="box rteach"><div class="eyebrow">Reteach this one</div>
            <p class="sub" style="margin:6px 0 0">${d.played < SOE_RETEACH_MIN_PLAYERS ? `Shows once ${SOE_RETEACH_MIN_PLAYERS} students have played (${d.played} so far).` : 'Nothing stands out yet: every sentence matched for most students.'}</p></div>`;
    }
    const rows = d.rows.map((x) => `<tr><td><button class="link" type="button" data-open="${esc(x.uid)}">${esc(x.name)}</button></td>
        <td>${x.plays || '—'}</td>
        <td>${x.best != null ? `${x.best} / ${x.rounds || 10}` : '—'}</td>
        <td>${x.both != null ? `${x.both} of ${x.bothOf || 3} pairs` : '—'}</td>
        <td>${x.lastPlayed ? esc(relativeTime(x.lastPlayed)) : 'Not yet'}</td></tr>`).join('');
    return teach + `<div class="box"><h3>Each student</h3><p class="sub">${d.played} of ${d.n} students played. "Both meanings" counts the pairs where a student matched <b>both</b> halves in one game (the mean dog and the sick dog): the real sign they get it, not luck.</p>
      <div class="tablewrap"><table class="rtable"><thead><tr><th scope="col">Student</th><th scope="col">Plays</th><th scope="col">Best</th><th scope="col">Both meanings</th><th scope="col">Last played</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="note">A match means the student chose the verb that says what the picture means. It is practice, not a grade.</p></div>`;
}

const simStepName = (it, n) => {
    const names = (state.simSteps || {})[it.simulationId || it.id];
    return names && names[n - 1] ? names[n - 1] : `Step ${n} of ${it.stepsTotal || '?'}`;
};
// TAUGHT LIVE (AA-188, TL1): each case's first and second vote, and one case to look at again, as the
// board showed them when class ended. The newest live class, then the earlier ones folded away.
function liveClassHtml(it) {
    const stops = liveStopsOf(it.id);
    const list = stops.length ? (state.liveClasses || []).filter((l) => l.lesson === it.id).map((l) => ({ l, ...reportRows(l.counts, stops) })).filter((x) => x.rows.length) : [];
    if (!list.length) return '';
    const day = (l) => new Date(toMillis(l.createdAt)).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    const table = ({ rows, again }) => (rows.some((r) => r.lines) ? rows.map((r) => splitTable(r, 'lk-votes')).join('') : `<table class="lk-votes"><thead><tr><th scope="col">${liveSeries.has(it.id) ? 'Question' : 'Case'}</th><th scope="col">First vote</th><th scope="col">After talking</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.title)}</th><td>${r.first.hit} of ${r.first.of}</td><td>${r.second ? `${r.second.hit} of ${r.second.of}` : 'No second vote'}</td></tr>`).join('')}</tbody></table>${again ? `<p class="sub lk-again"><b>Look again at “${esc(again.title)}”</b> It had the fewest matches.</p>` : ''}`);
    const [now, ...old] = list;
    const which = (l) => { const x = liveLessonOf(it.id, l.group); return x ? x.name : ''; };
    return `<div class="box" data-live-class><h3>Taught live · ${which(now.l) ? `${esc(which(now.l))} · ` : ''}${esc(day(now.l))}</h3><p class="sub">${liveSub(now.rows)}</p>${table(now)}${old.length ? `<details><summary>Earlier live classes (${old.length})</summary>${old.map((x) => `<p class="sub lk-again"><b>${which(x.l) ? `${esc(which(x.l))} · ` : ''}${esc(day(x.l))}</b></p>${table(x)}`).join('')}</details>` : ''}</div>`;
}
// The words over a live class: a vote with no right answer (AA-255) is a split, never a share who were right.
const liveSub = (rows) => (rows.some((r) => r.lines) ? 'How many picked each line. No line is right or wrong, no names, and nothing is graded.' : 'Votes that matched the answer, counted for the whole class. No names, and nothing is graded.');
// What a simulation's counted answers are, where the usual line (a new app, after practice with help) isn't true of it.
const OWN_TRY = { snowball: 'The guess at 60, the race from 30 and the first payment on the debt.', 'reasons-for-the-seasons': 'The guess about when Earth is closest to the Sun, and the two new cities.', 'wolves-and-deer': 'The guess about the deer with no wolves, and the guess about Isle Royale.' };
function drillSimHtml(it, who) {
    const d = drillSim(it, who), asked = levelAsked(it.id);
    // How far each student got, by the step's name (AA-58): who stopped there, and a way to
    // give them something.
    const prog = who.map((s) => ({ s, p: simProgress(s, it) }));
    const steps = d.steps.map((x) => {
        const stopped = prog.filter(({ p }) => p.maxStep === x.step && !p.completed).map(({ s }) => ({ uid: s.uid, name: s.name }));
        return funnelRow(`<span>${x.step}</span>${esc(simStepName(it, x.step))}`, x.reached, d.n, 'f-sm')
            + (stopped.length ? `<div class="stuck names">Stopped here: ${nameLinks(stopped)} ${assignThese(stopped)}</div>` : '');
    }).join('');
    const noItems = !!it.levels && !d.checks.length;   // Math with Jodi (AA-227): no skill items in the registry yet, and no Present mode
    const present = !d.eventsKnown || noItems ? ''
        : (d.presentSessions ? ` Present mode was used in ${plural(d.presentSessions, 'session')}.` : ' Present mode has not been used by this class yet.');
    const preds = d.predictions.length
        ? d.predictions.map((p) => rateRow(`<b>${esc(simStepName(it, p.step))}</b> — guess matched what the model then showed <span class="muted">(${p.revealed} answered)</span>`, p.rate)).join('')
        : `<p class="empty">${d.eventsKnown ? 'No predictions recorded yet.' : 'Prediction detail appears once the teacher read grant for activity events is live.'}</p>`;
    // A Skills Lab (AA-166): the on-your-own answers stand where a simulation's guesses do. Its steps
    // count in any order, so a step is a number done, never a place.
    // Played by level (AA-220): each skill sits under its level, and the levels have a table of their own.
    const byLevel = it.levels ? it.levels.map((l) => ({ l, cs: d.checks.filter((c) => c.answered && itemLevel(c.key) === l.key) })).filter((x) => x.cs.length) : null;
    const own = byLevel ? `<div class="box" data-level-skills><h3>On their own, first try</h3><p class="sub">${it.kind === 'your-move' ? "The rounds with no help. Which move they played, rounds with help and later tries don't count here." : it.levels.some((l) => l.slug === QUICK_CHECK) ? 'The second job in each level, and the big job. Practice, hints and later tries don\'t count here.' : 'The questions with an answer to check. The conversations and later tries don\'t count here.'}</p>${
        byLevel.length ? byLevel.map(({ l, cs }) => `<h4 class="lvh">${esc(l.name)}</h4>${cs.map((c) => rateRow(`<b>${esc(c.label.replace(/ \(the big job\)$/, ''))}</b> <span class="muted">(${c.right} of ${c.answered} right)</span>`, c.rate)).join('')}`).join('') : '<p class="empty">No answers yet.</p>'}</div>`
        : d.skillLab || d.checks.length ? `<div class="box"><h3>On their own, first try</h3><p class="sub">${d.skillLab ? 'After a practice story with help, students do the same three moves alone.' : OWN_TRY[it.id] || 'After practice with help, each student handles a new app alone.'} Later tries don't count here.</p>${
        d.checks.some((c) => c.answered) ? d.checks.filter((c) => c.answered).map((c) => rateRow(`<b>${esc(c.label)}</b> <span class="muted">(${c.right} of ${c.answered} right)</span>`, c.rate)).join('')
            : '<p class="empty">No answers yet.</p>'}</div>` : '';
    // With no items there is nothing to reteach from and nothing to list, so neither box shows, rather than one that never fills in.
    return (noItems ? '' : reteachHtml(it, worthFiveMinutes(d))) + liveClassHtml(it)
      + `<div class="box"><h3>How far they got</h3><p class="sub">${d.played} of ${d.n} opened it, ${asked ? `${who.filter((s) => levelsOf(s, it).levels.some((l) => l.slug === asked.slug && l.result)).length} finished ${esc(asked.name)}` : it.kind === 'your-move' ? `${d.finished} finished all five levels` : `${d.finished} reached the last step`}.${present}</p><div class="fun">${steps}</div></div>
      ${noItems ? '' : own || `<div class="box"><h3>Predictions</h3><p class="sub">Each step asks for a guess before the model shows what happens.</p>${preds}</div>`}` + levelsHtml(it, who) + studentsHtml(it, who);
}

// Which levels each student has (AA-220). The quick check is its own column: it says what a student already knew,
// and never that they finished a level.
function levelsHtml(it, who) {
    if (!it.levels || !who.length) return '';
    const quick = it.levels.some((l) => l.slug === QUICK_CHECK);
    const rows = who.map((s) => ({ s, l: levelsOf(s, it) })).sort((a, b) => a.s.name.localeCompare(b.s.name));
    const ym = it.kind === 'your-move';
    return `<div class="box" data-levels><h3>${ym ? 'Which levels each student finished' : 'Which levels each student has'}</h3><p class="sub">${ym ? 'A level is finished when its ending plays. Students can play them in any order.' : it.levelsCount === 'lessons' ? 'A level shows how many of its lessons the student practiced to the end. Finished means one practice set of ten is done.' : quick ? 'A level shows how many of its skills the student did with no help. Finished means the big job is done.' : 'Done means they played the level to its end. One level finishes the lesson.'}</p>
      <div class="tablewrap" tabindex="0" role="region" aria-label="${ym ? 'Which levels each student finished' : 'Which levels each student has'}"><table class="rtable"><thead><tr><th scope="col">Student</th>${rows[0].l.levels.map((x) => `<th scope="col">${esc(x.name)}</th>`).join('')}${quick ? '<th scope="col">Quick check</th>' : ''}</tr></thead><tbody>${
    rows.map(({ s, l }) => `<tr><th scope="row"><button class="link" type="button" data-open="${esc(s.uid)}">${esc(s.name)}</button></th>${l.levels.map((x) => `<td>${x.result ? esc(x.result) : '—'}</td>`).join('')}${quick ? `<td>${l.quick ? `Knew ${l.quick.knew} of ${l.quick.of}` : '—'}</td>` : ''}</tr>`).join('')}</tbody></table></div></div>`;
}

/* REPORTS, IN THE ORDER A TEACHER READS THEM (AA-58): what to reteach first (with a
   Present button), then the evidence, then the item, then each student, then the gradebook
   CSV. These helpers are shared by every kind of report. No class average anywhere. */
// "Assign something to these N": wherever a report names students. In the Showcase it puts up
// the yellow banner (pick something, the sheet opens with them ticked); otherwise the
// "Assign several" catalog, scoped to them.
function assignThese(list) {
    if (state.readOnly || !list || !list.length) return '';
    const uids = list.map((x) => x.uid).filter(Boolean);
    return `<button class="link" type="button" data-assign-uids="${esc(uids.join(','))}">Assign something to ${uids.length === 1 ? esc(String(list[0].name || 'them').split(' ')[0]) : `these ${uids.length}`}</button>`;
}
function reteachHtml(it, text, { prompt = '', lang = '', puerta = '' } = {}) {
    const present = it ? presentUrl(it.id) : '';
    if (!text) {
        return `<div class="box rteach"><div class="eyebrow">Worth five minutes tomorrow</div>
            <p class="sub" style="margin:6px 0 0">Nothing stands out yet. It fills in as students answer.</p></div>`;
    }
    return `<div class="box rteach"><div class="eyebrow">Worth five minutes tomorrow${puerta ? ` · <span lang="es">${esc(puerta)}</span>` : ''}</div>
        ${prompt ? `<p class="rprompt"${lang ? ` lang="${lang}"` : ''}>${esc(prompt)}</p>` : ''}
        <p class="rtext"${lang ? ` lang="${lang}"` : ''}>${esc(text)}</p>
        ${present ? `<div class="row"><a class="btn sm" href="${esc(present)}" data-name="${esc(it.name)}">Present it<span class="sr"> (${esc(it.name)}) to the class</span></a></div>` : ''}
        <p class="note">From what the class picked. Nothing here is written by AI.</p></div>`;
}
// One student's row for an item: finished, how far / how they did, before → after (stories
// with Embarque → Aduana), time, and a neutral "fast finish" when it took under a third of
// the class's median finishing time.
function timeOn(s, it) {
    if (it.type === 'sim' && it.kind !== 'story') return simProgress(s, it).activeMs;
    const ss = ((s.raw && s.raw.sessions) || []).filter((x) => x && (x.module === it.id || x.game === it.id));
    const t = ss.reduce((n, x) => n + (Number(x.activeMs) || 0), 0);
    return t || ((s.modules && s.modules[it.id] && s.modules[it.id].activeMs) || 0);
}
function studentRowsFor(it, who, cfg = null) {
    const checks = it.kind === 'story' ? storyChecks(it) : null;
    const rows = who.map((s) => {
        const st = statusFor(s, it.id);
        let result = st.label;
        let before = '';
        let after = '';
        if (it.course && cfg) {
            const r = studentCourse(it, cfg, s);
            result = r.stops || r.practice || r.answered ? `${r.stops} of ${r.of} stops · ${r.practice} of ${r.practiceOf} practice days${r.answered ? ` · checkpoint ${r.right} of ${r.checks.length} on the first try` : ''}` : st.done ? 'Finished' : r.opened ? 'Opened' : 'Not started';
        } else if (it.kind === 'story' && cfg) {
            const r = studentStory(it, cfg, s);
            const answered = r.puertas.filter((p) => p.answered).length;
            const together = r.puertas.filter((p) => p.together).length;   // voted on with the class (Teach it live)
            const alone = r.puertas.length - together;
            result = answered ? `${r.puertas.filter((p) => p.right).length} of ${alone} ${alone === 1 ? r.unit.replace(/s$/, '') : r.unit} on the first try${together ? ` · ${together} with the class` : ''}` : together ? `${together} with the class` : (st.done ? 'Finished' : r.opened ? 'Opened' : 'Not started');
            const c = s.raw && s.raw.progress && s.raw.progress[it.id] && s.raw.progress[it.id].checks;
            // Counted against the questions this student saw: La selva's first version asked three, the new one four (AA-286).
            const bank = checks && checks.older && c && Math.floor(Number(c.v) || 1) === (Number(checks.older.v) || 1) ? checks.older : checks;
            const need = (bank && bank.slots && bank.slots.length) || 5;
            if (c && Array.isArray(c.emb) && c.emb.length >= need) before = `${c.emb.filter((x) => Number(x) > 0).length} of ${need}`;
            if (c && Array.isArray(c.adu) && c.adu.length >= need && c.aduDone !== false) after = `${c.adu.filter((x) => Number(x) > 0).length} of ${need}`;
        } else if (it.kind === 'video') {
            const v = videoProgress(s, it);
            const nStops = (videoWatchOf(it) || { stops: [] }).stops.length;
            const ans = Object.values(v.answers).filter((a) => Array.isArray(a) && a.length).length;
            result = v.started ? `${v.pct}% watched${nStops && v.mode !== 'watch' ? ` · ${ans} of ${nStops} stops answered` : ''}` : 'Not started';
        } else if (it.type === 'sim') {
            const p = simProgress(s, it);
            const lv = levelsOf(s, it);
            // By level, in any order: their names, so the gradebook says which. The quick check is said apart.
            if (lv) {
                const has = lv.levels.filter((x) => x.result).map((x) => (it.levelsCount === 'lessons' ? `${x.name} (${x.result})` : x.name));
                result = [p.completed ? 'Finished' : st.label, has.length ? has.join(', ') : '', lv.quick ? `Quick check: knew ${lv.quick.knew} of ${lv.quick.of}` : ''].filter(Boolean).join(' · ');
            } else result = p.completed ? 'Finished' : (p.maxStep ? `Got to: ${simStepName(it, p.maxStep)}` : 'Not started');
        }
        if (st.unknown) result = ACTIVITY_OFF.label;   // AA-192
        return { uid: s.uid, name: s.name, unknown: !!st.unknown, done: st.done, started: st.started, result, before, after, ms: timeOn(s, it) };
    });
    const times = rows.filter((r) => r.done && r.ms > 0).map((r) => r.ms).sort((a, b) => a - b);
    const median = times.length >= 3 ? times[Math.floor((times.length - 1) / 2)] : 0;
    rows.forEach((r) => { r.fast = !!median && r.done && r.ms > 0 && r.ms < median / 3; });
    return rows.sort((a, b) => a.name.localeCompare(b.name));
}
function studentsHtml(it, who, cfg = null) {
    if (!who.length) return '';
    const rows = studentRowsFor(it, who, cfg);
    const ba = rows.some((r) => r.before || r.after);
    const open = rows.filter((r) => !r.done && !r.unknown);
    const body = rows.map((r) => `<tr><td><button class="link" type="button" data-open="${esc(r.uid)}">${esc(r.name)}</button></td>
        <td>${r.done ? 'Yes' : (r.unknown ? '—' : r.started ? 'Not yet' : 'Not started')}</td>
        <td>${esc(r.result)}</td>
        ${ba ? `<td>${r.before || r.after ? `${esc(r.before || '—')} → ${esc(r.after || '—')}` : '—'}</td>` : ''}
        <td>${state.sessionsReadable && r.ms ? esc(fmtMins(r.ms)) : '—'}${r.fast ? ' <span class="fast">fast finish</span>' : ''}</td></tr>`).join('');
    return `<div class="box"><h3>Each student</h3><p class="sub">Tap a name to see their work. "Fast finish" means under a third of the class's usual time: worth a look, not a judgment.</p>
      <div class="tablewrap"><table class="rtable"><thead><tr><th>Student</th><th>Finished</th><th>How far</th>${ba ? '<th>Before → after</th>' : ''}<th>Time</th></tr></thead><tbody>${body}</tbody></table></div>
      ${open.length ? `<p class="sub" style="margin-top:10px">${plural(open.length, 'student')} ${open.length === 1 ? "hasn't" : "haven't"} finished: ${esc(open.map((r) => String(r.name).split(' ')[0]).join(', '))}. ${assignThese(open)}</p>` : ''}
      <div class="row" style="margin-top:12px;align-items:center;gap:10px;flex-wrap:wrap"><button class="btn ghost sm" type="button" data-gradebook="${esc(it.id)}">Download gradebook CSV</button>
      <span class="note" style="margin:0">Only what this report shows. Never what students type.</span></div></div>`;
}
// The gradebook CSV: the same fields as the table above, nothing more.
function exportGradebook(id) {
    const it = itemOf(id);
    const who = state.students.filter((s) => allAssignedIds(s.mine).includes(id));
    if (!it || !who.length) { toast('Nobody has this yet, so there is nothing to export.', true); return; }
    const cfg = it.kind === 'story' ? storyCfg(it) || null : null;
    const rows = studentRowsFor(it, who, cfg);
    const head = ['Student', 'Activity', 'Finished', 'How far', 'Before (Embarque)', 'After (Aduana)', 'Minutes', 'Fast finish'];
    const body = rows.map((r) => [r.name, it.name, r.done ? 'yes' : 'no', r.result, r.before, r.after, r.ms ? Math.max(1, Math.round(r.ms / 60000)) : '', r.fast ? 'yes' : '']
        .map(q).join(','));
    download(`class-${state.code}-${id}-gradebook.csv`, [head.map(q).join(','), ...body].join('\n') + '\n');
    toast(`Exported ${plural(rows.length, 'student')}.`);
}

/* WATCH + ANSWER VIDEOS (AA-129): who started and finished, how far the class watched, and
   each stop's answers as bars (counts per option, % right on a check, who skipped), with the
   stop's "Talk about it tomorrow" prompt. The stops' words come from the video's own
   watch.json, fetched once. Answers are taps on fixed options: nothing a student typed. */
function videoWatchOf(it) {
    const hit = state.videoWatch[it.id];
    if (hit !== undefined) return hit;
    state.videoWatch[it.id] = false;
    fetch(`${it.url}watch.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((w) => {
        state.videoWatch[it.id] = w && Array.isArray(w.stops) ? w : null;
        if (state.tab === 'reports' && state.drillId === it.id) renderReports();
        if (state.panelUid) renderPanel(state.panelUid);
    });
    return false;
}
function drillVideoHtml(it, who) {
    const w = videoWatchOf(it);
    if (w === false) return '<div class="box"><p class="empty">Loading the video\'s stops…</p></div>';
    const d = drillVideo(it, w || { stops: [] }, who);
    const fun = `<div class="box"><h3>How far the class watched</h3><p class="sub">${d.finished} of ${d.n} finished. Those who started watched ${d.avgPct}% on average. Finished means they watched it and answered every stop, or watched 95% when it was assigned as Just watch.</p>
      <div class="fun">${funnelRow('Started', d.started, d.n)}${d.quartiles.map((q) => funnelRow(`Watched ${q.q}%`, q.n, d.n)).join('')}${funnelRow('Finished', d.finished, d.n)}</div></div>`;
    const stops = d.stops.length ? d.stops.map((st) => {
        const rows = st.options.map((o) => {
            const share = st.answered ? Math.round((100 * o.count) / st.answered) : 0;
            return `<div class="eo${o.correct ? ' ok' : ''}"><div class="t">${esc(o.text)}${o.correct ? ' <span class="mk b">✓ Right answer</span>' : ''}</div>
              <div class="split" aria-hidden="true"><i style="width:${share}%"></i></div><div class="p">${o.count} <small>(${share}%)</small></div></div>`;
        }).join('');
        const right = st.kind === 'check' ? (st.answered ? ` · ${st.pctRight}% picked the right answer` : '') : ' · no right answer';
        return `<div class="eblank"><div class="eyebrow" style="color:var(--faint)">Stop ${st.n} · ${st.kind === 'check' ? 'Check' : 'Reflection'} · ${esc(fmtClock(st.at))}</div>
          <p class="q">${esc(st.prompt)}</p>
          <p class="sub" style="margin:0 0 6px">${plural(st.answered, 'answer')}${right}</p>${rows}
          ${st.skippedBy.length ? `<p class="note names">Skipped: ${esc(st.skippedBy.join(', '))}</p>` : ''}
          ${st.talk ? `<div class="talk"><b>Talk about it tomorrow:</b> ${esc(st.talk)}</div>` : ''}</div>`;
    }).join('') : `<p class="empty">${w ? 'This video has no stops.' : 'The video\'s stops could not be loaded. Try again in a moment.'}</p>`;
    return fun + `<div class="box"><h3>How the class answered</h3><p class="sub">Each stop's answers, counted per option. Students tap to choose; nothing is typed.</p>${stops}</div>` + studentsHtml(it, who);
}
const fmtClock = (t) => { const n = Math.max(0, Math.round(Number(t) || 0)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

/* ESPAÑOL STORIES (2026-11-27): where the class split at each Puerta, with the real Spanish.
   The numbers come from espanol-report.js; the prompts, options and right answers from the
   story's own report.json, fetched once per story. First tries are practice: the words here
   are "picked" and "right answer", never a score or a grade. */
function storyCfg(it) {
    const hit = state.storyCfg[it.id];
    if (hit !== undefined) return hit;      // the config, or null when it could not load
    state.storyCfg[it.id] = false;          // loading
    fetch(`${it.url}report.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((cfg) => {
        state.storyCfg[it.id] = cfg && Array.isArray(cfg.puertas) ? cfg : null;
        if (state.tab === 'reports' && state.drillId === it.id) renderReports();
        if (state.panelUid) renderPanel(state.panelUid);
        if (api) api.renderCatalog();   // the Showcase's reteach line may use it
    });
    return false;
}
const countOrShare = (count, n, showPercent) => (showPercent ? `${count} <small>(${n ? Math.round(count / n * 100) : 0}%)</small>` : `${count} <small>of ${n}</small>`);
function blankHtml(b, showPercent) {
    const rows = b.options.map((o) => `<div class="eo${o.right ? ' ok' : ''}">
          <div class="t" lang="es">${esc(o.text)}${o.right ? ' <span class="mk b" lang="en">✓ Right answer</span>' : ''}</div>
          <div class="split" aria-hidden="true"><i style="width:${o.share}%"></i></div>
          <div class="p">${countOrShare(o.count, b.n, showPercent)}</div></div>`).join('');
    return `<div class="eblank">${b.sentence ? `<p class="q" lang="es">${esc(b.sentence)}</p>` : ''}${rows}</div>`;
}
/* EMBARQUE → ADUANA (flag on only): the class's growth by skill, and the postcard rubric. */
function storyChecks(it) {
    if (!CHECKS_ON) return null;
    const hit = state.storyChecks[it.id];
    if (hit !== undefined) return hit;
    state.storyChecks[it.id] = false;
    fetch(`${it.url}checks.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((cfg) => {
        state.storyChecks[it.id] = cfg && Array.isArray(cfg.slots) ? cfg : null;
        if (state.tab === 'reports' && state.drillId === it.id) renderReports();
        if (state.panelUid) renderPanel(state.panelUid);
    });
    return false;
}
const growthBar = (label, count, n, pct, showPercent, cls) => `<div class="gr ${cls}"><span class="gl">${label}</span>
    <span class="split" aria-hidden="true"><i style="width:${pct}%"></i></span>
    <span class="p">${showPercent ? `${pct}%` : `${count} <small>of ${n}</small>`}</span></div>`;
// A presented session's class vote on a check, in words (a quick vote has no numbers).
const CHECK_WORDS = { right: 'the class picked the right answer', other: 'the class picked another answer', split: 'the class was split' };
const checkLine = (label, v) => (v ? `<p class="note" style="margin:2px 0">${label}: ${CHECK_WORDS[v]}</p>` : '');
function growthHtml(it, who) {
    const checks = storyChecks(it);
    if (!checks) return '';
    const g = growthReport(checks, it.id, who);
    if (!g.boarded) return '';
    return growthBox(g, who, checks, g.firstVersion && checks.older) + (g.older ? growthBox(g.older, who, checks, true) : '');
}
const FIRST_VERSION = 'From the first version of this story, with the questions it asked. Kept apart from the new one.';
function growthBox(g, who, checks, first) {
    const body = g.n
        ? g.slots.map((sl) => `<div class="eblank"><p class="q">${esc(sl.skill)} <span class="muted" style="font-weight:400">· ${esc(sl.puerta)}</span></p>
            ${growthBar('Embarque (before)', sl.emb, g.n, sl.embPct, g.showPercent, 'before')}${growthBar('Aduana (after)', sl.adu, g.n, sl.aduPct, g.showPercent, 'after')}</div>`).join('')
        : '<p class="empty">Nobody has reached the Aduana yet. This fills in as students finish the story.</p>';
    return `<div class="box epu"><h3>Embarque → Aduana: before and after${first ? ' · first version' : ''}</h3>${first ? `<p class="sub">${FIRST_VERSION}</p>` : ''}
        <p class="sub">${g.n} of ${who.length} students did both checks. Each skill shows how many got it on the first try before the story and after it.</p>
        ${g.worth ? `<div class="talk"><b>Worth five minutes tomorrow:</b> ${esc(g.worth)}</div>` : ''}
        ${body}${transferHtml(g.transfer)}
        <p class="note">${((first && checks.older) || checks).slots.length} questions is a practice check, not a test of any one student.</p></div>`;
}
/* The transfer in La Habana, La selva, El Mundial and El Viaje (two sentences after the Aduana): how many picked the right word. */
function transferHtml(t) {
    if (!t || !t.n) return '';
    return `<div class="eblank"><p class="q">${esc(t.label)} <span class="muted" style="font-weight:400">· ${t.n} did it</span></p>
        ${t.items.map((it) => growthBar(`<span lang="es">${esc(it.q)}</span>`, it.right, t.n, it.pct, t.showPercent, 'after')).join('')}</div>`;
}
/* The postcard rubric, in a student's panel: four rows, three levels. The postcard itself is
   on paper or in Google Classroom; only these taps are saved, by the teacher, to their class. */
const RUBRIC_LEVELS = ['Todavía no', 'Casi', '¡Listo!'];
function rubricHtml(it, s, v) {
    const all = storyChecks(it);
    // El Mundial's and El Viaje's postcards belong to their first versions: a student of a new one never wrote it (AA-287, AA-288).
    const checks = all && all.older ? (v === (Number(all.older.v) || 1) ? all.older : null) : all;
    if (!checks || !Array.isArray(checks.rubric)) return '';
    const saved = state.rubrics[`${s.uid}_${it.id}`];
    const levels = (saved && saved.levels) || {};
    const rows = checks.rubric.map((r, ri) => `<div class="rub" role="group" aria-label="${esc(r.title)}">
        <div><b>${esc(r.title)}</b><div class="meta">${esc(r.detail)}</div></div>
        <div class="rubl">${RUBRIC_LEVELS.map((l, li) => `<button class="rubb" type="button" data-rubric="${esc(it.id)}" data-uid="${esc(s.uid)}" data-row="${ri}" data-level="${li}" aria-pressed="${levels[ri] === li}"${state.readOnly ? ' disabled' : ''} lang="es">${l}</button>`).join('')}</div></div>`).join('');
    return `<div class="sec" style="margin-top:12px">Postcard rubric</div>
        <p class="pick">The postcard is written on paper or in Google Classroom. Tap what you saw; only your taps are saved.</p>${rows}`;
}
async function saveRubric(btn) {
    if (state.readOnly) return;
    const { rubric: story, uid } = btn.dataset;
    const row = Number(btn.dataset.row), level = Number(btn.dataset.level);
    const id = `${uid}_${story}`;
    const prev = state.rubrics[id];
    const levels = { ...((prev && prev.levels) || {}) };
    if (levels[row] === level) delete levels[row]; else levels[row] = level;   // tap again to clear
    state.rubrics[id] = { uid, story, classroomCode: state.code, teacherUid: state.user.uid, levels };
    renderPanel(uid);
    const again = document.querySelector(`#drawer [data-rubric="${CSS.escape(story)}"][data-row="${row}"][data-level="${level}"]`);
    if (again) again.focus();
    try {
        await setDoc(doc(db, 'artifacts', appId, 'classrooms', state.code, 'rubric_scores', id), { ...state.rubrics[id], updatedAt: serverTimestamp() });
    } catch (e) {
        console.warn('[Mission Control] rubric tap did not save', e && e.code);
        if (prev) state.rubrics[id] = prev; else delete state.rubrics[id];
        renderPanel(uid);
        toast('That did not save. Please try again.', true);
    }
}

/* Presented sessions (Presentar en clase), kept apart from solo play: these are the class's
   votes by show of hands, saved by the teacher from the projector. Exact hand counts show
   bars and the counts. A quick vote ("nearly everyone", "split") shows words only, never a
   percentage: nobody counted (AA-17). Older sessions are read through presentedVote. */
function presentedHtml(it, whole) {
    // Every saved presented session is from a story's first version: La Habana V2's Present mode saves nothing.
    const cfg = whole.older || whole, asked = storyChecks(it) || null;
    const list = presentedFor(it.id);
    if (!list.length) return '';
    const sessions = list.map((p) => {
        const puertas = (cfg.puertas || []).map((pc) => {
            const saved = p.puertas && p.puertas[pc.n];
            if (!saved || !Array.isArray(saved.rows)) return '';
            const rows = pc.blanks.map((b, bi) => {
                const r = saved.rows[bi];
                const vote = presentedVote(r);
                if (!vote) return '';
                const mark = (o, pick) => `${b.right.includes(o.k) ? ' <span class="mk b" lang="en">✓ Right answer</span>' : ''}${pick === o.k ? ' <span class="mk o" lang="en">Class pick</span>' : ''}`;
                let opts;
                if (vote.mode === 'quick') {
                    const split = vote.quick === 'split';
                    const pick = split ? null : vote.quick;
                    opts = `<p class="note" style="margin:2px 0">Quick vote: ${split ? 'the class was split' : 'nearly everyone picked one answer'}. Not a count.</p>`
                        + b.options.filter((o) => o.k === pick || b.right.includes(o.k))
                            .map((o) => `<div class="eo q${b.right.includes(o.k) ? ' ok' : ''}"><div class="t" lang="es">${esc(o.text || o.k)}${mark(o, pick)}</div></div>`).join('');
                } else {
                    opts = b.options.map((o) => {
                        const c = vote.counts[o.k] || 0;
                        const pct = vote.total ? Math.round((c / vote.total) * 100) : 0;
                        return `<div class="eo${b.right.includes(o.k) ? ' ok' : ''}"><div class="t" lang="es">${esc(o.text || o.k)}${mark(o, r.pick)}</div>
                          <div class="split" aria-hidden="true"><i style="width:${pct}%"></i></div>
                          <div class="p">${c} <small>of ${vote.total}</small></div></div>`;
                    }).join('');
                }
                return `<div class="eblank">${b.sentence ? `<p class="q" lang="es">${esc(b.sentence)}</p>` : ''}${opts}</div>`;
            }).join('');
            return `<div class="epres"><div class="eyebrow">Puerta ${pc.n} · ${esc(pc.label)}</div>${rows}</div>`;
        }).join('');
        const forks = (cfg.forks || []).map((f) => { const o = f.options.find((x) => x.k === (p.forks || {})[f.key]); return o ? `<span lang="es">${esc(f.label)}: ${esc(o.text)}</span>` : ''; }).filter(Boolean).join(' · ');
        const pg = CHECKS_ON && p.checks ? presentedGrowth(asked && (asked.older || asked), p.checks) : null;
        const growth = pg && pg.length ? `<div class="epres"><div class="eyebrow">Embarque → Aduana · class votes</div>${pg.map((sl) => `<div class="eblank"><p class="q">${esc(sl.skill)}</p>
            ${checkLine('Embarque (before)', sl.emb)}${checkLine('Aduana (after)', sl.adu)}</div>`).join('')}<p class="note" style="margin-top:4px">Quick votes by show of hands, not a count.</p></div>` : '';
        return `<details class="as"${list.length === 1 ? ' open' : ''}><summary><span><b style="font-size:13.5px">Presented ${esc(fmtDate(toMillis(p.createdAt)))}</b><div class="meta">The class voted by show of hands${forks ? ` · path: ${forks}` : ''}</div></span></summary>
            <div class="body">${puertas || '<p class="empty">No votes were saved in this session.</p>'}${growth}</div></details>`;
    }).join('');
    return `<div class="box epu"><h3>${plural(list.length, 'presented session')}</h3>
        <p class="sub">Played together on the projector with Presentar en clase. These are class votes, kept apart from what students did on their own. No student is named or counted.</p>${sessions}</div>`;
}
/* AN ESPAÑOL COURSE (AA-268): the path week by week, the practice days, then the checkpoint's first tries. */
function drillCourseHtml(it, who, cfg) {
    const d = courseReport(it, cfg, who);
    const head = `<div class="box"><h3><span lang="es">${esc(it.name)}</span> · ${d.finished} of ${d.n} finished</h3>
        <p class="sub">${d.played} of ${d.n} opened it. Four weeks, about an hour a week, with four short practice days at home each week. Only the checkpoint at the end shows what a student can do: ${cfg.checks.length} questions, one try, no hints.</p>${eventsNote()}</div>`;
    if (!d.played) return `${head}<div class="box"><p class="empty">Nobody in this class has opened it yet from a device that joined.</p></div>`;
    const weeks = d.weeks.map((w) => `<div class="box epu"><div class="eyebrow"><span lang="es">${esc(w.es)} · ${esc(w.t)}</span></div>
        <div class="fun">${w.stops.map((s) => funnelRow(`<span lang="es">${esc(s.k)}: ${esc(s.t)}</span>`, s.count, d.n)).join('')}</div>
        <p class="sub" style="margin-top:8px">Practice at home: ${w.practiced} of ${d.n} did at least one day, ${w.allFour} did all four.</p></div>`).join('');
    const checks = d.checks.map((c) => `<div class="box epu"><div class="eyebrow">Checkpoint · ${c.how === 'read' ? 'They read it' : 'They heard it'}</div>
        <p class="eprompt" lang="es">${esc(c.q)}</p><p class="sub">${esc(c.canDo)}${c.answer ? ` The answer: <span lang="es">${esc(c.answer)}</span>` : ""}</p>
        ${c.answered ? `<p class="sub">${c.right} of ${c.answered} got it on the first try${c.showPercent ? ` (${c.rate}%)` : ''}.</p>` : '<p class="empty">Nobody has reached this question yet.</p>'}</div>`).join('');
    return head + reteachHtml(it, d.worth ? d.worth.text : '', d.worth ? { prompt: d.worth.q, lang: '' } : {})
        + `<h3 class="rh">Stops finished</h3>${weeks}<h3 class="rh">The checkpoint, hardest first</h3>${checks}` + studentsHtml(it, who, cfg);
}
function drillStoryHtml(it, who) {
    const cfg = storyCfg(it);
    if (cfg === false) return '<div class="box"><p class="empty">Loading this story\'s report…</p></div>';
    if (!cfg) return '<div class="box"><p class="empty">This story\'s report could not load. Reload the page to try again.</p></div>';
    if (it.course) return drillCourseHtml(it, who, cfg);
    const d = storyReport(it, cfg, who);
    const np = presentedFor(it.id).length;
    // AA-58 order: what to reteach (the real Puerta and the not-right option most picked),
    // then the evidence (Embarque → Aduana), then each Puerta hardest first, then each
    // student and the CSV; the forks are folded away, just for fun.
    const wp = d.worth ? d.puertas.find((p) => p.n === d.worth.n) : null;
    const head = `<div class="box"><h3><span lang="es">${esc(it.name)}</span> · ${d.finished} of ${d.n} finished${np ? ` · ${plural(np, 'presented session')}` : ''}</h3>
        <p class="sub">${d.played} of ${d.n} opened it. Below is each student's first try at each ${d.unit === 'Puertas' ? 'Puerta' : 'stop'}. First tries are practice.</p>${eventsNote()}</div>`;
    const reteach = reteachHtml(it, d.worth ? d.worth.text : '', wp ? { prompt: wp.prompt, lang: 'es', puerta: `${wp.name} · ${wp.label}` } : {});
    const forksOf = (d) => (d.forks.length ? `<details class="as jff"><summary><span><b>Just for fun: the paths they picked</b><div class="meta">No right answer here.</div></span></summary><div class="body">
        ${d.forks.map((f) => `<p class="efork"><b lang="es">${esc(f.label)}:</b> <span lang="es">${f.options.map((o) => `${esc(o.text)} ${o.count}`).join(' · ')}</span></p>`).join('')}</div></details>` : '');
    const growth = growthHtml(it, who);
    const presented = presentedHtml(it, cfg);
    if (!d.played) return `${head}<div class="box"><p class="empty">Nobody in this class has opened it on their own yet from a device that joined.</p></div>${growth}${presented}`;
    const cardsOf = (d) => d.puertas.map((p) => `<div class="box epu"><div class="eyebrow">${esc(p.name)} · ${esc(p.label)}</div>
        <p class="eprompt" lang="es">${esc(p.prompt)}</p>${p.ask ? `<p class="sub" lang="es">${esc(p.ask)}</p>` : ''}
        ${p.answered
            ? `<p class="sub">${p.right} of ${p.answered} got it on the first try${p.showPercent ? ` (${p.rate}%)` : ''}.${p.blanks.length > 1 ? ' Each blank is shown on its own.' : ''}</p>${p.blanks.map((b) => blankHtml(b, p.showPercent)).join('')}`
            : `<p class="empty">Nobody has reached this ${d.unit === 'Puertas' ? 'Puerta' : 'stop'} yet.</p>`}</div>`).join('');
    const old = d.older;
    const first = old ? `<h3 class="rh">First version: each Puerta, hardest first</h3><p class="sub">${plural(old.played, 'student')} played the first version of this story. ${FIRST_VERSION}</p>${cardsOf(old)}${forksOf(old)}` : '';
    return head + reteach + growth + `<h3 class="rh">Each ${d.unit === 'Puertas' ? 'Puerta' : 'stop'}, hardest first</h3>${d.firstVersion ? `<p class="sub">${FIRST_VERSION}</p>` : ''}` + cardsOf(d) + first + studentsHtml(it, who, cfg) + forksOf(d) + presented;
}

/* One tap from a game's drill-down: give the lesson the game points to to the students who
   scored low, as per-student extras (classroom_assignments, one doc each). */
async function assignLessonTo(lessonId, uids) {
    try {
        await Promise.all(uids.map((uid) => {
            const cur = state.extrasByUid[uid] || { modules: [], games: [], sims: [] };
            const modules = cur.modules.includes(lessonId) ? cur.modules : [...cur.modules, lessonId];
            return writeExtras(uid, { modules, games: cur.games || [], sims: cur.sims || [], due: cur.due });
        }));
        rebuildAll();
        renderAll();
        toast(`${itemOf(lessonId).name} assigned to ${plural(uids.length, 'student')}.`);
    } catch (e) {
        console.warn('[Mission Control] assigning the lesson failed', e);
        toast('That did not save. Please try again.', true);
    }
}

/* ═════════════════════════════════════════════════════════════════════════════
   STUDENTS
   ═════════════════════════════════════════════════════════════════════════════ */
function checkSet() {
    return new Set(checkInRows().map((r) => r.uid));
}
// Who could use a check-in, everywhere it is shown (Overview, Students, the Showcase's Home):
// every student who is Quiet or Struggling (derive.js studentFlags, AA-81). Quiet reads the
// student's sessions and saved scores, so a story, a simulation or a game played this week
// counts as work.
function checkInRows(students = state.students) {
    return attentionList(students, unionModules()).filter((r) => r.severity !== 'all-done');
}
/* The Quiet / Struggling labels as tags: the label is the text (never colour alone), the
   explanation is the tooltip and is read by screen readers after the label. */
function flagTags(s) {
    return ['quiet', 'struggling'].filter((k) => s && s[k]).map((k) => {
        const w = FLAG_WORDS[k];
        return `<span class="tag flag ${k}" title="${esc(w.explain)}">${esc(w.label)}<span class="sr">: ${esc(w.explain)}</span></span>`;
    }).join(' ');
}
// AA-192: the note on a student whose activity isn't recorded. Never who asked, or why.
function offTag(s) {
    return s && s.activityOff ? `<span class="tag flag off" title="${esc(ACTIVITY_OFF.explain)}">${esc(ACTIVITY_OFF.label)}<span class="sr">: ${esc(ACTIVITY_OFF.explain)}</span></span>` : '';
}
function flagCountLine(students = state.students) {
    const c = flagCounts(students);
    return `${c.quiet} quiet · ${c.struggling} need${c.struggling === 1 ? 's' : ''} support`;
}
function studentRows() {
    const needs = checkSet();
    let list = state.students;
    if (state.search) { const q = state.search.toLowerCase(); list = list.filter((s) => s.name.toLowerCase().includes(q)); }
    if (state.filter === 'check') list = list.filter((s) => needs.has(s.uid));
    if (state.filter === 'quiet') list = list.filter((s) => s.quiet);
    if (state.filter === 'struggling') list = list.filter((s) => s.struggling);
    if (state.filter === 'done') list = list.filter((s) => { const ids = allAssignedIds(s.mine); return ids.length && ids.every((id) => statusFor(s, id).done); });
    return { list, needs };
}
function renderStudents() {
    const pane = $('pane-students');
    const prevFocus = document.activeElement && document.activeElement.id === 'stu-search';
    if (!state.allStudents.length) {
        pane.innerHTML = '<div class="box"><p class="empty">Nobody has joined yet. Students go to allgoodacademy.com/join and type your class code.</p></div>';
        return;
    }
    closeStuMenu();   // its button is about to be redrawn
    const { list, needs } = studentRows();
    const chip = (f, label) => `<button class="chip" type="button" data-filter-chip="${f}" aria-pressed="${state.filter === f}">${label}</button>`;
    const rows = list.map((s) => {
        const ids = allAssignedIds(s.mine);
        const done = ids.filter((id) => statusFor(s, id).done).length;
        const extras = s.mine.extraModules.length + s.mine.extraGames.length + s.mine.extraSims.length;
        const allDone = ids.length && done === ids.length;
        const tag = [allDone ? '<span class="tag ok">All done</span>' : '', flagTags(s), offTag(s)].filter(Boolean).join(' ');
        const sel = state.selected.has(s.uid);
        return `<tr class="r${sel ? ' sel' : ''}" data-row="${esc(s.uid)}">
          <td class="cb"><input type="checkbox" data-tick="${esc(s.uid)}" aria-label="Select ${esc(s.name)}"${sel ? ' checked' : ''}></td>
          <td><button class="nm" type="button" data-open="${esc(s.uid)}"><span class="av" style="background:${s.color}" aria-hidden="true">${esc(s.initials.slice(0, 1))}</span>${esc(s.name)}</button>${goalOf(s) ? `<div class="ngoal">Goal: ${esc(goalOf(s).name)}</div>` : ''}</td>
          <td><div class="mini"><span class="bar" aria-hidden="true"><i style="width:${ids.length ? Math.round(done / ids.length * 100) : 0}%"></i></span><span class="meta">${done} of ${ids.length}</span>${extras ? `<span class="tag extra">+${extras} just for them</span>` : ''}</div></td>
          <td class="hm">${esc(s.activityOff ? '—' : s.lastSeen ? relativeTime(s.lastSeen) : 'Never')}</td>
          <td class="hm">${state.sessionsReadable && !s.activityOff ? esc(fmtMins(s.weekMs)) : '—'}</td>
          <td>${tag}</td>
          <td class="mo">${s.raw.row.role === 'teacher' ? '' : `<button class="more" type="button" data-more="${esc(s.uid)}" aria-label="Options for ${esc(s.name)}" aria-expanded="false" aria-controls="stu-menu"><span aria-hidden="true">⋯</span></button>`}</td></tr>`;
    }).join('');
    const over = state.hiddenCount && !state.plan.pro
        ? `<tr class="over"><td colspan="7">+${plural(state.hiddenCount, 'more student')} joined. Students can always join and play. On the free plan you'll see the first ${FREE_STUDENT_LIMIT} here. <button class="link" type="button" data-pro="students">See Pro</button></td></tr>`
        : '';
    const allTicked = list.length && list.every((s) => state.selected.has(s.uid));
    pane.innerHTML = `<div class="toolbar">
        <input class="search" id="stu-search" type="search" placeholder="Find a student" aria-label="Find a student" value="${esc(state.search)}">
        <div class="chips" role="group" aria-label="Show">${chip('all', 'Everyone')}${chip('check', 'Could use a check-in')}${chip('quiet', `Quiet (${flagCounts(state.students).quiet})`)}${chip('struggling', `Needs support (${flagCounts(state.students).struggling})`)}${chip('done', 'All done')}</div>
        <div class="exports"><button class="btn ghost sm" type="button" id="btn-export-csv">Export CSV</button>
          <button class="btn ghost sm" type="button" id="btn-export-choices">Choice-level CSV${state.plan.pro ? '' : ' · Pro'}</button></div>
      </div>
      <div class="tablewrap"><table>
        <thead><tr><th class="cb"><input type="checkbox" id="tick-all" aria-label="Select everyone shown"${allTicked ? ' checked' : ''}></th><th>Student</th><th>Assigned work</th><th class="hm">Last active</th><th class="hm">Time this week</th><th><span class="sr">Status</span></th><th class="mo"><span class="sr">Options</span></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="7" class="empty">Nobody matches that.</td></tr>'}${over}</tbody>
      </table></div>
      ${state.selected.size ? `<div class="bulk" role="region" aria-label="Selected students"><span><strong>${state.selected.size}</strong> selected</span>
        <button class="btn ghost sm go" type="button" id="btn-clear-sel">Clear</button>
        ${state.readOnly ? '' : `<button class="btn sm" type="button" id="btn-assign-sel">Assign something to ${state.selected.size === 1 ? 'this student' : `these ${state.selected.size}`}</button>`}</div>` : ''}`;
    if (prevFocus) { const el = $('stu-search'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
}
$('pane-students').addEventListener('input', (e) => {
    if (e.target.id === 'stu-search') { state.search = e.target.value; renderStudents(); }
});
$('pane-students').addEventListener('change', (e) => {
    const t = e.target.closest('[data-tick]');
    if (t) { if (t.checked) state.selected.add(t.dataset.tick); else state.selected.delete(t.dataset.tick); renderStudents(); return; }
    if (e.target.id === 'tick-all') {
        const { list } = studentRows();
        for (const s of list) { if (e.target.checked) state.selected.add(s.uid); else state.selected.delete(s.uid); }
        renderStudents();
    }
});
$('pane-students').addEventListener('click', (e) => {
    const f = e.target.closest('[data-filter-chip]');
    if (f) { state.filter = f.dataset.filterChip; renderStudents(); return; }
    if (e.target.closest('#btn-clear-sel')) { state.selected.clear(); renderStudents(); return; }
    if (e.target.closest('#btn-assign-sel')) { openAssignFor([...state.selected]); return; }
    if (e.target.closest('#btn-export-csv')) { exportRosterCsv(); return; }
    if (e.target.closest('#btn-export-choices')) { if (!state.plan.pro) openPro('csv'); else exportChoiceCsv(); return; }
    const more = e.target.closest('[data-more]');
    if (more) { if (stuMenuBtn === more) closeStuMenu(true); else openStuMenu(more); return; }
    const row = e.target.closest('tr.r');
    if (row && !e.target.closest('input, button')) openPanel(row.dataset.row);
});

/* ── one student's menu, and Remove from class (AA-187, RM1) ──────────────────
   The remove runs on the server, in the teacherRemoveStudent callable (functions/admin-users.js):
   a teacher may not delete a membership from the browser (firestore.rules #6b). It takes the
   student off this class only (membership, extras, rubric marks) and never touches their work or
   account; typing the class code again brings them back, so nothing is typed to confirm.
   The menu sits in the overlays, fixed beside its button, because the table clips what overflows. */
const removeStudentFn = httpsCallable(fns, 'teacherRemoveStudent');
let stuMenuBtn = null;     // the ⋯ button whose menu is open
let removing = null;       // { uid, name, code } the dialog is asking about
function openStuMenu(btn) {
    closeStuMenu();
    stuMenuBtn = btn;
    btn.setAttribute('aria-expanded', 'true');
    const m = $('stu-menu');
    m.hidden = false;
    const r = btn.getBoundingClientRect();
    const below = r.bottom + 4;
    m.style.top = `${below + m.offsetHeight > window.innerHeight - 8 ? Math.max(8, r.top - 4 - m.offsetHeight) : below}px`;
    m.style.left = `${Math.max(8, r.right - m.offsetWidth)}px`;
    $('btn-stu-remove').focus({ preventScroll: true });
}
function closeStuMenu(focusBtn) {
    if (!stuMenuBtn) return;
    const btn = stuMenuBtn;
    stuMenuBtn = null;
    $('stu-menu').hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (focusBtn) btn.focus({ preventScroll: true });
}
document.addEventListener('click', (e) => { if (stuMenuBtn && !e.target.closest('#stu-menu, [data-more]')) closeStuMenu(); });
$('stu-menu').addEventListener('focusout', (e) => { if (e.relatedTarget && e.relatedTarget !== stuMenuBtn && !$('stu-menu').contains(e.relatedTarget)) closeStuMenu(); });
window.addEventListener('scroll', () => closeStuMenu(), true);
window.addEventListener('resize', () => closeStuMenu());
$('btn-stu-remove').addEventListener('click', () => {
    const s = stuMenuBtn && state.allStudents.find((x) => x.uid === stuMenuBtn.dataset.more);
    closeStuMenu(true);   // so closing the dialog comes back to the ⋯ button
    if (!s) return;
    removing = { uid: s.uid, name: s.name, code: state.code };
    $('rm-title').textContent = `Remove ${s.name} from ${className(state.classroom)}?`;
    $('rm-error').hidden = true;
    $('btn-rm-go').disabled = false;
    openModal('rm-dlg', $('btn-rm-cancel'));
});
for (const id of ['btn-rm-close', 'btn-rm-cancel']) $(id).addEventListener('click', () => closeModal('rm-dlg'));
$('btn-rm-go').addEventListener('click', async () => {
    const who = removing;
    if (!who) return;
    $('btn-rm-go').disabled = true;
    $('rm-error').hidden = true;
    try {
        await removeStudentFn({ code: who.code, uid: who.uid }).catch((err) => {
            // Already off this class: a lost reply, another tab, or they left. It's what she asked for.
            if (!(err && err.details && err.details.reason === 'not-in-class')) throw err;
        });
        const asking = removing === who && !$('rm-dlg').hidden;
        if (asking) closeModal('rm-dlg');
        if (state.code === who.code) dropStudent(who.uid);
        if (asking) $('stu-title').focus({ preventScroll: true });   // their row, and its button, are gone
        toast(`${who.name} was removed.`);
    } catch (err) {
        console.warn('[Mission Control] removing a student failed', err && err.code);
        const said = (err && err.code === 'functions/failed-precondition' && err.message) || `Couldn't remove ${who.name}. Please try again.`;
        if (removing !== who || $('rm-dlg').hidden) { toast(said, true); return; }
        $('rm-error').textContent = said;
        $('rm-error').hidden = false;
        $('btn-rm-go').disabled = false;
    }
});
/* Takes a removed student out of what this page holds: every list, count and report is drawn from
   it, and on the free plan the next student in line now fits in the first 30. */
function dropStudent(uid) {
    state.allStudents = state.allStudents.filter((s) => s.uid !== uid);
    delete state.extrasByUid[uid];
    for (const id of Object.keys(state.rubrics)) if (state.rubrics[id].uid === uid) delete state.rubrics[id];
    state.selected.delete(uid);
    if (state.scope && state.scope.includes(uid)) {
        state.scope = state.scope.filter((x) => x !== uid);
        if (!state.scope.length) state.scope = null;
        resetDraft();
    }
    applyCap();
    renderAll();
}

/* ═════════════════════════════════════════════════════════════════════════════
   THE STUDENT PANEL
   ═════════════════════════════════════════════════════════════════════════════ */
function openPanel(uid) {
    state.panelUid = uid;
    lastFocus = document.activeElement;
    renderPanel(uid);
    $('scrim').hidden = false;
    const d = $('drawer');
    d.classList.add('on');
    d.setAttribute('aria-hidden', 'false');
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-modal', 'true');
    const x = d.querySelector('.x'); if (x) x.focus();
    teacherView('mc:student');
}
function closePanel() {
    const was = !!state.panelUid;
    if (was) overlayClosed();
    state.panelUid = null;
    $('scrim').hidden = true;
    const d = $('drawer');
    d.classList.remove('on');
    d.setAttribute('aria-hidden', 'true');
    d.removeAttribute('role');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
}
$('scrim').addEventListener('click', closePanel);

function moduleNameFor(session) {
    const id = session.module;
    if (state.registryById.has(id)) return state.registryById.get(id).name;
    const md = Object.values(MODULE_DATA).find((m) => m.slug === id);
    if (md) return md.name;
    const byGame = [...state.registryById.values()].find((m) => (m.gameNames || []).includes(session.gameName));
    return (byGame && byGame.name) || session.gameName || id || 'Activity';
}

function panelItemBody(s, id) {
    const it = itemOf(id);
    if (s.activityOff) {
        const st = statusFor(s, id);
        if (st.unknown) return `<div class="pick">${esc(ACTIVITY_OFF.label)}.</div>`;
        // A finish with no answers behind it: say that, not a list of steps that reads as skipped.
        const answered = it.course ? studentCourse(it, storyCfg(it) || null, s).stops > 0 : it.kind === 'story' ? studentStory(it, storyCfg(it) || { puertas: [], forks: [] }, s).puertas.some((p) => p.answered) : (s.games || []).some((g) => g.id === id);
        if ((it.kind === 'story' || it.type === 'game') && !answered) return `<div class="pick">${st.done ? 'Finished' : 'In progress'}. ${esc(ACTIVITY_OFF.label)}.</div>`;
    }
    if (it.kind === 'story') {
        const cfg = storyCfg(it);
        if (cfg === false) return '<div class="pick">Loading…</div>';
        if (it.course) {
            const c = studentCourse(it, cfg, s);
            const top = `<div class="pick">${c.finished ? 'Finished' : c.opened ? 'Not finished yet' : 'Not started'}${c.lastActive ? ` · last active ${esc(relativeTime(c.lastActive))}` : ''}</div>`;
            const wk = c.weeks.map((w, i) => { const n = w.stops.filter((x) => x.done).length; return `<div class="stepl"><span class="s${n === w.stops.length ? ' d' : ''}">${i + 1}</span>
                <div><span lang="es">${esc(w.es)} · ${esc(w.t)}</span></div><span class="meta">${n} of ${w.stops.length} stops · ${w.days} of 4 practice days</span></div>`; }).join('');
            return `${top}${wk}<div class="pick">${c.answered ? `Checkpoint: ${c.right} of ${c.checks.length} right on the first try.` : 'Checkpoint: not reached.'}</div>`;
        }
        const d = studentStory(it, cfg || { puertas: [], forks: [] }, s);
        const top = `<div class="pick">${d.finished ? 'Finished' : (d.opened ? 'Not finished yet' : 'Not started')}${d.lastActive ? ` · last active ${esc(relativeTime(d.lastActive))}` : ''}</div>`;
        const rows = d.puertas.map((p, i) => `<div class="stepl"><span class="s${p.answered ? (p.right ? ' d' : ' h') : ''}">${i + 1}</span>
            <div>${esc(p.name)} <span class="meta">· ${esc(p.label)}</span></div>
            <span class="meta">${p.answered ? (p.right ? '✓ Right on the first try' : 'Not yet') : p.together ? 'Voted with the class' : 'Not reached'}</span></div>`).join('');
        const path = d.forks.filter((f) => f.text).map((f) => `<span lang="es">${esc(f.label)}: ${esc(f.text)}</span>`).join(' · ');
        return `${top}${rows}${path ? `<div class="pick">Path: ${path}</div>` : ''}${rubricHtml(it, s, d.v)}`;
    }
    if (it.kind === 'video') {
        const w = videoWatchOf(it);
        if (w === false) return '<div class="pick">Loading…</div>';
        const v = videoProgress(s, it);
        const modeWord = { answer: 'Answer to finish', watch: 'Just watch', think: 'Watch + think' }[v.mode] || null;
        const top = `<div class="pick">${v.finished ? 'Finished' : (v.started ? `${v.pct}% watched` : 'Not started')}${modeWord ? ` · ${esc(modeWord)}` : ''}</div>`;
        const rows = ((w && w.stops) || []).map((st, i) => {
            const a = Array.isArray(v.answers[st.id]) ? v.answers[st.id] : null;
            const picked = a ? (st.options || []).filter((o) => a.includes(o.id)).map((o) => o.text).join(' · ') : '';
            const ok = a && st.kind === 'check' ? (a.length === (st.answer || []).length && a.every((x) => (st.answer || []).includes(x))) : null;
            const state_ = a ? (st.kind === 'check' ? (ok ? '✓ Right answer' : 'Not the right answer') : 'Answered') : (v.skipped.includes(st.id) ? 'Skipped' : 'Not reached');
            return `<div class="stepl"><span class="s${a ? (ok === false ? ' h' : ' d') : ''}">${i + 1}</span>
              <div>${esc(st.prompt)}${picked ? ` <span class="meta">· picked: ${esc(picked)}</span>` : ''}</div><span class="meta">${state_}</span></div>`;
        }).join('');
        return top + rows;
    }
    if (it.type === 'sim') {
        const p = simProgress(s, it);
        const reveals = Array.isArray(s.events) ? s.events.filter((e) => e.event === `${it.eventPrefix}_reveal` && e.meta) : [];
        const matched = reveals.filter((e) => e.meta.matched).length;
        return `<div class="stepl"><span class="s${p.completed ? ' d' : ''}">${p.maxStep}</span><div>Reached step ${p.maxStep} of ${it.stepsTotal}</div><span class="meta">${s.activityOff ? '' : fmtMins(p.activeMs)}</span></div>
          ${reveals.length ? `<div class="pick">Predictions matched the model ${matched} of ${reveals.length} times.</div>` : ''}`;
    }
    if (it.type === 'game') {
        const g = (s.games || []).find((x) => x.id === id);
        if (!g) return '<div class="pick">No play recorded yet from a device that joined this class.</div>';
        return `<div class="pick">${plural(g.plays, 'play')} · best ${g.bestPct != null ? `${g.bestPct}%` : '—'} · last played ${esc(relativeTime(g.lastPlayed))}</div>
          ${g.weakestCategory ? `<div class="pick">Weakest: ${esc(String(g.weakestCategory.name).replace(/[-_]/g, ' '))} (${g.weakestCategory.correct} of ${g.weakestCategory.played})</div>` : ''}`;
    }
    const meta = MODULE_DATA[id];
    const m = s.modules[id];
    if (!meta || !m) return `<div class="pick">${esc(statusFor(s, id).label)}. Step-by-step detail for this one isn't available yet.</div>`;
    const choices = choicesFor(s, meta);
    const timing = state.sessionsReadable ? perStepTiming(m) : {};
    const topics = m.topics;   // AA-176: a Challenge played by topic, in any order
    const stepRow = (st, i) => {
        const at = choices.filter((c) => c.step === i);
        const reached = topics ? m.completed || at.length > 0 || topics.some((t) => t.answered.includes(i)) : i < m.maxStep;
        const last = at[at.length - 1];
        const was = stepOf(meta, last);
        // A class-only Case (AI Companions Case 5, AID1) never shows this student's pick.
        const hidden = !!(st.classOnly || was.classOnly);
        const text = hidden ? '' : last && last.choiceIndex != null && was.choices && was.choices[last.choiceIndex]
            ? was.choices[last.choiceIndex].text + (was.old ? ' (earlier version of this lesson)' : '') : '';
        const tag = hidden ? null : choiceTag(last ? last.score : null);
        const cur = !topics && !m.completed && i === m.maxStep - 1;
        const t = timing[i];
        return `<div class="stepl"><span class="s${reached ? (cur ? ' h' : ' d') : ''}">${i + 1}</span>
          <div>${esc(meta.kind === 'challenge' ? `Scenario ${i + 1}` : st.title)}${cur ? ' <span class="meta">· where they are</span>' : ''}
            ${text ? `<div class="pick">${tagHtml(tag)}${esc(text)}${at.length > 1 ? ` · ${at.length} tries` : ''}</div>` : ''}${hidden && at.length ? '<div class="pick">Shown as class totals only.</div>' : ''}</div>
          <span class="meta">${typeof t === 'number' ? `${Math.max(1, Math.round(t / 60000))} min` : ''}</span></div>`;
    };
    if (!topics) return meta.steps.map(stepRow).join('');
    return topics.map((t) => `<div class="ptopic"><b>${esc(t.name)}</b><span class="meta">${t.done ? 'Finished' : t.n ? `${t.n} of ${t.total}` : 'Not started'}</span></div>
      ${t.steps.map((i) => stepRow(meta.steps[i], i)).join('')}`).join('');
}

// Quiet / Struggling at the top of the student panel: the same labels and detail line as the
// roster and Could use a check-in.
function panelFlags(s) {
    const row = (s.quiet || s.struggling) && checkInRows([s])[0];
    return row ? `<p class="pflags">${flagTags(s)} <span class="why">${esc(checkInReason(row))}</span></p>` : '';
}
function renderPanel(uid) {
    const s = state.allStudents.find((x) => x.uid === uid);
    const d = $('drawer');
    if (!s) { d.innerHTML = '<button class="x" type="button" data-close-panel aria-label="Close">×</button><p class="empty">That student is no longer in this class.</p>'; return; }
    const ids = allAssignedIds(s.mine);
    for (const id of playedStoryIds(stories(), [s])) if (!ids.includes(id)) ids.push(id);
    const extraSet = new Set([...s.mine.extraModules, ...s.mine.extraGames, ...s.mine.extraSims]);
    const items = ids.map((id) => {
        const it = itemOf(id);
        const st = statusFor(s, id);
        const pill = (st.done ? '<span class="tag ok">Finished</span>' : (st.started ? '<span class="tag new">In progress</span>' : `<span class="tag grey">${st.unknown ? esc(ACTIVITY_OFF.unknown) : 'Not started'}</span>`))
            // Mastered (metrics.js, AA-77): only an item with a mastery rule (a Challenge's badge
            // score, or La Habana's 3 of 4 Puertas, on the first full attempt; AA-74). Finished
            // and mastered are separate facts.
            + (st.done && st.mastered === true ? ' <span class="tag ok">Mastered</span>' : st.done && st.mastered === false ? ' <span class="tag grey">Not mastered</span>' : '');
        return `<details class="as"><summary><span class="ic t-${it.type}" aria-hidden="true">${ICONS[shownType(it)] || ICONS.lab}</span>
            <span><b style="font-size:13.5px">${esc(it.name)}</b><div class="meta">${typeLabel(it)}${extraSet.has(id) ? ' · just for them' : ''}</div></span>${pill}</summary>
            <div class="body">${panelItemBody(s, id)}</div></details>`;
    }).join('');
    const sessions = (s.raw.sessions || []).slice()
        .sort((a, b) => (toMillis(b.lastSeenAt) || toMillis(b.startedAt)) - (toMillis(a.lastSeenAt) || toMillis(a.startedAt)))
        .slice(0, 8)
        .map((x) => `<div class="sess"><span class="meta">${esc(fmtDate(toMillis(x.lastSeenAt) || toMillis(x.startedAt)))}</span><span>${esc(moduleNameFor(x))}</span><span class="meta">${esc(fmtMins(x.activeMs))} · ${esc(x.device || 'device unknown')}</span></div>`)
        .join('');
    const first = s.name.split(' ')[0];
    d.innerHTML = `<button class="x" type="button" data-close-panel aria-label="Close">×</button>
      <div class="eyebrow">Student</div><h2>${esc(s.name)}</h2>
      ${s.activityOff ? `<p class="pflags">${offTag(s)} <span class="why">${esc(ACTIVITY_OFF.explain)}</span></p>`
        : `<p class="meta" style="margin:6px 0 0">Last active: ${esc(s.lastSeen ? relativeTime(s.lastSeen) : 'never')}${state.sessionsReadable ? ` · ${esc(fmtMins(s.weekMs))} this week` : ''}</p>`}
      ${panelFlags(s)}
      ${goalPanel(s)}
      <div class="sec">Assigned work · tap to open</div>
      ${items || '<p class="empty">Nothing assigned yet.</p>'}
      ${state.readOnly ? '' : `<button class="btn ghost sm" type="button" data-assign-for="${esc(s.uid)}" style="margin-top:6px">Assign something to ${esc(first)}</button>`}
      ${s.activityOff ? '' : `<div class="sec">Recent sessions</div>
      ${sessions || `<p class="empty">${state.sessionsReadable ? 'No sessions yet.' : 'Session times are not available right now.'}</p>`}`}
      <p class="note">Time counts only while the tab is in use. Students choose their own nickname. Nothing here is a grade.</p>`;
}
$('drawer').addEventListener('click', (e) => {
    if (e.target.closest('[data-close-panel]')) { closePanel(); return; }
    const rb = e.target.closest('[data-rubric]');
    if (rb && !rb.disabled) { saveRubric(rb); return; }
    const a = e.target.closest('[data-assign-for]');
    if (a) { const uid = a.dataset.assignFor; closePanel(); openAssignFor([uid]); }
});

/* ═════════════════════════════════════════════════════════════════════════════
   ASSIGN
   Whole class: classrooms/{code}.assignedModules / assignedGames / assignedSims.
   One student or a group: classroom_assignments/{code}_{uid}, one doc per student, holding
   only the EXTRAS on top of the class set (additive — never a replacement; see
   docs/mission-control.md). Simulations get their own array beside games, for the same
   reasons games did — see the note above saveAssignments().
   ═════════════════════════════════════════════════════════════════════════════ */
const KINDS = ['modules', 'games', 'sims'];
// An Español story is assigned beside the simulations, in assignedSims (no new class field).
// A video (AA-129) is kept with the simulations and stories, in assignedSims / extras `sims`.
const kindOf = (type) => (type === 'game' ? 'games' : (type === 'sim' || type === 'story' || type === 'video' ? 'sims' : 'modules'));
function classSet() {
    const c = state.classroom || {};
    return { modules: new Set(c.assignedModules || []), games: new Set(c.assignedGames || []), sims: new Set(c.assignedSims || []) };
}
function resetDraft() {
    if (state.scope && state.scope.length) {
        // The group's shared extras: an item is ticked when EVERY selected student already
        // has it as an extra. Saving applies only what changed to each student.
        const lists = state.scope.map((uid) => state.extrasByUid[uid] || { modules: [], games: [], sims: [] });
        const inter = (k) => new Set((lists[0][k] || []).filter((id) => lists.every((l) => (l[k] || []).includes(id))));
        state.draftBase = { modules: inter('modules'), games: inter('games'), sims: inter('sims') };
    } else {
        state.draftBase = classSet();
    }
    state.draft = { modules: new Set(state.draftBase.modules), games: new Set(state.draftBase.games), sims: new Set(state.draftBase.sims) };
}
function changeCount() {
    let n = 0;
    for (const k of KINDS) {
        for (const id of state.draft[k]) if (!state.draftBase[k].has(id)) n++;
        for (const id of state.draftBase[k]) if (!state.draft[k].has(id)) n++;
    }
    return n;
}
function openAssignFor(uids) {
    // Showcase (AA-58): start from the students, then pick something; the Assign sheet opens
    // with them ticked. "Assign several" stays on the Class tab for a whole unit at once.
    if (api && api.startAssignFor) { api.startAssignFor(uids.slice()); return; }
    state.scope = uids.slice();
    resetDraft();
    setTab('assign');
}
function scopeNames() {
    const names = state.scope.map((uid) => (state.allStudents.find((s) => s.uid === uid) || {}).name || 'a student');
    return names.length <= 3 ? names.join(', ').replace(/, ([^,]*)$/, ' and $1') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}
// The niveles of a series place (registry `series`) become one entry { estampa, name, ids }, where
// the first of them stood. The name is the place's row in /data/espanol.json `series` (AA-118).
let ES_SERIES = [];
fetch('/data/espanol.json', { cache: 'no-cache' }).then((r) => r.json()).then((d) => { ES_SERIES = (d && d.series) || []; if (state.tab === 'assign') renderAssign(); }).catch(() => {});
function groupEstampas(items) {
    const out = [];
    const by = new Map();
    for (const it of items) {
        const m = state.registryById.get(it.id);
        const ser = m && m.type === 'story' && m.series;
        if (!ser) { out.push(it); continue; }
        const key = `${ser.id}-${ser.place}`;
        let g = by.get(key);
        if (!g) {
            const row = ES_SERIES.find((r) => r.id === key);
            g = { estampa: true, name: row ? row.name : key, ids: [] };
            by.set(key, g);
            out.push(g);
        }
        g.ids.push(it.id);
    }
    for (const g of by.values()) g.ids.sort((a, b) => state.registryById.get(a).series.level - state.registryById.get(b).series.level);
    return out;
}
function renderAssign() {
    const pane = $('pane-assign');
    if (!state.draft) resetDraft();
    if (!state.catalog || !state.catalog.packs.length) {
        pane.innerHTML = '<div class="box"><p class="empty">The list of lessons could not be loaded just now. Reload the page to try again — your assignments are untouched.</p></div>';
        return;
    }
    const scoped = !!(state.scope && state.scope.length);
    const locked = scoped ? classSet() : { modules: new Set(), games: new Set(), sims: new Set() };
    const card = (item) => {
        const k = kindOf(item.type);
        const isClass = locked[k].has(item.id);
        const on = isClass || state.draft[k].has(item.id);
        const type = item.kind === 'story' || item.kind === 'video' ? item.kind : (item.type === 'challenge' ? 'challenge' : item.type);
        return `<button class="ac${isClass ? ' cls' : ''}" type="button" data-item="${esc(item.id)}" data-kind="${k}" aria-pressed="${on}"${isClass || state.readOnly ? ' disabled' : ''}>
            <span class="ic t-${type}" aria-hidden="true">${ICONS[type] || ICONS.lab}</span>
            <span class="grow"><b>${esc(item.name)}${isClass ? '<span class="wc">Whole class</span>' : ''}</b><span class="meta">${typeLabel(item)} · ${esc(minutesText(item))}</span></span>
            <span class="tick" aria-hidden="true">${on ? '✓' : ''}</span></button>`;
    };
    // ONE CARD PER ESTAMPA (AA-118): a series place's niveles are one card that ticks all of them
    // (each nivel is still saved under its own id, as the Showcase's "Assign all 3 levels" does).
    const estCard = (g) => {
        const k = 'sims';
        const isClass = g.ids.every((id) => locked[k].has(id));
        const on = isClass || g.ids.every((id) => locked[k].has(id) || state.draft[k].has(id));
        return `<button class="ac${isClass ? ' cls' : ''}" type="button" data-items="${esc(g.ids.join(' '))}" data-kind="${k}" aria-pressed="${on}"${isClass || state.readOnly ? ' disabled' : ''}>
            <span class="ic t-story" aria-hidden="true">${ICONS.story || ICONS.lab}</span>
            <span class="grow"><b lang="es">${esc(g.name)}${isClass ? '<span class="wc" lang="en">Whole class</span>' : ''}</b><span class="meta">Estampa · all ${g.ids.length} levels, in order</span></span>
            <span class="tick" aria-hidden="true">${on ? '✓' : ''}</span></button>`;
    };
    const group = (title, sub, items) => `<div class="cat"><h2>${esc(title)}</h2><p class="sub">${esc(sub)}</p><div class="grid">${items.map((x) => (x.estampa ? estCard(x) : card(x))).join('')}</div></div>`;
    const packs = state.catalog.packs.map((p) => group(p.name, p.slug ? 'Lab Pack' : 'Lessons', p.items)).join('');
    const games = state.catalog.gamePacks.flatMap((p) => p.items);
    const sims = (state.catalog.simPacks || []).flatMap((p) => p.items).filter((it) => it.kind !== 'story' && it.kind !== 'skill-lab' && it.kind !== 'your-move' && it.kind !== 'core');
    const core = (state.catalog.simPacks || []).flatMap((p) => p.items).filter((it) => it.kind === 'core');
    const yourMove = (state.catalog.simPacks || []).flatMap((p) => p.items).filter((it) => it.kind === 'your-move');
    const skillLabs = (state.catalog.simPacks || []).flatMap((p) => p.items).filter((it) => it.kind === 'skill-lab');
    const stories = groupEstampas((state.catalog.simPacks || []).flatMap((p) => p.items).filter((it) => it.kind === 'story'));
    const intro = scoped
        ? `<div class="scope"><span><strong>Assigning just for ${esc(scopeNames())}.</strong> This adds to what the whole class has — it doesn't replace it, and nobody else's list changes. Whole-class work is shown greyed. Times are our estimates.</span>
            <button class="btn ghost sm" type="button" id="btn-scope-class">Whole class instead</button></div>`
        : `<button class="back" type="button" data-assign-done>‹ Class overview</button>
            <h2 class="t-mode">Assign several</h2>
            <p class="sub" style="font-size:13px;color:var(--soft)">Tick everything for the unit, then save once. Times are our estimates. To give one student or a few students extra work, tick them on Students.</p>`;
    const ro = state.readOnly ? '<div class="cbanner" style="margin-bottom:14px">This class is read-only, so its assignments can\'t change until you renew Pro.</div>' : '';
    const n = changeCount();
    const summary = assignmentSummary({ modules: [...state.draft.modules], games: [...state.draft.games], sims: [...state.draft.sims], catalog: state.catalog });
    pane.innerHTML = ro + intro
        + (core.length ? group("Jodi's Schoolhouse", 'Core subjects, one skill at a time', core) : '')
        + packs
        + (skillLabs.length ? group('Skills Labs', 'Short lessons with Jodi: getting things done and making decisions', skillLabs) : '')
        + (yourMove.length ? group('Your Move', 'A decision-making game in five short levels. This assigns the whole game. For one level, use Assign on that level.', yourMove) : '')
        + (games.length ? group('Games', `${GAME_MINUTES}–10 minutes · warm-ups and quick checks`, games) : '')
        + (sims.length ? group('Simulations', 'Project with Present mode, or students play on their own', sims) : '')
        + (stories.length ? group('Español stories', 'Spanish stories students play on their own, about 10–15 minutes each', stories) : '')
        + (n && !state.readOnly ? `<div class="save" role="region" aria-label="Unsaved changes"><span>${scoped ? `Extra for ${esc(scopeNames())}` : esc(summary.label)}</span>
            <button class="btn ghost sm go" type="button" id="btn-cancel-assign">Cancel</button>
            <button class="btn sm" type="button" id="btn-save-assign">Save assignments (${plural(n, 'change')})</button></div>` : '');
}
$('pane-assign').addEventListener('click', (e) => {
    const est = e.target.closest('[data-items]');
    if (est && !est.disabled) {
        const set = state.draft[est.dataset.kind];
        const ids = est.dataset.items.split(' ');
        const on = est.getAttribute('aria-pressed') === 'true';
        ids.forEach((id) => { if (on) set.delete(id); else set.add(id); });
        const y = window.scrollY;
        const my = MAIN().scrollTop;
        renderAssign();
        window.scrollTo({ top: y });
        MAIN().scrollTop = my;
        const again = $('pane-assign').querySelector(`[data-items="${CSS.escape(est.dataset.items)}"]`);
        if (again) again.focus();
        return;
    }
    const card = e.target.closest('[data-item]');
    if (card && !card.disabled) {
        const set = state.draft[card.dataset.kind];
        if (set.has(card.dataset.item)) set.delete(card.dataset.item); else set.add(card.dataset.item);
        // Keep the place: the window scrolls on a phone, the dashboard's screen on a laptop.
        const y = window.scrollY;
        const my = MAIN().scrollTop;
        renderAssign();
        window.scrollTo({ top: y });
        MAIN().scrollTop = my;
        const again = $('pane-assign').querySelector(`[data-item="${CSS.escape(card.dataset.item)}"]`);
        if (again) again.focus();
        return;
    }
    if (e.target.closest('#btn-scope-class')) { state.scope = null; resetDraft(); renderAssign(); return; }
    if (e.target.closest('[data-assign-done]')) { resetDraft(); setTab('overview'); return; }
    if (e.target.closest('#btn-cancel-assign')) {
        const was = state.scope;
        state.scope = null; resetDraft();
        if (was && was.length === 1) { setTab('students'); openPanel(was[0]); } else setTab(was ? 'students' : 'overview');
        return;
    }
    if (e.target.closest('#btn-save-assign')) saveAssignments();
});

/* SCHEMA (Tickets 2-3): games in `assignedGames`, simulations in `assignedSims`, never in
 * `assignedModules`. assignedModules feeds buildStudent(), whose per-module shape is a fixed
 * step sequence and whose headline % is the mean over assigned modules; MODULE_DATA filters
 * anything without step data out of it. A simulation has its own telemetry stream and its
 * own step count, reads from sessions rather than module_progress, and would sit there as
 * untracked dead weight — exactly the reasons games got their own array. All three are
 * fields on the same document: no extra read or write. */
/* FIRST ASSIGNED (ON1, AA-100). The first time a class gets any assignment (class-wide, or
   extras for one student), the class doc gets firstAssignedAt, the server's time, once.
   Insider's People shows it as the teacher's "assigned" step. firestore.rules lets it be
   added only while absent and never changed. A class that already has assignments and no
   date (from before ON1) is left without it: never backfilled or estimated. Read BEFORE the
   write, from the state as it stood. */
function firstAssignedPatch() {
    const c = state.classroom || {};
    if (!state.code || c.firstAssignedAt) return null;
    const hadClass = ['assignedModules', 'assignedGames', 'assignedSims'].some((f) => (c[f] || []).length > 0);
    const hadExtras = Object.values(state.extrasByUid || {}).some((x) => ((x && x.modules) || []).length + ((x && x.games) || []).length + ((x && x.sims) || []).length > 0);
    return hadClass || hadExtras ? null : { firstAssignedAt: serverTimestamp() };
}
/* MH1 (AA-138): a new item was assigned here. After two "Not now" in a row the check-in waits
   for this (checkin.js pace()). Best-effort: a failed stamp only keeps the card away longer. */
function noteAssignedNew() {
    if (!state.code) return;
    const at = Date.now();
    if (state.classroom) patchClass({ assignedNewAt: at });
    setDoc(doc(db, 'artifacts', appId, 'classrooms', state.code), { assignedNewAt: at }, { merge: true })
        .catch((e) => console.warn('[Mission Control] stamping the new assignment failed', e && e.code));
}
function noteFirstAssigned(patch) {
    if (patch && state.classroom) state.classroom = { ...state.classroom, firstAssignedAt: Timestamp.now() };
}

async function saveAssignments() {
    const btn = $('btn-save-assign');
    const firstPatch = firstAssignedPatch();
    if (btn) btn.disabled = true;
    const scoped = state.scope && state.scope.length;
    try {
        if (scoped) {
            const added = {}, removed = {};
            for (const k of KINDS) {
                added[k] = [...state.draft[k]].filter((id) => !state.draftBase[k].has(id));
                removed[k] = [...state.draftBase[k]].filter((id) => !state.draft[k].has(id));
            }
            await Promise.all(state.scope.map((uid) => {
                const cur = state.extrasByUid[uid] || { modules: [], games: [], sims: [] };
                const next = { due: cur.due };
                for (const k of KINDS) {
                    const base = (cur[k] || []).filter((id) => !removed[k].includes(id));
                    next[k] = [...base, ...added[k].filter((id) => !base.includes(id))];
                }
                return writeExtras(uid, next);
            }));
            if (firstPatch && KINDS.some((k) => added[k].length)) {
                await setDoc(doc(db, 'artifacts', appId, 'classrooms', state.code), firstPatch, { merge: true });
                noteFirstAssigned(firstPatch);
            }
            const who = scopeNames();
            const count = state.scope.length;
            state.scope = null;
            state.selected.clear();
            rebuildAll();
            resetDraft();
            setTab('students');
            renderAll();
            const nAdded = KINDS.reduce((n, k) => n + added[k].length, 0);
            const nRemoved = KINDS.reduce((n, k) => n + removed[k].length, 0);
            track('content_assigned', { scope: 'students', count: nAdded, items: KINDS.flatMap((k) => added[k]) });
            if (nAdded) noteAssignedNew();
            if (nRemoved) track('assignment_removed', { scope: 'students', count: nRemoved, items: KINDS.flatMap((k) => removed[k]) });
            toast(`Saved — extra work for ${count === 1 ? who : `${count} students`}. Everyone else's list is unchanged.`);
        } else {
            const next = { assignedModules: [...state.draft.modules], assignedGames: [...state.draft.games], assignedSims: [...state.draft.sims] };
            // A due date goes with its item: unassigned here, its date goes too (AA-58).
            const dropped = KINDS.flatMap((k) => [...state.draftBase[k]].filter((id) => !state.draft[k].has(id)));
            const addedIds = KINDS.flatMap((k) => [...state.draft[k]].filter((id) => !state.draftBase[k].has(id)));
            const nAdded = addedIds.length;
            const any = next.assignedModules.length + next.assignedGames.length + next.assignedSims.length > 0;
            const write = { ...(dropped.length ? { ...next, assignedDue: Object.fromEntries(dropped.map((id) => [id, deleteField()])), assignedMode: Object.fromEntries(dropped.map((id) => [id, deleteField()])) } : next), ...(firstPatch && any ? firstPatch : {}) };
            await setDoc(doc(db, 'artifacts', appId, 'classrooms', state.code), write, { merge: true });
            // Saved: recorded now, while the teacher is still on Assign (setTab below leaves it).
            track('content_assigned', { scope: 'class', count: nAdded, items: addedIds });
            if (nAdded) noteAssignedNew();
            if (dropped.length) track('assignment_removed', { scope: 'class', count: dropped.length, items: dropped });
            if (firstPatch && any) noteFirstAssigned(firstPatch);
            const assignedDue = dueMapOf(state.classroom.assignedDue);
            dropped.forEach((id) => { delete assignedDue[id]; });
            const assignedMode = modeOf(state.classroom.assignedMode);   // and so does which level, or how to use a video
            dropped.forEach((id) => { delete assignedMode[id]; });
            state.classroom = { ...state.classroom, ...next, assignedDue, assignedMode };
            rebuildAll();
            resetDraft();
            setTab('overview');
            renderAll();
            toast('Assignments saved.');
        }
    } catch (e) {
        console.warn('[Mission Control] saving assignments failed', e);
        toast('That did not save. Your changes are still here — try again.', true);
        if (btn) btn.disabled = false;
    }
}

/* One student's extras doc. Only the delta, never the merged set; empty deletes the doc so
   "no extras" has one representation. */
async function writeExtras(uid, { modules, games, sims, due, mode }) {
    const ref = doc(db, 'artifacts', appId, 'classroom_assignments', `${state.code}_${uid}`);
    if (!modules.length && !games.length && !sims.length) {
        await deleteDoc(ref).catch((e) => { if (!e || e.code !== 'not-found') throw e; });
        delete state.extrasByUid[uid];
        return;
    }
    // Due dates (AA-58, optional): only for items still in the doc; none means no field.
    const keep = new Set([...modules, ...games, ...sims]);
    const dueNext = Object.fromEntries(Object.entries(due || {}).filter(([id, v]) => keep.has(id) && isDueDay(v)));
    // How a video should be used (AA-129, optional): kept for videos still in the doc. A caller
    // that does not pass `mode` keeps what the doc already had.
    const modeIn = mode === undefined ? ((state.extrasByUid[uid] || {}).mode || {}) : mode;
    const modeNext = Object.fromEntries(Object.entries(modeOf(modeIn)).filter(([id]) => keep.has(id)));
    const data = { classroomCode: state.code, uid, modules, games, sims, updatedAt: Date.now() };
    if (Object.keys(dueNext).length) data.due = dueNext;
    if (Object.keys(modeNext).length) data.mode = modeNext;
    await setDoc(ref, data);
    state.extrasByUid[uid] = { modules, games, sims, due: dueNext, mode: modeNext };
}
const dueMapOf = (raw) => Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(([, v]) => isDueDay(v)));
// A video's "How should students use it?" (AA-129): answer (Answer to finish, the default),
// watch (Just watch) or choose (Students choose). Stored as { videoId: mode }.
const VIDEO_MODES = ['answer', 'watch', 'choose'];
// One level of a game played by level (AA-262, registry `assignByLevel`) is stored in the same place: { 'your-move': 'the-price' }.
// No entry is the whole game.
const levelSlugs = (id) => { const m = state.registryById && state.registryById.get(id); return m && m.assignByLevel ? m.levels.map((l) => l.slug) : []; };
const modeOf = (raw) => Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(([id, v]) => VIDEO_MODES.includes(v) || levelSlugs(id).includes(v)));
const modeMapOf = modeOf;

/* ONE ITEM, ONE SHEET (Showcase, AA-58). The Assign sheet assigns one thing to the whole
   class or to chosen students, with an optional due date, using the same fields as above:
   - Whole class: the id in the class field (assignedModules / assignedGames / assignedSims)
     and its due date in the class doc's assignedDue map; nobody keeps it as an extra.
   - Chosen students: the id in each one's classroom_assignments extras (with `due`), and
     not in the class field. Anyone not chosen any more loses it.
   - Remove: gone from the class field, assignedDue and every extras doc. */
function whoFor(id) {
    const it = state.registryById.get(id);
    if (!it || !state.code) return null;
    const k = kindOf(it.type);
    const c = state.classroom || {};
    const whole = (c[CLASS_FIELD[k]] || []).includes(id);
    const uids = Object.keys(state.extrasByUid).filter((uid) => ((state.extrasByUid[uid] || {})[k] || []).includes(id));
    const due = whole ? (dueMapOf(c.assignedDue)[id] || '')
        : (uids.map((uid) => (state.extrasByUid[uid].due || {})[id]).find(Boolean) || '');
    // A video's mode (AA-129): the class's, or the chosen students' (one sheet sets them alike).
    // One level of a game (AA-262) the same way; '' is the whole game.
    const mode = it.type !== 'video' && !it.assignByLevel ? null
        : (whole ? modeOf(c.assignedMode)[id] : uids.map((uid) => (state.extrasByUid[uid].mode || {})[id]).find(Boolean)) || (it.assignByLevel ? '' : 'answer');
    return { whole, uids, due, mode, assigned: whole || uids.length > 0 };
}
async function setItemAssignment(id, { whole = false, uids = [], due = '', mode = 'answer' } = {}) {
    if (state.readOnly || !state.code) throw new Error('read-only');
    const it = state.registryById.get(id);
    if (!it) throw new Error(`unknown item ${id}`);
    const k = kindOf(it.type);
    const field = CLASS_FIELD[k];
    const cur = (state.classroom && state.classroom[field]) || [];
    const remove = !whole && !uids.length;
    const before = whoFor(id);
    const wasAssigned = !!(before && before.assigned);
    const dueBefore = (before && before.due) || '';
    const nextField = whole ? (cur.includes(id) ? cur : [...cur, id]) : cur.filter((x) => x !== id);
    const dueVal = whole && isDueDay(due) ? due : null;
    const firstPatch = !remove ? firstAssignedPatch() : null;
    const isVideo = it.type === 'video';
    const hasMode = isVideo || it.assignByLevel === true;
    const modeVal = isVideo ? (VIDEO_MODES.includes(mode) ? mode : 'answer') : (levelSlugs(id).includes(mode) ? mode : '');
    const modeWrite = hasMode ? { assignedMode: { [id]: whole && modeVal ? modeVal : deleteField() } } : {};
    await setDoc(doc(db, 'artifacts', appId, 'classrooms', state.code),
        { [field]: nextField, assignedDue: { [id]: dueVal || deleteField() }, ...modeWrite, ...(firstPatch || {}) }, { merge: true });
    noteFirstAssigned(firstPatch);
    const assignedDue = { ...dueMapOf(state.classroom.assignedDue) };
    if (dueVal) assignedDue[id] = dueVal; else delete assignedDue[id];
    const assignedMode = { ...modeOf(state.classroom.assignedMode) };
    if (hasMode && whole && modeVal) assignedMode[id] = modeVal; else delete assignedMode[id];
    state.classroom = { ...state.classroom, [field]: nextField, assignedDue, assignedMode };
    // Extras: the chosen students get it (with the due date); everyone else loses it.
    const chosen = new Set(whole ? [] : uids);
    const touch = new Set([...chosen, ...Object.keys(state.extrasByUid)]);
    await Promise.all([...touch].map((uid) => {
        const x = state.extrasByUid[uid] || { modules: [], games: [], sims: [], due: {}, mode: {} };
        const has = (x[k] || []).includes(id);
        const want = chosen.has(uid);
        const dueNow = (x.due || {})[id] || '';
        const modeNow = (x.mode || {})[id] || '';
        if (has === want && (!want || (dueNow === (isDueDay(due) ? due : '') && (!hasMode || modeNow === modeVal)))) return null;
        const next = { modules: [...(x.modules || [])], games: [...(x.games || [])], sims: [...(x.sims || [])], due: { ...(x.due || {}) }, mode: { ...(x.mode || {}) } };
        next[k] = want ? (has ? next[k] : [...next[k], id]) : next[k].filter((y) => y !== id);
        if (want && isDueDay(due)) next.due[id] = due; else delete next.due[id];
        if (want && hasMode && modeVal) next.mode[id] = modeVal; else delete next.mode[id];
        return writeExtras(uid, next);
    }));
    rebuildAll();
    resetDraft();
    renderAll();
    if (!remove) track('content_assigned', { scope: whole ? 'class' : 'students', count: 1, itemId: id, ...(hasMode && modeVal ? { mode: modeVal } : {}) });
    if (!remove && !wasAssigned) noteAssignedNew();
    else if (wasAssigned) track('assignment_removed', { scope: 'item', count: 1, itemId: id });
    if (!remove && isDueDay(due) && due !== dueBefore) track('due_date_set', { itemId: id });
}

/* TEACHER GUIDES moved to /for-teachers/ (AA-261, OA2). The guide line on a lesson's page
   (showcase-teacher.js detailAfter) is still here: its clicks are the shared ones. */
wireGuides({ track, proUsed: () => recordProUse(['lastGuideAt']), fail: (msg) => toast(msg, true) });

/* ═════════════════════════════════════════════════════════════════════════════
   CSV. The roster export, the same for everyone: name, last active, then one column per
   assigned module (the union), built by results-file.js. Never an email (AA-177). The
   choice-level export is Pro.
   ═════════════════════════════════════════════════════════════════════════════ */
const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
function download(name, text) {
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
function exportRosterCsv() {
    if (!state.students.length) { toast('Nobody has joined yet, so there is nothing to export.', true); return; }
    download(`class-${state.code}-roster.csv`, rosterCsv({ students: state.students, cols: unionModules(), itemOf, moduleData: MODULE_DATA }));
    toast(`Exported ${plural(state.students.length, 'student')}.`);
}
function exportChoiceCsv() {
    const metas = Object.values(MODULE_DATA);
    const rows = choiceLevelRows(state.students, metas);
    if (!rows.length) { toast('No choices recorded yet, so there is nothing to export.', true); return; }
    const head = ['Student', 'Module', 'Kind', 'Step', 'Step or scenario', 'Choice', 'Label', 'Score (0-3)', 'Tries', 'First try best', 'When'];
    const body = rows.map((r) => [r.student, r.module, r.kind, r.step, r.stepTitle, r.choice, r.tag, r.score, r.tries, r.firstTry, r.at].map(q).join(','));
    download(`class-${state.code}-choices.csv`, [head.map(q).join(','), ...body].join('\n') + '\n');
    toast(`Exported ${plural(rows.length, 'choice')}.`);
}

// "Who needs it": open the By student grid, mark the skill's column and bring it into view.
function showSkillGrid(id) {
    const g = $('sk-grid');
    if (!g) return;
    g.open = true;
    g.querySelectorAll('[data-sk-col]').forEach((c) => c.classList.toggle('hl', c.dataset.skCol === id));
    const col = g.querySelector(`th[data-sk-col="${CSS.escape(id)}"]`);
    g.scrollIntoView({ block: 'start', behavior: window.AG_REDUCED_MOTION ? 'auto' : 'smooth' });
    if (col) col.scrollIntoView({ block: 'nearest', inline: 'center' });
    g.querySelector('summary').focus();
}

/* ── shared clicks (drill-down, open a student, go to a tab) ──────────────── */
MAIN().addEventListener('click', (e) => {
    const drill = e.target.closest('[data-drill]');
    if (drill) { state.drillId = drill.dataset.drill; setTab('reports'); return; }
    const skOpen = e.target.closest('[data-sk-open]');
    if (skOpen) { track('skills_open_report', { itemId: skOpen.dataset.skOpen }); state.drillId = skOpen.dataset.skOpen; setTab('reports', { focus: true }); return; }
    const skWho = e.target.closest('[data-sk-who]');
    if (skWho) { track('skills_who_needs_it'); showSkillGrid(skWho.dataset.skWho); return; }
    if (e.target.closest('[data-back]')) { state.drillId = null; renderReports(); return; }
    const rt = e.target.closest('[data-rtab]');
    if (rt) { setReportTab(rt.dataset.rtab, true); return; }
    const open = e.target.closest('[data-open]');
    if (open) { openPanel(open.dataset.open); return; }
    if (e.target.closest('[data-wall]')) { showWall(true); return; }
    const au = e.target.closest('[data-assign-uids]');
    if (au) { openAssignFor(au.dataset.assignUids.split(',').filter(Boolean)); return; }
    const gb = e.target.closest('[data-gradebook]');
    if (gb) { exportGradebook(gb.dataset.gradebook); return; }
    const al = e.target.closest('[data-assign-lesson]');
    if (al) { assignLessonTo(al.dataset.assignLesson, al.dataset.uids.split(',').filter(Boolean)); return; }
    const go = e.target.closest('[data-goto]');
    if (go) {
        if (go.dataset.filter) state.filter = go.dataset.filter;
        if (go.dataset.goto === 'assign') { state.scope = null; resetDraft(); }
        if (go.dataset.goto === 'students' && state.drillId) toast('Tick the students, then "Assign to these".');
        setTab(go.dataset.goto);
    }
});

// Reports tabs: Left/Right (and Home/End) move between tabs and select, as tabs do.
$('pane-reports').addEventListener('keydown', (e) => {
    const t = e.target.closest('[data-rtab]');
    if (!t) return;
    const i = REPORT_TABS.findIndex((x) => x.id === t.dataset.rtab);
    const to = { ArrowRight: (i + 1) % REPORT_TABS.length, ArrowLeft: (i + REPORT_TABS.length - 1) % REPORT_TABS.length, Home: 0, End: REPORT_TABS.length - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    setReportTab(REPORT_TABS[to].id, true);
});

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('wall').hidden) { showWall(false); return; }
    if (!$('pro-panel').hidden) { closeModal('pro-panel'); return; }
    if (!$('name-dlg').hidden) { closeModal('name-dlg'); return; }
    if (!$('del-dlg').hidden) { closeModal('del-dlg'); return; }
    if (!$('rm-dlg').hidden) { closeModal('rm-dlg'); return; }
    if (!$('stu-menu').hidden) { closeStuMenu(true); return; }
    if (state.panelUid) closePanel();
});

/* ── back from Stripe: ?pro=welcome ─────────────────────────────────────────
   The Payment Link's after-payment redirect lands here. The Stripe webhook (functions/)
   writes teacher_plans/{uid} within seconds, so re-read the plan every few seconds for up
   to a minute, then repaint. The page still grants nothing itself: only the plan doc does. */
const PRO_WELCOME_WAIT_MS = 60 * 1000;
const PRO_WELCOME_EVERY_MS = 4 * 1000;
function proNotice(html, tone) {
    let el = $('pro-welcome');
    if (!el) {
        el = document.createElement('div');
        el.id = 'pro-welcome';
        el.className = 'cbanner';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        const host = $('class-banner');
        host.parentNode.insertBefore(el, host);
    }
    el.innerHTML = html;
    el.dataset.tone = tone || '';
}
// Links from the For teachers pages (AA-261): /?pro=guides opens the Pro panel, and /?assign=<lesson>
// opens that lesson's page with its Assign sheet, as pressing Assign there does.
function openAsked() {
    const params = new URLSearchParams(window.location.search);
    const pro = params.get('pro') === 'guides', lesson = params.get('assign') || '';
    if (!pro && !lesson) return;
    params.delete('assign'); if (pro) params.delete('pro');
    const qs = params.toString();
    history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
    if (!state.user) return;
    if (pro) openPro('guides');
    else if (itemOf(lesson)) api.openAssign(lesson);
}
async function welcomePro() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('pro') !== 'welcome' || !state.user || !$('class-banner')) return;
    // Drop the parameter so a reload doesn't start the wait again.
    params.delete('pro');
    const qs = params.toString();
    history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
    const started = Date.now();
    proNotice('<span><strong>Payment received — turning on Pro…</strong></span>');
    let plan = state.plan;
    while (!plan.pro && Date.now() - started < PRO_WELCOME_WAIT_MS) {
        await new Promise((r) => setTimeout(r, PRO_WELCOME_EVERY_MS));
        plan = await readPlan(state.user.uid);
    }
    if (plan.pro) {
        if (!state.plan.pro) await load();
        const until = new Date(plan.until).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
        proNotice(`<span><strong>Pro is on.</strong> Thank you! Your plan runs through ${esc(until)}.</span>`, 'ok');
    } else {
        proNotice(`<span><strong>Taking longer than usual.</strong> It'll be on shortly; email <a href="mailto:${esc(PRO_CONTACT_EMAIL)}">${esc(PRO_CONTACT_EMAIL)}</a> if not.</span>`, 'wait');
    }
}

// The class doc's field for each kind of assigned work (the same fields Assign several saves).
const CLASS_FIELD = { modules: 'assignedModules', games: 'assignedGames', sims: 'assignedSims' };

/* ═════════════════════════════════════════════════════════════════════════════
   THE SHOWCASE'S WAY IN (AA-58). window.agTeacher: what the Showcase's teacher face
   (/dashboard/showcase-teacher.js) reads and calls. Everything here is this module's own
   state and code; the Showcase draws, this module writes. Published once at start and
   kept live (getters); api.renderCatalog() is the "something changed" signal.
   ═════════════════════════════════════════════════════════════════════════════ */
const hasItem = (s, id) => allAssignedIds(s.mine).includes(id);
function reteachFor(id) {
    const it = itemOf(id);
    const who = state.students.filter((s) => hasItem(s, id));
    if (!it || !who.length) return null;
    try {
        if (it.kind === 'story') {
            const cfg = storyCfg(it);
            if (!cfg) return null;
            if (it.course) { const c = courseReport(it, cfg, who); return c.worth ? { id, name: it.name, text: `${c.worth.q} ${c.worth.text}` } : null; }
            const d = storyReport(it, cfg, who);
            return d.worth ? { id, name: it.name, text: d.worth.text, lang: 'es' } : null;
        }
        if (it.kind === 'video') return null;   // a video's report has its own Talk prompts per stop
        let d = null;
        let extra;
        if (it.type === 'sim') d = drillSim(it, who);
        else if (it.type === 'game') { d = drillGame(it.id, who); const l = lessonForGame(it); extra = { name: it.name, lessonName: l && l.name }; }
        else if (MODULE_DATA[id]) d = it.type === 'challenge' ? drillChallenge(MODULE_DATA[id], who) : drillLesson(MODULE_DATA[id], who);
        const text = d && worthFiveMinutes(d, extra);
        return text ? { id, name: it.name, text } : null;
    } catch (e) { return null; }
}
function assignedIds() {
    const items = classItems();
    return [...items, ...unionAll().filter((id) => !items.includes(id))];
}
function presentUrl(id) {
    const it = itemOf(id);
    if (!it || !it.url) return '';
    if (it.kind === 'video') return `${it.url}?clase=1`;
    if (it.course) return '';   // a course has no Present mode; its Teach it live is its own button (AA-268)
    if (it.kind === 'story') return state.code ? `${it.url}?mode=presentar&class=${encodeURIComponent(state.code)}${CHECKS_PREVIEW() ? '&checks=preview' : ''}` : '';
    if (it.type === 'sim') {
        const sim = (state.catalog && (state.catalog.simPacks || []).flatMap((p) => p.items).find((x) => x.id === id)) || {};
        return sim.present || it.present ? `${it.url}#present` : '';
    }
    // A practice game with `present: true` (AA-66): Present mode on (#present, AA-60 VS2).
    if (it.type === 'game') { const m = state.registryById.get(id); return m && m.present ? `${it.url}#present` : ''; }
    return '';
}
function guideFor(id) {
    const it = itemOf(id);
    const gid = GUIDE_FOR_ITEM[id] || (it && (it.type === 'lab' || it.type === 'challenge') ? it.pack : id);
    const g = GUIDES.find((x) => x.id === gid && hasGuide(x));
    return g || null;
}
function publishApi() {
    const T = {
        get ready() { return !!state.loaded && !!state.code; },
        get code() { return state.code || ''; },
        get className() { return state.code ? className(state.classroom) : ''; },
        get teacherName() { return (state.classroom && state.classroom.teacherName) || ''; },
        get classes() {
            return state.classes.map((c) => ({ code: c.code, name: className(c), readOnly: !state.plan.pro && !!state.marker && state.marker.firstClassCode !== c.code }));
        },
        get pro() { return !!state.plan.pro; },
        get readOnly() { return !!state.readOnly; },
        get hiddenCount() { return state.hiddenCount || 0; },
        // Her classes that are live now (AA-217), for Home's card. [] while the switch is off.
        get live() { return liveV ? liveV.live : []; },
        // Students as the Showcase shows them: a name and initials, never a face.
        get students() { return state.students.map((s) => ({ uid: s.uid, name: s.name, initials: initialsOf(s.name) })); },
        checkIns() {
            return checkInRows().map((r) => ({
                uid: r.uid, name: r.name, initials: initialsOf(r.name), reason: checkInReason(r), never: !!(r.fact && r.fact.kind === 'never-started'),
                labels: ['quiet', 'struggling'].filter((k) => r[k]).map((k) => FLAG_WORDS[k].label),
            }));
        },
        // Quiet / Struggling counts for the class (the roster's and the Friday email's).
        flagCounts() { return flagCounts(state.students); },
        activeThisWeek() { return activeThisWeekOf(state.students); },
        // When this class's first result came in (the earliest session of anyone on the roster),
        // 0 if none yet. The Next step card (AA-132) leaves teachers from before it alone.
        firstResultAt() {
            let first = 0;
            for (const s of state.students) {
                for (const x of ((s.raw && s.raw.sessions) || [])) { const at = toMillis(x && x.startedAt); if (at && (!first || at < first)) first = at; }
            }
            return first;
        },
        assignedIds,
        whoFor,
        // Class focus skills (AA-134): what the sheet reads, and its writes.
        get focus() { return (state.classroom && state.classroom.focus) || null; },
        get teaching() { return (state.code && state.me && state.me.teaching && state.me.teaching[state.code]) || null; },
        get asks() { return classAsks(); },
        askAllowed: (kind) => CK.askAllowed(kind, classAsks()),
        noteAsk,
        saveFocus,
        focusLater,
        // The focus sheet's telemetry, on Mission Control's own track() and view channel.
        track: (name, params) => track(name, params),
        view: (name) => teacherView(name),
        overlayClosed,
        progress(id) {
            const who = state.students.filter((s) => hasItem(s, id));
            const it = itemOf(id);
            return { n: who.length, done: who.filter((s) => statusFor(s, id).done).length, started: who.filter((s) => statusFor(s, id).started).length, verb: it && it.type === 'game' ? 'played' : 'finished' };
        },
        // AA-186 (IC1): when the latest of the students who finished this lesson finished it (ms, 0 if none).
        finishedAt(id) {
            const it = itemOf(id);
            return Math.max(0, ...state.students.filter((s) => hasItem(s, id) && statusFor(s, id).done).map((s) => finishedAt(s, it)));
        },
        // AA-159 (ST1): one assigned lesson's skill results for the Showcase pop-up. The same join as
        // the Skills card (derive.js skillItemsFor + skillSplits + reteachFirst), over only the
        // students who finished this lesson. null when the lesson has no counted items.
        classSkills(id) {
            const row = state.registryById.get(id);
            const items = row ? skillItemsFor([row], [id], MODULE_DATA)[id] : null;
            if (!items || !state.skillCatalog) return null;
            const who = state.students.filter((s) => hasItem(s, id));
            const fin = who.filter((s) => statusFor(s, id).done);
            const res = skillSplits(MODULE_DATA, { [id]: items }, fin);
            const re = reteachFirst(res, state.skillCatalog);
            return { n: who.length, finished: fin.length, reteach: re ? re.skill.id : null,
                skills: res.skills.map((k) => ({ id: k.id, right: k.right, checks: k.checks, share: k.share, enough: k.enough })) };
        },
        notStarted(id) { return state.students.filter((s) => { const st = statusFor(s, id); return !st.started && !st.unknown; }).map((s) => s.uid); },
        reteach(id) {
            if (id) return reteachFor(id);
            for (const x of assignedIds()) { const r = reteachFor(x); if (r) return r; }
            return null;
        },
        presentUrl,
        guideFor,
        dueLabel,
        assign: (id, opts) => setItemAssignment(id, opts),
        openReport(id) { state.drillId = id || null; setTab('reports', { focus: true }); },
        setTab: (tab) => setTab(tab, { focus: true }),
        openPanel,
        switchClass,
        newClass() { return state.plan.pro ? openNameDialog('new') : openPro('class'); },
        rename: () => openNameDialog('rename'),
        remove: () => openDeleteDialog(),
        openPro,
        showWall,
        print: () => { track('poster_printed'); window.print(); },
        async copyCode() {
            try { await navigator.clipboard.writeText(state.code); toast(`Class code ${state.code} copied.`); track('code_copied'); }
            catch (e) { toast(`Couldn't copy automatically. Your code is ${state.code}.`, true); }
        },
        billingUrl,
        toast,
        // AA-136 (GC1): the Showcase's Share to Google Classroom reports its one action here
        // (track.js T_ACTION_META: share_gc { itemId, outcome, method, classCode }). AA-150: method
        // is how the link left us ('window': Google's share window opened; 'copy': Copy link for
        // Classroom), and classCode the class in the shared link.
        trackShare: (itemId, outcome, classCode) => track('share_gc', { itemId, outcome, method: outcome === 'opened' ? 'window' : 'copy', ...(classCode ? { classCode } : {}) }),
        // AA-139 (NX1): the What's next card on Home. Its rule 2 reads the class's skills, weakest
        // first, only those with enough students (the Skills card's numbers, skillSplits), and
        // the skill catalog's names; it reports each show / assign / other / later here
        // (track.js T_ACTION_META: nx_card { event, rule, itemId }).
        get skillCatalog() { return state.skillCatalog || null; },
        weakSkills() {
            const items = skillItems();
            if (!state.skillCatalog || !Object.keys(items).length) return [];
            return skillSplits(MODULE_DATA, items, state.students).skills
                .filter((k) => k.enough && k.share != null && state.skillCatalog[k.id])
                .map((k) => ({ id: k.id, share: k.share }));
        },
        trackNx: (event, rule, itemId) => track('nx_card', { event, rule, itemId }),
        // AA-185 (RK1): Start a new semester (/dashboard/restart.js, and its card in nextstep.js).
        get createdAt() { return toMillis(state.classroom && state.classroom.createdAt); },
        get restart() { return (state.me && state.me.restartKit) || null; },
        saveRestart,
        saveResults,
        freshClass,
        // What the delete would remove, counted by the server (a dry run), as the Delete dialog says it.
        async deletePreview() { const { data } = await deleteClassFn({ code: state.code }); return { html: delPreviewHtml(data), other: !!data.nextFreeClass }; },
    };
    window.agTeacher = T;
    try { window.dispatchEvent(new CustomEvent('ag:teacher')); } catch (e) { /* old browser */ }
}

/* ── start: called by the dashboard (/) once it has confirmed a teacher with a class ──
   `dashboard` is the Showcase's small API (agShowcase.teacherHooks()): addViews(names,
   onShow), showView(name, opts) and renderCatalog(). */
export async function start(dashboard) {
    api = dashboard;
    publishApi();
    api.addViews(Object.keys(DEFAULT_TAB), renderView);
    showOnly('screen-loading');
    try {
        await load();
    } catch (err) {
        console.warn('[Mission Control] load failed', err);
        showGate(
            'Could not load your class.',
            `Something went wrong reading it: ${err && err.message ? err.message : 'unknown error'}`,
            'Reload', window.location.pathname + window.location.hash,
        );
        return;
    }
    welcomePro().catch((e) => console.warn('[Mission Control] Pro welcome', e));
    openAsked();
    openLinkedCode().catch((e) => console.warn('[Mission Control] the code link', e));
}
