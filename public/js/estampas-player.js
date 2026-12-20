/* Estampas: the one player for every nivel of every place (AA-115, ES1, 2026-12-18).
 *
 * A nivel page is thin (scripts/build-estampas.js writes it): its markup, TM.init() for its registry
 * row, /js/estampas-actors.js (the drawings and their named actions) and this file. Everything the
 * nivel says and shows comes from its data file, `level.json` beside the page (schema 1, see
 * docs/estampas.md): scenes of lines, then the checks (items), the fork, the end. Ported from the
 * reviewed prototype (estampas-heredia-prototype-v2.2.html); its look and behaviour are the spec:
 *   - each line's noun is highlighted yellow while it is said; its verbs are underlined, and the
 *     scene's actors act, at fractions of the clip's REAL length (read from the playing clip);
 *   - checks: four picture cards in a shuffled order, fixed item order, one tap locks the answer;
 *     a wrong pick replays the scene that shows the answer (no red X), then asks again;
 *   - hints: a dotted word opens its picture; "¿En inglés?" shows the English on a second tap.
 *     Never during checks. English hints are on for now (the teacher's class switch is ES2); in
 *     class (Presentar) mode only the picture shows.
 *
 * VOICE. Every line is Diana's pre-rendered clip (scripts/espanol-audio/<place>.lines.json), found
 * in the place's manifest by its text without the markup. One shared Audio element, unlocked by a
 * muted play on the first tap or key (iPhone). NO browser voice (AA-60): a line with no clip, or a
 * clip that will not play, keeps its caption on screen and waits its estimated time.
 *
 * TELEMETRY (the module reporting contract, through /js/story-tracking.js; docs/data-dictionary.md
 * "Estampas"). Per student, ids and fixed keys only: nothing typed, no names, no audio.
 *   TM.step(n, { part })                      a part of the nivel reached (scene id, checks, fork, end)
 *   TM.choice({ itemId, choiceId, correct, firstTry, attempt, category, pos, msToAnswer })
 *   estampas_replay { lineId | itemId }       Otra vez on a scene (lineId = scene id) or a question
 *   estampas_scene_replay { itemId }          a wrong pick replayed the scene that shows the answer
 *   estampas_fork { forkId, choiceId }        the fork's pick (unscored)
 *   estampas_hint_open / estampas_hint_english { word, lineId }
 *   TM.complete({ finalScore, maxScore, percentage, summary: { firstTryCorrect, itemsTotal } })
 * Item skills never travel with an event: the registry row's `items` maps an itemId to its skills
 * (public/data/skills-es.json). In class mode every choice carries mode: 'class' (class-level only).
 * #debug in the URL logs every call to the console (the stories' admin pattern); there is no data
 * panel for students.
 */
