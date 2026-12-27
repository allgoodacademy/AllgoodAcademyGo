// A TEACHER'S PATH THROUGH THE PRODUCT (AA-117, TA1, 2026-12-18). The pure part of the
// teacher profile's Activity timeline and of the Teachers page's "views → next step" table:
// no DOM, no Firestore. index.html hands it what it read (one teacher's teacher-stream events,
// their help events and their own sessions); tests/teacher-activity.test.mjs runs it directly.
//
// What is recorded, and what is not, is in THE TEACHER CHANNEL (public/js/telemetry.js) and
// docs/data-dictionary.md §4 "Teacher activity". In short: views (t_view / t_view_end with
// visible ms), named actions (t_action), previews (t_preview) and Help's own help_* events.
// Never typed text other than Help's already-recorded search words.
//
// OUTPUT. teacherEntries() returns the shape AA-116's activity.js takes,
//   { ms, kind, label, detail, durationMs }
// plus `visitKey`; groupVisits() groups entries into visits (a 30-minute gap starts a new
// one), each with a one-line summary; markStopped() marks the last thing before 3+ quiet days.

export const VISIT_GAP_MS = 30 * 60 * 1000;
export const QUIET_MS = 3 * 864e5;

const toMs = (v) => {
    if (v == null) return 0;
    if (typeof v === 'number') return v;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.seconds === 'number') return v.seconds * 1000 + Math.round((v.nanoseconds || 0) / 1e6);
    if (v instanceof Date) return v.getTime();
    const n = Date.parse(v);
    return Number.isFinite(n) ? n : 0;
};
// The teacher's own clock first: every event of a visit comes from the same browser, so its
// order is the order things happened (the server's ts is when each write landed, and two writes
// can land the other way round). The server's time when there is no client time.
const msOf = (e) => (e && Number(e.clientTs)) || toMs(e && e.ts) || (e && e.ms) || 0;

const VIEW_NAME = {
    dashboard: 'Home',
    settings: 'Profile & settings',
    'dashboard:labs': 'Labs', 'dashboard:games': 'Games', 'dashboard:sims': 'Simulations', 'dashboard:espanol': 'Español',
    'mc:assign': 'Assign', 'mc:students': 'Students', 'mc:reports': 'Reports', 'mc:guides': 'For teachers (guides)',
    'mc:student': "a student's panel", 'mc:billing': 'the Pro panel', 'mc:classes': 'class settings', 'mc:poster': 'Show on screen',
    'mc:class': 'Class overview', 'mc:live': 'the live view', help: 'Help', 'help-page': 'the Help Center',
};
// A view's family: every class's overview is one row in the Teachers table.
export const viewFamily = (v) => (String(v || '').startsWith('mc:class:') ? 'mc:class' : String(v || ''));
export function viewName(v) {
    const s = String(v || '');
    if (s.startsWith('mc:class:')) return `Class overview (${s.slice(9)})`;
    if (VIEW_NAME[s]) return VIEW_NAME[s];
    if (s.startsWith('dashboard:')) return s.slice(10);
    return s || 'a page';
}

