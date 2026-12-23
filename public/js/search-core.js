// DASHBOARD SEARCH, THE RULES (AA-160, SR1, 2026-12-21). No DOM, no network: the dashboard's
// search box (/dashboard/search.js) draws what this decides, tests/search.test.mjs runs it in
// Node, and scripts/build-search-index.mjs builds the index it searches.
//
// LEVEL 1: keyword search in the browser. The index (/data/search-index.json) is generated at
// build time from the registry, skills.json (the "I can" lines), the Help file (articles and
// tours) and the team's synonym list (/data/search-synonyms.json); `--check` fails CI when it
// is stale. The person's own things (their classes, their badges) are added at run time.
//
// MATCHING. Words are lower-cased, accents dropped, and cut to a stem (plural and -ing/-ed
// endings). A query word matches a document word exactly (1), as its start (0.85, three letters
// or more: "phish" finds "phishing") or within one typo (0.6; two for a word of 8+ letters:
// "phising", "scamm"). Each field has a weight: title 3, keywords 2, body 1. A document's score is
// the sum of its query words' best matches, scaled by how many of the query's words it matched;
// the query's own words count before a synonym's. Typing "kick out" also searches "remove
// student" (synonym groups, each phrase both ways), at 0.7 of the weight.
//
// THE RANKING GUARDRAIL (Product Designer + Customer Success, the work item's rule 5). Relevance
// first, always. The happy-path boost (what is assigned, what the person's stage needs next) only
// breaks a NEAR-TIE: it may lift a result by at most BOOST_MAX (8%), so it can pass another result
// only when that one scored within 8% of it. A clearly better match always stays above. A teacher
// searching "delete a class" gets that article first, whatever stage she is at.
//
// DATA (Learning Engineer + Security & Compliance). eventMeta() is the one place a search event's
// meta is made. A STUDENT's events never carry what they typed: `q` is dropped, whatever the
// caller passes. A teacher's search_no_results may carry `q`, cut to 80 characters, with emails
// and long numbers masked (help.js cleanQuery's rule); a longer query is dropped, not cut.

export const BOOST_MAX = 0.08;
export const Q_MAX = 80;
export const EVENTS = ['search_open', 'search_result_click', 'search_no_results', 'suggest_click'];
// What each event may carry (all are on public/js/event-meta.js's allowlist already).
export const EVENT_KEYS = {
    search_open: ['source', 'count'],
    search_result_click: ['itemType', 'id', 'rank', 'action'],
    search_no_results: ['q'],
    suggest_click: ['id', 'rank'],
};

const STOP = new Set(['how', 'do', 'does', 'i', 'the', 'a', 'an', 'to', 'my', 'can', 'is', 'are', 'of', 'in', 'on', 'for', 'and', 'or',
    'what', 'where', 'it', 'me', 'with', 'from', 'be', 'at', 'this', 'that', 'there', 'about', 'want', 'get', 'find', 'show', 'some', 'one',
    'out', 'up', 'off', 'into', 'just', 'im', 'not', 'will', 'should', 'would', 'please', 'need',
    'el', 'la', 'los', 'las', 'de', 'un', 'una', 'y']);
const WEIGHT = { t: 3, k: 2, b: 1 };

/* "¿Ser o Estar?" -> "ser o estar" */
export function normalize(s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
}
/* A word's stem: "scams" -> "scam", "phishing" -> "phish", "deleted" -> "delet", "classes" -> "class". */
export function stem(w) {
    if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
    if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
    if (w.length > 4 && /(ss|sh|ch|x)es$/.test(w)) return w.slice(0, -2);
    if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
    return w;
}
/* The words that count: normalized, stop words out, each stemmed (numbers and 1-letter words out). */
export function words(s, { keepStop = false } = {}) {
    return normalize(s).split(' ').filter((w) => w && (w.length > 1 || /\d/.test(w)) && (keepStop || !STOP.has(w))).map(stem);
}

/* Damerau-Levenshtein distance, given up past `max` (returns max + 1). */
export function editDistance(a, b, max = 2) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const n = a.length, m = b.length;
    let prev2 = null, prev = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) {
        const cur = [i];
        let best = i;
        for (let j = 1; j <= m; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
            if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
            cur.push(v);
            if (v < best) best = v;
        }
        if (best > max) return max + 1;
        prev2 = prev; prev = cur;
    }
    return prev[m];
}
const typos = (len) => (len >= 8 ? 2 : len >= 5 ? 1 : 0);
// A typo match keeps the word's first letter ("phising" finds "phishing"; "kick" never finds "pick").
const near = (q, w, k) => k > 0 && q[0] === w[0] && w.length >= 4 && editDistance(q, w, k) <= k;

