varying vec2 vUv;
varying float vSolar;
varying vec3 vWorld;
void main() {
  vec3 dx = dFdx(vWorld), dy = dFdy(vWorld);
  vec3 n = normalize(cross(dx, dy));
  vec3 view = normalize(cameraPosition - vWorld);
  if (dot(n, view) < 0.) n = -n;
  // Seams every ~0.35 m across the cloth.
  float seam = smoothstep(.0, .06, abs(fract(vUv.y * 9.) - .5) * 2. - .88) ;
  vec3 cloth = vec3(.62, .55, .42) * (.88 + .12 * (1. - seam));
  float nl = sat(dot(n, uLight)) * .75 + .25 * sat(-dot(n, uLight));
  vec3 color = cloth * (vec3(.272, .361, .494) * (.7 + .3 * n.y) + vec3(.84, 1., 1.33) * .6 * nl);
  // Solar cells: a dark blue grid on the lower mainsail.
  float inPanel = vSolar * step(.14, vUv.x) * step(vUv.x, .8) * step(.08, vUv.y) * step(vUv.y, .62);
  if (inPanel > .5) {
    vec2 cell = fract(vUv * vec2(10., 16.));
    float gap = max(step(cell.x, .06), step(cell.y, .08));
    vec3 reflectRay = reflect(-view, n);
    float shine = glint(reflectRay, uLight, 6.) * .8 + .12 * sat(reflectRay.y);
    vec3 cellColor = vec3(.018, .04, .11) + vec3(.35, .5, .85) * shine;
    cellColor += uFlash * whiteFlash * (.5 + 2.2 * pow(sat(dot(reflectRay, uBolt)), 8.));
    color = mix(cellColor, vec3(.5, .5, .48) * (.3 + nl), gap);
  } else {
    color += uFlash * whiteFlash * cloth * (.28 + .22 * sat(dot(n, uBolt)));
  }
  // Light through the cloth when the sky flashes behind it.
  color += cloth * uFlash * whiteFlash * .12;
  gl_FragColor = vec4(air(color, -view, length(cameraPosition - vWorld)), 1.);
}
