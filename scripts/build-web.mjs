import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const androidWebDir = path.join(root, 'dist', 'android');
export const assets = [
  'index.html', 'app.css', 'alpha-lab.css', 'alpha-lab.js', 'gear-refine.css',
  'gear-refine.js', 'activity-hub.css', 'activity-hub.js', 'gb-consolidated.css',
  'gb-consolidated-core.js', 'gb-consolidated.js', 'manifest.webmanifest',
  'favicon.ico', 'icons', 'js'
];

export async function buildWeb(destination = androidWebDir) {
  await fs.mkdir(destination, { recursive: true });
  for (const asset of assets) await fs.cp(path.join(root, asset), path.join(destination, asset), { recursive: true });
  let html = await fs.readFile(path.join(destination, 'index.html'), 'utf8');
  const headers = await fs.readFile(path.join(root, '_headers'), 'utf8');
  const policy = headers.match(/Content-Security-Policy: (.+)/);
  if (!policy) throw new Error('Application CSP is missing');
  const csp = policy[1].replace(/; frame-ancestors 'none'/, '');
  html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<meta name="referrer" content="no-referrer">`);
  html = html.replace('</head>', '<script defer src="native.js"></script>\n</head>');
  await fs.writeFile(path.join(destination, 'index.html'), html);
  const actionsFile = path.join(destination, 'js', 'actions.js');
  const actions = await fs.readFile(actionsFile, 'utf8');
  const anchor = 'if ("serviceWorker" in navigator && location.protocol !== "file:")';
  if (actions.split(anchor).length !== 2) throw new Error('Service worker registration anchor changed');
  // Packaged assets must not be replaced by an old web service-worker cache.
  await fs.writeFile(actionsFile, actions.replace(anchor, 'if (!window.GBNative && "serviceWorker" in navigator && location.protocol !== "file:")'));
  await build({
    entryPoints: [path.join(root, 'src', 'native-entry.mjs')],
    outfile: path.join(destination, 'native.js'),
    bundle: true, format: 'iife', platform: 'browser', target: 'chrome105'
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildWeb(androidWebDir);
