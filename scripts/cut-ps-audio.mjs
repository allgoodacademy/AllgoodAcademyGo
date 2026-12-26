#!/usr/bin/env node
// Cuts Privacy & Security's Jodi clips (AA-38 audio) out of the two recorded FLACs.
//
//   node scripts/cut-ps-audio.mjs <folder holding ps-jodi-part1-of-2.flac and ps-jodi-part2-of-2.flac>
//
// For every line id in scripts/ps-jodi-audio-timestamps.json: cut [start, end] from its FLAC,
// encode mono 64 kbps mp3 at 44.1 kHz (same as Social Intelligence), name it
// <id-with-dashes>-<first 8 of sha256>.mp3 in public/assets/audio/privacy-security/, and
// write manifest.json. Then checks every clip: its length is within 0.1 s of end - start,
// it is not silent, and its text matches scripts/ps-jodi-lines.json. Needs ffmpeg/ffprobe.
// The FLACs are not in the repo (William's ElevenLabs flow h5NuRSuAq1xTeVFXalaj).
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = process.argv[2];
if (!SRC) { console.error('usage: node scripts/cut-ps-audio.mjs <folder with the two FLACs>'); process.exit(2); }
const TS = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/ps-jodi-audio-timestamps.json'), 'utf8'));
const LINES = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/ps-jodi-lines.json'), 'utf8'));
const OUT = path.join(ROOT, 'public/assets/audio/privacy-security');
const flacs = fs.readdirSync(SRC).filter((f) => f.endsWith('.flac'));
const findFlac = (name) => {
  const f = flacs.find((x) => x === name || x.endsWith('-' + name));
  if (!f) throw new Error(`${name} not found in ${SRC}`);
  return path.join(SRC, f);
};

const problems = [];
// The live board's lines (live.*) were rendered on their own: their clips are kept as they are.
const old = fs.existsSync(path.join(OUT, 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8')) : {};
const own = Object.fromEntries(Object.entries(old).filter(([id]) => id.startsWith('live.')));
const kept = new Set(Object.values(own).map((p) => path.basename(p)));
if (JSON.stringify([...Object.keys(TS), ...Object.keys(own)].sort()) !== JSON.stringify(Object.keys(LINES).sort())) problems.push('timestamps and lines list different ids');
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.mp3') && !kept.has(f)) fs.unlinkSync(path.join(OUT, f));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-audio-'));
const manifest = {}, report = [];
for (const [id, t] of Object.entries(TS)) {
  if (t.text !== LINES[id]) problems.push(`${id}: the timestamps file's text differs from ps-jodi-lines.json`);
  const raw = path.join(tmp, `${id}.mp3`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', findFlac(t.file), '-ss', String(t.start), '-to', String(t.end),
    '-ac', '1', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', raw]);
  const bytes = fs.readFileSync(raw);
  const name = `${id.replace(/\./g, '-')}-${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.mp3`;
  fs.writeFileSync(path.join(OUT, name), bytes);
  manifest[id] = `/assets/audio/privacy-security/${name}`;
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', raw]).toString().trim());
  const vol = spawnSync('ffmpeg', ['-v', 'info', '-i', raw, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const mean = Number((vol.match(/mean_volume: (-?[\d.]+) dB/) || [])[1]);
  const max = Number((vol.match(/max_volume: (-?[\d.]+) dB/) || [])[1]);
  const want = t.end - t.start;
  if (Math.abs(dur - want) > 0.1) problems.push(`${id}: ${dur.toFixed(3)} s, expected ${want.toFixed(3)} s`);
  if (!(max > -30) || !(mean > -45)) problems.push(`${id}: silent or near-silent (mean ${mean} dB, max ${max} dB)`);
  report.push(`${id.padEnd(12)} ${dur.toFixed(3)} s (want ${want.toFixed(3)})  mean ${mean} dB  max ${max} dB  ${name}`);
}
Object.assign(manifest, own);
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(report.join('\n'));
console.log(`\n${Object.keys(manifest).length} clips written to public/assets/audio/privacy-security/`);
if (problems.length) { console.error('\nPROBLEMS:\n' + problems.join('\n')); process.exit(1); }
console.log('All clips within 0.1 s of their timestamps, none silent, text matches.');
