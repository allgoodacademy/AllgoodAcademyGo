// CK1 (AA-190): the one Google Analytics loader (public/js/visit-counts.js), the rule that keeps it
// the only one (scripts/lib/analytics-surfaces.js), and what the Privacy Policy says about it.
// The pages themselves are opened in a browser by tests/cookies-walk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const { gaProblems, GA_PUBLIC_TAG, GA_PUBLIC_PAGES } = require('../scripts/lib/analytics-surfaces.js');
const LOADER = read('public/js/visit-counts.js');

// A small browser: enough for the loader. `cookies` is a jar keyed by name|domain.
function browser({ store = {}, gpc, tag = 'public', storage = true, host = 'www.allgoodacademy.com', jar = {} } = {}) {
    const added = [], listeners = {};
    const w = {
        navigator: gpc === undefined ? {} : { globalPrivacyControl: gpc },
        location: { hostname: host },
        localStorage: {
            getItem: (k) => { if (!storage) throw new Error('blocked'); return k in store ? store[k] : null; },
            setItem: (k, v) => { if (!storage) throw new Error('blocked'); store[k] = String(v); },
            removeItem: (k) => { if (!storage) throw new Error('blocked'); delete store[k]; },
        },
        document: {
            currentScript: { getAttribute: (n) => (n === 'data-ga' ? tag : null) },
            createElement: () => ({}),
            head: { appendChild: (s) => added.push(s) },
            get cookie() { return Object.keys(jar).map((k) => `${k.split('|')[0]}=1`).join('; '); },
            set cookie(v) {
                const domain = (/domain=([^;]+)/.exec(v) || [, ''])[1];
                if (/Max-Age=0/.test(v)) delete jar[`${v.split('=')[0]}|${domain}`];
            },
        },
        addEventListener: (n, fn) => { listeners[n] = fn; },
        Date,
    };
    w.window = w;
    vm.runInNewContext(LOADER, w);
    return { w, added, store, jar, listeners, configs: () => (w.dataLayer || []).map((a) => [...a]).filter((a) => a[0] === 'config') };
}

test('normal: loads the public property once, with the advertising features off', () => {
    const b = browser();
    assert.deepEqual(b.added.map((s) => s.src), ['https://www.googletagmanager.com/gtag/js?id=G-P6DZJ685W6']);
    assert.deepEqual(JSON.parse(JSON.stringify(b.configs())), [['config', 'G-P6DZJ685W6', { allow_google_signals: false, allow_ad_personalization_signals: false }]]);
});

test('turned off, Global Privacy Control, or storage we cannot read: nothing loads and gtag does not exist', () => {
    for (const [why, o] of [['turned off', { store: { ag_no_counts: '1' } }], ['GPC', { gpc: true }], ['blocked storage', { storage: false }]]) {
        const b = browser(o);
        assert.equal(b.added.length, 0, why);
        assert.equal(b.w.gtag, undefined, why);
    }
    assert.equal(browser({ gpc: false }).added.length, 1, 'globalPrivacyControl: false is not a request to opt out');
});

test('no data-ga: the file alone loads nothing (the dashboard, Mission Control, the privacy page)', () => {
    const b = browser({ tag: null });
    assert.equal(b.added.length, 0);
    assert.ok(b.w.AG_ANALYTICS.load('G-EN4M7T3BLQ'), 'a page that passed its own teacher gate loads it');
    assert.equal(b.w.AG_ANALYTICS.config('G-P6DZJ685W6', { send_page_view: false, allow_google_signals: true }), true);
    assert.deepEqual(JSON.parse(JSON.stringify(b.configs()[1][2])), { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false }, 'a page cannot turn an advertising feature back on');
});

test('turning it off saves the choice, clears only the Google Analytics cookies, and can be undone', () => {
    const b = browser({ jar: { '_ga|.allgoodacademy.com': 1, '_ga_P6DZJ685W6|.allgoodacademy.com': 1, '_gid|': 1, 'keep|': 1, '_garden|': 1 } });
    assert.equal(b.w.AG_ANALYTICS.setOff(true), true);
    assert.deepEqual(Object.keys(b.jar), ['keep|', '_garden|']);
    assert.equal(b.store.ag_no_counts, '1');
    assert.equal(b.w['ga-disable-G-P6DZJ685W6'], true, 'a library already running stops');
    assert.equal(b.w.AG_ANALYTICS.load('G-P6DZJ685W6'), null);
    b.w.AG_ANALYTICS.setOff(false);
    assert.equal(b.store.ag_no_counts, undefined);
    assert.equal(b.w['ga-disable-G-P6DZJ685W6'], false);
    assert.ok(b.w.AG_ANALYTICS.load('G-P6DZJ685W6'));
    assert.equal(browser({ storage: false }).w.AG_ANALYTICS.setOff(true), false, 'says so when it could not save');
});

