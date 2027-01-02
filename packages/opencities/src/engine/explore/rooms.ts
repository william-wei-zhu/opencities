/**
 * The rooms that a trade is known by: a convenience store's fridges, a baker's loaves, a row of washing machines. `fronts.ts` draws them behind the glass, with its own helpers.
 * They are typical, never a record of one shop. No people, brands or chain colors: only a shop's own name on its sign says whose it is.
 *
 * Each trade is a shader of its own, with `KIND` for its number in `WARES`, and is only prepared once such a shop is near. All in one took the graphics chip so long that the page froze as someone started to walk.
 * So keep what belongs to one trade between `#if KIND == ` and `#endif`. A pharmacy and a drugstore share one, 17.
 *
 * Each trade has up to three parts: what stands behind the window (`trade_`, front), what stands further in (`trade_`, rear), and what covers the walls (`backs_`).
 */
export const ROOMS = /* glsl */ `
  #define PUT(colour, much) o = mix(o, vec4(colour, 1.), much)
  const vec3 STEEL = vec3(.36,.37,.38), WHITE = vec3(1.05,1.03,.98), INK = vec3(.03);

  // Rooms under white tubes. The rest have warm lamps.
  bool cool_(float kind) { return kind == 12. || kind == 17. || kind == 19. || kind == 20. || kind == 21. || kind == 24.; }
  float far_(float s) { return max(smoothstep(.014,.066,s), smoothstep(17.,27.,vAway)); }
  vec3 pack_(float k) {
    return k < .16 ? vec3(.62,.07,.045) : k < .3 ? vec3(.86,.52,.07) : k < .44 ? vec3(.05,.17,.5) : k < .58 ? vec3(.08,.34,.12)
      : k < .76 ? vec3(.88,.85,.78) : k < .88 ? vec3(.8,.29,.05) : vec3(.12,.075,.065);
  }
  vec3 petal_(float k) {
    return k < .2 ? vec3(.8,.045,.06) : k < .4 ? vec3(.95,.34,.45) : k < .58 ? vec3(1.1,1.02,.92) : k < .76 ? vec3(1.05,.66,.06) : k < .88 ? vec3(.36,.13,.6) : vec3(1.,.36,.1);
  }
  // Packets on shelves, a few of each side by side.
  vec3 packs_(vec2 p, float pitch, float wide, float k, float s, vec3 back) {
    vec3 average = mix(back * .6, vec3(.44,.31,.22), .62);
    float fade = far_(s);
    if (fade >= 1.) return average;
    float row = floor(p.y / pitch), y = fract(p.y / pitch), u = p.x / wide + row * .37;
    float one = h21(vec2(floor(u),row + k * 17.)), batch = h21(vec2(floor(u / 4.),row + k * 41.)), h = .58 + .3 * batch;
    float on = step(abs(fract(u) - .5),.45) * step(y,h) * step(.05,one);
    vec3 stock = mix(pack_(batch), pack_(fract(batch * 7.)), step(abs(y - h * .56),.11)) * (.8 + .3 * one);
    vec3 c = mix(back * (.45 + .3 * y), stock, on);
    return mix(y < .08 ? vec3(.8,.78,.72) : c, average, fade);
  }
  // A wall of drinks behind lit glass doors.
  vec3 fridge_(vec2 p, float r, float s) {
    float u = p.x / .78, x = (fract(u) - .5) * .78, y = p.y, door = floor(u);
    if (y > 2.12) return y < 2.42 ? vec3(1.9,2.,2.05) : vec3(.8,.82,.82);
    if (y < .15) return vec3(.09);
    if (abs(x) > .355 || y > 2.06) return vec3(.27,.28,.29);
    if (abs(x - .315) < .014 && abs(y - 1.15) < .24) return vec3(.95);
    vec3 glow = vec3(1.35,1.5,1.6);
    float row = floor((y - .15) / .38), v = fract((y - .15) / .38), n = x / .088, one = h21(vec2(floor(n) + door * 9.,row + r * 31.));
    float batch = h21(vec2(floor(n / 2.) + door * 9.,row + r * 53.)), body = mix(.43,.17,smoothstep(.5,.64,v));
    vec3 drink = mix(pack_(fract(batch * 5.)), vec3(.72,.86,.9), step(.72,batch)) * 1.25;
    drink = mix(drink, vec3(1.2), step(abs(v - .33),.09) * step(.35,batch));
    float on = step(abs(fract(n) - .5),body) * step(v,.78) * step(.07,v) * step(.04,one);
    vec3 c = v < .07 ? vec3(.7) : mix(glow * (.45 + .3 * v), drink, on);
    return mix(c, vec3(.74,.7,.66), far_(s));
  }
  // A loaf or a roll, lying on something at y = 0.
  vec4 loaf_(vec2 q, vec2 size, float k, float s) {
    vec4 o = vec4(0.);
    if (q.y < 0.) return o;
    vec3 crust = mix(vec3(.62,.3,.085),vec3(.36,.14,.035),k);
    float cut = smoothstep(.3,.42,abs(fract(q.x / size.x * 2.2 + q.y * 5.) - .5));
    PUT(crust * (.6 + .5 * smoothstep(0.,size.y,q.y)) + vec3(.3,.2,.1) * cut * step(size.y * .55,q.y), oval_(q - vec2(0.,size.y * .4),size * vec2(1.,.62),s));
    return o;
  }
  // A bunch of flowers around the middle of q.
  vec4 bunch_(vec2 q, vec2 size, float k, float s) {
    float way = atan(q.x,q.y), edge = length((q + vec2(0.,size.y * .12)) / size) - .8 - .17 * sin(way * 5. + k * 40.) - .13 * sin(way * 11. + k * 90.);
    if (edge > 0.) return vec4(0.);
    vec2 grid = q / (.07 + .05 * fract(k * 7.)); grid.x += .5 * mod(floor(grid.y),2.);
    vec2 cell = floor(grid), off = fract(grid) - .5;
    float one = h21(cell + k * 37.), bloom = step(length(off + vec2(one - .5,fract(one * 7.) - .5) * .3),.38 + .14 * one) * step(.2 + .28 * step(q.y,-size.y * .35),one);
    vec3 flower = petal_(fract(k * 13.)), other = petal_(fract(k * 13. + .27)), green = vec3(.07,.2,.045) * (.7 + .8 * one);
    vec3 c = mix(green, mix(flower,other,step(.82,one)) * (.72 + .4 * one) * (1.1 - length(off) * .7), bloom);
    return vec4(mix(c, mix(green,flower,.62), far_(s)), 1.);
  }

  // What stands in the room. Like the shelves in stands_, it leaves a way in from the door.
  vec4 trade_(float kind, vec2 p, bool rear, float r, float s, float aisle, float span, vec3 wood) {
    vec4 o = vec4(0.);
    float y = p.y, a = fract(r * 17.), b = fract(r * 31.);
    bool plain = kind == 24.;
    if (plain) kind = 17.;
    if (y > 2.95) return o;
    // A counter runs across the back of these rooms.
    bool counter = rear && (kind == 13. || kind == 14. || kind == 15. || kind == 16. || kind == 17. || kind == 19.);
    float x = p.x - span * .5, halfW = span * .5 - .35, k, j, w, ax;
    if (counter) {
      if (abs(x) > halfW + s && y < 1.6) return o;
      #if KIND == 13
      if (kind == 13.) {
        vec3 paint = a < .25 ? vec3(.5,.2,.06) : a < .5 ? vec3(.07,.27,.25) : a < .75 ? vec3(.55,.36,.08) : vec3(.3,.31,.32);
        if (y < 1.05) return vec4(y > .98 ? WHITE : y < .1 ? INK : paint * (.75 + .25 * step(.06,fract(x * 1.25))), 1.);
        if (y > 2.02) {
          // Lit boards with a picture and a few lines on each. They can't be read.
          float u = x / 1.12, i = floor(u);
          vec2 q = vec2((fract(u) - .5) * 1.12,y - 2.4);
          if (abs(x) > halfW) return o;
          PUT(vec3(.05), slab_(q,vec2(.55,.35),s));
          k = h21(vec2(i,r * 23.));
          vec3 board = mix(vec3(1.9,1.75,1.45), vec3(.1,.09,.085), step(.6,b));
          float line = step(abs(fract(q.y * 9.) - .5),.17) * step(.06,q.x) * step(q.x,.3 + .18 * h21(vec2(floor(q.y * 9.),k * 9.)));
          board = mix(board, mix(INK,vec3(1.5,1.35,1.),step(.6,b)), line * (1. - far_(s)));
          PUT(board, slab_(q,vec2(.515,.315),s));
          vec2 f = q - vec2(-.24,-.02);
          if (k < .4) {
            PUT(vec3(1.35,.62,.14), oval_(f - vec2(0.,.085),vec2(.19,.095),s) * step(.045,f.y));
            PUT(vec3(.2,.62,.08), slab_(f - vec2(0.,.03),vec2(.2,.018),s));
            PUT(vec3(.28,.09,.04), slab_(f + vec2(0.,.015),vec2(.185,.028),s));
            PUT(vec3(1.2,.55,.14), slab_(f + vec2(0.,.08),vec2(.18,.03),s));
          } else if (k < .72) {
            // Chips in a paper bag, and a drink.
            PUT(vec3(1.45,.95,.2) * (.75 + .4 * step(.4,fract(f.x * 34.))), slab_(f - vec2(-.07,.06 + .05 * sin(f.x * 60.)),vec2(.09,.12),s));
            PUT(vec3(.75,.12,.06), slab_(f + vec2(.07,.08),vec2(.1 + .12 * f.y,.09),s));
            PUT(vec3(.5,.75,.85), slab_(f - vec2(.13,0.),vec2(.06 + .12 * f.y,.16),s));
          } else {
            // A plate from above.
            PUT(vec3(1.3,1.25,1.15), oval_(f,vec2(.21),s));
            PUT(mix(vec3(1.2,.55,.12),vec3(.3,.6,.1),step(.55,h21(floor(f * 22.)))), oval_(f,vec2(.15),s));
          }
          return o;
        }
        float u = x / 1.35;
        vec2 q = vec2((fract(u) - .5) * 1.35,y - 1.05);
        PUT(INK, max(slab_(q - vec2(-.2,.27),vec2(.17,.12),s),slab_(q - vec2(-.2,.08),vec2(.03,.09),s)));
        PUT(vec3(.5,.62,.7), slab_(q - vec2(-.2,.27),vec2(.145,.095),s));
        float n = fract(q.x / .1) - .5;
        PUT(mix(WHITE,paint,step(.06,q.y) * step(q.y,.12)), slab_(vec2(n * .1,q.y - .09),vec2(.036,.09),s) * step(.2,q.x) * step(q.x,.5));
        return o;
      }
    #endif
      #if KIND == 14 || KIND == 15
      if (kind == 14. || kind == 15.) {
        bool sushi = kind == 14.;
        // Stools stand before the counter.
        vec2 q = vec2((fract(x / .66) - .5) * .66,y);
        if (y < 1.05) {
          vec3 front = sushi ? vec3(.62,.41,.21) * (.86 + .2 * step(.07,fract(x * 5.))) : mix(vec3(.3,.055,.03),wood,step(.5,b)) * (.8 + .25 * step(.05,fract(x * 3.)));
          o = vec4(y > .98 ? (sushi ? vec3(.85,.6,.34) : vec3(.42,.25,.14)) : front * (.55 + .45 * y), 1.);
          PUT(INK, max(slab_(q - vec2(0.,.34),vec2(.022,.34),s),slab_(q - vec2(0.,.03),vec2(.15,.03),s)));
          PUT(sushi ? vec3(.7,.48,.26) : vec3(.42,.07,.04), slab_(q - vec2(0.,.7),vec2(.17,.035),s));
          return o;
        }
        q.y -= 1.05;
        if (sushi) {
          if (q.y > .34) return o;
          // Fish on ice, under a low glass case.
          float n = x / .17, i = floor(n);
          vec2 f = vec2((fract(n) - .5) * .17,q.y - .1);
          k = h21(vec2(floor(i / 3.),r * 29.));
          vec3 fish = k < .28 ? vec3(1.15,.36,.12) : k < .5 ? vec3(.6,.05,.06) : k < .68 ? vec3(1.1,1.,.88) : k < .84 ? vec3(1.15,.52,.3) : vec3(1.1,.75,.12);
          vec3 c = vec3(.72,.82,.86);
          vec4 seen = vec4(c,1.);
          float bite = oval_(f - vec2(0.,.055),vec2(.072,.042),s);
          c = mix(c,WHITE,slab_(f,vec2(.06,.04),s));
          c = mix(c,fish * (.8 + .35 * step(.5,fract(f.x * 34. + f.y * 20.))),bite);
          c = mix(c,mix(vec3(.72,.82,.86),fish,.45),far_(s));
          if (q.y < .035 || q.y > .315) c = STEEL * 1.6;
          return vec4(c + .16 * step(.24,q.y),1.);
        }
        // Bowls on the counter, and tall pots on the stove behind it.
        float n = x / .95 + .3;
        vec2 f = vec2((fract(n) - .5) * .95,q.y);
        PUT(STEEL * (1.5 - 3.2 * abs(f.x + .06)), slab_(f - vec2(0.,.22),vec2(.21,.22),s));
        PUT(STEEL * .7, max(slab_(f - vec2(0.,.45),vec2(.225,.016),s),slab_(vec2(abs(f.x) - .235,f.y - .33),vec2(.022,.03),s)));
        PUT(b < .5 ? vec3(.82,.79,.72) : vec3(.55,.06,.035), slab_(q - vec2(0.,.075),vec2(.055 + .55 * q.y,.075),s) * step(0.,q.y));
        PUT(vec3(.95,.63,.22), oval_(q - vec2(0.,.15),vec2(.11,.022),s));
        // Steam rises from every pot.
        float rise = clamp((f.y - .45) / .85,0.,1.), sway = sin(f.y * 9. + floor(n) * 2.) * .06 * rise, side = (f.x - sway) / (.1 + .12 * rise);
        o = mix(o, vec4(vec3(1.05),1.), .3 * step(.45,f.y) * (1. - rise) * exp(-side * side));
        return o;
      }
    #endif
      #if KIND == 16
      if (kind == 16.) {
        if (y > 1.28 + s) {
          float lamp = (fract(x / 1.2) - .5) * 1.2, up = y - 2.3;
          PUT(INK, slab_(vec2(lamp,up - .45),vec2(.008,.4),s));
          PUT(vec3(3.6,2.3,1.1), oval_(vec2(lamp,up),vec2(.13,.1),s) * step(-.03,up));
          return o;
        }
        if (y < .5) return vec4(wood * (.8 + .5 * step(.05,fract(x * 2.6))), 1.);
        // Cakes on two glass shelves, lit from above.
        float row = step(.88,y), base = mix(.54,.92,row), n = x / .19, i = floor(n);
        vec2 f = vec2((fract(n) - .5) * .19,y - base);
        k = h21(vec2(floor(i / 3.),row + r * 9.));
        vec3 cake = k < .26 ? vec3(.24,.085,.035) : k < .48 ? vec3(1.1,.55,.55) : k < .74 ? vec3(1.1,.9,.6) : vec3(.95,.44,.1);
        vec3 c = vec3(1.25,.98,.64) * (.42 + .45 * smoothstep(0.,.36,f.y));
        c = mix(c,cake,slab_(f - vec2(0.,.055),vec2(.068,.055),s));
        c = mix(c,WHITE,slab_(f - vec2(0.,.115),vec2(.068,.014),s));
        c = mix(c,vec3(.85,.05,.05),oval_(f - vec2(0.,.145),vec2(.022,.022),s) * step(.4,k));
        c = mix(c,mix(vec3(.75,.55,.33),cake,.3),far_(s));
        return vec4(f.y < 0. || y > 1.24 || abs(abs(x) - halfW) < .03 ? wood * 1.7 : c, 1.);
      }
    #endif
      #if KIND == 17
      if (kind == 17.) {
        // The green cross hangs over the counter. A plain drugstore, 24, has none.
        vec2 q = vec2(x,y - 2.32);
        if (y > 1.55) {
          if (plain) return o;
          float arm = max(slab_(q,vec2(.3,.105),s),slab_(q,vec2(.105,.3),s)), core = max(slab_(q,vec2(.25,.055),s),slab_(q,vec2(.055,.25),s));
          PUT(vec3(.1,1.25,.35), arm); PUT(vec3(1.1,2.9,1.5), core);
          return o;
        }
        if (y < 1.02) return vec4(y > .96 ? vec3(.7,.72,.72) : mix(WHITE * .9,vec3(.12,.42,.26),step(.78,y) * step(y,.86)) * (.86 + .14 * step(.03,fract(x))), 1.);
        q = vec2((fract(x / 1.6) - .5) * 1.6,y - 1.02);
        PUT(INK, max(slab_(q - vec2(0.,.27),vec2(.2,.14),s),slab_(q - vec2(0.,.07),vec2(.03,.08),s)));
        PUT(pack_(fract(floor(q.x / .09) * .37 + r)), slab_(vec2((fract(q.x / .09) - .5) * .09,q.y - .06),vec2(.036,.06),s) * step(.34,abs(q.x)) * step(abs(q.x),.6));
        return o;
      }
    #endif
      #if KIND == 19
      if (kind == 19.) {
        if (y < .98) return vec4(y > .88 ? vec3(.6,.4,.22) : WHITE * (.72 + .12 * step(.04,fract(x * 2.))), 1.);
        // Sausages and hams on a steel rail.
        float rail = 2.42;
        PUT(STEEL * 1.7, slab_(vec2(x,y - rail),vec2(halfW,.016),s));
        float n = x / .25, i = floor(n);
        k = h21(vec2(i,r * 43.));
        vec2 f = vec2((fract(n) - .5) * .25,rail - y);
        if (abs(x) < halfW && k > .12 && f.y > 0.) {
          PUT(STEEL, slab_(f - vec2(0.,.06),vec2(.006,.06),s));
          if (k > .66) PUT(mix(vec3(.5,.17,.085),vec3(.82,.55,.34),smoothstep(-.02,.1,f.x)), max(oval_(f - vec2(0.,.42),vec2(.105,.2),s),slab_(f - vec2(0.,.2),vec2(.026,.1),s)));
          else {
            float link = fract(f.y / .17) - .5;
            PUT(vec3(.5,.13,.065) * (.8 + .5 * k), slab_(vec2(abs(f.x) - .045,0.),vec2(.034 - .07 * link * link,.1),s) * step(.12,f.y) * step(f.y,.46 + .34 * k));
          }
        }
        vec2 q = vec2(x - halfW * .4,y - .98);
        PUT(STEEL * 1.5, max(slab_(q - vec2(0.,.07),vec2(.18,.07),s),slab_(q - vec2(0.,.2),vec2(.2,.016),s)));
        return o;
      }
    #endif
      return o;
    }
    #if KIND == 14 || KIND == 15
    if (!rear && (kind == 14. || kind == 15.)) {
      if (y < 1.7 || abs(x) > halfW) return o;
      if (kind == 14.) {
        // A short split curtain over the window.
        float n = x / .58, cut = abs(fract(n) - .5);
        vec2 f = vec2((fract(n) - .5) * .58,y - 2.24);
        vec3 cloth = a < .6 ? vec3(.045,.075,.2) : vec3(.86,.8,.68);
        PUT(wood * 1.3, slab_(vec2(x,y - 2.48),vec2(halfW,.018),s));
        PUT(cloth * (.82 + .25 * sin(x * 21.)), slab_(f,vec2(.277,.22),s));
        float ring = abs(length(f + vec2(0.,.01)) - .095) - .02;
        PUT(a < .6 ? vec3(.95,.92,.84) : vec3(.05,.07,.18), 1. - smoothstep(-s,s,ring));
      } else {
        // Paper lanterns.
        float n = x / 1.05 + .5;
        vec2 f = vec2((fract(n) - .5) * 1.05,y - 2.2);
        PUT(INK, slab_(f - vec2(0.,.5),vec2(.006,.3),s));
        vec3 paper = b < .55 ? vec3(1.5,.13,.055) : vec3(2.1,1.6,.95);
        PUT(paper * (.62 + .55 * (1. - abs(f.x) * 4.5)) * (.84 + .16 * step(.2,fract(f.y * 17.))), oval_(f,vec2(.17,.22),s));
        PUT(INK, slab_(vec2(f.x,abs(f.y) - .215),vec2(.075,.02),s));
      }
      return o;
    }
    #endif
    // The rest stand in rows on both sides of the way in.
    if (!rear && kind == 20. && b < .3) return o;
    float gap = rear ? .58 : .76, run = (p.x < aisle ? aisle : span - aisle) - gap, fromDoor = abs(p.x - aisle) - gap;
    if (rear && span < 3.85) { run = span; fromDoor = p.x; }
    if (fromDoor < 0. || run < .5) return o;
    float pitch = kind == 18. ? .52 : kind == 22. && !rear ? .58 : kind == 13. ? 1.75 : kind == 16. ? 1.15 : 1.75;
    w = run / max(1.,floor(run / pitch + .24));
    float u = fromDoor / w;
    k = h21(vec2(floor(u) + (p.x < aisle && run < span ? 7. : 0.) + (rear ? 13. : 0.),r * 57.)); j = fract(k * 21.);
    x = (fract(u) - .5) * w; ax = abs(x); halfW = w * .5 - .04;

    #if KIND == 12 || KIND == 17
    if (kind == 12. || kind == 17.) {
      float h = kind == 17. ? (rear ? 1.45 : 1.02) : (rear ? 1.52 : 1.12);
      if (ax > halfW || y > h + .05) return o;
      vec3 c = kind == 17. ? packs_(vec2(x,y - .1),.23,.1,k,s,WHITE) : packs_(vec2(x,y - .1),.255,.13,k,s,WHITE);
      if (kind == 17.) c = mix(c,WHITE,.2);
      return vec4(y < .1 || y > h || ax > halfW - .025 ? vec3(.74,.75,.74) : c, 1.);
    }
    #endif
    #if KIND == 13
    if (kind == 13.) {
      // Fixed seats with a small table between them.
      vec3 seat = a < .25 ? vec3(.62,.25,.07) : a < .5 ? vec3(.09,.36,.33) : a < .75 ? vec3(.7,.46,.1) : vec3(.5,.09,.05);
      float dx = ax - min(.56,w * .33);
      PUT(seat, max(slab_(vec2(dx,y - .45),vec2(.2,.04),s),slab_(vec2(dx - .19 - .1 * (y - .7),y - .7),vec2(.03,.27),s)));
      PUT(vec3(.2), max(slab_(vec2(dx,y - .2),vec2(.025,.22),s),slab_(vec2(x,y - .36),vec2(.035,.37),s)));
      PUT(WHITE, slab_(vec2(x,y - .75),vec2(.33,.022),s));
      if (j > .35) {
        PUT(vec3(.42,.2,.1), slab_(vec2(x + .08,y - .783),vec2(.16,.012),s));
        PUT(WHITE, slab_(vec2(x + .02,y - .85),vec2(.032 + .05 * (y - .85),.06),s));
        PUT(vec3(.95,.63,.12), slab_(vec2(x + .15,y - .83),vec2(.04,.045),s) * step(.3,fract(x * 60.)));
      }
      return o;
    }
    #endif
    #if KIND == 16
    if (kind == 16.) {
      // Loaves on a table and on the step above it, or long ones upright in a basket.
      float top = .56;
      if (y < top) { if (ax < halfW) return vec4(y > top - .04 ? wood * 2. : wood * (.75 + .5 * step(.09,fract(y * 6.))),1.); return o; }
      if (j < .34) {
        float n = x / .085, i = floor(n), tall = .52 + .2 * h21(vec2(i,k * 7.));
        vec2 f = vec2((fract(n) - .5) * .085,y - top);
        if (ax < .3) PUT(mix(vec3(.75,.42,.14),vec3(.46,.2,.055),h21(vec2(i,k))) * (.8 + .35 * step(.5,fract(f.y * 9. + f.x * 5.))), slab_(f - vec2(0.,tall * .5),vec2(.034,tall * .5),s));
        PUT(vec3(.42,.26,.12) * (.72 + .5 * step(.5,fract(y * 14. + floor(x * 18.) * .5))), slab_(vec2(x,y - top - .15),vec2(.27 + .2 * (y - top),.15),s));
        return o;
      }
      float row = step(top + .3,y), n = x / .27 + row * .5, i = floor(n);
      if (ax < halfW - .06 && y < top + .56) {
        PUT(wood * 1.8, slab_(vec2(x,y - top - .28),vec2(halfW,.018),s));
        float one = h21(vec2(i,row + k * 11.));
        vec4 f = loaf_(vec2((fract(n) - .5) * .27,y - top - row * .3),vec2(.12,.15 + .06 * one),one,s);
        if (one > .1) o = mix(o,f,f.a);
      }
      return o;
    }
    #endif
    #if KIND == 18
    if (kind == 18.) {
      // Buckets of flowers, the ones further in on a higher step.
      float base = rear ? .55 + .2 * step(.5,k) : .24 * step(.55,k), dy = y - base;
      if (dy < 0.) return ax < w * .5 ? vec4(wood * (1. + .4 * step(-.03,dy)),1.) : o;
      vec3 pot = a < .4 ? STEEL * 1.4 : a < .7 ? vec3(.72,.7,.64) : vec3(.5,.2,.1);
      vec4 f = bunch_(vec2(x,dy - .58),vec2(min(.3,w * .56),.32),k,s);
      PUT(vec3(.08,.24,.05), slab_(vec2(x,dy - .36),vec2(.05 + .16 * max(0.,dy - .3),.1),s));
      o = mix(o,f,f.a);
      PUT(pot * (1.15 - 2.6 * abs(x + .04)), slab_(vec2(x,dy - .16),vec2(.125 + .15 * dy,.16),s));
      return o;
    }
    #endif
    #if KIND == 19
    if (kind == 19.) {
      // A chilled case: rows of cuts on steel trays, parsley between them and a price on each.
      if (ax > halfW || y > 1.26) return o;
      if (y < .6) return vec4(y < .09 ? INK : WHITE * (.8 + .16 * step(.05,y - .5)),1.);
      if (y > 1.22 || y < .64) return vec4(STEEL * 1.9,1.);
      float row = step(.92,y), n = x / .21 + row * .4, i = floor(n), kin = h21(vec2(floor(i / 2.),row + k * 13.));
      vec2 f = vec2((fract(n) - .5) * .21,y - mix(.66,.94,row));
      vec3 meat = mix(vec3(.72,.06,.055),vec3(1.,.42,.34),step(.62,kin));
      meat = mix(meat,vec3(1.05,.86,.76),step(.8,fract(f.x * 13. + sin(f.y * 34.) * .4 + kin)));
      vec3 c = vec3(.86,.92,.94) * (.6 + .9 * f.y);
      c = mix(c,meat * (.85 + .25 * kin),oval_(f - vec2(0.,.075),vec2(.092,.066),s));
      c = mix(c,vec3(.07,.33,.06),step(f.y,.035) * step(.32,h21(floor(vec2(x * 50.,y * 60.)))));
      c = mix(c,WHITE * 1.2,slab_(f - vec2(.03,.17),vec2(.032,.022),s));
      return vec4(mix(c,vec3(.72,.42,.37),far_(s)) + .1 * step(.8,fract(x * .7 + y * .5)),1.);
    }
    #endif
    #if KIND == 20
    if (kind == 20.) {
      if (rear) {
        // A table to fold on.
        if (ax > halfW) return o;
        PUT(vec3(.5), slab_(vec2(ax - halfW + .06,y - .43),vec2(.02,.43),s));
        PUT(WHITE, slab_(vec2(x,y - .88),vec2(halfW,.028),s));
        float n = x / .4, i = floor(n), one = h21(vec2(i,k * 9.)), high = .07 + .24 * one;
        vec2 f = vec2((fract(n) - .5) * .4,y - .908);
        if (one > .35 && abs((i + .5) * .4) < halfW - .2) PUT(mix(pack_(h21(vec2(floor(f.y / .05),i + k * 5.))),WHITE,.35) * (.8 + .25 * step(.2,fract(f.y / .05))), slab_(f - vec2(0.,high * .5),vec2(.15,high * .5),s));
        return o;
      }
      if (j < .55) {
        // Molded chairs in a row.
        float n = x / .52, inRow = step(abs((floor(n) + .5) * .52),halfW - .2);
        vec2 f = vec2((fract(n) - .5) * .52,y);
        vec3 shell = a < .35 ? vec3(.86,.34,.05) : a < .7 ? vec3(.06,.3,.42) : vec3(.72,.56,.1);
        PUT(STEEL, max(slab_(vec2(abs(f.x) - .15,y - .2),vec2(.012,.2),s),slab_(vec2(x,y - .36),vec2(halfW - .1,.014),s)) * inRow);
        PUT(shell * (.8 + .35 * smoothstep(.45,.85,y)), max(slab_(f - vec2(0.,.42),vec2(.21,.035),s),oval_(f - vec2(0.,.66),vec2(.2,.2),s)) * inRow);
        return o;
      }
      // A basket on wheels.
      PUT(mix(pack_(fract(k * 5.)),WHITE,.4) * (.7 + .4 * h21(floor(vec2(x,y) * 11.))), oval_(vec2(x,y - .82),vec2(.29,.14),s));
      float wire = max(step(abs(fract(x * 13.) - .5),.09),step(abs(fract(y * 13.) - .5),.09));
      PUT(mix(vec3(.34,.38,.42),vec3(.8),wire), slab_(vec2(x,y - .6),vec2(.31 + .08 * (y - .6),.2),s));
      PUT(STEEL, max(slab_(vec2(ax - .27,y - .24),vec2(.012,.2),s),slab_(vec2(x,y - .13),vec2(.28,.012),s)));
      PUT(INK, oval_(vec2(ax - .27,y - .05),vec2(.045),s));
      return o;
    }
    #endif
    #if KIND == 21
    if (kind == 21.) {
      // Pale tables with a row of phones to try.
      if (ax > halfW) return o;
      vec3 pale = vec3(.72,.52,.33);
      PUT(pale * .8, slab_(vec2(ax - halfW + .05,y - .43),vec2(.045,.43),s));
      PUT(pale * 1.15, slab_(vec2(x,y - .885),vec2(halfW,.035),s));
      float n = x / .25, i = floor(n), one = h21(vec2(i,k * 9.));
      vec2 f = vec2((fract(n) - .5) * .25,y - .92);
      if (abs((i + .5) * .25) < halfW - .12) {
        bool tablet = one > .78;
        vec2 size = tablet ? vec2(.09,.075) : vec2(.04,.08);
        PUT(vec3(.62), slab_(f - vec2(0.,.03),vec2(.018,.04),s));
        PUT(INK, slab_(f - vec2(0.,.13),size,s));
        vec3 screen = mix(vec3(.12,.5,1.35),vec3(1.4,.45,.75),smoothstep(-.07,.07,f.y - .13 + f.x + (one - .5) * .1));
        PUT(one < .3 ? vec3(.3,1.1,.95) : screen, slab_(f - vec2(0.,.13),size - .009,s));
      }
      return o;
    }
    #endif
    #if KIND == 22
    if (kind == 22.) {
      if (rear) {
        if (ax > halfW || y > 1.5) return o;
        vec3 paint = mix(vec3(.1,.38,.6),vec3(.85,.52,.08),step(.5,j));
        return vec4(y > 1.46 || ax > halfW - .03 ? paint : packs_(vec2(x,y),.36,.21,k,s,paint * .8),1.);
      }
      float high = .34 + .22 * step(.5,fract(k * 9.)), dy = y - high;
      if (dy < 0.) return ax < w * .5 ? vec4(pack_(fract(k * 3.)) * (.8 + .3 * step(-.05,dy)),1.) : o;
      vec3 fur = j < .5 ? vec3(.5,.26,.1) : vec3(.72,.55,.36);
      if (k < .4) {
        // A teddy bear.
        PUT(fur * .85, max(oval_(vec2(ax - .115,dy - .07),vec2(.075,.07),s),oval_(vec2(ax - .15,dy - .23),vec2(.05,.09),s)));
        PUT(fur, max(oval_(vec2(x,dy - .18),vec2(.13,.16),s),oval_(vec2(x,dy - .41),vec2(.115,.105),s)));
        PUT(fur, oval_(vec2(ax - .09,dy - .5),vec2(.042),s));
        PUT(fur * 1.6, max(oval_(vec2(x,dy - .17),vec2(.075,.09),s),oval_(vec2(x,dy - .38),vec2(.05,.038),s)));
        PUT(INK, max(oval_(vec2(ax - .042,dy - .435),vec2(.013),s),oval_(vec2(x,dy - .392),vec2(.018,.012),s)));
        PUT(pack_(fract(j * 9.)), slab_(vec2(x,dy - .305),vec2(.03 + ax * .5,.02),s) * step(ax,.08));
      } else if (k < .62) {
        // Building blocks.
        float row = floor(dy / .15), n = x / .15 + row * .5;
        vec2 f = fract(vec2(n,dy / .15)) - .5;
        if (row < 3. && abs(floor(n) + .5 - row * .5) * .15 < .24 - row * .07) PUT(pack_(h21(vec2(floor(n),row + k * 31.))) * (max(abs(f.x),abs(f.y)) > .4 ? .7 : 1.15), slab_(f,vec2(.47),s * 6.));
      } else if (k < .8) {
        // A ball.
        vec2 f = vec2(x,dy - .17);
        PUT(mix(pack_(fract(j * 3.)),WHITE,step(.5,fract(atan(f.y - .05,f.x - .03) * .955))) * (1.1 - length(f + vec2(.05,-.06)) * 1.9), oval_(f,vec2(.17),s));
      } else {
        // Rings on a stick.
        float ring = floor(dy / .085), wide = .17 - ring * .027;
        PUT(WHITE, slab_(vec2(x,dy - .27),vec2(.017,.27),s));
        if (ring < 5.) PUT(pack_(fract(ring * .23 + .02 + j * .2)), oval_(vec2(x,(fract(dy / .085) - .5) * .085),vec2(wide,.043),s));
        PUT(vec3(.8,.08,.05), oval_(vec2(x,dy - .55),vec2(.04),s));
      }
      return o;
    }
    #endif
    return o;
  }
  #undef PUT

  // What covers the walls, all the way around.
  vec3 backs_(vec2 p, float kind, float r, float s, vec3 wood) {
    float a = fract(r * 11.), y = p.y;
    if (kind == 24.) kind = 17.;
    #if KIND == 12
    if (kind == 12.) return fridge_(p,r,s);
    #endif
    #if KIND == 20
    if (kind == 20.) {
      // Two rows of washing machines, each with a round door.
      float u = p.x / .74, row = floor(y / .97), k = h21(vec2(floor(u),row + r * 19.));
      vec2 q = vec2((fract(u) - .5) * .74,y - row * .97);
      vec3 wall = mix(vec3(.62,.8,.84),vec3(.95,.93,.86),step(.5,a));
      if (row > 1.) return y < 2.02 ? STEEL * 1.4 : wall;
      vec3 body = mix(WHITE,STEEL * 1.7,step(.55,a));
      vec3 c = abs(q.x) > .355 || q.y < .03 ? INK * 2. : body;
      if (q.y > .79) c = mix(c * .8,vec3(.35,1.5,.6),slab_(q - vec2(.18,.87),vec2(.07,.026),s));
      if (q.y > .79) c = mix(c,INK,oval_(q - vec2(-.2,.87),vec2(.036),s));
      float d = length(q - vec2(0.,.42));
      c = mix(c,vec3(.72,.74,.76),1. - smoothstep(-s,s,d - .285));
      vec2 turn = q - vec2(0.,.42);
      vec3 wash = mix(pack_(k),WHITE,.45 + .4 * step(.5,fract(d * 7. + atan(turn.y,turn.x) * .32 + k)));
      vec3 drum = k < .3 ? vec3(.05,.06,.07) : mix(vec3(.06,.075,.09),wash * .6,1. - smoothstep(0.,.09,turn.y - .05 * sin(turn.x * 14. + k * 9.)));
      c = mix(c,drum + .13 * step(.1,turn.y - turn.x) * step(turn.y - turn.x,.2),1. - smoothstep(-s,s,d - .222));
      return c;
    }
    #endif
    #if KIND == 19
    if (kind == 19.) {
      vec2 t = abs(fract(p / vec2(.2,.1) + vec2(.5 * floor(mod(p.y / .1,2.)),0.)) - .5);
      vec3 tile = WHITE * .86;
      if (y < 2.3) tile *= mix(1. - .22 * max(step(.47,t.x),step(.44,t.y)), .95, far_(s));
      return y > 1.18 && y < 1.26 ? mix(vec3(.45,.06,.05),vec3(.08,.2,.32),step(.6,a)) : tile;
    }
    #endif
    #if KIND == 17
    if (kind == 17.) {
      if (y > 2.4) return WHITE * .9;
      if (y < .92) { vec2 t = abs(fract(p / vec2(.46,.23)) - .5); return WHITE * (max(t.x,t.y) > .465 ? .5 : .82) - .4 * step(abs(t.y),.05) * step(t.x,.1); }
      vec3 c = packs_(p,.248,.105,r,s,WHITE);
      return mix(c,WHITE,.2);
    }
    #endif
    #if KIND == 13
    if (kind == 13.) {
      // White tiles, and a steel pass with hot lamps to the kitchen.
      vec2 t = abs(fract(p / .15) - .5);
      vec3 tile = mix(vec3(.82,.8,.74),vec3(.3,.31,.32),step(.7,a)) * mix(1. - .2 * step(.45,max(t.x,t.y)),.94,far_(s));
      if (y > 1.05 && y < 1.95 && abs(fract(p.x / 2.4) - .5) < .4) return y > 1.86 || y < 1.12 ? STEEL * 1.8 : vec3(1.5,.86,.36) * (.32 + .8 * smoothstep(1.1,1.86,y)) * (.8 + .3 * step(.5,fract(p.x * 2.1)));
      return tile;
    }
    #endif
    #if KIND == 14
    if (kind == 14.) {
      vec3 slat = vec3(.66,.45,.25) * mix(.72 + .36 * step(.22,fract(p.x * 8.)),1.,far_(s));
      if (y > 1.45 && y < 1.95) return goods_(vec2(p.x,y - 1.45),r,s,false,true);
      return y > 1.39 && y < 2. ? wood : slat;
    }
    #endif
    #if KIND == 15
    if (kind == 15.) {
      vec3 wall = a < .5 ? vec3(.42,.07,.04) : vec3(.6,.44,.27);
      // Strips of paper with the dishes. The strokes aren't writing.
      float u = p.x / .22, k = h21(vec2(floor(u),r * 9.));
      vec2 q = vec2(fract(u) - .5,(y - 1.86) / .72);
      if (k > .2 && abs(q.x) < .38 && abs(q.y) < .4 + .1 * k) {
        vec2 cell = vec2(q.x * 5.,q.y * 15.);
        float stroke = step(abs(q.x),.24) * step(.5,h21(floor(cell * 2.) + k * 90.)) * step(.2,fract(cell.y));
        return mix(k > .85 ? vec3(1.1,.72,.16) : vec3(.98,.9,.72),INK,stroke * .85 * (1. - far_(s)));
      }
      return y < 1. ? wood * (.8 + .4 * step(.06,fract(p.x * 6.))) : wall;
    }
    #endif
    #if KIND == 16
    if (kind == 16.) {
      if (y < .8 || y > 2.35) return y > 2.35 ? vec3(.78,.62,.42) : wood * (.9 + .4 * step(.05,fract(p.x * 5.)));
      float row = floor((y - .8) / .388), n = p.x / .3 + row * .43, k = h21(vec2(floor(n),row + r * 31.));
      vec2 q = vec2((fract(n) - .5) * .3,mod(y - .8,.388) - .03);
      vec3 c = vec3(.6,.38,.18) * (.55 + .5 * (1. - smoothstep(0.,.4,q.y)));
      vec4 loaf = loaf_(q,vec2(.13,.17 + .06 * k),k,s);
      if (k > .08) c = mix(c,loaf.rgb,loaf.a);
      return q.y < 0. ? wood * 1.7 : mix(c,vec3(.48,.27,.11),far_(s) * .7);
    }
    #endif
    #if KIND == 18
    if (kind == 18.) {
      vec3 wall = mix(vec3(.2,.3,.21),vec3(.72,.68,.58),step(.5,a));
      float row = floor(y / .62), n = p.x / .46 + row * .4, k = h21(vec2(floor(n),row + r * 31.));
      vec2 q = vec2((fract(n) - .5) * .46,mod(y,.62));
      if (row < 1. || row > 3.) return wall;
      if (q.y < .03) return wood * 1.6;
      vec3 c = wall;
      vec4 f = bunch_(q - vec2(0.,.33),vec2(.2,.2),k,s);
      if (k > .45) f.rgb = vec3(.07,.24,.06) * (.7 + .9 * h21(floor(q * 34.) + k * 9.));
      c = mix(c,f.rgb,f.a);
      return mix(c,vec3(.55,.24,.12),slab_(q - vec2(0.,.1),vec2(.065 + .15 * (q.y - .1),.075),s));
    }
    #endif
    #if KIND == 21
    if (kind == 21.) {
      float u = p.x / 1.5, k = h21(vec2(floor(u),r * 19.));
      vec2 q = vec2((fract(u) - .5) * 1.5,y - 1.68);
      vec3 wall = WHITE * .95;
      if (abs(q.x) > .62 || abs(q.y) > .5) return wall;
      if (k < .55) {
        // A lit picture without any name.
        vec3 c = mix(vec3(.2,.55,1.5),vec3(1.6,.6,.95),smoothstep(-.6,.6,q.x + q.y * .8 + sin(q.x * 5. + k * 20.) * .22));
        return mix(c,vec3(1.8,1.6,1.3),(1. - smoothstep(.22,.24,length(q - vec2(.2,.1)))) * .7);
      }
      vec2 t = fract(q / vec2(.155,.25)) - .5;
      return max(abs(t.x) - .3,abs(t.y) - .36) < 0. ? mix(pack_(h21(floor(q / vec2(.155,.25)) + k * 9.)),WHITE,.35) : wall * .82;
    }
    #endif
    #if KIND == 22
    if (kind == 22.) {
      vec3 wall = a < .34 ? vec3(.95,.66,.14) : a < .67 ? vec3(.16,.5,.72) : vec3(.72,.2,.24);
      return y > 2.3 || y < .3 ? wall : packs_(p,.4,.235,r,s,wall);
    }
    #endif
    return WHITE;
  }
`;
