import { unpack } from "../engine/garden-kinds.mjs";

// The same units as the viewer (metres east and north). Only the map packer
// does the search. A visitor on foot needs at most four nearby tiles.
const cell = x => Math.floor(x / 32);
function index() {
  const cells = new Map();
  function visit(x, y, w, h, fn) {
    for (let i = cell(x - w); i <= cell(x + w); i++)
      for (let j = cell(y - h); j <= cell(y + h); j++) fn(i * 65536 + j);
  }
  return {
    add(points, margin = 0, road = false) {
      const xs = points.filter((_, i) => !(i % 2)), ys = points.filter((_, i) => i % 2);
      const x = Math.min(...xs), y = Math.min(...ys), w = (Math.max(...xs) - x) / 2, h = (Math.max(...ys) - y) / 2;
      const item = { points, margin, road, x: x - margin, y: y - margin, endX: x + 2*w + margin, endY: y + 2*h + margin };
      visit(x+w, y+h, w+margin, h+margin, key => {
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(item);
      });
    },
    near(x, y, r) {
      const result = new Set();
      visit(x, y, r, r, key => {
        for (const b of cells.get(key) ?? [])
          if (b.x <= x+r && b.y <= y+r && b.endX >= x-r && b.endY >= y-r) result.add(b);
      });
      return result;
    }
  };
}

// Test every edge in the local frame of a proposed forecourt. A polygon
// enclosing the entire court has no edge inside it, hence the crossing count.
export function touches(points, x, y, nx, ny, half, depth) {
  let inside = false;
  for (let i = 0, j = points.length-2; i < points.length; j = i, i += 2) {
    const ax = points[j]-x, ay = points[j+1]-y, bx = points[i]-x, by = points[i+1]-y;
    const u = ax*ny-ay*nx, v = ax*nx+ay*ny, s = bx*ny-by*nx, t = bx*nx+by*ny;
    if ((v > 0) !== (t > 0) && u + (s-u)*v/(v-t) > 0) inside = !inside;
    if (Math.min(u,s)>half || Math.max(u,s)<-half || Math.min(v,t)>depth || Math.max(v,t)<-depth) continue;
    // The two box axes above and the edge normal separate a segment from a rectangle.
    if (Math.abs(u*t-v*s) <= half*Math.abs(t-v) + depth*Math.abs(s-u)) return true;
  }
  return inside;
}

const metres = n => n / 2;
const rounded = n => Math.round(n * 10000) / 10000;
const rectangle = (x, y, nx, ny, w, d) => [-1, 1].flatMap(k => [k, -k].flatMap(j =>
  [x + k*nx*d + j*ny*w, y + k*ny*d - j*nx*w]));

