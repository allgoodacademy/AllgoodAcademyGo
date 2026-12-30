// OPEN VIEW: who sees a lesson with nothing locked (2026-12-29, docs/open-view.md).
//
// THE ONE RULE every lesson with a lock asks:
//   - a signed-in TEACHER opens every week, case and level, in any order;
//   - LOOK INSIDE (?look=1), for a teacher with no account, opens the same, and nothing at all is saved or sent;
//   - everyone else, a student or a signed-out visitor, has the lesson's own locks.
//
// Load as a CLASSIC script, before /js/story-tracking.js and the lesson's own script:
//   <script src="/js/open-view.js"></script>
//   AgOpen.open()     true: no locks. Ask it every time something is drawn, never once and keep it.
//   AgOpen.quiet()    true: save nothing, send nothing, mark nothing done (either view of a teacher, and Look inside).
//   AgOpen.start(p)   once, by the lesson. p: a promise for "a signed-in teacher". Left out: /js/present-mode.js answers.
//   AgOpen.on(fn)     fn() when the answer changes: the account is known, or the teacher pressed the switch.
//   AgOpen.line()     the one line and its switch, for the lesson to put on its page. Empty for a student.
//   AgOpen.settled    a promise: the account is known, or five seconds have gone. Wait for it before a first save.
//   <script src="/js/open-view.js" data-lab="#lab">   a lab or a game: does start(), line() and quiet() by itself. See docs/open-view.md.
//   AgOpen.link(url)  the same address, still looking inside.
//
// NOTHING IS KEPT. The answer comes from the account every time, never from the browser's storage (the one thing read there can only
// put the locks back). Look inside is only in
// the address, so it ends when they leave, and a student who types it gets a page that can't save. Until the account is
// known, and if it can't be read, the answer is the student's view.
// tests/open-view.test.mjs fails a lesson that locks something and doesn't ask here.
(function () {
    if (window.AgOpen) return;
    // Look inside is for the pages that can save nothing at all (Español, Level 1). A lab or a game (data-lab) ignores the address.
    var me = document.currentScript, spot = me && me.getAttribute('data-lab');
    var look = !spot && /[?&]look=1(&|$)/.test(String(location.search || ''));
    // The dashboard's own "See it as a student" (aa_asstu, this tab only) carries into the lesson. The switch here is this page's
    // alone: it is never written back, so the dashboard stays as it was.
    var asStudent = false; try { asStudent = sessionStorage.getItem('aa_asstu') === '1'; } catch (e) { /* storage blocked */ }
    var teacher = false, started = false, fns = [], el = null, settle;

    function open() { return look || (teacher && !asStudent); }
    function quiet() { return look || teacher; }
    function tell() { draw(); fns.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }

    function draw() {
        // Words that are only true with locks ("Only Cases you've already reached are open.") carry data-ag-locks.
        document.querySelectorAll('[data-ag-locks]').forEach(function (x) { x.hidden = open(); });
        if (!el) return;
        el.hidden = look || !teacher;
        el.querySelector('span').textContent = asStudent ? 'Student view: this is what a student sees.' : 'Teacher view: everything is open.';
        el.querySelector('button').textContent = asStudent ? 'Back to teacher view' : 'See it as a student';
    }
    function line() {
        if (el) return el;
        el = document.createElement('p');
        el.className = 'ag-open'; el.lang = 'en';
        el.innerHTML = '<span role="status"></span> <button type="button"></button>';
        el.querySelector('button').addEventListener('click', function () {
            asStudent = !asStudent; tell();
            if (el.isConnected) el.querySelector('button').focus({ preventScroll: true });   // the page was drawn again under it
        });
        draw();
        return el;
    }

    // A lesson with no answer of its own: the same check as Present mode (/js/present-mode.js, loaded before this file).
    function ask() {
        return new Promise(function (r) {
            (function wait(n) {
                if (window.AuthCore) r(window.AgPresent ? window.AgPresent.teacher(window.AuthCore) : null);
                else if (n < 300) setTimeout(function () { wait(n + 1); }, 50);
                else r(null);
            })(0);
        });
    }
    function known() { if (!teacher) { teacher = true; tell(); } settle(); }
    // "No" can also mean the account couldn't be read (a dropped connection). For someone signed in with a real account, ask again
    // until it is read once: a teacher is never left with the locks because one request failed.
    function again(n) {
        var core = window.AuthCore, user = core && core.auth && core.auth.currentUser;
        if (!user || user.isAnonymous || !core.getAccount) { settle(); return; }
        Promise.resolve(core.getAccount(user.uid)).then(function (a) { if (a && a.role === 'teacher') known(); else settle(); }, function () {
            if (n < 8) setTimeout(function () { again(n + 1); }, Math.min(30000, 2000 * Math.pow(2, n)));
        });
    }

    // LOOK INSIDE: a bar that is always there, with the way out.
    function bar() {
        var main = document.querySelector('main');
        if (!main || document.querySelector('.ag-look')) return;
        var b = document.createElement('div');
        b.className = 'ag-look'; b.lang = 'en'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Look inside');
        b.innerHTML = '<b>Look inside: nothing is saved</b> <a href="/for-teachers/">Leave</a>';
        main.parentNode.insertBefore(b, main);
    }

    var api = window.AgOpen = {
        look: look, sure: look, open: open, quiet: quiet, line: line,
        settled: new Promise(function (r) { settle = function () { api.sure = true; r(); }; }),
        on: function (fn) { fns.push(fn); if (teacher) setTimeout(fn, 0); },   // the account can be known before the lesson asks
        link: function (url) { return look ? url + (url.indexOf('?') < 0 ? '?' : '&') + 'look=1' : url; },
        start: function (who) {
            if (started) return;
            started = true;
            if (look) { settle(); return; }
            setTimeout(settle, 5000);
            (who || ask())
                .then(function (yes) { if (yes) known(); else again(0); }, function () { again(0); });
        },
    };
    // A LAB OR A GAME (data-lab on this file's script tag, the selector its line goes above). It loads before /js/auth-core.js, so what
    // the page saves with can be stood in front of: while quiet() is true, a Case, a finish or a place is not written, and not sent.
    function hush(name, methods) {
        var v, was = window[name];
        function shut(o, k) { var f = o[k]; if (typeof f === 'function') o[k] = function () { return quiet() ? undefined : f.apply(this, arguments); }; }
        Object.defineProperty(window, name, { configurable: true, enumerable: true, get: function () { return v; }, set: function (x) {
            if (methods) { if (x) methods.forEach(function (k) { try { shut(x, k); } catch (e) { /* frozen */ } }); v = x; } else { var o = { f: x }; shut(o, 'f'); v = o.f; }
        } });
        if (was !== undefined) window[name] = was;
    }
    if (spot) {
        ['logModuleCompletion', 'logCaseAttempt'].forEach(function (k) { hush(k); });
        hush('AuthCore', ['saveModuleProgress']);
        hush('Telemetry', ['step', 'choice', 'complete', 'summary']);
        var place = function () { var at = document.querySelector(spot); if (at) { line().classList.add('ag-lab'); at.parentNode.insertBefore(line(), at); } };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', place); else place();
        api.start();
    }

    if (look) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bar); else bar(); }
})();
