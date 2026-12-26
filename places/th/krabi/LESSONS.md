# What we learned building Krabi

## Ground, photos and trees

- **Unmapped forest looks like a desert.** Around Krabi, the map had the forest west of the town and almost nothing east of it, so half the map was sand. `builder/landcover.mjs` reads trees and mangroves from [ESA WorldCover](https://esa-worldcover.org/), an open map of the whole world in squares of 10 m, only the tiles a map needs. Give a city `woods` in `builder/records.mjs` to use it. It counts plantations as trees. Then name two spots with `--near` and `--mid`, so the trees that can be drawn stand where people look.
- **World heights lose thin rock towers.** Khao Khanap Nam, two limestone towers about 100 m high beside Krabi's river, was a rise of 28 m, and the summit of the Tiger Cave Temple stood 90 m too far north. GEDTM30 takes such towers for buildings and removes even the cliffs that the usual tiles keep. `builder/krabi.mjs` puts three back by hand, with published heights. Check where they stand against the mapped river, or the water climbs up their sides.
- **A landmark can be a rock or a beach.** Give it the map id of the cave, beach or peak, a `shape` to click on, and its name in `facts.json`. Keep the shape short: a tour that flew to the whole of Ao Nang Beach ended past it, facing the sea. In `also`, name only what stands close by, because the tour flies to the middle of them all.
- **A town can hide behind its district.** Searching for "Krabi, Thailand" finds the province. `npm run new -- "Mueang Krabi District" --name Krabi --at ...` works, but the names in other languages are then the district's, so read them.
- **Reload the trees after a rebuild.** Chrome can keep an old `trees.bin`, so new woods show no trees.
