const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const ROOT = process.argv[2];
function run(kind) {
  const mem = new Map(), listeners = {};
  const coreState = kind === 'garage' ? { machines: [{ id: 'm1' }], entries: [{ date: '2026-03-01', cost: 12 }], trips: [{ date: '2026-06-01', distance: 20, durationMin: 60 }] } : { settings: { dist: 'mi' }, people: [], gear: [{ id: 'g1' }], logs: [{ date: '2026-05-01', distance: 10, durationMin: 45 }], activities: [] };
  const ctx = { console, crypto: webcrypto, TextEncoder, TextDecoder, Uint8Array, ArrayBuffer, Blob, File: global.File, URL, Promise, Math, JSON, Date, Intl, confirm: () => true, alert() {}, setTimeout() { return 0; }, setInterval() { return 0; }, clearInterval() {}, location: { hash: kind === 'garage' ? '#/garage' : '#/today' }, navigator: {}, indexedDB: {}, localStorage: { getItem: k => mem.get(k) || null, setItem: (k,v) => mem.set(k,String(v)), removeItem: k => mem.delete(k) }, document: { addEventListener: (n,f) => listeners[n] = f, querySelector: () => null, getElementById: () => null, createElement: () => ({ click(){}, remove(){}, set type(v){}, set accept(v){}, style:{} }) }, SCREENS: { settings: () => ({ title:'Settings', body:'settings' }), more: () => ({ title:'More', body:'more' }), today: () => ({ title:'Today', body:'today' }), welcome: () => ({ title:'Welcome', body:'welcome' }) }, route() {} };
  ctx.window = ctx; ctx.window.addEventListener = (n,f) => listeners['w:'+n] = f;
  if (kind === 'garage') ctx.GG = { state: () => coreState, route() {}, x08: {} }; else ctx.S = coreState;
  ctx.btoa = s => Buffer.from(s, 'binary').toString('base64'); ctx.atob = s => Buffer.from(s, 'base64').toString('binary');
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(ROOT + '/gb-consolidated-core.js','utf8'), ctx, { filename:'gb-consolidated-core.js' });
  vm.runInContext(fs.readFileSync(ROOT + '/gb-consolidated.js','utf8'), ctx, { filename:'gb-consolidated.js' });
  assert.ok(ctx.GBConsolidated);
  const expected = [['overview','Alpha code'],['wallet',kind==='garage'?'Glove Box':'Race Wallet'],['events',kind==='garage'?'Club runs':'Group rides'],['insights','Year in Review'],['backup','Encrypted backup']];
  for (const [tab, marker] of expected) { const r = ctx.SCREENS.gobunnies(tab); assert.equal(r.title,'Go Bunnies'); assert.match(r.body,new RegExp(marker)); }
  assert.match(ctx.SCREENS.settings().body,/Go Bunnies consolidated features/);
  assert.doesNotMatch(ctx.SCREENS.today().body,/GO BUNNIES|Set up private wallet/);
  if (kind === 'gear') assert.match(ctx.SCREENS.more().body,/Go Bunnies Hub/);
  assert.match(ctx.SCREENS.welcome().body,/Alpha tester/);
  return expected.length + 3;
}
const n = run('garage') + run('gear');
console.log(`${n} consolidated UI smoke checks passed`);
