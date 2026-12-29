// GC2 (AA-149): each lesson's Google Classroom post (docs/share-copy-standard.md).
// The post is composed by public/js/gc-share.js shareBody() from the registry row's `shareCopy`
// and its skills' canDo lines (skills.json). check-modules fails a shareable row without one
// and warns when the module's page changed since the copy was reviewed; both are run here
// against a throwaway copy of the site (CHECK_MODULES_ROOT), as tests/watch-core.test.mjs does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
    shareBody, shareSkills, rowSkills, isSpanishRow, shareUrl, wordCount, copyText,
    GC_BODY, GC_JOIN, GC_JOIN_ES, GC_SIGNOFF, SHARE_MAX_WORDS,
} from '../public/js/gc-share.js';

const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const REG_FILE = 'public/data/modules-registry.json';
const REG = JSON.parse(fs.readFileSync(path.join(root, REG_FILE), 'utf8'));
const CAT = JSON.parse(fs.readFileSync(path.join(root, 'public/data/skills.json'), 'utf8'));
const { contentHash, isShareable } = require('../scripts/lib/share-copy.js');
const SHAREABLE = REG.modules.filter(isShareable);
const row = (id) => REG.modules.find((m) => m.id === id);

test('every shareable module has its own post, in the standard order', () => {
    assert.ok(SHAREABLE.length >= 40, `${SHAREABLE.length} shareable modules`);
    for (const m of SHAREABLE) {
        const body = shareBody(m, CAT);
        assert.notEqual(body, GC_BODY, `${m.id} falls back to the old line`);
        const lines = body.split('\n');
        const heads = lines.map((l) => (l.match(/^(Today|By the end|Look for|Be ready to share):/) || [])[1] || l);
        const want = ['Today', ...(shareSkills(m).length ? ['By the end'] : []), 'Look for', 'Be ready to share', isSpanishRow(m) ? `${GC_JOIN_ES} ${GC_JOIN}` : GC_JOIN, GC_SIGNOFF];
        assert.deepEqual(heads, want, m.id);
    }
});

test('a post is about 80 words: never past the ceiling, and the authored lines stay short', () => {
    for (const m of SHAREABLE) {
        const body = shareBody(m, CAT);
        assert.ok(wordCount(body) <= SHARE_MAX_WORDS, `${m.id}: ${wordCount(body)} words`);
        const sc = m.shareCopy;
        assert.ok(wordCount(sc.what) <= 14, `${m.id} what: ${sc.what}`);
        assert.ok(wordCount(sc.lookFor) <= 12, `${m.id} lookFor: ${sc.lookFor}`);
        assert.ok(wordCount(sc.shareQuestion) <= 14, `${m.id} shareQuestion: ${sc.shareQuestion}`);
    }
});

// Flesch-Kincaid grade of the lines we write (the canDo lines are the skill catalog's own).
const syllables = (w) => {
    const s = w.toLowerCase().replace(/[^a-záéíóúñü]/g, '');
    if (!s) return 0;
    if (s.length <= 3) return 1;
    const t = s.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    return Math.max(1, (t.match(/[aeiouyáéíóúü]{1,2}/g) || []).length);
};
const fkGrade = (text) => {
    const words = text.split(/\s+/).filter(Boolean);
    const sentences = Math.max(1, (text.match(/[.?!]+(\s|$)/g) || []).length);
    const syl = words.reduce((n, w) => n + syllables(w), 0);
    return 0.39 * (words.length / sentences) + 11.8 * (syl / words.length) - 15.59;
};
test('the lines we write read at grade 6 or lower', () => {
    for (const m of SHAREABLE) {
        const sc = m.shareCopy;
        const text = [`Today ${sc.what}`, `Look for ${sc.lookFor}`, sc.shareQuestion].join(' ');
        const g = fkGrade(text);
        assert.ok(g <= 6, `${m.id}: grade ${g.toFixed(1)}: ${text}`);
    }
});

test('the "By the end" lines are the skills\' own canDo, word for word, never retyped', () => {
    const cans = new Set(Object.values(CAT.skills).map((k) => k.canDo));
    for (const m of SHAREABLE) {
        const line = shareBody(m, CAT).split('\n').find((l) => l.startsWith('By the end: '));
        if (!shareSkills(m).length) { assert.equal(line, undefined, `${m.id} has no skill tags, so no By the end line`); continue; }
        const rest = line.slice('By the end: '.length);
        const parts = rest.split(/ (?=I can )/);
        assert.ok(parts.length >= 1 && parts.length <= 3, m.id);
        for (const p of parts) assert.ok(cans.has(p), `${m.id}: "${p}" is not a canDo in skills.json`);
        assert.equal(parts[0], CAT.skills[shareSkills(m)[0]].canDo, `${m.id}: the first skill leads`);
        for (const k of m.shareCopy.skills || []) assert.ok(rowSkills(m).includes(k), `${m.id}: ${k} is one of its own tags`);
    }
});

