/* Gear Bunny · sample shed for ER. Every number here is illustrative. Dates are relative to today, so every mood shows. */
"use strict";
function sampleData() {
  S = blankState(); S.sample = true; S.setupDone = true;
  var t = today(), d = function (n) { return addDays(t, n); };
  var nextDow = function (dow) { var x = parseD(t).getDay(), k = (dow - x + 7) % 7; return d(k === 0 ? 7 : k); };
  var er = addPerson({ id: "me", name: "ER", role: "me", lockers: ["ride", "run", "waves", "swim", "snow"], phone: "" });
  var maya = addPerson({ id: "maya", name: "Maya", role: "kid", lockers: ["ice", "field"], sizes: { skates: "Jr 4", shoe: "Youth 4", helmet: "S" } });
  S.activePerson = er.id;
  S.settings.home = { name: "Home (sample: Seattle)", lat: 47.61, lon: -122.33 };
  S.wallet.emergency = { name: "ER Brown", contactName: "Jen", contactPhone: "+1 206 555 0142", allergies: "None known", meds: "None", blood: "O+", notes: "Sample card: replace with your own details." };

  var shopBike = { id: "corner", name: "Corner Bike Shop", phone: "+1 206 555 0101", site: "https://example.com/corner", lockers: ["ride"], notes: "Ask for Luis" };
  var shopRun = { id: "runhub", name: "Run Hub", phone: "+1 206 555 0102", site: "", lockers: ["run"] };
  var shopSkate = { id: "proskate", name: "Pro Skate (sharpening)", phone: "+1 206 555 0103", site: "", lockers: ["ice"] };
  var shopSurf = { id: "surfshack", name: "Surf Shack", phone: "+1 206 555 0104", site: "", lockers: ["waves"] };
  S.shops = [shopBike, shopRun, shopSkate, shopSurf];

  function careSet(g, name, lastUseAgo, lastDaysAgo, shop) { var c = g.care.filter(function (x) { return x.name === name; })[0]; if (!c) return; if (lastUseAgo !== null) c.lastUse = r1(g.meter - lastUseAgo); if (lastDaysAgo !== null) c.lastDate = d(-lastDaysAgo); if (shop) c.shopId = shop; }
  var gravel = addGear({ id: "gravel", personId: er.id, locker: "ride", type: "Gravel bike", name: "Gravel bike", brand: "Canyon", model: "Grizl CF SL 7", size: "M", meter: 2412, serial: "WC1234567 (sample)", purchased: "2024-03-02", price: "$2,899", warrantyEnd: "2029-03-02" });
  gravel.systems = { frame: "Carbon frame, 2x fork mounts", groupset: "GRX 2x11", wheels: "DT Swiss G1800, 40 mm tubeless", cockpit: "Flared drop bar 42 cm", contact: "Fizik saddle, SPD pedals" };
  careSet(gravel, "Lube chain", 138, 9); careSet(gravel, "Tubeless sealant", null, 70); careSet(gravel, "Check brake pads", 120, 30); careSet(gravel, "Shop overhaul", null, 365 - 120, "corner");
  gravel.parts.forEach(function (p) { if (p.name === "Chain") p.at = 462; if (p.name === "Tyres") p.at = 1100; if (p.name === "Sealant") p.date = d(-70); });
  gravel.setups = [{ id: "s1", name: "Dry gravel", value: "32/34 psi, 40 mm tyres", when: { surface: ["gravel"], wet: false } }, { id: "s2", name: "Mud", value: "28/30 psi, mud tyres", when: { surface: ["gravel", "trail"], wet: true } }, { id: "s3", name: "Road", value: "40/42 psi", when: { surface: ["road"] } }];
  gearHistory(gravel, "care", "Shop overhaul at Corner Bike Shop", d(-245));
  var rain = addGear({ id: "rainbike", personId: er.id, locker: "ride", type: "Rain bike", name: "Rain bike", brand: "Kona", model: "Rove", size: "56", meter: 3180 });
  rain.setups = [{ id: "s4", name: "Wet road", value: "70/75 psi, full mudguards", when: { surface: ["road"], wet: true } }];
  careSet(rain, "Lube chain", 40, 5);
  var race = addGear({ id: "racebike", personId: er.id, locker: "ride", type: "Road bike", name: "Road race bike", brand: "Specialized", model: "Tarmac SL7", size: "56", meter: 5120 });
  race.mood = { code: "rest", note: "Resting till March", until: addDays(t, 90) };
  var peg = addGear({ id: "pegasus", personId: er.id, locker: "run", type: "Road shoes", name: "Pegasus 41", brand: "Nike", model: "Pegasus 41", size: "10", meter: 412, life: 450, purchased: d(-160) });
  var goat = addGear({ id: "speedgoat", personId: er.id, locker: "run", type: "Trail shoes", name: "Speedgoat 6", brand: "Hoka", model: "Speedgoat 6", size: "10", meter: 180, life: 400 });
  goat.setups = [{ id: "s5", name: "Trail", value: "Speedgoat, gaiters on", when: { surface: ["trail"] } }];
  peg.setups = [{ id: "s6", name: "Road", value: "Pegasus, double knot", when: { surface: ["road", "track"] } }];
  var skates = addGear({ id: "mayaskates", personId: maya.id, locker: "ice", type: "Hockey skates", name: "Maya's skates", brand: "Bauer", model: "Vapor X4", size: "Jr 4", meter: 46.5 });
  careSet(skates, "Sharpen skates", 10.5, 12, "proskate"); careSet(skates, "Dry blades and air the bag", null, 1);
  var cleats = addGear({ id: "mayacleats", personId: maya.id, locker: "field", type: "Cleats", name: "Maya's cleats", brand: "Adidas", model: "Copa", size: "Youth 3", meter: 31 }); cleats.outgrown = true;
  var board = addGear({ id: "board", personId: er.id, locker: "waves", type: "Surfboard", name: "Surfboard 6'2\"", brand: "Firewire", model: "Seaside", size: "6'2\"", meter: 64 });
  careSet(board, "Re-wax", 3, 20);
  S.fixes.push({ id: "fx1", gearId: "board", text: "Ding on the rail", date: d(-6), done: false, shopId: "surfshack", serious: true });
  var suit = addGear({ id: "wetsuit", personId: er.id, locker: "waves", type: "Wetsuit", name: "Wetsuit 4/3", brand: "O'Neill", model: "Hyperfreak", size: "L", meter: 52 });
  var pump = addGear({ id: "pump", personId: er.id, locker: "ride", type: "Other", name: "Floor pump", brand: "Lezyne", model: "Classic", useTemplate: false }); pump.unit = "sessions"; pump.lent = { to: "Dan", date: d(-12) };
  var skis = addGear({ id: "skis", personId: er.id, locker: "snow", type: "Skis", name: "All-mountain skis", brand: "Blizzard", model: "Brahma 88", size: "177", meter: 4 });
  careSet(skis, "Wax", 4, 300); careSet(skis, "Edge tune", 4, 300);

  [["phone", "Phone", "Pixel 9", 0], ["shokz", "Headphones", "Shokz OpenRun", 2], ["fenix", "Watch", "Garmin Forerunner", 3], ["edge", "Bike computer", "Garmin Edge 840", 4], ["hrm", "HR strap", "Garmin HRM-Pro", 40],
   ["frontlight", "Front light", "Lezyne front light", 9], ["varia", "Radar", "Garmin Varia radar + tail light", 9], ["headlamp", "Headlamp", "Petzl headlamp", 20], ["di2", "E-shifting battery", "Di2 battery", 12], ["gopro", "Action cam", "GoPro", 30], ["bank", "Power bank", "Anker power bank", 25]]
    .forEach(function (x) { addChargeable({ id: x[0], personId: er.id, kind: x[1], name: x[2], lastCharged: d(-x[3]) }); });
  gear("varia").forLockers = ["ride"];
  S.crews = [{ id: "satcrew", name: "Saturday Loop crew", members: [{ id: "dan", name: "Dan", phone: "+1 206 555 0111" }, { id: "priya", name: "Priya", phone: "+1 206 555 0112" }, { id: "sam", name: "Sam", phone: "+1 206 555 0113" }],
    rally: { name: "Corner Café", time: "07:15", lat: 47.62, lon: -122.32 }, ledger: [{ date: d(-28), who: "Sam" }, { date: d(-21), who: "Dan" }, { date: d(-14), who: "ER" }, { date: d(-7), who: "Dan" }],
    kit: [{ item: "Floor pump", who: "Dan" }, { item: "First aid kit", who: "Priya" }, { item: "Car for the sag", who: "Sam" }, { item: "Spare tube (700c)", who: "ER" }] }];

  var tomorrow = d(1);
  addActivity({ id: "easyrun", title: "Easy run · river trail", locker: "run", kind: "oneoff", date: tomorrow, time: "06:45", durationMin: 50, distance: 5.5, gearIds: ["pegasus"], surface: "road", personIds: [er.id], place: { name: "River trail (sample)", lat: 47.65, lon: -122.3 } });
  addActivity({ id: "satloop", title: "Saturday Loop", locker: "ride", kind: "recurring", date: d(-60), days: [6], time: "07:30", durationMin: 180, distance: 42, surface: "gravel", gearIds: ["gravel"], crewId: "satcrew", personIds: [er.id], place: { name: "Corner Café (sample)", lat: 47.62, lon: -122.32 }, fuel: { gels: 4 } });
  addActivity({ id: "half", title: "Lakeside Half Marathon", locker: "run", kind: "race", date: d(14), time: "08:00", durationMin: 120, distance: 13.1, surface: "road", gearIds: ["pegasus"], travel: "drive", travelMin: 35, personIds: [er.id], place: { name: "Lakeside Park (sample)", lat: 47.68, lon: -122.25 },
    race: { confirmation: "LHM-20931 (sample)", feePaid: true, bib: "1432", wave: "B", startTime: "08:12", pickupDate: d(13), pickupPlace: "Run Hub", notes: "Bag drop closes 7:40" } });
  addActivity({ id: "skiday", title: "Ski day at Crystal", locker: "snow", kind: "oneoff", date: d(9), time: "08:30", durationMin: 360, gearIds: ["skis"], travel: "drive", travelMin: 120, personIds: [er.id], place: { name: "Crystal Mountain (sample)", lat: 46.93, lon: -121.5 }, travelList: "skibag" });
  addActivity({ id: "poolswim", title: "Lap swim", locker: "swim", kind: "recurring", date: d(-30), days: [3], time: "06:30", durationMin: 45, personIds: [er.id], place: { name: "Community pool (sample)" } });
  addActivity({ id: "hockeyprac", title: "Hockey practice", locker: "ice", kind: "recurring", date: d(-40), days: [2, 4], time: "17:30", durationMin: 75, gearIds: ["mayaskates"], bag: "Practice", travel: "drive", travelMin: 20, personIds: [maya.id], teamId: "ravens", place: { name: "Rink (sample)", lat: 47.6, lon: -122.2 } });
  addActivity({ id: "hockeygame", title: "Ravens vs. Hawks", locker: "ice", kind: "oneoff", date: nextDow(6), time: "09:00", durationMin: 90, gearIds: ["mayaskates"], bag: "Game day", travel: "drive", travelMin: 25, personIds: [maya.id], teamId: "ravens", place: { name: "Rink (sample)", lat: 47.6, lon: -122.2 } });

  S.teams = [{ id: "ravens", name: "Ravens U12", locker: "ice", coach: "Coach Kim", roster: [{ id: "r-maya", name: "Maya", personId: "maya" }, { id: "r-leo", name: "Leo", phone: "" }, { id: "r-ava", name: "Ava", phone: "" }, { id: "r-noah", name: "Noah", phone: "" }],
    kit: [{ item: "First aid kit", who: "Coach Kim" }, { item: "Pucks", who: "Leo" }, { item: "Cones", who: "Ava" }, { item: "Water jug", who: "Maya" }],
    snack: { order: ["Maya", "Leo", "Ava", "Noah"], idx: 1, log: [{ date: d(-7), who: "Maya" }] } }];

  S.wallet.cards = [
    { id: "pool", kind: "punch", name: "Pool punch card", number: "P-5581", punches: 3, punchWord: "swim", lockers: ["swim"], place: "pool", expiry: d(80), autoPunch: true },
    { id: "discover", kind: "pass", name: "Trail parking pass", number: "DP-22-0912", expiry: d(20), lockers: ["ride", "run", "mountain"] },
    { id: "season", kind: "pass", name: "Crystal season pass", number: "CM-778812", expiry: d(140), lockers: ["snow"] },
    { id: "cash", kind: "cash", name: "Café money ($10) for the coffee stop", lockers: ["ride"] },
    { id: "rink", kind: "membership", name: "Rink membership (Maya)", number: "R-1201", expiry: d(5), lockers: ["ice"], personId: maya.id }
  ];
  S.rentals = [
    { id: "lift", kind: "lift", provider: "Crystal Mountain", reservation: "", phone: "+1 360 555 0120", activityId: "skiday", bookAhead: 7, status: "tobook", pickupAt: "", returnAt: "", notes: "Season pass covers ER; this is for a friend's ticket" },
    { id: "demo", kind: "demo", provider: "Crystal Rentals", reservation: "CR-4417", phone: "+1 360 555 0121", activityId: "skiday", bookAhead: 7, status: "booked", pickupAt: d(9) + "T08:00", returnAt: d(9) + "T16:00", notes: "Demo skis to compare" },
    { id: "lane", kind: "lane", provider: "Community pool", reservation: "L-88", phone: "", activityId: "", date: d(3), status: "booked", pickupAt: d(3) + "T06:30", returnAt: "" }
  ];
  S.stock = [
    { id: "gels", name: "Gels", count: 3, min: 4, full: 12, perActivity: 0, perHour: 1, lockers: ["ride", "run"], store: "Run Hub" },
    { id: "drinkmix", name: "Drink mix (servings)", count: 9, min: 4, full: 20, perActivity: 1, lockers: ["ride"], store: "Corner Bike Shop" },
    { id: "sealant", name: "Tubeless sealant (bottle)", count: 1, min: 0, full: 2, lockers: [], store: "Corner Bike Shop" },
    { id: "co2", name: "CO2 cartridges", count: 2, min: 1, full: 4, lockers: [], store: "Corner Bike Shop" },
    { id: "tubes", name: "Spare tubes 700c", count: 1, min: 1, full: 3, lockers: [], store: "Corner Bike Shop" },
    { id: "wax", name: "Surf wax", count: 2, min: 0, full: 3, lockers: [], store: "Surf Shack" },
    { id: "sunscreen", name: "Sunscreen", count: 1, min: 0, full: 2, lockers: [], store: "Grocery" },
    { id: "chamois", name: "Chamois cream", count: 1, min: 0, full: 2, lockers: [], store: "Corner Bike Shop" },
    { id: "tape", name: "Hockey tape", count: 0, min: 1, full: 4, perActivity: 0, lockers: ["ice"], store: "Pro Skate (sharpening)", personId: maya.id },
    { id: "snacks", name: "Snack bars (Maya)", count: 4, min: 2, full: 10, perActivity: 1, lockers: ["ice", "field"], store: "Grocery", personId: maya.id }
  ];
  S.shopping = [{ id: "sh1", name: "Oats and bananas", qty: 1, store: "Grocery", reason: "Breakfast before the Loop", bought: false, forPersonId: "" }];
  S.wanted = [{ id: "w1", name: "Hockey skates for Maya", size: "Jr 5", maxPrice: "$80", note: "She's growing out of Jr 4 by spring", locker: "ice" }];
  board.warren = null; cleats.warren = { status: "swap", price: "Cleats a size up", condition: "Good", note: "Outgrown, two seasons left in them" };
  peg.bodyNotes = [{ date: d(-20), text: "Left knee a bit sore after 10 mi in these. Felt fine in the Speedgoats." }];

  S.lists = [
    { id: "satlist", name: "Saturday Loop", members: [{ name: "Dan", phone: "+1 206 555 0111" }, { name: "Priya", phone: "+1 206 555 0112" }, { name: "Sam", phone: "+1 206 555 0113" }] },
    { id: "hockeyparents", name: "Maya's hockey parents", members: [{ name: "Leo's dad (Tom)", phone: "+1 206 555 0131" }, { name: "Ava's mum (Rita)", phone: "+1 206 555 0132" }, { name: "Noah's mum (Kate)", phone: "+1 206 555 0133" }] },
    { id: "swimsquad", name: "Swim squad", members: [{ name: "Priya", phone: "+1 206 555 0112" }, { name: "Lou", phone: "+1 206 555 0141" }] }];
  S.teams[0].roster[1].phone = "+1 206 555 0131"; S.teams[0].roster[1].parentName = "Tom"; S.teams[0].roster[2].phone = "+1 206 555 0132"; S.teams[0].roster[2].parentName = "Rita"; S.teams[0].roster[3].phone = "+1 206 555 0133"; S.teams[0].roster[3].parentName = "Kate";
  S.spots = [{ id: "alki", name: "Alki Beach", lat: 47.58, lon: -122.41, lastF: 53, at: new Date(parseD(d(-3), "07:00")).toISOString() }];
  addActivity({ id: "owswim", title: "Open-water swim · Alki", locker: "swim", kind: "oneoff", date: d(4), time: "07:00", durationMin: 40, gearIds: ["wetsuit"], openWater: true, spotId: "alki", travel: "drive", travelMin: 15, personIds: [er.id], place: { name: "Alki Beach (sample)", lat: 47.58, lon: -122.41 } });
  act("owswim").openWater = true; act("owswim").spotId = "alki";
  suit.locker = "waves";
  // Saturday Loop route (illustrative): a rough 42-mile loop drawn from a few waypoints, with elevation
  var wp = [[47.620, -122.320, 40], [47.660, -122.300, 70], [47.700, -122.280, 120], [47.745, -122.250, 210], [47.770, -122.200, 160], [47.760, -122.140, 90], [47.720, -122.110, 140], [47.680, -122.120, 260], [47.650, -122.170, 120], [47.630, -122.230, 60], [47.620, -122.290, 30], [47.620, -122.320, 40]], tr = [];
  for (var i = 0; i < wp.length - 1; i++) for (var j = 0; j < 20; j++) { var f = j / 20; tr.push([wp[i][0] + (wp[i + 1][0] - wp[i][0]) * f, wp[i][1] + (wp[i + 1][1] - wp[i][1]) * f, Math.round(wp[i][2] + (wp[i + 1][2] - wp[i][2]) * f)]); }
  tr.push(wp[wp.length - 1]); tr = tr.map(function (p) { return [47.62 + (p[0] - 47.62) * 1.34, -122.32 + (p[1] + 122.32) * 1.34, p[2]]; });
  var loop = addRoute({ id: "satroute", name: "Saturday Loop (sample)", locker: "ride", surface: "gravel", source: "gpx", points: tr, notes: "Illustrative route drawn for the sample shed." });
  addPoi(loop, { kind: "rally", name: "Corner Café", lat: 47.620, lon: -122.320, time: "07:15", note: "Roll at 7:45" });
  poiAtIndex(loop, 70, "regroup", "Top of the climb"); loop.pois[loop.pois.length - 1].note = "Regroup, 2 min";
  var cIdx = 0, cm = cumMiles(loop.points); for (var q = 0; q < cm.length; q++) { if (cm[q] >= loop.distMi * 28 / 42) { cIdx = q; break; } }
  poiAtIndex(loop, cIdx, "coffee", "Coffee at the bakery"); poiAtIndex(loop, loop.points.length - 1, "finish", "Corner Café");
  var sl = act("satloop"); sl.routeId = "satroute"; sl.rollOut = "07:45"; sl.pace = "Social pace (16–17 mph), no-drop."; sl.distance = loop.distMi;
  var past = d(-1);
  S.logs = [{ id: "l1", activityId: "satloop", title: "Saturday Loop", locker: "ride", date: d(-7), distance: 41.2, unit: "mi", durationMin: 175, gearIds: ["gravel"], notes: "", personId: er.id }];
  S.signals = [{ id: "sg0", at: new Date(parseD(past, "19:40")).toISOString(), loggedAt: new Date(parseD(past, "19:45")).toISOString(), personId: maya.id, name: "Maya", kind: "need", need: "Hockey tape", line: "Maya needs: Hockey tape", effects: ["Added to the shopping list"] }];
  S.shopping.push({ id: "sh2", name: "Hockey tape", qty: 1, store: "Pro Skate (sharpening)", reason: "Maya asked", forPersonId: maya.id, stockId: "tape", bought: false });
  return S;
}
