# Rencana Pengembangan Storm Passage → Game Lengkap

Dokumen ini adalah rencana kerja yang bisa dieksekusi langsung, fase demi fase, oleh agen
(Sonnet) atau pengembang. Setiap fase berisi: tujuan, file yang dibuat/diubah, langkah, dan
**kriteria selesai** yang bisa diuji. Kerjakan fase **berurutan**; setiap fase = satu commit
(atau beberapa commit kecil) yang tetap lulus `npm test` dan `npm run build`.

---

## 0. Kondisi saat ini (hasil audit kode)

| Bagian | Isi sekarang | Catatan |
| --- | --- | --- |
| Entry | `src/main.ts` | Merakit renderer WebGL2, laut, kapal, semprotan, kilat, kamera, post-process, loop `tick()` |
| Simulasi | `src/simulation/vessel.ts` | Fisika kapal 24 probe apung. Field berguna: `position`, `heading`, `speed`, `impact`, `slam`, `pitch`, `roll` |
| Kamera | `src/simulation/camera.ts` (`Chase`) | Satu mode: orbit/kejar dengan zoom 8.8–55 m, jaga jarak di atas ombak |
| Kontrol | `src/simulation/controls.ts`, `touch.ts` | Keyboard WASD/panah, drag kamera, joystick + slider zoom di HP. Fungsi `notify()` = toast |
| Event | `src/simulation/encounters.ts` | Paus, ubur-ubur, reruntuhan, gelombang raksasa (rogue wave) |
| Kualitas | flag `compact` (= layar sentuh) di `main.ts` | Hanya 2 tingkat tersembunyi: HP (hemat) vs desktop (penuh). Pengguna tidak bisa memilih |
| UI | Semua CSS + HTML di `index.html` | Tombol pengaturan kiri atas (hanya 1 opsi), toast `#notice` di bawah-tengah |
| Gameplay | **Tidak ada** | Sandbox bebas: tidak ada misi, tujuan, skor, menu, kalah/menang |
| Tes | `test/*.test.mjs` (node:test) | Menguji fisika, laut, encounter. Dijalankan `npm test` |

### Bug UI yang sudah dikonfirmasi (screenshot Playwright, iPhone 13)

1. **Toast menutupi kontrol.** `#notice` (posisi `bottom: 7vh`, lebar `max-content` sampai
   94vw) jatuh tepat di atas joystick kiri dan slider zoom kanan. Teks bantuan (H) yang
   panjang terbungkus jadi 4 baris dan menutup joystick sepenuhnya.
2. **Toast vs panel/tombol kiri atas.** Tidak ada "zona" HUD; toast, tombol pengaturan, dan
   panel pengaturan semuanya `position: fixed` tanpa koordinasi. Saat tombol diklik, panel
   terbuka dan toast (mis. "Rare encounters on") muncul bersamaan → saling menutupi. Toast
   baru juga langsung menimpa toast lama (`innerText` diganti) tanpa antrean.
3. Teks bantuan (H) memakai toast, padahal isinya panjang — harus jadi panel tersendiri.

---

## Jawaban: perlukah pilihan kualitas grafis?

**Ya, perlu.** Game ini memakai FFT laut 3 lapis, hingga 65 rb partikel semprotan, 37 rb tetes
hujan, MSAA 4×, bloom 5 tingkat, dan 3 render-target bawah laut. HP kelas menengah bisa
panas/lambat, sementara PC kuat tidak dapat tampilan terbaiknya kalau dipaksa hemat.

Rekomendasi:
- Pilihan: **Hemat (Low) · Sedang (Medium) · Tinggi (High)**, ditambah opsi **Otomatis**.
- **Default = Hemat** (sesuai keinginan), kecuali pengguna sudah pernah memilih (disimpan di
  `localStorage`).
- Ada **penjaga FPS**: bila rata-rata FPS < 24 selama 6 detik, tampilkan toast
  "Grafis terasa berat. Turunkan ke Hemat?" dengan tombol aksi. Jangan turunkan diam-diam.
- Detail angka per tingkat ada di **Fase 2**.

---

## Prinsip yang wajib dijaga selama eksekusi

1. **Tetap ringan.** Tanpa framework UI (tidak pakai React). Vanilla TypeScript + CSS.
   Tanpa aset unduhan besar: semua objek baru (pelampung, mercusuar, rakit, pelabuhan) dibuat
   **prosedural** dari geometri Three.js sederhana. Ikon = SVG inline. Font = font sistem.
   Total bundle JS baru < 60 KB (minified, sebelum gzip).
2. **Jangan merusak fisika & visual yang ada.** Tes lama di `test/` harus tetap lulus tanpa
   diubah angkanya. Kalau perlu field baru di `Vessel`, tambahkan — jangan ubah perilaku `step()`.
3. **Logika murni terpisah dari DOM/WebGL** agar bisa dites di Node (`node --test`):
   misi, integritas lambung, antrean toast, preset kualitas → file `.ts` tanpa `document`/`window`.
