// Where the sea life is (12C4): reef patches on the shelf and what lives around them. Pure and seeded: the same
// seed and place always give the same animals, so that a census two minutes later counts the same fish.
import { randomStream } from '../simulation/math.ts'
import { biotaById, type Langka } from '../edu/biota.ts'

export type Health = 'sehat' | 'memutih'

export interface Patch {
  x: number
  z: number
  radius: number
  health: Health
}

/** How the game draws an animal: one InstancedMesh per kind. */
export type Shape = 'karang' | 'dasar' | 'lamun' | 'ikan' | 'penyu' | 'pari' | 'ubur' | 'sefalopoda' | 'mamalia' | 'plankton' | 'paus'

export const shapeOf: Record<string, Shape> = {
  karang: 'karang', anemon: 'karang', kima: 'dasar', 'bintang-laut': 'dasar', 'bulu-babi': 'dasar', kepiting: 'dasar',
  lamun: 'lamun', alga: 'lamun', gurita: 'sefalopoda', 'cumi-cumi': 'sefalopoda', 'ubur-ubur': 'ubur',
  'ikan-badut': 'ikan', 'ikan-kakatua': 'ikan', 'kuda-laut': 'ikan', 'ikan-napoleon': 'ikan', 'hiu-paus': 'ikan', 'ikan-lentera': 'ikan',
  'pari-manta': 'pari', 'penyu-hijau': 'penyu', 'penyu-sisik': 'penyu', 'lumba-lumba': 'mamalia', dugong: 'mamalia',
  fitoplankton: 'plankton', zooplankton: 'plankton', paus: 'paus',
}

/** One thing to see. `n` > 1 is a school (fish) or a cloud (plankton). */
export interface Spawn {
  id: string
  x: number
  y: number
  z: number
  n: number
  /** Distance from `y` at which the group wanders, metres. */
  radius: number
  patch?: Patch
}

export const cellSize = 200

const rarityChance: Record<Langka, number> = { umum: 1, jarang: 0.5, langka: 0.22 }

const hash = (seed: number, cx: number, cz: number) => (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ Math.imul(seed, 83492791)) | 0

/** The reef patch of a cell, or null. It needs a shallow floor. */
export function patchInCell(seed: number, cx: number, cz: number, depthAt: (x: number, z: number) => number): Patch | null {
  const rand = randomStream(hash(seed, cx, cz))
  const x = (cx + 0.2 + 0.6 * rand()) * cellSize
  const z = (cz + 0.2 + 0.6 * rand()) * cellSize
  const roll = rand()
  const radius = 30 + rand() * 26
  const bleach = rand() < 0.3
  const d = depthAt(x, z)
  if (d < 6 || d > 46 || roll > 0.45) return null
  return { x, z, radius, health: bleach ? 'memutih' : 'sehat' }
}

/** Fish in a reef school: a healthy reef holds many more than a bleached one. */
export const reefFish = (health: Health) => (health === 'sehat' ? 18 : 6)

export function insidePatch(p: Patch, x: number, z: number) {
  return Math.hypot(x - p.x, z - p.z) <= p.radius
}

