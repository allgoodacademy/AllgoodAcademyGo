// THE ACTIVITY TIMELINE (AA-116, PP1, 2026-12-18). One person's activity on their Insider
// profile, newest first, grouped by day, from records Insider already holds: sessions (module,
// start, time on screen, furthest step), finishes, Help Center events and messages. Nothing new
// is collected for it.
//
// ONE FUNCTION, MANY SOURCES. Every source becomes the same entry shape,
//     { ms, kind, label, detail, durationMs }
// and renderActivity() draws any list of them. AA-117 adds teachers' in-product actions by
// adding entries, not by changing the timeline. No DOM, no Firestore here: the page passes its
// own esc() and date formatters, and tests/insider-activity.test.mjs runs this file directly.
import { isFinished, timeOnScreen } from '../js/metrics.js';
import { toMillis } from '../mission-control/derive.js';

export const KINDS = {
    session: 'Session',
    finish: 'Finished',
    help: 'Help',
    message: 'Message',
    preview: 'Preview',
    present: 'Present mode',
    score: 'Score',
    view: 'View',        // AA-117: a teacher's dashboard / Mission Control view
    action: 'Action',    // AA-117: a named Mission Control action (made a class, assigned …)
};
// A day with more than this many entries collapses to one line (its counts by kind).
export const DAY_COLLAPSE_AT = 10;

const msOf = (...v) => { for (const x of v) { const t = typeof x === 'number' ? x : toMillis(x); if (t) return t; } return 0; };

/* SOURCES → ENTRIES.
     nameOf(id)  a module's name ("The Dig"), for sessions and scores
   Sessions: one "Session" entry each (start, time on screen, furthest step), plus a "Finished"
   entry at its last moment when the play reached its last screen. `teacher: true` marks a
   teacher's own sessions as Preview or Present mode (AA-68: never learner activity). */
export function fromSessions(sessions = [], { nameOf = (x) => x, teacher = false } = {}) {
    const out = [];
    const seen = new Set();
    sessions.forEach((s) => {
        if (!s) return;
        const key = s.sessionId || s.id;
        if (key) { if (seen.has(key)) return; seen.add(key); }
        const start = msOf(s.startMs, s.startedAt);
        if (!start) return;
        const id = s.module || s.stream || '';
        const name = (s.course && s.course.name) || nameOf(id) || id || 'Unknown module';
        const steps = Number(s.stepsTotal) || 0, step = Number(s.maxStep) || 0;
        const kind = teacher ? (s.summary && s.summary.mode === 'class' ? 'present' : 'preview') : 'session';
        out.push({
            ms: start, kind, label: name, module: id,
            detail: step ? `furthest step ${step}${steps ? ` of ${steps}` : ''}` : 'opened, no step yet',
            durationMs: timeOnScreen([s]) || 0,
        });
        if (!teacher && isFinished(s)) {
            const end = msOf(s.lastMs, s.lastSeenAt, s.lastActionAt) || start;
            out.push({ ms: end, kind: 'finish', label: name, module: id, detail: 'reached the last screen', durationMs: 0 });
        }
    });
    return out;
}
// A finished game_scores row whose session is not in the list (an older play) is a finish too.
export function fromScores(scores = [], { moduleOf = () => null, nameOf = (x) => x, sessionIds = new Set() } = {}) {
    return scores.filter((x) => x && isFinished(x) && !sessionIds.has(x.sessionId)).map((x) => {
        const id = moduleOf(x) || '';
        const pct = typeof x.percentage === 'number' ? `${x.percentage}%` : typeof x.finalScore === 'number' ? `${x.finalScore} pts` : '';
        return { ms: msOf(x.ms, x.lastUpdated), kind: 'finish', label: nameOf(id) || x.gameName || 'A game', module: id, detail: pct ? `score ${pct}` : 'finished', durationMs: 0 };
    }).filter((e) => e.ms);
}
// Help Center events (module 'help'): what they opened or searched. `meta` holds the article
// or tour id; the words come from the page (helpLabel).
export function fromHelp(events = [], { helpLabel = (e) => e.type || 'Help' } = {}) {
    return events.filter((e) => e && msOf(e.ms, e.ts, e.clientTs)).map((e) => ({ ms: msOf(e.ms, e.ts, e.clientTs), kind: 'help', label: helpLabel(e), detail: '', durationMs: 0 }));
}
// Messages they sent (the Inbox): the portal, never the text.
export function fromMessages(messages = []) {
    return messages.filter((m) => m && msOf(m.ms, m.timestamp)).map((m) => ({ ms: msOf(m.ms, m.timestamp), kind: 'message', label: `Sent a message`, detail: m.source || '', durationMs: 0 }));
}

// Local day key "2026-12-18".
export const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* GROUP BY DAY, newest first; inside a day, newest first. A day with more than DAY_COLLAPSE_AT
   entries is `collapsed` and carries its counts by kind. */
