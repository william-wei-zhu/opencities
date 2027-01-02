# Lessons from Kumasi

- **Build it again with** `npm run new -- "Kumasi, Ghana" --name "Kumasi" --within none --at="6.6960,-1.6180" --reach 4500 --extract .cache/ghana.osm.pbf`, using Geofabrik's extract of Ghana.
- **The Manhyia Palace Museum is a point on the map,** and its building has no name there. We used the building at that point. Its outline fits an open photo: a house with a porch in the middle of one side.
- **Kejetia Market is the new market hall.** It is drawn plain on purpose, and no source for its height was found.
- **Kumasi Fort isn't marked as a fort on the map,** only as the Armed Forces Museum, so it isn't a landmark yet.
- **Most building heights come from Google's Open Buildings 2.5D Temporal (2023),** through `npm run guesses`. Against the heights and floors on the map in ten cities of this region, half of them are within about 1.5 m. Buildings of four floors or so read 2 to 3 m low. The builder needs `storage.googleapis.com` for them. Someone with a better source can add a height on OpenStreetMap.
