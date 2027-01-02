# Where each bird lives

The birds of a place still come from sightings in [`wildlife-places.json`](../packages/opencities/src/engine/explore/wildlife-places.json). Those counts favor towns, because that is where most people watch birds. The habitat of the spot where someone is standing now weighs that list, so a wooded hill is not filled with the birds of the streets.

Each kind's habitat comes from [AVONET](https://doi.org/10.6084/m9.figshare.16586228.v7): Tobias, J. A. et al. (2022), *AVONET: morphological, ecological and geographical data for all birds*, Ecology Letters 25, 581–597, [doi:10.1111/ele.13898](https://doi.org/10.1111/ele.13898). The dataset is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We used the BirdLife sheet of Supplementary dataset 1, version 7, fields `Habitat`, `Habitat.Density` and `Primary.Lifestyle`. Where a name in that sheet differed, the eBird or BirdTree sheet supplied the same fields. The profiles are in [`bird-habitat.json`](../packages/opencities/src/engine/explore/bird-habitat.json). We changed the scores only by mapping those fields onto the six habitats the map can see: town, park or lawn, open grass, forest, water's edge and farmland. No city has its own list.

A bird that AVONET places on the ground, and not in forest, keeps a lower forest score. Closed woods are not the open woodland or the streets where those birds feed. That is a mapping of the source fields, not a list for one city.

Street chickens are the exception in the scores only. AVONET records *Gallus gallus* as the forest junglefowl. The birds on these maps are the free-roaming hens people report in towns, and the existing rule that keeps a flock of hens on those streets stays.

The license asks for a credit. This page is that credit.