// How long, in words: "45s", "3m", "1h 5m".
export function durationWords(ms) {
    const s = Math.round((ms || 0) / 1000);
    if (s < 60) return `${s}s`;
    const m = Math.round(s / 60);
    if (m < 60) return `${m}m`;
    return `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`;
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function itemsWords(meta, nameOf) {
    const ids = Array.isArray(meta.items) ? meta.items.filter((x) => typeof x === 'string') : (typeof meta.itemId === 'string' ? [meta.itemId] : []);
    if (!ids.length) return meta.count ? plural(meta.count, 'item') : 'something';
    const names = ids.map((id) => nameOf(id) || id);
    return names.length <= 2 ? names.join(' and ') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}
const SCOPE_WORDS = { class: ' to the class', students: ' to some students', item: '' };

// One t_action, in words.
export function actionLabel(action, meta = {}, nameOf = () => '') {
    switch (action) {
        case 'class_created': return 'Made a class';
        case 'class_deleted': return 'Deleted a class';
        case 'content_assigned': return `Assigned ${itemsWords(meta, nameOf)}${SCOPE_WORDS[meta.scope] || ''}`;
        case 'assignment_removed': return `Removed ${itemsWords(meta, nameOf)} from the assignments`;
        case 'due_date_set': return `Set a due date${meta.itemId ? ` for ${nameOf(meta.itemId) || meta.itemId}` : ''}`;
        case 'poster_printed': return 'Printed the class poster';
        case 'code_copied': return 'Copied the class code';
        case 'student_removed': return 'Removed a student';
        case 'guide_download': return `Downloaded a guide${meta.guide ? ` (${meta.guide})` : ''}`;
        case 'pro_panel_open': return `Opened the Pro panel${meta.reason ? ` (${meta.reason})` : ''}`;
        case 'invite_open': return `Opened Invite a colleague${meta.itemId ? ` (${nameOf(meta.itemId) || meta.itemId})` : ''}`;
        case 'invite_copied': return `Copied a message to a colleague${meta.itemId ? ` about ${nameOf(meta.itemId) || meta.itemId}` : ''}`;
        case 'get_pro_click': return 'Clicked Get Pro';
        case 'terms_accepted': return 'Accepted the teacher terms';
        case 'weekly_report_toggled': return `Turned the Friday report ${meta.on === false ? 'off' : 'on'}`;
        case 'help_notes_toggled': return `Turned class help notes ${meta.on === false ? 'off' : 'on'}`;
        case 'rescue_open': return `Opened ${meta.itemId ? 'a lesson' : 'the class code'} from a rescue note${meta.via === 'comms' ? ' in Comms' : meta.via === 'email' ? ' by email' : ''}`;
        default: return String(action || 'Did something').replace(/_/g, ' ');
    }
}

function helpLabel(e, articleTitle = () => '') {
    const m = e.meta || {};
    switch (e.event) {
        case 'help_open': return 'Opened Help';
        case 'help_search': return m.q ? `Searched Help: '${m.q}'` : 'Searched Help';
        case 'help_article': { const t = m.article ? articleTitle(m.article) : ''; return t ? `Read Help: ${t}` : `Read a Help article${m.article ? ` (${m.article})` : ''}`; }
        case 'help_read': return null;   // the article's reading time joins help_article's line
        case 'help_tour': return m.event === 'start' || m.event === 'begin' ? `Started the "${m.tour || 'Show me'}" tour` : null;
        case 'help_vote': return `Voted ${m.vote === 'up' || m.vote === true || m.vote === 'yes' ? 'yes' : 'no'} on a Help article`;
        case 'help_stuck': return 'Said they were still stuck';
        case 'help_shortcut': return 'Followed a Help shortcut';
        case 'help_success': return null;
        default: return null;
    }
}

/* One teacher's events (teacher stream + their help_* events) and their own sessions, as
   timeline entries, newest first.
     events    [{ event, ts|clientTs, meta, module, gameName, sessionId, stream }]
     sessions  the teacher's own sessions [{ sessionId|id, module, activeMs }]; a t_preview
               takes its time on screen from the session with its session id
     nameOf    (moduleId) => a display name ('' when unknown)
     articleTitle (helpArticleId) => its title ('' when unknown) */
export function teacherEntries({ events = [], sessions = [], nameOf = () => '', articleTitle = () => '' } = {}) {
    const evs = events.filter(Boolean).map((e) => ({ ...e, _ms: msOf(e), _seq: e.stream === 'teacher' ? Number(e.step) || 0 : 0 })).sort((a, b) => (a._ms - b._ms) || (a._seq - b._seq));
    const sessionMs = new Map();
    sessions.filter(Boolean).forEach((s) => { const id = s.sessionId || s.id; if (id) sessionMs.set(id, Math.max(sessionMs.get(id) || 0, Number(s.activeMs) || 0)); });
    const out = [];
    const usedEnds = new Set();
    evs.forEach((e, i) => {
        const m = e.meta || {};
        if (e.event === 't_view') {
            // Its end: the next t_view_end for the same view in the same visit.
            let durationMs = null;
            for (let j = i + 1; j < evs.length; j++) {
                const x = evs[j];
                if (x.event === 't_view_end' && !usedEnds.has(j) && (x.meta || {}).view === m.view && (x.sessionId || '') === (e.sessionId || '')) {
                    usedEnds.add(j); durationMs = Number((x.meta || {}).ms) || 0; break;
                }
                if (x.event === 't_view' && (x.sessionId || '') === (e.sessionId || '') && (x.meta || {}).view === m.view) break;
            }
            out.push({ ms: e._ms, seq: e._seq, kind: 'view', label: `Opened ${viewName(m.view)}`, detail: '', durationMs, view: m.view });
        } else if (e.event === 't_action') {
            out.push({ ms: e._ms, seq: e._seq, kind: 'action', label: actionLabel(m.action, m, nameOf), detail: '', durationMs: null, action: m.action });
        } else if (e.event === 't_preview') {
            const name = nameOf(e.module) || e.gameName || e.module || 'a module';
            const d = sessionMs.has(e.sessionId) ? sessionMs.get(e.sessionId) : null;
            out.push({ ms: e._ms, seq: e._seq, kind: 'preview', label: `${m.present ? 'Presented' : 'Previewed'} ${name}`, detail: '', durationMs: d, module: e.module });
        } else if (String(e.event || '').startsWith('help_')) {
            // Typing a search sends one help_search per pause: keep the last of a run.
            if (e.event === 'help_search' && m.q) {
                const nx = evs.slice(i + 1).find((x) => x.event === 'help_search');
                if (nx && nx._ms - e._ms < 15000 && String((nx.meta || {}).q || '').startsWith(m.q)) return;
            }
            const label = helpLabel(e, articleTitle);
            if (!label) return;
            let durationMs = null;
            if (e.event === 'help_article') {
                const read = evs.slice(i + 1).find((x) => x.event === 'help_read' && (x.meta || {}).article === m.article);
                if (read && (read.meta || {}).secs) durationMs = Number(read.meta.secs) * 1000;
            }
            out.push({ ms: e._ms, seq: e._seq, kind: 'help', label, detail: '', durationMs, help: e.event });
        }
    });
    return out.sort((a, b) => (b.ms - a.ms) || ((b.seq || 0) - (a.seq || 0)));
}

// "1:57–2:20 PM" (one AM/PM when both sides share it), in `timeZone` when given.
function clock(ms, timeZone) {
    return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', ...(timeZone ? { timeZone } : {}) });
}
export function timeRange(a, b, timeZone) {
    const x = clock(a, timeZone), y = clock(b, timeZone);
    const [xt, xp] = x.split(' '), [yt, yp] = y.split(' ');
    if (x === y) return x;
    return xp === yp ? `${xt}–${yt} ${yp}` : `${x}–${y}`;
}
const dayWords = (ms, timeZone) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(timeZone ? { timeZone } : {}) });

