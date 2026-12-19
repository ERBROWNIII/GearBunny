/* Gear Bunny · screen shell: routing, helpers, themes, sheets, sharing, photos, reminders */
"use strict";
var SCREENS = {}, ACTS = {}, FORMS = {}, AFTER = {}, CUR = { name: "", args: [] }, TIMERS = [], WIZ = null;
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function go(h) { if (location.hash === h) route(); else location.hash = h; }
function toast(t) { var el = $("#toast"); if (!el) return; el.textContent = t; el.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove("show"); }, 2400); }

/* ---------- small HTML builders ---------- */
function statusMark(code) { return code === "ready" ? "✓" : code === "out" ? "→" : code === "care" ? '<span class="wrench-mark">' + svgIcon("wrench", 17) + "</span>" : code === "rest" ? "Zz" : "!"; }
function statusSymbolText(code) { return code === "ready" ? "✓" : code === "out" ? "→" : code === "care" ? "wrench" : code === "rest" ? "Zz" : "!"; }
function statusButtonLabel(g, code) { return statusSymbolText(code) + " · Change status for " + g.name + ": " + MOODS[code].label; }
function moodChip(code, txt) { return '<span class="mood ' + code + '"><span class="status-symbol" aria-hidden="true">' + statusMark(code) + '</span>' + esc(txt || MOODS[code].label) + "</span>"; }
function lockerIcon(lid, size) { return svgIcon(locker(lid).icon, size || 28); }
var KIND_ICON = { "Phone": "phone", "Headphones": "headphones", "Watch": "watch", "Bike computer": "bike_computer", "HR strap": "hr_strap", "Front light": "front_light", "Rear light": "rear_light", "Radar": "radar", "Headlamp": "headlamp", "E-shifting battery": "power_bank", "Action cam": "camera", "Power bank": "power_bank" };
function gearIconName(g) { var k = g.chargeable || (typeof chargeKindOf === "function" && chargeKindOf(g)) ? chargeKindOf(g) : null; if (k && KIND_ICON[k]) return KIND_ICON[k];
  var t = (g.type || "") + " " + (g.name || "");
  var rules = [[/hockey stick|\bstick\b/i, "hockey_stick"], [/skate(?!board)/i, "hockey_skate"], [/skateboard|scooter/i, "skateboard"], [/bike|bmx|bicycle/i, "road_bike"], [/boot/i, "hiking_boot"], [/shoe|spike|cleat/i, "running_shoe"], [/ski|snowboard/i, "skis"], [/surf|paddle/i, "surfboard"], [/wetsuit/i, "wetsuit"], [/goggle|swimsuit|fins\b|paddles/i, "goggles"], [/helmet/i, "helmet"], [/glove/i, "gloves"], [/ball/i, "soccer_ball"], [/pump|tyre|tire|wheel/i, "tyre"], [/bottle/i, "water_bottle"], [/bag|pack|tent/i, "duffel"], [/robe|towel/i, "dry_robe"], [/kite|leash|rope|harness/i, "route"]];
  for (var i = 0; i < rules.length; i++) if (rules[i][0].test(t)) return rules[i][1];
  return locker(g.locker).icon; }
