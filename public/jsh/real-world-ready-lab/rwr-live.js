// TEACH IT LIVE for the three Real World Ready labs (AA-205, TL3, 2026-12-24): what the live kit is told
// about Reading the Room, Conflict Has a Winner and Money as a Skill. One file, because the three pages
// share one chassis and differ only in their words. docs/live-kit.md has the whole design.
//
//   <script src="/jsh/shared/lab-live.js"></script>
//   <script src="/jsh/real-world-ready-lab/rwr-live.js"></script>     both in <head>, classic scripts
//   window.RwrLive.start({ id, name, takeaway, setup })                once #lab is on the page
//   window.RwrLive.withClass()                                         after a saved place is back
//
// The board plays Case 1 with no vote and no hands (its question is personal). The class votes in
// Cases 2 to 5; Case 6 is always done alone, on each student's own screen; the debrief plays on the board.
// Every word is the lab's own, read from the page: its #lab as it was written (MAIN_HTML), JODI_LINES,
// CASE_DATA, CASE_TITLES, DEALT and BEST. A stop's id is the lab's own question id, c2 to c5.
// `takeaway`: { head, line }, the board's last screen: the lab's own closing words (its JODI_LINES end.x).
// `setup`: how many sentences of Jodi's Case intro go up with the vote. The rest of the line says what
// to tap, and by then the class has tapped it.
//
// A live vote is never a student's answer: only the place is kept (LIVE, saved as state.live), apart
// from S. What only a student sees stays with them: Case 6's reply, with Reading the Room's 988 lines.
/* global $, $$, S:writable, DEAL, LIVE:writable, MAIN_HTML, highestUnlocked:writable, pageCompletion, busy, Voice, StartCard,
   TOTAL_PAGES, CASE_TITLES, CASE_DATA, DEALT, BEST, JODI, lineText, jodiRow, outs, extras, takeaway, daysHtml,
   debriefId, newDeal, finishActivity, renderIntros, saveProgress, scrollToCase, fresh */
