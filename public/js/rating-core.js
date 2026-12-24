// ONE RATING STANDARD (AA-119, 2026-12-18): the shared behaviour behind every star box that
// sits on a module's own last screen. The standard itself is written in docs/ratings.md.
//
// Who uses it: /jsh/shared/lab-end.js (the eight v2 labs), /js/story-rating.js (every Español
// story and Estampas nivel, through /js/story-tracking.js), the seven Room to Think and Real
// World Ready labs' Case 6 box, and the four Challenges' results box. Each page keeps its own
// markup, look and copy; this file decides what a tap and a "Send" do, so they all do it the
// same way. The games and simulations use the corner card (/js/rating-prompt.js), which saves
// through the same AuthCore.saveCourseRating; tests/rating-coverage.test.mjs checks that every
// module in the registry loads one of these paths and has its mount.
//
// WHAT A BOX DOES, every one of them:
//   - a star tap saves at once (AuthCore.saveCourseRating debounces about 600 ms, so a quick
//     4 → 5 is one write of 5; leaving the page sends it) onto the student's ONE
//     course_feedback document for the module; tapping another star saves again on it;
//   - only a whole number from 1 to 5 is a rating (isRating). Anything else is never sent;
//   - "Send" saves the comment (and the star, if one was picked) now. A comment with no star
//     keeps its comment and is never a rating (AuthCore stores rating: null);
//   - the first save calls onFirstSave once (the "Saved. Change it anytime." line) and, where
//     the page gives a moduleId, merges `rated: true` into the student's own
//     module_progress/{moduleId}. No other field, nothing new collected;
//   - every saved star is announced on the page (announce(): a document event,
//     'ag-rating-saved', { gameName, rating, from }), so a second rating UI for the same module
//     shows it as saved (AA-120: a story's corner card and its in-page box). Page-local only:
//     nothing is sent anywhere.
// WHO IS ASKED: never in class or Present mode, never a signed-in teacher. askable() answers it
// once for every page; hideUnlessAskable(box) hides a box that should not ask (story-tracking.js
// asks askable() before it shows the story box). This file never draws a box itself.
//
// A classic script: it only defines window.AgRating. Load it before the script that uses it:
//   <script src="/js/rating-core.js"></script>
(function () {
    if (window.AgRating) return;

    // THE RATING RULE: the same as AuthCore.isRating and functions/rollups.js isRating.
    function isRating(n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n && n >= 1 && n <= 5; }

    // ONE RATING, TWO PLACES (AA-120). A story and an Estampas nivel ask with the corner card
    // (/js/rating-prompt.js) and with their in-page box (/js/story-rating.js). Both save to the
    // same course_feedback document; after each save the one that saved says so here, and the
    // other one listens (onSaved) and shows "Saved" with that star picked. `from` names the
    // sender, so a UI can ignore its own announcements.
    var EVENT = 'ag-rating-saved';
    function announce(gameName, rating, from) {
        if (!isRating(rating)) return;
        try { document.dispatchEvent(new CustomEvent(EVENT, { detail: { gameName: String(gameName || ''), rating: rating, from: from || '' } })); } catch (e) { /* ignore */ }
    }
    // fn(rating, from) for every save of this module's rating by a UI other than `self`.
    function onSaved(gameName, self, fn) {
        var h = function (e) {
            var d = (e && e.detail) || {};
            if (d.gameName === String(gameName || '') && d.from !== self && isRating(d.rating)) { try { fn(d.rating, d.from); } catch (err) { /* ignore */ } }
        };
        document.addEventListener(EVENT, h);
        return function () { document.removeEventListener(EVENT, h); };
    }

    // opts: { gameName, moduleId?, source?, from?, onFirstSave?(), save?(row, now) }
    // `save` replaces the default (AuthCore.saveCourseRating) where a page must decide more
    // first: the stories pass StoryTrack's, which waits for the page's session.
    function create(opts) {
        opts = opts || {};
        var picked = 0, rated = false;

        function core() { return window.AuthCore || null; }
        function write(row, now) {
            if (opts.save) return Promise.resolve(opts.save(row, now));
            var c = core();
            if (!c || !c.saveCourseRating) {
                try { console.error('[AgRating] rating not saved: AuthCore did not load'); } catch (e) { /* ignore */ }
                return Promise.resolve(false);
            }
            if (opts.source) row.source = opts.source;
            return c.saveCourseRating(row, now ? { delayMs: 0 } : undefined);
        }
        function firstSave(ok, n) {
            if (ok !== false && n) announce(opts.gameName, n, opts.from || 'box');
            if (ok === false || rated) return ok;
            rated = true;
            var c = core();
            if (opts.moduleId && c && c.saveModuleProgress) {
                try { c.saveModuleProgress(opts.moduleId, { rated: true }); } catch (e) { /* ignore */ }
            }
            try { if (opts.onFirstSave) opts.onFirstSave(); } catch (e) { /* ignore */ }
            return ok;
        }

        // A star tap. Returns false (and saves nothing) for anything that is not 1 to 5.
        function pick(n) {
            n = Number(n);
            if (!isRating(n)) return false;
            picked = n;
            write({ gameName: opts.gameName, rating: n }, false).then(function (ok) { return firstSave(ok, n); }, function () { /* AuthCore reports */ });
            return true;
        }
        // "Send": the comment, and the star if one was picked, now. Nothing to send: false.
        function send(feedback) {
            var text = String(feedback || '').slice(0, 1000);
            if (!picked && !text.trim()) return Promise.resolve(false);
            var row = { gameName: opts.gameName, feedback: text };
            if (picked) row.rating = picked;
            var n = picked;
            return write(row, true).then(function (ok) { return n ? firstSave(ok, n) : ok; }, function () { return false; });
        }
        // Another UI saved this star (onSaved): take it as picked and saved, without writing it
        // again. Runs onFirstSave (and `rated: true`) the first time, like a tap of our own.
        function adopt(n) {
            n = Number(n);
            if (!isRating(n)) return false;
            picked = n;
            firstSave(true);
            return true;
        }

        return {
            pick: pick,
            send: send,
            adopt: adopt,
            // After a lab's Restart: a new run, no star picked. The saved document stays.
            reset: function () { picked = 0; rated = false; },
            get picked() { return picked; },
            get rated() { return rated; },
        };
    }

    // WHO IS ASKED (docs/ratings.md): never a class watching a projector (Present mode, a
    // story's Presentar or class vote: html/body.presentar, body.present, a #present hash or
    // ?mode=presentar) and never a signed-in teacher. Resolves true when the page may ask.
    // AuthCore is an ES module and loads after this file, so this waits for it (about 10 s at
    // most); if it never comes, nothing can be saved anyway and the answer is false.
    function projected() {
        try {
            var h = document.documentElement.classList, b = document.body && document.body.classList;
            return h.contains('presentar') || !!(b && (b.contains('presentar') || b.contains('present')))
                || /present/i.test(window.location.hash) || /[?&]mode=presentar(&|$)/.test(window.location.search);
        } catch (e) { return false; }
    }
    function askable() {
        if (projected()) return Promise.resolve(false);
        return new Promise(function (resolve) {
            var n = 0;
            (function wait() {
                var c = window.AuthCore;
                if (c && c.auth) { resolve(c); return; }
                if (++n > 200) { resolve(null); return; }
                setTimeout(wait, 50);
            })();
        }).then(function (c) {
            if (!c) return false;
            return Promise.resolve(c.waitForAuthReady ? c.waitForAuthReady() : c.auth.currentUser).then(function (user) {
                // AA-192: never when activity tracking is off (this browser, or this student).
                return Promise.resolve(c.activityAllowed ? c.activityAllowed(user) : true).then(function (ok) { return ok ? ask(c, user) : false; });
            });
        }).catch(function () { return false; });
        function ask(c, user) {
            if (!user || user.isAnonymous || !c.getAccount) return !projected();
            return c.getAccount(user.uid).then(function (a) { return !(a && a.role === 'teacher') && !projected(); }, function () { return !projected(); });
        }
    }
    // Hide a box the page may not ask with. onHidden() lets a page show what the box was holding
    // back (a lab's badge behind its Case 6 box).
    function hideUnlessAskable(el, onHidden) {
        return askable().then(function (ok) {
            if (ok || !el) return ok;
            el.hidden = true;
            el.classList.add('hidden');
            el.setAttribute('data-ag-not-asked', '');
            try { if (onHidden) onHidden(); } catch (e) { /* ignore */ }
            return ok;
        });
    }

    window.AgRating = { isRating: isRating, create: create, askable: askable, hideUnlessAskable: hideUnlessAskable, announce: announce, onSaved: onSaved };
})();
