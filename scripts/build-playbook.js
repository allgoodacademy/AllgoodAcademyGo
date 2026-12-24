#!/usr/bin/env node
/* build-playbook.js: compiles the Insider Playbook (docs/playbook/*.md and
 * docs/playbook/policies/*.md) into the one document Insider reads (AA-33).
 *
 * WHERE IT GOES, AND WHY NOT A FILE ON THE SITE
 * Insider's owner check is in the browser (ALLOWED_EMAILS in public/insider/index.html); the
 * page itself, and anything else under public/, is served by Firebase Hosting to anyone who
 * asks. A playbook.json under public/ would be a new public URL. So the compiled Playbook is
 * written to ONE Firestore document, artifacts/allgood-academy/insider/playbook, which the
 * rules let only the admin allowlist read (firestore.rules, rule 19). Insider reads it with
 * getDoc, like the rollup documents. No new backend: CI writes it with the same service
 * account that deploys the rules (.github/workflows/firebase-firestore-rules.yml, on main).
 *
 * Run:
 *   node scripts/build-playbook.js                 parse and print a summary (no writes)
 *   node scripts/build-playbook.js --out FILE      also write the compiled JSON to FILE
 *   node scripts/build-playbook.js --publish       write the Firestore document. Needs
 *       GOOGLE_APPLICATION_CREDENTIALS, or FIRESTORE_EMULATOR_HOST for the emulator.
 *
 * The parser is also what scripts/check-playbook.js checks, so CI and Insider read entries
 * exactly the same way.
 *
 * ENTRY FORMAT (one file per entry; the file name is the id)
 *   ---
 *   id: progress-missing
 *   title: Why isn't a student's progress showing?
 *   type: how | insider | policy
 *   summary: One line for the list.
 *   verified: 2026-11-29
 *   help: lost-progress          (a Help Center article id, or empty)
 *   draft: false
 *   public: false
 *   ---
 *   ## In plain English          required
 *   ## Steps                     optional: a numbered or bulleted list
 *   ## Reply to a customer       optional: plain text, copied exactly as written
 *   ## What's actually happening required
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const DIR = path.join(root, 'docs/playbook');
const DIRS = [DIR, path.join(DIR, 'policies')];

const TYPES = ['how', 'insider', 'policy'];
const FIELDS = ['id', 'title', 'type', 'summary', 'verified', 'help', 'draft', 'public'];
// Optional. `anchor` (AA-35, AA-191): the Help article that is this entry's public version, e.g.
// `anchor: student-data` for /help/#a/student-data. Required when public is true, and it has to be
// one of Help's policy articles (`policy: true` in public/help/help-data.js).
const OPTIONAL_FIELDS = ['anchor'];
const HELP_DATA = 'public/help/help-data.js';
let policyIds = null;
// help-data.js is an ES module for the browser; read its articles without a bundler (as check-help.js does).
function policyArticles() {
    if (!policyIds) {
        const src = fs.readFileSync(path.join(root, HELP_DATA), 'utf8').replace(/^export const /gm, 'const ') + '\n;ARTICLES;';
        policyIds = new Set(vm.runInNewContext(src, {}).filter((a) => a.policy).map((a) => a.id));
    }
    return policyIds;
}
const SECTIONS = [
    { key: 'plain', heading: 'In plain English', required: true },
    { key: 'steps', heading: 'Steps', required: false },
    { key: 'reply', heading: 'Reply to a customer', required: false },
    { key: 'tech', heading: "What's actually happening", required: true },
];
// The order entries are listed in when nobody is searching: how it works, then the Insider
// guide, then policies; inside each, by file name order given here (unlisted files last).
const ORDER = [
    'progress-missing', 'save-progress', 'class-codes', 'assigning', 'free-vs-pro', 'what-we-collect', 'principal-it',
    'deletion-request', 'growth-check', 'where-things-live',
    'insider-guide', 'help-signals',
    'retention', 'deletion', 'privacy', 'accessibility', 'billing',
];

function files() {
    const out = [];
    for (const d of DIRS) {
        if (!fs.existsSync(d)) continue;
        for (const f of fs.readdirSync(d).sort()) {
            if (f.endsWith('.md') && f !== 'README.md') out.push(path.join(d, f));
        }
    }
    return out;
}

// Parse one file. Returns { entry, problems } — problems are strings; an entry with
// problems is still returned as far as it could be read, so the check can list them all.
function parse(file) {
    const rel = path.relative(root, file);
    const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const problems = [];
    const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(src);
    if (!m) return { entry: null, problems: [`${rel}: no front matter (a block between two --- lines at the top)`] };

    const fm = {};
    for (const line of m[1].split('\n')) {
        if (!line.trim()) continue;
        const kv = /^([a-z]+):\s?(.*)$/.exec(line);
        if (!kv) { problems.push(`${rel}: front matter line "${line}" isn't "key: value"`); continue; }
        // A value may be quoted (needed when it holds a colon): "Policy: deletion requests".
        fm[kv[1]] = kv[2].trim().replace(/^"(.*)"$/, '$1');
    }
    for (const k of FIELDS) if (!(k in fm)) problems.push(`${rel}: front matter is missing "${k}"`);
    for (const k of Object.keys(fm)) if (!FIELDS.includes(k) && !OPTIONAL_FIELDS.includes(k)) problems.push(`${rel}: unknown front matter "${k}"`);

    const bool = (k) => {
        if (fm[k] === 'true') return true;
        if (fm[k] === 'false' || fm[k] === undefined) return false;
        problems.push(`${rel}: "${k}" must be true or false, not "${fm[k]}"`);
        return false;
    };
    const base = path.basename(file, '.md');
    if (fm.id !== undefined && fm.id !== base && fm.id !== `pol-${base}`) problems.push(`${rel}: id "${fm.id}" should match the file name ("${base}"${file.includes('/policies/') ? ` or "pol-${base}"` : ''})`);
    if (fm.id !== undefined && !/^[a-z0-9-]+$/.test(fm.id)) problems.push(`${rel}: id "${fm.id}" must be lowercase letters, digits and dashes`);
    if (fm.type !== undefined && !TYPES.includes(fm.type)) problems.push(`${rel}: type "${fm.type}" must be one of ${TYPES.join(', ')}`);
    if (fm.type === 'policy' && !file.includes(`${path.sep}policies${path.sep}`)) problems.push(`${rel}: policies live in docs/playbook/policies/`);
    if (fm.verified !== undefined) {
        const ok = /^\d{4}-\d{2}-\d{2}$/.test(fm.verified) && !Number.isNaN(Date.parse(fm.verified + 'T00:00:00Z'));
        if (!ok) problems.push(`${rel}: verified "${fm.verified}" must be a date, YYYY-MM-DD`);
    }
    if (fm.help !== undefined && fm.help !== '' && !/^[a-z0-9-]+$/.test(fm.help)) problems.push(`${rel}: help "${fm.help}" must be a Help article id or empty`);
    for (const k of ['title', 'summary']) if (fm[k] === '') problems.push(`${rel}: "${k}" is empty`);

    // Sections: "## Heading" lines split the body. Anything before the first is an error.
    const body = m[2];
    const parts = body.split(/^## /m);
    if (parts[0].trim()) problems.push(`${rel}: text before the first "## " section`);
    const got = {};
    const seen = [];
    for (const part of parts.slice(1)) {
        const nl = part.indexOf('\n');
        const heading = (nl < 0 ? part : part.slice(0, nl)).trim();
        const text = (nl < 0 ? '' : part.slice(nl + 1)).trim();
        const s = SECTIONS.find((x) => x.heading === heading);
        if (!s) { problems.push(`${rel}: unknown section "## ${heading}" (allowed: ${SECTIONS.map((x) => x.heading).join(', ')})`); continue; }
        if (got[s.key] !== undefined) problems.push(`${rel}: "## ${heading}" appears twice`);
        if (!text) problems.push(`${rel}: "## ${heading}" is empty`);
        got[s.key] = text;
        seen.push(SECTIONS.indexOf(s));
    }
    for (const s of SECTIONS) if (s.required && got[s.key] === undefined) problems.push(`${rel}: missing the "## ${s.heading}" section`);
    if (seen.some((v, i) => i && v < seen[i - 1])) problems.push(`${rel}: sections are out of order (they go ${SECTIONS.map((x) => x.heading).join(', ')})`);

    let steps = null;
    if (got.steps !== undefined) {
        steps = [];
        for (const line of got.steps.split('\n')) {
            const li = /^\s*(?:\d+\.|[-*])\s+(.*)$/.exec(line);
            if (li) steps.push(li[1].trim());
            else if (line.trim() && steps.length) steps[steps.length - 1] += ' ' + line.trim();
            else if (line.trim()) problems.push(`${rel}: "## Steps" must be a list (each line starts with "1." or "-")`);
        }
    }
    const draft = bool('draft');
    if (draft && got.reply !== undefined) problems.push(`${rel}: a draft can't have a "## Reply to a customer" (nobody should send it yet)`);

    // The public version, if there is one: /help/#a/<anchor>.
    const isPublic = bool('public');
    let publicUrl = null;
    if (isPublic && !fm.anchor) problems.push(`${rel}: public is true, so it needs "anchor: <a policy article id in Help>"`);
    if (!isPublic && fm.anchor) problems.push(`${rel}: "anchor" only goes with public: true`);
    if (isPublic && fm.anchor) {
        if (!policyArticles().has(fm.anchor)) problems.push(`${rel}: anchor "${fm.anchor}" isn't a policy article in ${HELP_DATA}`);
        else publicUrl = `/help/#a/${fm.anchor}`;
    }

    const entry = {
        id: fm.id, title: fm.title, type: fm.type, summary: fm.summary, verified: fm.verified,
        help: fm.help || null, draft, public: isPublic, publicUrl,
        // Paragraphs keep their blank-line breaks; single newlines inside a paragraph are joined.
        plain: (got.plain || '').split(/\n{2,}/).map((p) => p.replace(/\n/g, ' ')).join('\n\n'),
        steps,
        // Copied into an email exactly as written: line breaks are kept.
        reply: got.reply === undefined ? null : got.reply,
        tech: (got.tech || '').split(/\n{2,}/).map((p) => p.replace(/\n/g, ' ')).join('\n\n'),
        file: path.relative(root, file).split(path.sep).join('/'),
    };
    return { entry, problems };
}

function compile() {
    const results = files().map(parse);
    const problems = results.flatMap((r) => r.problems);
    const entries = results.map((r) => r.entry).filter(Boolean);
    const ids = new Set();
    for (const e of entries) {
        if (ids.has(e.id)) problems.push(`${e.file}: duplicate id "${e.id}"`);
        ids.add(e.id);
    }
    const rank = (e) => {
        const i = ORDER.indexOf(path.basename(e.file, '.md'));
        return TYPES.indexOf(e.type) * 1000 + (i < 0 ? 999 : i);
    };
    entries.sort((a, b) => rank(a) - rank(b) || a.file.localeCompare(b.file));
    return { entries, problems };
}

async function publish(doc) {
    const { initializeApp, applicationDefault } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const projectId = process.env.GCLOUD_PROJECT || 'allgood-academy';
    initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId } : { credential: applicationDefault(), projectId });
    await getFirestore().doc('artifacts/allgood-academy/insider/playbook').set(doc);
}

if (require.main === module) {
    (async () => {
        const args = process.argv.slice(2);
        const { entries, problems } = compile();
        if (problems.length) {
            problems.forEach((p) => console.error('✗ ' + p));
            console.error(`\nbuild-playbook: ${problems.length} problem(s). Nothing was written.`);
            process.exit(1);
        }
        let commit = process.env.GITHUB_SHA || '';
        if (!commit) { try { commit = require('child_process').execSync('git rev-parse HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { /* not a checkout */ } }
        const doc = { version: 1, builtAt: new Date().toISOString(), commit: commit.slice(0, 12), entries };
        const size = Buffer.byteLength(JSON.stringify(doc));
        // A Firestore document holds at most 1 MiB. Stop well short of it.
        if (size > 800 * 1024) { console.error(`build-playbook: the compiled Playbook is ${Math.round(size / 1024)} KB, too close to Firestore's 1 MiB document limit.`); process.exit(1); }
        const outAt = args.indexOf('--out');
        if (outAt >= 0) { fs.writeFileSync(args[outAt + 1], JSON.stringify(doc, null, 2) + '\n'); console.log(`Wrote ${args[outAt + 1]}`); }
        if (args.includes('--publish')) {
            await publish(doc);
            console.log(`Published ${entries.length} Playbook entries (${Math.round(size / 1024)} KB) to artifacts/allgood-academy/insider/playbook${process.env.FIRESTORE_EMULATOR_HOST ? ' on the emulator' : ''}.`);
        } else {
            console.log(`build-playbook: ${entries.length} entries, ${Math.round(size / 1024)} KB. Add --publish to write them to Firestore.`);
        }
    })().catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { compile, parse, SECTIONS, TYPES, FIELDS };
