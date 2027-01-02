// Hawthorne Bridge, Portland. Measurements in metres east, north and up (NAVD88).
// USGS OR_OLCMetro_2019 and OpenStreetMap contributors. See Portland's LESSONS.md.
import { groundOf } from "../../../packages/opencities/src/engine/hills.ts";
import assert from "node:assert/strict";

// The survey sees I-5 and its ramps through breaks in the other roads. Follow
// the lower bands either side of the shadows. Leave the motorway profiles alone.
export function fitRoads(scene) {
  function grade(index, start, end, levels) {
    const d = scene.decks[index];
    assert.deepEqual(d.slice(1, 3), start.map(v => 2*v));
    assert.deepEqual(d.slice(-3, -1), end.map(v => 2*v));
    assert.equal(d.length, 3 * levels.length + 1);
    for (let i = 0; i < levels.length; i++) {
      if (levels[i] == null) continue;
      const k = 3*i + 3;
      d[k] = 2 * levels[i];
      for (const post of scene.posts) {
        if (post[0] === d[k-2] && post[1] === d[k-1] && post[4] === d[0]) post[2] = d[k];
      }
    }
  }
  // Out from the truss toward SE Hawthorne.
  grade(860, [753,-835.5], [782,-843], [14.1,13.87,13.86]);
  grade(497, [770.5,-834.5], [782,-843], [13.8,13.81,13.86]);
  grade(266, [782,-843], [846,-857.5], [13.86,13.95,14.09,14.97,15.5]);
  // In from SE Madison.
  grade(299, [964.5,-784.5], [829,-831], [null,null,null,null,null,null,null,14.68,14.36,14.16]);
  grade(946, [829,-831], [783.5,-832], [14.16,13.86,13.78,13.65,13.64,13.65,13.66]);
  grade(676, [783.5,-832], [770.5,-834.5], [13.66,13.71,13.8]);
  grade(679, [783.5,-832], [757.5,-823.5], [13.66,13.67,13.7,14]);
  // Local turn to Water Avenue. Ease the eastern end down to the map's street.
  grade(677, [849.5,-842.5], [829,-831], [14.68,14.68,14.55,14.45,14.34,14.16]);
  grade(678, [770.5,-834.5], [849.5,-842.5], [13.8,13.77,13.76,13.83,13.99,14.27,14.55,14.59,14.67,14.68]);
  grade(172, [891,-845.5], [849.5,-842.5], [11,12.82,13.75,14.68]);

  // Four intermediate bents fall between the sampled deck vertices.
  // Keep the I-5 bent on its own tangent, 4.5 m south of the bike path.
  for (const [x, n, h] of [[787.5,-838,13.77], [815,-842.5,14.13], [765,-825.5,13.84], [806,-834,13.71]]) {
    const post = scene.posts.find(p => p[0] === 2*x && p[1] === 2*n);
    assert(post, "Check Hawthorne support locations after rebuilding Portland roads");
    post[2] = 2*h;
  }
  const bent = scene.posts.find(p => p[0] === 1580 && p[1] === -1706 && p[4] === 12);
  if (bent) bent.splice(0, 4, 1581.3, -1715, 50.7, -1.43);

  // Two samples on the westbound viaduct put pavement in the terrain.
  // Continue the street level measured on either side under the structure.
  const {half, across, steps} = scene.hills;
  assert.equal(half, 6300);
  assert.equal(across, 395);
  let ground = 0;
  for (let i = 0; i < steps.length; i++) {
    ground += steps[i];
    if (i !== 223*across + 222 && i !== 223*across + 223) continue;
    const diff = 106 - ground;
    steps[i] += diff;
    steps[i+1] -= diff;
    ground += diff;
  }
}