4. **Bahasa UI: Indonesia (default) + Inggris**, lewat satu kamus `src/ui/strings.ts`.
5. **Aksesibilitas**: semua tombol punya `aria-label`, fokus keyboard terlihat,
   `prefers-reduced-motion` mematikan guncangan kamera & animasi UI, opsi `?lightning=off` tetap ada.
6. Ikuti gaya kode yang ada: TypeScript strict, tanpa titik koma, kutip tunggal, indentasi 2 spasi.

---

## Struktur file baru (target akhir)

```
src/
  ui/
    hud.css            ← semua CSS dipindah dari index.html + CSS baru
    strings.ts         ← kamus teks id/en + fungsi t(key)
    layout.ts          ← zona HUD & util (safe-area)
    toast.ts           ← antrean toast (logika murni ToastQueue + renderer DOM)
    toast-queue.ts     ← logika murni antrean (dites di Node)
    menu.ts            ← menu utama, menu jeda, layar hasil misi
    settings.ts        ← panel pengaturan lengkap
    hud.ts             ← speedometer, kompas, kartu tujuan, bar lambung, penanda arah
    radar.ts           ← radar mini (canvas 2D kecil)
    help.ts            ← panel bantuan/kontrol
  game/
    quality.ts         ← preset kualitas + penyimpanan + deteksi otomatis (logika murni)
    fps-guard.ts       ← pemantau FPS (logika murni)
    hull.ts            ← integritas lambung (logika murni)
    missions.ts        ← definisi misi (data)
    mission-runner.ts  ← mesin misi (logika murni)
    progress.ts        ← simpan/baca progres (localStorage, dibungkus try/catch)
  world/
    buoy.ts            ← pelampung bercahaya prosedural (InstancedMesh)
    lighthouse.ts      ← mercusuar + sorot cahaya berputar
    raft.ts            ← rakit penyintas + suar (flare)
    harbor.ts          ← dermaga/pemecah ombak sederhana (tujuan akhir)
    marker.ts          ← cincin checkpoint berdenyut di permukaan air
  simulation/
    cameras.ts         ← pengelola mode kamera (Kejar / Anjungan / Sinematik)
test/
  quality.test.mjs
  toast.test.mjs
  hull.test.mjs
  missions.test.mjs
  cameras.test.mjs
scripts/
  layout-check.mjs     ← cek tabrakan elemen HUD dengan Playwright di 4 ukuran layar
```

---

## FASE 1 — Rapikan HUD & perbaiki toast (prioritas tertinggi)

**Tujuan:** tidak ada lagi elemen UI yang saling tumpuk di ukuran layar mana pun.

### 1.1 Pindahkan CSS
- Pindahkan seluruh isi `<style>` di `index.html` **kecuali** gaya `#loading` (yang harus
  tampil sebelum JS dimuat) ke `src/ui/hud.css`. Impor di `src/main.ts`: `import './ui/hud.css'`.
- Definisikan variabel di `:root`:
  ```css
  :root {
    --safe-t: env(safe-area-inset-top, 0px);
    --safe-r: env(safe-area-inset-right, 0px);
    --safe-b: env(safe-area-inset-bottom, 0px);
    --safe-l: env(safe-area-inset-left, 0px);
    --gap: 12px;
    --btn: 44px;                 /* ukuran tombol sentuh minimum */
    --top-bar: calc(var(--safe-t) + var(--gap) + var(--btn));   /* bawah baris tombol atas */
    --panel-bg: #071624e6;
    --line: #bddfff38;
    --accent: #ffbc74;
    --ok: #3fd0a4;
    --warn: #ff8a5c;
  }
  ```

### 1.2 Zona HUD (aturan tata letak tetap)
Buat wadah `<div id="hud">` (fixed, inset 0, `pointer-events: none`; anak yang interaktif
diberi `pointer-events: auto`). Bagi layar menjadi zona:

| Zona | Posisi | Isi |
| --- | --- | --- |
| **Kiri-atas** | `top: safe-t+12`, `left: safe-l+12` | Tombol Menu/Jeda (☰) + tombol Pengaturan |
| **Tengah-atas** | di bawah baris atas, lihat 1.3 | **Toast** |
| **Atas-tengah (baris)** | `top: safe-t+12`, di antara zona kiri & kanan | Kompas (Fase 5) |
| **Kanan-atas** | `top: safe-t+12`, `right: safe-r+12` | Tombol Kamera, Radar mini |
| **Kiri-bawah** | (sudah ada) | Joystick (HP) |
| **Kanan-bawah** | (sudah ada) | Slider zoom (HP) |
| **Tengah-bawah** | di atas safe-area, di antara joystick & zoom | Speedometer + bar lambung |

### 1.3 Toast baru (`src/ui/toast-queue.ts` + `src/ui/toast.ts`)
- **Posisi:** `top: calc(var(--top-bar) + 10px)`, `left: 50%`, `transform: translateX(-50%)`.
  Lebar maksimum: `min(420px, calc(100vw - 2 * (var(--btn) + 2*var(--gap)) - var(--safe-l) - var(--safe-r)))`
  → **tidak pernah** masuk kolom tombol kiri/kanan. Ini menyelesaikan tabrakan dengan tombol kiri atas
  sekaligus menjauhkan toast dari joystick/zoom di bawah.
