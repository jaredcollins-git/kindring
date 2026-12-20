'use strict';
// Copies self-hosted fonts and the smooth scroll script from node_modules into public/ so the app
// works offline with no build step. Runs on npm install (postinstall), before start, and in Docker.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'public', 'fonts');
const wanted = [
  ['noto-sans', 'noto-sans-latin', 'Noto Sans', ''],
  // The file's own letter ranges, so a page loads these only when it shows such letters. Chinese and
  // Korean use the device's own fonts (see --font-sans): bundling them would add many megabytes.
  ['noto-sans', 'noto-sans-latin-ext', 'Noto Sans', 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF'],
  ['noto-sans', 'noto-sans-vietnamese', 'Noto Sans', 'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB'],
  ['newsreader', 'newsreader-latin', 'Newsreader', ''],
];
fs.mkdirSync(out, { recursive: true });
let copied = 0;
const faces = [];
for (const [pkg, prefix, family, range] of wanted) {
  const dir = path.join(root, 'node_modules', '@fontsource', pkg, 'files');
  for (const w of [400, 500, 700]) {
    for (const style of ['normal', 'italic']) {
      const file = `${prefix}-${w}-${style}.woff2`;
      const dest = path.join(out, file);
      if (fs.existsSync(dir)) {
        const src = path.join(dir, file);
        if (fs.existsSync(src)) { fs.copyFileSync(src, dest); copied++; }
      }
      if (fs.existsSync(dest)) {
        // Keep normal weights (and italic only for Newsreader) so fonts.css only references existing files
        if (style === 'normal' || pkg === 'newsreader') {
          const ur = range ? `\n  unicode-range: ${range};` : '';
          faces.push(`@font-face {\n  font-family: "${family}";\n  font-style: ${style};\n  font-weight: ${w};\n  font-display: swap;\n  src: url("../fonts/${file}") format("woff2");${ur}\n}`);
        }
      }
    }
  }
}
fs.writeFileSync(path.join(root, 'public', 'css', 'fonts.css'), faces.join('\n') + '\n');
console.log(`fonts: ${copied} files copied, ${faces.length} @font-face rules in public/css/fonts.css`);

const vendor = path.join(root, 'public', 'vendor');
fs.mkdirSync(vendor, { recursive: true });
const lenis = path.join(root, 'node_modules', 'lenis', 'dist', 'lenis.min.js');
const lenisDest = path.join(vendor, 'lenis.min.js');
if (fs.existsSync(lenis)) {
  fs.copyFileSync(lenis, lenisDest);
  console.log('vendor: lenis.min.js in public/vendor');
} else if (!fs.existsSync(lenisDest)) {
  fs.writeFileSync(lenisDest, '/* optional lenis smooth scroll fallback */\n');
  console.log('vendor: wrote fallback lenis.min.js in public/vendor');
}
