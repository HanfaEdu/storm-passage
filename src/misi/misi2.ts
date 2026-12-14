import soal from './soal.json'
import { jarakPetir } from './navigasi.ts'
import type { Konteks, Misi } from './konteks.ts'
import { tombol } from './ui.ts'

// Jeda (detik) tiap putaran. Jarak petir = jeda x 343 m/s.
const putaran = [3, 2, 5]
const pilihanJeda = [2, 3, 4, 5]

export function misi2(k: Konteks): Misi {
  let nomor = 0
  let fase: 'diam' | 'menyambar' | 'menunggu' | 'terdengar' = 'diam'
  let mulaiKilat = 0

  const sambar = () => {
    k.ui.tutup()
    k.kendali.sambar(putaran[nomor] * 343)
    k.ui.tombolHud()
    fase = 'menyambar'
  }

  function siap() {
    fase = 'diam'
    k.ui.hud(
      `⚡ Petir ${nomor + 1}/${putaran.length}`,
      'Hitung detik dari kilat sampai guntur.',
      'Jarak = jeda × 343 m/s',
    )
    k.ui.tombolHud(tombol('Panggil petir', sambar, 'bantu'))
    k.ui.tutup()
  }

  function tanya() {
    fase = 'diam'
    const jeda = putaran[nomor]
    k.ui.tanya(
      'Berapa jarak petir itu?',
      {
        tanya: `Petir ${nomor + 1}: hitunganmu tadi berapa detik? Kalikan dengan 343 m/s.`,
        pilihan: pilihanJeda.map((d) => `${jarakPetir(d)} m`),
        benar: pilihanJeda.indexOf(jeda),
        petunjuk: 'Panggil lagi petirnya dan hitung pelan: satu, dua, tiga ...',
      },
      () => {
        nomor++
        if (nomor < putaran.length) return siap()
        k.ui.sembunyikanHud()
        k.kendali.petirAcak(true)
        k.ui.tanya('Satu soal lagi', soal.petir[0], k.selesai)
      },
      tombol('Lihat petir lagi', sambar),
    )
  }

  return {
    judul: 'Misi 2: Jarak Petir',
    pengantar:
      'Badai mendekat! Saat kilat menyambar, mulai berhitung. Berhenti saat guntur terdengar, lalu hitung jaraknya. Nyalakan suara HP.',
    mulai() {
      nomor = 0
      k.kendali.petirAcak(false)
      k.kendali.kamera()
      siap()
    },
    update(_vessel, _sea, time) {
      if (fase === 'menyambar') {
        mulaiKilat = time
        fase = 'menunggu'
      }
      if (fase === 'diam') return
      const lewat = time - mulaiKilat
      if (fase === 'menunggu') {
        k.ui.hud(lewat < 0.9 ? '⚡ KILAT!' : '… hitung terus', 'Tunggu suara guntur.')
        if (lewat < putaran[nomor]) return
        fase = 'terdengar'
        k.ui.hud('🔊 GLEGARRR!', 'Berapa detik hitunganmu?')
        k.ui.tombolHud(tombol('Jawab', tanya, 'bantu'), tombol('Ulangi', sambar, 'bantu'))
      }
    },
  }
}
