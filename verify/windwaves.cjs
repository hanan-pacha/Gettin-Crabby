// Check 9: the "Wind and waves through the day" chart.
// All outside requests are blocked. A made-up forecast with a known formula is fed in, so the expected numbers come from the formula
// and not from the page's own functions: every plotted point must sit where the chart's own axis labels say it should.
const { openSite, save, check } = require("./lib.cjs");

// Layout constants of the chart (viewBox units), as in WCH in the page. Wave energy in kW per meter of crest: 0.49 x height(m)^2 x period(s).
const energy = (ft, p) => 0.49 * Math.pow(ft * 0.3048, 2) * p, eText = e => `${e < 10 ? e.toFixed(1) : Math.round(e)} kW/m`, eWord = e => e < 5 ? "gentle" : e < 20 ? "moderate" : e < 50 ? "strong" : "very powerful";
const W = 720, L = 38, R = 12, T1 = 26, H1 = 112, GAP = 58, H2 = 104, GAP3 = 46, H3 = 76, T2 = T1 + H1 + GAP, T3 = T2 + H2 + GAP3, PW = W - L - R;
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const compass = d => COMPASS[Math.round(((d % 360) + 360) % 360 / 45) % 8];
const hex = h => { const v = parseInt(h.replace("#", ""), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
const lum = rgb => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }; return .2126 * f(rgb[0]) + .7152 * f(rgb[1]) + .0722 * f(rgb[2]); };
const contrast = (a, b) => { const x = lum(hex(a)), y = lum(hex(b)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

// The made-up forecast: hour i counted from t0 (a UTC midnight). Known formulas, so the test can say what each hour should show.
const T0 = Date.UTC(2026, 11, 10);                                  // Dec 10, 2026 00:00 UTC; the series runs 400 hours
const series = i => ({ wind: 3 + (i % 24) * .9, gust: 3 + (i % 24) * .9 + 8, dir: (i * 15) % 360, h: 2 + (i % 17) * .4, p: 8 + (i % 9) });
const PST = 8 * 3600e3;                                             // Pacific Standard Time is UTC-8 until Mar 14, 2027

(async () => {
  const checks = [], info = {};
  const site = await openSite({ viewport: { width: 1280, height: 900 } });
  const { page } = site;
  await page.waitForFunction(() => typeof topLive !== "undefined" && topLive === "done", null, { timeout: 15000 });

  const feed = (args) => page.evaluate(({ T0, n, vals, name, ymd, wave }) => {
    const wx = { t0: T0, n, temp: Array(n).fill(55), rain: Array(n).fill(5), precip: Array(n).fill(0), wind: vals.map(v => v.wind), gust: vals.map(v => v.gust), dir: vals.map(v => v.dir) };
    const s = STATIONS.find(x => x.name === name);
    LIVE.wx = LIVE.wx || {}; LIVE.wx[s.id] = wx;
    if (wave) LIVE.sea[s.id] = { t0: T0, n, h: vals.map(v => v.h), p: vals.map(v => v.p) }; else delete LIVE.sea[s.id];
    state.ymd = ymd; dayCache.clear(); render(); pick(s.slug, false);
    return { slug: s.slug, exposed: exposedOf(s), setting: settingOf(s) };
  }, args);
  const N = 400, vals = Array.from({ length: N }, (_, i) => series(i));
  const ymd = "2026-12-19";                                          // a Saturday, in season, inside the series
  const midnight = Date.UTC(2026, 11, 19) + PST;                      // local midnight of that day, in ms
  const idx = h => Math.round((midnight + h * 3600e3 - T0) / 3600e3);   // series index of local hour h
  const xOf = h => L + h / 24 * PW;

  const spot = await feed({ T0, n: N, vals, name: "Ocean Beach", ymd, wave: true });
  await page.waitForTimeout(400);
  info.spot = spot;

  // 9a. The chart exists, with both panels, and says what it is.
  const shape = await page.evaluate(() => {
    const svg = document.getElementById("wchart"), texts = svg ? [...svg.querySelectorAll("text")].map(t => t.textContent) : [];
    return { chart: !!svg, title: (document.querySelector("#windcard h3") || {}).textContent, panels: ["Wind (mph)", "Waves (ft)", "Wave energy (kW per m of shore)"].filter(t => texts.includes(t)), heading: (document.querySelector("#windcard") || {}).previousElementSibling && document.querySelector("#windcard").previousElementSibling.querySelector("h3").textContent, next: document.querySelector("#windcard").nextElementSibling.querySelector("h3").textContent, aria: svg && svg.getAttribute("aria-label") };
  });
  info.shape = shape;
  checks.push(check("The chart sits between the tide chart and 'Next 7 days', with a wind panel, a waves panel and a wave energy panel", shape.chart && /^Wind, waves and wave energy/.test(shape.title) && shape.panels.length === 3 && /^Tide and score/.test(shape.heading) && shape.next === "Next 7 days" && /Wind speed, wave height and wave energy/.test(shape.aria), shape));

  // 9b. Every plotted point sits where the chart's own axis labels put it (wind, gusts and waves, all 25 hour marks).
  const geo = await page.evaluate(() => {
    const svg = document.getElementById("wchart");
    const ticks = [...svg.querySelectorAll('text[text-anchor="end"]')].filter(t => +t.getAttribute("x") === 32 && /^\d+$/.test(t.textContent)).map(t => ({ v: +t.textContent, y: +t.getAttribute("y") - 4 }));
    const parse = el => el ? el.getAttribute("d").replace(/^M/, "").split(/L|Z/)[0].split(/L/).concat([]).map(s => s) : null;
    const pts = d => d.split("L").map(p => p.replace(/^M/, "").split(",").map(Number)).filter(a => a.length === 2 && !isNaN(a[0]));
    const wind = svg.querySelector('path[stroke="var(--windc)"][stroke-width="2.4"]'), gust = svg.querySelector('path[stroke-dasharray="4 3"]'), sea = svg.querySelector('path[stroke="var(--seac)"][stroke-width="2.4"]'), en = svg.querySelector('path[stroke="var(--warm)"][stroke-width="2.4"]');
    return { ticks, wind: pts(wind.getAttribute("d")), gust: pts(gust.getAttribute("d")), sea: pts(sea.getAttribute("d")), en: pts(en.getAttribute("d")) };
  });
  const lineFit = (panel, lo, hi) => {                              // (value, y) pairs from the axis labels of one panel -> a y(value) function
    const t = geo.ticks.filter(k => k.y >= lo && k.y <= hi).sort((a, b) => a.v - b.v), a = t[0], b = t.at(-1);
    return v => a.y + (v - a.v) * (b.y - a.y) / (b.v - a.v);
  };
  const windY = lineFit("wind", T1 - 1, T1 + H1 + 1), seaY = lineFit("sea", T2 - 1, T2 + H2 + 1), enY = lineFit("energy", T3 - 1, T3 + H3 + 1);
  const worst = { wind: 0, gust: 0, sea: 0, energy: 0, x: 0 }, counts = { wind: geo.wind.length, gust: geo.gust.length, sea: geo.sea.length, energy: geo.en.length };
  for (let h = 0; h <= 24; h++) {
    const v = vals[idx(h)];
    if (geo.wind[h]) { worst.wind = Math.max(worst.wind, Math.abs(geo.wind[h][1] - windY(v.wind))); worst.x = Math.max(worst.x, Math.abs(geo.wind[h][0] - xOf(h))); }
    if (geo.gust[h]) worst.gust = Math.max(worst.gust, Math.abs(geo.gust[h][1] - windY(v.gust)));
    if (geo.sea[h]) worst.sea = Math.max(worst.sea, Math.abs(geo.sea[h][1] - seaY(v.h)));
    if (geo.en[h]) worst.energy = Math.max(worst.energy, Math.abs(geo.en[h][1] - enY(energy(v.h, v.p))));
  }
  info.geometry = { counts, worstPx: worst, ticks: geo.ticks.length };
  checks.push(check("Plotted wind, gust, wave height and wave energy points match the forecast at all 25 hour marks, to within 0.6 px of where the axis labels put them", counts.wind === 25 && counts.gust === 25 && counts.sea === 25 && counts.energy === 25 && worst.wind < .6 && worst.gust < .6 && worst.sea < .6 && worst.energy < .6 && worst.x < .6, info.geometry));

  // 9c. Best windows and dark hours are shaded in the right places on the shared time axis.
  const shade = await page.evaluate(() => {
    const dd = dayData(state.sel, state.ymd), svg = document.getElementById("wchart");
    const rects = [...svg.querySelectorAll("rect")].map(r => ({ fill: r.getAttribute("fill"), x: +r.getAttribute("x"), y: +r.getAttribute("y"), w: +r.getAttribute("width"), op: r.getAttribute("opacity") }));
    return { start: dd.start, windows: dd.windows.map(w => [w.start, w.end]), rise: dd.sun.rise, set: dd.sun.set, rects };
  });
  const xt = t => L + (t - shade.start) / (24 * 3600e3) * PW;
  const acc = shade.rects.filter(r => r.fill === "var(--accent)" && r.y === T1), nit = shade.rects.filter(r => r.fill === "var(--night)" && r.y === T1);
  const winOk = shade.windows.length === acc.length && shade.windows.every((w, i) => Math.abs(acc[i].x - xt(w[0])) < .6 && Math.abs(acc[i].w - (xt(w[1]) - xt(w[0]))) < .6);
  const nightOk = nit.length === 2 && Math.abs(nit[0].w - (xt(shade.rise) - L)) < .6 && Math.abs(nit[1].x - xt(shade.set)) < .6;
  const both = shade.rects.filter(r => r.fill === "var(--accent)" && r.y === T2).length === shade.windows.length && shade.rects.filter(r => r.fill === "var(--accent)" && r.y === T3).length === shade.windows.length;
  info.shade = { windows: shade.windows.length, winOk, nightOk, both };
  checks.push(check("Best-time bands and dark hours line up with the time axis, in all three panels", winOk && nightOk && both && shade.windows.length === 2, info.shade));

  // 9d. Hover or tap shows the wind and waves for that hour, and moving off goes back to the default line.
  await page.locator("#windcard").scrollIntoViewIfNeeded();
  const box = await page.locator("#wchart").boundingBox();
  const hoverAt = async h => { await page.mouse.move(box.x + xOf(h) / W * box.width, box.y + .45 * box.height); await page.waitForTimeout(120); return page.evaluate(() => document.getElementById("wreadout").innerText); };
  const clock = h => `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "AM" : "PM"}`;
  const reads = [];
  for (const h of [3, 8, 13, 17, 22]) {
    const v = vals[idx(h)], text = await hoverAt(h);
    reads.push({ h, ok: text.includes(clock(h)) && text.includes(`${Math.round(v.wind)} mph ${compass(v.dir)}`) && text.includes(`gusts ${Math.round(v.gust)}`) && text.includes(`${v.h.toFixed(1)} ft @ ${Math.round(v.p)} s`) && text.includes(`wave energy ${eText(energy(v.h, v.p))} (${eWord(energy(v.h, v.p))})`), text });
  }
  const guide = await page.evaluate(() => ({ vis: document.getElementById("wguide").getAttribute("visibility"), dots: [document.getElementById("wgw"), document.getElementById("wgh")].map(c => c && c.getAttribute("visibility")), third: document.getElementById("wge").getAttribute("visibility") }));
  await page.mouse.move(5, 5); await page.waitForTimeout(150);
  const after = await page.evaluate(() => ({ vis: document.getElementById("wguide").getAttribute("visibility"), text: document.getElementById("wreadout").innerText }));
  info.hover = { reads, guide, after };
  checks.push(check("Hover shows the right clock time, wind speed, direction, gusts, wave height, period and wave energy for five different hours, with a guide line and a dot on each of the three lines", reads.every(r => r.ok) && guide.vis === "visible" && guide.dots.length === 2 && guide.dots.every(d => d === "visible") && guide.third === "visible", { reads: reads.map(r => `${r.h}: ${r.ok ? "ok" : "WRONG"} ${r.text}`), guide }));
  checks.push(check("Moving the pointer away hides the guide and returns to the default line", after.vis === "hidden" && /^Tap or hover|·/.test(after.text), after));

  // 9e. The threshold lines come from the score model itself, so chart and score can't disagree.
  const marks = await page.evaluate(() => Object.keys(SETTINGS).map(k => { const m = surfMarks(k), f = h => surfFactor(k, { h, p: 0 }); return { setting: k, ...m, justBelowSlip: f(m.slip - .5), atSlip: f(m.slip), justBelowRough: f(m.rough - .5), atRough: f(m.rough) }; }));
  info.marks = marks;
  checks.push(check("Wave threshold lines match surfFactor for every spot type: full points below the first line, fewer at it, and 40% or more lost at the 'rough' line", marks.every(m => m.justBelowSlip === 1 && m.atSlip < 1 && m.justBelowRough > .6 && m.atRough <= .6), marks));

  // With big surf the labelled lines sit where the axis puts them, for a beach and (after overriding the spot type) a pier.
  const lines = async setting => {
    await page.evaluate(({ slug, setting }) => { settingOverrides[slug] = setting; dayCache.clear(); renderDetail(); }, { slug: spot.slug, setting });
    return page.evaluate(() => {
      const svg = document.getElementById("wchart"), tx = [...svg.querySelectorAll("text")];
      const ticks = tx.filter(t => +t.getAttribute("x") === 32 && /^\d+$/.test(t.textContent)).map(t => ({ v: +t.textContent, y: +t.getAttribute("y") - 4 })).filter(k => k.y > 190 && k.y < 300);
      const slip = tx.find(t => t.textContent === "Starts to cost points"), rough = tx.find(t => t.textContent === "Rough");
      return { ticks, slipY: slip && +slip.getAttribute("y") + 4, roughY: rough && +rough.getAttribute("y") + 4, marks: surfMarks(settingOf(state.sel)) };
    });
  };
  await feed({ T0, n: N, vals: vals.map(v => ({ ...v, h: 10, p: 10 })), name: "Ocean Beach", ymd, wave: true });
  const lineAt = (r, v) => { const a = r.ticks.at(0), b = r.ticks.at(-1); return a.y + (v - a.v) * (b.y - a.y) / (b.v - a.v); };
  const beach = await lines("beach"), pier = await lines("pier");
  const lineOk = r => r.slipY != null && Math.abs(r.slipY - lineAt(r, r.marks.slip)) < .6 && r.roughY != null && Math.abs(r.roughY - lineAt(r, r.marks.rough)) < .6;
  info.lines = { beach: { marks: beach.marks, slipY: beach.slipY, roughY: beach.roughY }, pier: { marks: pier.marks, slipY: pier.slipY, roughY: pier.roughY } };
  checks.push(check("With 10 ft waves the 'Starts to cost points' and 'Rough' lines are drawn at the right heights for a beach (2 and 5 ft) and for a pier (4 and 8 ft)", lineOk(beach) && lineOk(pier) && beach.marks.slip === 2 && beach.marks.rough === 5 && pier.marks.slip === 4 && pier.marks.rough === 8, info.lines));
  await page.evaluate(slug => { delete settingOverrides[slug]; }, spot.slug);

  // Long-period swell (14 s or more and 5 ft or more) is flagged, the same condition that takes 15% off the score.
  const longCount = async (h, p) => {
    await feed({ T0, n: N, vals: vals.map(v => ({ ...v, h, p })), name: "Ocean Beach", ymd, wave: true });
    return page.evaluate(() => { const svg = document.getElementById("wchart"); const per = [...svg.querySelectorAll("text")].filter(t => /^\d+ s$/.test(t.textContent)); return { labels: per.length, flagged: per.filter(t => /--hot/.test(t.getAttribute("style") || "")).length, legend: /Long swell/.test(document.getElementById("windcard").innerText) }; });
  };
  const longSw = await longCount(6, 15), shortSw = await longCount(6, 10), smallLong = await longCount(3, 16);
  info.longSwell = { longSw, shortSw, smallLong };
  checks.push(check("Long-period swell (15 s, 6 ft) is flagged on every period label and in the legend; short-period (10 s) or small (3 ft) swell is not", longSw.labels === 9 && longSw.flagged === 9 && longSw.legend && shortSw.flagged === 0 && !shortSw.legend && smallLong.flagged === 0, info.longSwell));

  // 9e2. Wave energy: the formula, and the labelled classes sit where the axis puts them.
  const known = await page.evaluate(() => ({ five13: waveEnergy({ h: 5, p: 13 }), double: waveEnergy({ h: 10, p: 13 }), longer: waveEnergy({ h: 5, p: 26 }), noPeriod: waveEnergy({ h: 5, p: 0 }), none: waveEnergy(null), words: [4.9, 5, 19.9, 20, 49.9, 50].map(energyWord) }));
  const e0 = energy(5, 13);
  info.energy = { known, expected: e0 };
  checks.push(check("Wave energy follows the formula: 5 ft at 13 s is about 14.8 kW/m, doubling the height quadruples it, doubling the period doubles it, no period gives no figure, and the class words switch at 5, 20 and 50", Math.abs(known.five13 - e0) < 1e-6 && Math.abs(e0 - 14.8) < .1 && Math.abs(known.double / known.five13 - 4) < 1e-9 && Math.abs(known.longer / known.five13 - 2) < 1e-9 && known.noPeriod === null && known.none === null && known.words.join() === "gentle,moderate,moderate,strong,strong,very powerful", { ...known, e0 }));
  const classes = async (h, p) => {
    await feed({ T0, n: N, vals: vals.map(v => ({ ...v, h, p })), name: "Ocean Beach", ymd, wave: true });
    return page.evaluate(({ T3, H3 }) => {
      const svg = document.getElementById("wchart"), tx = [...svg.querySelectorAll("text")];
      const ticks = tx.filter(t => +t.getAttribute("x") === 32 && /^\d+$/.test(t.textContent)).map(t => ({ v: +t.textContent, y: +t.getAttribute("y") - 4 })).filter(k => k.y > T3 - 1 && k.y < T3 + H3 + 1);
      const lab = n => { const t = tx.find(e => e.textContent === n); return t ? +t.getAttribute("y") + 4 : null; };
      return { ticks, labels: { 5: lab("Moderate"), 20: lab("Strong"), 50: lab("Very powerful") } };
    }, { T3, H3 });
  };
  const big = await classes(10, 14), calm = await classes(2, 8);
  const eMap = r => { const a = r.ticks.at(0), b = r.ticks.at(-1); return v => a.y + (v - a.v) * (b.y - a.y) / (b.v - a.v); };
  const bigMap = eMap(big);
  const classOk = [5, 20, 50].every(v => big.labels[v] != null && Math.abs(big.labels[v] - bigMap(v)) < .6);
  info.energyClasses = { big: big.labels, calm: calm.labels };
  checks.push(check("With 64 kW/m waves the 'Moderate', 'Strong' and 'Very powerful' lines are drawn at 5, 20 and 50 on the energy axis; with 1.5 kW/m waves only lines inside the scale appear", classOk && calm.labels[5] != null && calm.labels[20] == null && calm.labels[50] == null, info.energyClasses));

  // 9e3. Sunrise and sunset: dotted lines and times on both charts, in the right place, and matching the Light figure.
  await feed({ T0, n: N, vals, name: "Ocean Beach", ymd, wave: true });
  const sunInfo = await page.evaluate(() => {
    const dd = dayData(state.sel, state.ymd);
    const grab = id => { const svg = document.getElementById(id); return { lines: [...svg.querySelectorAll(".sunline")].map(l => +l.getAttribute("x1")), labels: [...svg.querySelectorAll(".suntext")].map(t => t.textContent), suns: svg.querySelectorAll("circle[fill='var(--sun)']").length, dark: [...svg.querySelectorAll("rect")].filter(r => r.getAttribute("fill") === "var(--night)").map(r => [+r.getAttribute("x"), +r.getAttribute("width")]) }; };
    const light = [...document.querySelectorAll(".fact")].find(f => /LIGHT/i.test(f.innerText)).innerText.replace(/\s+/g, " ");
    return { start: dd.start, rise: dd.sun.rise, set: dd.sun.set, tide: grab("chart"), wind: grab("wchart"), light };
  });
  const sx = t => L + (t - sunInfo.start) / (24 * 3600e3) * PW;
  const sunOk = c => c.lines.length === 2 && Math.abs(c.lines[0] - sx(sunInfo.rise)) < .6 && Math.abs(c.lines[1] - sx(sunInfo.set)) < .6 && c.suns === 2
    && /^Sunrise \d{1,2}:\d\d [AP]M$/.test(c.labels[0] || "") && /^Sunset \d{1,2}:\d\d [AP]M$/.test(c.labels[1] || "") && sunInfo.light.includes(c.labels[0]) && sunInfo.light.includes(c.labels[1])
    && Math.abs(c.dark[0][1] - (sx(sunInfo.rise) - L)) < .6 && Math.abs(c.dark[1][0] - sx(sunInfo.set)) < .6;
  info.sun = { light: sunInfo.light, tide: sunInfo.tide.labels, wind: sunInfo.wind.labels };
  checks.push(check("Sunrise and sunset appear on the tide chart and on the wind chart: a dotted line and sun at the right time on the axis, the dark shading ends there, and the times match the Light figure", sunOk(sunInfo.tide) && sunOk(sunInfo.wind), info.sun));

  const clear = id => page.evaluate(id => {
    const svg = document.getElementById(id), vb = svg.viewBox.baseVal;
    const texts = [...svg.querySelectorAll("text")].map(t => { const b = t.getBBox(); return { s: t.textContent, sun: t.classList.contains("suntext"), x1: b.x, y1: b.y, x2: b.x + b.width, y2: b.y + b.height }; });
    const hit = (a, b) => a.x1 < b.x2 - .5 && b.x1 < a.x2 - .5 && a.y1 < b.y2 - .5 && b.y1 < a.y2 - .5;
    const bad = []; texts.forEach((a, i) => { if (a.sun && (a.x1 < 0 || a.y1 < 0 || a.x2 > vb.width)) bad.push("outside: " + a.s); texts.forEach((b, j) => { if (j > i && (a.sun || b.sun) && hit(a, b)) bad.push(a.s + " / " + b.s); }); });
    return { texts: texts.length, bad };
  }, id);
  const seasons = [];
  for (const [y, m, d] of [[2026, 11, 21], [2027, 2, 20], [2027, 5, 21], [2027, 8, 22]]) {
    const n = 200, t0 = Date.UTC(y, m, d - 3), v = Array.from({ length: n }, (_, i) => series(i)), date = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    await feed({ T0: t0, n, vals: v, name: "Ocean Beach", ymd: date, wave: true });
    seasons.push({ date, tide: await clear("chart"), wind: await clear("wchart") });
  }
  info.labelOverlap = seasons;
  checks.push(check("The sunrise and sunset labels never touch another label or leave the chart, on the shortest and longest days and both equinoxes, on both charts", seasons.every(r => r.tide.bad.length === 0 && r.wind.bad.length === 0 && r.tide.texts > 8 && r.wind.texts > 20), seasons.map(r => `${r.date}: tide ${r.tide.bad.join("; ") || "clear"}, wind ${r.wind.bad.join("; ") || "clear"}`)));

  // The Conditions card shows the wave energy for the best window.
  await feed({ T0, n: N, vals, name: "Ocean Beach", ymd, wave: true });
  const fact = await page.evaluate(() => { const dd = dayData(state.sel, state.ymd), w = dd.windows[0]; return { text: [...document.querySelectorAll(".fact")].find(x => /SURF/i.test(x.innerText)).innerText.replace(/\s+/g, " "), h: w.sea.h, p: w.sea.p }; });
  info.fact = fact;
  checks.push(check("The Conditions card's Surf figure includes the wave energy for the best window", fact.text.includes(`${eText(energy(fact.h, fact.p))} wave energy`), fact));

  // 9f. Cases without data.
  const sheltered = await page.evaluate(({ T0, N, vals, ymd }) => {
    const s = STATIONS.find(x => !exposedOf(x)); if (!s) return null;
    LIVE.wx[s.id] = { t0: T0, n: N, temp: Array(N).fill(55), rain: Array(N).fill(5), precip: Array(N).fill(0), wind: vals.map(v => v.wind), gust: vals.map(v => v.gust), dir: vals.map(v => v.dir) };
    state.ymd = ymd; dayCache.clear(); render(); pick(s.slug, false);
    const svg = document.getElementById("wchart"), texts = [...svg.querySelectorAll("text")].map(t => t.textContent);
    return { name: s.name, wind: texts.includes("Wind (mph)"), waves: texts.includes("Waves (ft)"), note: document.querySelector("#windcard .wnote").textContent, height: +svg.getAttribute("viewBox").split(" ")[3] };
  }, { T0, N, vals, ymd });
  info.sheltered = sheltered;
  checks.push(check("A sheltered spot shows only the wind panel and says ocean swell doesn't reach it", sheltered && sheltered.wind && !sheltered.waves && /Sheltered: ocean swell doesn't reach/.test(sheltered.note) && sheltered.height < 250, sheltered));

  await feed({ T0, n: N, vals, name: "Ocean Beach", ymd, wave: false });
  const noWaves = await page.evaluate(() => ({ chart: !!document.getElementById("wchart"), waves: [...document.querySelectorAll("#wchart text")].some(t => t.textContent === "Waves (ft)"), note: document.querySelector("#windcard .wnote").textContent }));
  info.noWaves = noWaves;
  checks.push(check("If only the wind forecast arrived, the chart shows wind alone and says the wave forecast isn't available", noWaves.chart && !noWaves.waves && /wave forecast isn't available/.test(noWaves.note), noWaves));

  const far = await page.evaluate(() => { state.ymd = ymdAdd(localToday(), 40); dayCache.clear(); render(); return { chart: !!document.getElementById("wchart"), text: document.getElementById("windcard").innerText.replace(/\n/g, " ") }; });
  info.far = far;
  checks.push(check("A date beyond the forecast shows no chart and says forecasts reach about a week ahead, instead of drawing nothing or guessing", !far.chart && /No wind or wave forecast yet/.test(far.text) && /about a week ahead/.test(far.text), far));

  // 9g. Clock-change days have 23 and 25 hours: the chart still has one point per hour and the right spacing.
  const dst = async (y, m, d, label) => {
    const n = 120, t0 = Date.UTC(y, m, d - 2), v = Array.from({ length: n }, (_, i) => series(i));
    await feed({ T0: t0, n, vals: v, name: "Ocean Beach", ymd: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, wave: true });
    return page.evaluate(() => { const dd = dayData(state.sel, state.ymd), svg = document.getElementById("wchart"), w = svg.querySelector('path[stroke="var(--windc)"][stroke-width="2.4"]').getAttribute("d").split("L").map(p => +p.replace("M", "").split(",")[0]); return { hours: (dd.end - dd.start) / 3600e3, points: w.length, spacing: +(w[1] - w[0]).toFixed(2), last: +w.at(-1).toFixed(1), labels: [...svg.querySelectorAll("text")].map(t => t.textContent).filter(t => /^\d+[ap]$/.test(t)) }; });
  };
  const spring = await dst(2027, 2, 14), fall = await dst(2027, 10, 7);
  info.clockChange = { spring, fall };
  checks.push(check("Clock-change days: 23 hours (Mar 14, 2027) and 25 hours (Nov 7, 2027) give 24 and 26 points that end at the right edge", spring.hours === 23 && spring.points === 24 && Math.abs(spring.spacing - PW / 23) < .1 && spring.last === W - R && fall.hours === 25 && fall.points === 26 && Math.abs(fall.spacing - PW / 25) < .1 && fall.last === W - R, info.clockChange));

  // 9h. Glossary, and the swell-versus-surf explanation.
  const gloss = await page.evaluate(() => { const g = document.getElementById("gloss"); return { summary: g.querySelector("summary").textContent, terms: [...g.querySelectorAll("dt")].map(d => d.textContent), surf: [...g.querySelectorAll("dt")].find(d => d.textContent === "Surf").nextElementSibling.textContent, swell: [...g.querySelectorAll("dt")].find(d => d.textContent === "Swell").nextElementSibling.textContent, energy: [...g.querySelectorAll("dt")].find(d => d.textContent === "Wave energy").nextElementSibling.textContent }; });
  info.gloss = gloss;
  checks.push(check("The glossary explains swell, surf, wave period, wave energy and gusts, and says how this page's surf figure relates to swell", ["Swell", "Surf", "Wave period", "Wave energy", "Gusts"].every(t => gloss.terms.includes(t)) && /kilowatts per meter/.test(gloss.energy) && /square of the height/.test(gloss.energy) && /storms far out at sea/.test(gloss.swell) && /total wave height/.test(gloss.surf) && /swell and wind waves together/.test(gloss.surf), gloss));

  // 9i. Colors: lines and labels are readable in light and dark (3:1 for lines, 4.5:1 for text).
  await site.close();
  const colorRows = [];
  for (const scheme of ["light", "dark"]) {
    const s2 = await openSite({ colorScheme: scheme });
    const c = await s2.page.evaluate(() => { const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim(); return { surface: g("--surface"), windc: g("--windc"), seac: g("--seac"), fair: g("--fair"), hot: g("--hot"), warm: g("--warm"), muted: g("--muted"), ink: g("--ink") }; });
    colorRows.push({ scheme, ...c, wind: +contrast(c.windc, c.surface).toFixed(2), sea: +contrast(c.seac, c.surface).toFixed(2), fairLine: +contrast(c.fair, c.surface).toFixed(2), hotText: +contrast(c.hot, c.surface).toFixed(2), warmText: +contrast(c.warm, c.surface).toFixed(2), mutedText: +contrast(c.muted, c.surface).toFixed(2) });
    await s2.close();
  }
  info.colors = colorRows;
  checks.push(check("Chart colors are readable in light and dark mode: lines at least 3:1 against the card, text labels at least 4.5:1", colorRows.every(r => r.wind >= 3 && r.sea >= 3 && r.fairLine >= 3 && r.hotText >= 4.5 && r.warmText >= 4.5 && r.mutedText >= 4.5), colorRows.map(r => `${r.scheme}: wind ${r.wind}, waves ${r.sea}, line ${r.fairLine}, hot text ${r.hotText}, warm text ${r.warmText}, muted ${r.mutedText}`)));

  // 9j. A phone, with no forecast at all (every outside request blocked): the card explains instead of leaving a gap, and nothing overflows.
  const ph = await openSite({ viewport: { width: 390, height: 844 } });
  await ph.page.waitForFunction(() => typeof topLive !== "undefined" && topLive === "done", null, { timeout: 15000 });
  await ph.page.evaluate(() => { state.ymd = ymdAdd(localToday(), 2); render(); }); await ph.page.waitForTimeout(400);
  const none = await ph.page.evaluate(() => ({ chart: !!document.getElementById("wchart"), text: document.getElementById("windcard").innerText.replace(/\n/g, " "), scrollWidth: document.documentElement.scrollWidth }));
  // and with data: the chart scrolls inside its card but the page itself doesn't scroll sideways
  await ph.page.evaluate(({ T0, N, vals }) => {
    const s = STATIONS.find(x => x.name === "Ocean Beach");
    LIVE.wx = LIVE.wx || {}; LIVE.wx[s.id] = { t0: T0, n: N, temp: Array(N).fill(55), rain: Array(N).fill(5), precip: Array(N).fill(0), wind: vals.map(v => v.wind), gust: vals.map(v => v.gust), dir: vals.map(v => v.dir) };
    LIVE.sea[s.id] = { t0: T0, n: N, h: vals.map(v => v.h), p: vals.map(v => v.p) }; state.ymd = "2026-12-19"; dayCache.clear(); render(); pick(s.slug, false);
  }, { T0, N, vals });
  await ph.page.waitForTimeout(300);
  const withData = await ph.page.evaluate(() => { const w = document.querySelector("#windcard .chartwrap"); return { chart: !!document.getElementById("wchart"), scrollWidth: document.documentElement.scrollWidth, wrapScrolls: w.scrollWidth > w.clientWidth, cardWidth: Math.round(document.getElementById("windcard").getBoundingClientRect().width) }; });
  info.phone = { none, withData, errors: ph.errors };
  checks.push(check("Phone (390 px): with no forecast the card explains why and still gives sunrise and sunset; with a forecast the chart scrolls inside its card and the page doesn't scroll sideways", !none.chart && /No wind or wave forecast yet/.test(none.text) && /Sunrise \d{1,2}:\d\d [AP]M · Sunset \d{1,2}:\d\d [AP]M/.test(none.text) && none.scrollWidth <= 390 && withData.chart && withData.scrollWidth <= 390 && ph.errors.length === 0, info.phone));
  await ph.close();

  info.errors = site.errors;
  checks.push(check("No page errors during any of these steps", site.errors.length === 0, site.errors));
  save("windwaves.json", { checks, info });
  for (const c of checks) console.log(c.pass ? "PASS" : "FAIL", c.label, JSON.stringify(c.detail).slice(0, 460));
  process.exit(checks.every(c => c.pass) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
