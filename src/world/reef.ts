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
  /** 0..1: how strongly the animal shines (lantern fish: 1 at night, dim by day). */
  glow?: number
}

export const cellSize = 200

const rarityChance: Record<Langka, number> = { umum: 1, jarang: 0.5, langka: 0.22 }

/** Where a kind finds what it needs (13F): the chance in a cell is `rarityChance × affinity`, once, plus the player's luck. */
export type Habitat = 'sehat' | 'memutih' | 'lamun' | 'terbuka'
const affinity: Record<Habitat, Record<string, number>> = {
  sehat: { kima: 1.2, gurita: 0.6, 'ikan-napoleon': 1.4, 'penyu-hijau': 0.4, 'penyu-sisik': 1.2 },
  memutih: { kima: 0.6, gurita: 0.6, 'ikan-napoleon': 0.5, 'penyu-hijau': 0.4, 'penyu-sisik': 0.6 },
  lamun: { 'kuda-laut': 1, dugong: 1.2, 'penyu-hijau': 0.3 },
  terbuka: { 'ubur-ubur': 1, 'cumi-cumi': 1, 'pari-manta': 2, 'hiu-paus': 1.8, 'lumba-lumba': 1.6, fitoplankton: 1, zooplankton: 1, 'ikan-lentera': 1.8, 'penyu-hijau': 0.6, 'penyu-sisik': 0.6 },
}

/** Chance (0..0.95) that `id` lives in a cell of this habitat; `luck` is the pity bonus from dives without it. */
export function lifeChance(id: string, habitat: Habitat, luck = 0) {
  const base = rarityChance[biotaById(id)?.langka ?? 'umum'] * (affinity[habitat][id] ?? 1)
  return Math.min(0.95, base + luck)
}

/** Extra chance per dive in which a kind was missed, and the most misses that count. */
export const pityStep = 0.15
export const pityMax = 6

/** The luck of each kind from `Progress.biotaMiss`: +15% for every dive without it. */
export function luckFrom(misses: Readonly<Record<string, number>> | undefined): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [id, n] of Object.entries(misses ?? {})) if (n > 0) out[id] = Math.min(n, pityMax) * pityStep
  return out
}

/** What the mission and the player change in the world's content. */
export interface LifeOptions {
  /** A night mission: lantern fish come up to 10–40 m. */
  night?: boolean
  /** Pity bonus per kind, from `luckFrom`. */
  luck?: Readonly<Record<string, number>>
}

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

/** Lantern fish in a school: many at night near the surface, a few by day on the deepest floor. */
export const lanternFish = { night: 24, day: 6 }

/**
 * Everything that lives in one cell. `patches` are fixed reefs from a mission; they replace chance ones nearby.
 * Every candidate draws its roll and its place whether it is kept or not, so a lucky player never moves the rest of the cell.
 */
