// Hitungan kompas dan koordinat. Di dunia 3D, sumbu +X = Timur dan -Z = Utara.

export const arahMataAngin = [
  'Utara',
  'Timur Laut',
  'Timur',
  'Tenggara',
  'Selatan',
  'Barat Daya',
  'Barat',
  'Barat Laut',
]

/** Sudut kompas 0-359: 0 = Utara, searah jarum jam. */
export function derajat(radian: number) {
  return ((Math.round((radian * 180) / Math.PI) % 360) + 360) % 360
}

export function namaArah(sudut: number) {
  return arahMataAngin[Math.round(sudut / 45) % 8]
}

/** Arah (radian) dari satu titik ke titik lain, selaras dengan haluan kapal. */
export function arahKe(dariX: number, dariZ: number, keX: number, keZ: number) {
  return Math.atan2(keX - dariX, dariZ - keZ)
}

/** Koordinat terhadap titik awal pelayaran, dibulatkan per 10 m. */
export function koordinat(timur: number, utara: number) {
  const bulat = (n: number) => Math.round(n / 10) * 10
  const t = bulat(timur),
    u = bulat(utara)
  return `${Math.abs(u)} m ${u < 0 ? 'Selatan' : 'Utara'}, ${Math.abs(t)} m ${t < 0 ? 'Barat' : 'Timur'}`
}

/** Petunjuk belok dari haluan (radian) menuju suatu arah (radian). */
export function relatif(haluan: number, tujuan: number) {
  const selisih = Math.atan2(Math.sin(tujuan - haluan), Math.cos(tujuan - haluan))
  if (Math.abs(selisih) < 0.3) return 'lurus'
  if (Math.abs(selisih) > 2.6) return 'di belakang'
  return selisih > 0 ? 'belok kanan' : 'belok kiri'
}

/** Jarak petir (m) dari jeda kilat ke guntur, dibulatkan per 10 m. */
export function jarakPetir(detik: number) {
  return Math.round((detik * 343) / 10) * 10
}
