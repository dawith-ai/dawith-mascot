#!/usr/bin/env node
/**
 * Build: inline CSS + JS into one self-contained dist/index.html,
 * copy the drop-in component, and emit a deploy-ready dist/ folder.
 *
 * Layout: this script, index.html, studio.css, studio.js and dawith-mascot.js
 * sit side by side in the repo root; dist/ is generated.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, 'dist');
mkdirSync(dist, { recursive: true });

const read = (f) => readFileSync(join(here, f), 'utf8');
let html = read('index.html');
const css = read('studio.css');
const component = read('dawith-mascot.js');
const studio = read('studio.js');

// NOTE: always pass a replacer *function* — the bundles contain `$$` and `$&`,
// and a replacer string would treat those as replacement patterns.
html = html.replace('<link rel="stylesheet" href="./studio.css">', () => `<style>\n${css}\n</style>`);
html = html.replace(
  '<script src="./dawith-mascot.js"></script>\n<script src="./studio.js"></script>',
  () => `<script>\n${component}\n</script>\n<script>\n${studio}\n</script>`
);

if (html.includes('./studio.css') || html.includes('./studio.js') || html.includes('./dawith-mascot.js')) {
  throw new Error('build: an unbundled asset reference is still present');
}

writeFileSync(join(dist, 'index.html'), html);
writeFileSync(join(dist, 'dawith-mascot.js'), component);
writeFileSync(join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\n');
writeFileSync(join(dist, '_headers'), [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '/dawith-mascot.js',
  '  Cache-Control: public, max-age=300',
  '  Access-Control-Allow-Origin: *',
  ''
].join('\n'));

// integrity check: the inlined bundle must match the source
const built = readFileSync(join(dist, 'index.html'), 'utf8');
if (!built.includes(component) || !built.includes(studio)) {
  throw new Error('build: inlined bundle does not match source (replacement pattern corruption?)');
}

const kb = (n) => Math.round(n / 1024) + ' KB';
console.log('dist/index.html      ', kb(readFileSync(join(dist, 'index.html')).length));
console.log('dist/dawith-mascot.js', kb(readFileSync(join(dist, 'dawith-mascot.js')).length));
console.log('dist:', readdirSync(dist).join(', '));
