#!/usr/bin/env node
// CHANGE ONE HAND-WRITTEN PERSON IN THE DEMO, AND NOBODY ELSE (AA-208).
//
//   node scripts/demo-seed/refresh-person.mjs mk_sb00
//
// play.mjs plays every sample student again, and the Labs deal their options at random, so the sample
// classes' numbers move each time. When base-seed.mjs changed only for someone the bot does not play
// (Rae, mk_sb00), this puts that person's records from base-seed.mjs into the committed seed.json,
// leaves every other record as it is, and marks the seed current so CI keeps it. Use it only when the
// other inputs of needs-reseed.mjs didn't change what the bot's answers look like; else run play.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { baseSeed } from './base-seed.mjs';
import { inputsHash } from './needs-reseed.mjs';

const FILE = new URL('./seed.json', import.meta.url);
const uid = process.argv[2];
const { docs: base, students } = baseSeed();
const mine = ([path]) => path.split('/').some((part) => part === uid || part.endsWith(`_${uid}`));
const fresh = base.filter(mine);
if (!uid || !fresh.length) { console.error('refresh-person: name someone in base-seed.mjs, like mk_sb00'); process.exit(1); }
if (students.some((s) => s[0] === uid)) { console.error(`refresh-person: the bot plays ${uid}, so their answers come from play.mjs`); process.exit(1); }
const seed = JSON.parse(readFileSync(FILE, 'utf8'));
const at = seed.docs.findIndex(mine);
const rest = seed.docs.filter((d) => !mine(d));
rest.splice(at < 0 ? rest.length : at, 0, ...fresh);
writeFileSync(FILE, JSON.stringify({ ...seed, inputs: inputsHash(), docs: rest }));
console.log(`refresh-person: ${fresh.length} records for ${uid}; ${rest.length - fresh.length} others left as they were`);
