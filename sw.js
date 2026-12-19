/* Gear Bunny offline support, share target and notification taps · build 2026-12-12e */
var CACHE = "gearbunny-2026-12-12e";
var V = "?v=2026-12-12e";
var SHELL = ["/", "/index.html", "/app.css" + V, "/app-lock.css" + V, "/manifest.webmanifest", "/favicon.ico", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-192.png", "/icons/maskable-512.png", "/icons/apple-touch-icon.png", "/icons/favicon-48.png", "/icons/monochrome-96.png", "/alpha-lab.css" + V, "/alpha-lab.js" + V, "/gear-refine.css" + V, "/gear-refine.js" + V, "/activity-hub.css" + V, "/activity-hub.js" + V, "/gb-consolidated.css" + V, "/gb-consolidated-core.js" + V, "/gb-consolidated.js" + V]
  .concat(["icons", "core", "comms", "coldwater", "road", "lights", "charge", "routes", "sample", "ui", "screens", "screens2", "app-lock", "actions"].map(function (n) { return "/js/" + n + ".js" + V; }));
self.addEventListener("install", function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("gearbunny-") === 0 && k !== CACHE; }).map(function (k) {
      // A shared prefix alone does not make a cache an application shell.
      return caches.open(k).then(function (c) {
        return Promise.all([c.match("/index.html"), c.match("/js/core.js", { ignoreSearch: true })]);
      }).then(function (shell) { if (shell[0] && shell[1]) return caches.delete(k); });
    }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method === "POST" && u.pathname === "/share-target") { e.respondWith(shareIn(r)); return; }
  if (r.method !== "GET" || u.origin !== self.location.origin) return;            // weather, maps and the rest go straight to the network
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(function (res) {
      if (res.ok && /text\/html/i.test(res.headers.get("content-type") || "") && (u.pathname === "/" || u.pathname === "/index.html")) {
        var cp = res.clone();
        // A newer deploy may be online before its worker installs. Keep this shell consistent.
        e.waitUntil(res.clone().text().then(function (html) {
          if (html.indexOf(V) < 0) return;
          return caches.open(CACHE).then(function (c) { return c.put("/index.html", cp); });
        }));
      }
      return res;
    }).catch(function () { return caches.open(CACHE).then(function (c) { return c.match("/index.html"); }); }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(r).then(function (hit) {
      return hit || fetch(r).then(function (res) {
        if (res.ok && /\/(js|icons)\//.test(u.pathname)) {
          var cp = res.clone();
          e.waitUntil(c.put(r, cp));
        }
        return res;
      });
    });
  }));
});
function shareIn(req) { // GPX files and links shared from other apps land here, then the app picks them up
  return req.formData().then(function (fd) {
    var text = [fd.get("title"), fd.get("text"), fd.get("url")].filter(Boolean).join(" "), f = fd.get("route"), files = [];
    var p = f && f.text ? f.text().then(function (t) { files.push({ name: f.name, text: t }); }) : Promise.resolve();
    return p.then(function () { return caches.open("gb-share"); }).then(function (c) { return c.put("/gb-share/last.json", new Response(JSON.stringify({ text: text, files: files }), { headers: { "Content-Type": "application/json" } })); });
  }).then(function () { return Response.redirect("/?shared=1", 303); }, function () { return Response.redirect("/#/today", 303); });
}
self.addEventListener("notificationclick", function (e) {
  e.notification.close(); var url = (e.notification.data && e.notification.data.url) || "#/today";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ("focus" in cs[i]) { cs[i].postMessage({ go: url }); return cs[i].focus(); } }
    return self.clients.openWindow("/" + url);
  }));
});
