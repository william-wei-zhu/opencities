# What we learned building Jerusalem

The first city on hills whose best-known sight is a set of walls and terraces.

- **The world's heights turn a retaining wall into a slope.** Around the Haram they were up to 10 m off. The [Ordnance Survey of 1865](https://commons.wikimedia.org/wiki/File:Charles_William_Wilson._Ordnance_Survey_of_Jerusalem._1865._II.jpg), in the public domain, gives the levels of its court, its platform and the streets in feet. `surveyedLevels` in `builder/jerusalem.mjs` puts them into the ground, through `settle` in the city's entry. An old survey can be the best open source for ground that hasn't changed.
- **`pits` can make a terrace too.** The ground grid has a height every 32 m, so a wall comes out as a ramp. Let the high level reach one step of the grid past the wall, then cut the low side open along it. Two cuts may share an edge, and no wall is drawn between them. All cuts together have 96 corners at most.
- **Put a wall's stones about 30 cm in front of the cut.** On the same line, the dark side of the cut showed through at the foot of the Western Wall.
- **Cemeteries are bare stone on dry hills.** `stony: true` in the city's entry keeps the Mount of Olives from being drawn as a lawn.
- **Look at what Overture adds to a paved square.** Awnings on the Western Wall Plaza came in as houses, and in the treetops as trees.
- **A city wall is too long for one model.** Up close, a model loads within about 600 m of its middle, so the wall is five models.
- **Click the houses beside a wide model.** A click counts on a model's whole outline, up to its highest point. The city walls took a quarter of the clicks on houses in the Old City, and the Haram's platform took those on the Western Wall. `"hollow": true` makes only the shape itself count.
- **A model or map that looks old may be in the browser's cache.** Files under `/places` are kept for an hour. After a rebuild, load them again with the cache turned off before looking for a mistake.
