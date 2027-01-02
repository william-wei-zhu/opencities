# Sources for New York

These parts of the map are under other terms than the rest of the city data. See [DATA-LICENSE.md](../../../DATA-LICENSE.md).

- **New York:** building heights from the NYC Office of Technology and Innovation and trees from NYC Parks. City law (Administrative Code 23-502) publishes them without license requirements or restrictions on use.

- **Empire State Building 3D model** by [sqcgl](https://github.com/sqcgl), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Original procedural geometry and materials, converted to OpenCities levels of detail. Placement uses [NYC Building Footprints](https://data.cityofnewyork.us/d/5zhs-2jue), BIN 1015862. Heights follow the operator's [facts and figures](https://www.esbnyc.com/about/facts-figures) and [observation decks](https://www.esbnyc.com/blog/what-difference-between-esbs-86th-102nd-floor-observation-decks). The setbacks and facade are approximate. The model license applies only to the original artwork.

- **Chrysler Building:** [Reading Tom's photograph](https://commons.wikimedia.org/wiki/File:Chrysler_Building_(2639232537).jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), informed the estimated crown arches, triangular windows, colors and spire taper. The photograph is not included.

### Prince and Mercer Streets

Original exterior models by [sqcgl](https://github.com/sqcgl), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for the original artwork. The mapped footprints anchor the buildings. Roof heights and footprints come from [NYC Building Footprints](https://data.cityofnewyork.us/d/5zhs-2jue). Facades, glazing, parapets and rooftop equipment are approximations. Equipment can extend above the recorded roof height. [NYC 2024 orthophotos](https://tiles.arcgis.com/tiles/yG5s3afENB5iO9fj/arcgis/rest/services/NYC_Orthos_2024/MapServer) provided a visual reference.

- 94 Prince Street, BIN 1007611, 16.758 m. [Community Board 2 site materials](https://cbmanhattan.cityofnewyork.us/cb2/wp-content/uploads/sites/9/2025/04/Addendum-site-plan-Michael-G-Fanelli-Inc-dba-Fanellis-94-Prince-St.pdf#page=8).
- 93–99 Prince Street, BIN 1007983, 31.513 m. [SoHo Cast-Iron Historic District designation report](https://sohobroadway.org/wp-content/uploads/2018/08/LPC-SoHo-CastIron-Historic-District-Designation-Report_1973.pdf#page=139).
- 569–575 Broadway, BIN 1080019, 38.164 m. [National Register district documentation](https://npgallery.nps.gov/NRHP/GetAsset/NRHP/78001883_text#page=13).
- 92 Prince Street, BIN 1088113, 7.925 m. Simple sections only, based on [existing conditions in the LPC presentation](https://www.nyc.gov/assets/lpc/downloads/pdf/presentation-materials/20250513/92-Prince-Street.pdf).

### Broadway's plazas

The plazas beside the Flatiron Building and at Herald and Greeley Squares. Their outlines, stone blocks and trees are from OpenStreetMap. Nothing is copied from these photos on Wikimedia Commons, which show the paving, planters, tables and umbrellas:

- [Flatiron plaza, 2023](https://commons.wikimedia.org/wiki/File:Flatiron_Plaza_(52960118910).jpg), CC BY 2.0
- [Broadway in the Flatiron District, 2025](https://commons.wikimedia.org/wiki/File:Broadway_pedestrian_plaza,_Flatiron_District,_New_York_City,_October_2025.jpg), CC BY-SA 4.0
- [Fifth Avenue and Broadway, 2017](https://commons.wikimedia.org/wiki/File:Bway_5_Av_24_St_Jun_2017_15.jpg), CC BY-SA 4.0
- [Herald Square, 2022](https://commons.wikimedia.org/wiki/File:Herald_Square_td_(2022-11-13)_006_-_Pedestrian_Plaza.jpg), CC BY-SA 4.0
- [Greeley Square, 2023](https://commons.wikimedia.org/wiki/File:Greeley_Square_Holidays_(53376728611).jpg), CC BY 2.0

### Cobbled streets

Which streets have stones comes from OpenStreetMap. New York's granite blocks are about 4 by 8 inches, says the [Historic Districts Council](http://hdc.org/wp-content/uploads/2017/08/HDC_Historic-Streetscape-Study-Lo-Res.pdf).

### Flushing Line station pilot

Checked 2027-01-01. `nycStations(rails, center)` uses [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL): stop anchors derived from `rails.json`, entrance positions and clockwise bearings from `signs.json`, terrain from `scene.json` checked in the tests. Bearings are the sign builder's estimates, not stair directions or evidence for any particular sign artwork. `7` and `<7>` are route identifiers only.

The [MTA line map](https://www.mta.info/maps/subway-line-maps/7-line) lists both as elevated local and express stops. The [MTA entrance inventory](https://data.ny.gov/Transportation/MTA-Subway-Entrances-and-Exits-2024/i9wp-a4ja) ([2024 CSV mirror](https://github.com/arielh1427/The-Ghost-Hotel-Effect_NYC/blob/main/MTA_Subway_Entrances_and_Exits__2024.csv)) distinguishes the three Court Sq 7 entrances at 23 St and 45 Rd from the rest of the complex, and the north and south Queensboro Plaza entrances from Queens Plaza. The five mapped points agree within 6 m; these are not an inventory of every elevator.

- **Court Sq:** Manhattan uses the west side platform (77), Flushing the east (78). The corresponding zero-based `route:stop` pairs are `2:2, 6:8` and `3:6, 7:6`. `stairs.json` (OpenStreetMap via Overture Maps) has [one flight](https://www.openstreetmap.org/way/972035259) starting at the western entrance, but no continuous surveyed connection to either face.
- **Queensboro Plaza:** the [station layout](https://en.wikipedia.org/wiki/Queensboro_Plaza_station#Station_layout) puts the 7 on the south face of both islands, Manhattan below (`2:1, 6:7`) and Flushing above (`3:7, 7:7`), opposite N/W. Platforms 79 and 80 overlap at essentially the same height at each call. The builder fits corners to the nearest track, not a recorded level. Both indices are candidates, **not** a verified lower/upper assignment. Do not draw twice or use heights at opposite ends to rank levels.

The MTA confirms [south street to mezzanine and mezzanine to both platforms](https://www.mta.info/press-release/mta-announces-opening-of-two-elevators-queensboro-plaza-subway-station) by elevator and a [new north entrance](https://www.mta.info/press-release/mta-announces-new-elevator-north-side-of-queensboro-plaza-subway-station). This establishes real access, not a traversable path in the scene. `streetToDeck` stays null at both stations pending mapped landings, heights and connecting paths, plus level-tagged platform and track geometry at Queensboro Plaza. No tunnel stairs are inferred.

#### Court Sq to Hunters Point Av

Checked 2027-01-01. Hunters Point Av's side platforms follow [way 903617598](https://www.openstreetmap.org/way/903617598) and [way 903617599](https://www.openstreetmap.org/way/903617599) (OpenStreetMap contributors, ODbL). The pilot fits the platform lips and grades to the two mapped tunnels. The 1.65 m clearance, 0.76 m rise, stop centering and lighting are simulation estimates, not operating information.

The black Court Square nameplates sit in the back windscreens, as in [Court square platform](https://commons.wikimedia.org/wiki/File:Court_square_platform.jpg), Metropolitan Transportation Authority, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). The tiled wall and name tablet follow [Hunters Point Avenue – Flushing bound platform](https://commons.wikimedia.org/wiki/File:Hunters_Point_Avenue_-_Flushing_bound_platform.jpg), Harrison Leong, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The lettering is an approximation in [Cinzel SemiBold](../../../packages/opencities/src/engine/explore/signs/fonts/cinzel-OFL.txt) with interpuncts: “HUNTERS · PT · AVE.” Both sides use the same treatment. Dimensions, colors, spacing and the extent of the screens are estimates. The artwork is drawn in code; no photographs are embedded. Neither installation establishes an entrance or a path to the street.

#### Queensboro Plaza stack audit

OpenStreetMap contributors (ODbL), supplied membership verification, 2027-01-01: [stop area 6334508](https://www.openstreetmap.org/relation/6334508). The eastbound island [426103254](https://www.openstreetmap.org/way/426103254) is level 3 toward Astoria and Flushing ([local](https://www.openstreetmap.org/relation/9699137), [express](https://www.openstreetmap.org/relation/9720366)); westbound [426103255](https://www.openstreetmap.org/way/426103255) is level 2 toward Manhattan ([local](https://www.openstreetmap.org/relation/9699138), [express](https://www.openstreetmap.org/relation/9720367)). Levels identify order, not meters. The north-face N/W directions follow the station layout above, not those four relations.

`queensboroEvidence` checks the rebuilt R188 `rails.json` in scene meters. Zero-based track candidates within 0.25 m of each route in the same vertical section (a diagnostic tolerance, not proof of identity):

| Face and direction | Routes | Track at x=3730 / 3780 / 3850 | Rail y at x=3780 |
| --- | --- | --- | --- |
| South, Manhattan | 2, 6 | 2568 / 2568 / 1798 | 32.212 |
| South, Flushing | 3, 7 | 2825 / 2828 / 2828 | 26.541 |
| North, Manhattan | 1, 28, 30 | 1634 / 1634 / 1634 | 26.569 |
| North, Astoria | 0, 27, 29 | 1340 / 1340 / 1340 | 25.725 |

At x=3780 **both** nominal lower tracks are above their upper counterparts. Islands 79/80 have north edges at 26.570/26.570 and south edges at 27.316/27.326. Using the pilot's 0.76 ± 0.35 m step and a 3 m section gap, both islands fit the eastbound paths and neither fits westbound. Their triangulated walking surfaces at the same interior point (3780, 1013) are 26.027/24.927, not two verified landings. No ordering of the indices fixes this.

Keep deck signs and access off. Require retained platform and track way IDs with level and directional route membership (including N/W), measured rail and deck profiles in one datum with clearance along the whole boarding length, and surveyed street, mezzanine and island stair/elevator landing footprints, heights and continuous connections checked against the actual walkable surfaces. A unique nearest track or a missing duplicate is not sufficient.

### Flushing Line trains

The [local](https://www.openstreetmap.org/relation/9699137) and [express](https://www.openstreetmap.org/relation/9720366) route relations in the New York OpenStreetMap extract (checked 2026-12-31) name the parent Metropolitan Transportation Authority (`Q1146109`) as operator. Only a Flushing route on the subway network selects these cars.

Checked 2026-12-31. The [MTA's 7 line map](https://www.mta.info/maps/subway-line-maps/7-line) shows the local and express sharing elevated stops including Court Sq and Queensboro Plaza. The [MTA's Flushing Line report](https://web.archive.org/web/20140617081515/http://www.mta.info/news/2013/11/18/new-subway-cars-being-put-test) and [Kawasaki's R188 delivery notice](https://global.kawasaki.com/en/corp/newsroom/news/detail/?f=20140123_1100) describe eleven stainless steel cars based on the R142A. The [R188 fleet summary](https://en.wikipedia.org/wiki/R188_(New_York_City_Subway_car)) gives the five- and six-car units, service on both variants and 172.11 m overall. The model divides that length equally after allowing ten 0.6 m gaps. The [subway network](https://www.wikidata.org/wiki/Q7733) and [operator](https://www.wikidata.org/wiki/Q1325591) identifiers are from Wikidata.

The [Japan Overseas Rolling Stock Association's R142A drawings](https://www.jorsa.or.jp/resources/Jri/files/220_200302_095.pdf#page=4) (pp. 2–4) show three doorways per side, 1.372 m wide and 4.978 m apart, staggered by about 1 m between sides on B cars. The viewer approximates these with its three symmetric doorways. The short taper, dark cab face and shades of silver are estimates from [7 train, New York](https://commons.wikimedia.org/wiki/File:7_train,_New_York_(49573399946).jpg), John Seb Barber, 2018-08-20, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). The small red lamp panels are omitted. No photos, graphics or markings were copied.
