// "Nusantara X": kapal ekspedisi masa depan yang bisa berubah jadi kapal selam.
// Ukuran lambung mengikuti kapal asli agar fisika dan percikan ombak tetap pas.
import { TAU } from '../simulation/math.ts'
import { Yard, type Finish, type Pt } from './yard.ts'

const putih: Finish = [0xc9d3dc, 0.3, 0.3]
const grafit: Finish = [0x1d2633, 0.36, 0.55]
const gelap: Finish = [0x0d121a, 0.5, 0.4]
const dek: Finish = [0x2b333d, 0.5, 0.5]
const logam: Finish = [0x93a6b5, 0.25, 0.85]
const jingga: Finish = [0xf0701c, 0.32, 0.2]
const neon: Finish = [0x25e6dc, 0.25, 0.1, 3.2]
const lampu: Finish = [0xffc36b, 0.23, 0.05, 11]
const merah: Finish = [0xff3b30, 0.3, 0.1, 6]
const kaca: Finish = [0x10324a, 0.08, 0.6, -1.25]

const lebar = (z: number) =>
  2.2 - 0.15 * Math.max(z / 6.26, 0) ** 3 - 2.16 * Math.max(-z / 6.76, 0) ** 1.9
const tinggi = (z: number) => 1.3 - 0.02 * z + 0.45 * Math.max(-z / 6.76, 0) ** 2
const stasiun = Array.from({ length: 33 }, (_, i) => -6.76 + i * (13.02 / 32))
const bingkai = (s: number, z: number, w: number, h: number): Pt => [
  s * lebar(z) * w,
  tinggi(z) * h,
  z + Math.max(-z / 6.76, 0) ** 4 * Math.max(0, 1 - h) * 1.2,
]

function lambung(y: Yard) {
  const garis: [number, number, Finish][] = [
    [0.9, 1, putih],
    [1.04, 0.74, putih],
    [1.06, 0.6, jingga],
    [1.03, 0.36, grafit],
    [0.86, 0.02, grafit],
    [0.6, -0.45, gelap],
    [0.1, -0.82, gelap],
    [0, -0.85, gelap],
  ]
  for (const s of [-1, 1]) {
    let lama = stasiun.map((z) => bingkai(s, z, 0.9, 1))
    for (const [w, h, f] of garis.slice(1)) {
      const baru = stasiun.map((z) => bingkai(s, z, w, h))
      y.panel(lama, baru, f, s === 1)
      lama = baru
    }
    y.wire(stasiun.map((z) => bingkai(s, z, 1.045, 0.4)), 0.035, neon, 48)
    y.wire(stasiun.map((z) => bingkai(s, z, 0.905, 1.01)), 0.05, logam, 48)
    // Pagar rendah di buritan.
    for (let z = 1.9; z < 6.1; z += 1.02) {
      const p = bingkai(s, z, 0.86, 1)
      y.rod(p, [p[0], p[1] + 0.55, p[2]], 0.025, logam)
    }
    y.wire(
      stasiun.filter((z) => z > 1.8).map((z) => [s * lebar(z) * 0.86, tinggi(z) + 0.55, z]),
      0.028,
      logam,
    )
  }
  const kiri = stasiun.map((z) => bingkai(-1, z, 0.9, 1))
  const kanan = stasiun.map((z) => bingkai(1, z, 0.9, 1))
  y.panel(kiri, kanan, dek, true)
  // Penutup buritan dan dua nosel pendorong.
  const h = tinggi(6.26)
  y.box([0, h * 0.42, 6.22], [lebar(6.26) * 1.8, h * 1.12, 0.12], grafit, 0.04)
  for (const x of [-0.95, 0.95]) {
    y.ring([x, 0.55, 6.3], 0.34, 0.09, logam)
    y.ring([x, 0.55, 6.32], 0.2, 0.05, neon)
  }
}

