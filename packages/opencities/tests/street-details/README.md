# Street details: visual study, not a rollout

From the repository root after `npm install`, with Node 22.13 or newer:

```sh
node --experimental-strip-types --test packages/opencities/tests/street-details/study.test.mjs
node --experimental-strip-types packages/opencities/tests/street-details/serve.mjs
```

Open http://127.0.0.1:38432/ in a WebGL2 browser. Pick a scene and switch **Study** off and on at the same camera position. **Night** also advances the signal clock to the opposite phase. Stop the server with Ctrl+C. No downloads, city files or generated captures are needed.

These are staged comparisons of seven ideas, not surveys of actual streets. No city opts in. The only engine hooks are optional pole fittings, a pedestrian signal shader define and an optional timber tank in the roof generator. The other shapes, placements and lamp registration exist only in this viewer.

- Original access covers and grate, without a seal or lettering. The relief is baked to one texture.
- Slack coils and hardware on one selected pole in a four-span fixture. No new wire routes or perches.
- A fluted post with two lanterns and original twig patterns, not a verified lamp assignment.
- Separate warning and directional paving tiles in two palettes, not accessible route data.
- Seoul and Tokyo vehicle and pedestrian signals using the same traffic clock. The layout is illustrative, not junction guidance.
- A New York timber water tank with a fixed roof seed, respecting the roof generator's solar exclusion.
- A condenser and service pipes on one clear bay, then eight to expose the cost of repetition.

The Insadong details interpret written observations from 1 January 2027. The photographs were not available. Context records consulted that day: [Seoul cover](https://commons.wikimedia.org/wiki/File:Manhole_cover_depicting_symbol_of_Seoul_City_in_2018.jpg), [Seoul intersection](https://commons.wikimedia.org/wiki/File:Traffic_signal-Seoul_subway_sindap_station_Intersection.jpg), [pedestrian signal](https://commons.wikimedia.org/wiki/File:Pedestrian_signals_Korea_green.JPG), [Akihabara](https://commons.wikimedia.org/wiki/File:Akihabara_秋葉原_(51329767708).jpg) and [New York tanks](https://commons.wikimedia.org/wiki/File:NYC_rooftops_with_water_towers,_W_Hotel_in_Union_Square_2014.jpeg). No photographs or traced artwork are included. Verify the local design and placement independently before enabling anything on a map.

**Time both** alternates 36 matched moving-camera pairs after five warm-ups at each resolution. Times include a one-pixel readback. KiB estimates buffers and texture mipmaps, not total GPU memory. The small canvas is not a phone benchmark. Compare on hardware, especially the dense wall scene, and check city opening, first-use pauses and memory before rollout.