/* How well one query word matches one set of document words: 1, 0.85, 0.6 or 0. */
export function wordMatch(q, set) {
    if (set.has(q)) return 1;
    let best = 0;
    const k = typos(q.length);
    for (const w of set) {
        if (q.length >= 3 && w.length > q.length && w.startsWith(q)) { best = Math.max(best, 0.85); continue; }
        if (best < 0.6 && near(q, w, k)) best = 0.6;
    }
    return best;
}

/* Synonym groups -> a list of { from: words[], to: words[][] } (each phrase both ways). */
function synonymRules(groups = []) {
    const rules = [];
    for (const g of groups) {
        const phrases = g.map((p) => words(p, { keepStop: false })).filter((w) => w.length);
        phrases.forEach((from, i) => rules.push({ from, to: phrases.filter((_, j) => j !== i) }));
    }
    return rules;
}
// A synonym phrase is in the query when its words are, in order, each exactly or within a typo.
const same = (a, b) => a === b || near(a, b, typos(b.length));
const containsRun = (q, run) => {
    for (let i = 0; i + run.length <= q.length; i++) if (run.every((w, k) => same(q[i + k], w))) return true;
    return false;
};

/* The query, and what its synonyms add: { main: words[], extra: phrases (words[][]) }. */
export function expand(query, rules) {
    const main = [...new Set(words(query))];
    if (!main.length) return { main: [], extra: [] };
    const extra = [];
    const seen = new Set();
    for (const r of rules) {
        if (!containsRun(main, r.from)) continue;
        for (const ws of r.to) {
            const k = ws.join(' ');
            if (seen.has(k) || ws.every((w) => main.includes(w))) continue;
            seen.add(k);
            extra.push(ws);
        }
    }
    return { main, extra };
}

/* A document as the engine holds it: its fields as word sets. */
function prep(doc) {
    const f = (s) => new Set(words(s));
    return { doc, t: f(doc.title), k: f(doc.kw || ''), b: f(doc.body || ''), phrase: normalize(doc.title) };
}

/* index: /data/search-index.json. Returns an engine for search(). */
export function engine(index = {}) {
    return { docs: (index.docs || []).map(prep), rules: synonymRules(index.synonyms || []), extra: [] };
}
/* The person's own things (classes, badges), added at run time. */
export function withExtra(eng, docs = []) { return { ...eng, extra: docs.map(prep) }; }

function scoreDoc(p, q) {
    const fieldBest = (w) => Math.max(...['t', 'k', 'b'].map((f) => WEIGHT[f] * wordMatch(w, p[f])));
    let s = 0, hit = 0;
    for (const w of q.main) { const v = fieldBest(w); if (v > 0) { s += v; hit++; } }
    // Synonyms count as whole phrases: every word of "remove student" has to be there. The best
    // two phrases count, so one stray word can't carry a document.
    const xs = q.extra.map((ws) => {
        const v = ws.map(fieldBest);
        return v.every((x) => x > 0) ? 0.7 * (v.reduce((a, b) => a + b, 0) / v.length) * Math.min(2, ws.length) : 0;
    }).filter((v) => v > 0).sort((a, b) => b - a);
    const x = (xs[0] || 0) + 0.5 * (xs[1] || 0);
    if (!hit && !x) return 0;
    const cover = q.main.length ? hit / q.main.length : 0;
    // Synonyms help a document that matched little of what was typed; they never outweigh it.
    let score = s * (0.4 + 0.6 * cover) + x;
    if (!hit) score = x * 0.9;
    // The whole query inside the title ("read the signal") is the strongest signal there is.
    if (q.phrase && q.phrase.length > 3 && p.phrase.includes(q.phrase)) score += 2;
    return score;
}

/* Which documents this face may see. */
function visible(doc, face) {
    if (!doc.who || doc.who === 'any') return true;
    return doc.who === face;
}

/* The ranked results: [{ doc, score, rank }]. opts: { face: 'student' | 'teacher', boost: Map<key, 0..1>, min }.
   A result must score `min` and at least TAIL (a third) of the best one's score: the long tail of
   one-word, keyword-only matches is noise, not an answer. */
