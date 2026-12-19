#!/usr/bin/env node
// MAKE THE DEMO'S SAMPLE DATA (AA-133). A bot plays the real Labs, Read the Signal and El
// Mundial as each sample student of base-seed.mjs, in headless Chromium against a local
// build of the demo (so every write goes through the same in-browser stand-in a visitor's
// does), then exports seed.json with each play moved into its class period over the past
// week and every time stored relative to "now".
//
//   node scripts/demo-seed/play.mjs [--out scripts/demo-seed/seed.json]
//
// CI runs it on deploy only when its inputs changed (needs-reseed.mjs); otherwise the
// committed seed.json is used. Nothing here touches Firebase: every request that is not to
// the local server is aborted. ONLY=<label> plays one kind of play and prints it (debugging).
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { playLab, pick, next, BEST } from '../../tests/helpers/lab-walk.mjs';
import { baseSeed } from './base-seed.mjs';
import { serve } from './serve.mjs';
import { inputsHash } from './needs-reseed.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../..');
const args = process.argv.slice(2);
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(HERE, 'seed.json');
const { chromium } = createRequire(import.meta.url)('playwright');
const D = 864e5, M = 6e4;
const T0 = Date.now();
let seedR = 7; const rnd = () => { seedR = (seedR * 16807) % 2147483647; return (seedR - 1) / 2147483646; };

