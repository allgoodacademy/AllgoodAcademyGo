// Make the Call: Jodi's voice (AA-168). docs/make-the-call-audio.md.
// The 29 clips were recorded in the ElevenLabs app and cut by hand, so there is no render script:
// this test is what keeps the lines file, the page, the manifest and the MP3s in step.
// Run: node --test tests/make-the-call-audio.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const PAGE = fs.readFileSync(new URL('../public/jsh/skills-labs/make-the-call/index.html', import.meta.url), 'utf8');
const LINES = JSON.parse(fs.readFileSync(new URL('../scripts/make-the-call-jodi-lines.json', import.meta.url), 'utf8')).lines;
const DIR = new URL('../public/assets/audio/make-the-call/', import.meta.url);
const MANIFEST = JSON.parse(fs.readFileSync(new URL('manifest.json', DIR), 'utf8'));
const IDS = LINES.map((l) => l.id);
// Built on the page from the story's own clock numbers; tests/make-the-call-walk.test.mjs reads it on screen.
const BUILT_ON_PAGE = ['It’s 7:15. You’re halfway there, and the horses are behind you. Three messages come in.'];

test('29 lines, each id once, and the page plays exactly these in this order', () => {
  assert.equal(LINES.length, 29);
  assert.equal(new Set(IDS).size, 29);
  const m = PAGE.match(/const VIDS=(\[[^\]]+\])/);
  assert.ok(m, 'the page defines VIDS');
  assert.deepEqual(JSON.parse(m[1]), IDS);
});

test('every line has a clip, and the file name carries the clip’s own hash', () => {
  assert.deepEqual(Object.keys(MANIFEST).sort(), [...IDS].sort());
  for (const id of IDS) {
    const m = MANIFEST[id].match(/^\/assets\/audio\/make-the-call\/([a-z0-9-]+)-([0-9a-f]{8})\.mp3$/);
    assert.ok(m, `${id}: ${MANIFEST[id]}`);
    assert.equal(m[1], id.replace(/\./g, '-'));
    const bytes = fs.readFileSync(new URL(MANIFEST[id].split('/').pop(), DIR));
    assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 8), m[2], `${id}: the clip changed, its name did not`);
  }
});

test('no stray files in the audio folder', () => {
  assert.deepEqual(fs.readdirSync(DIR).sort(), ['manifest.json', ...Object.values(MANIFEST).map((p) => p.split('/').pop())].sort());
});

test('every line is on the page word for word', () => {
  for (const l of LINES) for (const t of l.onPage) {
    if (BUILT_ON_PAGE.includes(t)) continue;
    assert.ok(PAGE.includes(t), `${l.id}: "${t}" is not on the page`);
  }
  assert.ok(LINES.some((l) => l.onPage.includes(BUILT_ON_PAGE[0])), 'the 7:15 line is still in the lines file');
});
