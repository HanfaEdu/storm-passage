// Draws the sea life of the dive scene (12C4): one InstancedMesh per kind of shape, about eight draw calls in all.
// Shapes are built from a few primitives with vertex colours; each animal only adds a tint and a size.
import {
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Object3D,
  Points,
  ShaderMaterial,
  SphereGeometry,
  type Scene,
} from 'three'
import { biotaById } from '../edu/biota.ts'
import { shapeOf, type Shape, type Spawn } from '../world/reef.ts'
import { makeSchool, stepSchool, tickHz, defaultRules, type School } from '../world/schools.ts'
import { randomStream } from '../simulation/math.ts'

type Part = { g: BufferGeometry; at?: [number, number, number]; scale?: [number, number, number]; rot?: [number, number, number]; shade: [number, number, number] }

/** Merge parts into one non-indexed geometry with a per-vertex `shade` (multiplied by the animal's tint). */
function build(parts: Part[]) {
  const pos: number[] = []
  const nor: number[] = []
  const shade: number[] = []
  const m = new Matrix4()
  const o = new Object3D()
  for (const p of parts) {
    o.position.set(...(p.at ?? [0, 0, 0]))
    o.rotation.set(...(p.rot ?? [0, 0, 0]))
    o.scale.set(...(p.scale ?? [1, 1, 1]))
    o.updateMatrix()
    m.copy(o.matrix)
    const g = p.g.index ? p.g.toNonIndexed() : p.g.clone()
    g.applyMatrix4(m)
    g.computeVertexNormals()
    const a = g.getAttribute('position')
    const n = g.getAttribute('normal')
    for (let i = 0; i < a.count; i++) {
      pos.push(a.getX(i), a.getY(i), a.getZ(i))
      nor.push(n.getX(i), n.getY(i), n.getZ(i))
      shade.push(...p.shade)
    }
    g.dispose()
    p.g.dispose()
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  g.setAttribute('shade', new Float32BufferAttribute(shade, 3))
  return g
}

const sph = (w = 8, h = 6) => new SphereGeometry(1, w, h)
const cone = (r = 1, h = 1, s = 5) => new ConeGeometry(r, h, s, 1)

function geometries(): Record<Exclude<Shape, 'plankton' | 'paus'>, BufferGeometry> {
  const white: [number, number, number] = [1, 1, 1]
  const belly: [number, number, number] = [0.85, 0.85, 0.8]
  const dark: [number, number, number] = [0.45, 0.45, 0.5]
  // Fish: long axis is +z (nose) / -z (tail). Tail and body share the wobble.
  const ikan = build([
    { g: sph(8, 6), scale: [0.22, 0.3, 0.55], shade: white },
    { g: cone(0.28, 0.45, 4), at: [0, 0, -0.62], rot: [-Math.PI / 2, 0, 0], shade: dark },
    { g: cone(0.15, 0.3, 4), at: [0, 0.3, -0.1], rot: [0, 0, 0], shade: dark },
  ])
  const karang = build([
    { g: cone(0.5, 1.6, 5), at: [0, 0.8, 0], shade: white },
    { g: cone(0.3, 1.1, 5), at: [0.5, 0.6, 0.2], rot: [0, 0, -0.5], shade: belly },
    { g: cone(0.3, 1.0, 5), at: [-0.45, 0.55, -0.2], rot: [0, 0, 0.5], shade: belly },
    { g: cone(0.25, 0.9, 5), at: [0.1, 0.5, 0.5], rot: [0.5, 0, 0], shade: white },
    { g: cone(0.25, 0.8, 5), at: [-0.1, 0.45, -0.55], rot: [-0.5, 0, 0], shade: white },
  ])
  const dasar = build([
    { g: sph(7, 5), scale: [0.5, 0.22, 0.5], at: [0, 0.2, 0], shade: white },
    ...[0, 1, 2, 3, 4].map((i) => ({ g: cone(0.12, 0.6, 4), at: [Math.sin((i * 2 * Math.PI) / 5) * 0.5, 0.18, Math.cos((i * 2 * Math.PI) / 5) * 0.5] as [number, number, number], rot: [Math.PI / 2, 0, -((i * 2 * Math.PI) / 5)] as [number, number, number], shade: belly })),
  ])
  const lamun = build([
    { g: cone(0.06, 1.4, 3), at: [0, 0.7, 0], shade: white },
    { g: cone(0.06, 1.1, 3), at: [0.15, 0.55, 0.05], rot: [0, 0, -0.25], shade: belly },
    { g: cone(0.06, 1.2, 3), at: [-0.12, 0.6, -0.08], rot: [0, 0, 0.25], shade: belly },
  ])
  const penyu = build([
    { g: sph(8, 6), scale: [0.55, 0.2, 0.7], shade: white },
    { g: sph(6, 5), scale: [0.16, 0.14, 0.2], at: [0, 0, 0.8], shade: belly },
    { g: sph(5, 4), scale: [0.5, 0.05, 0.16], at: [0.62, 0, 0.3], rot: [0, 0.6, 0], shade: dark },
    { g: sph(5, 4), scale: [0.5, 0.05, 0.16], at: [-0.62, 0, 0.3], rot: [0, -0.6, 0], shade: dark },
    { g: sph(5, 4), scale: [0.3, 0.05, 0.12], at: [0.4, 0, -0.6], rot: [0, -0.4, 0], shade: dark },
    { g: sph(5, 4), scale: [0.3, 0.05, 0.12], at: [-0.4, 0, -0.6], rot: [0, 0.4, 0], shade: dark },
  ])
  const pari = build([
    { g: sph(8, 4), scale: [1.6, 0.12, 0.9], shade: white },
    { g: cone(0.04, 1.8, 3), at: [0, 0, -1.4], rot: [-Math.PI / 2, 0, 0], shade: dark },
  ])
  const ubur = build([
    { g: new SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), scale: [0.8, 0.6, 0.8], at: [0, 0.2, 0], shade: white },
    ...[0, 1, 2, 3].map((i) => ({ g: cone(0.05, 1.8, 3), at: [Math.sin(i * 1.57) * 0.4, -0.8, Math.cos(i * 1.57) * 0.4] as [number, number, number], rot: [Math.PI, 0, 0] as [number, number, number], shade: belly })),
  ])
  const sefalopoda = build([
    { g: sph(7, 5), scale: [0.35, 0.4, 0.5], shade: white },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ g: cone(0.07, 0.9, 3), at: [Math.sin(i * 1.05) * 0.25, -0.1, -0.6 - Math.cos(i * 1.05) * 0.1] as [number, number, number], rot: [-Math.PI / 2, 0, 0] as [number, number, number], shade: belly })),
  ])
  const mamalia = build([
    { g: sph(10, 7), scale: [0.5, 0.5, 1.8], shade: white },
    { g: sph(6, 5), scale: [1.0, 0.07, 0.35], at: [0, 0.05, -1.9], shade: dark },
    { g: cone(0.18, 0.5, 4), at: [0, 0.65, -0.1], shade: dark },
    { g: sph(5, 4), scale: [0.6, 0.05, 0.2], at: [0.5, -0.25, 0.5], rot: [0, 0.5, 0.3], shade: dark },
    { g: sph(5, 4), scale: [0.6, 0.05, 0.2], at: [-0.5, -0.25, 0.5], rot: [0, -0.5, -0.3], shade: dark },
  ])
  return { karang, dasar, lamun, ikan, penyu, pari, ubur, sefalopoda, mamalia }
}

