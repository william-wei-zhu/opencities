# Lessons from Accra

- **Build it again with** `npm run new -- "Accra, Ghana" --name "Accra" --within none --at="5.5600,-0.1970" --reach 5500 --extract .cache/ghana.osm.pbf`, using Geofabrik's extract of Ghana.
- **The Independence Arch and the mausoleum are 3D models of our own.** Sections can't draw an arch that people walk under. The arch is 30 m high, as OpenStreetMap says. No source for the mausoleum's height was found, so its 14 m come from its mapped width and an open photo.
- **The National Theatre keeps the map's own parts,** which already have heights.
- **The airport is outside this map.** It is about 5 km north of the center.
- **Most building heights come from Google's Open Buildings 2.5D Temporal (2023),** through `npm run guesses`. Against the heights and floors on the map in ten cities of this region, half of them are within about 1.5 m. Buildings of four floors or so read 2 to 3 m low. The builder needs `storage.googleapis.com` for them. Someone with a better source can add a height on OpenStreetMap.
