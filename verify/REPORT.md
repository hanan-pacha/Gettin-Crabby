# Verification report

Run 2026-12-20 02:45 UTC against the build in `docs/index.html`. **100 of 101 checks passed.** The protocol, sources and criteria are in [README.md](README.md); the model is described in [../METHODOLOGY.md](../METHODOLOGY.md).

## 1. Tide predictions vs NOAA

| Result | Check | Measured |
|---|---|---|
| ✅ Pass | Favorites: high/low times vs NOAA (median ≤ 3 min, 95th pct ≤ 10 min, max ≤ 20 min) | n 3292, median 1.778, 95th pct 6.078, max 18.768 |
| ❌ Miss | Favorites: high/low heights vs NOAA (median ≤ 0.05 ft, 95th pct ≤ 0.15 ft, max ≤ 0.3 ft) | n 3292, median 0.054, 95th pct 0.111, max 0.154<br>**Note:** Median 0.054 ft against a 0.05 ft criterion (about half an inch; no bias, max 0.15 ft). Re-running with all 37 harmonic constituents gives the same difference, so it comes from small differences between the open-source tide library and NOAA's own prediction program, not from the data. Heights are shown to 0.1 ft and the score uses relative water level, so this does not change any forecast. Left as a recorded miss rather than loosening the criterion after the fact. |
| ✅ Pass | Favorites: no missing or extra highs/lows | events: 3292; missingOrExtra: 0 |
| ✅ Pass | Search stations: high/low times vs NOAA (95th pct ≤ 15 min) | n 3186, median 1.923, 95th pct 3.482, max 9.94 |
| ✅ Pass | Search stations: high/low heights vs NOAA (95th pct ≤ 0.25 ft) | n 3186, median 0.043, 95th pct 0.1, max 0.188 |
| ✅ Pass | Search stations: missing or extra highs/lows ≤ 1% | events: 3186; missingOrExtra: 0 |
| ✅ Pass | Search stations: NOAA has predictions for every station | failed: none |
| ✅ Pass | Full tide curve at reference stations (RMSE ≤ 0.1 ft, max ≤ 0.25 ft) | id 9419750, name Crescent City Harbor, points 128, rmse 0.06, max 0.107; id 9418767, name North Jetty, points 128, rmse 0.064, max 0.116; id 9418024, name Shelter Cove, points 128, rmse 0.084, max 0.128; id 9417426, name Noyo Harbor, points 128, rmse 0.083, max 0.127; id 9416841, name Point Arena Pier, points 128, rmse 0.07, max 0.122; id 9415020, name Drakes Beach, points 128, rmse 0.066, max 0.114 … (7) |

## 2. Sun, moon, clock and season

| Result | Check | Measured |
|---|---|---|
| ✅ Pass | Sunrise vs astral (95th pct ≤ 2 min, max ≤ 4 min) | n 6816, median 0.28, 95th pct 0.63, max 0.69 |
| ✅ Pass | Sunset vs astral (95th pct ≤ 2 min, max ≤ 4 min) | n 6816, median 0.6, 95th pct 1.48, max 1.67 |
| ✅ Pass | Moon illuminated fraction vs PyEphem (max error ≤ 0.08) | n 426, median 0, 95th pct 0, max 0 |
| ✅ Pass | Moon phase name matches on the day of every new, quarter and full moon | events: 58; mismatches: none |
| ✅ Pass | Local midnight matches zoneinfo for every day, including clock changes | days: 426; mismatches: none |
| ✅ Pass | Dungeness season matches the regulation for every favorite and day (Oct 2026 – Dec 2029) | spotDays: 19008; mismatches: none |
| ✅ Pass | Opener rule reproduces past opening days (2021–2026) | page: 2021: 6; 2022: 5; 2023: 4; 2024: 2; 2025: 1; 2026: 7; 2027: 6; known: 2021: 6; 2022: 5; 2023: 4; 2024: 2; 2025: 1; 2026: 7 |
| ✅ Pass | Every favorite's region matches the region rules | none |
| ✅ Pass | No favorite is inside the bay outline | none |
| ✅ Pass | No built-in search place is inside the bay outline | none |
| ✅ Pass | Bay outline puts all bay-side, river-arm and Delta points inside and every Pacific, Tomales, Humboldt and Bodega point outside | points: 51; shouldBeInside: none; shouldBeOutside: none |

