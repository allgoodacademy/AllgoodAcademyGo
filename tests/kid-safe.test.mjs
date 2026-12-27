// The kid-safe line check (AA-227, scripts/lib/kid-safe.mjs). In npm test. The whole site's text is read by npm run check:kid-safe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linesOf, mathLines, scan, strings } from '../scripts/lib/kid-safe.mjs';

const at = (file, text, allow) => scan([[file, linesOf(file, text)]], allow);
test('"Get dressed, get undressed" stops the build, wherever it is written', () => {
    const line = 'Get dressed, get undressed';
    for (const [f, t] of [['a.html', `<main><p>${line}</p></main>`], ['a.html', `<button aria-label="${line}">x</button>`], ['a.html', `<script>const L=['${line}'];</script>`], ['a.html', `<script type="application/json">{"a":["${line}"]}</script>`], ['a.js', `say(\`Hi \${name}. ${line}\`); // fine`], ['a.js', `const a = b / c; f("it's ok", "${line}")`], ['a.json', JSON.stringify({ x: [{ y: line }] })]]) assert.equal(at(f, t).stops.length, 1, `${f}: ${t}`);
    assert.equal(at('a.html', '<p>Get <b>un</b>dressed</p>').stops[0].word, 'undressed', 'tags do not split a word');
});
test('code, comments and styles are not lines, and a word inside a word is fine', () => {
    assert.deepEqual(at('a.html', '<!-- naked --><style>.sexy{}</style><p class="crap">Hello there</p><script>/* damn */ let hell = /shit/g; // crap\nf("Hello class")</script>').stops, []);
    for (const ok of ['The class passes the grass', 'Essex and Sussex', 'Hello, shell', 'The road goes all the way around the pond', 'asses'.replace('asses', 'assesses'), 'Sesenta y seis', 'así']) assert.deepEqual(at('a.json', JSON.stringify([ok])).stops, [], ok);
    assert.deepEqual(strings("a('x\\'y', `p ${q('in')} r`) / 2 / f('z')"), ["x'y", 'in', 'p # r', 'z']);
});
test('a LOOK word is printed and never fails; an allowed line is exact, and one that is gone is said', () => {
    const r = at('a.json', '["The bigger one is hot"]'); assert.deepEqual([r.stops.length, r.looks.length], [0, 1]);
    const allow = [{ line: 'bro shut up', why: 'a chat' }]; assert.deepEqual(at('a.json', '["bro shut up"]', allow), { stops: [], looks: [], stale: [] });
    const c = at('a.json', '["bro, shut up"]', allow); assert.deepEqual([c.stops.length, c.stale.length], [1, 1]);
});
test('every Math with Jodi line is read, generated questions included, and none stops', () => {
    const lines = mathLines({ each: 12 }); assert.ok(lines.length > 5000, `${lines.length} lines`); assert.deepEqual(scan([['math', lines]]).stops, []);
});
