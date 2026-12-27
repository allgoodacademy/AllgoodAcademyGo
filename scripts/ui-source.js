/* ui-source.js: everything a teacher or student can see (the dashboard: its page and the
 * Showcase that draws it, showcase.js and showcase-teacher.js; Mission Control, whose
 * teacher.js mounts the Class tab's panes; the shared scripts and the nav), as one
 * searchable string. Since SC4 (AA-61) the old dashboard's markup is gone from it, so a
 * label that only the old dashboard had fails the checks. check-help.js and
 * check-playbook.js both ask "is this **bold** label still on the screen?" against it, so a
 * button renamed in the source fails both checks at once. */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const SOURCES = [
    'public/dashboard/index.html',
    'public/dashboard/showcase.js',
    'public/dashboard/showcase-teacher.js',
    'public/dashboard/welcome.js',
    'public/dashboard/welcome-core.js',
    'public/dashboard/nextstep.js',
    'public/dashboard/nextstep-core.js',
    'public/dashboard/focus.js',
    'public/dashboard/focus-core.js',
    'public/dashboard/invite.js',
    'public/dashboard/invite-core.js',
    'public/dashboard/restart.js',
    'public/dashboard/restart-core.js',
    'public/mission-control/index.html',
    ...fs.readdirSync(path.join(root, 'public/mission-control')).filter((f) => f.endsWith('.js')).map((f) => 'public/mission-control/' + f),
    ...fs.readdirSync(path.join(root, 'public/js')).filter((f) => f.endsWith('.js')).map((f) => 'public/js/' + f),
    'public/jsh/math-with-jodi/js/app.js',   // its own Help article names its buttons (AA-227)
    'nav/nav.js',
    'nav/app-bar.js',
];
const haystack = SOURCES.map(read).join('\n');
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"');
const decoded = decode(haystack);
const inText = (text, needle) => text.includes(needle) || decode(text).includes(needle);
const inSource = (needle) => haystack.includes(needle) || decoded.includes(needle);

module.exports = { root, read, SOURCES, haystack, inSource, inText, decode };
