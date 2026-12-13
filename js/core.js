/* Gear Bunny · core: state, storage, migrations and all the rules (no screen code here) */
"use strict";
var APP_NAME = "Gear Bunny";            // rename the app here (e.g. "Adventure Bunny", "Active Bunny")
var WARREN_NAME = "The Warren";
var BUILD = "2026-12-12e";
var SCHEMA = 3;                          // schema 3 adds Activity Hub state and separate bicycle front/rear pressures
var STORE_KEY = "gearbunny_v1";
var IDB_NAME = "gear-bunny";
var SIGN_OFF = "Go bunnies!";
var S = null;

/* ---------- small helpers ---------- */
function NOW() { return (typeof window !== "undefined" && window.__NOW) ? new Date(window.__NOW) : new Date(); }
function uid() { return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4); }
function p2(n) { return String(n).padStart(2, "0"); }
function ds(d) { d = d || NOW(); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
function today() { return ds(NOW()); }
function parseD(date, time) { if (!date) return null; var a = String(date).split("-").map(Number), t = String(time || "12:00").split(":").map(Number); return new Date(a[0], a[1] - 1, a[2], t[0] || 0, t[1] || 0, 0, 0); }
function addDays(date, n) { var d = parseD(date); d.setDate(d.getDate() + n); return ds(d); }
function daysBetween(a, b) { return Math.round((parseD(b) - parseD(a)) / 864e5); }
function num(v) { if (v === null || v === undefined || v === "") return null; var n = Number(String(v).replace(/,/g, "")); return isFinite(n) ? n : null; }
function r1(n) { return Math.round(n * 10) / 10; }
function esc(s) { return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function slug(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
var DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmtTime(t) { if (!t) return ""; var a = String(t).split(":").map(Number), h = a[0], m = a[1] || 0; return ((h % 12) || 12) + ":" + p2(m) + (h < 12 ? " AM" : " PM"); }
function fmtTimeD(d) { return fmtTime(d.getHours() + ":" + d.getMinutes()); }
function fmtDate(date, opts) {
  if (!date) return ""; var d = parseD(date), t = today();
  if (!(opts && opts.plain)) { if (date === t) return "Today"; if (date === addDays(t, 1)) return "Tomorrow"; if (date === addDays(t, -1)) return "Yesterday"; }
  return DOW[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()] + (d.getFullYear() !== NOW().getFullYear() ? " " + d.getFullYear() : "");
}
function fmtDateL(date) { var f = fmtDate(date); return /^(Today|Tomorrow|Yesterday)$/.test(f) ? f.toLowerCase() : "on " + f; }
function ago(iso, now) { var m = Math.round(((now || NOW()) - new Date(iso)) / 6e4); if (m < 1) return "just now"; if (m < 60) return m + " min ago"; var h = Math.round(m / 60); if (h < 24) return h + " h ago"; var d = Math.round(h / 24); return d + (d === 1 ? " day ago" : " days ago"); }
function plural(n, w, ws) { return n + " " + (n === 1 ? w : (ws || w + "s")); }
function fmtNum(n) { return Math.round(n).toLocaleString("en-US"); }

/* ---------- reference data ---------- */
var LOCKERS = [
  { id: "ride", name: "Ride", icon: "road_bike", short: "Road, gravel, MTB", hint: "Road, gravel, MTB, rain, race, track", unit: "mi", types: ["Gravel bike", "Road bike", "Rain bike", "Mountain bike", "Track bike", "Helmet", "Cycling shoes", "Lights", "Head unit", "Other"] },
  { id: "run", name: "Run", icon: "running_shoe", short: "Road, trail, track", hint: "Road, trail, track, race shoes", unit: "mi", types: ["Road shoes", "Trail shoes", "Race shoes", "Track spikes", "Watch", "Other"] },
  { id: "swim", name: "Swim", icon: "goggles", short: "Pool, open water", hint: "Pool, open water, wetsuit", unit: "sessions", types: ["Wetsuit", "Goggles", "Swimsuit", "Fins", "Paddles", "Other"] },
  { id: "ice", name: "Ice", icon: "hockey_skate", short: "Hockey, skating", hint: "Hockey, skating, figure, curling", unit: "h", types: ["Hockey skates", "Figure skates", "Helmet", "Stick", "Pads", "Other"] },
  { id: "snow", name: "Snow", icon: "skis", short: "Ski, board, Nordic", hint: "Alpine, board, backcountry, Nordic", unit: "days", types: ["Skis", "Snowboard", "Ski boots", "Nordic skis", "Skins", "Other"] },
  { id: "waves", name: "Waves", icon: "surfboard", short: "Surf, kite, paddle", hint: "Surf, kite, wind, paddle", unit: "sessions", types: ["Surfboard", "Wetsuit", "Kite", "Paddleboard", "Leash", "Other"] },
  { id: "mountain", name: "Mountain", icon: "hiking_boot", short: "Hike, climb, camp", hint: "Hike, climb, snowshoe, camp", unit: "mi", types: ["Hiking boots", "Climbing shoes", "Rope", "Harness", "Tent", "Snowshoes", "Other"] },
  { id: "park", name: "Park", icon: "skateboard", short: "Skate, scooter, BMX", hint: "Skate, roller, inline, scooter, BMX", unit: "h", types: ["Skateboard", "Roller skates", "Inline skates", "Scooter", "BMX", "Other"] },
  { id: "field", name: "Field & court", icon: "soccer_ball", short: "Soccer, rugby, more", hint: "Soccer, rugby, lacrosse, basketball", unit: "games", types: ["Cleats", "Shin guards", "Ball", "Stick", "Gloves", "Other"] },
  { id: "equestrian", name: "Equestrian", icon: "build", short: "Ride, care, compete", hint: "Horse, tack, rider safety, trailer and show kit", unit: "sessions", types: ["Horse profile", "Saddle", "Bridle", "Girth", "Stirrups", "Riding helmet", "Riding boots", "Body protector", "Grooming kit", "Horse trailer", "Show kit", "Other"] },
  { id: "custom", name: "Build your own", icon: "build", short: "Any sport", hint: "Any sport, any gear, any meter", unit: "sessions", types: ["Other"] }
];
function locker(id) { return LOCKERS.filter(function (l) { return l.id === id; })[0] || LOCKERS[LOCKERS.length - 1]; }
var UNITS = { mi: "mi", km: "km", h: "h", sessions: "sessions", days: "days", games: "games/practices" };
function unitLabel(u, n) { if (u === "mi" || u === "km" || u === "h") return u; if (u === "games") return n === 1 ? "game" : "games"; if (u === "days") return n === 1 ? "day" : "days"; return n === 1 ? "session" : "sessions"; }

var MOODS = {
  ready: { label: "Ready", bunny: "Happy Bunny", color: "#5CC98A" },
  out: { label: "Out now", bunny: "Go Bunny", color: "#4FB3E8" },
  care: { label: "Needs care", bunny: "Mechanic Bunny", color: "#F2B33D" },
  rest: { label: "Resting", bunny: "Sleepy Bunny", color: "#978AAE" },
  fix: { label: "Retire/fix", bunny: "Grumpy Bunny", color: "#FF6B5B" }
};

/* Templates: what a new item of a type starts with. Intervals are starting points; edit them. */
function isBikeType(t) { return /bike|bmx/i.test(t || ""); }
function template(type) {
  var t = String(type || "");
  if (/horse profile|saddle|bridle|girth|stirrup|riding helmet|riding boots|body protector|grooming|horse trailer|show kit/i.test(t)) return {
    unit: "sessions",
    parts: /saddle|bridle|girth|stirrup/i.test(t) ? [{ name: "Leather and stitching", lifeDays: 365 }, { name: "Safety hardware", lifeDays: 180 }] : [],
    care: /riding helmet|body protector/i.test(t) ? [{ name: "Inspect after impact", everyUse: 1 }, { name: "Replace for age", everyDays: 1825 }] : /horse trailer/i.test(t) ? [{ name: "Tyres, lights and hitch", everyDays: 90 }, { name: "Floor and brakes", everyDays: 180 }] : [{ name: "Clean and inspect", everyUse: 5 }, { name: "Condition and safety check", everyDays: 30 }],
    setups: [{ name: "Everyday", value: "Clean, fitted and safety checked" }, { name: "Competition", value: "Show kit packed and documents current" }]
  };
  if (isBikeType(t) && !/bmx/i.test(t)) return {
    unit: "mi",
    systems: { frame: "", groupset: "", wheels: "", cockpit: "", contact: "" },
    parts: [{ name: "Chain", life: 2000 }, { name: "Cassette", life: 6000 }, { name: "Tyres", life: 2500 }, { name: "Brake pads", life: 1500 }, { name: "Sealant", lifeDays: 90 }, { name: "Bar tape", lifeDays: 365 }],
    care: [{ name: "Lube chain", everyUse: 150 }, { name: "Tubeless sealant", everyDays: 90 }, { name: "Check brake pads", everyUse: 500 }, { name: "Shop overhaul", everyDays: 365 }],
    setups: [{ name: "Dry gravel", value: "32/34 psi", when: { surface: ["gravel"], wet: false } }, { name: "Mud", value: "28/30 psi", when: { surface: ["gravel", "trail"], wet: true } }]
  };
  if (/shoe|spike/i.test(t) && !/cycling|climb/i.test(t)) return { unit: "mi", life: /race|spike/i.test(t) ? 250 : 450, care: [] , setups: [] };
  if (/skate/i.test(t) && /hockey|figure/i.test(t)) return { unit: "h", parts: [{ name: "Blades", life: 300 }], care: [{ name: "Sharpen skates", everyUse: 10 }, { name: "Dry blades and air the bag", everyDays: 3 }], setups: [{ name: "Hollow", value: '1/2"' }] };
  if (/ski|board/i.test(t) && !/surf|paddle|skate/i.test(t)) return { unit: "days", care: [{ name: "Wax", everyUse: 5 }, { name: "Edge tune", everyUse: 10 }, { name: "Storage wax", everyDays: 365 }],
    setups: [{ name: "Cold snow", value: "Cold (green) wax", when: { tMax: 14 } }, { name: "Mid snow", value: "All-temp (blue) wax", when: { tMin: 14, tMax: 28 } }, { name: "Warm snow", value: "Warm (yellow) wax", when: { tMin: 28 } }] };
  if (/surf|paddle/i.test(t)) return { unit: "sessions", parts: [{ name: "Fins" }, { name: "Leash", lifeDays: 365 }, { name: "Wax", lifeDays: 30 }], care: [{ name: "Re-wax", everyUse: 8 }, { name: "Check leash", everyDays: 90 }], setups: [] };
  if (/wetsuit/i.test(t)) return { unit: "sessions", care: [{ name: "Rinse in fresh water", everyUse: 1 }], setups: [{ name: "Cold water", value: "4/3 + boots", when: { tMax: 60 } }, { name: "Mild water", value: "3/2 full", when: { tMin: 60, tMax: 68 } }, { name: "Warm water", value: "Spring suit", when: { tMin: 68 } }] };
  if (/kite/i.test(t)) return { unit: "sessions", care: [{ name: "Check lines", everyUse: 20 }], setups: [{ name: "Light wind", value: "12 m kite", when: { windMax: 15 } }, { name: "Strong wind", value: "9 m kite", when: { windMin: 15 } }] };
  if (/cleat/i.test(t)) return { unit: "games", life: 60, care: [], setups: [{ name: "Turf", value: "TF (turf) pair", when: { surface: ["turf"] } }, { name: "Soft grass", value: "SG (soft ground) pair", when: { surface: ["grass"], wet: true } }, { name: "Firm grass", value: "FG (firm ground) pair", when: { surface: ["grass"], wet: false } }] };
  if (/boot/i.test(t)) return { unit: "mi", life: 800, care: [{ name: "Clean and re-proof", everyDays: 90 }], setups: [] };
  if (/helmet/i.test(t)) return { unit: "days", care: [{ name: "Replace helmet (age)", everyDays: 1825 }], setups: [] };
  return { unit: null, care: [], setups: [] };
}

/* Kits: defaults per locker. Temperatures are °F (shown in °C when chosen). */
var AFTER_KIT = ["Towel", "Dry robe or change of clothes", "Compression socks", "Slides or dry shoes", "Recovery drink + snack", "Water", "Bag for wet kit"];
function defaultKit(lid) {
  var k = {
    charge: ["Phone", "Watch", "Earbuds"],
    bands: [
      { label: "Hot · above 75°F", min: 75, max: 200, items: ["Extra water", "Sunscreen", "Cap or visor"] },
      { label: "Mild · 55–75°F", min: 55, max: 75, items: ["Light layer"] },
      { label: "Cool · 40–55°F", min: 40, max: 55, items: ["Long sleeves", "Light gloves"] },
      { label: "Cold · below 40°F", min: -100, max: 40, items: ["Warm layer", "Hat", "Gloves"] }
    ],
    wet: ["Rain shell"], wind: ["Wind layer"], dark: ["Lights", "Reflective layer"],
    bags: { "Bag": ["ID and card", "Keys"] },
    after: AFTER_KIT.slice(),
    fuel: ["Breakfast prepped", "Water bottle filled"],
    morning: ["Breakfast", "Sunscreen", "Bottles from the fridge", "Stretch 5 min"],
    car: ["Gas in the car", "Keys and parking pass"]
  };
  if (lid === "ride") {
    k.charge = ["Lights", "Head unit", "Watch", "HR strap", "Phone", "Radar", "Earbuds"];
    k.bands = [
      { label: "Hot · above 75°F", min: 75, max: 200, items: ["2 big bottles", "Electrolyte tabs", "Light jersey"] },
      { label: "Mild · 55–75°F", min: 55, max: 75, items: ["Jersey", "Bib shorts", "Arm warmers in pocket"] },
      { label: "Cool · 40–55°F", min: 40, max: 55, items: ["Vest", "Knee warmers", "Long-finger gloves"] },
      { label: "Cold · below 40°F", min: -100, max: 40, items: ["Thermal jacket", "Tights", "Shoe covers", "Winter gloves", "Neck gaiter"] }];
    k.wet = ["Rain jacket (Gore-Tex)", "Mudguards on", "Clear lenses"]; k.wind = ["Wind vest"]; k.dark = ["Front and rear lights on the bike", "Reflective ankle bands"];
    k.bags = { "Ride bag": ["Helmet", "Shoes", "Sunglasses", "Saddle bag: tube, levers, CO2", "Mini pump", "ID and card"] };
    k.fuel = ["Breakfast prepped (oats)", "Bottles filled"]; k.morning = ["Breakfast", "Sunscreen", "Chamois cream", "Bottles from the fridge", "Stretch 5 min"];
    k.car = ["Gas in the car", "Bike rack or roof rack on", "Parking pass"];
  } else if (lid === "run") {
    k.charge = ["Watch", "Phone", "Earbuds", "HR strap", "Headlamp"];
    k.bands[0].items = ["Handheld bottle", "Sunscreen", "Cap", "Singlet"]; k.bands[3].items = ["Tights", "Thermal top", "Hat", "Gloves"];
    k.bags = { "Run belt": ["Phone", "Gel", "Key", "ID"] }; k.fuel = ["Breakfast prepped", "Gels", "Bottle filled"];
    k.morning = ["Breakfast (2 h before)", "Sunscreen", "Anti-chafe balm", "Stretch 5 min"];
  } else if (lid === "swim") {
    k.charge = ["Watch"]; k.bags = { "Swim bag": ["Goggles", "Cap", "Swimsuit", "Towel", "Lock for the locker"], "Open water": ["Wetsuit", "Tow float", "Bright cap", "Body glide"] };
    k.morning = ["Light breakfast", "Lanolin or body glide", "Bottle"];
  } else if (lid === "ice") {
    k.charge = []; k.bags = { "Practice": ["Skates", "Helmet and cage", "Gloves", "Shin pads", "Pants", "Stick and tape", "Mouthguard", "Water bottle", "Practice jersey"],
      "Game day": ["Skates", "Helmet and cage", "Gloves", "Shin pads", "Pants", "Two sticks and tape", "Mouthguard", "Water bottle", "Home jersey (white)", "Away jersey (dark)", "Game socks"] };
    k.after = ["Towel", "Change of clothes", "Snack", "Water", "Bag aired out at home"];
  } else if (lid === "snow") {
    k.charge = ["Phone", "Avalanche beacon", "Heated socks"]; k.bags = { "Ski bag": ["Skis or board", "Boots", "Helmet", "Goggles", "Gloves", "Neck warmer", "Season pass"] };
    k.bands[3].items = ["Base layer", "Mid layer", "Hand warmers"];
  } else if (lid === "waves") {
    k.charge = ["Watch"]; k.bags = { "Surf bag": ["Board", "Leash", "Wax", "Wetsuit", "Towel or changing robe", "Fins key"] };
  } else if (lid === "equestrian") {
    k.charge = ["Phone", "Watch", "Helmet light"]; k.bags = { "Tack": ["Saddle", "Bridle", "Girth", "Stirrups", "Saddle pad", "Grooming kit"], "Rider": ["Riding helmet", "Boots", "Gloves", "Body protector", "ID and membership card"], "Show day": ["Competition clothing", "Numbers", "Horse passport", "Memberships and passes", "First-aid kit"] };
    k.after = ["Cool down horse", "Water and feed check", "Clean tack", "Check horse and rider for soreness", "Log care notes"]; k.car = ["Trailer hitch and lights checked", "Tyres and brakes checked", "Emergency contacts and route shared"];
  } else if (lid === "field") {
    k.charge = []; k.bags = { "Practice": ["Cleats", "Shin guards", "Practice shirt", "Socks", "Water bottle"], "Game day": ["Cleats", "Shin guards", "Game jersey", "Game socks", "Water bottle", "Snack"] };
  } else if (lid === "mountain") {
    k.charge = ["Phone", "Headlamp", "GPS / inReach", "Battery pack"]; k.bags = { "Day pack": ["Ten essentials", "First aid", "Map", "Water 2 L", "Snacks", "Rain shell"] };
  } else if (lid === "park") {
    k.charge = ["Phone"]; k.bags = { "Park bag": ["Helmet", "Wrist guards", "Knee pads", "Skate tool", "Water"] };
  }
  k.dark = (typeof LIGHT_ITEMS !== "undefined" && LIGHT_ITEMS[lid]) ? LIGHT_ITEMS[lid].slice() : k.dark;
  return k;
}
var RITUALS = [
  { key: "refuel", label: "Refuel", hint: "Recovery shake or a meal", at: { min: 0 }, within: 30 },
  { key: "rehydrate", label: "Rehydrate", hint: "Water and electrolytes", at: { min: 5 } },
  { key: "stretch", label: "Stretch and roll", hint: "Mobility, foam roller", at: { min: 15 } },
  { key: "elevate", label: "Elevate and rest", hint: "Legs up, compression", at: { min: 60 } },
  { key: "clean", label: "Clean the gear", hint: "Wipe down, rinse, dry", at: { sameday: true }, gear: true },
  { key: "care", label: "Care for the gear", hint: "Lube, wax, dry", at: { min: 120 }, gear: true, care: true },
  { key: "wash", label: "Wash and dry kit", hint: "Kit, pads, gloves", at: { tonight: "19:00" } },
  { key: "recharge", label: "Recharge", hint: "Lights, watch, phone", at: { tonight: "20:00" } }
];
var RITUAL_HINTS = {
  ride: { clean: "Wash the bike if it was wet", care: "Lube chain, check tyres", recharge: "Lights, head unit, watch, HR strap, radar" },
  run: { clean: "Knock the mud off, stuff shoes with paper", care: "Dry shoes away from the heater", recharge: "Watch, earbuds, headlamp" },
  swim: { clean: "Rinse goggles and suit", care: "Rinse wetsuit in fresh water, dry in shade" },
  ice: { clean: "Wipe and dry blades", care: "Blade guards off, air out the bag", wash: "Jersey, socks, base layers" },
  snow: { clean: "Dry boots and gloves", care: "Check edges, dry skis" },
  waves: { clean: "Rinse board and suit in fresh water", care: "Rinse wetsuit, re-wax board" },
  field: { clean: "Knock out cleats", care: "Dry cleats, check studs" },
  equestrian: { clean: "Clean and dry tack", care: "Inspect leather, stitching, helmet and safety hardware", recharge: "Phone, watch and lights" }
};
function ritualsFor(lid) { var r = (S && S.rituals && S.rituals[lid]) || RITUALS.map(function (x) { var c = clone(x), h = (RITUAL_HINTS[lid] || {})[x.key]; if (h) c.hint = h; c.on = true; return c; }); return r; }

var NEEDS = ["New socks", "Tape", "Mouthguard", "Laces", "Snacks", "Water bottle"];
var SIGNALS = {
  packed: { label: "Packed", icon: "check", line: "Packed" },
  done: { label: "Done", icon: "check", line: "Done" },
  onmyway: { label: "On my way", icon: "route", line: "On my way" },
  need: { label: "Need something", icon: "plus", line: "Needs" },
  late: { label: "Running late", icon: "timer", line: "Running late" },
  pickup: { label: "Pick me up", icon: "rally_pin", line: "Pick me up" },
  confirm: { label: "I'm in", icon: "check", line: "Confirmed" },
  broke: { label: "Gear broke", icon: "warning", line: "Gear broke" }
};

/* ---------- storage + migrations ---------- */
function blankState() {
  return {
    schema: SCHEMA, build: BUILD, setupDone: false, sample: false, createdAt: NOW().toISOString(),
    settings: { theme: "auto", accent: "pink", dist: "mi", temp: "F", nightBeforeHours: 12, morningMins: 90, quietFrom: "21:00", quietTo: "07:00", chime: true, speak: false, vibrate: true, notifyExplained: false, home: null, sosCard: true, eatEvery: 45, drinkEvery: 20, hemisphere: "north" },
    people: [], activePerson: null, gear: [], activities: [], logs: [], kits: {}, rituals: {}, ritualRuns: [], checks: {}, done: {},
    wallet: { emergency: { name: "", contactName: "", contactPhone: "", allergies: "", meds: "", blood: "", notes: "" }, cards: [] },
    rentals: [], shops: [], stock: [], shopping: [], routes: [], rsvp: {}, autoDone: {}, crews: [], teams: [], checkin: null, signals: [], wanted: [], fixes: [],
    travel: [{ id: "bikebox", name: "Bike box", items: ["Pedals off and bagged", "Bars wrapped", "Derailleur protected", "Tools: multitool, torque key", "CO2 is not allowed in the cabin: buy at destination", "Pump", "Sealant"] },
      { id: "skibag", name: "Ski bag", items: ["Skis strapped", "Poles", "Boots in carry-on", "Helmet", "Goggles", "Wax kit"] },
      { id: "boardbag", name: "Board bag", items: ["Board in day bag", "Fins out", "Leash", "Wax", "Fins key", "Ding repair kit"] }],
    sent: {}, dismissed: {}, shareVersions: {}, live: null, wx: {}, backupAt: null, notes: [], lists: [], photos: [], sendPrompts: [], spots: [], waterReadings: {}, marine: {}, lastCond: {},
    activityHub: { version: 1, activeDashboard: true, arrivalSharing: false, vehicleStatus: "check", links: {}, updated: "" }
  };
}
var MIGRATIONS = {
  // 1: first release.
  2: function (o) {
    (o.gear || []).forEach(function (g) {
      if (!g.setupProfile) g.setupProfile = { stockState: "stock", year: "", fields: {}, customComponents: [] };
      if (!g.setupProfile.fields) g.setupProfile.fields = {};
      if (!g.setupProfile.customComponents) g.setupProfile.customComponents = [];
      if (!g.maintenance) g.maintenance = [];
    });
  },
  3: function (o) {
    (o.gear || []).forEach(function (g) {
      var f = g.setupProfile && g.setupProfile.fields;
      if (!f || !f.pressure || f.pressureFront || f.pressureRear) return;
      var q = String(f.pressure).split(/\s*[\/|]\s*/);
      f.pressureFront = q[0] || f.pressure;
      f.pressureRear = q[1] || "";
    });
    if (!o.activityHub) o.activityHub = { version: 1, activeDashboard: true, arrivalSharing: false, vehicleStatus: "check", links: {}, updated: "" };
  }
};
function ensureShape(o) {
  var b = blankState();
  Object.keys(b).forEach(function (k) { if (o[k] === undefined || o[k] === null && b[k] !== null) o[k] = b[k]; });
  Object.keys(b.settings).forEach(function (k) { if (o.settings[k] === undefined) o.settings[k] = b.settings[k]; });
  if (!o.wallet.emergency) o.wallet.emergency = b.wallet.emergency; if (!o.wallet.cards) o.wallet.cards = [];
  if (!o.activityHub || typeof o.activityHub !== "object") o.activityHub = b.activityHub;
  Object.keys(b.activityHub).forEach(function (k) { if (o.activityHub[k] === undefined) o.activityHub[k] = b.activityHub[k]; });
  if (!o.activityHub.links || typeof o.activityHub.links !== "object") o.activityHub.links = {};
  o.gear.forEach(function (g) { g.care = g.care || []; g.parts = g.parts || []; g.setups = g.setups || []; g.history = g.history || []; g.receipts = g.receipts || []; g.bodyNotes = g.bodyNotes || []; if (g.meter === undefined) g.meter = 0; if (!g.setupProfile) g.setupProfile = { stockState: "stock", year: "", fields: {}, customComponents: [] }; if (!g.setupProfile.fields) g.setupProfile.fields = {}; if (!g.setupProfile.customComponents) g.setupProfile.customComponents = []; g.maintenance = g.maintenance || []; });
  o.activities.forEach(function (a) { a.personIds = a.personIds || []; a.gearIds = a.gearIds || []; a.race = a.race || null; });
  return o;
}
function migrate(o) {
  if (!o || typeof o !== "object") return blankState();
  var from = o.schema || 0;
  for (var v = from + 1; v <= SCHEMA; v++) { if (MIGRATIONS[v]) MIGRATIONS[v](o); }
  if (from > SCHEMA) o._newerSchema = from; // restored from a newer build: keep data, don't downgrade
  o.schema = Math.max(from, SCHEMA); o.build = BUILD;
  return ensureShape(o);
}
function load() {
  var raw = null; try { raw = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { raw = null; }
  if (raw) {
    var pre = raw.schema, before = ""; try { before = JSON.stringify(raw); } catch (e) {}
    S = migrate(raw);
    if (pre !== S.schema) {
      try { if (before) localStorage.setItem(STORE_KEY + "_pre" + pre, before); } catch (e) {}
      save();
    }
  } else S = blankState();
  return S;
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }
function safeExternalUrl(v) {
  v = String(v || "").trim();
  if (!v || /^(?:javascript|vbscript|data|file|blob|filesystem|about):/i.test(v)) return "";
  return /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : "";
}

/* ---------- people ---------- */
function person(id) { return S.people.filter(function (p) { return p.id === id; })[0] || null; }
function me() { return S.people.filter(function (p) { return p.role === "me"; })[0] || S.people[0] || null; }
function active() { return person(S.activePerson) || me(); }
function isKidMode() { var a = active(); return !!a && a.role !== "me"; }
function addPerson(o) { var p = { id: o.id || uid(), name: o.name || "Me", role: o.role || "kid", lockers: o.lockers || [], phone: o.phone || "", sizes: o.sizes || {}, origin: o.origin || "local", parent: o.parent || null, color: o.color || ["#4FB3E8", "#F2B33D", "#5CC98A", "#978AAE", "#FF6B5B"][S.people.length % 5] }; S.people.push(p); return p; }
function personName(id) { var p = person(id); return p ? p.name : ""; }

/* ---------- first run ---------- */
function firstRun(opts) {
  S = blankState();
  if (opts.sample) { S = sampleData(); S.setupDone = true; save(); return S; }
  var m = addPerson({ id: "me", name: opts.name || "Me", role: "me", lockers: opts.lockers && opts.lockers.length ? opts.lockers : ["ride", "run"] });
  (opts.people || []).forEach(function (p) { if (p.name) addPerson({ name: p.name, role: p.role || "kid", lockers: p.lockers && p.lockers.length ? p.lockers : m.lockers.slice(0, 1) }); });
  S.activePerson = m.id; S.setupDone = true; save(); return S;
}
function lockersInUse() { var set = {}; S.people.forEach(function (p) { (p.lockers || []).forEach(function (l) { set[l] = 1; }); }); return LOCKERS.filter(function (l) { return set[l.id]; }); }
function kitOf(lid) { if (!S.kits[lid]) S.kits[lid] = defaultKit(lid); return S.kits[lid]; }

/* ---------- gear ---------- */
function gear(id) { return S.gear.filter(function (g) { return g.id === id; })[0] || null; }
function gearOf(personId, lid) { return S.gear.filter(function (g) { return (!personId || g.personId === personId) && (!lid || g.locker === lid) && !g.gone; }); }
function addGear(f) {
  var t = template(f.type), l = locker(f.locker || "custom");
  var g = { id: f.id || uid(), personId: f.personId || (me() || {}).id, locker: l.id, type: f.type || "Other", name: f.name || f.type || "New gear", brand: f.brand || "", model: f.model || "", size: f.size || "",
    serial: f.serial || "", photoId: f.photoId || "", notes: f.notes || "", unit: f.unit || t.unit || l.unit, meter: num(f.meter) || 0, life: num(f.life) || t.life || null,
    purchased: f.purchased || "", price: f.price || "", warrantyEnd: f.warrantyEnd || "", receipts: [], care: [], parts: [], setups: [], systems: t.systems ? clone(t.systems) : null,
    setupProfile: { stockState: "stock", year: "", fields: {}, customComponents: [] }, maintenance: [],
    history: [], bodyNotes: [], mood: null, careFlag: null, lent: null, warren: null, outgrown: false, createdAt: today() };
  if (f.useTemplate !== false) {
    (t.care || []).forEach(function (c) { g.care.push({ id: uid(), name: c.name, everyUse: c.everyUse || null, everyDays: c.everyDays || null, lastUse: g.meter, lastDate: today(), shopId: "" }); });
    (t.parts || []).forEach(function (p) { g.parts.push({ id: uid(), name: p.name, at: g.meter, date: today(), life: p.life || null, lifeDays: p.lifeDays || null, note: "" }); });
    (t.setups || []).forEach(function (s) { g.setups.push({ id: uid(), name: s.name, value: s.value, when: clone(s.when || {}) }); });
  }
  if (typeof CHARGE_KINDS !== "undefined" && CHARGE_KINDS.indexOf(f.type) >= 0) { g.chargeable = true; g.chargeKind = f.type; g.forLockers = f.forLockers || lockersForKind(f.type); g.chargeEvery = num(f.chargeEvery) || CHARGE_EVERY[f.type] || 7; g.lastCharged = f.lastCharged || ""; if (!f.unit) g.unit = "sessions"; }
  S.gear.push(g); return g;
}
function gearHistory(g, kind, text, date) { g.history.unshift({ id: uid(), date: date || today(), kind: kind, text: text }); if (g.history.length > 400) g.history.length = 400; }
function meterText(g, v) { v = v === undefined ? g.meter : v; var u = g.unit; return (u === "mi" || u === "km" ? fmtNum(v) : r1(v)) + " " + unitLabel(u, v); }

/* care: by use OR time, whichever first */
function careInfo(g, c, now) {
  now = now || NOW(); var out = { state: "ok", useLeft: null, daysLeft: null, text: "" }, bits = [];
  if (c.everyUse) { var used = g.meter - (num(c.lastUse) || 0); out.useLeft = r1(c.everyUse - used);
    var soonU = Math.max(c.everyUse * 0.2, c.everyUse <= 2 ? 0 : 0); if (out.useLeft <= 0) out.state = "due"; else if (out.useLeft <= soonU) out.state = "soon"; }
  if (c.everyDays) { var since = c.lastDate ? daysBetween(c.lastDate, ds(now)) : c.everyDays; out.daysLeft = c.everyDays - since;
    var soonD = Math.min(14, Math.ceil(c.everyDays * 0.25)); var s2 = out.daysLeft <= 0 ? "due" : out.daysLeft <= soonD ? "soon" : "ok";
    if (s2 === "due" || (s2 === "soon" && out.state === "ok")) out.state = s2; out.dueDate = addDays(c.lastDate || ds(now), c.everyDays); }
  if (out.useLeft !== null) bits.push(out.useLeft <= 0 ? "due now (" + meterText(g, -out.useLeft) + " over)" : meterText(g, out.useLeft) + " left");
  if (out.daysLeft !== null) bits.push(out.daysLeft <= 0 ? "due since " + fmtDate(out.dueDate, { plain: true }) : out.daysLeft <= 21 ? plural(out.daysLeft, "day") + " left" : out.daysLeft <= 70 ? plural(Math.round(out.daysLeft / 7), "week") + " left" : "due " + MON[parseD(out.dueDate).getMonth()]);
  out.text = bits.join(" · "); return out;
}
function careEvery(g, c) { var b = []; if (c.everyUse) b.push("every " + meterText(g, c.everyUse)); if (c.everyDays) b.push("every " + (c.everyDays % 365 === 0 ? plural(c.everyDays / 365, "year") : c.everyDays % 30 === 0 ? plural(c.everyDays / 30, "month") : c.everyDays % 7 === 0 ? plural(c.everyDays / 7, "week") : plural(c.everyDays, "day"))); return b.join(" or ") + (b.length > 1 ? ", whichever first" : ""); }
function lifeInfo(g) { if (!g.life) return null; var left = r1(g.life - g.meter), soon = left <= Math.max(g.life * 0.15, 1); return { left: left, state: left <= 0 ? "due" : soon ? "soon" : "ok", text: meterText(g, g.meter) + " of " + meterText(g, g.life) + (left <= 0 ? " · past its life" : " · " + meterText(g, left) + " left") }; }
function partInfo(g, p, now) { var b = [], st = "ok"; if (p.life) { var used = g.meter - (num(p.at) || 0), left = p.life - used; b.push(fmtNum(used) + " of " + meterText(g, p.life)); if (left <= 0) st = "due"; else if (left <= p.life * 0.1) st = "soon"; }
  if (p.lifeDays && p.date) { var dl = p.lifeDays - daysBetween(p.date, ds(now || NOW())); b.push(dl <= 0 ? "due" : plural(dl, "day") + " left"); if (dl <= 0) st = "due"; else if (dl <= Math.min(14, p.lifeDays / 4) && st === "ok") st = "soon"; }
  return { state: st, text: b.join(" · ") }; }
function dueCare(g, now) { return g.care.map(function (c) { return { c: c, i: careInfo(g, c, now) }; }).filter(function (x) { return x.i.state !== "ok"; }).sort(function (a, b) { return (a.i.state === "due" ? 0 : 1) - (b.i.state === "due" ? 0 : 1); }); }
function logCareDone(gid, cid, date) { var g = gear(gid); if (!g) return; var c = g.care.filter(function (x) { return x.id === cid; })[0]; if (!c) return; c.lastUse = g.meter; c.lastDate = date || today(); gearHistory(g, "care", c.name + " done at " + meterText(g)); if (g.careFlag && (!g.careFlag.careId || g.careFlag.careId === cid)) g.careFlag = null; return c; }
function openFixes(gid) { return S.fixes.filter(function (f) { return !f.done && (!gid || f.gearId === gid); }); }
function moodOf(g, now) {
  now = now || NOW();
  if (g.mood && g.mood.code && (!g.mood.until || g.mood.until >= ds(now))) return { code: g.mood.code, manual: true, why: g.mood.note || "Set by you" + (g.mood.until ? " until " + fmtDate(g.mood.until, { plain: true }) : "") };
  if (S.live && (S.live.gearIds || []).indexOf(g.id) >= 0) return { code: "out", why: "Out on " + (S.live.title || "an activity") };
  if (g.lent) return { code: "out", why: "Lent to " + g.lent.to + " since " + fmtDate(g.lent.date, { plain: true }) };
  var li = lifeInfo(g); var fx = openFixes(g.id);
  if (fx.some(function (f) { return f.serious; }) || (li && li.state === "due")) return { code: "fix", why: fx.length ? fx[0].text : "Past its life: " + li.text };
  var dc = dueCare(g, now).filter(function (x) { return x.i.state === "due"; });
  if (g.careFlag) return { code: "care", why: g.careFlag.reason };
  if (fx.length) return { code: "care", why: "To fix: " + fx[0].text };
  if (dc.length) return { code: "care", why: dc[0].c.name + ": " + dc[0].i.text };
  return { code: "ready", why: li && li.state === "soon" ? li.text : "Ready to go" };
}
function setMood(gid, code, note, until) { var g = gear(gid); if (!g) return; g.mood = code ? { code: code, note: note || "", until: until || "" } : null; gearHistory(g, "mood", code ? "Mood set to " + MOODS[code].label + (note ? ": " + note : "") : "Mood back to automatic"); }
function bestSetup(g, cond, surface) {
  var best = null, bs = 0;
  (g.setups || []).forEach(function (s) { var w = s.when || {}, sc = 0.1, bad = false;
    if (w.surface && w.surface.length) { if (surface && w.surface.indexOf(surface) >= 0) sc += 2; else if (surface) bad = true; }
    if (w.wet !== undefined && w.wet !== null && cond && cond.known) { if (!!cond.wet === !!w.wet) sc += 2; else bad = true; }
    var t = cond && cond.known ? cond.temp : null;
    if (t !== null && (w.tMin !== undefined || w.tMax !== undefined)) { if ((w.tMin === undefined || t >= w.tMin) && (w.tMax === undefined || t < w.tMax)) sc += 2; else bad = true; }
    if (cond && cond.known && (w.windMin !== undefined || w.windMax !== undefined)) { if ((w.windMin === undefined || cond.windMph >= w.windMin) && (w.windMax === undefined || cond.windMph < w.windMax)) sc += 2; else bad = true; }
    if (!bad && sc > bs) { bs = sc; best = s; } });
  return bs >= 1 ? best : null;
}

/* ---------- activities, occurrences, meters ---------- */
function act(id) { return S.activities.filter(function (a) { return a.id === id; })[0] || null; }
function addActivity(f) {
  var a = { id: f.id || uid(), title: f.title || "Activity", locker: f.locker || "ride", kind: f.kind || "oneoff", date: f.date || today(), time: f.time || "08:00", days: f.days || [], until: f.until || "",
    durationMin: num(f.durationMin) || 60, personIds: f.personIds || [(me() || {}).id], teamId: f.teamId || "", crewId: f.crewId || "", gearIds: f.gearIds || [], place: f.place || null,
    travel: f.travel || "home", travelMin: num(f.travelMin) || 0, distance: num(f.distance), surface: f.surface || "", bag: f.bag || "", alertHours: num(f.alertHours) || null,
    race: f.race || null, fuel: f.fuel || {}, travelList: f.travelList || "", notes: f.notes || "", src: f.src || "", openWater: f.openWater === undefined ? null : f.openWater, routeId: f.routeId || "", rollOut: f.rollOut || "", pace: f.pace || "", indoor: f.indoor === undefined ? null : f.indoor, spotId: f.spotId || "", jersey: f.jersey || "", arriveMin: num(f.arriveMin) || 20 };
  S.activities.push(a); return a;
}
function actDistance(a) { if (num(a.distance)) return num(a.distance); var r = a.routeId && typeof route0 === "function" ? route0(a.routeId) : null; return r && r.distMi ? r1(S.settings.dist === "km" ? r.distMi * 1.609344 : r.distMi) : null; }
function actSurface(a) { if (a.surface) return a.surface; var r = a.routeId && typeof route0 === "function" ? route0(a.routeId) : null; return r ? r.surface : ""; }
function occursOn(a, date) {
  if (a.skip && a.skip.indexOf(date) >= 0) return false;
  if (a.kind !== "recurring") return a.date === date;
  if (date < a.date || (a.until && date > a.until)) return false;
  return (a.days || []).indexOf(parseD(date).getDay()) >= 0;
}
function occurrences(from, toDate, filter) {
  var out = [];
  for (var d = from; d <= toDate; d = addDays(d, 1)) S.activities.forEach(function (a) { if ((!filter || filter(a)) && occursOn(a, d)) out.push({ a: a, date: d, start: parseD(d, a.time) }); });
  return out.sort(function (x, y) { return x.start - y.start; });
}
function upcoming(now, days, filter) { now = now || NOW(); var t = ds(now); return occurrences(t, addDays(t, days || 14), filter).filter(function (o) { return o.start.getTime() + o.a.durationMin * 6e4 > now.getTime(); }); }
function nextFor(personId, now) { return upcoming(now, 21, function (a) { return a.personIds.indexOf(personId) >= 0; })[0] || null; }
function occKey(aid, date) { return aid + "@" + date; }
function leaveBy(a, date) { var st = parseD(date, a.time), m = (a.travel === "drive" ? (a.travelMin || 20) + 15 : 10); return new Date(st.getTime() - m * 6e4); }
function toGearUnit(dist, from, to) { if (from === to) return dist; if (from === "mi" && to === "km") return dist * 1.609344; if (from === "km" && to === "mi") return dist / 1.609344; return dist; }
function useFor(g, o) { // how much one activity adds to a gear item's meter
  if (g.unit === "mi" || g.unit === "km") return o.distance ? r1(toGearUnit(o.distance, o.unit || S.settings.dist, g.unit)) : 0;
  if (g.unit === "h") return r1((o.durationMin || 0) / 60);
  if (g.unit === "days") return (g.lastUsed === o.date) ? 0 : 1;
  return 1; // sessions, games
}
function logActivity(aid, o) {
  var a = act(aid); o = o || {}; var date = o.date || today(), gids = o.gearIds || (a ? a.gearIds : []), added = [];
  var log = { id: uid(), activityId: aid || "", title: o.title || (a ? a.title : "Activity"), locker: o.locker || (a ? a.locker : "custom"), date: date, distance: o.distance !== undefined && o.distance !== "" ? num(o.distance) : (a ? actDistance(a) : null), unit: o.unit || S.settings.dist, durationMin: num(o.durationMin) || (a ? a.durationMin : 0), gearIds: gids, notes: o.notes || "", personId: o.personId || (a ? a.personIds[0] : (me() || {}).id) };
  S.logs.unshift(log);
  gids.forEach(function (gid) { var g = gear(gid); if (!g) return; var u = useFor(g, { distance: log.distance, unit: log.unit, durationMin: log.durationMin, date: date });
    g.meter = r1(g.meter + u); g.lastUsed = date; added.push({ g: g, add: u }); gearHistory(g, "use", log.title + ": +" + meterText(g, u) + " (now " + meterText(g) + ")", date); });
  if (a) S.done[occKey(a.id, date)] = true;
  var used = useStock(log.locker, log.durationMin, log.personId); log.stockUsed = used;
  var punched = usePunch(log.locker, a); log.punched = punched;
  return { log: log, added: added, stock: used, punched: punched };
}

/* ---------- forecast (Open-Meteo, no key) ---------- */
var WMO = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Cloudy", 45: "Fog", 48: "Freezing fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains", 80: "Showers", 81: "Showers", 82: "Heavy showers", 85: "Snow showers", 86: "Snow showers", 95: "Thunderstorm", 96: "Thunderstorm, hail", 99: "Thunderstorm, hail" };
function placeOf(a) { return (a && a.place && num(a.place.lat) !== null) ? a.place : (S.settings.home && num(S.settings.home.lat) !== null ? S.settings.home : null); }
function wxUrl(lat, lon) { return "https://api.open-meteo.com/v1/forecast?latitude=" + r2(lat) + "&longitude=" + r2(lon) + "&hourly=temperature_2m,dew_point_2m,precipitation_probability,precipitation,rain,snowfall,visibility,wind_speed_10m,weather_code&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min&past_days=1&forecast_days=16&timezone=auto&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch"; }
function r2(n) { return Math.round(n * 100) / 100; }
function wxFetch(lat, lon, now) {
  var key = r2(lat) + "," + r2(lon), c = S.wx[key], t = (now || NOW()).getTime();
  if (c && t - c.at < 3 * 36e5) return Promise.resolve(c.data);
  var f = (typeof window !== "undefined" && window.__fetch) || (typeof fetch !== "undefined" ? fetch : null);
  if (!f) return Promise.resolve(c ? c.data : null);
  return f(wxUrl(lat, lon)).then(function (r) { return r.json(); }).then(function (j) { if (j && j.hourly) { S.wx[key] = { at: t, data: j }; save(); return j; } return c ? c.data : null; }, function () { return c ? c.data : null; });
}
function conditionsAt(j, date, time, durMin) { // -> {known, temp, tMin, tMax, rainProb, wet, windMph, code, dark, text}
  if (!j || !j.hourly || !j.hourly.time) return { known: false, text: "Forecast unavailable offline. Check the sky before you pack." };
  var st = date + "T" + p2(parseD(date, time).getHours()) + ":00", i = j.hourly.time.indexOf(st);
  if (i < 0) return { known: false, text: "No forecast yet for " + fmtDate(date, { plain: true }) + " (too far ahead)." };
  var n = Math.max(1, Math.ceil((durMin || 60) / 60)), H = j.hourly, temps = [], probs = [], pr = 0, wind = 0;
  for (var k = i; k < Math.min(i + n, H.time.length); k++) { temps.push(H.temperature_2m[k]); probs.push(H.precipitation_probability ? H.precipitation_probability[k] || 0 : 0); pr += H.precipitation ? H.precipitation[k] || 0 : 0; wind = Math.max(wind, H.wind_speed_10m ? H.wind_speed_10m[k] || 0 : 0); }
  var c = { known: true, temp: Math.round(temps[0]), tMin: Math.round(Math.min.apply(null, temps)), tMax: Math.round(Math.max.apply(null, temps)), rainProb: Math.max.apply(null, probs), precip: r2(pr), windMph: Math.round(wind), code: H.weather_code ? H.weather_code[i] : null };
  c.wet = c.rainProb >= 50 || c.precip >= 0.04 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 66, 67].indexOf(c.code) >= 0;
  c.windy = c.windMph >= 15; c.hot = c.tMax >= 80; c.freezing = c.tMin <= 32;
  var di = j.daily && j.daily.time ? j.daily.time.indexOf(date) : -1;
  if (di >= 0 && j.daily.sunrise) { var sr = new Date(j.daily.sunrise[di]), ss = new Date(j.daily.sunset[di]), s0 = parseD(date, time), e0 = new Date(s0.getTime() + (durMin || 60) * 6e4); c.dark = s0 < sr || e0 > ss; c.sunset = ss; c.sunrise = sr; }
  if (typeof roadHazards === "function") c.hazards = roadHazards(j, date, time, durMin);
  c.text = tempText(c.temp) + (c.tMax - c.tMin >= 5 ? " (" + tempText(c.tMin) + "–" + tempText(c.tMax) + ")" : "") + " · " + (WMO[c.code] || "") + (c.rainProb ? " · rain " + c.rainProb + "%" : "") + " · wind " + windText(c.windMph);
  return c;
}
function tempText(f) { return S && S.settings.temp === "C" ? Math.round((f - 32) * 5 / 9) + "°C" : Math.round(f) + "°F"; }
function windText(mph) { return S && S.settings.dist === "km" ? Math.round(mph * 1.609) + " km/h" : mph + " mph"; }
function forecastFor(a, date, now) {
  var p = placeOf(a), k = occKey(a.id, date);
  var base = p ? wxFetch(num(p.lat), num(p.lon), now).then(function (j) { return conditionsAt(j, date, a.time, a.durationMin); }) : Promise.resolve({ known: false, noPlace: true, text: "Add a start place or your home location to get the forecast." });
  return base.then(function (c) {
    if (!c.known) { var old = (S.lastCond || {})[k]; if (old && old.known) { c = clone(old); c.stale = true; c.text = old.text + " (saved earlier; offline now)"; } }
    if (!isWaterSport(a)) { S.lastCond = S.lastCond || {}; if (c.known) S.lastCond[k] = c; return c; }
    return waterTempFor(a, date, now).then(function (w) { c.waterF = w.f; c.waterSrc = w.src || ""; c.waterNote = w.note || ""; S.lastCond = S.lastCond || {}; S.lastCond[k] = c; return c; });
  });
}
function cachedCond(a, date) { return (S.lastCond || {})[occKey(a.id, date)] || null; }

/* ---------- night-before checklist ---------- */
function bandFor(kit, t) { return (kit.bands || []).filter(function (b) { return t >= b.min && t < b.max; })[0] || null; }
function weatherNudges(a, cond) {
  var n = []; if (!cond || !cond.known) return n;
  if (cond.hot) n.push("Hot (" + tempText(cond.tMax) + "): take a second bottle and electrolytes.");
  if (cond.wet) n.push(a.locker === "ride" ? "Wet: rain bike + Gore-Tex. Mudguards on." : "Wet: pack the rain shell and a dry change.");
  if (cond.freezing) n.push("Below freezing (" + tempText(cond.tMin) + "): watch for ice and layer up.");
  if (cond.windMph >= 20) n.push("Windy (" + windText(cond.windMph) + "): plan to start into the wind.");
  return n;
}
function fuelPlan(a, cond) {
  var hrs = (a.durationMin || 60) / 60, f = a.fuel || {}, items = [];
  var kit = kitOf(a.locker); (kit.fuel || []).forEach(function (x) { items.push(x); });
  var bottles = Math.max(1, Math.ceil(hrs)) + (cond && cond.hot ? 1 : 0);
  if (a.locker === "ride" || a.locker === "run" || a.locker === "mountain") { items.push(plural(bottles, "bottle") + " (" + (cond && cond.hot ? "hot day: one extra" : "about one an hour") + ")"); var gels = hrs > 1 ? Math.ceil((hrs - 1) * 60 / 45) + 1 : 0; if (f.gels) gels = f.gels; if (gels) items.push("Gels or bars ×" + gels); }
  if (f.carbLoad || (a.kind === "race" && hrs >= 1.5)) items.push("Carb-load dinner tonight");
  return items;
}
function walletFor(a, date) {
  var out = [], d = date || today();
  S.wallet.cards.forEach(function (c) {
    if (c.personId && a.personIds.indexOf(c.personId) < 0) return;
    var applies = cardApplies(c, a);
    if (!applies) return;
    var t = c.name;
    if (c.kind === "punch") t = c.name + ": bring the punch card" + (num(c.punches) !== null ? ", " + plural(num(c.punches), c.punchWord || "visit") + " left" : "");
    else if (c.kind === "cash") t = "Cash or card: " + c.name;
    else if (c.kind === "pass" || c.kind === "membership") t = c.name + ": bring it" + (c.number ? " (" + c.number + ")" : "");
    var warn = ""; if (c.expiry) { var dl = daysBetween(d, c.expiry); if (dl < 0) warn = "Expired " + fmtDate(c.expiry, { plain: true }); else if (dl <= 30) warn = "Expires " + fmtDate(c.expiry, { plain: true }); }
    if (c.kind === "punch" && num(c.punches) !== null && num(c.punches) <= 1) warn = (warn ? warn + " · " : "") + "Top up the card";
    out.push({ key: "card-" + c.id, label: t, warn: warn, cardId: c.id });
  });
  if (a.race) { var r = a.race;
    if (r.bib) out.push({ key: "race-bib", label: "Race number " + r.bib + (r.wave ? " · wave " + r.wave : "") + (r.startTime ? " · start " + fmtTime(r.startTime) : "") });
    if (r.confirmation) out.push({ key: "race-conf", label: "Registration confirmation " + r.confirmation });
    if (!r.feePaid) out.push({ key: "race-fee", label: "Race fee not marked paid", warn: "Check it" });
    if (r.pickupDate) out.push({ key: "race-pickup", label: "Packet pickup " + fmtDate(r.pickupDate, { plain: true }) + (r.pickupPlace ? " at " + r.pickupPlace : ""), warn: r.pickupDate < d ? "" : "Before race day" }); }
  S.rentals.filter(function (r) { return r.activityId === a.id && r.status !== "returned"; }).forEach(function (r) { out.push({ key: "rental-" + r.id, label: rentalTitle(r) + (r.reservation ? " · reservation " + r.reservation : ""), warn: r.status === "tobook" ? "Not booked yet" : "" }); });
  return out;
}
function nightBefore(a, date, cond) {
  var kit = kitOf(a.locker), groups = [], gear0 = a.gearIds.map(gear).filter(Boolean);
  function G(key, title, items) { var seen = {}; groups.push({ key: key, title: title, items: items.map(function (it) { if (typeof it === "string") it = { label: it }; it.key = it.key || key + ":" + slug((it.sub || "") + "-" + it.label); return it; }).filter(function (it) { var k = it.label.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; }) }); }
  var gi = [];
  gear0.forEach(function (g) {
    var add = useFor(g, { distance: actDistance(a), durationMin: a.durationMin, date: date });
    g.care.forEach(function (c) { var i = careInfo(g, c); var after = c.everyUse && i.useLeft !== null && i.useLeft - add <= 0;
      if (i.state !== "ok" || after) gi.push({ key: "care-" + c.id, label: g.name + ": " + c.name, warn: i.state === "due" ? "Due" : after ? "Due during this one" : i.text, gearId: g.id, careId: c.id }); });
    var li = lifeInfo(g); if (li && li.state !== "ok") gi.push({ key: "life-" + g.id, label: g.name + ": " + li.text, warn: li.state === "due" ? "Replace" : "Order the next one" });
    var wf = cond && cond.waterF !== undefined && cond.waterF !== null && isWaterSport(a) ? cond.waterF : null;
    var su = wf !== null && g.setups.some(function (x) { var w = x.when || {}; return w.tMin !== undefined || w.tMax !== undefined; }) ? coldSetup(g, wf) : bestSetup(g, cond, actSurface(a)); if (su) gi.push({ key: "setup-" + g.id + "-" + su.id, label: "Set " + g.name + ": " + su.name + " · " + su.value, setup: true });
    openFixes(g.id).forEach(function (f) { gi.push({ key: "fix-" + f.id, label: g.name + ": fix " + f.text, warn: "On the fix list" }); });
    if (g.lent) gi.push({ key: "lent-" + g.id, label: g.name + " is lent to " + g.lent.to + ". Get it back", warn: "Lent" });
  });
  if (!gear0.length) gi.push({ key: "gear-pick", label: "Pick the gear for this one (it adds to the meters)" });
  var ki = [], band = cond && cond.known ? bandFor(kit, cond.temp) : null;
  if (band) band.items.forEach(function (x) { ki.push({ label: x, sub: band.label }); });
  else if (!cond || !cond.known) ki.push({ label: "Check the forecast, then pick layers", sub: "Conditions" });
  if (cond && cond.wet) (kit.wet || []).forEach(function (x) { ki.push({ label: x, sub: "Wet" }); });
  if (cond && cond.windy) (kit.wind || []).forEach(function (x) { ki.push({ label: x, sub: "Wind" }); });
  var bagName = bagFor(a); ((kit.bags || {})[bagName] || []).forEach(function (x) { ki.push({ label: x, sub: "Bag: " + bagName, bag: true }); });
  var hz = cond && cond.hazards && hazardSport(a) ? cond.hazards : null;
  if (hz && hz.known) {
    if (hz.ice.level) iceTips(a).forEach(function (x) { gi.push({ label: x, sub: hazardTitle("ice", hz.ice.level), key: "gear:ice-" + slug(x) }); });
    if (hz.fog.level) fogTips(a).forEach(function (x) { ki.push({ label: x, sub: hazardTitle("fog", hz.fog.level) }); });
  }
  var cw = null;
  if (isWaterSport(a)) { var wF = cond ? cond.waterF : null; cw = coldWater(wF, cond && cond.known ? cond.tMin : null); cw.waterF = wF; cw.src = cond ? cond.waterSrc : ""; cw.note = cond ? cond.waterNote : "";
    coldItems(wF).forEach(function (x) { ki.push({ label: x, sub: "Cold water" }); });
    if (wF !== null && wF !== undefined && wF < 70) ki.push({ label: "Swimming alone? Set a back-by check-in", sub: "Cold water", key: "kit:cold-checkin", link: "#/checkin" }); }
  (kit.after || []).forEach(function (x) { ki.push({ label: x, sub: "After kit" }); });
  var ln = lightsNeeded(a, date, cond), lt = ln.lt;
  if (lt.need) lt.kit.forEach(function (x) { ki.push({ label: x, sub: "Lights" }); });
  G("charge", "Charge", chargeItems(a, date, ln.need)); G("gear", "Gear", gi); G("kit", "Kit", ki);
  G("fuel", "Fuel", fuelPlan(a, cond));
  G("papers", "Papers & passes", walletFor(a, date));
  var tr = [], lb = leaveBy(a, date);
  if (a.travel === "drive") { (kit.car || []).forEach(function (x) { tr.push({ label: x, sub: "Car ready" }); }); tr.push({ label: "Leave by " + fmtTimeD(lb) + " (" + (a.travelMin || 20) + " min drive + 15)", key: "travel:leave" }); }
  else tr.push({ label: "Leaving from home: out the door by " + fmtTimeD(lb), key: "travel:leave" });
  if (a.travelList) { var tl = S.travel.filter(function (t) { return t.id === a.travelList; })[0]; if (tl) tl.items.forEach(function (x) { tr.push({ label: x, sub: tl.name }); }); }
  if (a.crewId) { var cr = crew(a.crewId); if (cr && cr.rally && cr.rally.name) tr.push({ label: "Rally: " + cr.rally.name + (cr.rally.time ? " at " + fmtTime(cr.rally.time) : ""), key: "travel:rally" }); }
  G("travel", "Travel", tr);
  var chk = S.checks[occKey(a.id, date)] || {};
  groups.forEach(function (g) { g.items.forEach(function (it) { it.done = !!chk[it.key]; }); g.done = g.items.filter(function (i) { return i.done; }).length; });
  var total = groups.reduce(function (s, g) { return s + g.items.length; }, 0), done = groups.reduce(function (s, g) { return s + g.done; }, 0);
  var nudges = weatherNudges(a, cond);
  if (lt.need) { nudges.unshift(lt.nudge); if (lt.note) nudges.push(lt.note); }
  if (hz && hz.known) { if (hz.fog.level) nudges.unshift(hazardTitle("fog", hz.fog.level) + ": " + hz.fog.reasons[0] + " Lights on, be seen."); if (hz.ice.level) nudges.unshift(hazardTitle("ice", hz.ice.level) + ": " + hz.ice.reasons[0] + " Bridges, shade and descents freeze first."); }
  if (cw) { nudges = cw.lines.concat(nudges); if (!cw.known) nudges.unshift(cw.note || "No water temperature yet. Enter it at the launch."); }
  return { groups: groups, nudges: nudges, total: total, done: done, cond: cond || { known: false }, cold: cw, hazards: hz, lights: lt, lightsNeeded: ln.need };
}
function morningList(a, date) { var kit = kitOf(a.locker), items = (kit.morning || []).map(function (x) { return { key: "am:" + slug(x), label: x }; }).concat(morningCharge(a, date, cachedCond(a, date)));
  var hc = cachedCond(a, date); if (hc && hc.hazards && hazardSport(a)) { var hh = hc.hazards; if (hh.fog.level) items.unshift({ key: "am:fog", label: "Lights on, hi-vis on", warn: hazardTitle("fog", hh.fog.level) }); if (hh.ice.level) items.unshift({ key: "am:ice", label: "Check the road for ice before you go", warn: hazardTitle("ice", hh.ice.level) }); }
  if (isWaterSport(a)) { var c = cachedCond(a, date) || {}, cw = coldWater(c.waterF, c.known ? c.tMin : null); if (!cw.known) items.unshift({ key: "am:water", label: "Check the water temperature at the launch", warn: "No reading yet" }); else if (cw.band || cw.sumFlag) items.unshift({ key: "am:cold", label: "Water " + waterText(c.waterF) + ": " + (cw.band ? cw.band.title : "dress for immersion") + ". Wetsuit on, tow float, bright cap", warn: cw.band ? cw.band.title : "Air + water " + cw.sumText }); } items.push({ key: "am:leave", label: "Leave by " + fmtTimeD(leaveBy(a, date)) }); var chk = S.checks[occKey(a.id, date)] || {}; items.forEach(function (i) { i.done = !!chk[i.key]; }); return items; }
function bagFor(a) { var kit = kitOf(a.locker), names = Object.keys(kit.bags || {}); if (a.bag && names.indexOf(a.bag) >= 0) return a.bag; if (a.locker === "swim" && names.indexOf("Open water") >= 0 && typeof isWaterSport === "function" && isWaterSport(a)) return "Open water"; return names[0] || ""; }
function bagItems(a) { var kit = kitOf(a.locker), b = bagFor(a); return ((kit.bags || {})[b] || []).map(function (x) { return { key: "kit:" + slug("Bag: " + b + "-" + x), label: x }; }); }
function bagProgress(a, date) { var items = bagItems(a), chk = S.checks[occKey(a.id, date)] || {}; return { done: items.filter(function (i) { return chk[i.key]; }).length, total: items.length, name: bagFor(a) }; }
function toggleCheck(aid, date, key, val) { var k = occKey(aid, date); S.checks[k] = S.checks[k] || {}; S.checks[k][key] = val === undefined ? !S.checks[k][key] : !!val;
  var m = /^charge:g-(.+)$/.exec(key); if (m && S.checks[k][key]) markCharged(m[1]); return S.checks[k][key]; }
function prepProgress(a, date) { var nb = nightBefore(a, date, cachedCond(a, date)); return { done: nb.done, total: nb.total }; }

/* ---------- reminders (night-before, morning, rentals, wallet, rituals, check-in) ---------- */
function quietNow(d, from, to) { var h = function (t) { var p = String(t || "").split(":"); return p.length === 2 ? Number(p[0]) * 60 + Number(p[1]) : null; }, f = h(from), t = h(to); if (f === null || t === null || f === t) return false; var x = d.getHours() * 60 + d.getMinutes(); return f < t ? (x >= f && x < t) : (x >= f || x < t); }
function outOfQuiet(d) { // move a reminder that falls in quiet hours to 30 min before quiet hours start
  var s = S.settings; if (!quietNow(d, s.quietFrom, s.quietTo)) return d;
  var qf = s.quietFrom.split(":").map(Number), x = new Date(d); x.setHours(qf[0], qf[1], 0, 0); if (x > d) x.setDate(x.getDate() - 1); return new Date(x.getTime() - 30 * 6e4);
}
function nightBeforeAt(a, date) { var h = a.alertHours || S.settings.nightBeforeHours || 12; return outOfQuiet(new Date(parseD(date, a.time).getTime() - h * 36e5)); }
function reminders(now) {
  now = now || NOW(); var out = [];
  upcoming(now, 3).forEach(function (o) { var a = o.a, nb = nightBeforeAt(a, o.date), am = new Date(o.start.getTime() - (S.settings.morningMins || 90) * 6e4);
    out.push({ id: "nb-" + occKey(a.id, o.date), at: nb, kind: "nightbefore", title: a.title + " " + fmtDateL(o.date) + " at " + fmtTime(a.time), body: "Night-before checklist: charge, gear, kit, fuel, passes.", url: "#/prep/" + a.id + "/" + o.date });
    out.push({ id: "am-" + occKey(a.id, o.date), at: am, kind: "morning", title: "Morning of " + a.title, body: "Breakfast, bottles, leave by " + fmtTimeD(leaveBy(a, o.date)) + ".", url: "#/prep/" + a.id + "/" + o.date + "/morning" }); });
  rentalNudges(now).forEach(function (r) { out.push({ id: r.id, at: r.at, kind: "rental", title: r.title, body: r.body, url: "#/rentals" }); });
  walletAlerts(now).forEach(function (w) { out.push({ id: w.id, at: w.at, kind: "wallet", title: w.title, body: w.body, url: "#/wallet" }); });
  ritualsDue(now).forEach(function (r) { out.push({ id: "rit-" + r.run.id + "-" + r.it.key + "-" + (r.it.snoozed || 0), at: new Date(r.it.dueAt), kind: "ritual", title: r.it.label, body: r.it.hint || "", url: "#/after/" + r.run.id }); });
  if (S.checkin && !S.checkin.closed) out.push({ id: "ci-" + S.checkin.id, at: new Date(S.checkin.backBy), kind: "checkin", title: "Back yet?", body: "You planned to be back by " + fmtTimeD(new Date(S.checkin.backBy)) + ". Check in or send the alert to " + S.checkin.contactName + ".", url: "#/checkin" });
  return out.sort(function (a, b) { return a.at - b.at; });
}
function dueReminders(now) { now = now || NOW(); return reminders(now).filter(function (r) { return r.at <= now && now - r.at < 12 * 36e5 && !S.sent[r.id]; }); }

/* ---------- wallet ---------- */
function walletAlerts(now) {
  now = now || NOW(); var t = ds(now), out = [];
  S.wallet.cards.forEach(function (c) {
    if (c.expiry) { var dl = daysBetween(t, c.expiry);
      if (dl <= 30) out.push({ id: "exp-" + c.id + "-" + c.expiry, at: parseD(addDays(c.expiry, -Math.min(30, Math.max(dl, 0))), "09:00"), level: dl < 0 ? "over" : dl <= 7 ? "soon" : "info", card: c, title: c.name + (dl < 0 ? " expired " + fmtDate(c.expiry, { plain: true }) : " expires " + (dl === 0 ? "today" : "in " + plural(dl, "day"))), body: dl < 0 ? "Renew it before your next outing." : "Renew it before it runs out?" }); }
    if (c.kind === "punch" && num(c.punches) !== null && num(c.punches) <= 2) out.push({ id: "punch-" + c.id + "-" + c.punches, at: parseD(t, "09:00"), level: num(c.punches) <= 0 ? "over" : "soon", card: c, title: c.name + ": " + plural(num(c.punches), c.punchWord || "visit") + " left", body: "Top up the card before it runs out." });
  });
  return out;
}
function cardApplies(c, a) { var pm = !!(c.place && a && a.place && a.place.name && a.place.name.toLowerCase().indexOf(c.place.toLowerCase()) >= 0);
  if (a && c.activityId === a.id) return true; if (c.place) return pm; return a ? (c.lockers || []).indexOf(a.locker) >= 0 : false; }
function usePunch(lid, a) { var used = []; S.wallet.cards.forEach(function (c) { if (c.kind !== "punch" || c.autoPunch === false || num(c.punches) === null) return; if (a ? !cardApplies(c, a) : (c.lockers || []).indexOf(lid) < 0) return; if (c.personId && a && a.personIds.indexOf(c.personId) < 0) return; c.punches = Math.max(0, num(c.punches) - 1); used.push({ id: c.id, name: c.name, left: c.punches }); }); return used; }

/* ---------- rentals & bookings ---------- */
var RENTAL_KINDS = { rental: "Gear rental", demo: "Demo", ice: "Ice time", lane: "Lane booking", lift: "Lift tickets", shuttle: "Shuttle", court: "Court booking", other: "Booking" };
function rentalTitle(r) { return (RENTAL_KINDS[r.kind] || "Booking") + (r.provider ? " · " + r.provider : ""); }
function rentalNudges(now) {
  now = now || NOW(); var out = [], t = ds(now);
  S.rentals.forEach(function (r) {
    var a = r.activityId ? act(r.activityId) : null, adate = r.date || (a ? (a.kind === "recurring" ? (upcoming(now, 60, function (x) { return x.id === a.id; })[0] || {}).date : a.date) : null);
    if (r.status === "tobook" && adate) { var by = addDays(adate, -(num(r.bookAhead) || 7)), dl = daysBetween(t, by);
      if (dl <= 3 && adate >= t) out.push({ id: "book-" + r.id + "-" + by, at: parseD(addDays(by, -3) < t ? t : addDays(by, -3), "09:00"), level: dl < 0 ? "over" : "soon", r: r, title: "Book " + (RENTAL_KINDS[r.kind] || "it").toLowerCase() + (a ? " for " + a.title : ""), body: (dl < 0 ? "It's " + plural(daysBetween(adate, t) * -1, "day") + " to go. Book today?" : "Book by " + fmtDate(by, { plain: true }) + (r.provider ? " with " + r.provider : "") + ".") + (r.phone ? " " + r.phone : "") }); }
    if (r.status === "booked" && r.pickupAt) { var pu = new Date(r.pickupAt), h = (pu - now) / 36e5;
      if (h <= 24 && h > -12) out.push({ id: "pick-" + r.id, at: new Date(pu.getTime() - 2 * 36e5), level: h < 0 ? "over" : "soon", r: r, title: "Pick up: " + rentalTitle(r) + " · " + fmtDate(ds(pu)) + " " + fmtTimeD(pu), body: (r.reservation ? "Reservation " + r.reservation + ". " : "") + (r.phone ? "Phone " + r.phone + "." : "") }); }
    if ((r.status === "picked" || (r.status === "booked" && !r.pickupAt)) && r.returnAt) { var rt = new Date(r.returnAt), h2 = (rt - now) / 36e5;
      if (h2 <= 24) out.push({ id: "ret-" + r.id, at: new Date(rt.getTime() - 3 * 36e5), level: h2 < 0 ? "over" : "soon", r: r, title: "Return " + rentalTitle(r) + (h2 < 0 ? " (overdue)" : " by " + fmtTimeD(rt)), body: (r.reservation ? "Reservation " + r.reservation + ". " : "") + "Return by " + fmtDate(ds(rt)) + " " + fmtTimeD(rt) + "." }); }
  });
  return out;
}

/* ---------- after rituals ---------- */
function ritualTime(at, end) {
  if (at.min !== undefined) return new Date(end.getTime() + at.min * 6e4);
  if (at.tonight) { var x = new Date(end), q = at.tonight.split(":").map(Number); x.setHours(q[0], q[1], 0, 0); return x < new Date(end.getTime() + 30 * 6e4) ? new Date(end.getTime() + 60 * 6e4) : x; }
  if (at.sameday) { var y = new Date(end.getTime() + 180 * 6e4), cap = new Date(end); cap.setHours(18, 0, 0, 0); return y > cap && cap > new Date(end.getTime() + 30 * 6e4) ? cap : y; }
  return end;
}
function startRituals(o) { // o: {activityId, logId, locker, gearIds, end, title}
  var end = o.end || NOW(), run = { id: uid(), activityId: o.activityId || "", logId: o.logId || "", title: o.title || "", locker: o.locker || "custom", gearIds: o.gearIds || [], endedAt: end.toISOString(), items: [] };
  if (o.cold) run.items.push({ key: "warmup", label: "Warm up gradually", hint: AFTER_DROP, dueAt: end.toISOString(), status: "open" });
  ritualsFor(run.locker).filter(function (x) { return x.on !== false; }).forEach(function (x) { run.items.push({ key: x.key, label: x.label, hint: x.hint, dueAt: ritualTime(x.at, end).toISOString(), status: "open", gear: !!x.gear, care: !!x.care }); });
  S.ritualRuns.unshift(run); if (S.ritualRuns.length > 60) S.ritualRuns.length = 60; return run;
}
function ritualsDue(now) { now = now || NOW(); var out = []; S.ritualRuns.forEach(function (run) { run.items.forEach(function (it) { if (it.status === "open" && new Date(it.dueAt) <= now && now - new Date(run.endedAt) < 30 * 36e5) out.push({ run: run, it: it }); }); }); return out; }
function ritualAct(runId, key, what, now) {
  now = now || NOW(); var run = S.ritualRuns.filter(function (r) { return r.id === runId; })[0]; if (!run) return null; var it = run.items.filter(function (i) { return i.key === key; })[0]; if (!it) return null;
  if (what === "snooze") { it.dueAt = new Date(now.getTime() + 30 * 6e4).toISOString(); it.snoozed = (it.snoozed || 0) + 1; return it; }
  it.status = what === "done" ? "done" : "skipped"; it.at = now.toISOString();
  run.gearIds.map(gear).filter(Boolean).forEach(function (g) {
    if (what === "done" && it.gear) gearHistory(g, "ritual", it.label + " after " + (run.title || "the activity"));
    if (what === "done" && it.care) g.care.forEach(function (c) { if (c.afterEach || (c.everyUse && c.everyUse <= 1)) logCareDone(g.id, c.id); });
    if (what === "skip" && it.care) { g.careFlag = { reason: "Skipped: " + it.label + " after " + (run.title || "the activity"), date: ds(now) }; gearHistory(g, "ritual", "Skipped " + it.label.toLowerCase()); }
  });
  return it;
}
function wrapUp(runId, text) { // each line becomes a fix-list entry; gear mood -> Needs care
  var run = S.ritualRuns.filter(function (r) { return r.id === runId; })[0], lines = String(text || "").split(/\n|;/).map(function (s) { return s.trim(); }).filter(Boolean), added = [];
  lines.forEach(function (l) { var gid = matchGear(l, run ? run.gearIds : []) || (run && run.gearIds[0]) || ""; var f = { id: uid(), gearId: gid, text: l, date: today(), done: false, shopId: "", serious: /broke|broken|crack|snapped|retire/i.test(l) }; S.fixes.push(f); added.push(f); var g = gear(gid); if (g) gearHistory(g, "fix", "To fix: " + l); });
  if (run) run.notes = text; return added;
}
function matchGear(text, ids) { var t = String(text).toLowerCase(), pool = (ids && ids.length ? ids.map(gear) : S.gear).filter(Boolean), hit = null;
  pool.forEach(function (g) { if (hit) return; [g.name, g.type, g.model].forEach(function (w) { if (w && w.length > 2 && t.indexOf(String(w).toLowerCase().split(" ")[0]) >= 0) hit = g.id; }); });
  if (!hit) pool.forEach(function (g) { if (!hit && /skate|lace|blade/.test(t) && /skate/i.test(g.type)) hit = g.id; if (!hit && /chain|brake|tyre|tire|spoke/.test(t) && isBikeType(g.type)) hit = g.id; if (!hit && /shoe|sole/.test(t) && /shoe/i.test(g.type)) hit = g.id; });
  return hit; }
function fixDone(fid) { var f = S.fixes.filter(function (x) { return x.id === fid; })[0]; if (!f) return; f.done = true; f.doneAt = today(); var g = gear(f.gearId); if (g) gearHistory(g, "fix", "Fixed: " + f.text); }

/* ---------- shops ---------- */
function shop(id) { return S.shops.filter(function (s) { return s.id === id; })[0] || null; }
function shopNudges(now) {
  now = now || NOW(); var out = [];
  S.gear.forEach(function (g) { if (g.gone) return; g.care.forEach(function (c) { if (!c.shopId || !c.everyDays) return; var i = careInfo(g, c, now); if (i.daysLeft === null || i.daysLeft > 45) return; var sh = shop(c.shopId);
    out.push({ id: "shop-" + c.id + "-" + i.dueDate, g: g, c: c, shop: sh, title: g.name + ": " + c.name + (i.daysLeft <= 0 ? " is due" : " due in " + MON[parseD(i.dueDate).getMonth()]), body: (sh ? sh.name + " books up. " : "") + "Call this week?" }); }); });
  upcoming(now, 30, function (a) { return a.kind === "race"; }).forEach(function (o) { var dl = daysBetween(ds(now), o.date);
    o.a.gearIds.map(gear).filter(Boolean).forEach(function (g) { var li = lifeInfo(g); if (!li) return; var willUse = num(o.a.distance) ? toGearUnit(num(o.a.distance), S.settings.dist, g.unit) : 0; var weekly = 25;
      if (li.left - willUse - weekly * dl / 7 <= 0 || li.state !== "ok") out.push({ id: "order-" + g.id + "-" + o.date, g: g, race: o.a, title: o.a.title + " in " + plural(dl, "day"), body: "Order the next " + (g.model || g.name) + " now to break them in. " + g.name + " has " + meterText(g, Math.max(0, li.left)) + " left." }); }); });
  return out.filter(function (x) { return !S.dismissed[x.id]; });
}

/* ---------- consumables + the shopping list that fills itself ---------- */
function stockItem(id) { return S.stock.filter(function (s) { return s.id === id; })[0] || null; }
function useStock(lid, durMin, personId) { var used = []; S.stock.forEach(function (s) { if ((s.lockers || []).indexOf(lid) < 0) return; if (s.personId && personId && s.personId !== personId) return;
  var n = num(s.perActivity) || 0; if (s.perHour) n += Math.floor((durMin || 0) / 60) * num(s.perHour); if (!n) return; var before = num(s.count) || 0; s.count = Math.max(0, before - n); used.push({ id: s.id, name: s.name, used: before - s.count, left: s.count }); }); return used; }
function shoppingAuto(now) {
  now = now || NOW(); var out = [];
  S.stock.forEach(function (s) { var c = num(s.count) || 0, m = num(s.min) || 0; if (c <= m) { var k = "stock-" + s.id + "-" + c; if (!S.autoDone[k]) out.push({ id: k, auto: true, name: s.name, qty: Math.max(1, (num(s.full) || m + 1) - c), store: s.store || "Anywhere", reason: c + " left (keep " + (m + 1) + "+)", stockId: s.id, forPersonId: s.personId || "" }); } });
  S.gear.forEach(function (g) { if (g.gone) return; var li = lifeInfo(g); if (li && li.state !== "ok") { var k = "life-" + g.id + "-" + Math.floor(g.meter / (g.life || 1)); if (!S.autoDone[k]) out.push({ id: k, auto: true, name: "Next " + (g.model || g.name) + (g.size ? ", size " + g.size : ""), qty: 1, store: storeFor(g), reason: li.text, gearId: g.id, forPersonId: g.personId !== (me() || {}).id ? g.personId : "" }); }
    g.parts.forEach(function (p) { var pi = partInfo(g, p, now); if (pi.state === "ok") return; var k = "part-" + p.id + "-" + (p.at || 0) + "-" + (p.date || ""); if (!S.autoDone[k]) out.push({ id: k, auto: true, name: p.name + " for " + g.name, qty: 1, store: storeFor(g), reason: pi.text, gearId: g.id, partId: p.id }); }); });
  shopNudges(now).filter(function (n) { return n.race; }).forEach(function (n) { var k = "race-" + n.id; if (!S.autoDone[k]) out.push({ id: k, auto: true, name: "Next " + (n.g.model || n.g.name) + (n.g.size ? ", size " + n.g.size : ""), qty: 1, store: storeFor(n.g), reason: n.title, gearId: n.g.id }); });
  var seen = {}; return out.filter(function (x) { var k = (x.gearId || "") + x.name; if (seen[k]) return false; seen[k] = 1; return true; });
}
function storeFor(g) { var sid = ""; g.care.forEach(function (c) { if (c.shopId && !sid) sid = c.shopId; }); var sh = shop(sid) || S.shops.filter(function (s) { return (s.lockers || []).indexOf(g.locker) >= 0; })[0]; return sh ? sh.name : locker(g.locker).name + " shop"; }
function shoppingAll(now) { var man = S.shopping.filter(function (x) { return !x.bought; }), ids = {}; man.forEach(function (x) { if (x.stockId) ids[x.stockId] = 1; if (x.gearId) ids["g" + x.gearId] = 1; });
  return man.concat(shoppingAuto(now).filter(function (x) { return !(x.stockId && ids[x.stockId]) && !(x.gearId && !x.partId && ids["g" + x.gearId]); })); }
function shoppingGroups(now) { var g = {}; shoppingAll(now).forEach(function (x) { var k = x.forPersonId && person(x.forPersonId) && person(x.forPersonId).role !== "me" ? "For " + personName(x.forPersonId) : (x.store || "Anywhere"); (g[k] = g[k] || []).push(x); });
  return Object.keys(g).sort(function (a, b) { return (/^For /.test(a) ? 0 : 1) - (/^For /.test(b) ? 0 : 1) || a.localeCompare(b); }).map(function (k) { return { store: k, items: g[k] }; }); }
function addShopping(o) { var it = { id: uid(), name: o.name, qty: num(o.qty) || 1, store: o.store || "", reason: o.reason || "", forPersonId: o.forPersonId || "", stockId: o.stockId || "", gearId: o.gearId || "", bought: false, added: NOW().toISOString(), from: o.from || "" };
  var dup = S.shopping.filter(function (x) { return !x.bought && x.name.toLowerCase() === it.name.toLowerCase() && x.forPersonId === it.forPersonId; })[0]; if (dup) return dup; S.shopping.push(it); return it; }
function markBought(id, now) {
  var it = S.shopping.filter(function (x) { return x.id === id; })[0] || shoppingAuto(now).filter(function (x) { return x.id === id; })[0]; if (!it) return null;
  if (it.auto) S.autoDone[it.id] = today(); else { it.bought = true; it.boughtAt = today(); }
  if (it.stockId) { var s = stockItem(it.stockId); if (s) s.count = (num(s.count) || 0) + (num(it.qty) || 1); }
  if (it.partId) { var g = gear(it.gearId); var p = g && g.parts.filter(function (q) { return q.id === it.partId; })[0]; if (p) { p.ordered = today(); gearHistory(g, "shop", "Bought: " + p.name); } }
  return it;
}
function shoppingText(now) { return "Shopping list (" + APP_NAME + ")\n" + shoppingGroups(now).map(function (g) { return "\n" + g.store.toUpperCase() + "\n" + g.items.map(function (i) { return "☐ " + i.name + (i.qty > 1 ? " ×" + i.qty : "") + (i.reason ? " (" + i.reason + ")" : ""); }).join("\n"); }).join("\n"); }

/* ---------- crew ---------- */
function crew(id) { return S.crews.filter(function (c) { return c.id === id; })[0] || null; }
function whoseTurn(c) { var names = (c.members || []).map(function (m) { return m.name; }).concat([(me() || {}).name || "Me"]), counts = {}, last = {};
  names.forEach(function (n) { counts[n] = 0; last[n] = ""; }); (c.ledger || []).forEach(function (l) { if (counts[l.who] === undefined) return; counts[l.who]++; if (l.date > last[l.who]) last[l.who] = l.date; });
  return names.slice().sort(function (a, b) { return counts[a] - counts[b] || (last[a] < last[b] ? -1 : last[a] > last[b] ? 1 : 0); })[0]; }
function locLink(lat, lon) { return "https://maps.google.com/?q=" + r5(lat) + "," + r5(lon); }
function r5(n) { return Math.round(n * 1e5) / 1e5; }

/* ---------- solo check-in ---------- */
function startCheckin(o) { S.checkin = { id: uid(), backBy: o.backBy, contactName: o.contactName || "", phone: o.phone || "", note: o.note || "", startedAt: NOW().toISOString(), closed: false }; return S.checkin; }
function checkinState(now) { var c = S.checkin; if (!c || c.closed) return null; var ms = new Date(c.backBy) - (now || NOW()); return { c: c, overdue: ms < 0, minsLeft: Math.round(ms / 6e4) }; }
function checkinText(c, loc) { return "This is " + ((S.wallet.emergency.name) || (me() || {}).name || "me") + ". I'm out" + (c.note ? " (" + c.note + ")" : "") + " and planned to be back by " + fmtTimeD(new Date(c.backBy)) + ". I haven't checked in yet." + (loc ? " Last location: " + locLink(loc.lat, loc.lon) : "") + " Please call me" + (c.phone ? "" : "") + ". (Sent from " + APP_NAME + ")"; }

/* ---------- beacon / SOS ---------- */
var BEACONS = { nature: "Nature break, back in 5 min.", flat: "Flat. Fixing it, no help needed yet.", mech: "Mechanical. I've stopped.", pickup: "I need a pickup.", sos: "SOS. I need help now." };
function emergencyText() { var e = S.wallet.emergency, b = []; if (e.name) b.push("Name: " + e.name); if (e.allergies) b.push("Allergies: " + e.allergies); if (e.meds) b.push("Meds: " + e.meds); if (e.blood) b.push("Blood type: " + e.blood); if (e.contactName) b.push("Emergency contact: " + e.contactName + (e.contactPhone ? " " + e.contactPhone : "")); return b.join(". "); }
function beaconText(kind, loc, withCard) { var t = BEACONS[kind] || kind; return t + (loc ? " Location: " + locLink(loc.lat, loc.lon) : " (location not available)") + (kind === "sos" && withCard && emergencyText() ? "\n" + emergencyText() : "") + "\n" + APP_NAME; }

/* ---------- The Warren (local only in v0.1) ---------- */
var WARREN_STATUS = { sale: "For sale", swap: "For swap", free: "Free to a good home" };
function listingText(g) {
  var w = g.warren || {}, b = [];
  b.push((WARREN_STATUS[w.status] || "For sale").toUpperCase() + " · " + g.name + (g.brand || g.model ? " (" + [g.brand, g.model].filter(Boolean).join(" ") + ")" : ""));
  if (g.size) b.push("Size: " + g.size);
  b.push("Condition: " + (w.condition || "Good") + (w.status === "sale" && w.price ? " · Price: " + w.price : w.status === "swap" && w.price ? " · Swap for: " + w.price : ""));
  if (g.meter) b.push("On the meter: " + meterText(g) + ", logged in " + APP_NAME + (g.createdAt ? " since " + MON[parseD(g.createdAt).getMonth()] + " " + parseD(g.createdAt).getFullYear() : "") + ".");
  var care = g.history.filter(function (h) { return h.kind === "care"; })[0]; if (care) b.push("Last care: " + care.text + " (" + fmtDate(care.date, { plain: true }) + ").");
  if (g.serial && w.showSerial) b.push("Serial: " + g.serial);
  if (w.note) b.push(w.note);
  b.push("Listed from " + WARREN_NAME + " in " + APP_NAME + ". " + SIGN_OFF);
  return b.join("\n");
}
function wantedText(w) { return "WANTED · " + w.name + (w.size ? ", size " + w.size : "") + (w.maxPrice ? " · up to " + w.maxPrice : "") + (w.note ? "\n" + w.note : "") + "\nPosted from " + WARREN_NAME + " in " + APP_NAME + "."; }

/* ---------- seasons + extras ---------- */
function seasonNudges(now) {
  now = now || NOW(); var m = now.getMonth() + (S.settings.hemisphere === "south" ? 6 : 0); m = m % 12; var y = now.getFullYear(), out = [], has = function (l) { return S.gear.some(function (g) { return g.locker === l && !g.gone; }); };
  if ((m === 10 || m === 11) && has("ride")) out.push({ id: "season-winterise-" + y, title: "Winter's here. Winterise the bikes you're resting?", body: "Clean, lube, tyres to storage pressure, batteries out of lights." });
  if ((m === 3 || m === 4) && has("snow")) out.push({ id: "season-storagewax-" + y, title: "Season's winding down. Storage wax on the skis?", body: "Thick coat, don't scrape, store dry." });
  if ((m === 2 || m === 3) && has("ride")) out.push({ id: "season-spring-" + y, title: "Spring: book a service before the season?", body: "Shops book up in April." });
  if ((m === 9 || m === 10) && has("snow")) out.push({ id: "season-snowprep-" + y, title: "Snow's coming. Tune and wax before day one?", body: "Check bindings and boots too." });
  return out.filter(function (x) { return !S.dismissed[x.id]; });
}

/* ---------- people sharing: schedule links + signals (no server) ---------- */
function b64uEnc(s) { var b = new TextEncoder().encode(s), bin = ""; for (var i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]); return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function b64uDec(s) { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }
function appUrl() { try { return location.origin + location.pathname; } catch (e) { return "https://gearbunny.app/"; } }
function packAct(a) { return { id: a.id, t: a.title, l: a.locker, k: a.kind, d: a.date, tm: a.time, ds: a.days, u: a.until, m: a.durationMin, b: a.bag, tr: a.travel, tv: a.travelMin, pl: a.place ? { name: a.place.name, lat: a.place.lat, lon: a.place.lon } : null, r: a.race ? { bib: a.race.bib, wave: a.race.wave, startTime: a.race.startTime } : null, n: a.notes || "" }; }
function unpackAct(x, pid, src) { return { id: x.id, title: x.t, locker: x.l, kind: x.k, date: x.d, time: x.tm, days: x.ds || [], until: x.u || "", durationMin: x.m || 60, bag: x.b || "", travel: x.tr || "home", travelMin: x.tv || 0, place: x.pl || null, race: x.r || null, notes: x.n || "", personIds: [pid], gearIds: [], fuel: {}, src: src }; }
function scheduleFor(pid) { return S.activities.filter(function (a) { return a.personIds.indexOf(pid) >= 0; }); }
function joinPayload(pid) {
  var p = person(pid), m = me(); if (!p) return null; S.shareVersions[pid] = (S.shareVersions[pid] || 0) + 1;
  var acts = scheduleFor(pid), lids = {}; acts.forEach(function (a) { lids[a.locker] = 1; }); (p.lockers || []).forEach(function (l) { lids[l] = 1; });
  var kits = {}; Object.keys(lids).forEach(function (l) { kits[l] = { bags: kitOf(l).bags, after: kitOf(l).after }; });
  var stock = S.stock.filter(function (s) { return s.personId === pid; }).map(function (s) { return { id: s.id, name: s.name, count: s.count, lockers: s.lockers }; });
  var team = S.teams.filter(function (t) { return (t.roster || []).some(function (r) { return r.personId === pid; }); })[0];
  return { t: "join", v: S.shareVersions[pid], at: NOW().toISOString(), app: APP_NAME, from: { name: m ? m.name : "Parent", phone: (m && m.phone) || S.wallet.emergency.contactPhone || "" },
    person: { id: p.id, name: p.name, lockers: p.lockers, sizes: p.sizes || {} }, team: team ? { id: team.id, name: team.name } : null, acts: acts.map(packAct), kits: kits, stock: stock, gear: gearOf(pid).map(function (g) { return { id: g.id, name: g.name, type: g.type, locker: g.locker, size: g.size }; }) };
}
function joinLink(pid, update) { var pl = joinPayload(pid); if (!pl) return null; if (update) pl.update = true; return { url: appUrl() + "#/join/" + b64uEnc(JSON.stringify(pl)), payload: pl }; }
function joinText(pl, url) { return (pl.update ? "Update to " : "") + pl.person.name + "'s " + (pl.team ? pl.team.name + " " : "") + "schedule from " + pl.from.name + ": " + plural(pl.acts.length, "activity", "activities") + " with bags and leave-by times. Open on " + pl.person.name + "'s phone to add it to " + APP_NAME + ":\n" + url; }
function validSharedId(id) { return typeof id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(id); }
function validateJoinPayload(pl) {
  function lockerIds(xs) { return Array.isArray(xs) && xs.every(function (id) { return LOCKERS.some(function (l) { return l.id === id; }); }); }
  function shortText(s, max) { return typeof s === "string" && s.length <= max; }
  function textList(xs, maxItems, maxText) { return Array.isArray(xs) && xs.length <= maxItems && xs.every(function (s) { return shortText(s, maxText); }); }
  function optionalText(s, max) { return s == null || shortText(s, max); }
  function validPlace(p) { return p == null || (typeof p === "object" && shortText(p.name || "", 160) &&
    (p.lat == null || (Number.isFinite(p.lat) && p.lat >= -90 && p.lat <= 90)) &&
    (p.lon == null || (Number.isFinite(p.lon) && p.lon >= -180 && p.lon <= 180))); }
  function validRace(r) { return r == null || (typeof r === "object" && optionalText(r.bib, 80) && optionalText(r.wave, 80) && optionalText(r.startTime, 20)); }
  function validKit(k) {
    if (!k || typeof k !== "object" || !k.bags || typeof k.bags !== "object" || !textList(k.after || [], 100, 200)) return false;
    var names = Object.keys(k.bags); return names.length <= 100 && names.every(function (name) { return shortText(name, 100) && textList(k.bags[name], 100, 200); });
  }
  function validAct(x) {
    return !!x && typeof x === "object" && validSharedId(x.id) && shortText(x.t, 120) &&
      LOCKERS.some(function (l) { return l.id === x.l; }) && shortText(x.k, 32) &&
      optionalText(x.d, 10) && (!x.d || /^\d{4}-\d{2}-\d{2}$/.test(x.d)) &&
      optionalText(x.tm, 5) && (!x.tm || /^\d{2}:\d{2}$/.test(x.tm)) &&
      (x.ds == null || (Array.isArray(x.ds) && x.ds.length <= 7 && x.ds.every(function (d) { return Number.isInteger(d) && d >= 0 && d <= 6; }))) &&
      optionalText(x.u, 10) && (!x.u || /^\d{4}-\d{2}-\d{2}$/.test(x.u)) &&
      (x.m == null || (Number.isFinite(Number(x.m)) && Number(x.m) >= 0 && Number(x.m) <= 1440)) &&
      optionalText(x.b, 100) && optionalText(x.tr, 20) &&
      (x.tv == null || (Number.isFinite(Number(x.tv)) && Number(x.tv) >= 0 && Number(x.tv) <= 1440)) &&
      validPlace(x.pl) && validRace(x.r) && optionalText(x.n, 2000);
  }
  if (!pl || pl.t !== "join" || !Number.isSafeInteger(pl.v) || pl.v < 1 || !pl.person ||
      !validSharedId(pl.person.id) || !shortText(pl.person.name, 120) ||
      !lockerIds(pl.person.lockers || []) || !pl.person.sizes || typeof pl.person.sizes !== "object" ||
      !pl.from || !shortText(pl.from.name, 120) || !optionalText(pl.from.phone, 80) ||
      (pl.team != null && (!pl.team || !validSharedId(pl.team.id) || !shortText(pl.team.name, 120))) ||
      !Array.isArray(pl.acts) || pl.acts.length > 500 || !pl.kits || typeof pl.kits !== "object" ||
      !Array.isArray(pl.stock || []) || pl.stock.length > 500 || !Array.isArray(pl.gear || []) || pl.gear.length > 500) return false;
  if (!pl.acts.every(validAct)) return false;
  if (!pl.stock.every(function (x) { return x && validSharedId(x.id) && shortText(x.name, 160) &&
    typeof x.count === "number" && Number.isFinite(x.count) && x.count >= 0 && lockerIds(x.lockers || []); })) return false;
  if (!pl.gear.every(function (x) { return x && validSharedId(x.id) && shortText(x.name, 160) && shortText(x.type, 80) &&
    LOCKERS.some(function (l) { return l.id === x.locker; }) && optionalText(x.size, 80); })) return false;
  return Object.keys(pl.kits).every(function (id) { return LOCKERS.some(function (l) { return l.id === id; }) && validKit(pl.kits[id]); });
}
function readPayload(b64) { try { var pl = JSON.parse(b64uDec(b64)); return pl && pl.t === "join" && !validateJoinPayload(pl) ? null : pl; } catch (e) { return null; } }
function applyJoin(pl) {
  if (!validateJoinPayload(pl)) return { ok: false, msg: "This link isn't a valid " + APP_NAME + " schedule." };
  var stockCollision = (pl.stock || []).some(function (s) { var existing = stockItem(s.id); return existing && existing.personId !== pl.person.id; });
  if (stockCollision) return { ok: false, msg: "This schedule conflicts with an existing stock item." };
  var p = person(pl.person.id), had = S.shareVersions["in:" + pl.person.id] || 0;
  if (p && pl.v <= had) return { ok: false, older: true, msg: "You already have this version (or newer) of " + pl.person.name + "'s schedule." };
  if (!p) { p = addPerson({ id: pl.person.id, name: pl.person.name, role: "kid", lockers: pl.person.lockers || [], origin: "joined" }); }
  p.name = pl.person.name; p.lockers = pl.person.lockers || p.lockers; p.sizes = pl.person.sizes || p.sizes; p.parent = pl.from; p.origin = p.origin === "local" ? "local" : "joined";
  S.activities = S.activities.filter(function (a) { return a.src !== "join:" + p.id; });
  pl.acts.forEach(function (x) { var existing = act(x.id); if (existing && existing.src !== "join:" + p.id) return; S.activities.push(unpackAct(x, p.id, "join:" + p.id)); });
  Object.keys(pl.kits || {}).forEach(function (l) { var k = kitOf(l); if (pl.kits[l].bags) k.bags = pl.kits[l].bags; if (pl.kits[l].after) k.after = pl.kits[l].after; });
  var incomingStockIds = (pl.stock || []).map(function (s) { return s.id; });
  S.stock = S.stock.filter(function (s) { return s.personId !== p.id || incomingStockIds.indexOf(s.id) >= 0; });
  (pl.stock || []).forEach(function (s) { var e = stockItem(s.id); if (e) { e.name = s.name; e.count = s.count; e.lockers = s.lockers || []; } else S.stock.push({ id: s.id, name: s.name, count: s.count, min: 0, lockers: s.lockers || [], personId: p.id, store: "" }); });
  (pl.gear || []).forEach(function (g) { if (!gear(g.id)) addGear({ id: g.id, name: g.name, type: g.type, locker: g.locker, size: g.size, personId: p.id, useTemplate: false }); });
  if (!S.people.some(function (x) { return x.role === "me"; })) S.activePerson = p.id;
  if (!S.setupDone) { S.setupDone = true; S.activePerson = p.id; }
  S.shareVersions["in:" + p.id] = pl.v; return { ok: true, person: p, count: pl.acts.length, updated: had > 0 };
}
function signalPayload(kind, o) { o = o || {}; var p = person(o.personId) || active(); return { t: "sig", id: uid(), p: p.id, n: p.name, k: kind, a: o.activityId || "", d: o.date || "", need: o.need || "", s: o.stockId || "", g: o.gearId || "", gn: o.gearName || "", txt: o.text || "", at: NOW().toISOString() }; }
function signalLine(pl) {
  var a = pl.a ? act(pl.a) : null, what = a ? " · " + a.title + (pl.d ? " " + fmtDate(pl.d, { plain: true }) + " " + fmtTime(a.time) : "") : "";
  var s = SIGNALS[pl.k] || { line: pl.k };
  if (pl.k === "need") return pl.n + " needs: " + (pl.need || pl.txt) + what;
  if (pl.k === "broke") return pl.n + ": gear broke" + (pl.gn ? " (" + pl.gn + ")" : "") + (pl.txt ? ": " + pl.txt : "") + what;
  return pl.n + ": " + s.line + (pl.k === "packed" || pl.k === "done" || pl.k === "confirm" ? " ✓" : "") + what + (pl.txt ? " · " + pl.txt : "");
}
function signalLink(pl) { return appUrl() + "#/signal/" + b64uEnc(JSON.stringify(pl)); }
function signalMessage(pl) { return signalLine(pl) + "\n" + "(" + APP_NAME + ": tap to log it) " + signalLink(pl); }
function applySignal(pl, now) {
  if (!pl || pl.t !== "sig") return { ok: false, msg: "This isn't a " + APP_NAME + " signal." };
  if (S.signals.some(function (x) { return x.id === pl.id; })) return { ok: true, dup: true, msg: "Already logged." };
  var pid = person(pl.p) ? pl.p : (S.people.filter(function (x) { return x.name === pl.n; })[0] || {}).id || pl.p;
  var sig = { id: pl.id, at: pl.at || NOW().toISOString(), loggedAt: (now || NOW()).toISOString(), personId: pid, name: pl.n, kind: pl.k, activityId: pl.a, date: pl.d, need: pl.need, text: pl.txt, line: signalLine(pl), effects: [] };
  var a = pl.a ? act(pl.a) : null;
  if (pl.k === "packed" && a && pl.d) { bagItems(a).forEach(function (i) { toggleCheck(a.id, pl.d, i.key, true); }); S.checks[occKey(a.id, pl.d)]["packed:" + pid] = true; sig.effects.push("Bag marked packed"); }
  if (pl.k === "done" && a && pl.d) { S.done[occKey(a.id, pl.d) + ":" + pid] = true; sig.effects.push("Marked done"); }
  if (pl.k === "confirm" && a && pl.d) { S.checks[occKey(a.id, pl.d)] = S.checks[occKey(a.id, pl.d)] || {}; S.checks[occKey(a.id, pl.d)]["confirm:" + pid] = true; sig.effects.push("Confirmed"); }
  if (pl.k === "need") { var st = pl.s ? stockItem(pl.s) : null; addShopping({ name: st ? st.name : (pl.need || pl.txt || "Something"), forPersonId: pid, stockId: st ? st.id : "", reason: "Asked " + fmtDate(ds(new Date(sig.at))), from: "signal" }); sig.effects.push("Added to the shopping list"); }
  if (pl.k === "broke") { var g = pl.g ? gear(pl.g) : null; if (!g && pl.gn) g = S.gear.filter(function (x) { return x.name === pl.gn && x.personId === pid; })[0]; var f = { id: uid(), gearId: g ? g.id : "", text: (pl.n + ": " + (pl.gn ? pl.gn + " " : "") + (pl.txt || "broke")).trim(), date: today(), done: false, serious: false }; S.fixes.push(f); if (g) { g.careFlag = { reason: "Broke: " + (pl.txt || "reported by " + pl.n), date: today() }; gearHistory(g, "fix", f.text); } sig.effects.push(g ? g.name + " set to Needs care" : "Added to the fix list"); }
  S.signals.unshift(sig); if (S.signals.length > 200) S.signals.length = 200; return { ok: true, sig: sig };
}
function latestSignal(pid) { return S.signals.filter(function (s) { return s.personId === pid; })[0] || null; }
function openNeeds(pid) { return S.shopping.filter(function (x) { return !x.bought && x.forPersonId === pid; }); }
function nudgeText(pid, now) { var p = person(pid), o = nextFor(pid, now); if (!o) return "Hi " + p.name + ", nothing planned right now. " + SIGN_OFF; var bp = bagProgress(o.a, o.date);
  return "Hi " + p.name + ", " + o.a.title + " is " + fmtDateL(o.date) + " at " + fmtTime(o.a.time) + ". " + (bp.total ? (bp.name ? bp.name + " bag: " : "Bag: ") + bp.done + " of " + bp.total + " packed. " : "") + "Leave by " + fmtTimeD(leaveBy(o.a, o.date)) + ". Tap Packed in " + APP_NAME + " when you're ready. " + SIGN_OFF; }

/* teams: roster, confirmations, kit and snack rota */
function team(id) { return S.teams.filter(function (t) { return t.id === id; })[0] || null; }
function rosterStatus(t, a, date) { var chk = S.checks[occKey(a.id, date)] || {}; return (t.roster || []).map(function (r) { var pid = r.personId || r.id; var sig = S.signals.filter(function (s) { return s.personId === pid && s.activityId === a.id && s.date === date; })[0];
  return { r: r, confirmed: !!(chk["confirm:" + pid] || chk["packed:" + pid] || (sig && /confirm|packed|onmyway/.test(sig.kind))), packed: !!chk["packed:" + pid], last: sig || null }; }); }
function snackTurn(t, offset) { var r = t.snack && t.snack.order && t.snack.order.length ? t.snack.order : (t.roster || []).map(function (x) { return x.name; }); if (!r.length) return ""; var i = ((t.snack && t.snack.idx) || 0) + (offset || 0); return r[((i % r.length) + r.length) % r.length]; }
function snackDone(t, date) { t.snack = t.snack || { order: (t.roster || []).map(function (x) { return x.name; }), idx: 0, log: [] }; if (!t.snack.order.length) t.snack.order = (t.roster || []).map(function (x) { return x.name; }); var who = snackTurn(t); t.snack.log.unshift({ date: date || today(), who: who }); t.snack.idx = (t.snack.idx + 1) % Math.max(1, t.snack.order.length); return who; }
function snackSkip(t) { t.snack.idx = (t.snack.idx + 1) % Math.max(1, t.snack.order.length); return snackTurn(t); }

/* ---------- calendar (.ics) ---------- */
function icsEsc(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/[,;]/g, function (c) { return "\\" + c; }).replace(/\n/g, "\\n"); }
function icsDT(d) { return d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + "T" + p2(d.getHours()) + p2(d.getMinutes()) + "00"; }
var ICS_DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
function icsEvent(a) {
  var st = parseD(a.date, a.time), en = new Date(st.getTime() + (a.durationMin || 60) * 6e4), who = a.personIds.map(personName).filter(Boolean).join(", "), h = a.alertHours || S.settings.nightBeforeHours || 12;
  var L = ["BEGIN:VEVENT", "UID:gb-" + a.id + "@gearbunny", "DTSTAMP:" + NOW().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z", "DTSTART:" + icsDT(st), "DTEND:" + icsDT(en), "SUMMARY:" + icsEsc(a.title + (who && S.people.length > 1 ? " (" + who + ")" : "")),
    "DESCRIPTION:" + icsEsc((a.bag ? "Bag: " + bagFor(a) + ". " : "") + "Leave by " + fmtTimeD(leaveBy(a, a.date)) + ". Night-before checklist in " + APP_NAME + "." + (a.race && a.race.bib ? " Bib " + a.race.bib + "." : ""))];
  if (a.place && a.place.name) L.push("LOCATION:" + icsEsc(a.place.name));
  if (a.kind === "recurring" && a.days && a.days.length) L.push("RRULE:FREQ=WEEKLY;BYDAY=" + a.days.map(function (d) { return ICS_DAYS[d]; }).join(",") + (a.until ? ";UNTIL=" + a.until.replace(/-/g, "") + "T235959" : ""));
  L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc("Night before: " + a.title), "TRIGGER:-PT" + h + "H", "END:VALARM");
  L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc("Leave soon: " + a.title), "TRIGGER:-PT" + (S.settings.morningMins || 90) + "M", "END:VALARM", "END:VEVENT");
  return L;
}
function icsRental(r) { var L = []; [["pick", r.pickupAt, "Pick up"], ["ret", r.returnAt, "Return"]].forEach(function (x) { if (!x[1]) return; var d = new Date(x[1]); L.push("BEGIN:VEVENT", "UID:gb-" + x[0] + "-" + r.id + "@gearbunny", "DTSTAMP:" + NOW().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z", "DTSTART:" + icsDT(d), "DTEND:" + icsDT(new Date(d.getTime() + 30 * 6e4)), "SUMMARY:" + icsEsc(x[2] + ": " + rentalTitle(r)), "DESCRIPTION:" + icsEsc((r.reservation ? "Reservation " + r.reservation + ". " : "") + (r.phone ? "Phone " + r.phone : "")), "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(x[2]), "TRIGGER:-PT2H", "END:VALARM", "END:VEVENT"); }); return L; }
function icsCalendar(acts, rentals) { var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//" + APP_NAME + "//Plan//EN", "CALSCALE:GREGORIAN"]; acts.forEach(function (a) { L = L.concat(icsEvent(a)); }); (rentals || []).forEach(function (r) { L = L.concat(icsRental(r)); }); L.push("END:VCALENDAR"); return L.join("\r\n"); }

/* ---------- Gear Book (printable HTML) ---------- */
function gearBookHtml(g, photos) {
  photos = photos || {}; var p = person(g.personId), rows = function (pairs) { return "<table>" + pairs.filter(function (x) { return x[1]; }).map(function (x) { return "<tr><td>" + esc(x[0]) + "</td><td>" + esc(x[1]) + "</td></tr>"; }).join("") + "</table>"; };
  var img = g.photoId && photos[g.photoId] ? '<img class="mp" src="' + photos[g.photoId] + '" alt="">' : "";
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(g.name) + ' · Gear Book</title><style>body{font:15px/1.45 system-ui,sans-serif;color:#1B2638;max-width:820px;margin:24px auto;padding:0 18px}h1{margin:0;font-size:28px}h2{font-size:17px;border-bottom:3px solid #D6F24B;padding-bottom:3px;margin-top:24px}table{width:100%;border-collapse:collapse}td{padding:5px 6px;border-bottom:1px solid #ddd;vertical-align:top}td:first-child{width:34%;color:#555}.brand{font-weight:800;letter-spacing:.2em;font-size:12px}img.mp{float:right;width:160px;height:160px;object-fit:cover;border-radius:10px}.th img{width:140px;margin:4px;border-radius:6px}.n{color:#666;font-size:13px}@media print{button{display:none}}</style></head><body>' +
    (typeof tileIcon === "function" ? '<div style="float:left;margin:0 14px 8px 0">' + tileIcon(gearIconName(g), 64, "", (typeof ACCENTS !== "undefined" ? ACCENTS[accent()].hex : "#FF3D9A")) + "</div>" : "") + '<div class="brand">' + esc(APP_NAME.toUpperCase()) + ' · GEAR BOOK</div><button onclick="print()">Print or save as PDF</button>' + img + '<h1>' + esc(g.name) + '</h1><p>' + esc([g.brand, g.model, g.size ? "size " + g.size : ""].filter(Boolean).join(" · ")) + (p ? "<br>Owner: " + esc(p.name) : "") + '</p>' +
    '<h2>Identity</h2>' + rows([["Type", g.type], ["Serial number", g.serial], ["Bought", g.purchased], ["Price", g.price], ["Warranty ends", g.warrantyEnd], ["Meter", meterText(g)], ["Life", g.life ? meterText(g, g.life) : ""]]) +
    (g.systems ? '<h2>Systems</h2>' + rows([["Frame and fork", g.systems.frame], ["Groupset", g.systems.groupset], ["Wheels and tyres", g.systems.wheels], ["Cockpit", g.systems.cockpit], ["Contact points", g.systems.contact]]) : "") +
    (g.parts.length ? '<h2>Parts</h2><table>' + g.parts.map(function (x) { return "<tr><td>" + esc(x.name) + "</td><td>" + esc(partInfo(g, x).text || "") + (x.note ? " · " + esc(x.note) : "") + "</td></tr>"; }).join("") + "</table>" : "") +
    (g.care.length ? '<h2>Care plan</h2><table>' + g.care.map(function (c) { return "<tr><td>" + esc(c.name) + "</td><td>" + esc(careEvery(g, c)) + " · last " + esc(fmtDate(c.lastDate, { plain: true })) + "</td></tr>"; }).join("") + "</table>" : "") +
    (g.setups.length ? '<h2>Setups</h2><table>' + g.setups.map(function (s) { return "<tr><td>" + esc(s.name) + "</td><td>" + esc(s.value) + "</td></tr>"; }).join("") + "</table>" : "") +
    (g.bodyNotes.length ? '<h2>Body notes</h2><p class="n">Notes only, not medical advice.</p><table>' + g.bodyNotes.map(function (b) { return "<tr><td>" + esc(b.date) + "</td><td>" + esc(b.text) + "</td></tr>"; }).join("") + "</table>" : "") +
    '<h2>History</h2><table>' + g.history.slice(0, 200).map(function (h) { return "<tr><td>" + esc(h.date) + "</td><td>" + esc(h.text) + "</td></tr>"; }).join("") + "</table>" +
    (g.receipts.length ? '<h2>Receipts</h2><div class="th">' + g.receipts.map(function (id) { return photos[id] ? '<img src="' + photos[id] + '" alt="Receipt">' : ""; }).join("") + "</div>" : "") +
    '<p class="n">Made with ' + esc(APP_NAME) + ' on ' + esc(fmtDate(today(), { plain: true })) + '. Records stay on the owner\'s phone.</p></body></html>';
}

/* ---------- backup: ZIP (store-only) + JSON, restore ---------- */
var CRC = null;
function crc32(u) { if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } var x = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) x = CRC[(x ^ u[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; }
function utf8(s) { return new TextEncoder().encode(s); }
function dataUrlBytes(d) { var b = atob(String(d).split(",")[1] || ""), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function zipBytes(files) {
  var parts = [], central = [], off = 0, now = NOW(), dt = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)), dd = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate());
  function h(n, len) { var a = []; for (var i = 0; i < len; i++) { a.push(n & 255); n = n >>> 8; } return a; }
  files.forEach(function (f) { var name = utf8(f.name), data = typeof f.data === "string" ? utf8(f.data) : f.data, c = crc32(data);
    var local = [0x50, 0x4b, 3, 4].concat(h(20, 2), h(0x0800, 2), h(0, 2), h(dt, 2), h(dd, 2), h(c, 4), h(data.length, 4), h(data.length, 4), h(name.length, 2), h(0, 2));
    parts.push(new Uint8Array(local), name, data);
    central.push(new Uint8Array([0x50, 0x4b, 1, 2].concat(h(20, 2), h(20, 2), h(0x0800, 2), h(0, 2), h(dt, 2), h(dd, 2), h(c, 4), h(data.length, 4), h(data.length, 4), h(name.length, 2), h(0, 2), h(0, 2), h(0, 2), h(0, 2), h(0, 4), h(off, 4))), name);
    off += local.length + name.length + data.length; });
  var csize = central.reduce(function (a, x) { return a + x.length; }, 0);
  var all = parts.concat(central, [new Uint8Array([0x50, 0x4b, 5, 6].concat(h(0, 2), h(0, 2), h(files.length, 2), h(files.length, 2), h(csize, 4), h(off, 4), h(0, 2)))]);
  var total = all.reduce(function (a, x) { return a + x.length; }, 0), out = new Uint8Array(total), p = 0; all.forEach(function (x) { out.set(x, p); p += x.length; }); return out;
}
function inflateRaw(u) { if (typeof DecompressionStream === "undefined") return Promise.reject(new Error("compressed")); var ds2 = new DecompressionStream("deflate-raw"); var w = ds2.writable.getWriter(); w.write(u); w.close(); return new Response(ds2.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
function unzip(u) { // store-only and deflate ZIPs (a phone may re-zip with compression)
  var dv = new DataView(u.buffer, u.byteOffset, u.byteLength), dec = new TextDecoder(), out = {}, jobs = [];
  var eocd = -1; for (var i = u.length - 22; i >= Math.max(0, u.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return Promise.reject(new Error("not a zip"));
  var n = dv.getUint16(eocd + 10, true), cd = dv.getUint32(eocd + 16, true);
  for (var k = 0; k < n; k++) { if (dv.getUint32(cd, true) !== 0x02014b50) break; var method = dv.getUint16(cd + 10, true), csz = dv.getUint32(cd + 20, true), nl = dv.getUint16(cd + 28, true), xl = dv.getUint16(cd + 30, true), cl = dv.getUint16(cd + 32, true), lo = dv.getUint32(cd + 42, true);
    var name = dec.decode(u.subarray(cd + 46, cd + 46 + nl)), lnl = dv.getUint16(lo + 26, true), lxl = dv.getUint16(lo + 28, true), start = lo + 30 + lnl + lxl, data = u.subarray(start, start + csz);
    (function (name, method, data) { if (method === 0) out[name] = data; else if (method === 8) jobs.push(inflateRaw(data).then(function (d) { out[name] = d; })); })(name, method, data);
    cd += 46 + nl + xl + cl; }
  return Promise.all(jobs).then(function () { return out; });
}
function backupObject() { var o = clone(S); delete o.live; o.wx = {}; o.marine = {}; o.exportedAt = NOW().toISOString(); o.app = APP_NAME + " " + BUILD; return o; }
function csvCell(v) { v = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function csv(rows) { return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n"); }
function slugName(s) { return String(s || "item").replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, "-") || "item"; }
function archiveFiles(photos) {
  photos = photos || []; var pm = {}; photos.forEach(function (p) { pm[p.id] = p.data; });
  var files = [{ name: "README.txt", data: APP_NAME + " records, exported " + NOW().toISOString() + "\r\n\r\nEverything " + APP_NAME + " knows lives in gear-bunny-backup.json. To restore: Settings > Backup > Restore, and pick this ZIP (or the JSON).\r\nThe CSV files open in Excel or Google Sheets. gear-book/ has a printable page per item. photos/ has your photos.\r\n" },
    { name: "gear-bunny-backup.json", data: JSON.stringify(backupObject(), null, 1) },
    { name: "gear.csv", data: csv([["Name", "Owner", "Locker", "Type", "Brand", "Model", "Size", "Serial", "Meter", "Unit", "Life", "Mood", "Bought", "Warranty ends"]].concat(S.gear.map(function (g) { return [g.name, personName(g.personId), locker(g.locker).name, g.type, g.brand, g.model, g.size, g.serial, g.meter, g.unit, g.life || "", MOODS[moodOf(g).code].label, g.purchased, g.warrantyEnd]; }))) },
    { name: "activity-log.csv", data: csv([["Date", "Activity", "Locker", "Distance", "Unit", "Minutes", "Gear", "Who", "Notes"]].concat(S.logs.map(function (l) { return [l.date, l.title, locker(l.locker).name, l.distance || "", l.unit, l.durationMin, l.gearIds.map(function (id) { return (gear(id) || {}).name; }).join("; "), personName(l.personId), l.notes]; }))) },
    { name: "plan.csv", data: csv([["Activity", "Who", "Kind", "Date", "Time", "Days", "Place", "Bag"]].concat(S.activities.map(function (a) { return [a.title, a.personIds.map(personName).join("; "), a.kind, a.date, a.time, (a.days || []).map(function (d) { return DOW[d]; }).join(" "), a.place ? a.place.name : "", a.bag]; }))) },
    { name: "shopping-and-stock.csv", data: csv([["Item", "Count / qty", "Store", "Reason", "For"]].concat(S.stock.map(function (s) { return [s.name, s.count, s.store, "stock (min " + (s.min || 0) + ")", personName(s.personId)]; }), shoppingAll().map(function (i) { return [i.name, i.qty, i.store, i.reason, personName(i.forPersonId)]; }))) },
    { name: "plan.ics", data: icsCalendar(S.activities, S.rentals) }];
  S.gear.forEach(function (g) { files.push({ name: "gear-book/" + slugName(g.name) + "-" + g.id + ".html", data: gearBookHtml(g, pm) }); });
  photos.forEach(function (p) { if (p.data) files.push({ name: "photos/" + p.id + ".jpg", data: dataUrlBytes(p.data) }); });
  return files;
}
function restoreObject(o) { if (!o || typeof o !== "object") throw new Error("not a backup"); if (o.machines && !o.gear) throw new Error("garage"); if (!o.gear || !o.people) throw new Error("not a backup"); S = migrate(o); S.setupDone = true; if (!save()) throw new Error("This device could not save the restored records."); return S; }
function restoreZipBytes(u) { return unzip(u).then(function (files) { var key = Object.keys(files).filter(function (n) { return /gear-bunny-backup\.json$/.test(n); })[0]; if (!key) throw new Error("no backup in zip");
  var o = JSON.parse(new TextDecoder().decode(files[key])), photos = []; Object.keys(files).forEach(function (n) { var m = n.match(/photos\/([A-Za-z0-9_-]+)\.jpg$/); if (m) photos.push({ id: m[1], data: "data:image/jpeg;base64," + bytesB64(files[n]) }); });
  restoreObject(o); return { state: S, photos: photos }; }); }
function bytesB64(b) { var s = ""; for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); }

/* ---------- import bicycles from a Garage Bunny backup ---------- */
function gbBikes(o) { return (o && o.machines || []).filter(function (m) { return /bicycle|bike/i.test(m.type || ""); }); }
function importGarageBikes(o, personId) {
  if (!o || !o.machines) throw new Error("This isn't a Garage Bunny backup.");
  var bikes = gbBikes(o), added = [], skipped = 0, pid = personId || (me() || {}).id;
  bikes.forEach(function (m) {
    var gid = "gb-" + m.id; if (gear(gid)) { skipped++; return; }
    var name = m.nickname || [m.make, m.model].filter(Boolean).join(" ") || "Bike";
    var g = addGear({ id: gid, personId: pid, locker: "ride", type: /gravel/i.test(m.model || "") ? "Gravel bike" : /mountain|mtb/i.test(m.model || "") ? "Mountain bike" : "Road bike", name: name, brand: m.make || "", model: [m.year, m.model].filter(Boolean).join(" "), meter: num(m.odometer) || 0, notes: (m.notes || "") + (m.personality ? "\nPersonality: " + m.personality : ""), useTemplate: true, unit: m.unit === "km" ? "km" : "mi" });
    g.importedFrom = "Garage Bunny"; g.pronouns = m.pronouns || ""; g.serial = m.vin || m.serial || "";
    (m.config || []).forEach(function (c) { var k = /frame|fork/i.test(c.system) ? "frame" : /group|drivetrain|gear/i.test(c.system) ? "groupset" : /wheel|tyre|tire/i.test(c.system) ? "wheels" : /bar|stem|cockpit/i.test(c.system) ? "cockpit" : /saddle|pedal|contact/i.test(c.system) ? "contact" : null; if (k) g.systems[k] = (g.systems[k] ? g.systems[k] + "; " : "") + c.value; else g.notes += "\n" + c.system + ": " + c.value; });
    var sch = (o.schedules || []).filter(function (s) { return s.machineId === m.id; });
    if (sch.length) { g.care = sch.map(function (s) { return { id: uid(), name: String(s.name || "Care").replace(/\s*\(sample interval\)/, ""), everyUse: num(s.everyMiles) || null, everyDays: num(s.everyMonths) ? Math.round(num(s.everyMonths) * 30.4) : null, lastUse: num(s.lastOdo) || 0, lastDate: s.lastDate || today(), shopId: "" }; }); }
    (o.entries || []).filter(function (e) { return e.machineId === m.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).forEach(function (e) { g.history.push({ id: uid(), date: e.date || "", kind: e.kind || "record", text: (e.title || e.kind || "Record") + (e.odometer ? " at " + e.odometer + " " + g.unit : "") + (e.vendor ? " · " + e.vendor : "") + (e.notes ? " · " + e.notes : "") + (e.cost ? " · " + e.cost : "") }); });
    gearHistory(g, "import", "Imported from Garage Bunny (" + plural(g.history.length, "record") + ")");
    if (m.photoId || m.photo) g.gbPhoto = m.photoId || m.photo;
    added.push(g);
  });
  var lk = person(pid); if (lk && lk.lockers.indexOf("ride") < 0 && added.length) lk.lockers.push("ride");
  return { added: added, skipped: skipped, total: bikes.length };
}
function readGarageFile(bytes) { // JSON or ZIP from Garage Bunny
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return unzip(bytes).then(function (files) { var key = Object.keys(files).filter(function (n) { return /garage-bunny-backup\.json$|go-garage.*\.json$|\.json$/.test(n) && !/gear-bunny/.test(n); })[0]; if (!key) throw new Error("No Garage Bunny backup inside this ZIP."); var txt = new TextDecoder().decode(files[key]); return { o: JSON.parse(txt), files: files }; });
  var t = new TextDecoder().decode(bytes); if (/^\s*GBENC|"enc"\s*:/.test(t.slice(0, 200))) return Promise.reject(new Error("This backup is password-protected. Export an unprotected backup from Garage Bunny first.")); return Promise.resolve({ o: JSON.parse(t), files: null });
}
