// Noise that can be laid side by side without a seam. Every picture in textures.ts starts from this.
precision highp float;
precision highp int;

in vec2 uv0;
out vec4 result;
uniform sampler2D fibres;

uint scramble(uvec2 p, uint seed) {
  uint n = p.x * 1597334677u ^ p.y * 3812015801u ^ seed * 2654435769u;
  n = (n ^ (n >> 15)) * 2246822519u;
  n = (n ^ (n >> 13)) * 3266489917u;
  return n ^ (n >> 16);
}
float random(ivec2 i, int every, uint seed) {
  i = ((i % every) + every) % every;
  return float(scramble(uvec2(i), seed)) / 4294967295.;
}
vec2 slope(ivec2 i, int every, uint seed) {
  float angle = random(i, every, seed) * 6.2831853;
  return vec2(cos(angle), sin(angle));
}

// smooth hills and valleys, from about -1 to 1
float swell(vec2 p, int every, uint seed) {
  vec2 f = fract(p);
  ivec2 i = ivec2(floor(p));
  vec2 u = f * f * f * (f * (f * 6. - 15.) + 10.);
  float a = dot(slope(i, every, seed), f);
  float b = dot(slope(i + ivec2(1, 0), every, seed), f - vec2(1, 0));
  float c = dot(slope(i + ivec2(0, 1), every, seed), f - vec2(0, 1));
  float d = dot(slope(i + ivec2(1, 1), every, seed), f - vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 1.41;
}

// swells on top of swells, each half as big as the one before
float clouds(vec2 uv, int every, int layers, uint seed) {
  float sum = 0., strength = .5;
  for (int layer = 0; layer < layers; layer++) {
    sum += strength * swell(uv * float(every), every, seed + uint(layer) * 17u);
    every *= 2;
    strength *= .5;
  }
  return sum;
}
