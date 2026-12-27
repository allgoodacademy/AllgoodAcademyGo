// Español recorded voices, for EVERY story that has scripts/espanol-audio/<story>.lines.json:
// every source line has an MP3 + manifest entry, the clip folder holds nothing else, and every
// string the story page can pass to say() is covered (El Viaje: except free-typed Puerta 5 text).
// A new story's lines.json fails here until the story gets a page extractor below.
//   node --test tests/espanol-audio.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const norm = t => String(t).replace(/[“”]/g, '').replace(/\s+/g, ' ').trim();
const STORIES = fs.readdirSync(path.join(ROOT, 'scripts/espanol-audio'))
  .filter(f => f.endsWith('.lines.json')).map(f => f.replace(/\.lines\.json$/, '')).sort();

// Stories whose lines are spoken by a series player from level files, not by one page.
const SERIES = { 'estampas-heredia': { series: 'estampas', place: 'heredia' } };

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
  const page = path.join(ROOT, 'public/espanol', story, 'index.html');
  const html = fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : null;
  const js = html ? html.slice(html.lastIndexOf('<script>')) : '';
  // The file-name prefix the render script uses (scripts/render-espanol-audio.mjs): the source's
  // own `prefix`, else 'ev'. Derived the same way here, never hard-coded per story.
  const prefix = src.prefix || 'ev';
  return { src, dir, manifest, html, js, prefix };
}

test('every story with recorded voices is checked', () => {
  assert.ok(['el-viaje', 'la-selva', 'el-mundial', 'la-habana', 'el-amanecer', 'estampas-heredia'].every(s => STORIES.includes(s)), `stories found: ${STORIES.join(', ')}`);
});