// 1. The demo, built on the base seed alone, in a scratch folder served at /demo/.
const work = mkdtempSync(join(tmpdir(), 'aa-demo-seed-'));
const { docs: baseDocs, students } = baseSeed();
writeFileSync(join(work, 'seed-base.json'), JSON.stringify({ docs: baseDocs }));
execFileSync(process.execPath, [join(ROOT, 'scripts/build-demo.mjs'), '--seed', join(work, 'seed-base.json'), '--out', join(work, 'site/demo')], { stdio: 'inherit' });
const srv = await serve(join(work, 'site'));
const base = srv.base + '/demo';

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
await ctx.route('**/*', (r) => (r.request().url().startsWith(srv.base) ? r.continue() : r.abort()));
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('  page error:', String(e).slice(0, 160)));
page.on('dialog', (d) => d.dismiss().catch(() => {}));
await page.goto(base + '/mock/boot.js');
// The persona picker stays closed while the bot plays (otherwise every click waits on it).
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('aa_mockup_nopicker', '1'); });
await page.goto(base + '/'); await page.waitForTimeout(2500);   // loads the base seed
const keys = () => page.evaluate(() => { const j = JSON.parse(localStorage.getItem('aa_mockup_db_v1')); return Object.fromEntries(j.docs.map(([p, d]) => [p, JSON.stringify(d)])); });
const plays = [];   // { uid, label, changed: [paths], t0, t1, start, dur }
const failures = [];
const asStudent = (uid, name) => page.evaluate(([u, n]) => { localStorage.setItem('aa_mockup_user_v1', JSON.stringify({ uid: u, isAnonymous: true, displayName: n })); localStorage.setItem('ag_role', 'student'); }, [uid, name]);
async function run(uid, name, label, fn, { daysAgo, dur, at }) {
    if (process.env.ONLY && process.env.ONLY !== label) return;
    await asStudent(uid, name);
    const before = await keys(); const t0 = Date.now();
    try { await fn(); } catch (e) { failures.push(`${uid} ${label}: ${String(e).split('\n')[0].slice(0, 140)}`); console.log('  fail', uid, label, String(e).split('\n')[0].slice(0, 140)); }
    await page.goto(base + '/mock/boot.js'); await page.waitForTimeout(300);
    const t1 = Date.now(); const after = await keys();
    const changed = Object.keys(after).filter((k) => after[k] !== before[k]);
    // 4th period: about 1:05 PM that day, plus a few minutes of jitter.
    const day = new Date(); day.setHours(13, 5 + Math.floor(rnd() * 12), 0, 0);
    const start = at ? at(daysAgo) : day.getTime() - daysAgo * D;
    plays.push({ uid, label, changed, t0: t0 - 1500, t1: t1 + 500, start, dur });
    console.log(uid, label, changed.length, 'docs');
}
async function openLab(path) {
    await page.goto(base + path); await page.waitForTimeout(900);
    await page.mouse.click(4, 790);
    const st = await page.$('#start [data-mode="read"]'); if (st && await st.isVisible()) await st.click();
}
const mixed = (lab, p) => (q) => (rnd() < p ? { v: BEST[lab][q] } : { rand: rnd() });
const labs = {
    si: async (full) => {
        await openLab('/jsh/digital-decisions-lab/social-intelligence/'); const how = mixed('social-intelligence', 0.5);
        if (full) return playLab(page, 'social-intelligence', { how });
        await pick(page, 'c1', how('c1')); await next(page, 1); await pick(page, 'c2', how('c2')); await next(page, 2); await pick(page, 'c3', how('c3')); await next(page, 3);
    },
    ps: async () => {
        await openLab('/jsh/digital-decisions-lab/privacy-security/'); const r3 = () => Math.floor(rnd() * 3);
        return playLab(page, 'privacy-security', { c1: r3(), c4: r3(), c4b: r3(), c5b: r3(), c6: r3(), calls: () => (rnd() < 0.7 ? 'scam' : 'legit'),
            perms: { camera: rnd() < 0.7 ? 'deny' : 'allow', torch: 'allow', contacts: rnd() < 0.6 ? 'deny' : 'allow', location: rnd() < 0.6 ? 'deny' : 'allow', mic: 'deny' },
            flags: ['school', 'alone', 'where', 'phone', 'friend', 'last'].filter(() => rnd() < 0.55).slice(0, 4).concat(['school']).filter((v, i, a) => a.indexOf(v) === i) });
    },
    dc: async () => { await openLab('/jsh/digital-decisions-lab/digital-citizenship/'); return playLab(page, 'digital-citizenship', { how: mixed('digital-citizenship', 0.6) }); },
    pb: async () => { await openLab('/jsh/digital-decisions-lab/professional-brand/'); return playLab(page, 'professional-brand', { how: mixed('professional-brand', 0.6), watches: rnd() < 0.3 ? 2 : 0 }); },
    rts: async () => {
        await page.goto(base + '/educational-games/read-the-signal/'); await page.waitForTimeout(800); await page.mouse.click(4, 790);
        await page.evaluate(() => startGame()); await page.waitForTimeout(300);
        for (let i = 0; i < 40; i++) {
            const done = await page.evaluate(() => { const e = document.getElementById('end'); return !!e && getComputedStyle(e).display !== 'none' && e.offsetParent !== null; });
            if (done) break;
            await page.evaluate((r) => { const btn = [...document.querySelectorAll('.choice-btn')].filter((x) => x.offsetParent); if (btn.length) btn[r < 0.5 ? 0 : 1].click(); }, rnd());
            await page.waitForTimeout(150);
            await page.evaluate(() => { const n = document.getElementById('feedbackNext'); if (n && n.offsetParent) n.click(); });
            await page.waitForTimeout(150);
        }
        await page.waitForTimeout(800);
    },
    // Plays it like a student: only clicks what is on screen and enabled, so every Puerta and
    // the Aduana are really answered before "Sigue bajando" appears.
    mundial: async () => {
        await page.goto(base + '/espanol/el-mundial/'); await page.waitForTimeout(1200); await page.mouse.click(4, 790);
        const skill = 0.35 + rnd() * 0.55;
        for (let it = 0; it < 160; it++) {
            const r = await page.evaluate(([sk, r1, r2]) => {
                const vis = (x) => !!x && x.offsetParent !== null && getComputedStyle(x).visibility !== 'hidden' && !x.closest('.locked,[hidden]');
                const en = (x) => vis(x) && !x.disabled;
                if (document.getElementById('ea-pp') && vis(document.getElementById('ea-pp'))) return 'done';
                const go1 = document.getElementById('ea-go'); if (en(go1)) { go1.click(); return 'ea-go'; }
                const eo = [...document.querySelectorAll('.ea-op')].filter(en); if (eo.length) { eo[r1 < sk ? 0 : Math.floor(r2 * eo.length)].click(); return 'ea-op'; }
                const cta = [...document.querySelectorAll('.ea-cta')].filter(en); if (cta.length) { cta[0].click(); return 'ea-cta'; }
                const tap = [...document.querySelectorAll('#f1body .rsTap:not(.tapped)')].filter(vis); if (tap.length) { tap[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); return 'tap'; }
                const sh = [...document.querySelectorAll('#shelf .shirt:not(.sel)')].filter(vis); if (sh.length && document.querySelectorAll('#shelf .shirt.sel').length < 2) { sh[0].click(); return 'shirt'; }
                const paths = [...document.querySelectorAll('.path')].filter(en); if (paths.length) { paths[Math.floor(r2 * paths.length)].click(); return 'path'; }
                const groups = new Map(); document.querySelectorAll('.opt').forEach((o) => { if (en(o)) { const g = o.parentElement; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(o); } });
                for (const os of groups.values()) { if (!os.some((o) => o.classList.contains('sel'))) { os[r1 < sk ? 0 : Math.floor(r2 * os.length)].click(); return 'opt'; } }
                const chips = [...document.querySelectorAll('.chip[data-slot]')].filter(en).filter((c) => !c.dataset.mk);
                if (chips.length) { for (const c of chips) { c.click(); if (r2 > sk) c.click(); c.dataset.mk = '1'; } return 'chips'; }
                const go = [...document.querySelectorAll('button.go')].filter(en); if (go.length) { go[0].click(); return 'go'; }
                const nx = [...document.querySelectorAll('.next .cta')].filter(en); if (nx.length) { nx[0].click(); return 'next'; }
                return 'wait';
            }, [skill, rnd(), rnd()]);
            if (r === 'done') break;
            await page.waitForTimeout(r === 'wait' ? 900 : 350);
        }
        await page.waitForTimeout(1500);
    },
};

