/* Gear Bunny · road ice, fog and low-light warnings for Ride, Run, Mountain and Park. Guidance, not a guarantee. */
"use strict";
var HAZARD_LOCKERS = ["ride", "run", "mountain", "park"];
var HAZARD_NOTE = "Guidance, not a guarantee; local conditions vary. Bridges, shade and descents freeze first.";
var ICE_CODES_RED = [56, 57, 66, 67], SNOW_CODES = [71, 73, 75, 77, 85, 86];
function hazardSport(a) { return !!a && HAZARD_LOCKERS.indexOf(a.locker) >= 0 && !isIndoor(a); }
function hourIndex(H, date, time) { var h = date + "T" + p2(parseD(date, time).getHours()) + ":00"; return H.time.indexOf(h); }
function roadHazards(j, date, time, durMin) { // -> {known, ice:{level,reasons}, fog:{level,reasons}, dark, text}
  var out = { known: false, ice: { level: null, reasons: [] }, fog: { level: null, reasons: [] }, dark: false };
  if (!j || !j.hourly || !j.hourly.time) { out.text = "Forecast unavailable: no ice or fog check."; return out; }
  var H = j.hourly, U = j.hourly_units || {}, i = hourIndex(H, date, time); if (i < 0) { out.text = "No hourly forecast for that time yet."; return out; }
  out.known = true;
  var isC = /C/.test(U.temperature_2m || "°F"), toF = function (v) { return v === null || v === undefined ? null : isC ? v * 9 / 5 + 32 : v; };
  var mm = /mm/.test(U.precipitation || "inch"), toIn = function (v) { return !v ? 0 : mm ? v / 25.4 : v; };
  var ft = /ft/.test(U.visibility || "m"), toM = function (v) { return v === null || v === undefined ? null : ft ? v * 0.3048 : v; };
  var n = Math.max(1, Math.ceil((durMin || 60) / 60)), from = Math.max(0, i - 1), to = Math.min(H.time.length - 1, i + n); // start window ± an hour around it
  function sumPrev(at, h) { var s = 0; for (var k = Math.max(0, at - h); k < at; k++) s += toIn(H.precipitation ? H.precipitation[k] : 0); return s; }
  for (var k = from; k <= to; k++) {
    var t = toF(H.temperature_2m[k]), dp = toF(H.dew_point_2m ? H.dew_point_2m[k] : null), code = H.weather_code ? H.weather_code[k] : null, vis = toM(H.visibility ? H.visibility[k] : null), pr = toIn(H.precipitation ? H.precipitation[k] : 0) + (H.snowfall && H.snowfall[k] ? 0.01 : 0);
    var when = fmtTime(H.time[k].slice(11, 16));
    if (t === null) continue;
    if (ICE_CODES_RED.indexOf(code) >= 0) addH(out.ice, "red", "Freezing rain or drizzle forecast around " + when + ".");
    else if (SNOW_CODES.indexOf(code) >= 0 && t <= 34) addH(out.ice, "red", "Snow or sleet at " + tempText(t) + " around " + when + ".");
    else if (t <= 32 && (sumPrev(k, 12) >= 0.01 || pr >= 0.01)) addH(out.ice, "red", tempText(t) + " with rain or snow in the last 12 h: wet roads will freeze.");
    else if (t <= 37 && (sumPrev(k, 24) >= 0.01 || pr >= 0.01)) addH(out.ice, "amber", tempText(t) + " and the roads are wet from the last 24 h.");
    else if (t <= 37 && dp !== null && t - dp <= 2) addH(out.ice, "amber", tempText(t) + ", dew point " + tempText(dp) + ": frost or black ice possible.");
    if (code === 48) { addH(out.fog, "amber", "Freezing (rime) fog around " + when + "."); if (t <= 37) addH(out.ice, "amber", "Freezing fog can glaze the road."); }
    else if (code === 45) addH(out.fog, "amber", "Fog forecast around " + when + ".");
    if (vis !== null) { if (vis < 200) addH(out.fog, "red", "Visibility under 200 m around " + when + "."); else if (vis < 1000) addH(out.fog, "amber", "Visibility under 1 km around " + when + "."); }
  }
  var di = j.daily && j.daily.time ? j.daily.time.indexOf(date) : -1;
  if (di >= 0 && j.daily.sunrise) { var sr = new Date(j.daily.sunrise[di]), ss = new Date(j.daily.sunset[di]), s0 = parseD(date, time), e0 = new Date(s0.getTime() + (durMin || 60) * 6e4); out.dark = s0 < sr || e0 > ss; out.sunrise = sr; out.sunset = ss; }
  out.text = [out.ice.level ? (out.ice.level === "red" ? "Ice likely" : "Ice possible") : "", out.fog.level ? (out.fog.level === "red" ? "Thick fog" : "Fog") : "", out.dark ? "Dark for part of it" : ""].filter(Boolean).join(" · ") || "No ice or fog expected";
  return out;
}
function addH(h, level, why, rule) { rule = rule || why.replace(/[\d.,°FC]+/g, "").slice(0, 25); h.rules = h.rules || {}; if (!h.rules[rule]) { h.rules[rule] = 1; h.reasons.push(why); } if (level === "red" || !h.level) h.level = level === "red" ? "red" : (h.level || "amber"); }
function hazardTitle(kind, level) { return kind === "ice" ? (level === "red" ? "Ice likely" : "Ice possible") : (level === "red" ? "Thick fog" : "Fog"); }
function hazardMood(level) { return level === "red" ? "fix" : "care"; }
function iceTips(a) { // suggestions from the user's own setups and gear
  var tips = [], mine = S.gear.filter(function (g) { return !g.gone && a.personIds.indexOf(g.personId) >= 0 && g.locker === a.locker; });
  if (a.locker === "ride") {
    var winter = []; mine.forEach(function (g) { (g.setups || []).forEach(function (s) { if (/winter|stud|ice|snow|low/i.test(s.name + " " + s.value)) winter.push(g.name + ": " + s.name + " · " + s.value); }); });
    winter.forEach(function (w) { tips.push("Use " + w); });
    var rain = mine.filter(function (g) { return /rain|winter|fat/i.test(g.type + " " + g.name); })[0]; if (rain) tips.push("Take the " + rain.name + " (mudguards on)");
    tips.push("Lower tyre pressure a little; avoid fast descents"); tips.push("Or ride the indoor trainer");
  } else if (a.locker === "run" || a.locker === "mountain") {
    var spikes = mine.filter(function (g) { return /spike|yaktrax|traction|cleat/i.test(g.name + " " + g.type); })[0], trail = mine.filter(function (g) { return /trail/i.test(g.type + " " + g.name); })[0];
    if (spikes) tips.push("Bring " + spikes.name); if (trail) tips.push("Wear " + trail.name + " for grip"); if (!spikes) tips.push("Traction cleats (microspikes or Yaktrax) if you have them");
    tips.push("Shorter stride on shiny patches");
  } else tips.push("Skip the ramps and slopes until it thaws");
  tips.push("Leave later, after sun-up"); tips.push("Tell your crew the plan");
  return tips;
}
var FOG_TIPS = ["Front and rear lights on (daytime flashing)", "Radar on", "Hi-vis or reflective kit", "Pick routes with less traffic", "Run facing traffic"];
function fogTips(a) { return FOG_TIPS.filter(function (t) { return a.locker === "run" || a.locker === "mountain" ? !/radar/i.test(t) : !/facing traffic/i.test(t); }); }
function moveOccurrence(a, date, o) { // move later or make it indoor; recurring ones get a one-off copy for that day
  var t = o.time || a.time, title = o.indoor ? (a.locker === "ride" ? "Indoor trainer (was " + a.title + ")" : a.locker === "run" ? "Treadmill (was " + a.title + ")" : "Indoor (was " + a.title + ")") : a.title;
  if (a.kind !== "recurring") { a.time = t; if (o.indoor) { a.title = title; a.indoor = true; a.place = null; } return a; }
  a.skip = a.skip || []; if (a.skip.indexOf(date) < 0) a.skip.push(date);
  var c = addActivity({ title: title, locker: a.locker, kind: "oneoff", date: date, time: t, durationMin: a.durationMin, distance: a.distance, surface: a.surface, gearIds: a.gearIds.slice(), personIds: a.personIds.slice(), crewId: a.crewId, place: o.indoor ? null : a.place, travel: o.indoor ? "home" : a.travel, travelMin: a.travelMin, bag: a.bag, fuel: a.fuel });
  if (o.indoor) c.indoor = true; c.movedFrom = a.id; return c;
}
function laterTime(a, hours) { var x = parseD(today(), a.time); x.setHours(x.getHours() + (hours || 2)); return p2(x.getHours()) + ":" + p2(x.getMinutes()); }
