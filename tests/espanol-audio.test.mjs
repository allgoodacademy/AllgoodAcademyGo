// Español recorded voices, for EVERY story that has scripts/espanol-audio/<story>.lines.json:
// every source line has an MP3 + manifest entry, the clip folder holds nothing else, and every
// string the story page can pass to say() is covered.
// A new story's lines.json fails here until the story gets a page extractor below.
//   node --test tests/espanol-audio.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { course, spoken } from './helpers/nivel-1.mjs';
import * as unit2 from './helpers/nivel-1-u2.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const norm = t => String(t).replace(/[“”]/g, '').replace(/\s+/g, ' ').trim();
const STORIES = fs.readdirSync(path.join(ROOT, 'scripts/espanol-audio'))
  .filter(f => f.endsWith('.lines.json')).map(f => f.replace(/\.lines\.json$/, '')).sort();

// Stories whose lines are spoken by a series player from level files, not by one page.
const SERIES = { 'estampas-heredia': { series: 'estampas', place: 'heredia' } };

// A story whose page is at another story's address, and one whose page has been replaced by it.
const FOLDER = { 'la-habana-v2': 'la-habana', 'la-selva-v2': 'la-selva', 'el-mundial-v2': 'el-mundial', 'el-viaje-v2': 'el-viaje', 'nivel-1-hola': 'nivel-1', 'nivel-1-numeros': 'nivel-1/unidad-2' };
const REPLACED = new Set(['la-habana']);

// Where a line is in the manifest: by its words, or, when many people say the same words (Español, Level 1), "speaker|words".
const keyOf = (src, l) => (src.bySpeaker ? `${l.speaker}|` : '') + norm(l.text);

function load(story) {
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/espanol-audio', `${story}.lines.json`), 'utf8'));
  const dir = path.join(ROOT, 'public/assets/audio/espanol', story);
  const mf = path.join(dir, 'manifest.json');
  const manifest = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : null;
  // A story whose voices are rendered before its page is built (El amanecer, AA-92) has no page
  // yet: html is null, and every one of its lines must be in HELD (see the loop below).
  // A series place (Estampas, AA-115) has no page of its own: every nivel is a thin generated page
  // played by /js/estampas-player.js from its level.json. html is the nivel pages, js the player
  // plus the level files (which name the manifest), and `levels` the parsed level files.
  const ser = SERIES[story];
  if (ser) {
    const base = path.join(ROOT, 'public/espanol', ser.series, ser.place);
    const niv = fs.readdirSync(base, { withFileTypes: true }).filter(e => e.isDirectory() && /^n\d+$/.test(e.name)).map(e => e.name).sort();
    const levels = niv.map(n => JSON.parse(fs.readFileSync(path.join(base, n, 'level.json'), 'utf8')));
    const html = niv.map(n => fs.readFileSync(path.join(base, n, 'index.html'), 'utf8')).join('\n');
    const js = fs.readFileSync(path.join(ROOT, 'public/js/estampas-player.js'), 'utf8') + '\n' + niv.map(n => fs.readFileSync(path.join(base, n, 'level.json'), 'utf8')).join('\n');
    return { src, dir, manifest, html, js, prefix: src.prefix || 'ev', levels };
  }
  // A story page in parts (La Habana V2, AA-267): the words in story.js, the player in player.js.
  const slug = FOLDER[story] || story;
  const page = path.join(ROOT, 'public/espanol', slug, 'index.html');
  // Español, Level 1 (AA-268) keeps its scripts in js/: app.js speaks, site.js reads the manifest.
  const course1 = path.join(ROOT, 'public/espanol', slug, 'js/app.js');
  if (fs.existsSync(course1)) {
    const js = ['app.js', 'site.js', 'u1.js', 'video.js', 'u2.js', 'numeros.js', 'maestra.js'].filter(f => fs.existsSync(path.join(path.dirname(course1), f))).map(f => fs.readFileSync(path.join(path.dirname(course1), f), 'utf8')).join('\n');
    return { src, dir, manifest, html: fs.readFileSync(page, 'utf8') + js, js, prefix: src.prefix };
  }
  const parts = path.join(ROOT, 'public/espanol', slug, 'player.js');
  let html = fs.existsSync(page) && !REPLACED.has(story) ? fs.readFileSync(page, 'utf8') : null;
  const split = html && fs.existsSync(parts);
  const js = split ? fs.readFileSync(parts, 'utf8') : html ? html.slice(html.lastIndexOf('<script>')) : '';
  if (split) html += js;
  // The file-name prefix the render script uses (scripts/render-espanol-audio.mjs): the source's
  // own `prefix`, else 'ev'. Derived the same way here, never hard-coded per story.
  const prefix = src.prefix || 'ev';
  return { src, dir, manifest, html, js, prefix };
}

