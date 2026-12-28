/* THE ESPAÑOL REPORT (Reports > Español, 2026-11-27). Pure functions over the documents
   Mission Control already holds for each student (their sessions, events and module_progress)
   plus the story's report.json (public/espanol/<story>/report.json: the Puerta prompts,
   options and right answers). No Firestore here, so tests/mission-control.test.mjs covers it.

   FIRST TRY. Every Puerta locks after one answer, so a playthrough's pick IS the first try;
   across replays the report keeps each student's EARLIEST answer per Puerta. Sources, best
   first:
     1. the student's `choice` events (category 'gate'): choiceIndex for a one-pick Puerta,
        `picks` for a Puerta with several blanks;
     2. where events can't be read (or predate `picks`): the session summary's gates (right or
        not) and module_progress's saved picks, which describe the latest playthrough.
   Forks are counted, never scored. Nothing a student typed is read: the stories only ever
   record fixed answer keys. */

const ms = (v) => {
    if (!v) return 0;
    if (typeof v === 'number') return v;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.seconds === 'number') return v.seconds * 1000;
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : 0;
};
const evMs = (e) => ms(e && (e.ts || e.clientTs)) || Number(e && e.clientTs) || 0;
const sessMs = (x) => ms(x && (x.startedAt || x.lastSeenAt));

/* Below this many students who answered, show counts only: a percentage of 3 misleads. */
export const MIN_FOR_PERCENT = 5;
export const share = (num, den) => (den ? Math.round(num / den * 100) : 0);

/* A STORY THAT CHANGED (La Habana, AA-267). report.json and checks.json carry `v` and, under `older`, the first
   version exactly as its students saw it: its own Puertas, prompts, forks and check questions. Everything a
   version 2 page saves says `v: 2`; anything without it is version 1. ONE RULE picks a student's version:
     finished version 1  their version 1 result, for good
     else played 2       version 2
     else                whatever they have
   Answers are read from that version only, so nobody is shown a question they never saw. A story with no `older`
   (every other one) has one version and reads as it always did. */
const vOf = (x) => Math.floor(Number(x) || 1);
const progressOf = (student, id) => (student && student.raw && student.raw.progress && student.raw.progress[id]) || null;
const sessV = (x) => (x && x.summary ? vOf(x.summary.v) : 0);   // 0: opened, nothing answered, so it doesn't say
export function versionOf(story, cfg, student) {
    if (!cfg || !cfg.older) return vOf(cfg && cfg.v);
    const now = vOf(cfg.v), raw = (student && student.raw) || {}, p = progressOf(student, story.id);
    const sessions = (raw.sessions || []).filter((x) => x && x.module === story.id);
    const scores = (raw.scores || []).filter((x) => x && (story.gameNames || []).includes(x.gameName));
    const events = ((student && student.events) || []).filter((e) => e && e.module === story.id && e.event === 'choice' && e.meta);
    const saved = p && (p.v || p.state || p.checks) ? vOf(p.v || (p.checks && p.checks.v)) : 0;
    const old = (x) => x > 0 && x < now;
    if ((old(saved) && p.finished === true) || scores.some((x) => x.completed === true && old(vOf(x.v))) || sessions.some((x) => x.completed === true && sessV(x) < now)) return vOf(cfg.older.v);
    if (saved >= now || scores.some((x) => vOf(x.v) >= now) || sessions.some((x) => sessV(x) >= now) || events.some((e) => vOf(e.meta.v) >= now)) return now;
    return old(saved) || (p && p.v1) || events.length || sessions.some((x) => old(sessV(x))) ? vOf(cfg.older.v) : now;
}
const cfgOf = (cfg, v) => (cfg && cfg.older && vOf(cfg.older.v) === v ? cfg.older : cfg);
/* What to call a stop: its own name (version 2 of La Habana), else "Puerta <n>". */
export const puertaName = (p) => (p && p.name) || `Puerta ${p && p.n}`;
export const optLabel = (o) => (o && (o.short || o.text || o.k)) || '';

