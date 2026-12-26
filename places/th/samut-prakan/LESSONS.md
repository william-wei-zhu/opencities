# What we learned building Samut Prakan

## By kind of place

- **Samut Prakan,** a Thai town beside Bangkok. What it taught us:
  - **The town and its province share a name.** `npm run new -- "Samut Prakan, Thailand"` finds the province, which is far too big. Look up the municipality by its Thai name, and give `--name "Samut Prakan"`.
  - **The map lacks most houses.** Overture had about 146,000 more outlines, including nearly all of the old town, so it uses `outlines: overturePieces, houses: unmapped`, as Bariloche does.
  - **An outline can place a landmark that the map lacks.** Phra Samut Chedi isn't a building on the map. Its outline in Overture gave the spot and the width of its 3D model. Leave that outline out of `houses`, or it is drawn as a house inside the model.
