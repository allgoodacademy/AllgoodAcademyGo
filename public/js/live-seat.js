// TEACH IT LIVE, one student's seat (AA-188, TL1, 2026-12-23): the student's side of the live kit.
//
//   const { takeSeat } = await import('/js/live-seat.js');
//   const seat = takeSeat(lesson, { code });      // the page was opened at <lesson>#live=CODE
//   seat.pace('mesa')                             // on their own: where they are now
//
// One question at a time, big buttons, and "Eyes on the board" in between. Everything shown is the
// lesson's own text, looked up by id ("Leave class", in the bar on every screen, goes to their Home, since the
// site nav is put away here: NV1): nothing written on the board's record is ever shown as it is.
// The screen follows the live record (live-core.js), so a dropped connection or a late join lands
// wherever the class is. A vote is one letter in the student's own ballot document; it never
// becomes a score, a first try or a finish.
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { LETTERS, isLive, isBefore, isTry, isTogether, choiceOf, doneStops } from '/js/live-core.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function takeSeat(lesson, { code, lang }) {
    const el = document.createElement('div');
    el.className = 'lk-seat';
    if (lang) el.lang = lang;
    el.innerHTML = `<header><b>${esc(lesson.name)}</b><span>Live with your class</span><a class="lk-leave" href="/">Leave class</a></header><main id="lk-scr" tabindex="-1"></main><p class="sr" id="lk-say" role="status" aria-live="polite"></p>`;
    document.body.appendChild(el);
    const scr = el.querySelector('#lk-scr');
    // The lesson's own words, as HTML and as plain text, and its own marks for choices already called A and B (AA-282).
    const H = lesson.html || esc, P = lesson.plain || ((s) => String(s == null ? '' : s));
    const words = (o) => `${H(o[1])}${o[3] ? `<small class="lk-sub">${H(o[3])}</small>` : ''}`;
    const mark = (s, l) => (s && s.marks ? s.marks[LETTERS.indexOf(l)] : l);
    let rec = null, uid = null, off = false, solo = false, over = false, lobbied = false, key = '', slow = 0, pace = '', sentPace = '', stop = () => {};
    // This student's letters, by "stop|round": what they tapped, and what the class has on record.
    const mine = {}, kept = {};
    const say = (t) => { const s = el.querySelector('#lk-say'); if (s.textContent !== t) s.textContent = t; };
    const refs = () => { const c = window.AuthCore, base = ['artifacts', c.appId, 'classrooms', code]; return { live: doc(c.db, ...base, 'live', 'now'), ballot: doc(c.db, ...base, 'live_ballots', uid) }; };
    const at = (round) => `${rec.stopId}|${round}`;
    const lastPick = () => mine[at(2)] || mine[at(1)] || '';

    function put(html, words) {
        const had = scr.contains(document.activeElement) || document.activeElement === document.body;
        scr.innerHTML = html; scr.scrollTop = 0;
        // Taller than a short screen, with nothing in it to tab to: the arrow keys still scroll it.
        scr.tabIndex = scr.scrollHeight > scr.clientHeight + 1 && !scr.querySelector('button, input, a') ? 0 : -1;
        if (had) scr.focus({ preventScroll: true });
        say(words);
    }
    const mid = (h, p, more = '') => `<div class="lk-mid"><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}${more}</div>`;
    const links = (first) => `<p class="lk-links">${first}<a class="lk-ghost" href="/">Go to my Home</a></p>`;

    function draw(force) {
        if (over || solo) return;
        const s = rec && lesson.stops(rec.group).find((x) => x.id === rec.stopId);
        const k = off ? 'off' : !rec ? 'wait' : `${rec.phase}|${rec.stopId}|${rec.round}`;
        if (k === key && !force) return;
        const fresh = k !== key; key = k;
        if (off) return put(mid('Reconnecting…', 'Your answers are safe. You\'ll come back to wherever the class is.'), 'Reconnecting.');
        if (!rec) return put(mid('Finding your class…', ''), '');
        const p1 = mine[at(1)], pick = lastPick();
        const picked = (l) => `You picked <b>${mark(s, l)}</b>.`;
        scr.classList.toggle('lk-pair', !!(s && s.pic && (rec.phase === 'vote' || rec.phase === 'rock')));
        switch (rec.phase) {
        case 'lobby': put(mid('You\'re in.', 'Eyes on the board. It starts soon.'), 'You\'re in. Eyes on the board. It starts soon.'); return lobby();
        case 'film':
            // Their turn (AA-282): the lesson draws it, and nothing they do in it is sent or kept.
            if (isTry(rec) && lesson.tryIt) { put('<h1>Your turn</h1><div class="lk-try"></div><p class="lk-note">This one isn\'t saved or counted.</p>', 'Your turn. Try this one on your screen.'); return lesson.tryIt(s, scr.querySelector('.lk-try')); }
            if (isTogether(rec) && lesson.together) return put(mid(esc(lesson.together.seat[0]), esc(lesson.together.seat[1])), lesson.together.seat.join(' '));
            return put(mid('Eyes on the board', isBefore(rec) ? 'The next question comes right after this.' : 'Your first question comes right after this.'), 'Eyes on the board.');
        case 'vote': return drawVote(s, p1, fresh);
        case 'count':
        case 'bars': {
            const l = mine[at(rec.round)];
            return put(mid('Look at the board', l ? `${picked(l)} Only you can see that.` : ((rec.counts[rec.stopId] || {}).hands || []).includes(rec.round) ? 'Your teacher counted hands for this one.' : 'You didn\'t answer this one. That\'s okay, you\'ll get the next.'), 'The answers are going up. Look at the board.');
        }
        case 'talk': return put(mid('Talk it over', `${p1 ? `${picked(p1)} ` : ''}${esc(lesson.talkSeat)}`, '<p class="lk-note">You\'ll vote again in a minute.</p>'), 'Talk it over with someone near you.');
        case 'rock': {
            // No right answer (AA-255): their own line and what comes back to it. Nothing says which was better.
            if (s.noAnswer) {
                const own = pick && choiceOf(rec, rec.stopId, pick), o = own && s.opts.find((x) => x[0] === own);
                if (!o) return put(mid('Eyes on the board', esc(s.head)), `Eyes on the board. ${s.head}.`);
                const back = s.back(own, rec);
                return put(`<h1 class="sr">${esc(s.title)}</h1><div class="lk-you"><small>You picked</small>${words(o)}</div><div class="lk-you"><small>${esc(s.head)}</small>${esc(back)}</div><p class="lk-note">Eyes on the board for the rest.</p>`, `${s.head}: ${back}`);
            }
            const right = s.opts.find((o) => o[2]), id = pick && choiceOf(rec, rec.stopId, pick), hit = id === right[0], w = id && s.opts.find((o) => o[0] === id);
            return put(`<h1 class="sr">${H(s.title)}</h1>${s.pic ? `<div class="lk-side">${s.picAfter || s.pic}</div><div class="lk-side">` : ''}${w ? `<div class="lk-you${hit ? ' rock' : ''}"><small>${hit ? esc(lesson.agreeWord) : 'You picked'}</small>${words(w)}</div>` : ''}${hit ? '' : `<div class="lk-you rock"><small>${esc(s.answerWord || lesson.answerWord)}</small>${words(right)}</div>`}${lesson.take(s, hit, id)}<p class="lk-note">Eyes on the board for the rest.</p>${s.pic ? '</div>' : ''}`, `${hit ? lesson.agreeWord : s.answerWord || lesson.answerWord}: ${P(right[1])}${right[3] ? ` ${P(right[3])}` : ''}`);
        }
        default: return undefined;
        }
    }
    // Optional (AA-216): something the student does alone while the class joins. `lesson.lobby()` gives
    // (box, done) => {}, or null when there is nothing (more) to do. What they do stays with the lesson,
    // in their own saved place: never on the class's record or a ballot. When the class moves on, the
    // screen does too, done or not.
    async function lobby() {
        if (!lesson.lobby || lobbied) return;
        const run = rec.run, open = await lesson.lobby();
        if (!open || lobbied || over || solo || off || !rec || rec.run !== run || rec.phase !== 'lobby' || scr.querySelector('.lk-lobby')) return;
        put('<div class="lk-lobby"></div>', 'You\'re in. There\'s something to do on your screen while the class joins.');
        open(scr.querySelector('.lk-lobby'), () => { lobbied = true; if (rec && rec.phase === 'lobby') draw(true); });
    }
    function drawVote(s, p1, fresh) {
        const order = rec.order[rec.stopId], two = rec.round === 2;
        if (fresh) {
            put(`${s.pic ? '<div class="lk-side">' : ''}${two ? `<p class="lk-note"><b>Vote again.</b> ${p1 ? `Your first pick was ${mark(s, p1)}. ` : ''}Keep it or change it.</p>` : ''}<h1>${H(s.q)}</h1>${s.pic ? `${s.pic}</div><div class="lk-side">` : ''}<div class="lk-opts" role="group" aria-label="Answers">${order.map((id, i) => `<button type="button" data-l="${LETTERS[i]}"><i>${mark(s, LETTERS[i])}</i><span>${words(s.opts.find((o) => o[0] === id) || [])}</span></button>`).join('')}</div><p class="lk-note" id="lk-st" role="status"></p>${s.pic ? '</div>' : ''}`, two ? 'Vote again.' : `Your turn. ${P(s.q)}`);
            scr.querySelectorAll('[data-l]').forEach((b) => { b.onclick = () => vote(b.dataset.l); });
        }
        const l = mine[at(rec.round)];
        scr.querySelectorAll('[data-l]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
        const st = l ? 'You\'re in. You can change it until the answers go up.' : 'Tap your answer.';
        if (scr.querySelector('#lk-st').textContent !== st) scr.querySelector('#lk-st').textContent = st;
    }
    function vote(l) {
        if (!rec || rec.phase !== 'vote') return;
        const k = at(rec.round);
        if (mine[k] === l) return;
        mine[k] = l; draw(true);
        setDoc(refs().ballot, { run: rec.run, stop: rec.stopId, round: rec.round, pick: l, pace: '', at: serverTimestamp() }).then(() => { kept[k] = l; sentPace = ''; }, async (e) => {
            // Too late (the answers went up first): show what the class has, not what they tapped. Ask the
            // server, because a vote can land just as the connection drops: it was counted, but this
            // device never heard so, and sends it again after voting has closed.
            console.warn('[live] vote not counted', e && e.code);
            const run = rec.run;
            try { const b = (await getDoc(refs().ballot)).data(); if (b && b.run === run && b.pick) kept[`${b.stop}|${b.round}`] = b.pick; } catch (x) { /* keep what we know */ }
            if (mine[k] === l && rec.run === run) {
                if (kept[k] === l) return;
                if (kept[k]) mine[k] = kept[k]; else delete mine[k]; key = ''; draw(true); }
        });
    }
    // A to D on a keyboard, as in the lesson itself.
    function keys(e) {
        if (solo || off || !rec || rec.phase !== 'vote' || e.metaKey || e.ctrlKey || e.altKey) return;
        const s = lesson.stops(rec.group).find((x) => x.id === rec.stopId), i = String((s && s.marks) || LETTERS).indexOf(String(e.key).toUpperCase());
        const b = i >= 0 && e.key.length === 1 && scr.querySelectorAll('[data-l]')[i];
        if (b) { b.focus(); b.click(); }
    }
    document.addEventListener('keydown', keys);

    // ---- on their own -----------------------------------------------------------------------------
    function sendPace() {
        if (!solo || !rec || rec.phase !== 'own' || !pace || pace === sentPace) return;
        const p = sentPace = pace;
        setDoc(refs().ballot, { pace: p, at: serverTimestamp() }, { merge: true }).catch((e) => { console.warn('[live] pace not counted', e && e.code); if (sentPace === p) sentPace = ''; });
    }
    function goSolo() {
        if (solo) return;
        solo = true; key = ''; el.hidden = true;
        lesson.savePlace({ group: rec.group, done: doneStops(rec) });
        lesson.solo({ group: rec.group, done: doneStops(rec) });
        sendPace();
    }
    function comeBack() { solo = false; key = ''; el.hidden = false; lesson.pause(); scr.focus({ preventScroll: true }); }

    function finish(html, words) {
        const wasSolo = solo;
        stop(); document.removeEventListener('keydown', keys); window.removeEventListener('offline', wentOff); window.removeEventListener('online', cameOn); clearTimeout(slow);
        if (wasSolo) { el.remove(); return; }   // the class ended while they were on their own: they just carry on
        off = false; put(html, words); over = true;
        const b = scr.querySelector('[data-keep]');
        if (b) b.onclick = () => { over = false; lesson.solo(rec ? { group: rec.group, done: doneStops(rec) } : null); el.remove(); };
    }
    const keepBtn = (t) => `<button class="lk-cta" type="button" data-keep>${t}</button>`;
    const wrapUp = () => finish(mid('That\'s a wrap.', lesson.noPlace ? lesson.wrapLine || `${esc(lesson.name)} is here if you want to play it on your own.` : `${rec && rec.done ? 'Your place is saved. ' : ''}${esc(lesson.name)} is ${rec && rec.done ? 'on your Home' : 'here'} if you want to finish it.`, links(keepBtn('Keep going'))), 'That\'s a wrap. Class is over.');
    const notLive = () => finish(mid('Your class isn\'t live right now', 'When your teacher starts, a card shows up on your Home.', links(keepBtn(`Open ${esc(lesson.name)} on my own`))), 'Your class isn\'t live right now.');
    const notIn = () => finish(mid('Join the class first', 'Ask your teacher for the class code.', `<p class="lk-links"><a class="lk-cta" href="/join/?c=${encodeURIComponent(code)}">Join the class</a></p>`), 'Join the class first.');

    const wentOff = () => { clearTimeout(slow); off = true; draw(); };
    const cameOn = () => { /* the listener says when the class is really back */ };
    window.addEventListener('offline', wentOff); window.addEventListener('online', cameOn);

    async function sit() {
        lesson.enter();
        draw();
        await window.AuthCore.anonymousSessionOnly();
        uid = window.AuthCore.auth.currentUser.uid;
        let seated = false, seating = false;
        stop = onSnapshot(refs().live, { includeMetadataChanges: true }, async (s) => {
            if (over) return;
            clearTimeout(slow);
            if (s.metadata.fromCache) { slow = setTimeout(wentOff, 2500); if (!s.exists()) return; } else off = false;
            const next = s.exists() ? s.data() : null;
            if (!isLive(next)) { if (s.metadata.fromCache) return; if (rec && next && next.run === rec.run) { rec = next; if (rec.done) lesson.savePlace({ group: rec.group, done: doneStops(rec) }); wrapUp(); } else if (seated) wrapUp(); else notLive(); return; }
            if (next.lesson !== lesson.id || !lesson.stops(next.group).some((x) => x.id === next.stopId)) { notLive(); return; }
            const moved = !rec || rec.run !== next.run;
            rec = next;
            if (moved) { Object.keys(mine).forEach((k) => delete mine[k]); Object.keys(kept).forEach((k) => delete kept[k]); sentPace = ''; seated = false; }
            if (!seated && !seating) {
                seating = true;
                try { await takeChair(); seated = true; } catch (e) { console.warn('[live] no seat', e && e.code); }
                seating = false;
                if (over || !rec) return;
            }
            if (seating) return;
            if (rec.phase === 'own') { goSolo(); return; }
            if (solo) comeBack();
            if (rec.phase === 'rock') lesson.savePlace({ group: rec.group, done: doneStops(rec) });
            draw();
        }, (e) => {
            console.warn('[live] the class can\'t be read', e && e.code);
            if (e && e.code === 'permission-denied') notIn(); else { off = true; draw(); }
        });
    }
    // Back in the same class (a reload, a dead battery): their vote is still there. New to it: say so once.
    async function takeChair() {
        const run = rec.run, s = await getDoc(refs().ballot), b = s.exists() ? s.data() : null;
        if (b && b.run === run) { if (b.pick) { const k = `${b.stop}|${b.round}`; if (!mine[k]) mine[k] = b.pick; kept[k] = b.pick; } sentPace = b.pace || ''; return; }
        await setDoc(refs().ballot, { run, stop: '', round: 0, pick: '', pace: '', at: serverTimestamp() });
    }
    sit().catch((e) => { console.warn('[live] could not sit down', e); finish(mid('We couldn\'t reach your class', 'Check your connection, then try again.', `<p class="lk-links"><a class="lk-cta" href="">Try again</a></p>`), 'We couldn\'t reach your class.'); });
    return { pace(p) { pace = p; sendPace(); } };
}