// Lines recorded ahead of the page that will say them. Each one is exempt only from the
// "source lines the page no longer says" check, and must still be in the source with a clip.
// When the page ships, give it an extractor (or extend the story's) and empty its entry here.
// ¿Ser o estar?'s 22 lines left HELD when the game shipped (AA-66).
const HELD = {
  // El amanecer's lines left HELD when its page shipped (EA-B, AA-93).
  'el-amanecer': [],
  // La Habana V2 (AA-269, HV1): voices rendered before the V2 page exists.
  'la-habana-v2': [
    "Es julio de 2016.",
    "Estoy en La Habana, la capital de Cuba.",
    "Estoy aquí con mi amiga Kate.",
    "Kate es de Inglaterra. Es muy simpática.",
    "¡Hola! Yo soy Kate.",
    "Y yo soy de Georgia, en Estados Unidos.",
    "Mira el carro. ¡Es muy viejo!",
    "Es azul y blanco.",
    "¡Es precioso!",
    "En La Habana hay muchos carros viejos.",
    "El carro es viejo.",
    "La calle está tranquila.",
    "La casa es rosada.",
    "Ahora vamos a la casa.",
    "Esta es la calle de la casa.",
    "La casa está aquí, al lado del carro verde.",
    "Es una casa particular.",
    "En el centro de la casa hay un patio.",
    "Hoy está lloviendo. El patio está mojado.",
    "La señora de la casa se llama Caridad.",
    "¡Bienvenidos! Están en su casa.",
    "¿De dónde son ustedes?",
    "Yo soy de Inglaterra.",
    "Y yo soy de Georgia.",
    "¡Qué lejos!",
    "El patio está mojado.",
    "La casa es vieja y muy bonita.",
    "Es de noche. Caridad cocina para nosotros.",
    "Hay frijoles negros, arroz y carne.",
    "¡Huele muy bien!",
    "¡Tengo mucha hambre!",
    "¡Ya está! ¿Dónde está Kate?",
    "Kate está en el patio. Tengo que llamarla.",
    "¡Kate, la cena está lista!",
    "¡Kate, la cena es lista!",
    "¡Voy! Tengo mucha hambre.",
    "¿La cena es lista? ¿Sabe matemáticas? ¡Ja, ja!",
    "¡Ja, ja! La cena está lista, mi niño.",
    "Pruebo la comida. ¡Me encanta!",
    "Comemos y hablamos mucho.",
    "Ya es de mañana.",
    "Este es Yoel. Es el sobrino de Caridad. Tiene quince años.",
    "¡Buenos días! Tengo un mango para ti.",
    "¡Gracias! Pruebo el mango…",
    "¡Ay! No está dulce.",
    "El mango está verde.",
    "El mango es verde.",
    "¡Ay, perdón! Toma, este está dulce.",
    "Sí, es verde. ¡Es un color muy bonito!",
    "Ah… ¡está verde! Perdón. Toma, este está dulce.",
    "¡Mmm! Este mango está muy dulce.",
    "¡Vamos al Parque Central! Allí hay wifi.",
    "En 2016, casi no hay wifi en las casas de Cuba.",
    "Hay wifi en algunos parques.",
    "¡Yo voy también!",
    "Estamos en el Parque Central, en el centro de La Habana.",
    "Es como una plaza: hay árboles, hoteles y muchos carros viejos.",
    "Compramos una tarjeta para el wifi.",
    "La tarjeta es para una hora.",
    "Quiero hablar con mi primo. Está en España.",
    "Pero tengo una pregunta para Yoel.",
    "¿Dónde está el wifi?",
    "¿Dónde es el wifi?",
    "¡Está aquí, en el parque! Mira el teléfono.",
    "¿Dónde es? Ah… ¿dónde está? Está aquí, en el parque.",
    "Los carros están al lado del parque.",
    "El árbol es muy grande.",
    "Por la tarde, vamos al Malecón.",
    "El Malecón es un muro muy largo, al lado del mar.",
    "¡Mira el cielo! Ahora está rosado y anaranjado.",
    "Ahora es de noche.",
    "Hay muchas personas en el Malecón.",
    "Hablan, cantan, pescan y bailan.",
    "Yoel mira el teléfono. No habla. No baila.",
    "Aquí no hay wifi.",
    "¿Qué le pasa a Yoel?",
    "Yoel está aburrido.",
    "Yoel es aburrido.",
    "¡Pobre Yoel!",
    "Sí… estoy aburrido.",
    "¿¡Yo soy aburrido!? ¡No! Estoy aburrido… ¡porque no hay wifi!",
    "Bueno… ¡vamos a bailar!",
    "Bailamos en el Malecón. ¡Qué noche!",
    "Es el último día.",
    "Desde aquí, La Habana se ve muy bonita.",
    "Estoy triste.",
    "Yo también estoy triste… pero estoy feliz.",
    "¡La Habana es increíble!",
    "Kate está lista.",
    "La cena está lista.",
    "El perro es malo.",
    "El chico está aburrido.",
    "Kate es lista.",
    "La señora es lista.",
    "El perro está malo.",
    "El chico es aburrido.",
    "En La Habana hay muchos carros de 1940 y 1950.",
    "Muchos son taxis. Se llaman almendrones.",
    "Es la casa de una familia.",
    "La familia alquila cuartos a los turistas.",
    "En 2016, el wifi está en lugares públicos.",
    "Una hora cuesta dos dólares. ¡Es mucho dinero!",
    "Es un muro de ocho kilómetros, al lado del mar.",
    "Por la noche, miles de personas hablan y cantan aquí.",
    "simpática",
    "viejo",
    "precioso",
    "tranquila",
    "rosada",
    "al lado del",
    "casa particular",
    "lloviendo",
    "mojado",
    "Están en su casa",
    "lejos",
    "cocina",
    "frijoles negros",
    "Huele",
    "llamarla",
    "Pruebo",
    "sobrino",
    "dulce",
    "algunos",
    "tarjeta",
    "primo",
    "muro",
    "mar",
    "anaranjado",
    "bailan",
    "Qué le pasa",
    "último",
    "se ve",
  ],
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
      const u = S.manifest[norm(l.text)];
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
    for (const l of S.src.lines) assert.ok(S.src.cast[l.speaker], `no voice for ${l.speaker}`);
  });

  test(`${story}: every held line is still in the source and not yet on the page`, () => {
    const src = new Set(S.src.lines.map(l => norm(l.text)));
    const lines = S.html && EXTRACT[story] ? EXTRACT[story](S) : new Set();
    if (PRACTICE[story]) for (const t of PRACTICE[story]()) lines.add(t);
    assert.deepEqual([...held].filter(t => !src.has(t)), [], 'held lines missing from the source');
    assert.deepEqual([...held].filter(t => lines.has(t)), [], 'the page says these now: take them out of HELD');
  });

  // No page yet (voices rendered first): nothing to check against it, so every line must be held.
  if (S.html === null) {
    test(`${story}: no page yet, so every source line is held`, () => {
      assert.deepEqual(S.src.lines.map(l => norm(l.text)).filter(t => !held.has(t)), [],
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
    const stale = S.src.lines.map(l => norm(l.text)).filter(t => !lines.has(t) && !held.has(t));
    assert.deepEqual(stale, [], 'source lines the page no longer says');
  });

  test(`${story}: the page never calls ElevenLabs`, () => {
    assert.ok(!/elevenlabs\.io/i.test(S.html), 'the page must not call ElevenLabs');
    assert.ok(S.js.includes(`/assets/audio/espanol/${story}/manifest.json`), 'the page does not read its own manifest');
  });
}

/* ---------------------------------------------------------------- page extractors
   Everything a story page can hand to say(), gathered from the page itself. */
const EXTRACT = {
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
  'el-viaje': ({ html, js }) => {
    const out = new Set();
    const add = t => out.add(norm(t));
    // literal data-say attributes (not ${templates})
    for (const m of html.matchAll(/data-say="([^"$]+)"/g)) add(m[1]);
    // literal say('…') calls
    for (const m of js.matchAll(/\bsay\('([^']+)'\)/g)) add(m[1]);
    // story glossary words (say(g.textContent))
    for (const m of html.matchAll(/class="gl"[^>]*>([^<]+)</g)) add(m[1]);
    // data tables: evaluate the literals straight out of the page
    const grab = re => { const m = js.match(re); assert.ok(m, `pattern not found: ${re}`); return Function(`return (${m[1]})`)(); };
    for (const [es] of grab(/const WORDS=(\[.*?\]\]);/)) add(es);
    const SHIRTS = grab(/const SHIRTS=(\[.*?\]);/);
    for (const s of SHIRTS) add(s.name + ', talla ' + s.talla);
    for (const x of ['lo', 'la']) add('Buena elección. ¿Se ' + x + ' quiere probar?');
    const MENU = grab(/const MENU=(\[[\s\S]*?\]);/);
    for (const m of MENU) add(m.name);
    for (const v of Object.values(grab(/const F2A=(\{.*?\});/))) add(v);
    const R = grab(/const R=(\{[\s\S]*?\})\[k\];/);
    for (const r of Object.values(R)) add(r[1]);
    for (const v of Object.values(grab(/const F=(\{.*?\});/))) add(v);
    // reception + Puerta 4 turn-1 ternaries: both arms
    for (const re of [/const t=o\.dataset\.k==='plancha'\?'([^']+)':'([^']+)'/, /const t=k==='u'\?'([^']+)':'([^']+)'/]) {
      const m = js.match(re); assert.ok(m, `pattern not found: ${re}`); add(m[1]); add(m[2]);
    }
    // dinner sequence: fixed lines + every 1–3 dish order Memo can repeat
    for (const m of js.match(/const seq=\[(.*?),\['Don Memo',line\]\]/)[1].matchAll(/'(“[^']+”)'/g)) add(m[1]);
    const listES = a => a.length === 1 ? a[0] : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
    for (let mask = 1; mask < 1 << MENU.length; mask++) {
      const items = MENU.filter((_, i) => mask >> i & 1);
      if (items.length <= 3) add(`Muy bien. Y para usted: ${listES(items.map(i => i.the))}. Ahorita se los traigo.`);
    }
    // facturé/facturaba chip and the two accepted Puerta 5 answers
    add('facturé'); add('facturaba');
    // Puerta 5's sentence, read from the page so a wording change there is caught here too
    const p5 = js.match(/say\('(Busco un [^']+ que )'\+v\+'( cerca del estudio\.)'\)/);
    assert.ok(p5, 'Puerta 5 say() not found');
    for (const v of ['esté', 'está']) add(p5[1] + v + p5[2]);
    return out;
  },

  // La selva: dialogue lines L(who, es, en), English narration N(text) (looked up without its
  // HTML tags), field cards and Embarque / Aduana items ({es:'…'}), the counting arrays, and the
  // Puerta replies. Every say() / sayQ() call site must pass one of the expressions below, so a
  // new kind of spoken line fails here until it is covered.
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
  'la-selva': ({ js }) => {
    const out = new Set();
    const un = s => s.replace(/\\'/g, "'");
    const add = t => out.add(norm(un(t)));
    const Q = "'((?:[^'\\\\]|\\\\.)*)'";   // a single-quoted JS string literal
    const all = (re, k = 1) => { const ms = [...js.matchAll(re)]; assert.ok(ms.length, `pattern not found: ${re}`); ms.forEach(m => add(m[k])); return ms.length; };
    all(new RegExp(`\\bL\\(${Q},${Q}`, 'g'), 2);                         // L('Marisol','…','…')
    for (const m of js.matchAll(new RegExp(`\\bN\\(${Q}\\)`, 'g'))) add(un(m[1]).replace(/<[^>]+>/g, '')); // N('…<b>…</b>…')
    all(new RegExp(`\\bes:${Q}`, 'g'));                                  // F, EMB, ADU
    for (const name of ['W', 'NUM']) {
      for (const m of js.matchAll(new RegExp(`const ${name}=\\[([^\\]]*)\\]`, 'g'))) for (const x of m[1].matchAll(new RegExp(Q, 'g'))) add(x[1]);
    }
    all(new RegExp(`const R=${Q},W=${Q}`, 'g'), 1); all(new RegExp(`const R=${Q},W=${Q}`, 'g'), 2);   // Puerta 1
    all(new RegExp(`const l2=${Q}`, 'g'));                               // Puerta 1, "Miren aquí"
    all(new RegExp(`const l=${Q}`, 'g'));                                // las cataratas
    all(new RegExp(`\\bline=${Q}`, 'g'));                                // Puerta 3, the keeper
    all(new RegExp(`'[\\w+-]+':\\[${Q},`, 'g'));                         // Puertas 2 and 4: lines={k:[es,en]}
    for (const m of js.matchAll(new RegExp(`\\bsayQ?\\(${Q}`, 'g'))) add(m[1]);   // literal say('…')

    // Every call site passes something gathered above.
    const OK = new Set(['es.dataset.es', 'n.dataset.say', 'f.dataset.es', 'F[k].es', 'it.es', 'ok?R:W', 'l2', 'lines[0]', 'W[n]', 'W[n-1]', 'W[i]', 'NUM[i]', 'line', 'l']);
    const sites = [...js.matchAll(/\b(say|sayQ)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)]
      .map(m => m[2].replace(/,'(es|en)'$/, '').trim())
      .filter(a => a && a !== 't,lang');
    assert.ok(sites.length > 10, 'say() call sites not found');
    const unknown = sites.filter(a => !OK.has(a) && !/^'.*'$/.test(a));
    assert.deepEqual(unknown, [], 'say() is passed something this test does not know how to read: teach the la-selva extractor about it');
    return out;
  },

  // El Mundial: data-say prompts, literal say()/sayQ() lines, the fork lines (plaza taps, metro
  // ternary, the food words), glossary (.gl), plan words (.pl), verb chips (data-a and data-b), WORDS,
  // the Puerta replies, and the TEMPLATED lines: every combination of the student's picks, built
  // from the page's own template and chip values. Every say() / sayQ() call site must pass one of
  // the expressions below, so a new kind of spoken line fails here until it is covered.
  'el-mundial': ({ html, js }) => {
    const out = new Set();
    const add = t => out.add(norm(t));
    const must = (re, s = js) => { const m = s.match(re); assert.ok(m, `pattern not found: ${re}`); return m; };
    const grab = re => Function(`return (${must(re)[1]})`)();
    for (const m of html.matchAll(/data-say="([^"$]+)"/g)) add(m[1]);
    for (const m of js.matchAll(/\bsayQ?\('([^']+)'/g)) add(m[1]);
    for (const m of html.matchAll(/class="gl"[^>]*>([^<]+)</g)) add(m[1]);
    for (const m of html.matchAll(/class="pl" data-w="([^"]+)"/g)) add(m[1]);
    const chips = {};
    for (const m of html.matchAll(/class="chip" data-slot="(\d+)" data-a="([^"]+)" data-b="([^"]+)"/g)) { chips[m[1]] = [m[2], m[3]]; add(m[2]); add(m[3]); }
    for (const [es] of grab(/const WORDS=(\[.*?\]\]);/)) add(es);
    // Puerta 1 and the metro question: both arms of each ternary
    for (const re of [/say\(k==='A'\?'([^']+)':'([^']+)'\)/, /const t=o\.dataset\.k==='a'\?'([^']+)':'([^']+)'/, /const q=k==='A'\?'([^']+)':'([^']+)'/]) { const m = must(re); add(m[1]); add(m[2]); }
    // plaza taps (say(t) with "Facu: " dropped)
    for (const t of grab(/const t=(\['La Catedral[^\]]*\])\[\+d\.dataset\.i\]/)) add(t.replace(/Facu: /, ''));
    // supermercado: each food word, and Lucía's line for every ordered pair of two different items
    const FOOD = grab(/const FOOD=(\[[\s\S]*?\]\n\]);/).map(f => f[1]);
    FOOD.forEach(add);
    const sup = must(/const t=`Lucía: “([^`]*)\$\{got\[0\]\}([^`]*)\$\{got\[1\]\}([^`]*)”`/);
    for (const a of FOOD) for (const b of FOOD) if (a !== b) add(sup[1] + a + sup[2] + b + sup[3]);
    // Puerta 3: the student's voice note for every chip combination, and Facu's replies
    const g3 = must(/say\(`([^`]*)\$\{v\[1\]\}([^`]*)\$\{v\[2\]\}([^`]*)\$\{v\[3\]\}([^`]*)`\)/);
    for (const a of chips[1]) for (const b of chips[2]) for (const c of chips[3]) add(g3[1] + a + g3[2] + b + g3[3] + c + g3[4]);
    for (const m of must(/const R=\{1:([\s\S]*?)\};/)[1].matchAll(/'([^']+)'/g)) add(m[1]);
    // Puerta 4: the student's answer for every chip combination, and Rosa's three replies
    const g4 = must(/say\(`([^`]*)\$\{a\}([^`]*)\$\{b\}([^`]*)`\)/);
    for (const a of chips[41]) for (const b of chips[42]) add(g4[1] + a + g4[2] + b + g4[3]);
    const g4r = [...must(/\/\* PUERTA 4([\s\S]*?)\/\* PUERTA 5/)[1].matchAll(/t='([^']+)'/g)];
    assert.equal(g4r.length, 3, 'Puerta 4 replies not found'); g4r.forEach(m => add(m[1]));

    // Every call site passes something gathered above.
    const OK = new Set(['r.dataset.w', 'b.dataset.say,b.dataset.lang', 'b.dataset.say', 'g.textContent', 'c.textContent', 't', 'q', 's.dataset.es',
      "t.replace(/Facu: /,'').replace(/[“”]/g,'')", "t.replace('Lucía: ','').replace(/[“”]/g,'')", "R[i].replace(/[“”]/g,'')", "t.replace(/[“”]/g,'')",
      "k==='A'?'¡Genial! Mañana vamos a la Plaza Roja. ¡Vení con nosotros!':'Jaja, no, ¡vos! Te pregunto a vos. ¿De dónde sos?'",
      `\`${g3[0].slice(5, -2)}\``, `\`${g4[0].slice(5, -2)}\``]);
    const sites = [...js.matchAll(/\b(say|sayQ)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)]
      .map(m => m[2].replace(/,'(es|en)'$/, '').trim())
      .filter(a => a && a !== 't,lang');
    assert.ok(sites.length > 15, 'say() call sites not found');
    const unknown = sites.filter(a => !OK.has(a) && !/^'[^']*'$/.test(a));
    assert.deepEqual(unknown, [], 'say() is passed something this test does not know how to read: teach the el-mundial extractor about it');
    return out;
  },
  // La Habana: dialogue lines L(who, es, en), English narration N(text) (looked up without its
  // HTML tags), Kate's English K(text) (spoken without a leading "(stage direction)"), every
  // es:'…' (field cards, Embarque / Aduana items, the Puerta sentences), the Puerta replies
  // (yes:[es,en] / no:[es,en]) and the transfer sentences, built for each verb the page offers.
  // Every say() call site must pass one of the expressions below.
  'la-habana': ({ js }) => {
    const out = new Set();
    const un = s => s.replace(/\\'/g, "'");
    const add = t => out.add(norm(un(t)));
    const Q = "'((?:[^'\\\\]|\\\\.)*)'";
    const all = (re, k = 1, f = x => x) => { const ms = [...js.matchAll(re)]; assert.ok(ms.length, `pattern not found: ${re}`); ms.forEach(m => add(f(un(m[k])))); };
    all(new RegExp(`\\bL\\(${Q},${Q}`, 'g'), 2);
    all(new RegExp(`\\bN\\(${Q}\\)`, 'g'), 1, t => t.replace(/<[^>]+>/g, ''));
    // K() drops a leading "(…)" before speaking: read that rule from the page, not from here
    assert.ok(js.includes("data-say=\"${t.replace(/^\\([^)]*\\)\\s*/,'')"), 'K() no longer speaks its text the way this test reads it');
    all(new RegExp(`\\bK\\(${Q}\\)`, 'g'), 1, t => t.replace(/^\([^)]*\)\s*/, ''));
    all(new RegExp(`\\bkate:${Q}`, 'g'), 1, t => t.replace(/^\([^)]*\)\s*/, ''));
    all(new RegExp(`\\bes:${Q}`, 'g'));
    all(new RegExp(`\\b(?:yes|no):\\[${Q},`, 'g'));
    const verbs = js.match(/\[('[^']+'(?:,'[^']+')*)\]\.forEach\(\(v,i\)=>/);
    assert.ok(verbs, 'transfer verbs not found');
    const V = Function(`return [${verbs[1]}]`)();
    const qs = [...js.matchAll(new RegExp(`\\{q:${Q},ok:`, 'g'))].map(m => un(m[1]));
    assert.ok(qs.length === 2 && V.length === 2, 'transfer sentences not found');
    for (const q of qs) for (const v of V) add(q.replace('___', v));

    const OK = new Set(['es.dataset.es', 'n.dataset.say', 'f.dataset.es', 'F[k].es', 'it.es', 'op.es', 'ok?o.yes[0]:o.no[0]', "it.q.replace('___',v)"]);
    const sites = [...js.matchAll(/\bsay\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)]
      .map(m => m[1].replace(/,'(es|en)'$/, '').trim())
      .filter(a => a && a !== 't,lang');
    assert.ok(sites.length > 8, 'say() call sites not found');
    const unknown = sites.filter(a => !OK.has(a) && !/^'.*'$/.test(a));
    assert.deepEqual(unknown, [], 'say() is passed something this test does not know how to read: teach the la-habana extractor about it');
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

for (const story of ['el-viaje', 'la-selva', 'el-mundial', 'la-habana', 'el-amanecer']) {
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

test('El Viaje and El Mundial: say() keeps the ev_audio_play telemetry call', () => {
  assert.match(load('el-viaje').js, /function say\(t\)\{T\('ev_audio_play',\{t\}\);/);
  assert.match(load('el-mundial').js, /function say\(t,lang\)\{T\('ev_audio_play',\{\}\);/);
});

test('¿Ser o estar? (La Habana práctica): looks clips up in La Habana\'s manifest, never the browser voice', () => {
  const html = fs.readFileSync(path.join(ROOT, 'public/espanol/ser-o-estar/index.html'), 'utf8');
  assert.ok(html.includes('/assets/audio/espanol/la-habana/manifest.json'), 'the game does not read La Habana\'s manifest');
  assert.ok(!NO_VOICE.test(html), 'the game must never call speechSynthesis (no robot voice)');
  assert.ok(!/elevenlabs\.io/i.test(html), 'the game must not call ElevenLabs');
  assert.ok(PRACTICE['la-habana']().size >= 45, 'the game\'s sentences and reactions were not all read');
});