- **Antrean (logika murni `ToastQueue`):**
  - `push({ id?, text, kind: 'info'|'ok'|'warn', duration=2200, action?: {label} })`
  - Maksimal **2 toast terlihat**, ditumpuk vertikal (gap 8px), sisanya antre.
  - Toast dengan `id` sama **menggantikan** yang lama (mis. "Suara on" lalu "Suara off" tidak menumpuk).
  - Duplikat teks persis dalam 1 detik diabaikan.
  - `tick(nowMs)` mengembalikan daftar yang harus terlihat (mudah dites tanpa timer).
- **Saat panel/menu terbuka:** toast disembunyikan (`#hud.modal-open .toast { opacity: 0 }`)
  dan antre; tampil lagi setelah panel ditutup. Perubahan setting dari dalam panel cukup
  terlihat dari sakelar — jangan kirim toast (perilaku ini sudah ada, pertahankan).
- Toast punya `role="status"` `aria-live="polite"`; toast `warn` memakai `role="alert"`.
- Animasi masuk: `opacity` + `translateY(-6px → 0)` 160 ms; dimatikan saat reduced-motion.
- Ganti semua pemanggilan `notify()` di `controls.ts` dengan `toast.push(...)`.
  Pertahankan `export function notify(text, duration)` sebagai pembungkus agar kode lama tetap jalan.

### 1.4 Bantuan pindah ke panel
- Tombol **H** atau tombol "?" di menu → buka `src/ui/help.ts`: panel tengah (modal) berisi tabel
  kontrol keyboard **dan** gambar kontrol sentuh (SVG sederhana). Tutup dengan H / Esc / tombol ✕.
- Di HP, saat pertama kali main: tampilkan petunjuk singkat 3 langkah (coach-mark) yang menunjuk
  joystick, swipe kamera, dan slider zoom; simpan `storm-passage.onboarded=1`.

### 1.5 Pemeriksa tata letak otomatis (`scripts/layout-check.mjs`)
- Pakai `require('playwright')` (sudah terpasang di lingkungan; **jangan** `npm install playwright`).
- Jalankan `npm run build && npx vite preview --port 4173`, buka `?controls=touch` di 4 ukuran:
  360×640, 390×844 (iPhone 13), 844×390 (landscape), 1280×720.
- Paksa skenario terburuk: buka panel pengaturan, kirim 3 toast panjang, tampilkan HUD misi.
- Ambil `getBoundingClientRect()` semua elemen interaktif & toast; **gagal** bila ada dua kotak
  yang beririsan (kecuali panel modal yang memang menutupi layar). Simpan screenshot ke
  `scratch/layout-*.png` (folder di-.gitignore).
- Tambah skrip `"check:layout": "node scripts/layout-check.mjs"` di `package.json`.

**Kriteria selesai Fase 1**
- [ ] `npm run check:layout` lulus di 4 ukuran.
- [ ] Klik tombol pengaturan berkali-kali + tekan M, L, E cepat: toast tidak menutupi tombol/panel.
- [ ] Teks bantuan tidak lagi muncul sebagai toast.

---

## FASE 2 — Pilihan kualitas grafis (Hemat / Sedang / Tinggi / Otomatis)

### 2.1 `src/game/quality.ts` (logika murni)
```ts
export type Level = 'low' | 'medium' | 'high'
export interface Quality {
  level: Level
  pixelBudget: number      // jumlah piksel render maksimum (w*h)
  maxDpr: number
  oceanGrid: [number, number]   // argumen polarGrid(rings, segments)
  spray: number            // kapasitas tetes semprotan
  sprayDetail: number      // nilai Spray.detail
  rain: number             // jumlah tetes hujan
  msaa: 0 | 2 | 4          // samples render target utama
  bloomLevels: 3 | 4 | 5
  depthScale: number       // skala render-target bawah laut (Depth)
  depthEvery: 1 | 2        // render lapisan bawah laut tiap N frame
  hdr: boolean             // izinkan HalfFloat bila didukung
}
export const presets: Record<Level, Quality> = {
  low:    { level: 'low',    pixelBudget: 0.9e6,  maxDpr: 1.5, oceanGrid: [256, 160], spray: 16384, sprayDetail: 0.5,  rain: 12000, msaa: 0, bloomLevels: 3, depthScale: 0.5,  depthEvery: 2, hdr: false },
  medium: { level: 'medium', pixelBudget: 1.31e6, maxDpr: 2,   oceanGrid: [336, 208], spray: 28672, sprayDetail: 0.61, rain: 20700, msaa: 2, bloomLevels: 4, depthScale: 0.61, depthEvery: 1, hdr: true  },
  high:   { level: 'high',   pixelBudget: 2.53e6, maxDpr: 3,   oceanGrid: [512, 320], spray: 65536, sprayDetail: 1,    rain: 37100, msaa: 4, bloomLevels: 5, depthScale: 0.79, depthEvery: 1, hdr: true  },
}
```
Catatan: **Sedang = setelan HP saat ini (`compact`)**, **Tinggi = setelan desktop saat ini**, jadi
tampilan lama bisa dibandingkan 1:1. Hemat adalah tingkat baru yang lebih ringan.