export function spawnsInCell(
  seed: number,
  cx: number,
  cz: number,
  depthAt: (x: number, z: number) => number,
  fixed: Patch[] = [],
  options: LifeOptions = {},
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
  /** Roll for `id` in `habitat`: always one draw, so that the cell keeps its shape whatever the luck. */
  const lucky = (id: string, habitat: Habitat) => rand() < lifeChance(id, habitat, options.luck?.[id] ?? 0)

  if (chosen) {
    const p = chosen
    const habitat: Habitat = p.health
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
    const spot = (id: string, lift: number, spread: number, n = 1, radius = 0) => {
      const ok = lucky(id, habitat)
      const q = around(p.x, p.z, spread)
      if (ok) put(id, q.x, q.z, lift, n, radius, p)
    }
    spot('kima', 0, p.radius)
    spot('gurita', 0.5, p.radius)
    put('ikan-kakatua', p.x, p.z, 5, reefFish(p.health), p.radius * 0.7, p)
    for (const [id, lift] of [['ikan-napoleon', 7], ['penyu-hijau', 6], ['penyu-sisik', 5]] as const) {
      if (lucky(id, habitat)) put(id, p.x, p.z, lift, 1, p.radius * (id === 'ikan-napoleon' ? 1 : 1.4), p)
    }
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
      for (const [id, lift, radius] of [['kuda-laut', 1.2, 0], ['dugong', 2.6, 6], ['penyu-hijau', 3, 10]] as const) {
        const ok = lucky(id, 'lamun')
        const q = around(cx0, cz0, 30)
        if (ok) put(id, q.x, q.z, lift, 1, radius)
      }
    }
  }
  // Open water: placed by the floor under the spot itself, so nothing sits below the bottom.
  const water = (id: string, spread: number, from: number, span: number, n: number, radius: number, glow?: number, allow = true) => {
    const ok = lucky(id, 'terbuka')
    const q = around(cx0, cz0, spread)
    const dy = rand()
    const floor = depthAt(q.x, q.z)
    if (!ok || !allow || floor < from + 4) return
    out.push({ id, x: q.x, z: q.z, y: -Math.min(from + dy * span, floor - 2), n, radius, ...(glow !== undefined ? { glow } : {}) })
  }
  water('ubur-ubur', 60, 6, 30, 1, 5)
  water('cumi-cumi', 60, 8, 30, 4, 6)
  water('pari-manta', 60, 8, 20, 1, 30)
  water('hiu-paus', 60, 6, 8, 1, 40)
  water('lumba-lumba', 70, 3, 4, 3, 12)
  // Turtles cross open water between feeding grounds, and come up to breathe.
  water('penyu-hijau', 60, 4, 8, 1, 14)
  water('penyu-sisik', 60, 4, 8, 1, 14)
  // Lantern fish rise at night and sink by day (the vertical migration): a bright school at 10–40 m at night, a few dim ones on the deepest floor by day.
  if (options.night) water('ikan-lentera', 60, 10, 30, lanternFish.night, 8, 1)
  else water('ikan-lentera', 60, 45, 12, lanternFish.day, 8, 0.25, depthAt(cx0, cz0) > 50)
  // Plankton clouds near the surface, where the light is.
  water('fitoplankton', 70, 2, 5, 60, 10)
  water('zooplankton', 70, 4, 8, 40, 8)
  return out
}

/** Spawns of the 3×3 cells around a point, nearest first. */
export function spawnsAround(
  seed: number,
  x: number,
  z: number,
  depthAt: (x: number, z: number) => number,
  fixed: Patch[] = [],
  options: LifeOptions = {},
): Spawn[] {
  const cx = Math.floor(x / cellSize)
  const cz = Math.floor(z / cellSize)
  const all: Spawn[] = []
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) all.push(...spawnsInCell(seed, cx + i, cz + j, depthAt, fixed, options))
  return all.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
}

/** The kinds that are mostly still: at most 45% of what is shown. */
export const stillKinds: ReadonlySet<string> = new Set(['karang', 'anemon', 'lamun', 'alga', 'kima', 'bintang-laut', 'bulu-babi', 'kepiting'])
/** The large animals that swim: at least one at every point when there is one near. */
export const bigKinds: ReadonlySet<string> = new Set(['penyu-hijau', 'penyu-sisik', 'pari-manta', 'hiu-paus', 'dugong', 'lumba-lumba', 'ikan-napoleon'])
/** Schools of fish and squid. */
const isSchool = (s: Spawn) => s.id === 'cumi-cumi' || (shapeOf[s.id] === 'ikan' && s.n > 1)

/** What a graphics level can carry (13F): kinds, schools, instances in all, and instances in one shape. */
export interface LifeBudget {
  kinds: number
  schools: number
  instances: number
  perShape: number
  /** Fish counted in a school (the view caps it at this). */
  fish: number
}

export type LifeClass = 'diam' | 'kawanan' | 'besar' | 'lain'
export const classOf = (s: Spawn): LifeClass => (stillKinds.has(s.id) ? 'diam' : bigKinds.has(s.id) ? 'besar' : isSchool(s) ? 'kawanan' : 'lain')

