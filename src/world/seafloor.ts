// The sea floor (12C3): a simple, believable shape that sonar and the ROV read. Pure functions of position and a
// seed. The world is a simplified model: depths are in metres but distances are squeezed so the shelf, the slope,
// the trench and a seamount all lie within a few kilometres. The guide says so ("skala diperkecil").
import { randomStream } from '../simulation/math.ts'

/** Speed of sound in sea water, m/s (about 1500). */
export const soundSpeed = 1500

export type Landform = 'shelf' | 'slope' | 'plain' | 'trench' | 'seamount'

export interface Floor {
  seed: number
  /** Unit direction (x, z) from the shallows towards the deep. */
  dx: number
  dz: number
  /** Where the shelf ends along that direction, metres from the origin. */
  shelfEnd: number
  seamount: { x: number; z: number; radius: number }
  trench: { u: number; width: number }
  /** 12F: where the shelf begins (the boat's start in a mission); 0, 0 in free roam. */
  ox: number
  oz: number
  /** 13-0: mission reef plots. The floor rises to a lit shelf of 8-15 m round each one (see `reefShelf`). */
  reefs: ReefSite[]
}

/** A mission reef plot as the floor needs it (the same shape as a `Patch`). */
export interface ReefSite {
  x: number
  z: number
  radius: number
  health: 'sehat' | 'memutih'
}

/** Depth of the reef shelf, metres: living coral needs light, so it grows in shallow water (healthy 10 m, bleached 13 m). */
export const reefDepth = { sehat: 10, memutih: 13 } as const
/** Metres beyond the plot's edge over which the floor climbs from its natural depth to the shelf. */
export const reefFringe = 40

export const shelfDepth = 38
export const plainDepth = 1900
export const trenchExtra = 2600
export const seamountPeak = 45

