// INSIDER → Help: one tour's funnel, from its help_tour events (help.js records them).
// Moved out of index.html (AA-127) so tests/tours-walk.test.mjs runs the code Insider runs, and
// Data health can check every tour with it.
//
// A run = a start and what follows it from the same person and visit, up to their next start.
// A run reaches a step when a start (step 1), step or skip event names it; each run counts its
// furthest, so Back/forward and Skip can't count a step twice. A run ends at its first event
// that is not step, skip, pause or resume: done, exit, already, empty, closed or replaced.
// pause/resume (AA-127: the person stepped away, as the tour invited, and came back) are not
// steps: they never move a run forward or end it.
//
// AA-127, the data alarm ("Your first 5 minutes": Step 5 0%, Finished 100%): a finish counts as
// Finished only after an event for the tour's last step. A 'done' without one is counted as a
// skip (`doneEarly`), so Finished can never read higher than the last step. help.js now always
// records the last step before 'done'; `doneRaw > reached[last]` is Data health's alarm that
// something recorded a finish without it.
//
// rows: events with { uid, sessionId, ms, meta: { event, step } }, any order.
export function tourFunnel(rows, nSteps) {
    const runs = [], open = new Map();
    [...rows].sort((a, b) => (a.ms - b.ms) || ((a.clientTs || 0) - (b.clientTs || 0))).forEach((e) => {
        const ev = e.meta && e.meta.event;
        const k = e.uid + '|' + (e.sessionId || '');
        if (ev === 'start') { const r = { max: 1, end: null, endStep: null }; runs.push(r); open.set(k, r); return; }
        const r = open.get(k); if (!r) return;
        if (ev === 'pause' || ev === 'resume') return;
        if (ev === 'step' || ev === 'skip') { r.max = Math.max(r.max, Number(e.meta.step) || 1); return; }
        r.end = ev; r.endStep = Number(e.meta.step) || null; open.delete(k);
    });
    const reached = Array.from({ length: nSteps }, (_, i) => runs.filter((r) => r.max >= i + 1).length);
    const doneRuns = runs.filter((r) => r.end === 'done');
    const done = doneRuns.filter((r) => r.max >= nSteps).length;
    return {
        started: runs.length,
        reached,
        done,
        doneRaw: doneRuns.length,
        doneEarly: doneRuns.length - done,
        already: runs.filter((r) => r.end === 'already').length,
        exits: runs.filter((r) => r.end === 'exit').map((r) => r.endStep || r.max),
        runs,
    };
}

// Data health: the tours whose record has a finish with no last-step event before it.
// tours: { id: { title, steps, who } }; rows: help_tour events. -> [{ id, title, doneRaw, last }]
export function tourAlarms(tours, rows) {
    return Object.entries(tours).filter(([, t]) => t.who !== 'owner').map(([id, t]) => {
        const f = tourFunnel(rows.filter((e) => e.meta && e.meta.tour === id), t.steps.length);
        return { id, title: t.title, doneRaw: f.doneRaw, last: f.reached[t.steps.length - 1] || 0, steps: t.steps.length };
    }).filter((a) => a.doneRaw > a.last);
}

// AA-132: the Next step card's funnel, from its ns_step events (help.js records them, teachers
// only). One row per step, in the card's order; each counts the different people (uid) who
// saw it, pressed its button, got it done, or pressed "Not now".
// rows: events with { uid, meta: { step, event } }. -> [{ step, label, show, go, done, later }]
export const NS_STEPS = [
    ['try', '1 · See what your students get'],
    ['class', '2 · Make your free class'],
    ['code', '2 · Get your students in'],
    ['assign', '3 · Give them one lesson'],
    ['results', '4 · See your first results'],
];
export function nsFunnel(rows) {
    return NS_STEPS.map(([step, label]) => {
        const who = (event) => new Set(rows.filter((e) => e.meta && e.meta.step === step && e.meta.event === event).map((e) => e.uid)).size;
        return { step, label, show: who('show'), go: who('go'), done: who('done'), later: who('later') };
    });
}

// AA-139 (NX1): the What's next card's funnel, from its nx_card actions (t_action on the teacher
// stream, Mission Control's track.js). One row per rule; each counts the different people (uid)
// who saw a suggestion from it, pressed Assign, See other options, or Not now, and how many of
// those who pressed Assign then assigned that same lesson (content_assigned for its itemId) in
// the rows given. rows: teacher-stream events { uid, event, meta: { action, event, rule, itemId, items } }.
export const NX_RULES = [
    [0, '0 · Teaches a focus skill'],
    [1, '1 · Next in the same Lab Pack'],
    [2, '2 · Builds their weakest skill'],
    [3, '3 · Most teachers assign it'],
];
export function nxFunnel(rows) {
    const nx = rows.filter((e) => e.event === 't_action' && e.meta && e.meta.action === 'nx_card');
    const assigned = rows.filter((e) => e.event === 't_action' && e.meta && e.meta.action === 'content_assigned');
    return NX_RULES.map(([rule, label]) => {
        const mine = nx.filter((e) => Number(e.meta.rule) === rule);
        const who = (event) => new Set(mine.filter((e) => e.meta.event === event).map((e) => e.uid)).size;
        const did = new Set(mine.filter((e) => e.meta.event === 'assign').filter((e) => assigned.some((a) => a.uid === e.uid
            && (a.meta.itemId === e.meta.itemId || (Array.isArray(a.meta.items) && a.meta.items.includes(e.meta.itemId))))).map((e) => e.uid)).size;
        return { rule, label, show: who('show'), assign: who('assign'), assigned: did, other: who('other'), later: who('later') };
    });
}