test('every story with recorded voices is checked', () => {
  assert.ok(['el-viaje-v2', 'la-selva-v2', 'el-mundial-v2', 'la-habana', 'la-habana-v2', 'el-amanecer', 'estampas-heredia', 'nivel-1-hola', 'nivel-1-numeros'].every(s => STORIES.includes(s)), `stories found: ${STORIES.join(', ')}`);
});

// Lines with no page that says them: recorded ahead of their page, or left from a version the page has replaced. Each one is exempt only from the
// "source lines the page no longer says" check, and must still be in the source with a clip.
// When the page ships, give it an extractor (or extend the story's) and empty its entry here.
// ¿Ser o estar?'s 22 lines left HELD when the game shipped (AA-66).
const HELD = {
  // El amanecer's lines left HELD when its page shipped (EA-B, AA-93).
  'el-amanecer': [],
  // The passport's eight sentences have clips, but the approved V2 page asks the student to read them ("Lee la frase")
  // and doesn't say them (AA-267).
  'la-habana-v2': [
    'Kate está lista.', 'La cena está lista.', 'El perro es malo.', 'El chico está aburrido.',
    'Kate es lista.', 'La señora es lista.', 'El perro está malo.', 'El chico es aburrido.',
  ],
  // La Habana's page is V2 now (AA-267) and plays the la-habana-v2 clips. The first version's folder stays: ¿Ser o
  // estar? plays from it (PRACTICE below). The lines nobody says any more are listed here, worked out from the source
  // so the list can't drift; its clips are kept, not deleted.
  get 'la-habana'() {
    const said = PRACTICE['la-habana']();
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/espanol-audio/la-habana.lines.json'), 'utf8')).lines.map(l => norm(l.text)).filter(t => !said.has(t));
  },
};

// Practice games that speak a story's lines from that story's manifest (registry
// `practiceFor`). Their sentences count as lines "the page says": every one must have a clip,
// and a source line only the game says is not stale.
const PRACTICE = {
  'la-habana': () => {
    const items = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/espanol/ser-o-estar/items.json'), 'utf8'));
    const out = new Set();
    for (const it of items) {
      for (const k of ['es', 'esta']) out.add(norm(it.say[k]));
      for (const r of Object.values(it.react || {})) out.add(norm(r));
    }
    return out;
  },
};