function savedState(student, storyId, v = 0) {
    let p = progressOf(student, storyId);
    // Version 1 of someone who then started version 2 is kept whole in `v1`.
    if (p && v && vOf(p.v || (p.checks && p.checks.v)) !== v) p = v === 1 ? p.v1 : null;
    if (!p || typeof p.state !== 'string') return null;
    try { return JSON.parse(p.state); } catch (e) { return null; }
}
// module_progress keeps a Puerta's picks in the story's own shape: one key, a map of blank
// keys, or (Puerta 4 of El Viaje's first version) the first turn under '<n>a' and the second under '<n>'.
function savedPicks(state, puerta) {
    const c = state && state.choice ? state.choice[puerta.n] : undefined;
    if (c == null) return null;
    if (c && typeof c === 'object') return c;
    if (puerta.blanks.length === 1) return { [puerta.blanks[0].key]: c };
    const out = {};
    puerta.blanks.forEach((b, i) => { out[b.key] = i === puerta.blanks.length - 1 ? c : state.choice[`${puerta.n}${b.key}`]; });
    return out;
}

/* One student's story: finished or not, last active, their first answer at each Puerta and
   their fork path. */
export function studentStory(story, whole, student) {
    const versioned = !!(whole && whole.older), v = versionOf(story, whole, student), cfg = cfgOf(whole, v);
    const mine = (x) => !versioned || vOf(x) === v;
    const raw = (student && student.raw) || {};
    const all = (raw.sessions || []).filter((x) => x && x.module === story.id).sort((a, b) => sessMs(a) - sessMs(b));
    const scores = (raw.scores || []).filter((x) => (story.gameNames || []).includes(x.gameName));
    const events = Array.isArray(student && student.events)
        ? student.events.filter((e) => e && e.module === story.id && e.event === 'choice' && e.meta && mine(e.meta.v)).sort((a, b) => evMs(a) - evMs(b))
        : null;
    const state = savedState(student, story.id, versioned ? v : 0);
    const sessions = all.filter((x) => !x.summary || mine(x.summary.v));
    const finished = all.some((x) => x.completed === true) || scores.some((x) => x.completed === true);
    const opened = all.length > 0 || (versioned && !!progressOf(student, story.id)) || scores.length > 0 || !!state;
    const lastActive = Math.max(0, ...all.map((x) => ms(x.lastSeenAt) || ms(x.startedAt)), ...scores.map((x) => ms(x.lastUpdated)));

    const puertas = ((cfg && cfg.puertas) || []).map((p) => {
        const ev = events ? events.find((e) => e.meta.category === 'gate' && Number(e.meta.scenarioIndex) === p.n) : null;
        let right = null;
        let picks = null;
        if (ev) {
            right = Number(ev.meta.score) > 0;
            if (ev.meta.picks && typeof ev.meta.picks === 'object') picks = ev.meta.picks;
            else if (p.blanks.length === 1) {
                const o = p.blanks[0].options[Number(ev.meta.choiceIndex)];
                picks = { [p.blanks[0].key]: o ? o.k : null };
            } else picks = savedPicks(state, p);   // an event from before `picks` existed
        } else {
            const withGate = sessions.find((x) => x.summary && x.summary.gates && x.summary.gates[p.n] != null);
            if (withGate) right = Number(withGate.summary.gates[p.n]) > 0;
            picks = savedPicks(state, p);
            if (right == null && picks && p.blanks.length === 1) right = p.blanks[0].right.includes(picks[p.blanks[0].key]);
            if (right == null && state && state.conf && state.conf[p.n] != null && state.done && state.done[p.n]) right = Number(state.conf[p.n]) > 0;
        }
        // A stop the class voted on together (Teach it live) is not this student's answer: said, never scored.
        const together = right == null && !!p.live && !!state && Array.isArray(state.live) && state.live.includes(p.live);
        return { n: p.n, name: puertaName(p), label: p.label, together, answered: right != null, right: right === true, picks: picks || {} };
    });

    const forks = ((cfg && cfg.forks) || []).map((f) => {
        const ev = events ? events.find((e) => e.meta.category === 'fork' && e.meta.scenarioIndex === f.key) : null;
        let opt = ev ? f.options[Number(ev.meta.choiceIndex)] : null;
        if (!opt) {
            const withPath = sessions.find((x) => x.summary && x.summary.path && x.summary.path[f.key]);
            const k = withPath ? withPath.summary.path[f.key] : (state && state.path ? state.path[f.key] : null);
            opt = f.options.find((o) => o.k === k) || null;
        }
        return { key: f.key, label: f.label, pick: opt ? opt.k : null, text: opt ? opt.text : null };
    });
    return { uid: student.uid, name: student.name, v, unit: (cfg && cfg.unit) || 'Puertas', opened, finished, lastActive, puertas, forks };
}

