/* Gear Bunny · optional local app lock */
"use strict";
(function (global) {
  var KEY = "gearbunny_app_lock_v1";
  var PIN_ITERATIONS = 310000;
  var DEFAULT_TIMEOUT = 5;
  var config = readConfig();
  var locked = false;
  var backgroundAt = null;
  var backgroundTimer = null;
  var started = false;
  var platformAvailability = false;

  function defaultConfig() { return { version: 1, mode: "off", timeoutMinutes: DEFAULT_TIMEOUT, pin: null, credentialId: "" }; }
  function readConfig() {
    try {
      var c = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!c || c.version !== 1 || ["off", "pin", "platform"].indexOf(c.mode) < 0) return defaultConfig();
      return {
        version: 1,
        mode: c.mode,
        timeoutMinutes: [1, 5, 10, 15].indexOf(Number(c.timeoutMinutes)) >= 0 ? Number(c.timeoutMinutes) : DEFAULT_TIMEOUT,
        pin: c.pin && /^[0-9a-f]{32}$/i.test(c.pin.salt || "") && /^[0-9a-f]{64}$/i.test(c.pin.hash || "") ? { salt: c.pin.salt.toLowerCase(), hash: c.pin.hash.toLowerCase() } : null,
        credentialId: typeof c.credentialId === "string" && /^[0-9a-f]+$/i.test(c.credentialId) ? c.credentialId.toLowerCase() : ""
      };
    } catch (e) { return defaultConfig(); }
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(config)); return true; } catch (e) { return false; }
  }
  function cryptoApi() { return global.crypto && global.crypto.subtle && global.crypto.getRandomValues ? global.crypto : null; }
  function randomBytes(length) {
    var c = cryptoApi();
    if (!c) throw new Error("Secure device storage is unavailable in this browser.");
    var b = new Uint8Array(length);
    c.getRandomValues(b);
    return b;
  }
  function hex(bytes) { return Array.prototype.map.call(bytes, function (x) { return x.toString(16).padStart(2, "0"); }).join(""); }
  function unhex(s) { var b = new Uint8Array(s.length / 2); for (var i = 0; i < b.length; i++) b[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16); return b; }
  function validPin(pin) { return /^[0-9]{4,6}$/.test(String(pin || "")); }
  function derivePin(pin, salt) {
    var c = cryptoApi();
    if (!c || !global.TextEncoder) return Promise.reject(new Error("PIN locking needs WebCrypto on a secure connection."));
    return c.subtle.importKey("raw", new TextEncoder().encode(String(pin)), "PBKDF2", false, ["deriveBits"])
      .then(function (key) { return c.subtle.deriveBits({ name: "PBKDF2", salt: salt, iterations: PIN_ITERATIONS, hash: "SHA-256" }, key, 256); })
      .then(function (bits) { return hex(new Uint8Array(bits)); });
  }
  function savePin(pin) {
    if (!validPin(pin)) return Promise.reject(new Error("Choose a PIN with 4–6 digits."));
    var salt = randomBytes(16);
    return derivePin(pin, salt).then(function (hash) {
      config.pin = { salt: hex(salt), hash: hash };
    });
  }
  function secureOrigin() {
    if (global.isSecureContext === false) return false;
    var host = global.location && global.location.hostname;
    return global.isSecureContext === true || host === "localhost" || host === "127.0.0.1" || host === "::1";
  }
  function platformApiPresent() {
    var n = global.navigator || {};
    return secureOrigin() && !!global.PublicKeyCredential && !!n.credentials &&
      typeof n.credentials.create === "function" && typeof n.credentials.get === "function";
  }
  function refreshPlatformAvailability() {
    if (!platformApiPresent() || typeof global.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== "function") {
      platformAvailability = false;
      return Promise.resolve(false);
    }
    return Promise.resolve().then(function () {
      return global.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable.call(global.PublicKeyCredential);
    }).then(function (available) {
      platformAvailability = available === true;
      return platformAvailability;
    }, function () {
      platformAvailability = false;
      return false;
    }).then(function (available) {
      if (global.document && global.S && global.S.setupDone) {
        if (locked) renderLocked();
        else if (/^#\/(app-lock|settings)(?:\/|$)/.test(global.location.hash || "")) global.rerender && global.rerender();
      }
      return available;
    });
  }
  function platformSupported() { return platformAvailability && platformApiPresent(); }
  function toBytes(id) {
    var b = new Uint8Array(id.length / 2);
    for (var i = 0; i < b.length; i++) b[i] = parseInt(id.slice(i * 2, i * 2 + 2), 16);
    return b;
  }
  function registerPlatform() {
    return refreshPlatformAvailability().then(function (available) {
      if (!available) throw new Error("Face ID or fingerprint isn't supported in this browser.");
      var n = global.navigator;
      var host = global.location.hostname;
      var userId = randomBytes(16);
      return n.credentials.create({ publicKey: {
        challenge: randomBytes(32),
        rp: { id: host, name: "Gear Bunny" },
        user: { id: userId, name: "local-user", displayName: "Gear Bunny" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        timeout: 60000,
        authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "preferred", userVerification: "required" },
        attestation: "none"
      } }).then(function (credential) {
        if (!credential || !credential.rawId || !credential.rawId.byteLength) throw new Error("The platform passkey wasn't created.");
        config.credentialId = hex(new Uint8Array(credential.rawId));
      });
    });
  }
  function authenticatePlatform() {
    return refreshPlatformAvailability().then(function (available) {
      if (!available || !config.credentialId) throw new Error("Set up Face ID or fingerprint first.");
      return global.navigator.credentials.get({ publicKey: {
        challenge: randomBytes(32),
        allowCredentials: [{ type: "public-key", id: toBytes(config.credentialId) }],
        timeout: 60000,
        userVerification: "required"
      } }).then(function (credential) {
        if (!credential || !credential.rawId || hex(new Uint8Array(credential.rawId)) !== config.credentialId) throw new Error("That device passkey didn't match.");
        unlock();
        return true;
      });
    });
  }
  function configView() {
    return {
      mode: config.mode,
      timeoutMinutes: config.timeoutMinutes,
      hasPin: !!config.pin,
      hasPlatform: !!config.credentialId,
      locked: locked
    };
  }
  function settingHtml() {
    var modes = '<label><input type="radio" name="mode" value="off"' + (config.mode === "off" ? " checked" : "") + '> Off (default)</label>' +
      '<label><input type="radio" name="mode" value="pin"' + (config.mode === "pin" ? " checked" : "") + '> PIN (4–6 digits)</label>';
    if (platformSupported()) modes += '<label><input type="radio" name="mode" value="platform"' + (config.mode === "platform" ? " checked" : "") + '> Face ID or fingerprint</label>';
    var times = [1, 5, 10, 15].map(function (m) { return '<option value="' + m + '"' + (config.timeoutMinutes === m ? " selected" : "") + '>' + m + (m === 1 ? " minute" : " minutes") + "</option>"; }).join("");
    var platformFallback = platformSupported() ? '<label class="app-lock-fallback"><input type="checkbox" name="platformFallback" value="1"' +
      ' checked> Also enroll Face ID or fingerprint as a fallback when PIN is selected</label>' : "";
    return '<section class="app-lock-settings"><h3>App lock</h3><div class="card"><p class="s">A convenience lock for Gear Bunny. It is separate from the encrypted Race Wallet and does not change wallet security.</p>' +
      '<form data-form="app-lock-settings"><fieldset><legend>Unlock method</legend><div class="app-lock-options">' + modes + "</div></fieldset>" +
      '<div class="grid2"><label class="field"><span>New PIN (optional if one is already set)</span><input name="pin" type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{4,6}" maxlength="6"></label>' +
      '<label class="field"><span>Confirm PIN</span><input name="pinConfirm" type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{4,6}" maxlength="6"></label></div>' +
      platformFallback + '<p class="xs">A PIN is stored on this device only as a salted PBKDF2 hash. Face ID or fingerprint uses a platform passkey; Gear Bunny stores only its credential ID locally, while the platform or password manager controls the passkey and may sync it. A PIN remains available as fallback. If you forget your PIN, it cannot be recovered; export a backup before enabling the lock.</p>' +
      '<label class="field"><span>Lock after the app is in the background</span><select name="timeoutMinutes">' + times + "</select></label>" +
      '<button class="btn wide">Save app lock</button></form><p class="xs">Before enabling a lock, download a backup from Settings → Backup and restore. If forgotten, a locked app cannot export one: reset the app and restore a backup you already saved.</p></div></section>';
  }
  function showError(text) {
    var node = document.getElementById("app-lock-error");
    if (node) node.textContent = text;
  }
  function lockedHtml() {
    var bio = platformSupported() && config.credentialId ?
      '<button type="button" class="btn wide" data-act="app-lock-biometric">' + (config.mode === "platform" ? "Unlock with Face ID or fingerprint" : "Use Face ID or fingerprint instead") + "</button>" : "";
    var pinForm = config.pin ? '<form data-form="app-lock-unlock"><label class="field"><span>PIN</span><input name="pin" type="password" inputmode="numeric" autocomplete="current-password" pattern="[0-9]{4,6}" maxlength="6" required></label><button class="btn wide">' + (config.mode === "platform" ? "Use PIN instead" : "Unlock with PIN") + "</button></form>" : "";
    return '<section class="app-lock-view" aria-labelledby="app-lock-title"><div class="app-lock-mark" aria-hidden="true">GB</div><p class="kicker">Gear Bunny</p><h1 id="app-lock-title">Your app is locked</h1><p class="s">Unlock to continue. This convenience lock is separate from the encrypted Race Wallet.</p>' +
      bio + pinForm + '<p class="app-lock-error" id="app-lock-error" role="alert" aria-live="polite"></p><details><summary>Forgot your PIN?</summary><p class="s">A PIN cannot be recovered, and a locked app cannot export a backup. Before enabling App lock, export your records in Settings → Backup and restore. If you already have a saved backup, reset the app, then restore that backup.</p><button type="button" class="btn danger wide" data-act="app-lock-reset">Reset app</button></details></section>';
  }
  function renderLocked() {
    if (!global.document || !document.getElementById("main")) return;
    document.body.classList.add("app-locked");
    document.getElementById("main").innerHTML = lockedHtml();
    var title = document.getElementById("title");
    if (title) title.textContent = "Locked";
  }
  function lock() {
    if (config.mode === "off") return false;
    locked = true;
    renderLocked();
    return true;
  }
  function unlock() {
    locked = false;
    backgroundAt = null;
    if (backgroundTimer !== null) global.clearTimeout(backgroundTimer);
    backgroundTimer = null;
    if (global.document && document.body) document.body.classList.remove("app-locked");
    if (typeof global.__APP_LOCK_AFTER_UNLOCK === "function") global.__APP_LOCK_AFTER_UNLOCK();
    else if (typeof global.route === "function") global.route();
  }
  function handleVisibility(visible, now) {
    now = Number(now === undefined ? Date.now() : now);
    if (!visible) {
      if (backgroundAt === null) backgroundAt = now;
      if (backgroundTimer !== null) global.clearTimeout(backgroundTimer);
      var delay = Math.max(0, config.timeoutMinutes * 60000 - (now - backgroundAt));
      backgroundTimer = global.setTimeout(function () {
        if (document.visibilityState === "hidden" && config.mode !== "off") lock();
      }, delay);
      return false;
    }
    if (backgroundTimer !== null) global.clearTimeout(backgroundTimer);
    backgroundTimer = null;
    var shouldLock = backgroundAt !== null && now - backgroundAt >= config.timeoutMinutes * 60000;
    backgroundAt = null;
    if (shouldLock) return lock();
    return locked;
  }
  function start() {
    config = readConfig();
    if (!started && global.document) {
      started = true;
      document.addEventListener("visibilitychange", function () { handleVisibility(document.visibilityState === "visible"); });
    }
    if (config.mode !== "off") { lock(); return true; }
    return false;
  }
  function settingsSubmit(data) {
    var mode = data.mode || "off";
    if (mode === "off") {
      global.localStorage.removeItem(KEY);
      config = defaultConfig();
      locked = false;
      if (global.rerender) global.rerender();
      return;
    }
    if (["pin", "platform"].indexOf(mode) < 0) throw new Error("Choose an app lock method.");
    var methodCheck = mode === "platform" ? refreshPlatformAvailability().then(function (available) {
      if (!available) throw new Error("Face ID or fingerprint isn't supported in this browser.");
    }) : Promise.resolve();
    return methodCheck.then(function () {
      var pin = String(data.pin || ""), confirmPin = String(data.pinConfirm || "");
      if (pin || confirmPin) {
        if (pin !== confirmPin) throw new Error("The PINs don't match.");
        return savePin(pin).then(function () { return finishSettings(mode, data); });
      }
      if (!config.pin) throw new Error("Set a 4–6 digit PIN for the other unlock method.");
      return finishSettings(mode, data);
    });
  }
  function finishSettings(mode, data) {
    var enrollPlatform = mode === "platform" || (mode === "pin" && !!data.platformFallback);
    if (enrollPlatform && !config.credentialId) {
      return registerPlatform().then(function () { finishConfig(mode, data); });
    }
    finishConfig(mode, data);
  }
  function finishConfig(mode, data) {
    config.mode = mode;
    var timeout = Number(data.timeoutMinutes);
    config.timeoutMinutes = [1, 5, 10, 15].indexOf(timeout) >= 0 ? timeout : DEFAULT_TIMEOUT;
    if (!persist()) throw new Error("Couldn't save the app lock on this device.");
    if (global.toast) global.toast("App lock saved");
    if (global.rerender) global.rerender();
  }
  function clear() {
    try { global.localStorage.removeItem(KEY); } catch (e) {}
    config = defaultConfig();
    locked = false;
    backgroundAt = null;
    if (global.document && document.body) document.body.classList.remove("app-locked");
  }
  function registerSettings() {
    if (global.SCREENS && typeof global.SCREENS.settings === "function") {
      var old = global.SCREENS.settings;
      global.SCREENS.settings = function () {
        var result = old.apply(this, arguments);
        result.body = (result.body || "") + '<h3>Privacy</h3><a class="row" href="#/app-lock"><div class="grow"><div class="t">App lock</div><div class="s">' +
          (config.mode === "off" ? "Off" : config.mode === "pin" ? "PIN" : "Face ID or fingerprint") + " · optional</div></div><span class=\"chev\">›</span></a>";
        return result;
      };
    }
    if (global.SCREENS) global.SCREENS["app-lock"] = function () { return { title: "App lock", back: "#/settings", body: settingHtml() }; };
    global.FORMS = global.FORMS || {};
    global.FORMS["app-lock-settings"] = function (data) {
      try {
        var result = settingsSubmit(data);
        if (result && typeof result.catch === "function") result.catch(function (e) { if (global.toast) global.toast(e.message); });
      } catch (e) { if (global.toast) global.toast(e.message); }
      return result;
    };
    global.FORMS["app-lock-unlock"] = function (data) {
      return verifyPin(data.pin).then(function (ok) { if (!ok) showError("That PIN didn’t match. Try again or use the other method."); });
    };
    global.ACTS = global.ACTS || {};
    global.ACTS["app-lock-biometric"] = function () {
      authenticatePlatform().catch(function () { showError("Face ID or fingerprint didn’t unlock Gear Bunny. Try the other method."); });
    };
    global.ACTS["app-lock-reset"] = function () {
      if (global.ACTS.erase) global.ACTS.erase();
    };
  }
  function verifyPin(pin) {
    if (!config.pin || !validPin(pin)) return Promise.resolve(false);
    return derivePin(pin, unhex(config.pin.salt)).then(function (hash) {
      var mismatch = 0;
      for (var i = 0; i < hash.length; i++) mismatch |= hash.charCodeAt(i) ^ config.pin.hash.charCodeAt(i);
      if (mismatch !== 0) return false;
      unlock();
      return true;
    }).catch(function () { return false; });
  }
  function setPin(pin) {
    return savePin(pin).then(function () {
      config.mode = "pin";
      if (!persist()) throw new Error("Couldn't save the app lock on this device.");
      return configView();
    });
  }

  var previousRoute = global.route;
  if (typeof previousRoute === "function") {
    global.route = function () {
      if (locked) { renderLocked(); return; }
      return previousRoute.apply(this, arguments);
    };
  }
  registerSettings();
  global.APP_LOCK = {
    key: KEY,
    initialize: start,
    lock: lock,
    unlock: unlock,
    verifyPin: verifyPin,
    setPin: setPin,
    registerPlatform: registerPlatform,
    authenticatePlatform: authenticatePlatform,
    platformSupported: platformSupported,
    refreshPlatformAvailability: refreshPlatformAvailability,
    handleVisibility: handleVisibility,
    settingsHtml: settingHtml,
    config: configView,
    clear: clear
  };
  refreshPlatformAvailability();
})(typeof window !== "undefined" ? window : globalThis);
