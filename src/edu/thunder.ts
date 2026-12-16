// Counting thunder: the sound of a strike arrives after its light, so the gap
// in seconds times the speed of sound is the distance. Pure functions.
import type { Soal } from './quiz.ts'

/** Metres per second, rounded as in the school books. */
export const soundSpeed = 343
/** How far the player's count may be from the real gap and still be accepted. */
export const countTolerance = 1

export const thunderDelay = (distance: number) => distance / soundSpeed

export function countAccepted(measured: number, delay: number) {
  return Math.abs(measured - delay) <= countTolerance
}

/** The distance question that follows a good count. `measured` is the player's own count in seconds. */
export function thunderQuestion(round: number, measured: number): Soal {
  const seconds = Math.max(1, Math.round(measured))
  const right = seconds * soundSpeed
  const other = [(seconds + 1) * soundSpeed, seconds > 1 ? (seconds - 1) * soundSpeed : (seconds + 2) * soundSpeed]
  return {
    id: `petir-hitung-${round}`,
    tanya: `Kamu menghitung sekitar ${seconds} detik dari kilat sampai guntur. Bunyi merambat sekitar ${soundSpeed} m setiap detik. Berapa jarak petir itu?`,
    pilihan: [`${right} m`, `${other[0]} m`, `${other[1]} m`],
    benar: 0,
    petunjuk: 'Jarak = kecepatan bunyi × jeda waktu.',
    pembahasan: `${seconds} detik × ${soundSpeed} m/detik = ${right} m.`,
    tingkat: 2,
  }
}
