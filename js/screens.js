/* Gear Bunny · screens part 1: welcome, Today, kid view, Shed, gear, Plan, activity, night-before, Go, after */
"use strict";
SCREENS.welcome = function () {
  WIZ = WIZ || { step: 0, name: "", lockers: ["ride", "run"], people: [{ name: "", lockers: [] }, { name: "", lockers: [] }] };
  var hare = '<svg class="hare" width="150" height="82" viewBox="0 0 1340 732" aria-hidden="true"><use href="#gr-mark"/></svg>';
  if (WIZ.step === 0) return { body: '<div class="welcome"><div class="bg">' + hare + '<div class="wm2">' + esc(APP_NAME.toUpperCase()) + '</div><div class="tag">The best rides start the night before.</div></div>' +
    '<p>Track wear and care on everything you ride, run, swim, skate, ski and paddle with. The night before, it checks the forecast and walks you through what to charge, fix, pack, eat and wear.</p>' +
    '<p class="honest">Everything stays on this phone. Back it up any time from Settings.</p>' +
    '<button class="btn wide" data-act="wiz-fresh">Start fresh</button><button class="btn ghost wide" data-act="wiz-sample">Explore a sample shed</button><button class="btn ghost wide" data-act="restore-pick">Restore a backup</button></div>' };
  if (WIZ.step === 1) return { title: "Your lockers", body: '<form data-form="wiz1"><p class="s">Step 1 of 2. Pick the lockers you need. You can add more later.</p>' + inp("name", "Your name", WIZ.name || "", "text", 'placeholder="e.g. ER" autocomplete="given-name"') +
    '<div class="lbl">Lockers</div>' + lockerPicker("lockers", WIZ.lockers) + '<button class="btn wide mt">Next</button><button type="button" class="link small" data-act="wiz-back">Back</button></form>' };
  return { title: "People", body: '<form data-form="wiz2"><p class="s">Step 2 of 2. Anyone else whose gear you look after? Kids get their own lockers and bags, and can tick their own bag. Leave blank to skip.</p>' +
    WIZ.people.map(function (p, i) { return '<fieldset><legend>Person ' + (i + 1) + "</legend>" + inp("pn" + i, "Name", p.name, "text", 'placeholder="e.g. Maya"') + '<div class="lbl">Their lockers</div>' + lockerPicker("pl" + i, p.lockers, true) + "</fieldset>"; }).join("") +
    '<button type="button" class="btn ghost small" data-act="wiz-addp">+ Another person</button><button class="btn wide mt">Done. Open my shed</button><button type="button" class="link small" data-act="wiz-back">Back</button></form>' };
};

SCREENS.today = function () { return SCREENS.shed.apply(null, arguments); };
AFTER.shed = function () { var up = upcoming(NOW(), 3, function (a) { return a.personIds.indexOf(active().id) >= 0; }).slice(0, 2); if (up.length) refreshCond(up.map(function (o) { return [o.a, o.date]; })); };
AFTER.today = function () { AFTER.shed.apply(null, arguments); };
function dismissCard(id, t, b, cls, href, extra) { return '<div class="nrow ' + (cls || "") + '"><div class="grow">' + (href ? '<a href="' + href + '" style="text-decoration:none;color:inherit">' : "") + '<div class="t">' + esc(t) + '</div><div class="s">' + esc(b || "") + "</div>" + (href ? "</a>" : "") + (extra ? '<div class="btns" style="margin:4px 0 0">' + extra + "</div>" : "") + '</div><button class="x" data-act="dismiss" data-id="' + esc(id) + '" aria-label="Dismiss">✕</button></div>'; }
function occRow(o) { var a = o.a, pp = prepProgress(a, o.date); return '<a class="row" href="#/act/' + a.id + "/" + o.date + '"><div class="ph">' + lockerIcon(a.locker) + '</div><div class="grow"><div class="t">' + a.personIds.map(whoDot).join("") + esc(a.title) + '</div><div class="s">' + esc(occLabel(o)) + (a.kind === "race" ? " · race" : "") + " · prep " + pp.done + "/" + pp.total + '</div></div><span class="chev">›</span></a>'; }

/* ---------- kid / team member view ---------- */
SCREENS.kid = function () {
  var p = active(), now = NOW(), o = nextFor(p.id, now), out = ['<h2>Hi ' + esc(p.name) + "</h2>"];
  if (o) { var a = o.a, items = bagItems(a), chk = S.checks[occKey(a.id, o.date)] || {}, bp = bagProgress(a, o.date);
    out.push('<div class="hero"><div class="kicker"><span class="acc">' + esc(fmtDate(o.date).toUpperCase()) + " " + fmtTime(a.time) + '</span></div><h2>' + esc(a.title) + '</h2><div class="s">Leave by ' + fmtTimeD(leaveBy(a, o.date)) + (a.place && a.place.name ? " · " + esc(a.place.name) : "") + '</div><div class="s mt">' + esc(bp.name || "Bag") + ": " + bp.done + " of " + bp.total + " packed</div>" + bar(bp.done, bp.total) + "</div>");
    out.push('<div class="group"><h4>' + esc(bp.name || "My bag") + "<span>" + bp.done + "/" + bp.total + '</span></h4><div class="list">' + items.map(function (it) { return checkItem(a.id, o.date, it.key, it.label, "", !!chk[it.key]); }).join("") + "</div></div>");
  } else out.push('<div class="empty">Nothing planned yet.</div>');
  out.push('<h3>Tell ' + esc(p.parent ? p.parent.name : (me() ? me().name : "your parent")) + "</h3>" + '<div class="sig">' +
    sigBtn("packed", "check", "Packed", "p") + sigBtn("done", "check", "Done", "p") + sigBtn("onmyway", "route", "On my way", "n") + sigBtn("need", "plus", "Need something", "") + sigBtn("late", "timer", "Running late", "") + sigBtn("pickup", "rally_pin", "Pick me up", "") +
    (o && o.a.teamId ? sigBtn("confirm", "check", "I'm in", "") : "") + "</div>");
  out.push('<p class="honest">Each button writes a short message for you to send from your phone. Nothing syncs by itself' + (p.origin === "local" ? " (this phone is shared, so it's logged here straight away too)" : "") + ".</p>");
  out.push('<button class="btn ghost wide" data-act="who">Switch person</button>');
  return { body: out.join(""), title: p.name, mode: "kidmode" };
};
function sigBtn(k, ic, label, cls) { return '<button class="' + cls + '" data-act="signal" data-k="' + k + '"><b>' + svgIcon(ic, 30) + "</b>" + esc(label) + "</button>"; }
function checkItem(aid, date, key, label, sub, on, warn, extra) { return '<label class="it' + (on ? " done" : "") + '"><input type="checkbox" data-act="chk" data-a="' + aid + '" data-d="' + date + '" data-k="' + esc(key) + '"' + (on ? " checked" : "") + '><div class="grow"><div class="lab">' + esc(label) + (warn ? '<span class="w">' + esc(warn) + "</span>" : "") + "</div>" + (sub ? '<div class="sub">' + esc(sub) + "</div>" : "") + (extra || "") + "</div></label>"; }

/* ---------- Shed ---------- */
function lockersRow(p, lockers, lid) { // the sport drawings, prominent at the top of the Shed
  if (!lockers.length) return '<div class="card setup center"><div class="t">Pick your sports to set up lockers</div><p class="s">Each sport gets a locker for its gear, care plan, setups and kit.</p><a class="btn wide" href="#/lockers/' + esc(p.id) + '">Pick sports</a></div>';
  return '<h3>' + (p.role === "me" ? "Your lockers" : esc(p.name) + "'s lockers") + '</h3><div class="scrollx lkrow" role="navigation" aria-label="Lockers">' + lockers.map(function (l) { var n = gearOf(p.id, l.id).filter(function (g) { return !g.chargeable; }).length;
    return '<a class="lkt' + (lid === l.id ? " on" : "") + '" href="#/shed/' + p.id + "/" + l.id + '"' + (lid === l.id ? ' aria-current="page"' : "") + '>' + tileIcon(l.icon, 64) + '<span>' + esc(l.name) + '</span><small>' + (n ? plural(n, "item") : "Empty") + "</small></a>"; }).join("") +
    '<a class="lkt" href="#/lockers/' + p.id + '"><span class="addbox">' + svgIcon("plus", 26) + '</span><span>Edit lockers</span><small>Add a sport</small></a></div>'; }
