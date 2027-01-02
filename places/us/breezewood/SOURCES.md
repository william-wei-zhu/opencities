# Breezewood field references

Checked January 2, 2027 UTC. The [village](https://www.openstreetmap.org/node/158316704) is an [unincorporated town](https://en.wikipedia.org/wiki/Breezewood,_Pennsylvania) in East Providence Township. The map centers on Lincoln Highway. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. The building files identify each source way and the photos used to interpret it.

## Photographs

- Famartin, December 14, 2015. [Toward the Travel Plaza](https://commons.wikimedia.org/wiki/File:2015-12-14_11_19_25_View_west_along_the_non-freeway_portion_of_Interstate_70_and_east_along_U.S._Route_30_in_Breezewood,_Pennsylvania.jpg), [diner across the junction](https://commons.wikimedia.org/wiki/File:2015-12-14_11_20_01_View_east_along_Interstate_70_at_the_end_of_the_non-freeway_multiplex_with_westbound_U.S._Route_30_in_Breezewood,_Pennsylvania.jpg) and [forecourt and diner](https://commons.wikimedia.org/wiki/File:2015-12-14_11_19_59_View_east_along_the_non-freeway_portion_of_Interstate_70_and_west_along_U.S._Route_30_in_Breezewood,_Pennsylvania.jpg). [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Ben Schumin, May 2, 2006. [Lincoln Highway facing east](https://commons.wikimedia.org/wiki/File:Breezewood,_Pennsylvania.jpg), [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/). The historic view shows the long gift shop wall. It cannot establish current occupancy.
- Arandomphotographer, January 3, 2024. [Looking west through the interchange](https://commons.wikimedia.org/wiki/File:Breezewood_Pennsylvania_As_Seen_From_Inside_a_Car.jpg). WeaponizingArchitecture, May 23, 2024. [Breezewood from the approach](https://commons.wikimedia.org/wiki/File:Breezewood,_Pennsylvania_(2024).jpg). Both [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The latter shows the green hotel roof, dark restaurant roof and lighter building wings.
- [National Map overhead view](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export?bbox=-78.24075,39.9981,-78.233,40.0007&bboxSR=4326&imageSR=3857&size=1322,580&adjustAspectRatio=false&format=jpg&f=image), USDA and USGS, public domain. Source photography dates vary.

## Heights and shapes

Map services and data available from U.S. Geological Survey, National Geospatial Program. The builder measured 84 of 85 buildings using the [2019 Pennsylvania Northcentral B1 collection](https://usgs-lidar-public.s3.us-west-2.amazonaws.com/PA_Northcentral_B1_2019/ept.json), [public domain](https://registry.opendata.aws/usgs-lidar/). One kept its prior estimate. The shape files describe model dimensions. They omit independent height facts where a single high point could be equipment.

We separately checked the same flight by reading the point cloud at EPT depths 0 through 11. Use Web Mercator offsets from 39.9995, −78.237 multiplied by the cosine of the latitude. Compare the median ground elevation of class 2 returns within 4 m of the footprint, including its interior, to class 1 returns at least 0.9 m inside the outline. Inspect the upper returns in 5 m or 2.5 m squares aligned with the long walls. For a gable, compare neighboring sections to locate the ridge. Class 1 includes objects other than roofs.

| Site | Ground and upper returns | Ground elevation | Median and 97th percentile above ground |
| --- | ---: | ---: | ---: |
| Gateway Travel Plaza | 1,530 and 5,673 | 411.44 m | 8.60 and 12.30 m |
| Crawford’s Museum & Gift Shop | 1,492 and 1,374 | 409.00 m | 5.06 and 5.86 m |
| Holiday Inn Express | 3,991 and 7,033 | 401.74 m | 8.99 and 19.81 m |
| Pizza Hut | 864 and 792 | 395.99 m | 5.85 and 8.74 m |
| Former Classic American Diner | 422 and 475 | 396.98 m | 3.64 and 4.97 m |

The gable endpoints, setbacks, porch columns, trim, colors and windows are estimates. See [the modeling notes](LESSONS.md). The diner was marked disused in the map. A tour stop identifies a building and does not establish that a business is open.

The importer picked up a fast-food tag on [way 151505186](https://www.openstreetmap.org/way/151505186) even though its other tags mark the site abandoned and the structure demolished. That entry was removed from the street directory. Recheck it if you regenerate the layer.

## The Lincoln Highway signs

The signs themselves form the first tour landmark. The four street sections follow these Lincoln Highway ways from [the west end](https://www.openstreetmap.org/way/397975241) to [the junction](https://www.openstreetmap.org/way/45574575), [the restaurants](https://www.openstreetmap.org/way/49582359) and [the plaza](https://www.openstreetmap.org/way/49582361). The IDs locate groups along that road. They do not identify individual poles.

We compared the 2019 laser data with [Mr. Matté’s approach](https://commons.wikimedia.org/wiki/File:Breezewood_2019.jpg), September 22, 2019, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), the 2023 westbound view and the two 2024 photographs. The 21 cabinets trace the progression from two tall commercial markers above the west side to the lower directories and taller signs opposite the plaza. We measured the span and bearing of narrow groups of upper returns above nearby ground, checking against the pictures to exclude wires and lamp posts. The central tall sign has 27 nearby upper returns at an estimated 19.9 m. With one return near the top of the Perkins sign, its height and support position are less certain.

The freestanding cabinets use ordinary hand-drawn block lettering on selected panels. Their colors, fastening details and dimensions are approximations. There are no logos, prices or promotional messages. These four models are original artwork by ericksoa, shared under MIT. The lettering is independent of any typeface or identity artwork. The commercial names reflect the photographed signs, and cannot establish current ownership. In particular, the 2024 panel reads Mobil at Travelers’ Oasis even though its fuel roof in the map extract still says Shell. The two roofs near Sac’s on the opposite side are a separate Shell site.

## Forecourt stores

The [Sac’s](https://www.openstreetmap.org/way/606860403) roof stands about 4.55 m above local ground at its median, with a higher portion beside the forecourt. The [Fresh Mart](https://www.openstreetmap.org/way/314618543) and [Travelers’ Oasis](https://www.openstreetmap.org/way/314618542) stores have medians of 4.47 m and 5.58 m, respectively. The [former service building](https://www.openstreetmap.org/way/314618550) and [restaurant beyond the junction](https://www.openstreetmap.org/way/153009766) use medians of 3.10 m and 5.16 m as starting points. The aerial, map and photographs guided setbacks, roof steps and the canopy trim. Heights in the generated base layer can describe a lower volume. The added sections model the higher portions where the point cloud supports them.

## Service buildings west of the plaza

Checked January 2, 2027 UTC. The following models use the same 2019 laser survey, National Map overhead view, ground reference and OSM attribution as the first five measured buildings. All seven [OpenStreetMap](https://www.openstreetmap.org/copyright) way pages were opened individually. The storefronts retain their imported building names. They do not establish that a restaurant is still trading, or which tenant a roadside panel serves. The restaurant shown beside the fuel station in 2015 and the Quick Stop panel seen in 2024 are especially easy to confuse. The two buildings have separate outlines.

The [view from the end of the Sheetz canopy](https://commons.wikimedia.org/wiki/File:Sheetz_in_Breezewood,_Pennsylvania_(50220301918).jpg), Ben Schumin, May 2, 2006, [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/), shows how paired columns frame each island.

Additional visual references are Ben Schumin’s [Sheetz forecourt](https://commons.wikimedia.org/wiki/File:Sheetz_canopy.jpg), May 2, 2006, [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/), and the [Days Inn guest building](https://commons.wikimedia.org/wiki/File:Guest_building_at_Days_Inn_in_Breezewood_%2850999140417%29.png), May 2, 2006, [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/), also by Ben Schumin. Dough4872’s [July 26, 2023 approach](https://commons.wikimedia.org/wiki/File:I-70_EB-US_30_WB_past_PA_TPK.jpeg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), shows the restaurants and their relative positions. The older pictures inform finishes and proportions. No image is included in the models. Advertising and logos are omitted.

| Building | Ground / upper samples | Median ground | Median and 97th percentile above ground | Median model difference |
| --- | ---: | ---: | ---: | ---: |
| [Sheetz store](https://www.openstreetmap.org/way/153205057) | 1,100 / 1,584 | 396.89 m | 5.18 / 6.59 m | 0.17 m |
| [McDonald’s](https://www.openstreetmap.org/way/153007094) | 732 / 837 | 402.49 m | 4.00 / 5.79 m | 0.10 m |
| [Starbucks and Subplicity](https://www.openstreetmap.org/way/154330574) | 745 / 657 | 395.60 m | 4.98 / 5.95 m | 0.06 m |
| [Taco Bell listing](https://www.openstreetmap.org/way/153005958) | 746 / 529 | 403.61 m | 4.24 / 5.65 m | 0.11 m |
| [Marathon store](https://www.openstreetmap.org/way/314618549) | 689 / 504 | 404.46 m | 3.67 / 4.75 m | 0.22 m |
| [Days Inn front building](https://www.openstreetmap.org/way/151505031) | 1,169 / 2,253 | 397.00 m | 8.00 / 9.62 m | 0.08 m |
| [Days Inn angled wings](https://www.openstreetmap.org/way/420403240) | 2,362 / 3,060 | 396.38 m | 6.34 / 8.14 m | 0.09 m |

For the last column, intersect each class 1 return at least 0.3 m inside the mapped outline with the topmost modeled surface at its location. Measure the absolute height difference from the median ground reference above. This uses the roof survey again, so it checks consistency within that scan. The viewer’s interpolated terrain can shift the local datum. The seven comparisons used 1,750, 943, 751, 618, 593, 2,453 and 3,467 returns respectively. Higher patches can be mechanical equipment. The interpreted surfaces leave uncertainty in trim, windows and hidden walls. The front inn roof runs beyond its stepped outline near the ends where the laser transects continue the ridge.

## Open fuel canopies

Ten separately mapped roof ways are absent from the base building pass. The models use the OpenCities landmark importer's placement for a structure with an explicit location and an open underside. Models and shapes by [ericksoa](https://github.com/william-wei-zhu/opencities/tree/main/places/us/breezewood), MIT. They include no photographs, business lettering or logos. The map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) remain under ODbL 1.0.

The following measurements use the 2019 USGS collection and ground reference described above. Each upper count is the number of class 1 observations inside the inset roof mask. The median rise constrains the plane of the model. It does not measure vehicle clearance. The OpenCities terrain sets the bottom of each column individually.

| Roof way | Ground and upper returns | Median rise |
| --- | ---: | ---: |
| [Sheetz](https://www.openstreetmap.org/way/153005173) | 1,298 and 978 | 4.99 m |
| [Sunoco](https://www.openstreetmap.org/way/314618548) | 807 and 489 | 4.74 m |
| [South roof at Sac’s](https://www.openstreetmap.org/way/167177330) | 1,002 and 519 | 5.28 m |
| [North roof at Sac’s](https://www.openstreetmap.org/way/314618541) | 898 and 392 | 5.26 m |
| [Travelers’ Oasis](https://www.openstreetmap.org/way/314618547) | 1,139 and 695 | 5.22 m |
| [Marathon](https://www.openstreetmap.org/way/314618546) | 838 and 549 | 4.87 m |
| [Gateway](https://www.openstreetmap.org/way/209125109) | 885 and 514 | 6.34 m |
| [West canopy](https://www.openstreetmap.org/way/314618544) | 1,057 and 465 | 5.16 m |
| [South service canopy](https://www.openstreetmap.org/way/1076663113) | 459 and 236 | 5.00 m |
| [Truck fuel canopy](https://www.openstreetmap.org/way/1076663114) | 1,278 and 1,044 | 6.08 m |

The two tilted roofs beside Sac’s belong to [one multipolygon](https://www.openstreetmap.org/relation/13196451). We fitted the two upper clusters independently. Within a window 153–69 m west and 91–24 m north of the map center, group observations 4.8–5.98 m above the nearest ground return when they are within 1.23 m horizontally. The two groups with more than 80 observations give separate oriented rectangles. The yellow and red edge colors are estimates. The wider spread at Gateway makes its single level an approximation. The two roofs south of the strip can be checked in [the National Map overhead view](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export?bbox=-78.251,39.993,-78.224,40.005&bboxSR=4326&imageSR=3857&size=2690,1560&adjustAspectRatio=false&format=jpg&f=image), USDA and USGS, public domain.

The Sheetz and US 30 photographs credited above support the canopy colors. Support spacing, lamps, pump islands, equipment and colors are estimates.
