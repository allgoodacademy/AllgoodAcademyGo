// Jolene's Lemonade: Jodi's voice (AA-155, JL2), The Dig's pattern (docs/the-dig-audio.md).
// scripts/jolenes-lemonade-jodi-lines.json is the source of the 31 lines. Every line's text must
// be on the page word for word (HTML tags stripped), every id must have a hashed clip in the
// manifest, and the lines that auto-play only for some levels must match the lines file.
// Run: node --test tests/jolenes-lemonade-audio.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const PAGE = fs.readFileSync(new URL('../public/educational-games/jolenes-lemonade-challenge/index.html', import.meta.url), 'utf8');
const LINES = JSON.parse(fs.readFileSync(new URL('../scripts/jolenes-lemonade-jodi-lines.json', import.meta.url), 'utf8'));
const RECORD = JSON.parse(fs.readFileSync(new URL('../scripts/jolenes-lemonade-jodi-rendered.json', import.meta.url), 'utf8'));
const AUDIO_DIR = new URL('../public/assets/audio/jolenes-lemonade/', import.meta.url);
const strip = (h) => String(h).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const IDS = LINES.lines.map((l) => l.id).sort();

// A var's value as the page defines it (the text up to its closing bracket), evaluated. The
// functions inside are never called, so nothing they refer to needs to exist.
const varSource = (name) => {
  const at = PAGE.indexOf(`var ${name}=`);
  assert.ok(at > -1, `the page defines ${name}`);
  let depth = 0, i = at + `var ${name}=`.length, q = null;
  for (; i < PAGE.length; i++) {
    const ch = PAGE[i];
    if (q) { if (ch === '\\') i++; else if (ch === q) q = null; continue; }
    if (ch === "'" || ch === '"') q = ch;
    else if ('[{('.includes(ch)) depth++;
    else if (']})'.includes(ch)) depth--;
    else if ((ch === ';' || ch === ',') && depth === 0) break;
  }
  return PAGE.slice(at + `var ${name}=`.length, i);
};
const pageValue = (name) => new Function(`return (${varSource(name)});`)();
const fnSource = (name) => {
  const at = PAGE.indexOf(`function ${name}(`);
  assert.ok(at > -1, `the page defines ${name}()`);
  let depth = 0, i = PAGE.indexOf('{', at);
  for (; i < PAGE.length; i++) { if (PAGE[i] === '{') depth++; else if (PAGE[i] === '}' && --depth === 0) break; }
  return PAGE.slice(at, i + 1);
};

const FILM = pageValue('FILM'), D = pageValue('D'), STANDTIP = pageValue('STANDTIP'), VOICE_GROUPS = pageValue('VOICE_GROUPS');
// The text each id stands for on the page.
const onPage = {};
FILM.forEach((f) => { onPage[f.line] = f.cap; });
D.forEach((d) => {
  if (d.key !== 'juicer') onPage[`setup.${d.key}`] = strip(`${d.setup} ${d.prompt}`);   // Saturday has no voiced setup
  onPage[`take.${d.key}.hit`] = strip(d.hit);
  onPage[`take.${d.key}.miss`] = strip(d.miss);
});
for (const [k, v] of Object.entries(STANDTIP)) onPage[`stand.tip.${k}`] = v;
// The stand's own lines and the send-off are written into the card beside their Hear button.
const beside = (id) => {
  const m = PAGE.match(new RegExp(`<p>([^<]*)</p>'\\+hearBtn\\('${id.replace(/\./g, '\\.')}'\\)`));
  return m && m[1];
};
onPage['stand.cold'] = beside('stand.cold');
onPage['wrap.send'] = beside('wrap.send');
const fin = PAGE.match(/miss\.length\?'([^']+)':\(st\.tries>1\?'([^']+)':'([^']+)'\)\)\+'<\/p>'\+hearBtn\(fin\)/);
assert.ok(fin, 'the stand\'s closing line is a three-way choice beside hearBtn(fin)');
[onPage['stand.final.close'], onPage['stand.final.hint'], onPage['stand.final.own']] = fin.slice(1);
assert.match(PAGE, /var fin='stand\.final\.'\+\(miss\.length\?'close':\(st\.tries>1\?'hint':'own'\)\)/, 'fin picks close / hint / own in the same order');

