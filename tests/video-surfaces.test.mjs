// Watch + Answer videos (AA-129, WA1) on every surface that reads them, without a browser:
// the registry rows and generated pages, Mission Control's catalog, status and class report
// (derive.js), the Insider rollup (functions/rollups.js compute), the assignment's mode, the
// event allowlist and the Help article.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
    buildCatalog, assignmentSummary, itemFromRegistry, itemStatus, videoProgress, drillVideo, drillFor,
} from '../public/mission-control/derive.js';

const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const REG = JSON.parse(read('public/data/modules-registry.json')).modules;
const VIDEOS = REG.filter((m) => m.type === 'video');
const EP2 = VIDEOS.find((m) => m.id === 'wybdt-ep2');
const W2 = JSON.parse(read('public/videos/why-your-brain/why-you-forget-what-you-studied/watch.json'));

test('the first series is in the registry: two episodes, present, with internal skill tags', () => {
    assert.deepEqual(VIDEOS.map((m) => m.id), ['wybdt-ep1', 'wybdt-ep2']);
    for (const m of VIDEOS) {
        assert.equal(m.series.id, 'why-your-brain');
        assert.equal(m.series.name, 'Why Your Brain Does That');
        assert.equal(m.present, true);
        assert.equal(m.stream, 'video');
        assert.equal(m.mastery, null);
        assert.ok(m.skillTags.length >= 1);
        assert.ok(fs.existsSync(path.join(root, 'public', m.thumb)), m.thumb);
    }
});

test('each generated page is thin, has no text field, and loads the one player', () => {
    for (const m of VIDEOS) {
        const page = read(path.join('public', m.url, 'index.html'));
        assert.match(page, /src="\/js\/video-player\.js"/);
        assert.match(page, /href="\/assets\/css\/video-player-v1\.css"/);
        assert.match(page, /id="transcript"/);
        assert.doesNotMatch(page, /<textarea|<input(?![^>]*type="range")/i);
    }
    assert.doesNotMatch(read('public/js/watch-answer.js'), /<textarea|contenteditable|type="text"/i);
});

test('Mission Control: videos are their own pack, assigned as sims, counted as videos', () => {
    const cat = buildCatalog(REG);
    const pack = cat.simPacks.find((p) => p.slug === 'videos');
    assert.ok(pack, 'a Videos pack');
    assert.deepEqual(pack.items.map((x) => [x.id, x.type, x.kind]), [['wybdt-ep1', 'sim', 'video'], ['wybdt-ep2', 'sim', 'video']]);
    assert.ok(cat.simIds.includes('wybdt-ep2'));
    const sum = assignmentSummary({ sims: ['wybdt-ep2'], catalog: cat });
    assert.equal(sum.videoCount, 1);
    assert.equal(sum.simCount, 0);
    assert.match(sum.label, /^1 video assigned/);
});

const student = (uid, name, progress, sessions = []) => ({ uid, name, raw: { progress: progress ? { 'wybdt-ep2': progress } : {}, sessions, scores: [] } });

test('Mission Control: status comes from the student\'s own progress document', () => {
    const it = itemFromRegistry(EP2, EP2.id);
    assert.equal(it.type, 'sim');
    assert.equal(it.kind, 'video');
    assert.equal(it.stream, null);
    assert.deepEqual(itemStatus(student('a', 'Ana', null), it), { done: false, started: false, label: 'Not started' });
    assert.deepEqual(itemStatus(student('a', 'Ana', { pct: 52, mode: 'answer', answers: {} }), it), { done: false, started: true, label: '52% watched' });
    assert.deepEqual(itemStatus(student('a', 'Ana', { pct: 100, mode: 'answer', answers: {}, completed: true }), it), { done: true, started: true, label: 'Finished' });
    assert.equal(drillFor(it, []), null, 'the video report needs watch.json (teacher.js drillVideoHtml)');
});

test('Mission Control: the class report counts each option, % right on a check, and who skipped', () => {
    const it = itemFromRegistry(EP2, EP2.id);
    const check = W2.stops.find((s) => s.kind === 'check');
    const wrong = check.options.find((o) => !check.answer.includes(o.id)).id;
    const refl = W2.stops.find((s) => s.kind === 'reflection');
    const all = (extra) => Object.fromEntries(W2.stops.map((s) => [s.id, [s.answer ? s.answer[0] : s.options[0].id]]).concat(extra || []));
    const students = [
        student('a', 'Ana', { pct: 100, mode: 'answer', answers: all(), completed: true }),
        student('b', 'Ben', { pct: 100, mode: 'answer', answers: all([[check.id, [wrong]]]), completed: true }),
        student('c', 'Cy', { pct: 60, mode: 'think', answers: { [refl.id]: [refl.options[1].id] }, skipped: { [check.id]: true } }),
        student('d', 'Di', null),
    ];
    const d = drillVideo(it, W2, students);
    assert.equal(d.n, 4);
    assert.equal(d.started, 3);
    assert.equal(d.finished, 2);
    assert.deepEqual(d.quartiles.map((q) => q.n), [3, 3, 2, 2]);
    const c = d.stops.find((s) => s.id === check.id);
    assert.equal(c.answered, 2);
    assert.equal(c.right, 1);
    assert.equal(c.pctRight, 50);
    assert.deepEqual(c.skippedBy, ['Cy']);
    assert.equal(c.options.find((o) => o.id === wrong).count, 1);
    assert.ok(c.options.find((o) => o.id === check.answer[0]).correct);
    assert.equal(typeof c.talk, 'string');
    const r = d.stops.find((s) => s.id === refl.id);
    assert.equal(r.right, null, 'a reflection has no right answer');
    assert.equal(r.answered, 3);
    assert.equal(videoProgress(students[2], it).mode, 'think');
});

