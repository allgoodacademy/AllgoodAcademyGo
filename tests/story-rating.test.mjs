// The end-of-story rating box (Prompt HF, 2026-12-07): public/js/story-rating.js, opened by
// StoryTrack.logCompletion() in public/js/story-tracking.js.
//
// What this file holds:
//   - every story in the registry loads story-tracking.js and has the box's mount point;
//   - the box is offered after logCompletion, never in Presentar or class mode;
//   - a student who already rated (module_progress says rated) gets the thanks line;
//   - a star writes ONE course_feedback row ({ gameName, rating }) and merges only
//     `rated: true` into module_progress, so the resume state is untouched;
//   - the corner card's telemetry path (rating-prompt.js maybeAsk) skips stories: since AA-120
//     story-tracking.js opens it itself (askOnStory), after the same checks as the box.
//   - stars only: there is nothing to type in and nothing to send (AA-193).
// The DOM itself (stars, focus) is walked in tests/rating-walk.test.mjs; here the box is a stand-in that records what it was given.
// Run: node --test tests/story-rating.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const SRC = read('public/js/story-tracking.js');
const registry = JSON.parse(read('public/data/modules-registry.json'));
// Español, Level 1's units ask with their own screens (/js/opina.js): tests/opina.test.mjs.
const OWN = ['espanol-n1-u1', 'espanol-n1-u2'];
const stories = registry.modules.filter((m) => m.type === 'story' && !m.retired && !OWN.includes(m.id));

test('every registry story loads story-tracking.js and has the rating box mount', () => {
  assert.ok(stories.length >= 4);
  for (const m of stories) {
    const html = read(`public${m.url}index.html`);
    assert.match(html, /<script src="\/js\/story-tracking\.js"><\/script>/, `${m.id}: loads story-tracking.js`);
    assert.equal((html.match(/data-story-rating/g) || []).length, 1, `${m.id}: one <div data-story-rating> on its final screen`);
  }
  assert.match(SRC, /\/js\/story-rating\.js/, 'story-tracking.js loads the box');
});

test('the corner card\'s telemetry path skips stories (story-tracking.js opens it, AA-120)', () => {
  const rp = read('public/js/rating-prompt.js');
  assert.match(rp, /OWN_PROMPT = new Set\(\[[^\]]*'story'[^\]]*\]\)/);
});

test('the box copies the lesson box\'s words', () => {
  const box = read('public/js/story-rating.js');
  for (const s of ['How was this one? <span>(optional)</span>', 'Saved. Change it anytime.', 'aria-live="polite"', 'Thanks! That helps us make the next one better.', 'aria-pressed="false"']) {
    assert.ok(box.includes(s), `story-rating.js has: ${s}`);
  }
  assert.doesNotMatch(box, /<textarea|<input|contenteditable|Send/, 'nothing to type in, nothing to send');
  assert.doesNotMatch(box, /localStorage/, 'asked per student account, never per browser');
});

function load({ presentar = false, saved = null } = {}) {
  let now = 1_000_000;
  let timers = [];
  const docs = saved ? { 'la-habana': { ...saved } } : {};
  const writes = [];
  const feedback = [];
  const shown = [];
  const flush = () => new Promise((r) => setImmediate(r));
  const window = {
    Telemetry: { init() {}, plan() {}, step() {}, choice() {}, complete() {}, summary() {}, track() {}, restart() {} },
    AuthCore: {
      auth: { currentUser: { uid: 'u1', isAnonymous: !presentar } },
      db: {}, appId: 'a',
      startSession: async () => ({ uid: 'u1' }),
      getAccount: async () => ({ role: 'teacher' }),
      saveModuleProgress: async (slug, data) => { writes.push({ slug, data }); docs[slug] = { ...(docs[slug] || {}), ...data }; },
      loadModuleProgress: async (slug) => docs[slug] || null,
      submitCourseFeedback: async (row) => { feedback.push(row); },
    },
    StoryRating: { show: (o) => { shown.push(o); } },
    addEventListener() {},
  };
  const cls = { contains: () => false };
  const ctx = {
    window,
    document: { createElement: () => ({}), head: { appendChild() {} }, querySelector: () => null, referrer: '', documentElement: { classList: cls }, body: { classList: cls } },
    location: { search: presentar ? '?mode=presentar' : '', origin: 'http://x', pathname: '/espanol/la-habana/' },
    setTimeout: (fn, ms) => { const t = { fn, at: now + (ms || 0) }; timers.push(t); return t; },
    clearTimeout: (t) => { timers = timers.filter((x) => x !== t); },
    Date: { now: () => now },
    // logCompletion's game_scores write imports Firestore from the CDN: not under test here.
    Promise, JSON, Object, Array, Math, String, Number, isFinite, URL, console,
  };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  const settle = async () => {
    for (let i = 0; i < 20; i++) {
      const due = timers.sort((a, b) => a.at - b.at)[0];
      if (due) { now = Math.max(now, due.at); timers = timers.filter((t) => t !== due); due.fn(); }
      await flush();
    }
  };
  return { ST: window.StoryTrack, window, docs, writes, feedback, shown, settle };
}

