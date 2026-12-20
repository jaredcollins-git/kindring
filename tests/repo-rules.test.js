'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// The functions run next to the shared store (Upstash, iad1) and Twilio's call servers (us1):
// a call turn makes several store round trips, so the store's region matters more than the patient's.
test('vercel.json pins the functions to iad1, next to the shared store and Twilio', () => {
  const vercel = JSON.parse(read('vercel.json'));
  assert.deepEqual(vercel.regions, ['iad1']);
});

test('tokens.css defines motion duration and stagger tokens', () => {
  const tokens = read('public/css/tokens.css');
  for (const tok of ['--dur-1', '--dur-2', '--dur-3', '--stagger']) {
    assert.ok(tokens.includes(`${tok}:`), `tokens.css missing ${tok}`);
  }
});

test('index.html links print.css and print.css has @media print', () => {
  const html = read('public/index.html');
  assert.ok(html.includes('/css/print.css'), 'index.html must link /css/print.css');
  const printCss = read('public/css/print.css');
  assert.ok(printCss.includes('@media print'), 'print.css must contain @media print');
});

test('scripts/check.js SKIP_DIRS includes .impeccable and .polish', () => {
  const check = read('scripts/check.js');
  assert.ok(check.includes("'.impeccable'") && check.includes("'.polish'"));
});

test('docker-compose.yml has no required: false and lists all optional .env.example keys', () => {
  const compose = read('docker-compose.yml');
  assert.ok(!compose.includes('required:'), 'docker-compose.yml must not contain required:');
  const envExample = read('.env.example');
  const keys = envExample
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => l.split('=')[0].trim())
    .filter((k) => k !== 'PORT' && k !== 'DATA_DIR');
  assert.ok(keys.length >= 11, 'expected at least 11 optional keys in .env.example');
  for (const k of keys) {
    assert.ok(
      compose.includes(`${k}=\${${k}:-}`),
      `docker-compose.yml missing ${k}=\${${k}:-}`
    );
  }
});

test('Home art and footer render without a late swap (no jitter on refresh)', () => {
  assert.ok(!read('public/js/signature.js').includes('footer-loop'), 'signature.js must not swap in footer-loop.svg');
  const hero = read('public/js/home/hero.js');
  assert.ok(!/fetch\(\s*['"]\/img\/(photos\/)?manifest\.json/.test(hero), 'hero art is set synchronously, not after a manifest fetch');
  for (const key of ['doctor', 'keypad-grandmother', 'listening-grandfather', 'grandchildren-setup', 'family-daughter']) {
    assert.ok(fs.existsSync(path.join(ROOT, 'public/img/photos', `${key}.webp`)), `missing public/img/photos/${key}.webp`);
    assert.ok(fs.statSync(path.join(ROOT, 'public/img/photos', `${key}.webp`)).size < 250 * 1024, `${key}.webp is over 250 KB`);
  }
});

test('Care cards have no border', () => {
  const css = read('public/css/care-card.css');
  const rule = css.slice(css.indexOf('.ct-care-card {'), css.indexOf('}', css.indexOf('.ct-care-card {')));
  assert.match(rule, /border:\s*0/, '.ct-care-card must set border: 0');
});

test('server starts even when public/ is read-only (Docker runs as node)', () => {
  const src = read('server/index.js');
  assert.match(src, /try\s*\{\s*require\('\.\.\/scripts\/copy-assets'\);\s*\}\s*catch/, 'copy-assets at start must be wrapped in try/catch');
});
