// THE TEACHER'S PRIVATE VIEW OF A LIVE LESSON (AA-217, WT2, 2026-12-26): Mission Control's #live.
//
// She opens it on her phone, or in a second window, while the board (/js/live-board.js) is on the
// projector: who is here, who has answered each vote, who the class is waiting on, who has finished
// alone, and the report once class ends. The board has counts only and never a name.
//
// WHETHER, NEVER WHAT. A student's screen says only they can see their pick, and that has to stay true.
// So a ballot becomes "voted: yes or no" on the line that reads it (seen(), below), before anything
// here keeps it. Never put a pick, a letter or a choice in this file.
//
// NOTHING IS STORED. It reads what a teacher could already read (firestore.rules 6b and 6g): her
// class's nicknames, the live record and the ballots. A ballot holds one vote, so the ticks are what this
// page has seen since it was opened; a reload starts again, and the note under the table says so.
//
//   const view = mountLive(host, hooks);   hooks: { cap(list), stopsOf(lesson), onList(list), openReport(code, lesson),
//       sayOf(lesson)   what a teacher could say at each vote, never on the board (AA-268),
//       ready(lesson), lessonOf(lesson, group) }   for a series (AA-282): its words are read first, and which lesson this is
//                                                with the teacher's own notes, which are never on the board
//   view.classes([{ code, name }]);        her classes, again whenever they change
//   view.open();                           the view is on screen
import { collection, doc, getDoc, onSnapshot, query, where } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { LIVE_LESSONS, isLive, isBefore, isTry, isTogether, reportRows, splitTable, quoted, newWho, whoSees, whoRows, toMs } from '/js/live-core.js';
import { watchLive } from '/js/live-watch.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const seen = (d) => { const b = d.data(); return { uid: d.id, run: b.run, stop: b.stop, round: b.round, voted: !!b.pick, pace: b.pace }; };
const people = (n) => `${n} ${n === 1 ? 'student' : 'students'}`;
const some = (rows, max = 8) => `${rows.slice(0, max).map((r) => esc(r.name)).join(', ')}${rows.length > max ? ` and ${rows.length - max} more` : ''}`;
const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);