function gearIcon(g, size) { return svgIcon(gearIconName(g), size || 28); }
function phHtml(g, big) { if (big && !g.photoId) return ICON_SPORT[gearIconName(g)] ? '<div class="ph big tile">' + tileIcon(gearIconName(g), 92) + "</div>" : '<div class="ph big">' + svgIcon(gearIconName(g), 44) + "</div>"; return '<div class="ph' + (big ? " big" : "") + '">' + (g.photoId ? '<img data-pid="' + esc(g.photoId) + '" alt="">' : gearIcon(g)) + "</div>"; }
function gearThumb(g) { return '<div class="ph gear-thumb">' + (g.photoId ? '<img data-pid="' + esc(g.photoId) + '" alt="">' : '<span aria-hidden="true">' + esc(Array.from(String(g.name || "?"))[0].toUpperCase()) + "</span>") + "</div>"; }
function gearRow(g, sub, withStatus) { var m = moodOf(g); return '<div class="row gear-row"><a class="gear-main-link" href="#/gear/' + esc(g.id) + '">' + gearThumb(g) + '<span class="grow"><span class="t">' + esc(g.name) + '</span><span class="s gear-status-text">' + (withStatus === false ? esc(sub || (g.chargeable && g.lastCharged ? "Charged " + fmtDate(g.lastCharged).toLowerCase() : "Charge status")) : esc(MOODS[m.code].label) + (sub ? " · " + esc(sub) : "")) + '</span></span></a>' + (withStatus === false ? '<span class="chev">›</span>' : '<button type="button" class="status-button ' + m.code + '" data-act="mood-open" data-id="' + esc(g.id) + '" aria-label="' + esc(statusButtonLabel(g, m.code)) + '">' + statusMark(m.code) + "</button>") + "</div>"; }
function inp(name, label, val, type, extra) { return '<label>' + esc(label) + '<input name="' + name + '" type="' + (type || "text") + '" value="' + esc(val === null || val === undefined ? "" : val) + '" ' + (extra || "") + "></label>"; }
function area(name, label, val, rows, extra) { var lines = String(val || "").split("\n").length + 1; return '<label>' + esc(label) + '<textarea name="' + name + '" rows="' + Math.min(Math.max(rows || 3, lines), 12) + '" ' + (extra || "") + ">" + esc(val || "") + "</textarea></label>"; }
function sel(name, label, opts, val, extra) { return '<label>' + esc(label) + '<select name="' + name + '" ' + (extra || "") + ">" + opts.map(function (o) { o = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select></label>"; }
function pickBtn(name, value, text, on, disabled) { // multi-select option: the whole pill is the toggle, highlighted when selected (no tick)
  return '<button type="button" class="pk' + (on ? " on" : "") + '" role="checkbox" aria-checked="' + !!on + '" data-act="lk-toggle"' + (disabled ? " disabled" : "") + '><input type="checkbox" name="' + name + '" value="' + esc(value) + '"' + (on ? " checked" : "") + (disabled ? " disabled" : "") + ' hidden tabindex="-1">' + esc(text) + "</button>"; }
function checks(name, label, opts, vals) { vals = (vals || []).map(String); return '<div class="lbl">' + esc(label) + '</div><div class="checks" role="group" aria-label="' + esc(label) + '">' + opts.map(function (o) { o = Array.isArray(o) ? o : [o, o]; return pickBtn(name, o[0], o[1], vals.indexOf(String(o[0])) >= 0); }).join("") + "</div>"; }
function cb(name, label, on) { return '<label class="checks" style="display:flex;margin:10px 0"><span style="display:inline-flex;gap:8px;align-items:center;color:var(--ink);font-weight:600"><input type="checkbox" name="' + name + '" value="1"' + (on ? " checked" : "") + ">" + esc(label) + "</span></label>"; }
function readForm(f) { var o = {}; $$("input,select,textarea", f).forEach(function (el) { if (!el.name) return; if (el.type === "checkbox") { if ((el.closest && el.closest('[role="checkbox"],[role="group"]')) || f.querySelectorAll('input[type=checkbox][name="' + el.name + '"]').length > 1 || /\[\]$/.test(el.name)) { o[el.name] = o[el.name] || []; if (el.checked) o[el.name].push(el.value); } else o[el.name] = el.checked; } else if (el.type === "radio") { if (el.checked) o[el.name] = el.value; } else o[el.name] = el.value; }); return o; }
function personOpts() { return S.people.map(function (p) { return [p.id, p.name]; }); }
function lockerPicker(name, selected, compact) { // whole card is the toggle; a hidden checkbox carries the value for the form
  selected = selected || [];
  return '<div class="lkgrid' + (compact ? " compact" : "") + '" role="group">' + LOCKERS.map(function (l) { var on = selected.indexOf(l.id) >= 0;
    return '<button type="button" class="lk' + (on ? " on" : "") + '" role="checkbox" aria-checked="' + on + '" data-act="lk-toggle" data-v="' + l.id + '"><input type="checkbox" name="' + name + '" value="' + l.id + '"' + (on ? " checked" : "") + ' hidden tabindex="-1">' +
      tileIcon(l.icon, compact ? 44 : 56) + '<span class="lkname">' + esc(l.name) + '</span>' + (compact ? "" : '<span class="lkdesc">' + esc(l.short || l.hint) + "</span>") + "</button>"; }).join("") + "</div>"; }
function lockerOpts() { return LOCKERS.map(function (l) { return [l.id, l.name]; }); }
function telLink(p) { return p ? '<a class="btn small ghost" href="tel:' + esc(cleanPhone(p)) + '">Call</a>' : ""; }
function bar(done, total, cls) { var pct = total ? Math.round(done / total * 100) : 0; return '<div class="bar ' + (cls || "") + '"><b style="width:' + pct + '%"></b></div>'; }
function whoDot(pid) { var p = person(pid); return p ? '<span class="who" style="background:' + p.color + '"></span>' : ""; }
function nudgeIcon(t) { var r = [[/^(Ice|Below freezing)/i, "ice"], [/fog/i, "fog"], [/water|cold-shock|under 120|immersion/i, "cold_water"], [/sunrise|sunset|lights on|dark/i, "sunset"], [/^Wet/i, "rain"], [/^Hot/i, "heat"], [/^Windy/i, "wind"], [/crew/i, "crew"]]; for (var i = 0; i < r.length; i++) if (r[i][0].test(t)) return r[i][1]; return "warning"; }
function nudgeHtml(t, cls, b, ic) { return '<div class="nudge ' + (cls || "") + '"><span class="ni">' + svgIcon(ic || nudgeIcon(t), 22) + '</span><span class="grow">' + (b ? "<b>" + esc(b) + "</b>" : "") + esc(t) + "</span></div>"; }
function sampleBanner() { return S.sample ? '<div class="sample" title="Sample shed · illustrative data">Sample shed · illustrative data <a href="#/settings" style="color:inherit">Start fresh</a></div>' : ""; }
function occLabel(o) { return fmtDate(o.date) + " · " + fmtTime(o.a.time); }

/* ---------- theme + accent ---------- */
function phoneDark() { try { return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches); } catch (e) { return false; } }
function applyTheme() { var t = S.settings.theme || "auto", dark = t === "dark" || (t === "auto" && phoneDark()); document.documentElement.setAttribute("data-theme", dark ? "dark" : "light"); document.documentElement.setAttribute("data-accent", accent()); var m = $('meta[name="theme-color"]'); if (m) m.setAttribute("content", dark ? "#0B101A" : "#1B2638"); }

/* ---------- photos (IndexedDB) ---------- */
var PDB = null;
function pdb() { if (PDB) return PDB; PDB = new Promise(function (res, rej) { if (typeof indexedDB === "undefined") return rej(new Error("no idb")); var r = indexedDB.open(IDB_NAME, 1); r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains("photos")) d.createObjectStore("photos", { keyPath: "id" }); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); PDB.catch(function () { PDB = null; }); return PDB; }
function idb(mode, fn) { return pdb().then(function (d) { return new Promise(function (res, rej) { var tx = d.transaction("photos", mode), st = tx.objectStore("photos"), out = fn(st); tx.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); }; tx.onerror = function () { rej(tx.error); }; }); }); }
function photoPut(p) { return idb("readwrite", function (s) { return s.put(p); }); }
function photoGet(id) { return idb("readonly", function (s) { return s.get(id); }); }
function photoAll() { return idb("readonly", function (s) { return s.getAll(); }).catch(function () { return []; }); }
function photoAllStrict() { return idb("readonly", function (s) { return s.getAll(); }); }
function photoReplaceAll(ps) { return pdb().then(function (d) { return new Promise(function (resolve, reject) { var t = d.transaction("photos", "readwrite"), s = t.objectStore("photos"); s.clear(); (ps || []).forEach(function (p) { s.put(p); }); t.oncomplete = function () { resolve(); }; t.onerror = function () { reject(t.error); }; t.onabort = function () { reject(t.error || new Error("Photo restore was cancelled.")); }; }); }); }
function hydratePhotos() { $$("img[data-pid]").forEach(function (im) { photoGet(im.getAttribute("data-pid")).then(function (p) { if (p && p.data) im.src = p.data; }, function () {}); }); }
function resizeImage(file, max, q, cb) { var rd = new FileReader(); rd.onload = function () { var img = new Image(); img.onload = function () { var s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL("image/jpeg", q)); }; img.onerror = function () { cb(null); }; img.src = rd.result; }; rd.readAsDataURL(file); }
var PICK = null;
function pickPhoto(opts, cb) { var f = $("#filepick"); f.value = ""; f.accept = "image/*"; if (opts.camera) f.setAttribute("capture", "environment"); else f.removeAttribute("capture"); PICK = function (file) { resizeImage(file, opts.max || 1600, 0.84, function (url) { if (!url) { toast("Couldn't read that photo."); return; } var id = "p" + uid(); photoPut({ id: id, data: url, at: new Date().toISOString() }).then(function () { cb(id, url); }, function () { toast("Couldn't save the photo on this phone."); }); }); }; f.click(); }
function pickFile(accept, cb) { var f = $("#filepick"); f.value = ""; f.accept = accept; f.removeAttribute("capture"); PICK = function (file) { var r = new FileReader(); r.onload = function () { cb(new Uint8Array(r.result), file); }; r.readAsArrayBuffer(file); }; f.click(); }