// Raised parts need their own floors so people can still pass underneath.
// A model path participates in walking and junctions, never motor traffic.
// Match both ends on reruns. Leave unrelated path indices undisturbed.
function floor(scene, line, width, kind = "model") {
  const paths = scene.deckPaths ??= {};
  const d = [width, ...line.flat().map(n => Math.round(n * 2000) / 1000)];
  const old = scene.decks.findIndex((v,i) => paths[i] === kind && v[1] === d[1] && v[2] === d[2] &&
    v.at(-3) === d.at(-3) && v.at(-2) === d.at(-2));
  if (old >= 0) scene.decks[old] = d;
  else {
    paths[scene.decks.length] = kind;
    scene.decks.push(d);
    scene.deckColors.push("");
  }
}

export function drawApproaches(scene, {g, L, profile, deck, metal}) {
  // Follow the 3.05 m cantilevers of drawLift through every pitch change.
  function span(v) {
    const line = profile.map(([station]) => {
      const u = Math.min(station,L);
      return [358 + (395*u + 147*v)/L, -682 + (395*v - 147*u)/L, deck(u) + 0.21];
    });
    floor(scene, line, 3.05);
    return [line[0],line.at(-1)];
  }
  const [nw,ne] = span(9.675), [sw,se] = span(-9.675);
  // Bearing shelves cover the skew seams at the four cantilever ends.
  for (const v of [-9.675,9.675]) for (const u of [0,L]) {
    const point = t => [(t-L/2)*395/L + v*147/L, deck(u)-17.5+0.08, (t-L/2)*147/L - v*395/L];
    g.bar("concrete #afa896",point(u-0.62),point(u+0.62),3.05,0.18);
  }
  const routes = [];
  function path(line, width, details = {}) {
    // Set the sloping part back from each turn. Otherwise the outside
    // edge of a tread can extend above the landing on the flight below.
    if (details.steps) {
      const run = [line[0]], steps = {};
      for (let i=1; i<line.length; i++) {
        const a = line[i-1], b = line[i], count = details.steps[i-1];
        if (count && (Object.keys(details.steps).length>1 || len(a,b)>12)) {
          const pad = 0.92/len(a,b);
          const top = mix(a,b,pad), bottom = mix(a,b,1-pad);
          top[2] = a[2];
          bottom[2] = b[2];
          run.push(top);
          steps[run.length-1] = count;
          run.push(bottom);
        } else if (count) steps[run.length-1] = count;
        run.push(b);
      }
      details.piers = details.piers?.map(i => run.indexOf(line[i]));
      line = run;
      details.steps = steps;
    }
    // Include the concrete base beyond the rail. On tight outside turns
    // the bike samples the tangent up to 0.92 m in front and behind.
    floor(scene, line, width + 2*(details.lip ?? 0), details.native);
    routes.push({line, width, ...details});
  }

  // Eastbank Esplanade. Each ramp is a separate way under the freeway.
  const madison = [810.37,-827.47,14], stub = [810.01,-792.55,11.64];
  const north = [942.61,-777.46,19.32];
  path([ne,[758.39,-820.53,14.22],[764.36,-822.73,14.07],[771.3,-824.94,13.96],
    [775.8,-826.02,13.93],[780.91,-826.85,13.89],[787.31,-827.66,13.84],[791.85,-828.03,13.84],
    [796.21,-828.28,13.85],[801.42,-828.15,13.87],[806.74,-827.82,13.93],madison,
    [816.82,-826.73,14.05],[821.73,-826.17,14.2],[829.06,-824.86,14.39],[835.7,-823.26,14.58],
    [840.1,-821.81,14.77],[845.1,-819.87,15.02],[855.05,-815.33,15.52],[861.91,-811.58,15.94],
    [872.02,-805.27,16.62],[877.42,-801.88,16.99],[885.69,-797.31,17.48],[900.57,-789.29,17.96],
    [915.58,-781.04,18.47],[919.82,-778.97,18.69],[923.23,-777.98,18.83],[926.8,-777.66,18.93],
    [931.51,-777.49,19.04],north],3.35,{bike:-1,outer:1,piers:[24,26,29],insideFrom:23});
  path([madison,[809.73,-822.83,13.93],[809.91,-819.97,13.8],[810.88,-816.29,13.5],
    [815.06,-808.76,12.94],[816.16,-806.22,12.74],[816.56,-804.51,12.62],[816.56,-802.18,12.52],
    [816.11,-800.02,12.32],[815.35,-797.81,12.14],[813.61,-795.1,11.99],[812.05,-793.74,11.84],
    stub,[807.9,-792.43,11.49],[805.56,-792.46,11.37],[802.24,-793.17,11.18],[798.66,-794.32,10.99],
    [795.93,-795.67,10.86],[792.28,-797.74,10.82],[789.42,-799.3,10.79],[772.75,-802.27,10.24]],
    2.84,{piers:[2,5,10],openEnd:26,madison:true});
  path([stub,[811.71,-790.53,11.66],[815.92,-789.56,10.78],[815.82,-780.29,10.69]],2.1,{steps:{1:5},openEnd:9});
  path([[964.65,-784.29,19.34],[959.73,-782.39,19.42],[953.35,-779.93,19.45],
    [949.63,-779.36,19.44],[947.5,-778.95,19.41],north],2.15,{cycle:true});

  const hawthorne = [810.33,-856.91,14.68], south = [880.43,-867.93,17.53];
  path([se,[751.9,-838.5,14.28],[771.14,-845.19,14.19],[779.77,-848.26,14.23],hawthorne,
    [820.65,-859.69,14.99],[831.38,-862.2,15.43],[841.72,-864.12,15.82],[860.99,-866.87,16.7],
    [870.71,-867.73,17.19],south],3.35,{bike:1,outer:-1});
  path([hawthorne,[809.21,-867.02,14.18],[810.14,-872.15,13.93],[812.75,-877.25,13.65],
    [817.72,-883.07,13.27],[821.95,-888.68,12.93],[823.98,-893.63,12.67],[825.51,-898.34,12.43],
    [825.71,-900.88,12.3],[825.51,-903.07,12.19],[823.9,-906.68,11.98],[821.27,-910.1,11.77],
    [817.79,-913.12,11.59],[815.6,-914.22,11.45],[813.08,-914.99,11.28],[809.25,-915.92,11.04],
    [802.2,-916.71,10.68],[799.44,-917.02,10.49],[796.76,-917.32,10.31]],3,{piers:[1,3,5,8,11],openEnd:8});

  // Downtown. Bikes leave the north side towards Main and enter the south
  // side from both Madison and Clay. The park stairs do not carry bikes.
  const main = [294.95,-645.18,17.41], park = [339.03,-663.12,16.59];
  const stepsN = [359.33,-672.5,16.52], naitoN = [277.69,-624.46,16.82];
  path([nw,stepsN,park,[332.71,-662.37,16.65],[329.02,-661.12,16.74],[310.28,-654.06,17.28],
    [306.37,-652.25,17.35],[303.07,-650.58,17.38],[299.99,-648.64,17.4],main],3.35,{bike:1,outer:-1});
  path([park,[334.71,-658.87,16.65],[332.36,-656.34,16.61],[329.5,-652.87,16.46],[327.53,-650.05,16.43],
    [325.63,-646.75,16.36],[323.46,-642.27,16.2],[321.95,-638.56,16.1],[320.2,-633.83,15.91],
    [319.39,-629.75,15.7],[319.05,-625.74,15.43],[318.89,-621.83,15.2],[318.3,-615.05,14.7],
    [318.22,-610.82,14.37],[318.24,-606.71,14.07],[318.54,-603.06,13.66],[319.55,-600.54,13.4],
    [321.37,-597.45,13.11],[324.34,-594.97,12.76],[326.84,-594.04,12.52],[331.8,-592.79,12.06]],
    2.5,{piers:[3,6,9,12,15],openEnd:4,park:true,lip:.15});
  path([main,[292.15,-643.73,17.35],[285.56,-637.38,17.24],[283.46,-636.15,17.18],[275.71,-633.7,17.04]],
    2.1,{cycle:true});
  path([main,[290.53,-640.11,17.33],[285.42,-634.88,17.19],[282.12,-630.66,17.05],naitoN,
    [276.15,-621.94,16.68],[275.24,-620.04,16.57],[270.26,-607.35,15.97],[267.57,-600.29,15.59],
    [263.26,-589.34,15.02],[258.78,-578.4,14.46],[255.71,-572.81,14.29],[252.28,-567.62,14.08],
    [248.95,-563.2,13.94],[243.94,-558.11,13.71],[237.29,-551.81,13.59]],2.3,{outer:-1,piers:[2,7,8],insideFrom:0,openEnd:33});
  path([naitoN,[278.45,-622.49,16.82],[284.36,-607.13,12.62]],2.1,{steps:{1:25},piers:[1]});

  const stepsS = [352.92,-690.97,16.46], entry = [327.93,-684.61,16.35], fork = [316.72,-686.13,16.15];
  const clay = [287.86,-702.34,14.57], naitoS = [267.65,-656.62,17.33];
  path([entry,[333.38,-685.17,16.34],[337.12,-686.23,16.4],stepsS,sw],3.6,{bike:1,outer:-1});
  path([[324.88,-675.65,16.36],[327.11,-679.43,16.37],[327.68,-682.17,16.36],entry],2.15,{cycle:true});
  path([clay,[290.81,-698.87,14.94],[292.93,-696.89,15.12],[295.43,-694.9,15.32],[298.38,-692.92,15.54],
    [301.23,-691.17,15.7],[305.05,-689.33,15.9],[308,-688.14,16.01],[311.08,-687.26,16.1],fork,
    [322.14,-685.25,16.29],entry],2.5,{outer:-1,piers:[3,7,10]});
  path([[277.59,-711.15,13.9],clay],2.1,{cycle:true});
  path([clay,[284.01,-707.97,14.24],[281.95,-712.04,13.96],[280.56,-716.05,13.74],[279.92,-723.82,13.25],
    [280.95,-727.74,13.14],[282.9,-732.1,13],[287.2,-738.8,12.94],[291.42,-745.31,13.02]],2.4,{openEnd:28,lip:.115});
  path([fork,[316.03,-682.11,16.27],[315.35,-678.82,16.43],[314.65,-677.08,16.59],[313.46,-676.17,16.74],
    [310.87,-674.74,16.91],[294.53,-668.19,17.55],[276.66,-660.81,17.51],naitoS,[265.5,-655.31,17.28],
    [257.76,-651.88,16.97],[247.38,-648.34,16.54],[236.89,-644.09,15.72],[227.78,-640.54,15.26],
    [216.65,-636.37,15.01],[208.32,-632.88,14.92],[205.65,-632.93,14.88]],2.3,{outer:1,piers:[5,6,7,9,10],insideFrom:4,openEnd:40});
  path([naitoS,[267.42,-657.98,17.32],[265.6,-665.65,12.49]],2,{steps:{1:27}});
  path([stepsN,[360.93,-670.86,16.52],[363.29,-664.56,13.34],[365.44,-665.36,13.34],
    [363.3,-671.12,10.27],[369.35,-672.51,10.24]],2.1,{steps:{1:19,3:18},piers:[2],openEnd:6,cheeks:true});
  path([stepsS,[353.29,-692.79,16.46],[350.99,-699.51,13.34],[353.16,-700.25,13.34],
    [355.6,-693.12,10.34],[366.44,-697.17,10.32]],2.1,{steps:{1:19,3:18},piers:[2],openEnd:11,cheeks:true});

  // Retain the mapped lower routes between the feet of the ramps. These
  // short links use the existing ground for walking, even under a deck.
  const ground = groundOf(scene.hills);
  function trail(nodes,width) {
    const line = [];
    for (let i=1; i<nodes.length; i++) {
      const a = nodes[i-1], b = nodes[i], n = Math.ceil(len(a,b)/2);
      for (let k=i>1 ? 1 : 0; k<=n; k++) {
        const [x,y] = mix(a,b,k/n);
        line.push([x,y,ground(x,-y)+0.065]);
      }
    }
    routes.push({line,width,ground});
  }
  trail([[772.75,-802.27],[775.08,-825.28],[778.61,-844.31],[783.3,-866.15],
    [784.43,-876.19],[792.7,-894.97],[796.76,-917.32]],3);
  // The west park path is at grade and already belongs to Waterfront Park.
  // Ease the Esplanade across the coarse low sample at the south fork.
  // Start the rounded end inside the sloping trail. Its downhill edge
  // otherwise lifts a walker by 35 cm before the ramp has begun.
  path([[795.42,-909.95,ground(795.42,909.95)-0.12],[796.76,-917.32,10.31],[797.35,-924.4,10.14]],3,{plain:true});
  viaducts(path,north,south);
  for (const route of routes) if (!route.native) drawPath(g,metal,route,routes);
}

