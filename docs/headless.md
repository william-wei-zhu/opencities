# Vision Pro simulation

This is part of the [experimental app](../apps/vision/README.md), not a public
engine API. The app runs a bundled copy of the engine in JavaScriptCore.
The map server supplies data, never JavaScript.

`OpenCities.start(place, "movers-static")` reads the pinned manifest's
verified JSON files through `asset(path)`. It returns the first frame.
If static collision setup fails, the simulation reports `omitted.collision`
and continues with movers alone. Otherwise `heights`, `landing` and `sweep`
probe static surfaces. They do not account for moving vehicles.

Call `step(0.05, feet)` on the same serial queue. Apply `despawn` and `spawn`
before copying `poses`. Each 52-byte little-endian record contains a UInt32
ID and twelve Float32 values: three axes then translation, in column order.
Scale is included. Keep the last pose for absent IDs. Call `dispose()` before
starting another map.