function anjungan(y: Yard) {
  // Dudukan rendah, lalu kubah kaca memanjang.
  y.box([0, 1.66, -0.5], [3.02, 0.62, 5.0], putih, 0.28)
  y.box([0, 2.0, -0.5], [3.08, 0.09, 4.7], gelap, 0.03)
  y.sphere([0, 2.02, -0.75], [1.34, 1.28, 2.4], kaca)
  // Rusuk kubah.
  for (const z of [-1.9, -0.7, 0.55]) {
    const r = Math.sqrt(1 - ((z + 0.75) / 2.4) ** 2)
    const path: Pt[] = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * Math.PI
      return [Math.cos(a) * 1.36 * r, 2.02 + Math.sin(a) * 1.3 * r, z]
    })
    y.wire(path, 0.045, logam, 24)
  }
  y.box([0, 2.32, 1.95], [2.1, 1.2, 0.9], grafit, 0.34)
  y.box([0, 2.45, 2.42], [1.5, 0.08, 0.04], neon)
  // Busur sensor dengan lampu sorot di puncaknya.
  const busur: Pt[] = [
    [-1.55, 1.75, -1.2],
    [-1.2, 3.55, -2.0],
    [0, 4.36, -2.4],
    [1.2, 3.55, -2.0],
    [1.55, 1.75, -1.2],
  ]
  y.wire(busur, 0.09, putih, 36)
  y.box([0, 4.5, -2.4], [0.5, 0.26, 0.4], gelap, 0.08)
  y.sphere([0, 4.501, -2.62], [0.14, 0.11, 0.07], lampu)
}

function buritan(y: Yard) {
  for (const s of [-1, 1]) {
    // Sirip ekor menyapu ke belakang.
    const bawah: Pt[] = [
      [s * 1.5, 1.35, 3.0],
      [s * 1.62, 1.33, 4.9],
    ]
    const atas: Pt[] = [
      [s * 2.05, 3.7, 4.9],
      [s * 2.1, 3.7, 5.7],
    ]
    y.panel(bawah, atas, putih, s === 1)
    y.panel(bawah, atas, grafit, s === -1)
    y.rod(atas[0], atas[1], 0.05, neon)
    y.sphere([s * 2.1, 3.76, 5.7], [0.07, 0.07, 0.07], s < 0 ? merah : neon)
    // Tiang lampu dek.
    y.rod([s * 1.36, 1.3, 4.54], [s * 1.36, 2.56, 4.54], 0.05, logam)
    y.sphere([s * 1.36, 2.62, 4.54], [0.13, 0.09, 0.13], lampu)
  }
  y.box([0, 1.5, 4.1], [1.5, 0.34, 1.5], grafit, 0.12)
  y.ring([0, 1.69, 4.1], 0.52, 0.035, neon, [TAU / 4, 0, 0])
  // Haluan: lampu navigasi dan sirip kecil.
  y.box([0, 1.82, -5.6], [0.09, 0.3, 1.3], logam, 0.02, [-0.12, 0, 0])
  y.sphere([0, 2.02, -6.1], [0.08, 0.08, 0.08], neon)
}

export function badanKapal(y: Yard) {
  lambung(y)
  anjungan(y)
  buritan(y)
}

/** Pendorong samping: sisi -1 kiri, 1 kanan. Digambar terhadap titik engselnya. */
export function pendorong(y: Yard, s: number) {
  const x = s * 0.62
  y.box([x / 2, -0.04, 0], [0.62, 0.12, 1.3], logam, 0.04)
  y.rod([x, -0.08, -1.5], [x, -0.08, 1.5], 0.36, putih, 0.36, 16)
  y.sphere([x, -0.08, -1.5], [0.36, 0.36, 0.75], jingga)
  y.rod([x, -0.08, 1.5], [x, -0.08, 1.9], 0.36, grafit, 0.27, 16)
  y.ring([x, -0.08, 1.92], 0.24, 0.05, neon)
  y.box([x + s * 0.36, -0.08, 0.1], [0.03, 0.07, 1.9], neon)
}

/** Antena putar di atas penutup mesin. */
export function antena(y: Yard) {
  y.rod([0, 0, 0], [0, 0.55, 0], 0.05, logam)
  y.ring([0, 0.62, 0], 0.46, 0.04, logam, [TAU / 4, 0, 0])
  y.box([0, 0.62, 0], [1.25, 0.1, 0.16], putih, 0.04)
  y.sphere([0.62, 0.62, 0], [0.07, 0.07, 0.07], merah)
}
