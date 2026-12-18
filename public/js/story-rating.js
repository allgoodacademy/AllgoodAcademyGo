// The end-of-story rating box for the Español stories (Prompt HF, 2026-12-07).
//
// The same box the lessons end with (public/jsh/shared/lab-end.js, #case7-rating): "How was
// this one? (optional)", five stars, an optional comment, and a "Send comment" button that
// appears once a star is picked. Enter sends; Shift+Enter is a new line. After Send comment,
// "Thanks! That helps us make the next one better." takes its place.
//
// ONE FILE FOR EVERY STORY. /js/story-tracking.js loads it, and StoryTrack.logCompletion()
// opens it on the story's final screen, inside the page's <div data-story-rating></div>.
// A story the registry adds later gets it by loading story-tracking.js and having that div
// (tests/story-rating.test.mjs checks every registry story for both).
//
// WHO SEES IT. Not in Presentar (a teacher projecting the story) and not in class mode (the
// class vote was opened: S.mode 'class'); a projected class must not rate as one student.
// story-tracking.js decides both before calling show(). Since AA-119 a signed-in teacher is
// not asked either (/js/rating-core.js askable; the one standard, docs/ratings.md). A student whose own module_progress/{story} says `rated` sees the thanks
// line instead: that is per account, not per browser, so a second student on a shared
// Chromebook is asked too.
//
// WHAT IT SAVES (RT3, AA-105; through /js/rating-core.js since AA-119, the one rating standard in
// docs/ratings.md, which story-tracking.js loads first). A star tap saves at once (opts.submit → AuthCore.saveCourseRating,
// debounced about 600 ms so a quick 4 → 5 is one write, and sent on leaving the page) onto the
// student's ONE course_feedback document for this story; changing the star saves again on the
// same document, and "Send comment" adds the comment to it (firestore.rules #8). After the
// first save "Saved. Change it anytime." is announced once (aria-live polite) and focus stays
// where it is; `rated: true` is merged into the student's own module_progress/{story}, and
// nothing else there (StoryTrack.markRated). It is optional: completion was logged before the
// box ever shows.
// No name is read or sent by this file: the start screen's name never leaves the page.
//
// WHERE IT SITS (RT2, AA-102). In view on arrival: each story puts its mount right under the
// ending's first card (El Mundial and El Viaje: under the letter; La Habana: under Doña
// Caridad's goodbye; La selva: above the passport, where its own end scroll lands; El amanecer:
// over the Repaso result), above the passport and photos. Nothing scrolls the page for it.
// While the ask is showing (`data-ag-rating`), the save card (/js/save-offer.js) waits.
//
// THE CORNER CARD TOO (AA-120, 2026-12-18). story-tracking.js also opens the corner card
// (/js/rating-prompt.js askOnStory) a moment after this box shows, because no student had ever
// rated a story here. This box stays for the optional comment. One rating either way: both save
// to the same course_feedback document, and a star saved on the card shows here as saved with
// that star picked (AgRating.onSaved), so Send comment adds the comment to it. A box already
// answered (a star tapped, or rated earlier) keeps the card from opening.
(function () {
    if (window.StoryRating) return;

    var CSS = ''
        // Each story's own tokens: the dark teal (--teal-d in La selva / La Habana, --cyan2 in
        // El Viaje / El Mundial), its ink and its soft ink. Sizes and spacing are the lesson box's.
        + '.story-rating{--sr-accent:var(--teal-d,var(--cyan2,var(--color-teal-deep)));--sr-ink:var(--ink,var(--color-ink));'
        + '--sr-soft:var(--ink2,var(--dark,var(--color-ink-soft)));--sr-star-on:#A86F0A;--sr-border:var(--creamb,var(--color-cream-border));'
        + 'max-width:520px;margin:26px auto 0;background:var(--color-surface);color:var(--sr-ink);border-radius:16px;padding:6px 20px 18px;'
        + 'box-shadow:0 8px 24px rgba(0,0,0,.18);text-align:center;font-family:var(--font-ui,inherit);font-size:17px;line-height:1.5}'
        + '.story-rating[hidden],.story-rating [hidden]{display:none!important}'
        + '.story-rating .sr-q{color:var(--sr-soft);margin:14px 0 4px}'
        + '.story-rating .sr-q span{font-size:14px}'
        + '.story-rating .sr-stars{display:flex;justify-content:center;gap:4px;margin:6px 0 4px}'
        + '.story-rating .sr-stars button{border:none;background:none;font-size:32px;line-height:1;color:var(--sr-soft);padding:4px;min-width:44px;min-height:44px;cursor:pointer;border-radius:8px}'
        + '.story-rating .sr-stars button[aria-pressed="true"]{color:var(--sr-star-on)}'
        + '.story-rating .sr-box{max-width:460px;margin:8px auto 0}'
        + '.story-rating label{display:block;font-size:14px;color:var(--sr-soft);text-align:left;margin-bottom:4px}'
        + '.story-rating textarea{display:block;width:100%;box-sizing:border-box;border:1px solid var(--sr-border);border-radius:12px;padding:10px 12px;font:inherit;font-size:16px;resize:vertical;color:var(--sr-ink);background:var(--color-surface)}'
        + '.story-rating .sr-send{margin-top:10px;background:var(--sr-accent);color:var(--color-surface);border:none;border-radius:999px;padding:10px 22px;font:inherit;font-size:15px;font-weight:700;min-height:44px;cursor:pointer}'
        + '.story-rating .sr-thanks{color:var(--sr-accent);font-weight:700;margin:12px 0 0}'
        + '.story-rating .sr-saved{color:var(--sr-accent);font-size:14px;font-weight:700;margin:8px 0 0}.story-rating .sr-saved:empty{margin:0}'
        + '.story-rating button:focus-visible,.story-rating textarea:focus-visible,.story-rating .sr-thanks:focus-visible{outline:3px solid var(--sr-accent);outline-offset:2px}'
        + '.story-rating .sr-thanks:focus{outline:none}';

    function css() {
        if (document.getElementById('story-rating-css')) return;
        var s = document.createElement('style');
        s.id = 'story-rating-css';
        s.textContent = CSS;
        document.head.appendChild(s);
    }

    var STARS = [1, 2, 3, 4, 5].map(function (n) {
        return '<button type="button" data-star="' + n + '" aria-pressed="false" aria-label="' + n + ' star' + (n === 1 ? '' : 's') + '">★</button>';
    }).join('');

    var HTML = ''
        + '<div class="sr-ask" data-ag-rating>'
        + '<p class="sr-q" id="sr-q">How was this one? <span>(optional)</span></p>'
        + '<div class="sr-stars" role="group" aria-labelledby="sr-q">' + STARS + '</div>'
        + '<div class="sr-box">'
        + '<label for="sr-text">Anything you want to tell us? (optional)</label>'
        + '<textarea id="sr-text" rows="2" maxlength="1000"></textarea>'
        + '<button type="button" class="sr-send" hidden>Send comment</button>'
        + '</div>'
        // Empty until the first save; then "Saved. Change it anytime." once (RT3).
        + '<p class="sr-saved" aria-live="polite"></p>'
        + '</div>'
        + '<p class="sr-thanks" role="status" tabindex="-1" hidden>Thanks! That helps us make the next one better.</p>';

    // opts: { slug, gameName, rated, submit(rating, feedback), markRated() }
    function show(opts) {
        opts = opts || {};
        var mount = document.querySelector('[data-story-rating]');
        if (!mount || mount.querySelector('.story-rating')) return null;
        css();
        var box = document.createElement('div');
        box.className = 'story-rating';
        box.innerHTML = HTML;
        mount.appendChild(box);

        var ask = box.querySelector('.sr-ask');
        var thanks = box.querySelector('.sr-thanks');
        var send = box.querySelector('.sr-send');
        var text = box.querySelector('textarea');
        var stars = Array.prototype.slice.call(box.querySelectorAll('[data-star]'));
        var saved = box.querySelector('.sr-saved');
        var picked = 0;
        var sent = false;

        function done(focus) {
            ask.hidden = true;
            thanks.hidden = false;
            if (focus) { try { thanks.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
        }
        if (opts.rated) { done(false); return box; }   // rated on an earlier playthrough
        function paint(n) {
            stars.forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-star')) <= n)); });
        }

        // The first save: say so once, mark the story rated, and let the save card know the
        // box is answered (/js/save-offer.js, `data-ag-rated`).
        function firstSave() {
            if (!sent) saved.textContent = 'Saved. Change it anytime.';
            ask.setAttribute('data-ag-rated', '');
            try { if (opts.markRated) opts.markRated(); } catch (e) { /* ignore */ }
        }
        // What a tap and Send do: /js/rating-core.js, saving through the story's own submit
        // (story-tracking.js: AuthCore.saveCourseRating once the page's session is ready).
        var ctl = window.AgRating ? window.AgRating.create({
            gameName: opts.gameName,
            from: 'box',
            onFirstSave: firstSave,
            save: function (row, now) {
                try { return opts.submit ? opts.submit(row.rating, row.feedback, now) : false; } catch (e) { return false; }
            },
        }) : null;
        if (!ctl) { try { console.error('[StoryRating] /js/rating-core.js did not load: ratings will not save'); } catch (e) { /* ignore */ } }
        function pick(n) {
            picked = n;
            paint(n);
            send.hidden = false;
            if (ctl) ctl.pick(n);
        }
        // A star saved on the corner card (AA-120): picked and saved here too, nothing written again.
        if (ctl && window.AgRating.onSaved) {
            window.AgRating.onSaved(opts.gameName, 'box', function (n) {
                if (sent) return;
                picked = n;
                paint(n);
                send.hidden = false;
                ctl.adopt(n);
            });
        }
        function submit() {
            if (!picked || sent) return;
            sent = true;
            send.disabled = true;
            if (ctl) ctl.send(String(text.value || '').slice(0, 1000));
            done(true);
        }
        stars.forEach(function (b) { b.addEventListener('click', function () { pick(Number(b.getAttribute('data-star'))); }); });
        send.addEventListener('click', submit);
        text.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
        });
        return box;
    }

    window.StoryRating = { show: show };
})();
