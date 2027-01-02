# Lessons from Tema

- **Build it again with** `npm run new -- "Tema, Ghana" --name "Tema" --within none --at="5.6500,-0.0050" --reach 4500 --extract .cache/ghana.osm.pbf`, using Geofabrik's extract of Ghana.
- **The Greenwich Meridian passes through this city,** and the church beside it is a landmark. The map has the meridian's monument only as a point.
- **All five landmarks are plain blocks for now.** We found no open photos that show them well enough.
- **Most building heights come from Google's Open Buildings 2.5D Temporal (2023),** through `npm run guesses`. Against the heights and floors on the map in ten cities of this region, half of them are within about 1.5 m. Buildings of four floors or so read 2 to 3 m low. The builder needs `storage.googleapis.com` for them. Someone with a better source can add a height on OpenStreetMap.
