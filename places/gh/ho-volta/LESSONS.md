# Lessons from Ho

- **The folder is `ho-volta`,** because an address needs at least three letters. The command below makes `places/gh/ho`. Move it to `ho-volta` and change `id` in `place.json`.
- **Build it again with** `npm run new -- "Ho, Ghana" --name "Ho" --within none --at="6.6080,0.4720" --reach 3500 --extract .cache/ghana.osm.pbf`, using Geofabrik's extract of Ghana.
- **The Volta Regional Museum is a point on the map,** and its building has no name there. We used the building at that point.
- **Sacred Heart Cathedral** follows the map's outline. The spot of its tower is estimated from an open photo.
- **The stadium is an open bowl that the viewer draws itself,** so it has no building to click. Its landmark has a `shape` instead.
- **Most building heights are guesses.** The map gives few heights or floors here. Someone with a source can add them on OpenStreetMap.
