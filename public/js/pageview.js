// First-party page-view counter (2026-11-28). Cookie-free and anonymous by construction.
//
// One call per page load adds 1 to a daily counter document:
//   artifacts/allgood-academy/pageviews_daily/{day}_{path}_{source}_{device}
//   { day, path, src, utmSource, utmMedium, utmCampaign, refHost, device, count }
//
// WHAT IT RECORDS: the page's path, where the visit came from (the same five short tokens
// telemetry keeps: ?src=, utm_source / medium / campaign, and the referring site's HOST,
// never its path or query), and desktop / tablet / mobile.
// WHAT IT NEVER RECORDS: a uid, a session, an IP address, a name, a cookie, a query string or
// anything typed. It is a number that goes up. There is nothing here to tie two views
// together, so it cannot count "visitors", only views.
//
// HOW: one REST call to Firestore (no SDK, no sign-in), an increment on the counter
// document. firestore.rules (#18) only allows exactly that: +1 on a document whose id is
// built from its own fields. Used by the hubs (/js/pageview-hub.js), through telemetry.js by
// every module page, and (AA-45) by the dashboard at the site root through three virtual
// paths: /welcome/ when its welcome screen shows, and /welcome/student/ or /welcome/teacher/
// when it is answered (no new collection, no new field; / itself is not counted). WL1 (AA-89)
// adds /welcome/join/, /welcome/tour/..., /welcome/remind/... and /welcome/switch/... (built by
// /dashboard/welcome-core.js; the list is in docs/data-dictionary.md §8). Insider >
// Sources shows views -> sessions -> finishes, and the welcome screen's views and picks.
//
// ADMIN BROWSERS ARE NOT COUNTED (BL1, AA-103, 2026-12-12). A browser an admin signed in to
// Insider on carries a local flag (/js/internal-browser.js, never sent anywhere); while it is
// set, no view is counted from that browser. If the flag can't be read, the view counts.
import { isInternalBrowser } from './internal-browser.js';

const PROJECT = 'allgood-academy';
const API_KEY = 'AIzaSyAf2SO8xovrApl52udUUoR1n9WBnERr_ko';   // the site's public web key (as in auth-core.js)

const clean = (v) => { v = String(v || '').toLowerCase(); return /^[a-z0-9._-]{1,40}$/.test(v) ? v : (v ? 'other' : ''); };

// The same source the site nav records once per visit (sessionStorage 'ag_src'); a page
// without the nav works it out here. Kept in step with telemetry.js detectSource().
function source() {
    let o = null;
    try { o = JSON.parse(sessionStorage.getItem('ag_src') || 'null'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') {
        const q = new URLSearchParams(window.location.search);
        let refHost = '';
        try { const h = document.referrer ? new URL(document.referrer).host : ''; refHost = h && h !== window.location.host ? clean(h) : ''; } catch (e) { refHost = ''; }
        o = { src: clean(q.get('src')), utmSource: clean(q.get('utm_source')), utmMedium: clean(q.get('utm_medium')), utmCampaign: clean(q.get('utm_campaign')), refHost };
    }
    const out = {};
    for (const k of ['src', 'utmSource', 'utmMedium', 'utmCampaign', 'refHost']) out[k] = clean(o[k]);
    return out;
}
function device() {
    const ua = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(ua)) return 'tablet';
    if (/Mobi|Android|iPhone/i.test(ua)) return 'mobile';
    return 'desktop';
}
// '/espanol/el-viaje/' -> 'espanol~el-viaje'. Only site paths made of [a-z0-9_-] segments count.
export function pathKey(pathname) {
    const p = String(pathname || '/').toLowerCase().replace(/index\.html$/, '');
    if (!/^\/([a-z0-9_-]+\/){0,5}$/.test(p)) return null;
    return p.replace(/^\/|\/$/g, '').replace(/\//g, '~') || 'home';
}
export function counterDoc(pathname, now = Date.now()) {
    const key = pathKey(pathname);
    if (!key) return null;
    const s = source(), d = device(), day = new Date(now).toISOString().slice(0, 10);
    const path = '/' + (key === 'home' ? '' : key.replace(/~/g, '/') + '/');
    return {
        id: [day, key, s.src || '-', s.utmSource || '-', s.utmMedium || '-', s.utmCampaign || '-', s.refHost || '-', d].join('_'),
        fields: { day, path, src: s.src, utmSource: s.utmSource, utmMedium: s.utmMedium, utmCampaign: s.utmCampaign, refHost: s.refHost, device: d },
    };
}

// One count per path per page load. `pathname` defaults to this page's own; the dashboard
// also passes its virtual welcome paths (/welcome/..., see the header).
const sent = new Set();
export function recordPageView(pathname = window.location.pathname) {
    if (sent.has(pathname)) return;
    sent.add(pathname);
    try {
        if (isInternalBrowser()) return;   // an admin's own browser (BL1): not a visit
        // An automated browser is not a visit (localhost aside, so the counter can be tested).
        const local = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
        if (navigator.webdriver && !local) return;
        if (!local && !/(^|\.)allgoodacademy\.com$/.test(window.location.hostname)) return;   // previews and staging are not counted
        const doc = counterDoc(pathname);
        if (!doc) return;
        const emu = local && new URLSearchParams(window.location.search).has('emu');
        const base = emu ? 'http://127.0.0.1:8080/v1' : 'https://firestore.googleapis.com/v1';
        const name = `projects/${PROJECT}/databases/(default)/documents/artifacts/${PROJECT}/pageviews_daily/${doc.id}`;
        const fields = Object.fromEntries(Object.entries(doc.fields).map(([k, v]) => [k, { stringValue: v }]));
        fetch(`${base}/projects/${PROJECT}/databases/(default)/documents:commit${emu ? '' : `?key=${API_KEY}`}`, {
            method: 'POST', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ writes: [{ update: { name, fields }, updateMask: { fieldPaths: Object.keys(doc.fields) }, updateTransforms: [{ fieldPath: 'count', increment: { integerValue: '1' } }] }] }),
        }).catch(() => { /* a lost count is fine */ });
    } catch (e) { /* never break a page over a counter */ }
}