/** Colour (0..1) and size (metres, multiplies the unit shape) of every animal. Colours are invented for readability. */
const look: Record<string, { color: [number, number, number]; size: number; speed: number }> = {
  karang: { color: [0.85, 0.35, 0.4], size: 1.3, speed: 0 },
  anemon: { color: [0.9, 0.55, 0.7], size: 0.45, speed: 0 },
  kima: { color: [0.35, 0.6, 0.55], size: 0.7, speed: 0 },
  'bintang-laut': { color: [0.95, 0.45, 0.25], size: 0.6, speed: 0 },
  'bulu-babi': { color: [0.2, 0.15, 0.3], size: 0.45, speed: 0 },
  kepiting: { color: [0.85, 0.35, 0.25], size: 0.35, speed: 0.1 },
  lamun: { color: [0.25, 0.7, 0.35], size: 1, speed: 0 },
  alga: { color: [0.5, 0.45, 0.2], size: 0.8, speed: 0 },
  gurita: { color: [0.75, 0.4, 0.35], size: 0.9, speed: 0.4 },
  'cumi-cumi': { color: [0.9, 0.75, 0.75], size: 0.8, speed: 1.2 },
  'ubur-ubur': { color: [0.85, 0.8, 0.95], size: 1.1, speed: 0.4 },
  'ikan-badut': { color: [1, 0.5, 0.1], size: 0.7, speed: 0.8 },
  'ikan-kakatua': { color: [0.2, 0.6, 0.75], size: 1.5, speed: 1.2 },
  'kuda-laut': { color: [0.95, 0.8, 0.3], size: 0.6, speed: 0.1 },
  'ikan-napoleon': { color: [0.3, 0.65, 0.6], size: 3.2, speed: 0.9 },
  'hiu-paus': { color: [0.3, 0.4, 0.55], size: 14, speed: 1.4 },
  'pari-manta': { color: [0.25, 0.3, 0.4], size: 2.4, speed: 1.4 },
  'ikan-lentera': { color: [0.2, 0.3, 0.45], size: 0.5, speed: 1 },
  'penyu-hijau': { color: [0.35, 0.55, 0.3], size: 1.2, speed: 0.9 },
  'penyu-sisik': { color: [0.6, 0.45, 0.25], size: 1.0, speed: 0.9 },
  'lumba-lumba': { color: [0.55, 0.62, 0.7], size: 1.2, speed: 3 },
  dugong: { color: [0.55, 0.5, 0.45], size: 1.6, speed: 0.7 },
}
export const lookOf = (id: string) => look[id] ?? { color: [0.8, 0.8, 0.8], size: 1, speed: 0 }

