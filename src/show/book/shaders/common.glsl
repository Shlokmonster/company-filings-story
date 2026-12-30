precision highp float;
precision highp int;
precision highp sampler2D;

// pictures that are drawn once, when the book opens
uniform sampler2D noiseMap, paperMap, flowMap, windowMap;

// the river: for every few pixels down the page, where it runs and how wide it is
uniform sampler2D riverMap;
uniform float riverStep;
uniform vec3 goldSide; // how far to the side the gold runs, and from which width on

uniform float pageWidth, pageMargin, yearLength, firstYear, columns;
uniform float tornFrom, tornTo; // the page that was torn out
uniform float inkFront, time;   // how far the ink has run, and the clock
uniform vec2 flood;             // where the pen corrected a word, and how far the ink has burst since then
uniform vec3 drop;              // the first drop of ink: x, y and size

uniform vec3 eye;      // where the camera is
uniform vec2 focus;    // the distance that is sharp, and how soft the rest gets
uniform float daylight;
uniform vec3 lamp;     // x, y and size of the pool of lamplight
uniform float windowShift, folded;

const vec3 VIOLET = vec3(2.35, 3.70, 1.12); // how strongly the ink swallows red, green and blue light
const vec3 WINDOW = normalize(vec3(-.40, .74, -.55)); // where the daylight comes from

float cloud(vec2 p) { return texture(noiseMap, p).r - .5; }
vec4 flow(vec2 p) { return texture(flowMap, p) - .5; }

float softMin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.) / k;
  return min(a, b) - h * h * k * .25;
}

// colours are mixed as light, and only turned into screen colours at the very end
float toLight(float v) { return v <= .04045 ? v / 12.92 : pow((v + .055) / 1.055, 2.4); }
vec3 toLight(vec3 c) { return vec3(toLight(c.x), toLight(c.y), toLight(c.z)); }
vec3 toScreen(vec3 c) {
  c = max(c, 0.);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
}
// a little film grain hides the steps between dark colours
float grain() { return fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5; }

/* Daylight falls through a window with leaves in front of it. At night a lamp takes over. */
vec3 lightAt(vec2 p) {
  vec2 drift = vec2(.02 * sin(time * .11), .015 * sin(time * .17));
  float sun = texture(windowMap, mat2(.96, -.28, .28, .96) * vec2(p.x, p.y - windowShift) / 1900. + drift).r;
  vec3 day = mix(vec3(.875, .855, .87), vec3(1.05, 1.03, .995), smoothstep(.15, 1., sun));
  float r = length((p - lamp.xy) / lamp.z);
  vec3 night = vec3(1.13, .97, .80) * (exp(-r * r * 1.35) + .035) * mix(.55, 1.10, smoothstep(.10, .95, sun));
  return mix(night, day, daylight);
}

// ------------------------------------------------------------------ the river

struct River {
  float depth;  // how deep a point lies in the ink. Below zero it is on bare paper
  float middle; // where the middle of the river runs
  float ink;    // half the width of the ink
  float core;   // half the width of the gold. Below zero it is red
  float coreAt; // where the middle of the gold runs
};

vec4 riverRow(float y, int row) {
  float at = max(y, 0.) / riverStep, i = floor(at);
  return mix(texelFetch(riverMap, ivec2(int(i), row), 0), texelFetch(riverMap, ivec2(int(i) + 1, row), 0), at - i);
}

// 0 where the river still runs as filed, 1 where it runs as we read it
float corrected(float y) {
  float t = clamp(flood.y * 1.75 - abs(y - flood.x) / yearLength * .75, 0., 1.);
  return t * t * (3. - 2. * t);
}

River river(vec2 p) {
  vec4 a = riverRow(p.y, 0), b = riverRow(p.y, 1);
  float now = corrected(p.y);
  River r;
  r.middle = mix(a.x, a.y, now);
  r.ink = mix(a.z, a.w, now);
  r.core = mix(b.x, b.y, now);
  r.coreAt = r.middle;

  float big = min(1., r.ink / 60.);
  float wild = 1. + 7. * now * (1. - now); // the edges run wild while the ink bursts
  float side = p.x - r.middle;
  float lean = b.z * sign(side) + b.w, slope = sqrt(1. + lean * lean);
  float fromDrop = distance(p, drop.xy);

  // most of the paper is nowhere near the ink, so it skips all the fine detail below
  float near = min(min(inkFront + 125. - p.y, p.y - drop.y + 60.), (35. + 36. * big * wild) * slope + r.ink - abs(side));
  if (near < 0. && fromDrop > drop.z * 1.5 + 40.) {
    r.depth = -99.;
    return r;
  }

  // the edge of the ink wanders: slowly in big waves, and quickly in small ones
  float edge = (r.ink - abs(side)) / slope;
  edge += (flow(p / vec2(980., 1500.)).r * 46. + flow(p / vec2(410., 560.) + .31).g * 19.) * big * wild;
  edge += flow(p / vec2(118., 150.) + .77).r * 5. * min(1., r.ink / 18.) + cloud(p / 74.) * 2.1 * min(1., r.ink / 5.);
  r.depth = edge;

  // the front of the ink is round, and runs ahead in some places
  float across = clamp(abs(side) / max(r.ink, 1.), 0., 1.);
  float nose = min(r.ink * .62, 150.) * (1. - sqrt(1. - across * across * .97));
  float ahead = inkFront - p.y - nose;
  if (ahead < edge + 160.) {
    float fingers = flow(vec2(p.x / 1050. + .2, inkFront / 5200.)).r * 120. + flow(vec2(p.x / 430., inkFront / 3100.)).g * 44.;
    r.depth = softMin(edge, ahead + fingers * big + cloud(p / 80.) * 2., min(r.ink * .8 + 1., 70.));
  }
  // it all begins with one drop
  if (p.y < drop.y + drop.z * 2. + 60.) {
    float blot = drop.z - length((p - drop.xy) * vec2(1., .94));
    blot += (flow(p / 160.).r * .30 + flow(p / 61.).g * .12) * drop.z;
    r.depth = max(min(r.depth, p.y - drop.y + drop.z * .4), blot);
  }

  // gold or red runs down one side once the river is wide enough to write on
  float aside = goldSide.x * smoothstep(goldSide.y, goldSide.z, r.ink);
  r.coreAt += (r.ink - abs(r.core)) * aside;
  r.coreAt += (flow(vec2(.3, p.y / 1300.)).r * 44. + flow(vec2(.6, p.y / 420.)).g * 12.) * min(1., r.ink / 110.);
  return r;
}

