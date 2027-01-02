# OpenCities for Apple Vision Pro

This is an experiment. The web is the main client. Contributors do not need
to test this app or keep it working when they change the engine.

## Run San Francisco

Use a Mac with Xcode, the visionOS 26 SDK or later, and a simulator or paired
headset. You need Node 22.6 or later, the workspace dependencies and the full
San Francisco folder. From the repository root:

```sh
npm install
apps/vision/Tools/engine.sh
node --experimental-strip-types packages/opencities/spatial/cli.ts us/san-francisco --out .cache/spatial/sf-v2
node apps/vision/Tools/serve.mjs
```

Run `engine.sh` before opening Xcode and after changing the engine. It prepares
the local JavaScript bundle, license notices and grain textures. The map is
separate. Restart the server and relaunch the app after exporting a new map.

Open `apps/vision/OpenCities/OpenCities.xcodeproj`. Choose the OpenCities
scheme and run it. In **Settings → Tile server**, enter the URL printed by
the server and choose **Apply**. The app remembers your address.

For a headset, choose your signing team locally. Put both devices on a
trusted network. Set `HOST` to the Mac's LAN address when starting the server
and use that address on the headset. Allow local network access. The server
has no authentication or encryption. Stop it with Control-C when finished.

Drag the table to pan. Use two hands to zoom or turn. At street level,
pull the city toward you to move forward. Pull down to rise. Stay physically
still. The app has no multiplayer, interiors or night lighting. Traffic and
collision checks are approximate. Some street details are missing.

## Local checks and credits

The optional `node --experimental-strip-types apps/vision/Tools/smoke.mjs`
checks a small synthetic map. Swift tests run from `apps/vision/OpenCitiesKit`
with `swift test` on macOS 26. Set `OPENCITIES_RENDER` to an output PNG path
for the material checks. For San Francisco renders, set `SPATIAL_ROOT` to
the export folder and `PICTURES_OUT` to an output directory.

The [simulation](../../docs/headless.md) and [tile exporter](../../docs/spatial.md)
are private to this experiment. The app includes MIT notices for OpenCities
and three.js. Ground grain comes from the web shaders. Wall grain uses three
CC0 ambientCG channels from `surfaces.webp`. The reader fixture is synthetic.
Keep the map credits, source notices and [data offer](../../ATTRIBUTION.md).