export const TAIL = 0.34;
export function search(eng, query, { face = 'student', boost = new Map(), min = 1.4 } = {}) {
    const q = expand(query, eng.rules);
    if (!q.main.length && !q.extra.length) return [];
    q.phrase = normalize(query);
    const out = [];
    for (const p of [...eng.docs, ...eng.extra]) {
        if (!visible(p.doc, face)) continue;
        const score = scoreDoc(p, q);
        if (score < min) continue;
        const b = Math.max(0, Math.min(1, boost.get(keyOf(p.doc)) || 0));
        out.push({ doc: p.doc, score, ranked: score * (1 + BOOST_MAX * b) });
    }
    const top = Math.max(0, ...out.map((r) => r.score));
    const kept = out.filter((r) => r.score >= TAIL * top);
    kept.sort((a, b) => b.ranked - a.ranked || b.score - a.score || a.doc.title.localeCompare(b.doc.title));
    return kept.map((r, i) => ({ ...r, rank: i + 1 }));
}
export const keyOf = (doc) => `${doc.g}:${doc.id}`;

// THE PANEL'S GROUPS. Each face has its groups and a cap per group; the groups are shown in the
// order of their best result (relevance first), the face's own order breaking a tie.
export const GROUPS = {
    student: [['lesson', 'Lessons', 4], ['badge', 'My badges', 3], ['help', 'Help', 3]],
    teacher: [['help', 'Help and tours', 4], ['lesson', 'Lessons', 4], ['class', 'Your classes', 3]],
};
export function grouped(hits, face = 'student') {
    const defs = GROUPS[face] || GROUPS.student;
    const groups = defs.map(([g, title, cap], order) => {
        const list = hits.filter((h) => h.doc.g === g).slice(0, cap);
        return { g, title, order, list, top: list.length ? list[0].ranked : 0 };
    }).filter((x) => x.list.length);
    groups.sort((a, b) => b.top - a.top || a.order - b.order);
    return groups;
}

// "No match": three example searches for this face.
export const EXAMPLES = {
    student: ['spot a scam', 'save my progress', 'badges'],
    teacher: ['add students', 'delete a class', 'class results'],
};