for (const story of STORIES) {
  const S = load(story);
  const held = new Set((HELD[story] || []).map(norm));
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  test(`${story}: every source line has a manifest entry and an MP3 on disk`, () => {
    assert.ok(S.manifest, `no manifest: run npm run audio:${story}`);
    const re = new RegExp(`^/assets/audio/espanol/${esc(story)}/${esc(S.prefix)}-[a-z]+-[0-9a-f]{8}\\.mp3$`);
    for (const l of S.src.lines) {
      const u = S.manifest[keyOf(S.src, l)];
      assert.ok(u, `no manifest entry for: ${l.text}`);
      assert.match(u, re);
      assert.ok(u.includes(`/${S.prefix}-${l.speaker}-`), `${l.text} is filed under the wrong speaker`);
      const f = path.join(ROOT, 'public', u);
      assert.ok(fs.existsSync(f) && fs.statSync(f).size > 1000, `missing or empty MP3 ${u}`);
    }
    assert.equal(Object.keys(S.manifest).length, S.src.lines.length, 'manifest has entries that are not in the source');
  });

  test(`${story}: the clip folder holds only clips the manifest uses`, () => {
    const used = new Set(Object.values(S.manifest || {}).map(u => path.basename(u)));
    const orphans = fs.readdirSync(S.dir).filter(f => f.endsWith('.mp3') && !used.has(f));
    assert.deepEqual(orphans, [], 'unused MP3s: delete them');
  });

  test(`${story}: every speaker has a voice`, () => {
    // Clips that came finished with an approved course (files: 'approved') are never rendered, so a voice id we were not
    // given is a null, said out loud in the file. Every speaker is still listed.
    for (const l of S.src.lines) assert.ok(S.src.files === 'approved' ? l.speaker in S.src.cast : S.src.cast[l.speaker], `no voice for ${l.speaker}`);
  });

  test(`${story}: every held line is still in the source and not yet on the page`, () => {
    const src = new Set(S.src.lines.map(l => keyOf(S.src, l)));
    const lines = S.html && EXTRACT[story] ? EXTRACT[story](S) : new Set();
    if (PRACTICE[story]) for (const t of PRACTICE[story]()) lines.add(t);
    assert.deepEqual([...held].filter(t => !src.has(t)), [], 'held lines missing from the source');
    assert.deepEqual([...held].filter(t => lines.has(t)), [], 'the page says these now: take them out of HELD');
  });

  // No page yet (voices rendered first): nothing to check against it, so every line must be held.
  if (S.html === null) {
    test(`${story}: no page says these, so every source line is held or a practice game's`, () => {
      assert.deepEqual(S.src.lines.map(l => norm(l.text)).filter(t => !held.has(t) && !(PRACTICE[story] && PRACTICE[story]().has(t))), [],
        `public/espanol/${story}/index.html does not exist: hold these lines in HELD until the page says them`);
    });
    continue;
  }

  test(`${story}: every say() string in the page is in the manifest`, () => {
    const extract = EXTRACT[story];
    assert.ok(extract, `no page extractor for "${story}" in tests/espanol-audio.test.mjs: add one, so a line the page says without a clip fails here`);
    const lines = extract(S);
    assert.ok(lines.size >= Math.min(60, S.src.lines.length), `only found ${lines.size} lines; the extractor is probably broken`);
    const missing = [...lines].filter(t => !(S.manifest || {})[t]);
    assert.deepEqual(missing, [], 'the page says these with no recorded clip');
    // A practice game's lines: each needs a clip too, and they count as said.
    const game = PRACTICE[story] ? PRACTICE[story]() : new Set();
    assert.deepEqual([...game].filter(t => !(S.manifest || {})[t]), [], 'the practice game says these with no recorded clip');
    for (const t of game) lines.add(t);
    const stale = S.src.lines.map(l => keyOf(S.src, l)).filter(t => !lines.has(t) && !held.has(t));
    assert.deepEqual(stale, [], 'source lines the page no longer says');
  });

  test(`${story}: the page never calls ElevenLabs`, () => {
    assert.ok(!/elevenlabs\.io/i.test(S.html), 'the page must not call ElevenLabs');
    assert.ok(S.js.includes(`/assets/audio/espanol/${story}/manifest.json`) || S.js.includes(`='/assets/audio/espanol/${story}/'`), 'the page does not read its own manifest');
  });
}

/* ---------------------------------------------------------------- page extractors
   Everything a story page can hand to say(), gathered from the page itself. */
