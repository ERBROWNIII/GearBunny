const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '../..');

async function files(dir, prefix = '') {
  const result = {};
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const name = path.join(prefix, entry.name);
    if (entry.isDirectory()) Object.assign(result, await files(path.join(dir, entry.name), name));
    else result[name] = await fs.readFile(path.join(dir, entry.name));
  }
  return result;
}

test('Android staging preserves 12e assets and security policy without shipping repository files', async () => {
  const { buildWeb } = await import(pathToFileURL(path.join(root, 'scripts/build-web.mjs')));
  const destination = await fs.mkdtemp(path.join(os.tmpdir(), 'gearbunny-web-'));
  try {
    await buildWeb(destination);
    const staged = await files(destination);
    for (const [name, data] of Object.entries(staged)) {
      if (['index.html', 'js/actions.js', 'native.js'].includes(name)) continue;
      assert.deepEqual(data, await fs.readFile(path.join(root, name)), name);
    }
    assert.equal('package.json' in staged, false);
    assert.equal('sw.js' in staged, false);
    const html = staged['index.html'].toString();
    assert.match(html, /http-equiv="Content-Security-Policy"/);
    assert.match(html, /object-src 'none'/);
    assert.match(html, /frame-src 'self' data: blob:/);
    assert.match(html, /defer src="native.js"/);
    assert.match(staged['js/actions.js'].toString(), /!window.GBNative && "serviceWorker"/);
    assert.equal(html.replace(/<meta http-equiv="Content-Security-Policy"[^\n]+\n<meta name="referrer"[^\n]+\n/, '').replace('<script defer src="native.js"></script>\n', ''), await fs.readFile(path.join(root, 'index.html'), 'utf8'));
  } finally { await fs.rm(destination, { recursive: true }); }
});

test('native generation is idempotent and keeps signing untouched', async () => {
  const { applyNative } = await import(pathToFileURL(path.join(root, 'scripts/apply-native.mjs')));
  const destination = await fs.mkdtemp(path.join(os.tmpdir(), 'gearbunny-android-'));
  try {
    for (const file of ['app/src/main/AndroidManifest.xml', 'app/build.gradle', 'build.gradle', 'variables.gradle', 'gradle/wrapper/gradle-wrapper.properties']) {
      await fs.mkdir(path.dirname(path.join(destination, file)), { recursive: true });
      await fs.copyFile(path.join(root, 'android', file), path.join(destination, file));
    }
    const originalGradle = await fs.readFile(path.join(destination, 'app/build.gradle'), 'utf8');
    await applyNative(destination);
    const first = await files(destination);
    await applyNative(destination);
    assert.deepEqual(await files(destination), first);
    assert.equal(first['app/build.gradle'].toString().split('// gearbunny:quality')[0], originalGradle.split('// gearbunny:quality')[0]);
    assert.match(first['app/build.gradle'].toString(), /applicationIdSuffix "\.debug"/);
    assert.doesNotMatch(first['app/build.gradle'].toString(), /signingConfigs|storePassword|keyPassword/);
    const manifest = first['app/src/main/AndroidManifest.xml'].toString();
    assert.match(manifest, /android:allowBackup="false"/);
    assert.match(manifest, /android:usesCleartextTraffic="false"/);
    assert.doesNotMatch(manifest, /ACCESS_BACKGROUND_LOCATION|SCHEDULE_EXACT_ALARM|android.permission.CAMERA|QUERY_ALL_PACKAGES|SYSTEM_ALERT_WINDOW/);
    assert.match(first['app/src/main/java/app/gobunny/gearbunny/MainActivity.java'].toString(), /FLAG_SECURE/);
    assert.match(first['app/src/main/res/xml/file_paths.xml'].toString(), /path="gb-share\/"/);
    assert.match(first['app/src/main/res/xml/file_paths.xml'].toString(), /path="gb-camera\/"/);
    assert.doesNotMatch(first['app/src/main/res/xml/file_paths.xml'].toString(), /external-|Pictures|root-path|files-path/);
    assert.doesNotMatch(first['app/src/main/res/xml/file_paths.xml'].toString(), /external-path|path="\."/);
    for (const name of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) assert.ok(first[`app/src/main/res/mipmap-${name}/ic_launcher.png`]);
    assert.match(first['gradle/wrapper/gradle-wrapper.properties'].toString(), /distributionSha256Sum=[a-f0-9]{64}/);
    const sharp = require('sharp');
    const square = first['app/src/main/res/mipmap-mdpi/ic_launcher.png'];
    const round = first['app/src/main/res/mipmap-mdpi/ic_launcher_round.png'];
    assert.notDeepEqual(square, round);
    for (const image of [square, round]) {
      const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      assert.equal(data[3], 0, 'legacy launcher corner must be transparent');
      assert.equal(data[((24 * info.width + 24) * info.channels) + 3], 255, 'launcher centre must retain artwork');
    }
    for (const name of ['ic_launcher', 'ic_launcher_round']) {
      assert.match(first[`app/src/main/res/mipmap-anydpi-v26/${name}.xml`].toString(), /<monochrome android:drawable="@mipmap\/ic_launcher_monochrome"/);
    }
  } finally { await fs.rm(destination, { recursive: true }); }
});
