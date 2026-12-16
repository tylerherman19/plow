# Plow Radar

[Open the Plymouth map](https://tylerherman19.github.io/plow/)

Search for a street or tap the map. Adjust the amber pin to your block, then choose **Save pin** to reopen there on this browser. The crosshair returns to the saved location. Use **Unpin** to remove it. City view zooms out to Plymouth. Pinch, scroll or use the zoom buttons. With the map focused, arrow keys pan, plus and minus zoom, and Enter selects the central road.

Tap a truck to isolate its trail. The timeline plays the last three hours in accelerated time. **LIVE** jumps to the present. The clock uses Minneapolis time.

## Reading the radar

- Mint, teal and slate show progressively older GPS trails. Positions up to 90 seconds old show a heading and speed when available. Amber squares show the last known position for up to 15 minutes. Older positions disappear but the trails remain.
- The pin reports the newest GPS observation within 33 metres, including nearby intersections. A gap in reports can miss a pass. Truck activity does not establish that a blade was down or a road is clear. A positive spreader setting is displayed separately.
- Plymouth street and cul-de-sac fleet vehicles can do other work. County and state fleets are outside this feed.

## Data and hosting

Static HTML, CSS and JavaScript on GitHub Pages. No database or build step. For local testing, serve this directory over HTTP.

[City of Plymouth](https://www.plymouthmn.gov/departments/public-works/streets/snow-removal/live-plymouth-plow-map) public [ArcGIS GPS feed](https://plymap.plymouthmn.gov/webgis/rest/services/PreCiseAssets/MapServer) layers 5 and 4. Current positions refresh every five seconds. History refreshes every 30 seconds using paginated queries and a two-minute overlap. Hidden tabs pause polling. A saved pin stays in local storage. Third-party map requests load the Plymouth area, with closer tiles prioritized.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. Vector tiles from [OpenFreeMap](https://openfreemap.org/) using [OpenMapTiles](https://openmaptiles.org/). DM Sans and DM Mono via Google Fonts. Independent project.
