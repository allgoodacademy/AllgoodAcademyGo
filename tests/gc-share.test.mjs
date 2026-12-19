// GC1 (AA-136): the share link and who may ever ask Google for its script (public/js/gc-share.js).
// The end-to-end walk is tests/gc-share-walk.test.mjs (npm run test:gc-share, emulators).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareLink, canUseGoogle, PLATFORM_SRC, GC_BODY } from '../public/js/gc-share.js';

test('the share link carries the code, the lesson and src=gc, on allgoodacademy.com', () => {
    assert.equal(shareLink('BELL3P', 'social-intelligence'), 'https://allgoodacademy.com/join/?c=BELL3P&go=social-intelligence&src=gc');
    assert.equal(shareLink('bell3p', 'privacy-security'), 'https://allgoodacademy.com/join/?c=BELL3P&go=privacy-security&src=gc');
    assert.equal(shareLink('BELL3P', 'https://evil.example'), 'https://allgoodacademy.com/join/?c=BELL3P&src=gc', 'a bad id is left out');
    assert.equal(shareLink('', 'social-intelligence'), '', 'no class, no link');
    assert.equal(shareLink('BAD CODE!', 'x'), '');
});

const store = (v) => ({ getItem: (k) => (k === 'aa_asstu' ? v : null) });
test('only a ready teacher in their own view may load Google\'s script', () => {
    const teacher = { agTeacher: { ready: true, code: 'BELL3P' }, sessionStorage: store(null) };
    assert.equal(canUseGoogle(teacher), true);
    assert.equal(canUseGoogle({ sessionStorage: store(null) }), false, 'a student or guest');
    assert.equal(canUseGoogle({ agTeacher: { ready: false, code: '' }, sessionStorage: store(null) }), false, 'still loading');
    assert.equal(canUseGoogle({ ...teacher, sessionStorage: store('1') }), false, 'See it as a student');
    assert.equal(canUseGoogle({ ...teacher, __aaBlocked: (u) => u === PLATFORM_SRC }), false, 'the demo');
    assert.equal(canUseGoogle(null), false);
});

test('the post body is the approved line', () => {
    assert.equal(GC_BODY, "Open this and type a nickname if it asks. It's free, with no account needed.");
});
