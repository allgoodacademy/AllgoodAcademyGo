// GC1 (AA-136): the share link and who may ever ask Google for its script (public/js/gc-share.js).
// The end-to-end walk is tests/gc-share-walk.test.mjs (npm run test:gc-share, emulators).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareLink, shareUrl, openShare, stillOpen, canUseGoogle, SHARE_BASE, GC_BODY } from '../public/js/gc-share.js';

test('the share link carries the code, the lesson and src=gc, on allgoodacademy.com', () => {
    assert.equal(shareLink('BELL3P', 'social-intelligence'), 'https://allgoodacademy.com/join/?c=BELL3P&go=social-intelligence&src=gc');
    assert.equal(shareLink('bell3p', 'privacy-security'), 'https://allgoodacademy.com/join/?c=BELL3P&go=privacy-security&src=gc');
    assert.equal(shareLink('BELL3P', 'https://evil.example'), 'https://allgoodacademy.com/join/?c=BELL3P&src=gc', 'a bad id is left out');
    assert.equal(shareLink('', 'social-intelligence'), '', 'no class, no link');
    assert.equal(shareLink('BAD CODE!', 'x'), '');
});

const store = (v) => ({ getItem: (k) => (k === 'aa_asstu' ? v : null) });
test('only a ready teacher in their own view may open Google\'s window', () => {
    const teacher = { agTeacher: { ready: true, code: 'BELL3P' }, sessionStorage: store(null) };
    assert.equal(canUseGoogle(teacher), true);
    assert.equal(canUseGoogle({ sessionStorage: store(null) }), false, 'a student or guest');
    assert.equal(canUseGoogle({ agTeacher: { ready: false, code: '' }, sessionStorage: store(null) }), false, 'still loading');
    assert.equal(canUseGoogle({ ...teacher, sessionStorage: store('1') }), false, 'See it as a student');
    assert.equal(canUseGoogle({ ...teacher, __aaBlocked: (u) => u === SHARE_BASE }), false, 'the demo');
    assert.equal(canUseGoogle(null), false);
});

test('the post body is the approved line', () => {
    assert.equal(GC_BODY, "Open this and type a nickname if it asks. It's free, with no account needed.");
});

// GC1b (AA-148): Google's plain share URL, opened in the click, and an honest answer.
const LINK = 'https://allgoodacademy.com/join/?c=BELL3P&go=social-intelligence&src=gc';
test('shareUrl is Google\'s share page with our link, title and body', () => {
    const u = new URL(shareUrl({ url: LINK, title: 'Social Intelligence' }));
    assert.equal(u.origin + u.pathname, 'https://classroom.google.com/share');
    assert.equal(u.searchParams.get('url'), LINK);
    assert.equal(u.searchParams.get('title'), 'Social Intelligence');
    assert.equal(u.searchParams.get('body'), GC_BODY);
    assert.equal(u.searchParams.get('itemtype'), 'assignment');
    assert.equal(shareUrl({}), '');
});

test('openShare is synchronous and says ok only when window.open returned a window', () => {
    const calls = [];
    const win = { closed: false, opener: {} };
    const base = { agTeacher: { ready: true, code: 'BELL3P' }, sessionStorage: store(null), screenX: 0, screenY: 0, outerWidth: 1366, outerHeight: 768 };
    const had = Object.getOwnPropertyDescriptor(globalThis, 'window');
    try {
        globalThis.window = { ...base, open: (...a) => { calls.push(a); return win; } };
        const r = openShare({ url: LINK, title: 'Social Intelligence' });
        assert.ok(!(r instanceof Promise), 'not a promise: nothing can be awaited before window.open');
        assert.equal(r.ok, true);
        assert.equal(r.win, win);
        assert.equal(calls.length, 1);
        assert.equal(calls[0][0], shareUrl({ url: LINK, title: 'Social Intelligence' }));
        assert.equal(calls[0][1], '_blank');
        assert.doesNotMatch(calls[0][2], /noopener/, 'noopener would make window.open return null every time');
        assert.equal(win.opener, null, 'the new window cannot reach back to our page');
        assert.equal(stillOpen(win), true);
        win.closed = true;
        assert.equal(stillOpen(win), false);

        globalThis.window = { ...base, open: () => null };
        assert.deepEqual(openShare({ url: LINK }), { ok: false, reason: 'popup' });
        globalThis.window = { ...base, open: () => { throw new Error('no'); } };
        const warn = console.warn; console.warn = () => {};
        try { assert.deepEqual(openShare({ url: LINK }), { ok: false, reason: 'error' }); } finally { console.warn = warn; }
        let opened = 0;
        globalThis.window = { sessionStorage: store(null), open: () => { opened++; return win; } };
        assert.deepEqual(openShare({ url: LINK }), { ok: false, reason: 'not-teacher' });
        assert.equal(opened, 0, 'a student or guest never gets Google\'s window');
    } finally {
        if (had) Object.defineProperty(globalThis, 'window', had); else delete globalThis.window;
    }
    assert.equal(stillOpen(null), false);
});
