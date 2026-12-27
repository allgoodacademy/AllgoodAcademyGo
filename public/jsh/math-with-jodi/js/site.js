/* MATH WITH JODI (AA-227, MJ1), the site around the lessons: what is sent, what is saved, which lessons are off, and who the
   progress on this device belongs to. Loaded after the lessons and just before app.js, which calls window.MathSite (its header
   lists the calls) and gives back window.MathJodi. The pattern is The Whole Computer's site.js (AA-220).

   STUDENTS ARE AS YOUNG AS 8. No name, no typed words and no Google Analytics: ids, numbers and choices only.

   EVENTS (first-party, stream 'math'; docs/data-dictionary.md): sim_start, sim_check, sim_finish and sim_report,
   and the shared audio_mode when someone switches Jodi's voice to Listen or Read.
     sim_check   one first try: `item` a skill, `level` the question's version (1 to 3), `match`, and `seed`, the number that
                 rebuilds that exact question.
     sim_report  someone tapped the flag: `item` a skill, or `<lesson>:<part>`; `reason` one of four; `answer` a choice
                 number or a short number. Checked again here, and at most 20 a day from one device.

   A PAGE OPENED WITH #q= is a check of one question (Insider opens them): nothing is sent and nothing is saved for as long as
   that page is open. */
