# Lessons from Elmina

- **Build it again with** `npm run new -- "Elmina, Ghana" --name "Elmina" --within none --at="5.0870,-1.3500" --reach 2500 --extract .cache/ghana.osm.pbf`, using Geofabrik's extract of Ghana.
- **The castle, Fort St Jago and the monument in the Dutch Cemetery are 3D models of our own.** The plans of the castle and the fort follow the map's outlines. Their heights, roofs, towers and windows are estimated from open photos. The photo of Fort St Jago was taken from the castle, so the gate and its tower are on that side.
- **The spot of the cemetery's monument is an estimate.** We put it near the middle of the mapped cemetery, clear of a mapped tree.
- **Some landmarks are close together,** because the town is small: the fort and the Methodist church, and the basilica and the cemetery. Arriving at one may check off the other.
- **The Java Museum has no building on the map yet.** Once someone draws it, it would be a good fifth landmark.
- **Most building heights come from Google's Open Buildings 2.5D Temporal (2023),** through `npm run guesses`. Against the heights and floors on the map in ten cities of this region, half of them are within about 1.5 m. Buildings of four floors or so read 2 to 3 m low. The builder needs `storage.googleapis.com` for them. Someone with a better source can add a height on OpenStreetMap.
