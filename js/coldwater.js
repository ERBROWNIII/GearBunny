/* Gear Bunny · cold-water warning for open-water swims and Waves (surf, SUP, kite, wind, paddle). Guidance, not medical advice. */
"use strict";
var COLD_BANDS = [ // water °F thresholds; water is the main number
  { max: 50, code: "severe", mood: "fix", title: "Very cold water", line: "Below 50°F (10°C): serious cold-shock and swim-failure risk. Consider a drysuit or a very short swim, and only if you're an experienced cold-water swimmer. Never alone." },
  { max: 60, code: "shock", mood: "fix", title: "Cold-shock risk", line: "Below 60°F (15°C): cold-shock risk. Wetsuit, booties, two caps; don't swim alone; tow float." },
  { max: 70, code: "cold", mood: "care", title: "Cold water", line: "Below 70°F (21°C): cold water. Wear thermal protection (wetsuit)." }
];
var COLD_INFO = "Dress for the water temperature, not the air. Safety groups such as the National Center for Cold Water Safety say the air + water \"120 rule\" can pass when the water alone is dangerous, so " + "a passing sum never hides a water-temperature warning here.";
var COLD_DISCLAIMER = "Guidance only, not medical advice. Know your limits and local conditions.";
var AFTER_DROP = "Warm up gradually: dry off, layers, dry robe, warm drink. Core temperature can keep dropping for a while after you get out (after-drop).";
function cToF(c) { return c * 9 / 5 + 32; }
function fToC(f) { return (f - 32) * 5 / 9; }
function isWaterSport(a) {
  if (!a) return false; if (a.indoor === true) return false; if (a.locker === "waves") return true;
  if (a.locker !== "swim") return false; if (a.openWater === true) return true; if (a.openWater === false) return false;
  return !/pool|lane|aquatic|leisure centre|leisure center/i.test((a.place && a.place.name) || a.title || "");
}
function coldWater(waterF, airF) { // -> {known, band, mood, lines[], sum, sumFlag, sumText}
  var r = { known: waterF !== null && waterF !== undefined && isFinite(waterF), band: null, mood: null, lines: [], sum: null, sumFlag: false, sumText: "" };
  if (!r.known) return r;
  for (var i = 0; i < COLD_BANDS.length; i++) if (waterF < COLD_BANDS[i].max) { r.band = COLD_BANDS[i]; break; }
  if (r.band) { r.mood = r.band.mood; r.lines.push(r.band.line); }
  if (airF !== null && airF !== undefined && isFinite(airF)) {
    r.sum = Math.round(airF) + Math.round(waterF); r.sumText = Math.round(airF) + " + " + Math.round(waterF) + " = " + r.sum;
    if (r.sum < 120) { r.sumFlag = true; r.lines.push("Air + water under 120 (" + r.sumText + "): dress for immersion."); if (!r.mood) r.mood = "care"; }
  }
  return r;
}
function coldItems(waterF, alone) { // kit additions for the checklist
  var it = []; if (waterF === null || waterF === undefined || waterF >= 70) return it;
  it.push("Tow float", "Bright cap", "Whistle");
  if (waterF < 60) it.push("Booties", "Second cap (two caps)", "Swim buddy or a spotter on shore");
  if (waterF < 50) it.push("Drysuit or a very short plan");
  it.push("Dry robe and a warm drink for after");
  return it;
}
/* water temperature sources: manual entry at the launch > saved spot reading > Open-Meteo Marine (coastal only) */
function spot(id) { return (S.spots || []).filter(function (s) { return s.id === id; })[0] || null; }
function spotFor(a) { if (a.spotId) return spot(a.spotId); var n = a.place && a.place.name ? a.place.name.toLowerCase() : ""; return n ? (S.spots || []).filter(function (s) { return s.name && n.indexOf(s.name.toLowerCase()) >= 0; })[0] || null : null; }
function setWaterReading(a, date, value, unit) { // stores °F; also updates the spot's last reading
  if (value === null || value === undefined || String(value).trim() === "") return null;
  var f = unit === "C" ? cToF(num(value)) : num(value); if (f === null) return null; S.waterReadings = S.waterReadings || {}; S.waterReadings[occKey(a.id, date)] = { f: r1(f), at: NOW().toISOString(), src: "manual" };
  var sp = spotFor(a); if (!sp && a.place && a.place.name) { S.spots = S.spots || []; sp = { id: uid(), name: a.place.name, lat: a.place.lat, lon: a.place.lon }; S.spots.push(sp); a.spotId = sp.id; }
  if (sp) { sp.lastF = r1(f); sp.at = NOW().toISOString(); } return r1(f);
}
function marineUrl(lat, lon) { return "https://marine-api.open-meteo.com/v1/marine?latitude=" + r2(lat) + "&longitude=" + r2(lon) + "&hourly=sea_surface_temperature&forecast_days=7&timezone=auto"; }
function marineFetch(lat, lon, now) {
  S.marine = S.marine || {}; var key = r2(lat) + "," + r2(lon), c = S.marine[key], t = (now || NOW()).getTime();
  if (c && t - c.at < 6 * 36e5) return Promise.resolve(c.data);
  var f = (typeof window !== "undefined" && window.__fetch) || (typeof fetch !== "undefined" ? fetch : null); if (!f) return Promise.resolve(c ? c.data : null);
  return f(marineUrl(lat, lon)).then(function (r) { return r.json(); }).then(function (j) { if (j && j.hourly && j.hourly.sea_surface_temperature) { S.marine[key] = { at: t, data: j }; return j; } return c ? c.data : null; }, function () { return c ? c.data : null; });
}
function seaTempAt(j, date, time) { if (!j || !j.hourly || !j.hourly.time) return null; var h = date + "T" + p2(parseD(date, time).getHours()) + ":00", i = j.hourly.time.indexOf(h); if (i < 0) return null; var v = j.hourly.sea_surface_temperature[i]; if (v === null || v === undefined) return null; var u = (j.hourly_units || {}).sea_surface_temperature || "°C"; return r1(/F/.test(u) ? v : cToF(v)); }
function waterTempFor(a, date, now) { // -> Promise<{f, src, note}>
  var man = (S.waterReadings || {})[occKey(a.id, date)]; if (man) return Promise.resolve({ f: man.f, src: "You entered it " + ago(man.at, now) });
  var sp = spotFor(a), p = placeOf(a);
  function fallback(note) { if (sp && sp.lastF !== undefined && sp.lastF !== null) return { f: sp.lastF, src: sp.name + ": last reading " + ago(sp.at, now) }; return { f: null, src: "", note: note }; }
  if (sp && sp.lastF !== undefined && sp.lastF !== null) return Promise.resolve(fallback(""));
  if (!p || !a.place || num(a.place.lat) === null) return Promise.resolve(fallback("No water temperature yet. Enter it at the launch. For lakes and rivers, check a USGS or NOAA gauge."));
  return marineFetch(num(a.place.lat), num(a.place.lon), now).then(function (j) { var f = seaTempAt(j, date, a.time); if (f !== null) return { f: f, src: "Sea surface (Open-Meteo Marine, coastal model)" }; return fallback(j ? "No sea temperature here (lake, river or inland). Enter it at the launch, or check a USGS or NOAA gauge." : "Offline: no sea temperature. Enter it at the launch."); });
}
function waterText(f) { return f === null || f === undefined ? "—" : (S.settings.temp === "C" ? r1(fToC(f)) + "°C" : Math.round(f) + "°F"); }
function coldSetup(g, waterF) { return bestSetup(g, { known: true, temp: waterF, wet: true, windMph: 0 }, null); }