const vertex = `
  attribute vec3 shade;
  attribute vec3 tint;
  attribute vec2 motion; // phase, wobble amount
  attribute float glow; // 13F: lantern fish shine (0 = not at all)
  uniform float uTime;
  uniform float uSwim;
  varying vec3 vWorld, vNormal, vColor, vLocal;
  varying float vGlow;
  void main() {
    vec3 p = position;
    vLocal = position;
    vGlow = glow;
    // Tail and edge wobble: grows away from the middle along z (fish), x (wings), y (bells).
    float w = motion.y;
    p.x += sin(uTime * 7. + motion.x + p.z * 4.) * 0.08 * w * max(0., -p.z);
    p.y += sin(uTime * 2. + motion.x + abs(p.x) * 2.) * 0.12 * w * uSwim * abs(p.x);
    vec4 world = modelMatrix * instanceMatrix * vec4(p, 1.);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vColor = shade * tint;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`

const fragment = (fogChunk: string) => `
  varying vec3 vNormal, vColor, vLocal;
  varying float vGlow;
  ${fogChunk}
  void main() {
    float lit = .4 + .6 * max(dot(normalize(vNormal), normalize(vec3(.2, 1., .3))), 0.);
    vec3 col = vColor * lit;
    // 13F: a row of light organs along the belly, and a faint glow all over; it is added after the light, so it shines in the dark.
    float organs = step(.62, fract(vLocal.z * 8.)) * (1. - smoothstep(-.05, .12, vLocal.y + .12));
    col += vGlow * (vec3(.1, .35, .4) * .5 + vec3(.5, 1., .9) * organs * 1.4);
    gl_FragColor = vec4(fogged(col), 1.);
  }`

interface Entity {
  spawn: Spawn
  shape: Exclude<Shape, 'plankton' | 'paus'>
  /** First instance in the shape's mesh and how many. */
  first: number
  count: number
  school: School | null
  /** The group's centre now (for the camera and the census). */
  x: number
  y: number
  z: number
  phase: number
  /** Seconds left of being scared. */
  scared: number
  tint: [number, number, number]
}

const capacity = 200

export class BiotaView {
  private meshes = new Map<string, InstancedMesh>()
  private entities: Entity[] = []
  private tick = 0
  private clouds: Points | null = null
  private cloudMaterial: ShaderMaterial
  private o = new Object3D()
  private geo = geometries()
  private material: ShaderMaterial
  private tints = new Map<string, InstancedBufferAttribute>()
  private motions = new Map<string, InstancedBufferAttribute>()
  private glows = new Map<string, InstancedBufferAttribute>()

