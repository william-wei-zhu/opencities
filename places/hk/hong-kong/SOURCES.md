# Sources for Hong Kong

These parts of the map are under other terms than the rest of the city data. See [DATA-LICENSE.md](../../../DATA-LICENSE.md).

- **Hong Kong:** ground heights from [GEDTM30 v1.2](https://zenodo.org/records/18887460) by OpenGeoHub and the Open-Earth-Monitor project (Ho et al., 2025), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). OpenCities resampled them and lowered streets that were too steep.

## South Island Line pilot train (checked 2026-12-31)

- [Southern District Council, *New Trains of the South Island Line (East) – Supplementary Paper*](https://www.districtcouncils.gov.hk/south/doc/2012_2015/en/committee_meetings_doc/TTC/158/TTC_2012_13_EN_Supplementary.pdf), provided by MTR Corporation (2012): ten sets of three Changchun-built cars; white-toned body with dark window/door surrounds, a red line at the top and a streamlined front. This is a medium-capacity **subway** line, not the separate Light Rail system.
- [MTR South Island Line route](https://www.mtr.com.hk/en/corporate/operations/route_sil.html): Ocean Park and Wong Chuk Hang are on this line, which has open-air track in the Hong Kong map.
- [*港鐵南港島綫列車*](https://zh.wikipedia.org/zh-hk/S-Train_(%E6%B8%AF%E9%90%B5)) (Wikipedia, used where no primary car-length specification was available): S-Train / DKZ50, 22.77 m for each end car, 21.60 m for the middle car, 67.14 m overall, five door pairs per car. For OpenCities' fixed 0.6 m gap between cars, the rendered bodies are shortened by an estimated 0.4 m each to keep the same overall length. Nose depth and paint shades are estimates, not color specifications.
- Open photo of the S-Train at Ocean Park Station: [file page](https://commons.wikimedia.org/wiki/File:MTR_SouthIslandLine_STrain_A511-B906-A512_OCP.jpg), [original file](https://upload.wikimedia.org/wikipedia/commons/f/fa/MTR_SouthIslandLine_STrain_A511-B906-A512_OCP.jpg), by **Plaraildaisuki**, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Referenced for context only; no photo, texture or traced geometry is included.
- The pilot draws five doorways per side of each car and checks each doorway against the platform independently. Their positions are estimates: the center and 18% and 36% of the rendered body length either side of it, clear of the cab taper. These spacings and the panoramic, driverless cab shape are not surveyed. Other MTR lines have different or mixed fleets, so this pilot does not assign them S-Trains.

## South Island Line station pilot (checked 2027-01-01)

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The adapter uses the seven MTR entrance rows in [signs.json](signs.json) (read 2026-12-27), including the Traditional Chinese and English names and the builder's estimated inward bearings, not surveyed sign orientations. Stop-pair centers are rounded from [rails.json](rails.json). `SIL` is a service key, not a badge or a paint specification.

| Station | Route 6, westbound (stop → platform) | Route 7, eastbound (stop → platform) | Station footprint in [scene.json](scene.json) and [facts.json](facts.json) |
| --- | --- | --- | --- |
| 海洋公園 Ocean Park | 1 → 19 | 3 → 18 | `w391176774` |
| 黃竹坑 Wong Chuk Hang | 2 → 21 | 2 → 20 | `w302998785` |

These are zero-based indices in this snapshot, not public platform numbers. Both directions run on bridge tracks. The station matcher probes the deck triangles 4 m sideways from each stop, not a boarding distance.

**Wong Chuk Hang boarding edges (checked 2027-01-01).** In [rails.json](rails.json) the westbound edge is about 3.2 m from the running line. On the eastbound side a long platform triangle cuts across a change of grade. For the S-Train pilot, [the adapter](../../../packages/opencities/src/engine/mtr-platforms.ts) fits the two edges to the mapped running lines in memory, keeping the island's shared seam, platform lengths, tracks and stop positions. It uses the railway builder's estimated 1.7 m lateral clearance and 0.76 m rise above the rails, not measured station dimensions. The [boarding tests](../../../packages/opencities/tests/mtr-platforms.test.mjs) check all 15 doorways in each direction with the usual distance and height limits. This does not establish street access.

**Access check, not a walkable route.** Heights below are meters above map zero. The straight approaches from nearby road vertices are clearance probes, not mapped pedestrian links.

- Ocean Park: from road 10124 at (east 724, south 4358) to the 263° entrance is 8.9 m. The station shell blocks the entrance at ground level (10.9 m). Nearby raised road 567 at (730, 4355) is at 23.1 m, not the platforms at 27.1–27.3 m. The platform samples are above the modeled station roof.
- Wong Chuk Hang: from road 7923 at (−45.5, 4435.5) to the 210° entrance is 11.9 m. The shell blocks the entrance at ground level (9.2 m). The original solid block also overlapped the platform samples at 15.0–15.4 m; the [station sections](buildings/w302998785.json) now leave the railway open above the same street footprint. Both ends of nearby steps `w454129801` and `w454129802` in [stairs.json](stairs.json) fall inside that footprint. They do not establish a connection to either deck.

**First contact with the intact shells.** The [access tests](../../../packages/opencities/tests/mtr-access.test.mjs) sweep a 0.30 m radius along each straight ground probe and check a 1.80 m pedestrian against the scene's building collisions 1 cm before and after contact. Coordinates below are the pedestrian's center (east, south), not proposed door positions.

- Ocean Park `w391176774`: 6.858 m from the road vertex at (724, 4358), contact at (719.411, 4352.904). The 51° and 263° points are inside. The 162° point (22.2480707, 114.1745306) clears the shell at ground height, but straight ground probes toward either platform sample hit the southern wing within 2 m. Neither the approach to that point nor a way up to decks 18 and 19 is established.
- Wong Chuk Hang `w302998785`: 7.180 m from (−45.5, 4435.5), contact at (−39.317, 4439.150). All four sign points fail ground clearance. Both platform samples clear the edited shell at deck height. A street opening alone would not connect decks 20 and 21 to the concourse.

**Wong Chuk Hang shell (checked 2027-01-01).** The base keeps the half-meter outline of [way 302998785](https://www.openstreetmap.org/way/302998785) in `scene.json` (OpenStreetMap contributors, ODbL). [MTR's station layout](https://www.mtr.com.hk/archive/ch/services/layouts/wch.pdf) confirms an island above the concourse, not its dimensions. The open platform face, pale roof, end bays and green frontage are estimated from [the platform panorama](https://commons.wikimedia.org/wiki/File:Platform_panorama_of_Wong_Chuk_Hang_Station.jpg) by Exploringlife and [the exterior](https://commons.wikimedia.org/wiki/File:Wong_Chuk_Hang_Station_Outside_view_2018.jpg) by Wpcpey, both [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). No images or traced geometry are included. All vertical dimensions are estimates fitted to the map's sloping ground and railway, not surveyed heights. The lower level stays closed to pedestrians.

**Wong Chuk Hang name piers (checked 2027-01-01).** Exploringlife's panorama above shows two central cream piers with dark 黃竹坑 above Wong Chuk Hang, without a line stripe. The [station adapter](../../../packages/opencities/src/engine/mtr-stations.ts) draws the name on the two track-facing sides with the shared MTR lettering. The cream shade, 2 × 1.3 m footprints, placement at 40% and 60% along the island seam and lettering height are estimates, not surveyed positions. The piers follow the platform slopes up to the modeled roof; they do not imply a stair or lift.

**Ocean Park name boards.** The bilingual name comes from the mapped station rows above. The shared MTR face and freestanding mounts are illustrative, not a verified match to the installed signs. The pilot places each board 6.6 m to the left of the running line and 3.6 m along from the stop to keep the boarding lane clear. Each post follows the deck height.

**Unverified leads, not sign labels.** The pilot supplied Ocean Park B `n4506726719`, A `n4506726720`, C `n4506726721`; Wong Chuk Hang B `n4506834409`, A1 `n4506834410`, C `n12304286656`, and conflicting A2 candidates `n4506834411` and `n4576615774`. The seven saved sign rows contain neither node IDs nor exit references. The station diagram alone does not identify either A2 node. Do not assign letters by row order or bearing.

Still needed at both stations: a connected pedestrian approach with its street or footbridge level, measured openings through the shell, a path through concourse gates and corresponding stair or lift landings at known heights. A clear horizontal probe alone establishes none of these.
