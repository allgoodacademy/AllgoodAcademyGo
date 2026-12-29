// GC2 (AA-149): the content hash a module's Classroom post was written against.
//
// Every shareable registry row carries `shareCopy: { what, lookFor, shareQuestion, reviewedFor }`
// (docs/share-copy-standard.md). `reviewedFor` is this hash of the module's own page folder at the
// time the copy was last read against it. When the folder changes, the hash changes, and
// scripts/check-modules.js WARNS (it never fails on this) so the team re-reads the copy.
//
//   node scripts/share-copy.js --list            every post, as Google's share window will get it
//   node scripts/share-copy.js --stamp <id>...   record the current hash after re-reading the copy
//
// What is hashed: every text file under public<url> (html, js, mjs, json, css, vtt, md), by
// path and content, sorted. Not hashed: images, audio, video (copy doesn't describe pixels), and
// the `?v=<hash>` cache-busting stamps (scripts/stamp-asset-versions.js rewrites those whenever a
// SHARED script changes; that is not a change to the lesson). The generated site menu isn't hashed either
// (AA-264): it is the same on every page, and a menu change is not a reason to re-read every post.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TEXT = /\.(html|js|mjs|json|css|vtt|md)$/i;
const PREFIX = 'sha256:';
/** The parts of a page nobody wrote for this lesson: cache stamps and the generated site menu. */
const ownText = (src) => src.replace(/\?v=[0-9A-Za-z_-]+/g, '?v=')
  .replace(/<!-- BEGIN GENERATED (NAV|FOOTER) -->[\s\S]*?<!-- END GENERATED \1 -->/g, '');
const HASH_RE = /^sha256:[0-9a-f]{12}$/;

/** Can a teacher share this row? Live, listed, with a page (the dashboard catalog's own rule). */
const isShareable = (m) => !!(m && m.url && !m.retired && !m.hidden);

function filesUnder(abs) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (TEXT.test(e.name)) out.push(p);
    }
  };
  walk(abs);
  return out;
}

/** The row's content hash ('sha256:' + 12 hex), or null when its page folder is missing. */
function contentHash(root, row) {
  if (!row || !row.url) return null;
  const dir = path.join(root, 'public', row.url);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return null;
  const h = crypto.createHash('sha256');
  // Not a page inside it that is another module's own (Español Unit 2 is inside Unit 1's folder).
  const reg = path.join(root, 'public/data/modules-registry.json');
  const inside = (fs.existsSync(reg) ? JSON.parse(fs.readFileSync(reg, 'utf8')).modules : [])
    .filter((m) => m.url && m.url !== row.url && m.url.startsWith(row.url)).map((m) => path.join(root, 'public', m.url));
  for (const f of filesUnder(dir).filter((x) => !inside.some((d) => x.startsWith(d)))) {
    const rel = path.relative(dir, f).split(path.sep).join('/');
    const src = ownText(fs.readFileSync(f, 'utf8'));
    h.update(`${rel}\n${src}\n\0`);
  }
  return PREFIX + h.digest('hex').slice(0, 12);
}

module.exports = { contentHash, isShareable, HASH_RE };
