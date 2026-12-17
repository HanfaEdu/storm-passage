// Field questions (12D8): the answer comes from the game world, so it is made on the spot, like the thunder
// question. Pure functions: the caller passes what the player can see (wind vane, radar, compass).
import { nearestDirection, type Arah } from './forms.ts'
import type { Soal } from './quiz.ts'

export type FieldKind = 'wind' | 'radar' | 'heading'
export const fieldKinds: readonly FieldKind[] = ['wind', 'radar', 'heading']

/** Radar distances are read to the nearest 50 m. */
export const radarStep = 50

export const roundRadar = (metres: number) => Math.max(radarStep, Math.round(metres / radarStep) * radarStep)

/** Where the wind blows from, as a compass point: the way the wind vane points. `from` is a bearing in radians. */
export function windQuestion(round: number, from: number): Soal {
  const right = nearestDirection(from)
  return {
    id: `lapangan-angin-${round}`,
    tanya: 'Lihat penunjuk angin. Dari arah mana angin bertiup sekarang?',
    pilihan: [],
    benar: 0,
    bentuk: 'arah',
    jawabArah: right,
    petunjuk: 'Penunjuk angin menunjuk ke arah datangnya angin. Bandingkan dengan kompas.',
    pembahasan: `Angin bertiup dari arah ${directionName(right)}. Nama angin menurut arah asalnya.`,
    tingkat: 2,
  }
}

/** The distance to a mark on the radar, read to the nearest 50 m; one step either way is accepted. */
export function radarQuestion(round: number, distance: number): Soal {
  const right = roundRadar(distance)
  return {
    id: `lapangan-radar-${round}`,
    tanya: 'Lihat radar dan penunjuk jarak. Berapa meter jarak ke penanda berikutnya? (dibulatkan ke 50 m terdekat)',
    pilihan: [],
    benar: 0,
    bentuk: 'angka',
    jawabAngka: right,
    toleransi: radarStep,
    satuan: 'm',
    petunjuk: 'Baca angka jarak di dekat penanda, lalu bulatkan ke kelipatan 50 m.',
    pembahasan: `Jaraknya sekitar ${right} m. Radar tidak perlu tepat sampai satuan meter: dibulatkan ke 50 m terdekat.`,
    tingkat: 2,
  }
}

/** The compass point the boat faces. */
export function headingQuestion(round: number, heading: number): Soal {
  const right = nearestDirection(heading)
  return {
    id: `lapangan-haluan-${round}`,
    tanya: 'Lihat kompas. Kapal menghadap ke arah mana sekarang?',
    pilihan: [],
    benar: 0,
    bentuk: 'arah',
    jawabArah: right,
    petunjuk: 'Haluan kapal adalah ujung depan kapal. Baca kompas di layar.',
    pembahasan: `Haluan kapal menghadap ${directionName(right)}.`,
    tingkat: 1,
  }
}

export interface FieldContext {
  /** Bearing the wind blows from, radians; absent when there is no wind. */
  windFrom?: number | null
  /** Boat heading, radians. */
  heading: number
  /** Distance to a mark the radar shows, metres; absent when no mark is visible. */
  radar?: number | null
}

/** A field question of `kind`, or null when the world has nothing to ask about (no wind, no mark on the radar). */
export function fieldQuestion(kind: FieldKind, round: number, ctx: FieldContext): Soal | null {
  if (kind === 'wind') return typeof ctx.windFrom === 'number' && Number.isFinite(ctx.windFrom) ? windQuestion(round, ctx.windFrom) : null
  if (kind === 'radar') return typeof ctx.radar === 'number' && Number.isFinite(ctx.radar) && ctx.radar > 0 ? radarQuestion(round, ctx.radar) : null
  return Number.isFinite(ctx.heading) ? headingQuestion(round, ctx.heading) : null
}

const names: Record<Arah, string> = {
  U: 'Utara',
  TL: 'Timur Laut',
  T: 'Timur',
  TG: 'Tenggara',
  S: 'Selatan',
  BD: 'Barat Daya',
  B: 'Barat',
  BL: 'Barat Laut',
}
export const directionName = (d: Arah) => names[d]