export function porchTiles({ buildings, parts = [], water = [], roads, decks = [] }, ground,
  { paths, trees, fences, furniture, shops, project } = {}) {
  const obstacles = index(), access = index(), lanes = [], tiles = new Map();
  function add(x, y, kind, row) {
    const key = Math.floor(x/1024) + "_" + Math.floor(y/1024);
    if (!tiles.has(key)) tiles.set(key, { fronts: [], verge: [] });
    tiles.get(key)[kind].push(row);
  }
  const rings = buildings.map(row => row.slice(2).map(metres));
  for (const ring of rings) obstacles.add(ring);
  for (const row of parts) obstacles.add(row.slice(10).map(metres));
  for (const ring of [...water, ...(paths?.plazas ?? [])]) obstacles.add(ring.map(metres), .35);
  function line(points, margin, road = false) {
    for (let i=2; i<points.length; i+=2) {
      const edge = points.slice(i-2,i+2);
      if (edge[0] === edge[2] && edge[1] === edge[3]) continue;
      obstacles.add(edge, margin, road);
      if (road) lanes.push([edge, margin]);
    }
  }
  for (const [width,...points] of roads) line(points.map(metres), width/2, true);
  for (const [width,...points] of decks) line(points.filter((_,i) => i%3 !== 2).map(metres), width/2 + 1);
  for (const [, ...points] of paths?.walk ?? []) line(points.map(metres), 1.2);
  for (const fence of fences?.fences ?? []) for (const steps of fence.slice(5)) line(unpack(steps).flatMap(project), .35);
  for (const spots of Object.values(furniture?.spots ?? {}))
    for (const [,lat,lon] of spots) obstacles.add(project([lat,lon]), .6);
  for (const shop of shops ?? []) if (shop.at) obstacles.add(project(shop.at), 3);
  if (trees) for (let i=0; i<trees.length; i+=3) obstacles.add([trees[i]/2, trees[i+1]/2], .5);

  for (const [i, ring] of rings.entries()) {
    const [id, height] = buildings[i];
    // Only anonymous, house-sized low buildings. Leave named, surveyed and
    // contributed landmarks, tiny sheds and long joined blocks untouched.
    if (id !== 0 || height < 11 || height > 19 || ring.length < 8 || ring.length > 28) continue;
    let area = 0;
    const faces = [];
    for (let j=0; j<ring.length; j+=2) {
      const k=(j+2)%ring.length, a=ring[j], b=ring[j+1], u=ring[k], v=ring[k+1];
      area += (a*v-b*u)/2;
      const width=Math.hypot(u-a,v-b);
      if (width>=5.6 && width<=23) faces.push([(a+u)/2,(b+v)/2,(v-b)/width,(a-u)/width,width]);
    }
    if (!faces.length || Math.abs(area)<42 || Math.abs(area)>370) continue;
    const nearby = obstacles.near(ring[0],ring[1],60);
    let best;
    for (const [x,y,s,t,width] of faces) {
      const nx=s*Math.sign(area), ny=t*Math.sign(area);
      for (const {points, road} of nearby) {
        if (!road) continue;
        const [a,b,u,v]=points, dx=u-a, dy=v-b;
        const k=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
        const east=a+k*dx-x, north=b+k*dy-y, distance=Math.hypot(east,north);
        const out=east*nx+north*ny, score=distance+Math.abs(east*ny-north*nx);
        if (distance<3.5 || distance>32 || out<.72*distance || (best && score>=best.score)) continue;
        best={x,y,nx,ny,width,score,out};
      }
    }
    if (!best) continue;
    const {x,y,nx,ny,width,out}=best;
    const close = obstacles.near(x,y,16);
    const base=ground(x,-y);
    // The tank needs a clear patch of roof behind a straight wall.
    const full=ring.length===8 && width>=8.6 && Math.abs(area)/width>=4 &&
      !ring.some((a,j) => !(j%2) && (a-x)*nx+(ring[j+1]-y)*ny>.01);
    for (const d of full ? [5.9,4.4,2.55,1.25,.66] : [2.55,1.25,.66]) {
      const h=Math.min(width*.465, d>=4?6.6:10.5), cx=x+nx*d/2, cy=y+ny*d/2;
      if ([-h,0,h].some(u=>Math.abs(ground(x+nx*d+ny*u,-y-ny*d+nx*u)-base)>.65)) continue;
      let blocked=false;
      for (const {points,margin,road} of close) {
        // Keep a clear landing beyond the gate as well as the court itself.
        const extra = road ? 0 : .8;
        const pad = margin + (road ? 1.1 : .18);
        if (points===ring ? touches(points,cx+nx*.02,cy+ny*.02,nx,ny,h,d/2-.01) :
          touches(points,cx+nx*extra,cy+ny*extra,nx,ny,h+pad,d/2+pad+extra)) { blocked=true; break; }
      }
      if (blocked) continue;
      // Later courts must also respect this one's landing.
      obstacles.add(rectangle(cx+nx*.8,cy+ny*.8,nx,ny,h,d/2+.8),.2);
      access.add(rectangle(x+nx*out/2,y+ny*out/2,nx,ny,h,out/2));
      add(x,y,"fronts",[x,y,rounded(nx),rounded(ny),rounded(h),height/2,d,...ring]);
      break;
    }
  }

  // Keep poles and planting out of approaches and intersections. These are
  // illustrative fittings only, neither an inventory nor routing data.
  const placed = index();
  for (const [[x,y,u,v],half] of lanes) {
    const length=Math.hypot(u-x,v-y);
    if (half<2 || half>8 || length<14) continue;
    const nx=(y-v)/length, ny=(u-x)/length;
    for (let along=7; along<=length-7; along+=12) for (const sign of [-1,1]) {
      const a=x+ny*along+nx*sign*(half+1.9), b=y-nx*along+ny*sign*(half+1.9);
      const nearby=access.near(a,b,32);
      if (!nearby.size || [...nearby].some(o=>touches(o.points,a,b,1,0,.85,.85))) continue;
      if ([...obstacles.near(a,b,2.5)].some(o=>touches(o.points,a,b,nx,ny,o.margin+.65,o.margin+.65))) continue;
      const neighbors=[...placed.near(a,b,24)];
      if (neighbors.some(o=>Math.hypot(a-o.points[0],b-o.points[1])<7)) continue;
      const lamp=!neighbors.some(o=>o.margin===1);
      placed.add([a,b],Number(lamp));
      add(a,b,"verge",[rounded(a),rounded(b),rounded(nx*sign),rounded(ny*sign),Number(lamp)]);
    }
  }
  return tiles;
}
