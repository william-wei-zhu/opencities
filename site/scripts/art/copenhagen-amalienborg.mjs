// Run with node site/scripts/art/copenhagen-amalienborg.mjs from the repository root.
// The four fronts share a plan, but each has its own survey position, roofline and stonework.
// Local coordinates in meters: x along the facade, y outward toward the statue.
import { readFileSync, writeFileSync } from "node:fs";
import { DHM } from "../../../packages/opencities/src/builder/copenhagen.mjs";

const place = "places/dk/copenhagen";
const [lat, lon] = JSON.parse(readFileSync(place + "/place.json")).center;
const { PI, cos, sin, sqrt } = Math, east = 111320 * cos(lat * PI / 180);
const spot = (x, y) => [+(lat + y / 111320).toFixed(7), +(lon + x / east).toFixed(7)];
const royal = "https://www.kongehuset.dk/slotte-og-kongeskibet/amalienborg/";
const commons = "https://commons.wikimedia.org/wiki/File:";
const view = commons + "Amalienborg_Palace_%28cropped%29.jpg";
const portrait = (n) => commons + "Christian_" + n + "%27s_Pal%C3%A6%2C_2019_%2801%29.jpg";
const tile = "#373839", trim = "#ddceb5", sash = "#eee7da", dark = "#776753", moulding = "#b5a389";
const pane = "#43505a", iron = "#323131", red = "#972c2a", copper = "#657666";
const pitched = (roofHeight) => ({ roof: "pointed", roofHeight, roofColor: tile });
const dome = (roofHeight) => ({ roof: "dome", roofHeight });
const cm = (n) => +n.toFixed(2);

// The origin is at the center of the outer wall, before the balcony.
const palaces = [
  { id: "w25524645", name: "Christian den VIII's Palæ", origin: [870.5, 616], angle: 200, half: 23.6,
    wall: "#b49a7e", chimneys: [-14, -8, 7, 13.5], wing: -1, photo: portrait("VIII") },
  { id: "w106105298", name: "Christian den VII's Palæ", origin: [832.75, 535], angle: -70, half: 23.7,
    wall: "#d0b998", chimneys: [-12, 0, 11], wing: 1, oak: true, photo: portrait("VII") },
  { id: "w106105466", name: "Christian den IX's Palæ", origin: [913.25, 496.75], angle: 20, half: 23.25,
    wall: "#c5ab8e", chimneys: [-14, -7, 0, 7, 14], wing: -1, roundWindows: true, photo: portrait("IX") },
  { id: "w106228713", name: "Frederik den VIII's Palæ", origin: [951.25, 577.75], angle: 110, half: 23.9,
    wall: "#cfbb9f", chimneys: [-13, -7, 8, 14], wing: 1, clock: true,
    photo: commons + "K%C3%B8benhavn_2019_08_04_h_Frederik_VIIIs_Pal%C3%A6_Amalienborg.jpg" },
];

