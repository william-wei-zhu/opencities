# The pets

The eight animals in this folder were made with AI on January 1, 2027, for OpenCities:

1. Seedream 5.5 drew a picture of each animal, from our own words.
2. Hyper3D Low Poly made a 3D model with a skeleton from each picture. Both ran on Higgsfield.
3. `site/scripts/art/pets.mjs` made them light enough for the map.

`together.webp` shows four of those pictures side by side, without their background.

The way they move is our own code, in `packages/opencities/src/engine/explore/pet-acts.ts`. None of Hyper3D's ready-made animations are in here.

**One thing to know before you use them elsewhere:** the terms of [Higgsfield](https://higgsfield.ai/terms-of-use-agreement) and [Hyper3D](https://hyper3d.ai/legal/terms) let us publish and share these models, but they don't allow anyone who made them there to use them to train AI models. Please don't use them for that either.