/* ---------- sharing: share sheet, sms, copy ---------- */
function download(name, data, type) { var blob = data instanceof Blob ? data : new Blob([data], { type: type }); var u = URL.createObjectURL(blob), l = document.createElement("a"); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }
function copyText(t) { try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { toast("Copied. Paste it into any app."); return true; }, function () { fallbackCopy(t); }); } catch (e) {} fallbackCopy(t); return Promise.resolve(true); }
function fallbackCopy(t) { var ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); toast("Copied."); } catch (e) { toast("Couldn't copy. Select the text and copy it."); } ta.remove(); }
function shareText(title, text, files) {
  try { if (files && files.length && navigator.canShare && navigator.canShare({ files: files })) return navigator.share({ files: files, title: title, text: text }).then(function () { return true; }, function () { return false; }); } catch (e) {}
  if (navigator.share) return navigator.share({ title: title, text: text }).then(function () { return true; }, function () { return false; });
  return copyText(text).then(function () { return false; });
}
function ics(name, text) { download(name, text, "text/calendar"); toast("Calendar file saved. Open it to add the events."); }
/* the send sheet: one place for every text that goes to people */
var SEND = null;
function openSend(o) { // o: {title, text, to (source id) | people [{name,phone}], files, note}
  SEND = o; var people = o.people || (o.to ? recipients(o.to) : []); SEND.people = people;
  var srcs = sources(); var srcSel = srcs.length && !o.people ? sel("src", "Send to", [["", "Choose a list…"]].concat(srcs.map(function (s) { return [s.id, s.name + " (" + s.n + ")"]; })).concat([["emergency", "Emergency contact"]]), o.to || "", 'data-chg="send-src"') : "";
  openSheet('<h2>' + esc(o.title || "Send") + '</h2><form data-form="send">' + srcSel + '<div id="sendppl">' + sendPeopleHtml(people) + '</div>' + area("text", "Message", o.text, 6) +
    (o.files && o.files.length ? '<div class="note">The ' + (/\.gpx$/i.test(o.files[0].name) ? "GPX file" : "photo") + ' goes with Share…. If you tap Text them, it\'s saved to your downloads and you attach it in Messages yourself.</div>' : "") +
    '<div class="btns"><button class="btn" type="button" data-act="send-sms">Text them</button><button class="btn ghost" type="button" data-act="send-share">Share…</button><button class="btn ghost" type="button" data-act="send-copy">Copy</button></div>' +
    '<p class="honest">Your phone sends this from your own number or app. ' + esc(APP_NAME) + ' never sends anything by itself.' + (o.note ? " " + esc(o.note) : "") + '</p><button class="btn ghost wide" type="button" data-act="sheet-close">Close</button></form>');
}
function sendPeopleHtml(people) { if (!people.length) return '<p class="s">No phone numbers on this list. Use Share… to pick a chat app, or add numbers under Crew › Text lists.</p>'; return '<div class="lbl">Recipients</div><div class="checks" role="group" aria-label="Recipients">' + people.map(function (p, i) { return pickBtn("to", i, p.name + (p.phone ? "" : " (no number)"), !!p.phone, !p.phone); }).join("") + "</div>"; }

