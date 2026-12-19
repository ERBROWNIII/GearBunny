import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = 'app/gobunny/gearbunny';
const MIN_SDK = 24;

export async function applyNative(android) {
  const main = path.join(android, 'app/src/main');
  await fs.access(path.join(main, 'AndroidManifest.xml'));
  await fs.copyFile(path.join(root, 'native/AndroidManifest.xml'), path.join(main, 'AndroidManifest.xml'));
  await fs.cp(path.join(root, 'native/java'), path.join(main, 'java', pkg), { recursive: true });
  await fs.cp(path.join(root, 'native/test'), path.join(android, 'app/src/test/java', pkg), { recursive: true });
  await fs.cp(path.join(root, 'native/res'), path.join(main, 'res'), { recursive: true });
  // Remove unused Capacitor template artwork/layout, not runtime Cordova configuration.
  for (const file of ['layout/activity_main.xml', 'drawable/ic_launcher_background.xml', 'drawable-v24/ic_launcher_foreground.xml']) {
    await fs.rm(path.join(main, 'res', file), { force: true });
  }
  // minSdk 24 makes -v24 and lower resource qualifiers obsolete (lint ObsoleteSdkInt).
  // Fold them into their base folder (newer qualifier wins, as on every supported device) and remove them.
  const obsolete = (await fs.readdir(path.join(main, 'res')))
    .map(entry => [entry, /^(.+)-v(\d+)$/.exec(entry)])
    .filter(([, match]) => match && Number(match[2]) <= MIN_SDK)
    .sort((a, b) => Number(a[1][2]) - Number(b[1][2]));
  for (const [entry, match] of obsolete) {
    if (match[1].startsWith('values')) {
      for (const file of await fs.readdir(path.join(main, 'res', entry))) {
        const clash = await fs.access(path.join(main, 'res', match[1], file)).then(() => true, () => false);
        if (clash) throw new Error(`Review obsolete resource values: ${entry}/${file}`);
      }
    }
    await fs.cp(path.join(main, 'res', entry), path.join(main, 'res', match[1]), { recursive: true, force: true });
    await fs.rm(path.join(main, 'res', entry), { recursive: true, force: true });
  }
  for (const entry of await fs.readdir(path.join(main, 'res'))) {
    if (/^drawable(?:-(?:land|port))?(?:-(?:mdpi|hdpi|xhdpi|xxhdpi|xxxhdpi))?$/.test(entry)) {
      await fs.rm(path.join(main, 'res', entry, 'splash.png'), { force: true });
    }
  }
  const variables = path.join(android, 'variables.gradle');
  let versions = await fs.readFile(variables, 'utf8');
  for (const [key, value] of Object.entries({
    compileSdkVersion: '36',
    minSdkVersion: String(MIN_SDK),
    androidxAppCompatVersion: "'1.8.0'",
    androidxCoordinatorLayoutVersion: "'1.4.0'",
    coreSplashScreenVersion: "'1.2.0'"
  })) {
    const assignment = new RegExp(`(^\\s*${key}\\s*=\\s*)[^\\n]+`, 'm');
    if (!assignment.test(versions)) throw new Error(`Missing Android version anchor: ${key}`);
    versions = versions.replace(assignment, `$1${value}`);
  }
  await fs.writeFile(variables, versions);
  const gradle = path.join(android, 'app/build.gradle');
  let source = await fs.readFile(gradle, 'utf8');
  source = source.replace(/\n\/\/ gearbunny:quality\nandroid \{[\s\S]*?\n\}\n/, '');
  const signing = ['GB_KEYSTORE_PATH', 'KEYSTORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD'].every(key => process.env[key]);
  const release = signing ? `    def runNumber = System.getenv("GITHUB_RUN_NUMBER")\n    if (!(runNumber ==~ /[1-9][0-9]*/) || runNumber.toBigInteger() > 2100000000) {\n        throw new GradleException("A valid GITHUB_RUN_NUMBER is required for release signing")\n    }\n    defaultConfig {\n        versionCode runNumber.toInteger()\n    }\n    signingConfigs {\n        release {\n            storeFile file(System.getenv("GB_KEYSTORE_PATH"))\n            storePassword System.getenv("KEYSTORE_PASSWORD")\n            keyAlias System.getenv("KEY_ALIAS")\n            keyPassword System.getenv("KEY_PASSWORD")\n        }\n    }\n` : '';
  const releaseType = signing ? `        release {\n            signingConfig signingConfigs.release\n        }\n` : '';
  source += `\n// gearbunny:quality\nandroid {\n${release}    buildTypes {\n        debug {\n            applicationIdSuffix ".debug"\n            versionNameSuffix "-review"\n        }\n${releaseType}    }\n    lint {\n        abortOnError true\n        warningsAsErrors true\n    }\n}\n`;
  await fs.writeFile(gradle, source);
  const rootGradle = path.join(android, 'build.gradle');
  let project = await fs.readFile(rootGradle, 'utf8');
  if (!project.includes('// gearbunny:kotlin')) {
    project = project.replace('buildscript {', "buildscript {\n    ext.kotlin_version = '2.1.21' // gearbunny:kotlin");
    if (!project.includes('// gearbunny:kotlin')) throw new Error('Root Gradle anchor changed');
    await fs.writeFile(rootGradle, project);
  }
  if (!project.includes("com.android.tools.build:gradle:8.13.2")) {
    const previous = 'com.android.tools.build:gradle:8.7.2';
    if (!project.includes(previous)) throw new Error('Review the changed Android Gradle plugin');
    project = project.replace(previous, 'com.android.tools.build:gradle:8.13.2');
    await fs.writeFile(rootGradle, project);
  }
  // Pin the wrapper archive, not just its URL.
  const wrapper = path.join(android, 'gradle/wrapper/gradle-wrapper.properties');
  let properties = await fs.readFile(wrapper, 'utf8');
  const distribution = /gradle-8\.(11\.1|14\.(3|9))-all\.zip/;
  if (!distribution.test(properties)) throw new Error('Review the changed Capacitor Gradle wrapper');
  properties = properties.replace(distribution, 'gradle-8.14.9-all.zip');
  properties = properties.replace(/^distributionSha256Sum=.*\n?/gm, '');
  properties += 'distributionSha256Sum=03b5f470430443797780e50294008d7fc61d4a289ae77ef22b1304751da12d14\n';
  await fs.writeFile(wrapper, properties);
  for (const [density, scale] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    const mipmap = path.join(main, 'res', `mipmap-${density}`);
    const drawable = path.join(main, 'res', `drawable-${density}`);
    await fs.mkdir(mipmap, { recursive: true });
    await fs.mkdir(drawable, { recursive: true });
    for (const name of ['ic_launcher', 'ic_launcher_round']) {
      const size = 48 * scale;
      const shape = name.endsWith('_round')
        ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - scale}" />`
        : `<rect x="${scale}" y="${scale}" width="${size - 2 * scale}" height="${size - 2 * scale}" rx="${10 * scale}" />`;
      const mask = Buffer.from(`<svg width="${size}" height="${size}"><g fill="white">${shape}</g></svg>`);
      await sharp(path.join(root, 'icons/icon-512.png')).resize(size, size)
        .composite([{ input: mask, blend: 'dest-in' }]).png().toFile(path.join(mipmap, `${name}.png`));
    }
    const size = 108 * scale, inner = 66 * scale;
    const art = await sharp(path.join(root, 'icons/maskable-512.png')).resize(inner, inner).png().toBuffer();
    await sharp({ create: { width: size, height: size, channels: 4, background: '#00000000' } })
      .composite([{ input: art, gravity: 'centre' }]).png().toFile(path.join(mipmap, 'ic_launcher_foreground.png'));
    const monochrome = await sharp(path.join(root, 'icons/monochrome-96.png')).resize(inner, inner).png().toBuffer();
    await sharp({ create: { width: size, height: size, channels: 4, background: '#00000000' } })
      .composite([{ input: monochrome, gravity: 'centre' }]).png().toFile(path.join(mipmap, 'ic_launcher_monochrome.png'));
    await sharp(path.join(root, 'icons/monochrome-96.png')).resize(24 * scale, 24 * scale)
      .tint('#ffffff').png().toFile(path.join(drawable, 'ic_stat_gb.png'));
  }
  const adaptive = path.join(main, 'res/mipmap-anydpi-v26');
  await fs.mkdir(adaptive, { recursive: true });
  for (const name of ['ic_launcher', 'ic_launcher_round']) {
    await fs.writeFile(path.join(adaptive, `${name}.xml`), `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background" />\n    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />\n</adaptive-icon>\n`);
  }
  await fs.writeFile(path.join(main, 'res/values/ic_launcher_background.xml'), '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#1B2638</color></resources>\n');
}
