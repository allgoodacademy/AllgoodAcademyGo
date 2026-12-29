// TEACH IT LIVE, the rules with no page and no network (AA-188, TL1, 2026-12-23).
//
// One live kit for every lesson that is taught live: the story runs on the teacher's board, every
// student answers on their own device, the board shows how many picked each answer, the class
// talks and votes again, then checks the answer. The Dig was the first; Privacy & Security is the first lab, then the three Real World Ready labs. Four files:
//   live-core.js   this one: the record's shape, every move the board can make, the counting
//   live-board.js  the teacher's side (the board)
//   live-seat.js   a student's side (one question, big buttons)
//   live-watch.js  "is this class live right now?" for Home and /join/
// How it fits together, and how to add a lesson: docs/live-kit.md. Tests: tests/live-core.test.mjs.
//
// THE LIVE RECORD, classrooms/{code}/live/now (firestore.rules 6g). One per class. The board writes
// the whole record at every move; everyone else only reads it, so a reload, a dropped connection and
// a late joiner all land in the right place by reading one document:
//   v, run (random id of this live class), lesson, teacherUid, group (the lesson's own level id),
//   stops [ids], order { stop: [choice ids, A first] }, stop (index), stopId, phase, round,
//   done (how many stops the class has checked), counts { stop: { r1: { choice: n }, r2, hands: [rounds] } },
//   (round 0 of phase 'film': the stop's activity on the board, before its vote opens; AA-205. Round 3, TRY:
//   every student tries something on their own screen, before that same vote; AA-282. Round 4, TOGETHER: after the last
//   vote, something the class does with each other, off the screen; AA-268),
//   until (when the talk ends, on the teacher's clock), startedAt, changedAt
// Ids and numbers only: never a name, and never a word a page would show as it is.
//
// A BALLOT, classrooms/{code}/live_ballots/{uid}: { run, stop, round, pick 'A'..'F', pace, at }. One
// per student, written over at each vote, deleted when the class ends.

export const LIVE_V = 1;
export const OVER_MS = 3 * 60 * 60 * 1000;   // no change for 3 hours: the class is over (firestore.rules says the same)
export const MIN_SHOW = 5;                   // Show answers opens at 5 answers from devices
export const AGREE = 0.7;                    // one answer with 70% of the votes: the class mostly agrees
export const TALK_SECONDS = 60;
export const LETTERS = 'ABCDEF';
export const TRY = 3;
export const TOGETHER = 4;
export const PHASES = ['lobby', 'film', 'vote', 'count', 'bars', 'talk', 'rock', 'own', 'end'];

// Every lesson that can be taught live, by registry id. The page's address comes from here, never
// from the record. tests/live-core.test.mjs holds it equal to the registry's `classFormat: "live"` rows.
export const LIVE_LESSONS = {
    'privacy-security': { name: 'Privacy & Security', url: '/jsh/digital-decisions-lab/privacy-security/' },
    'money-as-a-skill': { name: 'Money as a Skill', url: '/jsh/real-world-ready-lab/money-as-a-skill/' },
    'conflict-has-a-winner': { name: 'Conflict Has a Winner', url: '/jsh/real-world-ready-lab/conflict-has-a-winner/' },
    'reading-the-room': { name: 'Reading the Room', url: '/jsh/real-world-ready-lab/reading-the-room/' },
    'the-dig': { name: 'The Dig', url: '/simulations/the-dig/' },
    'what-did-you-just-tell-it': { name: 'What Did You Just Tell It?', url: '/simulations/what-did-you-just-tell-it/' },
    'talking-through-conflict': { name: 'Talking Through Conflict', url: '/simulations/talking-through-conflict/' },
    'the-figure-it-out-fair': { name: 'The Figure-It-Out Fair', url: '/simulations/the-figure-it-out-fair/' },
    'math-with-jodi': { name: 'Math with Jodi', url: '/jsh/math-with-jodi/' },
    'la-habana': { name: 'La Habana', url: '/espanol/la-habana/' },
    'la-selva': { name: 'La selva', url: '/espanol/la-selva/' },
    'el-mundial': { name: 'El Mundial', url: '/espanol/el-mundial/' },
    'el-viaje': { name: 'El Viaje', url: '/espanol/el-viaje/' },
    'espanol-n1-u1': { name: 'Español, Level 1 · Unidad 1: ¡Hola!', url: '/espanol/nivel-1/' },
};

