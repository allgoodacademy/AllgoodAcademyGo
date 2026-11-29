// CONTACT FORM: one shared "send William a message" form for the adult-facing pages
// (AA-32, 2026-11-29). One script tag and one empty element to fill:
//
//   <div data-contact-form></div>
//   <script src="/js/contact-form.js" data-message-source="About" defer></script>
//
// data-message-source is the Insider Inbox filter value: "Home", "About", "Contact" or
// "For teachers" (the Español hub keeps its own form and "Español hub"). Optional on that
// element: data-heading="…" replaces the default heading, data-heading-level="3" sets its
// level (default h3), and data-theme="dark" uses the light-on-dark colors.
//
// ADULT PAGES ONLY. Never load this on a student module, a GoodBlock, the dashboard or any
// page a student uses while signed in: the students' way to write in is Comms
// (/js/message-hq.js), which has a different set of rules (no free-text reply path, ever).
//
// What it does, and what it deliberately does not:
//   - Firebase / AuthCore loads only on submit, exactly like the Español hub's form, so a
//     visit that never sends anything makes no request beyond this site and starts no session.
//   - The message goes to artifacts/{appId}/messages via AuthCore.sendMessage with the page's
//     source, so it is in Insider > Inbox; the espanolIdeaEmail Cloud Function then emails it
//     to learning@ (functions/espanol-idea-email.js lists which sources are emailed).
//   - If the write fails (offline, blocked, rules), the form stays filled in and offers a
//     mailto: link that carries the same text, so nothing typed is lost.
//   - Spam: a hidden honeypot field (a bot that fills it gets the thank-you and nothing is
//     written), a minimum time on the page before a send counts, and a per-browser throttle
//     (THROTTLE_MAX sends per THROTTLE_WINDOW_MS, kept in localStorage). This only slows a
//     casual script; the real limit is server-side (the function's daily email cap).
//   - No analytics: nothing typed is sent anywhere but the message itself. No gtag events.
(function () {
    'use strict';

    var MAILBOX = 'learning@allgoodacademy.com';
    var THROTTLE_MAX = 3;
    var THROTTLE_WINDOW_MS = 10 * 60 * 1000;
    var MIN_FILL_MS = 2500;
    var THROTTLE_KEY = 'allgood-contact-sends';
    var MAX_MESSAGE = 4000;
    // Firestore queues a write while offline instead of failing it, so a blocked network
    // would leave "Sending…" up forever. Past this, show the email fallback.
    var SEND_TIMEOUT_MS = 15000;

    var script = document.currentScript;
    var SOURCE = (script && script.getAttribute('data-message-source')) || 'Unknown portal';
    var loadedAt = Date.now();
    var uid = 0;

    var CSS = [
        '.cf{display:grid;gap:14px;font-family:var(--font-ui,Verdana,Geneva,sans-serif);color:var(--cf-ink)}',
        '.cf{--cf-ink:var(--color-ink,#17272C);--cf-soft:var(--color-ink-soft,#5C6E75);--cf-field:#FFFFFF;--cf-border:var(--color-ink-soft,#5C6E75);--cf-focus:var(--color-orange,#CF4616);--cf-btn:var(--color-orange,#CF4616);--cf-btn-hover:var(--color-orange-deep,#B23A0F);--cf-link:var(--color-teal-deep,#2D6473);--cf-err:#A3260B;--cf-err-bg:#FDECE6}',
        '.cf[data-theme="dark"]{--cf-ink:#FFFFFF;--cf-soft:#E3EDEF;--cf-field:#FFFFFF;--cf-border:#E3EDEF;--cf-focus:#FFFFFF;--cf-link:#FFFFFF;--cf-err:#7A1C07;--cf-err-bg:#FDECE6}',
        '.cf h2,.cf h3,.cf h4{margin:0;font-family:var(--font-display,Georgia,serif);font-size:22px;letter-spacing:-.025em;line-height:1.15;color:var(--cf-ink)}',
        '.cf .cf-lede{margin:0;font-size:14px;line-height:1.6;color:var(--cf-soft)}',
        '.cf label{display:block;font-size:13.5px;font-weight:700;margin:0 0 6px;color:var(--cf-ink)}',
        '.cf .cf-opt{font-weight:400;color:var(--cf-soft)}',
        '.cf .cf-help{display:block;font-size:12.5px;color:var(--cf-soft);margin:6px 0 0;line-height:1.5}',
        '.cf textarea,.cf input[type=text],.cf input[type=email]{box-sizing:border-box;width:100%;font:16px/1.5 var(--font-ui,Verdana,Geneva,sans-serif);padding:12px 14px;border-radius:10px;border:1.5px solid var(--cf-border);background:var(--cf-field);color:#17272C}',
        '.cf textarea{min-height:120px;resize:vertical}',
        '.cf textarea:focus-visible,.cf input:focus-visible,.cf button:focus-visible,.cf a:focus-visible{outline:3px solid var(--cf-focus);outline-offset:2px}',
        '.cf .cf-check{display:flex;align-items:flex-start;gap:10px;font-size:14px;font-weight:400;margin:0;cursor:pointer}',
        '.cf .cf-check input{width:20px;height:20px;margin:2px 0 0;flex:0 0 auto;accent-color:var(--cf-btn)}',
        '.cf .cf-row{display:flex;align-items:center;gap:16px;flex-wrap:wrap}',
        '.cf button{font:700 15px var(--font-ui,Verdana,Geneva,sans-serif);background:var(--cf-btn);color:#FFFFFF;border:0;border-radius:999px;padding:13px 28px;min-height:48px;cursor:pointer}',
        '.cf button:hover{background:var(--cf-btn-hover)}',
        '.cf button[disabled]{opacity:.75;cursor:progress}',
        '.cf a{color:var(--cf-link);font-weight:700}',
        '.cf .cf-or{font-size:14px;color:var(--cf-soft)}',
        '.cf .cf-err{margin:0;padding:12px 14px;border-radius:10px;background:var(--cf-err-bg);color:var(--cf-err);font-size:14px;line-height:1.55}',
        '.cf .cf-err a{color:var(--cf-err)}',
        '.cf .cf-hp{position:absolute!important;left:-10000px!important;width:1px;height:1px;overflow:hidden}',
        '.cf-thanks{font-family:var(--font-display,Georgia,serif);font-size:20px;line-height:1.45;margin:0;color:var(--cf-ink)}',
        '.cf-thanks small{display:block;font-family:var(--font-ui,Verdana,Geneva,sans-serif);font-size:14px;color:var(--cf-soft);margin-top:8px}',
    ].join('\n');

    function injectCss() {
        if (document.getElementById('cf-style')) return;
        var st = document.createElement('style');
        st.id = 'cf-style';
        st.textContent = CSS;
        document.head.appendChild(st);
    }

    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
    }

    // The text that is stored and emailed. The optional fields are also stored as their own
    // fields (teaches, pilot) so Insider can show them; they are repeated here so the mailto
    // fallback carries everything.
    function composeText(v) {
        var lines = [v.message];
        if (v.teaches) lines.push('', 'What I teach: ' + v.teaches);
        if (v.pilot) lines.push("I'd pilot this with my class: yes");
        return lines.join('\n');
    }

    function mailtoHref(v) {
        var subject = v.pilot ? 'Pilot with my class' : 'Message from the website';
        var body = v.message ? composeText(v) + (v.email ? '\n\nReply to: ' + v.email : '') : '';
        return 'mailto:' + MAILBOX + '?subject=' + encodeURIComponent(subject) + (body ? '&body=' + encodeURIComponent(body) : '');
    }

    function readSends() {
        try {
            var raw = JSON.parse(localStorage.getItem(THROTTLE_KEY) || '[]');
            var now = Date.now();
            return Array.isArray(raw) ? raw.filter(function (t) { return typeof t === 'number' && now - t < THROTTLE_WINDOW_MS; }) : [];
        } catch (e) { return []; }
    }
    function noteSend() {
        try { var s = readSends(); s.push(Date.now()); localStorage.setItem(THROTTLE_KEY, JSON.stringify(s)); } catch (e) { /* private mode: no throttle memory */ }
    }

    function render(box) {
        var n = ++uid;
        var id = function (k) { return 'cf' + n + '-' + k; };
        var level = /^[2-4]$/.test(box.getAttribute('data-heading-level') || '') ? box.getAttribute('data-heading-level') : '3';
        var heading = box.getAttribute('data-heading') || 'Send William a message';
        var form = document.createElement('form');
        form.className = 'cf';
        form.noValidate = true;
        if (box.getAttribute('data-theme') === 'dark') form.setAttribute('data-theme', 'dark');
        form.setAttribute('aria-labelledby', id('h'));
        form.innerHTML =
            '<h' + level + ' id="' + id('h') + '">' + esc(heading) + '</h' + level + '>' +
            '<p class="cf-lede">Type it here and send it. It goes straight to William, and he reads every one.</p>' +
            '<div><label for="' + id('msg') + '">Your message</label>' +
            '<textarea id="' + id('msg') + '" name="message" required maxlength="' + MAX_MESSAGE + '" aria-describedby="' + id('err') + '"></textarea></div>' +
            '<div><label for="' + id('teach') + '">What do you teach? <span class="cf-opt">(optional)</span></label>' +
            '<input type="text" id="' + id('teach') + '" name="teaches" maxlength="200" autocomplete="off" placeholder="e.g. 8th grade advisory"></div>' +
            '<div><label for="' + id('email') + '">Your email <span class="cf-opt">(optional)</span></label>' +
            '<input type="email" id="' + id('email') + '" name="email" maxlength="120" autocomplete="email" inputmode="email" aria-describedby="' + id('emailhelp') + '">' +
            '<span class="cf-help" id="' + id('emailhelp') + '">So William can reply. Leave it blank to stay anonymous.</span></div>' +
            '<label class="cf-check" for="' + id('pilot') + '"><input type="checkbox" id="' + id('pilot') + '" name="pilot" value="yes"><span>I\'d pilot this with my class</span></label>' +
            '<div class="cf-hp" aria-hidden="true"><label for="' + id('hp') + '">Leave this empty</label><input type="text" id="' + id('hp') + '" name="website" tabindex="-1" autocomplete="off"></div>' +
            '<p class="cf-err" id="' + id('err') + '" role="alert" hidden></p>' +
            '<div class="cf-row"><button type="submit">Send message</button>' +
            '<span class="cf-or">or <a class="cf-mailto" href="' + mailtoHref({}) + '">email us at ' + MAILBOX + '</a></span></div>';
        box.innerHTML = '';
        box.appendChild(form);

        var err = form.querySelector('.cf-err');
        var btn = form.querySelector('button');
        var msgEl = form.querySelector('textarea');
        var mailLink = form.querySelector('.cf-mailto');

        function values() {
            var f = new FormData(form);
            var v = function (k) { return String(f.get(k) || '').trim(); };
            return { message: v('message').slice(0, MAX_MESSAGE), teaches: v('teaches').slice(0, 200), email: v('email'), pilot: !!f.get('pilot'), hp: v('website') };
        }
        // Keep the "or email us" link carrying whatever is typed, so it is a real fallback.
        form.addEventListener('input', function () { mailLink.href = mailtoHref(values()); });

        function showError(html, focusEl) {
            err.innerHTML = html;
            err.hidden = false;
            if (focusEl) { focusEl.setAttribute('aria-invalid', 'true'); focusEl.focus(); }
        }
        function thanks(v) {
            var p = document.createElement('p');
            p.className = 'cf-thanks';
            p.setAttribute('role', 'status');
            p.setAttribute('tabindex', '-1');
            p.innerHTML = 'Thank you. It\'s on its way to William.' +
                '<small>' + (v.email ? 'He\'ll reply to ' + esc(v.email) + '.' : 'You didn\'t leave an email, so there\'s no reply to wait for. Write to <a href="mailto:' + MAILBOX + '">' + MAILBOX + '</a> any time.') + '</small>';
            var wrap = document.createElement('div');
            wrap.className = 'cf';
            if (form.getAttribute('data-theme')) wrap.setAttribute('data-theme', form.getAttribute('data-theme'));
            wrap.appendChild(p);
            form.replaceWith(wrap);
            p.focus();
        }

        form.addEventListener('submit', async function (e) {
            e.preventDefault();
            var v = values();
            err.hidden = true;
            form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
            if (!v.message) { showError('Please type a message first.', msgEl); return; }
            var emailEl = form.querySelector('input[type=email]');
            if (v.email && !emailEl.checkValidity()) { showError('That email address doesn\'t look right. Fix it, or leave it blank.', emailEl); return; }
            // Honeypot or an instant submit: looks like a bot. Show the thank-you, write nothing.
            if (v.hp || Date.now() - loadedAt < MIN_FILL_MS) { thanks(v); return; }
            if (readSends().length >= THROTTLE_MAX) {
                showError('You\'ve sent a few messages in the last few minutes. Please wait a little, or <a href="' + esc(mailtoHref(v)) + '">email ' + MAILBOX + '</a> instead.');
                return;
            }
            btn.disabled = true;
            btn.textContent = 'Sending…';
            try {
                var timer;
                var timeout = new Promise(function (_, reject) { timer = setTimeout(function () { reject(new Error('timeout')); }, SEND_TIMEOUT_MS); });
                await Promise.race([timeout, (async function () {
                    if (!window.AuthCore) await import('/js/auth-core.js');
                    var A = window.AuthCore;
                    await A.anonymousSessionOnly();
                    await A.sendMessage({ text: composeText(v), source: SOURCE, replyTo: v.email, teaches: v.teaches, pilot: v.pilot });
                }())]);
                clearTimeout(timer);
                noteSend();
                thanks(v);
            } catch (ex) {
                clearTimeout(timer);
                btn.disabled = false;
                btn.textContent = 'Send message';
                showError('That didn\'t send. Your message is still here. Check your connection and try again, or <a href="' + esc(mailtoHref(v)) + '">send it by email to ' + MAILBOX + '</a> instead.');
            }
        });
    }

    function init() {
        injectCss();
        document.querySelectorAll('[data-contact-form]').forEach(render);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
}());
