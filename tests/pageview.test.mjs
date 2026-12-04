// /js/pageview.js: the cookie-free page-view counter. Run: node --test tests/pageview.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.sessionStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) };
globalThis.window = { location: { search: '', host: 'allgoodacademy.com', hostname: 'allgoodacademy.com', pathname: '/' } };
globalThis.document = { referrer: '' };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (X11; CrOS x86_64) Chrome/130' }, configurable: true });
const { pathKey, counterDoc } = await import('../public/js/pageview.js');

test('only plain site paths are counted, and never a query string', () => {
  assert.equal(pathKey('/'), 'root');                 // AA-45: the root is the dashboard
  assert.equal(pathKey('/index.html'), 'root');
  assert.equal(pathKey('/home/'), 'home');            // the homepage moved to /home/
  assert.equal(pathKey('/welcome/student/'), 'welcome~student');
  assert.equal(pathKey('/welcome/teacher/'), 'welcome~teacher');
  assert.equal(pathKey('/espanol/'), 'espanol');
  assert.equal(pathKey('/espanol/el-viaje/'), 'espanol~el-viaje');
  assert.equal(pathKey('/simulations/watercycle/index.html'), 'simulations~watercycle');
  assert.equal(pathKey('/espanol/?name=sam'), null);
  assert.equal(pathKey('/a b/'), null);
  assert.equal(pathKey('/one/two/three/four/five/six/'), null);
});

test('a counter is the day, the path, the source tokens and the device: nothing about a person', () => {
  store.set('ag_src', JSON.stringify({ src: 'facebook', utmCampaign: 'Fall Launch!', refHost: 'l.facebook.com' }));
  const d = counterDoc('/espanol/el-viaje/', Date.parse('2026-11-28T15:00:00Z'));
  assert.deepEqual(d.fields, { day: '2026-11-28', path: '/espanol/el-viaje/', src: 'facebook', utmSource: '', utmMedium: '', utmCampaign: 'other', refHost: 'l.facebook.com', device: 'desktop' });
  assert.equal(d.id, '2026-11-28_espanol~el-viaje_facebook_-_-_other_l.facebook.com_desktop');
  assert.deepEqual(Object.keys(d.fields).sort(), ['day', 'device', 'path', 'refHost', 'src', 'utmCampaign', 'utmMedium', 'utmSource']);
  store.clear();
  assert.equal(counterDoc('/', Date.parse('2026-11-28T15:00:00Z')).id, '2026-11-28_root_-_-_-_-_-_desktop');
  assert.equal(counterDoc('/', Date.parse('2026-11-28T15:00:00Z')).fields.path, '/');
  assert.equal(counterDoc('/home/', Date.parse('2026-11-28T15:00:00Z')).id, '2026-11-28_home_-_-_-_-_-_desktop');
  assert.equal(counterDoc('/home/', Date.parse('2026-11-28T15:00:00Z')).fields.path, '/home/');
  const pick = counterDoc('/welcome/teacher/', Date.parse('2026-11-28T15:00:00Z'));
  assert.equal(pick.id, '2026-11-28_welcome~teacher_-_-_-_-_-_desktop');
  assert.equal(pick.fields.path, '/welcome/teacher/');
});

test('the counter and the rating prompt keep their promises in source', () => {
  const pv = readFileSync(new URL('../public/js/pageview.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/\buid\b|document\.cookie|localStorage|gtag|displayName|currentUser/.test(pv), 'pageview.js touches no identity, cookie or analytics library');
  assert.ok(/credentials: 'omit'/.test(pv));
  const rp = readFileSync(new URL('../public/js/rating-prompt.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/<textarea|<input|feedback:/.test(rp), 'the shared rating prompt has no text box and sends no comment');
  assert.ok(/pattern-lab/.test(rp) && /present/i.test(rp));
});