var HOME_CHARGE_OPEN = {};
function homeNeedStatus(g, kind, pid) {
  if (g) { var m = moodOf(g); return '<button type="button" class="status-button ' + m.code + '" data-act="mood-open" data-id="' + esc(g.id) + '" aria-label="' + esc(statusButtonLabel(g, m.code)) + '">' + statusMark(m.code) + '</button>'; }
  if (kind === "charges") return '<button type="button" class="status-button" data-act="home-charge-toggle" data-p="' + esc(pid) + '" aria-label="Show charging items">!</button>';
  return '<button type="button" class="status-button" data-act="home-need-open" data-kind="' + kind + '" aria-label="' + (kind === "return" ? "Open rentals" : "Open shopping list") + '">!</button>';
}
function homeNeedCard(id, title, detail, icon, kind, attrs, g, pid, extra) {
  var image = g ? phHtml(g) : '<div class="ph">' + svgIcon(icon || "warning", 28) + "</div>";
  var heading = kind === "charges" ? '<button type="button" class="link needs-charge-toggle" data-act="home-charge-toggle" data-p="' + esc(pid) + '" aria-expanded="' + !!HOME_CHARGE_OPEN[pid] + '">' + esc(title) + '</button>' : '<b>' + esc(title) + '</b>';
  return '<article class="needs-card"' + (kind === "charges" ? ' data-act="home-charge-toggle" data-p="' + esc(pid) + '"' : "") + '><div class="needs-media">' + image + homeNeedStatus(g, kind, pid) + '</div><div class="needs-copy">' + heading + '<span>' + esc(detail) + '</span><div class="needs-actions"><button class="btn small" data-act="home-need-done" data-kind="' + kind + '" data-id="' + esc(id) + '"' + (attrs || "") + '>' + (kind === "charges" ? "Charged all" : "Done") + '</button><button class="btn small ghost" data-act="home-need-remind" data-kind="' + kind + '" data-id="' + esc(id) + '"' + (kind === "charges" ? ' data-p="' + esc(pid) + '"' : "") + '>Remind me</button></div>' + (extra || "") + '</div></article>';
}
function homeChargeItems(now, pid) { return chargeNudges(now).filter(function (x) { return x.g.personId === pid && S.dismissed["home-remind-charge-" + x.g.id] !== today(); }); }
function homeNeeds(now, pid) {
  var out = [], remembered = function (id) { return S.dismissed["home-remind-" + id] === today(); };
  function add(html, rank, time, count) { out.push({ html: html, rank: rank, time: time, count: count || 1 }); }
  S.gear.filter(function (g) { return !g.gone && g.personId === pid && !g.chargeable; }).forEach(function (g) {
    dueCare(g, now).forEach(function (x) {
      var id = "care-" + g.id + "-" + x.c.id;
      var ratio = Math.min(x.i.daysLeft === null ? Infinity : x.i.daysLeft / x.c.everyDays, x.i.useLeft === null ? Infinity : x.i.useLeft / x.c.everyUse);
      if (!remembered(id)) add(homeNeedCard(id, g.name + " · " + x.c.name, x.i.state === "due" ? "Care is due · " + x.i.text : "Care soon · " + x.i.text, gearIconName(g), "care", ' data-gear="' + esc(g.id) + '" data-care="' + esc(x.c.id) + '"', g, pid), x.i.state === "due" ? 0 : 2, ratio);
    });
  });
  var charges = homeChargeItems(now, pid);
  if (charges.length) {
    var items = HOME_CHARGE_OPEN[pid] ? '<div class="charge-items">' + charges.map(function (x) { return '<div class="charge-item"><span>' + esc(x.g.name) + '</span><button class="btn small ghost" data-act="home-need-done" data-kind="charge" data-gear="' + esc(x.g.id) + '">Done</button></div>'; }).join("") + '</div>' : "";
    add(homeNeedCard("charges-" + pid, "Charge tonight · " + plural(charges.length, "item"), "Tap to see the items", "power_bank", "charges", ' data-p="' + esc(pid) + '"', null, pid, items), 1, 0, charges.length);
  }
  shoppingAll(now).forEach(function (x) {
    var id = "restock-" + x.id;
    if (!remembered(id)) add(homeNeedCard(id, x.name, [x.reason, x.store].filter(Boolean).join(" · ") || "Add it to your next shop", "cart", "restock", ' data-item="' + esc(x.id) + '"', x.gearId ? gear(x.gearId) : null, pid), 2, 1);
  });
  rentalNudges(now).filter(function (x) { return x.id.indexOf("ret-") === 0 && x.level === "over"; }).forEach(function (x) {
    var id = "return-" + x.id, rentalId = x.id.slice(4);
    if (!remembered(id)) add(homeNeedCard(id, x.title, x.body, "pass", "return", ' data-rental="' + esc(rentalId) + '"', null, pid), 0, (new Date(x.r.returnAt) - now) / 864e5);
  });
  S.gear.filter(function (g) { return !g.gone && g.personId === pid && g.lent; }).forEach(function (g) {
    var id = "lend-" + g.id;
    if (!remembered(id)) add(homeNeedCard(id, g.name + " lent to " + g.lent.to, "Since " + fmtDate(g.lent.date, { plain: true }), gearIconName(g), "lend", ' data-gear="' + esc(g.id) + '"', g, pid), 3, 0);
  });
  return out.sort(function (a, b) { return a.rank - b.rank || a.time - b.time; });
}
function homeNeedsCount(needs) { return needs.reduce(function (n, x) { return n + x.count; }, 0); }
SCREENS.shed = function (pid, lid) {
  var p = person(pid) || active(), lockers = LOCKERS.filter(function (l) { return (p.lockers || []).indexOf(l.id) >= 0 || gearOf(p.id, l.id).some(function (g) { return !g.chargeable; }); }), out = [sampleBanner()];
  var needs = homeNeeds(NOW(), p.id);
  if (!lid && needs.length) out.push('<section class="needs-you"><h2>Needs you · ' + homeNeedsCount(needs) + '</h2>' + needs.slice(0, 3).map(function (x) { return x.html; }).join("") + (needs.length > 3 ? '<a class="row needs-see-all" href="#/needs/' + encodeURIComponent(p.id) + '">See all ' + homeNeedsCount(needs) + ' ›</a>' : "") + "</section>");
  if (S.people.length > 1) out.push('<div class="scrollx">' + S.people.map(function (x) { return '<a class="chip' + (x.id === p.id ? " on" : "") + '" href="#/shed/' + x.id + '">' + esc(x.name) + "</a>"; }).join("") + "</div>");
  out.push(lockersRow(p, lockers, lid));
  if (lid && lockers.length) out.push('<div class="scrollx" role="navigation" aria-label="Filter"><a class="chip' + (!lid ? " on" : "") + '" href="#/shed/' + p.id + '">All</a>' + lockers.map(function (l) { return '<a class="chip' + (lid === l.id ? " on" : "") + '" href="#/shed/' + p.id + "/" + l.id + '">' + esc(l.name) + "</a>"; }).join("") + '<a class="chip' + (lid === "charge" ? " on" : "") + '" href="#/shed/' + p.id + '/charge">Chargeables</a></div>');
  var list = lid === "charge" ? S.gear.filter(function (g) { return !g.gone && g.personId === p.id && (g.chargeable || chargeKindOf(g)); }) : gearOf(p.id, lid).filter(function (g) { return lid || !g.chargeable; });
  var order = { fix: 0, care: 1, out: 2, ready: 3, rest: 4 }; list.sort(function (a, b) { return order[moodOf(a).code] - order[moodOf(b).code] || a.name.localeCompare(b.name); });
  if (!lid) { lockers.forEach(function (l) { var gl = list.filter(function (g) { return g.locker === l.id; }); if (gl.length) out.push("<h3>" + svgIcon(l.icon, 16) + " " + esc(l.name) + "</h3>" + gl.map(function (g) { return gearRow(g); }).join("")); }); var nc = S.gear.filter(function (g) { return !g.gone && g.personId === p.id && g.chargeable; }).length; out.push('<a class="row mt" href="#/shed/' + p.id + '/charge"><div class="ph">' + svgIcon("power_bank", 28) + '</div><div class="grow"><div class="t">Chargeables</div><div class="s">' + (nc ? plural(nc, "item") + ": phone, lights, watch and more" : "Phone, headphones, lights, watch…") + '</div></div><span class="chev">›</span></a>'); }
  else out.push(list.length ? list.map(function (g) { return gearRow(g, null, lid !== "charge"); }).join("") : '<div class="empty">Nothing here yet.</div>');
  if (lid === "charge") out.push('<button class="btn ghost wide" data-act="add-chargeables" data-p="' + p.id + '">Add the usual chargeables for ' + esc(p.name) + "'s lockers</button>");
  if (!list.length && !lid && lockers.length) out.push('<div class="empty">Your shed is empty. Add your first piece of gear.</div>');
  out.push('<a class="btn wide" href="#/gearedit/new/' + (lid && lid !== "charge" ? lid : "") + "/" + p.id + '">+ Add gear</a>');
  var gone = S.gear.filter(function (g) { return g.gone && g.personId === p.id; }); if (gone.length) out.push('<details class="more"><summary>Retired (' + gone.length + ")</summary>" + gone.map(function (g) { return gearRow(g, "Retired " + (g.gone || "")); }).join("") + "</details>");
  return { title: lid ? "Gear Shed" : "Shed", body: out.join(""), fab: true };
};
SCREENS.needs = function (pid) { var p = person(pid) || active(), needs = homeNeeds(NOW(), p.id); return { title: "Needs you", back: "#/shed/" + encodeURIComponent(p.id), body: '<section class="needs-you"><h2>Needs you · ' + homeNeedsCount(needs) + '</h2>' + (needs.length ? needs.map(function (x) { return x.html; }).join("") : '<div class="empty">Nothing needs your attention.</div>') + '</section>' }; };
SCREENS.lockers = function (pid) { var p = person(pid) || active(); return { title: p.name + "'s lockers", back: "#/shed/" + p.id, body: '<form data-form="lockers" data-id="' + p.id + '"><p class="s">Tap a locker to add or remove it.</p>' + lockerPicker("lockers", p.lockers) + '<button class="btn wide mt">Save</button></form>' }; };