function drawing({ id, name, origin: [ox, oy], angle }) {
  const sections = [];
  function frame(x = 0, y = 0, turn = 0) {
    const t = angle * PI / 180, u = (angle + turn) * PI / 180;
    const px = ox + cos(t)*x - sin(t)*y, py = oy + sin(t)*x + cos(t)*y;
    const point = ([a, b]) => spot(px + cos(u)*a - sin(u)*b, py + sin(u)*a + cos(u)*b);
    function shape(points, base, top, wall, more) {
      sections.push({ outline: points.map(point), ...(base && { base: cm(base) }),
        top: cm(top), wall, roofColor: wall, windows: "none", ...more });
    }
    const box = (a, b, w, d, ...args) =>
      shape([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j]) => [a + i*w/2, b + j*d/2]), ...args);
    const drum = (a, b, r, ...args) => shape(Array.from({ length: 8 }, (_, i) =>
      [a + r*cos(i*PI/4), b + r*sin(i*PI/4)]), ...args);

    // Flat details extend a little inside the wall so they meet it at any zoom.
    function panel(a, b, w, base, top, out, color, more) {
      box(a, b + (out-.16)/2, w, out+.16, base, top, color, more);
    }
    function arch(a, b, w, base, top, out, color) {
      const r = w/2, foot = top-r;
      panel(a,b,w,base,foot,out,color);
      for (let i=0; i<6; i++) panel(a,b,w*sqrt(1-((i+.5)/6)**2),foot+r*i/6,foot+r*(i+1)/6,out,color);
    }
    function light(a, b, w, base, top, cross = true) {
      panel(a,b,w+.25,base-.12,top+.12,.1,sash);
      panel(a,b,w,base,top,.16,pane,{ windows:"glass" });
      if (cross) {
        const bar = base + (top-base)*.64;
        panel(a,b,.09,base,top,.21,sash);
        panel(a,b,w,bar,bar+.09,.22,sash);
      }
    }
    function column(a, b, r, base, top, stone) {
      drum(a,b,r,base,top,stone);
      for (const z of [base,top-.31]) box(a,b,r*2.7,r*2.7,z,z+.31,trim);
      drum(a,b,r*1.14,base+.3,base+.51,moulding);
      for (const s of [-1,1]) drum(a+s*r,b+r*.88,r*.36,top-.55,top-.22,trim);
    }
    function urn(a, b, base) {
      drum(a,b,.23,base,base+.57,dark);
      drum(a,b,.39,base+.4,base+1.12,dark,dome(.38));
      drum(a,b,.17,base+1,base+1.32,dark);
    }
    return { box, shape, drum, panel, arch, light, column, urn };
  }

  function save(images, notes) {
    const shapeSources = ["https://www.openstreetmap.org/way/" + id.slice(1), royal, DHM.url, ...images];
    const file = { id, name, by: "martincollignon", facts: {}, shapeSources, notes, sections };
    writeFileSync(place + "/buildings/" + id + ".json", JSON.stringify(file, null, 1)
      .replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, "[$1, $2]") + "\n");
    console.log(id, name, sections.length);
  }
  return { frame, save };
}