const C1 = students.filter((s) => s[2] === 'RVR4TH'), C2 = students.filter((s) => s[2] === 'RVSP2B'), C3 = students.filter((s) => s[2] === 'BELL3P');
const rush = new Set(['mk_s07', 'mk_s15']);
const durOf = (uid, lo, hi) => (rush.has(uid) ? 3 + rnd() * 1.5 : lo + rnd() * (hi - lo)) * M;
for (const [i, [uid, name]] of C1.entries()) {
    if (i < 18) await run(uid, name, 'rts', labs.rts, { daysAgo: 6, dur: (5 + rnd() * 4) * M });
    if (i < 20) await run(uid, name, 'si', () => labs.si(true), { daysAgo: 5 - (i % 2), dur: durOf(uid, 13, 21) });
    else if (i < 22) await run(uid, name, 'si-part', () => labs.si(false), { daysAgo: 4, dur: 7 * M });
    if (i < 14) await run(uid, name, 'ps', labs.ps, { daysAgo: 3 - (i % 2), dur: durOf(uid, 14, 22) });
    if (i < 9) await run(uid, name, 'dc', labs.dc, { daysAgo: 1, dur: durOf(uid, 15, 23) });
    if (i < 5) await run(uid, name, 'pb', labs.pb, { daysAgo: 0, dur: durOf(uid, 14, 20) });
}
for (const [i, [uid, name]] of C2.entries()) {
    if (i < 6) await run(uid, name, 'mundial', labs.mundial, { daysAgo: 2 + (i % 3), dur: (18 + rnd() * 10) * M });
}
// Mr. Bell's 3rd period: 17 finish Social Intelligence, 2 stop on Case 1, 1 never comes.
const bellPeriod = (daysAgo) => { const d = new Date(); d.setHours(10, 20 + Math.floor(rnd() * 10), 0, 0); return d.getTime() - daysAgo * D; };
for (const [i, [uid, name]] of C3.entries()) {
    if (i < 17) await run(uid, name, 'si', () => labs.si(true), { daysAgo: 1 + (i % 3), dur: (13 + rnd() * 8) * M, at: bellPeriod });
    else if (i < 19) await run(uid, name, 'si-step1', async () => { await openLab('/jsh/digital-decisions-lab/social-intelligence/'); await pick(page, 'c1', { rand: rnd() }); await page.waitForTimeout(600); }, { daysAgo: 2, dur: 3 * M, at: bellPeriod });
}

