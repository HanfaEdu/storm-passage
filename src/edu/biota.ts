// Marine life (12C4): the data in `biota.json`, the identification key and food chains.
// Pure: no DOM and no three.js. Facts live in the JSON, not here; what a teacher must check is `perluCekGuru`.
import data from './biota.json' with { type: 'json' }

export type Golongan = 'tumbuhan' | 'hewan karang' | 'invertebrata' | 'ikan' | 'reptil' | 'mamalia'
export type Zona = 'permukaan' | 'dangkal' | 'terumbu' | 'terbuka' | 'senja' | 'gelap'
export type Langka = 'umum' | 'jarang' | 'langka'

export interface Biota {
  id: string
  nama: string
  golongan: Golongan
  zona: Zona
  makan: string
  adaptasi: string
  tahukahKamu: string
  /** Path of answers through the key that leads here. */
  kunci: string[]
  /** What it eats, by id (only what exists in this list): the food web. */
  memakan: string[]
  langka: Langka
  dilindungi?: boolean
  /** A teacher must check this card (protected status, sizes) before it is used in class. */
  perluCekGuru: boolean
}

export interface KeyChoice {
  id: string
  teks: string
}
export interface KeyNode {
  tanya: string
  pilihan: KeyChoice[]
}

export const biota = data.biota as Biota[]
const nodes = data.kunci.simpul as Record<string, KeyNode>
const next = data.kunci.lanjut as Record<string, string>
const root = data.kunci.akar

export const biotaById = (id: string) => biota.find((b) => b.id === id)

/** What the key asks after these answers: a question, a finished biota, or nothing when the answers lead nowhere. */
export type KeyStep = { kind: 'question'; id: string; node: KeyNode } | { kind: 'result'; biota: Biota } | { kind: 'dead' }

export function keyStep(answers: string[]): KeyStep {
  let node = root
  for (let i = 0; i < answers.length; i++) {
    const here = nodes[node]
    if (!here || !here.pilihan.some((c) => c.id === answers[i])) return { kind: 'dead' }
    const key = answers.slice(0, i + 1).join('/')
    const to = next[key]
    if (!to) {
      // A leaf: it must be exactly one biota's path.
      const found = biota.find((b) => b.kunci.join('/') === key)
      return found && i === answers.length - 1 ? { kind: 'result', biota: found } : { kind: 'dead' }
    }
    node = to
  }
  return { kind: 'question', id: node, node: nodes[node] }
}

/**
 * Run the key on a complete list of answers. Returns the biota the answers lead to, or null when the
 * answers stop early or lead nowhere. `shown` is the biota in the photo: the key is right only for it.
 */
export function identify(answers: string[]): Biota | null {
  const step = keyStep(answers)
  return step.kind === 'result' ? step.biota : null
}

/** The number of questions the key asks on the way to this biota. */
export const keyDepth = (b: Biota) => b.kunci.length

/** Problems in the data (empty when it is sound). Used by the tests. */
export function checkBiota(): string[] {
  const problems: string[] = []
  const ids = new Set<string>()
  const paths = new Set<string>()
  for (const b of biota) {
    if (ids.has(b.id)) problems.push(`duplicate id ${b.id}`)
    ids.add(b.id)
    const p = b.kunci.join('/')
    if (paths.has(p)) problems.push(`two biota share the path ${p}`)
    paths.add(p)
    if (identify(b.kunci)?.id !== b.id) problems.push(`${b.id}: its path does not lead back to it`)
    if (b.kunci.length < 2 || b.kunci.length > 4) problems.push(`${b.id}: ${b.kunci.length} questions`)
    for (const e of b.memakan) if (!ids.has(e) && !biota.some((o) => o.id === e)) problems.push(`${b.id} eats unknown ${e}`)
    if (b.dilindungi && !b.perluCekGuru) problems.push(`${b.id}: protected status must be flagged for the teacher`)
  }
  for (const [key, to] of Object.entries(next)) if (!nodes[to]) problems.push(`path ${key} leads to missing node ${to}`)
  return problems
}

/** True when `chain` is a food chain: it begins with a producer and each animal eats the one before it. */
export function validChain(chain: string[]): boolean {
  if (chain.length < 2) return false
  const first = biotaById(chain[0])
  if (!first || first.golongan !== 'tumbuhan') return false
  for (let i = 1; i < chain.length; i++) {
    const eater = biotaById(chain[i])
    if (!eater || !eater.memakan.includes(chain[i - 1])) return false
  }
  return true
}

/** The biota that eat `id`, for the "what if it disappears" questions. */
export const eatenBy = (id: string) => biota.filter((b) => b.memakan.includes(id))

// ---- The camera and the sea-life code of conduct ----

export const photoRange = { min: 2, ideal: 12, max: 28 }
/** Faster than this (m/s) within `scareRange` metres scares the animal away: the photo fails. */
export const scareSpeed = 2
export const scareRange = 5

export type PhotoResult = 'gagal' | 'biasa' | 'bagus'

export interface PhotoShot {
  /** Metres from the boat to the animal. */
  distance: number
  /** How fast the boat is closing on it (m/s, positive = approaching). */
  closing: number
  /** The boat's own speed (m/s). */
  speed: number
  /** Angle between the camera axis and the animal, radians. */
  off: number
  /** Half the field of view, radians. */
  half: number
}

/** True when the boat came at the animal too fast and too close: it flees. */
export const scares = (distance: number, closing: number) => distance < scareRange && closing > scareSpeed

/** The result of pressing the camera button. Calm boats get the best photos. */
export function photoResult(s: PhotoShot): PhotoResult {
  if (s.off > s.half || s.distance > photoRange.max) return 'gagal'
  if (scares(s.distance, s.closing)) return 'gagal'
  if (s.distance < photoRange.min) return 'gagal'
  if (s.speed < 1 && s.off < s.half * 0.6 && s.distance <= photoRange.ideal * 1.4) return 'bagus'
  return 'biasa'
}

/** Per-animal record in the progress. */
export interface BiotaRecord {
  seen: boolean
  identified: boolean
  photos: number
  /** Depth in metres of the first photo and the zone it was taken in. */
  depth?: number
  zone?: string
  /** True when at least one photo was "bagus". */
  best?: boolean
}
