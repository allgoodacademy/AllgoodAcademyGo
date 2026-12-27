// THE GOOGLE ANALYTICS RULE (CK1, AA-190): one loader, on named pages only. Used by
// scripts/check-invariants.js [ga4]; tests/visit-counts.test.mjs proves it fails a bad page.
'use strict';

const GA_LOADER = 'public/js/visit-counts.js';
const GA_LOADER_REF = /["'`(]\s*(?:https?:\/\/[^"'`]*)?(?:\.{1,2}\/|\/)*js\/visit-counts\.js/;
const GA_PUBLIC_TAG = '<script src="/js/visit-counts.js" data-ga="public"></script>';
const GA_OTHER_WAY = /googletagmanager\.com|google-analytics\.com|gtag\/js|gtag\(\s*["'`]config["'`]|firebase-analytics/;
const GA_LOAD_CALL = /AG_ANALYTICS\s*(?:\.|\?\.)\s*load\s*\(/;
// Public pages: load it for every visitor who hasn't turned it off. The How I build pages too.
const GA_PUBLIC_PAGES = (f) => ['public/for-teachers/index.html', 'public/about/index.html'].includes(f)
  || /^public\/how-i-build\/(?:[^/]+\/)?index\.html$/.test(f);
// Teachers only: each call sits behind the gates checked below.
const GA_GATED_PAGES = new Set(['public/dashboard/index.html', 'public/jsh/index.html', 'public/educational-games/index.html', 'public/simulations/index.html', 'public/mission-control/index.html']);
// The Privacy Policy has the button, and never loads analytics itself.
const GA_BUTTON_PAGE = 'public/privacy.html';
// Comments may name Google's addresses; code may not. (A URL's own // is not a comment.)
const stripComments = (src) => src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}(,])\/\/.*$/gm, '$1');
function gaProblems(file, raw) {
  const out = [];
  const src = stripComments(raw);
  if (file === GA_LOADER) {
    for (const k of ['allow_google_signals: false', 'allow_ad_personalization_signals: false', 'globalPrivacyControl', 'ag_no_counts']) {
      if (!src.includes(k)) out.push(`the analytics loader lost "${k}", which the Privacy Policy promises.`);
    }
    return out;
  }
  const other = GA_OTHER_WAY.exec(src);
  if (other) out.push(`loads or configures Google Analytics itself ("${other[0]}"). Use ${GA_LOADER}, which honors "Turn off visit counts" and Global Privacy Control.`);
  const isPublic = GA_PUBLIC_PAGES(file), isGated = GA_GATED_PAGES.has(file);
  if (isPublic && !src.includes(GA_PUBLIC_TAG)) out.push(`is a public page without the analytics tag: ${GA_PUBLIC_TAG}`);
  if (!isPublic && !isGated && file !== GA_BUTTON_PAGE && GA_LOADER_REF.test(src)) out.push('loads the analytics loader. Google Analytics is only for the public pages, and for signed-in teachers on /dashboard/ and /mission-control/.');
  if (!isPublic && /data-ga\s*=/.test(src)) out.push('has data-ga, which loads Google Analytics for everyone who opens the page.');
  if (!isGated && GA_LOAD_CALL.test(src)) out.push('calls AG_ANALYTICS.load(). Only /dashboard/ and /mission-control/ may, behind their teacher gates.');
  return out;
}

module.exports = { GA_LOADER, GA_LOADER_REF, GA_PUBLIC_TAG, GA_OTHER_WAY, GA_LOAD_CALL, GA_PUBLIC_PAGES, gaProblems };
