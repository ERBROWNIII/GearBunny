/* Gear Bunny · chargeables: phone, headphones, watch, bike computer, HR strap, lights, radar, headlamp, e-shifting, action cam, power bank */
"use strict";
var CHARGE_KINDS = ["Phone", "Headphones", "Watch", "Bike computer", "HR strap", "Front light", "Rear light", "Radar", "Headlamp", "E-shifting battery", "Action cam", "Power bank"];
var LIGHT_KINDS = ["Front light", "Rear light", "Headlamp"];
var CHARGE_EVERY = { "Phone": 1, "Headphones": 3, "Watch": 5, "Bike computer": 7, "HR strap": 90, "Front light": 7, "Rear light": 7, "Radar": 7, "Headlamp": 14, "E-shifting battery": 30, "Action cam": 7, "Power bank": 30 };
var CHARGE_DEFAULTS = { // per locker; Phone + Headphones are always added. Light kinds only show when lights are needed.
  ride: ["Bike computer", "Watch", "HR strap", "Radar", "Front light", "Rear light", "E-shifting battery"],
  run: ["Watch", "HR strap", "Headlamp"],
  mountain: ["Watch", "Headlamp", "Power bank", "GPS / inReach"],
  swim: ["Watch"], waves: ["Watch", "Action cam"], snow: ["Watch", "Headlamp", "Action cam", "Power bank", "Avalanche beacon", "Heated socks"],
  ice: [], field: ["Watch"], park: ["Action cam"], custom: ["Watch"]
};
var CHARGE_ALWAYS = ["Phone", "Headphones"];
function isLightKind(k) { return LIGHT_KINDS.indexOf(k) >= 0; }
function chargeKindOf(g) { if (g.chargeKind) return g.chargeKind; var t = g.type + " " + g.name; for (var i = 0; i < CHARGE_KINDS.length; i++) if (new RegExp(CHARGE_KINDS[i], "i").test(t)) return CHARGE_KINDS[i]; if (/head unit|edge|wahoo/i.test(t)) return "Bike computer"; if (/earbud|shokz|airpod/i.test(t)) return "Headphones"; if (/varia/i.test(t)) return "Radar"; return null; }
function defaultKindsFor(lid) { return CHARGE_ALWAYS.concat(CHARGE_DEFAULTS[lid] || []); }
function lockersForKind(k) { if (CHARGE_ALWAYS.indexOf(k) >= 0) return ["all"]; return Object.keys(CHARGE_DEFAULTS).filter(function (l) { return CHARGE_DEFAULTS[l].indexOf(k) >= 0; }); }
function addChargeable(f) { var g = addGear({ id: f.id, personId: f.personId, locker: f.locker || "custom", type: f.kind, name: f.name || f.kind, brand: f.brand || "", model: f.model || "", useTemplate: false });
  g.chargeable = true; g.chargeKind = f.kind; g.forLockers = f.forLockers || lockersForKind(f.kind); g.chargeEvery = num(f.chargeEvery) || CHARGE_EVERY[f.kind] || 7; g.lastCharged = f.lastCharged || ""; g.unit = "sessions"; return g; }
