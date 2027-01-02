# Vision Pro tiles

The [experimental app](../apps/vision/README.md) reads spatial v2. This is
not a format the web or the npm package has to support.

Read `current.json` once. Verify its manifest and resolve files relative to
that manifest. Check each file's decoded byte count and SHA-256. Never mix
tiles and simulation inputs from different exports. Keep the map credit and
source notices with the data.

Coordinates are meters from the map center: east, up, south. Replace each
overview tile with its district children, then each district with its street
children. Use actual bounds for culling. Geometry can cross grid lines.

Tiles and prototypes are little-endian GLBs. Apply the node translation and
scale to UInt16 positions. Normals are normalized Int8 triples and linear
colors are normalized UInt8 RGBA. `_BUILDING` indexes the primitive's ID
list. `_WALL` and `_BUILD` carry facade inputs. Tree records in
`asset.extras.trees` use three Float32 coordinates and two UInt16 values:
height in decimeters and shape index. See `packages/opencities/spatial/glb.ts`
for the writer and `OpenCitiesKit` for the reader.
