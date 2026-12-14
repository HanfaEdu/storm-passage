import style from './misi.css?inline'
import soal from './soal.json'
import { arahKe, derajat, koordinat, namaArah } from './navigasi.ts'
import { buatPelampung } from './pelampung.ts'
import type { Sea } from '../ocean/spectrum.ts'
import type { Vessel } from '../simulation/vessel.ts'

// Letak pelampung (meter) terhadap titik awal. Satu pelampung untuk satu soal.
const tujuan = [
  { utara: 220, timur: 60 },
  { utara: 260, timur: 330 },
  { utara: 30, timur: 280 },
]
const jarakSampai = 28

interface Kendali {
  tahan(ditahan: boolean): void
  petir(nyala: boolean): void
  kamera(): void
  hematAwal: boolean
  hemat(nyala: boolean): void
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, teks = '', kelas = '') {
  const node = document.createElement(tag)
  node.textContent = teks
  if (kelas) node.className = kelas
  return node
}

export function buatMisi(kendali: Kendali) {
  const pelampung = buatPelampung()
  const gaya = el('style', style)
  const root = el('div')
  root.id = 'misi'
  const hud = el('div', '', 'hud')
  const kompas = el('div', '', 'kompas')
  const posisi = el('div', '', 'baris')
  const sasaran = el('div', '', 'baris')
  const bantu = el('button', 'Bantuan arah', 'bantu')
  bantu.type = 'button'
  hud.append(kompas, posisi, sasaran, bantu)
  hud.hidden = true
  const layar = el('div', '', 'layar')
  const kartu = el('div', '', 'kartu')
  layar.append(kartu)
  root.append(hud, layar)
  document.head.append(gaya)
  document.body.append(root)

  let nama = ''
  let hemat = kendali.hematAwal
  kendali.hemat(hemat)
  let nomor = -1
  let berlayar = false
  let pakaiBantuan = false
  let salah: string[] = []
  let nilai = 0
  const awal = { x: 0, z: 0 }
  const kapal = { x: 0, z: 0 }

  function tombol(teks: string, aksi: () => void, kelas = '') {
    const b = el('button', teks, kelas)
    b.type = 'button'
    b.addEventListener('click', aksi)
    return b
  }
  function tampil(...isi: Node[]) {
    kartu.replaceChildren(...isi)
    layar.hidden = false
  }
  function tutup() {
    layar.hidden = true
    kendali.tahan(false)
  }

  bantu.addEventListener('click', () => {
    pakaiBantuan = true
    bantu.hidden = true
  })

  function layarAwal() {
    const isian = el('input')
    isian.type = 'text'
    isian.maxLength = 30
    isian.placeholder = 'Nama nakhoda'
    isian.value = nama
    isian.setAttribute('aria-label', 'Nama nakhoda')
    const petir = el('input')
    petir.type = 'checkbox'
    petir.checked = !matchMedia('(prefers-reduced-motion: reduce)').matches
    const label = el('label')
    label.append(petir, 'Tampilkan kilatan petir')
    const irit = el('input')
    irit.type = 'checkbox'
    irit.checked = hemat
    irit.addEventListener('change', () => {
      hemat = irit.checked
      kendali.hemat(hemat)
    })
    const labelIrit = el('label')
    labelIrit.append(irit, 'Mode hemat (untuk laptop lama)')
    // Di HP grafis penuh bisa membuat layar putih, jadi mode hemat tidak bisa dimatikan.
    labelIrit.hidden = kendali.hematAwal
    const form = el('form')
    const mulai = el('button', 'Mulai berlayar', 'utama')
    form.append(isian, el('p'), label, labelIrit, mulai)
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      nama = isian.value.trim() || 'Nakhoda'
      kendali.petir(petir.checked)
      awal.x = kapal.x
      awal.z = kapal.z
      nomor = -1
      nilai = 0
      salah = []
      hud.hidden = false
      berikutnya()
    })
    kendali.tahan(true)
    tampil(
      el('h2', 'Misi 1: Cari Pelampung'),
      el('p', 'Temukan 3 pelampung. Cocokkan posisi kapalmu dengan koordinat tujuan, lalu jawab soalnya.'),
      form,
    )
  }

  function berikutnya() {
    nomor++
    if (nomor >= tujuan.length) return rangkuman()
    const t = tujuan[nomor]
    pelampung.pasang(awal.x + t.timur, awal.z - t.utara)
    sasaran.replaceChildren(`Pelampung ${nomor + 1}/${tujuan.length}: `, el('b', koordinat(t.timur, t.utara)))
    pakaiBantuan = false
    bantu.hidden = false
    berlayar = true
    kendali.kamera()
    tutup()
  }

  function tanya() {
    berlayar = false
    kendali.tahan(true)
    const s = soal[nomor % soal.length]
    const umpan = el('p', '', 'umpan')
    let pertama = true
    const pilihan = s.pilihan.map((teks, i) => {
      const b = tombol(teks, () => {
        if (i !== s.benar) {
          if (pertama) salah.push(s.tanya)
          pertama = false
          b.disabled = true
          umpan.textContent = `Belum tepat. ${s.petunjuk}`
          return
        }
        if (pertama) nilai++
        pelampung.lepas()
        const lanjut = tombol('Lanjut berlayar', berikutnya, 'utama')
        tampil(el('h2', 'Benar!'), el('p', `Jawabannya: ${teks}.`), lanjut)
        lanjut.focus()
      })
      return b
    })
    tampil(el('h2', `Pelampung ${nomor + 1} ditemukan`), el('p', s.tanya), ...pilihan, umpan)
  }

  function rangkuman() {
    berlayar = false
    kendali.tahan(true)
    hud.hidden = true
    pelampung.lepas()
    const daftar = el('ul')
    for (const s of salah) daftar.append(el('li', s))
    tampil(
      el('h2', `Misi selesai, ${nama}!`),
      el('p', `Benar pada percobaan pertama: ${nilai} dari ${tujuan.length}.`),
      ...(salah.length ? [el('p', 'Bahas lagi bersama guru:'), daftar] : []),
      tombol('Main lagi', () => {
        layarAwal()
      }, 'utama'),
    )
  }

  layarAwal()

  return {
    group: pelampung.group,
    update(vessel: Vessel, sea: Sea, time: number) {
      kapal.x = vessel.position.x
      kapal.z = vessel.position.z
      pelampung.update(sea, time)
      if (!berlayar) return
      const t = pelampung.group.position
      const haluan = derajat(vessel.heading)
      kompas.textContent = `🧭 ${namaArah(haluan)} ${haluan}°`
      posisi.replaceChildren('Kapal: ', el('b', koordinat(kapal.x - awal.x, awal.z - kapal.z)))
      const jarak = Math.hypot(t.x - kapal.x, t.z - kapal.z)
      if (pakaiBantuan) {
        const arah = namaArah(derajat(arahKe(kapal.x, kapal.z, t.x, t.z)))
        kompas.textContent += ` · tujuan: ${arah}, ${Math.round(jarak / 10) * 10} m`
      }
      if (jarak < jarakSampai) tanya()
    },
  }
}