/* ---------- one piece of gear ---------- */
SCREENS.gear = function (id) {
  var g = gear(id); if (!g) return { title: "Not found", body: '<div class="empty">That gear isn\'t on this phone.</div>', back: "#/shed" };
  var m = moodOf(g), li = lifeInfo(g), p = person(g.personId), out = [];
  var careOrder = (g.care || []).map(function (c) { return { c: c, i: careInfo(g, c) }; }).sort(function (a, b) {
    var rank = { due: 0, soon: 1, ok: 2 }, ar = rank[a.i.state], br = rank[b.i.state];
    if (ar !== br) return ar - br;
    if (a.i.daysLeft !== null && b.i.daysLeft !== null) return a.i.daysLeft - b.i.daysLeft;
    if (a.i.useLeft !== null && b.i.useLeft !== null) return a.i.useLeft - b.i.useLeft;
    return (a.i.daysLeft !== null ? a.i.daysLeft : Infinity) - (b.i.daysLeft !== null ? b.i.daysLeft : Infinity);
  });
  var nextCare = careOrder[0], stats = [];
  if (!g.chargeable) {
    if (g.meter || li) stats.push('<div><b>' + esc(meterText(g)) + '</b><span>Meter</span></div>');
    if (li) stats.push('<div><b>' + esc(meterText(g, Math.max(0, li.left))) + '</b><span>Life left</span></div>');
    if (g.lastUsed) stats.push('<div><b>' + esc(fmtDate(g.lastUsed)) + "</b><span>Last used</span></div>");
  }
  var dialPhoto = g.photoId ? '<img data-pid="' + esc(g.photoId) + '" alt="">' : (ICON_SPORT[gearIconName(g)] ? tileIcon(gearIconName(g), 76) : svgIcon(gearIconName(g), 44));
  out.push('<section class="gear-hero"><div class="status-dial ' + m.code + '"><div class="status-dial-photo">' + dialPhoto + '</div><button type="button" class="status-control" data-act="mood-open" data-id="' + esc(g.id) + '" aria-label="' + esc(statusButtonLabel(g, m.code)) + '">' + statusMark(m.code) + '</button></div><div class="gear-hero-copy"><h2>' + esc(g.name) + '</h2><p class="s">' + esc([g.brand, g.model, g.size].filter(Boolean).join(" · ")) + '</p><span class="status-pill ' + m.code + '">' + esc(MOODS[m.code].label) + '</span>' + (nextCare ? '<p class="next-up">Next up: ' + esc(nextCare.c.name) + (nextCare.i.text ? " · " + esc(nextCare.i.text) : "") + '</p>' : "") + '</div></section>');
  if (stats.length) out.push('<div class="stat">' + stats.join("") + "</div>" + (li ? bar(g.meter, g.life, li.state === "ok" ? "" : li.state === "due" ? "fix" : "care") : ""));
  out.push('<div class="btns">' + (g.chargeable ? '<button class="btn" data-act="charged" data-id="' + g.id + '">Charged it</button>' : '<button class="btn" data-act="use-open" data-id="' + g.id + '">Add use</button>') + '<a class="btn ghost" href="#/gearedit/' + g.id + '">Edit</a><button class="btn ghost" data-act="photo-gear" data-id="' + g.id + '">Photo</button></div>');
  if (g.chargeable) out.push('<h3>Charging</h3><div class="card"><div class="kv"><span>Kind</span><span>' + esc(chargeKindOf(g)) + '</span></div><div class="kv"><span>Last charged</span><span>' + (g.lastCharged ? esc(fmtDate(g.lastCharged, { plain: true })) + " (" + (chargeAge(g) ? plural(chargeAge(g), "day") + " ago" : "today") + ")" : "Not yet") + '</span></div><div class="kv"><span>Charge every</span><span>' + plural(num(g.chargeEvery) || 7, "day") + '</span></div><div class="kv"><span>Used for</span><span>' + esc((g.forLockers || []).map(function (l) { return l === "all" ? "Everything" : locker(l).name; }).join(", ")) + "</span></div></div>");
  if (!g.chargeable) {
    out.push('<h3>Care plan <span class="r"><button class="link" data-act="care-edit" data-g="' + g.id + '">+ Add</button></span></h3>');
    out.push(careOrder.length ? careOrder.map(function (x, index) { var c = x.c, i = x.i, sh = shop(c.shopId); return '<div class="row care-row"><div class="grow"><div class="t">' + esc(c.name) + ' <span class="chip ' + (i.state === "due" ? "fix" : i.state === "soon" ? "care" : "ok") + '">' + esc(i.state === "due" ? "Due" : i.state === "soon" ? "Soon" : "OK") + '</span></div><div class="s">' + esc(careEvery(g, c)) + " · " + esc(i.text) + (sh ? " · " + esc(sh.name) : "") + '</div></div><div class="care-actions"><button class="btn small' + (index ? " ghost" : "") + '" data-act="care-done" data-g="' + esc(g.id) + '" data-c="' + esc(c.id) + '">' + (index ? "Done" : "Log it done") + '</button><button class="link care-edit-link" data-act="care-edit" data-g="' + esc(g.id) + '" data-c="' + esc(c.id) + '">Edit</button>' + (sh && sh.phone ? telLink(sh.phone) : "") + "</div></div>"; }).join("") : '<div class="empty">No care tasks. Add one, e.g. "Lube chain every 150 mi".</div>');
    var fx = openFixes(g.id); if (fx.length) out.push("<h3>Fix list</h3>" + fx.map(function (f) { return '<div class="row"><div class="grow"><div class="t">' + esc(f.text) + '</div><div class="s">' + esc(fmtDate(f.date)) + (f.serious ? " · serious" : "") + '</div></div><button class="btn small" data-act="fix-done" data-id="' + f.id + '">Fixed</button></div>'; }).join(""));
    out.push('<h3>Setups by surface and conditions <span class="r"><button class="link" data-act="setup-edit" data-g="' + g.id + '">+ Add</button></span></h3>' + (g.setups.length ? g.setups.map(function (s) { return '<button class="row" style="width:100%;text-align:left;font:inherit" data-act="setup-edit" data-g="' + g.id + '" data-s="' + s.id + '"><div class="grow"><div class="t">' + esc(s.name) + '</div><div class="s">' + esc(s.value) + " · " + esc(setupWhen(s)) + '</div></div><span class="chev">›</span></button>'; }).join("") + '<p class="xs">Your numbers. The night-before checklist picks the setup that matches the forecast and surface.</p>' : '<div class="empty">No setups yet. e.g. "Mud: 28/30 psi" or "Turf: TF cleats".</div>') + (isBikeType(g.type) ? '<div class="pressure-calc-callout"><div><small>Stay within your tire and rim maker’s limits.</small></div><a class="btn ghost" href="https://silca.cc/pages/pro-tire-pressure-calculator" target="_blank" rel="noopener noreferrer">Work out tire pressure (SILCA calculator) ↗</a></div>' : ""));
    out.push('<h3>Parts <span class="r"><button class="link" data-act="part-edit" data-g="' + g.id + '">+ Add</button></span></h3>' + (g.parts.length ? g.parts.map(function (x) { var pi = partInfo(g, x); return '<button class="row" style="width:100%;text-align:left;font:inherit" data-act="part-edit" data-g="' + g.id + '" data-p="' + x.id + '"><div class="grow"><div class="t">' + esc(x.name) + (pi.state !== "ok" ? ' <span class="chip ' + (pi.state === "due" ? "fix" : "care") + '">' + (pi.state === "due" ? "Replace" : "Soon") + "</span>" : "") + '</div><div class="s">' + esc(pi.text || "No limit set") + (x.note ? " · " + esc(x.note) : "") + '</div></div><span class="chev">›</span></button>'; }).join("") : '<div class="empty">No parts tracked.</div>'));
    if (g.systems) out.push('<h3>Systems</h3><div class="card">' + [["frame", "Frame and fork"], ["groupset", "Groupset"], ["wheels", "Wheels and tyres"], ["cockpit", "Cockpit"], ["contact", "Contact points"]].map(function (k) { return '<div class="kv"><span>' + k[1] + "</span><span>" + esc(g.systems[k[0]] || "—") + "</span></div>"; }).join("") + "</div>");
  }
  out.push("<h3>Lending</h3>" + (g.lent ? '<div class="row"><div class="grow"><div class="t">Lent to ' + esc(g.lent.to) + '</div><div class="s">Since ' + esc(fmtDate(g.lent.date, { plain: true })) + '</div></div><button class="btn small" data-act="lend-back" data-id="' + g.id + '">It\'s back</button></div>' : '<button class="btn ghost wide" data-act="lend-open" data-id="' + g.id + '">Lend it to someone</button>'));
  out.push("<h3>" + esc(WARREN_NAME) + "</h3>" + (g.warren && g.warren.status ? '<a class="row" href="#/listing/' + g.id + '"><div class="grow"><div class="t">' + esc(WARREN_STATUS[g.warren.status]) + '</div><div class="s">' + esc(g.warren.price || "") + " · tap to share the listing card</div></div><span class=\"chev\">›</span></a>" : '<a class="btn ghost wide" href="#/listing/' + g.id + '">Sell, swap or give it away</a>'));
  if (p && p.role !== "me") out.push(cbToggle("outgrown", g.id, "Outgrown", g.outgrown));
  out.push('<h3>Body notes <span class="r"><button class="link" data-act="body-add" data-id="' + g.id + '">+ Add</button></span></h3>' + (g.bodyNotes.length ? g.bodyNotes.map(function (b) { return '<div class="row flat"><div class="grow"><div class="s">' + esc(fmtDate(b.date, { plain: true })) + '</div><div>' + esc(b.text) + "</div></div></div>"; }).join("") : "") + '<p class="xs">Notes only, for you or your physio. ' + esc(APP_NAME) + " doesn't diagnose.</p>");
  out.push('<h3>History</h3>' + (g.history.length ? g.history.slice(0, 12).map(function (h) { return '<div class="row flat"><div class="grow"><div class="s">' + esc(fmtDate(h.date, { plain: true })) + '</div><div>' + esc(h.text) + "</div></div></div>"; }).join("") : '<div class="empty">Nothing logged yet.</div>'));
  out.push('<div class="btns mt"><button class="btn ghost" data-act="gearbook" data-id="' + g.id + '">Gear Book (print)</button><button class="btn ghost" data-act="receipt-add" data-id="' + g.id + '">Add receipt</button></div>' + (g.receipts.length ? '<div class="photos">' + g.receipts.map(function (r) { return '<img data-pid="' + esc(r) + '" alt="Receipt">'; }).join("") + "</div>" : "") +
    '<div class="btns"><button class="btn danger" data-act="gear-retire" data-id="' + g.id + '">' + (g.gone ? "Bring back" : "Retire") + '</button><button class="btn danger" data-act="gear-delete" data-id="' + g.id + '">Delete</button></div>');
  return { title: g.name, back: "#/shed/" + g.personId + "/" + (g.chargeable ? "charge" : g.locker), body: out.join("") };
};
function cbToggle(field, id, label, on) { return '<label class="row"><input type="checkbox" data-act="gear-flag" data-f="' + field + '" data-id="' + id + '"' + (on ? " checked" : "") + '><div class="grow"><div class="t">' + esc(label) + '</div><div class="s">Kids grow. Mark it and list it in the Warren as a swap.</div></div></label>'; }
function setupWhen(s) { var w = s.when || {}, b = []; if (w.surface && w.surface.length) b.push(w.surface.join("/")); if (w.wet === true) b.push("wet"); if (w.wet === false) b.push("dry"); if (w.tMin !== undefined && w.tMax !== undefined) b.push(tempText(w.tMin) + "–" + tempText(w.tMax)); else if (w.tMin !== undefined) b.push("above " + tempText(w.tMin)); else if (w.tMax !== undefined) b.push("below " + tempText(w.tMax)); if (w.windMin !== undefined) b.push("wind " + windText(w.windMin) + "+"); if (w.windMax !== undefined) b.push("wind under " + windText(w.windMax)); return b.join(", ") || "any time"; }
SCREENS.gearedit = function (id, lid, pid) {
  var g = id && id !== "new" ? gear(id) : null, p = person(pid) || (g ? person(g.personId) : active()), L = g ? g.locker : (lid || (p.lockers || [])[0] || "ride");
  var types = locker(L).types.concat(CHARGE_KINDS);
  return { title: g ? "Edit " + g.name : "Add gear", back: g ? "#/gear/" + g.id : "#/shed", body: '<form data-form="gear" data-id="' + (g ? g.id : "") + '">' +
    inp("name", "Name", g ? g.name : "", "text", 'required placeholder="e.g. Gravel bike, Pegasus 41"') + sel("personId", "Whose", personOpts(), g ? g.personId : p.id) + sel("locker", "Locker", lockerOpts(), L) +
    '<label>Type<input name="type" list="types" value="' + esc(g ? g.type : "") + '" placeholder="e.g. ' + esc(locker(L).types[0]) + '"><datalist id="types">' + types.map(function (t) { return '<option value="' + esc(t) + '">'; }).join("") + "</datalist></label>" +
    '<div class="grid2">' + inp("brand", "Brand", g ? g.brand : "") + inp("model", "Model", g ? g.model : "") + "</div>" + '<div class="grid2">' + inp("size", "Size", g ? g.size : "") + sel("unit", "Meter counts", Object.keys(UNITS).map(function (u) { return [u, UNITS[u]]; }), g ? g.unit : locker(L).unit) + "</div>" +
    '<div class="grid2">' + inp("meter", "Meter now", g ? g.meter : "0", "number", 'step="any" inputmode="decimal"') + inp("life", "Life limit (optional)", g ? g.life || "" : "", "number", 'step="any" placeholder="e.g. 450"') + "</div>" +
    (g && g.chargeable ? '<div class="grid2">' + inp("chargeEvery", "Charge every (days)", g.chargeEvery, "number") + inp("lastCharged", "Last charged", g.lastCharged, "date") + "</div>" + checks("forLockers", "Use for", [["all", "Everything"]].concat(lockerOpts()), g.forLockers) : "") +
    '<details class="more"' + (g && (g.serial || g.purchased) ? " open" : "") + '><summary>Gear Book details: serial, receipt, warranty</summary>' + inp("serial", "Serial number", g ? g.serial : "") + '<div class="grid2">' + inp("purchased", "Bought on", g ? g.purchased : "", "date") + inp("price", "Price", g ? g.price : "") + "</div>" + inp("warrantyEnd", "Warranty ends", g ? g.warrantyEnd : "", "date") + "</details>" +
    area("notes", "Notes", g ? g.notes : "", 2) + (g ? "" : '<p class="note">New gear starts with a care plan, parts and setups for its type (e.g. a bike gets chain lube, sealant and tyre pressures). Edit any of it. The intervals are starting points, not rules.</p>') +
    '<button class="btn wide">' + (g ? "Save" : "Add to the shed") + "</button></form>" };
};

