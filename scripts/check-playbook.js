#!/usr/bin/env node
/* check-playbook.js: keeps the Insider Playbook (docs/playbook/) from going stale (AA-33,
 * storyboard claude/playbook-storyboard-v1.0.md, "Keeping it from going stale").
 *
 * Fails when an entry:
 *   - is missing front matter, or a required section, or has them out of order
 *     (the parser is scripts/build-playbook.js, the same one that builds what Insider shows);
 *   - links a Help article id that public/help/help-data.js doesn't have;
 *   - names a **bold** UI label that no longer exists in the dashboard / Mission Control source
 *     (scripts/ui-source.js, the same source check-help.js reads). Labels that live on another
 *     surface are listed in OTHER_SURFACES below, each checked against that surface's own file;
 *   - types a price anywhere but the billing policy (the one place prices live);
 *   - embeds an image or a video (text only: screenshots and videos go stale).
 *
 * Run: node scripts/check-playbook.js   (CI: .github/workflows/module-registry-check.yml)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { compile } = require('./build-playbook');
const { read, inSource, inText } = require('./ui-source');

let failures = 0;
const fail = (msg) => { failures += 1; console.error('✗ ' + msg); };

// Labels that are real but don't live on the dashboard or in Mission Control. Each maps to the
// file that must still contain it, or to null for a surface outside this repo (TPT, Stripe).
// Keep this short: anything a teacher or student clicks belongs in the main source.
const OTHER_SURFACES = {
    // Insider's own pages (the Insider guide and the deletion procedure)
    Overview: 'public/insider/index.html',
    Users: 'public/insider/index.html',
    Courses: 'public/insider/index.html',
    Games: 'public/insider/index.html',
    Simulations: 'public/insider/index.html',
    Español: 'public/insider/index.html',
    Help: 'public/insider/index.html',
    Sources: 'public/insider/index.html',
    Channels: 'public/insider/index.html',
    Teachers: 'public/insider/index.html',
    Learning: 'public/insider/index.html',
    Classrooms: 'public/insider/index.html',
    Inbox: 'public/insider/index.html',
    Feedback: 'public/insider/index.html',
    'Delete a class': 'public/insider/index.html',
    Tools: 'public/insider/index.html',
    Playbook: 'public/insider/index.html',
    'Help signals': 'public/insider/index.html',
    'UI fix': 'public/insider/index.html',
    'Write help': 'public/insider/index.html',
    'Show test data': 'public/insider/index.html',
    "Delete user's data": 'public/insider/index.html',
    'Delete for good': 'public/insider/index.html',
    // The public Help Center page
    'Show me': 'public/help/help.js',
};

const HELP_IDS = (() => {
    const src = read('public/help/help-data.js').replace(/^export const /gm, 'const ') + '\n;ARTICLES;';
    return new Set(vm.runInNewContext(src, {}).map((a) => a.id));
})();

const { entries, problems } = compile();
problems.forEach(fail);

const PRICE_HOME = 'docs/playbook/policies/billing.md';
for (const e of entries) {
    if (e.help && !HELP_IDS.has(e.help)) fail(`${e.file}: help "${e.help}" isn't a Help Center article (public/help/help-data.js has ${[...HELP_IDS].join(', ')})`);

    const raw = fs.readFileSync(path.join(__dirname, '..', e.file), 'utf8');
    // The reply is plain text for an email: bold there would paste as asterisks.
    if (e.reply && /\*\*/.test(e.reply)) fail(`${e.file}: "Reply to a customer" has **bold**, which would paste into an email as asterisks`);
    for (const m of raw.matchAll(/\*\*(.+?)\*\*/g)) {
        const label = m[1];
        if (Object.prototype.hasOwnProperty.call(OTHER_SURFACES, label)) {
            const where = OTHER_SURFACES[label];
            if (where && !inText(read(where), label)) fail(`${e.file}: **${label}** isn't in ${where} any more. Update the entry (and OTHER_SURFACES in scripts/check-playbook.js).`);
            continue;
        }
        if (!inSource(label)) fail(`${e.file}: **${label}** isn't on the dashboard or in Mission Control any more (no source contains it). Use the label exactly as it is on screen, or, if it lives on another surface, add it to OTHER_SURFACES in scripts/check-playbook.js.`);
    }
    if (e.file !== PRICE_HOME && /[$€£]\s?\d/.test(raw)) fail(`${e.file}: types a price. Prices live only in ${PRICE_HOME}; point to the Pro page or that policy instead.`);
    if (/!\[|<img\b|<video\b|<iframe\b|youtube\.com|youtu\.be|vimeo\.com|loom\.com/i.test(raw)) fail(`${e.file}: embeds an image or a video. Playbook entries are text only.`);
}

if (failures) { console.error(`\ncheck-playbook: ${failures} problem(s).`); process.exit(1); }
console.log(`check-playbook: OK — ${entries.length} entries, every section, Help link and bold label checks out.`);
