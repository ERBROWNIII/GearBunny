const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', 'dist');
const rules = [];
for (const line of fs.readFileSync(path.join(root, '_headers'), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  if (!/^\s/.test(line)) rules.push({ route: line.trim(), headers: {} });
  else {
    const separator = line.indexOf(':');
    if (separator < 0 || !rules.length) throw new Error('Invalid _headers rule: ' + line);
    rules.at(-1).headers[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  }
}
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'
};
http.createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch { response.writeHead(400).end(); return; }
  for (const rule of rules) {
    if (rule.route === '/*' || rule.route === pathname) {
      for (const [name, value] of Object.entries(rule.headers)) response.setHeader(name, value);
    }
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
  fs.readFile(file, (error, contents) => {
    if (error) {
      if (['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error.code)) response.writeHead(404).end('Not found');
      else { console.error(error); response.writeHead(500).end('Unable to read asset'); }
      return;
    }
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    response.end(request.method === 'HEAD' ? undefined : contents);
  });
}).listen(8765, '127.0.0.1', () => console.log('Production artifact: http://127.0.0.1:8765'));
