/* TEACHER CHECK-IN (TF1, AA-123, 2026-12-19). Once per class per module, Mission Control's class
   Overview asks the teacher how it went: three one-tap rows and one optional box. The answers go
   to Allgood Academy (Insider's Inbox and the module's Teacher pulse), never to a student.

   Pure: no Firestore, no DOM. teacher.js draws the card and writes; Insider reads the same words
   from here (public/insider/pulse.js imports QUESTIONS), so a label cannot drift between them.

   When it asks (the board's design, docs/mission-control.md):
     - at least half of the students the module was assigned to have finished it, or its due
       date has passed, whichever comes first; never at the moment of assigning (nobody finished
       and no due date passed yet);
     - not once it was sent ('sent'), and not after a second "Not now" ('never');
     - after the first "Not now" ('later') it stays away for this visit and comes back next time.
   The state lives on the class document, classrooms/{code}.checkins[moduleId]. */

export const COMMENT_MAX = 500;

// The three rows. `key` is the field on the teacher_checkins document; each option's `v` is the
// stored value (firestore.rules #7c accepts exactly these) and `label` the words on the button.
export const QUESTIONS = [
    { key: 'time', label: 'Time', options: [{ v: 'long', label: 'Too long' }, { v: 'right', label: 'About right' }, { v: 'short', label: 'Too short' }] },
    { key: 'level', label: 'Level', options: [{ v: 'hard', label: 'Too hard' }, { v: 'right', label: 'About right' }, { v: 'easy', label: 'Too easy' }] },
    { key: 'again', label: 'Again?', options: [{ v: 'yes', label: "I'd assign it again" }, { v: 'maybe', label: 'Maybe' }, { v: 'no', label: 'No' }] },
];
export const labelOf = (key, v) => {
    const q = QUESTIONS.find((x) => x.key === key);
    const o = q && q.options.find((x) => x.v === v);
    return o ? o.label : '';
};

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

/* The answers, checked as the rules check them. Returns { ok, missing, data }. */
export function answers(picked = {}, comment = '') {
    const missing = QUESTIONS.filter((q) => !q.options.some((o) => o.v === picked[q.key])).map((q) => q.label);
    const text = String(comment || '').trim().slice(0, COMMENT_MAX);
    const data = Object.fromEntries(QUESTIONS.map((q) => [q.key, picked[q.key]]));
    if (text) data.comment = text;
    return { ok: !missing.length, missing, data };
}

/* The Inbox message's text: one line per answer, then the comment. */
export function messageText(moduleName, className, data) {
    const lines = [`Check-in: ${moduleName} with ${className}`, ...QUESTIONS.map((q) => `${q.label}${q.label.endsWith('?') ? '' : ':'} ${labelOf(q.key, data[q.key])}`)];
    if (data.comment) lines.push('', data.comment);
    return lines.join('\n');
}
