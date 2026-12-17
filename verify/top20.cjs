// Check 8: the spot list. One ranked list covers every favorite and built-in beach or pier (plus saved places).
// By default it shows the top 20 for the chosen day by each spot's best two-hour window, with "Show all" for the rest.
// These checks use the page's own functions with all outside requests blocked, and feed it made-up wind and surf to test the ranking rules.
const { openSite, save, check } = require("./lib.cjs");

(async () => {
  const checks = [], info = {};
  const site = await openSite({ viewport: { width: 1280, height: 900 } });
  const { page } = site;
  await page.waitForFunction(() => typeof topLive !== "undefined" && topLive === "done", null, { timeout: 15000 });   // the blocked wind and surf requests have failed
  await page.evaluate(() => { state.ymd = ymdAdd(localToday(), 2); render(); }); await page.waitForTimeout(500);
  const read = () => page.evaluate(() => ({
    title: document.getElementById("listtitle").textContent,
    note: document.getElementById("listnote").textContent,
    more: (document.querySelector("#rows .listmore") || {}).innerText || "",
    rows: [...document.querySelectorAll("#rows .row")].map(r => ({ slug: r.dataset.slug, rank: +r.querySelector(".rank").textContent, name: r.querySelector(".rname b").textContent, score: +r.querySelector(".pill .n").textContent })),
  }));

  // 8a. Tides, light and season only (no wind or surf): 20 distinct spots in score order, none closed or protected.
  const a = await read();
  const truth = await page.evaluate(() => {
    const rows = listSpots().map(s => ({ s, dd: dayData(s, state.ymd) }));
    const key = r => r.dd.windows[0] ? r.dd.windows[0].raw : r.dd.dayScore;
    const open = rows.filter(r => r.dd.season.open && !r.dd.noTake).sort((x, y) => key(y) - key(x) || x.s.name.localeCompare(y.s.name));
    return { spots: rows.length, favorites: STATIONS.length, builtIn: TOP_PLACES.length, open: open.length, expected: open.slice(0, 20).map(r => r.s.slug), notEligible: rows.filter(r => !r.dd.season.open || r.dd.noTake).map(r => r.s.slug), twentieth: open[19].dd.dayScore, nextBest: open[20] ? open[20].dd.dayScore : null, closureNames: rows.filter(r => r.dd.season.closure).map(r => r.s.name) };
  });
  const slugs = a.rows.map(r => r.slug);
  info.tidesOnly = { ...a, truth };
  checks.push(check("Top 20: exactly 20 distinct spots, ranked 1 to 20 with scores that never go up, in the same order as the page's own scores", /^Top 20 spots on /.test(a.title) && a.rows.length === 20 && new Set(slugs).size === 20 && a.rows.every((r, i) => r.rank === i + 1 && (i === 0 || r.score <= a.rows[i - 1].score)) && JSON.stringify(slugs) === JSON.stringify(truth.expected), { title: a.title, count: a.rows.length, firstFive: a.rows.slice(0, 5).map(r => `${r.rank}. ${r.name} ${r.score}`) }));
  checks.push(check("Top 20: no closed, out-of-season or no-take protected spot is listed, and nothing left out scores higher than number 20", !slugs.some(sl => truth.notEligible.includes(sl)) && (truth.nextBest == null || truth.nextBest <= truth.twentieth), { spotsRanked: truth.spots, favorites: truth.favorites, builtIn: truth.builtIn, closedByCdfw: truth.closureNames, twentieth: truth.twentieth, nextBest: truth.nextBest }));
  checks.push(check("Top 20: the list says what it leaves out, and that scores use tides and light only when there is no wind or surf forecast", /Not listed: \d+ closed by CDFW's domoic acid delay/.test(a.note) && /tides, light and season only/.test(a.note), a.note));

  // The regression this check exists for: the best spots used to be listed twice (a favorites list plus a separate Top 20 below it).
  const once = await page.evaluate(() => {
    const rowSlugs = [...document.querySelectorAll(".row[data-slug]")].map(e => e.dataset.slug);
    return { oldSection: !!document.getElementById("top20"), oldRows: document.querySelectorAll(".toprow, .toplist").length, rankedHeadings: [...document.querySelectorAll("h2, h3, .eyebrow")].filter(e => /^(Best|Top 20) spots/.test(e.textContent.trim())).length, rowsOnPage: rowSlugs.length, distinct: new Set(rowSlugs).size };
  });
  info.once = once;
  checks.push(check("One list only: the page has a single ranked list of spots, with no second 'best spots' section and no spot shown twice", !once.oldSection && once.oldRows === 0 && once.rankedHeadings === 1 && once.rowsOnPage === once.distinct && once.rowsOnPage === 20, once));

  // "Show all" reveals every ranked spot, and the same button goes back to the top 20.
  const all = await (async () => {
    const before = await read(); await page.click("#rows [data-showall]"); await page.waitForTimeout(150);
    const open = await read(); await page.click("#rows [data-showall]"); await page.waitForTimeout(150);
    const back = await read();
    return { button: before.more, rowsAll: open.rows.length, titleAll: open.title, buttonAll: open.more, distinct: new Set(open.rows.map(r => r.slug)).size, sorted: open.rows.every((r, i) => i === 0 || r.score <= open.rows[i - 1].score), rowsBack: back.rows.length, titleBack: back.title };
  })();
  info.showAll = all;
  checks.push(check("'Show all' lists every ranked spot in score order, 'Show the top 20 only' goes back, and the title follows", /^Show all \d+ spots$/.test(all.button) && all.rowsAll === truth.open && all.distinct === all.rowsAll && all.sorted && /^Best spots on /.test(all.titleAll) && /top 20 only/.test(all.buttonAll) && all.rowsBack === 20 && /^Top 20 spots/.test(all.titleBack), all));

  // Favorites that share a NOAA tide station (Santa Cruz and Capitola wharves, Ocean Beach and Pacifica Pier) must still have their own scores, wind and surf.
  const ids = await page.evaluate(() => {
    const all = listSpots(), sc = STATIONS.find(s => s.name === "Santa Cruz Wharf"), cap = STATIONS.find(s => s.name === "Capitola Wharf");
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
    const grab = () => ({ names: [...document.querySelectorAll("#rows .row")].map(r => r.dataset.slug), note: document.getElementById("listnote").textContent });
    topLive = "loading"; dayCache.clear(); renderList(); const loading = grab();
    topLive = "done"; renderList(); const done = grab();
    return { favorites: STATIONS.map(s => s.slug), loading, done };
  }, { calm: mk(3, 5), flat: sea(1) });
  const onlyFavs = r => r.names.length > 0 && r.names.every(sl => partial.favorites.includes(sl));
  info.partial = partial;
  checks.push(check("Wind and surf: once the favorites have their forecast, built-in places still waiting for theirs are held back, with 'still checking' while loading and 'left out' once it has failed", onlyFavs(partial.loading) && /Still checking wind and surf at \d+ more spots/.test(partial.loading.note) && onlyFavs(partial.done) && /\d+ spots are left out because their wind or surf forecast isn't available/.test(partial.done.note), { loading: partial.loading.note, done: partial.done.note, listed: partial.done.names.length }));

  const mixed = await page.evaluate(({ calm, flat, gale, bigSurf }) => {
    TOP_PLACES.forEach(s => { LIVE.wx[s.id] = calm; if (exposedOf(s)) LIVE.sea[s.id] = flat; });
    const names = () => [...document.querySelectorAll("#rows .row")].map(r => r.dataset.slug);
    dayCache.clear(); renderList();
    const calmList = names(), note = document.getElementById("listnote").textContent;
    const victim = calmList[0], v = listSpots().find(s => s.slug === victim);
    LIVE.wx[v.id] = gale; dayCache.clear(); renderList(); const windy = names();
    LIVE.wx[v.id] = calm; const surfy = calmList.map(sl => listSpots().find(s => s.slug === sl)).filter(s => exposedOf(s) && settingOf(s) === "beach"); surfy.forEach(s => { LIVE.sea[s.id] = bigSurf; }); dayCache.clear(); renderList(); const rough = names();
    return { calmList, note, victim, victimAfterGale: windy.indexOf(victim), roughBeachesListed: surfy.filter(s => rough.includes(s.slug)).length, roughBeachesCalm: surfy.length, fromBuiltIn: calmList.filter(sl => TOP_PLACES.some(p => p.slug === sl)).length, fromFavorites: calmList.filter(sl => STATIONS.some(p => p.slug === sl)).length };
  }, { calm: mk(3, 5), flat: sea(1), gale: mk(30, 40), bigSurf: sea(12) });
  info.mixed = mixed;
  checks.push(check("Wind and surf: with every spot forecast, the list mixes favorites and built-in places and the 'still checking' note is gone", mixed.fromBuiltIn > 0 && mixed.fromFavorites > 0 && !/Still checking|left out/.test(mixed.note), { fromFavorites: mixed.fromFavorites, fromBuiltIn: mixed.fromBuiltIn, note: mixed.note }));
  checks.push(check("Wind and surf move the ranking: a 30 mph gale drops the top spot out of first place, and 12 ft surf pushes every open beach out of the top 20", mixed.victimAfterGale !== 0 && mixed.roughBeachesCalm >= 3 && mixed.roughBeachesListed === 0, { gale: `${mixed.victim} went from 1 to ${mixed.victimAfterGale < 0 ? "off the list" : mixed.victimAfterGale + 1}`, beachesInTop20Calm: mixed.roughBeachesCalm, beachesInTop20BigSurf: mixed.roughBeachesListed }));

  // Pinchy's pick is number 1 in this same ranking.
  const pick = await page.evaluate(() => { dayCache.clear(); renderFilters(); renderList(); renderBubble(); return { bubble: document.getElementById("bubble").dataset.slug, first: document.querySelector("#rows .row").dataset.slug, text: document.getElementById("bubble").innerText.replace(/\n/g, " ") }; });
  info.pick = pick;
  checks.push(check("Pinchy's pick is the same spot as number 1 in the list", pick.bubble === pick.first, pick));

  // Region chips count the whole list, and a region shows only its own spots.
  const chips = await page.evaluate(() => {
    const n = [...document.querySelectorAll("#filters .chip")].map(c => ({ name: c.dataset.region, count: +c.querySelector(".sp").textContent.replace(/\D/g, "") }));
    const regionTotal = n.filter(c => c.name !== "All" && c.name !== "Saved").reduce((t, c) => t + c.count, 0);
    document.querySelector('#filters [data-region="Mendocino"]').click();
    const rows = [...document.querySelectorAll("#rows .row")].map(r => listSpots().find(s => s.slug === r.dataset.slug));
    const out = { all: n[0].count, regionTotal, listSpots: listSpots().length, mendocinoChip: n.find(c => c.name === "Mendocino").count, mendocinoRows: rows.length, mendocinoOnly: rows.every(s => s.group === "Mendocino"), title: document.getElementById("listtitle").textContent };
    document.querySelector('#filters [data-region="All"]').click();
    return out;
  });
  info.chips = chips;
  checks.push(check("Region chips count favorites and built-in places together, and a region shows only its own spots", chips.all === chips.listSpots && chips.regionTotal === chips.all && chips.mendocinoOnly && chips.mendocinoRows > 0 && chips.mendocinoRows <= chips.mendocinoChip, chips));

  // Search finds built-in places in the list, and still offers them in the results panel right under the search box (on a phone the list is far below it).
  await page.fill("#q", "doran"); await page.waitForTimeout(500);
  const s1 = await page.evaluate(() => ({ rows: [...document.querySelectorAll("#rows .row .rname b")].map(b => b.textContent), panelRows: [...document.querySelectorAll("#places .prow b")].map(b => b.textContent), title: document.getElementById("listtitle").textContent }));
  await page.fill("#q", ""); await page.waitForTimeout(300);
  info.search = s1;
  checks.push(check("Search 'doran' finds Doran Beach in the list (once) and in the results panel under the search box", s1.rows.filter(n => n === "Doran Beach").length === 1 && s1.panelRows.includes("Doran Beach"), s1));

  // Saving a built-in place from the list: it joins Saved, survives a reload, and un-saving it leaves it in the list.
  const star = await page.evaluate(() => { const r = [...document.querySelectorAll("#rows .row")].find(x => TOP_PLACES.some(p => p.slug === x.dataset.slug)); const slug = r.dataset.slug; r.querySelector("[data-star]").click(); return { slug, saved: [...saved], chip: [...document.querySelectorAll("#filters .chip")].map(c => c.innerText.replace("\n", " ")) }; });
  await page.reload(); await page.waitForFunction(() => typeof dayData === "function" && typeof topLive !== "undefined" && topLive === "done", null, { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(600);
  const star2 = await page.evaluate(slug => { document.querySelector('#filters [data-region="Saved"]').click(); const rows = [...document.querySelectorAll("#rows .row")].map(r => r.dataset.slug); return { rows, listedOnce: rows.filter(x => x === slug).length }; }, star.slug);
  const star3 = await page.evaluate(slug => { document.querySelector(`#rows [data-star="${slug}"]`).click(); document.querySelector('#filters [data-region="All"]').click(); return { saved: [...saved].length, regionNow: state.region, stillInList: listSpots().some(s => s.slug === slug) }; }, star.slug);
  info.star = { star, star2, star3 };
  checks.push(check("Saving a built-in place: it joins ★ Saved, is still there after a reload (listed once), and un-saving removes it from Saved but not from the coast list", star.saved.includes(star.slug) && star.chip.some(c => /Saved\s*1/.test(c)) && star2.listedOnce === 1 && star3.saved === 0 && star3.stillInList, info.star));

  // 8c. Tapping a row opens that spot (a favorite or a built-in place). On a phone it scrolls up to the details.
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
  await page.evaluate(() => { state.ymd = ymdAdd(localToday(), 2); dayCache.clear(); render(); document.getElementById("list").scrollIntoView(); });
  await page.waitForTimeout(400);
  const clickRow = async pred => {
    const slug = await page.evaluate(pred); await page.evaluate(sl => document.querySelector(`#rows .row[data-slug="${sl}"]`).scrollIntoView({ block: "center" }), slug); await page.click(`#rows .row[data-slug="${slug}"] .rname`); await page.waitForTimeout(1000);
    return page.evaluate(() => ({ sel: state.sel.slug, place: !!state.sel.place, name: document.querySelector(".hero h2").textContent, eyebrow: document.querySelector(".hero .eyebrow").textContent, hash: location.hash.slice(1), detailTop: Math.round(document.getElementById("detail").getBoundingClientRect().top), via: state.sel.via }));
  };
  const fav = await clickRow(() => [...document.querySelectorAll("#rows .row")].map(r => r.dataset.slug).find(sl => STATIONS.some(s => s.slug === sl)));
  await page.evaluate(() => document.getElementById("list").scrollIntoView()); await page.waitForTimeout(300);
  const bi = await clickRow(() => [...document.querySelectorAll("#rows .row")].map(r => r.dataset.slug).find(sl => TOP_PLACES.some(s => s.slug === sl)));
  info.clicks = { fav, bi };
  checks.push(check("Tapping a favorite opens it and scrolls up to its details", fav.sel === fav.hash && !fav.place && fav.detailTop < 150 && fav.detailTop > -50, fav));
  checks.push(check("Tapping a built-in beach or pier opens it, labels it 'Beach or pier', updates the link and scrolls up", bi.place && /^Beach or pier/.test(bi.eyebrow) && bi.hash === bi.sel && bi.detailTop < 150 && bi.detailTop > -50, bi));

  // 8d. Phone: nothing sticks out sideways.
  await page.evaluate(() => { dayCache.clear(); renderList(); });
  const phone = await page.evaluate(() => { const l = document.getElementById("rows"), r = l.getBoundingClientRect(); return { scrollWidth: document.documentElement.scrollWidth, listWidth: Math.round(r.width), rows: l.querySelectorAll(".row").length, rowsOverflow: [...l.querySelectorAll(".row")].filter(b => b.scrollWidth > b.clientWidth + 1).length, moreButton: !!l.querySelector(".listmore .btn") }; });
  info.phone = phone;
  checks.push(check("Phone (390 px): the list shows 20 rows with a 'Show all' button and nothing scrolls sideways", phone.scrollWidth <= 390 && phone.rows === 20 && phone.rowsOverflow === 0 && phone.moreButton, phone));

  // 8e. Out of season the list says so and offers opening day; the date controls re-rank it.
  await page.evaluate(() => { state.ymd = "2027-09-15"; render(); }); await page.waitForTimeout(500);
  const off = await page.evaluate(() => ({ text: document.getElementById("rows").innerText.slice(0, 220), button: !!document.querySelector("#rows [data-topgo]"), title: document.getElementById("listtitle").textContent, rows: document.querySelectorAll("#rows .row").length }));
  await page.click("#rows [data-topgo]"); await page.waitForTimeout(500);
  const opening = await page.evaluate(() => ({ ymd: state.ymd, rows: document.querySelectorAll("#rows .row").length, title: document.getElementById("listtitle").textContent, banner: !!document.querySelector("#rows .topmore") }));
  await page.click("#next"); await page.waitForTimeout(400);
  const next = await page.evaluate(() => ({ title: document.getElementById("listtitle").textContent, rows: document.querySelectorAll("#rows .row").length }));
  info.dates = { off, opening, next };
  checks.push(check("Out of season: the list says the season is closed and offers 'Show opening day', which shows 20 spots on opening day; the date arrows re-rank it", /closed on this date/.test(off.text) && off.button && /^Top 20 spots on /.test(opening.title) && opening.ymd === "2027-11-06" && opening.rows === 20 && !opening.banner && /^Top 20 spots on /.test(next.title) && next.rows === 20, info.dates));

  info.errors = site.errors;
  checks.push(check("No page errors during any of these steps", site.errors.length === 0, site.errors));
  await site.close();
  save("top20.json", { checks, info });
  for (const c of checks) console.log(c.pass ? "PASS" : "FAIL", c.label, JSON.stringify(c.detail).slice(0, 420));
  process.exit(checks.every(c => c.pass) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
