# Lessons from Uthai Thani

- **Computer-found houses can be paving.** Overture had about ten small "houses" on the avenue of Wat Tha Sung, which photos show as an open avenue with round patterns. Look at what stands on a square before you keep it. `DRAWN` in `builder/cities/th-uthai-thani.mjs` leaves them out.
- **Open Sentinel-2 pictures answer whether a very large block is real.** Two halls of about 120 by 150 meters beside the Golden Castle looked like a mapping mistake, but their white roofs are on the pictures. The same pictures show which way the castle faces.
- **Draw long stairs on a hill as their own model, starting at the foot.** The builder presses whatever is lower than a model's spot onto the ground, so stairs that start at the top would lie flat. The script reads the map's ground, so run it before `npm run new`, and after.
- `site/scripts/art/uthai-thani.mjs` draws the landmarks and takes away the trees on the paved hilltop, so run it once more after `npm run new`.
