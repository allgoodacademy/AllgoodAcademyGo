// Emails each message a visitor sends from an adult-facing page to learning@.
//
// Two kinds of form write to artifacts/{appId}/messages (via AuthCore.sendMessage), so every
// message is already in Insider's Inbox; this turns the same document into an email, so a
// visitor never has to open their own mail app (founder, 2026-11-27):
//   - the Español hub's "¿A dónde vamos después?" box (source "Español hub")
//   - the shared "send William a message" form, /js/contact-form.js (AA-32, 2026-11-29),
//     on Home, About, For teachers (sources "Home", "About", "Contact", "For teachers")
// The file and the function keep their Español names: renaming a deployed function deletes
// and recreates it, which re-runs the IAM grants (see functions/index.js).
//
// Anyone can create a message (anonymous session), so this is written to be safe to abuse:
//   - only the sources in SUBJECTS are emailed; every other portal's messages (the student
//     modules' Comms, the dashboard) are ignored and stay in Insider only
//   - every header value is single-line; the visitor's address is only a Reply-To, and only
//     when it looks like one address
//   - the body is plain text, capped in length
//   - at most DAILY_CAP emails per UTC day across all sources (a counter doc); past that
//     the message is still in Insider, just not emailed
//   - the message doc gets emailedAt / emailSkipped, so a retried event never sends twice
//   - SPAM (AA-126, 2026-12-19): before anything is emailed, the message is scored
//     (spam-score.js). Likely spam gets spam: true, isTest: true (out of the Inbox count and
//     every figure, hidden by default), spamSignals and emailSkipped: 'spam', and is NOT
//     emailed. It is kept, never deleted: Insider's Inbox has a "Not spam" button. A message
//     that already carries spam: true is not emailed either.
'use strict';

const { scoreMessage, countRecent } = require('./spam-score');

// source → email subject. The subject is fixed per source, never built from what was typed.
const SUBJECTS = {
    'Español hub': 'Español: next story idea',
    Home: 'Website message (Home)',
    About: 'Website message (About)',
    Contact: 'Website message (Contact)',
    'For teachers': 'Website message (For teachers)',
};
const SOURCES = Object.keys(SUBJECTS);
const SOURCE = 'Español hub';   // kept for callers that imported it
const DAILY_CAP = 60;
const MAX_BODY = 4000;
const EMAIL_RE = /^[^\s@<>()",;:\\[\]]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}$/;

const oneLine = (s) => String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').trim();
const validEmail = (s) => (typeof s === 'string' && EMAIL_RE.test(s.trim()) ? s.trim() : null);

function buildEmail(data, { to, from }) {
    const replyTo = validEmail(data.replyTo);
    const source = SUBJECTS[data.source] ? data.source : SOURCE;
    const pilot = data.pilot === true ? 'Would pilot this with their class: yes' : null;
    const teaches = data.teaches ? `Teaches: ${oneLine(data.teaches).slice(0, 200)}` : null;
    const text = [
        String(data.message || '').slice(0, MAX_BODY),
        '',
        ...(teaches || pilot ? [teaches, pilot].filter(Boolean).concat('') : []),
        replyTo ? `Reply to: ${replyTo} (just hit Reply)` : 'No reply address given.',
        '',
        `Also in Insider > Inbox (filter: ${source}): https://allgoodacademy.com/insider/#/inbox`,
    ].join('\n');
    return {
        from,
        to,
        subject: (pilot ? 'Pilot: ' : '') + SUBJECTS[source],
        text,
        ...(replyTo ? { replyTo } : {}),
    };
}

// db: firebase-admin Firestore. sendMail: async (mailOptions) => any. now: () => ms.
// score: async (msgId, data) => { spam, signals } (tests can replace it).
function createEspanolIdeaHandler({ db, appId, sendMail, to, from, now = Date.now, log = console, cap = DAILY_CAP, score }) {
    score = score || (async (msgId, data) => scoreMessage(data, await countRecent(db, appId, msgId, data, now)));
    to = oneLine(to);
    from = oneLine(from);
    return async function onMessageCreated(msgId, data) {
        if (!data || !Object.prototype.hasOwnProperty.call(SUBJECTS, data.source)) return 'ignored';
        const msgRef = db.collection('artifacts').doc(appId).collection('messages').doc(msgId);
        const day = new Date(now()).toISOString().slice(0, 10);
        const counterRef = db.collection('artifacts').doc(appId).collection('email_counters').doc(`site_${day}`);
        // Score outside the transaction (it queries); a scoring error must not lose the email.
        let verdict = { spam: data.spam === true, signals: data.spam === true ? ['flagged-on-write'] : [] };
        if (!verdict.spam) {
            try { verdict = await score(msgId, data); } catch (e) { log.warn(`espanolIdeaEmail: spam score failed for ${msgId}: ${e && e.message}`); }
        }

        // Claim the send (and a slot under the daily cap) in one transaction, so a redelivered
        // event or two concurrent ones can't both email.
        const claim = await db.runTransaction(async (tx) => {
            const [msg, counter] = await Promise.all([tx.get(msgRef), tx.get(counterRef)]);
            const m = msg.exists ? msg.data() : {};
            if (m.emailedAt || m.emailSkipped || m.emailClaimedAt) return 'done-already';
            if (verdict.spam) {
                tx.set(msgRef, { spam: true, isTest: true, spamSignals: verdict.signals, spamCheckedAt: new Date(now()), emailSkipped: 'spam' }, { merge: true });
                return 'spam';
            }
            const sent = counter.exists ? counter.data().count || 0 : 0;
            if (sent >= cap) {
                tx.set(msgRef, { emailSkipped: 'daily-cap' }, { merge: true });
                return 'capped';
            }
            tx.set(counterRef, { count: sent + 1, day }, { merge: true });
            tx.set(msgRef, { emailClaimedAt: new Date(now()) }, { merge: true });
            return 'claimed';
        });
        if (claim !== 'claimed') {
            if (claim === 'capped') log.warn(`espanolIdeaEmail: daily cap ${cap} reached; ${msgId} is in Insider only`);
            if (claim === 'spam') log.info(`espanolIdeaEmail: ${msgId} flagged as spam (${verdict.signals.join(', ')}); kept in Insider, not emailed`);
            return claim;
        }

        try {
            await sendMail(buildEmail(data, { to, from }));
        } catch (e) {
            // Release the claim so a retry (or a manual re-run) can send it.
            await msgRef.set({ emailClaimedAt: null, emailError: oneLine(e && e.message).slice(0, 300) }, { merge: true });
            throw e;
        }
        await msgRef.set({ emailedAt: new Date(now()), emailError: null }, { merge: true });
        log.info(`espanolIdeaEmail: emailed ${msgId}`);
        return 'sent';
    };
}

module.exports = { createEspanolIdeaHandler, buildEmail, validEmail, SOURCE, SOURCES, SUBJECTS, DAILY_CAP };
