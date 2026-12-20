// FORM GUARD (AA-126 SG1, 2026-12-19): the one copy of the spam guards every public
// "send William a message" form uses. Today: /js/contact-form.js (Home, About, Contact,
// For teachers) and the Español hub's "¿A dónde vamos después?" box. Load it before them:
//
//   <script src="/js/form-guard.js" defer></script>
//   <script src="/js/contact-form.js" data-message-source="About" defer></script>
//
// Three guards, all in the browser:
//   - HONEYPOT: a text field ("website") pushed off-screen and hidden from assistive tech. A
//     person never sees it; a bot that fills every field does. Filled → the form shows its
//     thank-you and writes nothing, so the bot learns nothing.
//   - MINIMUM FILL TIME: a send less than MIN_FILL_MS after the page loaded is a script, not a
//     person typing. Same answer as the honeypot.
//   - THROTTLE: at most THROTTLE_MAX sends per THROTTLE_WINDOW_MS from one browser, counted in
//     localStorage and shared by every form on the site. Past it, the form says so and offers
//     email instead.
// This only slows a casual script. The real check is on the server: the espanolIdeaEmail
// Cloud Function scores every message these forms write and flags likely spam as test
// (functions/spam-score.js), kept, not deleted, with a Not spam button in Insider's Inbox.
//
// No network, no analytics, no third party: nothing here leaves the browser.
(function (root) {
    'use strict';

    var MIN_FILL_MS = 2500;
    var THROTTLE_MAX = 3;
    var THROTTLE_WINDOW_MS = 10 * 60 * 1000;
    var THROTTLE_KEY = 'allgood-contact-sends';
    var HONEYPOT_NAME = 'website';

    // opts.now and opts.storage are for tests; pages use the defaults.
    function create(opts) {
        opts = opts || {};
        var now = opts.now || function () { return Date.now(); };
        var storage = opts.storage !== undefined ? opts.storage : (function () { try { return root.localStorage; } catch (e) { return null; } }());
        var loadedAt = now();

        function readSends() {
            try {
                var raw = JSON.parse((storage && storage.getItem(THROTTLE_KEY)) || '[]');
                var t = now();
                return Array.isArray(raw) ? raw.filter(function (x) { return typeof x === 'number' && t - x < THROTTLE_WINDOW_MS; }) : [];
            } catch (e) { return []; }
        }

        return {
            // 'bot': honeypot filled or sent too fast (show thanks, write nothing).
            // 'throttled': too many sends from this browser lately (say so, offer email).
            // 'ok': go ahead, and call noteSend() once the write succeeds.
            check: function (honeypotValue) {
                if (String(honeypotValue || '').trim() || now() - loadedAt < MIN_FILL_MS) return 'bot';
                if (readSends().length >= THROTTLE_MAX) return 'throttled';
                return 'ok';
            },
            noteSend: function () {
                try { var s = readSends(); s.push(now()); storage.setItem(THROTTLE_KEY, JSON.stringify(s)); } catch (e) { /* private mode: no throttle memory */ }
            },
        };
    }

    // The honeypot's markup. className must hide it off-screen (each form styles its own).
    function honeypotHtml(id, className) {
        return '<div class="' + className + '" aria-hidden="true"><label for="' + id + '">Leave this empty</label>' +
            '<input type="text" id="' + id + '" name="' + HONEYPOT_NAME + '" tabindex="-1" autocomplete="off"></div>';
    }

    var api = { create: create, honeypotHtml: honeypotHtml, HONEYPOT_NAME: HONEYPOT_NAME, MIN_FILL_MS: MIN_FILL_MS, THROTTLE_MAX: THROTTLE_MAX, THROTTLE_WINDOW_MS: THROTTLE_WINDOW_MS, THROTTLE_KEY: THROTTLE_KEY };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.FormGuard = api;
}(typeof window !== 'undefined' ? window : globalThis));
