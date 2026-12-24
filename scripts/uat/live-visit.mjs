// THE ONE WAY A LIVE CHECK OPENS THE SITE (AA-199, UT2). Every page and tab opened through here is
// a test visit (?src=test), and close() proves no unmarked account was left behind.
//
//   import { openLive } from './scripts/uat/live-visit.mjs';
//   const live = await openLive();
//   try {
//     const sam = await live.browser();                 // one person's own browser
//     const page = await sam.visit('/join/');           // …or sam.context.newPage(), also tagged
//     …
//   } finally { console.log(await live.close()); }      // [{ uid, marked }], or it throws
//
//   node scripts/uat/live-visit.mjs /espanol/           # one new guest, one key press, checked
//
// A new guest marks itself (public/js/auth-core.js). Two kinds don't, so close() marks them, with
// each account's own sign-in: a visit that never tapped, or only played a page that keeps no profile
// (an account with no profile shows in New users), and a teacher made under an ordinary name.
// `marked` says which: 'itself' or 'at close'. It only ever touches accounts MADE in this run, whose
// sign-ins it saw being created. Signing in to an older account changes nothing.
//
// Not covered: a message. Use the UAT-TEST name, and mark it in Insider's Inbox.
// Playwright is the machine's own (pre-installed in a cloud session), not a dependency.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const LIVE = 'https://allgoodacademy.com';
const STORE = 'https://firestore.googleapis.com';
const USERS = 'v1/projects/allgood-academy/databases/(default)/documents/artifacts/allgood-academy/users';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// base, firestore, prepare(context) and waitMs are for the walk that tests this on the emulators.
export async function openLive({ base = LIVE, firestore = STORE, prepare = null, waitMs = 20000, launch = {} } = {}) {
    const { chromium } = createRequire(import.meta.url)('playwright');
    const proxy = base === LIVE && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {};
    const chrome = await chromium.launch({ ...proxy, ...launch });
    const made = new Map();     // uid -> { token, context }: every account made in this run
    const missed = [];          // a sign-up we could not read, so could not check
    const contexts = [];

    async function browser(options = {}) {
        const context = await chrome.newContext({ viewport: { width: 1366, height: 768 }, ...options });
        contexts.push(context);
        if (prepare) await prepare(context);
        // Every page and new tab, before any of its own scripts, however it was opened.
        await context.addInitScript((origin) => {
            if (location.origin !== origin) return;
            try {
                const from = JSON.parse(sessionStorage.getItem('ag_src') || 'null') || {};
                sessionStorage.setItem('ag_src', JSON.stringify({ ...from, src: 'test' }));
            } catch (e) { /* storage blocked: visit()'s address still carries the tag */ }
        }, new URL(base).origin);
        await context.route(/\/accounts:signUp(\?|$)/, async (route) => {
            if (route.request().method() !== 'POST') return route.fallback();
            let response;
            try { response = await route.fetch(); } catch (e) { missed.push(e.message); return route.abort(); }
            if (response.ok()) {
                const body = await response.json().catch(() => ({}));
                // A sign-up that carries a sign-in adds a password to that account: not a new one.
                const adding = !!(route.request().postDataJSON() || {}).idToken;
                if (adding && !made.has(body.localId)) { /* an older account: leave it alone */ }
                else if (body.localId && body.idToken) made.set(body.localId, { token: body.idToken, context });
                else missed.push('a sign-up answered without an account');
            }
            return route.fulfill({ response });
        });
        async function visit(path = '/', page = null) {
            const url = new URL(path, base);
            if (url.origin !== new URL(base).origin) throw new Error(`live-visit opens ${base} only, not ${url.origin}`);
            url.searchParams.set('src', 'test');
            const p = page || await context.newPage();
            await p.goto(url.href);
            return p;
        }
        return { context, visit };
    }

    const profileUrl = (uid) => `${firestore}/${USERS}/${uid}`;
    // true: marked. false: a profile with no mark. null: no profile.
    async function marked(uid, { token, context }) {
        const r = await context.request.get(`${profileUrl(uid)}?mask.fieldPaths=isTest`, { headers: { authorization: `Bearer ${token}` } });
        if (r.status() === 404) return null;
        if (!r.ok()) throw new Error(`could not read the profile (${r.status()})`);
        const f = ((await r.json()).fields || {}).isTest;
        return !!(f && f.booleanValue === true);
    }
    async function mark(uid, { token, context }, exists) {
        const fields = { isTest: { booleanValue: true } };
        if (!exists) Object.assign(fields, { displayName: { stringValue: 'UAT-TEST' }, role: { stringValue: 'student' }, isGuest: { booleanValue: true }, email: { nullValue: null }, lastLogin: { timestampValue: new Date().toISOString() } });
        const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${k}`).join('&');
        const r = await context.request.patch(`${profileUrl(uid)}?${mask}&currentDocument.exists=${exists}`, { headers: { authorization: `Bearer ${token}` }, data: { fields } });
        if (!r.ok()) throw new Error(`could not mark it (${r.status()})`);
    }
    async function settle(uid, account) {
        // A UAT-TEST name is marked by the server a moment after the profile is written.
        let state = await marked(uid, account);
        for (const end = Date.now() + waitMs; state === false && Date.now() < end; state = await marked(uid, account)) await sleep(1000);
        if (state === true) return 'itself';
        await mark(uid, account, state === false);
        if (await marked(uid, account) !== true) throw new Error('still not marked');
        return 'at close';
    }

    async function close() {
        const out = [], bad = missed.map((m) => `an account could not be checked: ${m}`);
        try {
            // Close the pages first, so none can make another account while we look.
            for (const c of contexts) for (const p of c.pages()) await p.close();
            await Promise.all([...made].map(async ([uid, account]) => {
                try { out.push({ uid, marked: await settle(uid, account) }); } catch (e) { bad.push(`${uid}: ${e.message}`); }
            }));
        } finally { await chrome.close(); }
        if (bad.length) throw new Error(`UNMARKED TEST ACCOUNTS may be left on the site. Mark them in Insider > People:\n${bad.join('\n')}`);
        return out;
    }
    return { browser, close };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const live = await openLive();
    try {
        const page = await (await live.browser()).visit(process.argv[2] || '/');
        await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser, null, { timeout: 30000 });
        await page.keyboard.press('Shift');   // the first interaction, which writes the profile
        await sleep(5000);
        console.log(page.url());
    } finally { console.log(await live.close()); }
}
