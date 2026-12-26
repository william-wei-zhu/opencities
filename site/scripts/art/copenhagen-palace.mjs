// Run from the repository root with node site/scripts/art/copenhagen-palace.mjs.
// Coordinates are meters east and north from the map center. Each building's
// local axes run across its principal facade and out into the square.
import { readFileSync, writeFileSync } from "node:fs";
import { DHM } from "../../../packages/opencities/src/builder/copenhagen.mjs";

const place = "places/dk/copenhagen";
const [lat, lon] = JSON.parse(readFileSync(place + "/place.json")).center;
const { sin, cos, PI, sqrt } = Math, east = 111320 * cos(lat * PI / 180);
const spot = ([x, y]) => [+((lat + y / 111320).toFixed(7)), +((lon + x / east).toFixed(7))];
const aerial = "Christiansborg_Palace_(aerial_view).jpg", kiosk = "Old_Kiosk_(Kongens_Nytorv).jpg";
const pane = "#39464d", recess = "#282626", bronze = "#619c92", gold = "#c8a05b", copper = "#514143";
const limestone = "#ddd3bf", ledge = "#c1b09a", slate = "#4d5053", granite = "#95877c", silver = "#dfdcd1";
const glass = { windows: "glass" }, auto = { windows: "separate" };
const gable = (roofHeight, roofColor, extra) => ({ roof: "gable", roofHeight, roofColor, ...extra });
const dome = (roofHeight) => ({ roof: "dome", roofHeight });

function building(id, name, ox, oy, a, b) {
  const sections = [];
  const point = ([x, y]) => spot([ox + a * x - b * y, oy + b * x + a * y]);
  function add(points, base, top, wall, more) {
    sections.push({ outline: points.map(point), ...(base && { base: +base.toFixed(2) }),
      top: +top.toFixed(2), wall, roofColor: wall, windows: "none", ...more });
  }
  function box(x, y, w, d, ...args) {
    add([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v]) => [x + w*u/2, y + d*v/2]), ...args);
  }
  function drum(x, y, r, base, top, color, more, n = 8) {
    add(Array.from({ length: n }, (_, i) => {
      const t = PI * (2*i+1) / n;
      return [x + r*cos(t), y + r*sin(t)];
    }), base, top, color, more);
  }
  // An upright patch on the facade. Set side to -1 for the courtyard.
  function front(x, y, side = 1) {
    const strip = (w, low, high, out, color, more) => box(x, y + side*(out-.25)/2, w, out+.25, low, high, color, more);
    function light(w, low, high, trim = silver) {
      strip(w+.27, low-.14, high+.14, .12, trim);
      strip(w, low, high, .19, pane, glass);
    }
    function arch(w, low, high, out, color) {
      const r = w/2, foot = high-r;
      strip(w, low, foot, out, color);
      for (let i=0; i<7; i++) strip(w*sqrt(1-((i+.5)/7)**2), foot+r*i/7, foot+r*(i+1)/7, out, color);
    }
    return { strip, light, arch };
  }
  function save(photos, notes, facts = {}) {
    const map = "https://www.openstreetmap.org/" + (id.startsWith("w") ? "way/" : "relation/") + id.slice(1);
    const shapeSources = [map, DHM.url, ...photos.map(p => "https://commons.wikimedia.org/wiki/File:" + p)];
    const file = { id, name, by: "martincollignon", facts, shapeSources, notes, sections };
    writeFileSync(place + "/buildings/" + id + ".json", JSON.stringify(file, null, 1)
      .replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, "[$1, $2]") + "\n");
    console.log(id, name, sections.length);
  }
  return { sections, box, drum, front, save };
}

