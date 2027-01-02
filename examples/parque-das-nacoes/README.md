# Lisbon out to Parque das Nações

![Parque das Nações from the south, with the Oceanário, the Pavilhão de Portugal, MEO Arena and the Torre Vasco da Gama](picture.jpg)

Lisbon's own map ends before the north-east of the city, and a wider one would take longer to open. This second map goes on along the Tagus: the grounds of Expo 98, the Ponte Vasco da Gama, Moscavide, Portela, and parts of Olivais and Sacavém.

`"part": "pt/lisbon"` in `map/place.json` makes it belong to the city, as [San Francisco's west end](../ocean-beach) and [Kahala](../kahala) do. The address and the name on the screen stay Lisbon's, its buildings have pages, and a search or a link such as `/lisbon?building=w821784762` leads to them.

Add a building or a landmark here the way you would in `places/`, in `map/buildings/` and `map/models/`.

## Build it again

```sh
node examples/parque-das-nacoes/build.mjs .cache/Lisbon.osm.pbf
```

- It takes about ten minutes. "For a big city, download the map first" in [AGENTS.md](../../AGENTS.md) says where to get the map file. BBBike's Lisbon holds the whole square.
- It runs `npm run new`, moves the map here, and then runs four steps that you can also run alone: `heights.mjs`, `roofs.mjs`, the bridge, and `site/scripts/art/parque-das-nacoes.mjs` for the landmarks. Add map ids to that last one to draw only some.
- Afterwards run `npm run neighbors -- pt/lisbon`, and walk across the border.

The measurements are saved here, because the laser scan needs a free account: `data/heights.json`, `data/roofs.json`, and the trees in `packages/opencities/src/builder/cities/data/pt-parque-das-nacoes-trees.json`. [LESSONS.md](LESSONS.md) says how they were made.
