// What Did You Just Tell It?: Jodi's voice (NV1, AA-219), The Dig's pattern (docs/tell-it-audio.md). Part of `npm test`.
// scripts/tell-it-jodi-lines.json is the source of the words. Every sentence she says is on the page word for word, every
// line the page asks for has a clip, and every clip was made from the line as it reads now.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const PAGE = read('public/simulations/what-did-you-just-tell-it/index.html');
const SRC = (PAGE + read('public/simulations/what-did-you-just-tell-it/model.js')).replace(/<\/?b>/g, '').replace(/\\'/g, "'").replace(/\\"/g, '"');
const LINES = JSON.parse(read('scripts/tell-it-jodi-lines.json')), RECORD = JSON.parse(read('scripts/tell-it-jodi-rendered.json'));
const DIR = new URL('../public/assets/audio/tell-it/', import.meta.url), IDS = LINES.lines.map((l) => l.id).sort();
const sha = (x) => createHash('sha256').update(x).digest('hex');

test('voice: Jodi v1.0, 43 lines, under the 6,000 characters William approved', () => {
    assert.deepEqual([LINES.voice_id, LINES.model_id, IDS.length, new Set(IDS).size], ['aB4U67FJfwoHDsRCcI1A', 'eleven_v4', 43, 43]);
    assert.ok(LINES.lines.reduce((n, l) => n + `${l.tag} ${l.text}`.length, 0) <= 6000);
});
test('voice: every sentence is on the page word for word, and none has a number filled in by the student', () => {
    for (const l of LINES.lines) for (const s of l.text.split(/(?<=[.?!]"?) (?=[A-Z])/)) assert.ok(SRC.includes(s), `${l.id}: ${s}`);
    assert.ok(LINES.lines.every((l) => !/\d of \d|good calls/.test(l.text)));
});
test('voice: every line the page asks for exists, and every line is asked for', () => {
    const asked = new Set([...PAGE.matchAll(/'((?:meet|see|who|thu|mon|why|board|end|again)\.[a-z0-9]+|apart[12](?:\.ask)?(?:\.[a-z]+)?)'/g)].map((x) => x[1]));
    // Built from parts: the take-it-apart results, why each answer is right or not, and the two endings with a practice version.
    const built = ['apart1.missed', 'apart1.over', 'apart1.all', ...['missed', 'over', 'one'].flatMap((x) => [`apart2.safe.${x}`, `apart2.leak.${x}`]), 'apart2.leak.all', 'why.need', 'why.policy', 'why.del', 'why.street', 'end.traded', 'end.all', 'again.traded', 'again.all'];
    for (const x of ['apart1', 'apart2', 'apart2.safe', 'apart2.leak']) asked.delete(x);
    assert.deepEqual([...new Set([...asked, ...built])].sort(), IDS);
});
test('voice: every line has a hashed clip made from the words as they read now, and no strays', () => {
    const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', DIR), 'utf8')), files = new Set(fs.readdirSync(DIR).filter((f) => f.endsWith('.mp3')));
    assert.deepEqual(Object.keys(manifest).sort(), IDS);
    for (const l of LINES.lines) {
        const file = manifest[l.id].replace('/assets/audio/tell-it/', ''), bytes = fs.readFileSync(new URL(file, DIR));
        assert.equal(file, `${l.id.replace(/\./g, '-')}-${sha(bytes).slice(0, 8)}.mp3`); assert.ok(bytes.length > 5000, `${l.id}: a real clip`); files.delete(file);
        assert.deepEqual([RECORD[l.id].key, RECORD[l.id].model], [sha(`${LINES.voice_id}|${LINES.model_id}|${l.tag}|${l.text}`).slice(0, 12), LINES.model_id], `${l.id} is out of date: npm run audio:tell-it`);
    }
    assert.deepEqual([...files], []);
});
test('voice: the shared choice, one player, nothing from ElevenLabs at runtime, silent on a student\'s live page', () => {
    assert.deepEqual([...new Set(PAGE.match(/\w*jodi_voice\w*/g))], ['aa_jodi_voice']);
    assert.equal((PAGE.match(/new Audio\(|<audio[\s>]/g) || []).length, 1);
    assert.doesNotMatch(PAGE, /elevenlabs|xi-api-key/i);
    assert.match(PAGE, /async load\(\)\{if\(LabLive\.joined\)return;/);
});
