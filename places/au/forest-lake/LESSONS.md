# Building Forest Lake

The place label sits east of the suburb centre. A 3 km reach from there misses the far western edge. Centring at 27.61990° S, 152.96325° E with a 2.4 km reach puts all 686 vertices of the council boundary inside the square. The narrowest margin is about 83 m. The square still includes parts of adjoining suburbs.

## Rebuilding

Use the Brisbane extract linked in [SOURCES.md](SOURCES.md) if Overpass is busy. Start in a clean checkout and keep the existing view, walk, style, woods, sources, maintainers and tour entries when refreshing the map.

```sh
npm run new -- "Forest Lake, Queensland, Australia" --within "Brisbane" --at=-27.61990,152.96325 --reach 2400 --extract .cache/Brisbane.osm.pbf
node site/scripts/art/forest-lake.mjs
npm run woods -- places/au/forest-lake
node site/scripts/art/forest-lake-shopping.mjs
node site/scripts/art/forest-lake-park.mjs
```

Check the tree mix and campus names after a refresh. Changes to the mapped footprints may mean a campus already has a named building. Review the two school locations before moving either marker. If the furniture or street sign requests time out, check those layers again before submission.

The coarse terrain interpolates across the shore and makes the main lake slope. Sample the open water once and only apply that level inside the main water polygon, excluding its islands. The wetlands to the south sit at different elevations. Generate the deck and tiered seating after the terrain so they meet the bank. Check the shade sails from above and on foot. Tree detection can put trunks through the seating, and building detection can turn the blue fabric into a solid block.

## Other data considered

- The [Queensland Government Brisbane 2019 LiDAR survey](https://qldspatial.information.qld.gov.au/catalogueadmin/catalog/search/resource/details.page?uuid=%7BE5EAAFE5-3EDA-4FC6-B41E-78237CDEC0BE%7D) is CC BY 4.0. The [point-cloud order](https://elevation.fsdf.org.au/) asks for an email. No order was placed. The open Geoscience Australia terrain grid can be fetched directly.
- The Queensland [aerial orthophoto](https://www.data.qld.gov.au/dataset/queensland-imagery-aerial-ortho-public-time-series-service-json) and [DEM time series](https://www.data.qld.gov.au/dataset/queensland-elevation-dem-public-time-series-service) services have noncommercial terms. Neither was used.
- The [Queensland building footprints service](https://gisservices.qra.qld.gov.au/arcgis/rest/services/Foundation_Data/Queensland_Building_Footprints/MapServer/info/iteminfo) did not establish compatible redistribution rights for all inputs, so it was excluded. House roof types and colours are estimates from the open references. Surveyed roof planes would improve them.
