// DUE DATES (AA-58). An assignment may carry an optional due date, stored as a plain
// calendar day 'YYYY-MM-DD' (no time, no time zone): on the class doc's `assignedDue` map for
// whole-class work, on a student's classroom_assignments doc's `due` map for work given to
// some students. One module so the student's card, the teacher's views and the Assign sheet
// all say it the same way. No Firestore here: plain functions.

const DAY = 864e5;
export const isDueDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

// Local midnight of a 'YYYY-MM-DD' (never `new Date('2026-12-19')`, which is UTC midnight
// and reads as the day before west of Greenwich).
export function dayOf(ymd) {
    if (!isDueDay(ymd)) return null;
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d);
}
export function ymdOf(date) {
    const p = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

// "Fri" within the coming week, "Dec 19" further out, "today" / "tomorrow" when it is.
export function dueDay(ymd, now = new Date()) {
    const d = dayOf(ymd);
    if (!d) return '';
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.round((d - today) / DAY);
    if (days === 0) return 'today';
    if (days === 1) return 'tomorrow';
    if (days > 1 && days < 7) return d.toLocaleDateString('en-US', { weekday: 'short' });
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
export const dueLabel = (ymd, now) => (isDueDay(ymd) ? `Due ${dueDay(ymd, now)}` : '');

// The Assign sheet's quick choices: the next three school days (Mon-Fri), from tomorrow.
export function dueChoices(now = new Date(), n = 3) {
    const out = [];
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    while (out.length < n) {
        d.setDate(d.getDate() + 1);
        if (d.getDay() !== 0 && d.getDay() !== 6) out.push(ymdOf(d));
    }
    return out;
}
