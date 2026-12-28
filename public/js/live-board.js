// TEACH IT LIVE, the board (AA-188, TL1, 2026-12-23): the teacher's side of the live kit.
//
//   const { openBoard } = await import('/js/live-board.js');
//   openBoard(lesson, { uid, code, group })          start (or come back to) this class's live lesson
//   setUpBoard(lesson, { uid, classes, group, askGroup })   choose the class (and level) first
//
// The board is drawn from the live record alone (live-core.js): every button works out the next
// record and writes it, and the listener draws what is there. So a reload, a laptop that slept and a
// second screen all show the same place. What the lesson gives is in docs/live-kit.md.
//
// Counts only, on purpose: nothing here knows or shows a name, and no right answer is marked until
// the class checks it. Nobody types words anywhere; Count hands takes numbers.
import {
    doc, collection, query, where, getDoc, getDocs, getDocsFromServer, onSnapshot, writeBatch, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import {
    LETTERS, MIN_SHOW, newRecord, moves, isLive, sum, tally, cleanHands, isSplit, isBefore, isTry, isTogether, hereOf, answeredOf, paceOf, reportRows, endMeta, trackOf, bestMove, topOf, letterOf, splitTable, quoted,
} from '/js/live-core.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const same = (s) => String(s == null ? '' : s);
const at = (code, ...rest) => { const c = window.AuthCore; return ['artifacts', c.appId, 'classrooms', code, ...rest]; };
const liveRef = (code) => doc(window.AuthCore.db, ...at(code, 'live', 'now'));
const ballotsOf = (code) => collection(window.AuthCore.db, ...at(code, 'live_ballots'));
const newRun = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => 'abcdefghijkmnpqrstuvwxyz23456789'[n % 32]).join('');
const track = (action, meta) => { try { const t = window.Telemetry && window.Telemetry.teacher; if (t) t.action(action, meta); } catch (e) { /* counting never stops a class */ } };

// ---- MISSION CONTROL (AA-217, WT2): the frame every live lesson's board shares ---------------------
// The orbit photo behind it, a strip with the class's name, and the track from Join to Debrief. The kit's
// own screens with no question on them (SKY) are dark glass over the photo; a question is always a plain
// light card. `lesson.sky` adds the lesson's own intro ('film') or ending ('debrief') to the dark ones.
// The look is in /assets/css/live-kit.css (html.lk-mc). The switch: PRODUCTION_MISSION_CONTROL.
const root = document.documentElement, SKY = ['lobby', 'talk', 'own', 'end'], NAMES = new Map();
const missionControl = () => { const c = window.AG_CONFIG; return !!(c && c.missionControlFor && c.missionControlFor(window.AuthCore ? window.AuthCore.auth.currentUser : null)); };
function frame(lesson, code = '') {
    const old = document.querySelector('.mc-strip'); if (old) old.remove();
    root.classList.remove('lk-sky');
    if (!missionControl()) return { on: false, at() {}, off() {} };
    const el = document.createElement('div');
    el.className = 'mc-strip';
    el.innerHTML = `<b>Mission Control</b>${NAMES.get(code) ? `<span class="mc-class">${esc(NAMES.get(code))}</span>` : ''}<ol class="mc-track" aria-label="Where the class is"></ol>`;
    lesson.host.bar.closest('header').prepend(el);
    root.classList.add('lk-mc');
    return {
        on: true,
        at(rec, view = rec.phase) {
            root.classList.toggle('lk-sky', SKY.includes(view) || (!isBefore(rec) && !isTogether(rec) && (lesson.sky || []).includes(view)));
            el.querySelector('ol').innerHTML = trackOf(rec, view).slice(code ? 0 : 1).map((s) => `<li class="${s.state}"${s.state === 'on' ? ' aria-current="step"' : ''}>${s.vote && s.state !== 'on' ? '<span class="sr">Vote </span>' : ''}${s.label}${s.state === 'did' ? '<span class="sr">, done</span>' : ''}</li>`).join('');
        },
        off() { el.remove(); root.classList.remove('lk-mc', 'lk-sky'); },
    };
}

// This teacher's classes, [{ code, name, live }]: `live` when this lesson is running there now.
export async function myLiveClasses(uid, lessonId) {
    const c = window.AuthCore;
    const snap = await getDocs(query(collection(c.db, 'artifacts', c.appId, 'classrooms'), where('teacherUid', '==', uid)));
    const out = snap.docs.map((d) => ({ code: d.id, name: d.data().name || (d.data().teacherName ? `${d.data().teacherName}'s class` : 'My class') }));
    out.forEach((k) => NAMES.set(k.code, k.name));
    await Promise.all(out.map(async (k) => {
        const s = await getDoc(liveRef(k.code)).catch(() => null);
        k.live = !!(s && s.exists() && s.data().lesson === lessonId && isLive(s.data()));
        k.group = k.live ? s.data().group : '';
    }));
    return out.sort((a, b) => a.name.localeCompare(b.name));
}