// Everything Level 1's app.js hands to its voice.
const NIVEL1_SITES = [
  "'ana','Gracias. ¡Hasta mañana!'",
  "'ana','Mucho gusto, William.'",
  "'ana','Mucho gusto.'",
  "'ana','¡Muy bien!'",
  "'ana',q",
  "'carlos','¡Pura vida!'",
  "'daniela','con acento'",
  "'daniela',U.letters[VAC[c]||c]",
  "'daniela',U.letters[b.dataset.c]",
  "'daniela',b.dataset.a||w",
  "'daniela',r.say",
  "'daniela',r.v?VOC[r.v][0]:r.say",
  "'marisol','¡Muy bien!'",
  "'marisol',t",
  "'voz',F.ask",
  "'voz',sent(h,a)",
  "'voz',t",
  "'voz',v?'Me gusta.':'No me gusta.'",
  "'yo',O[k][2]",
  "'yo',Q.o[0]",
  "'yo',r.o[0]",
  "...au",
  "Q.w,Q.q",
  "Q.w,q",
  "Q.w||'voz',q",
  "c[1],c[2]",
  "g.w,g.es",
  "id,`¡Hola! Me llamo ${v.n}.`",
  "r.p,r.a",
  "r.p,r.back",
  "s.dataset.sw,s.dataset.st",
  "v.id,`¡Hola! Me llamo ${v.n}.`",
  "v.id,v.sp",
  "vo,l.es",
  "w,c.es",
  "w,q",
];
// The same for Unit 2's app.js.
const UNIT2_SITES = [
  "'daniela',b.dataset.a||w", "'marisol','¡Hasta luego!'", "'marisol','¡Muy bien!'", "'marisol',t", "'valeria',c.q", "'valeria',q", "'voz','¡Bingo!'", "'voz','¡Muy bien!'",
  "'voz',DL(k)", "'voz',DL(m)", "'voz',F.ask", "'voz',ML(k)", "'voz',ML(m)", "'voz',NL(k)", "'voz',NL(n)", "'voz',U.lugares[+b.dataset.i][0]+'.'", "'voz',a", "'voz',cap1(X.NW[+b.dataset.n])+'.'",
  "'voz',cnt(n)", "'voz',o.es", "'voz',say1", "'voz',sent(h,a)", "'voz',t", "'voz',v?'Me gusta.':'No me gusta.'", "'yo',Q.o[0]", "...au", "Q.w,Q.q", "Q.w,q", "Q.w||'voz',q", "c.aw||'valeria',c.a", "g.w,g.es", "id,`¡Hola! Me llamo ${v.n}.`",
  "s.dataset.sw,s.dataset.st", "vo,l.es",
];
const EXTRACT = {
  // Español, Level 1, Unit 2 (AA-268): the same, from its own data (tests/helpers/nivel-1-u2.mjs).
  'nivel-1-numeros': ({ js }) => {
    const c = unit2.course();
    const sites = [...new Set([...c.app.matchAll(/\b(?:talk|play|hear|blip)\(((?:[^()]|\([^()]*\))+)\)/g)].map(m => m[1]))].filter(a => a !== 'w,t').sort();
    assert.deepEqual(sites, [...UNIT2_SITES].sort(), 'app.js speaks something this test does not know how to read: add it to tests/helpers/nivel-1-u2.mjs');
    assert.match(js, /const MANIFEST = '\/assets\/audio\/espanol\/nivel-1-numeros\/manifest\.json'/);
    return new Set([...unit2.spoken(c)].map(norm));
  },
  // Español, Level 1, Unit 1 (AA-268): every line for every traveler, from the course's own data (tests/helpers/nivel-1.mjs,
  // the approved course's need.js). Keyed "speaker|words". A new way of speaking in app.js fails here until it is read too.
  'nivel-1-hola': ({ js }) => {
    const c = course();
    const sites = [...new Set([...c.app.matchAll(/\b(?:talk|play|hear|blip)\(((?:[^()]|\([^()]*\))+)\)/g)].map(m => m[1]))].filter(a => a !== 'w,t').sort();
    assert.deepEqual(sites, NIVEL1_SITES, 'app.js speaks something this test does not know how to read: add it to tests/helpers/nivel-1.mjs');
    assert.match(js, /const MANIFEST = '\/assets\/audio\/espanol\/nivel-1-hola\/manifest\.json'/);
    return new Set([...spoken(c)].map(norm));
  },
  // Estampas (AA-115): everything the shared player hands to play(), read from each nivel's
  // level.json the way the player reads it (plain(): no [noun] / {verb} marks, no :#color).
  'estampas-heredia': ({ js, levels }) => {
    for (const re of [/playLines\(s\.lines, ready, s\.id\)/, /play\(C\.q\)/, /playLines\(\[\{ t: C\.yes \}\]/, /playLines\(\[C\.replay\.line\]/, /playLines\(F\.lines,/, /play\(F\.ask\)/, /playLines\(O\.lines, ready/, /play\(LV\.end\.line\)/]) {
      assert.match(js, re, 'the player no longer speaks lines the way this test reads them');
    }
    const plain = t => norm(String(t).replace(/:#[0-9A-Fa-f]{6}/g, '').replace(/[\[\]{}«»]/g, ''));
    const out = new Set();
    const add = t => out.add(plain(t));
    for (const L of levels) {
      for (const sc of L.scenes) for (const l of sc.lines) add(l.t);
      for (const it of L.items) { add(it.q); add(it.yes); add(it.replay.line.t); }
      for (const l of L.fork.lines) add(l.t);
      add(L.fork.ask);
      for (const o of L.fork.options) for (const l of o.lines) add(l.t);
      add(L.end.line);
    }
    return out;
  },
  // El amanecer (EA-B): an interactive film. The page's own script.js (CH: every caption, card
  // and stop) and scenes.js (the scene things a student can tap at an explore stop) are run here
  // in a sandbox, so the test reads the same data the page plays. What the page says:
  //   - each caption's Spanish with its {phrase|gloss} braces dropped, when the caption starts
  //     (not the stage directions "(viento)", "(silencio)");
  //   - the culture card's lines; every stop's question, hint, options, feedback, the pick
  //     prompts (q and qListen) and the headlamp finds ("Katy: " not spoken);
  //   - each explore label at its stop, without its bracket ("el Chaltén (Fitz Roy)" → el Chaltén).
  // Every say() / sayTimed() / stopSay() call site must pass one of the expressions below.
  'el-amanecer': ({ js }) => {
    const out = new Set();
    const add = t => out.add(norm(t));
    const dir = path.join(ROOT, 'public/espanol/el-amanecer');
    const box = { window: {}, console };
    vm.createContext(box);
    vm.runInContext(fs.readFileSync(path.join(dir, 'script.js'), 'utf8') + ';this.CH=CH;', box);
    vm.runInContext(fs.readFileSync(path.join(dir, 'scenes.js'), 'utf8') + ';this.SC=SC;', box);
    const { CH, SC } = box;
    assert.ok(Array.isArray(CH) && CH.length === 7, 'script.js CH not found');
    const plain = t => t.replace(/\{([^|}]+)\|[^}]+\}/g, '$1');
    // the page's own rules, read from the page so the test follows them
    assert.ok(js.includes("if(q&&!/^\\(/.test(txt))sayTimed(txt,"), 'captions are no longer said the way this test reads them');
    assert.ok(js.includes("const exploreWord=l=>l.replace(/ \\(.*\\)$/,'');"), 'explore words are no longer said the way this test reads them');
    const exploreWord = l => l.replace(/ \(.*\)$/, '');
    for (const c of CH) {
      for (const q of c.caps) { const t = plain(q[3]); if (!/^\(/.test(t)) add(t); }
      if (c.card) for (const l of c.card.lines) add(l[0]);
      for (const s of c.stops || []) {
        if (s.type === 'lamp') for (const it of s.items) { add(it.q); add(it.ok.replace(/^Katy: /, '')); }
        if (s.type === 'choose') { add(s.q); if (s.hint) add(s.hint); s.opts.forEach(o => add(o[0])); add(s.ok); add(s.no); }
        if (s.type === 'pick') { add(s.q); add(s.qListen); add(s.ok); add(s.no); }
        if (s.type === 'explore') {
          add(s.q);
          const r = SC[c.id](s.t, 0, { cues: {} });
          const labels = Object.values(r.spots || {}).map(p => p[3]);
          assert.ok(labels.length >= s.need, `${c.id}: the explore stop has ${labels.length} things to tap`);
          labels.forEach(l => add(exploreWord(l)));
        }
      }
    }
    const OK = new Set(['t', 'l', 'exploreWord(p[3])', "it.ok.replace(/^Katy: /,'')", 'ok?st.s.ok:st.s.no', 'it.q']);
    const sites = [...js.matchAll(/\bsay\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)].map(m => m[1].trim()).filter(a => a && a !== 't,lang');
    assert.ok(sites.length >= 6, 'say() call sites not found');
    assert.deepEqual(sites.filter(a => !OK.has(a)), [], 'say() is passed something this test does not know how to read: teach the el-amanecer extractor about it');
    const STOP = new Set(['s.items[0].q', 's.q,s.hint', 's.q', 'heard()&&s.qListen?s.qListen:s.q', 'st.s.opts[st.pick][0],ok?st.s.ok:st.s.no', 'st.s.items[st.i].q']);
    const stopSites = [...js.matchAll(/\bstopSay\(st,\[([^\]]*(?:\[[^\]]*\][^\]]*)*)\]\)/g)].map(m => m[1]);
    assert.ok(stopSites.length >= 6, 'stopSay() call sites not found');
    assert.deepEqual(stopSites.filter(a => !STOP.has(a)), [], 'stopSay() is passed something this test does not know how to read');
    const timed = [...js.matchAll(/\bsayTimed\(([^,()]+),/g)].map(m => m[1]);
    assert.deepEqual([...new Set(timed)].sort(), ['l[0]', 't', 'txt'], 'sayTimed() is passed something this test does not know how to read');
    return out;
  },

  // La Habana V2 (AA-267): story.js is the whole script, so run it and take every line a voice can be asked for.
  'la-habana-v2': ({ js }) => {
    const box = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/espanol/la-habana/story.js'), 'utf8'), box);
    const S = box.window.STORY;
    // Every way the player speaks. A new one fails here until this test reads it too.
    const sites = [...js.matchAll(/(?<![\w.$])(?:say|play)\((\{[^}]*\}|[^()]*)\)/g)].map(m => m[1]);
    assert.deepEqual([...new Set(sites)].sort(), ['b', 'b.es', 's.es', 't,AUD.word', 't,el', 'w,AUD.word', "{w:'voz',es:o.es,en:''}"],
      'the player speaks something this test does not know how to read');
    const plain = t => norm(String(t).replace(/<[^>]+>/g, '').replace(/\{([^|}]+)\|[^}]+\}/g, '$1'));
    const out = new Set();
    // A line, and each dotted word in it: {palabra|English} is a word card with its own clip.
    const add = t => { out.add(plain(t)); for (const m of t.matchAll(/\{([^|}]+)\|/g)) out.add(norm(m[1])); };
    const beats = bs => { for (const b of bs) { if (b.w) add(b.es); if (b.explore) b.explore.spots.forEach(s => add(s.es)); } };
    for (const c of S.chapters) beats(c.beats);
    for (const p of Object.values(S.puertas)) { p.opts.forEach(o => add(o.es)); beats(p.ok); beats(p.no); }
    for (const b of Object.values(S.bulbs)) b.es.forEach(add);
    return out;
  },
  // La selva V2 (AA-286): the same player, with the fog. Its passport (S.checks, S.transfer) is read by the student and
  // has no clip, by design. *la* marks letters to pick out, never words.
  'la-selva-v2': ({ js, src }) => {
    const box = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/espanol/la-selva/story.js'), 'utf8'), box);
    const S = box.window.STORY;
    const sites = [...js.matchAll(/(?<![\w.$])(?:say|play)\((\{[^}]*\}|[^()]*)\)/g)].map(m => m[1]);
    assert.deepEqual([...new Set(sites)].sort(), ['b', 'b.es', 's.es', 't,AUD.word', 't,el', 'w,AUD.word', "{w:'voz',es:o.es,en:''}"],
      'the player speaks something this test does not know how to read');
    const plain = t => norm(String(t).replace(/\{([^|}]+)\|[^}]+\}/g, '$1').replace(/\*/g, ''));
    const out = new Set();
    const add = t => { out.add(plain(t)); for (const m of t.matchAll(/\{([^|}]+)\|/g)) out.add(norm(m[1])); };
    const beats = bs => { for (const b of bs) { if (b.w) add(b.es); if (b.explore) b.explore.spots.forEach(s => add(s.es)); } };
    for (const c of S.chapters) beats(c.beats);
    for (const p of Object.values(S.puertas)) { p.opts.forEach(o => add(o.es)); beats(p.yes); beats(p.no); }
    for (const b of Object.values(S.bulbs)) b.es.forEach(add);
    const read = [...S.checks.A.items, ...S.checks.B.items].map(i => norm(i.q));
    assert.equal(read.length, 8);
    assert.deepEqual(src.lines.map(l => norm(l.text)).filter(t => read.includes(t)), [], 'a passport sentence is read, not heard: no clip');
    return out;
  },
  // El Mundial V2 (AA-287): the same player, with the VAR. The same rules as La selva's: *era* is marked, never said, and the
  // passport has no clip.
  'el-mundial-v2': ({ js, src }) => {
    const box = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/espanol/el-mundial/story.js'), 'utf8'), box);
    const S = box.window.STORY;
    const sites = [...js.matchAll(/(?<![\w.$])(?:say|play)\((\{[^}]*\}|[^()]*)\)/g)].map(m => m[1]);
    assert.deepEqual([...new Set(sites)].sort(), ['b', 'b.es', 's.es', 't,AUD.word', 't,el', 'w,AUD.word', "{w:'voz',es:o.es,en:''}"],
      'the player speaks something this test does not know how to read');
    const plain = t => norm(String(t).replace(/\{([^|}]+)\|[^}]+\}/g, '$1').replace(/\*/g, ''));
    const out = new Set();
    const add = t => { out.add(plain(t)); for (const m of t.matchAll(/\{([^|}]+)\|/g)) out.add(norm(m[1])); };
    const beats = bs => { for (const b of bs) { if (b.w) add(b.es); if (b.explore) b.explore.spots.forEach(s => add(s.es)); } };
    for (const c of S.chapters) beats(c.beats);
    for (const p of Object.values(S.puertas)) { p.opts.forEach(o => add(o.es)); beats(p.yes); beats(p.no); }
    for (const b of Object.values(S.bulbs)) b.es.forEach(add);
    const read = [...S.checks.A.items, ...S.checks.B.items].map(i => norm(i.q));
    assert.equal(read.length, 8);
    assert.deepEqual(src.lines.map(l => norm(l.text)).filter(t => read.includes(t)), [], 'a passport sentence is read, not heard: no clip');
    return out;
  },
  // El Viaje V2 (AA-288): the same player, with the listener's thought. The same rules as El Mundial's: *era* is marked, never said, and the
  // passport has no clip.
  'el-viaje-v2': ({ js, src }) => {
    const box = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/espanol/el-viaje/story.js'), 'utf8'), box);
    const S = box.window.STORY;
    const sites = [...js.matchAll(/(?<![\w.$])(?:say|play)\((\{[^}]*\}|[^()]*)\)/g)].map(m => m[1]);
    assert.deepEqual([...new Set(sites)].sort(), ['b', 'b.es', 's.es', 't,AUD.word', 't,el', 'w,AUD.word', "{w:'voz',es:o.es,en:''}"],
      'the player speaks something this test does not know how to read');
    const plain = t => norm(String(t).replace(/\{([^|}]+)\|[^}]+\}/g, '$1').replace(/\*/g, ''));
    const out = new Set();
    const add = t => { out.add(plain(t)); for (const m of t.matchAll(/\{([^|}]+)\|/g)) out.add(norm(m[1])); };
    const beats = bs => { for (const b of bs) { if (b.w) add(b.es); if (b.explore) b.explore.spots.forEach(s => add(s.es)); } };
    for (const c of S.chapters) beats(c.beats);
    for (const p of Object.values(S.puertas)) { p.opts.forEach(o => add(o.es)); beats(p.yes); beats(p.no); }
    for (const b of Object.values(S.bulbs)) b.es.forEach(add);
    const read = [...S.checks.A.items, ...S.checks.B.items].map(i => norm(i.q));
    assert.equal(read.length, 8);
    assert.deepEqual(src.lines.map(l => norm(l.text)).filter(t => read.includes(t)), [], 'a passport sentence is read, not heard: no clip');
    return out;
  },
};