/* The class's story. `students` is everyone the report covers (the class, or the students a
   story was given to); only those who opened it count as "played". */
export function storyReport(story, cfg, students = []) {
    if (!cfg || !cfg.older) return oneReport(story, cfg, students, cfg);
    const v1 = vOf(cfg.older.v), first = students.filter((s) => versionOf(story, cfg, s) === v1), rest = students.filter((s) => !first.includes(s));
    const now = oneReport(story, cfg, rest, cfg), old = first.length ? oneReport(story, cfg, first, cfg.older) : null;
    // Only the first version was played: its report is the report. Both: two reports, never one sum.
    const lead = old && !now.played ? old : now;
    return { ...lead, n: students.length, played: now.played + (old ? old.played : 0), finished: now.finished + (old ? old.finished : 0),
        firstVersion: lead === old, older: old && lead !== old ? old : null };
}
function oneReport(story, whole, students, cfg) {
    const rows = students.map((s) => studentStory(story, whole, s));
    const played = rows.filter((r) => r.opened);
    const finished = rows.filter((r) => r.finished).length;

    const puertas = ((cfg && cfg.puertas) || []).map((p, pi) => {
        const answers = played.map((r) => r.puertas[pi]).filter((a) => a.answered);
        const n = answers.length;
        const right = answers.filter((a) => a.right).length;
        const blanks = p.blanks.map((b) => {
            const picked = answers.map((a) => a.picks[b.key]).filter((k) => k != null);
            const bn = picked.length;
            const options = b.options.map((o) => {
                const count = picked.filter((k) => k === o.k).length;
                return { k: o.k, label: optLabel(o), text: o.text || o.k, count, share: share(count, bn), right: b.right.includes(o.k) };
            });
            const rightCount = options.filter((o) => o.right).reduce((a, o) => a + o.count, 0);
            return { key: b.key, sentence: b.sentence || '', n: bn, options, rightCount, rightShare: share(rightCount, bn) };
        });
        return { n: p.n, name: puertaName(p), label: p.label, prompt: p.prompt, ask: p.ask || '', answered: n, right, rate: share(right, n), showPercent: n >= MIN_FOR_PERCENT, blanks };
    });
    // Lowest first-try rate first; a Puerta nobody has reached yet goes last.
    const ordered = puertas.slice().sort((a, b) => (a.answered ? 0 : 1) - (b.answered ? 0 : 1) || a.rate - b.rate || a.n - b.n);

    const forks = ((cfg && cfg.forks) || []).map((f, fi) => ({
        key: f.key, label: f.label,
        options: f.options.map((o) => ({ text: o.text, count: played.filter((r) => r.forks[fi].pick === o.k).length })),
    }));
    return { kind: 'story', unit: (cfg && cfg.unit) || 'Puertas', n: rows.length, played: played.length, finished, puertas: ordered, forks, worth: worthFiveStory(ordered) };
}

