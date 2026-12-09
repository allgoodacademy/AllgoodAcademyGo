// Unit tests for scripts/check-external-links.mjs (AA-85). No network: these cover how links
// are pulled out of pages and how a "soft 404" is recognised.
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractLinks, softNotFound, collect } from '../scripts/check-external-links.mjs';

test('pulls links out of markup and inline script strings', () => {
  const html = `<a href="https://pubs.usgs.gov/gip/dinosaurs/together.html">USGS</a>
    <script>var s=src('Smithsonian Institution, "Trilobite"','https://www.si.edu/object/trilobite:nmnheducation_10020194');</script>
    <p>See https://www.nps.gov/pefo/learn/nature/petrified-wood.htm.</p>
    <a href="https://example.com/a?b=1&amp;c=2">x</a>`;
  assert.deepEqual(extractLinks(html).sort(), [
    'https://pubs.usgs.gov/gip/dinosaurs/together.html',
    'https://www.nps.gov/pefo/learn/nature/petrified-wood.htm',
    'https://www.si.edu/object/trilobite:nmnheducation_10020194',
  ]);
});

test('skips namespaces, template strings and mock address bars; keeps balanced parens', () => {
  const text = `<svg xmlns="http://www.w3.org/2000/svg"></svg> \`https://x.org/\${id}\`
    <span>https://search.web/results</span> (https://en.wikipedia.org/wiki/Foo_(bar))`;
  assert.deepEqual(extractLinks(text), ['https://en.wikipedia.org/wiki/Foo_(bar)']);
});

test('a 200 that says "Oops!" or "Page not found" is a soft 404', () => {
  assert.match(softNotFound('<html><head><title>Oops! | U.S. Geological Survey</title></head></html>'), /Oops/);
  assert.match(softNotFound('<title>AMNH</title><h1>Page <span>not found</span></h1>'), /first heading/);
  assert.match(softNotFound('<title>404 Error</title>'), /404/);
  assert.equal(softNotFound('<title>Did All the Dinosaurs Live Together?</title><h1>Dinosaurs</h1>'), '');
});

test('The Dig carries the two new sources and neither dead one', () => {
  const links = [...collect().entries()];
  const dig = links.filter(([, pages]) => pages.has('public/simulations/the-dig/index.html')).map(([u]) => u);
  assert.ok(dig.includes('https://pubs.usgs.gov/gip/dinosaurs/together.html'));
  assert.ok(dig.includes('https://www.si.edu/object/trilobite:nmnheducation_10020194'));
  for (const [u] of links) {
    assert.ok(!u.includes('usgs.gov/faqs/did-all-dinosaurs'), `old USGS FAQ still linked: ${u}`);
    assert.ok(!u.includes('amnh.org'), `old AMNH page still linked: ${u}`);
  }
});