test('student lines never say "free" or "no account", and name no student', () => {
    for (const m of SHAREABLE) {
        const body = shareBody(m, CAT);
        assert.doesNotMatch(body, /\bfree\b|no account/i, m.id);
        const ours = [m.shareCopy.what, m.shareCopy.lookFor, m.shareCopy.shareQuestion].join(' ');
        assert.doesNotMatch(ours, /\b(grades?|scores?|points)\b/i, `${m.id}: no grades or scores`);
    }
});

test('Spanish modules get the Spanish join line, the rest do not', () => {
    const es = SHAREABLE.filter(isSpanishRow).map((m) => m.id).sort();
    assert.deepEqual(es, ['el-amanecer', 'el-mundial', 'el-viaje', 'espanol-n1-u1', 'espanol-n1-u2', 'estampas-heredia-n1', 'estampas-heredia-n2', 'estampas-heredia-n3', 'la-habana', 'la-selva', 'ser-o-estar']);
    assert.match(shareBody(row('la-selva'), CAT), /^Abre el enlace y escribe un apodo\. Open this and type a nickname if it asks\.$/m);
    assert.doesNotMatch(shareBody(row('social-intelligence'), CAT), /Abre el enlace/);
});

test('the approved water-cycle example, line for line (it has no skill tags yet, so no By the end)', () => {
    assert.equal(shareBody(row('water-cycle'), CAT), [
        "Today: you'll run the water cycle and make it rain.",
        'Look for: what changes when you add heat.',
        'Be ready to share: Where did the rain in your sim come from, in your own words?',
        'Open this and type a nickname if it asks.',
        "Curious about something else? There's a whole library waiting, so go at your own pace at allgoodacademy.com.",
    ].join('\n'));
});

test('three module types put their own text in Google\'s share window', () => {
    const LINK = 'https://allgoodacademy.com/join/?c=BELL3P&go=x&src=gc';
    const bodies = ['social-intelligence', 'water-cycle', 'la-habana'].map((id) => {
        const u = new URL(shareUrl({ url: LINK, title: row(id).name, body: shareBody(row(id), CAT) }));
        assert.equal(u.searchParams.get('body'), shareBody(row(id), CAT), id);
        assert.match(u.searchParams.get('body'), new RegExp(`^Today: ${row(id).shareCopy.what.replace(/[.?*+()[\]]/g, '\\$&')}`), id);
        return u.searchParams.get('body');
    });
    assert.equal(new Set(bodies).size, 3);
});

test('no shareCopy (or no row): the old line; Copy link puts the post above the link', () => {
    assert.equal(shareBody(null, CAT), GC_BODY);
    const { shareCopy, ...bare } = row('la-selva');
    assert.equal(shareBody(bare, CAT), GC_BODY);
    assert.equal(copyText('Post', 'https://x/'), 'Post\n\nhttps://x/');
    assert.equal(copyText('', 'https://x/'), 'https://x/');
});

test('a skill line past the word budget is left off, but the first one always shows', () => {
    const long = { ...row('ddc'), shareCopy: { ...row('ddc').shareCopy, what: Array(40).fill('word').join(' ') } };
    const by = shareBody(long, CAT).split('\n').find((l) => l.startsWith('By the end: '));
    assert.equal(by, `By the end: ${CAT.skills[shareSkills(long)[0]].canDo}`);
});

test('every reviewedFor matches its page today (re-stamp after re-reading a changed module)', () => {
    for (const m of SHAREABLE) assert.equal(m.shareCopy.reviewedFor, contentHash(root, m), `${m.id}: run node scripts/share-copy.js --stamp ${m.id}`);
});

test('the functions/shared mirror carries the same shareCopy', () => {
    const mirror = JSON.parse(fs.readFileSync(path.join(root, 'functions/shared/modules-registry.json'), 'utf8'));
    for (const m of SHAREABLE) assert.deepEqual(mirror.modules.find((x) => x.id === m.id).shareCopy, m.shareCopy, m.id);
});