// AA-60 (VS-1): no story ever uses the browser voice. A line with no clip, or a clip that won't
// play, shows its text and waits its time instead (tests/espanol-audio-play.test.mjs plays that
// in a browser). Every story fetches its manifest as the page loads and unlocks its one Audio
// element on the first tap or key, so a clip that starts after a wait still plays on iPhone.
const NO_VOICE = /speechSynthesis|SpeechSynthesisUtterance|\bsayTTS\b/;

test('estampas-heredia (the shared Estampas player): never the browser voice; manifest on load; Audio unlocked on the first gesture', () => {
  const js = fs.readFileSync(path.join(ROOT, 'public/js/estampas-player.js'), 'utf8');
  const { html } = load('estampas-heredia');
  assert.ok(!NO_VOICE.test(js) && !NO_VOICE.test(html), 'Estampas must never call speechSynthesis (no robot voice)');
  assert.match(js, /AUD\.url = lv\.audio; audManifest\(\);/, 'the manifest is fetched as the nivel loads, before Empezar');
  assert.match(js, /function audEl\(\) \{ if \(!AUD\.el && typeof Audio === 'function'\) \{ AUD\.el = new Audio\(\); AUD\.el\.preload = 'none'; \} return AUD\.el; \}/, 'one shared Audio element');
  assert.match(js, /addEventListener\('pointerdown', audUnlock, \{ capture: true, once: true \}\); addEventListener\('keydown', audUnlock, \{ capture: true, once: true \}\);/, 'the Audio element is unlocked on the first tap or key');
  assert.match(js, /a\.muted = true; a\.src = SILENT; const q = a\.play\(\)/, 'the unlock is a muted play of a silent clip');
  assert.match(js, /const fail = \(\) => \{ if \(n === AUD\.n\) \{ AUD\.n\+\+; quiet\(\); \} \};/, 'a clip that fails shows its text and waits its time');
  assert.match(js, /a\.duration/, 'the highlight and actions follow the clip\'s real length');
});