const CODE = /^[A-Z0-9_-]{1,64}$/;
// The code rides in the address after #, which browsers never send to a server or an analytics page view.
export function liveUrl(lesson, code) {
    const l = Object.prototype.hasOwnProperty.call(LIVE_LESSONS, lesson) ? LIVE_LESSONS[lesson] : null;
    return l && CODE.test(String(code || '')) ? `${l.url}#live=${code}` : null;
}
export function teachUrl(lesson, code) {
    const l = Object.prototype.hasOwnProperty.call(LIVE_LESSONS, lesson) ? LIVE_LESSONS[lesson] : null;
    return l ? `${l.url}#teach${code ? `=${code}` : ''}` : null;
}
// '#live=ABC123' (a student), '#teach' or '#teach=ABC123' (a teacher), else null.
export function readHash(hash) {
    const m = /^#(live|teach)(?:=([A-Za-z0-9_-]{1,64}))?$/.exec(String(hash || ''));
    if (!m || (m[1] === 'live' && !m[2])) return null;
    return { as: m[1] === 'live' ? 'student' : 'teacher', code: m[2] ? m[2].toUpperCase() : '' };
}

export const toMs = (t) => (!t ? 0 : typeof t === 'number' ? t : typeof t.toMillis === 'function' ? t.toMillis() : typeof t.seconds === 'number' ? t.seconds * 1000 : 0);
// Live right now? A record whose own write is still on its way has no time yet: it was just changed.
export function isLive(rec, now = Date.now()) {
    if (!rec || rec.v !== LIVE_V || rec.phase === 'end' || !PHASES.includes(rec.phase)) return false;
    return !rec.changedAt || now - toMs(rec.changedAt) < OVER_MS;
}

// ---- the board's moves: each takes the record and gives the next one -------------------------
export function newRecord({ run, lesson, teacherUid, group, stops, order }) {
    return { v: LIVE_V, run, lesson, teacherUid, group: group || '', stops, order, stop: 0, stopId: stops[0], phase: 'lobby', round: 1, done: 0, counts: {}, until: 0 };
}
const at = (rec, stop, phase, round, more) => ({ ...rec, stop, stopId: rec.stops[stop], phase, round, until: 0, ...more });
export const moves = {
    film: (r) => at(r, 0, 'film', 1),
    // A stop with something to do on the board first (`before`, docs/live-kit.md): no vote is open yet.
    // It is the 'film' phase again, so students keep "Eyes on the board"; round 0 tells the two apart.
    before: (r, stop) => { const counts = { ...r.counts }; delete counts[r.stops[stop]]; return at(r, stop, 'film', 0, { counts }); },
    // Their turn (AA-282): no vote is open, so nothing a student does here can reach the class's record.
    tryIt: (r) => at(r, r.stop, 'film', TRY),
    // Off the screen, after the last vote (AA-268, `lesson.together`): no vote is open here either.
    together: (r) => at(r, r.stop, 'film', TOGETHER),
    // A new stop, or the same one again after talking. Voting again on a stop drops that round's old count.
    ask: (r, stop, round) => {
        const counts = { ...r.counts }, id = r.stops[stop], c = { ...(counts[id] || {}) };
        if (round === 1) delete counts[id];
        else { delete c.r2; c.hands = (c.hands || []).filter((x) => x !== 2); counts[id] = c; }
        return at(r, stop, 'vote', round, { counts });
    },
    // Voting closes first, then the ballots are read, so no late tap is ever half counted.
    close: (r) => at(r, r.stop, 'count', r.round),
    show: (r, votes, hands) => {
        const c = { ...(r.counts[r.stopId] || {}), [`r${r.round}`]: votes };
        const h = (c.hands || []).filter((x) => x !== r.round);
        c.hands = hands ? [...h, r.round] : h;
        return at(r, r.stop, 'bars', r.round, { counts: { ...r.counts, [r.stopId]: c } });
    },
    talk: (r, now) => at(r, r.stop, 'talk', r.round, { until: now + TALK_SECONDS * 1000 }),
    more: (r, now) => ({ ...r, until: Math.max(r.until, now) + 30000 }),
    rock: (r) => at(r, r.stop, 'rock', r.round, { done: Math.max(r.done, r.stop + 1) }),
    own: (r) => at(r, r.stop, 'own', r.round),
    // Everyone back: the same stop, at the point the class had reached in it.
    back: (r) => {
        if (r.done > r.stop) return at(r, r.stop, 'rock', r.round);
        if (r.round === 0 || r.round === TRY) return at(r, r.stop, 'film', r.round);
        const c = r.counts[r.stopId] || {};
        return at(r, r.stop, c[`r${r.round}`] ? 'bars' : 'vote', r.round);
    },
    end: (r) => at(r, r.stop, 'end', r.round),
};