{
  const { sections, box, drum, front, save } = building("w25992657", "Christiansborg Palace", 88.3, -308.6, .544, -.839);
  // Preserve the long OSM stable arcades curving around the riding ground.
  for (const p of JSON.parse(readFileSync(new URL("./copenhagen-stables.json", import.meta.url)))) {
    sections.push({ ...p, outline: p.outline.map(spot), windows: "separate" });
  }
  const sill = "#776c64", trim = "#b8a897";
  // A lower, steep pitch and a shallower upper pitch form the mansard.
  function roof(x, y, w, d) {
    const inset = 2.85, width = w - 2*inset, depth = d - 2*inset;
    box(x, y, width, depth, 25.8, 38.5, copper, { roof: "pointed", roofHeight: 6.5 });
    // The local axes point 147° and 57° clockwise from north.
    for (const s of [-1,1]) {
      box(x + s*(w-inset)/2, y, inset, d, 25.8, 32, copper,
        { roof: "slope", roofHeight: 6, slopeToward: s > 0 ? 147 : 327 });
      box(x, y + s*(d-inset)/2, w, inset, 25.8, 32, copper,
        { roof: "slope", roofHeight: 6, slopeToward: s > 0 ? 57 : 237 });
    }
  }
  for (const s of [-1,1]) {
    // Separate blocks leave an open way through the tower to the inner court.
    box(s*30.4, 11.6, 55.2, 27, 0, 26, granite);
    box(s*46, -48.9, 24, 94, 0, 26, granite, auto);
    box(s*27, -70.5, 15.4, 19, 0, 26, granite, auto);
    box(s*31, -88, 8, 15.8, 0, 26, granite);
    roof(s*46, -31, 24.3, 98);
    roof(s*42.5, -84, 31, 24);
    for (const h of [1,8.2,21,25.8]) {
      box(s*46, -48.8, 24.9, 95, h-.35, h+.25, sill);
      box(s*42.5, -88, 31.7, 16.8, h-.35, h+.25, sill);
    }
    for (let i=-2; i<=2; i++) {
      const x = s*42.5+i*5.45, f = front(x, -95.9, -1);
      f.arch(2.6, 2.2, 6.4, .18, pane);
      if (Math.abs(i)<2) {
        f.arch(2.7, 9.2, 16, .15, pane);
        f.strip(.14,9.2,16,.22,silver);
        f.strip(2.7,13.2,13.4,.22,silver);
        box(x, -94.8, 2.6, 3.2, 26, 30, copper, dome(1));
        front(x,-96.4,-1).arch(1.7,26.4,29.3,.1,pane);
      } else {
        f.light(2,9.2,13.3);
        f.light(1.8,15.2,16.4);
      }
      f.light(2,18.1,20.6);
      box(x-2.45,-96, .65,.65,8.6,25.8,trim);
    }
    for (let i=0;i<20;i++) {
      const y = -93+i*5.5;
      box(s*56.6,y,3.8,2.4,26,30,copper, gable(1,copper));
      box(s*58.55,y,.3,1.45,26.35,28.95,pane,glass);
      if (i%2===0) box(s*46,y+6,1.95,1.8,33,39.6,copper);
    }
  }
  box(0,11.6,5.65,27,7.3,26,granite);
  roof(0,11.6,116.3,27.3);
  for (const [y,side,n] of [[25.1,1,25],[-1.9,-1,15]]) {
    for (const h of [8.2,21,25.8]) front(0,y,side).strip(n*4.64,h-.35,h+.25,.38,sill);
    const half = n*2.32;
    for (const s of [-1,1]) front(s*(half+2.8)/2,y,side).strip(half-2.8,.65,1.25,.38,sill);
    for(let i=-(n-1)/2;i<=(n-1)/2;i++) {
      if (side<0 && Math.abs(i)<3) continue;
      const x = 4.62*i, f = front(x,y,side);
      if (i) f.light(1.8,2.6,5.5);
      f.light(1.85,9.4,13.4);
      f.light(1.6,15.1,16.4);
      f.light(1.8,17.9,20.4);
      f.strip(2.5,13.55,13.89,.32,trim);
      box(x,y-side*1.7,2.45,3.6,26,30,copper,gable(1,copper));
      box(x,y+side*.18,1.6,.24,26.5,28.8,pane,glass);
      if (side>0 && i%3===0) box(x,12,2,2,35,40,copper);
    }
  }
  // Granite shaft and the open, four-sided belvedere.
  for (const s of [-1,1]) {
    box(s*5.95,-5.5,6.3,7.2,0,9,granite);
    for(let i=0;i<7;i++) {
      const w=2.8*(1-sqrt(1-((i+.5)/7)**2));
      if(w>.02) box(s*(2.8-w/2),8,w,34,4.5+.4*i,4.9+.4*i,granite);
    }
    for (const dx of [3.1,7.0]) {
      box(s*dx,25.25,.78,.85,0,25.8,trim);
      box(s*dx,25.5,1.1,1,24.5,25.4,ledge);
    }
    for (const x of [5.5,7.9]) box(s*x,-9.3,1.1,.85,8.5,39.5,trim);
  }
  box(0,0,18.2,18.2,7.3,41,granite);
  for (const [h,w,color] of [[9,19,sill],[24,18.8,sill],[38.8,19.5,sill],[40,20,trim],[41.4,18.8,bronze],[42,18,copper]]) box(0,0,w,w,h-1,h+.2,color);
  for(const z of [11,19,28]) front(0,-9.1,-1).light(2.9,z,z+4);
  for(const x of [-4.6,4.6]) for (const y of [-4.6,4.6]) {
    box(x,y,6,6,42,55,copper);
    box(x*1.58,y*1.58,1.5,1.5,42,55,"#685356");
    drum(x*1.66,y*1.66,.92,42,43.8,copper,dome(1.3));
  }
  // The cutouts meet in a cross, leaving a clear line of sight on both axes.
  for(let i=1;i<=6;i++) {
    const w=1.6*(1-sqrt(1-((i+.5)/7)**2));
    for(const s of [-1,1]) {
      box(s*(1.6-w/2),0,w,15.2,52.7+i*.2,52.9+i*.2,copper);
      box(0,s*(1.6-w/2),15.2,w,52.7+i*.2,52.9+i*.2,copper);
    }
  }
  box(0,0,15.4,15.4,42,44,copper);
  box(0,0,15.5,15.5,54.1,56,copper);
  box(0,0,16.9,16.9,55.8,56.6,copper);
  // Copper roof, eight open bays, gilded spheres and three patinated crowns.
  for (const [h,t,r] of [[56.6,58,8.2],[58,60,7.4],[60,61,6.9],[61,64,7.45],[64,66,7.1],[66,67,6.6],[67,68,5.8],[68,70,5.1],[76,77,5.2],[77,78,5.4],[78,80,4.7],[80,82,4.35],[82,83,4.1],[83,86,3.35],[87.6,89,3.15],[89,90,2.65]]) drum(0,0,r,h,t,copper);
  for(let i=0;i<8;i++){
    const a=PI*(i+.5)/4, x=cos(a), y=sin(a);
    drum(x*4.4,y*4.4,.69,69.9,76.4,copper);
    drum(x*2.7,y*2.7,.77,85.8,87.8,gold,dome(1.2));
    drum(x*6.75,y*6.75,.65,62,64.4,recess,dome(.7));
  }
  drum(0,0,2.25,85,89,copper);
  drum(0,0,.25,89,106,bronze);
  for (const [base,r] of [[90,2.65],[94.8,1.65],[98.4,1.18]]) {
    drum(0,0,r*.85,base,base+.5,bronze);
    drum(0,0,r,base+.45,base+r,bronze,dome(r*.5));
    for(let i=0;i<6;i++) drum(.85*r*cos(i*PI/3),.85*r*sin(i*PI/3),.22*r,base+.5,base+1.15*r,bronze,dome(.45));
  }
  box(0,0,2.4,.16,104.7,104.95,bronze);
  box(1.52,0,3,.18,101.7,103,bronze);
  save([aerial,"Christiansborg_Slot_Copenhagen_2014_01.jpg","Christiansborg_Palace,_Copenhagen,_20220618_1355_7163.jpg"],
    "The stable wings and tower position follow OpenStreetMap. Main roof profiles use Denmark's DHM. The spire reaches 106 m including the finial, above the 100.6 m in the map. The stages, crowns, window spacing and colors are estimated from photos.",
    { height: { value: 106, source: "https://www.visitcopenhagen.dk/koebenhavn/planlaeg-din-tur/taarnet-christiansborg-slot-gdk917422", checked: "2026-12-26" } });
}

