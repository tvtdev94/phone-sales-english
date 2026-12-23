// Usage: node release.mjs 1.2.0
// Sets the version and records the hash of every app file in sw.js. Run it last, before committing.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) throw new Error('Usage: node release.mjs <x.y.z>');

const FILES = ['./', 'style.css', 'app.js', 'parse-lessons.js', 'version.js', 'content/lessons.md',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const at = (file) => new URL(file, import.meta.url);

writeFileSync(at('version.js'), `// Written by release.mjs.\nexport const VERSION = '${version}';\n`);
const hashes = Object.fromEntries(FILES.map((f) =>
  [f, createHash('sha256').update(readFileSync(at(f === './' ? 'index.html' : f))).digest('hex')]));
const sw = readFileSync(at('sw.js'), 'utf8')
  .replace(/^const VERSION = .*;$/m, `const VERSION = '${version}';`)
  .replace(/^const HASHES = \{[^}]*\};$/m, `const HASHES = ${JSON.stringify(hashes, null, 2)};`);
writeFileSync(at('sw.js'), sw);
console.log(`Ready to publish ${version}`);