for (const palace of palaces) {
  const { frame, save } = drawing(palace);
  const { box, shape, drum, panel, arch, light, column, urn } = frame();
  const { wall, half } = palace;
  box(0,-9.7,half*2,19.4,0,16,wall);
  box(0,-9.7,half*2-3,16.5,15.7,24,wall,pitched(8));
  for (const x of palace.chimneys) {
    box(x,-9.7,1.14,1.74,22,26.35,moulding);
    box(x,-9.7,1.38,1.95,26.34,26.7,dark);
  }
  // The ten dormers look out toward the gardens.
  const rear = frame(0,-19.4,180);
  for (let i=-5; i<=5; i++) {
    const x = i*4;
    for (const [low,high] of [[2.3,5.25],[8.1,11.8],[13.2,14.55]]) rear.light(x,0,1.71,low,high,false);
    if (i===0) continue;
    const d = (i-Math.sign(i)*.5)*3.54;
    rear.box(d,-4.1,1.9,3.8,16.8,19.9,tile,{ roof:"gable", roofHeight:.6, ridge:"short" });
    rear.light(d,-2.2,1.28,17.35,19.09,false);
  }
  for (const s of [-1,1]) {
    const end = frame(s*half,0,-s*90);
    for (let i=0;i<4;i++) {
      const x=s*(2.45+i*4.8);
      for (const [low,high] of [[2.3,5.25],[8.1,11.8],[13.2,14.55]]) end.light(x,0,1.7,low,high,false);
    }
  }
  // Projecting center, cornices and parapet.
  box(0,.52,15.9,2,0,6.6,wall);
  box(0,-.78,15.9,1.72,6.6,15.8,wall);
  for (const [z,h,c] of [[0,.41,moulding],[6.05,.42,moulding],[6.47,.19,trim],[15.1,.38,trim],[15.48,.5,moulding],[16.02,.16,dark]]) {
    box(0,-9.7,half*2+.6,20,z,z+h,c);
    box(0,1,16.4,1.88,z,z+h,c);
  }
  box(0,-9.7,half*2,19.4,15.9,16.15,dark);
  for(const s of [-1,1]) {
    for(let i=0;i<4;i++) {
      const pitch=(half-8)/4, x=s*(8+(i+.5)*pitch);
      light(x,0,1.75,.58,1.36,false);
      light(x,0,1.75,2.38,5.11);
      light(x,0,1.74,7.36,11.16);
      light(x,0,1.75,13.07,14.28,false);
      panel(x,0,2.17,2.07,2.27,.28,dark);
      panel(x,0,2.17,11.32,11.53,.21,moulding);
      if (i>=2) {
        const edge = x + s*pitch*.43;
        panel(edge,0,.52,6.72,15,.32,moulding);
        panel(edge,0,.8,6.72,7.05,.44,trim);
        panel(edge,0,.8,14.65,15,.44,trim);
      }
    }
    for(const x of [2.05,3.25,7.31]) column(s*x,1.06,.47,6.64,15.15,trim);
    for(const x of [7.54,14.8,half-.5]) urn(s*x,x<8?1.26:-.4,17.04);
    box(s*(half-.35),-9.65,.55,19.9,16.1,17.04,dark);
    if (palace.roundWindows) {
      box(s*5.2,-4.3,2.36,3.4,17.2,20.23,tile,dome(.88));
      light(s*5.2,-2.6,1.14,18.05,19.26,false);
    }
  }
  // Three round-headed openings below the balcony and three above it.
  for(const x of [-5.2,0,5.2]) {
    arch(x,1.52,2.67,.35,5.73,.16,trim);
    arch(x,1.52,2.18,.38,5.46,.22,palace.oak?"#88512b":iron);
    panel(x,1.52,1.83,1.25,4.14,.28,palace.oak?"#b77639":pane);
    panel(x,1.52,.11,.44,4.38,.33,iron);
    arch(x,.08,2.39,6.74,13.18,.21,sash);
    arch(x,.08,2.08,6.96,12.97,.27,pane);
    panel(x,.08,.13,6.96,12.03,.33,sash);
    for (const z of [9.44,11.84]) panel(x,.08,2.11,z,z+.13,.34,sash);
    for (let i=-5;i<=5;i++) box(x+i*.36,1.79,.14,.21,6.64,7.46,iron);
    box(x,1.79,4.09,.21,7.43,7.55,iron);
  }
  for(let i=0;i<3;i++) box(0,2.04+.36*i,16,.39,0,.45-.14*i,moulding);
  // Openwork rail below the crest, stone scrolls and a bare flagstaff.
  for (const [w,y] of [[16,1.41],[half-8,-.25]]) {
    for(const x of (w===16?[0]:[-8-w/2,8+w/2])) {
      box(x,y,w,.62,16,16.31,dark);
      box(x,y,w,.62,16.92,17.1,dark);
      for(let i=-12;i<=12;i++) box(x+i*w/25,y,.24,.42,16.31,16.92,dark);
    }
  }
  box(0,.51,5,2.53,16,18.08,dark);
  box(0,.74,2.91,2.09,17.8,20.5,moulding,dome(1.35));
  for(const s of [-1,1]) {
    drum(s*1.37,1.4,.51,18,19.82,dark,dome(.71));
    urn(s*2.23,1.34,18.08);
  }
  drum(0,-.48,.097,16,26.65,sash);
  drum(0,-.48,.18,26.42,26.7,dark);
  if(palace.clock) panel(0,1.78,1.02,16.44,17.46,.12,sash);

  // The links turn 45 degrees at either end of the facade. Beyond each
  // gate is a square corner pavilion with its own hipped roof.
  for(const s of [-1,1]) {
    const wing = frame(s*half,-.59,s*45);
    const run = 9.38;
    shape([[s*half,-.59],[s*half,-4.72],[s*(half+7.13),-4.72],
      [s*(half+12.56),.15],[s*(half+run/Math.SQRT2),-.59+run/Math.SQRT2]],0,12.5,wall,{ roofColor:copper });
    if (s===palace.wing) wing.box(s*4.8,-9.33,4.55,4.8,0,6.5,wall,{ roofColor:copper });
    if (s===-1 && palace.clock) box(-27,-9.8,6.56,10.36,0,6.5,wall,{ roofColor:copper });
    // The scan puts the pavilion eaves level with the links. Their roofs
    // sit about 3 m below the corresponding OpenStreetMap sections.
    wing.box(s*13.84,-6.14,9.1,12.28,0,12.55,wall);
    wing.box(s*13.84,-6.14,9.25,12.45,12.4,16.55,wall,pitched(4));
    wing.box(s*13.84,-6.14,1.15,1.4,15.35,18.82,moulding);
    wing.box(s*13.84,-6.14,1.35,1.59,18.8,19,dark);
    for(const z of [.32,6.26,12.27]) wing.box(s*9.27,0,18.52,.58,z,z+.26,moulding);
    wing.box(s*13.84,-6.14,9.51,12.7,12.13,12.56,trim);
    for (const x of [9.73,17.92]) wing.urn(s*x,-.5,12.56);
    // Three bays face out along each street between the palaces.
    for (const y of [-2.18,-6.14,-10.1]) {
      for (const [low,high] of [[2.24,5.04],[7.35,10.96]]) {
        wing.box(s*18.39,y,.23,1.96,low-.14,high+.14,sash);
        wing.box(s*18.52,y,.14,1.68,low,high,pane,{ windows:"glass" });
        wing.box(s*18.6,y,.19,.15,low,high,sash);
      }
    }
    for (const x of [11.92,15.85]) for (const [low,high] of [[2.3,5.1],[7.38,10.94]]) {
      wing.box(s*x,-12.29,1.96,.23,low-.14,high+.14,sash);
      wing.box(s*x,-12.4,1.68,.16,low,high,pane,{ windows:"glass" });
    }
    for (const x of [10.04,13.84,17.64]) wing.box(s*x,.09,.38,.45,6.52,12.1,moulding);
    for (const x of [1.73,4.8,8,11.92,15.85]) {
      wing.light(s*x,0,1.68,7.37,10.93);
      if(x!==4.8) wing.light(s*x,0,1.68,2.22,5.01);
      if(x<9) wing.urn(s*x,-.29,12.5);
    }
    wing.arch(s*4.8,0,3.52,0,5.6,.18,trim);
    wing.arch(s*4.8,0,3.09,0,5.32,.24,iron);
    // Red sentry boxes stand either side of each gate.
    for(const x of [2.56,7.04]) {
      wing.drum(s*x,1.27,.55,0,2.51,red);
      wing.drum(s*x,1.27,.58,2.38,2.53,trim);
      wing.drum(s*x,1.27,.6,2.53,3.29,red,{ roof:"pointed", roofHeight:.7 });
      wing.box(s*x,1.8,.33,.13,.06,2.32,iron);
    }
  }
  save([view,palace.photo], "OpenStreetMap footprints and main roof heights. Pavilion roofs lowered about 3 m to match Denmark's DHM. The eleven bays, paired columns, gates, chimneys and sentry boxes follow the palace photos. Window spacing, stone colors and ornaments are estimated. The flagstaff is simplified, and the rear windows are approximate.");
}

// Kolonnaden has its own map id. The original extrusion closed Amaliegade.
{
  const { frame, save } = drawing({ id:"w382352037",name:"Kolonnaden",origin:[866,499.6],angle:-25.55 });
  const { box, column } = frame();
  for(const y of [-.97,-9.09]) for(const x of [-8.08,-2.7,2.7,8.08]) column(x,y,.72,0,9.96,trim);
  box(-.32,-5,20.46,10.08,9.91,13.3,trim,{ roofColor:tile });
  for(const [z,c] of [[10,moulding],[10.67,trim],[12.28,moulding],[13,tile]]) box(-.32,-5,20.78,10.57,z,z+.29,c);
  save([commons+"Amalienborg_Slotsplads.jpg"], "The Royal House describes eight Ionic columns below the passage linking the palaces of Christian VII and Christian IX. Overall dimensions from OpenStreetMap. Column proportions, capitals and stone colors estimated from the photo.");
}