for (const story of ['el-amanecer']) {
  test(`${story}: never the browser voice; manifest on load; Audio unlocked on the first gesture`, () => {
    const { html, js } = load(story);
    assert.ok(!NO_VOICE.test(html), 'the page must never call speechSynthesis (no robot voice)');
    assert.match(js, /\naudManifest\(\);\n/, 'the manifest is fetched as the page loads, so the first tap plays at once');
    assert.match(js, /function audEl\(\)\{if\(!AUD\.el&&typeof Audio==='function'\)\{AUD\.el=new Audio\(\);AUD\.el\.preload='none'\}return AUD\.el\}/, 'one shared Audio element');
    assert.match(js, /addEventListener\('pointerdown',audUnlock,\{capture:true,once:true\}\);addEventListener\('keydown',audUnlock,\{capture:true,once:true\}\);/, 'the Audio element is unlocked on the first tap or key');
    assert.match(js, /a\.muted=true;a\.src=SILENT;const q=a\.play\(\)/, 'the unlock is a muted play of a silent clip');
    assert.match(js, /try\{a\.pause\(\)\}catch\((?:e|_)\)\{\}/, 'stops what was playing before the next clip');
    assert.match(js, /const u=m\[k\];if\(!u\)\{quiet\(\);return\}/, 'a line missing from the manifest shows its text');
    assert.match(js, /const fail=\(\)=>\{if\(n===AUD\.n\)\{AUD\.n\+\+;quiet\(\)\}\};/, 'a clip that fails shows its text');
    assert.match(js, /const quiet=\(\)=>\{showLine\(k?\);setTimeout\(done,est\)\};/, 'a line that is not heard waits its estimated time');
  });
}

