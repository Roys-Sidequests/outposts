// Writes the file list and a fingerprint of their contents into sw.js, so phones notice new versions.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root));

export function stamped() {
  const inside = (dir) => readdirSync(new URL(dir, root)).sort().map((f) => dir + f);
  const files = ['index.html', 'style.css', 'manifest.webmanifest', ...inside('src/'), ...inside('icons/')];
  const hash = createHash('sha256');
  for (const f of files) hash.update(f).update(read(f));
  return read('sw.js').toString()
    .replace(/const VERSION = .*;/, `const VERSION = '${hash.digest('hex').slice(0, 12)}';`)
    .replace(/const FILES = .*;/, `const FILES = ${JSON.stringify(['./', ...files])};`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) writeFileSync(new URL('sw.js', root), stamped());
