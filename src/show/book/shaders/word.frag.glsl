// Words that lie on the page: ink that soaks in, a pen that writes, or a rubber stamp.
uniform sampler2D letters; // how far each point is from the edge of a letter
uniform float reach, soaked, written, slant;
uniform int kind; // 0: ink, 1: pen, 2: stamp
uniform vec3 tint;
uniform vec2 underMenu; // between these two heights a word fades away, before it reaches the menu

in vec2 onPage, onWord;
in vec3 inRoom;
out vec4 result;

void main() {
  vec2 p = onPage;
  vec3 toEye = eye - inRoom;
  float distance_ = length(toEye), pixel = max(length(dFdx(p)), length(dFdy(p))) * .5 + .0001;
  float soft = abs(distance_ - focus.x) / distance_ * focus.y, w = .55 * pixel + soft * pixel * 1.25;
  float d = (texture(letters, onWord).r * 2. - 1.) * reach;
  if (d < -reach * .99) discard;

  Sheet s = sheet(p, log2(1. + soft * 1.6));
  vec3 colour = s.colour;
  float alpha, onInk = smoothstep(-w, w, river(p).depth);

  if (kind == 2) {
    // a stamp is worn, and never lands evenly
    d -= (1. - soaked) * 3.;
    float worn = texture(noiseMap, p / 83.).r * .7 + texture(noiseMap, p / 17.).g * .45 + (s.tooth - .5) * .5;
    alpha = smoothstep(-w - .3, w + .3, d + cloud(p / 19.) * 1.4) * smoothstep(.22, .52, worn + .22 * soaked) * soaked;
    colour *= exp(-tint * (.72 + .5 * exp(-max(d, 0.) / 1.2)));
    colour = mix(colour, s.colour * .96, onInk);
    alpha *= mix(1., .86, onInk);
  } else if (kind == 1) {
    // a pen writes from left to right
    float along = onWord.x + (onWord.y - .5) * slant;
    d += (texture(noiseMap, p / 21.).g - .5) * .8;
    alpha = smoothstep(-w, w, d) * smoothstep(written, written - .02, along);
    colour *= exp(-tint * (.82 + .5 * exp(-max(d, 0.) / 1.3) + (texture(noiseMap, p / vec2(80., 26.)).r - .5)));
    colour = mix(colour, toLight(vec3(.66, .95, .80)), onInk);
  } else {
    // ink soaks into the paper. Where the river runs under a word, the word is bare paper instead
    float dry = 1. - soaked;
    float feather = (texture(noiseMap, p / 27.).g - .5) * 2. + cloud(p / 70.) * 2.2 + (s.fibre - .3) * 1.4;
    d += feather * (.26 + dry * 3.2) - dry * dry * (reach * .55 + 5.);
    alpha = smoothstep(-w, w, d) * smoothstep(0., .16, soaked);
    float pool = (texture(noiseMap, p / 210.).r - .5) * 1.5 + (.6 - s.tooth) * .8;
    colour *= exp(-tint * max(1.12 + pool + .5 * exp(-max(d, 0.) / 1.5), .4));
    colour = mix(colour, s.colour * 1.02, onInk);
  }
  alpha *= (1. - folded) * (1. - smoothstep(underMenu.y, underMenu.x, gl_FragCoord.y));
  if (alpha < .004) discard;
  result = vec4(toScreen(colour * lightAt(p)), 1.) * alpha;
}
