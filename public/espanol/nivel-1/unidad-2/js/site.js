/* ESPAÑOL, LEVEL 1, UNIT 2 (AA-268), the site around the unit: what is saved, what is sent, and the list of voice clips.
   Its own copy of Unit 1's js/site.js, with its own row, its own list of clips and three things Unit 1 has no use for: the wall of
   numbers (num), what was heard in each film (vid), and what it reads from Unit 1's row. Fix one, look at the other.
   Loaded before app.js, which reads window.N1.

   NEVER SAVED, NEVER SENT, NEVER LOGGED: the birthday a student picks (mifecha) and how old they say they are (they only say it, out
   loud). app.js never hands either to this file, and this file could not pass them on: only the fields in tidy() are saved, and
   only the fields in SEND are sent. tests/espanol-n1-u2.test.mjs and the walk hold both. Nothing is recorded and nothing on the
   page can be typed.

   SAVED: the student's own module_progress/espanol-n1-u2. Nothing is kept in the browser. There is no sign-in prompt.

   EVENTS (stream 'espanol', docs/data-dictionary.md): Unit 1's, and curso_video, a skip or a drag in a film (which film and which
   parts of it, never a word). Only `curso_check` with firstTry true, the checkpoint's one graded try, is evidence of a skill. */
(() => {
    const ID = 'espanol-n1-u2', NAME = 'Español, Level 1 · Unidad 2: Números y fechas', STOPS = 31, V = '1', UNIT1 = 'espanol-n1-u1';
    const MANIFEST = '/assets/audio/espanol/nivel-1-numeros/manifest.json';
    const ST = window.StoryTrack, TM = ST.TM;
    const DAYS = ['days', 'days2', 'days3', 'days4'], WORDS = ['w', 'w2', 'w3', 'w4'];
    const FILMS = ['v1', 'v2', 'v3', 'v4'];
    const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    const num = (x) => (Number.isFinite(x) ? x : 0);

    /* ---------- the student's place ----------
         done   { stop: 1 }              the 31 stops of the path
         days*  [date, …]                each week's practice days, on the student's own calendar
         w*     { word: { l, … } }       each week's practice words: how strong, when it is due
         first  { c1: [1 | 0, when] }    the checkpoint's one graded try of each question, once and for good
         cp     { can: 1 | 2 }           the passport page: right with no help, or on another try
         cans, par                       what the passport ticks, and a grown-up's "did it alone / with help"
         num    { 7: 1 }                 the numbers up on the wall: right on the first try
         vid    { v1: [0, 1, …] }        the parts of each film that were really heard, by position
         tr, hi, auto                    the traveler, the welcome seen, the story moving on by itself */
    const blank = () => ({ done: {}, miss: {}, cans: {}, par: {}, days: [], w: {}, days2: [], w2: {}, days3: [], w3: {}, days4: [], w4: {}, cp: {}, first: {}, ask: {}, num: {}, vid: {} });
    const P = blank();
    const short = (s) => typeof s === 'string' && /^[\wáéíóúñü]{1,16}$/i.test(s);
    // Only these fields, and only in these shapes, are ever saved or read back.
    function tidy(d) {
        const o = blank(); d = obj(d); delete o.miss;
        for (const k of ['done', 'cans', 'ask']) for (const i of Object.keys(obj(d[k]))) if (short(i) && d[k][i]) o[k][i] = 1;
        for (const i of Object.keys(obj(d.par))) if (short(i) && ['help', 'alone'].includes(d.par[i])) o.par[i] = d.par[i];
        for (const k of DAYS) o[k] = [...new Set((Array.isArray(d[k]) ? d[k] : []).filter((x) => typeof x === 'string' && Date.parse(x)))];
        for (const k of WORDS) for (const i of Object.keys(obj(d[k]))) if (short(i)) { const s = obj(d[k][i]); o[k][i] = {}; for (const f of ['l', 'due', 'gap', 'seen', 'n', 'ok', 'u', 'miss']) if (f in s) o[k][i][f] = num(s[f]); }
        for (const i of Object.keys(obj(d.first))) { const f = d.first[i]; if (short(i) && Array.isArray(f)) o.first[i] = [f[0] ? 1 : 0, num(f[1])]; }
        for (const i of Object.keys(obj(d.cp))) if (short(i)) o.cp[i] = d.cp[i] === 1 ? 1 : 2;
        for (let n = 0; n < 32; n++) if (obj(d.num)[n]) o.num[n] = 1;
        for (const f of FILMS) if (Array.isArray(obj(d.vid)[f])) o.vid[f] = [...new Set(d.vid[f])].filter((k) => Number.isInteger(k) && k >= 0 && k < 200);
        if (short(d.tr)) o.tr = d.tr;
        if (d.hi) o.hi = 1;
        if (d.auto === false) o.auto = false;
        return o;
    }
    // Another copy into P, in place (app.js holds its parts): a finished stop stays finished, a practice day stays done, the
    // word practiced more often wins, and the earliest first try stands. What was just chosen here beats what was saved.
    function join(d) {
        for (const k of ['done', 'cans', 'ask', 'num']) Object.assign(P[k], d[k]);
        for (const k in d.par) if (!(k in P.par)) P.par[k] = d.par[k];
        for (const k of DAYS) { const all = [...new Set([...P[k], ...d[k]])].sort((a, b) => Date.parse(a) - Date.parse(b)); P[k].splice(0, P[k].length, ...all); }
        for (const k of WORDS) for (const i in d[k]) if (!P[k][i] || num(d[k][i].n) > num(P[k][i].n)) P[k][i] = d[k][i];
        for (const i in d.first) if (!P.first[i] || d.first[i][1] < P.first[i][1]) P.first[i] = d.first[i];
        for (const i in d.cp) if (!P.cp[i]) P.cp[i] = d.cp[i];
        for (const f in d.vid) P.vid[f] = [...new Set([...(P.vid[f] || []), ...d.vid[f]])];
        for (const k of ['tr', 'hi', 'auto']) if (P[k] === undefined && d[k] !== undefined) P[k] = d[k];
    }
    /* A TEACHER, AND LOOK INSIDE (/js/open-view.js): every week is open, and looking around counts for nothing. Nothing is saved or
       sent, and the place goes back to what was really saved (`kept`) each time they come back to the path. */
    const OV = window.AgOpen; let kept = blank();
    const still = () => OV.quiet();
    const copy = (x) => JSON.parse(JSON.stringify(x));
    function put() {
        if (!still()) return;
        const k = copy(kept);
        for (const f in blank()) if (Array.isArray(P[f])) P[f].splice(0, P[f].length, ...(k[f] || [])); else { for (const i in P[f]) delete P[f][i]; Object.assign(P[f], k[f]); }
    }
    const count = () => Math.min(STOPS, Object.keys(P.done).length);

    let core = null, uid = '', read = false, dirty = false, timer = 0, busy = null, rated = false, going = null;
    /* Read here, not with loadModuleProgress: a failed read must not look like "nothing saved" and be written over. Until
       one read works nothing is written, and every save tries the read again first. */
    function fetchPlace() {
        return busy || (busy = (async () => {
            try {
                const user = core && core.auth.currentUser;
                if (!user) return false;
                const fs = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
                const row = (id) => fs.getDoc(fs.doc(core.db, 'artifacts', core.appId, 'users', user.uid, 'module_progress', id));
                // Unit 1's row is only read: the traveler they picked there, and whether they earned its stamp.
                const [s, one] = await Promise.all([row(ID), row(UNIT1).catch(() => null)]);
                if (s.exists()) { let d = null; try { d = JSON.parse(s.data().state); } catch (e) { /* unreadable: what is here stands */ } put(); join(tidy(d)); if (s.data().rated === true) { rated = true; P.ask.unit = 1; } }   // rated it before: not asked again
                if (one && one.exists()) { let d = {}; try { d = obj(JSON.parse(one.data().state)); } catch (e) { /* unreadable: they pick again */ } N1.u1.done = !!obj(d.done).cp; if (!P.tr && short(d.tr)) P.tr = d.tr; }
                uid = user.uid; read = true; kept = copy(tidy(P));
                return true;
            } catch (e) { console.warn('[unidad-2] saved place not read', e && e.code); return false; }
            finally { busy = null; }
        })());
    }
    async function write() {
        clearTimeout(timer); timer = 0;
        if (!core || !dirty) return;
        if (!OV.sure) await OV.settled;   // not before we know whose visit this is
        if (still()) { dirty = false; return; }
        if (!read && !(await fetchPlace())) return;
        const user = core.auth.currentUser;
        if (!user || user.uid !== uid) return;   // someone else signed in on this page: their place is not ours to write
        dirty = false;
        going = core.saveModuleProgress(ID, { v: V, step: count(), stepsTotal: STOPS, state: JSON.stringify(tidy(P)), ...(P.done.cp ? { finished: true } : {}) });
    }
    function save(now) { if (still()) return; dirty = true; if (now) write(); else if (!timer) timer = setTimeout(write, 1500); }

    /* ---------- sent ---------- */
    // The only fields that are ever sent. Anything else handed to track() is dropped here.
    const SEND = ['item', 'choice', 'match', 'firstTry', 'level', 'category', 'from', 'to', 'count', 'total'];
    function track(event, m = {}) {
        if (still()) return;
        const meta = {};
        for (const k of SEND) if (m[k] !== undefined) meta[k] = m[k];
        TM.track(event, meta);
    }

    /* ---------- what app.js calls ---------- */
    let open;
    const N1 = window.N1 = {
        P, save, track, put, moved() {}, open: OV.open, line: OV.line, link: OV.link, u1: { done: false }, teacher: ST.teacher,
        /* To Unit 1, once what is waiting is saved: leaving at once would cancel it. On a slow connection, a second and a half at most. */
        leave(url) { const go = () => { location.href = OV.link(url); }; Promise.race([write().then(() => going), new Promise((r) => setTimeout(r, 1500))]).then(go, go); },
        /* A checkpoint answer. Only the first try ever is the graded one; a second go is sent as such and counts toward nothing. */
        check(item, ok) {
            const one = !P.first[item];
            if (one) { P.first[item] = [ok ? 1 : 0, Date.now()]; save(true); }
            track('curso_check', { item, match: ok ? 1 : 0, firstTry: one });
        },
        stop() { save(true); if (!still()) TM.step(count()); },
        /* WHAT THEY THOUGHT (/js/opina.js, docs/ratings.md). Only Allgood Academy sees it: it goes beside the star ratings
           (AuthCore, course_feedback), never through track() or into the saved place, which a teacher can read. The place keeps
           only which were asked (P.ask). Nothing here holds a student up: app.js asks who may be
           asked as a piece starts, no answer in four seconds is a no, and a save is never waited for.
           Who is asked is the one rule every rating uses (AgRating.askable): never a teacher, never while presenting, never with
           activity tracking off. */
        askable() {
            const R = window.AgRating;
            if (OV.quiet()) return Promise.resolve(false);
            if (!R) return Promise.resolve(false);
            const may = Promise.all([R.askable(), ST.presentar]).then(([ok, presenting]) => ok && !presenting, () => false);
            return Promise.race([may, new Promise((r) => setTimeout(r, 4000, false))]);
        },
        like(item, v) { if (OV.quiet()) return; const c = core || window.AuthCore; if (c) c.saveThumb({ unit: ID, item, v }); },   // v: 1 thumb up, 0 thumb down
        rate({ n, kind, why }) { if (OV.quiet()) return;   // n: 1 to 5; kind: 'best' | 'fix'; why: up to two ids
            const c = core || window.AuthCore;
            if (!c) return;
            c.saveCourseRating({ gameName: NAME, rating: n, kind, why }).then((ok) => {
                if (!ok) return;
                const box = document.querySelector('#rate [data-ag-rating]');
                if (box) box.setAttribute('data-ag-rated', '');   // answered: the "Save your progress?" card may open
                if (!rated) { rated = true; ST.markRated(ID); }
            });
        },
        /* The stamp: said once, the first time. The stars under it are this page's own (app.js, estrellas). */
        finished() { if (still()) return; save(true); TM.complete({}); ST.logCompletion(NAME, { v: V }); },
        ready: new Promise((r) => { open = r; }),
    };

    OV.start(ST.teacher);
    OV.on(() => { put(); N1.moved(true); });
    ST.holdSteps(true);   // `step` is saved here, with everything else
    ST.ownRating();       // the thumbs and stars are /js/opina.js's: no star box and no corner card from story-tracking.js
    TM.init({ module: ID, stream: 'espanol', stepsTotal: STOPS });
    const clips = fetch(MANIFEST).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));   // no list: every line still shows its words
    const place = ST.ready.then((c) => { core = c; return c ? fetchPlace() : false; }).catch(() => false);
    // On a slow or blocked connection the course opens anyway, and the saved place joins in when it comes.
    let opened = false;
    Promise.all([clips, Promise.race([place, new Promise((r) => setTimeout(r, 6000))])]).then(([m]) => { opened = true; open(m); });
    place.then((ok) => { if (!ok) return; if (opened) N1.moved(); if (dirty) save(); });

    /* Leaving the tab saves what is waiting. Coming back to one left open reads the place again first: a practice day done
       on another device since then is not written over. */
    let away = 0;
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) { away = Date.now(); write(); } else if (away && Date.now() - away > 60000 && core) fetchPlace().then((ok) => { if (ok) N1.moved(); });
    });
    addEventListener('pagehide', () => { write(); });
})();