(function () {
'use strict';
const A = window.EstampasActors;
const root = document.getElementById('es');
if (!A || !root) return;
const $ = (id) => document.getElementById(id);
const stage = $('es-stage'), cap = $('es-cap'), nextB = $('es-next'), againB = $('es-again'), glossEl = $('es-gloss');
const dotEls = [...root.querySelectorAll('[data-step]')];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- telemetry ---------- */
const DBG = location.hash === '#debug';
function dlog(k, o) { if (!DBG) return; try { console.log('[estampas]', k, o); } catch (e) { /* ignore */ } }
const STK = window.StoryTrack || null;
if (STK && DBG) STK.setDebug(dlog);
const TM = STK ? STK.TM : { step: (n, m) => dlog('step', { n, m }), choice: (m) => dlog('choice', m), complete: (m) => dlog('complete', m), track: (e, m) => dlog(e, m), summary: (m) => dlog('summary', m) };
const V = '1.0';
let CLASS = false;   // Presentar (class) mode: a signed-in teacher asked for it (StoryTrack decides)
if (STK && STK.presentar) STK.presentar.then((on) => { if (on) { CLASS = true; TM.summary({ mode: 'class' }); } }).catch(() => {});
const mode = () => (CLASS ? { mode: 'class' } : {});
const ENGLISH_HINTS = true;   // ES2: the teacher's class switch

/* ---------- voice: recorded clips only ---------- */
const AUD = { url: '', m: null, p: null, el: null, n: 0, end: null, ok: 0, blocked: false, warm: new Set() };
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
function audManifest() { return AUD.p || (AUD.p = (AUD.url ? fetch(AUD.url).then((r) => (r.ok ? r.json() : {})) : Promise.resolve({})).catch(() => ({})).then((m) => { AUD.m = m || {}; if (Object.keys(AUD.m).length) window.AUDIO_READY = true; return AUD.m; })); }
function audEl() { if (!AUD.el && typeof Audio === 'function') { AUD.el = new Audio(); AUD.el.preload = 'none'; } return AUD.el; }
function audUnlock() { if (AUD.ok) return; AUD.ok = 1; try { const a = audEl(); if (!a) return; a.muted = true; a.src = SILENT; const q = a.play(); const end = () => { if (a.src === SILENT) { try { a.pause(); } catch (e) { /* ignore */ } a.muted = false; } }; if (q && q.then) q.then(end, end); else end(); } catch (e) { /* ignore */ } }
addEventListener('pointerdown', audUnlock, { capture: true, once: true }); addEventListener('keydown', audUnlock, { capture: true, once: true });
// A line's text as it was recorded: no [noun] / {verb} markup, no colour, spaces collapsed.
const plain = (t) => String(t).replace(/:#[0-9A-Fa-f]{6}/g, '').replace(/[\[\]{}«»]/g, '').replace(/[“”]/g, '').replace(/\s+/g, ' ').trim();
const est = (t) => Math.max(1300, plain(t).length * 85);
// Fetch the next clips into the cache, so the next line starts without a gap.
function warm(texts) { if (!AUD.m || typeof Audio !== 'function') return; for (const t of texts) { const u = AUD.m[plain(t)]; if (!u || AUD.warm.has(u)) continue; AUD.warm.add(u); try { const a = new Audio(); a.preload = 'auto'; a.src = u; } catch (e) { /* ignore */ } } }
/* play(t, onDur) resolves when the line is over (its clip ended, a newer line replaced it, or a
   time cap). onDur(ms) is called once, as soon as the line's real length is known: the clip's
   duration once it is playing, or the estimate when it is not heard. */
function play(t, onDur) {
  const k = plain(t), n = ++AUD.n, e = est(t);
  let done; const p = new Promise((r) => { done = r; });
  let told = false; const dur = (ms) => { if (told) return; told = true; if (onDur) onDur(ms); };
  const quiet = () => { dur(e); setTimeout(done, e); };
  if (AUD.end) AUD.end(); AUD.end = done;
  const a = audEl(); if (!a) { quiet(); return p; }
  try { a.pause(); } catch (_) { /* ignore */ }
  const go = (m) => { if (n !== AUD.n) { done(); return; } const u = m[k]; if (!u) { quiet(); return; }
    const fail = () => { if (n === AUD.n) { AUD.n++; quiet(); } };
    a.onerror = () => { AUD.blocked = true; fail(); }; a.onended = () => { if (n === AUD.n) done(); };
    a.onplaying = () => { if (n !== AUD.n) return; const d = a.duration; dur(isFinite(d) && d > 0 ? d * 1000 : e); };
    a.muted = false; a.src = u; setTimeout(() => dur(e), 2500); setTimeout(done, e + 8000);
    try { const q = a.play(); if (q && q.catch) q.catch((er) => { if (!er || er.name !== 'AbortError') { AUD.blocked = true; fail(); } }); } catch (er) { AUD.blocked = true; fail(); } };
  if (AUD.m) go(AUD.m); else audManifest().then(go);
  return p;
}
function hush() { AUD.n++; if (AUD.end) AUD.end(); AUD.end = null; try { if (AUD.el) AUD.el.pause(); } catch (e) { /* ignore */ } }

/* ---------- timers: everything a part schedules is dropped when the part changes ---------- */
let token = 0, timers = [];
function later(f, ms) { timers.push(setTimeout(f, ms)); }
const ACT = A.makeActions(stage, later);
function clearAll() { token++; timers.forEach(clearTimeout); timers = []; hush(); closeGloss(false); }

/* ---------- captions ---------- */
const GLPH = A.GLPH, GL = A.GL;
const mark = (t) => GLPH.reduce((s, p) => s.replace(new RegExp(`(^|[\\s¡¿])(${p})(?=[\\s.,!?…:]|$)`, 'gi'), '$1«$2»'), t);
function fmt(t, hints) {
  let s = esc(hints ? mark(t) : t);
  s = s.replace(/\[(.+?)\]/g, '<span class="n">$1</span>').replace(/\{([^}:]+)(?::(#[0-9A-Fa-f]{6}))?\}/g, (_, w, c) => {
    const k = w.toLowerCase(), st = c ? ` style="--c:${c}"` : '';
    return hints && GL[k] ? `<button type="button" class="v g" data-g="${esc(k)}"${st}>${w}</button>` : `<span class="v"${st}>${w}</span>`;
  });
  return s.replace(/«(.+?)»/g, (_, w) => (hints && GL[w.toLowerCase()] ? `<button type="button" class="g" data-g="${esc(w.toLowerCase())}">${w}</button>` : w));
}
let CUR = null;   // the line on screen, for a hint's lineId
/* Plays lines one after another. `prefix` (a scene or fork id) turns hints on and names each line
   (prefix-l1, …); a check's lines have none: no hints during checks. */
function playLines(lines, done, prefix) {
  let i = 0; const my = token;
  warm(lines.map((l) => l.t));
  const step = () => {
    if (my !== token) return;
    if (i >= lines.length) { if (done) done(); return; }
    const L = lines[i]; CUR = prefix ? `${prefix}-l${i + 1}` : null; i++;
    cap.innerHTML = fmt(L.t, !!prefix);
    stage.querySelectorAll('.glow').forEach((e) => e.classList.remove('glow'));
    const n = cap.querySelector('.n'); if (n) n.classList.add('on');
    if (L.noun) { const g = stage.querySelector('#' + L.noun); if (g) g.classList.add('glow'); }
    const vs = [...cap.querySelectorAll('.v')];
    // The underline and the actions follow the clip's real length, once it is known.
    const onDur = (ms) => {
      if (my !== token) return;
      (L.acts || []).forEach(([f, a, idx]) => later(() => { (idx === undefined ? vs : [vs[idx]]).forEach((v) => v && v.classList.add('on')); if (a && ACT[a]) ACT[a](); }, ms * f));
      if (!L.acts && vs.length) later(() => vs.forEach((v) => v.classList.add('on')), ms * 0.45);
    };
    play(L.t, onDur).then(() => { if (my === token) later(step, 550); });
  };
  step();
}

/* ---------- the nivel ---------- */
let LV = null, SEQ = [], idx = 0, T0 = 0, NEXT = null, MAP = root.dataset.map || '/espanol/';
const FIRST = {};   // itemId → first try correct?
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const paint = (key) => { stage.innerHTML = A.art(key); A.afterPaint(stage, key); };
function drawDots() { dotEls.forEach((d, i) => { d.className = i < idx ? 'done' : i === idx ? 'on' : ''; }); }
function ready() { nextB.hidden = false; nextB.disabled = false; againB.hidden = false; focusSoft(nextB); }
function busy() { nextB.hidden = false; nextB.disabled = true; againB.hidden = true; }
// Move focus only for a keyboard user who was already inside the nivel: a mouse or touch tap keeps its place.
let KB = false;
addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') KB = true; }, true);
addEventListener('pointerdown', () => { KB = false; }, true);
function focusSoft(el) { const f = document.activeElement; if (!KB || !el || (f && (glossEl.contains(f) || cap.contains(f)))) return; try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }

const DONE_KEY = 'ag_estampas_done';
/* AA-118: progress lives on the student's account (the finish record logCompletion writes, which
   the dashboard and the level map read). This browser keeps its own list only for a guest with NO
   account (no session: sign-in blocked or offline), and /js/estampas-progress.js reads it only then. */
function markGuestDone(id) {
  if (!STK) { markDone(id); return; }
  STK.ready.then((core) => { if (!(core && core.auth && core.auth.currentUser)) markDone(id); }).catch(() => markDone(id));
}
function markDone(id) { try { const d = JSON.parse(localStorage.getItem(DONE_KEY) || '{}'); d[id] = 1; localStorage.setItem(DONE_KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } }
function saveProgress(fin) { const d = { v: V, finished: !!fin, state: JSON.stringify({ part: idx + 1 }) }; if (STK) STK.saveProgress(LV.module, d); else dlog('saveModuleProgress', d); }

function start() {
  stage.innerHTML = `<div class="es-start"><div><p class="es-kick">Estampas · ${esc(placeName())}</p><h2>${esc(LV.label)} · ${esc(LV.name)}</h2><p class="es-sub">Escucha. Mira. Toca.</p><button class="es-go" id="es-begin" type="button">Empezar</button></div><div class="es-start-art" aria-hidden="true">${A.card(LV.map)}</div></div>`;
  cap.innerHTML = '';
  $('es-begin').onclick = () => { idx = 0; T0 = performance.now(); run(); };
}
const placeName = () => ({ heredia: 'Heredia' }[LV.place] || LV.place);
function run() {
  clearAll(); drawDots();
  const part = SEQ[idx];
  TM.step(idx + 1, { part: part.t === 'scene' ? part.s.id : part.t });
  if (idx > 0) saveProgress(false);
  if (part.t === 'scene') return scene(part.s);
  if (part.t === 'checks') return checks(0);
  if (part.t === 'fork') return fork();
  return end();
}
nextB.onclick = () => { if (idx < SEQ.length - 1) { idx++; run(); } };

function scene(s) {
  busy(); paint(s.art); playLines(s.lines, ready, s.id);
  againB.onclick = () => { clearAll(); TM.track('estampas_replay', { v: V, lineId: s.id }); paint(s.art); busy(); playLines(s.lines, ready, s.id); };
}

function checks(k) {
  clearAll();
  const C = LV.items[k]; busy(); let attempt = 0;
  const show = () => {
    const opts = shuffle(C.options);
    delete stage.dataset.lock;
    stage.innerHTML = `<div class="es-cards four" role="group" aria-label="${esc(plain(C.q))}">${opts.map((o, p) => `<button type="button" data-o="${esc(o.id)}" data-p="${p}" aria-label="Opción ${p + 1}">${A.card(o.id)}</button>`).join('')}</div>`;
    const ask = () => { cap.innerHTML = fmt(C.q); const n = cap.querySelector('.n'); if (n) n.classList.add('on'); play(C.q); };
    ask(); const t0 = performance.now();
    againB.hidden = false;
    againB.onclick = () => { TM.track('estampas_replay', { v: V, itemId: C.id }); ask(); };
    const first = stage.querySelector('button'); if (KB) try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    stage.querySelectorAll('button').forEach((b) => { b.onclick = () => {
      if (stage.dataset.lock) return; stage.dataset.lock = '1'; attempt++;
      const o = b.dataset.o, ok = o === C.answer, opt = C.options.find((x) => x.id === o) || {};
      if (attempt === 1) FIRST[C.id] = ok;
      TM.choice({ itemId: C.id, choiceId: o, correct: ok, firstTry: attempt === 1, attempt, category: ok ? null : (opt.category || null), pos: +b.dataset.p, msToAnswer: Math.round(performance.now() - t0), ...mode() });
      clearAll();
      if (ok) { b.classList.add('right'); againB.hidden = true; playLines([{ t: C.yes }], () => { if (k < LV.items.length - 1) later(() => checks(k + 1), 400); else ready(); }); }
      else { TM.track('estampas_scene_replay', { v: V, itemId: C.id }); againB.hidden = true; paint(C.replay.art); playLines([C.replay.line], () => later(show, 700)); }
    }; });
  };
  show();
}

function fork() {
  busy(); const F = LV.fork; paint(F.art);
  playLines(F.lines, () => {
    const cards = F.options.length > 2 ? 'four' : 'two';
    delete stage.dataset.lock;
    stage.innerHTML = `<div class="es-cards ${cards}" role="group" aria-label="${esc(F.ask)}">${F.options.map((o) => `<button type="button" data-o="${esc(o.id)}" aria-label="${esc(o.label)}">${A.card(o.card)}</button>`).join('')}</div>`;
    againB.hidden = false;
    againB.onclick = () => { TM.track('estampas_replay', { v: V, itemId: F.id }); play(F.ask); };
    const first = stage.querySelector('button'); if (KB) try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    stage.querySelectorAll('button').forEach((b) => { b.onclick = () => {
      if (stage.dataset.lock) return; stage.dataset.lock = '1';
      const O = F.options.find((o) => o.id === b.dataset.o);
      TM.track('estampas_fork', { v: V, forkId: F.id, choiceId: O.id, ...mode() });
      clearAll(); busy();
      againB.onclick = () => { clearAll(); fork(); };
      paint(O.art); playLines(O.lines, ready, `fork-${O.id}`);
    }; });
  }, 'fork');
}

function end() {
  busy(); againB.hidden = true; nextB.hidden = true; markGuestDone(LV.module);
  const ids = LV.items.map((i) => i.id), ft = ids.filter((i) => FIRST[i] === true).length, n = ids.length;
  TM.complete({ finalScore: ft, maxScore: n, percentage: n ? Math.round(ft / n * 100) : 0, summary: { firstTryCorrect: ft, itemsTotal: n, ...mode() } });
  if (STK) STK.logCompletion(LV.gameName, { score: ft, finalScore: ft, maxScore: n }); else dlog('game_scores', { gameName: LV.gameName, completed: true, score: ft });
  saveProgress(true);
  stage.innerHTML = `<div class="es-start es-end"><div><h2>¡Pura vida!</h2><p class="es-sub">${esc(LV.label)} · ${esc(LV.name)} ✓</p><div class="es-endb">${NEXT ? `<a class="es-go" href="${esc(NEXT.url)}">${esc(NEXT.label)} →</a>` : ''}<a class="es-ghost es-onink" href="${esc(MAP)}">Mapa</a></div><div data-skill-finish hidden></div></div><div class="es-start-art" aria-hidden="true">${A.card(LV.map)}</div></div>`;
  cap.innerHTML = esc(LV.end.line); play(LV.end.line);
  const rate = root.querySelector('[data-story-rating]'); if (rate) rate.hidden = false;
  const go = stage.querySelector('.es-go, .es-ghost'); if (KB && go) try { go.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
}

/* ---------- hints: picture first, English on a second tap ---------- */
function closeGloss(refocus) { if (!glossEl || glossEl.hidden) return; const w = glossEl.dataset.w; glossEl.hidden = true; glossEl.innerHTML = ''; if (refocus && w) { const b = cap.querySelector(`.g[data-g="${CSS.escape(w)}"]`); if (b) b.focus(); } }
function openGloss(w) {
  const G = GL[w]; if (!G) return; const line = CUR; const en = ENGLISH_HINTS && !CLASS;
  glossEl.dataset.w = w;
  glossEl.innerHTML = `<div class="es-gl-art">${G[0]()}</div><div><div class="es-gl-word">${esc(w)}</div><div class="es-gl-en" id="es-gl-en" lang="en" hidden>${esc(G[1])}</div><div class="es-gl-btns">${en ? '<button type="button" class="es-ghost" id="es-gl-eb" lang="es">¿En inglés?</button>' : ''}<button type="button" class="es-ghost" id="es-gl-x" aria-label="Cerrar la pista">✕</button></div></div>`;
  glossEl.hidden = false;
  TM.track('estampas_hint_open', { v: V, word: w, lineId: line });
  if (en) $('es-gl-eb').onclick = () => { $('es-gl-en').hidden = false; $('es-gl-eb').remove(); $('es-gl-x').focus(); TM.track('estampas_hint_english', { v: V, word: w, lineId: line }); };
  $('es-gl-x').onclick = () => closeGloss(true);
}
cap.addEventListener('click', (e) => { const b = e.target.closest('.g'); if (b) openGloss(b.dataset.g); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeGloss(true); });

/* ---------- load: the nivel's data file, the place's manifest, the next nivel from the registry ---------- */
fetch(root.dataset.level).then((r) => r.json()).then((lv) => {
  LV = lv; LV.gameName = root.dataset.gameName || lv.module;
  AUD.url = lv.audio; audManifest();
  SEQ = [...lv.scenes.map((s) => ({ t: 'scene', s })), { t: 'checks' }, { t: 'fork' }, { t: 'end' }];
  start();
  fetch('/data/modules-registry.json').then((r) => r.json()).then((reg) => {
    const rows = (reg.modules || []).filter((m) => m.type === 'story' && m.series && m.series.id === lv.series && m.series.place === lv.place && !m.hidden && !m.retired);
    const nx = rows.find((m) => m.series.level === lv.level + 1);
    if (nx) NEXT = { url: nx.url, label: `Nivel ${nx.series.level}` };
  }).catch(() => {});
}).catch(() => { cap.textContent = 'No pudimos abrir este nivel. Vuelve al mapa.'; });
})();
