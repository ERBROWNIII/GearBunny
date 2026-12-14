const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const assets = [...html.matchAll(/(?:src|href)="([^"#?]+)(?:\?[^"]*)?"/g)]
  .map(match => match[1]).filter(file => !file.includes(':'));
const files = [...new Set([
  'index.html', 'sw.js', 'manifest.webmanifest', '_headers', 'favicon.ico', 'LICENSES.txt',
  ...assets,
  ...fs.readdirSync(path.join(root, 'icons'), { recursive: true })
    .map(file => 'icons/' + file).filter(file => fs.statSync(path.join(root, file)).isFile())
])].sort();
const hash = createHash('sha256');
for (const file of files) {
  if (path.isAbsolute(file) || file.split('/').includes('..')) throw new Error('Invalid asset path: ' + file);
  hash.update(file).update('\0').update(fs.readFileSync(path.join(root, file))).update('\0');
}
const version = hash.digest('hex').slice(0, 20);
fs.mkdirSync(output, { recursive: true });
// Remove stale output rather than publishing files from an earlier build.
for (const file of fs.readdirSync(output, { recursive: true })) {
  const target = path.join(output, file);
  if (fs.statSync(target).isFile() && !files.includes(file)) fs.unlinkSync(target);
}
for (const file of files) {
  let contents = fs.readFileSync(path.join(root, file));
  if (file === 'index.html' || file === 'sw.js') {
    contents = contents.toString().replaceAll('2026-12-12e', version);
  }
  const target = path.join(output, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, contents);
}
console.log(`Built ${files.length} public files in dist/ (shell ${version})`);
