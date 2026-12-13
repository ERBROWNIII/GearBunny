/* Gear Bunny 2026-12-12e · activity hub, launch links and opt-in arrival sharing */
(function () {
  "use strict";
  if (typeof SCREENS === "undefined" || typeof ACTS === "undefined" || typeof FORMS === "undefined") return;
  var BUILD = "2026-12-12e";
  var LINKS = [
    { id: "strava", group: "Activity and training", name: "Strava", detail: "Track, review and share activities", url: "https://links.strava.com/" },
    { id: "wahoo", group: "Activity and training", name: "Wahoo", detail: "Ride, run and training tools", url: "https://www.wahoofitness.com/fitness-apps" },
    { id: "garmin", group: "Activity and training", name: "Garmin Connect", detail: "Activities, devices and training history", url: "https://connect.garmin.com/modern/" },
    { id: "music", group: "Activity and training", name: "Music", detail: "Open your preferred music service", url: "https://open.spotify.com/" },
    { id: "mycampy", group: "Bike setup and devices", name: "MyCampy", detail: "Campagnolo setup, components and charge status", url: "https://www.campagnolo.com/gb-en/livestory-pages/app-mycampy-3.0/faq.html" },
    { id: "silca", group: "Bike setup and devices", name: "SILCA pressure calculator", detail: "Calculate, return, then save front and rear pressure", url: "https://silca.cc/pages/pro-tire-pressure-calculator" },
    { id: "weather", group: "Conditions near Seattle", name: "NWS Seattle weather", detail: "Forecasts and watches", url: "https://www.weather.gov/sew/" },
    { id: "tides", group: "Conditions near Seattle", name: "NOAA Seattle tides", detail: "Official tide predictions · station 9447130", url: "https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=9447130" },
    { id: "marine", group: "Conditions near Seattle", name: "NWS Seattle coastal waters", detail: "Wind, waves and Washington coastal conditions", url: "https://forecast.weather.gov/product.php?site=SEW&product=CWF&issuedby=SEW" },
    { id: "surfline", group: "Conditions near Seattle", name: "Surfline surf reports", detail: "Surf spots, swell forecasts and cameras", url: "https://www.surfline.com/" },
    { id: "cso", group: "Conditions near Seattle", name: "King County CSO status", detail: "Check sewage-overflow status before entering the water", url: "https://kingcounty.gov/so-so/dept/dnrp/waste-services/wastewater-treatment/sewer-system-services/cso-status/" },
    { id: "beaches", group: "Conditions near Seattle", name: "Marine beach water quality", detail: "King County monitoring and advisories", url: "https://kingcounty.gov/en/dept/dnrp/nature-recreation/environment-ecology-conservation/science-services/puget-sound-marine-monitoring/water-topic-page/beach-water-quality" },
    { id: "equilab", group: "Equestrian", name: "Equilab", detail: "Optional riding activity and horse training companion", url: "https://www.equilab.horse/" },
    { id: "garage", group: "Go Bunnies", name: "Garage Bunny", detail: "Confirm that the vehicle carrying you and the gear is ready", url: "https://gobunnyapp.netlify.app/" }
  ];
  function hub() {
    S.activityHub = S.activityHub || { version: 1, build: BUILD, activeDashboard: true, arrivalSharing: false, vehicleStatus: "check", links: {}, updated: "" };
    S.activityHub.links = S.activityHub.links || {};
    if (!S.activityHub.vehicleStatus) S.activityHub.vehicleStatus = "check";
    return S.activityHub;
  }
  function cleanUrl(v) { if (typeof safeExternalUrl === "function") return safeExternalUrl(v); v = String(v || "").trim(); if (!v || /^(?:javascript|vbscript|data|file|blob|filesystem|about):/i.test(v)) return ""; return /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : ""; }
  function urlFor(x) { return cleanUrl(hub().links[x.id]) || x.url; }
  function launchCard(x) {
    return '<a class="hub-launch" href="' + esc(urlFor(x)) + '" target="_blank" rel="noopener noreferrer" aria-label="Open ' + esc(x.name) + ' (opens another app or website)"><span class="hub-launch-mark" aria-hidden="true">↗</span><span><b>' + esc(x.name) + '</b><small>' + esc(x.detail) + '</small></span></a>';
  }
  function groups() {
    var names = [], out = "";
    LINKS.forEach(function (x) { if (names.indexOf(x.group) < 0) names.push(x.group); });
    names.forEach(function (name) { out += '<section class="hub-group"><h3>' + esc(name) + '</h3><div class="hub-launch-grid">' + LINKS.filter(function (x) { return x.group === name; }).map(launchCard).join("") + '</div></section>'; });
    return out;
  }
  function counts() {
    var next = [], care = 0, charge = 0;
    try { next = upcoming(NOW(), 7); } catch (e) {}
    try { S.gear.forEach(function (g) { (g.care || []).forEach(function (c) { if (careInfo(g, c).state !== "ok") care++; }); }); } catch (e2) {}
    try { charge = chargeNudges(NOW()).length; } catch (e3) {}
    return { next: next.length, care: care, charge: charge };
  }
  function nextOccurrence() { try { return upcoming(NOW(), 7)[0] || null; } catch (e) { return null; } }
  function recommendations(o) {
    var lid = o && o.a ? o.a.locker : "", ids;
    if (lid === "ride") ids = ["weather", "strava", "wahoo", "silca"];
    else if (lid === "run") ids = ["weather", "strava", "garmin", "music"];
    else if (lid === "swim" || lid === "waves") ids = ["weather", "tides", "marine", "cso", "beaches"];
    else if (lid === "snow" || lid === "mountain") ids = ["weather", "garmin", "music"];
    else if (lid === "equestrian") ids = ["weather", "equilab", "garmin"];
    else ids = ["weather", "music", "garmin"];
    return ids.map(function (id) { return LINKS.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean);
  }
  function glance() {
    var c = counts(), on = hub().activeDashboard;
    return '<section class="hub-glance" aria-label="Activity hub glance"><div><div class="hub-eyebrow">GEAR BUNNY HUB</div><b>' + (on ? 'Everything for the next activity' : 'Your activity links') + '</b><span>' + c.next + ' plans · ' + c.care + ' care items · ' + c.charge + ' charge reminders</span></div><a class="btn ghost" href="#/hub">Open hub</a></section>';
  }
  function dashboard() {
    var c = counts(), o = nextOccurrence(), rec = recommendations(o);
    if (!hub().activeDashboard) return '<div class="hub-dashboard-off"><b>Active dashboard is optional</b><p class="s">Turn it on below if you want a live launch surface. Gear Bunny still keeps every link and readiness tool available.</p></div>';
    return '<section class="hub-dashboard" aria-label="Optional active dashboard"><div class="hub-eyebrow">ACTIVE DASHBOARD · OPT IN</div><div class="hub-stats"><div><b>' + c.next + '</b><span>plans in 7 days</span></div><div><b>' + c.care + '</b><span>care soon / due</span></div><div><b>' + c.charge + '</b><span>charge reminders</span></div></div><div class="hub-recommended"><b>' + (o && o.a ? esc(o.a.title) + ' · useful now' : 'Useful now') + '</b><div class="hub-recommended-links">' + rec.map(launchCard).join('') + '</div></div><div class="hub-quick"><a class="btn" href="#/plan">Night-before prep</a><button class="btn ghost" data-act="cap">Capture a photo</button><a class="btn ghost" href="#/crew">Crew and rally</a></div></section>';
  }
  function settingsForm() {
    return '<details class="hub-settings"><summary>Choose launch links</summary><p class="s">The defaults open official services. Add a preferred app or website link where you use something else. Gear Bunny does not claim embedded data unless a provider supports it.</p><form data-form="activity-hub">' + LINKS.map(function (x) { return '<label>' + esc(x.name) + '<input name="url_' + x.id + '" type="url" value="' + esc(hub().links[x.id] || "") + '" placeholder="' + esc(x.url) + '"></label>'; }).join("") + '<button class="btn wide" type="submit">Save launch links</button><button class="btn wide ghost" type="button" data-act="hub-reset">Use official defaults</button></form></details>';
  }
  function vehicleHandshake() {
    var h = hub(), link = LINKS.filter(function (x) { return x.id === "garage"; })[0], labels = { check: "Check before the activity", ready: "Vehicle ready", none: "No vehicle needed" };
    return '<section class="hub-vehicle"><div><div class="hub-eyebrow">GARAGE ↔ GEAR</div><h3>Vehicle-to-activity handshake</h3><p class="s">Keep this honest and simple: Gear Bunny stores only your local status. It opens Garage Bunny for the full machine check; it does not claim live cross-app sync.</p></div><label>Today’s vehicle status<select data-hub-vehicle><option value="check"' + (h.vehicleStatus === "check" ? " selected" : "") + '>Check before the activity</option><option value="ready"' + (h.vehicleStatus === "ready" ? " selected" : "") + '>Vehicle ready</option><option value="none"' + (h.vehicleStatus === "none" ? " selected" : "") + '>No vehicle needed</option></select></label><div class="hub-vehicle-action"><span class="chip">' + esc(labels[h.vehicleStatus] || labels.check) + '</span><a class="btn ghost" href="' + esc(urlFor(link)) + '" target="_blank" rel="noopener noreferrer" aria-label="Open Garage Bunny (opens another app or website)">Open Garage Bunny ↗</a></div></section>';
  }
  SCREENS.hub = function () {
    var h = hub();
    return { title: "Activity hub", back: "#/today", body:
      '<section class="hub-hero"><div class="hub-eyebrow">READY WHEN YOU ARE</div><h2>One calm place for the activity</h2><p>Prepare the gear, check conditions, launch the services you trust, meet the crew, capture the moment and share afterward. External cards open apps or websites; they are not presented as live embedded data.</p></section>' +
      dashboard() + vehicleHandshake() + groups() +
      '<section class="hub-flow"><h3>Meet, move and reset</h3><div class="hub-flow-grid"><div><b>Crew arrival</b><p class="s">Location is requested only when you tap Share my arrival. There is no background sharing.</p><label class="hub-toggle"><input type="checkbox" data-hub-arrival' + (h.arrivalSharing ? ' checked' : '') + '> Enable arrival sharing controls</label>' + (h.arrivalSharing ? '<div class="btns"><button class="btn" data-act="hub-arrival">Share my arrival</button><a class="btn ghost" href="#/crew">Open crew</a></div>' : '') + '</div><div><b>After the activity</b><p class="s">Capture the moment, share a recap, then use the existing after-ritual engine to prepare the gear for next time.</p><div class="btns"><button class="btn ghost" data-act="cap">Capture photo</button><button class="btn" data-act="hub-share">Share recap</button><a class="btn ghost" href="#/rituals">After rituals</a></div></div></div></section>' +
      '<section class="hub-options"><h3>Hub options</h3><label class="hub-toggle"><input type="checkbox" data-hub-dashboard' + (h.activeDashboard ? ' checked' : '') + '> Show the optional active dashboard</label></section>' + settingsForm() };
  };
  var oldToday = SCREENS.today;
  SCREENS.today = function () { var r = oldToday.apply(this, arguments); r.body = glance() + r.body; return r; };
  var oldMore = SCREENS.more;
  if (oldMore) SCREENS.more = function () { var r = oldMore.apply(this, arguments); r.body = '<a class="row hub-more-row" href="#/hub"><div class="ph">↗</div><div class="grow"><div class="t">Activity hub</div><div class="s">Apps, conditions, setup, crew, photos and sharing</div></div><span class="chev">›</span></a>' + r.body; return r; };
  FORMS['activity-hub'] = function (d) {
    var h = hub(); LINKS.forEach(function (x) { var v = cleanUrl(d['url_' + x.id]); if (v) h.links[x.id] = v; else delete h.links[x.id]; });
    h.updated = new Date().toISOString(); done('Hub links saved', '#/hub');
  };
  ACTS['hub-reset'] = function () { if (confirm('Use the official default links?')) { hub().links = {}; done('Official links restored', '#/hub'); } };
  function shareText(title, text) { if (navigator.share) navigator.share({ title: title, text: text }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Copied to clipboard'); }); else prompt('Copy this message:', text); }
  ACTS['hub-arrival'] = function () {
    if (!hub().arrivalSharing) return;
    toast('Getting your location…');
    here().then(function (loc) {
      if (!loc) { toast('Location was not shared'); return; }
      var text = 'I’m here · ' + locLink(loc.lat, loc.lon) + ' · Gear Bunny', c = (S.crews || [])[0];
      if (typeof openSend === 'function') openSend({ title: 'I’m here', text: text, to: c ? 'crew:' + c.id : '' });
      else shareText('Gear Bunny arrival', text);
    }, function () { toast('Location was not shared'); });
  };
  ACTS['hub-share'] = function () {
    var a = null; try { a = liveAct() || upcoming(NOW(), 2)[0]; } catch (e) {}
    shareText('Gear Bunny activity', (a ? a.title + ' · ' : '') + 'Gear ready, activity complete. Shared from Gear Bunny.');
  };
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t) return;
    if (t.hasAttribute('data-hub-dashboard')) { hub().activeDashboard = !!t.checked; hub().updated = new Date().toISOString(); save(); route(); }
    if (t.hasAttribute('data-hub-arrival')) { hub().arrivalSharing = !!t.checked; hub().updated = new Date().toISOString(); save(); route(); }
    if (t.hasAttribute('data-hub-vehicle')) { hub().vehicleStatus = t.value; hub().updated = new Date().toISOString(); save(); route(); }
  });
})();
