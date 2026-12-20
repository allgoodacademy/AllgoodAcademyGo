/* TEACHER CHECK-IN (TF1, AA-123, 2026-12-19; THE SURVEY STANDARD, MH1, AA-138, 2026-12-19).
   Once per class per module, Mission Control's class Overview asks the teacher how it went: ONE
   one-tap row, chosen by rule, and one optional box. The answers go to Allgood Academy (Insider's
   Inbox and the module's Teacher pulse), never to a student.

   Pure: no Firestore, no DOM. teacher.js draws the card and writes; Insider reads the same words
   from here (public/insider/pulse.js imports QUESTIONS), so a label cannot drift between them.

   When a module is ready to ask about (AA-123, unchanged):
     - at least half of the students the module was assigned to have finished it, or its due
       date has passed, whichever comes first; never at the moment of assigning;
     - not once it was sent ('sent'), and not after a second "Not now" ('never');
     - after the first "Not now" ('later') it stays away for this visit and can come back.
   The per-module state lives on the class document, classrooms/{code}.checkins[moduleId].

   THE SURVEY STANDARD (MH1, the Happy Path Map v1.0, approved by William 2026-12-19). Every
   question must drive a decision, so the card asks one row at a time:
     Level   her FIRST check-in ever                 does her sense match our mastery data?
     Again?  her second and later check-ins          which teachers we might lose; which modules keep them
     Time    only once the module has 5+ teacher     whether to shorten or split a module
             answers for Again?, on her 3rd, 6th, 9th… check-in
   and at most ONE check-in per teacher per 7 days, across all her classes; after two "Not now"
   in a row, none until she assigns a new module. That teacher-wide record is kept on each class
   document as classrooms/{code}.checkinLog[moduleId] = { row, shownAt, out?, at? } (ms), plus
   classrooms/{code}.assignedNewAt (ms, the last time a new item was assigned there); pace()
   reads it across all her classes. The module's Again? count comes from the rollup
   (class_summary/{code}.checkinAgain, counts only). */

export const COMMENT_MAX = 500;

// The three rows. `key` is the field on the teacher_checkins document; each option's `v` is the
// stored value (firestore.rules #7c accepts exactly these) and `label` the words on the button.
// `ask` is the row's question on the card (its visible group label).
export const QUESTIONS = [
    { key: 'time', label: 'Time', ask: 'How was the length?', options: [{ v: 'long', label: 'Too long' }, { v: 'right', label: 'About right' }, { v: 'short', label: 'Too short' }] },
    { key: 'level', label: 'Level', ask: 'How was the level for your class?', options: [{ v: 'hard', label: 'Too hard' }, { v: 'right', label: 'About right' }, { v: 'easy', label: 'Too easy' }] },
    { key: 'again', label: 'Again?', ask: 'Would you assign another one?', options: [{ v: 'yes', label: "I'd assign it again" }, { v: 'maybe', label: 'Maybe' }, { v: 'no', label: 'No' }] },
];
export const labelOf = (key, v) => {
    const q = QUESTIONS.find((x) => x.key === key);
    const o = q && q.options.find((x) => x.v === v);
    return o ? o.label : '';
};

export const PLACEHOLDER = "Anything else? Please don't include student names.";
export const THANKS = 'Thanks, this goes straight to the person who builds these.';
export const header = (moduleName, className) => `How did ${moduleName} go with ${className}?`;

// The document id: one per class per module, so the rules can refuse a second one.
export const checkinId = (code, moduleId) => `${code}_${moduleId}`;