(() => {
  const MOD = 'math-with-jodi', KEY = 'aa-core-math-v1', WHO = 'aa_math_who', COUNT = 'aa_math_reports', RATED = 'ag_rated_modules', A_DAY = 20;
  const REASONS = ['answer', 'words', 'picture', 'other'], KINDS = ['learn', 'teach', 'practice', 'paper'];
  /* ?level=<slug> opens that level first. Registry `levels` holds the same slugs (npm run check:modules). */
  const SLUG={'hayfield':1,'barn-workshop':2,'feed-store':3,'garden-stand':4,'creek':5,'scale-house':6,'fence-line':7,'county-fair':8,'long-road':9,'barn-raising':10};
  const LESSON = new Map(MODS.map(m => [m.id, m])), SKILL = new Set(MODS.flatMap(m => m.skills.map(s => s[0])));
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked: the account still has it */ } };
  const flag = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const isCheck = () => location.hash.startsWith('#q='), SILENT = isCheck();   /* the whole page load, however they move around after */

  /* ---------- sending ---------- */
  let switchesRead; const switches = new Promise(r => { switchesRead = r; });
  let open = false; const waiting = [];
  const send = (kind, name, meta) => { if (SILENT || isCheck()) return; const e = { kind, name, meta }; open ? dispatch(e) : waiting.push(e); };
  const dispatch = e => { const T = window.Telemetry; try { e.kind === 'track' ? T.track(e.name, e.meta) : e.kind === 'step' ? T.step(e.meta) : T.complete({}); } catch (err) { /* never stops a lesson */ } };
  const track = (name, meta) => send('track', name, { sim: MOD, v: '1', ...meta });

  /* ---------- the flag ---------- */
  /* What was sent, held to its shape again. Null: not a question on this page. */
  const clean = r => {
    if (!r || typeof r !== 'object' || !REASONS.includes(r.reason)) return null;
    const item = String(r.item), [l, p] = item.split(':'), part = LESSON.has(l) && /^\d$/.test(p || '') && !!LESSON.get(l).beats[p - 1];
    const level = Number(r.level), seed = Number(r.seed);
    if (part ? level !== 0 || seed !== 0 : !SKILL.has(item) || ![1, 2, 3].includes(level) || !Number.isInteger(seed) || seed < 0 || seed >= 1e9) return null;
    const a = String(r.answer == null ? '' : r.answer);
    const answer = /^(choice \d|\d by \d|[-−\d., /<]{1,60})$/.test(a) && a.split(/[ </]+/).every(x => x.replace(/\D/g, '').length <= 7) ? a : '';
    return { item, level, seed, reason: r.reason, answer };
  };
  let sentToday = null;
  const mayReport = () => { const d = new Date().toDateString(), x = read(COUNT) || sentToday, n = x && x.d === d && Number(x.n) > 0 ? Number(x.n) : 0; if (n >= A_DAY) return false; sentToday = { d, n: n + 1 }; write(COUNT, sentToday); return true; };

  /* ---------- her progress ----------
     The copy on this device is app.js's own. It belongs to whoever WHO names; another student's is dropped when the page
     knows who is here. module_progress/math-with-jodi keeps the same thing for any device. `done` per level is for the
     teacher's report: lessons with a finished set of ten. Nothing is read or saved for a teacher, signed in or looking around. */
  const num = (x, lo, hi, d) => Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d;
  const days = (x, n) => [...new Set((Array.isArray(x) ? x : []).filter(y => Number.isInteger(y) && y > 0 && y < 1e6))].sort((a, b) => a - b).slice(-n);
  const tidy = d => {
    const o = { v: 1, skills: {}, mods: {}, days: [], sound: 1, start: null }; if (!d || typeof d !== 'object' || d.v !== 1) return o;
    for (const [id, s] of Object.entries(d.skills || {})) if (SKILL.has(id) && s && typeof s === 'object') o.skills[id] = { th: num(s.th, -3, 3.5, .3), n: Math.floor(num(s.n, 0, 1e6, 0)), last: (Array.isArray(s.last) ? s.last : []).filter(x => Array.isArray(x) && [1, 2, 3].includes(x[0]) && (x[1] === 0 || x[1] === 1)).map(x => [x[0], x[1]]).slice(-4), days: days(s.days, 60), seen: num(s.seen, 0, 1e14, 0) };
    for (const [id, m] of Object.entries(d.mods || {})) if (LESSON.has(id) && m && typeof m === 'object') o.mods[id] = { ...(m.learn ? { learn: 1 } : {}), ...(num(m.prac, 0, 1e6, 0) >= 1 ? { prac: Math.floor(num(m.prac, 0, 1e6, 0)) } : {}) };
    o.days = days(d.days, 60); o.sound = d.sound === 0 ? 0 : 1; o.start = LESSON.has(d.start) ? d.start : null; return o;
  };
  /* The saved copy into the one on screen, in place: a question already open keeps the skill it is holding. Each skill is the copy
     with more tries; days and finished sets add up to the most either has seen. */
  const join = (live, b) => {
    for (const id in b.skills) { const y = b.skills[id], x = live.skills[id]; if (!x) { live.skills[id] = y; continue; } const both = days([...x.days, ...y.days], 60), seen = Math.max(x.seen, y.seen); if (y.n > x.n) Object.assign(x, y); x.days = both; x.seen = seen; }
    for (const id in b.mods) { const x = live.mods[id] || (live.mods[id] = {}), y = b.mods[id]; if (y.learn) x.learn = 1; if (y.prac) x.prac = Math.max(x.prac || 0, y.prac); }
    live.days = days([...live.days, ...b.days], 60); live.start = live.start || b.start; return live;
  };
  const P = { ready: false, cloud: false, uid: '', off: flag('ag_role') === 'teacher' || flag('ag_account') === '1', dirty: false, rated: false };
  const quiet = () => SILENT || isCheck() || P.off;
  const sets = s => MODS.filter(m => (s.mods[m.id] || {}).prac > 0);
  const state = s => { const done = {}; for (const l of LEVELS) { const n = sets(s).filter(m => m.lv === l.n).length; if (n) done[l.n] = `${n} of ${MODS.filter(m => m.lv === l.n).length}`; }
    const skills = {}; for (const id in s.skills) { const x = s.skills[id]; if (x.n || x.th !== .3) skills[id] = { ...x, th: Math.round(x.th * 1000) / 1000 }; }
    return { v: 1, skills, mods: s.mods, days: s.days, start: s.start, done, ...(P.rated ? { rated: 1 } : {}) }; };
  const push = () => {
    if (quiet() || !P.ready || !P.cloud || !P.dirty || !window.MathJodi) return; const c = window.AuthCore, u = c.auth.currentUser; if (!u || u.uid !== P.uid) return;
    const st = state(window.MathJodi.progress()), fin = Object.keys(st.done).length > 0, begun = fin || Object.keys(st.mods).length || Object.values(st.skills).some(x => x.n); if (!begun && !st.start) return;
    P.dirty = false; c.saveModuleProgress(MOD, { v: '1', step: fin ? 2 : begun ? 1 : 0, stepsTotal: 2, state: JSON.stringify(st), ...(fin ? { completed: true } : {}) });
  };
  /* The star card asks once per student, not once per device: its own list on this device is put right for whoever is here. */
  const asked = () => (read(RATED) || []).includes(MOD);
  const setAsked = on => { const l = (read(RATED) || []).filter(x => x !== MOD); if (on !== asked()) write(RATED, on ? [...l, MOD] : l); };
  const noteAsked = () => { if (!P.rated && asked()) { P.rated = true; P.dirty = true; push(); } };

  /* Read here, not with loadModuleProgress: a failed read must not look like "nothing saved" and be written over. */
  async function attach(fs) {
    const c = window.AuthCore, J = window.MathJodi;
    try {
      await c.anonymousSessionOnly(); const u = c.auth.currentUser; if (!u) return; const a = await c.getAccount(u.uid);
      P.off = a.role === 'teacher' || (flag('ag_role') === 'teacher' && flag('ag_account') !== '1'); if (P.off) return;
      const who = read(WHO), mine = !who || who === u.uid; if (!mine) { J.blank(); setAsked(false); }
      const s = await fs.getDoc(fs.doc(c.db, 'artifacts', c.appId, 'users', u.uid, 'module_progress', MOD));
      let d = null; if (s.exists()) try { d = JSON.parse(s.data().state); } catch (e) { /* unreadable: this device's copy stands */ }
      const had = Object.keys(J.progress().skills).length + Object.keys(J.progress().mods).length > 0;
      write(WHO, u.uid); P.uid = u.uid; P.rated = !!(d && d.rated) || (mine && asked()); setAsked(P.rated); P.cloud = P.ready = true;
      if (d) J.restore(join(J.progress(), tidy(d))); P.dirty = P.dirty || (had && JSON.stringify(state(J.progress())) !== (d ? JSON.stringify(d) : '')); push();
    } catch (e) { console.warn(`[${MOD}] saved progress not read`, e && e.code); }
  }
  /* LESSONS SWITCHED OFF (Insider → Ops → Feedback → Math questions): config/math_lessons, one small document anyone can read,
     read once. No answer means every lesson stays on. */
  async function lessonsOff(fs) {
    try { const c = window.AuthCore, s = await fs.getDoc(fs.doc(c.db, 'artifacts', c.appId, 'config', 'math_lessons')), off = s.exists() ? s.data().off : []; const ids = (Array.isArray(off) ? off : []).filter(x => LESSON.has(x)); if (ids.length) window.MathJodi.setOff(ids); } catch (e) { console.warn(`[${MOD}] lesson switches not read: every lesson is on`, e && e.code); }
  }

  /* ---------- Jodi's voice ----------
     The Dig's pattern (docs/math-with-jodi-audio.md): Listen or Read, one choice per device shared with the labs (aa_jodi_voice), and
     recorded clips looked up by id in manifest.json. Level 1 only, on the two screens of a lesson where she says something. The
     words are always on the screen. A screen with no clip, or no manifest: nothing about sound shows. */
  const V = { m: {}, on: flag('aa_jodi_voice') !== 'read', id: '', playing: false, waiting: false, n: 0, el: new Audio() };
  const at = id => document.getElementById(id);
  const draw = () => { const has = !!V.m[V.id], h = at('hear'), s = at('jvoice'); if (h) { h.hidden = !has; h.setAttribute('aria-pressed', V.playing); } if (s) { s.hidden = !has; s.setAttribute('aria-pressed', V.on); } };
  const hush = () => { V.n++; V.playing = V.waiting = false; V.el.pause(); draw(); };
  const play = () => { hush(); if (!V.m[V.id]) return; const n = V.n; V.playing = true; V.el.src = V.m[V.id]; draw();
    V.el.play().catch(e => { if (n !== V.n) return; hush(); V.waiting = !!e && e.name === 'NotAllowedError'; }); };   /* the browser wants a tap first: it plays on that tap */
  const fit = () => { if (V.m[V.id] && window.MathJodi) window.MathJodi.fit(); };   /* Hear can wrap her line: the picture gives up the room */
  const line = id => { hush(); V.id = id; draw(); fit(); if (V.on) play(); };
  V.el.addEventListener('ended', hush); V.el.addEventListener('error', () => { if (V.playing) hush(); });
  /* A tap on a button is that button's own: an answer or the ✕ must not start a line that is about to end. touchend, not pointerdown: a finger only counts when it lifts. */
  for (const t of ['mouseup', 'touchend', 'keydown']) document.addEventListener(t, e => { if (!V.waiting || !V.on || ((t !== 'keydown' || e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('a,button,dialog'))) return; play(); }, true);
  document.addEventListener('click', e => { if (!e.target.closest) return; if (e.target.closest('#hear')) V.playing ? hush() : play();
    if (e.target.closest('#jvoice')) { V.on = !V.on; if (!SILENT && !isCheck()) try { localStorage.setItem('aa_jodi_voice', V.on ? 'listen' : 'read'); } catch (x) { /* storage blocked: not remembered */ } send('track', 'audio_mode', { mode: V.on ? 'listen' : 'read' }); V.on ? play() : hush(); } });
  addEventListener('pagehide', hush);
  fetch('/assets/audio/math-with-jodi/manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(m => { if (!m) return; V.m = m; draw(); fit(); if (V.on && V.id && !document.querySelector('.pick button:disabled')) play(); }).catch(() => { /* no clips: she is read, not heard */ });

  if (!quiet()) { const had = read(KEY); if (had) write(KEY, tidy(had)); }
  const slug = new URLSearchParams(location.search).get('level') || '';
  window.MathSite = {
    quiet, openLevel: Object.hasOwn(SLUG, slug) ? SLUG[slug] : null,
    start: (id, kind) => { const m = LESSON.get(id); if (!m || !KINDS.includes(kind)) return; send('step', '', 1); track('sim_start', { level: m.lv, item: id, mode: kind }); },
    tried: r => { if (r && SKILL.has(r.item)) track('sim_check', { item: r.item, level: r.level, seed: r.seed, match: r.ok ? 1 : 0, firstTry: true }); },
    done: (id, kind) => { if (kind === 'practice' && window.LabLive && window.LabLive.alone()) window.LabLive.at(3, 2); const m = LESSON.get(id); if (!m || !KINDS.includes(kind)) return; track('sim_finish', { level: m.lv, item: id, mode: kind }); if (kind === 'practice') { send('step', '', 2); if (!quiet()) send('complete');   /* complete also marks the finish on an account: never a teacher's */
      setTimeout(noteAsked, 6000); } if (kind !== 'teach') { P.dirty = true; push(); } },
    report: r => { const x = clean(r); if (x && !SILENT && !isCheck() && mayReport()) track('sim_report', x); },
    line, hush,
    /* which lessons are off, before one is taught live. No answer in 5 seconds: every lesson is on, as above */
    switches: () => Promise.race([switches, new Promise(r => setTimeout(r, 5000))]),
    going: n => { if (window.LabLive && window.LabLive.alone()) window.LabLive.at(n >= 5 ? 2 : 1, 2); },
    saved: () => { if (!quiet()) P.dirty = true; },
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { noteAsked(); push(); } });
  addEventListener('pagehide', push); addEventListener('hashchange', push);   /* going back to the path is leaving too; what a closing page could not send goes next visit */
  (function up(n) {
    if (window.Telemetry && window.AuthCore && window.MathJodi) {
      if (!SILENT) { try { window.Telemetry.init({ module: 'math-with-jodi', gameName: 'Math with Jodi', stepsTotal: 2, stream: 'math' }); } catch (e) { /* the lessons play on */ } open = true; waiting.splice(0).forEach(dispatch); }
      import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js').then(fs => { lessonsOff(fs).then(switchesRead); if (!SILENT) attach(fs); }, () => switchesRead() /* no connection: the lessons play on */); return;
    }
    if (n < 300) setTimeout(() => up(n + 1), 50);
  })(0);
})();
