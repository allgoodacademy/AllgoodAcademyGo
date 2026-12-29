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
    // The Skills Lab's own levels screen (AA-166).
    'Clear my badges': 'public/jsh/skills-labs/start-it-plan-it-finish-it/index.html',
    // Math with Jodi's reports in Insider (MJ1, AA-227).
    'Load math questions': 'public/insider/index.html',
    'Open this question': 'public/insider/index.html',
    // La Habana's live board (AA-267).
    'Skip to the vote': 'public/espanol/la-habana/live.js',
    'Teach Week 1 live': 'public/espanol/nivel-1/index.html',
    'Say it in Spanish': 'public/espanol/nivel-1/unidad-2/js/app.js',
    '¡Hola!': 'public/espanol/nivel-1/index.html',
    'Números y fechas': 'public/espanol/nivel-1/unidad-2/index.html',
    'Say it to a person': 'public/espanol/nivel-1/js/live.js',
    'Let them practice alone': 'public/espanol/nivel-1/js/live.js',
    // Insider's own screens (the Insider entries and the deletion procedure). The five sections
    // since AA-72; the pages under Ops; and the buttons the entries name.
    Today: 'public/insider/index.html',
    Learning: 'public/insider/index.html',
    Growth: 'public/insider/index.html',
    People: 'public/insider/index.html',
    Ops: 'public/insider/index.html',
    // A teacher's Contact history and People's Last contact (CH1, AA-184).
    'Contact history': 'public/insider/index.html',
    'Log a contact': 'public/insider/index.html',
    'Last contact': 'public/insider/index.html',
    'Not contacted yet': 'public/insider/index.html',
    // Growth's sub-tabs (AA-99; Blog since RT1).
    Channels: 'public/insider/index.html',
    TPT: 'public/insider/index.html',
    Blog: 'public/insider/index.html',
    Classes: 'public/insider/index.html',
    // Sources' landing lead table (AA-174).
    'Landing lead': 'public/insider/index.html',
    // MH1 (AA-138): Growth's Happy path tab.
    'Happy path': 'public/insider/index.html',
    Joined: 'public/insider/index.html',
    'Visits · 30d': 'public/insider/index.html',
    Onboarding: 'public/insider/index.html',
    'Where they are now': 'public/insider/index.html',
    'Data health': 'public/insider/index.html',
    Retention: 'public/insider/index.html',
    Inbox: 'public/insider/index.html',
    Feedback: 'public/insider/index.html',
    Tools: 'public/insider/index.html',
    'Audit log': 'public/insider/index.html',
    Playbook: 'public/insider/index.html',
    Help: 'public/insider/index.html',
    'Help signals': 'public/insider/index.html',
    'UI fix': 'public/insider/index.html',
    'Write help': 'public/insider/index.html',
    'Show test data': 'public/insider/index.html',
    'Needs you': 'public/insider/index.html',
    'Busiest modules': 'public/insider/index.html',
    'New learners': 'public/insider/index.html',
    Learners: 'public/insider/index.html',
    'Time on screen': 'public/insider/index.html',
    'This week': 'public/insider/index.html',
    'All time': 'public/insider/index.html',
    'First tries': 'public/insider/index.html',
    'All tries': 'public/insider/index.html',
    'Who picked': 'public/insider/index.html',
    'Mark as test': 'public/insider/index.html',
    'Log a deletion request': 'public/insider/index.html',
    Delete: 'public/insider/index.html',
    'Switch activity details off': 'public/insider/index.html',   // AA-192
    'Switch activity details on': 'public/insider/index.html',
    'Switch off and delete': 'public/insider/index.html',
    'Delete…': 'public/insider/index.html',
    'Delete class…': 'public/insider/index.html',
    'Delete a class': 'public/insider/index.html',
    'Also delete these students\' data': 'public/insider/index.html',
    'Delete for good': 'public/insider/index.html',
    'Message teachers…': 'public/insider/index.html',
    'Preview (sends nothing)': 'public/insider/index.html',
    Edit: 'public/insider/index.html',
    Preview: 'public/insider/index.html',
    'Preview the backfill': 'public/insider/index.html',
    'Write the backfill': 'public/insider/index.html',
    'Inactive student accounts': 'public/insider/index.html',
    // The public Help Center page
    'Show me': 'public/help/help.js',
    'Policies and privacy': 'public/help/help-data.js',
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
