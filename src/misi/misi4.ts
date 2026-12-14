import soal from './soal.json'
import { arahKe, relatif } from './navigasi.ts'
import type { Konteks, Misi } from './konteks.ts'
import type { buatMercusuar } from './pelampung.ts'

const jarakPelabuhan = 600
const batasWaktu = 60
const laju = 12

export function misi4(k: Konteks, mercusuar: ReturnType<typeof buatMercusuar>): Misi {
  let fase: 'diam' | 'siap' | 'pulang' = 'diam'
  let berangkat = 0

  function layar() {
    mercusuar.pasang(
      k.kapal.x + jarakPelabuhan * Math.sin(k.kapal.haluan),
      k.kapal.z - jarakPelabuhan * Math.cos(k.kapal.haluan),
    )
    fase = 'siap'
    k.kendali.kecepatan(laju)
    k.kendali.kamera()
    k.ui.tombolHud()
    k.ui.tutup()
  }

  function berhenti() {
    fase = 'diam'
    k.kendali.kecepatan(null)
    k.ui.sembunyikanHud()
  }

  return {
    judul: 'Misi 4: Pulang Sebelum Badai',
    pengantar: 'Hitung dulu, baru berlayar. Capai mercusuar pelabuhan sebelum badai besar datang.',
    mulai() {
      k.ui.tanya('Hitung waktunya', soal.pulang[0], () =>
        k.ui.tanya('Pilih kecepatan', soal.pulang[1], () =>
          k.ui.kartu('Siap berangkat', `Kecepatan diatur ${laju} m/s. Arahkan kapal ke mercusuar bercahaya.`, 'Berangkat', layar),
        ),
      )
    },
    update(_vessel, _sea, time) {
      if (fase === 'siap') {
        berangkat = time
        fase = 'pulang'
      }
      if (fase !== 'pulang') return
      const { x, z, haluan } = k.kapal
      const p = mercusuar.group.position
      const jarak = Math.hypot(p.x - x, p.z - z)
      const sisa = batasWaktu - (time - berangkat)
      k.ui.hud(
        `⛈️ Badai tiba ${Math.max(0, Math.ceil(sisa))} detik`,
        `Mercusuar ${Math.round(jarak / 10) * 10} m · ${relatif(haluan, arahKe(x, z, p.x, p.z))}`,
        `Kecepatan ${laju} m/s`,
      )
      if (jarak < 45) {
        berhenti()
        mercusuar.lepas()
        k.ui.kartu('Selamat sampai!', `Kamu tiba dengan sisa waktu ${Math.max(0, Math.floor(sisa))} detik.`, 'Lihat rangkuman', k.selesai)
      } else if (sisa <= 0) {
        berhenti()
        mercusuar.lepas()
        k.ui.kartu('Badai sudah datang', 'Arahkan kapal lurus ke mercusuar, lalu coba lagi.', 'Coba lagi', layar)
      }
    },
  }
}