(function () {
    const STOP_IDS = ['c2', 'c3', 'c4', 'c5'], ALONE = 5;               // Case 6, 0-based
    const caseOf = (id) => Number(id.slice(1)) - 1;
    let setup = {}, STOPS = null, blank = null, dayCalls = null;

    // The page as the lab wrote it, before anyone answered. Ids go, so nothing is on the page twice, and
    // the things to tap get names of the board's own, so a tap up here never reaches the teacher's own lab.
    function asWritten() {
        if (!blank) { blank = document.createElement('template'); blank.innerHTML = MAIN_HTML; }
        return blank.content;
    }
    function bit(sel) {
        const n = $(sel, asWritten()).cloneNode(true);
        [n, ...$$('*', n)].forEach((x) => {
            x.removeAttribute('id');
            if (x.loading) x.loading = 'eager';
            ['rev', 'desk', 'days'].forEach((k) => { if (x.hasAttribute(`data-${k}`)) { x.removeAttribute(`data-${k}`); x.setAttribute(`data-ll-${k}`, ''); } });
        });
        return n;
    }
    const band = (id) => bit(`#page-${caseOf(id) + 1} .band`);
    const jodiSays = (id, mood) => jodiRow(id, mood).replace(' reveal"', '"');
    const pageJodi = (n) => { const j = bit(`#page-${n} [data-jodi]`); return jodiSays(j.dataset.jodi, j.dataset.mood); };

    function stops() {
        if (STOPS) return STOPS;
        STOPS = STOP_IDS.map((id) => {
            const n = caseOf(id) + 1, intro = lineText(`${id}.intro`), hint = $(`#page-${n} .hintline`, asWritten());
            return {
                id, title: CASE_TITLES[n - 1], tag: `Case ${n}`, q: bit(`#q-${id}`).textContent, head: bit(`#h-${n}`).textContent, body: '',
                setup: setup[id] ? intro.split(/(?<=[.!?]) /).slice(0, setup[id]).join(' ') : intro,
                opts: DEALT[id].map((v) => {
                    const b = bit(`[data-q="${id}"] [data-v="${v}"]`), small = $('small', b);
                    if (small) small.remove();
                    return [v, b.textContent.trim(), v === BEST[id] ? 1 : 0, small ? small.textContent : ''];
                }),
                // Something to tap: done on the board with the class, and the vote opens after.
                ...(hint ? { before: { setup: intro, todo: hint.textContent.replace('To see the question,', 'To open the vote,'), note: $('[data-days]', $(`#page-${n}`, asWritten())) ? 'Ask the class about each day and tap what they say. This part isn’t a vote.' : '' } } : {}),
            };
        });
        return STOPS;
    }

    // ---- the picture side: the Case's own full-width picture, with its phone, desks, people or products --
    function drawDays(box) {
        box.innerHTML = daysHtml(dayCalls);
        $$('[data-day]', box).forEach((b) => { b.setAttribute('data-ll-day', b.dataset.day); b.removeAttribute('data-day'); });
    }
    function open(x, pic) {
        x.classList.add('on');
        if (x.hasAttribute('data-ll-desk')) $('span', x).textContent = x.dataset.say;
        else pic.classList.add('on-sec');
    }
    const parts = (pic) => $$('[data-ll-rev], [data-ll-desk]', pic);
    const daysOf = (pic) => $('[data-ll-days]', pic);
    // Before the vote: nothing opened yet.
    function toDo(id) {
        const pic = band(id), days = daysOf(pic);
        if (days) { dayCalls = []; drawDays(days); }
        return pic;
    }
    // From the vote on: everything opened, as the class left it.
    function done(id) {
        const pic = band(id), days = daysOf(pic);
        if (days) { if (!dayCalls || dayCalls.length < 5) dayCalls = [null, null, null, null, null]; drawDays(days); }
        parts(pic).forEach((x) => open(x, pic));
        return pic;
    }
    function before(s, scene, ready) {
        const pic = $('.band', scene), days = daysOf(pic);
        pic.addEventListener('click', (e) => {
            const day = e.target.closest('[data-ll-day]'), x = e.target.closest('[data-ll-rev], [data-ll-desk]');
            if (day) {
                dayCalls.push(Number(day.dataset.llDay)); drawDays(days);
                $('h3', days).focus({ preventScroll: true });
                if (dayCalls.length === 5) ready();
            } else if (x) { open(x, pic); if (parts(pic).every((p) => p.classList.contains('on'))) ready(); }
        });
    }
    // What a Case ends on: what each choice leads to, then the takeaway (its source behind the light bulb).
    const ending = (id, order, mine) => { const c = CASE_DATA[id]; return `${outs(order, c.outs, mine, BEST[id])}${extras(c)}${takeaway(c.take, c.body, c.src)}`; };
    function reveal(id) {
        const pic = band(id);
        $('.band-in', pic).innerHTML = `<div class="ll-end">${ending(id, DEALT[id], null)}</div>`;
        return pic;
    }

    // ---- a student's own page: the Cases the class did together --------------------------------------
    const ownDone = (i) => !!S[`c${i + 1}`];
    const classDone = (i) => (i === 0 ? LIVE.length > 0 : LIVE.includes(`c${i + 1}`));
    const nextOfTheirs = () => { let i = 0; while (i < ALONE && (ownDone(i) || classDone(i))) i++; return i; };
    const known = (more) => STOP_IDS.filter((id) => LIVE.includes(id) || (Array.isArray(more) && more.includes(id)));
    function withClass(more) {
        LIVE = known(more);
        let last = -1;
        for (let i = 0; i < ALONE; i++) {
            if (!classDone(i)) continue;
            last = i; pageCompletion[i] = true;
            const sec = $(`#page-${i + 1}`), id = `c${i + 1}`;
            // (Their own work can arrive after the class's: then the Case is theirs again.)
            if (ownDone(i)) { sec.classList.remove('with-class'); const r = $('.ll-recap', sec); if (r) r.remove(); continue; }
            if (sec.classList.contains('with-class')) continue;
            sec.classList.add('with-class');
            finishActivity(id);
            $('.next', sec).insertAdjacentHTML('beforebegin', `<div class="ll-recap"><p class="ll-with">You did this one with your class.</p>${i ? ending(id, DEAL[id], null) : ''}</div>`);
        }
        highestUnlocked = Math.max(highestUnlocked, last + 1);
        for (let i = 0; i < highestUnlocked; i++) $(`#page-${i + 1} .next`).hidden = true;
        window.renderLocks();
    }

    function start({ id, name, takeaway: remember, setup: sentences }) {
        setup = sentences || {};
        const six = CASE_TITLES[ALONE];
        window.LabLive.init({
            id, name, voice: Voice,
            begin() { if (Voice.available && fresh()) StartCard.open(); },
            clear() { StartCard.close(); window.closeSystemMenu(); window.closeCaseMenu(); },
            lesson: {
                takeaway: remember,
                stopWord: 'Case', checkWord: 'Show the best answer', answerWord: 'The best answer', agreeWord: 'Good call', hitWord: 'picked it',
                talkAsk: 'What on the board made you pick your answer?', talkSeat: 'What on the board made you pick it?',
                paceWords: ['Still on earlier Cases', 'On Case 6, alone'], aloneButton: 'Send them to Case 6 on their own',
                ownText: `Each student picks up where the class stopped. <b>Case 6, ${six},</b> is theirs alone, with no help from the room.`,
                debriefHint: 'The debrief gives away Case 6, so play it when they\'re done.',
                reportHead: 'How your class called it', reportHits: 'Votes for the best answer',
                reportAlone: `<b>Case 6, ${six},</b> is the part each student did alone, so it's the better sign of who's got it. It's in your class report with everyone's own work.`,
                stops, order() { const d = newDeal(); return Object.fromEntries(STOP_IDS.map((q) => [q, d[q]])); },
                take: (s, hit) => jodiSays(`${s.id}.${hit ? 'best' : 'other'}`, hit ? 'proud' : 'thinking'),
            },
            // Case 1, with the lab's opening safety note if it has one (Conflict Has a Winner).
            film() {
                const note = $('#page-1 .ctx', asWritten());
                return {
                    body: `<span class="lk-tag">Case 1</span><h2>${bit('#h-1').textContent}</h2>${pageJodi(1)}${note ? `<div class="ctx">${note.innerHTML}</div>` : ''}`
                        + `<p class="ask">${bit('#q-c1').innerHTML}</p><ul class="ll-think">${$$('button', bit('[data-q="c1"]')).map((b) => `<li>${b.textContent}</li>`).join('')}</ul><p><b>No vote and no hands for this one.</b> Think of your answer and keep it to yourself.</p>`,
                    next: `Next: ${CASE_TITLES[1]}`,
                };
            },
            before,
            scene(phase, s) {
                if (phase === 'lobby' || phase === 'film') return bit('#page-1 .band').outerHTML;
                if (phase === 'own') return bit('#page-6 .band').outerHTML;
                return s ? (phase === 'before' ? toDo : phase === 'rock' ? reveal : done)(s.id).outerHTML : '';
            },
            debrief: () => `<span class="lk-tag">Case 7</span><h2 tabindex="-1">${bit('#h-7').textContent}</h2>${jodiSays(debriefId(null), 'proud')}${bit('#page-7 .prints').outerHTML}`,
            // ---- a student's own page ----
            async place(data) {
                if (!Object.keys(S).length) await window.restoreModuleProgress(data, true);
                else if (data && data.v === 2) {             // they had already begun when it arrived: keep both
                    while (busy) await new Promise((r) => setTimeout(r, 100));
                    let old = null; try { old = JSON.parse(data.state); } catch (e) { old = null; }
                    if (old) {
                        const both = { answers: { ...old.answers, ...S }, deal: DEAL, live: known(old.live) };
                        const at = Math.max(highestUnlocked, Number(data.highestUnlocked) || 0);
                        S = {}; $('#lab').innerHTML = MAIN_HTML; renderIntros();
                        await window.restoreModuleProgress({ ...data, highestUnlocked: at, state: JSON.stringify(both) }, true);
                        if (window.LabLive.alone()) this.solo();
                    }
                }
                withClass();
                if (!fresh()) saveProgress();
            },
            savePlace({ done: stopsDone }) {
                if (known(stopsDone).length === LIVE.length) return;
                withClass(stopsDone); saveProgress();
            },
            async solo() {
                await Promise.race([window.LabLive.whenPlaced, new Promise((r) => setTimeout(r, 3000))]);
                if (!window.LabLive.alone()) return;         // the teacher brought everyone back
                const n = Math.max(nextOfTheirs(), highestUnlocked === TOTAL_PAGES - 1 ? highestUnlocked : 0);
                highestUnlocked = Math.max(highestUnlocked, n);
                window.renderLocks(); saveProgress();
                $$('.ll-pickup').forEach((x) => x.remove());
                const t = `Your turn, on your own. ${LIVE.length ? 'You pick up right where the class stopped.' : 'Go at your own pace.'}`;
                $(`#page-${n + 1} .kicker`).insertAdjacentHTML('beforebegin', `<p class="ll-pickup" role="status">${t}</p>`);
                if (window.Telemetry) window.Telemetry.step(n + 1);
                window.LabLive.at(n + 1, ALONE + 1);
                requestAnimationFrame(() => scrollToCase(n + 1, true));
            },
            pause() { Voice.stop(); Voice.set(false); this.clear(); },
        });
    }
    window.RwrLive = { start, withClass };
})();
