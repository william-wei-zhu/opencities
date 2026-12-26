# What we learned building Phetchaburi

## By kind of place

- **Phetchaburi, Thailand:** a low town below a hill with a palace on its peaks. What it taught us:
  - **Build a wooded hill again after its models are in.** The first build fills a mapped wood evenly with trees before it knows where the models stand. Running the same `npm run new` command again keeps them off each model's terrace.
  - **Give a model on a peak a deep foot.** The ground falls away on every side, so the terraces here reach 6 to 7 m below their middle. Otherwise the downhill corners float.
  - **Split a temple with separate towers.** A model is solid inside its whole outline, so Wat Kamphaeng Laeng's five ruins are five models with `partly: true`, and people can walk between them.
  - **One prang on the map can stand for five.** Wat Mahathat's outline covers only the great prang. The four around it came from photos and the published distance around the base.
