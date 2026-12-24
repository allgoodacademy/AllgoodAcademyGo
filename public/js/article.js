// How I build articles (AA-41): page views, the end-of-article counters, the vote, and the
// "Try it in class" hand-off. Anonymous and aggregate by construction.
//
// COUNTERS. One document per article per day:
//   artifacts/allgood-academy/article_daily/{day}_{slug}
//   { day, slug, reads, up, down, down_too_long, down_not_what_i_needed, down_already_knew, try_clicks }
// written exactly like /js/pageview.js: one REST call to Firestore (no SDK, no sign-in) that
// adds 1 to ONE field. firestore.rules (#18b) allows exactly that and nothing else; only the
// admin can read them. Insider > Blog shows them (functions/rollups.js -> insider_summary/blog).
//
//   reads    the end blocks scrolled into view, once per page load
//   up/down  the 👍 / 👎 vote, once per browser per article
//   down_*   the three optional reasons after 👎, each once per browser per article
//   try_clicks  a click on "Try it in class"
//
// WHAT IS NEVER SENT: a uid, a session id, an IP, a cookie, anything typed (there is no text
// field). "Once per browser" is remembered in localStorage under ag_blog: a random id that
// only marks this browser and the taps already counted. It never leaves the browser.
//
// TRY IT IN CLASS links carry ?src=blog&utm_campaign=<slug>. The click also sets this tab's
// visit source (sessionStorage ag_src, the key the site nav and /js/telemetry.js read), so the
// Lab or historia session it starts is filed under src=blog with the article's slug as its
// campaign in Insider > Sources, even when this visit already had a source.
//
// SIGN-UP ATTRIBUTION. sessionStorage ag_article holds the last article read in this tab. If a
// new teacher account is created in the same browser session, /js/auth-core.js writes
// signupSource: "article:<slug>" once to that teacher's profile.
//
// GA4 (the public marketing property the page already loads): article_read, article_vote
// {vote}, try_it_click {slug}. No user id is ever set on it.
//
// ADMIN BROWSERS ARE NOT COUNTED (BL1, AA-103, 2026-12-12). While this browser carries the
// admin flag (/js/internal-browser.js: localStorage ag_internal, set when an admin signs in to
// Insider, never sent anywhere), bump() writes nothing: no read, vote, reason or Try it in
// class click. The page view is skipped by pageview.js the same way. The vote still works on
// the page; it just isn't counted. If the flag can't be read, everything counts as before.
import { recordPageView } from '/js/pageview.js';
import { isInternalBrowser } from './internal-browser.js';

const PROJECT = 'allgood-academy';
const API_KEY = 'AIzaSyAf2SO8xovrApl52udUUoR1n9WBnERr_ko';   // the site's public web key (as in pageview.js)
export const FIELDS = ['reads', 'up', 'down', 'down_too_long', 'down_not_what_i_needed', 'down_already_knew', 'try_clicks'];
const REASONS = { too_long: 'down_too_long', not_what_i_needed: 'down_not_what_i_needed', already_knew: 'down_already_knew' };
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// The one write: { name, fields, increment } for article_daily/{day}_{slug}. Pure, for tests.
export function counterWrite(slug, field, now = Date.now()) {
    if (!SLUG_RE.test(String(slug || '')) || String(slug).length > 60 || !FIELDS.includes(field)) return null;
    const day = new Date(now).toISOString().slice(0, 10);
    return {
        name: `projects/${PROJECT}/databases/(default)/documents/artifacts/${PROJECT}/article_daily/${day}_${slug}`,
        fields: { day: { stringValue: day }, slug: { stringValue: slug } },
        field,
    };
}

function where() {
    const host = window.location.hostname;
    const local = /^(localhost|127\.0\.0\.1)$/.test(host);
    if (navigator.webdriver && !local) return null;                        // an automated browser is not a reader
    if (!local && !/(^|\.)allgoodacademy\.com$/.test(host)) return null;    // previews and staging are not counted
    const emu = local && new URLSearchParams(window.location.search).has('emu');
    return emu ? { base: 'http://127.0.0.1:8080/v1', key: '' } : { base: 'https://firestore.googleapis.com/v1', key: `?key=${API_KEY}` };
}