test('turned off in another tab: this one stops and clears its cookies', () => {
    const b = browser({ jar: { '_ga|.allgoodacademy.com': 1 } });
    b.store.ag_no_counts = '1';
    b.listeners.storage({ key: 'ag_no_counts' });
    assert.equal(b.w['ga-disable-G-P6DZJ685W6'], true);
    assert.deepEqual(Object.keys(b.jar), []);
});

test('the check fails a page that loads Google Analytics any other way', () => {
    const PUB = 'public/about/index.html', LESSON = 'public/simulations/snowball/index.html';
    const bad = (f, s) => gaProblems(f, s).length > 0;
    const OLD = '<script async src="https://www.googletagmanager.com/gtag/js?id=G-P6DZJ685W6"></script>';
    assert.deepEqual(gaProblems(PUB, GA_PUBLIC_TAG), []);
    assert.deepEqual(gaProblems(LESSON, '<p>a lesson</p>'), []);
    assert.ok(bad(PUB, GA_PUBLIC_TAG + OLD), 'the old snippet beside the loader');
    assert.ok(bad(PUB, '<p></p>'), 'a public page that lost its tag');
    assert.ok(bad(LESSON, OLD));
    assert.ok(bad(LESSON, `<script>s.src='https://www.googletagmanager.com/gtag/js?id=X'</script>`), 'built in code');
    assert.ok(bad(LESSON, `<script>gtag('config', 'G-X')</script>`));
    assert.ok(bad('public/js/x.js', `import { getAnalytics } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-analytics.js';`));
    for (const src of ['/js/visit-counts.js', '../../js/visit-counts.js', 'https://allgoodacademy.com/js/visit-counts.js']) assert.ok(bad(LESSON, `<script src="${src}"></script>`), src);
    assert.ok(bad('public/privacy.html', GA_PUBLIC_TAG), 'the privacy page has the button, not analytics');
    assert.ok(bad(LESSON, `<script>window.AG_ANALYTICS.load('G-X')</script>`));
    assert.ok(bad('public/js/visit-counts.js', LOADER.replace('allow_google_signals: false', 'allow_google_signals: true')), 'the loader itself lost a promise');
    assert.deepEqual(gaProblems(LESSON, `<!-- ${OLD} -->\n<script>\n// googletagmanager.com is named in a comment\n</script>`), [], 'comments are fine');
});

test('every public page the policy names carries the tag', () => {
    const pages = [];
    const walk = (d) => fs.readdirSync(new URL(`../${d}/`, import.meta.url), { withFileTypes: true }).forEach((e) => {
        if (e.isDirectory()) { if (!['demo', 'assets'].includes(e.name)) walk(`${d}/${e.name}`); } else if (GA_PUBLIC_PAGES(`${d}/${e.name}`)) pages.push(`${d}/${e.name}`);
    });
    walk('public');
    assert.ok(pages.length >= 6, `found ${pages.length}`);
    for (const f of pages) assert.equal(read(f).split(GA_PUBLIC_TAG).length, 2, f);
});

test('the Privacy Policy says it, the footer links the policy, and the pages that repeat it agree', () => {
    const p = read('public/privacy.html');
    const text = p.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
    assert.ok(!text.includes('never loads unconditionally'), 'the sentence that was not true is gone');
    for (const s of ["We use Google Analytics to count visits on our public pages and for signed-in teachers.", "Its cookies can last up to 2 years, and its advertising features are off.", "It never runs on a lesson, game, simulation or story, or on a student's dashboard.", "If your browser sends Global Privacy Control, it's already off.", "We never sell personal data"]) assert.ok(text.includes(s), s);
    assert.match(p, /id="cookies"/);
    for (const f of ['public/about/index.html', 'public/for-schools/index.html', 'public/how-i-build/index.html', 'public/privacy.html']) assert.match(read(f), /<footer class="ab-foot">[\s\S]*?<a href="\/privacy\.html">Privacy<\/a>\s*<a href="\/terms\.html">Terms<\/a>/, f);
    const schools = read('public/for-schools/index.html');
    assert.ok(schools.includes('Visit counts on our public pages, the teacher sign-in page and for signed-in teachers. Never on the pages students learn on.'));
});
