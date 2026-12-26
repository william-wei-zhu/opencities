# What we learned building Udon Thani

## By kind of place

- **Udon Thani, Thailand:** a low city around a lake. What it taught us:
  - **A house from Overture can hide a new model.** OpenStreetMap had the City Museum only as a point, and Overture had its outline. That house has no map id, so `replaces` couldn't take it away, and its plain walls stood in front of the model's. The builder now leaves out such a house when its middle is under a model. Add the model first, then run `npm run new` again.
  - **A point on the map is enough for a landmark.** Use its id, such as `n757650160`, as the model's `building`, and give `--at`. The museum, and a toy duck that floats on the lake, both open their page this way.
  - **Overture can give the size of a landmark that OpenStreetMap has only as a point.** Its outline set the scale for the photos.
