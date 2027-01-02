# Lessons from Obuasi

- **Build it again with** `npm run new -- "Obuasi, Ghana" --name "Obuasi" --within none --at="6.2040,-1.6750" --reach 3000 --extract .cache/ghana.osm.pbf`, using Geofabrik's extract of Ghana.
- **The mosque, the station and the churches are plain blocks for now.** We found no open photos of them.
- **The gold mine isn't a landmark,** because the map has no building of it that people would know.
- **The stadium is an open bowl that the viewer draws itself,** so it has no building to click. Its landmark has a `shape` instead.
- **Most building heights come from Google's Open Buildings 2.5D Temporal (2023),** through `npm run guesses`. Against the heights and floors on the map in ten cities of this region, half of them are within about 1.5 m. Buildings of four floors or so read 2 to 3 m low. The builder needs `storage.googleapis.com` for them. Someone with a better source can add a height on OpenStreetMap.
