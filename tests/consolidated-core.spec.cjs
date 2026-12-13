const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
global.crypto = webcrypto;
if (!global.btoa) global.btoa = s => Buffer.from(s, 'binary').toString('base64');
if (!global.atob) global.atob = s => Buffer.from(s, 'base64').toString('binary');
const C = require(process.argv[2] || '../gb-consolidated-core.js');
let pass = 0;
async function test(name, fn) { try { await fn(); console.log('ok  ' + name); pass++; } catch (e) { console.error('FAIL ' + name + '\n  ' + (e.stack || e)); process.exitCode = 1; } }
(async () => {
  await test('alpha codes normalize and cohorts are deterministic', async () => { assert.equal(C.normalizeAlpha(' friends / a '), 'FRIENDS-A'); assert.equal(C.alphaCohort('friends-a'), C.alphaCohort('FRIENDS-A')); });
  await test('consolidated state migration is additive', async () => { const x = C.migrateState({ version: 0, events: [{ title: 'kept' }] }, 'garage'); assert.equal(x.events[0].title, 'kept'); assert.ok(x.vault && x.backup && x.alpha); });
  await test('recurring calendar export includes reminder and escaping', async () => { const s = C.buildIcs({ id: 'e1', title: 'Rally, rain', date: '2026-12-20', time: '09:30', durationMin: 90, recurrence: 'weekly', notify: true, location: 'Lot A; east' }, 'Garage Bunny'); assert.match(s, /RRULE:FREQ=WEEKLY/); assert.match(s, /BEGIN:VALARM/); assert.match(s, /Rally\\, rain/); });
  await test('event validation rejects incomplete records', async () => { assert.throws(() => C.addEvent(C.freshState('gear'), { title: '', date: 'bad' })); });
  await test('event creation preserves privacy controls', async () => { const s = C.freshState('garage'), e = C.addEvent(s, { title: 'Trail drive', date: '2026-12-21', recurrence: 'none', shareLocation: true }); assert.equal(e.shareLocation, true); assert.equal(s.events.length, 1); });
  await test('vault master key unlocks with the correct passphrase', async () => { const v = await C.createVault('correct horse battery'); const k = await C.unlockVault('correct horse battery', v.config); const box = await C.encryptRecord(k, { id: 'r1', title: 'Insurance' }, 'garage'); const r = await C.decryptRecord(k, box, 'garage'); assert.equal(r.title, 'Insurance'); });
  await test('vault and backup creation require 12-character secrets', async () => { assert.equal(C.MIN_PASSPHRASE, 12); await assert.rejects(C.createVault('too short'), /12 characters/); await assert.rejects(C.encryptBackup('too short', {}), /12 characters/); });
  await test('vault rejects an incorrect passphrase', async () => { const v = await C.createVault('correct horse battery'); await assert.rejects(C.unlockVault('incorrect passphrase', v.config), /incorrect/); });
  await test('encrypted backups round-trip complete payloads', async () => { const payload = { app: 'gear', core: { gear: [], people: [] }, consolidated: C.freshState('gear'), vaultRecords: [] }; const pack = await C.encryptBackup('backup password!', payload); const restored = await C.decryptBackup('backup password!', pack); assert.deepEqual(restored.core.gear, []); assert.equal(pack.kdf.iterations, 310000); });
  await test('encrypted backups reject tampering and wrong passwords', async () => { const payload = { app: 'garage', core: { machines: [] }, consolidated: C.freshState('garage'), vaultRecords: [] }; const pack = await C.encryptBackup('backup password!', payload); await assert.rejects(C.decryptBackup('wrong password', pack)); pack.cipher.data = pack.cipher.data.slice(0, -3) + 'AAA'; await assert.rejects(C.decryptBackup('backup password!', pack)); });
  await test('encrypted backup envelope rejects unsupported crypto settings', async () => { const payload = { app: 'garage', core: { machines: [] }, consolidated: C.freshState('garage'), vaultRecords: [] }; const pack = await C.encryptBackup('backup password!', payload); pack.kdf.name = 'scrypt'; await assert.rejects(C.decryptBackup('backup password!', pack), /not a supported/); });
  await test('Year in Review derives only from the selected year', async () => { const x = C.deriveInsights('gear', { gear: [{}, { gone: true }], logs: [{ date: '2026-02-01', distance: 12, durationMin: 60 }, { date: '2025-01-01', distance: 99 }], activities: [] }, 2026); assert.equal(x.assets, 1); assert.equal(x.activities, 1); assert.equal(x.distance, 12); assert.equal(x.peakMonth, 2); });
  await test('Year in Review converts mixed log units to the selected display unit', async () => { const x = C.deriveInsights('gear', { settings: { dist: 'km' }, logs: [{ date: '2026-02-01', distance: 10, unit: 'mi' }, { date: '2026-03-01', distance: 10, unit: 'km' }], gear: [], activities: [] }, 2026); assert.equal(x.distance, 26.1); });
  console.log(`\n${pass} consolidated-core tests passed`);
})();
