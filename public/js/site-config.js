// SITE CONFIG: feature flags that differ between staging and production (2026-11-27).
//
// Load as a CLASSIC script, before anything that reads it:
//   <script src="/js/site-config.js"></script>
//
// One build is deployed to both the live site and the staging / preview channels, so a flag
// that is "on for staging, off for production" can only be decided by WHERE the page is being
// served. Production is off by default: a flag is on only for the hosts named below, so a new
// domain, a typo or an unexpected host can never turn a flag on by accident.
//
// ESPANOL_CHECKS_ON: Embarque → Aduana in the Español stories (the before / after check, the
// passport, the postcard prompt), and the growth view and postcard rubric in Mission Control.
// The founder (a fluent former Spanish teacher) reviewed the item bank
// (public/espanol/<story>/checks.json) on 2026-11-27 and turned it ON IN PRODUCTION for all
// students: PRODUCTION_ESPANOL_CHECKS is true. Setting it back to false restores the old
// behaviour (on only for staging, preview channels and local development).
//
// TEACH IT LIVE (AA-188, 2026-12-23): the switch for the live kit's button (docs/live-kit.md).
// PRODUCTION_TEACH_LIVE lists the lessons, by registry id, whose "Teach it live" every teacher
// sees on the live site. All six ON: five since 2026-12-24, What Did You Just Tell It? (AA-216)
// since 2026-12-25, each after a live check with browser students. One switch per lesson since
// AA-189, so a new lesson can pass its own live check first.
// A lesson that is false or not listed: the button is on for staging, previews and local work; on
// the live site only a UAT-TEST account or an admin sees it, and only after opening a page with
// ?live=preview (kept for the visit). The switch only hides the button: what anyone may read or
// write is firestore.rules.
//
// MISSION CONTROL (AA-217, 2026-12-26): PRODUCTION_MISSION_CONTROL is the look of the live board (the orbit
// frame, the track, "Mission complete" at the end) and the teacher's private view in Mission Control (#live),
// for every live lesson at once. On since 2026-12-26. false: on the live site everyone keeps the earlier board, and only a
// UAT-TEST account or an admin who opened a page with ?live=preview sees the new one.
//
// A LESSON THAT IS NOT OUT YET (AA-255): `hidden: true` on its registry row keeps it off every page. previewFor() is who
// sees it anyway, to test it: an admin or a UAT-TEST teacher who opened a page with ?live=preview, on any host.
//
// MY SKILLS VIEWS (AA-206, 2026-12-24): which views the My skills panel on student Home offers.
// Take one out of SKILL_VIEWS and its tab is gone; with one left, the tabs hide. The same everywhere.
//
// TRY IT AGAIN (AA-208, 2026-12-25): SECOND_TRIES offers a student one new question, on a later day,
// about a skill they missed. false: nothing is offered and the question file is never loaded. Badges
// already earned this way stay earned. The same everywhere.
(function () {
    var SECOND_TRIES = true;
    var SKILL_VIEWS = ['chart', 'growth', 'cards'];
    var PRODUCTION_ESPANOL_CHECKS = true;
    var PRODUCTION_TEACH_LIVE = { 'the-dig': true, 'privacy-security': true, 'reading-the-room': true, 'conflict-has-a-winner': true, 'money-as-a-skill': true, 'what-did-you-just-tell-it': true, 'talking-through-conflict': true, 'la-habana': true, 'la-selva': true, 'el-mundial': true, 'el-viaje': true, 'math-with-jodi': true, 'the-figure-it-out-fair': false, 'espanol-n1-u1': true };

    var PRODUCTION_MISSION_CONTROL = true;

    var host = '';
    try { host = String(window.location.hostname || '').toLowerCase(); } catch (e) { host = ''; }
    // allgood-academy--staging-xxxx.web.app and allgood-academy--pr123-xxxx.web.app are
    // Firebase Hosting channels; the live site is allgoodacademy.com and allgood-academy.web.app
    // (no "--"), which this does not match.
    var staging = /^allgood-academy--[a-z0-9-]+\.web\.app$/.test(host);
    var local = host === 'localhost' || host === '127.0.0.1';

    var CHECKS_ON = PRODUCTION_ESPANOL_CHECKS || staging || local;

    // ADMIN PREVIEW (2026-11-27). While the flag is off in production, the two admin accounts
    // can still look at Embarque / Aduana, the growth view and the rubric there, by adding
    // ?checks=preview to the page. BOTH are needed: the parameter does nothing for anyone
    // else, and an admin without it sees the site exactly as everyone does. The list is the
    // one firestore.rules trusts (isAllowlistedAdmin) and Insider uses; a unit test fails if
    // the three ever differ. The address must be verified, as the rules require. This only
    // decides what is SHOWN: what anyone can read or write is decided by firestore.rules.
    var ADMIN_EMAILS = ['balgood93@gmail.com', 'learning@allgoodacademy.com'];
    var previewAsked = false;
    try { previewAsked = /[?&]checks=preview(&|$)/.test(String(window.location.search || '')); } catch (e) { previewAsked = false; }
    function isAdmin(user) {
        return !!user && user.isAnonymous !== true && user.emailVerified === true
            && typeof user.email === 'string' && ADMIN_EMAILS.indexOf(user.email.toLowerCase()) >= 0;
    }

    var livePreview = false;
    try {
        if (/[?&]live=preview(&|$)/.test(String(window.location.search || ''))) window.sessionStorage.setItem('ag_live_preview', '1');
        livePreview = window.sessionStorage.getItem('ag_live_preview') === '1';
    } catch (e) { /* storage blocked: no preview */ }
    function isUatTeacher(user) { return !!user && user.isAnonymous !== true && /^uat-test[a-z0-9-]*@example\.com$/i.test(String(user.email || '')); }

    window.AG_CONFIG = Object.freeze({
        // Does THIS signed-in teacher see "Teach it live" on this lesson (its registry id)?
        teachLiveFor: function (user, lesson) { return PRODUCTION_TEACH_LIVE[lesson] === true || staging || local || (livePreview && (isAdmin(user) || isUatTeacher(user))); },
        // The Mission Control board and the teacher's private view, for THIS signed-in teacher?
        missionControlFor: function (user) { return PRODUCTION_MISSION_CONTROL || staging || local || (livePreview && (isAdmin(user) || isUatTeacher(user))); },
        previewFor: function (user) { return livePreview && (isAdmin(user) || isUatTeacher(user)); },
        staging: staging || local,
        SKILL_VIEWS: Object.freeze(SKILL_VIEWS),
        SECOND_TRIES: SECOND_TRIES,
        ESPANOL_CHECKS_ON: CHECKS_ON,
        // True only when ?checks=preview is on the URL. On its own it turns nothing on.
        checksPreviewAsked: previewAsked,
        // Should THIS signed-in user see the checks? Everyone where the flag is on; where it
        // is off, only an admin account that asked for the preview.
        espanolChecksFor: function (user) { return CHECKS_ON || (previewAsked && isAdmin(user)); },
    });
})();