export interface LifeOptionsSelect {
  /** Spawns that must stay whatever the budget (the parrotfish a census counts). */
  pinned?: (s: Spawn) => boolean
  /** Kinds to choose first within their class: the ones the player has not met (pity). */
  prefer?: ReadonlySet<string>
}

const cost = (s: Spawn, fish: number) => (shapeOf[s.id] === 'plankton' ? 0 : shapeOf[s.id] === 'ikan' ? Math.min(s.n, fish) : s.n)

/**
 * Choose what is alive at once from `spawns` (nearest first). Pure.
 * 1. Kinds: at least one large animal if there is one; at least 25% schools; still kinds at most 45% (unless nothing else is near); then the nearest.
 * 2. Instances: every chosen kind keeps its nearest group; extra groups and school sizes shrink to the budget. A kind is never dropped for the budget.
 */
export function selectLife(spawns: readonly Spawn[], budget: LifeBudget, options: LifeOptionsSelect = {}): Spawn[] {
  const { pinned, prefer } = options
  // Kinds in order of first appearance (nearest first).
  const order: string[] = []
  const byKind = new Map<string, Spawn[]>()
  for (const s of spawns) {
    let list = byKind.get(s.id)
    if (!list) {
      list = []
      byKind.set(s.id, list)
      order.push(s.id)
    }
    list.push(s)
  }
  const classOfKind = (id: string) => classOf(byKind.get(id)![0])
  const rank = (ids: string[]) => [...ids.filter((id) => prefer?.has(id)), ...ids.filter((id) => !prefer?.has(id))]
  const chosen: string[] = []
  const has = (id: string) => chosen.includes(id)
  const add = (id: string | undefined) => {
    if (id && !has(id) && chosen.length < budget.kinds) chosen.push(id)
  }
  // Pinned kinds first.
  for (const id of order) if (byKind.get(id)!.some((s) => pinned?.(s))) add(id)
  const ofClass = (c: LifeClass) => rank(order.filter((id) => classOfKind(id) === c && !has(id)))
  // One large animal, then the schools' share.
  if (!chosen.some((id) => classOfKind(id) === 'besar')) add(ofClass('besar')[0])
  const minSchools = Math.ceil(0.25 * budget.kinds)
  for (const id of ofClass('kawanan')) {
    if (chosen.filter((c) => classOfKind(c) === 'kawanan').length >= minSchools) break
    add(id)
  }
  // A reef looks like one: a quarter of the list is still life (coral, anemones, seagrass), then everything that moves, nearest first,
  // and stills again only for the places that are left. So stills stay under 45% whenever enough else is near.
  const stills = rank(order.filter((i) => classOfKind(i) === 'diam' && !has(i)))
  for (const id of stills.slice(0, Math.floor(0.25 * budget.kinds))) add(id)
  for (const id of rank(order.filter((i) => classOfKind(i) !== 'diam' && !has(i)))) add(id)
  for (const id of stills) add(id)
  const out = new Map<string, Spawn[]>()
  for (const id of chosen) out.set(id, byKind.get(id)!.map((s) => ({ ...s })))
  // Schools: every chosen kind keeps its nearest school, and more schools of fish only while the budget allows (a kind is never dropped for this).
  let schools = 0
  for (const id of chosen) if (out.get(id)![0].n > 1 && shapeOf[id] === 'ikan') schools++
  for (const id of chosen) {
    const list = out.get(id)!
    if (list[0].n > 1 && shapeOf[id] === 'ikan')
      out.set(id, list.filter((s, i) => i === 0 || pinned?.(s) || ++schools <= budget.schools))
  }
  const total = () => {
    let sum = 0
    for (const list of out.values()) for (const s of list) sum += cost(s, budget.fish)
    return sum
  }
  const shapeTotal = (shape: Shape) => {
    let sum = 0
    for (const list of out.values()) for (const s of list) if (shapeOf[s.id] === shape) sum += cost(s, budget.fish)
    return sum
  }
  const reducible = (id: string) => {
    const list = out.get(id)!
    return list.length > 1 || (list.length === 1 && list[0].n > 1 && shapeOf[id] !== 'plankton' && !pinned?.(list[0]) && cost(list[0], budget.fish) > 5)
  }
  /** Take one step down for `id`: drop its farthest extra group, or shrink a school. */
  const shrink = (id: string) => {
    const list = out.get(id)!
    if (list.length > 1) {
      const idx = list.length - 1
      if (!pinned?.(list[idx])) list.splice(idx, 1)
      else list.splice(0, 1)
    } else {
      const s = list[0]
      s.n = Math.max(5, Math.floor(Math.min(s.n, budget.fish) * 0.7))
    }
  }
  // Per shape first, then in all: always the kind that costs most.
  for (const shape of new Set(chosen.map((id) => shapeOf[id]))) {
    let guard = 400
    while (shapeTotal(shape) > budget.perShape && guard-- > 0) {
      const ids = chosen.filter((id) => shapeOf[id] === shape && reducible(id))
      if (!ids.length) break
      shrink(ids.sort((a, b) => out.get(b)!.reduce((q, s) => q + cost(s, budget.fish), 0) - out.get(a)!.reduce((q, s) => q + cost(s, budget.fish), 0))[0])
    }
  }
  let guard = 800
  while (total() > budget.instances && guard-- > 0) {
    const ids = chosen.filter(reducible)
    if (!ids.length) break
    shrink(ids.sort((a, b) => out.get(b)!.reduce((q, s) => q + cost(s, budget.fish), 0) - out.get(a)!.reduce((q, s) => q + cost(s, budget.fish), 0))[0])
  }
  // Back in the order they came in (nearest first).
  const result: Spawn[] = []
  for (const s of spawns) {
    const list = out.get(s.id)
    if (!list) continue
    const i = list.findIndex((c) => c.x === s.x && c.z === s.z && c.y === s.y)
    if (i >= 0) result.push(list[i])
  }
  return result
}

