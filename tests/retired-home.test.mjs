// AA-260 (OA1): the old homepage is retired. There is one front page, /, and one About page, /about/.
// Its address, with or without the last slash, anything under it, and any tracking text on the end,
// lands on /. Nothing on the site links to it. The redirects run through superstatic, Firebase
// Hosting's own static server, on the real firebase.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
let superstatic;
try { superstatic = require('superstatic').default; } catch { superstatic = null; }

test('the page is gone, and firebase.json sends its address to / for good', () => {
    assert.ok(!existsSync(new URL('../public/home', import.meta.url)));
    const { redirects } = JSON.parse(read('firebase.json')).hosting;
    for (const source of ['/home', '/home/**']) assert.deepEqual(redirects.find((r) => r.source === source), { source, destination: '/', type: 301 });
});

test('every form of the old address lands on the dashboard, tracking text kept', { skip: superstatic ? false : 'superstatic is not installed (npm ci)' }, async () => {
    const hosting = JSON.parse(read('firebase.json')).hosting;
    const app = superstatic({ fallthrough: false, config: { ...hosting, public: 'public' }, cwd: ROOT });
    const srv = createServer((req, res) => app(req, res, () => { res.statusCode = 404; res.end(); }));
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${srv.address().port}`;
    try {
        for (const [from, to] of [['/home', '/'], ['/home/', '/'], ['/home/index.html', '/'], ['/home/old/page', '/'],
            ['/home/?utm_source=x', '/?utm_source=x'], ['/home?src=x&utm_campaign=y', '/?src=x&utm_campaign=y']]) {
            const first = await fetch(base + from, { redirect: 'manual' });
            assert.equal(first.status, 301, from);
            assert.equal(first.headers.get('location'), to, from);
            const landed = await fetch(base + from);
            assert.equal(landed.status, 200, from);
            assert.match(await landed.text(), /\/dashboard\/showcase\.js/, `${from} shows the dashboard`);
        }
    } finally { srv.closeAllConnections(); await new Promise((r) => srv.close(r)); }
});

test('nothing links to the old address', () => {
    // Tracked and new files alike; docs/mockups and docs/canvas are dated pictures of old screens.
    const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'public', 'nav', 'content', 'functions', 'scripts'], { cwd: ROOT, encoding: 'utf8' })
        .split('\n').filter((f) => /\.(html|m?js|json|css|xml|txt|md)$/.test(f) && existsSync(new URL(`../${f}`, import.meta.url)));
    assert.ok(files.length > 200, `looked at ${files.length} files`);
    const LINK = /["'`(]\s*(?:https?:\/\/(?:www\.)?allgoodacademy\.com)?\/home(?:\/[^"'`)\s]*)?(?:[?#][^"'`)\s]*)?["'`)]|allgoodacademy\.com\/home\b/;
    assert.ok(LINK.test('<a href="/home/">') && LINK.test("['x', '/home']") && LINK.test('"/home/?a=b"') && !LINK.test('href="#home"'), 'the search catches a link');
    assert.deepEqual(files.filter((f) => LINK.test(read(f))), []);
});

test('About is one click from every footer', () => {
    const { COLUMNS } = require('../nav/footer.js');
    assert.deepEqual(COLUMNS.flatMap((c) => c.links).filter(([label]) => /^About/.test(label)).map((l) => l.slice(0, 2)), [['About us', '/about/']]);
    assert.match(read('public/dashboard/showcase.js'), /<footer class="sc-foot"><a href="\/about\/">About Allgood Academy<\/a>/);
});
