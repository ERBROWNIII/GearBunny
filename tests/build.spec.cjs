const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
const read = file => fs.readFileSync(path.join(output, file), 'utf8');

test('publish artifact contains every shell and manifest resource, not repository internals', () => {
  const worker = { self: { addEventListener() {} } };
  vm.runInNewContext(read('sw.js'), worker);
  const html = read('index.html');
  assert.match(worker.CACHE, /^gearbunny-[a-f0-9]{20}$/);
  const urls = [...worker.SHELL, ...Array.from(html.matchAll(/(?:src|href)="([^"#]+)"/g), match => match[1])];
  const manifest = JSON.parse(read('manifest.webmanifest'));
  urls.push(...manifest.icons.map(icon => icon.src), manifest.start_url,
    ...manifest.shortcuts.flatMap(shortcut => [shortcut.url, ...shortcut.icons.map(icon => icon.src)]));
  for (const url of urls) {
    const resource = new URL(url, 'https://gearbunny.example');
    if (resource.origin !== 'https://gearbunny.example') continue;
    const file = resource.pathname.slice(1) || 'index.html';
    assert.ok(fs.statSync(path.join(output, file)).isFile(), `Missing public resource: ${url}`);
  }
  for (const match of html.matchAll(/(?:src|href)="([^"]+\?v=[^"]+)"/g)) {
    assert.ok(worker.SHELL.includes('/' + match[1]), `Asset not precached: ${match[1]}`);
    assert.ok(match[1].endsWith(worker.V));
  }
  const publicFiles = fs.readdirSync(output, { recursive: true }).filter(file => fs.statSync(path.join(output, file)).isFile());
  for (const file of publicFiles) {
    assert.ok(/^(?:icons\/.*\.png|js\/[^/]+\.js|[^/]+\.(?:html|css|js|webmanifest|ico)|_headers|LICENSES\.txt)$/.test(file), `Unexpected public file: ${file}`);
  }
  assert.equal(read('_headers'), fs.readFileSync(path.join(root, '_headers'), 'utf8'));
  assert.equal(read('manifest.webmanifest'), fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
});

test('build is reproducible and removes stale public files', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  fs.writeFileSync(path.join(output, 'stale-private-file.txt'), 'must not publish');
  const result = spawnSync(process.execPath, ['scripts/build.cjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(output, 'stale-private-file.txt')), false);
  assert.equal(read('index.html'), html);
  assert.equal(read('sw.js'), sw);
});

test('a navigation from another deploy cannot overwrite the installed offline shell', async () => {
  for (const sameBuild of [true, false]) {
    let fetchHandler;
    const writes = [], lifetime = [];
    const worker = {
      self: {
        location: { origin: 'https://gearbunny.example' },
        addEventListener(name, handler) { if (name === 'fetch') fetchHandler = handler; }
      },
      URL, Response,
      caches: { async open() { return { async put(url, response) { writes.push([url, await response.text()]); } }; } },
      fetch: async () => new Response(`<link href="app.css${sameBuild ? worker.V : '?v=next-deploy'}">`, { headers: { 'Content-Type': 'text/html' } })
    };
    vm.runInNewContext(read('sw.js'), worker);
    let response;
    fetchHandler({
      request: { url: 'https://gearbunny.example/', method: 'GET', mode: 'navigate' },
      respondWith(promise) { response = promise; },
      waitUntil(promise) { lifetime.push(promise); }
    });
    assert.equal((await response).status, 200);
    await Promise.all(lifetime);
    assert.equal(writes.length, sameBuild ? 1 : 0);
    if (sameBuild) assert.equal(writes[0][0], '/index.html');
  }
});

test('activation awaits shell-only cleanup and leaves current, user and unrelated caches untouched', async () => {
  for (const script of [fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), read('sw.js')]) {
    let activate, lifetime, claimed = false;
    const deleted = [];
    const stores = new Map();
    const stale = ['gearbunny-2026-12-11a', 'gearbunny-00000000000000000000', 'gearbunny-previous-release'];
    const worker = {
      self: {
        addEventListener(name, handler) { if (name === 'activate') activate = handler; },
        clients: {
          async claim() {
            assert.deepEqual(deleted.slice().sort(), stale.slice().sort(), 'cleanup must finish before claiming clients');
            claimed = true;
          }
        }
      },
      caches: {
        async keys() { return [...stores.keys()]; },
        async open(name) {
          assert.ok(stores.has(name), `activation must not create cache ${name}`);
          return {
            async match(url, options = {}) {
              return [...stores.get(name)].find(([key]) =>
                options.ignoreSearch ? key.split('?')[0] === url : key === url)?.[1];
            }
          };
        },
        async delete(name) {
          await new Promise(resolve => setImmediate(resolve));
          deleted.push(name);
          return stores.delete(name);
        }
      },
      indexedDB: { deleteDatabase() { assert.fail('activation must not delete user databases'); } }
    };
    vm.runInNewContext(script, worker);
    const shell = () => new Map([['/index.html', 'app HTML'], ['/js/core.js?v=old-build', 'app core']]);
    stores.set(worker.CACHE, shell());
    stale.forEach(name => stores.set(name, shell()));
    stores.set('gb-share', new Map([['/gb-share/last.json', 'pending route']]));
    stores.set('another-app', shell());
    stores.set('gearbunny-user-data', new Map([['/index.html', 'user document']]));
    stores.set('gearbunny-user-scripts', new Map([['/js/core.js?v=user', 'user script']]));
    stores.set('gearbunny-empty', new Map());
    const preserved = [...stores].filter(([name]) => !stale.includes(name));
    activate({ waitUntil(promise) { lifetime = promise; } });
    await lifetime;
    assert.equal(claimed, true);
    assert.deepEqual([...stores], preserved);
  }
});