- `resolveQuality(saved: string | null, url: URLSearchParams): Quality`
  - Urutan prioritas: `?quality=low|medium|high` → nilai tersimpan → **default `low`**.
  - Nilai `'auto'` → `autoLevel(info)`; `info = { coarse: boolean, cores: number, memory?: number, gpu?: string }`.
    Aturan: memori ≤ 4 GB atau core ≤ 4 → low; sentuh → medium; GPU string berisi
    "SwiftShader"/"llvmpipe" → low; selain itu high. (GPU dibaca via `WEBGL_debug_renderer_info` bila ada.)
- Kunci localStorage: `storm-passage.quality`.

### 2.2 Sambungkan preset ke kode
Ganti semua pemakaian `compact` di `main.ts` dengan objek `quality`:
- `Ocean(renderer, world, hdr && q.hdr, q)` → di `grid.ts` pakai `polarGrid(...q.oceanGrid)`.
- `Depth(world, hdr && q.hdr, q)` → `this.scale = q.depthScale`; `makeAbyss`/`makeJellyfish`
  tetap menerima boolean `compact = q.level !== 'high'`.
  Di `main.ts`, panggil `depth.render(...)` hanya bila `frame % q.depthEvery === 0`
  (simpan hasil frame sebelumnya — render target tetap berisi gambar lama, jadi aman).
- `Spray(world, q)` → `detail = q.sprayDetail`, kapasitas `q.spray`.
- `rain(world, q)` → `count = q.rain`.
- `Lens(renderer, world, hdr && q.hdr, q)` → `samples: q.msaa`, panjang `pyramid` = `q.bloomLevels`.
  Perhatikan `film.glsl` memakai `pyramid[1]`, `[3]`, `[4]`: untuk 3/4 level, jepit indeks ke
  level terakhir yang ada (`Math.min(i, n-1)`).
- `resize()`: `scale = Math.min(devicePixelRatio, q.maxDpr, Math.sqrt(q.pixelBudget / (w*h)))`.
- `compact` tetap dipakai untuk **kontrol sentuh** saja (bukan grafis).

### 2.3 Mengganti kualitas saat main
- Di panel pengaturan: segmented control **Hemat | Sedang | Tinggi | Otomatis**.
- Mengubah **resolusi** bisa langsung (panggil `resize()`), tetapi jumlah partikel/grid butuh
  objek baru. Cara paling aman & sederhana: simpan pilihan → tampilkan konfirmasi
  "Terapkan sekarang? Game akan dimuat ulang (posisi misi disimpan)" → `location.reload()`.
  Sebelum reload, simpan checkpoint misi aktif lewat `progress.ts`.

### 2.4 Penjaga FPS (`src/game/fps-guard.ts`, logika murni)
- `FpsGuard.sample(dtSeconds)`; jendela geser 6 detik; abaikan 3 detik pertama dan saat jeda/tab tersembunyi.
- Bila rata-rata < 24 FPS dan level bukan `low` → kembalikan `'suggest-lower'` **sekali per sesi**.
  `main.ts` lalu menampilkan toast `warn` dengan tombol aksi "Turunkan".
- Bila level `low` dan masih < 20 FPS → turunkan `pixelBudget` 15% secara langsung (resize), maksimal 2 kali.

### 2.5 Indikator FPS opsional
- Sakelar "Tampilkan FPS" di pengaturan (default mati) → angka kecil di pojok kanan bawah zona atas.

**Kriteria selesai Fase 2**
- [ ] `test/quality.test.mjs`: prioritas URL > simpanan > default low; aturan auto; fps-guard hanya menyarankan sekali.
- [ ] `?quality=high` menghasilkan tampilan identik dengan desktop lama; `?quality=medium` identik dengan HP lama.
- [ ] Ukur di Chromium headless (SwiftShader) waktu frame rata-rata 10 detik per level; catat di PR.
      Hemat harus nyata lebih cepat dari Sedang.

---

## FASE 3 — Menu, alur permainan, dan pengaturan lengkap

### 3.1 Alur layar
```
Loading (sudah ada)
   └─► Menu Utama ──► Pilih Misi ──► Briefing misi ──► Bermain ──► Hasil Misi ──► (Lanjut / Ulangi / Menu)
         │                                                 │
         ├─► Jelajah Bebas (mode sandbox lama)             └─► Menu Jeda (Esc / P / tombol ☰)
         ├─► Pengaturan                                         ├ Lanjutkan
         └─► Bantuan                                            ├ Ulangi misi
                                                                ├ Pengaturan
                                                                └ Keluar ke menu
```
- **Penting:** di balik Menu Utama, laut tetap dirender (kamera sinematik mengitari kapal
  perlahan, kapal mode cruise). Ini membuat menu terlihat hidup tanpa aset tambahan.
  Tambahkan kecerahan latar: overlay gradien gelap di sisi kiri untuk keterbacaan.
