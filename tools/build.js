#!/usr/bin/env node
// Inlines src/style.css, src/engine.js and src/app.js into src/index.template.html
// and writes the single self-contained page to index.html (what GitHub Pages serves).
//   node tools/build.js          write index.html
//   node tools/build.js --check  fail if index.html is out of date with src/
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const engine = read('src/engine.js');
const app = read('src/app.js');
for (const [name, code] of [['engine.js', engine], ['app.js', app]]) {
  if (code.includes('</script')) throw new Error(name + ' contains "</script", which would end the inline script early');
}
const html = read('src/index.template.html')
  .replace('/*CSS*/', () => read('src/style.css'))
  .replace('/*ENGINE*/', () => engine)
  .replace('/*APP*/', () => app);

const out = path.join(root, 'index.html');
if (process.argv.includes('--check')) {
  const current = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (current !== html) {
    console.error('index.html is out of date. Run: npm run build');
    process.exit(1);
  }
  console.log('index.html is up to date with src/');
} else {
  fs.writeFileSync(out, html);
  console.log('wrote index.html (' + Math.round(html.length / 1024) + ' KB)');
}
