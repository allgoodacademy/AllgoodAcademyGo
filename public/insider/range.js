/* Insider's one range control (DR1, AA-124, 2026-12-19) and the comparison wording.

   Today, Learning, Growth and People share one control: This week · 7 days · 30 days · 90 days ·
   All time · Custom… Every comparison names the earlier figure ("Up 19% · last week: 26"), so
   "from 26 last week" can no longer read as "26 weeks". The previous range is always the one of
   the same length just before (This week: the same weekdays of last week).

   The figures for any range come from the rollup's per-day document (functions/rollups.js
   DAYS, insider_summary/days_0..3): a count that adds up across days is summed; a count of
   different things (learners, classes, plays) is listed per day as small integers and the
   range counts their UNION, so one student on three days is still one learner. Days are UTC,
   like every rollup day. Pure: no DOM, no Firestore. Tests: tests/insider-range.test.mjs. */

export const DAY = 86400000;
export const PRESETS = [['week', 'This week'], ['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['all', 'All time'], ['custom', 'Custom…']];
// Teacher demand (FS2, AA-135) asks its own three: Last 30 days · This school year · All time.
export const DEMAND_PRESETS = [['30', 'Last 30 days'], ['year', 'This school year'], ['all', 'All time']];
const FIXED = { 7: 7, 30: 30, 90: 90 };
const ISO = /^\d{4}-\d\d-\d\d$/;

export const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
export const dayMs = (key) => Date.parse(`${key}T00:00:00Z`);
export const addDays = (key, n) => dayKey(dayMs(key) + n * DAY);
export const daySpan = (from, to) => Math.round((dayMs(to) - dayMs(from)) / DAY) + 1;
const validDay = (k) => ISO.test(k || '') && !Number.isNaN(dayMs(k)) && dayKey(dayMs(k)) === k;

// The school year a day falls in starts on the August 1 on or before it (UTC, like every
// rollup day): Dec 20, 2026 and May 3, 2027 are both in the year that began 2026-08-01.
export function schoolYearStart(key) {
    const y = Number(key.slice(0, 4));
    return `${key.slice(5, 7) >= '08' ? y : y - 1}-08-01`;
}

// A choice, as stored and as written in the hash: 'week', 'year', '7', '30', '90', 'all' or
// 'custom:YYYY-MM-DD..YYYY-MM-DD'. Anything else is null (the page keeps its default).
export function parseChoice(s) {
    const v = String(s == null ? '' : s).trim();
    if (v === 'week' || v === 'year' || v === 'all' || FIXED[v]) return { kind: v };
    const m = /^custom:(\d{4}-\d\d-\d\d)\.\.(\d{4}-\d\d-\d\d)$/.exec(v);
    if (m && validDay(m[1]) && validDay(m[2])) { const [from, to] = m[1] <= m[2] ? [m[1], m[2]] : [m[2], m[1]]; return { kind: 'custom', from, to }; }
    return null;
}
export const choiceString = (c) => (!c ? '' : c.kind === 'custom' ? `custom:${c.from}..${c.to}` : c.kind);

// The fixed rollup range ('7', '30', '90', '0') a choice is, or null (This week, Custom).
export const fixedKey = (c) => (!c ? null : c.kind === 'all' ? '0' : FIXED[c.kind] ? c.kind : null);

// The hash carries the choice as ?range=… after the route: #/today?range=30.
export function rangeFromHash(hash) {
    const q = String(hash || '').split('?')[1];
    return q ? parseChoice(new URLSearchParams(q).get('range')) : null;
}
export function hashWithRange(hash, c) {
    const [path, q] = String(hash || '#/').split('?');
    const p = new URLSearchParams(q || '');
    if (c) p.set('range', choiceString(c)); else p.delete('range');
    const s = p.toString().replace(/%3A/gi, ':');
    return s ? `${path}?${s}` : path;
}
// Remembered per page (localStorage insider_range_<page>).
export const storageKey = (page) => `insider_range_${page}`;
export function readChoice(storage, page) { try { return parseChoice(storage.getItem(storageKey(page))); } catch (e) { return null; } }
export function saveChoice(storage, page, c) { try { storage.setItem(storageKey(page), choiceString(c)); } catch (e) { /* storage blocked */ } }

const fmt = (key) => new Date(dayMs(key)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const fmtY = (key) => new Date(dayMs(key)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export function spanLabel(from, to) {
    if (from === to) return fmtY(from);
    return from.slice(0, 4) === to.slice(0, 4) ? `${fmt(from)} – ${fmtY(to)}` : `${fmtY(from)} – ${fmtY(to)}`;
}

/* The days a choice covers, ending on `endKey` (the rollup's own day), and the previous range
   of the same length, with the words for both. 'all' has no days: null. */
export function bounds(c, endKey) {
    if (!c || c.kind === 'all' || !validDay(endKey)) return null;
    let from, to, label, prevLabel;
    if (c.kind === 'week') {
        const dow = (new Date(dayMs(endKey)).getUTCDay() + 6) % 7;   // Monday 0
        from = addDays(endKey, -dow); to = endKey; label = 'this week'; prevLabel = 'last week';
        const n = daySpan(from, to);
        return { from, to, days: n, label, prevFrom: addDays(from, -7), prevTo: addDays(to, -7), prevLabel };
    }
    if (c.kind === 'year') {
        // This school year so far, against the same days of the school year before.
        from = schoolYearStart(endKey); to = endKey;
        const back = (k) => `${Number(k.slice(0, 4)) - 1}${k.slice(4)}`;
        const prevTo = validDay(back(to)) ? back(to) : addDays(back(addDays(to, -1)), 0);
        return { from, to, days: daySpan(from, to), label: 'this school year', prevFrom: back(from), prevTo, prevLabel: 'the school year before, to the same date' };
    }
    if (FIXED[c.kind]) { const n = FIXED[c.kind]; to = endKey; from = addDays(endKey, -(n - 1)); label = `last ${n} days`; prevLabel = `previous ${n} days`; }
    else { from = c.from; to = c.to; const n = daySpan(from, to); label = spanLabel(from, to); prevLabel = n === 1 ? 'the day before' : `previous ${n} days`; }
    const n = daySpan(from, to);
    return { from, to, days: n, label, prevFrom: addDays(from, -n), prevTo: addDays(from, -1), prevLabel };
}

/* THE COMPARISON LINE. One wording everywhere in Insider:
     "Up 19% · last week: 26", "Down 43% · previous 30 days: 7",
     "No change · last week: 26", "New · last week: nothing".
   Words and an icon name, never colour alone. prev null: no line. `show` formats the earlier
   figure (Growth's revenue: dollars). */
export function compareLine(cur, prev, label = 'last week', show = (x) => Number(x).toLocaleString('en-US')) {
    if (prev == null || cur == null || Number.isNaN(prev)) return { kind: 'none', icon: '', text: '' };
    const n = show;
    if (cur === prev) return { kind: 'same', icon: 'minus', text: `No change · ${label}: ${n(prev)}` };
    if (!prev) return { kind: 'new', icon: 'sparkles', text: `New · ${label}: nothing` };
    const up = cur > prev, by = Math.round((Math.abs(cur - prev) / prev) * 100);
    return { kind: up ? 'up' : 'down', icon: up ? 'arrow-up-right' : 'arrow-down-right', text: `${up ? 'Up' : 'Down'} ${by}% · ${label}: ${n(prev)}` };
}

/* ---- folding the days ---- */
// The rollup's parts (days_0..3) as one map, plus part 0's tables. Parts may be missing.
// HF3 (AA-131): a part's figures are one JSON string, `json` (functions/rollups.js daysParts,
// so Firestore indexes two entries, not one per number); a part written before HF3 has them
// as fields, which still read.
const partBody = (p) => { if (typeof p.json !== 'string') return p; try { return JSON.parse(p.json) || {}; } catch { return {}; } };
export function mergeParts(parts) {
    const out = { days: {}, classTeacher: [], pro: [], modules: {}, asOfDay: null, trimmedBefore: null };
    (parts || []).filter(Boolean).forEach((p) => {
        const b = partBody(p);
        Object.assign(out.days, b.days || {});
        if (p.part === 0) Object.assign(out, { classTeacher: b.classTeacher || [], pro: b.pro || [], modules: b.modules || {}, asOfDay: p.asOfDay || null, trimmedBefore: p.trimmedBefore || null });
    });
    return out;
}
export function daysIn(D, from, to) {
    return Object.keys((D && D.days) || {}).filter((k) => k >= from && k <= to).sort().map((k) => D.days[k]);
}
// Whether the stored days reach back to `from` (part 0's trimmedBefore: every day up to it is missing).
export const covers = (D, from) => !!D && (!D.trimmedBefore || from > D.trimmedBefore);
const union = (list, get) => { const s = new Set(); list.forEach((d) => (get(d) || []).forEach((i) => s.add(i))); return s; };
const sum = (list, get) => list.reduce((a, d) => a + (get(d) || 0), 0);
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const inter = (a, b) => { let n = 0; a.forEach((x) => { if (b.has(x)) n++; }); return n; };

// Today's five figures and its busiest modules, for the days from..to.
export function todayFigures(D, from, to) {
    const ds = daysIn(D, from, to);
    const bz = {};
    ds.forEach((d) => Object.entries(d.bz || {}).forEach(([m, b]) => { const x = bz[m] || (bz[m] = { l: new Set(), f: new Set() }); (b.l || []).forEach((i) => x.l.add(i)); (b.f || []).forEach((i) => x.f.add(i)); }));
    const busiest = Object.entries(bz).map(([m, x]) => { const finished = inter(x.f, x.l), learners = x.l.size; const [name, link] = (D.modules || {})[m] || [m, '#/modules']; return { module: m, name, link, learners, finished, finishedPct: pct(finished, learners) }; })
        .filter((b) => b.learners).sort((x, y) => y.learners - x.learners || y.finished - x.finished || x.name.localeCompare(y.name)).slice(0, 3);
    return {
        activeLearners: union(ds, (d) => d.al).size,
        newLearners: sum(ds, (d) => d.nl),
        finishes: union(ds, (d) => d.fp).size + sum(ds, (d) => d.fl),
        classesActive: union(ds, (d) => d.ca).size,
        teachersSignedUp: sum(ds, (d) => d.ts),
        busiest,
    };
}

// Growth's funnel and sources for the days from..to (revenue stays the page's own: Stripe).
export const GROWTH_FIELDS = { v: 'views', s: 'sessions', t: 'teacherSignups', c: 'classes' };
export function growthFigures(D, from, to, groups = {}) {
    const ds = daysIn(D, from, to);
    const created = union(ds, (d) => d.cc), active = union(ds, (d) => d.gc);
    const activeClasses = [...created].filter((c) => active.has(c));
    const pro = new Set(D.pro || []);
    const proTeachers = new Set(activeClasses.map((c) => (D.classTeacher || [])[c]).filter((t) => t != null && t >= 0 && pro.has(t)));
    const g = {};
    ds.forEach((d) => Object.entries(d.src || {}).forEach(([k, x]) => { const y = g[k] || (g[k] = { group: k, label: groups[k] || k, views: 0, sessions: 0, teacherSignups: 0, classes: 0, keys: [] }); Object.entries(GROWTH_FIELDS).forEach(([s, l]) => { y[l] += x[s] || 0; }); }));
    return {
        funnel: { visits: sum(ds, (d) => d.v), teacherSignups: sum(ds, (d) => d.ts), classesCreated: created.size, classesActive: activeClasses.length, proTeachers: proTeachers.size },
        sources: Object.values(g).sort((x, y) => y.views - x.views || y.sessions - x.sessions || y.teacherSignups - x.teacherSignups),
    };
}

/* Learning's columns for the days from..to, per module id: learners, finished, solo finishers,
   raters, rating (average) and its count, rating rate (null under minRate students), solo
   finish plays and time on screen. medianMs is the median of the daily medians, so it is
   approximate (`approx: true`: the page shows "≈"). Mastered, steps and drop-off are not kept
   per day: null. */
export function moduleFigures(D, from, to, { minRate = 5 } = {}) {
    const ds = daysIn(D, from, to), acc = {};
    ds.forEach((d) => Object.entries(d.mod || {}).forEach(([id, m]) => {
        const x = acc[id] || (acc[id] = { l: new Set(), f: new Set(), s: new Set(), r: new Set(), rs: 0, rc: 0, sp: 0, md: [] });
        ['l', 'f', 's', 'r'].forEach((k) => (m[k] || []).forEach((i) => x[k].add(i)));
        x.rs += m.rs || 0; x.rc += m.rc || 0; x.sp += m.sp || 0; if (m.md) x.md.push(m.md);
    }));
    const out = {};
    Object.entries(acc).forEach(([id, x]) => {
        const soloFinishers = x.s.size, raters = inter(x.r, x.s);
        out[id] = {
            learners: x.l.size, finished: x.f.size, mastered: null, funnel: [], drop: null,
            soloFinishers, raters, soloFinishPlays: x.sp,
            rating: x.rc ? Number((x.rs / x.rc).toFixed(1)) : null, ratingCount: x.rc, ratingSum: x.rs,
            ratingRate: soloFinishers >= minRate ? Number((raters / soloFinishers).toFixed(3)) : null,
            medianMs: median(x.md), approx: x.md.length > 1,
        };
    });
    return out;
}

// The smallest fixed rollup range ('7', '30', '90', '0') that holds from..to, for pages that
// only have fixed ranges (a module's drill-down): the range ending on endKey that starts on
// or before `from`.
export function coveringFixed(from, endKey) {
    for (const n of [7, 30, 90]) if (addDays(endKey, -(n - 1)) <= from) return String(n);
    return '0';
}
