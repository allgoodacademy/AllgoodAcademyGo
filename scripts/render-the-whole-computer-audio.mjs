#!/usr/bin/env node
// Pre-renders Jodi's lines for The Whole Computer (AA-220; The Dig's renderer, AA-83) to MP3 with ElevenLabs.
//
//   npm run audio:the-whole-computer                         # render what's missing or changed
//   npm run audio:the-whole-computer -- --dry-run            # count lines/characters only, spend nothing
//   npm run audio:the-whole-computer -- --redo jodi.yes.three # re-render one line (a bad take)
//   npm run audio:the-whole-computer -- --report             # duration + loudness of every clip, no render
//
// Source:  scripts/the-whole-computer-jodi-lines.json  ({ voice_id, model_id, lines: [{ id, text, say, groups }] })
// Output:  public/assets/audio/the-whole-computer/<id-with-dashes>-<first 8 of sha256 of the bytes>.mp3
//          + manifest.json (the line's words on the screen → path; the page looks a clip up by what it shows).
// Record:  scripts/the-whole-computer-jodi-rendered.json says which voice|model|words each clip was made
//          from, so a changed line renders again and an unchanged one never does.
//
// Every clip is post-processed the way the Labs' clips were: edge silence trimmed, two-pass
// loudnorm to I=-16 LUFS, TP=-1.5, then mono 64 kbps mp3 at 44.1 kHz. A silent clip, or one
// whose length is far off for its text, fails the run; anything outside 0.06–0.12 s per
// character is flagged for a human listen.
//
// Auth: in the cloud environment the network proxy adds the xi-api-key header for
// api.elevenlabs.io, so no key is needed here. For a local run, ELEVENLABS_API_KEY is sent if
// set. The key is never printed or written anywhere. See docs/the-whole-computer-audio.md.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// Node's fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY=1; the proxy is what adds the key.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && process.env.NODE_USE_ENV_PROXY !== '1') {
  const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  process.exit(r.status ?? 1);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'scripts/the-whole-computer-jodi-lines.json');
const RECORD = path.join(ROOT, 'scripts/the-whole-computer-jodi-rendered.json');
const OUT = path.join(ROOT, 'public/assets/audio/the-whole-computer');
const URL_BASE = '/assets/audio/the-whole-computer/';
const BUDGET = 12000; // characters: past this, stop and ask William (AA-220). The 228 lines are 11,102.
const FLAG = [0.06, 0.12], FAIL = [0.03, 0.25]; // seconds per character of text

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };

const src = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const record = fs.existsSync(RECORD) ? JSON.parse(fs.readFileSync(RECORD, 'utf8')) : {};
const spoken = (l) => l.say || l.text;
const keyOf = (l, model) => crypto.createHash('sha256').update(`${src.voice_id}|${model}|${spoken(l)}`).digest('hex').slice(0, 12);
const run = (cmd, a) => { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error(`${cmd} failed: ${(r.stderr || '').slice(-600)}`); return r; };

// Validate the source before spending anything.
const ids = new Set(), texts = new Set();
for (const l of src.lines) {
  if (!/^[a-z0-9]+(\.[a-z0-9]+)*$/.test(l.id)) throw new Error(`bad id: ${l.id}`);
  if (ids.has(l.id)) throw new Error(`duplicate id: ${l.id}`);
  ids.add(l.id);
  if (texts.has(l.text)) throw new Error(`the same words twice: ${l.id}`);
  texts.add(l.text);
  if (!l.text || !Array.isArray(l.groups) || !l.groups.length) throw new Error(`${l.id}: text and groups are required`);
}

// Duration (s) and loudness of a file: integrated LUFS, true peak, mean volume.
function measure(file) {
  const dur = Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout.trim());
  const ln = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr;
  const j = JSON.parse(ln.slice(ln.lastIndexOf('{')));
  const vd = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'volumedetect', '-f', 'null', '-']).stderr;
  const mean = Number((vd.match(/mean_volume: (-?[\d.]+) dB/) || [])[1]);
  return { dur, lufs: Number(j.input_i), tp: Number(j.input_tp), mean, loudnorm: j };
}