- Menu Utama: judul "STORM PASSAGE" (gaya serif seperti layar loading), tombol besar:
  **Lanjutkan** (jika ada progres), **Misi**, **Jelajah Bebas**, **Pengaturan**, **Bantuan**.
  Di HP tombol minimal 48 px tinggi, lebar penuh kolom 320 px.
- Pilih Misi: kartu daftar misi (nomor, judul, deskripsi singkat, bintang terbaik 0–3,
  gembok jika belum terbuka). Misi N terbuka setelah misi N-1 selesai.
- Briefing: judul, cerita 2–3 kalimat, daftar tujuan, tombol "Berlayar".
- Hasil: Berhasil/Gagal, waktu, integritas lambung tersisa, bintang, tombol berikutnya.

### 3.2 Integrasi ke loop
- `controls.paused` sudah ada → tambahkan sumber jeda `menuOpen`. Saat menu terbuka:
  input kemudi diabaikan (`helm` = 0, kapal kembali cruise), kamera beralih ke mode Sinematik.
- Esc: jika pointer lock aktif → lepas pointer lock (perilaku lama); jika tidak → buka/tutup menu jeda.
  Tambahkan tombol **P** sebagai alternatif jeda. **Space** tetap jeda cepat tanpa menu.

### 3.3 Panel pengaturan lengkap (`src/ui/settings.ts`)
Kelompok dan kunci localStorage (`storm-passage.settings` sebagai satu objek JSON):
- **Grafis:** Kualitas (Fase 2), Tampilkan FPS.
- **Suara:** Volume utama (slider 0–100), Efek UI on/off.
- **Kamera:** Sensitivitas (0.5×–2×), Balik sumbu vertikal, Guncangan kamera on/off.
- **Gameplay:** Kilat (L), Pertemuan langka (E), Getar di HP (vibrate) on/off.
- **Bahasa:** Indonesia / English.
- Panel di HP: lembar bawah (bottom-sheet) setinggi maks 80dvh dengan scroll;
  di desktop: panel 360 px dari kiri atas. Panel adalah **modal** (fokus dikunci, Esc menutup).

**Kriteria selesai Fase 3**
- [ ] Semua tombol bisa dioperasikan dengan keyboard saja (Tab/Enter/Esc).
- [ ] Muat ulang halaman: pengaturan dan progres tetap.
- [ ] `check:layout` tetap lulus dengan menu & panel terbuka.

---

## FASE 4 — Sistem misi

### 4.1 Konsep
Dunia laut tak terbatas & prosedural. Misi didefinisikan **relatif terhadap posisi awal kapal**
(saat ini `(-57, 0, -9.12)`, haluan menghadap -Z). Semua titik tujuan berupa koordinat `x,z`.

### 4.2 Tipe tujuan (`src/game/mission-runner.ts`, logika murni)
| Tipe | Parameter | Selesai bila |
| --- | --- | --- |
| `reach` | `x, z, radius` | jarak kapal ≤ radius |
| `rescue` | `x, z, radius=14, hold=3` | kapal dalam radius **dan** kecepatan < 4 m/s selama `hold` detik berturut-turut |
| `survive` | `seconds` | waktu berjalan tanpa lambung habis |
| `heading-into` | `event: 'rogue'` | gelombang raksasa lewat dan sudut haluan terhadap arah gelombang < 35° saat puncak |
| `timer` (pengubah) | `limit` | gagal bila waktu misi > limit |

API:
```ts
class MissionRunner {
  constructor(def: MissionDef, origin: { x: number; z: number; heading: number })
  update(dt: number, s: { x: number; z: number; speed: number; heading: number; hull: number; rogue?: RogueInfo }): RunnerEvent[]
  // RunnerEvent: {type:'objective-done', index} | {type:'mission-complete', stars} | {type:'mission-failed', reason}
  get current(): ObjectiveView   // untuk HUD: judul, jarak, arah (bearing), progres 0..1
  get elapsed(): number
}
```
Bintang: 1 = selesai; +1 bila waktu ≤ `par`; +1 bila lambung ≥ 60%.

### 4.3 Integritas lambung (`src/game/hull.ts`, logika murni)
- `hull` 100 → 0. Kerusakan: `damage += max(0, vessel.slam - 0.35) * 18 * dt`
  plus kerusakan sekali-pukul bila `slam` melonjak > 0.8 (debounce 0.6 s): −6.
  Gelombang raksasa yang diterjang dari samping (|roll| > 0.6 rad): −10.
- Perbaikan lambat 0.4/s bila kecepatan < 3 m/s dan tidak ada slam selama 5 s (memberi strategi: pelan di ombak besar).
- 0 → misi gagal "Kapal rusak berat". Di Jelajah Bebas lambung tidak dipakai.
- Kalibrasi: buat tes yang menjalankan `Vessel` + `Sea` 120 detik pada throttle penuh lurus;
  lambung **tidak boleh** habis (harus sulit tapi adil), tetapi harus turun > 10.

### 4.4 Daftar misi (`src/game/missions.ts`)
Koordinat relatif: `fwd` = meter ke arah haluan awal, `right` = meter ke kanan.

