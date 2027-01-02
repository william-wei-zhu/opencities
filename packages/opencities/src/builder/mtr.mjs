// The South Island Line uses its own three-car S-Trains, not the eight-car
// C-Trains on the Kwun Tong Line or the airport and other MTR fleets.
const S_TRAIN = {
  fleet: "MTR S-Train",
  cars: ["cab", "mid", "-cab"],
  // The published 67.14 m is the sum of the car lengths. Trains adds two
  // 0.6 m gaps, so take 0.4 m from each (22.77 / 21.60 m) to preserve it.
  long: [22.37, 21.2],
  nose: 1.4,
  front: "#e7e6e1",
  coach: {
    paint: ["#e7e6e1", "#bd3440", "#c4c7c7", "#b8babb"],
    doors: "#42464b",
    middleDoor: true,
  },
};

/** A route relation's stock, independent of which map contains its tracks. */
export function mtr(tags) {
  return tags?.route === "subway" &&
    tags.network === "港鐵 MTR" &&
    tags.operator === "香港鐵路有限公司 MTR Corporation" &&
    tags.ref === "SIL" &&
    tags.wikidata === "Q2041013" ? S_TRAIN : null;
}
