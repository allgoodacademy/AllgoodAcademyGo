// TPT GROWTH PER LISTING (AA-99). Pure functions, no Firebase: Insider > TPT (index.html)
// draws the page from these, and tests/tpt-listings.test.mjs runs them in Node.
//
// The source of truth stays tpt_snapshots/{yyyy-mm-dd} (AA-96): each snapshot may carry the
// pasted TPT statistics CSV as { columns, rows: [{ c: [...] }] }. A listing is the same
// listing across snapshots when it has the same KEY:
//   1. a TPT product ID column (id / product id / item id / product_id), digits only, else
//   2. the digits at the end of a /Product/...-12345 URL column, else
//   3. "t-" + the normalized title.
// tpt_listings/{key} (firestore.rules #19) is rebuilt from the snapshots by reconcile(): the
// title, first/last seen and removed dates come from the snapshots every time; the hub, paid
// and the notes are William's and are only guessed once, when a listing is first seen.
//
// Every growth figure is a difference between two snapshots of TPT's lifetime totals, never a
// TPT number, and always names the snapshot it compares with.

export const HUBS = ['Labs', 'Simulations', 'Spanish', 'Unplugged', 'Other'];
export const MIN_VIEWS_FOR_RATE = 10;   // never a percentage on fewer new views than this
export const LEAK_RATE = 45;            // "Seen but not downloaded": a download rate under this
export const MAX_ALIASES = 10, MAX_NOTES = 30, NOTE_MAX = 200;