/** Everything that lives in one cell. `patches` are fixed reefs from a mission; they replace chance ones nearby. */
export function spawnsInCell(
  seed: number,
  cx: number,
  cz: number,
  depthAt: (x: number, z: number) => number,
  fixed: Patch[] = [],
): Spawn[] {
  const out: Spawn[] = []
  const rand = randomStream(hash(seed + 1, cx, cz))
  const x0 = cx * cellSize
  const z0 = cz * cellSize
  const inCell = (p: Patch) => p.x >= x0 && p.x < x0 + cellSize && p.z >= z0 && p.z < z0 + cellSize
  const chosen = fixed.length ? fixed.find(inCell) ?? null : fixed.some((p) => Math.hypot(p.x - (x0 + cellSize / 2), p.z - (z0 + cellSize / 2)) < 260) ? null : patchInCell(seed, cx, cz, depthAt)
  const floorY = (x: number, z: number) => -depthAt(x, z)
  const around = (px: number, pz: number, r: number) => {
    const a = rand() * Math.PI * 2
    const d = Math.sqrt(rand()) * r
    return { x: px + Math.cos(a) * d, z: pz + Math.sin(a) * d }
  }
  const put = (id: string, x: number, z: number, lift: number, n = 1, radius = 0, patch?: Patch) => {
    const fl = floorY(x, z)
    out.push({ id, x, z, y: Math.min(-1.2, fl + lift), n, radius, patch })
  }
  const chance = (id: string, p: number) => rand() < p * rarityChance[biotaById(id)?.langka ?? 'umum']

  if (chosen) {
    const p = chosen
    const bleached = p.health === 'memutih'
    // 13-0: dense enough that coral is in the picture wherever the boat is over the plot (it was 16 and 9, about one per 300 m²; a healthy plot now has one per 35 m²).
    const corals = bleached ? 70 : 140
    for (let i = 0; i < corals; i++) {
      const q = around(p.x, p.z, p.radius * 0.9)
      put('karang', q.x, q.z, 0, 1, 0, p)
    }
    for (let i = 0; i < 2; i++) {
      const q = around(p.x, p.z, p.radius * 0.6)
      put('anemon', q.x, q.z, 0, 1, 0, p)
      put('ikan-badut', q.x, q.z, 0.8, 2, 1.2, p)
    }
    for (const id of ['bintang-laut', 'bulu-babi', 'kepiting']) {
      const q = around(p.x, p.z, p.radius)
      put(id, q.x, q.z, 0, 1, 0, p)
    }
    if (chance('kima', 0.6)) { const q = around(p.x, p.z, p.radius); put('kima', q.x, q.z, 0, 1, 0, p) }
    if (chance('gurita', 0.6)) { const q = around(p.x, p.z, p.radius); put('gurita', q.x, q.z, 0.5, 1, 0, p) }
    put('ikan-kakatua', p.x, p.z, 5, reefFish(p.health), p.radius * 0.7, p)
    if (chance('ikan-napoleon', 0.5)) put('ikan-napoleon', p.x, p.z, 7, 1, p.radius, p)
    if (chance('penyu-hijau', 0.4)) put('penyu-hijau', p.x, p.z, 6, 1, p.radius * 1.4, p)
    else if (chance('penyu-sisik', 0.4)) put('penyu-sisik', p.x, p.z, 5, 1, p.radius * 1.4, p)
    return out
  }

  const cx0 = x0 + cellSize * (0.2 + 0.6 * rand())
  const cz0 = z0 + cellSize * (0.2 + 0.6 * rand())
  const d = depthAt(cx0, cz0)
  if (d < 45) {
    // Shallow shelf away from a reef: seagrass and algae, with the animals that need them.
    if (d > 4) {
      for (let i = 0; i < 8; i++) { const q = around(cx0, cz0, 40); put('lamun', q.x, q.z, 0) }
      for (let i = 0; i < 4; i++) { const q = around(cx0, cz0, 40); put('alga', q.x, q.z, 0) }
      if (chance('kuda-laut', 0.5)) { const q = around(cx0, cz0, 30); put('kuda-laut', q.x, q.z, 1.2) }
      if (chance('dugong', 0.5)) { const q = around(cx0, cz0, 30); put('dugong', q.x, q.z, 2.6, 1, 6) }
    }
  }
  // Open water: placed by the floor under the spot itself, so nothing sits below the bottom.
  const water = (id: string, spread: number, from: number, span: number, n: number, radius: number) => {
    const q = around(cx0, cz0, spread)
    const floor = depthAt(q.x, q.z)
    if (floor < from + 4) return
    out.push({ id, x: q.x, z: q.z, y: -Math.min(from + rand() * span, floor - 2), n, radius })
  }
  if (chance('ubur-ubur', 0.5)) water('ubur-ubur', 60, 6, 30, 1, 5)
  if (chance('cumi-cumi', 0.35)) water('cumi-cumi', 60, 8, 30, 4, 6)
  if (chance('pari-manta', 0.3)) water('pari-manta', 60, 8, 20, 1, 30)
  if (chance('hiu-paus', 0.12)) water('hiu-paus', 60, 6, 8, 1, 40)
  if (chance('lumba-lumba', 0.4)) water('lumba-lumba', 70, 3, 4, 3, 12)
  // Plankton clouds near the surface, where the light is.
  if (chance('fitoplankton', 0.45)) water('fitoplankton', 70, 2, 5, 60, 10)
  if (chance('zooplankton', 0.35)) water('zooplankton', 70, 4, 8, 40, 8)
  return out
}

/** Spawns of the 3×3 cells around a point, nearest first. */
export function spawnsAround(
  seed: number,
  x: number,
  z: number,
  depthAt: (x: number, z: number) => number,
  fixed: Patch[] = [],
): Spawn[] {
  const cx = Math.floor(x / cellSize)
  const cz = Math.floor(z / cellSize)
  const all: Spawn[] = []
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) all.push(...spawnsInCell(seed, cx + i, cz + j, depthAt, fixed))
  return all.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
}

/** The most kinds that are alive at once, so that phones stay light. */
export const maxActiveKinds = 6

/** Keep the nearest spawns of at most `maxActiveKinds` kinds. */
export function activeKinds(spawns: Spawn[], limit = maxActiveKinds): Spawn[] {
  const kinds = new Set<string>()
  const out: Spawn[] = []
  for (const s of spawns) {
    if (!kinds.has(s.id)) {
      if (kinds.size >= limit) continue
      kinds.add(s.id)
    }
    out.push(s)
  }
  return out
}
