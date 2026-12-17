// Schools of fish (12C4): three boid rules (separation, alignment, cohesion) plus a pull to the school's home
// and a fright from the boat. Pure and seeded so that tests are repeatable; the game steps it 10 times a second.
import { randomStream } from '../simulation/math.ts'

export interface School {
  n: number
  /** x,y,z per fish. */
  pos: Float32Array
  vel: Float32Array
  home: { x: number; y: number; z: number; radius: number }
}

export const tickHz = 10

export function makeSchool(seed: number, n: number, home: { x: number; y: number; z: number }, radius = 14): School {
  const rand = randomStream(seed)
  const pos = new Float32Array(n * 3)
  const vel = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2
    const r = Math.sqrt(rand()) * radius * 0.6
    pos[i * 3] = home.x + Math.cos(a) * r
    pos[i * 3 + 1] = home.y + (rand() - 0.5) * 4
    pos[i * 3 + 2] = home.z + Math.sin(a) * r
    const h = rand() * Math.PI * 2
    vel[i * 3] = Math.cos(h) * 1.2
    vel[i * 3 + 2] = Math.sin(h) * 1.2
  }
  return { n, pos, vel, home: { ...home, radius } }
}

export interface Threat {
  x: number
  y: number
  z: number
}

export interface SchoolRules {
  maxSpeed: number
  /** Metres within which fish push each other away. */
  separation: number
  neighbour: number
  /** The bottom and the surface: y is kept between them. */
  floorAt?: (x: number, z: number) => number
  top?: number
  fright?: number
}

export const defaultRules: SchoolRules = { maxSpeed: 3.2, separation: 1.6, neighbour: 7, top: -1.5, fright: 12 }

/** One step of `dt` seconds. Allocation free apart from the loop variables. */
export function stepSchool(s: School, dt: number, rules: SchoolRules = defaultRules, threat?: Threat | null) {
  const { n, pos, vel, home } = s
  const fright = rules.fright ?? 12
  for (let i = 0; i < n; i++) {
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2]
    let sx = 0, sy = 0, sz = 0
    let ax = 0, ay = 0, az = 0
    let cx = 0, cy = 0, cz = 0
    let count = 0
    for (let j = 0; j < n; j++) {
      if (j === i) continue
      const dx = pos[j * 3] - px, dy = pos[j * 3 + 1] - py, dz = pos[j * 3 + 2] - pz
      const d2 = dx * dx + dy * dy + dz * dz
      if (d2 > rules.neighbour * rules.neighbour) continue
      count++
      ax += vel[j * 3]; ay += vel[j * 3 + 1]; az += vel[j * 3 + 2]
      cx += dx; cy += dy; cz += dz
      if (d2 < rules.separation * rules.separation && d2 > 1e-6) {
        const k = 1 / d2
        sx -= dx * k; sy -= dy * k; sz -= dz * k
      }
    }
    let fx = sx * 4, fy = sy * 4, fz = sz * 4
    if (count > 0) {
      fx += (ax / count - vel[i * 3]) * 0.8 + (cx / count) * 0.35
      fy += (ay / count - vel[i * 3 + 1]) * 0.8 + (cy / count) * 0.35
      fz += (az / count - vel[i * 3 + 2]) * 0.8 + (cz / count) * 0.35
    }
    // Stay near home: the pull grows with the distance past the home radius.
    const hx = home.x - px, hy = home.y - py, hz = home.z - pz
    const hd = Math.hypot(hx, hy, hz)
    if (hd > home.radius * 0.5) {
      const pull = (hd - home.radius * 0.5) / home.radius
      fx += (hx / hd) * pull * 2.4; fy += (hy / hd) * pull * 2.4; fz += (hz / hd) * pull * 2.4
    }
    if (threat) {
      const tx = px - threat.x, ty = py - threat.y, tz = pz - threat.z
      const td = Math.hypot(tx, ty, tz)
      if (td < fright && td > 1e-6) {
        const push = (1 - td / fright) * 9
        fx += (tx / td) * push; fy += (ty / td) * push * 0.4; fz += (tz / td) * push
      }
    }
    let vx = vel[i * 3] + fx * dt, vy = vel[i * 3 + 1] + fy * dt, vz = vel[i * 3 + 2] + fz * dt
    const sp = Math.hypot(vx, vy, vz)
    const max = threat ? rules.maxSpeed * 1.6 : rules.maxSpeed
    if (sp > max) { vx *= max / sp; vy *= max / sp; vz *= max / sp }
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz
    let nx = px + vx * dt, ny = py + vy * dt, nz = pz + vz * dt
    const floor = rules.floorAt ? rules.floorAt(nx, nz) : null
    if (floor !== null && ny < -floor + 1) { ny = -floor + 1; vel[i * 3 + 1] = Math.max(0, vy) }
    if (rules.top !== undefined && ny > rules.top) { ny = rules.top; vel[i * 3 + 1] = Math.min(0, vy) }
    pos[i * 3] = nx; pos[i * 3 + 1] = ny; pos[i * 3 + 2] = nz
  }
}

/** Mean position and the largest distance of any fish from it. */
export function spread(s: School) {
  let x = 0, y = 0, z = 0
  for (let i = 0; i < s.n; i++) { x += s.pos[i * 3]; y += s.pos[i * 3 + 1]; z += s.pos[i * 3 + 2] }
  x /= s.n; y /= s.n; z /= s.n
  let r = 0
  for (let i = 0; i < s.n; i++) r = Math.max(r, Math.hypot(s.pos[i * 3] - x, s.pos[i * 3 + 1] - y, s.pos[i * 3 + 2] - z))
  return { x, y, z, r }
}