/* End a sentence with a period unless it already ends in . ! ? or …: La Habana's option
   labels are whole sentences ('Yoel es aburrido.'), and '…picked Yoel es aburrido..' is a typo
   a teacher sees. */
export function endSentence(text) {
    const t = String(text ?? '');
    return /[.!?…]$/.test(t.trimEnd()) ? t : `${t}.`;
}

/* "Worth five minutes tomorrow": the Puerta with the lowest first-try rate, named by its
   grammar point, with the one count that tells the story. Null when there is nothing to say. */
export function worthFiveStory(ordered) {
    const p = (ordered || []).find((x) => x.answered > 0 && x.right < x.answered);
    if (!p) return null;
    // Within the Puerta, the blank the fewest got, and the not-right option most picked there.
    const blank = p.blanks.filter((b) => b.n > 0).sort((a, b) => a.rightShare - b.rightShare)[0];
    const miss = blank ? blank.options.filter((o) => !o.right).sort((a, b) => b.count - a.count)[0] : null;
    if (blank && miss && miss.count > 0) return { n: p.n, label: p.label, text: endSentence(`${p.label}: ${miss.count} of ${blank.n} picked ${miss.label}`) };
    return { n: p.n, label: p.label, text: `${p.label}: ${p.right} of ${p.answered} got it on the first try.` };
}

/* Which stories does this class have something to show for: assigned ones, and any a
   student has played without it being assigned. */
export function playedStoryIds(stories, students = []) {
    return stories.filter((st) => students.some((s) => {
        const raw = (s && s.raw) || {};
        return (raw.sessions || []).some((x) => x && x.module === st.id)
            || (raw.scores || []).some((x) => (st.gameNames || []).includes(x.gameName))
            || !!(raw.progress && raw.progress[st.id]);
    })).map((st) => st.id);
}

/* EMBARQUE → ADUANA: the class's growth, skill by skill (only where ESPANOL_CHECKS_ON is
   true). Reads each student's own module_progress/{story}.checks: { form, emb: [0|1 x N],
   adu: [0|1 x N], embDone, aduDone }, N being the story's number of slots in checks.json (four;
   five in the first versions of El Viaje and El Mundial, three in La selva's), slot i being the story's i-th skill whichever
   form the student got. Only students who did BOTH count, so the two columns are the same people.
   A few questions is a practice check, not a test of any one student: this is a class view. */