1. **Lepas Tambat** (tutorial) — 3 pelampung `reach` (fwd 120 / right 0; fwd 220 / right 80;
   fwd 320 / right -40), radius 18. Petunjuk kontekstual: "Tekan W untuk menambah kecepatan",
   "A/D untuk berbelok", "Seret untuk melihat sekeliling". Tidak ada batas waktu. par 120 s.
2. **Jalur Suar** — 6 pelampung berliku sejauh ~1,2 km, `timer` 300 s, par 210 s.
3. **Sinyal Darurat** — `reach` area suar merah (fwd 600, right 250) lalu `rescue` 2 rakit
   penyintas yang terpisah 80 m. Rakit menembakkan flare tiap 12 s agar terlihat. par 300 s.
4. **Tembok Air** — `survive` 150 s dengan gelombang raksasa dipicu paksa pada detik 40 dan 110
   (pakai `RogueWave` yang ada; tambahkan metode `trigger(atX, atZ, fromAngle)`), plus
   `heading-into` untuk salah satunya. Encounter dipaksa aktif di misi ini.
5. **Cahaya Pulang** — perjalanan panjang ~2,5 km mengikuti sorot **mercusuar** ke **pelabuhan**;
   kilat lebih sering (naikkan `storm.pressure`); `reach` mulut dermaga radius 25. par 420 s.
6. **Jelajah Bebas** (bukan misi bernomor) — sandbox lama + statistik jarak tempuh & catatan
   penemuan (paus/ubur-ubur/reruntuhan tercatat di "Jurnal").

### 4.5 Penyimpanan progres (`src/game/progress.ts`)
`storm-passage.progress = { unlocked: number, best: { [missionId]: { stars, time } }, journal: string[] }`.
Semua akses localStorage dalam try/catch (pola sudah ada di `controls.ts`).

**Kriteria selesai Fase 4**
- [ ] `test/missions.test.mjs`: kapal simulasi yang "dikemudikan otomatis" ke tiap titik (fungsi autopilot
      sederhana di tes: belok ke bearing tujuan, throttle 1) menyelesaikan Misi 1 dan 2 dalam batas waktu.
- [ ] `test/hull.test.mjs`: kalibrasi 4.3; perbaikan tidak terjadi saat ada slam.
- [ ] Gagal karena waktu/lambung menampilkan layar hasil "Gagal" dengan alasan.

---

## FASE 5 — HUD navigasi & tombol

### 5.1 Elemen HUD (`src/ui/hud.ts`)
Perbarui DOM **paling banyak 10× per detik** (bukan tiap frame) dan hanya bila nilai berubah,
agar ringan. Gunakan `transform`/`textContent`, jangan ubah layout per frame.
- **Kompas pita** (atas-tengah): strip 240 px berisi tanda arah U/TL/T/… yang digeser dengan
  `translateX` sesuai `vessel.heading`; penanda kuning untuk arah tujuan.
- **Kartu tujuan** (di bawah kompas, kiri dari toast di desktop; di HP digabung dengan kompas):
  ikon + teks tujuan + jarak ("Pelampung 2/6 · 340 m").
- **Penanda tujuan di layar:** proyeksikan posisi tujuan (`Vector3.project(camera)`); jika di
  dalam layar → ikon berlian di atasnya + jarak; jika di luar → panah di tepi layar (jepit ke
  kotak aman yang **tidak** masuk zona tombol).
- **Speedometer** (tengah-bawah): angka besar knot (`speed / 0.5144`), bar throttle kecil (maju/mundur).
- **Bar lambung**: di bawah speedometer, berubah oranye < 50%, merah berkedip < 25%.
- **Waktu misi** di samping kartu tujuan bila ada `timer`.

### 5.2 Radar mini (`src/ui/radar.ts`)
- Canvas 2D 120×120 (HP 96×96) di kanan-atas, di bawah tombol kamera. Digambar 10×/detik.
- Isi: kapal di tengah (selalu menghadap atas), titik tujuan, pelampung, rakit, mercusuar,
  dan (bila encounter aktif dan visible > 0.3) titik samar paus. Skala 400 m; jika tujuan di
  luar jangkauan, tampilkan di tepi lingkaran.
- Tombol untuk sembunyikan/tampilkan radar (tersimpan di pengaturan).

### 5.3 Tombol navigasi tambahan
| Tombol | Lokasi | Keyboard | Fungsi |
| --- | --- | --- | --- |
| ☰ Menu/Jeda | kiri-atas | Esc / P | menu jeda |
| ⚙ Pengaturan | kiri-atas (sebelah ☰) | — | panel pengaturan |
| 🎥 Kamera | kanan-atas | C | ganti mode kamera (Fase 6) |
| ⌖ Fokus tujuan | kanan-atas | T | putar kamera menghadap tujuan selama ditahan |
| 📯 Klakson | HP: di atas joystick, kecil | K | bunyi klakson (fun + diperlukan untuk misi penyelamatan: "Bunyikan klakson agar penyintas melihatmu" opsional) |
| ↺ Reset kamera | — | R | sudah ada |

