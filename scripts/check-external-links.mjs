#!/usr/bin/env node
// Weekly source-link check (AA-85). REPORT ONLY: this never fails a PR or a deploy.
//
// Why: The Dig credited two sources whose pages had gone dead (USGS's FAQ and an AMNH
// trilobite page). They had been "checked" against a cached copy, so nobody saw the
// "Oops!" / "Page not found" a student would see. This opens every external link the
// way a browser does and says which ones are dead.
//
// What it reads: every external http(s) link in the page markup and inline script strings
// of the student folders below (HTML, JS and JSON files; images, audio and fonts skipped).
//
// What it flags:
//   dead           a final status of 400 or above (after redirects), or a soft 404: a 200 whose
//                  <title> or first <h1> says "not found", "oops", "page not found" or "404";
//                  or a host that doesn't exist (DNS).
//   couldn't check 403 / 429 / 999 or a redirect to a log-in page (sites that turn robots away),
//                  timeouts and other network errors.
//                  Listed separately; never counted as dead.
//
// Usage:
//   npm run check:links                     prints a Markdown report
//   node scripts/check-external-links.mjs --report=out.md --json=out.json
//   node scripts/check-external-links.mjs --list      only list the links, fetch nothing
//
// It always exits 0 once the report is written (the workflow decides what to do with it).
// Behind a proxy (HTTPS_PROXY) it re-runs itself with NODE_USE_ENV_PROXY=1 (Node 22.21+).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FOLDERS = ['public/simulations', 'public/jsh', 'public/educational-games', 'public/espanol'];
const TEXT_EXT = new Set(['.html', '.htm', '.js', '.mjs', '.json']);

// Strings that look like links but are never visited: XML namespaces and the like.
const IGNORE = [
  /^https?:\/\/www\.w3\.org\//i,
  /^https?:\/\/(localhost|127\.0\.0\.1)([:/]|$)/i,
  /^https?:\/\/([a-z0-9-]+\.)*example\.(com|org|net)([:/]|$)/i,
  // Fake address-bar text in mock browsers (e.g. "https://search.web/results"); .web is not a real TLD.
  /^https?:\/\/([a-z0-9-]+\.)+web([:/?#]|$)/i,
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SOFT_404 = /not found|oops|page not found|404/i;
const LOGIN_WALL = /\/(login|signin|sign-in|accounts\/login|authwall|uas\/login)\b/i;
const TIMEOUT_MS = 20000;
const CONCURRENCY = 6;
const MAX_BODY = 512 * 1024;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (TEXT_EXT.has(path.extname(ent.name).toLowerCase())) out.push(p);
  }
  return out;
}

// Pull http(s) URLs out of any text: attributes, inline scripts, JSON values.
// A URL ends at whitespace, a quote, < > ` or a backslash. Trailing punctuation is trimmed.
export function extractLinks(text) {
  const found = new Set();
  const re = /https?:\/\/[^\s"'<>`\\]+/g;
  let m;
  while ((m = re.exec(text))) {
    let url = m[0].replace(/&amp;/g, '&');
    // Trim trailing punctuation; keep a ")" only while it closes a "(" inside the URL
    // (e.g. wiki/Foo_(bar)).
    for (;;) {
      if (/[.,;:!?\]}]$/.test(url)) { url = url.slice(0, -1); continue; }
      if (url.endsWith(')') && (url.match(/\)/g) || []).length > (url.match(/\(/g) || []).length) { url = url.slice(0, -1); continue; }
      break;
    }
    if (/\$\{|\+$/.test(url)) continue;          // built at run time: not a fixed link
    if (!/^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(url)) continue;
    if (IGNORE.some((r) => r.test(url))) continue;
    found.add(url);
  }
  return [...found];
}

export function collect(root = ROOT, folders = FOLDERS) {
  const pagesByUrl = new Map();
  for (const f of folders) {
    for (const file of walk(path.join(root, f))) {
      const rel = path.relative(root, file).split(path.sep).join('/');
      for (const url of extractLinks(fs.readFileSync(file, 'utf8'))) {
        if (!pagesByUrl.has(url)) pagesByUrl.set(url, new Set());
        pagesByUrl.get(url).add(rel);
      }
    }
  }
  return pagesByUrl;
}

function firstMatch(html, re) {
  const m = html.match(re);
  return m ? m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
}

export function softNotFound(html) {
  const title = firstMatch(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1 = firstMatch(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (title && SOFT_404.test(title)) return `page title says "${title}"`;
  if (h1 && SOFT_404.test(h1)) return `first heading says "${h1}"`;
  return '';
}

async function readSome(res) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks = []; let size = 0;
  try {
    while (size < MAX_BODY) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); size += value.length;
    }
  } finally { reader.cancel().catch(() => {}); }
  return Buffer.concat(chunks).toString('utf8');
}