/* ---------- sheet ---------- */
var SHEET_FOCUS = null;
function sheetFocusables() {
  var items = $$('a[href],button,input,select,textarea,[tabindex]', $("#sheetbox")).filter(function (el) { return !el.matches(":disabled") && el.tabIndex >= 0 && el.getClientRects().length; });
  return items.filter(function (el) {
    if (el.tagName !== "INPUT" || el.type !== "radio" || !el.name) return true;
    var group = items.filter(function (item) { return item.tagName === "INPUT" && item.type === "radio" && item.name === el.name && item.form === el.form; });
    return el === (group.find(function (item) { return item.checked; }) || group[0]);
  });
}
function openSheet(html) {
  var sh = $("#sheet"), box = $("#sheetbox");
  if (sh.hidden) SHEET_FOCUS = document.activeElement;
  box.innerHTML = html; tidyText(box); sh.hidden = false; hydratePhotos();
  var heading = $("h2,h3", box);
  box.setAttribute("aria-label", heading ? heading.textContent : "Gear Bunny dialog");
  box.tabIndex = -1;
  $$("#hdr,#main,#nav,#fab").forEach(function (el) { el.inert = true; });
  (sheetFocusables()[0] || box).focus();
  box.onkeydown = function (e) {
    if (e.key === "Escape") { e.preventDefault(); closeSheet(); }
    if (e.key !== "Tab") return;
    var items = sheetFocusables(), first = items[0], last = items[items.length - 1];
    if (!first) { e.preventDefault(); box.focus(); }
    else if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
}
function closeSheet() {
  var sh = $("#sheet");
  if (sh && !sh.hidden) {
    sh.hidden = true; $("#sheetbox").innerHTML = "";
    $$("#hdr,#main,#nav,#fab").forEach(function (el) { el.inert = false; });
    if (SHEET_FOCUS && SHEET_FOCUS.isConnected) SHEET_FOCUS.focus();
    SHEET_FOCUS = null;
  }
}

/* ---------- location ---------- */
function here(timeout) { return new Promise(function (res) { if (!navigator.geolocation) return res(null); navigator.geolocation.getCurrentPosition(function (p) { res({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }); }, function () { res(null); }, { enableHighAccuracy: true, timeout: timeout || 8000, maximumAge: 60000 }); }); }

/* ---------- sound, speech, vibrate ---------- */
function chime() { if (!S.settings.chime) return false; try { var C = window.AudioContext || window.webkitAudioContext; if (!C) return false; var c = new C(), t0 = c.currentTime + 0.02; [[880, 0], [1320, 0.16]].forEach(function (n) { var o = c.createOscillator(), g = c.createGain(); o.type = "sine"; o.frequency.value = n[0]; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.0001, t0 + n[1]); g.gain.exponentialRampToValueAtTime(0.3, t0 + n[1] + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + 0.5); o.start(t0 + n[1]); o.stop(t0 + n[1] + 0.55); }); return true; } catch (e) { return false; } }
function speak(t) { if (!S.settings.speak) return false; try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(String(t).replace(/Go bunnies!/, "Go bunnies.")); speechSynthesis.speak(u); return true; } catch (e) { return false; } }
function buzz(p) { if (!S.settings.vibrate) return; try { navigator.vibrate && navigator.vibrate(p || [200, 100, 200]); } catch (e) {} }
function alertOut(t) { chime(); buzz(); speak(t); }

