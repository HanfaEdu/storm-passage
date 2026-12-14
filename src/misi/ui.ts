import style from './misi.css?inline'

export interface Soal {
  tanya: string
  pilihan: string[]
  benar: number
  petunjuk: string
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, teks = '', kelas = '') {
  const node = document.createElement(tag)
  node.textContent = teks
  if (kelas) node.className = kelas
  return node
}

export function tombol(teks: string, aksi: () => void, kelas = '') {
  const b = el('button', teks, kelas)
  b.type = 'button'
  b.addEventListener('click', aksi)
  return b
}

/** Panel atas (HUD) dan kartu tengah. `tahan` membekukan laut selama kartu tampil. */
export function buatUI(tahan: (ditahan: boolean) => void) {
  const root = el('div')
  root.id = 'misi'
  const hud = el('div', '', 'hud')
  const judul = el('div', '', 'kompas')
  const baris1 = el('div', '', 'baris')
  const baris2 = el('div', '', 'baris')
  const aksi = el('div', '', 'aksi')
  hud.append(judul, baris1, baris2, aksi)
  hud.hidden = true
  const layar = el('div', '', 'layar')
  const kartu = el('div', '', 'kartu')
  layar.append(kartu)
  root.append(hud, layar)
  document.head.append(el('style', style))
  document.body.append(root)
  /** Soal yang pernah dijawab salah, untuk rangkuman. */
  const salah = new Set<string>()
  let dijawab = 0

  // Hanya menulis bila berubah, agar HUD tidak digambar ulang tiap bingkai.
  function tulis(node: HTMLElement, teks: string) {
    if (node.textContent !== teks) node.textContent = teks
  }
  function tampil(...isi: Node[]) {
    tahan(true)
    kartu.replaceChildren(...isi)
    layar.hidden = false
  }
  function tutup() {
    layar.hidden = true
    tahan(false)
  }
  return {
    salah,
    tampil,
    tutup,
    get dijawab() {
      return dijawab
    },
    ulang() {
      salah.clear()
      dijawab = 0
    },
    hud(a: string, b = '', c = '') {
      hud.hidden = false
      tulis(judul, a)
      tulis(baris1, b)
      tulis(baris2, c)
    },
    tombolHud(...isi: HTMLButtonElement[]) {
      aksi.replaceChildren(...isi)
    },
    sembunyikanHud() {
      hud.hidden = true
      aksi.replaceChildren()
    },
    kartu(judulKartu: string, teks: string, label: string, lanjut: () => void) {
      const b = tombol(label, lanjut, 'utama')
      tampil(el('h2', judulKartu), el('p', teks), b)
    },
    tanya(judulKartu: string, s: Soal, benar: () => void, ...tambahan: Node[]) {
      const umpan = el('p', '', 'umpan')
      const pilihan = s.pilihan.map((teks, i) => {
        const b = tombol(teks, () => {
          if (i !== s.benar) {
            salah.add(s.tanya)
            b.disabled = true
            umpan.textContent = `Belum tepat. ${s.petunjuk}`
            return
          }
          dijawab++
          const lanjut = tombol('Lanjut', benar, 'utama')
          tampil(el('h2', 'Benar!'), el('p', `Jawabannya: ${teks}.`), lanjut)
        })
        return b
      })
      tampil(el('h2', judulKartu), el('p', s.tanya), ...pilihan, ...tambahan, umpan)
    },
  }
}
export type UI = ReturnType<typeof buatUI>
