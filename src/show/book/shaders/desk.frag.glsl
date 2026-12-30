// The dark wooden desk under everything
uniform float thickness;
uniform vec4 footprint; // the folded page on the desk: from, to, and the gap from, to

in vec3 inRoom, facing, onBox, side;
out vec4 result;

float toBox(vec2 p, vec2 a, vec2 b) {
  vec2 d = abs(p - (a + b) * .5) - (b - a) * .5;
  return length(max(d, 0.)) + min(max(d.x, d.y), 0.);
}
float toPaper(vec2 p) {
  float right = pageWidth + pageMargin;
  float before = toBox(p, vec2(-pageMargin, footprint.x), vec2(right, footprint.z));
  return min(before, toBox(p, vec2(-pageMargin, footprint.w), vec2(right, footprint.y)));
}

void main() {
  vec2 p = vec2(inRoom.x + pageWidth * .5, inRoom.z);
  vec2 q = p + vec2(0., flow(p / vec2(9000., 2600.)).r * 330. + flow(p / vec2(3600., 1300.) + .3).g * 50.);
  float streaks = cloud(q / vec2(2600., 120.)) * 1.1 + cloud(q / vec2(1300., 38.) + .4) * .8;
  streaks += (texture(noiseMap, q / vec2(620., 13.)).g - .5) * .5;
  float pores = smoothstep(.60, .80, texture(noiseMap, q / vec2(330., 9.) + .7).g);
  vec3 dark = toLight(vec3(.115, .066, .062)), pale = toLight(vec3(.265, .158, .128));
  vec3 colour = mix(dark, pale, clamp(.5 + streaks * .9, 0., 1.)) * (1. - .45 * pores);

  // the paper throws a soft shadow away from the window, and a dark line where it touches the desk
  float shadow = 1. - .72 * exp(-max(toPaper(p - vec2(.34, .46) * thickness), 0.) / (thickness * 1.05));
  shadow *= 1. - .55 * exp(-max(toPaper(p), 0.) / (thickness * .28));
  vec3 mirror = reflect(-normalize(eye - inRoom), normalize(vec3(streaks * .03, 1., 0.)));
  float sheen = pow(max(dot(mirror, normalize(vec3(-.25, .62, -.74))), 0.), 9.);
  vec3 light = lightAt(p);
  colour *= light * shadow * mix(1., .62, 1. - daylight) * 1.05;
  colour += vec3(1., .86, .72) * sheen * .045 * shadow * light;
  result = vec4(toScreen(colour) + grain() * .02, 1.);
}