const TIMES = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
// What a visit did, in a few words: "made a class, assigned The Dig, opened Help twice".
export function visitWords(entries, nameOf = () => '') {
    const parts = [];
    const acts = entries.filter((e) => e.kind === 'action');
    const count = (a) => acts.filter((e) => e.action === a).length;
    const made = count('class_created'); if (made) parts.push(made === 1 ? 'made a class' : `made ${made} classes`);
    if (count('terms_accepted')) parts.push('accepted the terms');
    const assigned = acts.filter((e) => e.action === 'content_assigned').map((e) => e.label.replace(/^Assigned /, '').replace(/ to (the class|some students)$/, ''));
    if (assigned.length) parts.push(`assigned ${assigned.length <= 2 ? assigned.join(' and ') : `${assigned.length} times`}`);
    if (count('assignment_removed')) parts.push('removed an assignment');
    if (count('due_date_set')) parts.push('set a due date');
    if (count('code_copied') || count('poster_printed')) parts.push('shared the class code');
    const guides = count('guide_download'); if (guides) parts.push(guides === 1 ? 'downloaded a guide' : `downloaded ${guides} guides`);
    if (count('pro_panel_open')) parts.push('looked at Pro');
    if (count('get_pro_click')) parts.push('clicked Get Pro');
    const previews = entries.filter((e) => e.kind === 'preview');
    if (previews.length) parts.push(`${previews.some((p) => /^Presented/.test(p.label)) ? 'presented' : 'previewed'} ${previews.length <= 2 ? previews.map((p) => p.label.replace(/^(Previewed|Presented) /, '')).join(' and ') : `${previews.length} modules`}`);
    const helpOpens = entries.filter((e) => e.help === 'help_open').length;
    const searches = entries.filter((e) => e.help === 'help_search').length;
    if (helpOpens) parts.push(`opened Help ${TIMES(helpOpens)}`);
    else if (searches) parts.push(`searched Help ${TIMES(searches)}`);
    const sent = entries.filter((e) => e.kind === 'message').length;
    if (sent) parts.push(sent === 1 ? 'sent a message' : `sent ${sent} messages`);
    if (!parts.length) {
        const views = new Set(entries.filter((e) => e.kind === 'view').map((e) => e.view));
        parts.push(views.size ? `looked at ${plural(views.size, 'page')}` : 'opened the dashboard');
    }
    return parts.join(', ');
}

/* Visits: entries (any order) grouped oldest-first into visits, a new one after a gap of
   VISIT_GAP_MS or more. Returned newest first. Each visit:
     { startMs, endMs, entries (oldest first), minutes, summary }
   endMs counts a step's own time on screen when known. */
export function groupVisits(entries = [], { timeZone, nameOf } = {}) {
    const asc = entries.filter((e) => e && e.ms).slice().sort((a, b) => (a.ms - b.ms) || ((a.seq || 0) - (b.seq || 0)));
    const visits = [];
    let cur = null;
    asc.forEach((e) => {
        const end = e.ms + (e.durationMs || 0);
        if (!cur || e.ms - cur.endMs >= VISIT_GAP_MS) { cur = { startMs: e.ms, endMs: end, entries: [] }; visits.push(cur); }
        cur.entries.push(e);
        cur.endMs = Math.max(cur.endMs, end);
    });
    visits.forEach((v) => {
        v.minutes = Math.max(1, Math.round((v.endMs - v.startMs) / 60000));
        v.summary = `${dayWords(v.startMs, timeZone)}, ${timeRange(v.startMs, v.endMs, timeZone)} · ${v.minutes} min · ${visitWords(v.entries, nameOf)}`;
    });
    return visits.reverse();
}

