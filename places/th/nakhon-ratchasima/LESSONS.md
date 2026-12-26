# What we learned building Nakhon Ratchasima

## By kind of place

- **Nakhon Ratchasima (Korat), Thailand:** a low city with an old gate and moat. What it taught us:
  - **Overture can take a square for a house.** It had the marble terrace of the Thao Suranari Monument as a building, and its roof buried the statue. The builder now also leaves out a house without a map id that is drawn around a model's own spot. Add the model first, then run `npm run new` again.
  - **A park's even trees grew through the terrace.** Where no photo shows the trees, they fill a park evenly, and one stood in front of the statue. They now stay off everything in a model that is more than half a meter high. Trees that the map or a photo shows still stand there.
  - **Two landmarks side by side count as one in the tour.** The gate stands 24 m behind the monument, so reaching one would check off both. The tour has the monument, and the gate is still a model that opens its page.
  - **A small landmark needs `lookUp` in `view`.** A city's opening view looks 40 m above the ground, which puts a statue below the edge of the picture. `"lookUp": 6` looks at the statue itself.
  - **A shared Wikidata entry gives wrong names.** The mall's number on the map is for the whole chain, so `npm run languages` named it after a hotel in Bangkok. Read the names it finds for a branch of a chain.
