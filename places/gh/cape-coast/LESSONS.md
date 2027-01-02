# Lessons from Cape Coast

- **Build it again with** `npm run new -- "Cape Coast, Ghana" --name "Cape Coast" --within none --at="5.1110,-1.2490" --reach 3500 --extract .cache/ghana.osm.pbf`, using Geofabrik's extract of Ghana.
- **The castle is a 3D model of our own,** because the map has its walls, two wings, a range and two small houses as separate pieces. The walls and wings follow the map. The floors, the main block over the court, the stairs and the guns are estimated from two open photos.
- **The castle stands on a rock, and the ground heights are too coarse to show it.** So its court is drawn 4.6 m above the street.
- **Most building heights come from Google's Open Buildings 2.5D Temporal (2023),** through `npm run guesses`. Against the heights and floors on the map in ten cities of this region, half of them are within about 1.5 m. Buildings of four floors or so read 2 to 3 m low. The builder needs `storage.googleapis.com` for them. Someone with a better source can add a height on OpenStreetMap.
