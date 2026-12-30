// The long page itself: handmade paper, the river of ink, and the gold or red inside it.
uniform vec2 shown;  // the paper starts and ends here
uniform vec2 picked; // the page someone looks at in the chart, from its start to its end
uniform float pickedBy; // how strongly the others step back

in vec2 onPage;
in vec3 inRoom, facing;
in float inFold;
out vec4 result;

float tear(vec2 p, float seed) {
  float y = flow(vec2(p.x / 1500., seed)).r * 96. + cloud(vec2(p.x / 420., seed + .3)) * 40.;
  y += (texture(noiseMap, vec2(p.x / 190., seed + .6)).g - .5) * 15.;
  y += (texture(noiseMap, p / 31. + seed).g - .5) * 7.;
  return y + (texture(noiseMap, p / vec2(9., 13.) + seed).g - .5) * 3.;
}

void main() {
  vec2 p = onPage;
  vec3 toEye = eye - inRoom;
  float distance_ = length(toEye);
  toEye /= distance_;

  // how many page pixels one screen pixel covers, and how blurred it is, like a photo taken from close by
  float pixel = max(length(dFdx(p)), length(dFdy(p))) * .5 + .0001;
  float soft = abs(distance_ - focus.x) / distance_ * focus.y;
  float w = .62 * pixel + soft * pixel * 1.25;

  // ---------------------------------------------------------------- where there is paper
  float side = min(p.x + pageMargin, pageWidth + pageMargin - p.x);
  if (side < 16.) side += cloud(vec2(.2, p.y / 520.)) * 8. + cloud(vec2(.6, p.y / 97.)) * 4.;
  float ends = min(p.y - shown.x, shown.y - p.y);
  if (ends < 16.) ends = min(p.y - shown.x + cloud(vec2(p.x / 610., .4)) * 8., shown.y - p.y + cloud(vec2(p.x / 570., .9)) * 8.);
  float hole = 1e4;
  bool nearHole = p.y > tornFrom - 150. && p.y < tornTo + 150.;
  if (nearHole) hole = p.y < (tornFrom + tornTo) * .5 ? tornFrom + tear(p, .17) - p.y : p.y - tornTo - tear(p, .63);
  float alpha = smoothstep(-w, w, min(min(side, ends), hole));
  if (alpha < .003) discard;

  Sheet s = sheet(p, log2(1. + soft * 1.6));
  vec3 colour = s.colour;
  // a torn edge shows the white inside of the paper
  float torn = 0.;
  if (nearHole) {
    float lip = 5. + 11. * texture(noiseMap, p / 61.).g + (texture(noiseMap, p / 17.).g - .5) * 9.;
    torn = 1. - smoothstep(lip - 1.6 - w, lip + 1.6 + w, hole);
  }

  // ---------------------------------------------------------------- the ink
  River r = river(p);
  vec2 px = dFdx(p), py = dFdy(p);
  float depthX = dFdx(r.depth), depthY = dFdy(r.depth);
  float inked = smoothstep(-w, w, r.depth) * (1. - torn);
  if (r.depth > -32.) {
    // thin hairs creep into the paper along its fibres
    float hairs = exp(-max(-r.depth, 0.) / 5.5) * smoothstep(.55, 1.05, s.fibre * .8 + texture(noiseMap, p / 21.).g * .55);
    hairs *= .55 * (1. - inked) * (1. - torn) * step(p.y, inkFront);
    float fresh = .42 * exp(-max(inkFront - p.y, 0.) / (yearLength * .30));
    float dense = inked > .002 ? pigment(p, r, s.tooth) + fresh : 0.;
    colour *= exp(-VIOLET * (dense * inked + hairs * .55));
  }
  float wet = inked * exp(-max(inkFront - p.y, 0.) / (yearLength * .72));

  // ---------------------------------------------------------------- gold for a profit, red for a loss
  float ready = smoothstep(60., 210., inkFront - p.y) * inked;
  float width = abs(r.core), off = abs(p.x - r.coreAt);
  vec3 metal = vec3(0.);
  float gold = 0.;
  if (width > .05 && ready > .001 && off < width + 16.) {
    if (r.core < 0.) {
      float d = width + min(.9, width * .35) - off;
      d += (cloud(p / 52.) * 5. + (texture(noiseMap, p / 17.).g - .5) * 5.) * min(1., width / 7.);
      float dense = .92 + .55 * exp(-max(d, 0.) / 2.2) + cloud(p / 60.) * .5;
      dense += flow(vec2(p.x / 90., (p.y - time * 14.) / 620.)).b * 1.5;
      colour = mix(colour, s.colour * exp(-vec3(.42, 3.0, 2.75) * dense), smoothstep(-w - .6, w + .6, d) * ready * .96);
    } else {
      float d = width + .4 - off;
      d += ((texture(noiseMap, p / 33.).g - .5) * 4.4 + (texture(noiseMap, p / 9.).g - .5) * 1.7) * min(1., width / 6.);
      gold = smoothstep(-w, w, d) * ready;
      colour *= 1. - .5 * smoothstep(-7., 0., d) * (1. - gold) * ready * min(1., width / 5.);
      metal = goldLeaf(p, toEye, d);
    }
  }

  // ---------------------------------------------------------------- light
  float bumps = max(dot(s.normal, WINDOW), 0.) / WINDOW.y;
  vec3 light = lightAt(p) * mix(1., bumps, mix(1.05, .45, inked));
  // when the page folds up, one side of each fold turns away from the window
  float away = mix(1., facing.z < 0. ? 1.13 : .60, folded);
  float valley = mix(1., mix(.62, 1.04, smoothstep(0., .55, min(inFold, 1. - inFold) * 2.)), folded * .55);
  light *= away * valley;
  colour *= light;
  colour = mix(colour, metal * mix(light, vec3(dot(light, vec3(.333))), .4), gold);
  colour += torn * .05 * light * smoothstep(0., 8., hole);
  colour *= 1. - pickedBy * .5 * (1. - step(picked.x, p.y) * step(p.y, picked.y));

  // wet ink stands proud of the paper and catches the light
  if (inked > .01 && wet > .004) {
    float e = 9.;
    vec2 u = vec2(p.x - r.middle, p.y - time * 21.), k = vec2(420., 1050.);
    float a = flow(u / k).b;
    vec2 slope = -vec2(flow((u + vec2(e, 0.)) / k).b - a, flow((u + vec2(0., e)) / k).b - a) * 3.2;
    // its rim curves down to the paper: how fast the depth changes from one pixel to the next gives its slope
    float lip = 1. - clamp(r.depth / 24., 0., 1.), area = px.x * py.y - px.y * py.x;
    if (abs(area) > 1e-6) {
      vec2 fall = vec2(py.y * depthX - px.y * depthY, px.x * depthY - py.x * depthX) / area;
      slope -= clamp(fall, -1.5, 1.5) * lip * lip * .9;
    }
    vec3 normal = normalize(vec3(slope.x, 1., slope.y)), mirror = reflect(-toEye, normal);
    float sheen = pow(max(dot(mirror, normalize(vec3(-.28, .86, -.42))), 0.), 18.);
    float spark = pow(max(dot(mirror, normalize(vec3(-.42, .62, -.66))), 0.), 70.);
    float edge = .03 + .97 * pow(1. - max(dot(normal, toEye), 0.), 5.);
    vec3 shine = vec3(.52, .34, .92) * sheen * .036 + vec3(1., .93, .90) * spark * .40 + vec3(.40, .30, .72) * edge * .18;
    colour += shine * smoothstep(0., 3., r.depth) * wet * (1. - gold) * (1. - folded) * mix(.6, 1., daylight);
  }
  result = vec4(toScreen(colour) + grain() * .018, 1.) * alpha;
}
