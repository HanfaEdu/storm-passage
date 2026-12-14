import type { BufferGeometry } from 'three'
import { buatMercusuar, buatPelampung } from './pelampung.ts'
import { buatUI, el, tombol } from './ui.ts'
import type { Kendali, Konteks, Misi } from './konteks.ts'
import { misi1 } from './misi1.ts'
import { misi2 } from './misi2.ts'
import { misi3 } from './misi3.ts'
import { misi4 } from './misi4.ts'
import { LautDalam } from '../selam/laut-dalam.ts'
import type { Sea } from '../ocean/spectrum.ts'
import type { Helm, Vessel } from '../simulation/vessel.ts'

export function buatMisi(kendali: Kendali, bentuk: BufferGeometry[]) {
  const pelampung = buatPelampung()
  const mercusuar = buatMercusuar()
  const laut = new LautDalam(bentuk)
  const ui = buatUI((d) => kendali.tahan(d))
  const kapal = { x: 0, z: 0, haluan: 0 }
  let nama = ''
  let nomor = 0
  let awalMisi = 0
  let menyelam = false
  let hemat = kendali.hematAwal
  kendali.hemat(hemat)

  const konteks: Konteks = {
    kendali,
    ui,
    kapal,
    selesai() {
      nomor++
      if (nomor >= daftar.length) return rangkuman()
      pengantar()
    },
  }
  const daftar: Misi[] = [
    misi1(konteks, pelampung),
    misi2(konteks),
    misi3(konteks, laut, (ya) => (menyelam = ya)),
    misi4(konteks, mercusuar),
  ]

  function pengantar() {
    ui.sembunyikanHud()
    const m = daftar[nomor]
    ui.kartu(m.judul, m.pengantar, 'Mulai misi', () => {
      kendali.suara()
      m.mulai()
    })
  }

  function centang(teks: string, nilai: boolean, ubah: (v: boolean) => void) {
    const kotak = el('input')
    kotak.type = 'checkbox'
    kotak.checked = nilai
    kotak.addEventListener('change', () => ubah(kotak.checked))
    const label = el('label')
    label.append(kotak, teks)
    return { label, kotak }
  }

  function layarAwal() {
    ui.sembunyikanHud()
    ui.ulang()
    const isian = el('input')
    isian.type = 'text'
    isian.maxLength = 30
    isian.placeholder = 'Nama nakhoda'
    isian.value = nama
    isian.setAttribute('aria-label', 'Nama nakhoda')
    const kilat = centang(
      'Tampilkan kilatan petir',
      !matchMedia('(prefers-reduced-motion: reduce)').matches,
      () => {},
    )
    const irit = centang('Mode hemat (untuk laptop lama)', hemat, (v) => {
      hemat = v
      kendali.hemat(v)
    })
    // Di HP grafis penuh bisa membuat layar putih, jadi mode hemat tidak bisa dimatikan.
    irit.label.hidden = kendali.hematAwal
    const pilih = el('select')
    pilih.setAttribute('aria-label', 'Mulai dari misi')
    daftar.forEach((m, i) => pilih.add(new Option(m.judul, String(i))))
    pilih.value = String(awalMisi)
    const form = el('form')
    form.append(isian, el('p'), pilih, el('p'), kilat.label, irit.label, el('button', 'Mulai berlayar', 'utama'))
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      kendali.suara()
      nama = isian.value.trim() || 'Nakhoda'
      kendali.petir(kilat.kotak.checked)
      awalMisi = 0
      nomor = Number(pilih.value)
      pengantar()
    })
    ui.tampil(
      el('h2', 'Nusantara X'),
      el('p', 'Empat misi menantimu: membaca kompas, mengukur petir, menyelam mencari paus, dan pulang sebelum badai.'),
      form,
    )
  }

  function rangkuman() {
    ui.sembunyikanHud()
    const daftarSalah = el('ul')
    for (const s of ui.salah) daftarSalah.append(el('li', s))
    const benar = Math.max(0, ui.dijawab - ui.salah.size)
    ui.tampil(
      el('h2', `Ekspedisi selesai, ${nama}!`),
      el('p', `Benar pada percobaan pertama: ${benar} dari ${ui.dijawab} soal.`),
      ...(ui.salah.size ? [el('p', 'Bahas lagi bersama guru:'), daftarSalah] : []),
      tombol('Main lagi', layarAwal, 'utama'),
    )
  }

  layarAwal()

  return {
    group: [pelampung.group, mercusuar.group],
    laut,
    get menyelam() {
      return menyelam
    },
    update(vessel: Vessel, sea: Sea, time: number) {
      kapal.x = vessel.position.x
      kapal.z = vessel.position.z
      kapal.haluan = vessel.heading
      pelampung.update(sea, time)
      mercusuar.update(sea, time)
      daftar[nomor]?.update?.(vessel, sea, time)
    },
    selam(dt: number, helm: Helm) {
      daftar[nomor]?.selam?.(dt, helm)
    },
  }
}
