# Lessons from London

- **A landmark from another project can lose its glass on the way.** Boris Bikes draws panes and see-through glass with its own shader. Only the shapes came along, so above its lowest floors The Shard was a smooth, blank pillar here. Look at each converted tower up close, and draw its floors and panes as shapes.
- **Open glass is a picture with a see-through middle.** `addPicture` in `site/scripts/art/masonry.mjs` takes one with alpha. The panes are clear up close and a thin veil from far away. `site/scripts/art/shard.mjs` does this for the top of The Shard and the strips along its edges.
- **The far shape keeps the 18 colors that most triangles have.** A big wall of two triangles loses its color to small railings, so split it by floor and use few colors for small parts.
- **Check where a tower's published height starts.** The Shard is 309.6 m on its own site and 306 m elsewhere. The difference is about the height of its street above the sea.
