# Lessons from Sant Cugat del Vallès

- **A railway in a cutting needs finer ground.** With a height every 24 m the cuttings filled up, so 48 of the 76 places where tracks and bridges cross had less than 4 m between them. `finer` along every open track in `es-sant-cugat-del-valles.mjs` brought that to 32.
- **The scan sees only the bridge, and fills the ground below it from its ends.** `bedUnder` takes the height of each track from both sides instead. Now all 74 crossings have at least 4 m.
- **A roof over platforms looks like a bridge.** Volpelleres station stands on a bridge, and the scan put its tracks on the roof, 6 m too high. `bridges` keeps a bridge with tracks near the slope of the track itself.
- **A hill behind a tunnel's mouth lifts the track in front of it.** `mouths` lets the ground go on as it comes until it is inside.
- **The viewer draws the walls of a tunnel from `tunnels` in `place.json`, and they show where the hill is low.** The hill over the Túnel de Can Bellet is only 5 to 8 m high, so its road dips by an estimated 1 to 4 m.
- **The map calls the two sides of a roundabout over a railway two bridges, but it can be one lid.** North of Volpelleres the scan sees it closed. `site/scripts/art/sant-cugat-del-valles-tunnels.mjs` makes this lid and the Túnel de Can Bellet. Run it again after `npm run new` or `npm run roads`, and then `npm run road-facts`.
- **A street that dips under a roundabout needs finer ground too.** At Plaça de Cerdanyola the cutting of Avinguda de les Roquetes, 14 m wide and 6 m deep, was gone. `CUTTINGS` in the city's file brings it back.
- **Check every street tunnel, not only the famous one.** At 28 of 46 the ground beside a mouth was 2 m or more too high somewhere. Finer ground along the last 60 m of each street (`MOUTHS`) brought that to none.
- **Finer ground shows what the scan fills in under a bridge.** At Carrer de Josep Trueta it came through the motorway. So a short underpass goes in `CUTTINGS`, with a `lid` where the map draws no bridge over it.
- **Measure tracks against the scan too, not only the space at crossings.** Both levels at Volpelleres were too high, so the space between them looked right.
- **The newest `npm run trains` buries these tracks.** Where the map says tunnel, it digs 6 m below the ground, but our ground already lies in the cuttings. Tracks went up to 28 m too low. So `rails.json` was laid by the version before `builder/cuttings.mjs`. Don't run `npm run trains` here until it can keep measured cuttings.
- **Compare the height of a landmark with the scan.** The map gave the theater 9 m. Its stage tower is 28 m high, and a strip of it had gone to the cinema beside it.