/* ---------- Plan ---------- */
SCREENS.plan = function () {
  var now = NOW(), up = upcoming(now, 21), out = [sampleBanner(), '<div class="btns"><a class="btn" href="#/actedit/new">+ Activity</a><a class="btn ghost" href="#/week">Week view</a><button class="btn ghost" data-act="ics-all">' + svgIcon("calendar", 20) + ' Calendar</button></div>'];
  var days = {}; up.forEach(function (o) { (days[o.date] = days[o.date] || []).push(o); });
  Object.keys(days).forEach(function (d) { out.push('<div class="daygrp"><div class="dh">' + esc(fmtDate(d)) + (fmtDate(d) !== fmtDate(d, { plain: true }) ? ' <span class="s">' + esc(fmtDate(d, { plain: true })) + "</span>" : "") + "</div>" + days[d].map(occRow).join("") + "</div>"); });
  if (!up.length) out.push('<div class="empty">Nothing in the next three weeks.</div>');
  var races = S.activities.filter(function (a) { return a.kind === "race" && a.date >= today(); }); if (races.length) out.push("<h3>Races and events</h3>" + races.map(function (a) { return '<a class="row" href="#/act/' + a.id + "/" + a.date + '"><div class="ph">' + svgIcon("flag", 28) + '</div><div class="grow"><div class="t">' + esc(a.title) + '</div><div class="s">' + esc(fmtDate(a.date, { plain: true })) + " · in " + plural(daysBetween(today(), a.date), "day") + (a.race && a.race.bib ? " · bib " + esc(a.race.bib) : "") + '</div></div><span class="chev">›</span></a>'; }).join(""));
  var rec = S.activities.filter(function (a) { return a.kind === "recurring"; }); if (rec.length) out.push("<h3>Every week</h3>" + rec.map(function (a) { return '<a class="row" href="#/actedit/' + a.id + '"><div class="ph">' + lockerIcon(a.locker) + '</div><div class="grow"><div class="t">' + a.personIds.map(whoDot).join("") + esc(a.title) + '</div><div class="s">' + a.days.map(function (d) { return DOW[d]; }).join(", ") + " · " + fmtTime(a.time) + '</div></div><span class="chev">›</span></a>'; }).join(""));
  out.push('<div class="grid2 mt"><a class="btn ghost" href="#/rentals">Rentals and bookings</a><a class="btn ghost" href="#/family">Family and team</a></div>');
  return { title: "Plan", body: out.join(""), fab: true };
};
SCREENS.week = function (off, pid) {
  off = Number(off) || 0; var start = addDays(today(), off * 7 - ((parseD(today()).getDay() + 6) % 7)), end = addDays(start, 6), filt = pid && pid !== "all" ? function (a) { return a.personIds.indexOf(pid) >= 0; } : null, occ = occurrences(start, end, filt);
  var out = ['<div class="btns"><a class="btn small ghost" href="#/week/' + (off - 1) + "/" + (pid || "all") + '">‹ Earlier</a><a class="btn small ghost" href="#/week/0/' + (pid || "all") + '">This week</a><a class="btn small ghost" href="#/week/' + (off + 1) + "/" + (pid || "all") + '">Later ›</a></div>'];
  out.push('<div class="scrollx"><a class="chip' + (!pid || pid === "all" ? " on" : "") + '" href="#/week/' + off + '/all">Everyone</a>' + S.people.map(function (p) { return '<a class="chip' + (pid === p.id ? " on" : "") + '" href="#/week/' + off + "/" + p.id + '">' + whoDot(p.id) + esc(p.name) + "</a>"; }).join("") + "</div>");
  out.push('<div class="week">'); for (var i = 0; i < 7; i++) { var d = addDays(start, i), dd = parseD(d); out.push('<div class="d' + (d === today() ? " today" : "") + '"><b>' + DOW[dd.getDay()] + " " + dd.getDate() + "</b>" + occ.filter(function (o) { return o.date === d; }).map(function (o) { var p = person(o.a.personIds[0]); return '<a class="e" style="display:block;text-decoration:none;background:' + (p ? p.color : "var(--acc)") + '" href="#/act/' + o.a.id + "/" + o.date + '">' + fmtTime(o.a.time).replace(/:00/, "").replace(" ", "") + " " + esc(o.a.title) + "</a>"; }).join("") + "</div>"); } out.push("</div>");
  out.push('<p class="xs">Colours: ' + S.people.map(function (p) { return whoDot(p.id) + esc(p.name); }).join(" · ") + "</p>");
  out.push('<h3>Calendar files</h3><div class="btns"><button class="btn ghost" data-act="ics-all">Whole family / team</button>' + S.people.map(function (p) { return '<button class="btn ghost" data-act="ics-person" data-id="' + p.id + '">' + esc(p.name) + "</button>"; }).join("") + '</div><p class="xs">Each file adds the events with a night-before alarm and a leave-soon alarm. Re-import after changes.</p>');
  return { title: "Week of " + fmtDate(start, { plain: true }), back: "#/plan", body: out.join("") };
};