// The long east viaducts use the road renderer. Keep the walks against the
// narrower map decks, easing from the mapped path positions to street grade.
function viaducts(path,north,south) {
  const walk = {native:"walk"}, cycle = {native:"cycle"};
  path([north,[955,-777.8,19.5],[964.5,-778.9,19.54],[976.5,-778.9,19.95],[1150.5,-779.4,23.5],
    [1213,-779.4,24.45],[1222.5,-778,24.45],[1251.5,-778.3,24.1],[1289.5,-779.3,22.5],
    [1299.5,-780.9,22.75],[1323,-780.9,21.28],[1330,-780.9,20.58],[1333.27,-779.08,20.15],[1334.55,-774.61,19.81]],2.35,walk);
  path([south,[885.54,-867.47,17.74],[897.5,-867.5,18.09],[908.5,-867.58,18.1],[919,-867.58,18.98],
    [947.5,-867.6,19.78],[980.78,-867.66,20.48],[991.15,-868.2,20.69],[1015.73,-868.25,21.18],
    [1035.5,-867.7,21.59],[1073.5,-865.99,22.39],[1141.36,-866.52,23.87],[1151.87,-866.82,24.07],
    [1163.54,-867.35,24.21],[1174,-868.41,24.4],[1185.66,-870.78,24.66],[1189.71,-871.21,24.68],
    [1195.33,-870.9,24.7],[1198.67,-869.78,24.7],[1203.77,-867.52,24.56],[1209.2,-866.74,24.49],
    [1216.5,-866.86,24.49],[1261,-866.9,24.29],[1279,-866.94,23.59],[1296.73,-867.12,22.59],
    [1307.5,-867.3,22.94],[1331.97,-867.67,20.66]],2.2,cycle);
  const stair = [997.88,-870.36,20.94], cross = [1194.61,-876.28,24.78], turn = [1209.52,-882.39,24.74];
  path([south,[885.5,-869.55,17.92],[897.5,-869.55,18.23],[908.5,-869.65,18.25],[919,-869.65,19.12],
    [947.5,-869.65,19.92],[980.78,-869.73,20.6],[991.15,-870.26,20.82],stair,[1013.58,-870.32,21.27],
    [1035.5,-869.8,21.73],[1073.5,-868.1,22.53],[1141.36,-868.66,24.01],[1151.87,-869,24.19],
    [1163.54,-869.47,24.34],[1174,-870.64,24.55],[1179.78,-872.15,24.72],cross,turn,
    [1216.61,-886.53,24.42],[1224.71,-892.23,23.93],[1230.28,-897.11,23.45],[1235.07,-901.88,22.92],
    [1238.63,-905.97,22.47],[1242.21,-911.47,22.02],[1245.22,-918.09,21.55],[1246.78,-924.8,21.18],
    [1246.57,-935.46,20.47]],2.3,walk);
  path([cross,[1202.63,-877.37,24.76],[1206.44,-870.42,24.62],[1216.5,-869.03,24.62],
    [1261,-869.04,24.42],[1279,-869.1,23.72],[1296.72,-869.32,22.72],[1307.5,-869.48,23.07],
    [1332,-869.89,20.59]],2.3,walk);
  path([stair,[998.73,-874.85,20.94],[1016.3,-874.95,11.16],[1016.32,-872.37,11.14]],2.1,
    {steps:{1:50},piers:[1],openEnd:2.6});
  // The last descent lies outside the landmark radius. Express its 45
  // treads with the native deck, leaving a short run for each riser.
  const top = [1206.5,-885.15,24.74], bottom = [1189.19,-874.2,16.14];
  const flight = [turn,[1207.78,-885.85,24.74],top];
  for (let i=0;i<45;i++) {
    const nose = mix(top,bottom,(i+0.78)/45);
    nose[2] = flight.at(-1)[2];
    flight.push(nose,mix(top,bottom,(i+1)/45));
  }
  path([...flight,[1184.36,-874.06,16]],2.1,walk);
}

