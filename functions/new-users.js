// Insider's New users panel (AA-112, RB1): the accounts made in the last 14 days, newest first,
// read live so someone who signed up an hour ago shows even when the rollup last ran days ago.
//
// COST. It never reads a whole collection. Firebase Auth's listUsers (not a Firestore read)
// gives every account's creation date; only the accounts made in the window have their
// profile read, one getDoc each, at most PROFILE_CAP. The profiles have no creation-date
// field (users/{uid} keeps lastLogin, which moves on every visit), so a ranged Firestore query
// is not possible: Auth is the only record of when an account was made.
//
// WHO IS WHAT. The rollup's rules, from functions/rollups.js: isTeacherAccount (a teacher), and
// viaOf (how they sign in; 'guest' is an anonymous account that never saved). Everyone else is
// a student. ownsClass is passed as false: making a class sets role 'teacher' on the profile,
// which the first rule already reads, and checking classrooms would cost a query per person.
//
// PROFILE READS GO TO SIGNED-IN ACCOUNTS FIRST. Every student visit can make an anonymous
// account, so a busy fortnight can hold hundreds. Accounts with a sign-in (Google, email, a save
// code) are read first, then anonymous ones, newest first within each, up to the cap. An
// anonymous account past the cap is still counted as a guest: Auth alone says it has no sign-in.
//
// PRIVACY. Admin-only (the callable checks isAdmin). Returns a name or email, role, dates and
// the sign-in kind (and, for a teacher, their Auth account's own name): no visits, no answers. A save-code account's address is never returned
// (it is derived from the code); it shows as "Save code".
'use strict';

const { isTeacherAccount, viaOf, SAVE_DOMAIN } = require('./rollups');

const DAY = 86400000;
const WINDOW_DAYS = 14;
const PROFILE_CAP = 100;

function createNewUsers({ db, auth, appId, now = () => Date.now() }) {
    const users = db.collection('artifacts').doc(appId).collection('users');

    async function listAccounts(sinceMs) {
        const out = []; let token;
        do {
            const page = await auth.listUsers(1000, token);
            page.users.forEach((u) => {
                const createdMs = Date.parse((u.metadata && u.metadata.creationTime) || '') || 0;
                if (createdMs < sinceMs) return;
                const providers = (u.providerData || []).map((p) => p.providerId);
                out.push({
                    uid: u.uid, createdMs, providers,
                    email: u.email ? u.email.toLowerCase() : '',
                    authName: u.displayName || '',
                    lastSignInMs: Date.parse((u.metadata && u.metadata.lastSignInTime) || '') || 0,
                    anonymous: !providers.length && !u.email,
                });
            });
            token = page.pageToken;
        } while (token);
        return out;
    }

    function rowOf(acct, profile) {
        const u = profile || null;
        const via = viaOf(u, acct);
        const role = isTeacherAccount(u, false, acct) ? 'teacher' : via === 'guest' ? 'guest' : 'student';
        const email = String((u && u.email) || acct.email || '');
        const shownEmail = email.endsWith(SAVE_DOMAIN) ? '' : email;
        return {
            uid: acct.uid, role, via, createdMs: acct.createdMs, lastSignInMs: acct.lastSignInMs || null,
            name: String((u && u.displayName) || acct.authName || '').slice(0, 80),
            // A teacher's own account name from Auth (Google's), apart from the profile's name,
            // which can be a generated nickname (AA-116b). Never a student's.
            authName: role === 'teacher' ? String(acct.authName || '').slice(0, 80) : '',
            email: shownEmail, isTest: !!(u && u.isTest === true), profile: !!u,
        };
    }

    async function list({ days = WINDOW_DAYS, cap = PROFILE_CAP } = {}) {
        const t0 = now();
        const accounts = (await listAccounts(t0 - days * DAY)).sort((a, b) => b.createdMs - a.createdMs || (a.uid < b.uid ? -1 : 1));
        // Signed-in accounts first, then anonymous ones; newest first within each.
        const toRead = [...accounts.filter((a) => !a.anonymous), ...accounts.filter((a) => a.anonymous)].slice(0, cap);
        const snaps = toRead.length ? await db.getAll(...toRead.map((a) => users.doc(a.uid))) : [];
        const profiles = new Map(snaps.map((s) => [s.id, s.exists ? s.data() : null]));
        const rows = toRead.map((a) => rowOf(a, profiles.get(a.uid))).sort((a, b) => b.createdMs - a.createdMs || (a.uid < b.uid ? -1 : 1));
        const unread = accounts.length - toRead.length;
        const counts = { teacher: 0, student: 0, guest: 0 };
        rows.forEach((r) => { counts[r.role]++; });
        // Past the cap: an anonymous account is a guest by Auth alone; a signed-in one is unknown.
        const read = new Set(toRead.map((a) => a.uid));
        const unreadSignedIn = accounts.filter((a) => !read.has(a.uid) && !a.anonymous).length;
        counts.guest += unread - unreadSignedIn;
        return { asOf: t0, days, total: accounts.length, counts, unread, unreadSignedIn, profilesRead: toRead.length, rows };
    }
    return { list };
}

module.exports = { createNewUsers, WINDOW_DAYS, PROFILE_CAP };
