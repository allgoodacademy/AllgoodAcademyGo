// DEMO ONLY (AA-133): stand-in for firebase-app.js. /demo/ pages never load the real SDK:
// the import map that scripts/build-demo.mjs puts first in every demo page points every
// https://www.gstatic.com/firebasejs/… import at these files.
const APP = { name: '[DEFAULT]', options: {}, automaticDataCollectionEnabled: false };
export function initializeApp(cfg) { APP.options = cfg || {}; return APP; }
export function getApp() { return APP; }
export function getApps() { return [APP]; }
export function deleteApp() { return Promise.resolve(); }
export const SDK_VERSION = 'demo';