const raw = JSON.parse(await page.evaluate(() => localStorage.getItem('aa_mockup_db_v1')));
await b.close(); await srv.close(); rmSync(work, { recursive: true, force: true });
if (process.env.ONLY) { for (const [p, d] of raw.docs) if (/module_progress|sessions\//.test(p)) console.log(p, JSON.stringify(d).slice(0, 300)); process.exit(0); }
if (failures.length > 3) { console.error(`play: ${failures.length} plays failed; not writing a seed.\n  ${failures.join('\n  ')}`); process.exit(1); }

// 2. Export: each play's times moved into its class period, then everything relative to now.
const genNow = Date.now();
const owner = new Map(); for (const p of plays) for (const k of p.changed) owner.set(k, p);
const mapT = (p, t) => (p && t >= p.t0 && t <= p.t1 ? Math.round(p.start + ((t - p.t0) / (p.t1 - p.t0)) * p.dur) : t);
function walk(v, p) {
    if (Array.isArray(v)) return v.map((x) => walk(x, p));
    if (v && typeof v === 'object') {
        if ('__ts' in v) return { __rel: mapT(p, v.__ts) - genNow };
        if ('__rel' in v) return v;
        const o = {}; for (const k in v) o[k] = walk(v[k], p); return o;
    }
    // Plain epoch-millisecond numbers some pages store.
    if (typeof v === 'number' && v > 1.7e12 && v < 1.9e12) return mapT(p, v);
    return v;
}
const docs = raw.docs.map(([path, d]) => {
    const p = owner.get(path); const out = walk(d, p);
    if (/\/sessions\//.test(path) && p) out.activeMs = Math.round(p.dur * (0.78 + rnd() * 0.15));
    return [path, out];
});
// lastLogin: the student's latest play.
for (const [path, d] of docs) {
    const m = /\/users\/(mk_[spb]\d\d)$/.exec(path); if (!m) continue;
    const last = plays.filter((p) => p.uid === m[1]).map((p) => p.start + p.dur).sort((x, y) => x - y).pop();
    if (last) d.lastLogin = { __rel: last - genNow };
}
// El Mundial's check answers aren't in the page, so the bot's Aduana taps are coin flips.
// Give the "after" check a modest, believable gain over the "before" one.
{
    const adu = new Map();
    for (const [path, d] of docs) {
        const c = /module_progress\/el-mundial$/.test(path) ? d.checks : (d.module === 'el-mundial' && d.summary ? d.summary.checks : null);
        if (!c || !Array.isArray(c.emb) || !c.emb.length) continue;
        const uid = path.includes('/users/') ? path.split('/users/')[1].split('/')[0] : d.uid;
        if (!adu.has(uid)) adu.set(uid, c.emb.map((v) => (v ? (rnd() < 0.9 ? 1 : 0) : (rnd() < 0.5 ? 1 : 0))));
        c.adu = adu.get(uid).slice();
    }
}
writeFileSync(OUT, JSON.stringify({ inputs: inputsHash(), made: new Date(genNow).toISOString().slice(0, 10), docs }));
console.log(`play: ${docs.length} docs from ${plays.length} plays (${failures.length} failed) in ${((Date.now() - T0) / 1000).toFixed(0)} s → ${OUT}`);
