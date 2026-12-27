// WHO IS SIGNED IN, on the For teachers pages (AA-261). Firebase loads only where this browser has a
// teacher's session (ag_account, /js/auth-core.js), so a visitor never asks for it. The flag is a hint:
// the account's own profile decides, and a browser that isn't a teacher's gets the public page back.
// It never starts a session.
export const hinted = () => { try { return localStorage.getItem('ag_account') === '1'; } catch (e) { return false; } };

let found = null;
export function teacher() {
    if (!found) found = hinted() ? find().catch((e) => { console.warn('[For teachers]', e && (e.code || e.message)); return null; }) : Promise.resolve(null);
    return found;
}
async function find() {
    await import('/js/auth-core.js');
    const A = window.AuthCore;
    const user = await A.waitForAuthReady();
    const account = user && !user.isAnonymous ? await A.getAccount(user.uid) : null;
    if (!account || account.role !== 'teacher') { document.documentElement.classList.remove('ab-teacher'); return null; }
    paintBar(user, account);
    await import('/js/telemetry.js').catch(() => {});   // the teacher channel; no learner session
    return { user, account };
}
// The bar's account button gets her initial, as on the dashboard (textContent only).
function paintBar(user, account) {
    const name = String(account.displayName || user.displayName || user.email || '').trim();
    const btn = document.getElementById('ab-av'), line = document.getElementById('ab-name');
    if (!name || !btn || !line) return;
    btn.textContent = name[0].toUpperCase();
    line.textContent = name;
    line.hidden = false;
}

// The plan, read the way Mission Control reads it (teacher.js readPlan): anything unreadable is Free.
export async function isPro(user) {
    const A = window.AuthCore;
    try {
        const { getDoc, doc } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
        const snap = await getDoc(doc(A.db, 'artifacts', A.appId, 'teacher_plans', user.uid));
        const d = snap.exists() ? snap.data() : {};
        const until = d.proUntil && d.proUntil.toMillis ? d.proUntil.toMillis() : Number(d.proUntil) || 0;
        return d.plan === 'pro' && until > Date.now();
    } catch (e) { console.warn('[For teachers] plan unreadable, showing the free plan', e && e.code); return false; }
}
// Insider's refund check (AA-34): the day she last downloaded a Pro guide, once a day per browser, the
// same stamp and the same storage key as Mission Control's recordProUse().
export async function stampProGuide(user) {
    const k = `ag-pro-use:${user.uid}:lastGuideAt`, day = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem(k) === day) return; localStorage.setItem(k, day); } catch (e) { /* storage blocked: write anyway */ }
    const A = window.AuthCore;
    try {
        const { setDoc, doc, serverTimestamp } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
        await setDoc(doc(A.db, 'artifacts', A.appId, 'teacher_pro_use', user.uid), { lastGuideAt: serverTimestamp() }, { merge: true });
    } catch (e) { console.warn('[For teachers] pro-use stamp not saved', e && e.code); }
}
