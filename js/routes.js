/* Gear Bunny · routes library (GPX/TCX import, links, recorded tracks), points on a route, group ride plan messages */
"use strict";
var POI_KINDS = { rally: "Rally / start", regroup: "Regroup", coffee: "Café / coffee", water: "Water refill", food: "Food", toilet: "Toilets", shop: "Bike shop", bail: "Bail-out / shortcut", finish: "Finish" };
var POI_ICON = { rally: "rally_pin", regroup: "crew", coffee: "cup", water: "water_bottle", food: "food", toilet: "wc", shop: "wrench", bail: "route", finish: "flag" };
function route0(id) { return (S.routes || []).filter(function (r) { return r.id === id; })[0] || null; }
function attr(tag, name) { var m = new RegExp(name + '\\s*=\\s*["\']([^"\']+)["\']', "i").exec(tag); return m ? m[1] : null; }
function xmlText(s, tag) { var m = new RegExp("<(?:\\w+:)?" + tag + "[^>]*>([\\s\\S]*?)</(?:\\w+:)?" + tag + ">", "i").exec(s); return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim() : ""; }
function parseGPX(text) { // -> {name, points:[[lat,lon,ele|null]], wpts:[{name,lat,lon}]}; track points, else route points
  var s = String(text || ""); if (!/<gpx[\s>]/i.test(s)) { if (/<TrainingCenterDatabase/i.test(s)) return parseTCX(s); throw new Error("Not a GPX file"); }
  var pts = [], re = /<(trkpt|rtept)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/gi, m, hasTrk = /<trkpt\b/i.test(s);
  while ((m = re.exec(s))) { if (hasTrk && m[1].toLowerCase() !== "trkpt") continue; var la = num(attr(m[2], "lat")), lo = num(attr(m[2], "lon")); if (la === null || lo === null) continue; var e = m[4] ? num(xmlText(m[4], "ele")) : null; pts.push([la, lo, e]); }
  var w = [], wr = /<wpt\b([^>]*?)(\/>|>([\s\S]*?)<\/wpt>)/gi; while ((m = wr.exec(s))) w.push({ name: m[3] ? xmlText(m[3], "name") : "", lat: num(attr(m[1], "lat")), lon: num(attr(m[1], "lon")) });
  var nm = xmlText(s.replace(/<wpt[\s\S]*?<\/wpt>/gi, ""), "name");
  if (!pts.length) throw new Error("No track points in this GPX");
  return { name: nm || "Imported route", points: pts, wpts: w };
}
function parseTCX(s) { var pts = [], re = /<Trackpoint>([\s\S]*?)<\/Trackpoint>/gi, m; while ((m = re.exec(s))) { var la = num(xmlText(m[1], "LatitudeDegrees")), lo = num(xmlText(m[1], "LongitudeDegrees")); if (la === null) continue; pts.push([la, lo, num(xmlText(m[1], "AltitudeMeters"))]); } if (!pts.length) throw new Error("No track points in this TCX"); return { name: xmlText(s, "Id") || xmlText(s, "Name") || "Imported route", points: pts, wpts: [] }; }
function havMi(a, b) { var R = 3958.8, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) * Math.sin(dn / 2); return 2 * R * Math.asin(Math.min(1, Math.sqrt(x))); }
function cumMiles(pts) { var c = [0]; for (var i = 1; i < pts.length; i++) c.push(c[i - 1] + havMi(pts[i - 1], pts[i])); return c; }
function elevGain(pts, hyst) { // metres climbed, with a small dead band so GPS noise doesn't count
  hyst = hyst === undefined ? 2 : hyst; var gain = 0, ref = null; pts.forEach(function (p) { var e = p[2]; if (e === null || e === undefined) return; if (ref === null) { ref = e; return; } if (e - ref >= hyst) { gain += e - ref; ref = e; } else if (ref - e >= hyst) ref = e; }); return Math.round(gain);
}
function simplify(pts, max) { if (pts.length <= max) return pts; var step = pts.length / max, out = []; for (var i = 0; i < max; i++) out.push(pts[Math.floor(i * step)]); out.push(pts[pts.length - 1]); return out; }
function addRoute(o) { // o: {name, points, locker, surface, link, source, wpts}
  S.routes = S.routes || []; var pts = (o.points || []).map(function (p) { return [r5(p[0]), r5(p[1]), p[2] === null || p[2] === undefined ? null : Math.round(p[2] * 10) / 10]; });
  var cm = pts.length ? cumMiles(pts) : [0], r = { id: o.id || uid(), name: o.name || "Route", locker: o.locker || "ride", surface: o.surface || "", link: o.link || "", source: o.source || "gpx", distMi: o.distMi !== undefined ? o.distMi : r1(cm[cm.length - 1]), gainM: o.gainM !== undefined ? o.gainM : elevGain(pts), points: simplify(pts, 2000), pois: [], notes: o.notes || "", created: today() };
  (o.wpts || []).forEach(function (w) { if (w.lat !== null) addPoi(r, { kind: /caf|coffee/i.test(w.name) ? "coffee" : /water/i.test(w.name) ? "water" : /regroup/i.test(w.name) ? "regroup" : "regroup", name: w.name, lat: w.lat, lon: w.lon }); });
  S.routes.push(r); return r;
}
function linkSource(u) { return /strava\.com/i.test(u) ? "Strava" : /ridewithgps/i.test(u) ? "Ride with GPS" : /komoot/i.test(u) ? "Komoot" : /garmin/i.test(u) ? "Garmin Connect" : /wahoo/i.test(u) ? "Wahoo" : "Link"; }
function addRouteLink(o) { return addRoute({ name: o.name || linkSource(o.link) + " route", link: o.link, locker: o.locker, surface: o.surface, source: "link", points: [], distMi: num(o.distMi) || 0, gainM: num(o.gainM) || 0 }); }
function nearestIdx(r, lat, lon) { var best = 0, bd = Infinity; r.points.forEach(function (p, i) { var d = havMi(p, [lat, lon]); if (d < bd) { bd = d; best = i; } }); return best; }
function addPoi(r, o) { var p = { id: uid(), kind: o.kind || "regroup", name: o.name || POI_KINDS[o.kind || "regroup"], lat: num(o.lat), lon: num(o.lon), time: o.time || "", note: o.note || "", mile: null };
  if (r.points.length && p.lat !== null) { var i = nearestIdx(r, p.lat, p.lon); p.mile = r1(cumMiles(r.points.slice(0, i + 1)).pop()); } else if (num(o.mile) !== null) p.mile = num(o.mile);
  r.pois.push(p); r.pois.sort(function (a, b) { return (a.mile || 0) - (b.mile || 0); }); return p; }