/* ---------- one activity ---------- */
SCREENS.act = function (id, date) {
  var a = act(id); if (!a) return { title: "Not found", back: "#/plan", body: '<div class="empty">That activity isn\'t on this phone.</div>' };
  date = date || (a.kind === "recurring" ? ((upcoming(NOW(), 60, function (x) { return x.id === a.id; })[0] || {}).date || a.date) : a.date);
  var c = condFor(a, date), pp = prepProgress(a, date), out = [];
  out.push('<div class="hero"><div class="kicker"><span class="acc">' + esc(fmtDate(date).toUpperCase()) + " " + fmtTime(a.time) + "</span> · " + esc(locker(a.locker).name) + (a.kind === "recurring" ? " · every " + a.days.map(function (d) { return DOW[d]; }).join(", ") : "") + (isIndoor(a) ? " · indoor" : "") + '</h2></div><h2>' + esc(a.title) + '</h2><div class="s">' + esc([a.place && a.place.name, a.personIds.map(personName).join(", "), a.distance ? a.distance + " " + S.settings.dist : "", Math.round(a.durationMin) + " min"].filter(Boolean).join(" · ")) + '</div><div class="s">' + esc(c ? c.text : "Forecast: checking…") + '</div><div class="s mt">Prep ' + pp.done + " of " + pp.total + "</div>" + bar(pp.done, pp.total) +
    '<div class="btns"><a class="btn" href="#/prep/' + a.id + "/" + date + '">Night before</a><a class="btn ghost" href="#/prep/' + a.id + "/" + date + '/morning">Morning</a><a class="btn ghost" href="#/go/' + a.id + "/" + date + '">Go</a></div></div>');
  if (a.gearIds.length) out.push("<h3>Gear</h3>" + a.gearIds.map(gear).filter(Boolean).map(function (g) { return gearRow(g); }).join(""));
  if (a.race) { var r = a.race; out.push('<h3>Race details</h3><div class="card">' + [["Registration", r.confirmation], ["Race fee", r.feePaid ? "Paid" : "Not marked paid"], ["Race number", r.bib], ["Start wave / time", [r.wave, r.startTime ? fmtTime(r.startTime) : ""].filter(Boolean).join(" · ")], ["Packet pickup", r.pickupDate ? fmtDate(r.pickupDate, { plain: true }) + (r.pickupPlace ? " · " + r.pickupPlace : "") : ""], ["Notes", r.notes]].filter(function (x) { return x[1]; }).map(function (x) { return '<div class="kv"><span>' + x[0] + "</span><span>" + esc(x[1]) + "</span></div>"; }).join("") + "</div>"); }
  var rs = S.rentals.filter(function (r) { return r.activityId === a.id; }); out.push('<h3>Rentals and bookings <span class="r"><a href="#/rentaledit/new/' + a.id + '">+ Add</a></span></h3>' + (rs.length ? rs.map(rentalRow).join("") : '<p class="s">Lift tickets, ice time, a demo or a shuttle? Add it and you\'ll get a book-ahead nudge.</p>'));
  if (a.crewId) { var cr = crew(a.crewId); if (cr) out.push('<h3>Crew</h3><a class="row" href="#/crewview/' + cr.id + '"><div class="ph">' + svgIcon("crew", 28) + '</div><div class="grow"><div class="t">' + esc(cr.name) + '</div><div class="s">' + (cr.rally && cr.rally.name ? "Rally: " + esc(cr.rally.name) + (cr.rally.time ? " " + fmtTime(cr.rally.time) : "") + " · " : "") + "Coffee: " + esc(whoseTurn(cr)) + "'s turn</div></div><span class=\"chev\">›</span></a>"); }
  if (a.teamId) { var tm = team(a.teamId); if (tm) out.push('<h3>Team</h3><a class="row" href="#/team/' + tm.id + "/" + a.id + "/" + date + '"><div class="ph">' + svgIcon("hockey_stick", 28) + '</div><div class="grow"><div class="t">' + esc(tm.name) + '</div><div class="s">Snacks: ' + esc(snackTurn(tm)) + ' · roster, who\'s packed, team kit</div></div><span class="chev">›</span></a>'); }
  var ph = photosFor({ activityId: a.id, date: date }); if (ph.length) out.push('<h3>Photos</h3><div class="photos">' + ph.map(function (x) { return '<a href="#/photo/' + x.id + '"><img data-pid="' + x.id + '" alt=""></a>'; }).join("") + "</div>");
  out.push('<div class="btns mt"><button class="btn ghost" data-act="log-open" data-a="' + a.id + '" data-d="' + date + '">Log it done</button><a class="btn ghost" href="#/actedit/' + a.id + '">Edit</a><button class="btn ghost" data-act="ics-act" data-id="' + a.id + '">Add to calendar</button>' + (a.crewId || a.teamId ? '<button class="btn ghost" data-act="tpl-open" data-a="' + a.id + '" data-d="' + date + '">Message the ' + (a.teamId ? "team" : "crew") + "</button>" : "") + "</div>" +
    (a.kind === "recurring" ? '<button class="btn danger wide" data-act="skip-occ" data-a="' + a.id + '" data-d="' + date + '">Skip this one (' + esc(fmtDate(date, { plain: true })) + ")</button>" : ""));
  return { title: a.title, back: "#/plan", body: out.join("") };
};
AFTER.act = function (id, date) { var a = act(id); if (a) refreshCond([[a, date || a.date]]); };
function rentalRow(r) { return '<a class="row" href="#/rentaledit/' + r.id + '"><div class="ph">' + svgIcon("pass", 28) + '</div><div class="grow"><div class="t">' + esc(rentalTitle(r)) + '</div><div class="s">' + esc({ tobook: "To book", booked: "Booked", picked: "Picked up", returned: "Returned" }[r.status] || r.status) + (r.reservation ? " · " + esc(r.reservation) : "") + (r.pickupAt ? " · pickup " + esc(fmtDate(r.pickupAt.slice(0, 10))) + " " + fmtTime(r.pickupAt.slice(11, 16)) : "") + '</div></div><span class="chev">›</span></a>'; }
SCREENS.actedit = function (id, date, pid) {
  var rq = /route=([^&]+)/.exec(id || ""), rid = rq ? rq[1] : ""; if (rq || /^new/.test(id || "")) id = "new";
  var a = id && id !== "new" ? act(id) : null, r = (a && a.race) || {}, lid = a ? a.locker : ((active().lockers || [])[0] || "ride"), kit = kitOf(lid);
  var gearOpts = S.gear.filter(function (g) { return !g.gone && !g.chargeable; }).map(function (g) { return [g.id, g.name + (S.people.length > 1 ? " (" + personName(g.personId) + ")" : "")]; });
  return { title: a ? "Edit " + a.title : "Plan an activity", back: a ? "#/act/" + a.id : "#/plan", body: '<form data-form="act" data-id="' + (a ? a.id : "") + '">' +
    inp("title", "What", a ? a.title : "", "text", 'required placeholder="e.g. Saturday Loop, Hockey practice"') + sel("locker", "Locker", lockerOpts(), lid) +
    '<div class="lbl">Kind</div><div class="checks">' + [["oneoff", "One-off"], ["recurring", "Every week"], ["race", "Race or event"]].map(function (k) { return '<label><input type="radio" name="kind" value="' + k[0] + '"' + ((a ? a.kind : "oneoff") === k[0] ? " checked" : "") + ">" + k[1] + "</label>"; }).join("") + "</div>" +
    '<div class="grid2">' + inp("date", "Date (first one)", a ? a.date : date || addDays(today(), 1), "date") + inp("time", "Start time", a ? a.time : "07:30", "time") + "</div>" +
    checks("days", "Repeats on (every week)", DOW.map(function (d, i) { return [String(i), d]; }), a ? a.days.map(String) : []) +
    '<div class="grid2">' + inp("durationMin", "How long (min)", a ? a.durationMin : 60, "number") + inp("distance", "Distance (" + S.settings.dist + ", for meters)", a ? a.distance || "" : "", "number", 'step="any"') + "</div>" +
    checks("personIds", "Who's going", personOpts(), a ? a.personIds : [pid || active().id]) + checks("gearIds", "Gear used (adds to the meters)", gearOpts, a ? a.gearIds : []) +
    '<div class="grid2">' + sel("surface", "Surface", [["", "—"], ["road", "Road"], ["gravel", "Gravel"], ["trail", "Trail"], ["track", "Track"], ["turf", "Turf"], ["grass", "Grass"], ["snow", "Snow"], ["water", "Water"], ["ice", "Ice"], ["indoor", "Indoor"]], a ? a.surface : "") + sel("indoor", "Indoor or outdoor", [["", "Auto (by place)"], ["out", "Outdoor"], ["in", "Indoor"]], a ? (a.indoor === true ? "in" : a.indoor === false ? "out" : "") : "") + "</div>" +
    sel("bag", "Bag", [["", "Default"]].concat(Object.keys(kit.bags || {}).map(function (b) { return [b, b]; })), a ? a.bag : "") + inp("jersey", "Jersey / colour (team games)", a ? a.jersey : "", "text", 'placeholder="e.g. Home whites"') +
    '<fieldset><legend>Route (rides, runs, hikes)</legend>' + sel("routeId", "Route", [["", "—"]].concat((S.routes || []).map(function (r) { return [r.id, r.name + (r.distMi ? " · " + routeDist(r, S.settings.dist) : "")]; })), a ? a.routeId : rid) + '<div class="grid2">' + inp("rollOut", "Roll-out time", a ? a.rollOut : "", "time") + inp("pace", "Pace / drop policy", a ? a.pace : "", "text", 'placeholder="Social pace, no-drop"') + '</div><p class="xs">No distance typed? The route\'s distance feeds the meters estimate.</p></fieldset>' +
    inp("placeName", "Start place", a && a.place ? a.place.name : "", "text", 'placeholder="e.g. Corner café"') + '<div class="grid2">' + inp("lat", "Latitude", a && a.place ? a.place.lat : "", "number", 'step="any"') + inp("lon", "Longitude", a && a.place ? a.place.lon : "", "number", 'step="any"') + '</div><button type="button" class="btn small ghost" data-act="use-here">Use where I am</button>' +
    '<div class="grid2">' + sel("travel", "Getting there", [["home", "From home"], ["drive", "Driving"]], a ? a.travel : "home") + inp("travelMin", "Drive (min)", a ? a.travelMin : "", "number") + "</div>" +
    '<div class="grid2">' + sel("crewId", "Crew", [["", "—"]].concat(S.crews.map(function (c) { return [c.id, c.name]; })), a ? a.crewId : "") + sel("teamId", "Team", [["", "—"]].concat(S.teams.map(function (t) { return [t.id, t.name]; })), a ? a.teamId : "") + "</div>" +
    '<div class="grid2">' + inp("alertHours", "Night-before alert (hours before)", a ? a.alertHours || "" : "", "number", 'placeholder="' + S.settings.nightBeforeHours + '"') + sel("travelList", "Travel with gear", [["", "—"]].concat(S.travel.map(function (t) { return [t.id, t.name]; })), a ? a.travelList : "") + "</div>" +
    cb("carbLoad", "Carb-load the night before", a && a.fuel && a.fuel.carbLoad) +
    '<fieldset><legend>Race or event details</legend>' + inp("r_confirmation", "Registration confirmation", r.confirmation) + cb("r_feePaid", "Race fee paid", r.feePaid) + '<div class="grid2">' + inp("r_bib", "Race / bib number", r.bib) + inp("r_wave", "Start wave", r.wave) + "</div>" + '<div class="grid2">' + inp("r_startTime", "Wave start time", r.startTime, "time") + inp("r_pickupDate", "Packet pickup date", r.pickupDate, "date") + "</div>" + inp("r_pickupPlace", "Packet pickup place", r.pickupPlace) + area("r_notes", "Race notes", r.notes, 2) + "</fieldset>" +
    area("notes", "Notes", a ? a.notes : "", 2) + '<button class="btn wide">' + (a ? "Save" : "Add to the plan") + "</button>" + (a ? '<button type="button" class="btn danger wide" data-act="act-delete" data-id="' + a.id + '">Delete</button>' : "") + "</form>" };
};

