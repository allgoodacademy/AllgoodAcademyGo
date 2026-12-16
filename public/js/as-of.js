// "As of" labels (AA-112, RB1). The rollup runs twice a week, so a bare time ("4:00 AM") reads
// as today when the figures can be three days old. Used by Insider's Refresh strip and Mission
// Control's class report line. In the viewer's own time zone. Pure; tests/as-of.test.mjs.

const LOCALE = 'en-US';

// "Mon Dec 15, 4:00 AM": always with the date.
export function stampLabel(ms) {
    if (!ms) return '—';
    const d = new Date(ms);
    const wd = d.toLocaleDateString(LOCALE, { weekday: 'short' });
    const md = d.toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' });
    const t = d.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
    return `${wd} ${md}, ${t}`;
}

// "4:00 AM" when ms is today (the viewer's calendar day), else stampLabel's "Mon Dec 15, 4:00 AM".
export function asOfLabel(ms, now = Date.now()) {
    if (!ms) return '—';
    const d = new Date(ms), n = new Date(now);
    const today = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
    return today ? d.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' }) : stampLabel(ms);
}
