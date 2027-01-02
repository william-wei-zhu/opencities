import { overturePieces } from "../overture.mjs";
import { unmapped } from "../rio.mjs";
import { getBytes } from "../net.mjs";
import { speciesShape } from "../plants.mjs";

// Honolulu climbs from the beach into the Koʻolau Range, which goes on past the map's edge. The map lacks most houses in neighborhoods such as Kaimukī.
export default {
  box: [21.22, -157.97, 21.42, -157.7], outlines: overturePieces, houses: unmapped, mountains: true,
  // Hitachi's 78.2 m includes the three gaps. See places/us/honolulu/SOURCES.md.
  rollingStock: ({ route, wikidata }) => route === "subway" && wikidata === "Q113001571" ? {
    name: "Skyline", cars: ["cab", "mid", "mid", "-cab"], long: [19.1, 19.1], nose: 2.1,
    coach: { paint: ["#292e34", "#e6e8eb", "#338166", "#c5cbd0"], low: "#e7e9eb", doors: "#e6e8eb", middleDoor: true },
    front: "#edf0f2",
  } : null,
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints", license: "ODbL-1.0", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
  // The survey names trees that a laser scan already placed. Don't plant them a second time.
  survey: {
    source: { name: "McCoy et al., Honolulu tree inventory (2022)", license: "CC0-1.0", url: "https://zenodo.org/records/6726506", used: "Species of surveyed trees matched to treetops" },
    async read() {
      const csv = await getBytes("https://zenodo.org/api/records/6726506/files/Honolulu_Final_2022-06-18.csv/content", { whole: (b) => b.length === 3859997 });
      // One record per line. Quoted fields can hold commas.
      const fields = (line) => Array.from(line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g), (m) => m[1] ?? m[2]);
      const [head, ...lines] = csv.toString().trim().split(/\r?\n/), columns = fields(head);
      const [name, lat, lon, tall] = ["scientific_name", "latitude_coordinate", "longitude_coordinate", "height_M"].map((key) => columns.indexOf(key));
      if (Math.min(name, lat, lon, tall) < 0) throw new Error("Missing columns in Honolulu's tree survey");
      const trees = [];
      for (const line of lines) {
        const row = fields(line), shape = speciesShape(row[name]);
        if (Number.isFinite(Number(row[lat])) && Number.isFinite(Number(row[lon]))) trees.push({ lat: Number(row[lat]), lon: Number(row[lon]), tall: Number(row[tall]), shape });
      }
      return trees;
    },
  },
};
