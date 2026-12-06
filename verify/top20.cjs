// Check 8: the "Top 20 spots" list at the bottom of the page.
// It ranks every favorite and built-in beach or pier for the chosen day by their best two-hour window. These checks use
// the page's own functions with all outside requests blocked, and feed it made-up wind and surf to test the ranking rules.
const { openSite, save, check } = require("./lib.cjs");

(async () => {
  const checks = [], info = {};
  const site = await openSite({ viewport: { width: 1280, height: 900 } });
  const { page } = site;
  await page.waitForFunction(() => typeof topLive !== "undefined" && topLive === "done", null, { timeout: 15000 });   // the blocked wind and surf requests have failed
  await page.evaluate(() => { state.ymd = "2026-12-08"; render(); }); await page.waitForTimeout(400);
  const read = () => page.evaluate(() => ({
    title: document.querySelector("#top20 h3") && document.querySelector("#top20 h3").textContent,
    note: (document.querySelector("#top20 .topnote") || {}).textContent || "",
    rows: [...document.querySelectorAll("#top20 .toprow")].map(r => ({ slug: r.dataset.top, rank: +r.querySelector(".rank").textContent, name: r.querySelector(".rname b").textContent, score: +r.querySelector(".pill .n").textContent })),
  }));

  // 8a. Tides, light and season only (no wind or surf): 20 distinct spots in score order, none closed or protected.
  const a = await read();
  const truth = await page.evaluate(() => {
    const rows = topSpots().map(s => ({ s, dd: dayData(s, state.ymd) }));
    const open = rows.filter(r => r.dd.season.open && !r.dd.noTake).sort((x, y) => (y.dd.windows[0] ? y.dd.windows[0].raw : y.dd.dayScore) - (x.dd.windows[0] ? x.dd.windows[0].raw : x.dd.dayScore) || x.s.name.localeCompare(y.s.name));
    const bad = rows.filter(r => !r.dd.season.open || r.dd.noTake).map(r => r.s.slug);
    return { spots: rows.length, favorites: STATIONS.length, builtIn: TOP_PLACES.length, expected: open.slice(0, 20).map(r => r.s.slug), notEligible: bad, twentieth: open[19].dd.dayScore, nextBest: open[20] ? open[20].dd.dayScore : null, closureNames: rows.filter(r => r.dd.season.closure).map(r => r.s.name) };
  });
  const slugs = a.rows.map(r => r.slug);
  info.tidesOnly = { ...a, truth };
  checks.push(check("Top 20: exactly 20 distinct spots, ranked 1 to 20 with scores that never go up, in the same order as the page's own scores", a.rows.length === 20 && new Set(slugs).size === 20 && a.rows.every((r, i) => r.rank === i + 1 && (i === 0 || r.score <= a.rows[i - 1].score)) && JSON.stringify(slugs) === JSON.stringify(truth.expected), { count: a.rows.length, firstFive: a.rows.slice(0, 5).map(r => `${r.rank}. ${r.name} ${r.score}`) }));
  checks.push(check("Top 20: no closed, out-of-season or no-take protected spot is listed, and nothing left out scores higher than number 20", !slugs.some(sl => truth.notEligible.includes(sl)) && (truth.nextBest == null || truth.nextBest <= truth.twentieth), { spotsRanked: truth.spots, favorites: truth.favorites, builtIn: truth.builtIn, closedByCdfw: truth.closureNames, twentieth: truth.twentieth, nextBest: truth.nextBest }));
  checks.push(check("Top 20: the list says what it leaves out and that scores use tides and light only when there is no wind or surf forecast", /Not listed: \d+ closed by CDFW's domoic acid delay/.test(a.note) && /tides, light and season only/.test(a.note), a.note));

  // Favorites that share a NOAA tide station (Santa Cruz and Capitola wharves, Ocean Beach and Pacifica Pier) must still have their own scores, wind and surf.
  const ids = await page.evaluate(() => {
    const all = topSpots(), sc = STATIONS.find(s => s.name === "Santa Cruz Wharf"), cap = STATIONS.find(s => s.name === "Capitola Wharf");
    const t0 = Math.floor(Date.now() / 3600e3) * 3600e3 - 48 * 3600e3, f = v => Array(240).fill(v), w = v => ({ t0, n: 240, temp: f(55), rain: f(0), precip: f(0), wind: f(v), gust: f(v + 2), dir: f(270) });
    LIVE.wx = LIVE.wx || {}; LIVE.wx[sc.id] = w(30); LIVE.wx[cap.id] = w(3); dayCache.clear();
    const gale = dayData(sc, state.ymd).dayScore, calm = dayData(cap, state.ymd).dayScore;
    delete LIVE.wx[sc.id]; delete LIVE.wx[cap.id]; dayCache.clear();
    return { spots: all.length, unique: new Set(all.map(s => s.id)).size, sameStation: sc.noaa === cap.noaa, galeAtSantaCruz: gale, calmAtCapitola: calm };
  });
  info.ids = ids;
  checks.push(check("Every spot has its own id, so two favorites on one tide station keep separate wind, surf and scores (a gale at Santa Cruz Wharf doesn't touch Capitola Wharf)", ids.spots === ids.unique && ids.sameStation && ids.galeAtSantaCruz < ids.calmAtCapitola, ids));

  // 8b. Wind and surf: spots still waiting for their forecast are held back, so the list always compares like with like.
  const mk = (wind, gust) => { const t0 = Math.floor(Date.now() / 3600e3) * 3600e3 - 48 * 3600e3, n = 240, fill = v => Array(n).fill(v); return { t0, n, temp: fill(55), rain: fill(0), precip: fill(0), wind: fill(wind), gust: fill(gust), dir: fill(270) }; };
  const sea = h => { const t0 = Math.floor(Date.now() / 3600e3) * 3600e3 - 24 * 3600e3; return { t0, n: 216, h: Array(216).fill(h), p: Array(216).fill(11) }; };
  const partial = await page.evaluate(({ calm, flat }) => {
    LIVE.wx = LIVE.wx || {}; STATIONS.forEach(s => { LIVE.wx[s.id] = calm; if (exposedOf(s)) LIVE.sea[s.id] = flat; });
    topLive = "loading"; dayCache.clear(); paintTop();
    const loading = { names: [...document.querySelectorAll("#top20 .toprow")].map(r => r.dataset.top), note: (document.querySelector("#top20 .topnote") || {}).textContent };
    topLive = "done"; paintTop();
    const done = { names: [...document.querySelectorAll("#top20 .toprow")].map(r => r.dataset.top), note: (document.querySelector("#top20 .topnote") || {}).textContent };
    return { favorites: STATIONS.map(s => s.slug), loading, done };
  }, { calm: mk(3, 5), flat: sea(1) });
  const onlyFavs = r => r.names.length > 0 && r.names.every(sl => partial.favorites.includes(sl));
  info.partial = partial;
  checks.push(check("Wind and surf: once the favorites have their forecast, built-in places still waiting for theirs are held back, with 'still checking' while loading and 'left out' once it has failed", onlyFavs(partial.loading) && /Still checking wind and surf at \d+ more spots/.test(partial.loading.note) && onlyFavs(partial.done) && /\d+ spots are left out because their wind or surf forecast isn't available/.test(partial.done.note), { loading: partial.loading.note, done: partial.done.note, listed: partial.done.names.length }));

  const mixed = await page.evaluate(({ calm, flat, gale, bigSurf }) => {
    TOP_PLACES.forEach(s => { LIVE.wx[s.id] = calm; if (exposedOf(s)) LIVE.sea[s.id] = flat; });
    dayCache.clear(); paintTop();
    const names = () => [...document.querySelectorAll("#top20 .toprow")].map(r => r.dataset.top);
    const calmList = names(), note = (document.querySelector("#top20 .topnote") || {}).textContent || "";
    const victim = calmList[0], v = topSpots().find(s => s.slug === victim);
    LIVE.wx[v.id] = gale; dayCache.clear(); paintTop(); const windy = names();
    LIVE.wx[v.id] = calm; const surfy = calmList.map(sl => topSpots().find(s => s.slug === sl)).filter(s => exposedOf(s) && settingOf(s) === "beach"); surfy.forEach(s => { LIVE.sea[s.id] = bigSurf; }); dayCache.clear(); paintTop(); const rough = names();
    return { calmList, note, victim, victimAfterGale: windy.indexOf(victim), roughBeachesListed: surfy.filter(s => rough.includes(s.slug)).length, roughBeachesCalm: surfy.length, fromBuiltIn: calmList.filter(sl => TOP_PLACES.some(p => p.slug === sl)).length, fromFavorites: calmList.filter(sl => STATIONS.some(p => p.slug === sl)).length };
  }, { calm: mk(3, 5), flat: sea(1), gale: mk(30, 40), bigSurf: sea(12) });
  info.mixed = mixed;
  checks.push(check("Wind and surf: with every spot forecast, the list mixes favorites and built-in places and the 'still checking' note is gone", mixed.fromBuiltIn > 0 && mixed.fromFavorites > 0 && !/Still checking|left out/.test(mixed.note), { fromFavorites: mixed.fromFavorites, fromBuiltIn: mixed.fromBuiltIn, note: mixed.note }));
  checks.push(check("Wind and surf move the ranking: a 30 mph gale drops the top spot out of first place, and 12 ft surf pushes every open beach out of the top 20", mixed.victimAfterGale !== 0 && mixed.roughBeachesCalm >= 3 && mixed.roughBeachesListed === 0, { gale: `${mixed.victim} went from 1 to ${mixed.victimAfterGale < 0 ? "off the list" : mixed.victimAfterGale + 1}`, beachesInTop20Calm: mixed.roughBeachesCalm, beachesInTop20BigSurf: mixed.roughBeachesListed }));

  // 8c. Tapping a row opens that spot (a favorite or a built-in place) and scrolls to it.
  await page.evaluate(() => { dayCache.clear(); paintTop(); window.scrollTo(0, document.body.scrollHeight); });
  await page.waitForTimeout(300);
  const clickRow = async pred => {
    const slug = await page.evaluate(pred); await page.click(`#top20 .toprow[data-top="${slug}"]`); await page.waitForTimeout(900);
    return page.evaluate(() => ({ sel: state.sel.slug, place: !!state.sel.place, name: document.querySelector(".hero h2").textContent, eyebrow: document.querySelector(".hero .eyebrow").textContent, hash: location.hash.slice(1), detailTop: Math.round(document.getElementById("detail").getBoundingClientRect().top), via: state.sel.via }));
  };
  const fav = await clickRow(() => [...document.querySelectorAll("#top20 .toprow")].map(r => r.dataset.top).find(sl => STATIONS.some(s => s.slug === sl)));
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(300);
  const bi = await clickRow(() => [...document.querySelectorAll("#top20 .toprow")].map(r => r.dataset.top).find(sl => TOP_PLACES.some(s => s.slug === sl)));
  info.clicks = { fav, bi };
  checks.push(check("Tapping a favorite opens it and scrolls up to its details", fav.sel === fav.hash && !fav.place && fav.detailTop < 150 && fav.detailTop > -50, fav));
  checks.push(check("Tapping a built-in beach or pier opens it, labels it 'Beach or pier', updates the link and scrolls up", bi.place && /^Beach or pier/.test(bi.eyebrow) && bi.hash === bi.sel && bi.detailTop < 150 && bi.detailTop > -50, bi));

  // 8d. Out of season the list says so and offers opening day; the date controls re-rank it.
  await page.evaluate(() => { state.ymd = "2027-09-15"; render(); }); await page.waitForTimeout(400);
  const off = await page.evaluate(() => ({ text: document.getElementById("top20").innerText, button: !!document.querySelector("#top20 [data-topgo]"), rows: document.querySelectorAll("#top20 .toprow").length }));
  await page.click("#top20 [data-topgo]"); await page.waitForTimeout(500);
  const opening = await page.evaluate(() => ({ ymd: state.ymd, rows: document.querySelectorAll("#top20 .toprow").length, title: document.querySelector("#top20 h3").textContent }));
  await page.click("#next"); await page.waitForTimeout(400);
  const next = await page.evaluate(() => ({ title: document.querySelector("#top20 h3").textContent, rows: document.querySelectorAll("#top20 .toprow").length }));
  info.dates = { off, opening, next };
  checks.push(check("Out of season: the list says the season is closed, offers 'Show opening day', and that button shows 20 spots on opening day; the date arrows re-rank it", /closed on this date/.test(off.text) && off.button && off.rows === 0 && opening.ymd === "2027-11-06" && opening.rows === 20 && /^Top 20 spots on /.test(next.title) && next.rows === 20, info.dates));

  // 8e. Phone: one column, nothing sticks out sideways.
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
  const phone = await page.evaluate(() => { const l = document.querySelector("#top20 .toplist"), r = l.getBoundingClientRect(); return { scrollWidth: document.documentElement.scrollWidth, columns: getComputedStyle(l).gridTemplateColumns.split(" ").length, listWidth: Math.round(r.width), rows: l.children.length, rowsOverflow: [...document.querySelectorAll("#top20 .toprow")].filter(b => b.scrollWidth > b.clientWidth + 1).length }; });
  info.phone = phone;
  checks.push(check("Phone (390 px): the list is one column, shows 20 rows and nothing scrolls sideways", phone.scrollWidth <= 390 && phone.columns === 1 && phone.rows === 20 && phone.rowsOverflow === 0, phone));

  info.errors = site.errors;
  checks.push(check("No page errors during any of these steps", site.errors.length === 0, site.errors));
  await site.close();
  save("top20.json", { checks, info });
  for (const c of checks) console.log(c.pass ? "PASS" : "FAIL", c.label, JSON.stringify(c.detail).slice(0, 420));
  process.exit(checks.every(c => c.pass) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