// The chapel's drum sits slightly off center. The portico faces the canal.
{
  const { box, drum, save } = building("w25521086", "Christiansborg Palace Chapel", 24.8, -213.7, .544, -.839);
  box(1.9,-3.7,28.2,62,0,21.5,limestone,auto);
  box(1.9,-3.7,29,62.7,20.8,24,limestone,{ roof:"pointed",roofHeight:2.5,roofColor:slate });
  for (const z of [1,16,20.6]) box(1.9,-3.7,28.8,62.5,z-.5,z,ledge);
  drum(0,0,11.3,21.3,26.8,limestone,{},32);
  drum(0,0,11.8,25.9,26.6,ledge,{},32);
  drum(0,0,11.25,26.55,32,slate,dome(5.4),32);
  drum(0,0,1.75,31.8,32.5,bronze,dome(.5),16);
  for(const x of [-4.6,-.4,3.8,8]) {
    drum(x,30.7,.78,0,12.2,limestone,{},12);
    box(x,30.7,1.95,1.95,11,12.1,ledge);
    box(x,30.7,2,2,0,1.1,ledge);
  }
  box(1.7,29.4,15.7,5.6,11.9,15.5,limestone,gable(2.6,slate,{ridge:"short"}));
  box(1.7,27.3,3.8,.4,0,8,recess);
  for(let i=0;i<5;i++) box(1.7,32+i*.42,16,.47,0,1.1-.2*i,ledge);
  save([aerial],"The walls, dome and portico follow OpenStreetMap. The cornices, column sizes, entrance and colors are estimated from the aerial photo.");
}

