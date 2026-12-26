# Lessons from London

What we learned about this place. Lessons that help every place are in [BUILDING.md](../../../BUILDING.md).

- **The first 40,000 trees on the map left the center bare.** OpenStreetMap lists the oldest first, and those were mostly Southwark's. Only 17 stood within 1 km of the middle of the map. The councils' own list has 276,000 trees here, with a height for 86% and a species for nearly all. `builder/cities/gb-london.mjs` reads it, and `site/scripts/art/london-trees.mjs` puts it on the map in about 15 seconds, without building the map again.
- **Run that script again after a new landmark or a new map.** It takes trees out of buildings, models and streets. When two pull requests both change `trees.bin`, take either file and run it.
- **Heights are the councils' own.** The Environment Agency flew its scans in winter, when the laser passes between bare twigs. It misses a third of the trees that the councils say are over 8 m, and reads the rest about a fifth lower. It is still useful for the typical trees that filled parks and woods: half of them stood where it saw no plant, such as on lawns and pitches, or beside a real tree.
- **The list fits the scan without a shift.** The two agreed best with no offset, in steps of 3 m. Wandsworth's and Hammersmith and Fulham's trees have no heights, so they come from the scan, or else from the middle height of the same genus.
- **The City of London's list leaves out Hampstead Heath,** so its woods still have typical trees, where the scan saw plants.
- **150,000 listed trees are drawn, of 294,000 that fit.** The smallest ones far from the center stay out. The busiest part of the map holds no more trees than before, and the opening view draws 7.5 million triangles, where it drew 2.9. New York's and Paris's draw about 10.5.
