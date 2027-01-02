# Lessons from Salta

To rebuild, download [the map of the whole country](https://download.geofabrik.de/south-america/argentina.html), then run

    npm run new -- "Salta, Salta, Argentina" --name "Salta" --at="-24.8,-65.42" --reach 11500 --most 34000 --extract .cache/argentina.osm.pbf
    node site/scripts/art/salta.mjs places/ar/salta

- **Draw the landmarks and the grounds, and mend the bridges, after every build,** because `npm run new` writes over them.
- **The builder draws the cable car** from the map, in `lifts.json`, and a second one that goes on east from the top of the hill. The map has no towers for them yet, so there are none. The script only draws the two stations.
- **Look for names of people after every build,** in `facts.json` and `street.json`. A survey of corner shops had put the shopkeepers' own names on the map, so 444 of them are in `private` in `place.json`. The shops keep their kind, without a name.
- **The population is corrected by hand.** OpenStreetMap's 535,303 is the 2010 census. The 2022 census counts 627,704 in the Capital department, which is Salta and its neighbor San Lorenzo, not the urban area. The script puts it back.
- **The height data keeps some big roofs as hills.** `ar-salta.mjs` lays the land under two of them, 196556994 and 198245871, on the slope around them.
- **A low, wide building on a steep slope ends up inside the hill,** because the viewer sets it at the middle height of its corners. A sports club, 720026291, stands on a level platform that ends 15 m outside its walls. A wider one buried its neighbor. The sports ground 1021529923 has the same, because its pitch rose 5 m from one side to the other. A row of houses is cut into its hillside. Lowering the ground under every such building, as Buenos Aires does, dug pits of up to 24 m here.
- **Six small roofs still have a corner in the hillside,** 4 to 32 m² each and 1.5 m at most. They are houses on steep streets, and the ground's squares of 50 m can't follow them.
- **Satellites take things in water for houses.** `afloat` in `ar-salta.mjs` leaves out every shape in a long basin, 830326144, and two more in other water.
- **`salta-fixes.mjs` lowers three corners of the ground,** by 1.7 m at most, where the hillside covered the road of a bridge.
- **Read the landmarks' names in every language.** Wikidata called San Francisco Church a nunnery in Chinese and another saint's church in Indonesian. The script corrects both.
- **Google's satellite heights** come from the list `95_EPSG_32720_2023_06_30.json`, zone 20.
- **The convent's outline has no name on the map.** The script names it.
- **Sources disagree about the bell tower of San Francisco Church:** 53, 54, 57 or almost 60 m. The map uses 54 m, from a page that also describes its four floors.
- **Football is a sensitive subject here, so every ground gets the same.** `site/scripts/art/football-grounds.mjs` draws all six in one plain gray way, without club colors or badges, and none is on the tour. To add detail to one, add it to all. OpenStreetMap already has one of them as a building, 905796272, and then that script left the other five off the map, so `clearGrounds` in `salta-fixes.mjs` takes it out first.