/* check-modules over a copy of the site with the registry replaced. */
function checkModules(mutate, env = {}) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gc2-'));
    const link = (rel) => fs.symlinkSync(path.join(root, rel), path.join(tmp, rel));
    for (const e of fs.readdirSync(root)) if (e !== 'public' && e !== '.git' && e !== 'node_modules') link(e);
    fs.mkdirSync(path.join(tmp, 'public/data'), { recursive: true });
    for (const e of fs.readdirSync(path.join(root, 'public'))) if (e !== 'data') link(`public/${e}`);
    for (const e of fs.readdirSync(path.join(root, 'public/data'))) if (e !== 'modules-registry.json') link(`public/data/${e}`);
    const reg = JSON.parse(JSON.stringify(REG));
    mutate(reg.modules);
    fs.writeFileSync(path.join(tmp, REG_FILE), JSON.stringify(reg, null, 2));
    try {
        const r = spawnSync(process.execPath, [path.join(root, 'scripts/check-modules.js')], { env: { ...process.env, GITHUB_ACTIONS: '', ...env, CHECK_MODULES_ROOT: tmp }, encoding: 'utf8' });
        return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
}

test('check-modules: fails a shareable module with no shareCopy, or a broken one', () => {
    const cases = [
        ['missing', (ms) => { delete ms.find((m) => m.id === 'la-selva').shareCopy; }, /row "la-selva": has no `shareCopy`/],
        ['empty lookFor', (ms) => { ms.find((m) => m.id === 'the-dig').shareCopy.lookFor = ' '; }, /row "the-dig": `shareCopy.lookFor` is missing or empty/],
        ['says free', (ms) => { ms.find((m) => m.id === 'aic').shareCopy.what = "you'll play a free game."; }, /row "aic": `shareCopy.what` says "free"/],
        ['a skill that is not its own', (ms) => { ms.find((m) => m.id === 'la-selva').shareCopy.skills = ['dc.safety.spot-scam']; }, /row "la-selva": `shareCopy.skills` names "dc.safety.spot-scam", which is not one of this row's own skill tags/],
        ['no hash', (ms) => { ms.find((m) => m.id === 'snowball').shareCopy.reviewedFor = 'today'; }, /row "snowball": `shareCopy.reviewedFor` must be a content hash/],
    ];
    for (const [name, breakIt, want] of cases) {
        const r = checkModules(breakIt);
        assert.equal(r.ok, false, `${name}: should fail`);
        assert.match(r.out, want, name);
    }
});

test('check-modules: a module that changed since its copy was reviewed is a warning, and a Steward note in CI', () => {
    const stale = (ms) => { ms.find((m) => m.id === 'wolves-and-deer').shareCopy.reviewedFor = 'sha256:000000000000'; };
    const r = checkModules(stale);
    assert.equal(r.ok, true, r.out);
    assert.match(r.out, /shareCopy: wolves-and-deer \(Wolves & Deer\): its page public\/simulations\/wolves-and-deer\/ changed since its Classroom post was written/);
    const sum = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gc2s-')), 'summary.md');
    const ci = checkModules(stale, { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: sum });
    assert.equal(ci.ok, true, ci.out);
    assert.match(ci.out, /::warning title=Steward note \(Classroom post\)::wolves-and-deer/);
    assert.match(fs.readFileSync(sum, 'utf8'), /\*\*Steward note:\*\* wolves-and-deer/);
});

test('contentHash ignores ?v= cache stamps but not real edits', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gc2h-'));
    const dir = path.join(tmp, 'public/x');
    fs.mkdirSync(dir, { recursive: true });
    const r = { url: '/x/' };
    fs.writeFileSync(path.join(dir, 'index.html'), '<script src="/js/a.js?v=abc123"></script><p>Hi</p>');
    const a = contentHash(tmp, r);
    fs.writeFileSync(path.join(dir, 'index.html'), '<script src="/js/a.js?v=def456"></script><p>Hi</p>');
    assert.equal(contentHash(tmp, r), a, 'a cache stamp is not a change to the lesson');
    fs.writeFileSync(path.join(dir, 'index.html'), '<script src="/js/a.js?v=def456"></script><p>Hello</p>');
    assert.notEqual(contentHash(tmp, r), a);
    fs.writeFileSync(path.join(dir, 'pic.png'), 'binary');
    assert.equal(contentHash(tmp, r) === contentHash(tmp, r), true);
    assert.equal(contentHash(tmp, { url: '/missing/' }), null);
    fs.rmSync(tmp, { recursive: true, force: true });
});
