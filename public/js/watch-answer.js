// WATCH + ANSWER: THE PAGE (AA-129, WA1, 2026-12-19). Every video page under /videos/ is a thin
// generated page (scripts/build-videos.js) that loads this module. It reads the page's watch.json
// (schema 1, docs/videos.md), mounts the standard player (/js/video-player.js) and runs the video
// in one of four ways:
//
//   choose   not assigned (and "Students choose"): the start card offers Just watch or Watch + think.
//            In Watch + think every stop has a Skip.
//   answer   assigned, "Answer to finish" (the default): stops are required; the scrubber stops at
//            the next unanswered stop; finished = watched (95%+) and every stop answered.
//   watch    assigned, "Just watch": no stops; finished = watched to 95% or more.
//   present  ?clase=1, a teacher at the front of the room: full screen, big controls; each stop
//            goes up large with "Show the answer" on checks and "Continue". Nothing is saved for
//            students: no session, no events, no progress; one `video_present` on the teacher's own
//            stream (Telemetry.teacher.track), and only for a signed-in teacher.
//
// NO TYPED ANSWERS ANYWHERE (William, 2026-12-19; COPPA risk, a lens, not legal advice). Every stop
// is tap-to-choose, and only option ids are stored: in events (video_stop_answer.choices), in the
// student's own module_progress/{videoId} (answers, skipped, tallied, pct, completed) and, counts
// only, in the class tally classrooms/{code}/video_tallies/{videoId}_{stopId} ({ video, stop, n,
// counts }), which classmates read for the class bars. firestore.rules "VIDEO TALLIES" lets a class
// member add exactly one answer per stop (their module_progress `tallied` flag, set in the same
// batch). The bars show only from 5 answers, and never a name.
//
// Events (docs/data-dictionary.md): video_start {mode}, video_progress {pct}, video_stop_answer
// {stop, choices, correct?}, video_stop_skip {stop}, video_complete {mode, stopsAnswered},
// video_captions {on}, video_speed {rate}; plus Telemetry.init / step / complete like every module.
// A step is a quarter watched (1 = opened, 2-5 = 25/50/75/95%), so stepsTotal is 5.
import {
    doc, getDoc, setDoc, writeBatch, increment, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

const W = window.WatchCore;
const main = document.getElementById('wa');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MODULE = main.dataset.module;
const GAME_NAME = main.dataset.gameName;
const STEPS = 5;
const params = new URLSearchParams(location.search);
const PRESENT = params.get('clase') === '1';
const T = () => window.Telemetry || null;
const core = () => window.AuthCore || null;

const S = {
    w: null, player: null,
    assignMode: 'choose',      // answer | watch | choose | present
    playMode: null,            // answer | watch | think | present, once started
    stopsOn: false,
    started: false,
    answers: {},               // stopId -> [optionId]   (saved)
    skipped: {},               // stopId -> true         (saved)
    tallied: {},               // stopId -> true         (saved; the class tally has this answer)
    resolvedNow: {},           // stopId -> 'answered' | 'skipped', this run (answers carry over)
    watchedTo: 0,              // furthest second reached by playing (seeking doesn't count)
    pctSent: new Set(),
    settingSent: new Set(),
    finished: false,
    completedBefore: false,
    uid: null, isTeacher: false, classCode: null,
    order: {},                 // stopId -> option order for this visit
    openStop: null,
};

function resolvedMap() {
    const r = {};
    for (const s of S.w.stops) {
        if (Array.isArray(S.answers[s.id])) r[s.id] = 'answered';
        else if (S.resolvedNow[s.id] === 'skipped') r[s.id] = 'skipped';
    }
    return r;
}
const answeredCount = () => S.w.stops.filter((s) => Array.isArray(S.answers[s.id])).length;
const watchedPct = () => Math.min(100, (S.watchedTo / (S.player ? S.player.duration : S.w.duration)) * 100);

// ---------------------------------------------------------------- saving ------------------------
function progressRef() {
    const c = core();
    return c && S.uid ? doc(c.db, 'artifacts', c.appId, 'users', S.uid, 'module_progress', MODULE) : null;
}
let saveT = 0;
function saveProgress(extra = {}, now = false) {
    if (PRESENT || !S.uid) return Promise.resolve();
    clearTimeout(saveT);
    const run = () => {
        const ref = progressRef();
        if (!ref) return Promise.resolve();
        return setDoc(ref, {
            video: true,
            pct: Math.round(watchedPct()),
            mode: S.playMode || S.assignMode,
            answers: S.answers,
            skipped: S.skipped,
            stopsAnswered: answeredCount(),
            ...extra,
            lastUpdated: serverTimestamp(),
        }, { merge: true }).catch((e) => console.warn('[Watch] progress not saved', e && e.code));
    };
    if (now) return run();
    saveT = setTimeout(run, 1500);
    return Promise.resolve();
}

// The class tally: one answer per student per stop, counts only (see the header).
function tallyRef(stopId) {
    const c = core();
    return c && S.classCode ? doc(c.db, 'artifacts', c.appId, 'classrooms', S.classCode, 'video_tallies', `${MODULE}_${stopId}`) : null;
}
async function addToTally(stop, choices) {
    const c = core();
    const ref = tallyRef(stop.id);
    if (!ref || S.tallied[stop.id] || S.isTeacher) return;
    const b = writeBatch(c.db);
    b.set(progressRef(), { tallied: { [stop.id]: true }, lastUpdated: serverTimestamp() }, { merge: true });
    b.set(ref, {
        video: MODULE, stop: stop.id, n: increment(1),
        counts: Object.fromEntries(choices.map((id) => [id, increment(1)])),
        updatedAt: serverTimestamp(),
    }, { merge: true });
    try { await b.commit(); S.tallied[stop.id] = true; } catch (e) { console.warn('[Watch] class tally not saved', e && e.code); }
}
async function readTally(stop) {
    const ref = tallyRef(stop.id);
    if (!ref) return null;
    try { const snap = await getDoc(ref); return snap.exists() ? snap.data() : { n: 0, counts: {} }; } catch (e) { return null; }
}

// ---------------------------------------------------------------- telemetry ---------------------
function track(name, meta) { const tm = T(); if (tm && !PRESENT) tm.track(name, meta); }
function onSetting(name, value) {
    if (PRESENT || !S.started || (name !== 'captions' && name !== 'speed')) return;
    const tm = T();
    if (!tm) return;
    // Once per session per setting: each caption state and each speed is sent the first time it is chosen.
    const key = `${name}:${value}`;
    if (S.settingSent.has(key)) return;
    S.settingSent.add(key);
    if (name === 'captions') tm.track('video_captions', { on: !!value });
    if (name === 'speed') tm.track('video_speed', { rate: Number(value) });
}

// ---------------------------------------------------------------- the clock ---------------------
function onTime(t, { playing, prev }) {
    if (!S.started) return;
    // Watched = reached by playing. A jump (seek) of more than 1.5 s is not watching.
    if (playing && t >= prev && t - prev < 1.5 && t > S.watchedTo) {
        S.watchedTo = t;
        if (!PRESENT) {
            for (const q of W.quartilesCrossed(watchedPct(), S.pctSent)) {
                S.pctSent.add(q);
                track('video_progress', { pct: q });
                const tm = T();
                if (tm) tm.step(W.QUARTILES.indexOf(q) + 2);
                saveProgress();
            }
        }
    }
    if (S.stopsOn && playing && !S.player.cardOpen) {
        const s = W.stopCrossed(S.w.stops, resolvedMap(), prev, t + 0.04);
        if (s) { S.player.pause(); S.player.seek(s.t); openStop(s); return; }
    }
    checkFinished();
}
function onEnded() {
    if (!S.started) return;
    // The last stop can sit in the last frame: open it if playback got there first.
    if (S.stopsOn && !S.player.cardOpen) {
        const r = resolvedMap();
        const s = S.w.stops.find((x) => !r[x.id] && x.t >= S.player.duration - 1.5);
        if (s) { openStop(s); return; }
    }
    S.watchedTo = Math.max(S.watchedTo, S.player.duration);
    checkFinished();
    if (!S.player.cardOpen) endCard();
}
function checkFinished() {
    if (PRESENT) {
        // Done at the end, once no stop is still ahead (Episode 2's last stop is 0.15 s from the end).
        const ahead = S.w.stops.some((x) => !S.resolvedNow[x.id] && x.t >= S.player.time - 0.5);
        if (!S.finished && !ahead && S.watchedTo >= S.player.duration - 0.5 && !S.player.cardOpen) { S.finished = true; endCard(); }
        return S.finished;
    }
    if (S.finished) return true;
    const ok = W.isFinished({ playMode: S.playMode, watchedPct: watchedPct(), stops: S.w.stops, resolved: resolvedMap(), at: S.player.time });
    if (!ok || S.player.cardOpen) return false;
    S.finished = true;
    const stopsAnswered = answeredCount();
    track('video_complete', { mode: S.playMode, stopsAnswered });
    const tm = T();
    if (tm) tm.complete({ summary: { watchedPct: Math.round(watchedPct()), mode: S.playMode, stopsAnswered } });
    saveProgress({ completed: true, finishedAt: serverTimestamp() }, true);
    // The end card waits for the video's own end, unless it is already there.
    if (S.player.paused || S.player.time >= S.player.duration - 0.5) endCard();
    return true;
}

// ---------------------------------------------------------------- the cards ---------------------
function el(html) { const d = document.createElement('div'); d.innerHTML = html; return d; }
function kindLabel(s, k) { return `${esc(s.label || (s.kind === 'check' ? 'Check your thinking' : 'Think about it'))} · Stop ${k + 1} of ${S.w.stops.length}`; }
const minutes = () => Math.max(1, Math.round(S.w.duration / 60));

function startCard() {
    const n = S.w.stops.length;
    const done = answeredCount();
    let body;
    if (S.assignMode === 'present') {
        body = `<p class="wa-kick">Present to class</p><h2 class="wa-q" id="wa-st-h">${esc(S.w.title)}</h2>
            <p>Plays full screen on your projector. At each of the ${n} stops the question goes up big for the room. Talk it through, then continue. Nothing is saved for students.</p>
            <div class="wa-btns"><button class="wa-go hot" type="button" data-wa="present" data-autofocus>Start presenting</button></div>`;
    } else if (S.assignMode === 'answer') {
        body = `<p class="wa-kick">From your teacher · answer to finish</p><h2 class="wa-q" id="wa-st-h">${esc(S.w.title)}</h2>
            <p>${minutes()} minutes. The video stops ${n} times. Answer each stop to keep going. Your teacher will see your answers.</p>
            ${done ? `<p class="wa-note2">You've answered ${done} of ${n} stops. They're saved.</p>` : ''}
            <div class="wa-btns"><button class="wa-go hot" type="button" data-wa="answer" data-autofocus>${done ? 'Keep going' : 'Start'}</button></div>`;
    } else if (S.assignMode === 'watch') {
        body = `<p class="wa-kick">From your teacher · just watch</p><h2 class="wa-q" id="wa-st-h">${esc(S.w.title)}</h2>
            <p>${minutes()} minutes. Watch it all the way through.</p>
            <div class="wa-btns"><button class="wa-go hot" type="button" data-wa="watch" data-autofocus>Start</button></div>`;
    } else {
        body = `<p class="wa-kick">${minutes()}-minute video</p><h2 class="wa-q" id="wa-st-h">${esc(S.w.title)}</h2>
            <p>Watch it straight through, or turn on ${n} quick thinking stops along the way.</p>
            <div class="wa-btns"><button class="wa-go" type="button" data-wa="watch" data-autofocus>Just watch</button><button class="wa-go hot" type="button" data-wa="think">Watch + think</button></div>`;
    }
    const node = el(`<div class="wa-start">${body}</div>`);
    node.addEventListener('click', (e) => {
        const b = e.target.closest('[data-wa]');
        if (b) begin(b.dataset.wa);
    });
    S.player.openCard(node, { label: `${S.w.title}: how to watch` });
}

function begin(mode) {
    S.playMode = mode;
    S.stopsOn = mode !== 'watch';
    S.started = true;
    S.finished = false;
    S.resolvedNow = {};
    S.player.refresh();
    S.player.closeCard();
    if (mode === 'present') {
        S.player.fullscreen(true);
        const tm = T();
        if (tm && tm.teacher) tm.teacher.track('video_present', { mode: 'present' }, { module: MODULE, gameName: GAME_NAME });
    } else {
        track('video_start', { mode });
        saveProgress({ mode }, true);
    }
    // Answer to finish picks up where the answers stop: the last answered stop.
    if (mode === 'answer') {
        const r = resolvedMap();
        const last = [...S.w.stops].reverse().find((s) => r[s.id]);
        if (last && S.player.time < last.t) S.player.seek(last.t);
    }
    S.player.play();
}

function optionsHtml(s, { picks = [], locked = false, reveal = false, present = false } = {}) {
    const many = s.choose > 1;
    const right = new Set(reveal && s.kind === 'check' ? s.answer : []);
    return `<ul class="wa-opts" role="list">${S.order[s.id].map((id) => {
        const o = s.options.find((x) => x.id === id);
        const on = picks.includes(id);
        const tags = [right.has(id) ? '<span class="tag">Right answer</span>' : '', locked && on ? '<span class="tag you">Your pick</span>' : ''].join('');
        if (present) return `<li><div class="wa-opt${right.has(id) ? ' right' : ''}" data-oid="${esc(id)}">${esc(o.text)}${tags}</div></li>`;
        return `<li><button class="wa-opt${many ? ' many' : ''}${right.has(id) ? ' right' : ''}" type="button" data-oid="${esc(id)}" aria-pressed="${on}"${locked ? ' disabled' : ''}>
            <span class="box" aria-hidden="true">${on ? '✓' : ''}</span><span>${esc(o.text)}</span>${tags}</button></li>`;
    }).join('')}</ul>`;
}

function openStop(s) {
    const k = S.w.stops.indexOf(s);
    S.openStop = s;
    if (!S.order[s.id]) S.order[s.id] = W.optionOrder(s);
    if (S.playMode === 'present') return presentStop(s, k);
    const prior = Array.isArray(S.answers[s.id]) ? S.answers[s.id] : null;
    let picks = prior ? prior.slice() : [];
    const node = el('');
    const skippable = S.playMode === 'think';
    const draw = (focusOid) => {
        node.innerHTML = `<p class="wa-kick">${kindLabel(s, k)}</p><h2 class="wa-q" id="wa-q-${esc(s.id)}">${esc(s.prompt)}</h2>
            ${optionsHtml(s, { picks })}
            <p class="wa-note2" id="wa-need-${esc(s.id)}">${s.choose > 1 ? `Pick ${s.choose}. ${picks.length} picked.` : 'Pick one.'}</p>
            <div class="wa-btns"><button class="wa-go" type="button" data-wa="lock"${picks.length === s.choose ? '' : ' disabled'} aria-describedby="wa-need-${esc(s.id)}">Lock it in</button>
            ${skippable ? '<button class="wa-ghost" type="button" data-wa="skip">Skip</button>' : ''}</div>`;
        if (focusOid) { const b = node.querySelector(`[data-oid="${CSS.escape(focusOid)}"]`); if (b) b.focus(); }
    };
    draw();
    node.addEventListener('click', (e) => {
        const b = e.target.closest('[data-oid], [data-wa]');
        if (!b || b.disabled) return;
        if (b.dataset.oid) {
            const id = b.dataset.oid;
            if (s.choose === 1) picks = [id];
            else if (picks.includes(id)) picks = picks.filter((x) => x !== id);
            else if (picks.length < s.choose) picks.push(id);
            else { S.player.announce(`You can pick ${s.choose}. Unpick one first.`); return; }
            draw(id);
            return;
        }
        if (b.dataset.wa === 'skip') {
            S.resolvedNow[s.id] = 'skipped';
            S.skipped[s.id] = true;
            track('video_stop_skip', { stop: s.id });
            saveProgress();
            S.player.refresh();
            continueFrom(s);
            return;
        }
        if (b.dataset.wa === 'lock') lockIn(s, k, picks.slice(), node);
    });
    S.player.openCard(node, { label: `Stop ${k + 1} of ${S.w.stops.length}`, focus: '.wa-opt' });
}

async function lockIn(s, k, picks, node) {
    const correct = W.isCorrect(s, picks);
    S.answers[s.id] = picks;
    S.resolvedNow[s.id] = 'answered';
    delete S.skipped[s.id];
    track('video_stop_answer', { stop: s.id, choices: picks, ...(s.kind === 'check' ? { correct } : {}) });
    saveProgress({}, true);
    S.player.refresh();
    const last = k === S.w.stops.length - 1;
    const verdict = s.kind !== 'check' ? ''
        : `<p class="wa-verdict" role="status">${correct ? 'You got it.' : `Not quite. ${s.answer.length > 1 ? 'The answers are' : 'The answer is'} marked "Right answer."`}</p>`;
    node.innerHTML = `<p class="wa-kick">${kindLabel(s, k)}</p><h2 class="wa-q">${esc(s.prompt)}</h2>
        ${optionsHtml(s, { picks, locked: true, reveal: true })}
        ${verdict}
        ${s.kind === 'check' ? `<div class="wa-why">${esc(s.why)}</div>` : ''}
        <section class="wa-cls" aria-labelledby="wa-cls-${esc(s.id)}"><h3 id="wa-cls-${esc(s.id)}">Your class</h3><div class="wa-clsb" aria-live="polite"><p class="wa-wait">Loading…</p></div></section>
        <div class="wa-btns"><button class="wa-go hot" type="button" data-wa="cont" data-autofocus>${last ? 'Finish' : 'Keep watching'}</button></div>`;
    node.querySelector('[data-wa="cont"]').addEventListener('click', () => continueFrom(s));
    node.querySelector('[data-wa="cont"]').focus();
    await addToTally(s, picks);
    const tally = await readTally(s);
    const host = node.querySelector('.wa-clsb');
    if (!host) return;
    if (tally && W.classBarsVisible(tally.n)) {
        host.innerHTML = W.bars(s, tally.counts, tally.n, S.order[s.id]).map((b) => `<div class="wa-bar"><span>${esc(b.text)}</span><i aria-hidden="true"><em style="width:${b.pct}%"></em></i><span class="n">${b.pct}%</span><span class="vp-sr">: ${b.n} of ${tally.n}</span></div>`).join('')
            + `<p class="wa-note2">${tally.n} answers so far. No names, just counts.</p>`;
    } else {
        host.innerHTML = `<p class="wa-wait">Your class's answers will show here.${S.classCode ? '' : ' Join your teacher\'s class to see how they answered.'}</p>`;
    }
}

function continueFrom(s) {
    S.openStop = null;
    S.player.closeCard();
    if (checkFinished()) return;
    if (S.player.time >= S.player.duration - 0.3) { endCard(); return; }
    S.player.play();
}

function presentStop(s, k) {
    const node = el('');
    let shown = false;
    const draw = () => {
        node.innerHTML = `<p class="wa-kick">Stop ${k + 1} of ${S.w.stops.length} · ${esc(s.label || '')}</p><h2 class="wa-q">${esc(s.prompt)}</h2>
            ${optionsHtml(s, { present: true, reveal: shown })}
            ${shown ? `<div class="wa-why" role="status">${esc(s.why)}</div>` : ''}
            <p class="wa-note2">${s.kind === 'check' && !shown ? 'Talk it through as a class, then show the answer.' : 'Talk it through as a class.'}</p>
            ${s.talk ? `<p class="wa-talk"><b>Ask:</b> ${esc(s.talk.replace(/^Ask:\s*/, ''))}</p>` : ''}
            <div class="wa-btns">${s.kind === 'check' && !shown ? '<button class="wa-go" type="button" data-wa="show">Show the answer</button>' : ''}
            <button class="wa-go hot" type="button" data-wa="cont">${k === S.w.stops.length - 1 ? 'Finish' : 'Continue the video'}</button></div>`;
    };
    draw();
    node.addEventListener('click', (e) => {
        const b = e.target.closest('[data-wa]');
        if (!b) return;
        if (b.dataset.wa === 'show') { shown = true; draw(); node.querySelector('[data-wa="cont"]').focus(); }
        if (b.dataset.wa === 'cont') { S.resolvedNow[s.id] = 'skipped'; continueFrom(s); }
    });
    S.player.openCard(node, { label: `Stop ${k + 1} of ${S.w.stops.length}`, focus: '[data-wa="show"], [data-wa="cont"]' });
}

function endCard() {
    if (S.player.cardOpen) return;
    let body;
    if (S.playMode === 'present') {
        body = `<p class="wa-kick">Done</p><h2 class="wa-q">That's the video.</h2>
            <p>Want students to answer on their own devices? Assign it with "Answer to finish."</p>
            <div class="wa-btns"><button class="wa-go" type="button" data-wa="again" data-autofocus>Present it again</button><a class="wa-ghost" href="/" style="display:inline-grid;place-items:center;text-decoration:none">Back to the dashboard</a></div>`;
    } else if (S.playMode === 'watch' && S.assignMode === 'choose') {
        body = `<p class="wa-kick">Done</p><h2 class="wa-q">Nice. That's the whole video.</h2>
            <p>Want to try the ${S.w.stops.length} thinking stops?</p>
            <div class="wa-btns"><button class="wa-go hot" type="button" data-wa="think" data-autofocus>Watch + think</button><a class="wa-ghost" href="/#videos" style="display:inline-grid;place-items:center;text-decoration:none">More videos</a></div>`;
    } else {
        const n = answeredCount();
        const line = S.assignMode === 'answer' ? 'Your answers went to your teacher. Your class may talk about them next time.'
            : S.playMode === 'watch' ? 'Your teacher can see that you finished.'
            : S.classCode ? `You answered ${n} of ${S.w.stops.length} stops. They're saved, and your teacher can see them.`
            : `You answered ${n} of ${S.w.stops.length} stops. They're saved on this device's profile. Join your teacher's class with a class code to share them.`;
        body = `<p class="wa-kick">Done</p><h2 class="wa-q">Nice work.</h2><p>${esc(line)}</p>
            <div class="wa-btns"><a class="wa-go hot" href="/#videos" data-autofocus style="display:inline-grid;place-items:center;text-decoration:none">More videos</a><button class="wa-ghost" type="button" data-wa="replay">Watch again</button></div>`;
    }
    const node = el(body);
    node.addEventListener('click', (e) => {
        const b = e.target.closest('[data-wa]');
        if (!b) return;
        S.player.seek(0);
        S.watchedTo = 0;
        S.pctSent = new Set(S.pctSent);
        if (b.dataset.wa === 'again') begin('present');
        else if (b.dataset.wa === 'think') begin('think');
        else begin(S.playMode);
    });
    S.player.openCard(node, { label: 'Done' });
}

// ---------------------------------------------------------------- who is here -------------------
async function whoIsHere() {
    const c = core();
    if (!c) return;
    let user = null;
    try { user = PRESENT ? await c.waitForAuthReady(4000) : await c.anonymousSessionOnly(); } catch (e) { user = null; }
    if (!user) return;
    S.uid = user.uid;
    let acct = null;
    try { acct = await c.getAccount(user.uid); } catch (e) { acct = null; }
    S.isTeacher = !!(acct && acct.role === 'teacher' && !user.isAnonymous);
    if (PRESENT) return;
    const code = acct && acct.role !== 'teacher' ? acct.classroomCode : null;
    const [prog] = await Promise.all([
        getDoc(progressRef()).then((s) => (s.exists() ? s.data() : null)).catch(() => null),
        code ? (async () => {
            try {
                const { loadAssignedItems } = await import('/js/classroom-join.js');
                const a = await loadAssignedItems(code, user.uid);
                if (!a) return;
                S.classCode = a.code;
                const it = (a.items || []).find((x) => x.id === MODULE);
                S.assignMode = W.resolveMode(!!it, it && it.mode);
            } catch (e) { console.warn('[Watch] class not read', e); }
        })() : null,
    ]);
    if (prog) {
        const ok = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
        for (const s of S.w.stops) {
            if (prog.answers && ok(prog.answers[s.id])) S.answers[s.id] = prog.answers[s.id].slice(0, s.choose);
            if (prog.tallied && prog.tallied[s.id] === true) S.tallied[s.id] = true;
            if (prog.skipped && prog.skipped[s.id] === true) S.skipped[s.id] = true;
        }
        S.completedBefore = prog.completed === true;
    }
}

// ---------------------------------------------------------------- start ------------------------
async function start() {
    const res = await fetch(main.dataset.watch, { cache: 'no-cache' });
    S.w = await res.json();
    const base = main.dataset.watch.replace(/watch\.json$/, '');
    if (PRESENT) S.assignMode = 'present';
    S.player = window.AgVideoPlayer.create(document.getElementById('wa-player'), {
        title: S.w.title,
        src: base + S.w.media.mp4,
        poster: base + S.w.media.poster,
        duration: S.w.duration,
        captions: (S.w.media.captions || []).map((c) => ({ ...c, src: base + c.src })),
        chapters: S.w.chapters || [],
        pins: S.w.stops.map((s) => ({ id: s.id, t: s.t })),
        present: PRESENT,
        pinState: (id) => (!S.stopsOn ? 'off' : (Array.isArray(S.answers[id]) || S.resolvedNow[id] ? 'done' : 'open')),
        maxSeek: () => (S.started && S.playMode === 'answer' ? W.gateTime(S.w.stops, S.answers, Infinity) : Infinity),
        onTime, onEnded, onSetting,
    });
    if (PRESENT) document.documentElement.classList.add('wa-presenting');
    // The chapter list under the player seeks the same player.
    document.querySelectorAll('[data-chap-at]').forEach((b) => b.addEventListener('click', () => {
        S.player.seek(Number(b.dataset.chapAt));
        document.getElementById('wa-player').scrollIntoView({ block: 'nearest' });
        S.player.root.querySelector('.vp-play').focus({ preventScroll: true });
    }));
    if (!PRESENT) {
        const tm = T();
        if (tm) { try { tm.init({ module: MODULE, gameName: GAME_NAME, stepsTotal: STEPS, stream: 'video' }); } catch (e) { /* telemetry is best-effort */ } }
    }
    // The start card's words depend on the assignment, so it waits for the class (a moment).
    S.player.openCard(el('<p class="wa-wait" role="status">Getting your video ready…</p>'), { label: S.w.title });
    await Promise.race([whoIsHere(), new Promise((r) => setTimeout(r, 8000))]);
    if (!S.started) startCard();
    main.dataset.ready = '1';
}

// auth-core.js and telemetry.js are module scripts earlier on the page; wait for them (≤ 4 s).
(async () => {
    for (let k = 0; k < 80 && !(window.AuthCore && window.Telemetry); k++) await new Promise((r) => setTimeout(r, 50));
    start().catch((e) => {
        console.error('[Watch] could not start', e);
        document.getElementById('wa-player').innerHTML = '<p class="wa-note">This video did not load. Check your connection and reload the page.</p>';
    });
})();

// Tests and the console: what the page decided (no student data beyond option ids).
window.__wa = S;