/* ---------- night-before + morning ---------- */
SCREENS.prep = function (id, date, which) {
  var a = act(id); if (!a) return { title: "Not found", back: "#/plan", body: "" };
  var c = condFor(a, date), am = which === "morning", out = [];
  out.push('<div class="scrollx"><a class="chip' + (!am ? " on" : "") + '" href="#/prep/' + a.id + "/" + date + '">Night before</a><a class="chip' + (am ? " on" : "") + '" href="#/prep/' + a.id + "/" + date + '/morning">Morning (T-' + S.settings.morningMins + ' min)</a><a class="chip" href="#/go/' + a.id + "/" + date + '">Go ›</a></div>');
  out.push('<div class="hero"><div class="kicker"><span class="acc">' + esc(fmtDate(date).toUpperCase()) + " " + fmtTime(a.time) + "</span> · leave by " + fmtTimeD(leaveBy(a, date)) + '</div><h2>' + esc(a.title) + '</h2><div class="s">' + esc(c ? c.text : "Checking the forecast…") + "</div></div>");
  var nb = nightBefore(a, date, c);
  if (nb.cold) out.push(coldPanel(a, date, nb.cold));
  if (nb.hazards && nb.hazards.known && (nb.hazards.ice.level || nb.hazards.fog.level)) out.push(hazardPanel(a, date, nb.hazards));
  if (am) { var ml = morningList(a, date); out.push('<div class="group"><h4>Morning<span>' + ml.filter(function (i) { return i.done; }).length + "/" + ml.length + '</span></h4><div class="list">' + ml.map(function (i) { return checkItem(a.id, date, i.key, i.label, "", i.done, i.warn); }).join("") + "</div></div>"); }
  else {
    var hzShown = nb.hazards && nb.hazards.known && (nb.hazards.ice.level || nb.hazards.fog.level);
    nb.nudges.filter(function (n) { return !(hzShown && /^(Ice possible|Ice likely|Fog|Thick fog):/.test(n)); }).forEach(function (n) { out.push(nudgeHtml(n, /cold-shock|very cold|ice likely|thick fog|below 50/i.test(n) ? "fix" : /cold water|ice possible|fog|under 120|hot|wet|freezing|windy|lights on/i.test(n) ? "care" : "info")); });
    out.push('<div class="s">' + nb.done + " of " + nb.total + " done</div>" + bar(nb.done, nb.total));
    nb.groups.forEach(function (g) { if (!g.items.length) return; var lastSub = null; out.push('<div class="group"><h4>' + esc(g.title) + "<span>" + g.done + "/" + g.items.length + '</span></h4><div class="list">' + g.items.map(function (i) {
      var head = ""; if (g.key === "kit" || g.key === "travel" || g.key === "gear") { if (i.sub && i.sub !== lastSub) head = '<div class="subh">' + esc(i.sub) + "</div>"; lastSub = i.sub || lastSub; if (i.sub) i = Object.assign({}, i, { sub: "" }); }
      var extra = ""; if (i.battery) extra = '<div class="sub" data-batt>Phone battery: checking…</div>'; if (i.tip) extra += '<div class="sub">Tip: ' + esc(i.tip) + "</div>"; if (i.link) extra += '<div class="sub"><a href="' + i.link + '">Open</a></div>';
      return head + checkItem(a.id, date, i.key, i.label, i.sub, i.done, i.warn, extra); }).join("") + "</div></div>"); });
    out.push('<p class="xs">Setups, kit bands and intervals are yours to edit: <a href="#/kits/' + a.locker + '">Kits for ' + esc(locker(a.locker).name) + "</a>. Weather from Open-Meteo.</p>");
  }
  return { title: am ? "Morning" : "Night before", back: "#/act/" + a.id + "/" + date, body: out.join(""), keepScroll: true };
};
AFTER.prep = function (id, date) { var a = act(id); if (!a) return; refreshCond([[a, date]]); var el = $("[data-batt]"); if (el) readBattery().then(function (b) { var n = batteryNudge(b); el.textContent = n ? n.text : "This browser doesn't share the battery level. Just tick it when it's on the charger."; if (n && !n.ok) el.style.fontWeight = "700"; }); };
function coldPanel(a, date, cw) {
  var cls = cw.known ? (cw.mood || "ok") : "none";
  return '<div class="cold ' + cls + '"><div class="kicker" style="color:inherit">' + svgIcon("cold_water", 18) + ' Water temperature</div><b class="big">' + esc(waterText(cw.waterF)) + "</b>" + (cw.band ? "<b>" + esc(cw.band.title) + "</b>" : cw.known ? "<b>" + (cw.sumFlag ? "Dress for immersion" : "Water temperature OK for most swimmers") + "</b>" : "") +
    (cw.sum !== null ? '<div>Air + water: ' + esc(cw.sumText) + (cw.sumFlag ? " (under 120)" : "") + "</div>" : "") + '<div class="xs" style="color:inherit">' + esc(cw.src || cw.note || "") + '</div>' +
    '<form data-form="water" data-a="' + a.id + '" data-d="' + date + '" style="display:flex;gap:6px;margin-top:8px"><input name="v" type="number" step="0.1" inputmode="decimal" placeholder="Reading at the launch (°' + S.settings.temp + ')" style="margin:0"><button class="btn small navy">Save</button></form>' +
    '<details class="more"><summary style="color:inherit">About cold water</summary><p class="xs" style="color:inherit">' + esc(COLD_INFO) + "</p><p class=\"xs\" style=\"color:inherit\">" + esc(COLD_DISCLAIMER) + "</p></details></div>";
}
function hazardPanel(a, date, hz) {
  var lvl = hz.ice.level === "red" || hz.fog.level === "red" ? "fix" : "care", t = [hz.ice.level ? hazardTitle("ice", hz.ice.level) : "", hz.fog.level ? hazardTitle("fog", hz.fog.level) : ""].filter(Boolean).join(" · ");
  return '<div class="cold ' + lvl + '"><b class="big">' + svgIcon(hz.ice.level ? "ice" : "fog", 26) + " " + esc(t) + "</b>" + hz.ice.reasons.concat(hz.fog.reasons).slice(0, 3).map(function (r) { return "<div>" + esc(r) + "</div>"; }).join("") +
    (hz.ice.level ? '<div class="btns"><button class="btn small navy" data-act="move-later" data-a="' + a.id + '" data-d="' + date + '">Move 2 h later</button><button class="btn small navy" data-act="move-indoor" data-a="' + a.id + '" data-d="' + date + '">Go indoor</button></div>' : "") + '<p class="xs" style="color:inherit;margin:6px 0 0">' + esc(HAZARD_NOTE) + "</p></div>";
}