Semua ikon SVG inline 22 px, tombol 44 px, latar `#0613213d` seperti tombol yang ada (gaya konsisten).

**Kriteria selesai Fase 5**
- [ ] `check:layout` lulus dengan seluruh HUD tampil.
- [ ] Profil Chrome: pembaruan HUD < 0.5 ms/frame rata-rata.

---

## FASE 6 — Sudut pandang kamera

### 6.1 `src/simulation/cameras.ts`
Bungkus `Chase` yang ada; jangan ubah perilakunya (tes lama memakainya).
```ts
type Mode = 'chase' | 'bridge' | 'cinematic'
class CameraRig { mode; readonly camera; update(vessel, sea, dt); cycle(); pan(); zoom(); reset(); resize() }
```
Semua mode memakai **satu** `PerspectiveCamera` (kamera dari `Chase`) agar `post`, `depth`,
`spray`, dan `sound` tidak perlu diubah.

- **Kejar (chase)** — `Chase` apa adanya + tambahan:
  - FOV +0..6° sesuai kecepatan (damp), guncangan saat `vessel.impact` (lihat Fase 7).
- **Anjungan (bridge, orang pertama)** — mata di ruang kemudi:
  posisi lokal kira-kira `(0, 2.45, -2.2)` (wiper ada di `z=-3.329, y=2.762`; haluan = -Z).
  **Verifikasi** dengan screenshot dan sesuaikan supaya kaca depan & wiper terlihat di bawah-tengah.
  Posisi dunia = `vessel.position + offset.applyQuaternion(vessel.attitude)`.
  Rotasi = attitude kapal × yaw/pitch pandangan (drag/mouse, batas yaw ±110°, pitch ±35°),
  kembali ke depan perlahan 2 s setelah dilepas. `camera.near = 0.05`.
  Redam 60% roll kapal untuk mengurangi mabuk (opsi "Stabilkan horizon" default on).
  Zoom (scroll/slider) = FOV 40°–75°.
- **Sinematik** — orbit lambat (0.08 rad/s), jarak 30–45 m berubah perlahan, ketinggian
  mengikuti aturan aman `Chase` (≥ 1 m di atas ombak). Dipakai otomatis di Menu Utama &
  layar hasil; juga bisa dipilih saat main (kontrol kemudi tetap aktif).
- Transisi antar mode: interpolasi posisi & quaternion 0.6 s (langsung bila reduced-motion).
- Mode tersimpan di pengaturan. Tombol C / tombol 🎥 berputar: Kejar → Anjungan → Sinematik.

**Kriteria selesai Fase 6**
- [ ] `test/cameras.test.mjs`: di semua mode, setelah 600 langkah di laut badai, kamera
      Kejar & Sinematik selalu ≥ 0.85 m di atas `sea.height` (aturan blueprint).
- [ ] Screenshot tiap mode di 390×844 dan 1280×720 dilampirkan di PR.

---

## FASE 7 — Efek visual & umpan balik (ringan)

Semua efek di bawah **murah**: memakai uniform/partikel yang sudah ada atau overlay DOM/CSS.

| Efek | Implementasi | Biaya |
| --- | --- | --- |
| Guncangan kamera saat slam | offset acak ter-damp ∝ `vessel.impact`, maks 0.25 m / 1.2°; mati bila setting off/reduced-motion | ~0 |
| Vinyet merah saat lambung kritis | uniform baru `uDamage` di `film.glsl` (campur warna di tepi) | 1 baris shader |
| Kilat putih singkat saat slam keras | tambahkan ke `world.uAxis.w` (efek basah lensa sudah ada) | 0 |
| Getar HP | `navigator.vibrate?.(30)` saat slam > 0.8 (debounce 0.6 s, sesuai setting) | 0 |
| Cincin checkpoint | `marker.ts`: `RingGeometry` datar, shader additive berdenyut, Y = `sea.height` | 1 draw call |
| Pelampung | `buoy.ts`: silinder+kerucut low-poly (≤ 200 segitiga), lampu kedip (emissive → kena bloom) via `InstancedMesh` | 1 draw call |
| Flare penyintas | pakai kembali `Droplets` di `spray.ts` dengan warna merah, atau `Points` 64 partikel naik lalu jatuh | sangat kecil |
| Sorot mercusuar | kerucut panjang additive transparan berputar + titik terang di puncak; menara silinder | 2 draw call |
| Pelabuhan | beberapa `BoxGeometry` pemecah ombak + tiang lampu; di-*merge* jadi satu mesh | 1–2 draw call |
| Selesai checkpoint | cincin membesar & memudar 0.5 s + bunyi lonceng | ~0 |

**Aturan objek terapung:** tinggi Y setiap objek = `sea.height(x, z)` dihitung di CPU tiap
frame (sudah tersedia di `Sea`), ditambah sedikit miring mengikuti gradien
`(h(x+1)-h(x-1))/2`. Batasi ke objek dalam radius 600 m dari kapal.