// Raw ElevenLabs mp3 → trimmed, two-pass loudnorm, mono 64 kbps 44.1 kHz mp3 bytes.
function finish(raw, tmp) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.12,areverse';
  const trimmed = path.join(tmp, 'trimmed.wav');
  run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-af', trim, '-ac', '1', '-ar', '44100', trimmed]);
  const p1 = measure(trimmed).loudnorm;
  const ln = `loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${p1.input_i}:measured_TP=${p1.input_tp}:measured_LRA=${p1.input_lra}:measured_thresh=${p1.input_thresh}:offset=${p1.target_offset}:linear=true`;
  const out = path.join(tmp, 'out.mp3');
  run('ffmpeg', ['-y', '-v', 'error', '-i', trimmed, '-af', ln, '-ac', '1', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', out]);
  return fs.readFileSync(out);
}

function check(l, m) {
  const perChar = m.dur / spoken(l).length;
  const notes = [];
  if (!(m.dur > 0.3) || !(m.mean > -45)) notes.push('FAIL silent');
  if (perChar < FAIL[0] || perChar > FAIL[1]) notes.push(`FAIL length ${perChar.toFixed(3)} s/char`);
  else if (perChar < FLAG[0] || perChar > FLAG[1]) notes.push(`FLAG listen: ${perChar.toFixed(3)} s/char`);
  return { perChar, notes };
}

function writeManifest() {
  const manifest = {};
  for (const l of src.lines) if (record[l.id] && fs.existsSync(path.join(OUT, record[l.id].file))) manifest[l.text] = URL_BASE + record[l.id].file;
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
  fs.writeFileSync(RECORD, JSON.stringify(record, null, 1) + '\n');
  return manifest;
}

function report() {
  console.log('| id | file | seconds | s/char | LUFS | true peak | note |\n|---|---|---|---|---|---|---|');
  let bad = 0;
  for (const l of src.lines) {
    const r = record[l.id];
    if (!r) { console.log(`| ${l.id} | missing | | | | | FAIL |`); bad++; continue; }
    const m = measure(path.join(OUT, r.file)), c = check(l, m);
    if (c.notes.some((n) => n.startsWith('FAIL'))) bad++;
    console.log(`| ${l.id} | ${r.file} | ${m.dur.toFixed(2)} | ${c.perChar.toFixed(3)} | ${m.lufs.toFixed(1)} | ${m.tp.toFixed(1)} | ${c.notes.join('; ')} |`);
  }
  return bad;
}

if (flag('--report')) process.exit(report() ? 1 : 0);

const model = opt('--model') || src.model_id;
const redo = opt('--redo');
if (redo && !ids.has(redo)) { console.error(`no line ${redo}`); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const todo = src.lines.filter((l) => l.id === redo || !record[l.id] || record[l.id].key !== keyOf(l, model) || !fs.existsSync(path.join(OUT, record[l.id].file)));
const chars = todo.reduce((a, l) => a + spoken(l).length, 0);
const total = src.lines.reduce((a, l) => a + spoken(l).length, 0);
console.log(`the-whole-computer: ${src.lines.length} lines (${total} characters), voice ${src.voice_name || src.voice_id}, model ${model}`);
console.log(`to render now: ${todo.length} lines, ${chars} characters (${src.lines.length - todo.length} already on disk)`);
if (flag('--dry-run')) process.exit(0);
if (chars > BUDGET && !flag('--yes-over-budget')) { console.error(`refusing: ${chars} characters is over the ${BUDGET}-character budget.`); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tts(l) {
  const headers = { 'Content-Type': 'application/json', Accept: 'audio/mpeg' };
  if (process.env.ELEVENLABS_API_KEY) headers['xi-api-key'] = process.env.ELEVENLABS_API_KEY;
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${src.voice_id}?output_format=mp3_44100_128`;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ text: spoken(l), model_id: model }) });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    const body = (await res.text()).slice(0, 400);
    if ((res.status === 429 || res.status >= 500) && attempt === 0) { console.warn(`  ${res.status}, retrying in 5 s`); await sleep(5000); continue; }
    console.error(`STOP: HTTP ${res.status} for ${l.id}: ${body}`);
    process.exit(1);
  }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'whole-computer-audio-'));
let failed = 0, spent = 0;
for (const l of todo) {
  const raw = path.join(tmp, 'raw.mp3');
  fs.writeFileSync(raw, await tts(l));
  spent += spoken(l).length;
  const bytes = finish(raw, tmp);
  const h = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 8);
  const file = `${l.id.replace(/\./g, '-')}-${h}.mp3`;
  fs.writeFileSync(path.join(OUT, file), bytes);
  const m = measure(path.join(OUT, file)), c = check(l, m);
  const old = record[l.id] && record[l.id].file;
  if (old && old !== file && fs.existsSync(path.join(OUT, old))) fs.unlinkSync(path.join(OUT, old));
  record[l.id] = { key: keyOf(l, model), model, file };
  writeManifest(); // after every clip, so a stopped run keeps what it paid for
  if (c.notes.some((n) => n.startsWith('FAIL'))) failed++;
  console.log(`  ${file}  ${m.dur.toFixed(2)} s  ${m.lufs.toFixed(1)} LUFS  ${c.notes.join('; ')}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
const manifest = writeManifest();
const used = new Set(Object.values(manifest).map((u) => path.basename(u)));
const strays = fs.readdirSync(OUT).filter((f) => f.endsWith('.mp3') && !used.has(f));
console.log(`rendered ${todo.length} lines, ${spent} characters; manifest has ${Object.keys(manifest).length} of ${src.lines.length}`);
if (strays.length) console.log(`unused mp3s (delete them): ${strays.join(', ')}`);
if (failed || Object.keys(manifest).length !== src.lines.length) { console.error(`${failed} clip(s) failed the checks`); process.exit(1); }
