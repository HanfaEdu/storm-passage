import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Points,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Object3D,
} from 'three'
import type { World } from '../render/world.ts'
import type { Sea } from '../ocean/spectrum.ts'
import type { Marker } from '../game/mission-runner.ts'
import type { Hazard, Kit } from './hazards.ts'
import common from '../render/common.glsl?raw'

// Everything a mission puts on the sea: buoys, checkpoint rings, rafts with
// flares, a red beacon, a lighthouse with a turning beam, and a harbour. All
// of it is a handful of low-poly meshes lit by the storm's own uniforms.

interface Look {
  tint: [number, number, number]
  glow?: number // HDR emission, picked up by the bloom
  blink?: number // blink rate in Hz; 0 = steady
  additive?: boolean
  alwaysVisible?: boolean
}

function material(world: World, look: Look) {
  return new ShaderMaterial({
    uniforms: {
      ...world,
      uTint: { value: look.tint },
      uGlow: { value: look.glow ?? 0 },
      uBlink: { value: look.blink ?? 0 },
      uFade: { value: 1 },
    },
    transparent: Boolean(look.additive),
    blending: look.additive ? AdditiveBlending : undefined,
    depthWrite: !look.additive,
    depthTest: !look.alwaysVisible,
    side: look.additive ? DoubleSide : undefined,
    vertexShader: `
      varying vec3 vWorld, vNormal;
      void main() {
        vNormal = mat3(modelMatrix) * normal;
        vWorld = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader:
      common +
      `
      uniform vec3 uTint;
      uniform float uGlow, uBlink, uFade;
      varying vec3 vWorld, vNormal;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 ray = normalize(vWorld - cameraPosition);
        float pulse = uBlink > 0. ? smoothstep(.2, .5, .5 + .5 * sin(uTime * 6.2832 * uBlink)) : 1.;
        float sky = .5 + .5 * n.y;
        vec3 color = uTint * (.05 + .32 * sky * (.4 + .6 * max(0., dot(n, uLight))))
                   + uTint * uFlash * whiteFlash * .35;
        color += uTint * uGlow * pulse;
        color = air(color, ray, length(vWorld - cameraPosition));
        ${look.additive ? 'gl_FragColor = vec4(color * uFade, 1.);' : 'gl_FragColor = vec4(color, 1.);'}
      }`,
  })
}

const red: Look['tint'] = [0.62, 0.06, 0.04]
const white: Look['tint'] = [0.7, 0.72, 0.74]
const amber: Look['tint'] = [1, 0.62, 0.22]

interface Floater {
  object: Object3D
  x: number
  z: number
  lift: number
}

/** Heights and slopes come from the same CPU sea the boat floats on. */
function settle(f: Floater, sea: Sea) {
  const { x, z } = f
  const h = sea.height(x, z)
  const sx = (sea.height(x + 1, z) - sea.height(x - 1, z)) / 2
  const sz = (sea.height(x, z + 1) - sea.height(x, z - 1)) / 2
  f.object.position.set(x, h + f.lift, z)
  f.object.rotation.set(Math.atan(sz) * 0.8, 0, -Math.atan(sx) * 0.8, 'YXZ')
}

export class MissionWorld {
  readonly group = new Group()
  private floaters: Floater[] = []
  private statics: Object3D[] = []
  private ring: Mesh
  private burst: Mesh
  private burstAge = 1
  private beam?: Mesh
  private flares: { x: number; z: number; points: Points; offset: number }[] = []
  private beacons: { mesh: Mesh }[] = []
  private hazardRings: { mesh: InstancedMesh; list: Hazard[] } | null = null
  private kitObjects: { object: Object3D; kit: Kit; floater: Floater }[] = []
  private ringClock = 0
  private readonly world: World
  private readonly shared: Record<string, ShaderMaterial>

  constructor(world: World) {
    this.world = world
    this.shared = {
      hull: material(world, { tint: red }),
      white: material(world, { tint: white }),
      lamp: material(world, { tint: amber, glow: 4, blink: 0.8 }),
      lampSteady: material(world, { tint: [1, 0.9, 0.6], glow: 6 }),
      wood: material(world, { tint: [0.34, 0.22, 0.12] }),
      stone: material(world, { tint: [0.22, 0.23, 0.25] }),
      surf: material(world, { tint: [0.85, 0.95, 1], glow: 0.5, additive: true }),
      kit: material(world, { tint: [0.95, 0.45, 0.1], glow: 0.7 }),
      ring: material(world, { tint: [1, 0.62, 0.22], glow: 2.2, blink: 1.2, additive: true, alwaysVisible: true }),
      beacon: material(world, { tint: [1, 0.12, 0.06], glow: 2.8, blink: 0.6, additive: true }),
      beam: material(world, { tint: [1, 0.92, 0.7], glow: 0.45, additive: true }),
      flare: material(world, { tint: [1, 0.2, 0.1], glow: 6, additive: true, alwaysVisible: true }),
    }
    this.ring = new Mesh(new RingGeometry(0.93, 1, 72), this.shared.ring)
    this.ring.rotation.x = -Math.PI / 2
    this.ring.renderOrder = 4
    this.ring.visible = false
    this.burst = new Mesh(new RingGeometry(0.93, 1, 72), this.shared.ring.clone())
    this.burst.rotation.x = -Math.PI / 2
    this.burst.renderOrder = 4
    this.burst.visible = false
    this.group.add(this.ring, this.burst)
    this.group.visible = false
  }

  private mesh(geometry: BufferGeometry, key: string) {
    return new Mesh(geometry, this.shared[key])
  }

  private buoy(lamp: 'lamp' | 'lampSteady') {
    const g = new Group()
    const body = this.mesh(new CylinderGeometry(0.55, 0.8, 1.4, 10), 'hull')
    body.position.y = 0.3
    const band = this.mesh(new CylinderGeometry(0.62, 0.62, 0.3, 10), 'white')
    band.position.y = 0.55
    const mast = this.mesh(new CylinderGeometry(0.08, 0.08, 2.6, 6), 'white')
    mast.position.y = 2.2
    const top = this.mesh(new ConeGeometry(0.4, 0.6, 8), 'hull')
    top.position.y = 3.8
    const light = this.mesh(new SphereGeometry(0.32, 8, 6), lamp)
    light.position.y = 3.35
    g.add(body, band, mast, top, light)
    g.scale.setScalar(2.4)
    return g
  }

  private raft() {
    const g = new Group()
    const deck = this.mesh(new BoxGeometry(3.4, 0.3, 2.6), 'wood')
    g.add(deck)
    for (const [x, z] of [
      [-1.1, -0.7],
      [1.1, 0.6],
    ]) {
      const barrel = this.mesh(new CylinderGeometry(0.32, 0.32, 0.6, 8), 'hull')
      barrel.position.set(x, 0.42, z)
      g.add(barrel)
    }
    const pole = this.mesh(new CylinderGeometry(0.05, 0.05, 2.2, 5), 'white')
    pole.position.set(0.2, 1.3, 0)
    const light = this.mesh(new SphereGeometry(0.2, 6, 5), 'lamp')
    light.position.set(0.2, 2.5, 0)
    g.add(pole, light)
    g.scale.setScalar(1.8)
    return g
  }

  private flare() {
    // A short chain of points: the head, then a fading trail below it.
    const count = 28
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3))
    geometry.setAttribute('shade', new BufferAttribute(new Float32Array(count), 1))
    const mat = new ShaderMaterial({
      uniforms: { ...this.world },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
      vertexShader: `
        attribute float shade;
        varying float vShade;
        uniform vec2 uSize;
        void main() {
          vShade = shade;
          vec4 clip = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.);
          gl_Position = clip;
          gl_PointSize = (4. + 16. * shade) * uSize.y / 900.;
        }`,
      fragmentShader: `
        varying float vShade;
        void main() {
          float r = length(gl_PointCoord - .5) * 2.;
          float a = (1. - smoothstep(.2, 1., r)) * vShade;
          gl_FragColor = vec4(vec3(1., .22, .1) * 5. * a, 1.);
        }`,
    })
    const points = new Points(geometry, mat)
    points.frustumCulled = false
    points.renderOrder = 5
    return points
  }

  /** Place the mission's objects. Call once when a mission starts. */
  setup(markers: Marker[], start: { x: number; z: number; heading: number }) {
    this.clear()
    this.group.visible = true
    const forward = { x: Math.sin(start.heading), z: -Math.cos(start.heading) }
    const starboard = { x: Math.cos(start.heading), z: Math.sin(start.heading) }
    for (const m of markers) {
      if (m.kind === 'buoy' || m.kind === 'light') {
        const obj = this.buoy(m.kind === 'light' ? 'lampSteady' : 'lamp')
        this.floaters.push({ object: obj, x: m.x, z: m.z, lift: 0.1 })
        this.group.add(obj)
      } else if (m.kind === 'raft') {
        const obj = this.raft()
        this.floaters.push({ object: obj, x: m.x, z: m.z, lift: 0.1 })
        this.group.add(obj)
        const flare = this.flare()
        this.flares.push({ x: m.x, z: m.z, points: flare, offset: this.flares.length * 5 })
        this.group.add(flare)
      } else if (m.kind === 'beacon') {
        const column = new Mesh(new CylinderGeometry(1.4, 3.2, 90, 12, 1, true), this.shared.beacon)
        column.position.set(m.x, 45, m.z)
        column.renderOrder = 3
        this.beacons.push({ mesh: column })
        this.group.add(column)
      } else if (m.kind === 'harbor') {
        this.harbor(m.x, m.z, forward, starboard)
      }
    }
  }

  /**
   * Reefs, rocks, shoals and repair kits (12C). Rocks and the surf rings are cheap meshes (one InstancedMesh each);
   * the water colour of reefs and shoals is done in the sea shader and can be left off (`tint: false`) on weak devices.
   */
  setHazards(list: Hazard[], kits: Kit[], tint: boolean) {
    this.group.visible = true
    const rocks = list.filter((h) => h.kind === 'rock')
    if (rocks.length) {
      const geometry = new IcosahedronGeometry(1, 1)
      const p = geometry.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const k = 0.78 + 0.34 * Math.abs(Math.sin(i * 12.9898 + p.getX(i) * 78.233 + p.getZ(i) * 3.7))
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k)
      }
      geometry.computeVertexNormals()
      const mesh = new InstancedMesh(geometry, this.shared.stone, rocks.length)
      const m = new Matrix4()
      const q = new Quaternion()
      rocks.forEach((h, i) => {
        q.setFromAxisAngle(new Vector3(0, 1, 0), i * 2.4)
        m.compose(new Vector3(h.x, h.radius * 0.35, h.z), q, new Vector3(h.radius, h.radius * 0.9, h.radius))
        mesh.setMatrixAt(i, m)
      })
      mesh.frustumCulled = false
      this.group.add(mesh)
      // A striped hazard buoy with a blinking lamp beside the larger rocks.
      for (const h of rocks.filter((r) => r.radius >= 4.5)) {
        const buoy = this.buoy('lamp')
        buoy.scale.setScalar(1.6)
        this.floaters.push({ object: buoy, x: h.x + h.radius + 2.5, z: h.z, lift: 0.1 })
        this.group.add(buoy)
      }
    }
    const rings = list.filter((h) => h.kind !== 'rock')
    if (rings.length) {
      const geometry = new RingGeometry(0.9, 1, 56)
      geometry.rotateX(-Math.PI / 2)
      const mesh = new InstancedMesh(geometry, this.shared.surf, rings.length)
      mesh.frustumCulled = false
      mesh.renderOrder = 3
      this.group.add(mesh)
      this.hazardRings = { mesh, list: rings }
      this.ringClock = 1
    }
    const colored = rings.slice(0, 24)
    colored.forEach((h, i) => this.world.uReefs.value[i].set(h.x, h.z, h.radius, h.kind === 'reef' ? 1 : 2))
    this.world.uReefCount.value = tint ? colored.length : 0
    for (const kit of kits) {
      const object = new Group()
      const box = this.mesh(new BoxGeometry(1.8, 1.1, 1.8), 'kit')
      const bar = this.mesh(new BoxGeometry(1.2, 0.2, 0.4), 'white')
      bar.position.y = 0.66
      const bar2 = this.mesh(new BoxGeometry(0.4, 0.2, 1.2), 'white')
      bar2.position.y = 0.66
      object.add(box, bar, bar2)
      object.scale.setScalar(1.6)
      const floater = { object, x: kit.x, z: kit.z, lift: 0.3 }
      this.floaters.push(floater)
      this.kitObjects.push({ object, kit, floater })
      this.group.add(object)
    }
  }

  private harbor(x: number, z: number, f: { x: number; z: number }, s: { x: number; z: number }) {
    const yaw = Math.atan2(f.x, f.z)
    // Two breakwaters either side of the mouth, running away from the sea.
    for (const side of [-1, 1]) {
      const wall = this.mesh(new BoxGeometry(9, 15, 90), 'stone')
      const px = x + s.x * 46 * side + f.x * 45
      const pz = z + s.z * 46 * side + f.z * 45
      wall.position.set(px, 1.5, pz)
      wall.rotation.y = yaw
      this.statics.push(wall)
      this.group.add(wall)
      const post = this.mesh(new CylinderGeometry(0.4, 0.5, 9, 6), 'white')
      post.position.set(x + s.x * 46 * side, 10, z + s.z * 46 * side)
      const lamp = this.mesh(new SphereGeometry(1.1, 8, 6), side < 0 ? 'lampSteady' : 'lamp')
      lamp.position.set(post.position.x, 15.5, post.position.z)
      this.statics.push(post, lamp)
      this.group.add(post, lamp)
    }
    // The lighthouse beside the harbour, with a turning beam.
    const tx = x + s.x * 110 + f.x * 70
    const tz = z + s.z * 110 + f.z * 70
    const tower = this.mesh(new CylinderGeometry(3.2, 5, 46, 14), 'white')
    tower.position.set(tx, 20, tz)
    const stripe = this.mesh(new CylinderGeometry(4.1, 4.4, 8, 14), 'hull')
    stripe.position.set(tx, 12, tz)
    const room = this.mesh(new CylinderGeometry(3.4, 3.4, 5, 14), 'lampSteady')
    room.position.set(tx, 45.5, tz)
    this.statics.push(tower, stripe, room)
    this.group.add(tower, stripe, room)
    // A long cone from the lamp room; it turns slowly about the tower.
    const cone = new CylinderGeometry(0.8, 70, 700, 16, 1, true)
    cone.translate(0, -350, 0)
    cone.rotateX(Math.PI / 2) // now points along +Z from the origin... then turned by yaw
    const beam = new Mesh(cone, this.shared.beam)
    beam.position.set(tx, 45.5, tz)
    beam.renderOrder = 3
    this.beam = beam
    this.group.add(beam)
  }

  /** Remove everything (mission over). */
  clear() {
    for (const o of [...this.group.children]) {
      if (o === this.ring || o === this.burst) continue
      this.group.remove(o)
      o.traverse((n) => (n as Mesh).geometry?.dispose())
    }
    this.floaters = []
    this.hazardRings = null
    this.kitObjects = []
    this.world.uReefCount.value = 0
    this.statics = []
    this.flares = []
    this.beacons = []
    this.beam = undefined
    this.lastGoal = null
    this.ring.visible = false
    this.burst.visible = false
    this.group.visible = false
  }

  private lastGoal: { x: number; z: number; radius: number } | null = null

  /** `goal` is the current placed objective, or null when there is none. */
  update(time: number, dt: number, sea: Sea, goal: { x: number; z: number; radius: number } | null) {
    if (!this.group.visible) return
    for (const f of this.floaters) settle(f, sea)
    for (const k of this.kitObjects) k.object.visible = !k.kit.taken
    // The surf rings follow the swell at the middle of each reef, a few times a second.
    this.ringClock += dt
    if (this.hazardRings && this.ringClock >= 0.3) {
      this.ringClock = 0
      const m = new Matrix4()
      this.hazardRings.list.forEach((h, i) => {
        m.makeScale(h.radius, 1, h.radius)
        m.setPosition(h.x, sea.height(h.x, h.z) + 0.35, h.z)
        this.hazardRings!.mesh.setMatrixAt(i, m)
      })
      this.hazardRings.mesh.instanceMatrix.needsUpdate = true
    }
    // Checkpoint ring over the current goal.
    const moved = this.lastGoal && (!goal || goal.x !== this.lastGoal.x || goal.z !== this.lastGoal.z)
    if (moved && this.lastGoal) {
      // The goal just reached grows into a fading ring.
      this.burst.position.set(this.lastGoal.x, 0, this.lastGoal.z)
      this.burst.userData.radius = this.lastGoal.radius
      this.burstAge = 0
    }
    this.lastGoal = goal
    if (goal && goal.radius > 0) {
      this.ring.visible = true
      this.ring.scale.setScalar(goal.radius)
      this.ring.position.set(goal.x, sea.height(goal.x, goal.z) + 0.6, goal.z)
    } else this.ring.visible = false
    if (this.burstAge < 1) {
      this.burstAge = Math.min(1, this.burstAge + dt / 0.5)
      const r = (this.burst.userData.radius as number) * (1 + this.burstAge * 0.7)
      this.burst.scale.setScalar(r)
      this.burst.position.y = sea.height(this.burst.position.x, this.burst.position.z) + 0.6
      ;(this.burst.material as ShaderMaterial).uniforms.uFade.value = 1 - this.burstAge
      this.burst.visible = true
    } else this.burst.visible = false
    // Flares: fired every 12 s, climbing for about 4 s, then drifting down.
    for (const f of this.flares) {
      const age = (time + f.offset) % 12
      const pos = f.points.geometry.getAttribute('position') as BufferAttribute
      const shade = f.points.geometry.getAttribute('shade') as BufferAttribute
      for (let i = 0; i < pos.count; i++) {
        const lag = i * 0.09
        const t = age - lag
        if (t < 0 || t > 9) {
          shade.setX(i, 0)
          continue
        }
        const up = t < 4 ? 80 * (1 - (1 - t / 4) ** 2) : 80 - (t - 4) * 5
        pos.setXYZ(i, f.x + Math.sin(t * 0.7) * 2, 3 + up, f.z)
        const fade = t < 4 ? 1 : 1 - (t - 4) / 5
        shade.setX(i, Math.max(0, fade) * (i === 0 ? 1 : 0.55 * (1 - i / pos.count)))
      }
      pos.needsUpdate = true
      shade.needsUpdate = true
    }
    if (this.beam) {
      const turn = time * 0.4
      this.beam.rotation.set(0, turn, 0)
    }
  }
}
