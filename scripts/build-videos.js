#!/usr/bin/env node
// Writes the Watch + Answer video pages from the registry and each video's watch.json (AA-129, WA1,
// 2026-12-19).
//
//   node scripts/build-videos.js          # write every video page
//   node scripts/build-videos.js --check  # fail if a page differs from what this would write (npm test)
//
// A video is a registry row of type 'video' with `series: { id, name, episode }` and a url
// /videos/<series>/<episode-slug>/. Beside the page sit watch.json (stops, chapters, sources; schema 1),
// video.mp4, captions.en.vtt and poster.jpg. The page is thin: its markup, the standard player
// (/js/video-player.js), the shared rules (/js/watch-core.js) and the page logic (/js/watch-answer.js),
// plus two things baked in from the data so they read without JavaScript and for search: the chapter
// list and the transcript (the captions file's text, one paragraph per chapter).
// So a new video is its media folder, a registry row and a thumb, then `npm run build:videos`.
// docs/videos.md walks through it.
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const CHECK = process.argv.includes('--check');
const W = require(path.join(root, 'public/js/watch-core.js'));
const { renderNav } = require(path.join(root, 'nav/nav.js'));
const REG = JSON.parse(fs.readFileSync(path.join(root, 'public/data/modules-registry.json'), 'utf8')).modules;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const problems = [];
const wrote = [];

function out(rel, text) {
  const file = path.join(root, rel);
  const have = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (have === text) return;
  if (CHECK) { problems.push(`${rel} is out of date: run npm run build:videos`); return; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  wrote.push(rel);
}

// The transcript: every caption's text, a paragraph per chapter, each stamped with its chapter's time.
function transcript(w, vtt) {
  const cues = W.parseVtt(vtt);
  const chaps = (w.chapters && w.chapters.length ? w.chapters : [{ t: 0, label: '' }]).slice().sort((a, b) => a.t - b.t);
  const paras = chaps.map((c) => ({ c, text: [] }));
  for (const q of cues) {
    let k = 0;
    for (let i = 0; i < chaps.length; i++) if (q.start + 0.05 >= chaps[i].t) k = i;
    paras[k].text.push(q.text.replace(/\s*\n\s*/g, ' '));
  }
  return paras.filter((p) => p.text.length).map((p) => `<h3>${esc(p.c.label || 'Transcript')}</h3>\n<p><span class="ts">${W.fmtTime(p.c.t)}</span>${esc(p.text.join(' '))}</p>`).join('\n');
}

const videos = REG.filter((m) => m.type === 'video' && !m.retired);
for (const m of videos) {
  const dir = path.join('public', m.url);
  let w = null;
  try { w = JSON.parse(fs.readFileSync(path.join(root, dir, 'watch.json'), 'utf8')); } catch (e) { problems.push(`${dir}watch.json: missing or not valid JSON`); continue; }
  const cap = ((w.media && w.media.captions) || []).find((c) => c.default) || ((w.media && w.media.captions) || [])[0];
  let vtt = '';
  try { vtt = fs.readFileSync(path.join(root, dir, cap.src), 'utf8'); } catch (e) { problems.push(`${dir}: no captions file to build the transcript from`); continue; }
  const s = m.series || {};
  const title = m.name;
  const desc = `${m.blurb} A ${m.durationMinutes}-minute video from ${s.name}, with ${w.stops.length} stops to think and answer. Captions and a transcript included.`;
  const mins = `${m.durationMinutes} min`;
  const chapters = (w.chapters || []).map((c) => `<li><button type="button" data-chap-at="${c.t}"><span class="t">${W.fmtTime(c.t)}</span><span>${esc(c.label)}</span></button></li>`).join('\n');
  const sources = (w.sources || []).map((x) => `<li><a href="${esc(x.url)}" rel="noopener" target="_blank">${esc(x.label)}<span class="vp-sr"> (opens in a new tab)</span></a></li>`).join('\n');
  const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · ${esc(s.name)} · Allgood Academy</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="https://allgoodacademy.com${m.url}">
<meta property="og:type" content="video.other">
<meta property="og:title" content="${esc(title)} · Allgood Academy">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="https://allgoodacademy.com${m.url}">
<meta property="og:image" content="https://allgoodacademy.com${m.url}${esc(w.media.poster)}">
<link rel="stylesheet" href="/assets/css/design-tokens.css">
<link rel="stylesheet" href="/assets/css/fonts.css">
<link rel="stylesheet" href="/assets/css/video-player-v1.css">
<script src="/js/reduced-motion.js"></script>
<style>.vp-page{--nav-fade:var(--color-dark)}</style>
<script type="module" src="/js/auth-core.js"></script>
<script type="module" src="/js/telemetry.js"></script>
</head>
<body class="vp-page">
<!-- GENERATED by scripts/build-videos.js from ${dir}watch.json and its registry row "${m.id}". Do not edit by hand: change the data and run npm run build:videos (npm test fails a page that drifts). -->
<a class="vp-skip" href="#wa-player">Skip to the video</a>
${renderNav({ slug: 'video', skin: 'light', activity: true })}
<header class="wa-top"><a class="wa-back" href="/#videos">← Videos</a><p class="wa-series">${esc(s.name)} · Episode ${Number(s.episode)}</p></header>
<main class="wa-main" id="wa" data-watch="${m.url}watch.json" data-module="${m.id}" data-game-name="${esc(m.gameNames[0])}">
<h1 class="wa-h">${esc(title)}</h1>
<p class="wa-meta">${mins} · ${w.stops.length} stops · Captions on · <a href="#transcript">Read the transcript</a></p>
<div id="wa-player"></div>
<section class="wa-sec" aria-labelledby="wa-ch-h">
<h2 id="wa-ch-h">Chapters</h2>
<ol class="wa-chaps">
${chapters}
</ol>
</section>
<section class="wa-sec wa-tx" id="transcript" aria-labelledby="wa-tx-h" tabindex="-1">
<h2 id="wa-tx-h">Transcript</h2>
${transcript(w, vtt)}
</section>
${sources ? `<section class="wa-sec" aria-labelledby="wa-src-h">
<h2 id="wa-src-h">Sources</h2>
<ul class="wa-src">
${sources}
</ul>
</section>
` : ''}</main>
<script src="/js/watch-core.js"></script>
<script src="/js/video-player.js"></script>
<script type="module" src="/js/watch-answer.js"></script>
</body>
</html>
`;
  out(path.join(dir, 'index.html'), page);
}

if (problems.length) {
  console.error(problems.map((p) => `  ✗ ${p}`).join('\n'));
  process.exit(1);
}
console.log(CHECK ? `build-videos: ${videos.length} video page(s) up to date` : (wrote.length ? `build-videos: wrote ${wrote.join(', ')}` : 'build-videos: nothing to write'));
