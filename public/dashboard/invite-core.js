// INVITE A COLLEAGUE'S RULES (AA-186, IC1, approved by William 2026-12-23). No DOM:
// /dashboard/invite.js draws the sheet, /dashboard/nextstep.js the one-time ask, and
// tests/invite.test.mjs runs this.
//
// A teacher passes a lesson to another teacher herself, by email or message. We never ask for,
// store or send the colleague's address, and nothing in the message or the link says who sent it
// or anything about her class.
import { NX_FINISHED } from './nextstep-core.js';

export const ORIGIN = 'https://allgoodacademy.com';
export const ASK = 'Know another teacher who\u2019d like this?';
export const COPIED = 'Copied. Paste it into an email or a message.';
export const NOT_COPIED = 'That didn\u2019t copy. Select the message and copy it yourself.';

const pathOf = (row) => String(row.url || '').replace(/[?#].*$/, '');
// The link that is copied. The campaign is the lesson, and that is all it carries: Insider's
// "Where they come from" reads it as Teacher invite (functions/rollups.js sourceKey).
export const linkFor = (row) => `${ORIGIN}${pathOf(row)}?utm_source=teacher&utm_medium=invite&utm_campaign=${encodeURIComponent(row.id)}`;
// The same link as she sees it: no https:// and no tags.
export const shortLink = (row) => `${ORIGIN.replace(/^https:\/\//, '')}${pathOf(row)}`;
export const message = (row) => `I've been using Allgood Academy with my students and thought of you. It's free, and students don't need an account. Here's one to try: ${row.name} ${shortLink(row)}`;
// What leaves the page: her text as she left it, with the short link made whole again so it works
// wherever it is pasted. If she took the link out, nothing is put back.
export function fullText(text, row) {
    const short = shortLink(row).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return String(text).replace(new RegExp(`(?:https?://)?${short}(?:\\?[^\\s]*)?`, 'g'), () => linkFor(row));
}

// Which lesson: the assigned one her class finished most recently (NX_FINISHED of the students it
// reaches, as the What's next card counts it), or this device's landing lead if there is none.
// items: [{ id, n, done, at (ms) }], in assigned order.
export function pickLesson({ items = [], registry = [], lead = '' }) {
    const row = (id) => registry.find((m) => m.id === id && m.url && m.name) || null;
    const done = items.filter((x) => x.n > 0 && x.done >= NX_FINISHED * x.n && row(x.id));
    const last = done.reduce((a, b) => (!a || (b.at || 0) > (a.at || 0) ? b : a), null);
    return last ? row(last.id) : row(lead);
}

// The one-time ask on the What's next card. `asked` is aa_ns_v1.inviteAsked, stamped the first
// time it shows on Home: it stays for that visit until she answers it, and never comes back.
export const askNow = ({ asked, shownThisVisit = false, answered = false }) => !answered && (shownThisVisit || !asked);
