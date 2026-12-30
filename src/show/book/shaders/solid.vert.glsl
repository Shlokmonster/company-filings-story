// For the desk and the covers of the book
out vec3 inRoom, facing, onBox, side;

void main() {
  onBox = position;
  side = normal;
  facing = normalize(mat3(modelMatrix) * normal);
  vec4 at = modelMatrix * vec4(position, 1.);
  inRoom = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}
