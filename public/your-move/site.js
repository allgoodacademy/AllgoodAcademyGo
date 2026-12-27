/* YOUR MOVE (AA-262, YM1), the site around the game: who may open it, what is saved, what is sent, and Present mode.
   Loaded before game.js, which calls window.YMSite. The game itself is game.js.

   Nothing on this page can be typed. No score is kept or shown, and which move a student plays is never judged.

   EVENTS (first-party, stream 'your-move', docs/data-dictionary.md): sim_start, sim_round, sim_check, sim_finish and
   present_mode, with level numbers and item ids only, never words. A skill's evidence is `sim_check` with firstTry true: Round 4 of
   each level, Level 3 Round 1 and Level 5 Round 3. Which move, which dream, the day guessed, a move taken back and every
   round with help are never sent. */
(() => {
    const MOD = 'your-move', V = '1', LEVELS = [1, 2, 3, 4, 5], $ = (q) => document.querySelector(q);
    const ITEMS = ['l1-mine', 'l1-price', 'l2-price', 'l3-know', 'l3-ask', 'l4-block', 'l4-step', 'l4-plan', 'l5-news', 'l5-plan'];
    const SLUGS = ['the-hand', 'the-price', 'the-people', 'the-want', 'the-fall'];
    const ask = new URLSearchParams(location.search);
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

    /* ---------- sent ---------- */
    const TEL = { ready: false, q: [] };
    let present = false;
    function send(kind, name, meta) {
        if (present && name !== 'present_mode') return;   // a class on the board: nothing is recorded
        const e = { kind, name, meta: meta || {} };
        if (TEL.ready) dispatch(e); else TEL.q.push(e);
    }
    function dispatch(e) {
        const T = window.Telemetry;
        try { if (e.kind === 'track') T.track(e.name, e.meta); else if (e.kind === 'step') T.step(e.meta.step); else T.complete(e.meta); } catch (err) { /* never stops the game */ }
    }
    const track = (name, meta) => send('track', name, { sim: MOD, v: V, ...meta });

    /* ---------- saved ----------
       Finished levels follow a student to another device in their own module_progress document, the way The Dig saves
       (AA-180), with a copy on this device so the levels are marked before that answers.
         done   { level: 'Finished' }        its ending played, after its Round 4
         first  { item: [1 | 0, when] }      each item's first try, once, so a second play is never a second first try
       A level left in the middle starts again: nothing about the middle is kept. Nothing is read or saved for a teacher,
       signed in or looking around as a student, or in Present mode. */
    const KEY = 'aa_your_move';
    const S = { done: {}, first: {} }, NEW = { done: {}, first: {} }, PL = { ready: false, off: false, cloud: false, uid: '' };
    const done = {};   // { 1: 1 }: what the game shows. In Present mode it starts empty and is only for this class.
    let OLD = null, changed = () => {}, wrapped = false;
    function tidy(d) {
        const o = { done: {}, first: {} };
        if (!d || typeof d !== 'object') return o;
        for (const l of LEVELS) if ((d.done || {})[l]) o.done[l] = 'Finished';
        for (const k of ITEMS) { const f = (d.first || {})[k]; if (Array.isArray(f) && (f[0] === 0 || f[0] === 1) && Number(f[1]) > 0) o.first[k] = [f[0], Number(f[1])]; }
        return o;
    }
    // Two copies into one: a finished level stays finished, and the earliest first try stands.
    function join(a, b) {
        Object.assign(a.done, b.done);
        for (const k in b.first) if (!a.first[k] || b.first[k][1] < a.first[k][1]) a.first[k] = b.first[k];
        return a;
    }
    const count = () => LEVELS.filter((l) => S.done[l]).length;
    function show() { if (present) return; for (const l of LEVELS) if (S.done[l]) done[l] = 1; else delete done[l]; changed(); }
    function save() {
        if (PL.off || !PL.ready || present) return;
        const st = { done: S.done, first: S.first };
        try { localStorage.setItem(KEY, JSON.stringify({ u: PL.uid, ...st })); } catch (e) { /* storage blocked: the account still has it */ }
        if (PL.cloud) window.AuthCore.saveModuleProgress(MOD, { v: V, step: count(), stepsTotal: LEVELS.length, state: JSON.stringify(st), ...(count() === LEVELS.length ? { completed: true } : {}) });
    }
    function previewing() { try { return localStorage.getItem('ag_role') === 'teacher' && localStorage.getItem('ag_account') !== '1'; } catch (e) { return false; } }
    // Read here, not with loadModuleProgress: a failed read must not look like "nothing saved" and be written over.
    async function attach(user, account) {
        const c = window.AuthCore;
        try {
            if (!user) return found(null, '');
            if (previewing() || account.role === 'teacher') { PL.off = true; OLD = null; Object.assign(S, join(tidy(null), NEW)); return show(); }
            const fs = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
            const s = await fs.getDoc(fs.doc(c.db, 'artifacts', c.appId, 'users', user.uid, 'module_progress', MOD));
            let d = null;
            if (s.exists()) try { d = JSON.parse(s.data().state); } catch (e) { /* unreadable: this device's copy stands */ }
            PL.cloud = true;
            found(d, user.uid);
        } catch (e) { console.warn('[your-move] saved levels not read', e && e.code); found(null, PL.uid); }
    }
    // This device's copy belongs to whoever saved it. Another student's is dropped; one saved with no session is kept.
    function found(d, uid) {
        const mine = OLD && (!OLD.u || !uid || OLD.u === uid);
        Object.assign(S, join(join(tidy(d), tidy(mine ? OLD : null)), NEW));
        PL.uid = uid || (OLD && OLD.u) || '';
        PL.ready = true;
        if (Object.keys(S.done).length || Object.keys(S.first).length) save();
        show();
    }
    try { OLD = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { OLD = null; }
    if (OLD) { PL.uid = OLD.u || ''; Object.assign(S, tidy(OLD)); }
    // Every level finished: said once, after the last ending, so the star rating waits for the end of it.
    function wrap() { if (wrapped || !NEW.done[NEW.last] || count() < LEVELS.length) return; wrapped = true; send('complete', null, {}); }
    addEventListener('pagehide', wrap);

    /* ---------- where the student is ---------- */
    let at = { level: 0, round: 0, since: 0 }, from = 0;
    const YMSite = window.YMSite = {
        done,
        level: SLUGS.indexOf(ask.get('level')) + 1,
        testing: local || /^test(-|$)/i.test(ask.get('src') || ''),
        onChange(f) { changed = f; },
        /* A level opened, or a round of it reached. `from` is the level finished just before, 0 for none. */
        at(level, round, opening) {
            if (opening || level !== at.level) { at = { level, round: 0, since: Date.now() }; track('sim_start', { level, from, mode: 'solo' }); from = 0; }
            if (round && round !== at.round) { at.round = round; track('sim_round', { level, round }); }
        },
        table() { at = { level: 0, round: 0, since: 0 }; wrap(); },
        finish(level) {
            done[level] = 1;
            if (present) return;
            from = level;
            const again = !!S.done[level];
            S.done[level] = NEW.done[level] = 'Finished'; NEW.last = level;
            track('sim_finish', { level, replay: again, minutes: Math.max(1, Math.round((Date.now() - at.since) / 60000)) });
            save(); send('step', null, { step: count() }); changed();
        },
        /* One item's result. Only the first try ever is the first try; a later play is sent as such and counts toward nothing. */
        tried(item, ok) {
            if (present) return;
            const one = !S.first[item];
            if (one) { S.first[item] = NEW.first[item] = [ok ? 1 : 0, Date.now()]; save(); }
            track('sim_check', { item, match: ok ? 1 : 0, firstTry: one });
        },
        full() { if (present && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); },
    };

    // On a slow connection the table can be on screen before game.js is. A tap on a level then is kept, and game.js plays it.
    const keep = (e) => { YMSite.tapped = e.target.closest('#play,.lv') || YMSite.tapped; };
    document.addEventListener('click', keep);
    YMSite.here = () => { document.removeEventListener('click', keep); if (YMSite.tapped) YMSite.tapped.click(); };

    /* ---------- Present mode ----------
       The site's own (/js/present-mode.js): a signed-in teacher's button, or #present on the link. The films fill the
       screen, every choice waits for the class, and nothing is saved or sent. */
    let teacher = null;
    const buttons = document.querySelectorAll('.pres');
    function setPresent(on) {
        if (present === on) return;
        if (!on) present = false;
        track('present_mode', { on });
        present = on;
        for (const l of LEVELS) delete done[l];
        document.body.classList.toggle('present', on); document.documentElement.classList.toggle('present', on);
        buttons.forEach((b) => b.setAttribute('aria-pressed', on));
        if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
        if (on) changed(); else show();
    }
    buttons.forEach((b) => { b.onclick = () => { setPresent(!present); YMSite.full(); if (teacher) window.AgPresent.remember(teacher.uid, present); }; });

    async function begin() {
        const c = window.AuthCore;
        let user = null, account = {};
        try { await c.anonymousSessionOnly(); user = c.auth.currentUser; if (user) account = await c.getAccount(user.uid); } catch (e) { console.warn('[your-move] no session', e && e.code); }
        TEL.ready = true;
        try { window.Telemetry.init({ module: 'your-move', gameName: 'Your Move', stepsTotal: 5, stream: 'your-move' }); } catch (e) { /* the game plays on */ }
        TEL.q.splice(0).forEach(dispatch);
        attach(user, account);
        window.AgPresent.whenTeacher((t) => { teacher = t; buttons.forEach((b) => { b.hidden = false; }); if (window.AgPresent.decide(t.uid)) setPresent(true); });
    }
    (function up(n) {
        if (window.Telemetry && window.AuthCore) return begin();
        if (n < 300) return setTimeout(() => up(n + 1), 50);
        found(null, PL.uid);
    })(0);
})();