/* ---------- reminders while the app is open ---------- */
function notifyPerm() { return typeof Notification === "undefined" ? "unsupported" : Notification.permission; }
function showNote(r) { try { if (notifyPerm() !== "granted") return false; if (navigator.serviceWorker && navigator.serviceWorker.ready) { navigator.serviceWorker.ready.then(function (reg) { reg.showNotification(r.title, { body: r.body, tag: r.id, icon: "icons/icon-192.png", badge: "icons/monochrome-96.png", data: { url: r.url } }); }); return true; } new Notification(r.title, { body: r.body, tag: r.id }); return true; } catch (e) { return false; } }
function checkReminders() {
  if (!S || !S.setupDone) return; var now = NOW(), due = dueReminders(now), quiet = quietNow(now, S.settings.quietFrom, S.settings.quietTo), fired = 0;
  due.forEach(function (r) { if (quiet && r.kind !== "checkin") return; S.sent[r.id] = now.toISOString(); fired++; if (!showNote(r)) toast(r.title); });
  sendPromptsDue(now).forEach(function (p) { if (S.sent["send-" + p.id]) return; S.sent["send-" + p.id] = now.toISOString(); fired++; if (!showNote({ id: "send-" + p.id, title: p.label, body: "Tap to open the message, ready to send.", url: "#/send/" + p.id })) toast(p.label); });
  if (fired) { chime(); save(); } updateBell();
}
function alertsList(now) { now = now || NOW(); var out = [];
  reminders(now).filter(function (r) { return r.at <= new Date(now.getTime() + 36 * 36e5) && now - r.at < 12 * 36e5; }).forEach(function (r) { out.push({ when: r.at, title: r.title, body: r.body, url: r.url, now: r.at <= now }); });
  sendPromptsDue(now).forEach(function (p) { out.push({ when: new Date(p.at), title: p.label, body: p.text.slice(0, 80), url: "#/send/" + p.id, now: true }); });
  return out.sort(function (a, b) { return a.when - b.when; }); }
