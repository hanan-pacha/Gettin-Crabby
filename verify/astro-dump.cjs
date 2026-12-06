// Check 2, part 1: dump the page's own sun, moon, clock and season calculations so astro.py can
// compare them with independent implementations (astral, PyEphem, Python zoneinfo, the regulation text).
const { openSite, ymdList, save } = require("./lib.cjs");
// Reference points for the bay outline, reviewed by hand against a map: [name, lat, lon, inside the bays or the waters east of them?]
// Dungeness can't be taken in San Francisco or San Pablo Bay (14 CCR §29.85(b)(1)), and the page doesn't forecast anywhere inside them.
const PROBES = [
  ["Crissy Field East Beach", 37.8050, -122.4560, 1], ["Torpedo Wharf", 37.8075, -122.4700, 1], ["Aquatic Park Pier", 37.8085, -122.4245, 1], ["Fort Mason", 37.8065, -122.4310, 1],
  ["Pier 7", 37.7985, -122.3975, 1], ["Candlestick Point", 37.7120, -122.3810, 1], ["Heron's Head Park", 37.7390, -122.3770, 1], ["Coyote Point", 37.5900, -122.3150, 1],
  ["China Camp State Park", 38.0010, -122.4620, 1], ["McNears Beach", 37.9950, -122.4520, 1], ["Elephant Rock Pier", 37.8720, -122.4600, 1], ["Ayala Cove", 37.8680, -122.4350, 1],
  ["Point Molate Beach", 37.9450, -122.4180, 1], ["Keller Beach", 37.9130, -122.3850, 1], ["Point Isabel", 37.8990, -122.3220, 1], ["Cesar Chavez Park", 37.8710, -122.3200, 1],
  ["Middle Harbor Shoreline Park", 37.8040, -122.3220, 1], ["Crown Memorial State Beach", 37.7620, -122.2620, 1], ["San Leandro Marina", 37.6960, -122.1920, 1], ["Dumbarton Pier", 37.5050, -122.1180, 1],
  ["Fort Point", 37.8063, -122.4659, 1], ["Fort Baker", 37.8467, -122.4770, 1], ["Paradise Beach", 37.8917, -122.4430, 1], ["Berkeley Marina", 37.8650, -122.3070, 1],
  ["Point Pinole Shoreline", 38.0150, -122.3630, 1], ["Alameda Shoreline", 37.7720, -122.3003, 1],
  ["Napa", 38.2975, -122.2869, 1], ["Petaluma", 38.2324, -122.6367, 1], ["Novato", 38.1074, -122.5697, 1], ["Benicia", 38.0494, -122.1586, 1], ["Martinez", 38.0194, -122.1341, 1], ["Antioch", 38.0049, -121.8058, 1],
  // Pacific side of the Golden Gate, the open coast, and the legal bays (Tomales, Humboldt, Bodega, Pillar Point): all outside.
  ["Baker Beach", 37.7936, -122.4836, 0], ["China Beach", 37.7880, -122.4910, 0], ["Mile Rock Beach", 37.7860, -122.5060, 0], ["Kirby Cove", 37.8270, -122.4900, 0], ["Rodeo Beach", 37.8320, -122.5370, 0],
  ["Ocean Beach", 37.7594, -122.5107, 0], ["Muir Beach", 37.8600, -122.5770, 0], ["Stinson Beach", 37.9000, -122.6440, 0], ["Bolinas Beach", 37.9070, -122.6830, 0],
  ["Drakes Beach", 38.0287, -122.9628, 0], ["Limantour Beach", 38.0270, -122.8820, 0], ["Marshall (Tomales Bay)", 38.1617, -122.8930, 0], ["Heart's Desire Beach", 38.1310, -122.8930, 0],
  ["Lawson's Landing", 38.2283, -122.9770, 0], ["Bodega Bay", 38.3083, -123.0550, 0], ["Woodley Island (Humboldt Bay)", 40.8067, -124.1670, 0], ["Pillar Point Harbor", 37.5025, -122.4822, 0],
  ["Capitola Wharf", 36.9720, -121.9520, 0], ["Crescent City Harbor", 41.7456, -124.1840, 0],
];
(async () => {
  const site = await openSite();
  const days = ymdList("2026-11-01", "2027-12-31");
  const seasonDays = ymdList("2026-10-01", "2029-12-31");
  const out = await site.page.evaluate(({ days, seasonDays, PROBES }) => {
    const sp = ymd => ymd.split("-").map(Number);
    const sun = STATIONS.map(s => ({ name: s.name, lat: s.lat, lon: s.lon,
      days: days.map(d => { const [y, m, dd] = sp(d); const r = sunTimes(y, m, dd, s.lat, s.lon); return [d, r.rise, r.set]; }) }));
    const noon = days.map(d => { const [y, m, dd] = sp(d); const t = zoned(y, m, dd, 12, "America/Los_Angeles"), a = zoned(y, m, dd, 0, "America/Los_Angeles"), n = new Date(Date.UTC(y, m - 1, dd + 1)); const b = zoned(n.getUTCFullYear(), n.getUTCMonth() + 1, n.getUTCDate(), 0, "America/Los_Angeles"); const mo = moon(t, a, b); return [d, t, mo.k, mo.name]; });
    const midnights = days.map(d => { const [y, m, dd] = sp(d); return [d, zoned(y, m, dd, 0, "America/Los_Angeles")]; });
    const season = STATIONS.map(s => ({ name: s.name, lat: s.lat, group: s.group,
      open: seasonDays.map(d => { const [y, m, dd] = sp(d); const r = seasonOf(s, y, m, dd); return r.open ? 1 : 0; }) }));
    const regions = STATIONS.map(s => ({ name: s.name, group: s.group, computed: regionOf(s.lat, s.lon), bay: inBayWaters(s.lat, s.lon) }));
    const places = LOCAL_PLACES.map(p => ({ name: p.name, lat: p.lat, lon: p.lon, region: regionOf(p.lat, p.lon), bay: inBayWaters(p.lat, p.lon) }));
    const probes = PROBES.map(([name, lat, lon, expect]) => ({ name, lat, lon, expect, bay: inBayWaters(lat, lon) }));
    const openers = [2021, 2022, 2023, 2024, 2025, 2026, 2027].map(y => [y, firstSaturdayNov(y)]);
    return { sun, noon, midnights, season, seasonDays, regions, places, probes, openers };
  }, { days, seasonDays, PROBES });
  out.errors = site.errors;
  save("astro-page.json", out);
  console.log("dumped", out.sun.length, "spots x", days.length, "days;", out.errors.length, "page errors");
  await site.close();
})().catch(e => { console.error(e); process.exit(1); });
