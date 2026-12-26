# What we learned building Manchester

- **The map marks the city with a point,** so `npm run new` finds no border and writes the point's number in `osm`. Put `"osm": "relation/146656"` back and run `npm run border` each time you build Manchester again.
- **The scan is from February and March 2020.** Towers finished since then came out as low as their building sites, among them Elizabeth Tower, Vista River Gardens and Cortland at Colliers Yard. Where the map knows a building's floors, the builder now trusts them over a far lower scan. The others have a file in `buildings/`. Acer, The Castings and Novella are still low blocks, because nothing we found says where on their wide outlines the towers stand.
- **The Environment Agency's server cuts a download off after about 50 seconds,** while it says that all went well. Three at a time were too slow to finish. If a build waits for a long time, fetch the missing squares one by one.
- **Three arenas with roofs were drawn as open bowls:** Co-op Live, the velodrome and the BMX arena. `roofed` in `builder/cities/gb-manchester.mjs` lists them.
- **A football ground can be measured from the scan.** Turned to line up with the pitch, a 1 m grid shows every truss on Old Trafford's roof and the ramp towers of the Etihad Stadium. The first echo is the right one for this. `site/scripts/art/stadium.mjs` has what both grounds share.
- **The Etihad's north stand is newer than the scan.** It opened in 2026, so its height is estimated from the south stand opposite. Measure it again when a newer scan is out.