export function groupByDay(entries = []) {
    const days = new Map();
    entries.filter((e) => e && e.ms > 0).slice().sort((a, b) => b.ms - a.ms).forEach((e) => {
        const k = dayKey(e.ms);
        if (!days.has(k)) days.set(k, []);
        days.get(k).push(e);
    });
    return [...days.entries()].map(([key, list]) => {
        const counts = {};
        list.forEach((e) => { counts[e.kind] = (counts[e.kind] || 0) + 1; });
        return { key, ms: list[0].ms, entries: list, counts, collapsed: list.length > DAY_COLLAPSE_AT };
    });
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : (/(s|sh)$/.test(word) ? 'es' : 's')}`;
const KIND_NOUN = { session: 'session', finish: 'finish', help: 'help event', message: 'message', preview: 'preview', present: 'Present-mode session', score: 'score' };
export function countsLine(counts) {
    return Object.keys(KIND_NOUN).filter((k) => counts[k]).map((k) => plural(counts[k], KIND_NOUN[k])).join(', ');
}

// One entry as a row: time, kind (a word), what, and its time on screen when known.
function entryRow(e, { esc, time, duration }) {
    return `<li class="act-row"><span class="act-time">${esc(time(e.ms))}</span><span class="act-kind act-${esc(e.kind)}">${esc(KINDS[e.kind] || e.kind)}</span><span class="act-what"><strong>${esc(e.label)}</strong>${e.detail ? ` <span class="v2-soft">· ${esc(e.detail)}</span>` : ''}${e.durationMs ? ` <span class="v2-soft">· ${esc(duration(e.durationMs))} on screen</span>` : ''}${e.stopped ? ` <span class="act-stop">Stopped here</span>` : ''}</span></li>`;
}

/* DRAW IT. `fmt` is the page's own { esc, dayLabel(ms), time(ms), duration(ms) }. `id` prefixes
   element ids. Days are headed; a busy day is a <details> whose summary is its one line. The
   kind is a word, never colour alone. */
export function renderActivity(entries, { esc, dayLabel, time, duration, id = 'act', empty = 'No activity in the records Insider has loaded.' }) {
    const days = groupByDay(entries);
    if (!days.length) return `<p class="text-sm v2-ink" id="${id}-empty">${esc(empty)}</p>`;
    const row = (e) => entryRow(e, { esc, time, duration });
    return `<div class="act" id="${id}">${days.map((d) => {
        const head = `${esc(dayLabel(d.ms))} <span class="font-normal v2-soft">· ${d.entries.length} ${d.entries.length === 1 ? 'entry' : 'entries'}</span>`;
        const list = `<ol class="act-list">${d.entries.map(row).join('')}</ol>`;
        return d.collapsed
            ? `<details class="act-day" data-day="${d.key}"><summary class="act-head"><span class="font-bold v2-ink">${head}</span><span class="block text-xs v2-soft">${esc(countsLine(d.counts))}</span></summary>${list}</details>`
            : `<section class="act-day" data-day="${d.key}" aria-label="${esc(dayLabel(d.ms))}"><h3 class="act-head font-bold v2-ink text-sm">${head}</h3>${list}</section>`;
    }).join('')}</div>`;
}

/* DRAW IT BY VISIT (AA-117, TA1): a teacher's path. `visits` come from teacher-activity.js
   (groupVisits, then markStopped): newest first, each { startMs, summary, entries (oldest
   first), quietDays }. Each visit is a <details> whose summary is its one line
   ("Dec 17, 1:57–2:20 PM · 23 min · made a class, assigned The Dig, opened Help twice"); open,
   it lists the steps in the order they happened. The newest visit starts open. The entry
   before 3+ quiet days says "Stopped here" in words. Same rows as renderActivity. */
export function renderVisits(visits, { esc, time, duration, id = 'act', empty = 'No activity in the records Insider has loaded.' }) {
    if (!visits || !visits.length) return `<p class="text-sm v2-ink" id="${id}-empty">${esc(empty)}</p>`;
    return `<div class="act" id="${id}">${visits.map((v, i) => {
        const quiet = v.quietDays ? `<span class="block text-xs v2-soft">${v.quietUntilNow ? `Nothing since: ${v.quietDays} days` : `Then ${v.quietDays} quiet days`}</span>` : '';
        return `<details class="act-day act-visit" data-visit="${v.startMs}"${i === 0 ? ' open' : ''}><summary class="act-head"><span class="font-bold v2-ink">${esc(v.summary)}</span> <span class="font-normal v2-soft">· ${v.entries.length} ${v.entries.length === 1 ? 'step' : 'steps'}</span>${quiet}</summary><ol class="act-list">${v.entries.map((e) => entryRow(e, { esc, time, duration })).join('')}</ol></details>`;
    }).join('')}</div>`;
}