/** Where each kind is found (13F), for the encyclopedia hint; the same places the generator above puts them. */
const homes: Record<string, Habitat[]> = {
  karang: ['sehat', 'memutih'], anemon: ['sehat', 'memutih'], 'ikan-badut': ['sehat', 'memutih'], 'ikan-kakatua': ['sehat', 'memutih'],
  'bintang-laut': ['sehat', 'memutih'], 'bulu-babi': ['sehat', 'memutih'], kepiting: ['sehat', 'memutih'], kima: ['sehat', 'memutih'],
  gurita: ['sehat', 'memutih'], 'ikan-napoleon': ['sehat', 'memutih'], 'penyu-sisik': ['sehat', 'memutih', 'terbuka'],
  'penyu-hijau': ['lamun', 'sehat', 'terbuka'], dugong: ['lamun'], 'kuda-laut': ['lamun'], lamun: ['lamun'], alga: ['lamun'],
  'ubur-ubur': ['terbuka'], 'cumi-cumi': ['terbuka'], 'pari-manta': ['terbuka'], 'hiu-paus': ['terbuka'], 'lumba-lumba': ['terbuka'],
  fitoplankton: ['terbuka'], zooplankton: ['terbuka'], 'ikan-lentera': ['terbuka'],
}

export interface HabitatHint {
  places: Habitat[]
  /** `night`: comes up near the surface at night; `mission`: only on a mission; `any`: whenever. */
  when: 'any' | 'night' | 'mission'
}

/** At most two places and the time of day where a kind is found, from the rules of `spawnsInCell`. */
export function habitatHint(id: string): HabitatHint {
  if (id === 'paus') return { places: [], when: 'mission' }
  const places = (homes[id] ?? ['terbuka']).slice(0, 2)
  return { places, when: id === 'ikan-lentera' ? 'night' : 'any' }
}
