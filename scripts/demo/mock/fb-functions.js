// DEMO ONLY (AA-133): stand-in for firebase-functions.js. Callables answer as if they worked
// and change nothing: no request leaves the browser.
export function getFunctions() { return {}; }
export function connectFunctionsEmulator() {}
export function httpsCallable(fns, name) {
    return async (data) => { console.info('[demo] callable', name, data); return { data: { ok: true, demo: true } }; };
}
