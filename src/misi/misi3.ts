import soal from './soal.json'
import type { Konteks, Misi } from './konteks.ts'
import { tombol } from './ui.ts'
import type { LautDalam } from '../selam/laut-dalam.ts'

export function misi3(k: Konteks, laut: LautDalam, selam: (ya: boolean) => void): Misi {
  let fase: 'diam' | 'cari' | 'naik' | 'sembur' = 'diam'
  let dekat = 0
  let lama = 0
  let diantar = false

  function akhir() {
    selam(false)
    k.ui.sembunyikanHud()
    k.selesai()
  }

  function temukan() {
    fase = 'diam'
    k.ui.tombolHud()
    k.ui.tanya('Paus ditemukan', soal.paus[0], () => {
      fase = 'naik'
      lama = 0
      laut.naik()
      k.ui.tutup()
    })
  }

  function usai() {
    fase = 'diam'
    k.ui.tanya('Lihat semburannya!', soal.paus[1], () =>
      k.ui.tanya('Terakhir', soal.paus[2], akhir),
    )
  }

  return {
    judul: 'Misi 3: Jejak Paus',
    pengantar:
      'Kapalmu berubah menjadi kapal selam! Cari paus di bawah laut. Tuas ke atas = naik, ke bawah = turun, kiri/kanan = belok. Di laptop: W/S dan A/D.',
    mulai() {
      laut.reset()
      selam(true)
      fase = 'cari'
      dekat = lama = 0
      diantar = false
      k.ui.tombolHud(
        tombol('Antar ke paus', () => {
          diantar = true
        }, 'bantu'),
      )
      k.ui.tutup()
    },
    selam(dt, helm) {
      const info = laut.update(dt, diantar ? laut.kemudiOtomatis() : helm)
      if (fase === 'diam') return
      lama += dt
      const tegak = info.selisih > 3 ? 'di atas' : info.selisih < -3 ? 'di bawah' : 'sejajar'
      if (fase === 'cari') {
        k.ui.hud(`🐋 ${Math.round(info.jarak)} m · ${info.belok}`, `Paus ${tegak} kapal selammu.`)
        dekat = info.jarak < 14 ? dekat + dt : 0
        if (dekat > 1) temukan()
      } else if (fase === 'naik') {
        k.ui.hud(
          '🐋 Paus naik untuk bernapas',
          `Ikuti ke permukaan! ${Math.round(info.jarak)} m · ${info.belok}`,
          `Kedalamanmu ${Math.round(info.kedalaman)} m`,
        )
        const ikut = laut.pausDiPermukaan && info.kedalaman < 8 && info.jarak < 40
        if (ikut || lama > 25) {
          fase = 'sembur'
          lama = 0
          laut.sembur()
          k.ui.tombolHud()
        }
      } else {
        k.ui.hud('🐋 Paus menyembur!', 'Perhatikan apa yang keluar.')
        if (lama > 5) usai()
      }
    },
  }
}