{
  const { box, drum, front, save } = building("w25466133", "Det Kongelige Teater", 444.5, 75, .951, .311);
  const sandstone = "#c8ac89", trim = "#e0c8a9", shadow = "#816d5b", metal = "#464845";
  // A low rear block, side galleries and the taller roof over the auditorium.
  box(-1.5,-40.5,43.8,67,0,19,sandstone,auto);
  box(.6,-82,39.7,17,0,19.5,sandstone,auto);
  box(-4,-114,55,49,0,20.2,"#bfa88f",auto);
  box(-25,-114,10,49,18.9,22.4,slate,gable(3.2,slate));
  box(7.5,-98,15,20,20,23,slate);
  box(-1.7,-41,28,47,18,34,shadow,gable(8.7,slate));
  box(-1.7,-41,2.1,46,33.2,34.2,metal);
  for(const s of [-1,1]) {
    box(-1.5+s*22,-40,3.6,18,0,21.9,sandstone,auto);
    box(-1.5+s*22,-40,4,18.4,21.6,22.1,trim);
  }
  for(const z of [1,7.3,17.3,18.8]) box(-1.5,-40.5,44.5,67.6,z-.4,z,trim);
  const cx = -.9;
  box(cx,-3.5,27.4,8.2,0,21.5,sandstone);
  for(const [z,w,h] of [[.9,28,.5],[7.3,28.4,.48],[8,27.9,.26],[17.9,27.9,.55],[19.1,29.5,.4],[21.5,27.9,.23]]) box(cx,-3.5,w,9.3,z-h,z,trim);
  // Triple arch at street level, and the recessed arcade above.
  for(const x of [cx-4.9,cx,cx+4.9]) {
    const f=front(x,.6);
    f.arch(3.6,.15,6.85,.23,trim);
    f.arch(2.9,.15,6.55,.29,recess);
    f.strip(2.5,.25,4.7,.33,pane,glass);
    f.strip(.16,.25,4.7,.39,metal);
    f.arch(4.85,8.1,17.4,.25,trim);
    f.arch(4.42,8.1,17.15,.35,recess);
    f.strip(2.1,8.4,11.8,.4,pane,glass);
    for(let i=-4;i<=4;i++) box(x+i*.46,1.26,.15,.25,7.85,8.95,trim);
    box(x,1.26,4.6,.38,8.94,9.1,trim);
  }
  for(const x of [-7.35,-2.45,2.45,7.35]) {
    for(const dx of [-.25,.25]) drum(cx+x+dx,1.15,.235,8,14.4,limestone);
    box(cx+x,1.15,1.05,1,13.8,14.4,trim);
  }
  for(const s of [-1,1]) {
    const x = cx+s*10.6;
    front(x,.6).light(2.1,8.6,13,trim);
    for(const u of [8.2,13.1]) {
      box(cx+s*u,.8,.86,.75,8,17.4,trim);
      for(let j=0;j<11;j++) box(cx+s*u,.82,1.3,1,.95+.55*j,1.4+.55*j,ledge);
      box(cx+s*u,.8,1.23,1.2,16.9,17.5,ledge);
      drum(cx+s*u,.8,.38,21.4,23.2,metal);
    }
    const p = front(cx+s*17.4, -7);
    p.arch(3.4,8,15.75,.4,trim);
    p.arch(3.05,8,15.4,.52,pane);
    p.strip(3.3,12.6,13,.64,trim);
    // Seated bronzes on high plinths flank the steps.
    box(x,4,2.3,2.45,0,2.45,ledge);
    box(x,4,2.6,2.75,2.25,2.5,trim);
    box(x,4,1.32,1.25,2.5,4.6,bronze);
    box(x,4.85,1.16,.85,2.5,3.53,bronze);
    drum(x,4,.42,4.5,5.23,bronze,dome(.45));
  }
  for(let i=0;i<5;i++) box(cx,1.45+i*.4,18,.44,0,.62-.12*i,ledge);
  for(let i=-2;i<=2;i++) drum(cx+i*1.04,-.25,.72,21.5,26.3-1.6*Math.abs(i),metal,dome(.9));
  drum(cx,-.5,.1,21.4,30,metal);
  save(["Royal_Danish_Theatre%2C_Copenhagen.jpg"],"OpenStreetMap plan with Denmark's DHM roof profile. The arches, columns, cornices, bronzes and colors are estimated from the front view. Rear wings simplified.");
}

