// A tour on the dashboard must not count a page view of / (WL1, AA-89). Only a real page
// load counts.
// Run: node --test tests/telemetry-pageview.test.mjs
//
// telemetry.js counts one page view when a page calls Telemetry.init(). Help's panel also
// starts telemetry, on whatever page it opens on, so on the dashboard a tour (from the welcome
// card, the account-menu switch, or Help itself) used to add a view of /. The panel now
// passes `pageView: false`; only the /help/ page (a real page load) counts.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { telemetrySource } from './fixtures/load-telemetry.mjs';

// telemetry's clock (setInterval) would keep the test process alive: fake it.
mock.timers.enable({ apis: ['setInterval'] });

// The same small fake page as the other telemetry tests, with pageview.js swapped for a
// recorder so every recordPageView() call is seen.
globalThis.document = { visibilityState: 'visible', referrer: '', title: 'Test', addEventListener: () => {}, querySelectorAll: () => [] };
globalThis.sessionStorage = { getItem: () => null, setItem: () => {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (X11; CrOS x86_64) Chrome/130' }, configurable: true });
globalThis.__fs = { doc: () => '', collection: () => '', serverTimestamp: () => ({}), setDoc: async () => {}, addDoc: async () => {} };
globalThis.__pv = [];
const PV_STUB = 'data:text/javascript;base64,' + Buffer.from(
    'export function recordPageView(p = globalThis.window.location.pathname) { globalThis.__pv.push(p); }').toString('base64');

function setPage(pathname) {
    globalThis.window = {
        location: { search: '', host: 'allgoodacademy.com', pathname },
        addEventListener: () => {},
        AuthCore: { db: {}, appId: 'allgood-academy', auth: {}, onAuthStateChanged: () => {}, getAccount: async () => null, markEngaged: () => {} },
    };
}

let n = 0;
async function freshTelemetry() {
    const src = telemetrySource().replace("import('/js/pageview.js')", `import('${PV_STUB}')`);
    assert.ok(src.includes(PV_STUB), 'the pageview.js import was not swapped for the recorder');
    await import('data:text/javascript;base64,' + Buffer.from(`${src}\n// instance ${n++}\n`).toString('base64'));
    return globalThis.window.Telemetry;
}
const settle = () => new Promise((r) => setTimeout(r, 20));

test('a module page still counts its own page view once', async () => {
    globalThis.__pv = []; setPage('/jsh/digital-decisions-lab/privacy-security/');
    const T = await freshTelemetry();
    T.init({ module: 'privacy-security', gameName: 'Privacy & Security' });
    T.init({ module: 'privacy-security' });   // a second init is ignored
    await settle();
    assert.deepEqual(globalThis.__pv, ['/jsh/digital-decisions-lab/privacy-security/']);
});

test('Help started on the dashboard (pageView: false) counts no view of /', async () => {
    globalThis.__pv = []; setPage('/');
    const T = await freshTelemetry();
    T.init({ module: 'help', gameName: 'Help Center', stream: 'help', pageView: false });
    T.track('help_tour', { tour: 'teacher-welcome', event: 'start', step: 1 });
    await settle();
    assert.deepEqual(globalThis.__pv, []);
});

test('help.js passes pageView: true only on the /help/ page itself', () => {
    const help = readFileSync(new URL('../public/help/help.js', import.meta.url), 'utf8');
    const calls = help.match(/Telemetry\.init\(\{[^}]*\}\)/g) || [];
    assert.equal(calls.length, 1, 'help.js should start telemetry in one place');
    assert.match(calls[0], /pageView:\s*MODE === 'page'/);
    assert.match(help, /const MODE = PAGE \? 'page' : 'panel';/);
});

test('nothing on the dashboard counts a page view of its own path', () => {
    // The dashboard counts only its /welcome/... virtual paths, never recordPageView() with no
    // path (which would be /).
    const dir = new URL('../public/dashboard/', import.meta.url);
    const files = readdirSync(dir).filter((f) => /\.(js|html)$/.test(f));
    for (const f of files) {
        const src = readFileSync(new URL(f, dir), 'utf8');
        assert.doesNotMatch(src, /recordPageView\(\s*\)/, `${f} calls recordPageView() with no path`);
        assert.doesNotMatch(src, /Telemetry\.init\(/, `${f} starts telemetry, which would count a view of /`);
    }
});
