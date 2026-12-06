// Check 7: the page is for Dungeness crab on the Pacific coast. There is no rock crab option, nothing inside
// San Francisco or San Pablo Bay can be opened or scored, and CDFW's domoic acid closure covers the whole delayed area.
// Outside requests are blocked, except a stand-in for the map search so bay and ocean results can be offered.
const fs = require("fs");
const path = require("path");
const { openSite, ROOT, save, check } = require("./lib.cjs");

const feat = (name, value, city, lon, lat) => ({ properties: { name, osm_key: "leisure", osm_value: value, city, state: "California" }, geometry: { coordinates: [lon, lat] } });
const PHOTON = { features: [
  feat("Berkeley Marina", "marina", "Berkeley", -122.3157, 37.8678),
  feat("Fort Funston", "beach", "San Francisco", -122.503, 37.713),
  feat("Benicia State Recreation Area", "park", "Benicia", -122.139, 38.07),
] };
const route = base => r => {
  const u = r.request().url();
  if (u.startsWith(base)) return r.continue();
  if (u.includes("photon.komoot.io")) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(PHOTON) });
  return r.abort();
};

(async () => {
  const checks = [], info = {};
  const html = fs.readFileSync(path.join(ROOT, "docs", "index.html"), "utf8");
  const site = await openSite({ route, viewport: { width: 1280, height: 900 } });
  const { page } = site;

  // 7a. One crab, one coast: no species switch, no rock crab anywhere, only Pacific-coast regions.
  info.page = await page.evaluate(() => ({
    switches: [...document.querySelectorAll("#tDung, #tRock, .sort.target")].length,
    regions: [...document.querySelectorAll("#filters .chip")].map(e => e.dataset.region),
    favorites: STATIONS.length,
    favoritesInBayWaters: STATIONS.filter(s => inBayWaters(s.lat, s.lon)).map(s => s.name),
    bodyText: document.body.innerText,
  }));
  info.rockInSource = (html.match(/rock crab/gi) || []).length;
  checks.push(check("No rock crab option: the page source never mentions rock crab, and there is no species switch", info.rockInSource === 0 && info.page.switches === 0 && !/rock crab/i.test(info.page.bodyText), { mentions: info.rockInSource, switches: info.page.switches }));
  checks.push(check("Region filters are the four Pacific-coast regions only, and no favorite is inside the bays", JSON.stringify(info.page.regions) === JSON.stringify(["All", "SF & South Coast", "Marin & Sonoma", "Mendocino", "Humboldt & Del Norte"]) && info.page.favoritesInBayWaters.length === 0, { regions: info.page.regions, favorites: info.page.favorites, inBayWaters: info.page.favoritesInBayWaters }));

  // 7b. Searching for a bay place: the result is shown but can't be opened; an ocean place opens as usual.
  await page.fill("#q", "berkeley marina"); await page.press("#q", "Enter"); await page.waitForTimeout(1500);
  const rows = await page.$$eval("#places .prow", els => els.map(e => ({ text: e.innerText.replace(/\n/g, " | "), disabled: e.getAttribute("aria-disabled") === "true" })));
  const bayIdx = rows.findIndex(r => /Berkeley/.test(r.text)), deltaIdx = rows.findIndex(r => /Benicia/.test(r.text)), oceanIdx = rows.findIndex(r => /Fort Funston/.test(r.text));
  const before = await page.evaluate(() => state.sel && state.sel.slug);
  await page.click(`#places .prow[data-place="${bayIdx}"]`, { force: true }); await page.waitForTimeout(200);
  const bayMsg = await page.textContent("#msg"), afterBay = await page.evaluate(() => state.sel && state.sel.slug);
  await page.click(`#places .prow[data-place="${oceanIdx}"]`); await page.waitForTimeout(500);
  const ocean = await page.evaluate(() => ({ name: state.sel.name, region: state.sel.group, open: dayData(state.sel, "2026-12-06").season.open }));
  info.search = { rows, bayMsg, selectionUnchanged: before === afterBay, ocean };
  checks.push(check("Search: bay and Delta results (Berkeley Marina, Benicia) are marked 'no Dungeness', can't be opened, and explain why", rows[bayIdx] && rows[bayIdx].disabled && /no Dungeness/.test(rows[bayIdx].text) && rows[deltaIdx] && rows[deltaIdx].disabled && /no Dungeness/.test(rows[deltaIdx].text) && /San Francisco Bay/.test(bayMsg) && before === afterBay, { rows: [rows[bayIdx], rows[deltaIdx]], message: bayMsg }));
  checks.push(check("Search: an ocean-side result (Fort Funston) opens and is scored for Dungeness", rows[oceanIdx] && !rows[oceanIdx].disabled && ocean.name === "Fort Funston" && ocean.open, { row: rows[oceanIdx], opened: ocean }));

  // 7c. Links: one into the bay is refused, and a link to a favorite that was removed says so.
  const slugBefore = await page.evaluate(() => state.sel.slug);
  await page.evaluate(() => { location.hash = "at-37868n-122316w-s9414816-berkeley-marina"; }); await page.waitForTimeout(700);
  const linkMsg = await page.textContent("#msg"), slugAfter = await page.evaluate(() => state.sel.slug);
  await page.evaluate(() => { location.hash = "fort-point-golden-gate-san-francisco"; }); await page.waitForTimeout(500);
  const staleMsg = await page.textContent("#msg");
  info.links = { linkMsg, selectionUnchanged: slugBefore === slugAfter, staleMsg };
  checks.push(check("Shared links: a link to a spot in the bay is refused with an explanation, and a link to a removed favorite says it is gone", /San Francisco or San Pablo Bay/.test(linkMsg) && slugBefore === slugAfter && /isn't listed any more/.test(staleMsg), info.links));

  // 7d. Saved places inside the bay are dropped when the page loads.
  await page.evaluate(() => localStorage.setItem("pt-places", JSON.stringify([
    { name: "Berkeley Marina", area: "Berkeley, CA", lat: 37.8678, lon: -122.3157, state: "CA", kind: "marina", setting: "", stationId: "9414816" },
    { name: "Fort Funston", area: "San Francisco, CA", lat: 37.713, lon: -122.503, state: "CA", kind: "beach", setting: "", stationId: "9414275" }])));
  await page.reload(); await page.waitForFunction(() => typeof dayData === "function"); await page.waitForTimeout(800);
  info.restored = await page.evaluate(() => PLACES.map(p => p.name));
  checks.push(check("Saved places: a place inside the bay is dropped on load, an ocean place is kept", JSON.stringify(info.restored) === JSON.stringify(["Fort Funston"]), info.restored));

  // 7e. The closure now spans Reading Rock (41°17.6' N) to Ten Mile (39°33.3' N), and its note says so.
  const closure = await page.evaluate(() => {
    const rows = STATIONS.map(s => { const dd = dayData(s, "2026-12-06"); return { name: s.name, lat: +s.lat.toFixed(3), closed: !!dd.season.closure, open: dd.season.open }; });
    const trinidad = STATIONS.find(s => s.name === "Trinidad Pier"); state.ymd = "2026-12-06"; pick(trinidad.slug, false);
    return { rows, note: document.querySelector("#detail .note") ? document.querySelector("#detail .note").innerText : "" };
  });
  const should = r => r.lat >= 39.555 && r.lat < 41 + 17.6 / 60;
  info.closure = closure;
  checks.push(check("Closure: every favorite from Ten Mile (39°33.3′ N) to Reading Rock (41°17.6′ N) is closed on Dec 6, 2026 and the rest are open, with a note naming Reading Rock", closure.rows.every(r => r.closed === should(r) && r.open === !should(r)) && /Reading Rock/.test(closure.note), { closed: closure.rows.filter(r => r.closed).map(r => r.name), open: closure.rows.filter(r => r.open).map(r => r.name), note: closure.note.slice(0, 160) }));

  // 7f. Out of season, the page says the score is a tide guide and doesn't offer another crab.
  const off = await page.evaluate(() => { const s = STATIONS.find(x => x.name === "Ocean Beach"); state.ymd = "2027-09-15"; pick(s.slug, false); return document.getElementById("detail").innerText; });
  info.offSeason = { tideGuide: /tide guide/i.test(off), rock: /rock crab/i.test(off) };
  checks.push(check("Out of season: the page says the score is a tide guide and doesn't mention another crab", info.offSeason.tideGuide && !info.offSeason.rock, info.offSeason));

  // 7g. Near me inside the bay explains itself and falls back to the closest Pacific spot; near the coast it opens your location.
  const ctx = page.context(); await ctx.grantPermissions(["geolocation"]);
  await ctx.setGeolocation({ latitude: 37.8715, longitude: -122.273 });                // Berkeley
  await page.evaluate(() => { state.q = ""; state.ymd = localToday(); render(); });
  await page.click("#near"); await page.waitForTimeout(1500);
  const bayNear = await page.evaluate(() => ({ msg: document.getElementById("msg").textContent, sel: state.sel && state.sel.name, isFavorite: STATIONS.includes(state.sel), places: PLACES.length }));
  // The browser reuses a position for up to 10 minutes (the page allows it), so the coast case gets a fresh browser.
  const site2 = await openSite({ route, viewport: { width: 1280, height: 900 } });
  await site2.page.context().grantPermissions(["geolocation"]);
  await site2.page.context().setGeolocation({ latitude: 36.9615, longitude: -122.0243 });   // Santa Cruz, Cowell Beach
  await site2.page.click("#near"); await site2.page.waitForTimeout(2500);
  const coastNear = await site2.page.evaluate(() => ({ msg: document.getElementById("msg").textContent, sel: state.sel && state.sel.name, place: !!(state.sel && state.sel.place) }));
  info.near = { bayNear, coastNear }; info.errors2 = site2.errors; await site2.close();
  checks.push(check("Near me: inside the bay it says so and picks the closest Pacific-coast favorite; on the coast it opens your location", /San Francisco Bay/.test(bayNear.msg) && bayNear.isFavorite && /Tides from NOAA/.test(coastNear.msg) && coastNear.place, info.near));

  info.errors = site.errors.concat(info.errors2);
  checks.push(check("No page errors during any of these steps", info.errors.length === 0, info.errors));
  await site.close();

  save("dungeness.json", { checks, info: { ...info, page: { ...info.page, bodyText: undefined } } });
  for (const c of checks) console.log(c.pass ? "PASS" : "FAIL", c.label, JSON.stringify(c.detail).slice(0, 400));
  process.exit(checks.every(c => c.pass) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
