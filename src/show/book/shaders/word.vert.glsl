uniform float pageWidth;
out vec2 onPage, onWord;
out vec3 inRoom;

void main() {
  onPage = position.xz;
  onWord = uv;
  inRoom = vec3(position.x - pageWidth * .5, .6, position.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(inRoom, 1.);
}
