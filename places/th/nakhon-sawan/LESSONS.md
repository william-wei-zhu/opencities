# Lessons from Nakhon Sawan

- **A landmark on a steep hill needs `lookUp`.** The camera aims at the average ground within 250 m, which is about 60 m below the temple on Khao Daowadueng. With a small `lookUp`, the opening view showed only trees. A value about halfway to the top shows the hilltop, and still shows the landmarks in the plain when someone opens their links.
- **The map fills a wooded hill with trees, also on its paved squares.** The art script takes away the trees that stand on them, so run it once more after `npm run new`.
- **Turn a figure toward the side people look from.** The dragon's direction isn't on any map, so it shows its side to the opening angle, as in the photo.
- `site/scripts/art/nakhon-sawan.mjs` draws the landmarks. Run it before `npm run new`, and after.
