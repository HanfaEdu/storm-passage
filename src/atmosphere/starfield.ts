import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineSegments,
  Matrix3,
  Points,
  ShaderMaterial,
} from 'three'
import type { World } from '../render/world.ts'
import { brightness, celestial, faintStars, lines, observer, siderealTime, skyMatrix, starById, stars } from './stars.ts'

const RADIUS = 40

// Stars and constellation lines sit on the same dome as the sky, follow the camera's
// rotation only, and are rotated on the GPU by one matrix, so a frame costs one uniform.
const vertex = `
  uniform mat3 uSky3;
  uniform float uCalm, uScale;
  attribute float aBright;
  attribute float aWarm;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vec3 d = uSky3 * position;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * d * ${RADIUS.toFixed(1)}, 1.);
    // Nearer the horizon the air dims a star; below it the sea hides it.
    float air = smoothstep(-.02, .22, d.y);
    vAlpha = aBright * air * smoothstep(.35, .95, uCalm);
    vColor = mix(vec3(.74,.84,1.), vec3(1.,.78,.55), aWarm);
    gl_PointSize = (2.4 + 6. * aBright) * uScale;
  }`

const material = (world: World, kind: 'points' | 'lines', scale: number) =>
  new ShaderMaterial({
    uniforms: { uSky3: { value: new Matrix3() }, uCalm: world.uCalm, uScale: { value: scale } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: vertex,
    fragmentShader:
      kind === 'points'
        ? `varying float vAlpha; varying vec3 vColor;
           void main() {
             float r = length(gl_PointCoord - .5) * 2.;
             float a = 1. - smoothstep(.0, 1., r);
             // A hot core and a soft halo, so even a small star reads on a phone.
             gl_FragColor = vec4(vColor, min(1., (a * a + .9 * a * a * a * a * a) * vAlpha * 1.6));
           }`
        : `varying float vAlpha; varying vec3 vColor;
           void main() { gl_FragColor = vec4(vec3(.45,.65,1.), .2 * vAlpha); }`,
  })

/**
 * The night sky: `faint` decorative stars, the real bright ones, and faint lines for
 * Rasi Pari and Waluku. Nothing is drawn until `world.uCalm` rises.
 */
export function makeStarfield(world: World, options: { faint: number; pixelScale: number }) {
  const group = new Group()
  group.frustumCulled = false

  const positions: number[] = []
  const bright: number[] = []
  const warm: number[] = []
  for (const s of stars) {
    const c = celestial(s.ra, s.dec)
    positions.push(c.x, c.y, c.z)
    bright.push(brightness(s.mag))
    warm.push(s.warm ? 1 : 0)
  }
  for (const f of faintStars(options.faint)) {
    const c = celestial(f.ra, f.dec)
    positions.push(c.x, c.y, c.z)
    bright.push(brightness(f.mag) * 0.7)
    warm.push(0)
  }
  const pointGeometry = new BufferGeometry()
  pointGeometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  pointGeometry.setAttribute('aBright', new Float32BufferAttribute(bright, 1))
  pointGeometry.setAttribute('aWarm', new Float32BufferAttribute(warm, 1))
  const points = new Points(pointGeometry, material(world, 'points', options.pixelScale))

  const linePositions: number[] = []
  const lineBright: number[] = []
  for (const [a, b] of lines) {
    for (const id of [a, b]) {
      const s = starById.get(id)!
      const c = celestial(s.ra, s.dec)
      linePositions.push(c.x, c.y, c.z)
      lineBright.push(1)
    }
  }
  const lineGeometry = new BufferGeometry()
  lineGeometry.setAttribute('position', new Float32BufferAttribute(linePositions, 3))
  lineGeometry.setAttribute('aBright', new Float32BufferAttribute(lineBright, 1))
  lineGeometry.setAttribute('aWarm', new Float32BufferAttribute(new Array(lineBright.length).fill(0), 1))
  const lineMesh = new LineSegments(lineGeometry, material(world, 'lines', 1))

  for (const mesh of [points, lineMesh]) {
    mesh.frustumCulled = false
    mesh.renderOrder = -9
    group.add(mesh)
  }

  const matrices = [points.material, lineMesh.material]
  return {
    group,
    /** Turn the sky to this local sidereal time, and show or hide it as the sky clears. */
    update(playSeconds: number, calm: number, pixelRatio = 1) {
      group.visible = calm > 0.3
      if (!group.visible) return
      points.material.uniforms.uScale.value = pixelRatio
      const m = skyMatrix(siderealTime(playSeconds), observer.latitude)
      for (const material of matrices) (material.uniforms.uSky3.value as Matrix3).set(...(m as [number, number, number, number, number, number, number, number, number]))
    },
    dispose() {
      pointGeometry.dispose()
      lineGeometry.dispose()
      for (const material of matrices) material.dispose()
    },
  }
}