function poiAtIndex(r, i, kind, name) { i = Math.max(0, Math.min(r.points.length - 1, i)); var p = r.points[i], q = addPoi(r, { kind: kind, name: name, lat: p[0], lon: p[1] }); q.mile = r1(cumMiles(r.points.slice(0, i + 1)).pop()); r.pois.sort(function (a, b) { return (a.mile || 0) - (b.mile || 0); }); return q; }
function routeDist(r, unit) { return unit === "km" ? r1(r.distMi * 1.609344) + " km" : r1(r.distMi) + " mi"; }
function routeGain(r, unit) { return unit === "km" ? fmtNum(r.gainM) + " m" : fmtNum(r.gainM * 3.28084) + " ft"; }
function mileText(m) { return m === null || m === undefined ? "" : (S.settings.dist === "km" ? "km " + r1(m * 1.609344) : "mile " + r1(m)); }
function toGPX(r) {
  var x = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="' + x(APP_NAME) + '" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>' + x(r.name) + "</name></metadata>\n" +
    r.pois.filter(function (p) { return p.lat !== null; }).map(function (p) { return '<wpt lat="' + p.lat + '" lon="' + p.lon + '"><name>' + x(p.name) + "</name>" + (p.note ? "<desc>" + x(p.note) + "</desc>" : "") + "<type>" + x(POI_KINDS[p.kind] || p.kind) + "</type></wpt>\n"; }).join("") +
    "<trk><name>" + x(r.name) + "</name><trkseg>\n" + r.points.map(function (p) { return '<trkpt lat="' + p[0] + '" lon="' + p[1] + '">' + (p[2] !== null && p[2] !== undefined ? "<ele>" + p[2] + "</ele>" : "") + "</trkpt>"; }).join("\n") + "\n</trkseg></trk>\n</gpx>\n";
}
function routeSvg(r, w, h, withProfile) { // offline map: the trace with POI markers (+ an elevation profile underneath)
  w = w || 360; h = h || 220; if (!r.points.length) return '<div class="empty">No track for this route. ' + (r.link ? "It opens in " + esc(linkSource(r.link)) + "." : "") + "</div>";
  var la = r.points.map(function (p) { return p[0]; }), lo = r.points.map(function (p) { return p[1]; }), mnA = Math.min.apply(null, la), mxA = Math.max.apply(null, la), mnO = Math.min.apply(null, lo), mxO = Math.max.apply(null, lo);
  var k = Math.cos((mnA + mxA) / 2 * Math.PI / 180), sx = (w - 20) / Math.max(1e-6, (mxO - mnO) * k), sy = (h - 20) / Math.max(1e-6, mxA - mnA), s = Math.min(sx, sy), ox = (w - (mxO - mnO) * k * s) / 2, oy = (h - (mxA - mnA) * s) / 2;
  var P = function (p) { return [r1(ox + (p[1] - mnO) * k * s), r1(h - oy - (p[0] - mnA) * s)]; };
  var path = r.points.map(function (p, i) { var q = P(p); return (i ? "L" : "M") + q[0] + " " + q[1]; }).join("");
  var marks = r.pois.filter(function (p) { return p.lat !== null; }).map(function (p) { var q = P([p.lat, p.lon]); return '<g><circle cx="' + q[0] + '" cy="' + q[1] + '" r="9" fill="var(--acc)" stroke="#1B2638" stroke-width="2"/>' + (typeof iconMarker === "function" ? iconMarker(POI_ICON[p.kind], q[0] - 6, q[1] - 6, 12) : "") + "</g>"; }).join("");
  var st = P(r.points[0]), en = P(r.points[r.points.length - 1]);
  var svg = '<svg class="routemap" viewBox="0 0 ' + w + " " + h + '" width="100%" data-act="route-tap" data-id="' + r.id + '" data-w="' + w + '" data-h="' + h + '" role="img" aria-label="Route map"><rect width="' + w + '" height="' + h + '" rx="12" fill="#1B2638"/><path d="' + path + '" fill="none" stroke="var(--acc)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="' + st[0] + '" cy="' + st[1] + '" r="5" fill="#5CC98A"/><circle cx="' + en[0] + '" cy="' + en[1] + '" r="5" fill="#F4EFE3"/>' + marks + "</svg>";
  ROUTE_PROJ[r.id] = { P: P, w: w, h: h };
  if (withProfile && r.points.some(function (p) { return p[2] !== null; })) { var cm = cumMiles(r.points), el = r.points.map(function (p) { return p[2] || 0; }), mn = Math.min.apply(null, el), mx = Math.max.apply(null, el), H = 70, tot = cm[cm.length - 1] || 1;
    var pr = r.points.map(function (p, i) { return (i ? "L" : "M") + r1(cm[i] / tot * w) + " " + r1(H - 4 - ((p[2] || 0) - mn) / Math.max(1, mx - mn) * (H - 10)); }).join("") + "L" + w + " " + H + "L0 " + H + "Z";
    svg += '<svg viewBox="0 0 ' + w + " " + H + '" width="100%" aria-label="Elevation profile"><path d="' + pr + '" fill="var(--acc)" opacity=".85"/></svg><div class="xs">Elevation ' + (S.settings.dist === "km" ? Math.round(mn) + "–" + Math.round(mx) + " m" : Math.round(mn * 3.28) + "–" + Math.round(mx * 3.28) + " ft") + " · gain " + routeGain(r, S.settings.dist) + "</div>"; }
  return svg;
}
var ROUTE_PROJ = {};
function svgTapToIndex(r, x, y) { var pr = ROUTE_PROJ[r.id]; if (!pr) return 0; var best = 0, bd = Infinity; r.points.forEach(function (p, i) { var q = pr.P(p), d = (q[0] - x) * (q[0] - x) + (q[1] - y) * (q[1] - y); if (d < bd) { bd = d; best = i; } }); return best; }
function trackToRoute(track, name, locker) { return addRoute({ name: name || "Recorded route", points: track, locker: locker, source: "recorded" }); }

