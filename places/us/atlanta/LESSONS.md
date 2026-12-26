# Lessons from Atlanta

- **The laser scan is from 2018.** Its highest points agree with the published heights of most towers. `npm run measure` gives a tower the height of its main roof, so a crown or a penthouse above it needs its own section.
- **Newer buildings:** the scan shows empty lots, old houses or cranes where several towers now stand. Seven of them have a file in `buildings/`: 1072 and 1105 West Peachtree, The Mark, Ascent Peachtree, Arya, Generation Atlanta and the Kimpton Shane Hotel.
- **Nothing above 231 m at Bank of America Plaza.** The scan has no points on its open steel crown, so the crown is estimated from a photo.
- **The Skyscraper Center marks some heights as estimated** from the number of floors. Midtown Union, Sora, Mira and 712 West Peachtree keep the map's height for that reason.
- **Wrong on OpenStreetMap:** The Campanile is 200 m there, and a small house 72 m.
- **Mercedes-Benz Stadium** has no roof on OpenStreetMap, so `roofed` in `builder/cities/us-atlanta.mjs` lists it. Its eight roof panels each rise along their edge, like a pinwheel.
