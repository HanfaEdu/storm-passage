// Question forms beyond plain multiple choice (12D5). Pure logic: no DOM, so Node can test it.

export type Bentuk = 'pilihan' | 'benar-salah' | 'angka' | 'arah' | 'urutkan'
export const bentukList: readonly Bentuk[] = ['pilihan', 'benar-salah', 'angka', 'arah', 'urutkan']

/** The eight compass points, clockwise from north: Utara, Timur Laut, Timur, Tenggara, Selatan, Barat Daya, Barat, Barat Laut. */
export const directions = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'] as const
export type Arah = (typeof directions)[number]

export const isArah = (value: unknown): value is Arah => directions.includes(value as Arah)

/** Bearing of a compass point in the heading convention (0 = north, clockwise), radians. */
export const bearingOfDirection = (d: Arah) => (directions.indexOf(d) * Math.PI) / 4

/** The compass point nearest to a bearing (radians, any range). */
export function nearestDirection(bearing: number): Arah {
  const step = Math.PI / 4
  const k = Math.round((((bearing % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / step) % 8
  return directions[k]
}

/** Fields a question of a non-default form carries (all optional on `Soal`). */
export interface FormFields {
  bentuk?: Bentuk
  jawabAngka?: number
  /** Allowed distance from `jawabAngka`, in the same unit (0 = exact). */
  toleransi?: number
  /** Unit written after the number, e.g. "m". */
  satuan?: string
  jawabArah?: Arah
}

export const formOf = (s: FormFields): Bentuk => s.bentuk ?? 'pilihan'

/** Whether a typed number is close enough. */
export function judgeNumber(s: FormFields, value: number): boolean {
  if (typeof s.jawabAngka !== 'number' || !Number.isFinite(value)) return false
  return Math.abs(value - s.jawabAngka) <= Math.max(0, s.toleransi ?? 0) + 1e-9
}

export function judgeDirection(s: FormFields, value: string): boolean {
  return isArah(value) && value === s.jawabArah
}

/**
 * `picked` holds the original positions (0 = first in the right order) in the order the student tapped them.
 * Right only when every item was tapped, once, in the right order.
 */
export function judgeOrder(count: number, picked: readonly number[]): boolean {
  if (picked.length !== count) return false
  return picked.every((p, i) => p === i)
}

/** Problems with the form-specific fields of one question; the shared fields are checked by `validateTopic`. */
export function validateForm(s: FormFields & { pilihan?: unknown; benar?: unknown }, where: string): string[] {
  const errors: string[] = []
  const form = s.bentuk ?? 'pilihan'
  if (!bentukList.includes(form)) return [`${where}: unknown bentuk "${String(s.bentuk)}"`]
  const choices = Array.isArray(s.pilihan) ? (s.pilihan as unknown[]) : null
  if (form === 'benar-salah') {
    if (!choices || choices.length !== 2) errors.push(`${where}: benar-salah needs exactly 2 pilihan`)
  } else if (form === 'angka') {
    if (typeof s.jawabAngka !== 'number' || !Number.isFinite(s.jawabAngka)) errors.push(`${where}: jawabAngka must be a number`)
    if (s.toleransi !== undefined && (typeof s.toleransi !== 'number' || !(s.toleransi >= 0))) errors.push(`${where}: toleransi must be 0 or more`)
  } else if (form === 'arah') {
    if (!isArah(s.jawabArah)) errors.push(`${where}: jawabArah must be one of ${directions.join(', ')}`)
  } else if (form === 'urutkan') {
    if (!choices || choices.length < 3 || choices.length > 4 || choices.some((c) => typeof c !== 'string' || !c))
      errors.push(`${where}: urutkan needs 3 or 4 items in the right order`)
    else if (new Set(choices).size !== choices.length) errors.push(`${where}: duplicate items`)
  }
  return errors
}

/** The right answer written out, for the teacher's list. */
export function answerText(s: FormFields & { pilihan?: string[]; benar?: number }): string {
  const form = formOf(s)
  if (form === 'angka') return `${s.jawabAngka}${s.satuan ? ' ' + s.satuan : ''}${s.toleransi ? ` (±${s.toleransi})` : ''}`
  if (form === 'arah') return s.jawabArah ?? ''
  if (form === 'urutkan') return (s.pilihan ?? []).join(' → ')
  return s.pilihan?.[s.benar ?? 0] ?? ''
}

/** Whether a gate (12D1) can carry this question: a plain choice or true/false, at most 3 choices, a short text. */
export function gateable(s: FormFields & { tanya: string; pilihan?: string[] }): boolean {
  const form = formOf(s)
  if (form !== 'pilihan' && form !== 'benar-salah') return false
  const n = s.pilihan?.length ?? 0
  return n >= 2 && n <= 3 && s.tanya.length <= 140
}