export function bump(slug, field) {
    try {
        if (isInternalBrowser()) return;   // an admin's own browser (BL1): not a reader
        const w = counterWrite(slug, field), to = where();
        if (!w || !to) return;
        fetch(`${to.base}/projects/${PROJECT}/databases/(default)/documents:commit${to.key}`, {
            method: 'POST', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ writes: [{ update: { name: w.name, fields: w.fields }, updateMask: { fieldPaths: ['day', 'slug'] }, updateTransforms: [{ fieldPath: w.field, increment: { integerValue: '1' } }] }] }),
        }).catch(() => { /* a lost count is fine */ });
    } catch (e) { /* never break a page over a counter */ }
}

function ga(name, params) { try { if (typeof window.gtag === 'function') window.gtag('event', name, params); } catch (e) { /* no analytics is fine */ } }

// ---- once per browser per article (localStorage, never sent) ----
function loadMemo() {
    let m = null;
    try { m = JSON.parse(localStorage.getItem('ag_blog') || 'null'); } catch (e) { m = null; }
    if (!m || typeof m !== 'object' || typeof m.id !== 'string') {
        let id = '';
        try { id = crypto.randomUUID(); } catch (e) { id = String(Math.random()).slice(2); }
        m = { id, done: {} };
    }
    if (!m.done || typeof m.done !== 'object') m.done = {};
    return m;
}
function saveMemo(m) { try { localStorage.setItem('ag_blog', JSON.stringify(m)); } catch (e) { /* storage blocked: the tap still counts this time */ } }

function init() {
    const slug = document.body.getAttribute('data-article');
    if (!SLUG_RE.test(slug || '')) return;
    recordPageView();
    try { sessionStorage.setItem('ag_article', slug); } catch (e) { /* storage blocked: no sign-up attribution */ }

    const memo = loadMemo();
    const done = memo.done[slug] || (memo.done[slug] = {});
    const once = (key, field) => { if (done[key]) return false; done[key] = 1; saveMemo(memo); bump(slug, field); return true; };

    // Reads: the end blocks scrolled into view, once per page load.
    const end = document.getElementById('end');
    if (end && 'IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
            if (!entries.some((e) => e.isIntersecting)) return;
            io.disconnect();
            bump(slug, 'reads');
            ga('article_read', { slug });
        });
        io.observe(end);
    }

    // The vote. Same interaction as the mockup; the counted state comes back on reload.
    const vote = document.getElementById('vote'), reasons = document.getElementById('reasons'), thanks = document.getElementById('thanks');
    const show = (v, r) => {
        vote.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x.getAttribute('data-v') === v)));
        reasons.classList.toggle('on', v === 'down');
        reasons.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(!!r && x.getAttribute('data-r') === r)));
        thanks.classList.toggle('on', !!v);
    };
    if (vote && reasons && thanks) {
        if (done.last) show(done.last, done.lastReason);
        vote.addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            const v = b.getAttribute('data-v'), r = b.getAttribute('data-r');
            if (v === 'up' || v === 'down') {
                show(v, null);
                done.last = v; delete done.lastReason; saveMemo(memo);
                if (once(v, v)) ga('article_vote', { vote: v, slug });
            } else if (REASONS[r]) {
                reasons.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                done.lastReason = r; saveMemo(memo);
                once(`r_${r}`, REASONS[r]);
            }
        });
    }

    // Try it in class: count it, and file the session it starts under src=blog + this slug.
    document.querySelectorAll('[data-try]').forEach((a) => a.addEventListener('click', () => {
        bump(slug, 'try_clicks');
        ga('try_it_click', { slug });
        try {
            // Our own test visit stays one (AA-199).
            if (/^test(-|$)/.test((JSON.parse(sessionStorage.getItem('ag_src') || 'null') || {}).src || '')) return;
            sessionStorage.setItem('ag_src', JSON.stringify({ src: 'blog', utmSource: '', utmMedium: '', utmCampaign: slug, refHost: '' }));
        } catch (e) { /* storage blocked: the URL still carries the tags */ }
    }));
}

if (typeof document !== 'undefined' && document.body) init();
