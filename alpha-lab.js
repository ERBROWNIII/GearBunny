/* Go Bunnies Alpha Lab · tier lens and local-only feature-use observation · 2026-12-12e */
(function () {
  "use strict";
  var APP = /Gear Bunny/i.test(document.title || "") ? "gear" : "garage";
  var APP_NAME = APP === "gear" ? "Gear Bunny" : "Garage Bunny";
  var KEY = "go_bunnies_alpha_" + APP + "_v1";
  var TIER_N = { standard: 0, plus: 1, pro: 2 };
  var TIER_LABEL = { standard: "Standard", plus: "Plus", pro: "Pro" };
  var features = APP === "garage" ? [
    { id: "records", tier: "standard", name: "Machine records & Build Book", route: "#/garage", match: /garage|machine|build book|record|receipt|document|spec|part|search|backup|export/i, why: "Portable history, parts, specifications, receipts and handover records." },
    { id: "capture", tier: "standard", name: "Quick capture", route: "#/quick", match: /quick|capture|add|log|photo|note/i, why: "Fast entry for fuel, work, receipts, photos and notes." },
    { id: "care", tier: "plus", name: "Care engine", route: "#/m/{machine}/care", match: /upkeep|care|schedule|reminder|startup|start-up|season|wear|workshop|fix/i, why: "Mileage, time, season and idle-machine care in one prioritized view." },
    { id: "costs", tier: "plus", name: "Fuel & ownership costs", route: "#/search", match: /fuel|fill|mpg|cost|spend|expense/i, why: "Fuel economy and cost-of-ownership patterns without giving up the records." },
    { id: "cloud", tier: "plus", name: "Own-cloud continuity", route: "#/cloud", match: /cloud|sync|restore/i, why: "Optional continuity through the owner’s account; local-first remains the default." },
    { id: "trip", tier: "pro", name: "Road-trip readiness", route: "#/ready/{machine}", match: /trip|road trip|ready|readiness|checklist|itinerary/i, why: "Trip-eve preparation tied to the actual machine’s care state." },
    { id: "drive", tier: "pro", name: "Go drive mode", route: "#/drive/{machine}", match: /drive|go bunny|bunny watch|heading out|roadside|tyre|tire/i, why: "Large, glanceable controls and machine-aware prompts while on the road." },
    { id: "crew", tier: "pro", name: "Convoy & shared status", route: "#/trips", match: /convoy|i’m here|i'm here|driver|share|rally/i, why: "Lightweight rally, arrival and delayed/repairing coordination." },
    { id: "intelligence", tier: "pro", name: "Ask the Bunny", route: "#/bunny", match: /ask the bunny|suggest|weather|forecast|ai/i, why: "Local answers first; optional intelligence for planning and difficult questions." }
  ] : [
    { id: "gearbook", tier: "standard", name: "Gear records & Gear Book", route: "#/shed", match: /shed|gear|locker|serial|warranty|receipt|book|record|backup|export|import/i, why: "Portable ownership, service, serial, warranty and resale history." },
    { id: "meters", tier: "standard", name: "Manual meters", route: "#/shed", match: /meter|distance|hours|sessions/i, why: "Basic care measurement works without an account or connected service." },
    { id: "care", tier: "plus", name: "Care plans", route: "#/shed", match: /care|service|maintenance|needs care|fix/i, why: "Care by miles, hours, sessions or elapsed time." },
    { id: "kits", tier: "plus", name: "Kits & condition setups", route: "#/more", match: /kit|bag|condition|setup|temperature|surface/i, why: "Reusable kits adapt to weather, surface and activity." },
    { id: "restock", tier: "plus", name: "Restock & after rituals", route: "#/shopping", match: /shopping|restock|stock|after ritual|ritual|recharge|clean/i, why: "The next outing starts during today’s clean-up and recharge." },
    { id: "prep", tier: "pro", name: "Night-before readiness", route: "#/plan", match: /night-before|morning|prep|plan|forecast|weather|lights/i, why: "A prioritized T-12-hour plan shaped by conditions and the gear selected." },
    { id: "activity", tier: "pro", name: "Go activity mode", route: "#/today", match: /go screen|out now|start activity|timer|gps|drink|eat/i, why: "A three-second-glance activity screen with safe prompts." },
    { id: "routes", tier: "pro", name: "Routes & rally points", route: "#/routes", match: /route|gpx|tcx|rally|regroup|stop/i, why: "Route handoff, key points and group-plan messages." },
    { id: "crew", tier: "pro", name: "Crew, family & check-in", route: "#/crew", match: /crew|family|team|signal|check-in|checkin|beacon|emergency|solo/i, why: "Opt-in coordination with clear limits; never presented as satellite SOS." },
    { id: "intelligence", tier: "pro", name: "Condition intelligence", route: "#/plan", match: /cold water|ice|fog|sunset|forecast|condition|advice/i, why: "Weather and condition signals turn into practical kit and timing changes." }
  ];
  var readiness = APP === "garage" ? [
    ["tyres", "Tyres and pressures checked"], ["fluids", "Fluids, leaks and fuel checked"], ["documents", "Documents, passes and payment ready"], ["roadside", "Roadside and condition kit packed"], ["charge", "Phone, lights and devices charged"], ["after", "After-drive ritual chosen"]
  ] : [
    ["vehicle", "Trailhead vehicle is fuelled and ready"], ["care", "Gear care is current"], ["kit", "Condition kit is packed"], ["charge", "Phone, lights and devices are charged"], ["crew", "Crew, route and rally point are clear"], ["after", "After-activity ritual is ready"]
  ];
  function fresh() { return { version: 1, app: APP, lens: "pro", progressive: true, ready: {}, events: [], opened: 0 }; }
  function load() { try { var x = JSON.parse(localStorage.getItem(KEY)); if (x && x.version === 1) { x.events = sanitizeEvents(x.events); delete x.tester; try { localStorage.setItem(KEY, JSON.stringify(x)); } catch (e) {} return x; } } catch (e) {} return fresh(); }
  var state = load();
  function sanitizeEvents(events) {
    var allowed = {};
    features.forEach(function (f) { allowed[f.id] = f; });
    allowed.core = { id: "core", name: "Core navigation", tier: "standard" };
    allowed["alpha-lab"] = { id: "alpha-lab", name: "Alpha feature lab", tier: "standard" };
    allowed["alpha-report"] = { id: "alpha-report", name: "Alpha usage report", tier: "standard" };
    allowed["tier-lens"] = { id: "tier-lens", name: "Tier lens", tier: "standard" };
    allowed.readiness = { id: "readiness", name: "Cross-app readiness board", tier: "pro" };
    return (Array.isArray(events) ? events : []).map(function (e) {
      var f = e && allowed[e.feature]; if (!f) return null;
      return { at: /^\d{4}-\d\d-\d\dT/.test(e.at || "") ? e.at : now(), type: /^(feature\.open|screen\.view|lab\.open|lens\.change|readiness\.change|report\.export)$/.test(e.type || "") ? e.type : "screen.view",
        feature: f.id, name: f.name, tier: f.tier, lens: TIER_N[e.lens] == null ? "pro" : e.lens, screen: f.id };
    }).filter(Boolean).slice(-5000);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function now() { return new Date().toISOString(); }
  function route() { return location.hash || (APP === "gear" ? "#/shed" : "#/garage"); }
  function clean(s) { return String(s || "").replace(/\s+/g, " ").trim().slice(0, 120); }
  function featureFor(text, href) {
    var hay = clean(text) + " " + clean(href);
    for (var i = features.length - 1; i >= 0; i--) if (features[i].match.test(hay)) return features[i];
    return { id: "core", tier: "standard", name: "Core navigation" };
  }
  function record(type, f) {
    f = f || featureFor("", route());
    state.events.push({ at: now(), type: type, feature: f.id, name: f.name, tier: f.tier, lens: state.lens, screen: f.id });
    if (state.events.length > 5000) state.events = state.events.slice(-5000);
    save();
  }
  function summary() {
    var out = { standard: 0, plus: 0, pro: 0 }, seen = {};
    state.events.forEach(function (e) { if ((e.type === "feature.open" || e.type === "screen.view") && !seen[e.feature + "|" + e.at]) { out[e.tier] = (out[e.tier] || 0) + 1; seen[e.feature + "|" + e.at] = 1; } });
    return out;
  }
  function usedByFeature() { var o = {}; state.events.forEach(function (e) { if (e.type === "feature.open") o[e.feature] = (o[e.feature] || 0) + 1; }); return o; }
  function readyCount() { var n = 0; readiness.forEach(function (x) { if (state.ready[x[0]]) n++; }); return n; }
  function escapeHtml(s) { return String(s == null ? "" : s).replace(/[&<>\"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
  function download(name, text, type) { var a = document.createElement("a"), b = new Blob([text], { type: type || "text/plain" }); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0); }
  function csvCell(v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }
  function exportCsv() { var h = ["timestamp", "event", "feature", "feature_tier", "selected_lens", "screen"], rows = [h.map(csvCell).join(",")]; sanitizeEvents(state.events).forEach(function (e) { rows.push([e.at, e.type, e.name, e.tier, e.lens, e.screen].map(csvCell).join(",")); }); download(APP + "-bunny-alpha-usage.csv", rows.join("\r\n"), "text/csv"); record("report.export", { id: "alpha-report", name: "Alpha usage report", tier: "standard" }); }
  function exportJson() { var pack = { exportedAt: now(), app: APP_NAME, build: "2026-12-12e", privacy: "Interaction metadata only; no machine, gear, location, health, receipt or note content.", selectedLens: state.lens, progressiveNavigation: state.progressive, countsByTier: summary(), events: sanitizeEvents(state.events) }; download(APP + "-bunny-alpha-usage.json", JSON.stringify(pack, null, 2), "application/json"); record("report.export", { id: "alpha-report", name: "Alpha usage report", tier: "standard" }); }
  function tierButtons() { return ["standard", "plus", "pro"].map(function (t) { return '<button type="button" data-alpha-lens="' + t + '" class="' + (state.lens === t ? "on" : "") + '">' + TIER_LABEL[t] + "</button>"; }).join(""); }
  function routeFor(f) { var h = f.route; if (h.indexOf("{machine}") >= 0) { var id = ""; try { var S = window.GG && GG.state ? GG.state() : null; id = S && ((S.machines || []).some(function (m) { return m.id === S.current; }) ? S.current : ((S.machines || [])[0] || {}).id); } catch (e) {} h = h.replace("{machine}", id || ""); } return h; }
  function featureCards() { var used = usedByFeature(); return ["standard", "plus", "pro"].map(function (tier) { var rows = features.filter(function (f) { return f.tier === tier; }).map(function (f) { return '<a class="alpha-feature" href="' + routeFor(f) + '" data-alpha-open="' + f.id + '"><span><b>' + escapeHtml(f.name) + '</b><small>' + escapeHtml(f.why) + '</small></span><em>' + (used[f.id] || 0) + " uses</em></a>"; }).join(""); return '<section class="alpha-tier-section alpha-' + tier + '"><h3>' + TIER_LABEL[tier] + (tier === "standard" ? " · no name modifier" : "") + "</h3>" + rows + "</section>"; }).join(""); }
  function modalHtml() { var s = summary(), n = readyCount(); return '<div class="alpha-panel" role="dialog" aria-modal="true" aria-labelledby="alphaTitle"><header><div><div class="alpha-kicker">FRIENDS’ ALPHA · LOCAL ONLY</div><h2 id="alphaTitle">' + APP_NAME + ' feature lab</h2></div><button type="button" data-alpha-close aria-label="Close">×</button></header>' +
    '<div class="alpha-lens"><span>Navigation lens</span><div>' + tierButtons() + '</div><p><b>' + TIER_LABEL[state.lens] + '</b> emphasizes the features that tier would surface. Every feature stays available for testing.</p><label><input type="checkbox" data-alpha-progressive' + (state.progressive ? " checked" : "") + '> Progressive emphasis in the app</label></div>' +
    '<div class="alpha-glance"><div><b>' + s.standard + '</b><span>Standard uses</span></div><div><b>' + s.plus + '</b><span>Plus uses</span></div><div><b>' + s.pro + '</b><span>Pro uses</span></div><div><b>' + n + '/' + readiness.length + '</b><span>Ready</span></div></div>' +
    '<details open><summary>Feature map</summary>' + featureCards() + '</details>' +
    '<details><summary>Cross-app readiness board</summary><p class="alpha-note">A functional cross-pollination prototype. The checklist stays on this device.</p><div class="alpha-ready">' + readiness.map(function (x) { return '<label><input type="checkbox" data-alpha-ready="' + x[0] + '"' + (state.ready[x[0]] ? " checked" : "") + '><span>' + escapeHtml(x[1]) + "</span></label>"; }).join("") + "</div></details>" +
    '<details><summary>Usage report</summary><p class="alpha-note">Observation records only the screen/feature opened, its recommended tier, the selected lens and time. It does not collect typed content, records, photos, location, health data or receipts, and it never leaves the device unless the tester exports it.</p><div class="alpha-actions"><button type="button" data-alpha-export="csv">Export CSV</button><button type="button" data-alpha-export="json">Export JSON</button><button type="button" class="danger" data-alpha-reset>Clear usage</button></div></details>' +
    '<footer>Commercial pricing remains a future option. These lenses are for navigation and alpha learning now.</footer></div>'; }
  var modal;
  function openLab() { if (!modal) { modal = document.createElement("div"); modal.id = "alphaLab"; modal.className = "alpha-modal"; document.body.appendChild(modal); } modal.innerHTML = modalHtml(); modal.hidden = false; state.opened++; save(); record("lab.open", { id: "alpha-lab", name: "Alpha feature lab", tier: "standard" }); var c = modal.querySelector("[data-alpha-close]"); if (c) c.focus(); }
  function closeLab() { if (modal) modal.hidden = true; var b = document.getElementById("alphaLensButton"); if (b) b.focus(); }
  function setLens(t) { if (TIER_N[t] == null) return; state.lens = t; save(); record("lens.change", { id: "tier-lens", name: "Tier lens", tier: t }); applyLens(); openLab(); }
  function applyLens() { document.documentElement.setAttribute("data-alpha-lens", state.lens); document.documentElement.setAttribute("data-alpha-progressive", state.progressive ? "on" : "off"); var b = document.getElementById("alphaLensButton"); if (b) { b.textContent = state.lens === "standard" ? "STD" : state.lens.toUpperCase(); b.setAttribute("aria-label", "Alpha feature lens: " + TIER_LABEL[state.lens]); } markFeatures(); try { window.dispatchEvent(new CustomEvent("bunnyalpha:lenschange", { detail: { lens: state.lens } })); } catch (e) {} }
  var marking = false;
  function markFeatures() { if (marking) return; marking = true; var root = document.getElementById("main"); if (root) { var els = root.querySelectorAll("a,button,summary"); for (var i = 0; i < els.length; i++) { var el = els[i]; if (el.closest && el.closest("#alphaLab")) continue; var f = featureFor(el.textContent, el.getAttribute("href") || el.getAttribute("data-href") || ""); el.setAttribute("data-alpha-tier", f.tier); if (APP === "gear") { el.removeAttribute("data-alpha-tier-label"); el.classList.remove("alpha-future"); } else { if (f.tier !== "standard") el.setAttribute("data-alpha-tier-label", TIER_LABEL[f.tier]); else el.removeAttribute("data-alpha-tier-label"); el.classList.toggle("alpha-future", state.progressive && TIER_N[f.tier] > TIER_N[state.lens]); } } } marking = false; }
  function addButton() { if (APP === "gear" || document.getElementById("alphaLensButton")) return; var h = document.querySelector("header"); if (!h) return; var b = document.createElement("button"); b.id = "alphaLensButton"; b.className = "alpha-lens-button"; b.type = "button"; b.addEventListener("click", openLab); h.insertBefore(b, h.querySelector(".fbbtn") || h.lastChild); }
  function onModal(e) { var t = e.target; if (!t || !t.closest) return; var x = t.closest("[data-alpha-close],[data-alpha-lens],[data-alpha-export],[data-alpha-reset],[data-alpha-open]"); if (x) { if (x.hasAttribute("data-alpha-close")) closeLab(); else if (x.hasAttribute("data-alpha-lens")) setLens(x.getAttribute("data-alpha-lens")); else if (x.hasAttribute("data-alpha-export")) x.getAttribute("data-alpha-export") === "csv" ? exportCsv() : exportJson(); else if (x.hasAttribute("data-alpha-reset")) { if (confirm("Clear the local alpha usage history for this app?")) { state.events = []; save(); openLab(); } } else if (x.hasAttribute("data-alpha-open")) { var f = features.filter(function (z) { return z.id === x.getAttribute("data-alpha-open"); })[0]; record("feature.open", f, "Alpha feature map"); closeLab(); } return; }
    if (t.hasAttribute("data-alpha-progressive")) { state.progressive = !!t.checked; save(); applyLens(); }
    if (t.hasAttribute("data-alpha-ready")) { state.ready[t.getAttribute("data-alpha-ready")] = !!t.checked; save(); record("readiness.change", { id: "readiness", name: "Cross-app readiness board", tier: "pro" }, t.getAttribute("data-alpha-ready") + "=" + (!!t.checked)); openLab(); }
  }
  function observeClick(e) { var el = e.target && e.target.closest ? e.target.closest("a,button,[role=button]") : null; if (!el || el.closest("#alphaLab") || el.id === "alphaLensButton") return; var f = featureFor(el.textContent, el.getAttribute("href") || el.getAttribute("data-href") || ""); record("feature.open", f); }
  function screenView() { var f = featureFor("", route()); record("screen.view", f); setTimeout(markFeatures, 30); }
  function init() { addButton(); applyLens(); document.addEventListener("click", observeClick, true); document.addEventListener("change", function (e) { if (e.target && e.target.closest && e.target.closest("#alphaLab")) onModal(e); }); document.addEventListener("click", function (e) { if (e.target && e.target.closest && e.target.closest("#alphaLab")) onModal(e); }); window.addEventListener("hashchange", screenView); document.addEventListener("keydown", function (e) { if (e.key === "Escape" && modal && !modal.hidden) closeLab(); }); var main = document.getElementById("main"); if (main && window.MutationObserver) new MutationObserver(function () { setTimeout(markFeatures, 0); }).observe(main, { childList: true, subtree: true }); screenView(); }
  window.BunnyAlpha = { features: features, summary: summary, classify: featureFor, state: function () { return state; }, open: openLab, setLens: setLens, clear: function () { state = fresh(); save(); applyLens(); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
