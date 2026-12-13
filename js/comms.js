/* Gear Bunny · text lists, sms links, message templates, scheduled send prompts, photo cards, accent colours */
"use strict";
var ACCENTS = {
  volt: { name: "Volt", hex: "#D6F24B", deep: "#B9D32E", fix: "#FF6B5B" },
  pink: { name: "Hot pink", hex: "#FF3D9A", deep: "#E62A84", fix: "#F0643C" } // Retire/fix shifts away from pink so moods stay distinct
};
function accent() { var k = (S && S.settings && S.settings.accent) || "pink"; return ACCENTS[k] ? k : "pink"; }
function moodColor(code) { return code === "fix" ? ACCENTS[accent()].fix : MOODS[code].color; }
function lum(hex) { var c = hex.replace("#", ""), v = [0, 2, 4].map(function (i) { var x = parseInt(c.substr(i, 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }
function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

/* ---------- text lists (saved SMS groups) ---------- */
function textList(id) { return (S.lists || []).filter(function (l) { return l.id === id; })[0] || null; }
function cleanPhone(p) { var s = String(p || "").trim(), plus = s[0] === "+"; s = s.replace(/[^0-9]/g, ""); return s ? (plus ? "+" : "") + s : ""; }
function recipients(src) { // "list:<id>", "crew:<id>", "team:<id>", "person:<id>", "emergency"
  var out = [], k = String(src || "").split(":"), id = k.slice(1).join(":");
  if (k[0] === "list") { var l = textList(id); if (l) out = l.members.slice(); }
  else if (k[0] === "crew") { var c = crew(id); if (c) out = c.members.slice(); }
  else if (k[0] === "team") { var t = team(id); if (t) out = (t.roster || []).map(function (r) { return { name: r.name + (r.parentName ? " (" + r.parentName + ")" : ""), phone: r.phone || "" }; }); }
  else if (k[0] === "person") { var p = person(id); if (p) out = [{ name: p.parent ? p.parent.name : p.name, phone: p.parent ? p.parent.phone : p.phone }]; }
  else if (k[0] === "emergency") { var e = S.wallet.emergency; if (e.contactPhone) out = [{ name: e.contactName || "Emergency contact", phone: e.contactPhone }]; }
  return out.filter(function (m) { return m && (m.name || m.phone); });
}
function sources() { var o = []; (S.lists || []).forEach(function (l) { o.push({ id: "list:" + l.id, name: l.name, n: l.members.length }); }); S.crews.forEach(function (c) { o.push({ id: "crew:" + c.id, name: c.name, n: c.members.length }); }); S.teams.forEach(function (t) { o.push({ id: "team:" + t.id, name: t.name + " (roster)", n: (t.roster || []).length }); }); return o; }
function platform() { try { var ua = navigator.userAgent || ""; if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios"; if (/Android/.test(ua)) return "android"; } catch (e) {} return "other"; }
function smsLink(numbers, body, plat) {
  var nums = (numbers || []).map(cleanPhone).filter(Boolean), b = encodeURIComponent(body || ""); plat = plat || platform();
  if (plat === "ios") return "sms://open?addresses=" + nums.join(",") + (body ? "&body=" + b : "");
  return "sms:" + nums.join(",") + (body ? "?body=" + b : "");
}

/* ---------- message templates: a piece is kept only when all its {fields} have values ---------- */
var TEMPLATES = {
  game: { name: "Game tomorrow", parts: ["Reminder: {team} game {day} at {time}", ", {place}", ". Arrive by {arrive}", ". Jersey: {jersey}", ". Bring: {kit}", ". Snacks: {snack}", ". {coach}", ". " + SIGN_OFF] },
  practice: { name: "Practice reminder", parts: ["{team} practice {day} at {time}", ", {place}", ". Bring: {kit}", ". Snacks: {snack}", "."] },
  cancelled: { name: "Practice cancelled", parts: ["{team} practice on {day}", " at {time}", " is cancelled", ". {reason}", ". Sorry for the short notice."] },
  rally: { name: "Rally point", parts: ["Rally at {rally}", " {rallytime}", " for {activity}", ": {map}", "."] },
  late: { name: "Running late", parts: ["Running about {mins} min late", " for {activity}", ". Go ahead without me or wait at {rally}", "."] },
  imhere: { name: "I'm here", parts: ["I'm here", " at {rally}", ": {map}", "."] }
};
function fillTemplate(key, vars) {
  var t = TEMPLATES[key]; if (!t) return ""; vars = vars || {};
  return t.parts.map(function (p) { var ok = true, s = p.replace(/\{(\w+)\}/g, function (_, k) { var v = vars[k]; if (v === undefined || v === null || v === "") { ok = false; return ""; } return String(v); }); return ok ? s : ""; })
    .join("").replace(/\.\s*\./g, ".").replace(/\s+([,.])/g, "$1").replace(/^[,.\s]+/, "").replace(/\s{2,}/g, " ").trim();
}
function teamVars(t, a, date) {
  var v = { team: t ? t.name : "", day: a ? fmtDateL(date).replace(/^on /, "") : "", time: a ? fmtTime(a.time) : "", place: a && a.place ? a.place.name : "" };
  if (a) { var st = parseD(date, a.time); v.arrive = fmtTimeD(new Date(st.getTime() - (a.arriveMin || 20) * 6e4)); v.jersey = a.jersey || ""; var items = bagItems(a).map(function (i) { return i.label; }); v.kit = items.length ? (bagFor(a) ? bagFor(a) + " bag (" + items.slice(0, 4).join(", ") + (items.length > 4 ? "…" : "") + ")" : items.join(", ")) : ""; v.activity = a.title; }
  if (t) { v.snack = snackTurn(t); v.coach = t.coach ? "Questions: " + t.coach : ""; }
  return v;
}
function crewVars(c, a, loc) { return { rally: c && c.rally ? c.rally.name : "", rallytime: c && c.rally && c.rally.time ? fmtTime(c.rally.time) : "", map: loc ? locLink(loc.lat, loc.lon) : (c && c.rally && num(c.rally.lat) !== null ? locLink(c.rally.lat, c.rally.lon) : ""), activity: a ? a.title : "", mins: "10" }; }

/* scheduled "time to send it" prompts: the app reminds you; you send from your own phone */
function addSendPrompt(o) { S.sendPrompts = S.sendPrompts || []; var p = { id: uid(), at: o.at, to: o.to || "", text: o.text || "", label: o.label || "Send the reminder", done: false }; S.sendPrompts.push(p); return p; }
function sendPromptsDue(now) { now = now || NOW(); return (S.sendPrompts || []).filter(function (p) { return !p.done && new Date(p.at) <= now; }); }
function icsSendPrompt(p) { var d = new Date(p.at); return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//" + APP_NAME + "//Send//EN", "BEGIN:VEVENT", "UID:gb-send-" + p.id + "@gearbunny", "DTSTAMP:" + NOW().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z", "DTSTART:" + icsDT(d), "DTEND:" + icsDT(new Date(d.getTime() + 15 * 6e4)), "SUMMARY:" + icsEsc(p.label), "DESCRIPTION:" + icsEsc(p.text), "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(p.label), "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n"); }

/* ---------- activity photos + the 1080×1350 stats card ---------- */
function photosFor(o) { return (S.photos || []).filter(function (p) { return (o.logId && p.logId === o.logId) || (o.activityId && p.activityId === o.activityId && (!o.date || p.date === o.date)); }); }
function addPhotoMeta(o) { S.photos = S.photos || []; var m = { id: o.id, activityId: o.activityId || "", logId: o.logId || "", date: o.date || today(), caption: o.caption || "", at: NOW().toISOString() }; S.photos.unshift(m); return m; }
function photoStats(o) { // o: {title, distance, unit, durationMin, gearIds, place, date}
  var s = [];
  if (num(o.distance)) s.push({ k: "Distance", v: r1(num(o.distance)) + " " + (o.unit || S.settings.dist) });
  if (num(o.durationMin)) { var m = Math.round(num(o.durationMin)); s.push({ k: "Time", v: Math.floor(m / 60) + ":" + p2(m % 60) }); }
  var g = (o.gearIds || []).map(gear).filter(Boolean).map(function (x) { return x.name; }); if (g.length) s.push({ k: "Gear", v: g.slice(0, 2).join(" + ") });
  if (o.place) s.push({ k: "Place", v: o.place });
  return s;
}
function photoCardLayout(imgW, imgH, stats, caption, title) {
  var W = 1080, H = 1350, sc = Math.max(W / (imgW || W), H / (imgH || H)), sw = W / sc, sh = H / sc;
  var lay = { w: W, h: H, crop: { sx: Math.max(0, ((imgW || W) - sw) / 2), sy: Math.max(0, ((imgH || H) - sh) / 2), sw: Math.min(sw, imgW || W), sh: Math.min(sh, imgH || H) }, band: { y: H - 470, h: 470 }, title: { text: String(title || "").slice(0, 32), x: 60, y: H - 380, size: 60 }, caption: null, stats: [], brand: { text: APP_NAME.toUpperCase(), x: W - 60, y: 92, size: 34 } };
  if (caption) lay.caption = { text: String(caption).slice(0, 60), x: 60, y: H - 322, size: 36 };
  var cw = (W - 120) / 2; // 2 × 2 grid so long gear and place names fit
  stats.slice(0, 4).forEach(function (s, i) { lay.stats.push({ k: s.k.toUpperCase(), v: String(s.v).slice(0, 26), x: 60 + (i % 2) * cw, y: H - 180 + Math.floor(i / 2) * 110 - (stats.length > 2 ? 0 : -60), w: cw - 20 }); });
  return lay;
}
function drawPhotoCard(canvas, img, lay) {
  var c = canvas && canvas.getContext ? canvas.getContext("2d") : null; if (!c) return false;
  canvas.width = lay.w; canvas.height = lay.h; var A = ACCENTS[accent()].hex;
  c.fillStyle = "#1B2638"; c.fillRect(0, 0, lay.w, lay.h);
  if (img) c.drawImage(img, lay.crop.sx, lay.crop.sy, lay.crop.sw, lay.crop.sh, 0, 0, lay.w, lay.h);
  var gr = c.createLinearGradient(0, lay.band.y - 140, 0, lay.h); gr.addColorStop(0, "rgba(14,20,32,0)"); gr.addColorStop(0.35, "rgba(14,20,32,.78)"); gr.addColorStop(1, "rgba(14,20,32,.95)"); c.fillStyle = gr; c.fillRect(0, lay.band.y - 140, lay.w, lay.h - lay.band.y + 140);
  c.fillStyle = A; c.fillRect(60, lay.band.y - 20, 120, 10);
  c.textBaseline = "alphabetic"; c.fillStyle = "#F4EFE3"; c.font = "800 " + lay.title.size + "px system-ui, sans-serif"; c.fillText(lay.title.text, lay.title.x, lay.title.y);
  if (lay.caption) { c.font = "500 " + lay.caption.size + "px system-ui, sans-serif"; c.fillStyle = "#D9D3C6"; c.fillText(lay.caption.text, lay.caption.x, lay.caption.y); }
  lay.stats.forEach(function (s) { c.fillStyle = A; c.font = "700 24px system-ui, sans-serif"; c.fillText(s.k, s.x, s.y - 52); c.fillStyle = "#F4EFE3"; c.font = "800 46px system-ui, sans-serif"; var v = s.v; while (c.measureText && c.measureText(v).width > s.w && v.length > 3) v = v.slice(0, -2) + "…"; c.fillText(v, s.x, s.y); });
  c.fillStyle = "rgba(14,20,32,.55)"; c.fillRect(lay.w - 440, 40, 400, 76); c.fillStyle = A; c.font = "800 " + lay.brand.size + "px system-ui, sans-serif"; c.textAlign = "right"; c.fillText(lay.brand.text, lay.brand.x, lay.brand.y); c.textAlign = "left";
  return true;
}