/* ---------- group ride plan + morning update + rally moved ---------- */
function rallyOf(a) { var r = a.routeId ? route0(a.routeId) : null, rp = r ? r.pois.filter(function (p) { return p.kind === "rally"; })[0] : null; if (rp) return { name: rp.name, lat: rp.lat, lon: rp.lon, time: rp.time }; var c = a.crewId ? crew(a.crewId) : null; return c && c.rally ? c.rally : (a.place || null); }
function warningsFor(a, date, cond) { var nb = nightBefore(a, date, cond), w = []; if (nb.hazards && nb.hazards.known) { if (nb.hazards.ice.level) w.push(hazardTitle("ice", nb.hazards.ice.level).toUpperCase() + ": " + nb.hazards.ice.reasons[0]); if (nb.hazards.fog.level) w.push(hazardTitle("fog", nb.hazards.fog.level).toUpperCase() + ": lights on"); } if (nb.cold && nb.cold.band) w.push(nb.cold.band.title.toUpperCase() + ": water " + waterText(nb.cold.waterF)); if (nb.lights && nb.lights.need) w.push("LIGHTS: " + nb.lights.nudge); return w; }
function groupPlanText(a, date, opts) {
  opts = opts || {}; var cond = opts.cond !== undefined ? opts.cond : cachedCond(a, date), r = a.routeId ? route0(a.routeId) : null, ral = rallyOf(a), roll = a.rollOut || (function () { var x = parseD(date, a.time); x.setMinutes(x.getMinutes() + 15); return p2(x.getHours()) + ":" + p2(x.getMinutes()); })(), L = [];
  L.push(a.title.toUpperCase() + " · " + fmtDate(date, { plain: true }));
  L.push("Meet " + fmtTime(a.time) + ", roll " + fmtTime(roll) + (ral && ral.name ? " from " + ral.name : ""));
  if (ral && num(ral.lat) !== null) L.push("Rally: " + locLink(ral.lat, ral.lon));
  if (r) { L.push("Route: " + r.name + " · " + routeDist(r, S.settings.dist) + (r.gainM ? " · " + routeGain(r, S.settings.dist) + " up" : "") + (r.link ? " · " + r.link : opts.gpx ? " (GPX attached)" : "")); var stops = r.pois.filter(function (p) { return p.kind !== "rally"; }); if (stops.length) L.push("Stops: " + stops.map(function (p) { return p.name + (p.mile !== null ? " (" + mileText(p.mile) + ")" : "") + (p.note ? ", " + p.note : ""); }).join("; ")); }
  else if (a.distance) L.push("About " + a.distance + " " + S.settings.dist);
  L.push(a.pace || "Social pace, no-drop.");
  if (cond && cond.known) L.push("Forecast: " + cond.text);
  warningsFor(a, date, cond).forEach(function (w) { L.push("! " + w); });
  var kit = []; var ln = lightsNeeded(a, date, cond); if (ln.need) kit.push("lights (front + rear)"); kit.push(cond && cond.hot ? "2 big bottles" : "2 bottles"); if (S.wallet.cards.some(function (c) { return c.kind === "cash" && cardApplies(c, a); }) || (r && r.pois.some(function (p) { return p.kind === "coffee"; }))) kit.push("cash or card for the café"); if (cond && cond.wet) kit.push("rain jacket, mudguards");
  L.push("Bring: " + kit.join(", ") + ".");
  L.push("Reply IN or OUT." + (opts.inLink ? " Or tap: " + opts.inLink : ""));
  return L.join("\n");
}
function morningUpdateText(a, date, cond, o) { o = o || {}; var w = warningsFor(a, date, cond).map(function (x) { return x.split(":")[0].toLowerCase(); }); var roll = o.roll || a.rollOut || a.time;
  return "Still on" + (cond && cond.known ? ", " + tempText(cond.temp) : "") + (o.note ? ", " + o.note : w.length ? ", " + w.join(", ") : "") + ". Roll at " + fmtTime(roll) + "." + (o.rally ? " Rally: " + o.rally : ""); }
function rallyMovedText(a, place) { return "Rally point moved for " + a.title + ": " + place.name + (place.time ? " at " + fmtTime(place.time) : "") + (num(place.lat) !== null ? " " + locLink(place.lat, place.lon) : "") + ". See you there."; }
function rsvpOf(a, date) { S.rsvp = S.rsvp || {}; return S.rsvp[occKey(a.id, date)] = S.rsvp[occKey(a.id, date)] || {}; }
function setRsvp(a, date, name, v) { rsvpOf(a, date)[name] = v; return v; }
function rsvpCounts(a, date) { var r = rsvpOf(a, date), c = { in: 0, out: 0, maybe: 0 }; Object.keys(r).forEach(function (k) { if (c[r[k]] !== undefined) c[r[k]]++; }); return c; }
