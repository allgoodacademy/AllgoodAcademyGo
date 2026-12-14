// ONE CLICK-WALKER FOR THE FOUR AI DECISIONS LABS (AID1, AA-106, 2026-12-12).
//
// The four labs share one engine from their mockups: every single-choice question is a
// `[data-q]` group of `.opt[data-v]` buttons, the page's COMMIT table maps (q, v) to the
// canonical [choiceIndex, score] it sends, and each Case shows its `.next` button when it is
// done. Some Cases add other buttons between questions (send, reveal, "I've studied it",
// pick-the-claims rows). This walker plays a Case by clicking, in order: an unanswered
// question's option (by `strategy`), otherwise any other visible button it has not clicked
// yet, until the Case's Next shows; then it clicks Next.
//
//   import { open, playAiLab } from './helpers/ai-lab-walk.mjs';
//   const { clicked } = await playAiLab(page, 'best');   // or 'miss'
//
// `clicked` is { q: v } for every question answered, so a test can read commits back.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };

// A static server over public/, like Firebase Hosting with cleanUrls for folders.
export async function serve() {
    const srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
            res.end(body);
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    return { srv, base: `http://127.0.0.1:${srv.address().port}` };
}

// Firebase is blocked; commits and saves are collected in the page. saveModuleProgress keeps
// the saved progress in sessionStorage too, so a reload can be restored through the same
// restoreModuleProgress() the real sign-in path calls.
export const STUB = () => {
    window.__attempts = [];
    window.__events = [];
    window.__saved = JSON.parse(sessionStorage.getItem('__saved') || 'null');
    const keep = (p) => { window.__saved = JSON.parse(JSON.stringify(p)); sessionStorage.setItem('__saved', JSON.stringify(window.__saved)); };
    window.logCaseAttempt = (d) => { window.__attempts.push(JSON.parse(JSON.stringify(d))); };
    window.logScenarioAttempt = (d) => { window.__attempts.push(JSON.parse(JSON.stringify(d))); };
    window.logFinalScoreToFirestore = (d) => { window.__final = JSON.parse(JSON.stringify(d)); };
    window.saveChallengeProgress = (d) => { keep(d); };
    window.logModuleCompletion = () => { window.__completed = (window.__completed || 0) + 1; };
    window.Telemetry = {
        init() {}, step() {}, track() {}, error() {}, whenEngaged() {},
        choice(m) { window.__events.push({ event: 'choice', meta: JSON.parse(JSON.stringify(m)) }); },
        complete(m) { window.__events.push({ event: 'module_complete', meta: JSON.parse(JSON.stringify(m)) }); },
    };
    window.AuthCore = {
        saveModuleProgress: (m, p) => { keep(p); },
        startSession: () => Promise.resolve(null), whenEngaged: () => Promise.resolve(),
        recordContinuityEntry() {}, submitCourseFeedback() {},
    };
};

