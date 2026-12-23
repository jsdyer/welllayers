# Well Layers

[Open Well Layers](https://coolcode.ca/welllayers/)

<!-- coolcode:guide -->
On the Alberta map, choose a community or enter a GIC well ID. At 5 m below ground, GIC 40000 shows shale and GIC 257312 shows till. At 10 m both show shale. Choose a material interval to move the marker in both logs. Within 10 km of GIC 40000, the December 17, 2026 snapshot has 343 records. The 326 with a positive drilled depth have a median of 30.48 m. Locations can be approximations from a legal land description.

Ontario adds selected geological logs from eight configurable townships and an on-demand lookup for any well record ID. The source’s material codes and explicit feet/metre bounds are retained, with drilling dates where supplied. Community pages contain the sampled intervals, dates and CSV exports; samples are not a complete inventory or a geological survey.

At 20 m, Langley 30145 records “coarse sand” and Hammonds Plains 000119 records “shale / unknown”. Use the paired example to read both intervals, then open the all-logs table to see what every sampled well records at that same depth. Switch units without moving the selected physical depth. The table distinguishes explicit unknown terms, an empty material field, overlapping intervals, gaps and the end of a log.
On the B.C. well map, choose a community or enter coordinates. Select a nearby tag and choose which column to replace. Move the slider to compare three wells from their own ground surfaces. A mapped tag can have no usable drilling intervals.

Choose Langley in the coverage chart. Compare 20, 40 and 60 metres and look for the steps where logs run out. Tap any depth or use the slider to check both wells and read individual source intervals in the table. Only selected logs with the exact community label count here.
<!-- /coolcode:guide -->

## Reading the records

The B.C. selection follows 18 stable Langley well tags with usable driller descriptions. In the 2020 Nova Scotia Access database, the importer joins stratigraphy rows to colour, description and lithology lookup tables. It selects eight wells spaced across sorted well numbers for each of six rural Halifax County communities, requiring at least two valid intervals. These examples do not constitute a geological survey of either region. Only the public well identifier, nearest community, province and recorded layers are published.

BC and Nova Scotia source units are feet; Ontario includes explicit ft/m bounds, converted to internal feet with the original interval retained beside the description. Metres use the exact factor 0.3048. Layers with absent or invalid depth bounds are omitted. Recorded intervals without a material description remain labelled, gaps are explicitly indicated, and the lower edge of the longest record determines the scale. Numbered bands show drilling order. Both columns now share a single labelled vertical axis. Consecutive bands use different fills and print the source material where space permits. Select any band to read its midpoint. Switch the depth axis to the shallower bottom to inspect thin surface intervals. The full description and any BC observation appear beside each result. Each column starts at local ground level. Raw logs can contain overlapping intervals. Corrected or incomplete records should be checked against the provincial sources.

The address bar keeps the selected wells and depth units when a selection changes. Reopen the [Langley 30145 and Hammonds Plains 000119 comparison](https://coolcode.ca/welllayers/?left=BC-30145&right=NS-000119&units=m&depth=20#depth-probe) to inspect both logs at 20 metres.

## Reading one depth across the sample

The depth lookup uses the interval that begins at or above the chosen point and ends strictly below it. At 50 ft (15.24 m), Langley 30145 enters its coarse-sand interval. At 73 ft (22.2504 m), the log reaches its final boundary. An uncovered depth above the last boundary is a gap. An overlap displays every covering interval.

A blank BC material field can still have an observation. The Nova Scotia archive supplies separate coded fields, and the display retains the terms from their provincial lookups. For example, “shale / unknown” includes a reported term alongside an unknown term. The location and evidence filters apply to the full sampled collection. All depths start at local ground level, which differs between sites.

[Explore the Langley coverage chart](https://coolcode.ca/welllayers/?area=Langley&depth=20#coverage). Of the 18 selected B.C. tags, 17 carry the exact place “Langley”. The remaining log says “Township Of Langley”. In the December 4, 2026 B.C. sample, 13 of those 17 report material at 20 m, 10 at 40 m and 5 at 60 m. This describes the sample only.

Each edge of every interval produces a step in the underlying series, with no interpolation. Only a single covering interval with material and no unknown term counts toward reported coverage. Blank, unknown, partial and overlapping intervals form a separate group. Gaps and absent intervals are distinguished from logs at or past their final boundary. The evidence filter changes only the table. Selecting a location changes the chart and table together. The address bar remembers the location and chosen depth. Live Ontario records only last for the tab. No extra data download is required for this chart.

## Data and updates

[B.C. GWELLS API](https://apps.nrs.gov.bc.ca/gwells/api/) and [Nova Scotia Well Logs Database](https://novascotia.ca/nse/groundwater/welldatabase.asp) supply the underlying records. A monthly GitHub Action downloads the sources and validates the complete edition. The homepage reads the count and retrieval date from [status metadata](https://coolcode.ca/welllayers/data/status.json). The date records when the upstream data was read. Each archive retains its original coverage. When a refresh fails the previously published edition remains available.

## Development

The browser interface lives in `web/`. Run `python3 scripts/refresh.py` to retrieve the source records; install mdbtools first for the Nova Scotia Access export. Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests`, and `python3 scripts/build.py` for a local build. Successful main builds deploy independently to GitHub Pages. Comparisons of captured logs stay in the browser. Selecting “Load well” sends the entered Ontario well ID directly to the public Ontario map service; the response remains in tab memory and is not saved to a personal history. The shared aggregate counter receives only the tool ID.

BC observations and coded descriptors are displayed separately from the material field. For Langley tag 30145, GWELLS leaves the first material blank but supplies an observation about a dug well. The numbered bands show drilling order. The empty-material fill is grey. Empty depths below the final log boundary appear separately from hatched gaps within a log. Neither layer order nor similar depths establish a shared formation, aquifer or well yield.

### Visual review on pull requests

GitHub Actions captures the drilling columns for Langley well 30145 and Hammonds Plains well 000119 at 20 metres at desktop (1280 px) and phone (390 px) viewport widths. Download the **browser-checks** artifact from a workflow run and open the two images in its `percy/` directory.

To compare revisions in [BrowserStack Percy](https://percy.io/), create a **Percy Web** project for this repository, connect the GitHub repository in Percy's integration settings, and copy its project token. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret** and name it `PERCY_TOKEN`. Run **Browser tool · Check and publish → Run workflow** on `main` to create the baseline. Subsequent same-repository pull requests send the same two named images to Percy. Fork pull requests provide the downloadable GitHub artifact only. The optional Percy upload runs independently of Pages deployment.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [refresh.yml](.github/workflows/refresh.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/welllayers/actions) with the published timestamps in the [target list](https://github.com/jsdyer/jsdyer.github.io/blob/main/services/refresh-watchdog/targets.json).
<!-- /schedule-reliability -->

## Expand or customize

Edit `web/config.json`: `bc_tags`, `ns_communities`, `ns_logs_per_community`, `ontario_townships`, `ontario_candidate_limit` and `ontario_logs_per_township`. For example, add another township name from the official Ontario well-map layer, then run `python3 scripts/refresh.py`. The defaults do not restrict the on-demand Ontario ID lookup. The importer samples the first configured number of valid records in well-ID order from a bounded query per township. The Ontario receipt in `web/data/ontario-status.json` lists the selected IDs for each township and records reasons for rejected candidates. Both the collector and the offline build compare those IDs and townships with the saved logs. Unexpected duplicate IDs, wrong townships or fewer than two usable candidates in a township stop the refresh.

Run `python3 scripts/ontario.py` to refresh just the Ontario selection and its check time. This keeps the previous B.C. and Nova Scotia retrieval date. The parser accepts a depth such as `.6 m` as 0.6 metres and preserves the original notation beside the converted depth. It rejects missing units and intervals with zero or negative thickness.

The first valid records in a township can change even when the sample size stays constant. A shared link to an Ontario ID outside the saved selection pauses the comparison. Choose the load button to fetch the requested well directly from Ontario, or select another saved well. The tool checks the returned ID before showing the comparison.

To refresh only Ontario while preserving the original BC/NS capture dates, run `python3 scripts/ontario.py`. The monthly full collector remains `refresh.yml`; it has manual dispatch and a separate schedule guard. Its configured refresh command needs mdbtools for the Nova Scotia Access database, Python and Node. Run tests and `python3 scripts/build.py`, commit source/config/validated data, then push main. GitHub Pages publishes the successful build; `dist/` stays untracked. Historical captures remain in Git history, with their original selections and dates.

Ontario source: [Well Records](https://data.ontario.ca/dataset/well-records), under Open Government Licence – Ontario, queried through the province’s public well-map service. A map-service edition date is not supplied, so capture time is separate from the individual drilling dates. Only community, record ID, intervals, reported depth and drilling date are retained; owner details and street addresses are excluded. Ontario abbreviations remain source codes rather than inferred rock descriptions. Missing records are not proof that no well exists.

The main status probe retains the BC/NS/full-refresh retrieval date; `data/ontario-status.json` independently records the Ontario capture (`checked_at`, `count`). The hub registers both probes. Community pages and `sitemap.xml` are built offline from the same captured logs.

## [Alberta well map](https://coolcode.ca/welllayers/?view=ab)

Try [GIC 40000 and 257312 at 10 m](https://coolcode.ca/welllayers/?view=ab&wells=40000,257312&metres=10). The shared link opens the comparison. The reports give drilled depths of 195 ft and 220 ft respectively. At 10 m (about 32.81 ft) both show shale, spanning 27–45 ft in the first log and 30–38 ft in the second. Try 5 m for shale and till, or 20 m for shale and sandstone. The ranges are inferred from successive recorded bottoms. Where two intervals meet, the deeper one starts at the boundary. Use the original feet or the exact metre conversion for a boundary comparison. Pick a community, tap the map or enter a latitude and longitude. The circle covers the selected radius. Teal dots are approximate record locations. “All Alberta” zooms out while the summary stays centred on the chosen point. Select one of the 30 nearest IDs inside the circle or enter any GIC well ID and choose a column. Use the report selector below the columns for wells with several linked reports.

Government of Alberta, Alberta Water Well Information Database (AWWID). Retrieved 2026-12-17 from [Alberta Water Wells](https://groundwater.alberta.ca/WaterWells/d/). Contains information licensed under the Open Government Licence – Alberta. [Licence](https://open.alberta.ca/licence) · [Catalogue](https://open.alberta.ca/opendata/e8c42d2b-f8e4-4c7f-8540-9f7b3681ee41) · [Official map](https://groundwater.alberta.ca/WaterWells/) · [Data dictionary](https://groundwater.alberta.ca/WaterWells/docs/Data%20Dictionary.doc).

This fixed edition includes 454,365 GIC IDs, 459,342 drilling reports and 2,634,497 material entries with positive bottoms. Of those IDs, 422,732 have a positive drilled depth and 292,244 have at least one usable material entry. AWWID includes entries such as springs and test holes. A point can have no drilling report or no logged intervals. The source is preliminary. It cannot establish exact well placement, current operation, water quality or conditions under a property.

- In `Well_Reports.zip`, use `Wells.GIC_Well_ID` to find a record. Join `Wells` to `Well_Reports` by `Well_ID`, then to `Lithologies` by `Well_Report_ID`. The comparison defaults to the most recent dated report with material rows, falling back to undated rows or the latest available report. IDs distinguish reports with the same date.
- `Total_Depth_Drilled` and `Lithologies.Depth` are in feet. Multiply by 0.3048 for metres. We infer successive intervals from ground level to each distinct reported bottom. The table preserves separate rows at the same bottom and the chart groups their materials. There were 25 unusable bottoms and 16 invalid completion dates. A “See Comments” code refers to the original source. The public extract excludes comments, names, addresses, parcel descriptions and other personal fields.
- Locations are rounded to 0.001° and may come from legal land descriptions, including the centre of a quarter-section or section. Approximate distances use a spherical Earth radius of 6,371 km. The median uses the largest positive reported drilled depth per GIC ID inside the search radius. The midpoint of the two central values is used for an even count. Missing depths are excluded from the median and included in the record count.
- Alberta map searches and coordinates stay in the browser. Opening the tab downloads a compact local index and groups of up to 10,000 records at a time from CoolCode. Sharing a link includes GIC IDs, drilling report IDs and depth. It opens the comparison and centres the nearby summary on the first GIC at the default 10 km radius. A custom map centre stays private. The provincial report links use only the GIC ID and omit referrers. These external PDFs can include owner details excluded here. If unavailable, search the provincial map by GIC well ID. A warning flags records whose final material bottom and drilled depth disagree. No map tiles or search requests go to an external service.

### Refreshing the Alberta snapshot

Use Python 3.10+ and mdbtools. Run `python3 scripts/alberta.py` for a new fixed edition, independently of the monthly sample collector. Allow about 3 GB of temporary disk space. The importer verifies the ZIP member and table counts, validates join keys, and uses a reviewed list of material codes. Only public numeric fields, calendar dates and approved codes enter the output. The downloaded database and ZIP are temporary. A failed check leaves the previous edition available. The offline build verifies the file inventory and checksums in [edition.json](https://coolcode.ca/welllayers/data/ab/edition.json). Review counts, the example and the guide date before committing an updated edition.

The outline uses [Natural Earth 1:10m provincial polygons](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_1_states_provinces.geojson), public domain. Community labels adapt the 19 November 2026 [GeoNames cities500](https://www.geonames.org/) edition in [Nightfinder](https://github.com/jsdyer/nightfinder/blob/057b8294712bac5490e62c8e47bb18f90ec70143/web/geonames.mjs) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Run `python3 scripts/bc_basemap.py ne_10m_admin_1_states_provinces.geojson geonames.mjs AB` to rebuild the Alberta outline and labels.

## Commit and publication identity

Push code changes directly; never substitute a ZIP handoff. Use `911357+jsdyer@users.noreply.github.com` for both author and committer on human commits and verify both before pushing. Keep the authorized GitHub CLI login configured. Preserve GitHub Actions’ noreply identity on automated refresh commits.

## [B.C. well map](https://coolcode.ca/welllayers/?view=bc)

The province-wide tag locator is a dated reference. `python3 scripts/bc_locations.py` downloads the public [GWELLS locations](https://apps.nrs.gov.bc.ca/gwells/api/v2/wells/locations?limit=2) in pages. It retains the tag and rounded latitude/longitude in thousandths of a degree, excluding missing coordinates and points outside the B.C. bounding rectangle. Positions, tag spacing and nearest distances are approximate. The first sixteen nearby tags are a shortcut. Any numeric tag can be entered directly. The comparison link stores only three tags and a depth. Saved examples open locally. Other shared tags require one explicit click to request their logs from GWELLS. No inference about a property or drinking water is supported.

A new tag request goes directly from the browser to the [provincial API](https://apps.nrs.gov.bc.ca/gwells/api/). Extracted geological intervals and community names stay in this tab. Names of owners, street addresses and identifiers of property parcels are excluded. Saved samples work without a live lookup. Contains information licensed under the Open Government Licence – British Columbia. See [Lithology of Ground Water Wells](https://open.canada.ca/data/en/dataset/dd462162-f358-463d-ab25-9115fb30006b).

The map has no third-party tiles. Its simplified outline uses public-domain [Natural Earth 1:10m provincial polygons](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_1_states_provinces.geojson) reduced to B.C. outer rings. Community labels adapt the 19 November 2026 [GeoNames cities500](https://www.geonames.org/) edition from [Nightfinder](https://github.com/jsdyer/nightfinder/blob/057b8294712bac5490e62c8e47bb18f90ec70143/web/geonames.mjs), filtered to B.C. under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Run `python3 scripts/bc_basemap.py ne_10m_admin_1_states_provinces.geojson geonames.mjs` to rebuild. These fixed files are independent of scheduled sample updates.
