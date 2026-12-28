// TEACH IT LIVE, for a scrolling lab (AA-189, TL2, 2026-12-24): what sits between a v2 Digital
// Decisions lab and the live kit (/js/live-board.js, /js/live-seat.js; docs/live-kit.md).
// Styles: ./lab-live.css. Privacy & Security is the first lab; the three
// Real World Ready labs share one cfg (/jsh/real-world-ready-lab/rwr-live.js); the others hand it their own.
//
// The Dig already is a board with a panel. A lab is a page that scrolls, so this file adds the parts
// a lab doesn't have: the board itself (a picture side and a panel side, over the page), the
// "Teach it live" button on the start card (or at the top, `data-teach-spot`, in a lab with no voice and
// so no start card), the Home pop-up and the Menu, a student's seat, and
// their saved place, read before anything is written over it.
//
//   <script src="/jsh/shared/lab-live.js"></script>     in <head>: a student's page never flashes
//   window.LabLive.init(cfg)                            once the lab is on the page
//
// cfg:
//   id, name           the registry's
//   lesson             the kit's words, stops() and order() (docs/live-kit.md)
//   scene(phase, stop) the picture side, as HTML; '' for a full-width panel
//   before(stop, scene, ready)   optional: a stop with something to tap first; wire it, call ready() when done
//   film(group)        { body, next }: Case 1 on the board, and the words on its button
//   lesson.groups      optional: the lesson's own levels. The teacher picks one before the lobby, and scene() and film()
//                      are told which; `lesson.firstGroup()` says which one is ticked first (AA-255)
//   debrief(counts)    the lab's ending, as HTML
//   tryBoard(stop, scene)   optional: the stop's "their turn" step, drawn on the picture side (AA-282)
//   local              optional: a teacher with no class (or nobody signed in) still gets the board, with raised hands
//   lang               optional: the board's and the seat's language, when the page around them is in another (AA-268)
//   lazy               optional: read the teacher's classes when a class is started, not when the page opens
//   opened(r)          optional: the board is up for the lesson r.group
//   voice              the lab's Voice. A `.jodi[data-auto="1"]` row plays by itself on the board, in order
//   begin()            the page as it opens with nobody live (the start card, on a fresh start)
//   clear()            close the start card and any pop-up
//   place(data)        a seated student's saved place has been read (null: there is none)
//   savePlace(r), solo(r), pause()   as in the kit
//
// What the page asks: LabLive.joined (opened at #live=CODE), LabLive.placed (their place is read, so
// saving is safe), LabLive.holds() (the page must stay quiet: no start card, no scrolling, no
// voice), LabLive.at(caseNumber) (where a student working alone is now), LabLive.start(group, ok) (start one lesson).
(function () {
    if (window.LabLive) return;
    var HASH = /^#(live|teach)(?:=([A-Za-z0-9_-]{1,64}))?$/.exec(location.hash || '');
    var SEAT_AT = HASH && HASH[1] === 'live' && HASH[2] ? HASH[2].toUpperCase() : '';
    var root = document.documentElement;
    var cfg = null, lesson = null, uid = '', classes = [], seat = { pace: function () {} };
    // mode: '' the lab as it always is | 'opening' #teach, finding their class | 'board' | 'seat' | 'solo'
    var mode = SEAT_AT ? 'seat' : HASH && HASH[1] === 'teach' ? 'opening' : '';
    if (SEAT_AT) root.classList.add('lk-seated');

    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    async function core() { for (var n = 0; n < 300; n++) { if (window.AuthCore) return window.AuthCore; await sleep(50); } throw new Error('auth-core did not load'); }

    // ── THE BOARD ──────────────────────────────────────────────────────────────────
    var B = null, shown = '', quiet = false, wasOn = false, group = '';
    function build() {
        if (B) return;
        var el = document.createElement('div');
        el.className = 'll-board'; el.id = 'll-board'; el.hidden = true;
        if (cfg.lang) el.lang = cfg.lang;
        el.innerHTML = '<header class="ll-bar"><b class="ll-name">' + esc(cfg.name) + '</b>'
            + '<button type="button" class="ll-voice" id="ll-voice" aria-pressed="false" hidden>Jodi reads out loud: <span></span></button><div class="ll-ctl" id="ll-ctl"></div></header>'
            + '<main class="ll-main"><section class="ll-scene" id="ll-scene" tabindex="0" aria-label="The story"></section>'
            + '<section class="panel ll-panel" aria-label="The class"><div class="ll-body" id="ll-body" tabindex="0" role="group" aria-label="What to do now"></div><div class="pfoot ll-foot" id="ll-foot"></div></section></main>'
            + '<p class="sr" id="ll-say" role="status" aria-live="polite"></p>';
        document.body.appendChild(el);
        B = { el: el, scene: $('#ll-scene', el), body: $('#ll-body', el), foot: $('#ll-foot', el), bar: $('#ll-ctl', el), say: $('#ll-say', el), voice: $('#ll-voice', el) };
        B.voice.addEventListener('click', function () { cfg.voice.set(!cfg.voice.on); drawVoice(); if (cfg.voice.on) play(el); });
        // Calls opened one at a time; the wrap-up shows once every one is open.
        el.addEventListener('toggle', function (e) { var w = e.target.closest && e.target.closest('[data-walk]'); if (w) walked(w); }, true);
        el.addEventListener('click', function (e) {
            var all = e.target.closest('[data-open-all]');
            if (all) { var w = $('[data-walk]', all.closest('section')); $$('details', w).forEach(function (d) { d.open = true; }); $('summary', w).focus(); }
        });
    }
    function walked(w) {
        var box = w.closest('section'), after = $('[data-after]', box), all = $('[data-open-all]', box);
        if (!after || !after.hidden || $$('details', w).some(function (d) { return !d.open; })) return;
        after.hidden = false; if (all) all.hidden = true;
        play(after);
    }
    function drawVoice() { B.voice.hidden = !cfg.voice.available; B.voice.setAttribute('aria-pressed', String(cfg.voice.on)); $('span', B.voice).textContent = cfg.voice.on ? 'on' : 'off'; }
    // Jodi's rows that play by themselves, in their order. The voice is only ever on the board.
    function play(where) {
        cfg.voice.stop();
        $$('.jodi[data-auto]', where).filter(function (r) { return !r.closest('[hidden]'); })
            .sort(function (a, b) { return a.dataset.auto - b.dataset.auto; }).forEach(function (r) { cfg.voice.queue(r); });
    }
    function up() {
        build();
        if (mode !== 'board') { wasOn = cfg.voice.on; cfg.voice.stop(); cfg.voice.set(cfg.voice.saved() !== 'read'); }
        mode = 'board'; cfg.clear();
        B.el.hidden = false; root.classList.add('lk-live'); drawVoice(); window.scrollTo(0, 0);
    }
    function scene(phase, stop) {
        // The vote, the answers and the talk share one picture, so it stays put.
        var key = stop ? (phase === 'rock' || phase === 'before' || phase === 'try' ? phase + '|' : 'ask|') + stop.id : phase, fresh = key !== shown;
        if (fresh || phase === 'debrief') {
            shown = key;
            var html = cfg.scene(phase, stop, group);
            B.scene.innerHTML = html; B.scene.scrollTop = 0;
            B.el.classList.toggle('ll-wide', !html); B.el.classList.toggle('ll-answer', phase === 'rock');
            // After a reload the class is mid-Case: Jodi doesn't start over by herself.
            if (quiet) cfg.voice.stop(); else play(B.el);
        } else cfg.voice.stop();
        quiet = false;
        setTimeout(function () {
            // On a phone the two sides are one column: a new picture from its top, else straight to the panel.
            var main = $('.ll-main', B.el); main.scrollTop = fresh ? 0 : B.body.offsetTop - main.offsetTop;
            // The button just pressed is gone: keep the keyboard on the board.
            if (mode === 'board' && (!document.activeElement || document.activeElement === document.body)) B.body.focus({ preventScroll: true });
        }, 0);
    }

    // ── THE LESSON THE KIT GETS ────────────────────────────────────────────────────
    function makeLesson() {
        lesson = Object.assign({ id: cfg.id, name: cfg.name, groups: [], groupAsk: '' }, cfg.lesson, {
            enter: function (what) { if (SEAT_AT) return; up(); if (what === 'setup') { shown = ''; scene('lobby'); } },
            resume: function (r) { shown = ''; quiet = !!r.run; group = r.group || ''; if (cfg.opened) cfg.opened(r); },
            remember: function (code) { history.replaceState(null, '', location.pathname + location.search + '#teach=' + code); },
            leave: function () {
                cfg.voice.stop(); cfg.voice.set(wasOn);
                B.el.hidden = true; B.body.innerHTML = B.foot.innerHTML = B.scene.innerHTML = ''; shown = '';
                root.classList.remove('lk-live');
                history.replaceState(null, '', location.pathname + location.search);
                mode = ''; cfg.begin(); if (!cfg.lazy) find();
            },
            say: function (t) { B.say.textContent = t; },
            film: function (done) {
                var f = cfg.film(group);
                B.body.innerHTML = f.body;
                B.foot.innerHTML = '<button class="lk-cta" id="ll-film-go" type="button">' + esc(f.next) + '</button>';
                $('#ll-film-go').onclick = done;
                scene('film');
            },
            scene: scene,
            before: function (s, ready) { cfg.before(s, B.scene, ready, { body: B.body, foot: B.foot }); },
            tryBoard: function (s) { cfg.tryBoard(s, B.scene); },
            debrief: cfg.debrief,
            // Play the class's top line on (docs/live-kit.md): the lesson draws the picture side too.
            playOn: cfg.lesson && cfg.lesson.playOn ? function (o) { shown = ''; cfg.lesson.playOn(Object.assign({ scene: function (html) { B.scene.innerHTML = html; B.scene.scrollTop = 0; $('.ll-main', B.el).scrollTop = 0; } }, o)); } : undefined,
            savePlace: cfg.savePlace,
            solo: function (r) { root.classList.remove('lk-seated'); mode = r ? 'solo' : ''; if (r) cfg.solo(r); else cfg.begin(); },
            pause: function () { mode = 'seat'; root.classList.add('lk-seated'); cfg.pause(); window.scrollTo(0, 0); },
        });
    }

    // ── A TEACHER ──────────────────────────────────────────────────────────────────
    // Only a signed-in teacher with a class ever sees the button (and only where the lesson's switch,
    // PRODUCTION_TEACH_LIVE in /js/site-config.js, is on).
    var PLACES = [['#start .start-opts', 'afterend', 'cont ll-start'], ['[data-teach-spot]', 'beforeend', 'll-top'], ['#system-menu-modal .m-list', 'afterbegin', 'm-btn'], ['#case-menu-more .m-list', 'afterbegin', 'm-btn']];
    function buttons() {
        $$('[data-teach-live]').forEach(function (b) { b.remove(); });
        if (!classes.length) return;
        var back = classes.some(function (c) { return c.live; }) ? 'Back to your live class' : '';
        PLACES.forEach(function (p) {
            var at = $(p[0]);
            // A spot can bring its own words and its page's own button style: data-teach-spot="Teach Week 1 live" data-teach-class="b w".
            if (at) at.insertAdjacentHTML(p[1], '<button type="button" class="' + (at.dataset.teachClass || p[2]) + '" data-teach-live>' + esc(back || at.dataset.teachSpot || 'Teach it live') + (p[2] === 'm-btn' ? ' <span aria-hidden="true">→</span>' : '') + '</button>');
        });
    }
    // `to`: the lesson she is on (AA-282). Never asked for again, and a class still live in another one is named first.
    function teach(code, to) {
        build(); lesson.host = { body: B.body, foot: B.foot, bar: B.bar };
        return import('/js/live-board.js').then(function (m) {
            if (!classes.length) {
                if (!cfg.local) return undefined;
                return to ? m.openBoard(lesson, { uid: '', code: '', group: to, local: true }) : m.setUpBoard(lesson, { uid: '', classes: [], group: lesson.firstGroup(), askGroup: true, local: true });
            }
            if (to) {
                var on = classes.filter(function (c) { return c.live && c.group === to; })[0], one = classes.length === 1 && !classes[0].live ? classes[0] : null;
                return on || one ? m.openBoard(lesson, { uid: uid, code: (on || one).code, group: to }) : m.setUpBoard(lesson, { uid: uid, classes: classes, group: to, askGroup: false });
            }
            var now = classes.filter(function (c) { return c.live; });
            var at = code ? now.filter(function (c) { return c.code === code; })[0] : now.length === 1 && classes.length === 1 ? now[0] : null;
            var levels = !!lesson.sections || lesson.groups.length > 0, first = levels ? (lesson.firstGroup ? lesson.firstGroup() : lesson.groups[0][0]) : '';
            if (at || (classes.length === 1 && !levels)) return m.openBoard(lesson, { uid: uid, code: (at || classes[0]).code, group: '' });
            return m.setUpBoard(lesson, { uid: uid, classes: classes, group: first, askGroup: levels });
        });
    }
    async function find(ask) {
        var me = await window.AgPresent.teacher(await core());
        // After Back or End class the ones she has stay until the new ones are in: a press meanwhile would find none and do nothing.
        if (!me || !window.AG_CONFIG || !window.AG_CONFIG.teachLiveFor(window.AuthCore.auth.currentUser, cfg.id)) { classes = []; return false; }
        uid = me.uid;
        classes = await (await import('/js/live-board.js')).myLiveClasses(uid, cfg.id);
        buttons();
        if (!ask || !classes.length || mode !== 'opening') return false;
        await teach((HASH[2] || '').toUpperCase());
        return true;
    }

    // ── A STUDENT ──────────────────────────────────────────────────────────────────
    // Read here, not with loadModuleProgress: a failed read must not look like "nothing saved" and be
    // written over. It keeps trying; until then the lab saves nothing.
    async function readPlace() {
        for (;;) {
            try {
                var c = await core(); await c.anonymousSessionOnly();
                var fs = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
                var snap = await fs.getDoc(fs.doc(c.db, 'artifacts', c.appId, 'users', c.auth.currentUser.uid, 'module_progress', cfg.id));
                api.placed = true;
                await cfg.place(snap.exists() ? snap.data() : null);
                return;
            } catch (e) { if (api.placed) { console.warn('[lab-live] saved place not used', e); return; } console.warn('[lab-live] saved place not read yet', e && e.code); await sleep(3000); }
        }
    }
    async function sit() {
        try {
            await core();
            var m = await import('/js/live-seat.js');
            seat = m.takeSeat(lesson, { code: SEAT_AT, lang: cfg.lang });
        } catch (e) { console.warn('[lab-live] live kit not loaded', e); root.classList.remove('lk-seated'); mode = 'solo'; cfg.begin(); }
    }

    var api = window.LabLive = {
        joined: !!SEAT_AT, placed: false, whenPlaced: null,
        holds: function () { return mode !== '' && mode !== 'solo'; },
        alone: function () { return mode === 'solo'; },
        // Case numbers are 1-based. The live record's words for it are The Dig's: 'mesa' is "on the last one".
        // Start one lesson, or '' to pick it. ok() is asked last: false means they left while the classes were read.
        start: async function (to, ok) {
            mode = 'opening';
            await find(false).catch(function (e) { console.warn('[lab-live] classes not read', e && (e.code || e)); });
            if (ok && !ok()) { if (mode === 'opening') mode = ''; return; }
            await teach('', to);
        },
        at: function (n, last) { if (SEAT_AT) seat.pace(n > last ? 'done' : n === last ? 'mesa' : 'cases'); },
        voiceReady: function () { if (B && mode === 'board') drawVoice(); },
        init: function (c) {
            cfg = c; makeLesson();
            if (SEAT_AT) { api.whenPlaced = readPlace(); sit(); return; }
            document.addEventListener('click', function (e) {
                if (!e.target.closest('[data-teach-live]')) return;
                teach('').catch(function (x) { console.warn('[lab-live] live kit not loaded', x); });
            });
            if (cfg.lazy && mode !== 'opening') return;
            find(mode === 'opening').catch(function (e) { console.warn('[lab-live] classes not read', e && (e.code || e)); return false; })
                .then(function (opened) { if (opened || mode !== 'opening') return undefined; if (cfg.local) return teach(''); mode = ''; cfg.begin(); return undefined; });
        },
    };
})();