  constructor(private scene: Scene, uniforms: Record<string, { value: unknown }>, fogChunk: string) {
    this.material = new ShaderMaterial({ uniforms: { ...uniforms, uSwim: { value: 1 } }, vertexShader: vertex, fragmentShader: fragment(fogChunk), side: DoubleSide })
    this.cloudMaterial = new ShaderMaterial({
      uniforms,
      vertexShader: `uniform float uTime; varying vec3 vWorld; void main(){ vec3 p = position; p.y += sin(uTime*.6 + p.x*.7)*.4; vec4 w = modelMatrix*vec4(p,1.); vWorld=w.xyz;
        vec4 m = viewMatrix*w; gl_Position = projectionMatrix*m; gl_PointSize = clamp(90./-m.z, 1., 6.); }`,
      fragmentShader: `${fogChunk} void main(){ gl_FragColor = vec4(fogged(vec3(.35,.8,.45)), .6); }`,
      transparent: true,
      depthWrite: false,
    })
    for (const key of Object.keys(this.geo) as (keyof typeof this.geo)[]) {
      const g = this.geo[key]
      const mesh = new InstancedMesh(g, this.material, capacity)
      mesh.count = 0
      mesh.frustumCulled = false
      const tint = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
      const motion = new InstancedBufferAttribute(new Float32Array(capacity * 2), 2)
      g.setAttribute('tint', tint)
      g.setAttribute('motion', motion)
      const glow = new InstancedBufferAttribute(new Float32Array(capacity), 1)
      g.setAttribute('glow', glow)
      this.glows.set(key, glow)
      this.tints.set(key, tint)
      this.motions.set(key, motion)
      this.meshes.set(key, mesh)
      scene.add(mesh)
    }
  }

  /** Fish in a school and how many entities, for the tests and the quality report. */
  get entityCount() {
    return this.entities.length
  }

  /**
   * Replace what is shown with `spawns`. `fishPerSchool` caps schools (potato 20, saving 30, high 50),
   * `bleach` returns the tint of a coral on a bleached reef.
   */
  set(spawns: Spawn[], seed: number, fishCap: number, depthAt: (x: number, z: number) => number) {
    const used = new Map<string, number>()
    const rand = randomStream(seed)
    this.entities = []
    const clouds: number[] = []
    for (const s of spawns) {
      const shape = shapeOf[s.id]
      if (!shape || shape === 'paus') continue
      if (shape === 'plankton') {
        for (let i = 0; i < s.n; i++) clouds.push(s.x + (rand() - 0.5) * s.radius * 2, s.y + (rand() - 0.5) * 3, s.z + (rand() - 0.5) * s.radius * 2)
        continue
      }
      const n = shape === 'ikan' ? Math.min(s.n, fishCap) : s.n
      const have = used.get(shape) ?? 0
      if (have + n > capacity) continue
      const look = lookOf(s.id)
      const bleached = s.patch?.health === 'memutih' && (s.id === 'karang' || s.id === 'anemon')
      const color = bleached ? ([0.95, 0.92, 0.85] as [number, number, number]) : look.color
      const e: Entity = {
        spawn: s,
        shape,
        first: have,
        count: n,
        school: n > 1 && shape === 'ikan' ? makeSchool(Math.floor(s.x * 7 + s.z * 13) | 1, n, { x: s.x, y: s.y, z: s.z }, Math.max(6, s.radius)) : null,
        x: s.x,
        y: s.y,
        z: s.z,
        phase: rand() * 6.28,
        scared: 0,
        tint: color,
      }
      used.set(shape, have + n)
      this.entities.push(e)
      const tint = this.tints.get(shape)!
      const motion = this.motions.get(shape)!
      const glow = this.glows.get(shape)!
      for (let i = 0; i < n; i++) {
        const k = (have + i) * 3
        const v = 0.9 + 0.2 * rand()
        tint.array[k] = color[0] * v
        tint.array[k + 1] = color[1] * v
        tint.array[k + 2] = color[2] * v
        glow.array[have + i] = s.glow ?? 0
        motion.array[(have + i) * 2] = rand() * 6.28
        motion.array[(have + i) * 2 + 1] = shape === 'ikan' || shape === 'pari' || shape === 'ubur' ? 1 : 0
      }
    }
    for (const [shape, mesh] of this.meshes) {
      mesh.count = used.get(shape) ?? 0
      this.tints.get(shape)!.needsUpdate = true
      this.motions.get(shape)!.needsUpdate = true
      this.glows.get(shape)!.needsUpdate = true
      mesh.instanceMatrix.needsUpdate = true
    }
    if (this.clouds) {
      this.scene.remove(this.clouds)
      this.clouds.geometry.dispose()
      this.clouds = null
    }
    if (clouds.length) {
      const g = new BufferGeometry()
      g.setAttribute('position', new Float32BufferAttribute(clouds, 3))
      this.clouds = new Points(g, this.cloudMaterial)
      this.clouds.frustumCulled = false
      this.scene.add(this.clouds)
    }
    void depthAt
  }

  /** Scare every animal within 14 m of the boat (it came too fast and too close). */
  scare(x: number, y: number, z: number) {
    for (const e of this.entities) if (Math.hypot(e.x - x, e.y - y, e.z - z) < 14 && lookOf(e.spawn.id).speed > 0) e.scared = 6
  }