/* How much pigment has settled here: clouds, streaks, a dark rim, and the lines a wash leaves as it dries. */
float pigment(vec2 p, River r, float tooth) {
  float deep = max(r.depth, 0.);
  vec2 u = vec2(p.x - r.middle, p.y);
  vec2 bend = vec2(flow(u / vec2(760., 1200.)).r, flow(u / vec2(690., 1050.) + .4).g) * vec2(230., 340.);
  vec2 q = u + bend - vec2(0., time * 15.);
  float wash = flow(q / vec2(640., 1500.)).b * 1.25 + flow(q / vec2(270., 980.) + .3).r * .55;
  float silk = cloud(q / vec2(560., 2600.) + .17) * .5;
  float tide = texture(flowMap, (p + bend * .35) / vec2(1500., 1900.)).a;
  float rim = .85 * exp(-deep / 1.9) + .36 * exp(-deep / 9.) - .20 * exp(-deep / 46.);
  return max(1.10 + wash + silk + rim + tide * .42 + (.60 - tooth) * .95 * exp(-max(wash, 0.) * 1.5), .22);
}

// ------------------------------------------------------------------ paper and gold

struct Sheet {
  vec3 colour;
  vec3 normal; // which way the paper faces here, with all its bumps
  float tooth; // how rough it is
  float fibre;
};

Sheet sheet(vec2 p, float soft) {
  vec4 t = texture(paperMap, p / 560., soft);
  float e = 1.1;
  float dx = texture(paperMap, (p + vec2(e, 0.)) / 560., soft).r - t.r;
  float dy = texture(paperMap, (p + vec2(0., e)) / 560., soft).r - t.r;
  vec2 slope = vec2(dx, dy) * 1.5;
  // the page is creased into columns instead of being ruled, the way these books are made
  float wide = pageWidth / columns;
  float u = (p.x + cloud(vec2(.7, p.y / 900.)) * 5.) / wide;
  float du = (fract(u + .5) - .5) * wide;
  slope.x -= sign(du) * (.085 * exp(-abs(du) / 3.4) + .03 * exp(-abs(du) / 26.));
  // and it is folded twice a year
  float tall = yearLength * .5;
  float dv = (fract((p.y - firstYear) / tall + .5) - .5) * tall;
  if (p.y > firstYear - tall * .5) slope.y -= sign(dv) * (.10 * exp(-abs(dv) / 4.) + .035 * exp(-abs(dv) / 34.));

  Sheet s;
  s.tooth = t.r;
  s.fibre = t.b;
  s.normal = normalize(vec3(-slope.x, 1., -slope.y));
  s.colour = toLight(vec3(.957, .921, .851)) * (1. + (t.g - .5) * .11) * (1. - t.a * vec3(.20, .27, .36)) * (1. + t.b * .028);
  return s;
}

/* Gold leaf shows the room around it, in soft bands of light and dark. */
vec3 goldLeaf(vec2 p, vec3 toEye, float edge) {
  vec2 k = vec2(330., 1500.);
  float e = 6.;
  float a = flow(p / k).b, ax = flow((p + vec2(e, 0.)) / k).b, ay = flow((p + vec2(0., e)) / k).b;
  vec2 g = vec2(ax - a, ay - a) * 3. + (texture(noiseMap, p / vec2(60., 620.)).rg - .5) * .075;
  g.x -= .16 * exp(-max(edge, 0.) / 3.);
  vec3 mirror = reflect(-toEye, normalize(vec3(g.x, 1., g.y)));
  float t = mirror.x * .8 - mirror.z * .75;
  float glow = .58 + .26 * sin(t * 6. + .9) + .62 * exp(-pow((t - .16) / .12, 2.)) + .30 * exp(-pow((t + .34) / .15, 2.));
  vec3 gold = mix(vec3(.40, .17, .035), vec3(.90, .56, .17), clamp(glow, 0., 1.));
  return mix(gold, vec3(1., .87, .58), clamp((glow - .80) * 1.1, 0., 1.)) * (.93 + .14 * texture(noiseMap, p / 9.).g);
}