const norm = (s) => String(s == null ? '' : s).trim().toLowerCase().replace(/[\s_]+/g, ' ');
const COLS = {
    id: ['id', 'product id', 'item id'],   // product_id is "product id" once _ is a space
    url: ['url', 'link', 'product url', 'product link'],
    title: ['title', 'product', 'product title', 'product name', 'name', 'resource', 'resource title'],
    views: ['pageviews', 'page views', 'views', 'product views'],
    downloads: ['downloads', 'free downloads', 'total downloads'],
    price: ['price', 'list price', 'current price'],
};
// { id, url, title, views, downloads, price }: each the column's index, or -1.
export function findColumns(columns) {
    const names = (columns || []).map(norm);
    const out = {};
    for (const [k, want] of Object.entries(COLS)) out[k] = names.findIndex((n) => want.includes(n));
    return out;
}
export function titleKey(title) {
    const slug = norm(title).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
    return slug ? `t-${slug}` : null;
}
const num = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const s = String(v == null ? '' : v).replace(/[$,\s]/g, '');
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
};
export function keyOf(cells, cols) {
    const at = (i) => (i >= 0 && cells[i] != null ? cells[i] : '');
    const id = String(at(cols.id)).trim().replace(/\.0+$/, '');
    if (/^\d{1,15}$/.test(id)) return id;
    const m = String(at(cols.url)).match(/\/Product\/[^?#\s]*?-(\d{1,15})(?=$|[/?#])/i);
    if (m) return m[1];
    return titleKey(at(cols.title));
}
// A snapshot's CSV as Map(key → { key, title, views, downloads, price }), or null without one.
export function listingRows(snap) {
    if (!snap || !Array.isArray(snap.rows) || !snap.rows.length || !Array.isArray(snap.columns)) return null;
    const cols = findColumns(snap.columns);
    const out = new Map();
    for (const r of snap.rows) {
        const cells = (r && Array.isArray(r.c)) ? r.c : [];
        const key = keyOf(cells, cols);
        if (!key || out.has(key)) continue;   // first row wins on a repeated key
        const title = String(cols.title >= 0 && cells[cols.title] != null && cells[cols.title] !== '' ? cells[cols.title] : key).trim().slice(0, 200);
        out.set(key, { key, title, views: num(cells[cols.views]), downloads: num(cells[cols.downloads]), price: cols.price >= 0 ? num(cells[cols.price]) : null });
    }
    return out.size ? out : null;
}
export function guessHub(title) {
    const t = ` ${norm(title)} `;
    if (/unplugged|escape room|sub plan/.test(t)) return 'Unplugged';
    if (/\s(la|el|los|las)\s/.test(t) || /playbook/.test(t)) return 'Spanish';
    if (/guide/.test(t)) return 'Simulations';
    return 'Other';
}
export const guessPaid = (price) => typeof price === 'number' && price > 0;

const isDay = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
export const sortSnaps = (snaps) => (snaps || []).filter((s) => s && isDay(s.date)).slice().sort((a, b) => a.date.localeCompare(b.date));
// The snapshots that carry a CSV, oldest first, each with its parsed rows.
export function csvSnaps(snaps) {
    return sortSnaps(snaps).map((s) => ({ date: s.date, rows: listingRows(s) })).filter((s) => s.rows);
}

// What tpt_listings should hold, from every snapshot and the documents already there.
// Returns [{ key, data }] for the documents that are new or would change (no updatedAt).
export function reconcile(snaps, existing = new Map()) {
    const csv = csvSnaps(snaps);
    if (!csv.length) return [];
    const newest = csv[csv.length - 1];
    const seen = new Map();   // key → { first, last, titles: [in order], price, removedOn }
    csv.forEach((s, i) => {
        for (const [key, r] of s.rows) {
            const x = seen.get(key) || { first: s.date, last: s.date, lastIdx: i, titles: [], price: null };
            x.last = s.date; x.lastIdx = i; x.price = r.price;
            if (x.titles[x.titles.length - 1] !== r.title) x.titles.push(r.title);
            seen.set(key, x);
        }
    });
    const out = [];
    for (const [key, x] of seen) {
        const doc = existing.get(key) || null;
        const title = x.titles[x.titles.length - 1];
        const old = [...((doc && Array.isArray(doc.aliases)) ? doc.aliases : []), ...x.titles.slice(0, -1)];
        const aliases = [...new Set(old.filter((t) => t && t !== title).map((t) => String(t).slice(0, 200)))].slice(-MAX_ALIASES);
        const removedOn = newest.rows.has(key) ? null : csv[x.lastIdx + 1].date;
        const data = {
            schemaVersion: 1, title,
            hub: doc && HUBS.includes(doc.hub) ? doc.hub : guessHub(title),
            paid: doc && typeof doc.paid === 'boolean' ? doc.paid : guessPaid(x.price),
            aliases, notes: doc && Array.isArray(doc.notes) ? doc.notes : [],
            firstSeen: x.first, lastSeen: x.last, removedOn,
        };
        const same = doc && ['schemaVersion', 'title', 'hub', 'paid', 'aliases', 'firstSeen', 'lastSeen', 'removedOn'].every((k) => JSON.stringify(doc[k] == null ? null : doc[k]) === JSON.stringify(data[k]));
        if (!same) out.push({ key, data, isNew: !doc });
    }
    return out;
}

// The store changes log, newest first: when tracking began, then added / removed / renamed,
// found by comparing each CSV snapshot with the one before it.
export function storeLog(snaps) {
    const csv = csvSnaps(snaps), out = [];
    csv.forEach((s, i) => {
        if (i === 0) { out.push({ date: s.date, kind: 'began', count: s.rows.size }); return; }
        const prev = csv[i - 1].rows;
        for (const [k, r] of s.rows) {
            if (!prev.has(k)) out.push({ date: s.date, kind: 'added', key: k, title: r.title });
            else if (prev.get(k).title !== r.title) out.push({ date: s.date, kind: 'renamed', key: k, title: r.title, from: prev.get(k).title });
        }
        for (const [k, r] of prev) if (!s.rows.has(k)) out.push({ date: s.date, kind: 'removed', key: k, title: r.title });
    });
    const order = { added: 0, renamed: 1, removed: 2, began: 3 };
    return out.sort((a, b) => b.date.localeCompare(a.date) || order[a.kind] - order[b.kind] || String(a.title).localeCompare(String(b.title)));
}

// Which snapshot a period compares with. list: oldest first. range: 'last' | '2w' | 'all'.
export function pickBase(list, range) {
    if (!list || list.length < 2) return null;
    const latest = list[list.length - 1];
    if (range === 'last') return list[list.length - 2];
    if (range === 'all') return list[0];
    const cut = new Date(`${latest.date}T12:00:00Z`); cut.setUTCDate(cut.getUTCDate() - 14);
    const day = cut.toISOString().slice(0, 10);
    const before = list.filter((s) => s !== latest && s.date <= day);
    return before.length ? before[before.length - 1] : list[0];
}
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
// A download rate in whole percent, or null: no rate on a paid listing or on < 10 new views.
export function rateOf(dd, dv, paid = false) {
    if (paid || dd == null || dv == null || dv < MIN_VIEWS_FOR_RATE) return null;
    return Math.round((dd / dv) * 100);
}

// One row per listing for the period: the latest CSV against the base CSV snapshot.
export function listingTable(snaps, docs = new Map(), range = '2w') {
    const csv = csvSnaps(snaps);
    if (!csv.length) return { rows: [], latest: null, base: null };
    const latest = csv[csv.length - 1], base = pickBase(csv, range);
    const keys = new Set([...docs.keys(), ...csv.flatMap((s) => [...s.rows.keys()])]);
    const rows = [];
    for (const key of keys) {
        const doc = docs.get(key) || null;
        const cur = latest.rows.get(key) || null;
        const history = csv.map((s) => s.rows.get(key) || null);
        if (!cur && !history.some(Boolean)) continue;   // a document with no CSV row anywhere
        const lastRow = [...history].reverse().find(Boolean);
        const firstIdx = history.findIndex(Boolean);
        const paid = doc && typeof doc.paid === 'boolean' ? doc.paid : guessPaid(lastRow.price);
        const live = !!cur;
        const prev = base ? base.rows.get(key) || null : null;
        const dv = live && base ? (cur.views || 0) - (prev ? prev.views || 0 : 0) : null;
        const dd = live && base && !paid ? (cur.downloads || 0) - (prev ? prev.downloads || 0 : 0) : null;
        let removedOn = doc && doc.removedOn !== undefined ? doc.removedOn : null;
        if (live) removedOn = null;
        else if (!removedOn) { const li = history.map(Boolean).lastIndexOf(true); removedOn = csv[li + 1] ? csv[li + 1].date : null; }
        rows.push({
            key, title: cur ? cur.title : (doc && doc.title) || lastRow.title,
            hub: doc && HUBS.includes(doc.hub) ? doc.hub : guessHub(lastRow.title), paid, live,
            views: lastRow.views, downloads: paid ? null : lastRow.downloads,
            dv, dd, rate: rateOf(dd, dv, paid),
            firstSeen: csv[firstIdx].date, removedOn,
            isNew: !!(base && live && csv[firstIdx].date > base.date),
            trend: history.map((r) => (r ? r.views : null)),
            notes: doc && Array.isArray(doc.notes) ? doc.notes : [],
            aliases: doc && Array.isArray(doc.aliases) ? doc.aliases : [],
            history: csv.map((s, i) => ({ date: s.date, views: history[i] ? history[i].views : null, downloads: history[i] && !paid ? history[i].downloads : null })),
        });
    }
    return { rows, latest, base, dates: csv.map((s) => s.date) };
}

// Store-wide download rate: new downloads ÷ new views over the free listings that are live.
export function storeRate(rows) {
    const free = rows.filter((r) => r.live && !r.paid && r.dv != null && r.dd != null);
    const dv = free.reduce((a, r) => a + r.dv, 0), dd = free.reduce((a, r) => a + r.dd, 0);
    return { dv, dd, rate: rateOf(dd, dv) };
}

// "Worth a look": three short lists over the live listings.
export function worthALook(rows) {
    const live = rows.filter((r) => r.live && r.dv != null);
    const growing = live.filter((r) => r.dv > 0).sort((a, b) => b.dv - a.dv || a.title.localeCompare(b.title)).slice(0, 3);
    const leaking = live.filter((r) => !r.paid && r.dv >= MIN_VIEWS_FOR_RATE && r.rate != null && r.rate < LEAK_RATE).sort((a, b) => a.rate - b.rate);
    const quiet = live.filter((r) => r.dv <= 2).sort((a, b) => a.dv - b.dv || a.title.localeCompare(b.title));
    return { growing, leaking, quiet };
}

// Whole store, per week: each gap between two snapshots as views and downloads gained,
// scaled to 7 days (gain ÷ days × 7), from TPT's lifetime totals on the snapshots.
export function weeklyGains(snaps) {
    const s = sortSnaps(snaps).filter((x) => typeof x.pageviews === 'number' && typeof x.downloads === 'number');
    const out = [];
    for (let i = 1; i < s.length; i++) {
        const days = Math.max(1, daysBetween(s[i - 1].date, s[i].date));
        out.push({ from: s[i - 1].date, to: s[i].date, days, views: ((s[i].pageviews - s[i - 1].pageviews) / days) * 7, downloads: ((s[i].downloads - s[i - 1].downloads) / days) * 7 });
    }
    return out;
}