{
  const { box, front, save } = building("r22836", "Charlottenborg Palace", 500,140,.425,.905);
  const brick = "#945f49";
  box(-.8,-9.9,32,12.4,0,19,brick,gable(5,slate));
  box(-4.3,-54,56.9,7.8,0,14.2,brick,gable(2.3,slate,auto));
  for (const s of [-1,1]) {
    const x = s*20.25-.8;
    box(x,-30.4,9.4,54.4,0,19.2,brick,gable(4.85,slate,auto));
    box(x,-1,9.5,4.5,0,15,brick);
    box(x,-1,9.9,5,14.3,15.2,limestone);
    for(const dx of [-1.86,1.86]) {
      const f=front(x+dx,1.25);
      f.light(1.37,2.4,4.9);
      f.light(1.4,6.8,9.8);
      f.light(1.37,11.8,13.42);
      f.strip(2.3,9.95,10.72,.34,ledge,gable(.7,ledge,{ridge:"short"}));
    }
    for(const y of [-12,-44]) box(x,y,1.1,1.4,18,21,brick);
  }
  box(-.8,-3.7,32.4,.8,13.5,14.35,limestone);
  box(-.8,-3.7,13.1,1.14,0,14,brick);
  for(let i=-4;i<=4;i++) {
    const f = front(-.8+i*3.2, Math.abs(i)<2 ? -3.13 : -3.7);
    if(i) f.light(1.35,2.4,4.75);
    f.light(i?1.35:2.2,6.6,9.65);
    f.light(1.35,11.3,12.85);
  }
  const entry = front(-.8,-3.13);
  entry.arch(3.7,0,5.35,.24,limestone);
  entry.arch(2.9,0,4.8,.35,recess);
  entry.strip(4.8,5.3,5.82,1.85,ledge);
  for(let i=-5;i<=5;i++) box(-.8+i*.41,-1.43,.15,.25,5.8,6.5,limestone);
  box(-.8,-1.43,4.5,.35,6.5,6.66,limestone);
  save(["Charlottenborg_K%C3%B8benhavn.jpg"],"The four wings enclose the OpenStreetMap courtyard. Roofs estimated from Denmark's DHM. Window sizes, balcony and brick colors estimated from the square.");
}

