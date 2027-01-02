# What Sun Moon Lake taught us

- **The lake is 747 m above the sea, and the water had to lie flat there.** The government's ground heights put the whole lake at exactly 747.0 m. A worldwide height map was 2 m off.
- **Nothing is drawn on Lalu Island but nature.** The island is sacred to the Thao people, and visitors stay off it. Please don't add buildings, paths or a walk there.
- **Xuanguang Temple is a plain block on purpose.** We found no openly licensed photo of it.
- **The visitor center in the lake at Ita Thao is real.** It stands on the wide pier. Don't take it out as a misplaced house.
- **Yuchi town is thinner than it is.** The East Asian buildings dataset in Overture has about 2,100 more houses here, but its authors found them in Google Earth pictures, so they are left out. OpenStreetMap is nearly complete in Shuishe and Ita Thao, not in Yuchi and the farms.
- **People walk on the ground inside a gate, not on the model's floor.** `gates` opens a passage, but the floor above the real slope isn't there, so people dropped up to 3 m at Xuanzang Temple's gate. `COURTS` in the script now has `floors`, which cut the slope down, and `fills`, which raise it to the paving wherever a gate stands.
- **A step of more than 0.6 m stops people.** The floating piers lie 0.95 m below the fixed ones, so each has a short ramp.
- **Courts and halls on a hill need their own ground.** With heights 20 m apart, the slope stuck out through the temples' floors. `finerGround` cuts terraces before the models are placed.
- **Trees at a cliff cast shadows that hang in the air.** The script takes out about 7,000 of them, and those that the canopy map puts in the lake.
- **The Jiji line in the southwest corner got the wrong trains.** The builder draws six-car trains with an engine there. The small `sun-moon-lake-rails.mjs` takes them out.
- **After every build, run** `node site/scripts/art/sun-moon-lake.mjs` once on the fresh map, then `node site/scripts/art/sun-moon-lake-rails.mjs`.
- **Under a wide round roof, `gates` throw people out.** Whoever turned sideways in an entrance of the ropeway station left the gate and landed outside. Now the simple shape's roof ends at the glass hall, and people walk all around it.
- **Simple drawings of models matter.** People walk on them, not on the detailed ones, so stairs and terraces keep the same heights in both.
- **The harbors are drawn twice if nobody says so.** Our models of Shuishe Pier and Ita Thao Pier list the map's own piers in `replaces`, so `npm run piers` leaves those out.

## Estimated

- Nearly all building heights. OpenStreetMap has 1 height and 28 counts of floors here.
- Ci'en Pagoda: 46 m is recorded, and a photo agrees. Its floors, terraces and the memorial hall are measured from photos, to about 1 m.
- Wenwu Temple and Xuanzang Temple: plans from OpenStreetMap, heights from photos, to about 1 m.
- The ropeway station: about 14 m tall.
- The boats: how many there are and where they lie. The type is typical, not surveyed.
- Lalu Island: each tree and the floating reeds around it.
- Trees: where they stand and their heights are the canopy map's own estimates, from pictures of 2016.
