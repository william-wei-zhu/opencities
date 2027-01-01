# What we learned about Kuala Lumpur

## The false hill at Bangsar

The usual ground heights hold the tops of towers. At the junction of Pintasan Bangsar - Petaling Jaya and Jalan Maarof they made a hill up to 55 m higher than GEDTM30, the model of bare ground in `builder/gedtm.mjs`, so the roads climbed it at up to 135%, and one ramp ended at 66%. After `npm run new`, run this again:

```sh
node site/scripts/art/kuala-lumpur-bangsar.mjs
```

It lowers the top of the hill and lays seven ramps on it. It stops if one of these roads is gone, ends somewhere else or takes another line there. It doesn't notice when only a bend was straightened, so look at the junction afterwards.

`npm run roads` keeps the lowered ground and works the ramps out again from it, at other heights and in other pieces. The script then stops. Take `hills` from before this change first, run `npm run roads`, and then the script.

- **The rest of the hill is still there.** GEDTM30 puts most of this area at about 35 to 45 m, and Jalan Maarof is drawn at about 70 m. Using it for the whole city would be better, but it moves the ground under most of the railway nearby, so the tracks, the raised roads and the stations need another look with it.
- **A slip road from the south still climbs 48% in its steepest 8 m.** It has to get from 42 m to the top of what is left of the hill.
- **Lay a ramp on the ground across its whole width.** A ramp that met the ground in its middle had ground 0.75 m above its edge, from one corner just outside the part that was lowered. The engine draws a road 0.8 m wider on each side than `decks` says, in meters, while the points are in half meters.

## Pools on podiums

OpenStreetMap often gives a pool the levels of the tower beside it, so it became a block 55 m tall with water under it. Look up which floor the pool is on, and draw the podium in `buildings/`.