export function growthReport(checksCfg, storyId, students = []) {
    if (!checksCfg || !checksCfg.older) return oneGrowth(checksCfg, students.map((s) => (progressOf(s, storyId) || {}).checks));
    // Two versions, two tables: a slot can ask something else in each (La Habana's slot 2), so they never add up.
    const saved = students.map((s) => { const p = progressOf(s, storyId) || {}; return [p.checks, p.v1 && p.v1.checks]; });
    const of = (v) => saved.map((l) => l.find((c) => c && vOf(c.v) === v));
    const now = oneGrowth(checksCfg, of(vOf(checksCfg.v))), old = oneGrowth(checksCfg.older, of(vOf(checksCfg.older.v)));
    if (!now.boarded && old.boarded) return { ...old, firstVersion: true, older: null };
    return { ...now, older: old.boarded ? old : null };
}
/* `list`: each student's saved checks, or nothing. */
function oneGrowth(checksCfg, list) {
    const slots = (checksCfg && checksCfg.slots) || [];
    const need = slots.length || 5;
    const rows = list.map((c) => {
        if (!c || !Array.isArray(c.emb) || !Array.isArray(c.adu)) return { emb: null, adu: null };
        return { emb: c.emb.length >= need ? c.emb : null, adu: c.adu.length >= need && c.aduDone !== false ? c.adu : null };
    });
    const boarded = rows.filter((r) => r.emb).length;
    const both = rows.filter((r) => r.emb && r.adu);
    const n = both.length;
    const out = slots.map((sl, i) => {
        const emb = both.filter((r) => Number(r.emb[i]) > 0).length;
        const adu = both.filter((r) => Number(r.adu[i]) > 0).length;
        return { k: sl.k, skill: sl.skill, puerta: sl.puerta, emb, adu, embPct: share(emb, n), aduPct: share(adu, n) };
    });
    const lowest = n ? out.slice().sort((a, b) => a.adu - b.adu)[0] : null;
    const worth = lowest && lowest.adu < n
        ? `${lowest.skill}: ${lowest.adu} of ${n} got it at the Aduana (${lowest.emb} of ${n} at Embarque).`
        : null;
    // TRANSFER (La Habana, 2026-11-28): checks.json's `transfer.items`, answered after the Aduana
    // and saved as checks.tr (0|1 per item). Counted over the students who finished it.
    const items = (checksCfg && checksCfg.transfer && checksCfg.transfer.items) || [];
    let transfer = null;
    if (items.length) {
        const did = list.map((c) => (c && Array.isArray(c.tr) && c.tr.length >= items.length ? c.tr : null)).filter(Boolean);
        const tn = did.length;
        transfer = { label: checksCfg.transfer.label || 'Transfer', n: tn, showPercent: tn >= MIN_FOR_PERCENT,
            items: items.map((it, i) => { const right = did.filter((r) => Number(r[i]) > 0).length; return { q: it.q, right, pct: share(right, tn) }; }) };
    }
    return { n, boarded, showPercent: n >= MIN_FOR_PERCENT, slots: out, worth, transfer };
}

/* The same view for one presented session: the class's quick votes before and after, as
   words: 'right' (the class picked the right answer), 'other' (it picked another one) or
   'split'. Never a percentage: nobody counted (AA-17). Saved items are { pick, right } with
   `right` true / false / null (split). Sessions saved before 2026-11-27 stored an invented
   share in `right` (90 for the right pick); they read the same way. */
export function presentedCheck(item) {
    if (!item) return null;
    if (item.pick === 'split' || item.right === null) return 'split';
    if (typeof item.right === 'number') return item.right >= 90 ? 'right' : 'other';
    return item.right === true ? 'right' : 'other';
}
export function presentedGrowth(checksCfg, saved) {
    if (!saved || !Array.isArray(saved.emb) || !saved.emb.length) return null;
    const slots = (checksCfg && checksCfg.slots) || [];
    return slots.map((sl, i) => ({
        skill: sl.skill,
        emb: presentedCheck(saved.emb[i]),
        adu: presentedCheck(saved.adu && saved.adu[i]),
    }));
}

/* One saved Presentar vote row, read the same way whichever shape it was saved in.
   Exact: { mode: 'exact', counts, total }. Quick: { mode: 'quick', quick } where `quick` is
   the option the class picked or 'split'; there are no numbers for a quick vote. Rows saved
   before 2026-11-27 have no `quick` and carry invented `shares` (90 / 5 / 5, or equal for a
   split): the label is read back from them and the numbers are dropped. */
export function presentedVote(r) {
    if (!r) return null;
    if (r.mode === 'exact') {
        const counts = {};
        let total = 0;
        for (const [k, c] of Object.entries(r.counts || {})) { counts[k] = Number(c) || 0; total += counts[k]; }
        return { mode: 'exact', counts, total };
    }
    if (typeof r.quick === 'string' && r.quick) return { mode: 'quick', quick: r.quick };
    const vals = Object.entries(r.shares || {}).map(([k, v]) => [k, Number(v) || 0]);
    if (vals.length > 1 && vals.every(([, v]) => v === vals[0][1])) return { mode: 'quick', quick: 'split' };
    if (vals.length) return { mode: 'quick', quick: vals.sort((a, b) => b[1] - a[1])[0][0] };
    return { mode: 'quick', quick: r.pick || 'split' };
}