/* "Stopped here": the last entry of each visit followed by QUIET_MS (3 days) or more of
   nothing, the gap up to the next visit or up to `now`. Sets entry.stopped = true and
   visit.quietDays on those; returns the visits. */
export function markStopped(visits = [], now = Date.now()) {
    const asc = visits.slice().sort((a, b) => a.startMs - b.startMs);
    asc.forEach((v, i) => {
        const next = asc[i + 1] ? asc[i + 1].startMs : now;
        const gap = next - v.endMs;
        if (gap >= QUIET_MS && v.entries.length) {
            v.entries[v.entries.length - 1].stopped = true;
            v.quietDays = Math.floor(gap / 864e5);
            v.quietUntilNow = !asc[i + 1];
        }
    });
    return visits;
}

/* ACROSS TEACHERS (the Teachers page). For each view family: how many teachers opened it in
   the last `days` days, and how many of them did the view's next step after opening it, in
   the same visit. Counts only.
     events  teacher-stream events of every teacher in the window [{ uid, event, meta, ts }] */
export const NEXT_STEP = {
    'mc:class': { actions: ['content_assigned'], words: 'assigned something' },
    'mc:assign': { actions: ['content_assigned'], words: 'assigned something' },
    'mc:students': { actions: ['content_assigned'], words: 'assigned something' },
    'mc:guides': { actions: ['guide_download'], words: 'downloaded a guide' },
    'mc:billing': { actions: ['get_pro_click'], words: 'clicked Get Pro' },
    'mc:classes': { actions: ['class_created', 'class_deleted'], words: 'made or deleted a class' },
    'mc:poster': { actions: ['poster_printed', 'code_copied'], words: 'printed or copied the code' },
    dashboard: { preview: true, words: 'previewed a module' },
    'dashboard:labs': { preview: true, words: 'previewed a module' },
    'dashboard:games': { preview: true, words: 'previewed a module' },
    'dashboard:sims': { preview: true, words: 'previewed a module' },
    'dashboard:espanol': { preview: true, words: 'previewed a module' },
};
const VIEW_ORDER = ['dashboard', 'dashboard:labs', 'dashboard:games', 'dashboard:sims', 'dashboard:espanol', 'mc:class', 'mc:assign', 'mc:students', 'mc:student', 'mc:reports', 'mc:guides', 'mc:poster', 'mc:classes', 'mc:billing', 'settings'];
export function viewFunnel(events = [], { now = Date.now(), days = 30 } = {}) {
    const since = now - days * 864e5;
    const byUid = new Map();
    events.filter((e) => e && e.uid).forEach((e) => {
        const ms = msOf(e);
        if (ms < since || ms > now + 864e5) return;
        if (!byUid.has(e.uid)) byUid.set(e.uid, []);
        byUid.get(e.uid).push({ ...e, _ms: ms });
    });
    const rows = new Map();
    const row = (fam) => { if (!rows.has(fam)) rows.set(fam, { view: fam, name: fam === 'mc:class' ? 'Class overview' : viewName(fam), opened: new Set(), next: new Set(), nextWords: (NEXT_STEP[fam] || {}).words || null }); return rows.get(fam); };
    byUid.forEach((list, uid) => {
        list.sort((a, b) => a._ms - b._ms);
        list.forEach((e, i) => {
            if (e.event !== 't_view') return;
            const fam = viewFamily((e.meta || {}).view);
            if (!fam) return;
            const r = row(fam);
            r.opened.add(uid);
            const step = NEXT_STEP[fam];
            if (!step || r.next.has(uid)) return;
            // The same visit: until a 30-minute gap.
            let last = e._ms;
            for (let j = i + 1; j < list.length; j++) {
                const x = list[j];
                if (x._ms - last >= VISIT_GAP_MS) break;
                last = x._ms;
                if ((step.actions && x.event === 't_action' && step.actions.includes((x.meta || {}).action)) || (step.preview && x.event === 't_preview')) { r.next.add(uid); break; }
            }
        });
    });
    const rank = (v) => { const i = VIEW_ORDER.indexOf(v); return i < 0 ? 99 : i; };
    return [...rows.values()]
        .map((r) => ({ view: r.view, name: r.name, opened: r.opened.size, next: r.nextWords ? r.next.size : null, nextWords: r.nextWords }))
        .sort((a, b) => rank(a.view) - rank(b.view) || b.opened - a.opened || a.view.localeCompare(b.view));
}
