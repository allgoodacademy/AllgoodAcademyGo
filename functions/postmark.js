// Sends one email through Postmark's HTTPS API (AA-40). The ONLY way the teacher emails
// leave: never Gmail, never the learning@ mailbox's own account (that inbox is the founder's
// outreach inbox and keeps its own reputation).
//
//   Secret: POSTMARK_SERVER_TOKEN (Postmark > Servers > Allgood Academy > API Tokens). The
//   Deploy functions workflow copies it from the GitHub secret of the same name, and creates it
//   as the placeholder "unset" until that exists: with "unset" nothing is sent and each skip is
//   logged. The token "POSTMARK_API_TEST" is Postmark's test mode: the request is checked and
//   accepted, nothing is delivered.
//
// From and Reply-To are always learning@allgoodacademy.com, so a reply reaches the founder.
// Open and link tracking are off: these are service emails to teachers, not campaigns.
'use strict';

const API = 'https://api.postmarkapp.com/email';
const MAILBOX = 'learning@allgoodacademy.com';
const STREAM = 'outbound';   // Postmark's default transactional stream

const oneLine = (s) => String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').trim();

// A sender's display name is quoted, so a comma in it stays part of the name.
const fromHeader = (name) => (name ? `"${oneLine(name).replace(/["\\]/g, '')}" <${MAILBOX}>` : MAILBOX);

class NotConfigured extends Error {}

// getToken: () => string. fetchImpl: the global fetch (Node 22) unless a test passes its own.
function createPostmarkSender({ getToken, fetchImpl = (...a) => fetch(...a), log = console }) {
    return async function send({ to, fromName, subject, html, text, headers = {}, tag }) {
        const token = oneLine(getToken && getToken());
        if (!token || token === 'unset') throw new NotConfigured('POSTMARK_SERVER_TOKEN is not set up yet; nothing was sent.');
        const body = {
            From: fromHeader(fromName),
            To: oneLine(to),
            ReplyTo: MAILBOX,
            Subject: oneLine(subject),
            HtmlBody: html,
            TextBody: text,
            MessageStream: STREAM,
            TrackOpens: false,
            TrackLinks: 'None',
            ...(tag ? { Tag: oneLine(tag).slice(0, 1000) } : {}),
            Headers: Object.entries(headers).map(([Name, Value]) => ({ Name: oneLine(Name), Value: oneLine(Value) })),
        };
        const res = await fetchImpl(API, {
            method: 'POST',
            headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-Postmark-Server-Token': token },
            body: JSON.stringify(body),
        });
        let out = {};
        try { out = await res.json(); } catch (e) { /* an empty or non-JSON reply is reported below */ }
        if (!res.ok || (out && out.ErrorCode)) {
            throw new Error(`Postmark refused the email: HTTP ${res.status} ${oneLine(out && out.Message).slice(0, 200)} (code ${out && out.ErrorCode})`);
        }
        log.info(`postmark: sent "${body.Subject}" (${out.MessageID || 'no id'})`);
        return out;
    };
}

module.exports = { createPostmarkSender, NotConfigured, MAILBOX, fromHeader };
