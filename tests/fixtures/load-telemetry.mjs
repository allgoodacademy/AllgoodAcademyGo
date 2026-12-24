// Loads public/js/telemetry.js for a test, the way every telemetry test does: the Firestore
// import is swapped for globalThis.__fs (the test's recorder), and the relative import of
// event-meta.js becomes an absolute file URL (a module imported from a data: URL cannot
// resolve a relative path). Set globalThis.document/window/__fs first, then:
//   await loadTelemetry();  const T = window.Telemetry;
import { readFileSync } from 'node:fs';

// Telemetry records nothing in a browser whose storage it can't read (/js/activity-off.js), so a
// test that brings no localStorage of its own gets an empty one.
if (!globalThis.localStorage) {
    const kept = new Map();
    globalThis.localStorage = { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: (k) => { kept.delete(k); } };
}

export function telemetrySource() {
    const src = readFileSync(new URL('../../public/js/telemetry.js', import.meta.url), 'utf8')
        .replace(/import\s*\{[^}]*\}\s*from\s*'https:\/\/www\.gstatic\.com[^']*';/, 'const { doc, setDoc, addDoc, collection, serverTimestamp } = globalThis.__fs;')
        .replace("from './event-meta.js'", `from '${new URL('../../public/js/event-meta.js', import.meta.url).href}'`)
        .replace("from './activity-off.js'", `from '${new URL('../../public/js/activity-off.js', import.meta.url).href}'`);
    if (!src.includes('globalThis.__fs')) throw new Error('the Firestore import was not swapped for the recorder');
    if (src.includes("'./event-meta.js'")) throw new Error('the event-meta.js import was not rewritten');
    if (src.includes("'./activity-off.js'")) throw new Error('the activity-off.js import was not rewritten');
    return src;
}

// `fresh`: a tag that makes this a new module instance (a data: URL is cached by its text),
// for a test that needs telemetry's state from scratch more than once in one file.
export async function loadTelemetry(fresh = '') {
    const src = telemetrySource() + (fresh ? `\n// instance: ${fresh}\n` : '');
    await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
}