**Aturan material:** objek baru harus menyatu dengan cahaya badai. Pakai `ShaderMaterial`
yang membaca uniform `world` (`uFlash`, `uLight`, dsb., lihat `render/world.ts`) dan sertakan
`common.glsl` untuk kabut/warna agar objek jauh memudar ke langit. Jangan pakai
`MeshStandardMaterial` (tidak ada lampu Three.js di scene).

---

## FASE 8 — Audio tambahan (sintesis, tanpa file)

Di `src/atmosphere/audio.ts` tambahkan `StormAudio.cue(name)` memakai `AudioContext` yang sama:
- `checkpoint`: dua nada sinus 880→1320 Hz, 0.25 s.
- `complete`: arpeggio mayor 3 nada.
- `fail`: nada turun 220→110 Hz.
- `warn`: bip pendek 2× (lambung < 25%), maks sekali per 4 s.
- `horn`: dua osilator sawtooth 110 & 138 Hz melalui lowpass 900 Hz, 1.2 s.
- `ui`: klik halus 4 ms untuk tombol menu (bisa dimatikan).
Hormati volume utama & mute (M). Jangan bunyikan sebelum `unlock()`.

---

## FASE 9 — Aset & performa muat

1. **Tekstur:** konversi `src/textures/*.jpg` (total ±1,8 MB) ke WebP kualitas 80 dengan
   fallback JPG (`<picture>` tidak berlaku di WebGL; cek `createImageBitmap` dukungan WebP di
   `loadMaps()`). Target total < 900 KB. Alat: `npx @squoosh/cli` atau `sharp` sebagai
   devDependency **hanya untuk skrip konversi**; commit hasil `.webp`.
   Bandingkan screenshot sebelum/sesudah — tidak boleh ada perbedaan yang terlihat.
2. **Lazy-load:** modul menu/misi/HUD di-import biasa (kecil); modul `world/*` (mercusuar,
   pelabuhan) di-`import()` dinamis saat misi yang memerlukannya dimulai.
3. **PWA ringan (opsional):** `manifest.webmanifest` + ikon dari `cover.jpg` (192/512) agar bisa
   "Tambah ke layar utama" dan dibuka layar penuh di HP. Tanpa service worker dulu.
4. Anggaran: muat pertama < 2 s di desktop (sesuai blueprint), JS total < 250 KB gzip.

---

## FASE 10 — Pengujian & rilis

Perintah yang harus lulus di setiap fase:
```sh
npm test              # semua tes node (lama + baru)
npm run build         # tsc --noEmit + vite build
npm run check:layout  # mulai Fase 1
```
Uji manual (catat hasil di deskripsi PR):
- Desktop Chrome & Firefox: semua tombol keyboard, pointer lock (dobel klik), Esc.
- HP (emulasi iPhone 13 & Pixel 7 di Playwright, plus satu HP nyata bila ada): joystick,
  swipe kamera, slider zoom, semua tombol HUD, rotasi layar potret↔lanskap saat main.
- Mode reduced-motion: tidak ada guncangan/animasi UI.
- `?lightning=off`, `?quality=low|medium|high`, `?event=off` tetap berfungsi.
- Perbarui `README.md`: kontrol baru (C, T, K, P, Esc), daftar misi, opsi kualitas.

---

## Urutan commit yang disarankan

1. `ui: pindah CSS ke hud.css dan buat zona HUD`
2. `ui: antrean toast di tengah-atas, tidak menimpa tombol` (+ tes toast)
3. `ui: panel bantuan & onboarding sentuh`
4. `test: pemeriksa tata letak Playwright`
5. `graphics: preset kualitas hemat/sedang/tinggi/otomatis` (+ tes)
6. `graphics: penjaga FPS & indikator FPS`
7. `ui: menu utama, menu jeda, pengaturan lengkap, i18n`
8. `game: integritas lambung` (+ tes)
9. `game: mesin misi & 5 misi` (+ tes)
10. `world: pelampung, cincin checkpoint, rakit & flare`
11. `world: mercusuar & pelabuhan`
12. `ui: HUD kompas, penanda tujuan, speedometer, radar`
13. `camera: mode anjungan & sinematik` (+ tes)
14. `fx: guncangan, vinyet kerusakan, getar`
15. `audio: isyarat UI & klakson`
16. `assets: tekstur WebP & lazy-load`
17. `docs: perbarui README`

## Catatan untuk agen pelaksana

- Baca file terkait **sebelum** mengubah; ikuti pola yang ada (mis. `damp`, `clamp`, `smooth` di `simulation/math.ts`).
- Jangan mengubah angka fisika di `vessel.ts`/`spectrum.ts`; tes lama memeriksa nilai persis.
- Jangan menambah dependensi runtime selain `three`. Playwright sudah terpasang global di lingkungan; jangan pasang ulang.
- Setiap selesai fase: jalankan ketiga perintah di Fase 10, ambil screenshot (Playwright, `deviceScaleFactor: 2`) dan cantumkan di PR.
- Bila suatu angka di rencana ini terbukti buruk saat diuji (mis. kalibrasi kerusakan terlalu kejam), ubah angkanya, tulis alasannya di PR — jangan hapus fitur.
