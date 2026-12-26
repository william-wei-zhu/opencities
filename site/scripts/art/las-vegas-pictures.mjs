// The lettering of the Strip's signs, as one picture for the lights: places/us/las-vegas/lights-signs.webp.
// Wording, kind of letters, colors and layout follow openly licensed photos of each sign (see SOURCES in las-vegas-lights.mjs). The letters are set in ordinary fonts, and pictures that belong to a hotel, such as MGM's lion, are left out.
//   node site/scripts/art/las-vegas-pictures.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const { cos, sin, PI, round, ceil } = Math;
/** One or more lines of text. `edge` is a line of another color around each letter, as neon often has. */
const say = (lines, font, fill, { weight = 400, size = 200, gap = 0, lead = 0.98, edge, wide = 16, italic, ratio = 1 } = {}) => {
  const all = [lines].flat(), W = 3600, text = (more) => all.map((t, i) => `<text x="${W / 2 / ratio}" y="${size * (1 + i * lead)}" font-family="${font}" font-size="${size}" font-weight="${weight}" ${italic ? 'font-style="italic"' : ""} letter-spacing="${gap}" text-anchor="middle" transform="scale(${ratio},1)" ${more}>${t.replaceAll("&", "&amp;").replaceAll("'", "&#39;")}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${size * (all.length * lead + 0.7)}">${edge ? text(`fill="none" stroke="${edge}" stroke-width="${wide}" stroke-linejoin="round"`) : ""}${text(`fill="${fill}"`)}</svg>`;
};
const stacked = (word, font, fill, more) => say([...word], font, fill, { lead: 0.92, ...more });
const art = (w, h, inside) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${inside}</svg>`;
/** A fan of neon feathers, drawn for this map. */
const plume = () => { const out = []; for (const [n, r, c] of [[9, 300, "#ff2f8a"], [7, 235, "#ff7a3c"], [5, 165, "#ffb0d8"]]) for (let i = 0; i < n; i++) { const a = -PI / 2 + ((i - (n - 1) / 2) / n) * 2.5, x = 330 + r * cos(a), y = 340 + r * sin(a), t = (a * 180) / PI + 90; out.push(`<g transform="translate(${x},${y}) rotate(${t})"><path d="M0,${r * 0.95} C${-r * 0.24},${r * 0.35} ${-r * 0.22},${-r * 0.02} 0,${-r * 0.06} C${r * 0.22},${-r * 0.02} ${r * 0.24},${r * 0.35} 0,${r * 0.95}Z" fill="${c}" fill-opacity="0.32" stroke="${c}" stroke-width="11"/><path d="M0,${r * 0.9} L0,${r * 0.05}" stroke="#fff0f6" stroke-width="5"/></g>`); } return art(660, 400, out.join("")); };
const swirl = () => art(300, 300, `<circle cx="150" cy="150" r="140" fill="#fff"/>${Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * PI, p = (r, b) => `${150 + r * cos(b)},${150 + r * sin(b)}`; return `<path d="M150,150 Q${p(90, a + 0.75)} ${p(138, a + 0.35)} A138,138 0 0,1 ${p(138, a + 0.74)} Q${p(90, a + 1.15)} 150,150Z" fill="#ff2430"/>`; }).join("")}<circle cx="150" cy="150" r="141" fill="none" stroke="#ff8fb0" stroke-width="9"/>`);

const WARM = "#fff1d8", GOLD = "#ffcf4a";
const SIGNS = {
  planet: say("planet", "Century Gothic", WARM, { weight: 700 }), hollywood: say("hollywood", "Century Gothic", WARM, { weight: 700 }), ph: art(300, 300, `<circle cx="150" cy="150" r="142" fill="#e0202c"/><circle cx="150" cy="150" r="142" fill="none" stroke="#ff9a9a" stroke-width="9"/><text x="150" y="196" font-family="Century Gothic" font-weight="700" font-size="172" text-anchor="middle" fill="#fff">ph</text>`),
  aria: say("ARIA", "Avenir Light, Century Gothic", "#ffffff", { gap: 26, italic: true }), cosmopolitan: say("THE COSMOPOLITAN", "Avenir Medium, Century Gothic", "#ffffff", { gap: 24, size: 150 }), cosmo: say(["THE", "COSMOPOLITAN"], "Avenir Medium, Century Gothic", "#ffffff", { gap: 20, size: 130 }),
  wynn: say("Wynn", "Rage Italic", WARM, { size: 260, edge: WARM, wide: 5 }), encore: say("Encore", "Rage Italic", WARM, { size: 260, edge: WARM, wide: 5 }),
  venetian: say("THE VENETIAN", "Felix Titling", WARM, { gap: 12, edge: WARM, wide: 5 }), palazzo: say("THE PALAZZO", "Felix Titling", WARM, { gap: 12, edge: WARM, wide: 5 }), treasure: say("TREASURE ISLAND", "Book Antiqua", "#ffe9d2", { weight: 700, edge: "#ff5a28", wide: 14, gap: 8 }), ti: say("TI", "Book Antiqua", "#fff", { weight: 700, edge: "#ff5a28" }),
  flamingo: say("Flamingo", "Brush Script MT", "#ffe3f0", { size: 260, edge: "#ff4fa6", wide: 13 }), plume: plume(), vanderpump: say(["VANDERPUMP", "HOTEL"], "Bodoni MT", "#ffd6ea", { weight: 700, gap: 14, edge: "#ff4fa6", wide: 7, size: 150 }), horseshoe: stacked("HORSESHOE", "Rockwell Extra Bold", "#ffd23c", { edge: "#e3262e", wide: 20, size: 120 }), horse: say("HORSESHOE", "Rockwell Extra Bold", "#ffd23c", { edge: "#e3262e", wide: 20, gap: 8 }),
  newyork: say(["NEW YORK", "NEW YORK"], "Bernard MT Condensed", "#ffffff", { gap: 8 }), mgm2: say(["MGM", "GRAND"], "Franklin Gothic Heavy", "#ffd91f", { gap: 6 }), mgm: say("MGM GRAND", "Franklin Gothic Heavy", "#ffd91f", { gap: 6 }), mandalay: say("MANDALAY BAY", "Goudy Old Style", WARM, { weight: 700, gap: 14, edge: WARM, wide: 4 }), mandalay2: say(["MANDALAY", "BAY"], "Goudy Old Style", WARM, { weight: 700, gap: 14 }),
  luxor: say("LUXOR", "Britannic Bold", "#9fe8e2", { gap: 10, edge: "#2a7f86", wide: 9 }), excalibur: say("EXCALIBUR", "Castellar", "#ffd34a", { weight: 700, edge: "#c51d28", wide: 14, gap: 4 }), caesars: say(["CAESARS", "PALACE"], "Papyrus", "#fff04a", { weight: 700, edge: "#e07a00", wide: 26, lead: 0.86, gap: 8 }), caesarsWide: say("CAESARS PALACE", "Papyrus", "#fff04a", { weight: 700, edge: "#e07a00", wide: 26, gap: 8 }),
  paris: say("Paris", "Harlow Solid Italic", "#fff3a0", { size: 280, edge: "#ffb21f", wide: 9 }), bellagio: say("BELLAGIO", "Perpetua Titling MT", "#ffdd8a", { weight: 700, gap: 22 }), o: art(300, 300, `<circle cx="150" cy="150" r="104" fill="none" stroke="#ffc94a" stroke-width="54"/><circle cx="150" cy="150" r="104" fill="none" stroke="#fff0b8" stroke-width="16"/>`),
  circus: say("CIRCUS CIRCUS", "Rockwell Extra Bold", "#ffd9b0", { edge: "#ff4a1f", wide: 18, gap: 10 }), circusTall: stacked("CIRCUS", "Rockwell Extra Bold", "#ffd9b0", { edge: "#ff4a1f", wide: 18, size: 140 }), circusSign: say(["CIRCUS CIRCUS", "HOTEL ★ CASINO"], "Rockwell Extra Bold", "#ffffff", { edge: "#2f7dff", wide: 18, size: 130 }), swirl: swirl(),
  resorts: say("Resorts World", "Vladimir Script", "#ffffff", { size: 260, edge: "#ffffff", wide: 6 }), hilton: say("Hilton", "Baskerville Old Face", "#ffffff", { weight: 700 }), crockfords: say("CROCKFORDS", "Copperplate Gothic Bold", "#ffffff", { gap: 24, size: 140 }), conrad: say("CONRAD", "Baskerville Old Face", "#ffffff", { weight: 700, gap: 20, size: 150 }),
  fontainebleau: say("FONTAINEBLEAU", "Century Gothic", "#ffffff", { gap: 44, size: 150, weight: 700 }), harrahs: say("Harrah's", "Poppins ExtraBold, Poppins", "#ffffff", { weight: 800, edge: "#8a3df0", wide: 20 }), linq: say("LINQ", "Poppins SemiBold, Poppins", "#ffffff", { weight: 600, gap: 10 }), trump: say("TRUMP", "Times New Roman", GOLD, { weight: 700, gap: 14 }),
  viva: say(["VIVA", "LAS VEGAS"], "Rockwell Extra Bold", "#fff3b0", { edge: "#ff2f9e", wide: 26, gap: 8, lead: 1.05 }), vegas: say("LAS VEGAS", "Bebas Neue", "#ffffff", { gap: 14 }),
  w: say("W", "Avenir Heavy, Century Gothic", "#ffffff", { weight: 700 }), waldorf: say("WALDORF ASTORIA", "Centaur", WARM, { gap: 20, size: 150, edge: WARM, wide: 3 }), park: say("PARK MGM", "Poppins Medium, Poppins", "#ffffff", { weight: 500, gap: 14 }), elara: say("ELARA", "Century Gothic", "#ffffff", { gap: 30 }), oyo: say("OYO", "Poppins Black, Poppins", "#ff3b45", { weight: 900 }), strat: say("THE STRAT", "Bebas Neue", "#ffffff", { gap: 8 }), nugget: say("GOLDEN NUGGET", "Rockwell Extra Bold", "#ffd23c", { edge: "#ff8a1f", wide: 14, gap: 6 }),
};
const WIDE = 2048, ROW = 104, PAD = 9, cells = {}, layers = [], cut = []; let x = PAD, y = PAD, high = 0;
for (const [name, svg] of Object.entries(SIGNS)) { const { data, info } = await sharp(Buffer.from(svg)).trim({ background: "#00000000", threshold: 2 }).png().toBuffer({ resolveWithObject: true }), aspect = info.width / info.height, h = aspect < 0.5 ? 560 : aspect < 2.2 ? 190 : ROW; cut.push({ name, data, aspect, h, w: Math.min(WIDE - PAD * 2, round(h * aspect)) }); }
for (const { name, data, aspect, h, w } of cut.sort((a, b) => b.h - a.h || b.w - a.w)) {
  if (x + w + PAD > WIDE) { x = PAD; y += high + PAD * 2; high = 0; }
  layers.push({ input: await sharp(data).resize(w, h, { fit: "fill" }).png().toBuffer(), left: x, top: y }); cells[name] = { px: [x, y, w, h], aspect: round(aspect * 100) / 100 };
  x += w + PAD * 2; high = Math.max(high, h);
}
const tall = 2 ** ceil(Math.log2(y + high + PAD)), folder = fileURLToPath(new URL("../../../places/us/las-vegas/", import.meta.url));
await sharp({ create: { width: WIDE, height: tall, channels: 4, background: "#00000000" } }).composite(layers).webp({ quality: 84, alphaQuality: 92 }).toFile(`${folder}lights-signs.webp`);
for (const c of Object.values(cells)) { const [a, b, w, h] = c.px; c.at = [a / WIDE, b / tall, w / WIDE, h / tall].map((v) => round(v * 1e5) / 1e5); delete c.px; }
writeFileSync(new URL("las-vegas-signs.json", import.meta.url), JSON.stringify(cells));
console.log(`${Object.keys(cells).length} signs on a ${WIDE} by ${tall} picture.`);
