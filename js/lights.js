/* Gear Bunny · sunrise/sunset and lights for every outdoor activity. Civil twilight is worked out on the phone from the place's
   latitude/longitude (no network needed); without a location it falls back to Open-Meteo sunrise − 30 min / sunset + 30 min. */
"use strict";
var LIGHT_KIT = {
  ride: { charge: ["Front light", "Rear light"], note: "" },
  run: { charge: ["Headlamp"], note: "" },
  mountain: { charge: ["Headlamp"], note: "" },
  swim: { charge: [], note: "Tell your crew when you're in and when you're out." },
  waves: { charge: [], note: "Tell your crew when you're in and when you're out." },
  snow: { charge: ["Headlamp"], note: "Check the lift closing time." },
  field: { charge: [], note: "Field lights on? Check with the club." },
  park: { charge: [], note: "Park lights on? Check before you go." },
  ice: { charge: ["Headlamp or lantern"], note: "" },
  custom: { charge: ["Lights"], note: "" }
};
var LIGHT_ITEMS = { // default kit.dark per locker (editable in Kits)
  ride: ["Front and rear lights on the bike", "Reflective ankle bands"],
  run: ["Headlamp", "Reflective vest or clip light"],
  mountain: ["Headlamp", "Spare batteries", "Reflective layer"],
  swim: ["Bright cap", "Tow float with a light"],
  waves: ["Bright cap", "Tow float or board light"],
  snow: ["Headlamp (touring or Nordic)"],
  field: ["Bright or reflective layer"],
  park: ["Lights or reflective layer"],
  ice: ["Headlamp or lantern"],
  custom: ["Lights", "Reflective layer"]
};
function isIndoor(a) {
  if (!a) return false; if (a.indoor === true) return true; if (a.indoor === false) return false;
  var n = ((a.place && a.place.name) || "") + " " + (a.title || "");
  if (/outdoor|pond|lake|open[- ]water|beach|trail|park run/i.test(n)) return false;
  if (/pool|lane|indoor|gym|climbing gym|bouldering|court|treadmill|trainer|zwift|arena|sports hall|leisure cent/i.test(n)) return true;
  if (a.locker === "ice") return /rink/i.test(n) || !/outdoor|pond|lake/i.test(n);
  return false;
}
function solarTimes(d, lat, lon, h0) { // sunrise/sunset style times for a given sun altitude (deg); -0.833 = sunrise, -6 = civil twilight
  var rad = Math.PI / 180, J = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12) / 864e5 + 2440587.5;
  var n = Math.round(J - 2451545 + 0.0008), Js = n - lon / 360, M = (357.5291 + 0.98560028 * Js) % 360;
  var C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad), L = (M + C + 180 + 102.9372) % 360;
  var Jt = 2451545 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad), dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
  var cw = (Math.sin(h0 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec)); if (cw < -1 || cw > 1) return null;
  var w = Math.acos(cw) / rad / 360, t = function (j) { return new Date((j - 2440587.5) * 864e5); };
  return { rise: t(Jt - w), set: t(Jt + w) };
}
function sunFor(a, date, cond) { // -> {sunrise, sunset, dawn, dusk, src}
  var p = placeOf(a), d = parseD(date, "12:00");
  if (p && num(p.lat) !== null) { var s = solarTimes(d, num(p.lat), num(p.lon), -0.833), c = solarTimes(d, num(p.lat), num(p.lon), -6);
    if (s && c) return { sunrise: cond && cond.sunrise ? new Date(cond.sunrise) : s.rise, sunset: cond && cond.sunset ? new Date(cond.sunset) : s.set, dawn: c.rise, dusk: c.set, src: "civil twilight" }; }
  if (cond && cond.sunrise && cond.sunset) { var sr = new Date(cond.sunrise), ss = new Date(cond.sunset); return { sunrise: sr, sunset: ss, dawn: new Date(sr.getTime() - 30 * 6e4), dusk: new Date(ss.getTime() + 30 * 6e4), src: "sunrise/sunset ± 30 min" }; }
  return null;
}
function lightsFor(a, date, cond) { // -> {known, indoor, need, level, before, after, nudge, charge[], kit[], note}
  var out = { known: false, indoor: isIndoor(a), need: false, level: null, charge: [], kit: [], note: "", nudge: "" };
  if (out.indoor) return out;
  var sun = sunFor(a, date, cond); if (!sun) return out; out.known = true; out.sun = sun;
  var st = parseD(date, a.time), en = new Date(st.getTime() + (a.durationMin || 60) * 6e4); out.start = st; out.end = en;
  out.before = st < sun.sunrise; out.after = en > sun.sunset;
  if (!out.before && !out.after) return out;
  out.need = true; out.level = (st < sun.dawn || en > sun.dusk) ? "dark" : "dusk";
  var bits = [];
  if (out.before) bits.push("Sunrise at " + fmtTimeD(sun.sunrise) + ", you start at " + fmtTimeD(st));
  if (out.after) bits.push("Sunset at " + fmtTimeD(sun.sunset) + ", you'll finish about " + fmtTimeD(en));
  out.nudge = bits.join(". ") + ": lights on." + (out.level === "dark" ? " Properly dark " + (out.before ? "until " + fmtTimeD(sun.dawn) : "from " + fmtTimeD(sun.dusk)) + "." : "");
  var lk = LIGHT_KIT[a.locker] || LIGHT_KIT.custom; out.charge = lk.charge.slice(); out.note = lk.note;
  out.kit = ((S.kits[a.locker] && S.kits[a.locker].dark) || LIGHT_ITEMS[a.locker] || LIGHT_ITEMS.custom).slice();
  return out;
}
function sunsetSoon(a, date, now, mins) { // for the Go screen: one-time "Sunset in 20 min" line
  var l = lightsFor(a, date, cachedCond(a, date)); if (!l.known || l.indoor) return null; var ms = l.sun.sunset - (now || NOW());
  return ms > 0 && ms <= (mins || 20) * 6e4 ? "Sunset in " + Math.max(1, Math.round(ms / 6e4)) + " min. Lights on." : null;
}
