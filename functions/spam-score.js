// SPAM SCORE (AA-126 SG1, 2026-12-19). Scores a message one of the public site forms wrote
// (/js/contact-form.js; until AA-193 also the Español hub's box) and says whether it looks like spam.
//
// Why: on 2026-12-19 a bot filled the Español hub form with random strings and a dotted Gmail
// address; it reached the Inbox and read as a real person. The browser guards
// (public/js/form-guard.js) stop a casual script; this catches what gets past them.
//
// Five signals. ANY TWO make a message spam; one alone never does, so an odd but real message
// (a single long URL someone pasted, a teacher who sends the same question four times) is not
// flagged on that alone. A flagged message is KEPT, never deleted: the caller marks it
// spam: true and isTest: true (out of every count, hidden by default) and Insider's Inbox has a
// "Not spam" button that clears both. So a wrong score loses nothing.
//
// Only the words the visitor typed are scored: the forms add their own labels ("What's hard
// to teach:", "Level I teach:", "What I teach:", …), which typedParts() strips first.
'use strict';

const SPAM_AT = 2;                 // signals needed
const LONG_NO_SPACE = 20;          // signal 1: a typed field over this many characters, no spaces
const MIN_LETTERS = 8;             // signal 2 needs at least this many letters to judge
const LOW_VOWEL_RATIO = 0.2;       // signal 2: under this share of vowels
const CONSONANT_RUN = 6;           // signal 2: this many consonants in a row ("strengths" has 5)
const GMAIL_DOTS = 3;              // signal 3: dots in a Gmail local part
const REPEAT_MAX = 3;              // signal 4: more than this many sends in REPEAT_WINDOW_MS
const REPEAT_WINDOW_MS = 24 * 60 * 60 * 1000;

// The fixed labels the forms put in front of what was typed, and the filler for a skipped
// field. Matched at the start of a line.
const LABELS = [
    /^What's hard to teach:\s*/i,
    /^Level I teach:\s*/i,
    /^A place I'd love a story set in:\s*/i,
    /^What I teach:\s*/i,
];
const FORM_LINES = [/^I'd pilot this with my class: yes$/i, /^\(not given\)$/i];
// The Español hub's level is a <select>, not typed: its line is dropped.
const SELECT_LINES = [/^Level I teach:/i];

const URL_RE = /\b(?:https?:\/\/|www\.)\S+/gi;
const VOWELS = /[aeiouyáéíóúüàèìòùâêîôûäëïöÿ]/i;
const LETTER = /\p{L}/u;

// The pieces the visitor typed: one per non-empty line, labels removed.
function typedParts(text) {
    return String(text || '').split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !SELECT_LINES.some((re) => re.test(line)))
        .map((line) => LABELS.reduce((s, re) => s.replace(re, ''), line).trim())
        .filter((line) => line && !FORM_LINES.some((re) => re.test(line)));
}

// Signal 1. Real sentences have spaces; a field of 20+ characters with none is a random string
// or a keyboard mash. URLs and email addresses are not counted (signal 5 covers links).
function longNoSpace(parts) {
    return parts.some((p) => {
        const s = p.replace(URL_RE, '').trim();
        return s.length > LONG_NO_SPACE && !/\s/.test(s) && !s.includes('@');
    });
}

// Signal 2. Random letters look random: too few vowels overall, a long run of consonants, or
// capitals scattered inside a word ("hWbqPZk"). English and Spanish both run about 40% vowels.
function randomLetters(parts) {
    const words = parts.join(' ').replace(URL_RE, ' ').split(/\s+/).filter((w) => w && !w.includes('@'));
    const letters = words.join('').split('').filter((c) => LETTER.test(c));
    if (letters.length < MIN_LETTERS) return false;
    const vowels = letters.filter((c) => VOWELS.test(c)).length;
    if (vowels / letters.length < LOW_VOWEL_RATIO) return true;
    const runRe = new RegExp(`[b-df-hj-np-tv-xz]{${CONSONANT_RUN},}`, 'i');
    // Mixed case: a capital right after a small letter happens once in a real word ("iPad",
    // "YouTube", "McDonald") but twice or more in a random string.
    return words.some((w) => runRe.test(w) || (w.match(/\p{Ll}\p{Lu}/gu) || []).length >= 2);
}

// Signal 3. Gmail ignores dots, so a bot sprays one inbox as "j.o.h.n.s.m.i.t.h@gmail.com" to
// look new each time. People rarely put more than one dot in theirs.
function dottedGmail(replyTo) {
    const m = /^([^@\s]+)@(gmail|googlemail)\.com$/i.exec(String(replyTo || '').trim());
    return !!m && (m[1].match(/\./g) || []).length >= GMAIL_DOTS;
}

// Signal 5. A message that is nothing but links (and punctuation): advertising, not a question.
function linkOnly(parts) {
    const all = parts.join(' ');
    if (!URL_RE.test(all)) return false;
    URL_RE.lastIndex = 0;
    return !LETTER.test(all.replace(URL_RE, ''));
}

// data: the message document. recent: { sameText, sameAddress } = how many messages with the
// same text / reply address were written in the last 24 h, this one included (countRecent).
function scoreMessage(data, recent = {}) {
    const parts = typedParts(data && data.message);
    const signals = [];
    if (longNoSpace(parts)) signals.push('long-no-spaces');
    if (randomLetters(parts)) signals.push('random-letters');
    if (dottedGmail(data && data.replyTo)) signals.push('dotted-gmail');
    // Signal 4. The same words, or the same reply address, more than 3 times in a day.
    if ((recent.sameText || 0) > REPEAT_MAX || (recent.sameAddress || 0) > REPEAT_MAX) signals.push('repeated');
    if (linkOnly(parts)) signals.push('link-only');
    return { spam: signals.length >= SPAM_AT, signals };
}

const msOf = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : typeof t === 'number' ? t : null);

// Counts the messages with the same text, and with the same reply address, written in the last
// 24 h (this one included: its own timestamp may still be pending, so it is counted by id).
// Equality queries only (single-field indexes, no composite index), a few docs each.
async function countRecent(db, appId, msgId, data, now = Date.now) {
    const col = db.collection('artifacts').doc(appId).collection('messages');
    const since = now() - REPEAT_WINDOW_MS;
    async function count(field, value) {
        if (typeof value !== 'string' || !value || value.length > 1400) return 0;   // index holds ~1500 bytes
        const snap = await col.where(field, '==', value).limit(20).get();
        return snap.docs.filter((d) => {
            if (d.id === msgId) return true;
            const ms = msOf(d.get('timestamp'));
            return ms == null || ms >= since;
        }).length || 1;   // at least this one (a fresh write may not be readable yet)
    }
    const [sameText, sameAddress] = await Promise.all([count('message', data && data.message), count('replyTo', data && data.replyTo)]);
    return { sameText, sameAddress };
}

module.exports = { scoreMessage, countRecent, typedParts, SPAM_AT, REPEAT_MAX };