/* ---------- Go screen ---------- */
SCREENS.go = function (id, date) {
  var a = act(id); if (!a) return { title: "Go", back: "#/today", body: '<div class="empty">Pick an activity on Today or Plan first.</div>', mode: "go" };
  date = date || today(); var L = S.live && S.live.activityId === a.id && S.live.date === date ? S.live : null, c = condFor(a, date), out = [];
  if (!L) {
    out.push('<h2>' + esc(a.title) + '</h2><p class="s">' + esc(c ? c.text : "No forecast yet") + "</p>");
    var nb = nightBefore(a, date, c); if (nb.cold) out.push(coldPanel(a, date, nb.cold)); if (nb.hazards && nb.hazards.known && (nb.hazards.ice.level || nb.hazards.fog.level)) out.push(hazardPanel(a, date, nb.hazards)); if (nb.lights && nb.lights.need) out.push(nudgeHtml(nb.lights.nudge, "care"));
    out.push('<form data-form="gostart" data-a="' + a.id + '" data-d="' + date + '">' + checks("gearIds", "Gear today", S.gear.filter(function (g) { return !g.gone && !g.chargeable && a.personIds.indexOf(g.personId) >= 0 && (g.locker === a.locker || a.gearIds.indexOf(g.id) >= 0); }).map(function (g) { var li = lifeInfo(g); return [g.id, g.name + (li ? " · " + meterText(g) + (g.life ? " / " + meterText(g, g.life) : "") : "")]; }), a.gearIds) +
      (a.locker === "run" ? '<p class="xs">Which shoes today? Miles used / life limit shown. Rotate to spread the wear.</p>' : "") +
      '<div class="grid2">' + inp("eat", "Eat every (min, 0 = off)", S.settings.eatEvery, "number") + inp("drink", "Drink every (min)", S.settings.drinkEvery, "number") + "</div>" + cb("speak", "Say the nudges out loud", S.settings.speak) +
      '<button class="btn wide" style="min-height:80px;font-size:24px">Start</button></form><p class="honest">GPS distance counts while the screen is on (' + esc(APP_NAME) + ' keeps it awake). A web app can\'t track in your pocket with the screen off; you can type the distance at the end.</p>');
    return { title: "Go", back: "#/act/" + a.id + "/" + date, body: out.join(""), mode: "go" };
  }
  var dist = r1(L.distMi * (S.settings.dist === "km" ? 1.609344 : 1));
  out.push('<div class="gobig"><div class="xs">' + esc(a.title) + '</div><div class="tm" id="gotime" data-fit>0:00:00</div><div class="ds" data-fit><span id="godist">' + dist + "</span> " + S.settings.dist + '</div><div class="xs" id="gogps">' + (L.gps ? "GPS on" : "GPS starting…") + "</div></div>");
  out.push('<div class="feed" id="gofeed">Next: eat and drink nudges</div>');
  out.push('<div class="gogrid"><button class="p" data-act="go-ate">' + svgIcon("food", 26) + ' Ate</button><button class="p" data-act="go-drank">' + svgIcon("water_bottle", 26) + ' Drank</button><button data-act="go-rally">' + svgIcon("rally_pin", 26) + ' Rally / I\'m here</button><button data-act="go-beacon">' + svgIcon("beacon", 26) + ' Beacon</button><button data-act="go-photo">' + svgIcon("camera", 26) + ' Take a photo</button><button data-act="go-pause">' + (L.pausedAt ? "Resume" : "Pause") + '</button><button class="sos" data-act="go-sos">' + svgIcon("sos", 26) + ' SOS</button><button class="end" data-act="go-end">End activity</button></div>');
  out.push('<p class="xs center">Keep the screen on for GPS. Sunset and feed nudges chime' + (S.settings.speak ? " and speak" : "") + ".</p>");
  return { title: "Go · " + a.title, back: "#/act/" + a.id + "/" + date, body: out.join(""), mode: "go" };
};
AFTER.go = function (id, date) { var a = act(id); if (!a) return; if (!S.live) { refreshCond([[a, date || today()]]); var lp = goLightsPrompt(a, date || today()); if (lp) openSheet('<h2>Lights on?</h2><p>' + esc(lp.why) + '</p><p class="s">' + esc(lp.names.join(", ")) + '</p><div class="grid2"><button class="btn" data-act="lights-yes" data-a="' + a.id + '" data-d="' + (date || today()) + '">Yes, on</button><button class="btn ghost" data-act="lights-no" data-a="' + a.id + '" data-d="' + (date || today()) + '">Not needed</button></div>'); return; } goTick(); TIMERS.push(setInterval(goTick, 1000)); gpsStart(); wakeLock(); };