// SUGGESTED FOR YOU (rule 4): before typing, up to 4 next steps for this person's happy-path stage.
// in (teacher): { face: 'teacher', mode: 'preview' | 'signed-in', step: nextStep()'s cur id or ''
//   ('try' | 'class' | 'code' | 'assign' | 'results'), waiting (results not in yet), students,
//   assigned (how many things are assigned), started, nx: { id, name } | null (the What's next pick), hasClass }
// in (student): { face: 'student', inClass, next: { id, name } | null (first assigned, not done),
//   going: { id, name } | null (in progress), onItsWay: { id, name, go: { id, name, url } | null } | null,
//   startHere: { id, name } | null }
// out: [{ id, title, line, act }] where act is { kind, ... } for search.js to perform.
export function suggestions(f = {}) {
    const out = [];
    const add = (x) => { if (x && out.length < 4 && !out.some((y) => y.id === x.id)) out.push(x); };
    if (f.face === 'teacher') {
        if (f.mode === 'preview') {
            // Signed in, last class deleted (AA-181): the class comes first.
            if (f.noClass) add({ id: 'make-class', title: 'Make your free class', line: 'Name it and you get a new code for your students.', act: { kind: 'signup' } });
            add({ id: 'try-lesson', title: 'See what your students get', line: 'Try the first few minutes of a lesson the way a student would.', act: { kind: 'point', ptr: 'try' } });
            add({ id: 'make-class', title: 'Make your free class', line: 'About a minute: sign in, name your class, get a code.', act: { kind: 'signup' } });
            add({ id: 'teacher-tour', title: 'Take the 3-step teacher tour', line: 'Where Labs, Class and your class code live.', act: { kind: 'tour', tour: 'teacher-welcome' } });
            add({ id: 'privacy', title: 'What you can see about your students', line: 'And what you can\u2019t. A 30-second read.', act: { kind: 'article', article: 'privacy' } });
            return out;
        }
        const students = f.students || 0, started = f.started || 0;
        if (f.step === 'code' || (!students && f.hasClass !== false)) {
            add({ id: 'students-in', title: 'Get your students in', line: 'Put your class code on the projector. Students type it at allgoodacademy.com/join.', act: { kind: 'point', ptr: 'code' } });
        }
        if (f.step === 'assign' || (students > 0 && f.assigned === 0)) {
            add({ id: 'assign-first', title: 'Assign your first lesson', line: 'It shows first on every student\u2019s Home.', act: { kind: 'point', ptr: 'assign' } });
        }
        if (started > 0) {
            add({ id: 'see-results', title: 'See how your class did', line: 'Who finished, and the question most of them missed.', act: { kind: 'tab', tab: 'reports' } });
            if (f.nx && f.nx.id) add({ id: 'assign-next', title: `Assign your second lesson: ${f.nx.name}`, line: 'Our suggestion for what comes next. It says why.', act: { kind: 'assign', id: f.nx.id } });
            else add({ id: 'assign-next', title: 'Assign your second lesson', line: 'Open Labs and pick what comes next.', act: { kind: 'view', view: 'labs' } });
        } else if (f.step === 'results' && f.waiting) {
            add({ id: 'code-again', title: 'Put the code up again', line: 'Nobody has started yet. Their results show up as soon as one does.', act: { kind: 'point', ptr: 'wall' } });
        }
        add({ id: 'first-5', title: 'Your first 5 minutes', line: 'Start a class, share the code, assign a lesson.', act: { kind: 'tour', tour: 'first5' } });
        add({ id: 'google-classroom', title: 'Share a lesson to Google Classroom', line: 'Students who join from the post land in your class.', act: { kind: 'article', article: 'google-classroom' } });
        add({ id: 'assign-group', title: 'Assign to one student or a group', line: 'Tick names, or pick Could use a check-in.', act: { kind: 'article', article: 'assign-group' } });
        return out;
    }
    // A student.
    if (f.next) add({ id: 'next-assignment', title: `Your next assignment: ${f.next.name}`, line: 'From your teacher.', act: { kind: 'open', id: f.next.id } });
    if (f.going) add({ id: 'keep-going', title: `Pick up where you left off: ${f.going.name}`, line: 'You started this one.', act: { kind: 'open', id: f.going.id } });
    if (f.onItsWay) {
        const go = f.onItsWay.go;
        add({ id: 'badge-on-its-way', title: `Almost there: ${f.onItsWay.name}`, line: go ? `One more lesson shows it: ${go.name}.` : 'One more lesson shows this skill.',
            act: go ? { kind: 'open', id: go.id } : { kind: 'view', view: 'badges' } });
    }
    if (!f.inClass) add({ id: 'join-class', title: 'Join your class', line: 'Type the code your teacher gives you.', act: { kind: 'article', article: 'join' } });
    if (f.startHere && !f.going) add({ id: 'start-here', title: `Start here: ${f.startHere.name}`, line: 'A good one to try first.', act: { kind: 'open', id: f.startHere.id } });
    add({ id: 'my-badges', title: 'My badges', line: 'See the skills you\u2019ve shown.', act: { kind: 'view', view: 'badges' } });
    add({ id: 'save', title: 'Save your progress', line: 'So it\u2019s there on another computer too.', act: { kind: 'article', article: 'save' } });
    return out;
}

/* What the happy-path boost lifts, from the suggestions and what is assigned (0..1 each). */
export function boosts({ suggested = [], assigned = [], going = [] } = {}) {
    const m = new Map();
    const put = (k, v) => m.set(k, Math.max(m.get(k) || 0, v));
    assigned.forEach((id) => put(`lesson:${id}`, 1));
    going.forEach((id) => put(`lesson:${id}`, 0.6));
    for (const s of suggested) {
        const a = s.act || {};
        if (a.kind === 'article') put(`help:${a.article}`, 1);
        if (a.kind === 'open' || a.kind === 'assign') put(`lesson:${a.id}`, 1);
    }
    return m;
}

/* A teacher's query as it may be recorded (help.js's rule), or '' when it may not be. */
export function cleanQuery(q) {
    const s = String(q == null ? '' : q).trim();
    if (!s || s.length > Q_MAX) return '';
    return s.replace(/\S+@\S+/g, '[email]').replace(/\d{5,}/g, '[number]').trim();
}

/* The meta a search event may carry, or null if the name isn't a search event. Students: never `q`. */
export function eventMeta(name, meta = {}, { teacher = false } = {}) {
    if (!EVENTS.includes(name)) return null;
    const out = {};
    for (const k of EVENT_KEYS[name]) {
        if (k === 'q') continue;
        const v = meta[k];
        if (v === undefined || v === null) continue;
        if (typeof v === 'string') out[k] = v.slice(0, 60);
        else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
        else if (typeof v === 'boolean') out[k] = v;
    }
    if (name === 'search_no_results' && teacher) {
        const q = cleanQuery(meta.q);
        if (q) out.q = q;
    }
    return out;
}