  /** Animals near the boat with their distance: the camera and the census read this. */
  nearby(x: number, y: number, z: number, range: number) {
    const out: { id: string; x: number; y: number; z: number; distance: number; scared: boolean; patch?: Spawn['patch']; n: number }[] = []
    for (const e of this.entities) {
      const d = Math.hypot(e.x - x, e.y - y, e.z - z)
      if (d <= range) out.push({ id: e.spawn.id, x: e.x, y: e.y, z: e.z, distance: d, scared: e.scared > 0, patch: e.spawn.patch, n: e.count })
    }
    return out.sort((a, b) => a.distance - b.distance)
  }

  /** Step motion: schools at 10 Hz, the rest every frame; then write the instance matrices. */
  update(dt: number, time: number, boat: { x: number; y: number; z: number }, floorAt: (x: number, z: number) => number) {
    this.material.uniforms.uTime.value = time
    this.tick += dt
    const ticks = Math.floor(this.tick * tickHz)
    this.tick -= ticks / tickHz
    for (const e of this.entities) {
      if (e.scared > 0) e.scared = Math.max(0, e.scared - dt)
      const look = lookOf(e.spawn.id)
      if (e.school) {
        const threat = e.scared > 0 ? boat : null
        for (let i = 0; i < Math.min(ticks, 3); i++) stepSchool(e.school, 1 / tickHz, { ...defaultRules, floorAt, maxSpeed: 1.2 + look.speed }, threat)
        let sx = 0, sy = 0, sz = 0
        for (let i = 0; i < e.school.n; i++) { sx += e.school.pos[i * 3]; sy += e.school.pos[i * 3 + 1]; sz += e.school.pos[i * 3 + 2] }
        e.x = sx / e.school.n; e.y = sy / e.school.n; e.z = sz / e.school.n
      } else if (look.speed > 0) {
        // One animal wandering slowly in a circle around where it spawned; it swims away from the boat when scared.
        const r = Math.max(2, e.spawn.radius)
        const a = e.phase + (time * look.speed) / r
        let tx = e.spawn.x + Math.cos(a) * r
        let tz = e.spawn.z + Math.sin(a) * r
        if (e.scared > 0) {
          const ax = tx - boat.x, az = tz - boat.z
          const l = Math.hypot(ax, az) || 1
          tx += (ax / l) * 25; tz += (az / l) * 25
        }
        e.x += (tx - e.x) * Math.min(1, dt * 0.8)
        e.z += (tz - e.z) * Math.min(1, dt * 0.8)
        e.y = Math.min(-1.2, Math.max(-floorAt(e.x, e.z) + 0.5, e.y + Math.sin(time * 0.3 + e.phase) * dt * 0.2))
      }
    }
    // The matrices.
    const o = this.o
    for (const e of this.entities) {
      const mesh = this.meshes.get(e.shape)!
      const look = lookOf(e.spawn.id)
      for (let i = 0; i < e.count; i++) {
        let x = e.x, y = e.y, z = e.z, yaw = e.phase
        if (e.school) {
          x = e.school.pos[i * 3]; y = e.school.pos[i * 3 + 1]; z = e.school.pos[i * 3 + 2]
          yaw = Math.atan2(e.school.vel[i * 3], e.school.vel[i * 3 + 2])
        } else if (e.count > 1) {
          // Groups of non-fish (squid, dolphins, plants) spread around their centre.
          const a = i * 2.4 + e.phase
          x += Math.cos(a) * (1.5 + i)
          z += Math.sin(a) * (1.5 + i)
          yaw = e.phase + i
        } else if (look.speed > 0) {
          const a = e.phase + (time * look.speed) / Math.max(2, e.spawn.radius)
          yaw = Math.atan2(-Math.sin(a), Math.cos(a))
        }
        o.position.set(x, y, z)
        o.rotation.set(0, yaw, 0)
        const s = look.size * (e.shape === 'ikan' || e.shape === 'karang' ? 1 : 1)
        o.scale.setScalar(s)
        o.updateMatrix()
        mesh.setMatrixAt(e.first + i, o.matrix)
      }
    }
    for (const mesh of this.meshes.values()) mesh.instanceMatrix.needsUpdate = true
  }

  dispose() {
    for (const mesh of this.meshes.values()) {
      this.scene.remove(mesh)
      mesh.dispose()
    }
    for (const g of Object.values(this.geo)) g.dispose()
    this.material.dispose()
    this.cloudMaterial.dispose()
    this.clouds?.geometry.dispose()
    void biotaById
  }
}