// Which class, and (from the dashboard, where the start screen was skipped) which level. With no class (AA-282,
// `local`), only the level. A lesson with too many levels for one list gives `sections` instead: pick one, then its levels.
export function setUpBoard(lesson, { uid, classes, group, askGroup, local }) {
    const { body, foot } = lesson.host;
    lesson.enter('setup');
    const mc = root.classList.contains('lk-live') ? frame(lesson) : { off() {} };   // The Dig picks a class on its own first screen
    const pick = classes.find((c) => c.live) || classes[0] || { code: '' };
    const radios = (name, list, on) => `<div class="lk-pick">${list.map(([v, t, note]) => `<label><input type="radio" name="${name}" value="${esc(v)}"${v === on ? ' checked' : ''}><span>${esc(t)}${note ? `<small>${esc(note)}</small>` : ''}</span></label>`).join('')}</div>`;
    const S = lesson.sections && lesson.sections(), from = S && (S.find((x) => x.groups.some((g) => g[0] === group)) || S[0]), named = (g) => (lesson.groupName ? lesson.groupName(g) : '');
    const levels = () => (S ? `<div><label class="lk-q" for="lk-sec">${esc(lesson.sectionAsk)}</label><select id="lk-sec" class="lk-sec">${S.map((x) => `<option value="${esc(x.id)}"${x === from ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div><fieldset><legend class="lk-q">${esc(lesson.groupAsk)}</legend><div id="lk-groups" class="lk-cols"></div></fieldset>`
        : `<fieldset><legend class="lk-q">${esc(lesson.groupAsk)}</legend>${radios('lk-group', lesson.groups, group)}</fieldset>`);
    // One live class at a time: say which one goes when she opens another lesson.
    const ends = S ? classes.filter((c) => c.live && (askGroup || c.group !== group)).map((c) => `<p class="lk-hint">${esc(c.name)} is live now in “${esc(named(c.group))}”. Opening a different lesson there ends that one.</p>`).join('') : '';
    body.innerHTML = `<span class="lk-tag">${local ? 'On the board' : 'Live with your class'}</span><h2>Teach it live</h2>${!askGroup && S ? `<p class="lk-q">${esc(named(group))}</p>` : ''}
        ${classes.length > 1 ? `<fieldset><legend class="lk-q">Which class?</legend>${radios('lk-class', classes.map((c) => [c.code, c.name, c.live ? `${c.code} · live now` : c.code]), pick.code)}</fieldset>` : ''}
        ${askGroup ? levels() : ''}${ends}`;
    foot.innerHTML = `<button class="lk-ghost" id="lk-back" type="button">Back</button><button class="lk-cta" id="lk-open" type="button">${local ? 'Start' : 'Open the lobby'}</button>`;
    const val = (n, d) => { const r = body.querySelector(`input[name="${n}"]:checked`); return r ? r.value : d; };
    if (askGroup && S) {
        const sec = body.querySelector('#lk-sec'), list = () => { const x = S.find((y) => y.id === sec.value); body.querySelector('#lk-groups').innerHTML = radios('lk-group', x.groups, x.groups.some((g) => g[0] === group) ? group : x.groups[0][0]); };
        sec.onchange = list; list();
    }
    foot.querySelector('#lk-back').onclick = () => { mc.off(); lesson.leave(); };
    foot.querySelector('#lk-open').onclick = () => openBoard(lesson, { uid, code: val('lk-class', pick.code), group: val('lk-group', group), local });
    const h = body.querySelector('h2'); h.tabIndex = -1; h.focus({ preventScroll: true });
}

// `local` (AA-282): the same board with no class behind it, for a teacher who has none or is signed out. The record stays in
// this page: nothing is read or written, every vote is raised hands, and there is no report.
export async function openBoard(lesson, { uid, code, group, local = false }) {
    const { body, foot, bar } = lesson.host, mc = frame(lesson, code);
    const HANDS_KEY = `ag-live-hands-${code}`;
    let rec = null, ballots = [], hands = null, drawn = '', heard = false, stops = [], tick = 0, closed = false, busy = false, ending = false, slow = 0;
    let counted = false;   // after a reload the ballots take a moment: until then, the number on the record
    const hereNow = (r) => (counted ? hereOf(r, ballots) : Math.max(r.here || 0, hereOf(r, ballots)));
    const $ = (id) => body.querySelector(`#${id}`) || foot.querySelector(`#${id}`);
    const say = (t) => lesson.say(t);
    // The lesson's own words, as HTML and as plain text (AA-282): a math lesson writes fractions and powers its own way.
    const H = lesson.html || esc, P = lesson.plain || same;
    const words = (o) => `${H(o[1])}${o[3] ? `<small class="lk-sub">${H(o[3])}</small>` : ''}`;
    const mark = (s, k) => (s.marks || LETTERS)[k];          // choices already called A and B are marked 1 to 4
    const asks = (s) => s.title !== s.q;                     // a stop whose title is its question says it once
    const per = (x, r = rec) => (typeof x === 'function' ? x(r.group) : x);

    // ---- writing ------------------------------------------------------------------------------
    const leave = () => { sized.disconnect(); redrawn.disconnect(); document.fonts.removeEventListener('loadingdone', fit); body.removeEventListener('load', fit, true); plain(); mc.off(); lesson.leave(); };
    const clean = (r) => { const { startedAt, changedAt, ...rest } = r; return { ...rest, startedAt: startedAt || serverTimestamp(), changedAt: serverTimestamp() }; };
    // `keep`: the class's counts go to its report in the same write as they go up on the board.
    function write(next, { keep = false } = {}) {
        if (local) { rec = { ...next }; hands = rec.phase === 'vote' ? {} : null; if (rec.phase !== 'end') draw(); return Promise.resolve(); }
        const b = writeBatch(window.AuthCore.db);
        b.set(liveRef(code), clean(next));
        if (keep) {
            const first = Object.keys(rec.counts).length === 0;
            b.set(doc(window.AuthCore.db, ...at(code, 'live_results', next.run)), {
                v: 1, lesson: next.lesson, classroomCode: code, teacherUid: uid, group: next.group, here: hereNow(next), counts: next.counts,
                ...(first ? { createdAt: serverTimestamp() } : {}), updatedAt: serverTimestamp(),
            }, { merge: true });
        }
        return b.commit().catch((e) => { console.warn('[live] not saved', e && e.code); trouble('That didn\'t save. Check your connection, then try again.'); throw e; });
    }
    // 3 hours with no change and the class is over: a laptop that slept that long gets its report.
    const stale = () => !!(rec && rec.changedAt && !isLive(rec));
    const go = (next, opts) => { if (stale()) { end(); return; } write(next, opts).catch(() => {}); };
    async function clearBallots(all) {
        const snap = await getDocs(ballotsOf(code));
        const old = snap.docs.filter((d) => all || d.data().run !== rec.run);
        for (let i = 0; i < old.length; i += 400) {
            const b = writeBatch(window.AuthCore.db);
            old.slice(i, i + 400).forEach((d) => b.delete(d.ref));
            await b.commit();
        }
    }

    // ---- the bar: join code, their own pace, end ------------------------------------------------
    const ctl = document.createElement('div');
    ctl.className = 'lk-ctl';
    ctl.innerHTML = `<span class="lk-net" role="status"></span>${local ? '' : `<span class="lk-join">Join: <b>${esc(code)}</b></span>`}<button class="lk-ghost" type="button" data-lk="own">${local ? 'On to practice' : 'Let them finish on their own'}</button><button class="lk-ghost" type="button" data-lk="end">End class</button>`;
    ctl.querySelector('[data-lk="own"]').onclick = own;
    ctl.querySelector('[data-lk="end"]').onclick = end;
    const net = ctl.querySelector('.lk-net');
    const online = (ok) => { net.textContent = ok || local ? '' : 'Reconnecting…'; };
    function trouble(t) { net.textContent = t; }
    const offline = () => online(false);
    window.addEventListener('offline', offline);
    const woke = () => { if (document.visibilityState === 'visible' && !closed && stale()) end(); };
    document.addEventListener('visibilitychange', woke);

    // ---- drawing --------------------------------------------------------------------------------
    const stop = () => lesson.stops(rec.group)[rec.stop];
    const opts = (s) => rec.order[s.id].map((id) => s.opts.find((o) => o[0] === id));
    const answer = (s) => (s.noAnswer ? null : s.opts.find((o) => o[2])[0]);
    // What the report counts: the answer, or for a stop with none (AA-255), the words of every choice.
    const listed = (group) => lesson.stops(group).map((s) => ({ id: s.id, title: P(s.title), answer: answer(s), ...(s.noAnswer ? { words: Object.fromEntries(s.opts.map((o) => [o[0], P(o[1])])) } : {}) }));
    const checkWord = (s) => s.checkWord || lesson.checkWord;
    // `s.tag`: a lesson whose first vote isn't its own Case 1 says which Case it is (AA-189).
    const head = (s) => `<span class="lk-tag">${s.tag ? esc(s.tag) : `${esc(lesson.stopWord)} ${rec.stop + 1} of ${rec.stops.length}`}</span>${s.challenge ? ' <span class="lk-tag lk-chal">Challenge</span>' : ''}`;
    const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;

    // The question and the choices are as big as the panel lets them be, so the back row can read them: 30px on a 1366x768
    // laptop, more on a bigger board, never below the lesson's own size. A question too long for the panel even then drops
    // what it can spare (.lk-tight) and tries again. Run whenever the panel, or what is in it, changes: hands to type, votes,
    // the answer. A phone's one long column keeps its own size. Styles: .lk-fit and .lk-tight in live-kit.css.
    const panel = body.parentNode, plain = () => { body.classList.remove('lk-fit'); panel.classList.remove('lk-tight'); };
    function fit() {
        const list = body.querySelector('.lk-big');
        plain();
        if (!list || !window.matchMedia('(min-width: 821px)').matches) return;
        const least = Math.ceil(parseFloat(getComputedStyle(list).fontSize));
        const most = Math.round(Math.max(26, Math.min(44, window.innerWidth * 0.022, window.innerHeight * 0.0391)));
        const over = () => body.scrollHeight > body.clientHeight + 1 || [...list.children].some((li) => li.scrollWidth > li.clientWidth + 1);
        for (const tight of [false, true]) {
            panel.classList.toggle('lk-tight', tight);
            body.classList.add('lk-fit');
            for (let px = most; px > least; px -= 1) { body.style.setProperty('--lk-size', `${px}px`); if (!over()) return; }
            body.classList.remove('lk-fit');
            if (!over()) return;
        }
    }
    const sized = new ResizeObserver(() => requestAnimationFrame(() => { if (!closed) fit(); })), redrawn = new MutationObserver(fit);
    sized.observe(body); redrawn.observe(body, { childList: true, subtree: true });
    // On slow Wi-Fi a font or a picture arrives after the words, and they wrap again in the same panel.
    document.fonts.addEventListener('loadingdone', fit); body.addEventListener('load', fit, true);

    function draw() {
        clearInterval(tick);
        const s = stop();
        ctl.querySelector('[data-lk="own"]').hidden = rec.phase === 'own';
        if (!local) ctl.querySelector('.lk-join').hidden = mc.on && rec.phase === 'lobby';   // the lobby shows it big
        mc.at(rec);
        ({ lobby: drawLobby, film: () => (isBefore(rec) ? drawBefore(s) : isTry(rec) ? drawTry(s) : isTogether(rec) && lesson.together ? drawTogether() : lesson.film(() => openStop(0))), vote: () => drawVote(s), count: () => drawVote(s), bars: () => drawBars(s), talk: () => drawTalk(s), rock: () => drawRock(s), own: drawOwn })[rec.phase]();
        body.scrollTop = 0;
    }
    function drawLobby() {
        lesson.scene('lobby');
        body.innerHTML = `<div class="lk-lob"><span class="lk-tag">Live with your class</span><h2 class="sr">Join this class</h2><p class="lk-url">allgoodacademy.com/join</p><p class="lk-code" aria-label="Class code ${esc([...code].join(' '))}">${esc(code)}</p><p class="lk-here" id="lk-here" role="status"></p><div class="lk-seats" id="lk-seats" aria-hidden="true"></div><p class="lk-hint">Students already in your class don't need the code. They see it on their Home.</p>${lesson.lobbyText ? `<p class="lk-q">${esc(lesson.lobbyText)}</p>` : ''}${mc.on ? '<p class="lk-hint mc-teacher">Teacher: to see who has answered, open Mission Control on your phone and tap <b>Live now</b>.</p>' : ''}</div>`;
        foot.innerHTML = `<button class="lk-ghost" id="lk-back" type="button">Back</button><button class="lk-cta" id="lk-go" type="button">${mc.on ? 'Launch' : lesson.noFilm ? 'Start' : 'Start the intro'}</button>`;
        $('lk-back').onclick = () => end({ quiet: true });
        $('lk-go').onclick = () => { track('live_start', { itemId: rec.lesson, count: hereNow(rec) }); if (lesson.noFilm) openStop(0); else go(moves.film(rec)); };
        say(`Lobby. Students join at allgoodacademy.com/join with the code ${[...code].join(' ')}.`);
        update();
    }
    // A stop's first vote, or the activity that comes before it.
    const openStop = (i) => go(lesson.stops(rec.group)[i].before ? moves.before(rec, i) : moves.ask(rec, i, 1));
    // Something to tap on the board first (AA-205): the teacher does it with the class, then opens the
    // vote. A view of this screen only, so a reload starts it over; students see "Eyes on the board".
    function drawBefore(s) {
        const t = s.before.title || s.title;
        lesson.scene('before', s, rec.stop);
        body.innerHTML = `${s.before.tag ? `<span class="lk-tag">${esc(s.before.tag)}</span>` : head(s)}<h2>${H(t)}</h2>${s.before.setup ? `<p>${s.before.setup}</p>` : ''}${s.before.todo ? `<p class="lk-q">${esc(s.before.todo)}</p>` : ''}${s.before.note ? `<p class="lk-hint">${esc(s.before.note)}</p>` : ''}`;
        foot.innerHTML = `<button class="lk-cta" id="lk-vote" type="button" disabled>${s.try ? 'Let them try one' : 'Open the vote'}</button>`;
        $('lk-vote').onclick = () => go(s.try ? moves.tryIt(rec) : moves.ask(rec, rec.stop, 1));
        say(`${P(t)}. ${s.before.todo || ''}`);
        lesson.before(s, () => { const b = $('lk-vote'); if (b && b.disabled) { b.disabled = false; if (!s.try) say('All done. Open the vote when you\'re ready.'); } });
    }
    // Their turn (AA-282): every student has this one on their own screen, and it is on the board too for a class with no
    // devices. Nothing is stored and nothing is counted, so the teacher says when to move on.
    function drawTry(s) {
        lesson.scene('try', s, rec.stop);
        body.innerHTML = `<span class="lk-tag">Your turn</span><h2>${local ? 'Work this one out together' : 'Try this one on your own screen'}</h2><p>${local ? 'Give everyone a minute, then have them call it out.' : 'No device? Work it out with someone near you.'}</p><p class="lk-hint">This one isn't saved or counted. Open the next vote when the class is ready.</p>`;
        foot.innerHTML = '<button class="lk-ghost" id="lk-rewind" type="button">Back to the steps</button><button class="lk-cta" id="lk-vote" type="button">Open the vote</button>';
        $('lk-rewind').onclick = () => go(moves.before(rec, rec.stop));
        $('lk-vote').onclick = () => go(moves.ask(rec, rec.stop, 1));
        lesson.tryBoard(s);
        say('Your turn. Try this one.');
    }
    // Off the screen, after the last vote (AA-268): the class does something with each other. The lesson gives the words and
    // the picture side; students see one line. Nothing is stored and nothing is counted, so the teacher says when to move on.
    const afterLast = () => (lesson.together ? go(moves.together(rec)) : own());
    const lastWord = () => esc(lesson.together ? lesson.together.go : lesson.aloneButton);
    function drawTogether() {
        const t = lesson.together;
        lesson.scene('together');
        body.innerHTML = `<span class="lk-tag">${esc(t.tag)}</span><h2>${esc(t.title)}</h2>${t.body}`;
        foot.innerHTML = `<button class="lk-cta" id="lk-next" type="button">${esc(lesson.aloneButton)}</button>`;
        $('lk-next').onclick = own;
        say(`${t.title} ${t.say}`);
    }
    function drawVote(s) {
        const two = rec.round === 2;
        lesson.scene('vote', s, rec.stop);
        body.innerHTML = `${head(s)}${!two && lesson.hear ? lesson.hear(s) : ''}<h2${asks(s) ? '' : ' class="lk-qh"'}>${H(s.title)}</h2>${two ? `<p${asks(s) ? ' class="lk-spare"' : ''}>${asks(s) ? '' : '<b>Vote again.</b> '}<span class="lk-spare">You've heard each other's reasons. Keep your answer or change it.</span></p>` : s.setup ? `<p>${s.setup}</p>` : ''}${asks(s) ? `<p class="lk-q">${two ? 'Vote again: ' : ''}${H(s.q)}</p>` : ''}
            <ol class="lk-big" aria-label="Choices">${opts(s).map((o, k) => `<li><i>${mark(s, k)}</i><span>${words(o)}</span></li>`).join('')}</ol><div id="lk-hands"></div>`;
        foot.innerHTML = '<div class="lk-tally"><b id="lk-n" role="status"></b><span aria-hidden="true"><i id="lk-bar"></i></span></div><p class="lk-few" id="lk-few" hidden></p><button class="lk-ghost" id="lk-count" type="button">Count hands</button><button class="lk-cta" id="lk-show" type="button">Show answers</button>';
        $('lk-count').onclick = () => { hands = hands ? null : {}; keepHands(); drawHands(s, true); };
        $('lk-show').onclick = show;
        $('lk-count').hidden = local;
        drawHands(s, false);
        if (rec.phase === 'vote') say(`${two ? 'Vote again.' : 'Voting is open.'} ${P(s.q)}`);
        else show();   // the page was reloaded between closing the vote and counting it
    }
    const handsFor = () => `${rec.run}|${rec.stopId}|${rec.round}`;
    function keepHands() { try { if (hands) sessionStorage.setItem(HANDS_KEY, JSON.stringify({ k: handsFor(), hands })); else sessionStorage.removeItem(HANDS_KEY); } catch (e) { /* not kept over a reload */ } }
    function readHands() { try { const h = JSON.parse(sessionStorage.getItem(HANDS_KEY)); return h && h.k === handsFor() ? h.hands : null; } catch (e) { return null; } }
    function drawHands(s, focus) {
        $('lk-count').textContent = hands ? 'Use devices' : 'Count hands';
        $('lk-hands').innerHTML = !hands ? '' : `<fieldset class="lk-hands"><legend>${local ? 'Hands up for each one. Type how many you count.' : 'No devices? Type the hands you count.'}</legend><div>${opts(s).map((o, k) => `<label>${mark(s, k)}<input type="number" min="0" max="99" inputmode="numeric" data-h="${esc(o[0])}" value="${hands[o[0]] == null ? '' : hands[o[0]]}" aria-label="Hands for ${mark(s, k)}: ${esc(P(o[1]))}${o[3] ? ` ${esc(P(o[3]))}` : ''}"></label>`).join('')}</div></fieldset>`;
        $('lk-hands').querySelectorAll('input').forEach((i) => { i.oninput = () => { hands[i.dataset.h] = i.value; keepHands(); update(); }; });
        if (focus) { const i = $('lk-hands').querySelector('input'); (i || $('lk-count')).focus(); }
        update();
    }
    // The parts that move while a screen is up: the counts.
    function update() {
        if (!rec) return;
        const here = hereNow(rec);
        if (rec.phase === 'lobby' && $('lk-here')) {
            const w = mc.on ? `${here === 1 ? 'student' : 'students'} aboard` : `${here === 1 ? 'student is' : 'students are'} here`;
            if ($('lk-here').textContent !== `${here} ${w}`) $('lk-here').innerHTML = `<b>${here}</b> ${w}`;
            $('lk-seats').innerHTML = Array.from({ length: Math.min(60, here) }, () => '<i></i>').join('');
        } else if ((rec.phase === 'vote' || rec.phase === 'count') && $('lk-n')) {
            const k = hands ? sum(cleanHands(rec, hands)) : answeredOf(rec, ballots);
            const t = hands ? n(k, 'hand', 'hands') : `${k} of ${here} answered`;
            if ($('lk-n').textContent !== t) $('lk-n').textContent = t;
            $('lk-bar').style.width = `${hands ? (k ? 100 : 0) : Math.min(100, (k / Math.max(1, here)) * 100)}%`;
            const need = local ? 0 : hands ? 1 : MIN_SHOW, b = $('lk-show');
            const off = busy || k < need;
            b.disabled = off;
            b.textContent = busy ? 'Counting…' : local && !k ? 'Skip the count' : 'Show answers';
            const few = $('lk-few');
            few.hidden = !!hands || busy || k >= need;
            few.textContent = here < MIN_SHOW ? 'Fewer than 5 on devices? Count hands instead.' : 'Show answers opens at 5 answers.';
        } else if (rec.phase === 'own' && $('lk-pace')) {
            const p = paceOf(rec, ballots);
            // A lesson with a debrief: it's the next thing to press once everyone here has finished.
            if ($('lk-debrief')) { const all = here > 0 && p.done === here; $('lk-debrief').className = all ? 'lk-cta' : 'lk-ghost'; $('lk-end').className = all ? 'lk-ghost' : 'lk-cta'; }
            $('lk-pace').innerHTML = [[lesson.paceWords[0], p.go], [lesson.paceWords[1], p.mesa], ['Finished', p.done]].map(([t, k]) => `<div class="lk-prow"><span>${esc(t)}</span><span>${k}</span></div><div class="lk-pbar" aria-hidden="true"><i style="width:${(k / Math.max(1, here)) * 100}%"></i></div>`).join('');
        }
    }
    // Close the vote, then read every ballot from the server: nobody can change one in between.
    async function show() {
        if (busy) return;
        if (local && !sum(cleanHands(rec, hands))) { go(moves.rock(rec)); return; }
        if (hands) { go(moves.show(rec, cleanHands(rec, hands), true), { keep: true }); return; }
        busy = true; update();
        try {
            if (rec.phase !== 'count') await write(moves.close(rec));
            const snap = await getDocsFromServer(query(ballotsOf(code), where('run', '==', rec.run)));
            ballots = snap.docs.map((d) => d.data());
            busy = false;
            await write(moves.show({ ...rec, phase: 'count' }, tally(rec, ballots), false), { keep: true });
        } catch (e) {
            console.warn('[live] the count did not finish', e && e.code);
            busy = false; trouble('The count didn\'t finish. Press Show answers to try again.'); update();
        }
    }
    function drawBars(s) {
        const c = rec.counts[s.id] || {}, now = c[`r${rec.round}`] || {}, two = rec.round === 2, tot = sum(now) || 1, split = isSplit(now);
        lesson.scene('bars', s, rec.stop);
        body.innerHTML = `${head(s)}<h2${asks(s) ? '' : ' class="lk-qh"'}>${H(s.title)}</h2>${asks(s) ? `<p class="lk-q">${H(s.q)}</p>` : ''}
            <ol class="lk-big" aria-label="${two ? 'First vote and second vote' : 'Votes'} for each choice">${opts(s).map((o, k) => {
                const v = now[o[0]] || 0, was = two ? (c.r1 || {})[o[0]] || 0 : null;
                return `<li><u data-w="${(v / tot) * 100}"></u><i>${mark(s, k)}</i><span>${words(o)}</span><strong>${two ? `<small><span class="sr">First vote </span>${was}<span aria-hidden="true"> → </span><span class="sr">, second vote </span></small>` : ''}${v}<span class="sr"> ${v === 1 ? 'vote' : 'votes'}</span></strong></li>`;
            }).join('')}</ol>
            <p class="lk-nudge">${two ? 'First vote on the left, second vote on the right. Ask someone who changed: what convinced you?' : split ? 'The room is split. That\'s a good time to talk it over.' : s.noAnswer ? 'Most of the class picked one line. Ask one student why.' : `Most of the class agrees. Ask one student for a reason, then ${esc(checkWord(s).toLowerCase())}.`}</p>`;
        const ck = (main) => `<button class="${main ? 'lk-cta' : 'lk-ghost'}" id="lk-check" type="button">${esc(checkWord(s))}</button>`;
        foot.innerHTML = two ? ck(true) : split ? `${ck(false)}<button class="lk-cta" id="lk-talk" type="button">Talk it over, 1 minute</button>` : `<button class="lk-ghost" id="lk-talk" type="button">Talk it over</button>${ck(true)}`;
        $('lk-check').onclick = () => go(moves.rock(rec));
        if ($('lk-talk')) $('lk-talk').onclick = () => go(moves.talk(rec, Date.now()));
        setTimeout(() => body.querySelectorAll('.lk-big u').forEach((u) => { u.style.width = `${u.dataset.w}%`; }), 40);
        say('The answers are on the board.');
    }
    function drawTalk(s) {
        lesson.scene('talk', s, rec.stop);
        body.innerHTML = `${head(s)}<h2>${H(s.title)}</h2><p class="lk-clock" id="lk-clock" role="timer"></p><p class="lk-talk1">Turn to someone near you.</p><p class="lk-talk2">${esc(lesson.talkAsk)}</p>`;
        foot.innerHTML = '<button class="lk-ghost" id="lk-more" type="button">Add 30 seconds</button><button class="lk-cta" id="lk-again" type="button">Vote again</button>';
        $('lk-more').onclick = () => go(moves.more(rec, Date.now()));
        $('lk-again').onclick = () => go(moves.ask(rec, rec.stop, 2));
        let told = false;
        const show2 = () => {
            const left = Math.max(0, Math.min(3600, Math.ceil((rec.until - Date.now()) / 1000)));
            if ($('lk-clock')) $('lk-clock').textContent = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Time';
            if (left) told = false; else if (!told) { told = true; say('Time. Vote again when you\'re ready.'); }
        };
        show2(); tick = setInterval(show2, 250);
        say('Talk it over. One minute.');
    }
    // Mission Control's reveal: every choice, with the answer lit and the rest stepped back.
    const choices = (s) => `<ol class="lk-big mc-answers" aria-label="Choices">${opts(s).map((o, k) => `<li class="${o[2] ? 'yes' : 'no'}"><i>${mark(s, k)}</i><span>${words(o)}</span>${o[2] ? `<strong>${esc(s.answerWord || lesson.answerWord)}</strong>` : ''}</li>`).join('')}</ol>`;
    // No right answer (AA-255): every choice the same, each with what they say back, in the class's own order.
    const replies = (s) => `<ol class="lk-big lk-back" aria-label="What each line gets back">${opts(s).map((o, k) => `<li><i>${LETTERS[k]}</i><span>${words(o)}<small class="lk-sub"><b>${esc(s.backWord)}:</b> ${esc(s.back(o[0], rec))}</small></span></li>`).join('')}</ol>`;
    function drawReplies(s) {
        const c = rec.counts[s.id] || {}, top = lesson.playOn ? topOf(c.r2 || c.r1) : [], last = rec.stop === rec.stops.length - 1;
        body.innerHTML = `${head(s)}<h2 class="lk-rhead" tabindex="-1">${esc(s.head)}</h2>${replies(s)}${s.body}${top.length > 1 ? '<p class="lk-nudge">It\'s a tie. Pick one to keep going with.</p>' : ''}`;
        // The lesson can play on from the class's top choice, on this screen only (the record stays at this stop).
        foot.innerHTML = top.length ? top.map((id) => `<button class="lk-cta" type="button" data-play="${esc(id)}">${esc(lesson.playWord)} ${esc(letterOf(rec, s.id, id))}</button>`).join('')
            : `<button class="lk-cta" id="lk-next" type="button">${last ? lastWord() : `Next ${esc(lesson.stopWord.toLowerCase())}`}</button>`;
        const next = () => (last ? afterLast() : openStop(rec.stop + 1));
        if ($('lk-next')) $('lk-next').onclick = next;
        foot.querySelectorAll('[data-play]').forEach((b) => {
            b.onclick = () => lesson.playOn({ stop: s, choice: b.dataset.play, rec, body, foot, letters: LETTERS, say, doneWord: last ? lastWord() : esc(`Next ${lesson.stopWord.toLowerCase()}`),
                done: (on) => { if (on) next(); else { drawReplies(s); body.querySelector('h2').focus({ preventScroll: true }); } } });
        });
        lesson.scene('rock', s, rec.stop);
        say(`${s.head}. ${opts(s).map((o, k) => `${LETTERS[k]}: ${s.back(o[0], rec)}`).join(' ')}`);
    }
    function drawRock(s) {
        if (s.noAnswer) { drawReplies(s); return; }
        const c = rec.counts[s.id] || {}, a = answer(s), last = rec.stop === rec.stops.length - 1;
        const of = (r) => `${(r || {})[a] || 0} of ${sum(r)}`;
        const line = c.r2 ? `First vote: ${of(c.r1)} ${esc(lesson.hitWord)}. After talking: ${of(c.r2)}.` : c.r1 ? `${of(c.r1)} of you ${esc(lesson.hitWord)}.` : '';
        body.innerHTML = `${head(s)}<h2 class="lk-rhead">${H(s.head)}</h2>${mc.on ? choices(s) : `<div class="lk-ans"><b>${esc(s.answerWord || lesson.answerWord)}</b><span>${words(s.opts.find((o) => o[2]))}</span></div>`}${s.body}${line ? `<p class="lk-nudge">${line}</p>` : ''}${s.deep ? `<details class="deep"><summary>${esc(lesson.deepWord)}</summary>${s.deep}</details>` : ''}`;
        const then = last ? null : lesson.stops(rec.group)[rec.stop + 1].before;
        foot.innerHTML = `<button class="lk-cta" id="lk-next" type="button">${last ? lastWord() : (then && then.go) || `Next ${esc(lesson.stopWord.toLowerCase())}`}</button>`;
        $('lk-next').onclick = () => (last ? afterLast() : openStop(rec.stop + 1));
        lesson.scene('rock', s, rec.stop);
        say(P(s.head));
    }
    function own() {
        if (rec.phase === 'lobby') track('live_start', { itemId: rec.lesson, count: hereNow(rec) });
        const meta = endMeta(rec, hereNow(rec));
        if (!local) track('live_own_pace', { itemId: rec.lesson, stopsAnswered: meta.stopsAnswered, count: meta.count });
        go(moves.own(rec));
    }
    function drawOwn() {
        lesson.scene('own');
        body.innerHTML = `<span class="lk-tag">${mc.on ? 'Solo mission' : 'On their own'}</span><h2>${local ? 'Now try it on your own' : mc.on && lesson.ownHead ? esc(lesson.ownHead) : 'Everyone\'s at their own pace now'}</h2><p>${(local && per(lesson.ownLocal)) || (mc.on && per(lesson.ownLine)) || per(lesson.ownText)}</p>${local ? '' : `<div id="lk-pace"></div><p class="lk-hint">Counts only up here. ${mc.on ? 'Who has finished is in Mission Control on your phone, under <b>Live now</b>.' : 'Who finished is in your class report.'}${lesson.debrief ? ` ${esc(lesson.debriefHint)}` : ''}</p>`}`;
        foot.innerHTML = `<button class="lk-ghost" id="lk-bring" type="button">Bring everyone back</button>${lesson.debrief ? '<button class="lk-ghost" id="lk-debrief" type="button">Play the debrief</button>' : ''}<button class="lk-cta" id="lk-end" type="button">End class</button>`;
        if (lesson.debrief) $('lk-debrief').onclick = drawDebrief;
        $('lk-bring').onclick = () => go(moves.back(rec));
        $('lk-end').onclick = () => end();
        say('Everyone is at their own pace now.');
        update();
    }

    // The lesson's own ending, on the board (AA-189). A view of this screen only: the record still says
    // "own", so nobody's device changes, and a reload lands back on the counts.
    function drawDebrief() {
        mc.at(rec, 'debrief');
        body.innerHTML = lesson.debrief(rec.counts);
        foot.innerHTML = '<button class="lk-ghost" id="lk-back" type="button">Back to who\'s finished</button><button class="lk-cta" id="lk-end" type="button">End class</button>';
        $('lk-back').onclick = () => { mc.at(rec); drawOwn(); };
        $('lk-end').onclick = () => end();
        lesson.scene('debrief');
        body.scrollTop = 0; body.querySelector('h2').focus({ preventScroll: true });
        say('The debrief is on the board.');
    }

    // ---- the end ---------------------------------------------------------------------------------
    // The record says "end" first, so no phone writes again; then every ballot goes.
    async function end({ quiet = false } = {}) {
        if (busy || ending) return;
        ending = true;
        const before = rec, here = hereNow(rec);
        try { await write(moves.end(rec)); } catch (e) { ending = false; return; }
        if (before.phase !== 'lobby' && !local) track('live_end', endMeta(before, here));
        closeUp();
        if (!local) clearBallots(true).catch((e) => console.warn('[live] ballots left for the nightly sweep', e && e.code));
        if (quiet === true) { leave(); return; }
        finish(before);
    }
    const finish = (r) => (mc.on || local ? drawComplete(r) : drawReport(r));
    // The board's last screen is for the students (AA-217): the one thing to take with them. The report
    // is the teacher's, so it is never up here; the last line says where it is.
    function drawComplete(r) {
        lesson.scene('report');
        mc.at({ ...r, phase: 'end' });
        const up = bestMove(reportRows(r.counts, listed(r.group)).rows);
        body.innerHTML = `<div class="lk-lob mc-end"><span class="lk-tag">Mission complete</span><h2 tabindex="-1"${lesson.takeaway.lang ? ` lang="${esc(lesson.takeaway.lang)}"` : ''}>${esc(per(lesson.takeaway.head, r))}</h2><p class="mc-line">${esc(per(lesson.takeaway.line, r))}</p>${up ? `<p class="mc-moved">On ${esc(quoted(up.title, ','))} ${up.first.hit} of you had it at first. After talking it over, ${up.second.hit} did.</p>` : ''}<p class="lk-hint mc-teacher">${local ? 'Teacher: with a class of your own, students answer on their own devices and you get a report.' : 'Teacher: your report is in Mission Control, under <b>Class</b>, then <b>Reports</b>.'}</p></div>`;
        foot.innerHTML = '<button class="lk-ghost" id="lk-home" type="button">Back to the start</button><button class="lk-ghost" id="lk-anew" type="button">Teach it live again</button>';
        $('lk-home').onclick = leave;
        $('lk-anew').onclick = () => openBoard(lesson, { uid, code, group: r.group, local });
        body.scrollTop = 0; body.querySelector('h2').focus({ preventScroll: true });
        say(`Mission complete. ${per(lesson.takeaway.head, r)} ${per(lesson.takeaway.line, r)}`);
    }
    function drawReport(r) {
        lesson.scene('report');
        const { rows, again } = reportRows(r.counts, listed(r.group));
        body.innerHTML = `<div class="lk-rep"><span class="lk-tag">Only you see this</span><h2 tabindex="-1">${esc(lesson.reportHead)}</h2><p>Class counts from the live votes. No names, and nothing is graded.</p><div class="lk-two">
            <section><h3>${esc(lesson.reportHits)}</h3>${reportTable(rows, lesson.stopWord)}</section>
            <section><h3>What to do next</h3>${again ? `<p><b>Look again at: ${esc(again.title)}</b></p><p>It had the fewest matches. Open it tomorrow as a warm-up and ask for reasons first.</p>` : ''}<p>${lesson.reportAlone}</p></section></div></div>`;
        foot.innerHTML = '<button class="lk-ghost" id="lk-home" type="button">Back to the start</button><button class="lk-cta" id="lk-anew" type="button">Teach it live again</button>';
        $('lk-home').onclick = leave;
        $('lk-anew').onclick = () => openBoard(lesson, { uid, code, group: r.group, local });
        body.scrollTop = 0; body.querySelector('h2').focus({ preventScroll: true });
        say('Class ended. Your class counts are on the board.');
    }
    function closeUp() {
        closed = true; clearInterval(tick); clearTimeout(slow); stops.forEach((f) => f()); stops = []; ctl.remove();
        window.removeEventListener('offline', offline);
        document.removeEventListener('visibilitychange', woke);
        hands = null; try { sessionStorage.removeItem(HANDS_KEY); } catch (e) { /* nothing kept */ }
    }

    // ---- start, or come back ------------------------------------------------------------------------
    lesson.enter('board');
    body.innerHTML = '<p class="lk-hint" role="status">Opening your class…</p>'; foot.innerHTML = '';
    if (local) {
        bar.appendChild(ctl); lesson.resume({ group });
        rec = newRecord({ run: '', lesson: lesson.id, teacherUid: '', group, stops: lesson.stops(group).map((s) => s.id), order: lesson.order(group) });
        openStop(0); return;
    }
    let snap;
    try { snap = await getDoc(liveRef(code)); } catch (e) {
        console.warn('[live] could not open', e && e.code);
        body.innerHTML = '<h2>That class didn\'t open</h2><p>Check your connection, then try again. If this class is read-only on your plan, live lessons are off for it too.</p>';
        foot.innerHTML = '<button class="lk-cta" id="lk-home" type="button">Back to the start</button>';
        $('lk-home').onclick = () => { closeUp(); leave(); };
        return;
    }
    const was = snap.exists() ? snap.data() : null;
    lesson.remember(code);
    bar.appendChild(ctl);
    // With `sections` she named the lesson she wants, so a class still live in another one starts this one instead.
    if (was && isLive(was) && was.lesson === lesson.id && !(lesson.sections && group && was.group !== group)) { rec = was; lesson.resume(was); } else {
        lesson.resume({ group });
        rec = newRecord({ run: newRun(), lesson: lesson.id, teacherUid: uid, group, stops: lesson.stops(group).map((s) => s.id), order: lesson.order(group) });
        try { await write(rec); } catch (e) {
            body.innerHTML = '<h2>That class didn\'t open</h2><p>Check your connection, then try again. If this class is read-only on your plan, live lessons are off for it too.</p>';
            foot.innerHTML = '<button class="lk-cta" id="lk-home" type="button">Back to the start</button>';
            $('lk-home').onclick = () => { closeUp(); leave(); };
            return;
        }
        clearBallots(false).catch(() => {});
    }
    stops.push(onSnapshot(liveRef(code), { includeMetadataChanges: true }, (s) => {
        if (closed || ending || !s.exists()) return;
        // Still waiting on the network after 3 seconds: say so. (A write of our own is "pending" for a moment.)
        clearTimeout(slow);
        if (s.metadata.fromCache || s.metadata.hasPendingWrites) slow = setTimeout(() => online(false), 3000); else online(true);
        const d = s.data();
        if (d.run !== rec.run || d.phase === 'end') {   // ended or started again on another screen
            if (!s.metadata.hasPendingWrites) { const r = rec; closeUp(); if (d.run === r.run) finish({ ...r, ...d }); else leave(); }
            return;
        }
        const wasPhase = rec.phase; rec = { ...d };
        const key = `${d.phase === 'count' ? 'vote' : d.phase}|${d.stop}|${d.round}`;
        if (key !== drawn) { drawn = key; hands = d.phase === 'vote' ? readHands() : null; heard = true; draw(); } else if (wasPhase !== d.phase) update();
    }, (e) => { console.warn('[live] board stopped listening', e && e.code); trouble('Lost the class. Reload this page to come back.'); }));
    stops.push(onSnapshot(query(ballotsOf(code), where('run', '==', rec.run)), (s) => { ballots = s.docs.map((d) => d.data()); counted = true; if (heard) update(); }, (e) => console.warn('[live] votes stopped', e && e.code)));
}

// The table Mission Control's class report shares (public/mission-control/teacher.js).
export function reportTable(rows, word) {
    if (rows.some((r) => r.lines)) return rows.map((r) => splitTable(r, 'lk-sum')).join('');
    return rows.length ? `<table class="lk-sum"><thead><tr><th scope="col">${esc(word)}</th><th scope="col">First vote</th><th scope="col">After talking</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.title)}</th><td><b>${r.first.hit}</b> of ${r.first.of}</td><td>${r.second ? `<b>${r.second.hit}</b> of ${r.second.of}` : 'No second vote'}</td></tr>`).join('')}</tbody></table>` : '<p>No votes yet.</p>';
}
