# What Jiufen taught us

- **Half of an old hill town can be missing from every open map.** Along the two famous lanes, Shuqi Road and Jishan Street, the script draws one plain house at each real number, or one for numbers less than 2.8 m apart, because no open map outlines them. Where each one stands is from the city's list. Its width comes from its neighbors, and its depth, floors and colors are estimates. They are models of their own (`shuqi-road-houses`, `jishan-street-east`, `jishan-street-west`), so they can be taken out as soon as the map has the real outlines.
- **Read how a set of house outlines was made, not only its license.** The East Asian buildings (Shi et al., in Overture) would have added 1,642 houses here. Their paper says they were found in Google Earth pictures, so they are left out, and most of the area shows only the houses that OpenStreetMap has.
- **A lane on a slope needs its own ground.** With a height every 20 m, Shuqi Road leaned sideways by up to a meter. `cut` in the city's file levels both lanes from side to side, and `finer` gives a height every 2.5 m there. The ground lies 0.3 m under the paving of the stepped lane and the shrine (`sunk`), and the drawing script adds it back, so no bare ground shows through.
- **An aerial photo can place what the map lacks.** Fitting the camera to eight points of the map gave the smelter's terraces their places. `jinguashi.mjs` cuts them, and the waterfall's three steps, into the ground, so people walk on real steps and the walls only stand in front of them.
- **A satellite picture checks a spot.** The falls first stood 15 m too far east. The bare red rock in the Sentinel-2 picture and OpenStreetMap's outline agree on the right place.
- **A house dug into a hill needs a floor more,** or people walk from the slope behind it onto its roof.
- **People walk on the light shape.** A roof over a footbridge blocks them there, so only the detailed shape has it. Give it `gates`, or its deck also stops people on the platforms below it, and let them end below the deck, or its railings stop nobody. More than 2 m above the ground people climb 1.6 m, so railings in the light shape need to be higher than that and about 0.7 m thick.
- **Moving water (`scene.falls`) suits tall cliffs, not low steps.** It hangs 3 m in front of the ground and at least 7 m wide, so over the level tops of these 6 to 9 m steps it looked like white plates in the air. The water here is drawn on the rock instead, and stands still. The light shape needs its own streams, or the falls are dry from far away.
- **Look at an older map's houses again when a new layer arrives.** Once the real stairs and footpaths were on the map, some of the estimated houses turned out to stand on them. The script now keeps houses off every mapped stair and path, makes them narrower where that is enough, and leaves out the rest.
- **Stairs that a model draws are left out of `stairs.json`** if the model names their map ids, as its `building` or in `replaces`. Otherwise a second flight lies beside the model's own steps.
- **Walk a lane both ways.** A stepped square beside the lane (`w1039615777`) was drawn as a block that only stopped people going up. The lane's model now stands for it.
- **The small mine railway at Houtong is left out of `rails.json`.** The builder gave its bridge a bank 20 m high.

## Estimated

- Nearly all heights of buildings.
- Old streets: size, floors and colors of the houses, the width of the lanes, the number of steps, and where each lamp post and lantern hangs. Timber fronts stand where OpenStreetMap has a tea house.
- Gold Shrine: sizes measured from people in the photos, good to about 0.4 m, and the even height of its terrace.
- Thirteen Levels: every height, the number of terrace walls, which of them are broken, the floors and windows of the lower hall, the smaller ruins between them and the bushes.
- Golden Waterfall: the height of each of the three steps, the shape of the rock and the width of the streams.
- The tea house on Shuqi Road: its outline, the angle between its fronts and its terrace. The map has only a point for it.
- Houtong: the height and look of the footbridge, how it ends at the station (closed here), and where each cat and shelter is.
- Trees: where they stand and their heights are the canopy map's own estimates, from pictures of 2016.
