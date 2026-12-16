// Sailcloth: billows along X, shows a solar-cell grid and catches the lightning.
uniform float uBillow, uTime;
attribute float bulge, solar;
varying vec2 vUv;
varying float vSolar;
varying vec3 vWorld;
void main() {
  vUv = uv; vSolar = solar;
  vec3 p = position;
  float shape = sin(3.14159 * clamp(uv.x * .92 + .04, 0., 1.)) * (.35 + .65 * sin(3.14159 * uv.y));
  float flutter = 1. + .16 * sin(uTime * 2.3 + uv.x * 7. + uv.y * 4. + position.z);
  p.x += bulge * uBillow * shape * flutter;
  vWorld = (modelMatrix * vec4(p, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}
