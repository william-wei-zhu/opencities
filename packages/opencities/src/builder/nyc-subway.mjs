// The Flushing local and express use the same five- and six-car units,
// coupled cab to cab. See places/us/new-york/SOURCES.md.
const r188 = {
  fleet: "NYCT R188",
  cars: ["cab", "mid", "mid", "mid", "-cab", "cab", "mid", "mid", "mid", "mid", "-cab"],
  // 172.11 m overall, less ten 0.6 m gaps, divided equally among the cars.
  long: [15.101, 15.101], nose: 0.35, front: "#25272e",
  coach: { paint: ["#bfc2c4", "#b6babc", "#383b40", "#a2a7ac"], doors: "#adb1b4", middleDoor: true },
};

export function nycSubway({ route, ref, network, operator, "network:wikidata": system, "operator:wikidata": agency }) {
  if (route !== "subway" || (ref !== "7" && ref !== "<7>")) return null;
  if (!network && !system) return null;
  if (network !== undefined && network !== "NYC Subway" && network !== "New York City Subway") return null;
  if (operator !== undefined && !["New York City Transit", "MTA New York City Transit", "New York City Transit Authority", "Metropolitan Transportation Authority"].includes(operator)) return null;
  if ((system !== undefined && system !== "Q7733") || (agency !== undefined && !["Q1325591", "Q1146109"].includes(agency))) return null;
  return r188;
}
