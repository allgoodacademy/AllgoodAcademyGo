#!/usr/bin/env node
// GC2 (AA-149): each lesson's Google Classroom post (docs/share-copy-standard.md).
//   node scripts/share-copy.js --list             print every shareable module's post, exactly as
//                                                 Google's share window gets it (for sign-off)
//   node scripts/share-copy.js --list --md        the same, as Markdown (for a PR description)
//   node scripts/share-copy.js --stamp <id>...    after re-reading a module's copy against its
//                                                 changed page: record the page's current hash in
//                                                 its shareCopy.reviewedFor (then run
//                                                 `node scripts/sync-functions-shared.js`)
//   node scripts/share-copy.js --stamp --all      the same for every shareable module
// scripts/check-modules.js fails a shareable row with no shareCopy and warns on a stale hash.
'use strict';
const fs = require('fs');
const path = require('path');
const { contentHash, isShareable } = require('./lib/share-copy.js');

const root = path.join(__dirname, '..');
const REG = path.join(root, 'public/data/modules-registry.json');
const args = process.argv.slice(2);

async function list(md) {
  const { shareBody, wordCount } = await import('../public/js/gc-share.js');
  const reg = JSON.parse(fs.readFileSync(REG, 'utf8')).modules;
  const cat = JSON.parse(fs.readFileSync(path.join(root, 'public/data/skills.json'), 'utf8'));
  for (const m of reg.filter(isShareable)) {
    const body = shareBody(m, cat);
    const stale = m.shareCopy && m.shareCopy.reviewedFor !== contentHash(root, m) ? ' (page changed since review)' : '';
    if (md) console.log(`**${m.name}** (\`${m.id}\`, ${m.type}, ${wordCount(body)} words)${stale}\n\n${body.split('\n').map((l) => `> ${l}`).join('<br>\n')}\n`);
    else console.log(`=== ${m.id} (${m.type}, ${wordCount(body)} words)${stale}\n${body}\n`);
  }
}

function stamp(ids) {
  let src = fs.readFileSync(REG, 'utf8');
  const reg = JSON.parse(src).modules;
  const want = ids.includes('--all') ? reg.filter((m) => isShareable(m) && m.shareCopy).map((m) => m.id) : ids;
  let bad = 0;
  for (const id of want) {
    const m = reg.find((x) => x.id === id);
    if (!m || !m.shareCopy) { console.error(`✗ ${id}: no such row with a shareCopy`); bad++; continue; }
    const h = contentHash(root, m);
    if (!h) { console.error(`✗ ${id}: its page folder public${m.url} is missing`); bad++; continue; }
    // The row's shareCopy sits on one line: replace its reviewedFor in place, keeping the file's layout.
    const re = new RegExp(`("id": "${id}",\\n\\s*"name": .*,\\n\\s*"shareCopy": \\{.*"reviewedFor": ")[^"]*(")`);
    if (!re.test(src)) { console.error(`✗ ${id}: couldn't find its one-line shareCopy just after "name"`); bad++; continue; }
    src = src.replace(re, `$1${h}$2`);
    console.log(`${id}: reviewedFor ${m.shareCopy.reviewedFor} -> ${h}`);
  }
  JSON.parse(src);
  fs.writeFileSync(REG, src);
  return bad;
}

if (args[0] === '--list') list(args.includes('--md'));
else if (args[0] === '--stamp' && args.length > 1) process.exit(stamp(args.slice(1)) ? 1 : 0);
else { console.error('usage: node scripts/share-copy.js --list [--md] | --stamp <id>... | --stamp --all'); process.exit(2); }