function updateBell() { var n = alertsList().filter(function (x) { return x.now; }).length + S.signals.filter(function (s) { return !s.seen; }).length; var b = $("#belln"); if (b) b.textContent = n ? String(n) : ""; var bell = $("#bell"); if (bell) bell.setAttribute("aria-label", n ? "Reminders: " + n : "Reminders"); }

/* ---------- router ---------- */
var NAVKEY = { today: "shed", kid: "shed", shed: "shed", needs: "shed", gear: "shed", gearedit: "shed", plan: "plan", week: "plan", act: "plan", actedit: "plan", prep: "plan", crew: "crew", crewedit: "crew", lists: "crew", listedit: "crew", family: "crew", team: "crew", person: "crew", more: "more" };
function route() {
  if (!S) load(); TIMERS.forEach(function (t) { clearInterval(t); }); TIMERS = []; closeSheet();
  var h = (location.hash || "#/shed").replace(/^#\/?/, ""), parts = h.split("/").map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } }), name = parts[0] || "shed", args = parts.slice(1);
  if (!S.setupDone && ["welcome", "join", "signal", "settings", "backup", "yourapps"].indexOf(name) < 0) { name = "welcome"; args = []; }
  if (name === "today") { location.replace("#/shed"); return; }
  if (name === "shed" && isKidMode()) name = "kid";
  var fn = SCREENS[name] || SCREENS.shed; CUR = { name: name, args: args };
  var r; try { r = fn.apply(null, args) || {}; } catch (e) { console.error(e); r = { title: "Oops", body: '<div class="empty">Something went wrong on this screen.<br><small>' + esc(e.message) + '</small><br><a href="#/shed">Back to Shed</a></div>' }; }
  document.body.className = r.mode || ""; applyTheme();
  $("#main").innerHTML = r.body || ""; $("#title").textContent = r.title || ""; $("#wm").hidden = !!r.title;
  var bk = $("#back"); if (r.back) { bk.hidden = false; bk.setAttribute("href", r.back); } else bk.hidden = true;
  var w = $("#who"); w.textContent = S.people.length > 1 && S.setupDone ? (active() || {}).name + " ▾" : ""; w.setAttribute("aria-label", w.textContent ? w.textContent + " - Switch person" : "Switch person");
  var fab = $("#fab"); if (fab) fab.hidden = true; $("#nav").hidden = name === "welcome";
  var nk = NAVKEY[name] || ""; $$("#nav a").forEach(function (a) { var on = a.getAttribute("data-k") === nk; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); if (document.activeElement === a) a.blur(); });
  tidyText($("#main")); fitText($("#main")); if (!r.keepScroll) window.scrollTo(0, 0); hydratePhotos(); updateBell();
  if (AFTER[name]) try { AFTER[name].apply(null, args); } catch (e) { console.error(e); }
}
var NB_RULES = [ // keep numbers with their units, phone numbers and times on one line
  [/\+?\d{1,4}(?: \d{2,4}){2,4}(?!\d)/g, function (m) { return m.replace(/ /g, "\u00a0"); }],
  [/(\d) (AM|PM|am|pm|mi|km|ft|m|h|min|psi|mm|°F|°C|%)(?![\w])/g, "$1\u00a0$2"],
  [/(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, "$1\u00a0$2"],
  [/\b(mile|Mile|mi) (\d)/g, "$1\u00a0$2"]];
function tidyText(root) { if (!root || !document.createTreeWalker) return; var tw = document.createTreeWalker(root, 4), n, list = []; while ((n = tw.nextNode())) list.push(n);
  list.forEach(function (t) { var p = t.parentNode; if (!p || p.closest && p.closest("textarea,script,style,pre,.stat")) return; var v = t.nodeValue, o = v; if (!/\d/.test(v)) return; NB_RULES.forEach(function (r) { v = v.replace(r[0], r[1]); }); if (v !== o) t.nodeValue = v; }); }
function fitText(root) { // big numbers (Go timer, distance) shrink to fit the phone width whatever the text size
  $$("[data-fit]", root || document).forEach(function (el) { el.style.fontSize = ""; var fs = parseFloat(getComputedStyle(el).fontSize) || 0, n = 0; while (fs > 20 && el.scrollWidth > el.clientWidth + 1 && n++ < 30) { fs *= 0.94; el.style.fontSize = fs.toFixed(1) + "px"; } }); }
function rerender() { var y = window.scrollY; route(); window.scrollTo(0, y); }
var CONDS = {};
function condFor(a, date) { return CONDS[occKey(a.id, date)] || cachedCond(a, date); }
function refreshCond(pairs) { // fetch forecasts for [a,date] pairs; re-render once if anything changed
  var sig = function () { return JSON.stringify(pairs.map(function (p) { var c = condFor(p[0], p[1]); return c ? [c.text, c.waterF, c.waterNote] : null; })); }, before = sig(), screen = location.hash;
  Promise.all(pairs.map(function (p) { return forecastFor(p[0], p[1]).then(function (c) { CONDS[occKey(p[0].id, p[1])] = c; }, function () {}); })).then(function () { if (sig() !== before && location.hash === screen) { save(); if ($("#sheet").hidden) rerender(); } });
}