test('offered after the completion, with the story\'s gameName; a star writes one row and only rated', async () => {
  const { ST, docs, writes, feedback, shown, settle } = load({ saved: { state: '{"done":{"1":1}}', step: 14 } });
  ST.TM.init({ module: 'la-habana', gameName: 'La Habana', stream: 'espanol', stepsTotal: 14 });
  ST.TM.complete({ finalScore: 3, summary: { mode: 'solo' } });
  ST.offerRating('La Habana');
  await settle();
  assert.equal(shown.length, 1, 'the box is shown once');
  const o = shown[0];
  assert.equal(o.gameName, 'La Habana');
  assert.equal(o.slug, 'la-habana');
  assert.equal(o.rated, false);

  await o.submit(4);
  await o.markRated();
  await settle();
  assert.deepEqual(JSON.parse(JSON.stringify(feedback)), [{ gameName: 'La Habana', rating: 4 }], 'one course_feedback row, no name, no source override');
  const last = writes[writes.length - 1];
  assert.deepEqual(JSON.parse(JSON.stringify(last)), { slug: 'la-habana', data: { rated: true } }, 'only rated is written');
  assert.equal(docs['la-habana'].state, '{"done":{"1":1}}', 'resume state untouched');
  assert.equal(docs['la-habana'].step, 14);

  ST.offerRating('La Habana');
  await settle();
  assert.equal(shown.length, 1, 'never offered twice on one page');
});

test('a student who already rated this story gets the thanks line', async () => {
  const { ST, shown, settle } = load({ saved: { rated: true } });
  ST.TM.init({ module: 'la-habana' });
  ST.offerRating('La Habana');
  await settle();
  assert.equal(shown.length, 1);
  assert.equal(shown[0].rated, true);
});

test('class mode (the class vote was opened): no box', async () => {
  const { ST, shown, settle } = load();
  ST.TM.init({ module: 'la-habana' });
  ST.TM.summary({ gates: { 1: 1 }, mode: 'class' });
  ST.offerRating('La Habana');
  await settle();
  assert.equal(shown.length, 0);
});

test('class mode read from complete() alone: no box', async () => {
  const { ST, shown, settle } = load();
  ST.TM.init({ module: 'el-viaje' });
  ST.TM.complete({ finalScore: 5, summary: { mode: 'class' } });
  ST.offerRating('El Viaje');
  await settle();
  assert.equal(shown.length, 0);
});

test('Presentar (a teacher on the projector): no box, nothing written', async () => {
  const { ST, shown, writes, settle } = load({ presentar: true });
  ST.TM.init({ module: 'la-habana' });
  ST.offerRating('La Habana');
  await ST.markRated('la-habana');
  await settle();
  assert.equal(shown.length, 0);
  assert.equal(writes.length, 0);
});

test('logCompletion opens it (stories need no code of their own)', () => {
  assert.match(SRC, /function logCompletion\(gameName, fields\) \{\s*var f = clean\(fields\);\s*offerRating\(gameName\);/);
});

test('RT3: a star tap saves through AuthCore.saveCourseRating (debounced); nothing typed can ride along', async () => {
  const { ST, window, shown, settle } = load({ saved: {} });
  const calls = [];
  window.AuthCore.saveCourseRating = async (row, opts) => { calls.push({ row, opts }); return true; };
  ST.TM.init({ module: 'la-habana' });
  ST.offerRating('La Habana');
  await settle();
  const o = shown[0];
  assert.equal(await o.submit(4), true, 'a tap resolves with the save result');
  await o.submit(5);
  await o.submit(3, 'typed words', true);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    { row: { gameName: 'La Habana', rating: 4 } },
    { row: { gameName: 'La Habana', rating: 5 } },
    { row: { gameName: 'La Habana', rating: 3 } },
  ], 'every tap uses the default debounce, and carries stars only');
});