const mix = (a,b,t) => a.map((v,i) => v + t*(b[i]-v));
const len = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
// Cut the fence at junctions, including the small landings for the steps.
function opening(route,routes,p) {
  for (const other of routes) {
    if (other === route) continue;
    for (let i=1; i<other.line.length; i++) {
      const a = other.line[i-1], b = other.line[i];
      const t = ((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1])) / len(a,b)**2;
      const q = mix(a,b,Math.min(1,Math.max(0,t)));
      if (len(p,q) < other.width/2 + 0.38 && Math.abs(p[2]-q[2]) < 0.8) return true;
    }
  }
  return false;
}

function drawPath(g,metal,r,routes) {
  const {line, width, cycle, bike, steps = {}, piers = []} = r, w = width/2;
  const concrete = "concrete #c1baaa", edge = "concrete #aaa492", green = "paint " + metal,
    rail = "paint #a34e38", stripe = "paint #f6eacd", paving = "concrete #739085";
  const point = ([x,n,h]) => [x-555.5,h-17.5,-n-755.5];
  const quad = (c,...p) => g.quad(c,...p.map(point));
  const bar = (c,a,b,d,h=d) => g.bar(c,point(a),point(b),d,h);
  const side = (a,b) => [(a[1]-b[1])/len(a,b),(b[0]-a[0])/len(a,b)];
  // Intersection of parallel offsets. Keep adjacent cross sections shared
  // around the turns so the slab, its underside and the rail all meet.
  const normals = line.map((p,i) => {
    const u = i ? side(line[i-1],p) : side(p,line[1]);
    const v = i+1<line.length ? side(p,line[i+1]) : u;
    return u.map((x,k) => (x+v[k]) / (1+u[0]*v[0]+u[1]*v[1]));
  });
  const at = (i,v,h=0) => [line[i][0]+v*normals[i][0],line[i][1]+v*normals[i][1],line[i][2]+h];
  let remaining = line.slice(1).reduce((sum,p,i) => sum+len(line[i],p),0);
  for (const i of piers) {
    const [x,y,z] = point(at(i,0));
    g.box(edge,x,z,0.61,0.61,-14,y-0.45);
    bar(edge,at(i,-w*0.8,-0.5),at(i,w*0.8,-0.5),0.66,0.33);
  }
  for (let i=0; i+1<line.length; i++) {
    const length = len(line[i],line[i+1]);
    const p = (t,v,h=0) => mix(at(i,v,h),at(i+1,v,h),t);
    const band = (c,a,b,h=0,t=0,u=1) => quad(c,p(t,a,h),p(u,a,h),p(u,b,h),p(t,b,h));
    if (r.ground) {
      const on = ([x,y]) => [x,y,r.ground(x,-y)+0.065];
      quad("concrete #aea89b", ...[p(0,-w),p(1,-w),p(1,w),p(0,w)].map(on));
      continue;
    }
    const base = w + (r.lip ?? 0);
    band(edge,base,-base,-0.39);
    if (r.lip) {
      band(edge,-base,-w);
      band(edge,w,base);
    }
    for (const d of [-base,base]) {
      const a = d<0 ? 0 : 1;
      quad(edge,p(a,d),p(a,d,-0.39),p(1-a,d,-0.39),p(1-a,d));
    }
    if (steps[i]) {
      // Flat nosings over the continuous sloping walking surface.
      const count = steps[i], rise = (line[i][2]-line[i+1][2])/count;
      for (let k=0;k<count;k++) {
        const a=k/count, b=(k+1)/count;
        quad(concrete,p(a,-w),p(b,-w,rise),p(b,w,rise),p(a,w));
        quad(edge,p(b,-w,rise),p(b,-w),p(b,w),p(b,w,rise));
      }
    } else if (bike) {
      const v = -r.outer*0.1;
      // Keep the slab continuous through phone mesh simplification.
      band(concrete,-w,w);
      band(stripe,v-0.063,v+0.063,0.025);
    } else band(cycle ? paving : concrete,-w,w);
    if ((bike || cycle) && length > 5) {
      const d = bike || 1, v = cycle ? 0 : -r.outer*0.7;
      for (const s of [-1,1]) bar(cycle ? stripe : paving,p(0.5-d*0.38/length,v+s*0.35,0.025),p(0.5+d*0.38/length,v,0.025),0.105,0.023);
    }
    // Madison ramp. Yield teeth at the join, stop line above the bend.
    if (r.madison && i === line.length-2) {
      for (let j=-2;j<=2;j++) {
        const v=j*.46;
        g.tri(stripe,...[p(.86,v-.185,.024),p(.86,v+.185,.024),p(.89,v,.024)].map(point));
      }
    }
    if (r.madison && i===0) band(stripe,-w+.12,w-.12,.03,.43,.5);
    // Cantilever the adjoining strips off the approach beams.
    if (r.outer && i < (r.insideFrom ?? Infinity)) {
      const arms = Math.ceil(length/9);
      for (let j=0; j<arms; j++) {
        const t = (j+0.5)/arms;
        bar(green,p(t,r.outer*(w-0.2),-0.41),p(t,-r.outer*(w+1.7),-0.82),0.24,0.32);
      }
    }
    if (!cycle && !r.plain) for (const d of r.outer && i < (r.insideFrom ?? Infinity) ? [r.outer] : [-1,1]) {
      const v = d*(w-0.08), n = Math.ceil(length/2.6);
      bar(green,p(0,v,-0.4),p(1,v,-0.4),0.18,0.26);
      const clear = j => j>=n || remaining-length*(j+0.5)/n < (r.openEnd || 0) ||
        opening(r,routes,p((j+0.5)/n,v));
      for (let j=0;j<n;j++) {
        if (clear(j)) continue;
        const a=j/n,b=(j+1)/n;
        if(r.park || r.cheeks){
          const tall=r.park?.81:.61;
          bar(edge,p(a,v,tall*.5),p(b,v,tall*.5),.18,tall);
          bar(concrete,p(a,v,tall),p(b,v,tall),.215,.06);
          bar("metal #bfc7c4",p(a,v,1.1),p(b,v,1.1),.066);
          for(const t of [a,b])bar("metal #9da8a7",p(t,v,tall),p(t,v,1.08),.062);
          continue;
        }
        if(r.madison)for(const h of [.34,1.09])
          bar(rail,p(a,v,h),p(b,v,1.43-h),.05,.055);
        for (const h of [0.39,1.14]) bar(rail,p(a,v,h),p(b,v,h),0.09,0.095);
        bar(rail,p(a,v,-0.04),p(a,v,1.16),0.1);
        if (clear(j+1)) bar(rail,p(b,v,-0.04),p(b,v,1.16),0.1);
      }
    }
    remaining -= length;
  }
}