export async function open(browser, base, path, o = {}) {
    const ctx = o.ctx || await browser.newContext({ viewport: o.viewport || { width: 1366, height: 768 }, reducedMotion: o.motion || 'reduce' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
    await ctx.addInitScript(STUB);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
    await page.goto(base + path + (o.query || ''));
    await page.waitForSelector('#page-1 .jodi, #intro, main', { timeout: 15000 });
    await page.waitForTimeout(200);
    return { ctx, page, errors };
}

// The option a strategy picks for question q, from the page's own tables.
async function choose(page, q, strategy) {
    return page.evaluate(([qq, st]) => {
        const g = document.querySelector(`[data-q="${qq}"]`);
        const vs = [...g.querySelectorAll('.opt[data-v]')].map((b) => b.dataset.v);
        const right = typeof Q !== 'undefined' && Q[qq] && Q[qq].right;
        if (right) return st !== 'miss' ? right : vs.find((v) => v !== right);
        const tbl = typeof COMMIT !== 'undefined' && COMMIT[qq];
        // 'noai' (AIF1): the full-credit no-AI option wherever one is offered, else the best.
        if (st === 'noai' && tbl && typeof NEUTRAL !== 'undefined') { const n = vs.find((v) => NEUTRAL.has(v) && tbl[v] && tbl[v][1] === 3); if (n) return n; }
        if (tbl) {
            const scored = vs.map((v) => [v, tbl[v] ? tbl[v][1] : null]).filter(([, s]) => typeof s === 'number');
            if (scored.length) {
                scored.sort((a, b) => (st !== 'miss' ? b[1] - a[1] : a[1] - b[1]));
                return scored[0][0];
            }
        }
        return st !== 'miss' ? vs[0] : vs[vs.length - 1];
    }, [q, strategy]);
}

// Plays Case n to its Next (does not click it).
export async function playCase(page, n, strategy, clicked) {
    await page.evaluate((st) => { window.__walkStrategy = st; }, strategy);
    for (let guard = 0; guard < 60; guard++) {
        if (await page.isVisible(`#page-${n} [data-from="${n}"]`)) return;
        const q = await page.evaluate((nn) => {
            const g = [...document.querySelectorAll(`#page-${nn} [data-q]`)].find((x) => !x.dataset.locked && x.offsetParent && x.querySelector('.opt[data-v]'));
            return g ? g.dataset.q : null;
        }, n);
        if (q) {
            const v = await choose(page, q, strategy);
            await page.click(`[data-q="${q}"] .opt[data-v="${v}"]`);
            clicked[q] = v;
            await page.waitForTimeout(60);
            continue;
        }
        // Any other button this Case shows that the walker has not pressed yet.
        const did = await page.evaluate((nn) => {
            const skip = '[data-from], .defterm, [data-copy], .lab-end, [data-lab-end], [data-lab-end-nav], .opt';
            // Rows of pressable choices (Accept / Fix / Drop, Share / Keep private, Keep it /
            // Rewrite): one per row, the right one from the page's own table on a best run,
            // a wrong one on a miss run.
            const best = window.__walkStrategy !== 'miss';
            const grp = [...document.querySelectorAll(`#page-${nn} [role="group"]`)].find((g) => g.offsetParent && !g.closest('[data-locked]') && g.querySelector('button.callbtn[aria-pressed]') && !g.querySelector('button[aria-pressed="true"]'));
            if (grp) {
                const row = grp.closest('[data-row], [data-ph]');
                const i = row ? +(row.dataset.row ?? row.dataset.ph) : -1;
                const btns = [...grp.querySelectorAll('button.callbtn[aria-pressed]')];
                let right = null;
                if (row && row.dataset.ph !== undefined && typeof PHOTOS !== 'undefined') right = PHOTOS[i].right;
                else if (typeof C4 !== 'undefined' && grp.closest('#c4-rows')) right = C4[i].must ? 'private' : (best ? 'share' : 'private');
                else if (typeof C5 !== 'undefined' && Array.isArray(C5) && C5[i] && C5[i].right) right = C5[i].right;
                const want = right ? btns.find((b) => best === (b.dataset.call === right)) : btns[0];
                (want || btns[0]).click();
                return true;
            }
            // Toggle sets (AI Companions' chatbot lines, Creating with AI's ring): pressed once,
            // before the Check button, then left alone.
            const toggles = [...document.querySelectorAll(`#page-${nn} button[aria-pressed][data-line], #page-${nn} button[aria-pressed][data-node]`)].filter((b) => b.offsetParent && !b.getAttribute('aria-disabled'));
            if (toggles.length && !toggles.some((b) => b.dataset.walked)) {
                toggles.forEach((b) => { b.dataset.walked = 'set'; });
                const isRight = (b) => (b.dataset.line !== undefined && typeof C3 !== 'undefined' ? C3[+b.dataset.line].pull : true);
                const pickSet = best ? toggles.filter(isRight) : [toggles.find((b) => !isRight(b)) || toggles[0]];
                pickSet.forEach((b) => b.click());
                return true;
            }
            // A button is pressed again only once its label has changed (a two-step reveal).
            const label = (x) => x.textContent.trim();
            const b = [...document.querySelectorAll(`#page-${nn} button`)].find((x) => x.offsetParent && x.dataset.walked !== label(x) && !x.disabled && x.getAttribute('aria-disabled') !== 'true' && !x.hasAttribute('aria-pressed') && !x.closest(skip) && !x.matches(skip));
            if (!b) return false;
            b.dataset.walked = label(b);
            b.click();
            return true;
        }, n);
        if (!did) await page.waitForTimeout(250);
        else await page.waitForTimeout(80);
    }
    throw new Error(`Case ${n}: Next never showed`);
}

export async function next(page, n) {
    await page.waitForSelector(`#page-${n} [data-from="${n}"]`, { state: 'visible', timeout: 15000 });
    await page.click(`#page-${n} [data-from="${n}"]`);
    await page.waitForSelector(`#page-${n + 1}:not([hidden])`);
}

// Plays Cases 1..TOTAL-1 and opens the last (the Debrief).
export async function playAiLab(page, strategy = 'best', { upTo } = {}) {
    const total = await page.evaluate(() => TOTAL);
    const clicked = {};
    const last = upTo || total - 1;
    for (let n = 1; n <= last; n++) {
        await playCase(page, n, strategy, clicked);
        await next(page, n);
    }
    return { clicked, total };
}

// ── axe (WCAG 2.0 / 2.1 / 2.2 A + AA) ──────────────────────────────────────────────────────
import { createRequire as _cr } from 'node:module';
const _req = _cr(import.meta.url);
let AXE = null;
try { AXE = await readFile(_req.resolve('axe-core/axe.min.js'), 'utf8'); } catch { AXE = null; }
export const hasAxe = () => !!AXE;
// Violations on the page as it stands (everything rendered, hidden parts skipped by axe).
export async function axeViolations(page) {
    if (!AXE) throw new Error('axe-core is not installed: npm ci');
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    return page.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
        return r.violations.map((x) => `${x.id}: ${x.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(', ')}`);
    });
}
export const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
