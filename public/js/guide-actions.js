// GETTING A TEACHER GUIDE (AA-261, moved out of /mission-control/teacher.js). One set of clicks for the
// two places that offer guides: the For teachers hub (/for-teachers/hub.js) and each lesson's page on
// the dashboard (showcase-teacher.js, wired by teacher.js). The markup says which kind it is:
//   data-guide-track="<id>"                 a Teachers Pay Teachers link, or a free PDF as a plain link
//   data-guide-pdf="<url>" data-guide-id    a free PDF the site hosts (GUIDES `pdfUrl`), in a new tab
//   data-guide-path="<path>" data-guide-id  a paid PDF in Firebase Storage, for Pro
// Each one records guide_download { guide, via: 'tpt' | 'site' | 'pro' }.
// - The last two are <button>s, not visible <a href="….pdf">, on purpose: PDF-helper browser
//   extensions attach their own "Open" chips to visible PDF links.
// - Storage hands back a short-lived link only if storage.rules says this teacher is Pro; a free
//   teacher gets 403 whatever a page shows. Its SDK loads on the first click, not with the page.
let storageApi = null;
async function guideLink(path) {
    if (!storageApi) {
        const [{ getApp }, st] = await Promise.all([
            import('https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js'),
            import('https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js'),
        ]);
        storageApi = { st, storage: st.getStorage(getApp()) };
    }
    return storageApi.st.getDownloadURL(storageApi.st.ref(storageApi.storage, path));
}
// track(name, params); proUsed(): a Pro guide was downloaded; fail(message, button).
export function wireGuides({ track, proUsed, fail }) {
    document.addEventListener('click', async (e) => {
        const t = e.target.closest('[data-guide-track]');
        if (t) { track('guide_download', { guide: t.dataset.guideTrack, via: /^\/for-teachers\/guides\//.test(t.getAttribute('href') || '') ? 'site' : 'tpt' }); return; }
        const f = e.target.closest('[data-guide-pdf]');
        if (f) { track('guide_download', { guide: f.dataset.guideId, via: 'site' }); window.open(f.dataset.guidePdf, '_blank', 'noopener'); return; }
        const b = e.target.closest('[data-guide-path]');
        if (!b) return;
        e.preventDefault();
        track('guide_download', { guide: b.dataset.guideId, via: 'pro' });
        proUsed();
        const label = b.innerHTML;
        b.disabled = true; b.textContent = 'Preparing…';
        try {
            const url = await guideLink(b.dataset.guidePath);
            // A cross-origin link ignores the download attribute, so it opens in a new tab,
            // where the PDF viewer has its own download button.
            window.open(url, '_blank', 'noopener');
        } catch (err) {
            console.warn('[Guides] guide download failed', err && err.code);
            fail(err && err.code === 'storage/unauthorized'
                ? 'That guide is part of Pro. If you just upgraded, reload the page.'
                : "Couldn't get that guide just now. Try again in a moment.", b);
        } finally {
            b.disabled = false; b.innerHTML = label;
        }
    });
}