test('Insider rollup: a Learning row per video and a video panel (quartiles, stops, modes)', async () => {
    const R = require('../functions/rollups.js');
    const { buildCatalog: insiderCatalog } = await import('../functions/shared/insider-registry.mjs');
    const catalog = insiderCatalog(require('../functions/shared/modules-registry.json'));
    assert.deepEqual(catalog.VIDEOS.map((v) => v.module), ['wybdt-ep1', 'wybdt-ep2']);
    const NOW = Date.parse('2026-12-19T09:30:00Z');
    const t = NOW - 3600000;
    const blank = { users: [], sessions: [], scores: [], launches: [], progress: [], feedback: [], classrooms: [], members: [], assignments: [], plans: [], presented: [], rubrics: [], events: [], pageviews: [], articleDaily: [], attempts: [] };
    const check = W2.stops.find((s) => s.kind === 'check');
    const ev = (uid, event, meta, k = 0) => ({ uid, module: 'wybdt-ep2', stream: 'video', sessionId: `v_${uid}`, event, meta, ts: t + k * 1000 });
    const raw = {
        ...blank,
        users: [{ uid: 'a', role: 'student' }, { uid: 'b', role: 'student' }, { uid: 'tch', role: 'teacher' }],
        sessions: [
            { uid: 'a', module: 'wybdt-ep2', stream: 'video', sessionId: 'v_a', startedAt: t, lastSeenAt: t + 200000, activeMs: 180000, maxStep: 5, stepsTotal: 5, completed: true },
            { uid: 'b', module: 'wybdt-ep2', stream: 'video', sessionId: 'v_b', startedAt: t, lastSeenAt: t + 90000, activeMs: 80000, maxStep: 2, stepsTotal: 5 },
        ],
        events: [
            ev('a', 'video_start', { mode: 'answer' }), ev('a', 'video_progress', { pct: 25 }, 1), ev('a', 'video_progress', { pct: 95 }, 2),
            ev('a', 'video_stop_answer', { stop: check.id, choices: [check.answer[0]], correct: true }, 3),
            ev('b', 'video_start', { mode: 'think' }), ev('b', 'video_progress', { pct: 50 }, 1),
            ev('b', 'video_stop_skip', { stop: check.id }, 2),
            ev('tch', 'video_start', { mode: 'think' }),
        ],
    };
    const out = R.compute(raw, catalog, NOW);
    const row = out.modules.rows.find((r) => r.id === 'wybdt-ep2');
    assert.ok(row, 'a Learning row');
    assert.equal(row.type, 'video');
    assert.equal(row.ranges[7].learners, 2);
    assert.equal(row.ranges[7].finished, 1);
    const q = out.modules.questions['wybdt-ep2'];
    assert.equal(q.kind, 'video');
    const v = q.ranges[7];
    assert.equal(v.learners, 2, 'the teacher is left out');
    assert.deepEqual(v.quartiles, [2, 2, 1, 1]);
    assert.deepEqual(v.modes, { answer: 1, think: 1 });
    assert.deepEqual(v.stops[check.id], { answered: 1, counts: { [check.answer[0]]: 1 }, right: 1, skipped: 1 });
    assert.ok(R.registryModuleIds(catalog).has('wybdt-ep2'));
});

test('the assignment mode, the video events and the Help article are wired', () => {
    const rules = read('firestore.rules');
    assert.match(rules, /video_tallies/);
    const meta = read('public/js/event-meta.js');
    for (const k of ['pct', 'rate', 'stop', 'choices', 'stopsAnswered']) assert.match(meta, new RegExp(`"${k}"`), k);
    const teacher = read('public/mission-control/teacher.js');
    assert.match(teacher, /assignedMode/);
    const sheet = read('public/dashboard/showcase-teacher.js');
    for (const label of ['How should students use it?', 'Answer to finish', 'Just watch', 'Students choose']) assert.ok(sheet.includes(label), label);
    const help = read('public/help/help-data.js');
    assert.match(help, /id: 'watch-answer-videos'/);
    assert.match(help, /Present to class/);
});
