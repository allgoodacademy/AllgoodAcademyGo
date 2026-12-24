// GOOGLE ANALYTICS: THE ONE LOADER (CK1, AA-190, 2026-12-23).
//
// Every page that uses Google Analytics loads it through this file, so the two promises in the
// Privacy Policy (/privacy.html#cookies) hold everywhere:
//   1. It loads nothing when this browser has turned visit counts off (localStorage
//      ag_no_counts = '1', set by the button in that section), or when the browser sends Global
//      Privacy Control. If storage can't be read, we can't see the choice, so nothing loads.
//   2. Google's advertising features are off on every property (AD_FEATURES_OFF).
//
// Public pages:       <script src="/js/visit-counts.js" data-ga="public"></script>  (loads at once)
// Teachers only:      <script src="/js/visit-counts.js"></script>, then AG_ANALYTICS.load(id) behind
//                     the page's own teacher gate (/dashboard/, /mission-control/).
// The privacy page:   the same bare tag, for the button. It never loads Google Analytics.
// Never on a lesson, game, simulation or story. scripts/check-invariants.js [ga4] fails any page
// that loads Google Analytics another way. When nothing loads, window.gtag does not exist: guard
// every call with typeof window.gtag === 'function'. The file is not called analytics.js because
// ad blockers drop that name, and the button below has to work for the people who use one; a page
// still guards window.AG_ANALYTICS, in case this file never arrives.
(function () {
  'use strict';
  var KEY = 'ag_no_counts';
  var PUBLIC_ID = 'G-P6DZJ685W6';      // public pages, and a teacher's funnel events
  var PRODUCT_ID = 'G-EN4M7T3BLQ';     // the dashboard, signed-in teachers only
  var AD_FEATURES_OFF = { allow_google_signals: false, allow_ad_personalization_signals: false };
  var COOKIE = /^(_ga|_ga_.*|_gid|_gat.*)$/;

  function gpc() { return navigator.globalPrivacyControl === true; }
  // true / false, or null when storage can't be read.
  function off() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return null; } }
  function allowed() { return !gpc() && off() === false; }

  // The cookies Google Analytics set on this site: ours to delete. A cookie is only deleted under
  // the domain it was set on, so each parent domain is tried.
  function clearCookies() {
    try {
      var parts = location.hostname.split('.');
      document.cookie.split(';').forEach(function (c) {
        var name = c.split('=')[0].trim();
        if (!COOKIE.test(name)) return;
        var gone = name + '=; Max-Age=0; path=/';
        document.cookie = gone;
        for (var i = 0; i < parts.length - 1; i++) document.cookie = gone + '; domain=.' + parts.slice(i).join('.');
      });
    } catch (e) { /* cookies blocked: nothing to clear */ }
  }
  // Google's own switch: a library already running in this tab stops sending and setting cookies.
  function silence(on) { window['ga-disable-' + PUBLIC_ID] = on; window['ga-disable-' + PRODUCT_ID] = on; }

  // Adds a property to a page whose library is already loaded.
  function config(id, extra) {
    if (typeof window.gtag !== 'function') return false;
    var o = {}, k;
    for (k in extra || {}) o[k] = extra[k];
    for (k in AD_FEATURES_OFF) o[k] = AD_FEATURES_OFF[k];
    window.gtag('config', id, o);
    return true;
  }
  // Loads the library for one property. Returns its <script>, or null when nothing was loaded.
  function load(id) {
    if (!allowed()) { clearCookies(); return null; }
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    config(id);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(s);
    return s;
  }
  // The button. Returns false when the choice couldn't be saved.
  function setOff(on) {
    try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) { return false; }
    silence(on);
    if (on) clearCookies();
    return true;
  }
  // Turned off in one tab: every other open tab stops too.
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY && e.key !== null) return;
    var now = off() === true;
    silence(now);
    if (now) clearCookies();
  });

  window.AG_ANALYTICS = { KEY: KEY, gpc: gpc, off: off, allowed: allowed, load: load, config: config, setOff: setOff };
  var me = document.currentScript;
  if (me && me.getAttribute('data-ga') === 'public') load(PUBLIC_ID);
})();