export async function checkUrl(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    const final = res.url && res.url !== url ? res.url : '';
    // 403 / 429, and LinkedIn's non-standard 999, are how sites turn robots away.
    if (res.status === 403 || res.status === 429 || res.status === 999) {
      res.body?.cancel().catch(() => {});
      return { verdict: 'unchecked', status: res.status, final, why: `${res.status} (the site turns automated visitors away)` };
    }
    // Social sites send a robot to their log-in page (Facebook then answers 400 there).
    if (final && LOGIN_WALL.test(new URL(final).pathname)) {
      res.body?.cancel().catch(() => {});
      return { verdict: 'unchecked', status: res.status, final, why: `sent to a log-in page (HTTP ${res.status})` };
    }
    if (res.status >= 400) {
      res.body?.cancel().catch(() => {});
      return { verdict: 'dead', status: res.status, final, why: `HTTP ${res.status}` };
    }
    const type = res.headers.get('content-type') || '';
    if (/html/i.test(type)) {
      const why = softNotFound(await readSome(res));
      if (why) return { verdict: 'dead', status: res.status, final, why: `soft 404: ${why}` };
    } else {
      res.body?.cancel().catch(() => {});
    }
    return { verdict: 'ok', status: res.status, final, why: '' };
  } catch (err) {
    const code = err?.cause?.code || err?.code || '';
    if (code === 'ENOTFOUND') return { verdict: 'dead', status: 0, final: '', why: 'the host does not exist (DNS)' };
    const why = err?.name === 'AbortError' ? `no answer in ${TIMEOUT_MS / 1000} s` : `network error${code ? ` (${code})` : ''}: ${err?.cause?.message || err?.message || err}`;
    return { verdict: 'unchecked', status: 0, final: '', why };
  } finally {
    clearTimeout(timer);
  }
}

async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

export function toMarkdown(results, { date = new Date().toISOString().slice(0, 10) } = {}) {
  const dead = results.filter((r) => r.verdict === 'dead');
  const unchecked = results.filter((r) => r.verdict === 'unchecked');
  const ok = results.filter((r) => r.verdict === 'ok');
  const L = [];
  L.push(`Source-link check, ${date}: ${results.length} external links in ${FOLDERS.map((f) => '`' + f + '/`').join(', ')}.`);
  L.push('');
  L.push(`- **Dead: ${dead.length}**`);
  L.push(`- Couldn't check: ${unchecked.length} (not counted as dead)`);
  L.push(`- Fine: ${ok.length}`);
  const row = (r) => {
    const pages = [...r.pages].sort().map((p) => '`' + p + '`').join(', ');
    const fin = r.final ? ` → ${r.final}` : '';
    return `| ${pages} | ${r.url}${fin} | ${r.why.replace(/\|/g, '\\|')} |`;
  };
  if (dead.length) {
    L.push('', '## Dead links', '', '| Page | Link | What was wrong |', '|---|---|---|', ...dead.map(row));
  }
  if (unchecked.length) {
    L.push('', "## Couldn't check", '', 'These sites refused or didn\'t answer an automated visit. Open them in a browser before calling them dead.', '',
      '| Page | Link | What happened |', '|---|---|---|', ...unchecked.map(row));
  }
  L.push('', '_Report only: `scripts/check-external-links.mjs` (weekly, `.github/workflows/external-links.yml`). It never blocks a PR or a deploy._');
  return L.join('\n') + '\n';
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=');
    return [k, v.length ? v.join('=') : true];
  }));
  const map = collect();
  const urls = [...map.keys()].sort();
  if (args.list) {
    for (const u of urls) console.log(`${u}\t${[...map.get(u)].join(', ')}`);
    return;
  }
  console.error(`Checking ${urls.length} external links…`);
  const results = await pool(urls, CONCURRENCY, async (url) => ({ url, pages: map.get(url), ...(await checkUrl(url)) }));
  const md = toMarkdown(results);
  if (args.report) fs.writeFileSync(args.report, md);
  if (args.json) {
    const dead = results.filter((r) => r.verdict === 'dead').length;
    const unchecked = results.filter((r) => r.verdict === 'unchecked').length;
    fs.writeFileSync(args.json, JSON.stringify({ total: results.length, dead, unchecked,
      results: results.map((r) => ({ ...r, pages: [...r.pages] })) }, null, 2));
  }
  process.stdout.write(md);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Node's fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY is set at start-up, so behind
  // a proxy (cloud sessions) re-run this script once with it set.
  if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
    const { spawnSync } = await import('node:child_process');
    const r = spawnSync(process.execPath, ['--no-warnings', ...process.argv.slice(1)],
      { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
    process.exit(r.status ?? 1);
  }
  main().catch((err) => { console.error(err); process.exit(1); });
}