function chargeablesOf(pids, lid) { return S.gear.filter(function (g) { return !g.gone && (g.chargeable || chargeKindOf(g) && /light|lamp|radar|phone|watch|computer|strap|headphone|cam|power|battery|head unit/i.test(g.type)) && (!pids || pids.indexOf(g.personId) >= 0) && (!lid || !g.forLockers || g.forLockers.indexOf("all") >= 0 || g.forLockers.indexOf(lid) >= 0); }); }
function chargeAge(g, now) { return g.lastCharged ? daysBetween(g.lastCharged, ds(now || NOW())) : null; }
function chargeWarn(g, now) { var d = chargeAge(g, now), every = num(g.chargeEvery) || CHARGE_EVERY[chargeKindOf(g)] || 7; return d !== null && d >= every ? "Last charged " + plural(d, "day") + " ago" : ""; }
function lightsNeeded(a, date, cond) { var lt = lightsFor(a, date, cond), fog = !!(cond && cond.hazards && hazardSport(a) && cond.hazards.known && cond.hazards.fog.level); return { need: lt.need || fog, lt: lt, fog: fog }; }
function chargeItems(a, date, needLights) { // the CHARGE group: Shed items where you have them, else the generic kind
  var kinds = defaultKindsFor(a.locker).filter(function (k) { return needLights || !isLightKind(k); }), mine = chargeablesOf(a.personIds, a.locker), out = [], used = {};
  kinds.forEach(function (k) { var have = mine.filter(function (g) { return chargeKindOf(g) === k; });
    if (have.length) have.forEach(function (g) { used[g.id] = 1; out.push({ key: "charge:g-" + g.id, label: "Charge " + g.name, warn: chargeWarn(g), gearId: g.id, light: isLightKind(k), kind: k }); });
    else out.push({ key: "charge:k-" + slug(k), label: "Charge " + (k === "Headphones" ? "headphones or earbuds" : k.toLowerCase()), light: isLightKind(k), kind: k }); });
  mine.forEach(function (g) { var k = chargeKindOf(g); if (used[g.id] || (isLightKind(k) && !needLights)) return; out.push({ key: "charge:g-" + g.id, label: "Charge " + g.name, warn: chargeWarn(g), gearId: g.id, light: isLightKind(k), kind: k }); });
  (kitOf(a.locker).charge || []).forEach(function (x) { if (!out.some(function (o) { return o.label.toLowerCase().indexOf(x.toLowerCase()) >= 0; })) out.push({ key: "charge:" + slug(x), label: "Charge " + x }); });
  var hp = out.filter(function (o) { return o.kind === "Headphones"; })[0]; if (hp && (a.locker === "ride" || a.locker === "run") && !isIndoor(a)) hp.tip = "On the road, bone-conduction headphones keep your ears open to traffic.";
  var ph = out.filter(function (o) { return o.kind === "Phone"; })[0]; if (ph) ph.battery = true;
  return out;
}
function markCharged(gid, date) { var g = gear(gid); if (!g) return null; g.lastCharged = date || today(); return g; }
function chargeNudges(now) { now = now || NOW(); return S.gear.filter(function (g) { return !g.gone && g.chargeable && chargeKindOf(g) !== "Phone"; }).map(function (g) { return { g: g, w: chargeWarn(g, now) }; }).filter(function (x) { return x.w; })
  .map(function (x) { return { id: "charge-" + x.g.id + "-" + x.g.lastCharged, g: x.g, title: x.g.name + " was last charged " + plural(chargeAge(x.g, now), "day") + " ago.", body: "Charge it tonight?" }; }).filter(function (x) { return !S.dismissed[x.id]; }); }
function batteryNudge(b, now) { // b: {level 0..1, charging} from navigator.getBattery(), or null when the browser doesn't share it
  if (!b || typeof b.level !== "number") return null; var pct = Math.round(b.level * 100);
  if (b.charging) return { pct: pct, text: "Phone at " + pct + "% and charging." , ok: true };
  if (pct < 80) return { pct: pct, text: "Phone at " + pct + "%. Put it on the charger before bed.", ok: false };
  return { pct: pct, text: "Phone at " + pct + "%.", ok: true };
}
function readBattery() { try { if (typeof navigator !== "undefined" && navigator.getBattery) return navigator.getBattery().then(function (b) { return { level: b.level, charging: b.charging }; }, function () { return null; }); } catch (e) {} return Promise.resolve(null); }
function shedLightNames(a, date) { var items = chargeItems(a, date, true).filter(function (i) { return i.light; }); return items.map(function (i) { return i.label.replace(/^Charge /, ""); }); }
function morningCharge(a, date, cond) { // T-90 items
  var out = [{ key: "am:grab", label: "Grab phone + headphones off the charger" }], ln = lightsNeeded(a, date, cond);
  if (ln.need) { var names = shedLightNames(a, date), where = a.locker === "ride" ? "on the bike" : "on me", chk = S.checks[occKey(a.id, date)] || {};
    out.push({ key: "am:lights-on", label: "Lights " + where + ": mount and switch on " + names.join(", ") + (a.locker === "ride" ? " (rear flashing in daytime)" : ""), light: true });
    var notCharged = chargeItems(a, date, true).filter(function (i) { return i.light && !chk[i.key]; }).map(function (i) { return i.label.replace(/^Charge /, ""); });
    out.push({ key: "am:lights-charged", label: "Check they're charged", warn: notCharged.length ? "Not ticked last night: " + notCharged.join(", ") : "", light: true }); }
  return out;
}
function goLightsPrompt(a, date, now) { var ln = lightsNeeded(a, date, cachedCond(a, date)), chk = S.checks[occKey(a.id, date)] || {}; if (!ln.need || chk["am:lights-on"] || chk["go:lights-skip"]) return null; return { ask: true, names: shedLightNames(a, date), why: ln.lt.need ? ln.lt.nudge : "Fog forecast." }; }
