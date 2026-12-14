import soal from './soal.json'
import { arahKe, derajat, koordinat, namaArah } from './navigasi.ts'
import type { Konteks, Misi } from './konteks.ts'
import { tombol } from './ui.ts'
import type { buatPelampung } from './pelampung.ts'

// Letak pelampung (meter) terhadap titik awal. Satu pelampung untuk satu soal.
const tujuan = [
  { utara: 220, timur: 60 },
  { utara: 260, timur: 330 },
  { utara: 30, timur: 280 },
]

export function misi1(k: Konteks, pelampung: ReturnType<typeof buatPelampung>): Misi {
  const awal = { x: 0, z: 0 }
  let nomor = 0
  let berlayar = false
  let dibantu = false

  function berikutnya() {
    if (nomor >= tujuan.length) return k.selesai()
    const t = tujuan[nomor]
    pelampung.pasang(awal.x + t.timur, awal.z - t.utara)
    dibantu = false
    const bantu = tombol('Bantuan arah', () => {
      dibantu = true
      bantu.hidden = true
    }, 'bantu')
    k.ui.tombolHud(bantu)
    berlayar = true
    k.kendali.kamera()
    k.ui.tutup()
  }

  return {
    judul: 'Misi 1: Cari Pelampung',
    pengantar:
      'Temukan 3 pelampung. Cocokkan posisi kapalmu dengan koordinat tujuan, lalu jawab soalnya.',
    mulai() {
      awal.x = k.kapal.x
      awal.z = k.kapal.z
      nomor = 0
      berikutnya()
    },
    update() {
      if (!berlayar) return
      const { x, z, haluan } = k.kapal
      const p = pelampung.group.position
      const t = tujuan[nomor]
      const sudut = derajat(haluan)
      const jarak = Math.hypot(p.x - x, p.z - z)
      let judul = `🧭 ${namaArah(sudut)} ${sudut}°`
      if (dibantu)
        judul += ` · tujuan ${namaArah(derajat(arahKe(x, z, p.x, p.z)))}, ${Math.round(jarak / 10) * 10} m`
      k.ui.hud(
        judul,
        `Kapal: ${koordinat(x - awal.x, awal.z - z)}`,
        `Pelampung ${nomor + 1}/${tujuan.length}: ${koordinat(t.timur, t.utara)}`,
      )
      if (jarak >= 28) return
      berlayar = false
      k.ui.tanya(`Pelampung ${nomor + 1} ditemukan`, soal.kompas[nomor], () => {
        pelampung.lepas()
        nomor++
        berikutnya()
      })
    },
  }
}