// ---- counting --------------------------------------------------------------------------------
export const sum = (o) => Object.values(o || {}).reduce((a, n) => a + (Number(n) || 0), 0);
export const letterOf = (rec, stopId, choice) => LETTERS[((rec.order || {})[stopId] || []).indexOf(choice)] || '';
export const choiceOf = (rec, stopId, letter) => ((rec.order || {})[stopId] || [])[LETTERS.indexOf(letter)] || null;
export const isBefore = (rec) => rec.phase === 'film' && rec.round === 0;
export const isTry = (rec) => rec.phase === 'film' && rec.round === TRY;
export const isTogether = (rec) => rec.phase === 'film' && rec.round === TOGETHER;
const mine = (rec, b) => !!b && b.run === rec.run;
const voted = (rec, b) => mine(rec, b) && b.stop === rec.stopId && b.round === rec.round && !!choiceOf(rec, rec.stopId, b.pick);
export const hereOf = (rec, ballots) => ballots.filter((b) => mine(rec, b)).length;
export const answeredOf = (rec, ballots) => ballots.filter((b) => voted(rec, b)).length;
export function tally(rec, ballots) {
    const out = Object.fromEntries((rec.order[rec.stopId] || []).map((c) => [c, 0]));
    ballots.forEach((b) => { if (voted(rec, b)) out[choiceOf(rec, rec.stopId, b.pick)] += 1; });
    return out;
}
// Typed hand counts, held to whole numbers from 0 to 99, one per choice.
export function cleanHands(rec, typed) {
    return Object.fromEntries((rec.order[rec.stopId] || []).map((c) => [c, Math.max(0, Math.min(99, Math.round(Number((typed || {})[c]) || 0)))]));
}
// Split: no answer has 70% of the votes, so talking it over is the better next step.
export const isSplit = (votes) => { const n = sum(votes); return !n || Math.max(...Object.values(votes)) / n < AGREE; };
// On their own: where the students are now, counts only.
export function paceOf(rec, ballots) {
    const b = ballots.filter((x) => mine(rec, x));
    return { go: b.filter((x) => x.pace !== 'mesa' && x.pace !== 'done').length, mesa: b.filter((x) => x.pace === 'mesa').length, done: b.filter((x) => x.pace === 'done').length };
}

// ---- after class -----------------------------------------------------------------------------
// One row per stop the class voted on, and the stop to look at again: the one whose last vote had
// the smallest share on the lesson's answer. `stops` is the registry's liveStops or the lesson's own
// list: [{ id, title, answer }].
// A stop with no right answer (AA-255: `answer: null`, and `words` for its choices) gives its split instead: `lines`, how
// many picked each one. It has no `hit` and no `share`, so it is never the stop to look at again and never "went up".
export function reportRows(counts, stops) {
    const rows = [];
    stops.forEach((s) => {
        const c = (counts || {})[s.id];
        if (!c || !c.r1 || !sum(c.r1)) return;
        if (s.answer === null) {
            const again = c.r2 && sum(c.r2) ? c.r2 : null;
            rows.push({ id: s.id, title: s.title, lines: Object.keys(s.words).map((k) => ({ id: k, words: s.words[k], first: Number(c.r1[k]) || 0, second: again ? Number(again[k]) || 0 : null })), of: sum(c.r1), of2: again ? sum(again) : 0 });
            return;
        }
        const pair = (r) => (r ? { hit: Number(r[s.answer]) || 0, of: sum(r) } : null);
        const first = pair(c.r1), second = c.r2 && sum(c.r2) ? pair(c.r2) : null, last = second || first;
        rows.push({ id: s.id, title: s.title, first, second, share: last.hit / last.of });
    });
    const scored = rows.filter((r) => !r.lines), again = scored.length ? scored.reduce((a, b) => (b.share < a.share ? b : a)) : null;
    return { rows, again: again && again.share < 1 ? again : null };
}
// A vote with no right answer (AA-255): how many picked each line, and never a share who were right.
const text = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const splitTable = (r, cls) => `<table class="${cls}"><caption>${text(r.title)}</caption><thead><tr><th scope="col">Line</th><th scope="col">First vote</th><th scope="col">After talking</th></tr></thead><tbody>${r.lines.map((l) => `<tr><th scope="row">${text(l.words)}</th><td>${l.first}</td><td>${l.second === null ? 'No second vote' : l.second}</td></tr>`).join('')}</tbody></table>`;
// The choice, or choices, with the most votes: what the class would say. Two or more when they tie.
export const topOf = (votes) => { const m = Math.max(0, ...Object.values(votes || {})); return m ? Object.keys(votes).filter((k) => votes[k] === m) : []; };
// The vote that moved most after talking, for the board's last screen (AA-217): counts of the class. Null when none went up.
export function bestMove(rows) {
    const up = rows.filter((r) => !r.lines && r.second && r.second.hit > r.first.hit);
    return up.length ? up.reduce((a, b) => (b.second.hit - b.first.hit > a.second.hit - a.first.hit ? b : a)) : null;
}

