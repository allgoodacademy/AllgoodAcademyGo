// Start It, Plan It, Finish It: Jodi's voice (AA-165, SL1), The Dig's pattern (docs/the-dig-audio.md).
// scripts/start-it-jodi-lines.json is the source of the 32 lines. Every line's text must be on the
// page word for word, every id must have a hashed clip in the manifest, and while the page is a
// preview it stays noindex and sends nothing to any server.
// Run: node --test tests/start-it-audio.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const PAGE = fs.readFileSync(new URL('../public/jsh/skills-labs/start-it-plan-it-finish-it/index.html', import.meta.url), 'utf8');
const LINES = JSON.parse(fs.readFileSync(new URL('../scripts/start-it-jodi-lines.json', import.meta.url), 'utf8'));
const RECORD = JSON.parse(fs.readFileSync(new URL('../scripts/start-it-jodi-rendered.json', import.meta.url), 'utf8'));
const AUDIO_DIR = new URL('../public/assets/audio/start-it/', import.meta.url);
const IDS = LINES.lines.map((l) => l.id).sort();

// The page looks a clip up by the words it is showing: VLINES maps text → line id.
const TABLE = PAGE.match(/^const VLINES=(\{.*\});$/m);
assert.ok(TABLE, 'the page defines VLINES on one line');
const VLINES = JSON.parse(TABLE[1]);
const REST = PAGE.replace(TABLE[0], ''); // the page's own copy of each line, not the lookup table

test('voice: the lines file is Jodi\'s voice, 32 lines, each with groups', () => {
  assert.equal(LINES.voice_id, 'aB4U67FJfwoHDsRCcI1A');
  assert.equal(LINES.model, 'eleven_v4');
  assert.equal(LINES.lines.length, 32);
  assert.equal(new Set(IDS).size, 32, 'ids are unique');
  for (const l of LINES.lines) assert.ok(typeof l.groups === 'string' && l.groups.length, `${l.id}: groups`);
});

test('voice: every line\'s text is on the page word for word', () => {
  assert.deepEqual(VLINES, Object.fromEntries(LINES.lines.map((l) => [l.text, l.id])), 'VLINES is exactly the lines file');
  for (const l of LINES.lines) assert.ok(REST.includes(`'${l.text}'`), `${l.id} is a line the page shows`);
});

test('voice: every line has a clip, hashed names match their bytes, no stray mp3s', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', AUDIO_DIR), 'utf8'));
  assert.deepEqual(Object.keys(manifest).sort(), IDS, 'one clip per line id');
  const files = new Set(fs.readdirSync(AUDIO_DIR).filter((f) => f.endsWith('.mp3')));
  for (const [id, p] of Object.entries(manifest)) {
    const m = p.match(/^\/assets\/audio\/start-it\/([a-z0-9-]+)-([0-9a-f]{8})\.mp3$/);
    assert.ok(m, `${id}: ${p} is a self-hosted, hashed mp3 path`);
    assert.equal(m[1], id.replace(/\./g, '-').replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), `${id}: the file is named for its id`);
    const bytes = fs.readFileSync(new URL(`${m[1]}-${m[2]}.mp3`, AUDIO_DIR));
    assert.ok(bytes.length > 10000, `${id}: a real clip`);
    assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 8), m[2], `${id}: hash in the name matches the file`);
    files.delete(`${m[1]}-${m[2]}.mp3`);
  }
  assert.deepEqual([...files], [], 'no mp3 in the folder that the manifest does not use');
});

test('voice: every clip was rendered from the line as it reads now', () => {
  for (const l of LINES.lines) {
    const r = RECORD[l.id];
    assert.ok(r, `${l.id} was rendered`);
    const key = createHash('sha256').update(`${LINES.voice_id}|${r.model}|${l.tag || ''}|${l.text}`).digest('hex').slice(0, 12);
    assert.equal(r.key, key, `${l.id}: its clip is out of date; run npm run audio:start-it`);
    assert.equal(r.model, LINES.model, `${l.id}: rendered with ${LINES.model}`);
  }
});

test('voice: one shared aa_jodi_voice key, one audio player, no ElevenLabs at runtime', () => {
  assert.match(PAGE, /localStorage\.setItem\('aa_jodi_voice',on\?'listen':'read'\)/);
  assert.match(PAGE, /localStorage\.getItem\('aa_jodi_voice'\)/);
  assert.deepEqual([...new Set(PAGE.match(/\w*jodi_voice\w*/g))], ['aa_jodi_voice']);
  assert.doesNotMatch(PAGE, /api\.elevenlabs|xi-api-key/i);
  assert.equal((PAGE.match(/new Audio\(|<audio[\s>]/g) || []).length, 1, 'one audio element plays everything');
});

test('live (AA-166): indexable, no test hooks, no third party, nothing typed', () => {
  assert.doesNotMatch(PAGE, /name="robots"|VTEST/);
  // Its one fetch reads the clip list. Progress and events go through the shared scripts.
  assert.deepEqual(PAGE.match(/\bfetch\([^)]*\)/g), ["fetch('/assets/audio/start-it/manifest.json')"]);
  assert.doesNotMatch(PAGE, /sendBeacon|XMLHttpRequest|WebSocket|EventSource|<iframe\b|<form\b|<textarea\b|<input\b|contenteditable/i);
  assert.doesNotMatch(PAGE, /gtag\(|googletagmanager|google-analytics/i);
  const src = [...PAGE.matchAll(/<(?:script|img|link)\b[^>]*?(?:src|href)="(https?:[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(src.filter((u) => !u.startsWith('https://www.allgoodacademy.com') && !u.startsWith('https://allgoodacademy.com')), []);
});