export function mountLive(host, hooks) {
    const c = window.AuthCore, at = (...p) => ['artifacts', c.appId, ...p];
    let mine = [], unwatch = null, live = [];
    let code = '', opened = false, stops = [], rec = null, who = newWho(), members = [], hidden = 0, queued = 0, said = '';
    const names = new Map();   // uid → the profile's name, for a membership from before nicknames
    const classOf = (k) => (mine.find((x) => x.code === k) || {}).name || '';

    // ---- one class ------------------------------------------------------------------------------
    function follow(next) {
        stops.forEach((f) => f()); stops = [];
        code = next; rec = null; who = newWho(); members = []; hidden = 0;
        if (!code) { draw(); return; }
        let ballots = [];
        const failed = (e) => { console.warn('[live view] stopped', e && e.code); host.querySelector('.lv-now')?.insertAdjacentHTML('afterbegin', '<p role="alert">Lost the class. Reload this page to come back.</p>'); };
        const add = () => { if (rec && rec.phase !== 'end') who = whoSees(who, rec, ballots); later(); };
        stops.push(onSnapshot(doc(c.db, ...at('classrooms', code, 'live', 'now')), (s) => {
            const d = s.exists() ? s.data() : null;
            if (d && d.phase === 'end' && !(rec && rec.run === d.run)) { later(); return; }   // ended before this page saw it
            rec = d; add();
            if (d && hooks.ready) hooks.ready(d.lesson).then(later, () => {});
        }, failed));
        stops.push(onSnapshot(collection(c.db, ...at('classrooms', code, 'live_ballots')), (s) => { ballots = s.docs.map(seen); add(); }, failed));
        stops.push(onSnapshot(query(collection(c.db, ...at('classroom_members')), where('classroomCode', '==', code)), async (s) => {
            const all = s.docs.map((d) => { const m = d.data(); return { uid: m.uid, name: typeof m.nickname === 'string' ? m.nickname.trim() : '', joinedAt: toMs(m.joinedAt) }; });
            const cut = hooks.cap(all); hidden = cut.hidden.length;
            const put = () => { members = cut.shown.map((m) => ({ ...m, name: m.name || names.get(m.uid) || 'Student' })).sort((a, b) => a.name.localeCompare(b.name)); later(); };
            put();
            const bare = cut.shown.filter((m) => !m.name && !names.has(m.uid));
            if (bare.length) { await Promise.all(bare.map((m) => getDoc(doc(c.db, ...at('users', m.uid))).then((u) => names.set(m.uid, (u.exists() && u.data().displayName) || 'Student')).catch(() => {}))); put(); }
        }, failed));
        draw();
    }
    // Which class: the one she is on, else the first that is live. Nothing is read until she opens the view.
    function choose() {
        if (!opened) return;
        if (!live.length) { if (!code) draw(); else later(); return; }
        const on = live.some((l) => l.code === code), watching = rec && (rec.phase === 'end' || isLive(rec));
        if (!on && !watching) follow(live[0].code); else later();
    }

    // ---- drawing --------------------------------------------------------------------------------
    function later() { if (!queued) queued = setTimeout(() => { queued = 0; draw(); }, 60); }
    const MARK = { yes: '<b class="y" aria-hidden="true">✓</b><span class="sr">Answered</span>', missed: '<span class="n" aria-hidden="true">–</span><span class="sr">No answer</span>', hands: '', '': '' };
    function table(rows, solo) {
        const n = rec.stops.length;
        return `<table class="lv-t"><caption class="sr">Who has answered each vote</caption><thead><tr><th scope="col">Student</th>${rec.stops.map((s, i) => `<th scope="col"><span class="w">Vote </span>${i + 1}</th>`).join('')}<th scope="col">Alone</th></tr></thead><tbody>${rows.map((r) => `<tr${r.here ? '' : ' class="off"'}><th scope="row">${esc(r.name)}</th>${r.here ? r.votes.map((v) => `<td>${MARK[v]}</td>`).join('') + `<td>${solo ? r.alone : ''}</td>` : `<td colspan="${n + 1}">Not here</td>`}</tr>`).join('')}</tbody></table>`;
    }
    function status(rows) {
        const here = rows.filter((r) => r.here), away = rows.filter((r) => !r.here), wait = here.filter((r) => r.waiting);
        if (rec.phase === 'lobby') return { line: `${here.length} of ${rows.length} here`, box: away.length && here.length ? `<b>Not here yet, ${away.length}:</b> ${some(away)}` : here.length ? 'Everyone is here.' : 'Names fill in as students join.' };
        if (rec.phase === 'own') return { line: `${here.length - wait.length} of ${here.length} finished`, box: wait.length ? `<b>Still working, ${wait.length}:</b> ${some(wait)}` : 'Everyone here has finished.' };
        if (rec.phase === 'vote') return { line: `${here.length - wait.length} of ${here.length} answered`, box: wait.length ? `<b>Waiting on ${wait.length}:</b> ${some(wait)}` : here.length ? 'Everyone here has answered.' : 'No one is on a device yet.' };
        return { line: '', box: isTry(rec) ? 'Everyone is trying one on their own screen. It isn\'t saved, so there is nothing to see here. The next vote opens from the board.' : isTogether(rec) ? 'The class is off the screen, talking with a partner. Nothing is sent, so there is nothing to see here.' : rec.phase === 'film' ? 'Eyes on the board. The next vote opens from there.' : 'The vote is closed.' };
    }
    function notes(rows) {
        const past = rec.stops.map((id, i) => ({ id, n: i + 1 })).filter((s) => s.n <= (rec.done || 0));
        const hands = past.filter((s) => ((rec.counts[s.id] || {}).hands || []).length), missed = past.filter((s) => !hands.includes(s) && !who.known.has(s.id) && rows.some((r) => r.here && r.votes[s.n - 1] !== 'yes'));
        const say = (l) => `Vote${l.length > 1 ? 's' : ''} ${and(l.map((s) => s.n))}`;
        return [
            hands.length ? `${say(hands)} ${hands.length > 1 ? 'were' : 'was'} counted by hands, so there are no names for ${hands.length > 1 ? 'them' : 'it'}.` : '',
            missed.length ? `${say(missed)} happened before you opened this page, so not everyone who answered is shown. Keep it open during class.` : '',
            hidden ? `${people(hidden)} more joined. The free plan shows the first 30 names.` : '',
        ].filter(Boolean).map((t) => `<p class="lv-note">${t}</p>`).join('');
    }
    function report() {
        const list = hooks.stopsOf(rec.lesson), { rows, again } = reportRows(rec.counts, list);
        // No right answer (AA-255): the split of the whole class, never a share who were right.
        if (rows.some((r) => r.lines)) return `<p class="lv-wait">How your class voted. No line is right or wrong.</p>${rows.map((r) => splitTable(r, 'lv-t lv-r')).join('')}
            <p class="lv-note">Votes don't count toward skills. What each student did alone is in the full report.</p>
            <p><button class="btn" type="button" data-lv-report>Open the full report</button></p>`;
        return `<p class="lv-wait">${again ? `<b>Look again at ${esc(quoted(again.title, '.'))}</b> It had the fewest matches.` : rows.length ? 'Every vote ended on the best answer. Nice work.' : 'No votes were counted this time.'}</p>
            ${rows.length ? `<table class="lv-t lv-r"><caption class="sr">Votes that matched the best answer</caption><thead><tr><th scope="col">Vote</th><th scope="col">Got it</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.title)}</th><td>${r.first.hit} of ${r.first.of}${r.second ? `, then ${r.second.hit} of ${r.second.of}` : ''}</td></tr>`).join('')}</tbody></table>` : ''}
            <p class="lv-note">Votes don't count toward skills. What each student did alone is in the full report.</p>
            <p><button class="btn" type="button" data-lv-report>Open the full report</button></p>`;
    }
    function draw() {
        if (!opened) return;
        const others = live.filter((l) => l.code !== code || !rec);
        const pick = live.length > 1 || (code && others.length) ? `<div class="lv-pick" role="group" aria-label="Which class">${live.map((l) => `<button class="btn sm ${l.code === code ? '' : 'ghost'}" type="button" data-lv-class="${esc(l.code)}" aria-pressed="${l.code === code}">${esc(classOf(l.code) || l.code)}</button>`).join('')}</div>` : '';
        const only = '<p class="lv-only">On your phone or a second window. Never on the board.</p>';
        const keep = document.activeElement && host.contains(document.activeElement) ? ['data-lv-class', 'data-lv-report'].map((a) => (document.activeElement.hasAttribute(a) ? `[${a}="${document.activeElement.getAttribute(a)}"]` : '')).find(Boolean) : '';
        if (!rec) {
            host.innerHTML = `<div class="box lv">${only}<h3>${code && live.length ? 'Opening your class…' : 'No class is live right now'}</h3><p>When you teach a lesson live, this page shows who has answered each vote. Your board never shows a name.</p><p><a href="#reports" data-sc-view="reports">See past live classes in Reports</a></p></div>`;
            return;
        }
        const over = rec.phase === 'end' || !isLive(rec), rows = whoRows(who, rec, members), s = over ? null : status(rows);
        const part = hooks.lessonOf && hooks.lessonOf(rec.lesson, rec.group);
        const title = hooks.stopsOf(rec.lesson).find((x) => x.id === rec.stopId), inVote = ['vote', 'count', 'bars', 'talk', 'rock'].includes(rec.phase);
        const said1 = over || !hooks.sayOf ? '' : hooks.sayOf(rec.lesson, isTogether(rec) ? 'together' : rec.phase === 'own' ? 'own' : inVote || isBefore(rec) ? rec.stopId : '');
        const now = over ? 'Class is over' : rec.phase === 'lobby' ? 'Students are joining' : rec.phase === 'own' ? 'On their own' : inVote ? `Vote ${rec.stop + 1} of ${rec.stops.length}${title ? `: ${title.title}` : ''}${rec.round === 2 ? ', second vote' : ''}` : isTogether(rec) ? 'With a partner' : 'On the board';
        host.innerHTML = `<div class="box lv lv-now">${only}${pick}<h3>${over ? 'Your report' : 'Who has answered'}</h3>
            <p class="lv-where">${esc(classOf(code))}${classOf(code) ? ' · ' : ''}${esc((LIVE_LESSONS[rec.lesson] || {}).name || '')}${part ? ` · ${esc(part.name)}` : ''}</p>
            <p class="lv-line"><b>${esc(now)}</b>${s && s.line ? `<span>${s.line}</span>` : ''}</p>
            ${part && !over ? `<div class="lv-notes"><h4>Your notes</h4><p><b>Ask:</b> ${esc(part.ask)}</p><p><b>Watch for:</b> ${esc(part.watch)}</p></div>` : ''}
            ${said1 ? `<div class="lv-notes"><h4>You could say</h4><p>“${esc(said1)}”</p></div>` : ''}
            ${over ? report() : `<p class="lv-wait">${s.box}</p>`}
            ${over ? '<h4>Who answered</h4>' : ''}${members.length ? table([...rows.filter((r) => r.here), ...rows.filter((r) => !r.here)], rec.phase === 'own' || over) : '<p class="lv-none">No students have joined this class yet.</p>'}${notes(rows)}
            <p class="sr" role="status"></p></div>`;
        if (keep) { const el = host.querySelector(keep); if (el) el.focus({ preventScroll: true }); }
        // Read out once a vote, when nobody is left to wait for; never a running count, never a name.
        const all = s && ['vote', 'own'].includes(rec.phase) && rows.some((r) => r.here) && !rows.some((r) => r.waiting) ? s.box : '', key = `${rec.run}|${rec.stopId}|${rec.round}|${rec.phase}|${all}`;
        if (key !== said) { said = key; if (all) setTimeout(() => { const el = host.querySelector('[role="status"]'); if (el) el.textContent = all; }, 50); }
    }
    host.addEventListener('click', (e) => {
        const k = e.target.closest('[data-lv-class]');
        if (k) { if (k.dataset.lvClass !== code) follow(k.dataset.lvClass); return; }
        if (e.target.closest('[data-lv-report]') && rec) hooks.openReport(code, rec.lesson);
    });

    return {
        get live() { return live.map((l) => ({ ...l, className: classOf(l.code) })); },
        classes(list) {
            const same = list.map((x) => x.code).join() === mine.map((x) => x.code).join();
            mine = list;
            if (same && unwatch) { later(); return; }
            if (unwatch) unwatch();
            live = [];
            unwatch = watchLive(list.map((x) => x.code), (now) => { live = now; hooks.onList(live); choose(); });
        },
        open() { opened = true; choose(); draw(); },
    };
}
