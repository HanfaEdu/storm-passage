// Science questions made from the student's own notebook (12D10), in the pattern of `thunderQuestion`:
// built on the spot from real readings, never from invented numbers. The wording is Indonesian, like the question bank.
import { directions, nearestDirection, type Arah } from './forms.ts'
import { averageSpeed, motionBearing, type Entry, type Sample } from './notebook.ts'
import type { Soal } from './quiz.ts'

const names: Record<Arah, string> = { U: 'Utara', TL: 'Timur Laut', T: 'Timur', TG: 'Tenggara', S: 'Selatan', BD: 'Barat Daya', B: 'Barat', BL: 'Barat Laut' }
export const directionName = (d: Arah) => names[d]

const TAU = Math.PI * 2
const wrap = (a: number) => (((a + Math.PI) % TAU) + TAU) % TAU - Math.PI

/** True when two bearings are within `tolerance` radians. */
export const alike = (a: number, b: number, tolerance = Math.PI / 8) => Math.abs(wrap(a - b)) <= tolerance + 1e-9

const what = { waterspout: 'puting beliung', ship: 'kapal besar' } as const

/** A fixed list that does not depend on the shuffle: the right conclusion is first; `QuizSession` shuffles it for the card. */
function choice(id: string, tanya: string, right: string, others: [string, string], hint: string, why: string): Soal {
  return { id, tanya, pilihan: [right, others[0], others[1]], benar: 0, petunjuk: hint, pembahasan: why, tingkat: 2 }
}

/** The data as a short table row, for the question text. */
export function dataLine(entry: Entry): string {
  const bearing = motionBearing(entry.samples)
  const speed = averageSpeed(entry.samples)
  const parts: string[] = []
  if (bearing !== null) parts.push(`bergerak ke ${directionName(nearestDirection(bearing))}`)
  if (speed !== null) parts.push(`laju rata-rata sekitar ${speed.toFixed(1)} m/detik`)
  const first = entry.samples[0]
  const last = entry.samples[entry.samples.length - 1]
  if (first && last && entry.samples.length >= 2) parts.push(`jarak ke kapalmu dari ${Math.round(first.d)} m menjadi ${Math.round(last.d)} m`)
  if (entry.windFrom !== null && entry.windSpeed !== null) parts.push(`angin dari ${directionName(nearestDirection(entry.windFrom))} (${entry.windSpeed.toFixed(0)} m/detik)`)
  return parts.join('; ')
}

/**
 * The "conclude" step: three conclusions, one supported by the student's data, one that sounds right but the data
 * does not support, one clearly off. Null when the entry has too little data to say anything.
 */
export function conclusionQuestion(entry: Entry): Soal | null {
  const bearing = motionBearing(entry.samples)
  if (bearing === null) return null
  const subject = what[entry.kind]
  const header = `Catatanmu tentang ${subject}: ${dataLine(entry)}. Kesimpulan mana yang didukung datamu?`
  if (entry.kind === 'waterspout') {
    if (entry.windFrom === null) return null
    const windTo = entry.windFrom + Math.PI
    // The supported claim must really be supported: the motion follows the wind.
    if (!alike(bearing, windTo, Math.PI / 4)) return null
    return choice(
      `catatan-${entry.id}`,
      header,
      'Puting beliung bergerak searah dengan tiupan angin.',
      ['Puting beliung bergerak melawan arah angin.', 'Puting beliung bergerak acak, tidak punya arah.'],
      'Bandingkan arah gerak puting beliung dengan arah angin di catatanmu.',
      `Data: puting beliung bergerak ke ${directionName(nearestDirection(bearing))}, sedangkan angin bertiup ke ${directionName(nearestDirection(windTo))}. Keduanya searah, jadi gerak puting beliung mengikuti angin.`,
    )
  }
  const speed = averageSpeed(entry.samples)
  if (speed === null) return null
  // "Goes straight" must be in the data: every stretch where it moved points the same way as the whole trip.
  if (!isStraight(entry.samples, bearing)) return null
  return choice(
    `catatan-${entry.id}`,
    header,
    `Kapal besar bergerak lurus ke ${directionName(nearestDirection(bearing))}, tidak berbelok.`,
    ['Kapal besar berbelok mengikuti kapalmu.', 'Kapal besar berhenti di tengah laut.'],
    'Lihat arah gerak di catatanmu: apakah berubah-ubah?',
    `Data: arah gerak ke ${directionName(nearestDirection(bearing))} dengan laju rata-rata ${speed.toFixed(1)} m/detik. Setiap pembacaan menunjukkan arah yang sama, jadi tidak ada tanda berbelok.`,
  )
}

/** True when every stretch between two readings that moved (5 m or more) points within 45° of `bearing`. */
export function isStraight(samples: readonly Sample[], bearing: number): boolean {
  for (let i = 1; i < samples.length; i++) {
    const dx = samples[i].x - samples[i - 1].x
    const dz = samples[i].z - samples[i - 1].z
    if (Math.hypot(dx, dz) < 1) continue
    if (!alike(Math.atan2(dx, -dz), bearing, Math.PI / 4)) return false
  }
  return true
}

/** The text of the "predict" prompt for a phenomenon (the answer is not known yet; it is judged later). */
export const predictionPrompt = (kind: keyof typeof what) => `Ke arah mana ${what[kind]} itu akan bergerak?`

export const allDirections = directions
