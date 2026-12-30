// The book: red cloth boards with white stitches and gold letters, and the edges of the pages between them
uniform sampler2D title;   // how far each point is from the edge of a letter in the title
uniform vec3 board;        // its width and depth, and which part this is. 0: lid, 1: base, 2: pages
uniform float titleReach;
uniform float stitchesAt;  // the first row of stitches
uniform float pressed;     // how much of the gold has been pressed into the cloth

in vec3 inRoom, facing, onBox, side;
out vec4 result;

/* One row of stitches that runs in a slight wave. Also says where on the thread a point lies. */
float stitch(vec2 p, float y, float pixel, out float onThread) {
  float wave = p.x / 46.;
  float d = (p.y - y - sin(wave) * 5.5) / sqrt(1. + pow(cos(wave) * 5.5 / 46., 2.));
  float past = max(abs(fract(p.x / 15.) - .5) * 15. - 4.5, 0.);
  onThread = d / 1.75;
  return smoothstep(-pixel, pixel, 1.75 - length(vec2(d, past)));
}

/* The edges of the pages between the boards */
vec3 pageEdges(vec3 light) {
  float y = onBox.y + cloud(vec2(onBox.x + onBox.z, onBox.y * 6.) / 300.) * 3.;
  float leaf = texture(noiseMap, vec2(.31, y / 26.)).g * .7 + texture(noiseMap, vec2((onBox.x + onBox.z) / 900., y / 9.)).g * .4;
  vec3 colour = toLight(vec3(.90, .84, .74)) * mix(.42, 1., smoothstep(.25, .75, leaf));
  return colour * light * (.35 + .65 * max(dot(normalize(facing), normalize(vec3(-.2, .5, .6))), 0.));
}

