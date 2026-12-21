# Plymouth Plows

[Open the Plymouth, MN map](https://tylerherman19.github.io/plow/)

Find a street or tap a road. Tap again along the street to move the pin to your block. **Set as home** remembers just that spot in this browser using the existing `plymouth.radar.pin` key. **Remove** forgets it. **City view** clears the current selection, **My block** restores the saved pin, and tapping the street name recenters the selected block. Pinch, scroll or use the zoom buttons. With the map focused, arrow keys pan, plus and minus zoom and Enter selects the central road.

## Reading a report

- The newest GPS observation within 33 metres of the pin counts, even if the truck is stopped or on a cross street. A line drawn between reports never counts as a pass. A positive spreader setting is only a setting. GPS cannot establish blade position, driveway access or road conditions.
- The half-mile list shows each truck's most recent observation in that radius, which can differ from its latest citywide location. Distances are straight-line. Select a truck or marker to isolate its trail. The timeline counts distinct reporting trucks citywide per five-minute bin. Play or scrub the last three hours and use **Now** to return to the present. All times are Central.
- Solid markers are up to 90 seconds old. Outlines show last positions up to 15 minutes old or the selected historical report. Green, blue and purple trails indicate increasing age.
- A successful but empty response across the three-hour window is shown separately from a failed request, partial data or GPS older than 15 minutes. During a delay, observations are still labeled as last known. Missing reports can hide a pass. The [city limits polygon](https://plymap.plymouthmn.gov/webgis/rest/services/ParcelViewer/MapServer/6) is a geographic check only. Roads within it may have other maintenance providers.
- The [city feed](https://plymap.plymouthmn.gov/webgis/rest/services/PreCiseAssets/MapServer) includes Plymouth street and cul-de-sac fleets. The vehicles may be doing other work. County and state fleets are outside this feed. Positions (layer 5) refresh every 5 seconds and history (layer 4) every 30 seconds with pagination and two minutes of overlap. Polling pauses in hidden tabs.

## Running and maintaining the site

Static HTML, CSS and JavaScript on GitHub Pages. No database, build step or API keys. Run `python3 -m http.server` here and open the local URL. Run `node --test` for the report checks. To refresh boundary.js use the city limits layer above and the [City of Medicine Lake](https://plymap.plymouthmn.gov/webgis/rest/services/GISPlanning/MapServer/10) exclusion with where=1=1, outSR=4326, geometryPrecision=5 and returnGeometry=true. Store only the geometry rings.

Search and pin calculations stay in the browser. The same set of 80 Plymouth-area tiles is requested for everyone, from the city center outward. GPS queries cover the same city fleets for everyone. Neither query sends the exact pin or search text.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. Vector tiles from [OpenFreeMap](https://openfreemap.org/) using [OpenMapTiles](https://openmaptiles.org/). DM Sans and Fraunces are served locally with their OFL licenses in fonts/. Independent project.

## My driveway

At home, **I shoveled** records a local timestamp with the saved pin. A later observation within 33 metres prompts a visual check of the driveway entrance. This works while viewing the page and within the city history window. There are no background notifications or inferences about actual snow or blade position.

A personal link can include a #home fragment with a 20-metre local map cell. The page removes it from the address bar, snaps to a nearby mapped road and saves it if no home exists. Existing homes take priority within 60 metres. A different home requires an explicit change. The fragment is readable by anyone holding the link. Only share the plain site URL publicly.
