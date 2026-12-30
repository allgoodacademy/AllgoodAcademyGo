// Tracking for the Español stories (/espanol/el-viaje/, /espanol/el-mundial/, /espanol/la-selva/, /espanol/la-habana/), 2026-11-27.
//
// Load as a CLASSIC script, before the story's own script:
//   <script src="/js/story-tracking.js"></script>
//
// Why a separate file: each story reads its telemetry object once, synchronously, when its
// script runs (`const TM = ...`). The shared AuthCore and Telemetry are ES modules, which
// only run after every classic script, so a story reading window.Telemetry directly always
// got the console stub. This gives the story a stand-in (StoryTrack.TM) with the real
// Telemetry API that queues every call, loads the two modules the way the simulations do,
// and replays the queue in order once they are ready. Nothing in the story changes shape.
//
// It also owns the three things a story needs from Firestore, so both stories do them the
// same way:
//   - saveProgress(slug, data): the student's own module_progress/{slug} (resume, the
//     dashboard's In progress pill). Undefined values are dropped (Firestore rejects them).
//   - loadProgress(slug): read it back on page load, for resume.
//   - logCompletion(gameName, fields): one game_scores doc per finished playthrough,
//     { gameName, completed: true, score, ... }, the record the dashboard's Done pill and
//     Mission Control's roster read. It also opens the end-of-story rating box
//     (/js/story-rating.js, loaded from here) on the story's final screen, and then the corner
//     card (/js/rating-prompt.js askOnStory, AA-120): one rating, two places to give it.
//   - markRated(slug): merges ONLY `rated: true` into module_progress/{slug} once the
//     student's first star is saved (RT3), so a replay shows the thanks line. Resume state is untouched.
//
// PRIVACY. Nothing here reads or writes a name or any class-vote counts: a story passes only
// fixed answer keys, indexes and 0/1 scores. No typed text at all: the rating box is stars only
// (/js/story-rating.js), and the start screen's name is never sent. No Google Analytics, no
// cookies, no third-party script: the only network calls are this site's own Firebase.
(function () {
    var METHODS = ['init', 'plan', 'step', 'choice', 'complete', 'summary', 'track', 'restart'];
    var queue = [];
    var real = null;
    var debug = null;
    var resolveReady;
    var ready = new Promise(function (r) { resolveReady = r; });

    // STEP PROGRESS (AA-23, 2026-11-28). The dashboard's "N of M scenes" bar reads `step` (the
    // furthest step() reached on this page) and `stepsTotal` (from init/plan) off the student's
    // own module_progress/{slug}. Nothing new is collected: these are the same numbers
    // Telemetry already puts on the session doc (maxStep / stepsTotal). They are merged into
    // every saveProgress, and also written on their own when the step advances (merge, at most
    // once per 10 s). A step-only write carries ONLY step and stepsTotal, so it never touches
    // the story's resume `state` (tests/story-tracking.test.mjs holds this). Step 1 is "the page
    // opened", not progress, so it is never written on its own.
    // classMode: the story says it is being played as a class (summary/complete carry
    // mode: 'class' once the class vote is opened). The rating box stays hidden then.
    var prog = { slug: '', step: 0, stepsTotal: null, classMode: false };
    var STEP_EVERY_MS = 10000;
    var lastStepWrite = 0;
    var stepTimer = null;
    function track(name, a) {
        if (name === 'init' && a && typeof a === 'object') {
            if (a.module) prog.slug = String(a.module);
            if (typeof a.stepsTotal === 'number' && a.stepsTotal > 0) prog.stepsTotal = a.stepsTotal;
        } else if (name === 'plan') {
            if (typeof a === 'number' && a > 0) prog.stepsTotal = a;
        } else if (name === 'step') {
            if (typeof a === 'number' && isFinite(a) && a > prog.step) { prog.step = Math.floor(a); scheduleStep(); }
        } else if (name === 'summary') {
            if (a && a.mode === 'class') prog.classMode = true;
        } else if (name === 'complete') {
            if (prog.stepsTotal && prog.step < prog.stepsTotal) prog.step = prog.stepsTotal;
            if (a && a.summary && a.summary.mode === 'class') prog.classMode = true;
        } else if (name === 'restart') {
            prog.step = 0;
            prog.classMode = false;
        }
    }
    function stepFields() {
        var f = {};
        if (prog.step > 0) f.step = prog.step;
        if (prog.stepsTotal) f.stepsTotal = prog.stepsTotal;
        return f;
    }
    // holdSteps(true): the page writes `step` itself, with everything else, once it has read the student's saved
    // place (La Habana V2, which must not write over a finished V1, AA-267). Off unless a page asks.
    var stepsHeld = false;
    function holdSteps(on) { stepsHeld = !!on; }
    function scheduleStep() {
        if (stepsHeld || !prog.slug || prog.step < 2 || stepTimer) return;
        var wait = Math.max(0, lastStepWrite + STEP_EVERY_MS - Date.now());
        stepTimer = setTimeout(flushStep, wait);
    }
    function flushStep() {
        if (stepTimer) { clearTimeout(stepTimer); stepTimer = null; }
        if (!prog.slug || prog.step < 2) return;
        lastStepWrite = Date.now();
        write(prog.slug, stepFields());
    }
    // A step reached in the last few seconds before the tab closes is still written.
    try { window.addEventListener('pagehide', function () { if (stepTimer) flushStep(); }); } catch (e) { /* ignore */ }

    function call(name, args) {
        try { track(name, args[0]); } catch (e) { /* never block the story */ }
        if (debug) { try { debug(name, args[0]); } catch (e) { /* ignore */ } }
        if (real) {
            try { return real[name] && real[name].apply(real, args); } catch (e) { return undefined; }
        }
        if (!LOOK) queue.push([name, args]);
        return undefined;
    }
    var TM = {};
    METHODS.forEach(function (name) {
        TM[name] = function () { return call(name, Array.prototype.slice.call(arguments)); };
    });

    // LOOK INSIDE (/js/open-view.js): no sign-in, no session, no events. The two modules never load, so nothing can be sent.
    var LOOK = !!(window.AgOpen && window.AgOpen.look);
    if (!LOOK) ['/js/auth-core.js', '/js/telemetry.js'].forEach(function (src) {
        var s = document.createElement('script');
        s.type = 'module'; s.src = src; s.async = false;
        document.head.appendChild(s);
    });
    // The end-of-story rating box (a classic script: it only defines window.StoryRating), after
    // the one rating standard it saves through (/js/rating-core.js, AA-119). In order.
    ['/js/rating-core.js', '/js/story-rating.js'].forEach(function (src) {
        var s = document.createElement('script');
        s.src = src; s.async = false;
        document.head.appendChild(s);
    });

    var tries = 0;
    (function poll() {
        if (LOOK) { queue = []; resolveReady(null); return; }
        if (window.Telemetry && window.AuthCore) {
            real = window.Telemetry;
            var q = queue.splice(0);
            q.forEach(function (c) { try { real[c[0]].apply(real, c[1]); } catch (e) { /* ignore */ } });
            // The student's existing anonymous session (or a new one). A student who joined a
            // class keeps their uid, which is what lets their teacher read this visit.
            Promise.resolve(window.AuthCore.startSession ? window.AuthCore.startSession() : null)
                .then(function (user) { resolveReady(user ? window.AuthCore : null); })
                .catch(function () { resolveReady(null); });
            return;
        }
        // About 20 seconds. If the modules never load (offline, blocked), the story still
        // plays: every call stays in the queue and nothing is saved.
        if (++tries > 400) { resolveReady(null); return; }
        setTimeout(poll, 50);
    })();

    // PRESENTAR (Present mode, /js/story-presentar.js): a TEACHER is running the story for
    // the class on a projector. Their own progress and completion are not written (a class
    // session must never read as solo play, or resume next time), and nothing is read back.
    // What a presented session saves is one class-level document, written there.
    //
    // TEACHERS ONLY (2026-11-27, review of #97). The URL parameter alone turns nothing on:
    // a student who adds ?mode=presentar must not be able to skip their own tracking. The
    // mode is on only when the signed-in user is a teacher: a real (not anonymous) sign-in
    // whose own profile says role 'teacher', which firestore.rules lets nobody set without a
    // teacher sign-in and a class they own. For anyone else, and when sign-in or the profile
    // can't be read, the parameter is ignored and the story runs normally, tracked.
    // `presentar` is a promise for that answer; everything below waits for it.
    //
    // ONE PRESENT MODE (AA-60 VS2, 2026-12-19). Nothing turns the mode on by itself any more:
    // the hub default (<meta name="ag-presentar-default">) is gone. It is on when the link asks
    // (?mode=presentar, or #present as on The Dig), else, on a page that has the Present mode
    // button (/js/story-presentar.js sets StoryTrack.presentButton), when this teacher left it
    // on last time (/js/present-mode.js, localStorage ag-present). ?mode=solo always plays solo.
    // `teacher` is a promise for "a signed-in teacher account": the button renders only then.
    var AP = window.AgPresent || null;
    var ASK = AP ? AP.urlAsk(location) : (/[?&]mode=solo(&|$)/.test(location.search) ? 'off' : /[?&]mode=presentar(&|$)/.test(location.search) ? 'on' : null);
    var ASKED = ASK === 'on';
    var presentarInfo = { classCode: '', uid: '' };
    var api = {};
    var teacher = ready.then(function (core) {
        var user = core && core.auth && core.auth.currentUser;
        if (!user || user.isAnonymous || !core.getAccount) return false;
        return core.getAccount(user.uid).then(function (acct) {
            var is = !!acct && acct.role === 'teacher';
            if (is) {
                presentarInfo.uid = String(user.uid || '');
                if (acct.classroomCode) presentarInfo.classCode = String(acct.classroomCode);
            }
            return is;
        });
    }).catch(function () { return false; });
    // story-presentar.js is a classic script at the end of the page, so presentButton is only
    // known once the page is parsed. Sign-in can finish first (a fast or cached load), and
    // reading the flag then would ignore the teacher's remembered choice. Wait for the parse.
    var parsed = document.readyState === 'loading'
        ? new Promise(function (r) { document.addEventListener('DOMContentLoaded', r, { once: true }); })
        : Promise.resolve();
    var presentar = teacher.then(function (isTeacher) {
        if (!isTeacher || ASK === 'off') return false;
        if (ASKED) return true;
        return parsed.then(function () {
            return !!(api.presentButton && AP && AP.remembered(presentarInfo.uid) === true);
        });
    });

    function clean(data) {
        try { return JSON.parse(JSON.stringify(data || {})); } catch (e) { return {}; }
    }

    // The story's own fields always win: step/stepsTotal are added only where the story's data
    // does not already carry them, and nothing else is added.
    function saveProgress(slug, data) {
        var d = clean(data);
        if (!prog.slug) prog.slug = String(slug || '');
        if (String(slug) === prog.slug) {
            var f = stepFields();
            Object.keys(f).forEach(function (k) { if (d[k] === undefined) d[k] = f[k]; });
            if (stepTimer) { clearTimeout(stepTimer); stepTimer = null; }
            lastStepWrite = Date.now();
        }
        return write(slug, d);
    }

    function write(slug, d) {
        return presentar.then(function (on) {
            if (on) return undefined;
            return ready.then(function (core) {
                if (core && core.saveModuleProgress) return core.saveModuleProgress(slug, d);
                return undefined;
            });
        }).catch(function () { /* never block the story */ });
    }

    function loadProgress(slug) {
        return presentar.then(function (on) {
            if (on) return null;
            return ready.then(function (core) {
                return core && core.loadModuleProgress ? core.loadModuleProgress(slug) : null;
            });
        }).catch(function () { return null; });
    }

    function logCompletion(gameName, fields) {
        var f = clean(fields);
        offerRating(gameName);
        return presentar.then(function (on) {
            if (on) return undefined;
            return ready.then(function (core) {
                var user = core && core.auth && core.auth.currentUser;
                if (!user) return undefined;
                return import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js').then(function (fs) {
                    var sid = (real && real.sessionId) || ('story-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
                    var ref = fs.doc(core.db, 'artifacts', core.appId, 'users', user.uid, 'game_scores', sid);
                    var rec = { gameName: gameName, completed: true, lastUpdated: fs.serverTimestamp() };
                    Object.keys(f).forEach(function (k) { rec[k] = f[k]; });
                    rec.gameName = gameName; rec.completed = true;
                    return fs.setDoc(ref, rec, { merge: true });
                });
            });
        }).catch(function (e) { try { console.warn('[StoryTrack] completion write failed', e); } catch (_) { /* ignore */ } });
    }

    // THE RATING BOX (Prompt HF, 2026-12-07). Shown on the final screen right after the
    // completion is logged, never instead of it. Not in Presentar (the teacher's projector,
    // the same check as every write here) and not in class mode. A student who already rated
    // this story (their own module_progress says rated) gets the thanks line instead.
    function slugNow() {
        if (prog.slug) return prog.slug;
        var m = /\/espanol\/([a-z0-9-]+)/.exec((location && location.pathname) || '');
        return m ? m[1] : '';
    }
    function projected() {
        try {
            return document.documentElement.classList.contains('presentar') || document.body.classList.contains('presentar');
        } catch (e) { return false; }
    }
    function whenRatingLoaded() {
        return new Promise(function (resolve) {
            var n = 0;
            (function wait() {
                if (window.StoryRating) { resolve(window.StoryRating); return; }
                if (++n > 200) { resolve(null); return; }   // about 10 s
                setTimeout(wait, 50);
            })();
        });
    }
    var ratingOffered = false;
    // A page that asks for its own stars (Español, Level 1: /js/opina.js, docs/ratings.md): no box and no corner card here.
    function ownRating() { ratingOffered = true; }
    function offerRating(gameName) {
        if (ratingOffered) return Promise.resolve(false);
        ratingOffered = true;
        var slug = slugNow();
        // The save card (/js/save-offer.js) waits while the box is on its way (RT2), at most 10 s.
        var hold = (window.__agRatingPending = window.__agRatingPending || {});
        hold.story = Date.now() + 10000;
        function release(v) { hold.story = 0; return v; }
        return presentar.then(function (on) {
            if (on || prog.classMode || projected()) return false;
            // AA-119 (docs/ratings.md): never a signed-in teacher either (/js/rating-core.js askable).
            var ask = window.AgRating && window.AgRating.askable ? window.AgRating.askable() : Promise.resolve(true);
            return Promise.all([whenRatingLoaded(), loadProgress(slug), ask]).then(function (r) {
                var R = r[0], saved = r[1];
                if (!R || r[2] === false || prog.classMode || projected()) return false;
                var box = R.show({
                    slug: slug,
                    gameName: gameName,
                    rated: !!(saved && saved.rated === true),
                    // RT3 (AA-105): called on every star tap (debounced in
                    // AuthCore.saveCourseRating). Every call lands on the student's one course_feedback document for this story.
                    submit: function (rating) {
                        // `ready` is null when the page's session did not start; AuthCore, if it
                        // loaded at all, still tries (and reports a failure) rather than the
                        // rating vanishing here without a word (RT1, AA-101).
                        return ready.then(function (core) {
                            core = core || window.AuthCore;
                            var row = { gameName: gameName, rating: rating };
                            if (core && core.saveCourseRating) return core.saveCourseRating(row);
                            if (core && core.submitCourseFeedback) return core.submitCourseFeedback(row);
                            try { console.error('[StoryTrack] rating not saved: AuthCore did not load'); } catch (e) { /* ignore */ }
                            return false;
                        });
                    },
                    markRated: function () { return markRated(slug); },
                });
                // THE CORNER CARD (AA-120, docs/ratings.md): a moment later, the card the games
                // and sims ask with, unless the box was answered already (rated on an earlier
                // playthrough, or a star tapped meanwhile) or the class has taken over the screen.
                // The save card keeps waiting until the card has decided (`hold.story`), then for
                // the card itself while it is open.
                if (!box || answered(box)) return true;
                hold.story = Date.now() + 10000;
                return loadCard().then(function (C) {
                    if (!C || !C.askOnStory) return true;
                    return C.askOnStory({
                        gameName: gameName,
                        still: function () { return !prog.classMode && !projected() && !answered(box); },
                    }).then(function () { return true; }, function () { return true; });
                });
            });
        }).then(release, function () { return release(false); });
    }

    // The box is answered: a star saved there (data-ag-rated) or the thanks line showing.
    function answered(box) {
        try {
            var ask = box.querySelector('.sr-ask');
            return !ask || ask.hidden || ask.hasAttribute('data-ag-rated');
        } catch (e) { return true; }
    }
    // The corner card is an ES module (/js/rating-prompt.js). Never blocks the story.
    function loadCard() {
        try { return import('/js/rating-prompt.js').catch(function () { return null; }); } catch (e) { return Promise.resolve(null); }
    }

    // Only `rated`: never step, state or anything else the story resumes from.
    function markRated(slug) {
        return write(slug, { rated: true });
    }

    api.TM = TM;
    api.presentarAsked = ASKED;        // the link itself asks for the mode (?mode=presentar or #present)
    api.presentarInfo = presentarInfo; // { classCode, uid }: set once a teacher is confirmed
    api.teacher = teacher;             // Promise<boolean>: a signed-in teacher account
    api.presentar = presentar;         // Promise<boolean>: true only for a signed-in teacher with the mode on
    api.presentButton = false;         // /js/story-presentar.js sets it: this page has the Present mode button
    api.ready = ready;
    api.setDebug = function (fn) { debug = typeof fn === 'function' ? fn : null; };
    api.holdSteps = holdSteps;
    api.saveProgress = saveProgress;
    api.loadProgress = loadProgress;
    api.logCompletion = logCompletion;
    api.markRated = markRated;
    api.offerRating = offerRating;
    api.ownRating = ownRating;
    window.StoryTrack = api;
})();
