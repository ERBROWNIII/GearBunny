/* Go Bunnies consolidated core · shared, dependency-free data and crypto helpers */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.GBConsolidatedCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  var BUILD = "2026-12-12e";
  var VERSION = 1;
  var ITERATIONS = 310000;
  var MIN_PASSPHRASE = 12;
  var enc = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
  var dec = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;

  function nowIso() { return new Date().toISOString(); }
  function uid() { return b64url(bytes(12)).slice(0, 16); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function bytes(n) { var u = new Uint8Array(n); crypto.getRandomValues(u); return u; }
  function b64(u) { var s = ""; for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }
  function unb64(s) { var x = atob(String(s || "")), u = new Uint8Array(x.length); for (var i = 0; i < x.length; i++) u[i] = x.charCodeAt(i); return u; }
  function b64url(u) { return b64(u).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function unb64url(s) { s = String(s || "").replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return unb64(s); }

  function normalizeAlpha(v) { return String(v || "").trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32); }
  function alphaCohort(code) {
    code = normalizeAlpha(code); if (!code) return "none";
    var h = 2166136261; for (var i = 0; i < code.length; i++) { h ^= code.charCodeAt(i); h = Math.imul(h, 16777619); }
    return "A" + (Math.abs(h >>> 0) % 100).toString().padStart(2, "0");
  }
  function freshState(app) {
    return { version: VERSION, build: BUILD, app: app, updatedAt: nowIso(), alpha: { code: "", cohort: "none", consent: false, appliedAt: "" },
      vault: { version: 1, initialized: false, salt: "", wrappedPass: null, verifier: null, credentialId: "", prfSalt: "", wrappedBio: null, recordIds: [], updatedAt: "" },
      backup: { provider: "files", lastExportAt: "", lastRestoreAt: "" }, events: [], preferences: { expiryLeadDays: 30, insights: true } };
  }
  function migrateState(o, app) {
    var b = freshState(app); if (!o || typeof o !== "object") return b;
    ["alpha", "vault", "backup", "preferences"].forEach(function (k) { o[k] = Object.assign({}, b[k], o[k] || {}); });
    if (!Array.isArray(o.events)) o.events = [];
    if (!Array.isArray(o.vault.recordIds)) o.vault.recordIds = [];
    o.version = Math.max(Number(o.version) || 0, VERSION); o.build = BUILD; o.app = app; return o;
  }
  function validEvent(o) {
    return !!o && typeof o === "object" && typeof o.title === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.date || "") && /^(none|weekly|monthly)$/.test(o.recurrence || "none");
  }
  function addEvent(state, o) {
    if (!validEvent(o)) throw new Error("Event needs a title and date.");
    var e = { id: o.id || uid(), title: o.title.trim().slice(0, 100), kind: String(o.kind || "meetup").slice(0, 30), date: o.date, time: /^\d{2}:\d{2}$/.test(o.time || "") ? o.time : "09:00",
      durationMin: Math.max(15, Math.min(1440, Number(o.durationMin) || 120)), recurrence: o.recurrence || "none", location: String(o.location || "").trim().slice(0, 200),
      lat: Number.isFinite(Number(o.lat)) ? Number(o.lat) : null, lon: Number.isFinite(Number(o.lon)) ? Number(o.lon) : null, notify: !!o.notify, shareLocation: !!o.shareLocation,
      createdAt: o.createdAt || nowIso(), updatedAt: nowIso() };
    state.events.push(e); state.updatedAt = nowIso(); return e;
  }
  function escIcs(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;"); }
  function icsDate(date, time) { return String(date).replace(/-/g, "") + "T" + String(time || "09:00").replace(":", "") + "00"; }
  function buildIcs(e, appName) {
    var start = icsDate(e.date, e.time), d = new Date(e.date + "T" + (e.time || "09:00") + ":00"), endD = new Date(d.getTime() + (Number(e.durationMin) || 120) * 60000);
    function p(n) { return String(n).padStart(2, "0"); }
    var end = endD.getFullYear() + p(endD.getMonth() + 1) + p(endD.getDate()) + "T" + p(endD.getHours()) + p(endD.getMinutes()) + "00";
    var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Go Bunnies//" + escIcs(appName) + "//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:" + escIcs(e.id) + "@gobunnies.local", "DTSTAMP:" + nowIso().replace(/[-:]/g, "").replace(/\.\d{3}/, ""), "DTSTART:" + start, "DTEND:" + end, "SUMMARY:" + escIcs(e.title), "DESCRIPTION:" + escIcs((e.kind || "Meetup") + " · created in " + appName)];
    if (e.location) lines.push("LOCATION:" + escIcs(e.location));
    if (e.recurrence === "weekly") lines.push("RRULE:FREQ=WEEKLY");
    if (e.recurrence === "monthly") lines.push("RRULE:FREQ=MONTHLY");
    if (e.notify) lines.push("BEGIN:VALARM", "TRIGGER:-PT60M", "ACTION:DISPLAY", "DESCRIPTION:" + escIcs(e.title), "END:VALARM");
    lines.push("END:VEVENT", "END:VCALENDAR", ""); return lines.join("\r\n");
  }

  function monthOf(x) { var d = String(x && (x.date || x.startTime || x.createdAt || x.at) || "").slice(0, 10); return /^\d{4}-\d{2}/.test(d) ? Number(d.slice(5, 7)) : 0; }
  function yearOf(x) { var d = String(x && (x.date || x.startTime || x.createdAt || x.at) || "").slice(0, 10); return /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : 0; }
  function numberField(o, keys) { for (var i = 0; i < keys.length; i++) { var n = Number(o && o[keys[i]]); if (Number.isFinite(n)) return n; } return 0; }
  function deriveInsights(app, core, year) {
    core = core || {}; year = Number(year) || new Date().getFullYear(); var records = [], assets = [], activities = [], costs = 0, distance = 0, minutes = 0;
    if (app === "garage") {
      assets = core.machines || []; records = (core.entries || []).concat(core.trips || []); activities = core.trips || [];
      (core.entries || []).forEach(function (x) { if (yearOf(x) === year) costs += numberField(x, ["cost", "amount"]); });
      activities.forEach(function (x) { if (yearOf(x) === year) { distance += numberField(x, ["distance", "miles", "km"]); minutes += numberField(x, ["durationMin", "minutes"]); } });
    } else {
      assets = (core.gear || []).filter(function (g) { return !g.gone; }); records = (core.logs || []).concat(core.activities || []); activities = core.logs || [];
      var unit = (core.settings || {}).dist || "mi";
      activities.forEach(function (x) { if (yearOf(x) === year) { var d = numberField(x, ["distance"]), from = x.unit || unit; if (from !== unit) { if (from === "mi" && unit === "km") d *= 1.609344; else if (from === "km" && unit === "mi") d /= 1.609344; } distance += d; minutes += numberField(x, ["durationMin", "minutes"]); } });
      (core.gear || []).forEach(function (g) { (g.history || []).forEach(function (x) { if (yearOf(x) === year) costs += numberField(x, ["cost", "amount"]); }); });
    }
    var months = Array(12).fill(0); records.forEach(function (x) { if (yearOf(x) === year) { var m = monthOf(x); if (m) months[m - 1]++; } });
    var total = months.reduce(function (a, b) { return a + b; }, 0), peak = 0; for (var i = 1; i < months.length; i++) if (months[i] > months[peak]) peak = i;
    return { year: year, assets: assets.length, records: total, activities: activities.filter(function (x) { return yearOf(x) === year; }).length, distance: Math.round(distance * 10) / 10, minutes: Math.round(minutes), costs: Math.round(costs * 100) / 100, months: months, peakMonth: total ? peak + 1 : 0 };
  }

  function subtle() { if (!crypto || !crypto.subtle) throw new Error("Secure encryption is unavailable on this device."); return crypto.subtle; }
  function passKey(pass, salt, usage, iterations) {
    if (!enc) return Promise.reject(new Error("Text encoding unavailable."));
    iterations = Number(iterations) || ITERATIONS;
    if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 2000000) return Promise.reject(new Error("The key-derivation settings are not supported."));
    return subtle().importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]).then(function (base) { return subtle().deriveKey({ name: "PBKDF2", salt: salt, iterations: iterations, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, usage || ["encrypt", "decrypt"]); });
  }
  function rawKey(raw) { return subtle().importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]); }
  function sealBytes(key, raw, aad) { var iv = bytes(12); return subtle().encrypt({ name: "AES-GCM", iv: iv, additionalData: aad ? enc.encode(aad) : undefined }, key, raw).then(function (ct) { return { iv: b64(iv), data: b64(new Uint8Array(ct)) }; }); }
  function openBytes(key, box, aad) { return subtle().decrypt({ name: "AES-GCM", iv: unb64(box.iv), additionalData: aad ? enc.encode(aad) : undefined }, key, unb64(box.data)).then(function (x) { return new Uint8Array(x); }); }
  function sealJson(key, obj, aad) { return sealBytes(key, enc.encode(JSON.stringify(obj)), aad); }
  function openJson(key, box, aad) { return openBytes(key, box, aad).then(function (u) { return JSON.parse(dec.decode(u)); }); }

  function createVault(passphrase) {
    if (String(passphrase || "").length < MIN_PASSPHRASE) return Promise.reject(new Error("Use at least 12 characters for the vault passphrase."));
    var salt = bytes(16), masterRaw = bytes(32), master;
    return rawKey(masterRaw).then(function (k) { master = k; return passKey(passphrase, salt); }).then(function (wrap) { return Promise.all([sealBytes(wrap, masterRaw, "go-bunnies-master"), sealJson(master, { ok: "go-bunnies-vault", at: nowIso() }, "go-bunnies-verifier")]); }).then(function (r) { return { master: master, config: { version: 1, initialized: true, salt: b64(salt), wrappedPass: r[0], verifier: r[1], credentialId: "", prfSalt: "", wrappedBio: null, recordIds: [], updatedAt: nowIso() } }; });
  }
  function unlockVault(passphrase, config) {
    if (!config || !config.initialized || !config.wrappedPass) return Promise.reject(new Error("The vault is not set up."));
    return passKey(passphrase, unb64(config.salt)).then(function (wrap) { return openBytes(wrap, config.wrappedPass, "go-bunnies-master"); }).then(rawKey).then(function (master) { return openJson(master, config.verifier, "go-bunnies-verifier").then(function (v) { if (!v || v.ok !== "go-bunnies-vault") throw new Error("Vault verification failed."); return master; }); }).catch(function () { throw new Error("The vault passphrase is incorrect."); });
  }
  function encryptRecord(master, record, app) { return sealJson(master, record, "go-bunnies-record:" + app); }
  function decryptRecord(master, box, app) { return openJson(master, box, "go-bunnies-record:" + app); }
  function encryptBackup(passphrase, payload) {
    if (String(passphrase || "").length < MIN_PASSPHRASE) return Promise.reject(new Error("Use at least 12 characters for the backup password."));
    var salt = bytes(16), iv = bytes(12); return passKey(passphrase, salt).then(function (key) { return subtle().encrypt({ name: "AES-GCM", iv: iv, additionalData: enc.encode("go-bunnies-backup-v1") }, key, enc.encode(JSON.stringify(payload))); }).then(function (ct) { return { format: "go-bunnies-backup", version: 1, app: payload.app, build: BUILD, exportedAt: nowIso(), kdf: { name: "PBKDF2-SHA256", iterations: ITERATIONS, salt: b64(salt) }, cipher: { name: "AES-256-GCM", iv: b64(iv), data: b64(new Uint8Array(ct)) } }; });
  }
  function decryptBackup(passphrase, pack) {
    if (!pack || pack.format !== "go-bunnies-backup" || pack.version !== 1 || !pack.kdf || !pack.cipher || pack.kdf.name !== "PBKDF2-SHA256" || pack.cipher.name !== "AES-256-GCM") return Promise.reject(new Error("This is not a supported Go Bunnies encrypted backup."));
    var salt, iv;
    try { salt = unb64(pack.kdf.salt); iv = unb64(pack.cipher.iv); } catch (e) { return Promise.reject(new Error("This is not a supported Go Bunnies encrypted backup.")); }
    if (salt.length !== 16 || iv.length !== 12 || !Number.isInteger(Number(pack.kdf.iterations)) || Number(pack.kdf.iterations) < 100000 || Number(pack.kdf.iterations) > 2000000) return Promise.reject(new Error("This is not a supported Go Bunnies encrypted backup."));
    return passKey(passphrase, salt, undefined, Number(pack.kdf.iterations)).then(function (key) { return subtle().decrypt({ name: "AES-GCM", iv: iv, additionalData: enc.encode("go-bunnies-backup-v1") }, key, unb64(pack.cipher.data)); }).then(function (pt) { var o = JSON.parse(dec.decode(pt)); if (!o || !o.core || !o.consolidated || !Array.isArray(o.vaultRecords)) throw new Error("The backup is incomplete."); return o; }).catch(function (e) { if (/incomplete|not a supported/.test(e.message)) throw e; throw new Error("The backup password is incorrect or the file was changed."); });
  }
  function wrapMasterWithKey(masterRaw, wrapKey) { return sealBytes(wrapKey, masterRaw, "go-bunnies-master-biometric"); }
  function unwrapMasterWithKey(box, wrapKey) { return openBytes(wrapKey, box, "go-bunnies-master-biometric").then(rawKey); }

  return { BUILD: BUILD, VERSION: VERSION, ITERATIONS: ITERATIONS, MIN_PASSPHRASE: MIN_PASSPHRASE, uid: uid, clone: clone, bytes: bytes, b64: b64, unb64: unb64, b64url: b64url, unb64url: unb64url,
    normalizeAlpha: normalizeAlpha, alphaCohort: alphaCohort, freshState: freshState, migrateState: migrateState, addEvent: addEvent, validEvent: validEvent, buildIcs: buildIcs, deriveInsights: deriveInsights,
    rawKey: rawKey, passKey: passKey, sealBytes: sealBytes, openBytes: openBytes, sealJson: sealJson, openJson: openJson, createVault: createVault, unlockVault: unlockVault,
    encryptRecord: encryptRecord, decryptRecord: decryptRecord, encryptBackup: encryptBackup, decryptBackup: decryptBackup, wrapMasterWithKey: wrapMasterWithKey, unwrapMasterWithKey: unwrapMasterWithKey };
});
