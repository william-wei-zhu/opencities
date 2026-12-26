# Lessons from Lamphun

- **When the free map service is down, use the country's file.** Geofabrik's file of the whole country is 332 MB, and `npm run new` with `--extract` read it and built this map in two minutes. The same file serves every other town in the country.
- **Computers can take a long platform roof for a row of houses.** At the railway station they found six. Look at what stands on a platform before drawing its roof.
- **One opening angle serves all five landmarks,** because each landmark's view uses it too. Facing 325, a school building covered the foot of Wat Chammathewi's hall. Facing 310, nothing hides any of the five.
- `site/scripts/art/lamphun.mjs` draws the landmarks. Run it before `npm run new`.
