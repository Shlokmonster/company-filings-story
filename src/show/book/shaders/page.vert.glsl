// One long strip of paper that can fold up like a fan. Every fold knows its own angle and place.
in float along;     // how far down its own fold this point lies
in float direction; // folds go up and down in turn
in float fold;

uniform float angle[40];
uniform float foldAt[41];
uniform float foldLength, pageWidth;

out vec2 onPage;
out vec3 inRoom, facing;
out float inFold;

void main() {
  int k = int(fold + .5);
  float c = cos(angle[k]), s = sin(angle[k]);
  float height = direction > 0. ? along * s : (foldLength - along) * s;
  inRoom = vec3(position.x - pageWidth * .5, height, foldAt[k] + along * c);
  onPage = position.xz;
  inFold = along / foldLength;
  facing = vec3(0., c, -direction * s);
  gl_Position = projectionMatrix * viewMatrix * vec4(inRoom, 1.);
}
