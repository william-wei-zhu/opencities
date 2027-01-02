# What Parque das Nações taught us

- **Two maps need the same ground where they meet.** Lisbon's map has coarser heights that lie about 4 m off the laser scan, so streets and bridges broke at the border. Inside Lisbon's square this map follows Lisbon's heights, and it goes over to the scan within the next 250 m. Both are in `builder/cities/pt-parque-das-nacoes.mjs`. If Lisbon's ground is measured one day, build this map again.
- **One outline, a tower and its low wings.** OpenStreetMap often draws both as one shape, so a single height makes either a giant block or a flat one. `data/roofs.json` cuts 2,626 buildings along what the scan shows. In the scan, 80% of their roof area is within half a meter of the result, and 93% within 2 m.
- **Trees.** The city lists its trees with their species, and 95% of those stand where the scan has something over 2 m. Other trees are treetops in the scan that are also green in the aerial photo. That keeps lamps, cars and roofs out. Near a tower the highest point can be a wall, so a height over 22 m was set to 14 m.
- **Water is 0 in the scan, not missing.** The Oceanário stands in the water, and so do the bridge's towers, so neither is in it. Their heights come from publications and photos.
- **Newer than the scan.** Where the scan of 2024 shows a building site, the building keeps its estimated height.
- **Estimated:** facades and windows are typical ones, and so are the heights west of 9.1085° W and north of 38.7975° N that the other laser product didn't have.
