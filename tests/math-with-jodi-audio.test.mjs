// Math with Jodi, Level 1: Jodi's voice (AA-271, MJ2), The Dig's pattern (docs/math-with-jodi-audio.md). Part of `npm test`.
// scripts/math-with-jodi-jodi-lines.json is the source of the clips. Each line equals the words on its own screen, every line has a
// clip made from the words as they read now, and there is no line for a screen that shows no voice controls.
// The buttons in a real browser: tests/math-with-jodi-voice-walk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const { MODS } = createRequire(import.meta.url)('../scripts/lib/math-with-jodi.js');
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const LINES = JSON.parse(read('scripts/math-with-jodi-jodi-lines.json')), RECORD = JSON.parse(read('scripts/math-with-jodi-jodi-rendered.json'));
const DIR = new URL('../public/assets/audio/math-with-jodi/', import.meta.url), IDS = LINES.lines.map((l) => l.id);
const sha = (x) => createHash('sha256').update(x).digest('hex');
const TAGS = { '[warmly]': ['factors.1', 'facts.1', 'place.1'], '[cheerfully]': ['divide.1', 'multiply.1'], '[playfully]': ['addsub.1', 'longer.1', 'which.1'], '[curious]': ['place.5'] };

test('voice: Jodi v1.0, the 20 lines William approved, with his delivery tags', () => {
    assert.deepEqual([LINES.voice_id, LINES.model_id, IDS.length, new Set(IDS).size], ['aB4U67FJfwoHDsRCcI1A', 'eleven_v4', 20, 20]);
    const got = {}; for (const l of LINES.lines) if (l.tag) (got[l.tag] = got[l.tag] || []).push(l.id); for (const k in got) got[k].sort();
    assert.deepEqual(got, TAGS); assert.ok(LINES.lines.every((l) => !/[[\]]/.test(l.text)), 'no tag in the words');
});
test('voice: each line equals the words on its screen, and Level 1\'s ask screens are all of them', () => {
    const page = MODS.filter((m) => m.lv === 1).flatMap((m) => m.beats.flatMap((b, i) => (b.k === 'ask' ? [[`${m.id}.${i + 1}`, b.say]] : [])));
    assert.deepEqual(LINES.lines.map((l) => [l.id, l.text]).sort(), page.sort());
});
test('voice: every line has a hashed clip made from the words as they read now, and no strays', () => {
    const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', DIR), 'utf8')), files = new Set(fs.readdirSync(DIR).filter((f) => f.endsWith('.mp3')));
    assert.deepEqual(Object.keys(manifest).sort(), [...IDS].sort());
    for (const l of LINES.lines) {
        const file = manifest[l.id].replace('/assets/audio/math-with-jodi/', ''), bytes = fs.readFileSync(new URL(file, DIR));
        assert.equal(file, `${l.id.replace(/\./g, '-')}-${sha(bytes).slice(0, 8)}.mp3`); assert.ok(bytes.length > 5000, `${l.id}: a real clip`); files.delete(file);
        assert.deepEqual([RECORD[l.id].key, RECORD[l.id].model], [sha(`${LINES.voice_id}|${LINES.model_id}|${l.tag}|${l.text}`).slice(0, 12), LINES.model_id], `${l.id} is out of date: npm run audio:math-with-jodi`);
    }
    assert.deepEqual([...files], []);
});
test('voice: the shared choice and event, one player, and nothing from ElevenLabs at runtime', () => {
    const src = read('public/jsh/math-with-jodi/js/site.js') + read('public/jsh/math-with-jodi/js/app.js');
    assert.deepEqual([...new Set(src.match(/\w*jodi_voice\w*/g))], ['aa_jodi_voice']);
    assert.equal((src.match(/new Audio\(|<audio[\s>]/g) || []).length, 1); assert.equal((src.match(/'audio_mode'/g) || []).length, 1);
    assert.doesNotMatch(src, /elevenlabs|xi-api-key/i);
});
