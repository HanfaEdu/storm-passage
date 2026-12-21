// Question generators (13C): numbers that change every time, the concept that stays. Pure and seeded, so the same
// (seed, level) always gives the same question and Node can test every one of them. The distractors come from common
// mistakes (forgetting to halve an echo, mixing up the unit), never from random numbers.
import { directions, type Arah } from './forms.ts'
import { directionName } from './field.ts'
import type { Soal } from './quiz.ts'

export type Level = 1 | 2 | 3

export interface Generator {
  id: string
  /** The concept the questions test; questions of the bank with the same `konsep` are its other variants. */
  konsep: string
  /** The smallest and largest right answer any seed and level can give (a number: metres, minutes, a compass index…). */
  range: readonly [number, number]
}

export interface Generated {
  soal: Soal
  /** The right answer as a number. */
  answer: number
  /** The right answer as written in the choices (or after the number box). */
  correctText: string
}

/** A small, fast seeded random source: [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clean = (n: number) => Math.round(n * 1e6) / 1e6

/** 2040 → "2.040", 4.5 → "4,5": the way an Indonesian student writes numbers. */
export function fmtNum(n: number): string {
  const v = clean(n)
  const [whole, frac] = String(Math.abs(v)).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${v < 0 ? '-' : ''}${grouped}${frac ? ',' + frac : ''}`
}

const int = (r: () => number, lo: number, hi: number) => lo + Math.min(hi - lo, Math.floor(r() * (hi - lo + 1)))
const oneOf = <T>(r: () => number, items: readonly T[]): T => items[Math.min(items.length - 1, Math.floor(r() * items.length))]

interface Spec {
  id: string
  konsep: string
  seed: number
  level: Level
  r: () => number
  tanya: string
  answer: number
  unit: string
  /** Mistakes a student could make; the ones equal to the answer or to each other are dropped. */
  wrongs: number[]
  petunjuk: string
  /** The working, given the right answer as written. */
  pembahasan: (correctText: string) => string
  /** Ask for a typed number instead of choices. */
  typed: boolean
  /** Allowed distance from the answer when typed. */
  tolerance?: number
}

/** A numeric question as a choice question or a typed one. */
function numeric(s: Spec): Generated {
  const correctText = `${fmtNum(s.answer)} ${s.unit}`
  const soal: Soal = {
    id: `${s.id}-${s.seed}`,
    konsep: s.konsep,
    tanya: s.tanya,
    pilihan: [],
    benar: 0,
    petunjuk: s.petunjuk,
    pembahasan: s.pembahasan(correctText),
    tingkat: s.level,
  }
  if (s.typed) {
    soal.bentuk = 'angka'
    soal.jawabAngka = clean(s.answer)
    soal.toleransi = s.tolerance ?? 0
    soal.satuan = s.unit
    return { soal, answer: s.answer, correctText }
  }
  const seen = new Set<string>([fmtNum(s.answer)])
  const wrong: string[] = []
  const add = (n: number) => {
    if (!Number.isFinite(n) || n <= 0) return
    const text = fmtNum(Math.round(n * 100) / 100)
    if (seen.has(text)) return
    seen.add(text)
    wrong.push(`${text} ${s.unit}`)
  }
  s.wrongs.forEach(add)
  // Pad with plain multiples when the mistakes collapsed onto each other.
  for (const k of [2, 0.5, 10, 3, 1.5, 4]) if (wrong.length < 3) add(s.answer * k)
  for (let n = 1; wrong.length < 3; n++) add(s.answer + n)
  const choices = wrong.slice(0, 3)
  const at = Math.min(3, Math.floor(s.r() * 4))
  choices.splice(at, 0, correctText)
  soal.pilihan = choices
  soal.benar = at
  return { soal, answer: s.answer, correctText }
}

type Build = (r: () => number, level: Level, seed: number) => Generated

const petirJarak: Build = (r, level, seed) => {
  const t = level === 1 ? oneOf(r, [2, 3, 4, 5, 6, 8, 10]) : level === 2 ? int(r, 3, 15) : int(r, 2, 14) + 0.5
  const d = 340 * t
  return numeric({
    id: 'gen-petir-jarak',
    konsep: 'petir-jarak',
    seed,
    level,
    r,
    tanya: `Guntur terdengar ${fmtNum(t)} detik setelah kilat terlihat. Kecepatan bunyi di udara sekitar 340 m/detik. Berapa meter jarak kilat dari kapal?`,
    answer: d,
    unit: 'm',
    wrongs: [d / 2, 340 + t, Math.round(340 / t)],
    petunjuk: 'Cahaya sampai seketika. Jarak = kecepatan bunyi × selang waktu antara kilat dan guntur.',
    pembahasan: (c) => `Jarak = 340 m/detik × ${fmtNum(t)} detik = ${c}. Kilat dianggap sampai seketika, jadi selang waktunya hanya perjalanan bunyi.`,
    typed: level === 3 || (level === 2 && r() < 0.5),
  })
}

const sonar: Build = (r, level, seed) => {
  const k = level === 1 ? int(r, 5, 15) : level === 2 ? int(r, 5, 50) : int(r, 20, 100)
  const depth = 3 * k
  const t = clean(0.004 * k)
  return numeric({
    id: 'gen-sonar',
    konsep: 'sonar-kedalaman',
    seed,
    level,
    r,
    tanya: `Gema sonar kembali setelah ${fmtNum(t)} detik. Bunyi merambat 1.500 m/detik di dalam air. Berapa meter kedalaman laut di bawah kapal?`,
    answer: depth,
    unit: 'm',
    wrongs: [2 * depth, depth / 2, 4 * depth],
    petunjuk: 'Bunyi pergi ke dasar laut dan kembali lagi. Jarak yang ditempuh bunyi dua kali kedalaman.',
    pembahasan: (c) => `Jarak pergi-pulang = 1.500 × ${fmtNum(t)} = ${fmtNum(1500 * t)} m. Kedalaman = ${fmtNum(1500 * t)} ÷ 2 = ${c}.`,
    typed: level === 3 || (level === 2 && r() < 0.5),
  })
}

const kecepatan: Build = (r, level, seed) => {
  const kind = oneOf(r, ['v', 's', 't'] as const)
  const v = level === 1 ? oneOf(r, [10, 20, 30, 40, 50, 60]) : level === 2 ? 5 * int(r, 3, 12) : 10 * int(r, 1, 6)
  const t = level === 1 ? int(r, 2, 5) : level === 2 ? int(r, 2, 6) : oneOf(r, [1.5, 2.5, 3.5])
  const s = v * t
  const typed = level === 3 || (level === 2 && r() < 0.5)
  const base = { id: 'gen-kecepatan', konsep: 'kecepatan-waktu', seed, level, r, typed }
  if (kind === 'v')
    return numeric({
      ...base,
      tanya: `Kapal menempuh ${fmtNum(s)} km dalam ${fmtNum(t)} jam. Berapa km/jam kecepatannya?`,
      answer: v,
      unit: 'km/jam',
      wrongs: [s * t, s + t, s - t],
      petunjuk: 'Kecepatan = jarak ÷ waktu.',
      pembahasan: (c) => `Kecepatan = ${fmtNum(s)} km ÷ ${fmtNum(t)} jam = ${c}.`,
    })
  if (kind === 's')
    return numeric({
      ...base,
      tanya: `Kapal berlayar dengan kecepatan ${fmtNum(v)} km/jam selama ${fmtNum(t)} jam. Berapa km jarak yang ditempuh?`,
      answer: s,
      unit: 'km',
      wrongs: [v + t, v / t, s * t],
      petunjuk: 'Jarak = kecepatan × waktu.',
      pembahasan: (c) => `Jarak = ${fmtNum(v)} km/jam × ${fmtNum(t)} jam = ${c}.`,
    })
  return numeric({
    ...base,
    tanya: `Pelabuhan berjarak ${fmtNum(s)} km. Kapal berlayar ${fmtNum(v)} km/jam. Berapa jam waktu yang diperlukan?`,
    answer: t,
    unit: 'jam',
    wrongs: [s * v, s - v, v / s],
    petunjuk: 'Waktu = jarak ÷ kecepatan.',
    pembahasan: (c) => `Waktu = ${fmtNum(s)} km ÷ ${fmtNum(v)} km/jam = ${c}.`,
  })
}

const skala: Build = (r, level, seed) => {
  let n: number
  let cm: number
  if (level === 1) {
    n = 100000
    cm = int(r, 2, 9)
  } else if (level === 2) {
    n = oneOf(r, [50000, 200000])
    cm = n === 50000 ? 2 * int(r, 1, 5) : int(r, 2, 10)
  } else {
    n = oneOf(r, [25000, 50000])
    cm = int(r, 2, 9)
  }
  const km = (cm * n) / 100000
  return numeric({
    id: 'gen-skala',
    konsep: 'skala-peta',
    seed,
    level,
    r,
    tanya: `Skala sebuah peta 1 : ${fmtNum(n)}. Jarak dua pelabuhan di peta ${fmtNum(cm)} cm. Berapa km jarak sebenarnya?`,
    answer: km,
    unit: 'km',
    wrongs: [km * 10, km / 10, km * 100, km * 1000],
    petunjuk: '1 cm di peta mewakili sejumlah cm di lapangan. Ubah cm menjadi km: 100.000 cm = 1 km.',
    pembahasan: (c) => `${fmtNum(cm)} cm × ${fmtNum(n)} = ${fmtNum(cm * n)} cm di lapangan = ${fmtNum(cm * n / 100000)} km. Jadi jaraknya ${c}.`,
    typed: level === 3 || (level === 2 && r() < 0.5),
  })
}

const turnNames = { kanan: 'kanan', kiri: 'kiri' } as const

const arah: Build = (r, level, seed) => {
  const start = level === 1 ? oneOf(r, [0, 2, 4, 6]) : int(r, 0, 7)
  const deg = level === 1 ? 90 : level === 2 ? oneOf(r, [45, 90]) : oneOf(r, [135, 180])
  const side = oneOf(r, ['kanan', 'kiri'] as const)
  const steps = deg / 45
  const to = (((start + (side === 'kanan' ? steps : -steps)) % 8) + 8) % 8
  const other = (((start + (side === 'kanan' ? -steps : steps)) % 8) + 8) % 8
  const right: Arah = directions[to]
  const name = directionName(right)
  const tanya = `Kapal menghadap ${directionName(directions[start])}, lalu belok ${turnNames[side]} ${deg}°. Ke arah mana kapal menghadap sekarang?`
  const soal: Soal = {
    id: `gen-arah-${seed}`,
    konsep: 'kompas-arah',
    tanya,
    pilihan: [],
    benar: 0,
    petunjuk: 'Belok kanan berarti searah jarum jam, belok kiri berlawanan. Setiap 45° pindah satu arah mata angin.',
    pembahasan: `Dari ${directionName(directions[start])} belok ${turnNames[side]} ${deg}° melewati ${steps} arah mata angin, sampai di ${name}.`,
    tingkat: level,
  }
  if (level > 1) {
    soal.bentuk = 'arah'
    soal.jawabArah = right
    soal.tanya = tanya.replace('Ke arah mana kapal menghadap sekarang?', 'Ketuk arah hadap kapal sekarang.')
    return { soal, answer: to, correctText: name }
  }
  const options = [to, other, start, (to + 4) % 8, (to + 2) % 8, (to + 6) % 8]
  const unique = [...new Set(options)].slice(0, 4)
  const names = unique.map((i) => directionName(directions[i]))
  const at = Math.min(names.length - 1, Math.floor(r() * names.length))
  const correctAt = names.indexOf(name)
  ;[names[correctAt], names[at]] = [names[at], names[correctAt]]
  soal.pilihan = names
  soal.benar = at
  return { soal, answer: to, correctText: name }
}

const tekanan: Build = (r, level, seed) => {
  const depth = level === 1 ? 10 * int(r, 1, 5) : level === 2 ? 5 * int(r, 2, 12) : int(r, 12, 58)
  const p = 1 + depth / 10
  return numeric({
    id: 'gen-tekanan',
    konsep: 'tekanan-kedalaman',
    seed,
    level,
    r,
    tanya: `Setiap turun 10 m, tekanan air bertambah sekitar 1 atm. Di permukaan, tekanan udara 1 atm. Berapa atm tekanan total pada kedalaman ${depth} m?`,
    answer: p,
    unit: 'atm',
    wrongs: [depth / 10, depth, p + 1],
    petunjuk: 'Hitung tambahan tekanan dari air (kedalaman ÷ 10), lalu jangan lupa tekanan udara 1 atm di permukaan.',
    pembahasan: (c) => `Tambahan dari air = ${fmtNum(depth)} ÷ 10 = ${fmtNum(depth / 10)} atm. Ditambah udara 1 atm: ${c}.`,
    typed: level === 3 || (level === 2 && r() < 0.5),
  })
}

const baterai: Build = (r, level, seed) => {
  let rate: number
  let minutes: number
  if (level === 1) {
    rate = oneOf(r, [5, 10])
    minutes = rate === 5 ? int(r, 8, 20) : int(r, 4, 10)
  } else if (level === 2) {
    rate = oneOf(r, [3, 5, 15])
    minutes = int(r, 3, Math.min(30, Math.floor(100 / rate)))
  } else {
    rate = oneOf(r, [2.5, 7.5, 12.5])
    minutes = rate === 2.5 ? 2 * int(r, 3, 15) : int(r, 1, 3) * 4
  }
  const start = rate * minutes
  return numeric({
    id: 'gen-baterai',
    konsep: 'energi-baterai',
    seed,
    level,
    r,
    tanya: `Baterai surya kapal terisi ${fmtNum(start)}%. Mesin listrik memakai ${fmtNum(rate)}% setiap menit. Berapa menit mesin dapat menyala sampai baterai habis?`,
    answer: minutes,
    unit: 'menit',
    wrongs: [start - rate, start * rate, minutes * 2, minutes / 2],
    petunjuk: 'Bagi isi baterai dengan pemakaian tiap menit.',
    pembahasan: (c) => `Waktu = ${fmtNum(start)}% ÷ ${fmtNum(rate)}% per menit = ${c}.`,
    typed: level === 3 || (level === 2 && r() < 0.5),
  })
}

const tiba: Build = (r, level, seed) => {
  const speed = level === 3 ? oneOf(r, [20, 40, 60]) : oneOf(r, [20, 30, 40, 60])
  const need = level === 1 ? oneOf(r, [30, 60, 90]) : level === 2 ? oneOf(r, [30, 45, 60, 90]) : oneOf(r, [15, 45, 75, 105])
  const dist = (speed * need) / 60
  const fits = r() < 0.5
  const left = fits ? need + 5 * int(r, 2, 6) : Math.max(10, need - 5 * int(r, 2, 4))
  if (level === 3) {
    const c = `${fmtNum(need)} menit`
    return {
      soal: {
        id: `gen-tiba-${seed}`,
        konsep: 'pulang-waktu',
        tanya: `Pelabuhan berjarak ${fmtNum(dist)} km. Kapal berlayar ${fmtNum(speed)} km/jam. Berapa menit waktu yang diperlukan untuk tiba?`,
        pilihan: [],
        benar: 0,
        bentuk: 'angka',
        jawabAngka: need,
        toleransi: 0,
        satuan: 'menit',
        petunjuk: 'Waktu = jarak ÷ kecepatan, lalu ubah jam menjadi menit (× 60).',
        pembahasan: `Waktu = ${fmtNum(dist)} ÷ ${fmtNum(speed)} = ${fmtNum(dist / speed)} jam = ${c}.`,
        tingkat: level,
      },
      answer: need,
      correctText: c,
    }
  }
  const correctText = left >= need ? 'Sempat' : 'Tidak sempat'
  const pilihan = ['Sempat', 'Tidak sempat']
  return {
    soal: {
      id: `gen-tiba-${seed}`,
      konsep: 'pulang-waktu',
      tanya: `Badai tiba ${fmtNum(left)} menit lagi. Pelabuhan berjarak ${fmtNum(dist)} km dan kapal berlayar ${fmtNum(speed)} km/jam. Apakah kapal sempat tiba sebelum badai?`,
      pilihan,
      benar: pilihan.indexOf(correctText),
      petunjuk: 'Hitung waktu tempuh (jarak ÷ kecepatan) dalam menit, lalu bandingkan dengan waktu sebelum badai.',
      pembahasan: `Waktu tempuh = ${fmtNum(dist)} ÷ ${fmtNum(speed)} jam = ${fmtNum(need)} menit. Badai tiba ${fmtNum(left)} menit lagi, jadi kapal ${correctText === 'Sempat' ? 'Sempat tiba lebih dulu' : 'Tidak sempat; badai tiba lebih dulu'}.`,
      tingkat: level,
    },
    answer: need,
    correctText,
  }
}

const table: ReadonlyArray<Generator & { build: Build }> = [
  { id: 'gen-petir-jarak', konsep: 'petir-jarak', range: [680, 5100], build: petirJarak },
  { id: 'gen-sonar', konsep: 'sonar-kedalaman', range: [15, 300], build: sonar },
  { id: 'gen-kecepatan', konsep: 'kecepatan-waktu', range: [1.5, 360], build: kecepatan },
  { id: 'gen-skala', konsep: 'skala-peta', range: [0.5, 20], build: skala },
  { id: 'gen-arah', konsep: 'kompas-arah', range: [0, 7], build: arah },
  { id: 'gen-tekanan', konsep: 'tekanan-kedalaman', range: [2, 7], build: tekanan },
  { id: 'gen-baterai', konsep: 'energi-baterai', range: [3, 30], build: baterai },
  { id: 'gen-tiba', konsep: 'pulang-waktu', range: [15, 105], build: tiba },
]

export const generators: readonly Generator[] = table.map(({ id, konsep, range }) => ({ id, konsep, range }))

export const generatorByKonsep = (konsep: string) => generators.find((g) => g.konsep === konsep)

/** One question with the answer it was built around. The same (id, seed, level) always gives the same one. */
export function generateWithAnswer(id: string, seed: number, level: Level): Generated {
  const g = table.find((x) => x.id === id)
  if (!g) throw new Error(`unknown generator: ${id}`)
  const r = mulberry32(Math.imul(seed | 0, 0x9e3779b1) ^ 0x85ebca6b)
  r()
  return g.build(r, level, seed)
}

export const generate = (id: string, seed: number, level: Level): Soal => generateWithAnswer(id, seed, level).soal