export function makeFloor(
  seed: number,
  heading = 0,
  origin: { x: number; z: number } = { x: 0, z: 0 },
  options: { reefs?: readonly ReefSite[] } = {},
): Floor {
  const rand = randomStream(seed * 31 + 7)
  // The deep lies roughly ahead of the starting heading, a little to one side.
  const angle = heading + (rand() - 0.5) * 0.8
  const dx = Math.sin(angle)
  const dz = -Math.cos(angle)
  const shelfEnd = 600 + rand() * 200
  const u = shelfEnd + 1100 + rand() * 300
  const px = -dz
  const pz = dx
  const side = (rand() - 0.5) * 600
  return {
    seed,
    dx,
    dz,
    shelfEnd,
    trench: { u, width: 140 },
    // The seamount stands on the plain between the slope and the trench.
    seamount: { x: origin.x + dx * (shelfEnd + 700) + px * side, z: origin.z + dz * (shelfEnd + 700) + pz * side, radius: 260 },
    ox: origin.x,
    oz: origin.z,
    reefs: (options.reefs ?? []).map((r) => ({ x: r.x, z: r.z, radius: r.radius, health: r.health })),
  }
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Distance along the shelf-to-deep direction. */
export const along = (f: Floor, x: number, z: number) => (x - f.ox) * f.dx + (z - f.oz) * f.dz

/**
 * The floor under a mission reef plot (13-0): inside the plot it lies at `reefDepth` (with a gentle ripple of under a
 * metre), and over `reefFringe` metres beyond the edge it blends into the natural depth, so the slope is smooth.
 */
export function reefShelf(f: Floor, x: number, z: number, natural: number): number {
  let d = natural
  for (const r of f.reefs) {
    const away = Math.hypot(x - r.x, z - r.z)
    if (away >= r.radius + reefFringe) continue
    const keep = smooth(r.radius, r.radius + reefFringe, away)
    const shelf = reefDepth[r.health] + 0.7 * Math.sin(x * 0.09 + z * 0.07)
    d = d * keep + shelf * (1 - keep)
  }
  return d
}

/** Depth of the sea floor below the surface, metres (positive). */
export function depthAt(f: Floor, x: number, z: number): number {
  const u = along(f, x, z)
  // A gentle roll on the shelf, so a profile is not a straight line.
  const roll = 5 * Math.sin(u * 0.011 + f.seed) + 3 * Math.sin(u * 0.037 + x * 0.003)
  const slope = smooth(f.shelfEnd, f.shelfEnd + 500, u)
  let d = shelfDepth + roll * (1 - slope) + slope * (plainDepth - shelfDepth)
  // The trench: a deep, narrow groove across the plain.
  const t = (u - f.trench.u) / f.trench.width
  d += trenchExtra * Math.exp(-t * t)
  // The seamount: a smooth cone rising from the plain.
  const r = Math.hypot(x - f.seamount.x, z - f.seamount.z) / f.seamount.radius
  if (r < 1) d = Math.min(d, seamountPeak + (d - seamountPeak) * smooth(0, 1, r))
  return Math.max(2, reefShelf(f, x, z, d))
}

export function landformAt(f: Floor, x: number, z: number): Landform {
  const u = along(f, x, z)
  const r = Math.hypot(x - f.seamount.x, z - f.seamount.z)
  if (r < f.seamount.radius * 0.7) return 'seamount'
  if (Math.abs(u - f.trench.u) < f.trench.width * 1.2) return 'trench'
  if (u < f.shelfEnd) return 'shelf'
  if (u < f.shelfEnd + 500) return 'slope'
  return 'plain'
}

/** Seconds for a ping to go down and come back: 2 x depth / speed of sound. */
export const echoTime = (depth: number) => (2 * depth) / soundSpeed
/** What a student works out from the echo: depth = speed x time / 2. */
export const depthFromEcho = (seconds: number) => (soundSpeed * seconds) / 2

/** Water pressure in atmospheres: 1 at the surface, about 1 more for every 10 m. */
export const pressureAtm = (depth: number) => 1 + Math.max(0, depth) / 10

export type LightZone = 'terang' | 'senja' | 'gelap'
/** Sunlit above 200 m, twilight to 1000 m, dark below. */
export function lightZone(depth: number): LightZone {
  return depth < 200 ? 'terang' : depth < 1000 ? 'senja' : 'gelap'
}

/** How much of each colour is left at a depth, 0..1 (red goes first, blue lasts). */
export function colorsAt(depth: number) {
  const k = Math.max(0, depth)
  return { red: Math.exp(-k / 6), green: Math.exp(-k / 35), blue: Math.exp(-k / 120) }
}

/** Water temperature in degrees C: warm on top, a thermocline between about 50 and 300 m, cold below. */
export function temperatureAt(depth: number) {
  const k = Math.max(0, depth)
  return 4 + 25 * (1 - smooth(40, 700, k)) * (1 - 0.0 * k)
}

/** Salinity in parts per thousand: about 34-35 in the open sea. */
export const SALINITY = 34.5

// ----- the sonar log: a profile the student draws by pinging as the boat moves -----

export interface SonarPoint {
  /** Metres travelled since the first ping. */
  s: number
  /** Depth found, metres. */
  depth: number
  /** Echo time, seconds. */
  echo: number
}

export const maxProfilePoints = 100
export const pingSpacing = 50

export class SonarLog {
  readonly points: SonarPoint[] = []
  private origin: { x: number; z: number } | null = null

  /** Send a ping from (x, z). A new point is added and the oldest dropped once there are 100. */
  ping(f: Floor, x: number, z: number): SonarPoint {
    this.origin ??= { x, z }
    const depth = depthAt(f, x, z)
    const point = { s: Math.hypot(x - this.origin.x, z - this.origin.z), depth, echo: echoTime(depth) }
    this.points.push(point)
    if (this.points.length > maxProfilePoints) this.points.shift()
    return point
  }

  reset() {
    this.points.length = 0
    this.origin = null
  }
}

/**
 * What a mission reads from the profile (12F): how many readings are at least `spacing` metres from each other along
 * the track (pinging again on the same spot adds nothing), and how many metres of depth they cover.
 */
export function profileStats(points: readonly SonarPoint[], spacing = 25) {
  const kept: number[] = []
  let low = Infinity
  let high = -Infinity
  for (const p of points) {
    if (kept.every((s) => Math.abs(s - p.s) >= spacing)) kept.push(p.s)
    low = Math.min(low, p.depth)
    high = Math.max(high, p.depth)
  }
  return { points: kept.length, relief: kept.length ? high - low : 0 }
}

/** What the profile shows: the biggest change of depth between neighbouring pings (a slope or a trench edge). */
export function steepest(points: readonly SonarPoint[]) {
  let best = 0
  for (let i = 1; i < points.length; i++) {
    const run = Math.max(1, points[i].s - points[i - 1].s)
    best = Math.max(best, Math.abs(points[i].depth - points[i - 1].depth) / run)
  }
  return best
}

// ----- the "river" on the sea floor: a cold, salty, heavy current running down the slope -----

export interface River {
  /** The track of the channel, from the shelf edge downhill. */
  path: { x: number; z: number }[]
  /** Half-width of the channel, metres. */
  halfWidth: number
}

export function riverOf(f: Floor): River {
  const px = -f.dz
  const pz = f.dx
  const rand = randomStream(f.seed * 13 + 5)
  const bend = (rand() - 0.5) * 2
  const path: { x: number; z: number }[] = []
  for (let i = 0; i <= 10; i++) {
    const u = f.shelfEnd - 120 + i * 90
    const side = Math.sin(i * 0.7 + bend) * 60
    path.push({ x: f.ox + f.dx * u + px * side, z: f.oz + f.dz * u + pz * side })
  }
  return { path, halfWidth: 14 }
}

/** The channel point nearest to (x, z): distance and the direction of flow (downhill). */
export function nearestRiver(r: River, x: number, z: number) {
  let best = { d: Infinity, fx: 0, fz: 0 }
  for (let i = 0; i < r.path.length - 1; i++) {
    const a = r.path[i]
    const b = r.path[i + 1]
    const sx = b.x - a.x
    const sz = b.z - a.z
    const len2 = sx * sx + sz * sz
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * sx + (z - a.z) * sz) / len2))
    const d = Math.hypot(x - (a.x + t * sx), z - (a.z + t * sz))
    if (d < best.d) {
      const len = Math.sqrt(len2) || 1
      best = { d, fx: sx / len, fz: sz / len }
    }
  }
  return best
}

export interface RiverFeel {
  inside: boolean
  /** Push in m/s along the channel; zero outside it or when the boat is not near the bottom. */
  push: { x: number; z: number }
  /** Colder and saltier inside the channel. */
  temperature: number
  salinity: number
}

/** Boat within 10 m of the bottom and inside the channel feels the flow. Also gives the sensors' readings. */
export function riverFeel(f: Floor, r: River, x: number, z: number, depth: number): RiverFeel {
  const n = nearestRiver(r, x, z)
  const bottom = depthAt(f, x, z)
  const near = n.d < r.halfWidth && bottom - depth < 10
  // The sensors start to change before the boat is in the water (a warning).
  const blend = 1 - smooth(r.halfWidth, r.halfWidth * 3, n.d)
  const near2 = bottom - depth < 25 ? blend : 0
  return {
    inside: near,
    push: near ? { x: n.fx * 3, z: n.fz * 3 } : { x: 0, z: 0 },
    temperature: temperatureAt(depth) - 4 * near2,
    salinity: SALINITY + 1.2 * near2,
  }
}