// The film player (La Habana V2, La selva V2 since AA-286, El Mundial V2 since AA-287, El Viaje V2 since AA-288) is its own file, so its own wording: the same four promises.
for (const story of ['la-habana-v2', 'la-selva-v2', 'el-mundial-v2', 'el-viaje-v2']) test(`${story}: never the browser voice; manifest on load; Audio unlocked on the first gesture`, () => {
  const { html, js } = load(story);
  assert.ok(!NO_VOICE.test(html.replace(/\/\*[\s\S]*?\*\//g, '')), 'never the browser voice');
  assert.match(js, /\nconst manifest=fetch\(AUDIO\+'manifest\.json'\)/, 'the manifest is fetched as the page loads');
  assert.match(js, /AUD\.el=new Audio\(\);AUD\.word=new Audio\(\)/, 'one Audio element for the story, one for a tapped word');
  assert.match(js, /addEventListener\('pointerdown',unlock,\{capture:true,once:true\}\);addEventListener\('keydown',unlock,\{capture:true,once:true\}\);/, 'unlocked on the first tap or key');
  assert.match(js, /if\(!heard\)return wait\(read\)/, 'a line that is not heard shows its words long enough to read');
});

test('¿Ser o estar? (La Habana práctica): looks clips up in La Habana\'s manifest, never the browser voice', () => {
  const html = fs.readFileSync(path.join(ROOT, 'public/espanol/ser-o-estar/index.html'), 'utf8');
  assert.ok(html.includes('/assets/audio/espanol/la-habana/manifest.json'), 'the game does not read La Habana\'s manifest');
  assert.ok(!NO_VOICE.test(html), 'the game must never call speechSynthesis (no robot voice)');
  assert.ok(!/elevenlabs\.io/i.test(html), 'the game must not call ElevenLabs');
  assert.ok(PRACTICE['la-habana']().size >= 45, 'the game\'s sentences and reactions were not all read');
});
