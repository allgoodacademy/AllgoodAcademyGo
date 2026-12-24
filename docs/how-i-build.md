# How I build: the hub and its articles (AA-41)

`/how-i-build/` is a blog-style hub of founder articles, grouped by topic. How William uses
AI is three sentences on the About page (`/about/#ai`), repeated in the Help topic "How we use AI";
the old `/how-i-build/ai/` page is gone and redirects there (AA-194). The hub has no "Start here"
card, so it differs from the approved mockup there. The footer link "Articles" points at the hub.

## Where things live

| What | Where |
|---|---|
| Every article, topic and Try-it panel (the one source) | `content/articles.json` |
| The generator | `scripts/build-how-i-build.js` (CSS in `scripts/how-i-build/styles.js`) |
| Generated pages | `public/how-i-build/index.html`, `public/how-i-build/<slug>/index.html` |
| RSS (titled with each H1) | `public/how-i-build/feed.xml` |
| Sitemap | `public/sitemap.xml` (site pages from `nav/nav.js` + every article) |
| Share images, 1200×630 | `public/how-i-build/<slug>/share.png`, hashes in `content/share-images.json` |
| Article list for Insider and the rollup | `public/data/how-i-build-articles.json` → `functions/shared/` |
| Approved mockups | `docs/mockups/how-i-build-hub-v1.9.html`, `docs/mockups/article-*.html` |
| Counters, votes, Try-it hand-off | `public/js/article.js` (see `docs/insider-analytics.md`, section 1) |

## Adding or changing an article

1. Edit `content/articles.json`. Article fields: `slug`, `title` (the H1, in William's voice),
   optional `seoTitle` (leads with the teacher's search phrase; used in the browser tab),
   `dek` (also the meta description), `topic`, optional `labPack`, `readMinutes`, `excerpt`,
   `body`, optional `standards`, `sources`, optional `pillar` and `related`, `tryIt`, `art`,
   optional `bylineRole`. Topic fields: `id`, `name`, `icon`, `intro`.
2. Body blocks: `p`, `h2`, `ul`, `aside` (side note), `chart` (compact table with caption
   beside it), `pair` (the two cards), `photo`, `labCase` (a Case as students see it),
   `labCards`, `challenge`, `pull`. `standards` is a box in `list` or `table` form, with a
   `framework` line and optional `guideUrl`. `sources` is the list at the end of the body.
3. Add the slug to `launchedSlugs` once it goes live.
4. Add the new page to `PAGES` in `nav/nav.js` (the generator renders the nav itself; the
   entry is what lets `npm run check:nav` cover it), then run
   `npm run build:how-i-build -- --share` (renders the share images with Playwright).
5. Run `node scripts/sync-functions-shared.js` and `node --test tests/how-i-build.test.mjs`.

## Rules the build enforces

- **Topics are only a field, never in the URL.** Moving an article to another topic moves its
  card on the hub and keeps its URL. A topic with no article is hidden (Simulations, at
  launch). One article in a topic: the lead card spans the row; two or more: the grid.
- **Slugs never change after launch** (`launchedSlugs`); at most 40 characters, since the slug
  is also the `utm_campaign` on Try it in class.
- `<title>` is `seoTitle` (or the H1) plus " | Allgood Academy" only if that stays ≤ 60
  characters. The H1 stays on the page and on the share image. A title over 3 lines on the
  share image fails the build.
- **Sources are listed at the end, never linked inline.** A link to another article is fine.
- Research is "informed by" or "draws on", never "proven".
- Standards codes must match specific Cases or parts of the Lab or historia.
- No dates and no counts in public copy; no comments, no public view or vote counts.

`npm run check:how-i-build` (CI) fails when a generated file or share image is out of date.