// A title inside quotes, with the comma or full stop that follows it: “Quiz on Friday,” but “Which came first?”
export const quoted = (title, mark) => `“${title}${/[.?!]$/.test(title) ? '' : mark}”`;

// ---- Mission Control (AA-217, WT2) -----------------------------------------------------------
// The track along the top of the board: Join, each vote, Solo, Debrief. `view` is 'debrief' while the lesson's
// ending plays (the record still says 'own'). A vote the class skipped is never shown as done.
export function trackOf(rec, view = '') {
    const p = rec.phase, n = rec.stops.length;
    const now = p === 'end' || view === 'debrief' ? n + 2 : p === 'own' ? n + 1 : p === 'lobby' || (p === 'film' && !isBefore(rec) && !isTry(rec) && !isTogether(rec)) ? 0 : rec.stop + 1;
    return ['Join', ...rec.stops.map((s, i) => String(i + 1)), 'Solo', 'Debrief'].map((label, i) => {
        const vote = i > 0 && i <= n;
        return { label: vote && i === now ? `Vote ${label}` : label, vote, state: i === now ? 'on' : i > now ? '' : vote && i > (rec.done || 0) ? '' : 'did' };
    });
}

// WHO HAS ANSWERED, for the teacher's private view (public/mission-control/live-view.js). Whether, never
// what: a ballot comes in here as `voted`, yes or no, so the letter a student picked is never kept and
// never drawn. A ballot holds one vote (the next one is written over it), so
// this adds up what the view has seen since it was opened. Nothing of it is ever saved.
export const newWho = (run = '') => ({ run, here: new Set(), votes: {}, pace: {}, known: new Set(), ownSeen: false });
export function whoSees(who, rec, ballots) {    // ballots: [{ uid, run, stop, round, voted, pace }]
    if (who.run !== rec.run) who = newWho(rec.run);
    ballots.forEach((b) => {
        if (b.run !== rec.run) return;
        who.here.add(b.uid);
        if (b.voted && b.stop) { const v = who.votes[b.uid] || (who.votes[b.uid] = {}); (v[b.stop] || (v[b.stop] = new Set())).add(b.round); }
        who.pace[b.uid] = b.pace || '';
    });
    // Seen as this vote closed: from here on, no answer means they missed it.
    if (['bars', 'talk', 'rock'].includes(rec.phase)) who.known.add(rec.stopId);
    if (rec.phase === 'own') who.ownSeen = true;
    return who;
}
// members: [{ uid, name }]. One row each: here, votes ('yes' | 'missed' | 'hands' | '' not known, or not yet), alone.
export function whoRows(who, rec, members) {
    const solo = rec.phase === 'own' || (rec.phase === 'end' && who.ownSeen);
    const isPast = (i) => i < rec.stop || (i === rec.stop && (isTogether(rec) || ['bars', 'talk', 'rock', 'own', 'end'].includes(rec.phase)));
    return members.map((m) => {
        const mineV = who.votes[m.uid] || {}, p = who.pace[m.uid] || '', here = who.here.has(m.uid);
        return {
            uid: m.uid, name: m.name, here,
            votes: rec.stops.map((id, i) => (mineV[id] ? 'yes' : ((rec.counts[id] || {}).hands || []).length ? 'hands' : here && isPast(i) && who.known.has(id) ? 'missed' : '')),
            alone: !solo || !here ? '' : p === 'done' ? 'Finished' : rec.phase === 'end' ? 'Not finished' : p === 'mesa' ? 'Last part' : 'Working',
            waiting: here && (rec.phase === 'vote' ? !(mineV[rec.stopId] && mineV[rec.stopId].has(rec.round)) : rec.phase === 'own' && p !== 'done'),
        };
    });
}
// What the live_ended event says: counts of the class, never who.
export function endMeta(rec, here) {
    return { itemId: rec.lesson, stopsAnswered: Object.values(rec.counts).filter((c) => c.r1 && sum(c.r1)).length, count: here, rounds: Object.values(rec.counts).filter((c) => c.r2 && sum(c.r2)).length };
}
export const doneStops = (rec) => (rec.stops || []).slice(0, rec.done || 0);