vec3 cloth(vec3 light, vec3 toEye, float pixel) {
  bool isLid = board.z < .5, isTop = side.y > .5;
  vec3 normal = normalize(facing);
  vec2 p = abs(side.y) > .5 ? onBox.xz : abs(side.x) > .5 ? onBox.zy : onBox.xy;
  vec2 toEdge = vec2(board.x * .5 - abs(onBox.x), board.y * .5 - abs(onBox.z - board.y * .5));

  // threads go over and under each other
  vec2 c = (p + vec2(cloud(p / vec2(300., 70.)), cloud(p / vec2(70., 300.) + .4)) * 1.3) / 1.95;
  vec2 f = fract(c) - .5;
  bool over = mod(floor(c.x) + floor(c.y), 2.) > .5;
  float across = over ? f.x : f.y, along = over ? f.y : f.x;
  float seen = smoothstep(.62, .20, pixel / 1.95); // from far away the threads blend into one colour
  float uneven = texture(noiseMap, vec2(over ? floor(c.x) : floor(c.y), over ? 7. : 93.) / 211. + vec2(0., along * .004)).b - .5;
  float height = sqrt(max(1. - 3.2 * across * across, 0.)) * (.60 + .40 * cos(along * 3.1416)) + uneven * .30;
  height = mix(.66, height, seen);
  vec2 bump = (over ? vec2(across, 0.) : vec2(0., across)) * 1.5 * seen;
  bump += vec2(cloud(p / vec2(26., 420.)), cloud(p / vec2(420., 26.) + .4)) * .42 * mix(.4, 1., seen);
  bump += vec2(cloud(p / 330.), cloud(p / 330. + .5)) * .14;
  float slubs = cloud(p / vec2(700., 19.)) * .34 + cloud(p / vec2(19., 700.) + .3) * .30 + cloud(p / 520. + .1) * .45;
  vec3 colour = toLight(vec3(.635, .082, .090)) * (.47 + .70 * height) * (1. + slubs * 1.15);

  // the inside of the lid is lined with paper. The outside is worn paler where hands have held it
  bool inLid = isLid && side.y < -.5;
  float lining = inLid ? smoothstep(-pixel, pixel, min(toEdge.x, toEdge.y) - 15. + cloud(onBox.xz / 60.) * 2.) : 0.;
  if (!inLid) {
    float worn = exp(-min(toEdge.x, toEdge.y) / 9.) * .5 + exp(-length(toEdge) / 60.) * .4;
    colour = mix(colour, colour * 1.5 + vec3(.03, .012, .012), worn * (.35 + texture(noiseMap, p / 90.).g * .7));
  }
  vec3 bumpy = normal;
  if (abs(side.y) > .5) bumpy = normalize(normal + vec3(1., 0., 0.) * bump.x - cross(vec3(1., 0., 0.), normal) * bump.y * sign(side.y));

  if (isLid && isTop) {
    vec2 q = onBox.xz;
    vec4 on;
    float rows[4];
    rows[0] = stitch(q, stitchesAt, pixel, on.x);
    rows[1] = stitch(q, stitchesAt + 13., pixel, on.y);
    rows[2] = stitch(q, board.y - stitchesAt, pixel, on.z);
    rows[3] = stitch(q, board.y - stitchesAt - 13., pixel, on.w);
    float sewn = max(max(rows[0], rows[1]), max(rows[2], rows[3]));
    float at = rows[0] > .5 ? on.x : rows[1] > .5 ? on.y : rows[2] > .5 ? on.z : on.w;
    vec3 thread = toLight(vec3(.93, .89, .82)) * (.72 + .28 * sqrt(max(1. - at * at, 0.)));
    thread *= .86 + .24 * sin((q.x + q.y * 1.4) * 2.1) * seen;
    colour = mix(colour, thread, sewn);
    bumpy = normalize(mix(bumpy, normal, sewn * .8));
  }
  vec3 paper = toLight(vec3(.83, .72, .55)) * (1. + (texture(paperMap, p / 520.).g - .5) * .25);
  colour = mix(colour, paper * (1. - .35 * exp(-(min(toEdge.x, toEdge.y) - 15.) / 14.)), lining);

  float lit = mix(max(dot(bumpy, WINDOW), 0.), max(dot(normal, WINDOW), 0.), .25) / WINDOW.y;
  colour *= light * (.20 + .80 * lit);
  colour += vec3(.50, .17, .15) * pow(1. - max(dot(bumpy, toEye), 0.), 3.) * .16 * light * (1. - lining);

  // gold leaf pressed into the cloth, from left to right
  if (isLid && isTop) {
    vec2 at = vec2(onBox.x / board.x + .5, onBox.z / board.y);
    float d = (texture(title, at).r * 2. - 1.) * titleReach;
    float arriving = (1. - clamp(pressed * 1.55 - at.x * .55, 0., 1.)) * 18.;
    float leaf = smoothstep(-pixel * .8 - .1, pixel * .8 + .1, d + (height - .62) * .55 * seen + cloud(p / 31.) * .9 - arriving);
    leaf *= smoothstep(.10, .30, height + texture(noiseMap, p / 23.).g * .45);
    vec3 gold = goldLeaf(p * 1.5 + vec2(0., time * 3.), toEye, 8.) * (.62 + .55 * height);
    colour *= 1. - .42 * smoothstep(3.2, .2, abs(d + 1.2)) * (1. - leaf);
    colour = mix(colour, gold * mix(light, vec3(dot(light, vec3(.333))), .35) * 1.12, leaf);
  }
  return colour;
}

void main() {
  float pixel = max(length(dFdx(onBox)), length(dFdy(onBox))) * .6 + .0001;
  vec3 toEye = normalize(eye - inRoom), light = lightAt(vec2(inRoom.x + pageWidth * .5, inRoom.z));
  vec3 colour = board.z > 1.5 ? pageEdges(light) : cloth(light, toEye, pixel);
  result = vec4(toScreen(colour) + grain() * .018, 1.);
}
