// DEMO ONLY (AA-133): stand-in for firebase-functions.js. Callables answer as if they worked
// and change nothing: no request leaves the browser.
export function getFunctions() { return {}; }
export function connectFunctionsEmulator() {}
export function httpsCallable(fns, name) {
    // Its preview has counts to show; the demo has none, so Delete this class says so instead.
    if (name === 'teacherDeleteClass') return async () => { throw Object.assign(new Error('This is the demo, so classes stay. Nothing was deleted.'), { code: 'functions/failed-precondition' }); };
    if (name === 'teacherRemoveStudent') return async () => { throw Object.assign(new Error('This is the demo, so students stay. Nobody was removed.'), { code: 'functions/failed-precondition' }); };
    return async (data) => { console.info('[demo] callable', name, data); return { data: { ok: true, demo: true } }; };
}