{
  const { box, drum, front, save } = building("w133045890", "Hotel d’Angleterre", 362,168,.32,-.947);
  const stucco = "#e5ded2", trim = "#faf2df", iron = "#41464a", tile = "#373338";
  box(-29.5,-47,11,81,0,25.8,stucco,gable(4,tile,auto));
  box(-22.8,-49,3.8,18,0,19,stucco,auto);
  box(-22.8,-70,3.8,8,0,19,stucco,auto);
  box(-10,-41.3,31.9,10.3,0,22.4,stucco,auto);
  box(-10,-23,30.5,26,0,13,stucco);
  box(.6,-24,9.2,28,0,17,stucco,auto);
  box(-7,-4.5,55,12.4,0,22.1,stucco);
  box(-7,-5.6,55.4,14.7,21.8,28.7,tile,gable(6.7,tile));
  box(-7,1.9,19,3,0,22.3,stucco);
  for(const z of [5.4,9.6,13.7,17.4,21.8]) {
    box(-7,1.72,55.4,.51,z,z+.26,trim);
    box(-7,3.4,19.5,.65,z,z+.4,trim);
  }
  for(const s of [-1,1]) {
    for(let i=0;i<3;i++) {
      const x=-7+s*(12.5+i*5.95);
      for(const dx of [-1.17,1.17]) {
        const f=front(x+dx,1.7);
        for(const z of [6.4,10.5,14.4,18.9]) f.light(1.38,z,z+(z<14?2.45:1.75),trim);
      }
      box(x,.8,1.87,3.6,22.6,25.2,stucco,dome(.65));
      front(x,2.6).light(1.39,22.9,24.45);
    }
    for (const q of [7,18]) box(-7+s*q,-5.6,1.74,1.6,27.7,30,stucco);
    box(-7+s*7,3.3,.24,.8,6,22,ledge);
  }
  for(const dx of [-7,-2.8,0,2.8,7]) {
    const f=front(-7+dx,3.4);
    for(const z of [6.4,10.5,14.4,18.9]) f.light(Math.abs(dx)>5?2.05:1.35,z,z+(z<14?2.45:1.75),trim);
  }
  for(let i=-4;i<=4;i++) {
    const x=-7+5.9*i;
    front(x, Math.abs(i)<2 ? 3.4 : 1.7).strip(4.5,.2,4.92,.1,pane,glass);
    if(i===4) continue;
    for(const dx of [-.38,.38]) drum(x+2.95+dx,5,.3,0,5.25,stucco);
  }
  box(-7,3.55,48,4.4,5.05,5.55,trim);
  box(-7,5.52,48,.25,6.31,6.48,trim);
  for(let i=-48;i<=48;i++) box(-7+i*.49,5.52,.14,.21,5.5,6.33,iron);
  box(-7,3.1,19.2,.7,22.2,23,trim);
  box(-7,3.25,9.2,.7,22.9,25,stucco);
  for(const dx of [-4,0,4]) drum(-7+dx,3.2,.098,22.8,dx?30:33,iron);
  save(["Hotel_D%27Angleterre_Copenhagen_3.jpg",kiosk],"Frontage and dormer positions estimated from photos. The roof and lower rear wings follow the national DHM and are simplified around the service courts.");
}
