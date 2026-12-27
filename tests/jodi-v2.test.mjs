// JODI V2 (AA-276): nothing live points at an old Jodi file or a missing one, and every drawn-in copy of her
// is the shared art. The v1 files stay in public/assets/jodi/ (cached pages, and so the swap can be undone);
// only this test says no page may use them. Run: node --test tests/jodi-v2.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PUB = path.join(ROOT, 'public');
const ART = 'assets/jodi', FAIR = 'assets/simulations/figure-it-out-fair';
const read = (p) => fs.readFileSync(path.join(PUB, p), 'utf8');
const FACES = ['avatar', 'neutral', 'happy', 'concerned', 'thinking', 'surprised', 'proud', 'encouraging', 'listening', 'talk-ah', 'talk-ee', 'talk-oo'];
const V1 = new Set([...FACES.map((f) => `${ART}/jodi-${f}.svg`), `${FAIR}/jodi-proud-round.svg`, `${FAIR}/jodi-thinking-round.svg`]);

function* walk(dir) {
  for (const e of fs.readdirSync(path.join(PUB, dir), { withFileTypes: true })) {
    const p = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) { if (p !== 'assets/audio') yield* walk(p); } else if (/\.(html?|m?js|css|json|svg|xml|webmanifest|txt)$/i.test(e.name)) yield p;
  }
}
const FILES = [...walk('')].filter((p) => !V1.has(p)).map((p) => [p, read(p)]);
// The drawing inside an <svg> or <symbol>: its shapes, without ids, the shadow or how the tags are closed.
const shapes = (s) => s.replace(/<defs>.*?<\/defs>/gs, '').match(/<(?:path|circle|ellipse|rect|g transform)\b[^>]*?(?=\/?>)/g).join('\n');
const art = (face) => shapes(read(`${ART}/jodi-${face}-v2.svg`));

// Every /assets/jodi/ path, whole or built in code (`jodi-${mood}-v2.svg`, 'jodi-'+f+'-v2.svg'), up to its .svg.
const refs = (s) => [...s.matchAll(/assets\/jodi\/(?=jodi-|\$\{)((?:\$\{[^}]*\}|'\s*\+[^;,<>`]*?\+\s*'|[\w-])*)\.svg/g)].map((m) => m[1]);

test('every v2 face is there, the two new ones included', () => {
  for (const f of [...FACES, 'laugh', 'hotshot']) assert.ok(fs.existsSync(path.join(PUB, ART, `jodi-${f}-v2.svg`)), f);
});

test('nothing live names an old Jodi file or a missing one', () => {
  let seen = 0;
  for (const [p, s] of FILES) {
    // A path is only ever written up to .svg, so one the pattern can't read is a new way to build it: teach refs() about it.
    assert.equal(refs(s).length, (s.match(/assets\/jodi\/(?=jodi-|\$\{|['"`])/g) || []).length, `${p}: builds a Jodi path this test can't read`);
    for (const r of refs(s)) {
      seen++;
      assert.match(r, /-v2$/, `${p}: ${r}.svg is the old Jodi; use ${r}-v2.svg`);
      if (/^[\w-]+$/.test(r)) assert.ok(fs.existsSync(path.join(PUB, ART, `${r}.svg`)), `${p}: ${ART}/${r}.svg does not exist`);
    }
    for (const m of s.matchAll(/jodi-[a-z]+-round[\w-]*\.svg/g)) {
      assert.match(m[0], /-v2\.svg$/, `${p}: ${m[0]} is the old Jodi`);
      assert.ok(fs.existsSync(path.join(PUB, FAIR, m[0])), `${p}: ${FAIR}/${m[0]} does not exist`);
    }
    for (const m of s.matchAll(/\bjodi-(\w+(?:-\w+)?)\.svg/g)) assert.ok(!FACES.includes(m[1]), `${p}: names ${m[0]}, the old Jodi`);
  }
  assert.ok(seen > 100, `only ${seen} Jodi paths found: is the search still reading public/?`);
});

test('every face a page asks for by name has a v2 file', () => {
  for (const [p, s] of FILES) for (const m of s.matchAll(/\bJODI\(\s*['"]([\w-]+)['"]\s*\)/g)) assert.ok(FACES.includes(m[1]), `${p}: JODI('${m[1]}') has no file`);
});

test('her old hair and bun are drawn nowhere live', () => {
  for (const [p, s] of FILES) {
    if (p === 'espanol/el-amanecer/scenes.js') continue; // shares a hair color; not Jodi
    assert.doesNotMatch(s, /B69660/i, `${p}: the old Jodi's hair`);
    assert.doesNotMatch(s, /cy=\\?"58\\?" r=\\?"33\\?"/, `${p}: the old Jodi's bun`);
  }
});

test('each drawn-in copy is the shared art, shape for shape', () => {
  for (const lab of ['make-the-call', 'start-it-plan-it-finish-it']) {
    const s = JSON.parse(read(`jsh/skills-labs/${lab}/index.html`).match(/^const JODI=("(?:[^"\\]|\\.)*")/m)[1]);
    assert.equal(shapes(s), art('encouraging'), lab);
  }
  const cast = read('your-move/cast.js');
  for (const f of ['listening', 'happy', 'encouraging']) assert.equal(shapes(cast.match(new RegExp(`<symbol id="c-jodi-${f}"[^>]*>(.*?)</symbol>`, 's'))[1]), art(f), `Your Move, ${f}`);
  for (const f of ['proud', 'thinking']) assert.equal(shapes(read(`${FAIR}/jodi-${f}-round-v2.svg`).split('<g clip-path="url(#r)">')[1]), art(f), `the Fair, ${f}`);
  const dash = JSON.parse(read('dashboard/showcase-art.js').match(/export const JODI = (".*");/)[1]);
  assert.equal(shapes(decodeURIComponent(dash.replace('data:image/svg+xml,', ''))), art('avatar'), 'the dashboard');
});
