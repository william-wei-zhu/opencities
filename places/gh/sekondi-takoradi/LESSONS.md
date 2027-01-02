# Lessons from Sekondi-Takoradi

- **Build it again with** `npm run new -- "Sekondi-Takoradi, Ghana" --name "Sekondi-Takoradi" --within none --at="4.9110,-1.7400" --reach 4500 --extract .cache/ghana.osm.pbf`, using Geofabrik's extract of Ghana.
- **It is a twin city,** so the map reaches from Takoradi's market to Fort Orange in Sekondi.
- **Fort Orange** follows the map's outline. Its heights, its roofs and the spots of the lantern and the round tower are estimated from two open photos.
- **The two stations and the market are plain blocks for now.** The market is a great ring on the map. The only open picture we found of Sekondi's station is an old postcard, so we didn't use it.
- **Most building heights come from Google's Open Buildings 2.5D Temporal (2023),** through `npm run guesses`. Against the heights and floors on the map in ten cities of this region, half of them are within about 1.5 m. Buildings of four floors or so read 2 to 3 m low. The builder needs `storage.googleapis.com` for them. Someone with a better source can add a height on OpenStreetMap.