test('voice: the lines file is Jodi\'s voice, 31 lines, each with groups', () => {
  assert.equal(LINES.voice_id, 'aB4U67FJfwoHDsRCcI1A');
  assert.equal(LINES.model, 'eleven_v4');
  assert.equal(LINES.lines.length, 31);
  assert.equal(new Set(IDS).size, 31, 'ids are unique');
  for (const l of LINES.lines) assert.ok(typeof l.groups === 'string' && l.groups.length, `${l.id}: groups`);
});

test('voice: every line\'s text is on the page word for word', () => {
  assert.deepEqual(Object.keys(onPage).sort(), IDS, 'the page voices exactly the lines file\'s ids');
  for (const l of LINES.lines) assert.equal(onPage[l.id], l.text, `${l.id} on the page`);
  assert.equal(FILM[0].line, 'intro.1');
  // The page's own id list (what it accepts from the manifest): the 31, plus Saturday's setup,
  // which has no clip (the script voices no Saturday setup), so vHas() is false and no Hear shows.
  const ids = new Function('FILM', 'D', 'STANDTIP', `${fnSource('voiceIds')}\nreturn voiceIds();`)(FILM, D, STANDTIP);
  assert.deepEqual([...ids].filter((x) => !IDS.includes(x)), ['setup.juicer']);
  assert.deepEqual(IDS.filter((x) => !ids.includes(x)), []);
});

test('voice: setup lines auto-play for Level 1 and Mixed only; everything else for everyone', () => {
  for (const l of LINES.lines) {
    if (l.groups === 'all') assert.equal(VOICE_GROUPS[l.id], undefined, `${l.id} plays for everyone`);
    else {
      assert.match(l.groups, /^Level 1 \+ Mixed \(auto\)/, `${l.id}: groups`);
      assert.deepEqual(VOICE_GROUPS[l.id], ['35', 'mix'], `${l.id}: Level 1 ('35') and Mixed ('mix')`);
    }
  }
  assert.deepEqual(Object.keys(VOICE_GROUPS).sort(), LINES.lines.filter((l) => l.groups !== 'all').map((l) => l.id).sort());
});

test('voice: every line has a clip, hashed names match their bytes, no stray mp3s', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', AUDIO_DIR), 'utf8'));
  assert.deepEqual(Object.keys(manifest).sort(), IDS, 'one clip per line id');
  const files = new Set(fs.readdirSync(AUDIO_DIR).filter((f) => f.endsWith('.mp3')));
  for (const [id, p] of Object.entries(manifest)) {
    const m = p.match(/^\/assets\/audio\/jolenes-lemonade\/([a-z0-9-]+)-([0-9a-f]{8})\.mp3$/);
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
  // scripts/render-jolenes-lemonade-audio.mjs records voice|model|tag|text for each clip: a line
  // edited without a re-render (npm run audio:jolenes-lemonade) fails here.
  for (const l of LINES.lines) {
    const r = RECORD[l.id];
    assert.ok(r, `${l.id} was rendered`);
    const key = createHash('sha256').update(`${LINES.voice_id}|${r.model}|${l.tag || ''}|${l.text}`).digest('hex').slice(0, 12);
    assert.equal(r.key, key, `${l.id}: its clip is out of date; run npm run audio:jolenes-lemonade`);
    assert.equal(r.model, LINES.model, `${l.id}: rendered with ${LINES.model}`);
  }
});

test('voice: aa_jodi_voice, the shared audio_mode event, one <audio>, no ElevenLabs at runtime', () => {
  assert.match(PAGE, /VOICE_KEY='aa_jodi_voice'/);
  assert.match(PAGE, /MANIFEST_URL='\/assets\/audio\/jolenes-lemonade\/manifest\.json'/);
  assert.doesNotMatch(PAGE, /ag_jodi_voice|api\.elevenlabs|xi-api-key/i);
  assert.match(PAGE, /send\('track','audio_mode',\{mode:V\.on\?'listen':'read'\}\)/, 'the shared audio_mode event, nothing new');
  assert.equal((PAGE.match(/<audio [a-z]/g) || []).length, 1, 'one <audio> element plays everything');
  assert.match(PAGE, /id="voice"[^>]*hidden/, 'the speaker toggle stays hidden until a manifest loads');
  assert.match(PAGE, /id="vrow"[^>]*hidden/, 'the Listen · Read row stays hidden until a manifest loads');
});