/* ---------- after rituals + wrap-up ---------- */
SCREENS.after = function (runId) {
  var run = S.ritualRuns.filter(function (r) { return r.id === runId; })[0]; if (!run) return { title: "After", back: "#/today", body: '<div class="empty">Nothing to wrap up.</div>' };
  var log = S.logs.filter(function (l) { return l.id === run.logId; })[0], out = [];
  out.push('<div class="hero"><div class="kicker"><span class="acc">Nice ' + esc(locker(run.locker).id === "ride" ? "ride" : "one") + "</span></div><h2>" + esc(run.title) + (log && log.distance ? " · " + log.distance + " " + log.unit : "") + '</h2><div class="s">Ended ' + fmtTimeD(new Date(run.endedAt)) + (log && log.stockUsed && log.stockUsed.length ? " · used " + esc(log.stockUsed.map(function (s) { return s.used + " " + s.name.toLowerCase(); }).join(", ")) : "") + "</div></div>");
  out.push("<h3>After rituals</h3>" + run.items.map(function (it) { var due = new Date(it.dueAt); return '<div class="row rit"><div class="grow"><div class="t">' + (it.status === "done" ? "✓ " : it.status === "skipped" ? "– " : "") + esc(it.label) + '</div><div class="s">' + (it.status === "open" ? (due <= NOW() ? "Now" : fmtTimeD(due)) : it.status === "done" ? "Done" : "Skipped") + " · " + esc(it.hint || "") + "</div></div>" + (it.status === "open" ? '<div class="btns rb"><button class="btn small" data-act="rit" data-run="' + run.id + '" data-k="' + it.key + '" data-w="done">Done</button><button class="btn small ghost" data-act="rit" data-run="' + run.id + '" data-k="' + it.key + '" data-w="snooze">Snooze</button><button class="btn small ghost" data-act="rit" data-run="' + run.id + '" data-k="' + it.key + '" data-w="skip">Skip</button></div>' : "") + "</div>"; }).join(""));
  out.push('<p class="xs">Skipping a gear-care step sets that gear to Needs care. Edit the steps under More › After rituals.</p>');
  out.push('<h3>Wrap-up notes</h3><form data-form="wrap" data-id="' + run.id + '">' + area("text", "Anything to fix? One per line", run.notes || "", 3, 'placeholder="e.g. Broke a lace\nRear brake rubs on climbs"') + '<button class="btn wide">Add to the fix list</button></form>');
  var ph = photosFor({ logId: run.logId }); out.push('<h3>Photos</h3>' + (ph.length ? '<div class="photos">' + ph.map(function (x) { return '<a href="#/photo/' + x.id + '"><img data-pid="' + x.id + '" alt=""></a>'; }).join("") + "</div>" : "") + '<div class="grid2"><button class="btn ghost" data-act="photo-add" data-log="' + run.logId + '" data-a="' + run.activityId + '" data-cam="1">Take a photo</button><button class="btn ghost" data-act="photo-add" data-log="' + run.logId + '" data-a="' + run.activityId + '">From the roll</button></div>');
  return { title: "After", back: "#/today", body: out.join("") };
};
