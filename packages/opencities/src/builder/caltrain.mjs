// Match the service, not just the wires above a stretch of shared track at
// Diridon. See places/us/redwood-city/SOURCES.md.
const electric = {
  fleet: "Caltrain", cars: ["cab", "mid", "mid", "mid", "mid", "mid", "-cab"],
  // 182.56 m including six 0.6 m gaps. The division between cars is estimated.
  long: [26.48, 25.2], nose: 2.6, front: "#ce2535",
  coach: { bilevel: true, paint: ["#e1e4e5", "#181c21", "#373c41", "#afb5ba"], low: "#ce2535", doors: "#e1e4e5" },
};

export function caltrain({ route, network, from, to, ref, name, via }) {
  if (route !== "train" || network !== "Caltrain") return null;
  if (ref === "8XX" && (from === "Gilroy" ? to : to === "Gilroy" ? from : null) === "San Jose Diridon") return { kind: "hauled" };
  const south = from === "San Francisco" ? to : to === "San Francisco" ? from : null;
  if (south !== "San Jose Diridon" && south !== "Tamien") return null;
  const game = !ref && via === "Stanford" && /^Weekend (Pre|Post)-Game$/.test(name);
  if (!game && !/^[1456]XX$/.test(ref)) return null;
  return { kind: "local", stock: { ...electric, name: `Caltrain ${name || ref}` } };
}