/* AN ESPAÑOL COURSE (Español, Level 1, AA-268): not a story, so it has its own report. Three things, all from the
   student's own saved place (module_progress/{course}.state) and the checkpoint's events:
     stops      which of the path's stops they finished
     practice   how many of the practice days they did, four a week
     checks     the checkpoint, their one graded try of each question. The saved first try is the answer; where the saved
                place can't be read, the earliest curso_check with firstTry true is.
   Practice, films, stories and reviews are never scored here or anywhere. */
export function studentCourse(it, cfg, student) {
    const raw = (student && student.raw) || {}, p = progressOf(student, it.id);
    const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    const state = obj(savedState(student, it.id)), done = obj(state.done), first = obj(state.first);
    const sessions = (raw.sessions || []).filter((x) => x && x.module === it.id);
    const scores = (raw.scores || []).filter((x) => x && (it.gameNames || []).includes(x.gameName));
    const events = ((student && student.events) || []).filter((e) => e && e.module === it.id && e.event === 'curso_check' && e.meta && e.meta.firstTry === true).sort((a, b) => evMs(a) - evMs(b));
    const weeks = ((cfg && cfg.weeks) || []).map((w, i) => {
        const days = state[i ? `days${i + 1}` : 'days'];
        return { ...w, stops: w.stops.map((s) => ({ ...s, done: !!done[s.id] })), days: Math.min(4, Array.isArray(days) ? days.length : 0) };
    });
    const checks = ((cfg && cfg.checks) || []).map((c) => {
        const f = Array.isArray(first[c.id]) ? first[c.id][0] : null, e = events.find((x) => x.meta.item === c.id);
        const got = f != null ? Number(f) > 0 : e ? Number(e.meta.match) > 0 : null;
        return { id: c.id, answered: got != null, right: got === true };
    });
    const stops = weeks.flatMap((w) => w.stops), practice = weeks.reduce((n, w) => n + w.days, 0);
    return {
        uid: student && student.uid, name: student && student.name,
        opened: !!p || sessions.length > 0 || scores.length > 0,
        finished: (!!p && p.finished === true) || [...sessions, ...scores].some((x) => x.completed === true),
        lastActive: Math.max(0, ms(p && p.lastUpdated), ...sessions.map((x) => ms(x.lastSeenAt) || ms(x.startedAt)), ...scores.map((x) => ms(x.lastUpdated))),
        weeks, checks, stops: stops.filter((x) => x.done).length, of: stops.length, practice, practiceOf: weeks.length * 4,
        answered: checks.filter((c) => c.answered).length, right: checks.filter((c) => c.right).length,
    };
}
export function courseReport(it, cfg, students = []) {
    const rows = students.map((s) => studentCourse(it, cfg, s)), played = rows.filter((r) => r.opened);
    const weeks = ((cfg && cfg.weeks) || []).map((w, i) => ({
        ...w, stops: w.stops.map((s, k) => ({ ...s, count: played.filter((r) => r.weeks[i].stops[k].done).length })),
        practiced: played.filter((r) => r.weeks[i].days > 0).length, allFour: played.filter((r) => r.weeks[i].days >= 4).length,
    }));
    const checks = ((cfg && cfg.checks) || []).map((c, i) => {
        const a = played.map((r) => r.checks[i]).filter((x) => x.answered), right = a.filter((x) => x.right).length;
        return { ...c, answered: a.length, right, rate: share(right, a.length), showPercent: a.length >= MIN_FOR_PERCENT };
    }).sort((a, b) => (a.answered ? 0 : 1) - (b.answered ? 0 : 1) || a.rate - b.rate);
    const low = checks.find((c) => c.answered && c.right < c.answered);
    return { kind: 'course', n: rows.length, played: played.length, finished: rows.filter((r) => r.finished).length, weeks, checks, rows,
        worth: low ? { id: low.id, q: low.q, text: `${low.right} of ${low.answered} got it on the first try. ${low.canDo}` } : null };
}
