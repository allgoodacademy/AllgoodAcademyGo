// The Whole Computer: Jodi's voice (AA-220), The Dig's pattern (docs/the-whole-computer-audio.md). Part of `npm test`.
// Everything she can say has a clip: every caption in the page, every step in the yellow bar, and every line about a wrong
// step, found by playing thousands of made-up students. A new line with no clip, and nothing saying it's read only, fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const M = createRequire(import.meta.url)('../public/simulations/the-whole-computer/model.js');
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), DIR = 'public/simulations/the-whole-computer/';
const SRC = JSON.parse(read('scripts/the-whole-computer-jodi-lines.json')), LINES = SRC.lines, KEYS = LINES.map((l) => l.text).sort((a, b) => b.length - a.length), READ = new Set(SRC.readOnly);
const spoken = (l) => l.say || l.text, sha = (x) => createHash('sha256').update(x).digest('hex');
const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const PART = /^(You can skip \d of 6|That's a \.\w+ file)\.$/;   // a changing number or file type: the fixed part is voiced
const heard = new Set();
const check = (html, where, readOnly) => { const p = M.voiceParts(plain(html), KEYS); p.hit.forEach((h) => heard.add(h)); for (const m of p.miss) assert.ok(PART.test(m) || (readOnly && READ.has(m)), `no clip (${where}): ${m}`); };

/* Every caption in the source: the first argument of cap(), and the words given to play() and fade(). A template's
   ${mark('x')} is x, and ${a?'b':'c'} is each of its two sides. */
function captions(src) {
    const out = [];
    for (const m of src.matchAll(/(?<![\w.])(cap|play|fade|lift)\(/g)) {
        if (/function $/.test(src.slice(0, m.index))) continue;
        let i = m.index + m[0].length, depth = 0, arg = 0, text = '';
        for (; i < src.length; i++) {
            const c = src[i];
            if (c === "'" || c === '"' || c === '`') {
                let s = '', j = i + 1, d = 0;
                for (; j < src.length; j++) { if (src[j] === '\\') { s += src[j + 1]; j++; continue; } if (c === '`' && src.startsWith('${', j)) d++; if (d && src[j] === '}') { d--; s += '\u0000'; continue; } if (!d && src[j] === c) break; s += d && src[j] === '$' ? '\u0001' : src[j]; }
                text += `\u0002${s}\u0002`; i = j; continue;
            }
            if (c === '(' || c === '{' || c === '[') depth++;
            if (c === ')' || c === '}' || c === ']') { if (!depth) break; depth--; }
            if (c === ',' && !depth) { arg++; if (!/play|lift/.test(m[1]) || arg > 1) break; text = ''; }
        }
        if (/play|lift/.test(m[1]) && arg < 1) continue;
        for (const lit of text.split('\u0002').filter((_, n) => n % 2)) {
            const fixed = lit.replace(/\u0001\{mark\('([^']+)'\)\u0000/g, '$1');
            if (/\u0001\{mark\(item\)/.test(fixed)) { out.push(...['Copy', 'Paste'].map((x) => fixed.replace(/\u0001\{mark\(item\)\u0000/, x))); continue; }
            for (const alt of fixed.matchAll(/\u0001\{[^\u0000]*?\?(['"])(.*?)\1:(['"])(.*?)\3\u0000/g)) out.push(alt[2], alt[4]);
            out.push(...fixed.split(/\u0001\{[^\u0000]*\u0000/));
        }
    }
    return out.map((s) => plain(s).trim()).filter((s) => /\w[.?!]"?$/.test(s) && !/^of 6\./.test(s));
}
test('voice: Jodi v1.0, and under the 12,000 characters William set', () => {
    assert.deepEqual([SRC.voice_id, SRC.model_id, new Set(LINES.map((l) => l.id)).size, new Set(KEYS).size], ['aB4U67FJfwoHDsRCcI1A', 'eleven_v4', LINES.length, LINES.length]);
    const n = LINES.reduce((a, l) => a + spoken(l).length, 0); assert.ok(n <= 12000, `${n} characters`);
});
test('voice: keys are said the way people say them', () => {
    for (const l of LINES) assert.doesNotMatch(spoken(l), /Ctrl|\+/, l.id);
});
test('voice: every caption in the page has a clip', () => {
    const all = ['shell.js', 'play.js'].flatMap((f) => captions(read(DIR + f)));
    assert.ok(all.length > 80, `found ${all.length} captions`);
    for (const c of all) check(c, 'caption');
});
test('voice: every step in the yellow bar has a clip', () => {
    for (const id in M.W) { const w = M.W[id]; for (const s of w.tour ? w.tour.map((t) => t[0]) : w.steps ? w.steps.map((x) => x[0]) : [w.job]) check(s, `step in ${id}`); }
});
test('voice: every line about a wrong step has a clip, or is one of the short notes that are read only', () => {
    let seed = 7; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (const id in M.W) for (let r = 0; r < 6000; r++) {
        const L = M.start(id), sure = [0.45, 0.6, 0.8][r % 3];   // some students wander, some nearly know it
        for (let i = 0; i < 120 && !L.done; i++) { const o = M.offers(L).filter((x) => x !== 'skip'); M.act(L, rnd() < sure ? M.target(L) : o[rnd() * o.length | 0]); if (L.say && (!L.ok || L.hint)) check(L.say, `a wrong step in ${id}`, true); }
    }
});
test('voice: the rare ones, set up on purpose: the wrong fact pasted, an old copy turned in, the wrong kind of file', () => {
    for (const w of Object.values(M.W)) {
        if (w.about) check(`That's the wrong fact. Go copy the one about ${w.about}.`, 'the wrong fact');
        if (!w.want) continue;
        for (const ext of ['pdf', 'docx', 'online', 'pptx']) for (const when of ['Yesterday', 'Last week', '2 days ago']) {
            const L = M.start(Object.keys(M.W).find((k) => M.W[k] === w)); L.turned = true; L.att = { name: 'x', ext, when }; L.fin = false; M.act(L, 'done');
            if (L.say) check(L.say, `turned in ${ext}`, true);
        }
    }
});
test('voice: nothing is recorded that the lesson never says', () => {
    // The rest are looked up in a table or put together ("Next one: Make it."), so they are found in the source by their words.
    const src = plain((read(DIR + 'shell.js') + read(DIR + 'play.js')).replace(/\\'/g, "'").replace(/\$\{mark\('([^']+)'\)\}/g, '$1'));
    const next = (k) => /^Next one: (.+?)[.?]?$/.exec(k);
    assert.deepEqual(KEYS.filter((k) => !heard.has(k) && !src.includes(next(k) ? next(k)[1] : k)), []);
});
test('voice: every line has a hashed clip made from the words as they read now, and no strays', () => {
    const out = new URL('../public/assets/audio/the-whole-computer/', import.meta.url), record = JSON.parse(read('scripts/the-whole-computer-jodi-rendered.json'));
    const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', out), 'utf8')), files = new Set(fs.readdirSync(out).filter((f) => f.endsWith('.mp3')));
    assert.deepEqual(Object.keys(manifest).sort(), [...KEYS].sort());
    for (const l of LINES) {
        const file = manifest[l.text].replace('/assets/audio/the-whole-computer/', ''), bytes = fs.readFileSync(new URL(file, out));
        assert.equal(file, `${l.id.replace(/\./g, '-')}-${sha(bytes).slice(0, 8)}.mp3`); assert.ok(bytes.length > 2500, `${l.id}: a real clip`); files.delete(file);
        assert.deepEqual([record[l.id].key, record[l.id].model], [sha(`${SRC.voice_id}|${SRC.model_id}|${spoken(l)}`).slice(0, 12), SRC.model_id], `${l.id} is out of date: npm run audio:the-whole-computer`);
    }
    assert.deepEqual([...files], []);
});
test('voice: the shared choice, one player, and nothing from ElevenLabs at runtime', () => {
    const all = read(DIR + 'index.html') + read(DIR + 'site.js') + read(DIR + 'shell.js') + read(DIR + 'play.js');
    assert.deepEqual([...new Set(all.match(/\w*jodi_voice\w*/g))], ['aa_jodi_voice']);
    assert.equal((all.match(/new Audio\(|<audio[\s>]/g) || []).length, 1); assert.doesNotMatch(all, /elevenlabs|xi-api-key/i);
});