## 3. Built-in places

| Result | Check | Measured |
|---|---|---|
| ✅ Pass | Every built-in place is within 1 mile of its OpenStreetMap location | places: 46; outside: none |
| ✅ Pass | Every built-in place has a tide station within 25 miles | none |
| ✅ Pass | No built-in place is in or next to a protected area that bans snaring | none |
| ✅ Pass | No built-in place is inside San Francisco Bay, San Pablo Bay or the waters east of them (Dungeness can't be taken there) | none |

## 4. Live services and deployed site

| Result | Check | Measured |
|---|---|---|
| ✅ Pass | NOAA tide predictions: answers, matches the parsed shape, allows browser access (CORS) | status: 200; cors: *; shape: true |
| ✅ Pass | Photon place search: answers, matches the parsed shape, allows browser access (CORS) | status: 200; cors: *; shape: true |
| ✅ Pass | Nominatim place search: answers, matches the parsed shape, allows browser access (CORS) | status: 200; cors: *; shape: true |
| ✅ Pass | Open-Meteo (weather, surf, geocoding): answers in the parsed shape, or is only rate-limiting this test machine | forecast: status: 200; cors: *; shape: true; marine: status: 200; cors: *; shape: true; geocoding: status: 200; cors: *; shape: true |
| ✅ Pass | NOAA live water data: at least one favorite has water temperature and water level | withTemp: Crescent City Harbor; North Jetty; Point Arena Pier; Drakes Beach; withLevel: Crescent City Harbor; North Jetty; Point Arena Pier; Drakes Beach |
| ✅ Pass | GitHub Pages serves the committed docs/index.html | status: 200; deployed: b1f00df523d1c457; committed: b1f00df523d1c457; workingCopy: b1f00df523d1c457 |
| ✅ Pass | End to end: live data indicator turns on and names only the sources that loaded | indicator: Live wind, surf and water data; pageHasWind: true; pageHasSurf: true; testCallWind: 200; testCallSurf: 200 |
| ✅ Pass | End to end: Crescent City Harbor shows NOAA's live water reading | Right now: 56, fair (held back by wind). Incoming tide at 4.3 ft, slow current. High tide in 1 hr 30 min (8:14 PM). Water is running 0.5 ft above the prediction (often onshore wind or rain runoff). Water temperature 57°F. NOAA, 15 min ago |
| ✅ Pass | End to end: typing 'baker' finds Baker Beach | Baker Beach beach · San Francisco Tides 1.3 mi away; Baker-Barry Tunnel tunnel · Marin, CA Bay or Delta: no Dungeness |
| ✅ Pass | End to end: typing 'ocean beach' finds San Francisco's Ocean Beach and no out-of-area results | Ocean Beach San Francisco · favorite 12 Slow |
| ✅ Pass | End to end: no page errors and no sideways scrolling on a phone | errors: none; scrollWidth: 390 |

## 5. Snaring score behavior

| Result | Check | Measured |
|---|---|---|
| ✅ Pass | Every score is a whole number from 0 to 100, over a full year at every favorite | samples: 846800; outOfRange: 0; windowsOutsideLight: 0; overlapping: 0 |
| ✅ Pass | Best windows stay between first light and an hour after sunset, and the two never overlap | samples: 846800; outOfRange: 0; windowsOutsideLight: 0; overlapping: 0 |
| ✅ Pass | Slack water scores clearly above strong current (daylight, at least 1.4×) | slack: 35; strong: 25; nSlack: 154048; nStrong: 10686 |
| ✅ Pass | At slack water, dawn scores above midday | dawn: 38; noon: 34 |
| ✅ Pass | Factor shapes: current, water level, rising tide, wind, rain, surf, swell period, muddy water and light all push the right way | tideFallsWithCurrent: true; tideRisesWithWater: true; shoreCaresMoreAboutWater: true; risingBeatsFalling: true; windHurts: true; rainHurts: true; surfHurts: true; jettyStricterThanPier: true; longPeriodSwellHurts: true; muddyWaterHurts: true; lightOrder: true |
| ✅ Pass | Closed Dungeness season keeps ocean spots at 15 or below | maxDayScore: 10; spotDaysChecked: 2918 |
| ✅ Pass | The domoic acid closure (Ten Mile SMR to Reading Rock SMPAs) keeps every favorite inside it at 15 or below all season | spots: Trinidad Pier; Woodley Island; North Jetty; Shelter Cove; maxDayScore: 10 |
| ✅ Pass | Every favorite outside the closure is open on Dec 6, 2026 | true |
| ✅ Pass | 'Why it scores N' stays short: at most 4 reasons of at most 60 characters, never empty | windows: 7552; maxLines: 4; maxLen: 43; empty: 0 |
| ✅ Pass | 'Why it scores N' names the right main drag: current, wind, surf, closed season, protected area, none at a perfect dawn | strongCurrent: move; strongWind: wind; bigSurf: surf; closedSeason: season; protectedArea: mpa; perfectDawn: none |
| ✅ Pass | Rankings are robust: ±20% on any one model number keeps day rankings (median Spearman ≥ 0.85) and best-window times (≥ 80% within an hour) | change wTide ×0.80, medianRho 0.996, minRho 0.995, bestWindowSame 0.885; change wTide ×1.20, medianRho 0.995, minRho 0.994, bestWindowSame 0.984; change exp ×0.80, medianRho 0.998, minRho 0.997, bestWindowSame 0.996; change exp ×1.20, medianRho 0.998, minRho 0.997, bestWindowSame 0.996; change kMove ×0.80, medianRho 0.999, minRho 0.998, bestWindowSame 0.994; change kMove ×1.20, medianRho 0.999, minRho 0.998, bestWindowSame 0.995 … (12) |

## 6. Header animation

| Result | Check | Measured |
|---|---|---|
| ✅ Pass | Loop seam: at the start and end of the loop no scene part is visible, and the two frames differ only by anti-aliasing noise (≤ 24 of 255 levels), phone and desktop, light and dark | width 1280, scheme light, cycleSeconds 14.82, visibleAtStart , visibleAtEnd , pixelsOverNoise 0, noisePixels 0, maxDifference 0; width 1280, scheme dark, cycleSeconds 14.82, visibleAtStart , visibleAtEnd , pixelsOverNoise 0, noisePixels 0, maxDifference 0; width 390, scheme light, cycleSeconds 12.76, visibleAtStart , visibleAtEnd , pixelsOverNoise 0, noisePixels 0, maxDifference 0; width 390, scheme dark, cycleSeconds 12.76, visibleAtStart , visibleAtEnd , pixelsOverNoise 0, noisePixels 0, maxDifference 0 |
| ✅ Pass | Handoffs: no pose value jumps between steps (position ≤ 1 px, angles ≤ 3°) at all 13 boundaries | 1280px light: 175 compared, 0 jumps ; 1280px dark: 175 compared, 0 jumps ; 390px light: 175 compared, 0 jumps ; 390px dark: 175 compared, 0 jumps  |
| ✅ Pass | Real time: the scene moves on its own and raises no page errors | moved: true; pixelsChanged: 7896; errors: none |
| ✅ Pass | Reduced motion: the scene stands still and offers 'Play Pinchy', which starts it | reducedLabel: Play Pinchy; reducedStill: true; playLabel: Pause Pinchy; playMoves: true; pausedLabel: Play Pinchy; pauseHolds: true; saved: off; afterReload: Play Pinchy |
| ✅ Pass | Pause control: 'Pause Pinchy' freezes the scene, and the choice is remembered after a reload | reducedLabel: Play Pinchy; reducedStill: true; playLabel: Pause Pinchy; playMoves: true; pausedLabel: Play Pinchy; pauseHolds: true; saved: off; afterReload: Play Pinchy |
| ✅ Pass | The scene never captures clicks (every scene element ignores the pointer) | none |
| ✅ Pass | Desktop (1024, 1280, 1440 px): Pinchy, the snare and his bubbles never cross the title, text, date controls or speech bubble | none |

## 7. Dungeness-only, Pacific coast

| Result | Check | Measured |
|---|---|---|
| ✅ Pass | No rock crab option: the page source never mentions rock crab, and there is no species switch | mentions: 0; switches: 0 |
| ✅ Pass | Region filters are the four Pacific-coast regions only, and no favorite is inside the bays | regions: All; SF & South Coast; Marin & Sonoma; Mendocino; Humboldt & Del Norte; favorites: 16; inBayWaters: none |
| ✅ Pass | Search: bay and Delta results (Berkeley Marina, Benicia) are marked 'no Dungeness', can't be opened, and explain why | rows: text Berkeley Marina / marina · Berkeley, CA / Bay or Delta: no Dungeness, disabled true; text Benicia State Recreation Area / park · Benicia, CA / Bay or Delta: no Dungeness, disabled true; message: Berkeley Marina is in San Francisco Bay or the waters east of it. Dungeness can't be taken in San Francisco or San Pablo Bay, and Gettin’ Crabby! doesn't cover the waters east of them. Try Ocean Beach, Pacifica Pier or Pillar Point Harbor. |
| ✅ Pass | Search: an ocean-side result (Fort Funston) opens and is scored for Dungeness | row: text: Fort Funston / beach · San Francisco, CA / Tides 4.3 mi away; disabled: false; opened: name: Fort Funston; region: SF & South Coast; open: true |
| ✅ Pass | Shared links: a link to a spot in the bay is refused with an explanation, and a link to a removed favorite says it is gone | linkMsg: Dungeness can't be taken in San Francisco or San Pablo Bay, and Gettin’ Crabby! doesn't cover the waters east of them. Try Ocean Beach, Pacifica Pier or Pillar Point Harbor.; selectionUnchanged: true; staleMsg: That spot isn't listed any more. Gettin’ Crabby! now covers Dungeness on the Pacific coast, so San Francisco Bay spots were removed. |
| ✅ Pass | Saved places: a place inside the bay is dropped on load, an ocean place is kept | Fort Funston |
| ✅ Pass | Closure: every favorite from Ten Mile (39°33.3′ N) to Reading Rock (41°17.6′ N) is closed on Dec 6, 2026 and the rest are open, with a note naming Reading Rock | closed: Trinidad Pier; Woodley Island; North Jetty; Shelter Cove; open: Crescent City Harbor; Noyo Harbor; Point Arena Pier; Bodega Bay; Lawson's Landing; Marshall … (12); note: Domoic acid closure. CDFW delayed the Dungeness opener from the southern boundary of the Reading Rock marine protected areas (41°17.6′ N, north of Trinidad) to  |
| ✅ Pass | Out of season: the page says the score is a tide guide and doesn't mention another crab | tideGuide: true; rock: false |
| ✅ Pass | Near me: inside the bay it says so and picks the closest Pacific-coast favorite; on the coast it opens your location | bayNear: msg: You're by San Francisco Bay, where Dungeness can't be taken. The closest Pacific coast spot is Ocean Beach, 15 mi away.; sel: Ocean Beach; isFavorite: true; places: 1; coastNear: msg: Tides from NOAA Santa Cruz, 0.5 mi from you.; sel: Near you; place: true |
| ✅ Pass | No page errors during any of these steps | none |

## 8. Spot list (top 20)

| Result | Check | Measured |
|---|---|---|
| ✅ Pass | Top 20: exactly 20 distinct spots, ranked 1 to 20 with scores that never go up, in the same order as the page's own scores | title: Top 20 spots on Mon, Dec 21; count: 20; firstFive: 1. Spud Point Marina 88; 2. Bodega Bay 88; 3. Dillon Beach 88; 4. Pacifica Pier 88; 5. Campbell Cove 88 |
| ✅ Pass | Top 20: no closed, out-of-season or no-take protected spot is listed, and nothing left out scores higher than number 20 | spotsRanked: 61; favorites: 16; builtIn: 45; closedByCdfw: Trinidad Pier; Woodley Island; North Jetty; Shelter Cove; Clam Beach; Moonstone Beach … (9); twentieth: 87; nextBest: 87 |
| ✅ Pass | Top 20: the list says what it leaves out, and that scores use tides and light only when there is no wind or surf forecast | Not listed: 9 closed by CDFW's domoic acid delay. Scores use tides, light and season only, because the wind and surf forecasts aren't available. |
| ✅ Pass | One list only: the page has a single ranked list of spots, with no second 'best spots' section and no spot shown twice | oldSection: false; oldRows: 0; rankedHeadings: 1; rowsOnPage: 20; distinct: 20 |
| ✅ Pass | 'Show all' lists every ranked spot in score order, 'Show the top 20 only' goes back, and the title follows | button: Show all 52 spots; rowsAll: 52; titleAll: Best spots on Mon, Dec 21; buttonAll: Show the top 20 only; distinct: 52; sorted: true; rowsBack: 20; titleBack: Top 20 spots on Mon, Dec 21 |
| ✅ Pass | Every spot has its own id, so two favorites on one tide station keep separate wind, surf and scores (a gale at Santa Cruz Wharf doesn't touch Capitola Wharf) | spots: 61; unique: 61; sameStation: true; galeAtSantaCruz: 26; calmAtCapitola: 87 |
| ✅ Pass | Wind and surf: once the favorites have their forecast, built-in places still waiting for theirs are held back, with 'still checking' while loading and 'left out' once it has failed | loading: Not listed: 9 closed by CDFW's domoic acid delay. Still checking wind and surf at 40 more spots…; done: Not listed: 9 closed by CDFW's domoic acid delay. 40 spots are left out because their wind or surf forecast isn't available right now.; listed: 12 |
| ✅ Pass | Wind and surf: with every spot forecast, the list mixes favorites and built-in places and the 'still checking' note is gone | fromFavorites: 9; fromBuiltIn: 11; note: Not listed: 9 closed by CDFW's domoic acid delay. |
| ✅ Pass | Wind and surf move the ranking: a 30 mph gale drops the top spot out of first place, and 12 ft surf pushes every open beach out of the top 20 | gale: at-38327n-123058w-s9415625-spud-point-marina went from 1 to off the list; beachesInTop20Calm: 8; beachesInTop20BigSurf: 0 |
| ✅ Pass | Pinchy's pick is the same spot as number 1 in the list | bubble: at-38327n-123058w-s9415625-spud-point-marina; first: at-38327n-123058w-s9415625-spud-point-marina; text: PINCHY'S PICK MONDAY Spud Point Marina, Bodega Bay · 6:30–8:30 AM · score 88 |
| ✅ Pass | Region chips count favorites and built-in places together, and a region shows only its own spots | all: 61; regionTotal: 61; listSpots: 61; mendocinoChip: 5; mendocinoRows: 5; mendocinoOnly: true; title: Best spots on Mon, Dec 21 |
| ✅ Pass | Search 'doran' finds Doran Beach in the list (once) and in the results panel under the search box | rows: Doran Beach; panelRows: Doran Beach; title: Best spots on Mon, Dec 21 |
| ✅ Pass | Saving a built-in place: it joins ★ Saved, is still there after a reload (listed once), and un-saving removes it from Saved but not from the coast list | star: slug: at-38327n-123058w-s9415625-spud-point-marina; saved: at-38327n-123058w-s9415625-spud-point-marina; chip: All61 spots; ★ Saved1; SF & South Coast22; Marin & Sonoma21; Mendocino5; Humboldt & Del Norte13; star2: rows: at-38327n-123058w-s9415625-spud-point-marina; listedOnce: 1; star3: saved: 0; regionNow: All; stillInList: true |
| ✅ Pass | Tapping a favorite opens it and scrolls up to its details | sel: bodega-bay-bodega-harbor-entrance; place: false; name: Bodega Bay; eyebrow: Marin & Sonoma · Dungeness; hash: bodega-bay-bodega-harbor-entrance; detailTop: 0 |
| ✅ Pass | Tapping a built-in beach or pier opens it, labels it 'Beach or pier', updates the link and scrolls up | sel: at-38327n-123058w-s9415625-spud-point-marina; place: true; name: Spud Point Marina; eyebrow: Beach or pier · Marin & Sonoma · Dungeness; hash: at-38327n-123058w-s9415625-spud-point-marina; detailTop: 0; via: top |
| ✅ Pass | Phone (390 px): the list shows 20 rows with a 'Show all' button and nothing scrolls sideways | scrollWidth: 390; listWidth: 356; rows: 20; rowsOverflow: 0; moreButton: true |
| ✅ Pass | Out of season: the list says the season is closed and offers 'Show opening day', which shows 20 spots on opening day; the date arrows re-rank it | off: text: z
z
Dungeness season is closed on this date. It opens Sat, Nov 6. Scores are a tide guide until then.
Show opening day
1
Pescadero State Beach
Pescadero · Beach
9
Slow
Best 9:40–11:40 AM
2
Albion River
Albion · Beach
8
S; button: true; title: Top 20 spots on Wed, Sep 15; rows: 20; opening: ymd: 2027-11-06; rows: 20; title: Top 20 spots on Sat, Nov 6; banner: false; next: title: Top 20 spots on Sun, Nov 7; rows: 20 |
| ✅ Pass | No page errors during any of these steps | none |

## 9. Wind, waves, wave energy and sun times chart

| Result | Check | Measured |
|---|---|---|
| ✅ Pass | The chart sits between the tide chart and 'Next 7 days', with a wind panel, a waves panel and a wave energy panel | chart: true; title: Wind, waves and wave energy through the day; panels: Wind (mph); Waves (ft); Wave energy (kW per m of shore); heading: Tide and score through the day; next: Next 7 days; aria: Wind speed, wave height and wave energy through the day, with sunrise and sunset. Tap or hover for details. |
| ✅ Pass | Plotted wind, gust, wave height and wave energy points match the forecast at all 25 hour marks, to within 0.6 px of where the axis labels put them | counts: wind: 25; gust: 25; sea: 25; energy: 25; worstPx: wind: 0.04000000000000625; gust: 0.040000000000020464; sea: 0.040000000000020464; energy: 0.048944243916821506; x: 0.05000000000001137; ticks: 15 |
| ✅ Pass | Best-time bands and dark hours line up with the time axis, in all three panels | windows: 2; winOk: true; nightOk: true; both: true |
| ✅ Pass | Hover shows the right clock time, wind speed, direction, gusts, wave height, period and wave energy for five different hours, with a guide line and a dot on each of the three lines | reads: 3: ok 3:00 AM · wind 13 mph S, gusts 21 (windy) · waves 4.4 ft @ 10 s (moderate surf) · wave energy 8.8 kW/m (moderate); 8: ok 8:00 AM · wind 17 mph SW, gusts 25 (very windy) · waves 6.4 ft @ 15 s (big surf) · wave energy 28 kW/m (strong); 13: ok 1:00 PM · wind 22 mph NW, gusts 30 (too windy) · waves 8.4 ft @ 11 s (dangerous surf) · wave energy 35 kW/m (strong); 17: ok 5:00 PM · wind 4 mph N, gusts 12 (breezy) · waves 3.2 ft @ 15 s (small surf) · wave energy 7.0 kW/m (moderate); 22: ok 10:00 PM · wind 8 mph E, gusts 16 (breezy) · waves 5.2 ft @ 11 s (moderate surf) · wave energy 14 kW/m |
| ✅ Pass | Moving the pointer away hides the guide and returns to the default line | vis: hidden; text: 7:00 PM · wind 6 mph NE, gusts 14 (breezy) · waves 4.0 ft @ 8 s (moderate surf) · wave energy 5.8 kW/m (moderate) |
| ✅ Pass | Wave threshold lines match surfFactor for every spot type: full points below the first line, fewer at it, and 40% or more lost at the 'rough' line | setting beach, slip 2, rough 5, justBelowSlip 1, atSlip 0.95, justBelowRough 0.72, atRough 0.6; setting jetty, slip 3, rough 6, justBelowSlip 1, atSlip 0.9, justBelowRough 0.65, atRough 0.4; setting pier, slip 4, rough 8, justBelowSlip 1, atSlip 0.9, justBelowRough 0.75, atRough 0.6; setting harbor, slip 2, rough 5, justBelowSlip 1, atSlip 0.95, justBelowRough 0.72, atRough 0.6 |
| ✅ Pass | With 10 ft waves the 'Starts to cost points' and 'Rough' lines are drawn at the right heights for a beach (2 and 5 ft) and for a pier (4 and 8 ft) | beach: marks: slip: 2; rough: 5; slipY: 279.2; roughY: 248; pier: marks: slip: 4; rough: 8; slipY: 258.4; roughY: 216.8 |
| ✅ Pass | Long-period swell (15 s, 6 ft) is flagged on every period label and in the legend; short-period (10 s) or small (3 ft) swell is not | longSw: labels: 9; flagged: 9; legend: true; shortSw: labels: 9; flagged: 0; legend: false; smallLong: labels: 9; flagged: 0; legend: false |
| ✅ Pass | Wave energy follows the formula: 5 ft at 13 s is about 14.8 kW/m, doubling the height quadruples it, doubling the period doubles it, no period gives no figure, and the class words switch at 5, 20 and 50 | five13: 14.79480817313226; double: 59.17923269252904; longer: 29.58961634626452; words: gentle; moderate; moderate; strong; strong; very powerful; e0: 14.79480912 |
| ✅ Pass | With 64 kW/m waves the 'Moderate', 'Strong' and 'Very powerful' lines are drawn at 5, 20 and 50 on the energy axis; with 1.5 kW/m waves only lines inside the scale appear | big: 5: 417.25; 20: 403; 50: 374.5; calm: 5: 384 |
| ✅ Pass | Sunrise and sunset appear on the tide chart and on the wind chart: a dotted line and sun at the right time on the axis, the dark shading ends there, and the times match the Light figure | light: LIGHT Dusk Sunrise 7:20 AM · Sunset 4:53 PM; tide: Sunrise 7:20 AM; Sunset 4:53 PM; wind: Sunrise 7:20 AM; Sunset 4:53 PM |
| ✅ Pass | The sunrise and sunset labels never touch another label or leave the chart, on the shortest and longest days and both equinoxes, on both charts | 2026-12-21: tide clear, wind clear; 2027-03-20: tide clear, wind clear; 2027-06-21: tide clear, wind clear; 2027-09-22: tide clear, wind clear |
| ✅ Pass | The Conditions card's Surf figure includes the wave energy for the best window | text: SURF Small surf 3.2 ft @ 15 s · 7.0 kW/m wave energy · beach; h: 3.2; p: 15 |
| ✅ Pass | A sheltered spot shows only the wind panel and says ocean swell doesn't reach it | name: Crescent City Harbor; wind: true; waves: false; note: Sheltered: ocean swell doesn't reach this spot, so waves aren't plotted or counted in the score.; height: 204 |
| ✅ Pass | If only the wind forecast arrived, the chart shows wind alone and says the wave forecast isn't available | chart: true; waves: false; note: The wave forecast isn't available right now, so the score leaves surf out. Check the surf before you go. |
| ✅ Pass | A date beyond the forecast shows no chart and says forecasts reach about a week ahead, instead of drawing nothing or guessing | chart: false; text: Wind, waves and wave energy through the day PST  No wind or wave forecast yet for this date. Forecasts need a connection and reach about a week ahead. Until they arrive, the score uses tides, light and season.  Sunrise 7:17 AM · Sunset 5:28 PM |
| ✅ Pass | Clock-change days: 23 hours (Mar 14, 2027) and 25 hours (Nov 7, 2027) give 24 and 26 points that end at the right edge | spring: hours: 23; points: 24; spacing: 29.1; last: 708; labels: 12a; 4a; 7a; 10a; 1p; 4p … (8); fall: hours: 25; points: 26; spacing: 26.8; last: 708; labels: 12a; 2a; 5a; 8a; 11a; 2p … (9) |
| ✅ Pass | The glossary explains swell, surf, wave period, wave energy and gusts, and says how this page's surf figure relates to swell | summary: Tide, wind and wave words explained; terms: Incoming tide; Outgoing tide; Tide turn; Big tides; Small tides; Crab snare … (12); surf: The waves breaking at the shore: swell plus any local wind waves, shaped by the beach, jetty or pier. The surf figure on this page is the total wave height from a marine forecast, so it counts swell and wind waves together.; swell: Long, smooth waves made by storms far out at sea. They can travel thousands of miles, so a calm day on the coast can still have big swell.; energy: The power the waves carry, in kilowatts per meter of wave crest (kW/m). It gr |
| ✅ Pass | Chart colors are readable in light and dark mode: lines at least 3:1 against the card, text labels at least 4.5:1 | light: wind 5.86, waves 4.43, line 4.32, hot text 6.47, warm text 5.77, muted 5.39; dark: wind 6.85, waves 7.56, line 7.71, hot text 6.69, warm text 7.71, muted 6.26 |
| ✅ Pass | Phone (390 px): with no forecast the card explains why and still gives sunrise and sunset; with a forecast the chart scrolls inside its card and the page doesn't scroll sideways | none: chart: false; text: Wind, waves and wave energy through the day PST  No wind or wave forecast yet for this date. Forecasts need a connection and reach about a week ahead. Until they arrive, the score uses tides, light and season.  Sunrise 7:24 AM · Sunset 4:54 PM; scrollWidth: 390; withData: chart: true; scrollWidth: 390; wrapScrolls: true; cardWidth: 358; errors: none |
| ✅ Pass | No page errors during any of these steps | none |
