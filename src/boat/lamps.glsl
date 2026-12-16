varying vec3 vTint, vWorld;
varying float vTone;
uniform float uGain, uDive;
void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  vec3 c = mix(vTint, vec3(.12, .32, .8) * .45, uDive * vTone);
  gl_FragColor = vec4(air(c * uGain, -view, length(cameraPosition - vWorld)), 1.);
}
