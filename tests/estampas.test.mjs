// Estampas (AA-115, ES1): the shared player and the actors module, without a browser.
//   node --test tests/estampas.test.mjs
// check-modules holds each nivel's level.json to the registry and the actors; this file checks
// what a browser walk can't cheaply see: every drawing the niveles name draws a real <svg>, the
// player never uses the browser voice, never sends the skills, and keeps the reframe (a wrong pick
// replays the scene; nothing is marked wrong), the one-tap lock and the fixed item order.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const A = require(path.join(ROOT, 'public/js/estampas-actors.js'));
const PLAYER = fs.readFileSync(path.join(ROOT, 'public/js/estampas-player.js'), 'utf8');
const REG = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/modules-registry.json'), 'utf8'));
const ROWS = REG.modules.filter((m) => m.series && m.series.id === 'estampas');
const LV = ROWS.map((m) => ({ m, L: JSON.parse(fs.readFileSync(path.join(ROOT, 'public', m.url, 'level.json'), 'utf8')) }));

test('there are Estampas niveles to check', () => {
  assert.ok(ROWS.length >= 3, `found ${ROWS.length}`);
});

test('every scene, card and hint picture a nivel names draws an <svg>', () => {
  for (const { m, L } of LV) {
    const arts = [...L.scenes.map((s) => s.art), L.fork.art, ...L.fork.options.map((o) => o.art), ...L.items.map((i) => i.replay.art)];
    for (const k of arts) assert.match(String(A.art(k)), /<svg|<g|<rect|<path|<circle/, `${m.id}: scene ${k} draws nothing`);
    const cards = [L.map, ...L.items.flatMap((i) => i.options.map((o) => o.id)), ...L.fork.options.map((o) => o.card)];
    for (const k of cards) assert.match(A.card(k), /^<svg[^>]*aria-hidden="true"/, `${m.id}: card ${k} is not a hidden <svg>`);
    const verbs = [...L.scenes.flatMap((s) => s.lines), ...L.fork.lines, ...L.fork.options.flatMap((o) => o.lines)].flatMap((l) => l.verbs || []);
    for (const v of verbs) { assert.ok(A.GL[v], `${m.id}: no hint for ${v}`); assert.match(A.GL[v][0](), /<svg/); assert.ok(String(A.GL[v][1]).trim(), `${m.id}: hint ${v} has no English`); }
  }
});

test('the actions a line can fire all exist, and run on a scene without throwing', () => {
  const named = new Set(LV.flatMap(({ L }) => [...L.scenes.flatMap((s) => s.lines), ...L.fork.lines, ...L.fork.options.flatMap((o) => o.lines)].flatMap((l) => (l.acts || []).map((a) => a[1]).filter(Boolean))));
  for (const a of named) assert.ok(A.ACTION_NAMES.includes(a), `unknown action ${a}`);
  // A stage with nothing in it: every action must tolerate a missing actor.
  const fake = { querySelector: () => null, querySelectorAll: () => [], innerHTML: '' };
  const acts = A.makeActions(fake, () => {});
  for (const a of named) assert.doesNotThrow(() => acts[a](), `action ${a} throws on an empty stage`);
});

test('the player never uses the browser voice and never sends the skills', () => {
  assert.ok(!/speechSynthesis|SpeechSynthesisUtterance/.test(PLAYER), 'no robot voice (AA-60)');
  assert.ok(!/elevenlabs\.io/i.test(PLAYER), 'the player never calls ElevenLabs');
  assert.ok(!/skills/.test(PLAYER.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'the player reads no skills: events carry the item id only');
  assert.ok(!/localStorage\.setItem\([^)]*(name|nick)/i.test(PLAYER), 'stores no names');
});

test('the player keeps the prototype behaviour: fixed item order, shuffled options, one-tap lock, the reframe', () => {
  assert.match(PLAYER, /const C = LV\.items\[k\]/, 'items are asked in their fixed order');
  assert.match(PLAYER, /const opts = shuffle\(C\.options\)/, 'options are shuffled');
  assert.match(PLAYER, /if \(stage\.dataset\.lock\) return; stage\.dataset\.lock = '1';/, 'one tap locks the answer');
  assert.match(PLAYER, /TM\.track\('estampas_scene_replay', \{ v: V, itemId: C\.id \}\);[^\n]*paint\(C\.replay\.art\); playLines\(\[C\.replay\.line\]/, 'a wrong pick replays the scene');
  assert.ok(!/class(List\.add)?\(?['"]wrong|✗|❌/.test(PLAYER), 'nothing is marked wrong (no red X)');
  assert.match(PLAYER, /function playLines\(lines, done, prefix\)/);
  assert.match(PLAYER, /playLines\(\[\{ t: C\.yes \}\]/, 'a check line has no prefix, so no hints during checks');
  assert.match(PLAYER, /const en = ENGLISH_HINTS && !CLASS;/, 'English hints are off in class mode');
});

test('the generated pages load the player, the actors and story-tracking, and init their own row', () => {
  for (const { m } of LV) {
    const html = fs.readFileSync(path.join(ROOT, 'public', m.url, 'index.html'), 'utf8');
    assert.ok(html.includes(`TM.init({module:'${m.id}'`), `${m.id}: TM.init for its own row`);
    for (const s of ['/js/story-tracking.js', '/js/estampas-actors.js', '/js/estampas-player.js']) assert.ok(html.includes(`src="${s}"`), `${m.id}: loads ${s}`);
    assert.match(html, /<html lang="es">/, `${m.id}: the page is in Spanish`);
    assert.ok(!/speechSynthesis/.test(html));
  }
});
