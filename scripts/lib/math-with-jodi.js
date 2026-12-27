// Math with Jodi's lessons and question makers, read in Node the way the page runs them: its plain scripts share one
// scope, in the order index.html loads them (js/app.js, js/site.js and js/live.js need a browser and are left out).
// Used by the kid-safe check, the math checks (scripts/math-with-jodi/) and tests/math-with-jodi.test.mjs.
'use strict';
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', '..', 'public', 'jsh', 'math-with-jodi');
const files = [...fs.readFileSync(path.join(DIR, 'index.html'), 'utf8').matchAll(/src="\/jsh\/math-with-jodi\/js\/([a-z0-9]+)\.js[^"]*"/g)].map((m) => m[1]).filter((f) => !['app', 'site', 'live'].includes(f));
const src = files.map((f) => fs.readFileSync(path.join(DIR, 'js', `${f}.js`), 'utf8')).join('\n');
module.exports = new Function('module', `${src}\nreturn { G, H, V, A, MODS, LEVELS };`)(undefined);
module.exports.files = files;
module.exports.DIR = DIR;
// A line as a student reads it.
module.exports.s = (x) => String(x).replace(/<sup>/g, '^').replace(/<\/sup>/g, '').replace(/<sub>/g, '_').replace(/<br>/g, ' / ').replace(/<svg.*?<\/svg>/gs, '[svg]').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