// Local midnight of today; a due day has passed once today is after it.
function startOfDay(now) { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
function dueDayMs(ymd) {
    if (typeof ymd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d).getTime();
}
export const duePassed = (due, now = Date.now()) => { const d = dueDayMs(due); return d != null && d < startOfDay(now); };

/* Is this one module ready to ask about? { assigned, done, due } for one class. */
export function ready({ assigned = 0, done = 0, due = '' } = {}, now = Date.now()) {
    if (!assigned) return false;
    if (done > 0 && done * 2 >= assigned) return 'half';
    if (duePassed(due, now)) return 'due';
    return false;
}

/* The one module to ask about now, or null.
     items:   [{ id, assigned, done, due }] in the order the Overview lists them
     states:  classrooms/{code}.checkins ({ [moduleId]: 'later' | 'never' | 'sent' })
     snoozed: module ids dismissed during this visit */
export function pick(items, states = {}, snoozed = new Set(), now = Date.now()) {
    for (const it of items || []) {
        const st = (states && states[it.id]) || '';
        if (st === 'sent' || st === 'never' || snoozed.has(it.id)) continue;
        const why = ready(it, now);
        if (why) return { ...it, why };
    }
    return null;
}

/* ONE ASK A WEEK (AA-134, FS1; the Happy Path Map's survey standard). A teacher is asked at most
   one thing a week: this check-in card OR the Comms "What is <class> working on?" ask
   (/dashboard/focus-core.js commsAsk), never both. When each was last shown lives beside this
   file's other state, on the class document: classrooms/{code}.asks = { checkinAt, focusAt }
   (ms), plus the focus ask's "Not now" count (focusLater, focusStopIds).
   Whichever was shown first in the last 7 days holds the week; the same one may show again.
   This is a small stand-in for AA-138's (MH1) shared weekly cap, which should fold it in. */
export const WEEK_MS = 7 * 864e5;
export const ASK_KINDS = ['checkin', 'focus'];
export function askAllowed(kind, asks = {}, now = Date.now()) {
    const own = Number((asks || {})[`${kind}At`]) || 0;
    return ASK_KINDS.filter((k) => k !== kind).every((k) => {
        const at = Number((asks || {})[`${k}At`]) || 0;
        return !at || now - at >= WEEK_MS || (own > 0 && now - own < WEEK_MS && own <= at);
    });
}
// The write that records "shown now", or null when this week is already recorded.
export function askShownPatch(kind, asks = {}, now = Date.now()) {
    const own = Number((asks || {})[`${kind}At`]) || 0;
    return own && now - own < WEEK_MS ? null : { [`${kind}At`]: now };
}

// "Not now": the first time 'later' (back next visit), the second 'never'.
export const dismissState = (current) => (current === 'later' ? 'never' : 'later');

/* The answers, checked as the rules check them: exactly the one row shown. Returns
   { ok, missing, data }. `row` is 'level' | 'again' | 'time'. */
export function answers(row, picked = {}, comment = '') {
    const q = QUESTIONS.find((x) => x.key === row);
    if (!q) return { ok: false, missing: [], data: {} };
    const ok = q.options.some((o) => o.v === picked[q.key]);
    const text = String(comment || '').trim().slice(0, COMMENT_MAX);
    const data = ok ? { [q.key]: picked[q.key] } : {};
    if (text) data.comment = text;
    return { ok, missing: ok ? [] : [q.label], data };
}

/* The Inbox message's text: the answered row, then the comment. */
export function messageText(moduleName, className, data) {
    const lines = [`Check-in: ${moduleName} with ${className}`, ...QUESTIONS.filter((q) => data[q.key] !== undefined).map((q) => `${q.label}${q.label.endsWith('?') ? '' : ':'} ${labelOf(q.key, data[q.key])}`)];
    if (data.comment) lines.push('', data.comment);
    return lines.join('\n');
}

/* ── THE SURVEY STANDARD (MH1) ───────────────────────────────────────────────────────── */
export const DAY = 86400000;   // WEEK_MS is defined above (AA-134), the same seven days
export const TIME_MIN_AGAIN = 5;   // the module's Again? answers before Time is ever asked
export const TIME_EVERY = 3;       // then on her 3rd, 6th, 9th… check-in
export const ROWS = ['level', 'again', 'time'];
export const DISMISSED = ['later', 'never'];

/* Which row her nth check-in asks (n counts from 1: answered check-ins so far + 1).
   againCount: how many teachers answered Again? for this module (class_summary.checkinAgain). */
export function rowFor(n, againCount = 0) {
    if (!(n > 1)) return 'level';
    if (againCount >= TIME_MIN_AGAIN && n % TIME_EVERY === 0) return 'time';
    return 'again';
}

/* Her record across every class she owns. classes: [{ code, checkins, checkinLog, assignedNewAt }].
   Returns { answered, log: [{ code, moduleId, row, shownAt, out, at, laterAt }] (oldest shown first),
   lastShownAt, open (the card shown in the last 7 days and not answered or dismissed, or null),
   paused (her last two check-ins were dismissed and she has assigned nothing new since) }. */
export function pace(classes = [], now = Date.now()) {
    let answered = 0, newAt = 0;
    const log = [];
    for (const c of classes || []) {
        if (!c) continue;
        Object.values(c.checkins || {}).forEach((st) => { if (st === 'sent') answered++; });
        newAt = Math.max(newAt, Number(c.assignedNewAt) || 0);
        Object.entries(c.checkinLog || {}).forEach(([moduleId, e]) => {
            if (!e || !(Number(e.shownAt) > 0)) return;
            log.push({ code: c.code, moduleId, row: ROWS.includes(e.row) ? e.row : 'again', shownAt: Number(e.shownAt), out: e.out || null, at: Number(e.at) || null, laterAt: Number(e.laterAt) || null });
        });
    }
    log.sort((a, b) => a.shownAt - b.shownAt);
    const lastShownAt = log.length ? log[log.length - 1].shownAt : 0;
    const open = [...log].reverse().find((e) => !e.out && now - e.shownAt < WEEK_MS) || null;
    // A card shown again after "Not now" keeps when that was (laterAt): it counts as its own ending.
    const ended = [...log.filter((e) => e.laterAt).map((e) => ({ out: 'later', at: e.laterAt })), ...log.filter((e) => e.out)].sort((a, b) => a.at - b.at);
    const lastTwo = ended.slice(-2);
    const paused = lastTwo.length === 2 && lastTwo.every((e) => DISMISSED.includes(e.out)) && !(newAt > (lastTwo[1].at || 0));
    return { answered, log, lastShownAt, open, paused };
}

/* The card for this class now, or null: { ...item, why, row, fresh }. `fresh` means it is shown
   for the first time (teacher.js records checkin_shown and stamps checkinLog).
     items, states, snoozed: as pick(); code: this class; p: pace(); againOf(moduleId) -> count */
export function cardFor(items, states, snoozed, code, p, againOf = () => 0, now = Date.now()) {
    if (p.open) {
        // The one card of this week: shown again (in its own class) until she answers or dismisses it.
        if (p.open.code !== code || snoozed.has(p.open.moduleId)) return null;
        const st = (states && states[p.open.moduleId]) || '';
        if (st === 'sent' || st === 'never') return null;
        const it = (items || []).find((x) => x.id === p.open.moduleId);
        const why = it && ready(it, now);
        return why ? { ...it, why, row: p.open.row, fresh: false } : null;
    }
    if (p.paused) return null;
    if (p.lastShownAt && now - p.lastShownAt < WEEK_MS) return null;
    const it = pick(items, states, snoozed, now);
    return it ? { ...it, row: rowFor(p.answered + 1, againOf(it.id)), fresh: true } : null;
}
