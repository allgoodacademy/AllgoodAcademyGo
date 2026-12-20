// THE LAB END SCREEN (RT2, AA-102, 2026-12-11): one piece for the four v2 Digital Decisions
// labs (Privacy & Security, Digital Citizenship, Professional Brand, Social Intelligence) and,
// since AID1 (AA-106), the four AI Decisions labs, whose last Case is Case 6 (the ids below
// keep their case7- names: they are the shared box's ids, not a Case number),
// the way /js/story-rating.js serves every Español story. Styles: ./lab-end.css.
//
// Why it exists: RT1 (AA-101) found the labs' stars 60–320 px below the fold on Case 7, under
// Jodi's debrief and the takeaways, so students finished and never saw them. Each lab carried
// its own copy of the box. Now Case 7 opens with a compact "done" line and the rating box, and
// the lab's own ending (Jodi's debrief, the takeaways) follows it:
//
//   <section id="page-7">  kicker, h2
//     <div class="lab-end" data-lab-end></div>        ← done line + rating box (this file)
//     <div id="c7-jodi"></div>, the takeaway cards     ← the lab's own ending, unchanged
//     <div data-lab-end-nav></div>                     ← Back to the Lab Pack / the Challenge
//
// THE BOX is the lessons' box: "How was this one? (optional)", five stars, an optional
// comment, "Send comment" once a star is picked (Enter sends, Shift+Enter is a new line), then
// "Thanks! That helps us make the next one better." The ids are the ones the labs always had
// (#case7-rating, #stars, #case7-feedback-text, #case7-submit-btn, #case7-thanks).
//
// WHAT IT SAVES (RT3, AA-105; through /js/rating-core.js since AA-119, the one rating standard
// in docs/ratings.md, so load that first): a star tap saves at once, through AuthCore.saveCourseRating
// (about 600 ms of debounce, so a quick 4 → 5 is one write; leaving the page sends it), onto
// the student's ONE course_feedback document for this lab; changing the star saves again on
// the same document. After the first save, "Saved. Change it anytime." is announced once
// (#case7-saved, aria-live polite); focus does not move. "Send comment" saves the comment onto
// that same document. `rated` is merged into the student's own module_progress/{lab} on the
// first save. No new field. Completion is NOT logged here: each lab logs it on reaching
// Case 7 (advanceFromPage), rated or not (scripts/check-invariants.js, "completion").
//
// RESTART: a lab's restartModule() rebuilds everything inside <main id="lab"> from the HTML it
// kept at load, so this file renders its markup synchronously in init() (before the lab keeps
// that copy), never attaches a listener to an element inside #lab (clicks and keys are handled
// on the document), and the lab calls LabEnd.reset() after a restart.
//
// The save card (/js/save-offer.js) waits while #case7-rating (data-ag-rating) is showing.
(function () {
    if (window.LabEnd) return;

    var STARS = [1, 2, 3, 4, 5].map(function (n) {
        return '<button type="button" data-star="' + n + '" aria-pressed="false" aria-label="' + n + ' star' + (n === 1 ? '' : 's') + '">★</button>';
    }).join('');

    function esc(s) {
        return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
    }

    function topHTML(cfg) {
        return ''
            + '<div class="le-done">'
            + '<span class="le-medal" aria-hidden="true"><svg class="lu" viewBox="0 0 24 24" data-icon="' + esc(cfg.icon) + '"></svg></span>'
            + '<h3>' + esc(cfg.title) + '</h3>'
            + '</div>'
            // SKILL BADGES (AA-141): /js/skill-finish.js fills this when the lab earns a skill.
            + '<div data-skill-finish hidden></div>'
            // RATING: optional. Insider → Feedback reads the comment (course_feedback.feedback).
            + '<div id="case7-rating" data-ag-rating>'
            + '<p class="rate-q" id="rate-q">How was this one? <span>(optional)</span></p>'
            + '<div class="stars" id="stars" role="group" aria-labelledby="rate-q">' + STARS + '</div>'
            + '<div class="rate-box">'
            + '<label for="case7-feedback-text">Anything you want to tell us? (optional)</label>'
            + '<textarea id="case7-feedback-text" rows="2" maxlength="1000"></textarea>'
            + '<button type="button" class="rate-send" id="case7-submit-btn" hidden>Send comment</button>'
            + '</div>'
            // Empty until the first save; then "Saved. Change it anytime." once (RT3).
            + '<p class="rate-saved" id="case7-saved" aria-live="polite"></p>'
            + '</div>'
            + '<p class="rate-thanks" id="case7-thanks" role="status" hidden>Thanks! That helps us make the next one better.</p>';
    }

    function navHTML(cfg) {
        return ''
            + '<div class="end-btns">'
            + '<button type="button" class="cont" data-lab-end-go="pack">Back to the Lab Pack →</button>'
            + '<button type="button" class="cont ghost" data-lab-end-go="challenge">' + esc(cfg.challengeLabel) + '</button>'
            + '</div>';
    }

    var cfg = null;
    var ctl = null;         // window.AgRating.create(): what a tap and Send do (rating-core.js)
    var picked = 0;
    var sent = false;       // the comment was sent: the thanks line took the box's place
    var $ = function (sel) { return document.querySelector(sel); };

    function pick(n) {
        picked = n;
        Array.prototype.forEach.call(document.querySelectorAll('#stars [data-star]'), function (b) {
            b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-star')) <= n));
        });
        var send = $('#case7-submit-btn');
        if (send) send.hidden = false;
        save(n);
    }

    // Every tap saves (debounced in AuthCore). The first save says so, once; rating-core.js
    // marks the lab rated in the student's own module_progress, the one place they can read back.
    function save(n) { if (ctl) ctl.pick(n); }
    function firstSave() {
        var line = $('#case7-saved');
        if (line && !sent) line.textContent = 'Saved. Change it anytime.';
        // Answered: the save card (/js/save-offer.js) may come once the box is off screen.
        var box = $('#case7-rating');
        if (box) box.setAttribute('data-ag-rated', '');
    }

    // After Send comment, the thank-you takes the box's place.
    function thank() {
        var thanks = $('#case7-thanks');
        if (!thanks || !thanks.hidden) return;
        var box = $('#case7-rating');
        if (box) box.hidden = true;
        thanks.hidden = false;
    }

    // Send comment: the comment (and the current star) onto the same document, now.
    function send() {
        if (!picked || sent) return;
        var text = $('#case7-feedback-text');
        var feedback = String((text && text.value) || '').slice(0, 1000);
        // course_feedback: Insider → Feedback shows the stars and this optional comment.
        // AuthCore reports its own failures (console + a telemetry `error` event).
        if (ctl) ctl.send(feedback);
        sent = true;
        thank();
    }

    function onClick(e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var star = t.closest('#stars [data-star]');
        if (star) { pick(Number(star.getAttribute('data-star'))); return; }
        if (t.closest('#case7-submit-btn')) { send(); return; }
        var go = t.closest('[data-lab-end-go]');
        if (go) {
            var to = go.getAttribute('data-lab-end-go');
            // Relative on purpose: an absolute production URL would throw a student off a
            // preview channel and onto the live site.
            if (to === 'pack') window.location.href = cfg.packUrl;
            else if (to === 'challenge') window.location.href = cfg.challengeUrl;
        }
    }
    function onKey(e) {
        if (e.key === 'Enter' && !e.shiftKey && e.target && e.target.id === 'case7-feedback-text') { e.preventDefault(); send(); }
    }

    // Never asked in Present mode or of a signed-in teacher (docs/ratings.md): the box is hidden.
    function notAsked() { if (window.AgRating && window.AgRating.hideUnlessAskable) window.AgRating.hideUnlessAskable($('#case7-rating')); }

    // opts: { moduleId, gameName, title, icon, packUrl?, challengeUrl?, challengeLabel? }
    // The three URL/label options default to the Digital Decisions pack; the AI Decisions labs
    // (AID1, AA-106) pass their own hub and Challenge.
    function init(opts) {
        if (cfg) return;
        cfg = {
            moduleId: opts.moduleId,
            gameName: opts.gameName,
            title: opts.title,
            icon: opts.icon,
            packUrl: opts.packUrl || '/jsh/digital-decisions-lab/',
            challengeUrl: opts.challengeUrl || '/educational-games/digital-decisions/',
            challengeLabel: opts.challengeLabel || 'Try the Digital Decisions Challenge',
        };
        if (window.AgRating) ctl = window.AgRating.create({ gameName: cfg.gameName, moduleId: cfg.moduleId, onFirstSave: firstSave });
        else { try { console.error('[LabEnd] /js/rating-core.js did not load: ratings will not save'); } catch (e) { /* ignore */ } }
        var top = $('[data-lab-end]');
        if (top) top.innerHTML = topHTML(cfg);
        var nav = $('[data-lab-end-nav]');
        if (nav) nav.innerHTML = navHTML(cfg);
        notAsked();
        document.addEventListener('click', onClick);
        document.addEventListener('keydown', onKey);
    }

    window.LabEnd = {
        init: init,
        // After restartModule(): the markup is back as it loaded; forget this run's stars.
        reset: function () { picked = 0; sent = false; if (ctl) ctl.reset(); notAsked(); },
        // A returning student who already rated this lab sees the thanks line instead.
        showRated: function () {
            var box = $('#case7-rating');
            var thanks = $('#case7-thanks');
            if (box) box.hidden = true;
            if (thanks) thanks.hidden = false;
        },
        get rated() { return !!(ctl && ctl.rated); },
        // For tests and the debrief: pick a star / send, exactly as a click would.
        pick: pick,
        send: send,
    };
})();
