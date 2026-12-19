import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { androidWebDir, buildWeb, root } from './build-web.mjs';
import { applyNative } from './apply-native.mjs';

const webBuild = spawnSync(process.execPath, [path.join(root, 'scripts', 'build.cjs')], { cwd: root, stdio: 'inherit' });
if (webBuild.error) throw webBuild.error;
if (webBuild.status !== 0) throw new Error(`Web build failed (${webBuild.status})`);
await buildWeb(androidWebDir);
const cap = path.join(root, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
function run(...args) {
  const result = spawnSync(process.execPath, [cap, ...args], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Capacitor ${args.join(' ')} failed (${result.status})`);
}
if (!fs.existsSync(path.join(root, 'android'))) run('add', 'android');
run('sync', 'android');
await applyNative(path.join(root, 'android'));
