# Fase 13 — Kendali Nyaman, Soal Selalu Baru, Tangkap Layar, Biota Lebih Ramai

Rencana ini ditulis dari kode `main` di commit `8543f6d` (Fase 12A–12G sudah masuk). Pelaksana: Sonnet,
satu sub-fase per sesi, berurutan **13-0 (perbaikan cepat) → 13A → 13B → 13C → 13D → 13E → 13F → 13G**.

Ada empat keluhan pemilik:

1. Tombol kontrol gerak kurang enak.
2. Setelah tamat, soalnya itu-itu saja sehingga membosankan.
3. Fitur "Salin hasil/laporan/catatan" untuk guru terasa seperti tugas formal. Ganti dengan **tombol tangkap layar**.
4. Jumlah biota laut saat menyelam perlu dicek.
5. Laporan uji di HP: zoom kadang tidak berfungsi, joystick kadang hanya bisa maju dan tidak bisa belok,
   kontrol saat menyelam membingungkan, dan di misi Sensus Terumbu **tidak terlihat terumbu karang**.

---

## 0. Temuan dari kode (dasar keputusan)

### 0.1 Kontrol gerak (`src/simulation/touch.ts`, `controls.ts`, `vessel.ts`)

| Temuan | Akibat bagi siswa |
|---|---|
| Kecepatan dan kemudi ada di **satu joystick**. Dorong ke atas berarti maju, ke samping berarti belok, dan panjang vektornya dibatasi 1. | Saat belok penuh, gas otomatis turun. Satu jempol harus mengurus dua hal sekaligus. |
| Begitu joystick disentuh, `autoCruise` mati. Saat jempol dilepas, `helm.thrust = 0` dan kapal **melambat sampai berhenti**. | Jempol harus terus menahan joystick sepanjang misi. Jempol cepat pegal, dan jempol itu tidak bisa dipakai untuk tombol lain. |
| Tombol aksi (kamera, klakson, layar/mesin, fokus, selam, sonar, foto, kekuatan) **hanya ikon kecil tanpa label**, berjejer di atas joystick. | Siswa tidak tahu arti tiap tombol, dan tombol mudah tertekan tanpa sengaja. |
| Penggeser zoom memakan sisi kanan layar secara permanen, padahal cubit dua jari sudah bisa. | Tempat terbaik untuk jempol kanan terpakai untuk fitur yang jarang dipakai. |
| Saat menyelam, sumbu Y joystick berarti naik/turun, padahal di permukaan berarti maju. | Membingungkan, dan tidak dijelaskan di layar. |

### 0.2 Soal (`src/game/missions.ts`, `src/edu/adaptive.ts`, `src/main.ts` `fromPool`)

- Bank berisi **123 soal** dalam 18 topik. Sebagian besar topik hanya punya 4–10 soal.
- Dari 16 misi, **11 memakai id soal tetap**, misalnya `quiz('paus-1')`, `quiz('bintang-2')`, dan `quiz('dasarlaut-4')`.
  Saat misi diulang, soalnya **persis sama**, hanya urutan pilihannya yang diacak.
- Hanya gerbang di misi 2 yang memakai pool (`gatePool('kompas')`).
- `usedQuestions` dikosongkan setiap misi baru dan tidak disimpan. Karena itu soal yang baru keluar kemarin
  bisa keluar lagi hari ini, sementara soal lain di topik yang sama tidak pernah muncul.
- Angka di soal hitungan (petir, kecepatan, skala, sonar) tetap, jadi siswa cukup **menghafal jawabannya**.
- Setelah tamat, tidak ada mode yang mengubah susunan misi, cuaca, atau posisi sasaran.

### 0.3 Salin untuk guru

Ada tiga tempat:

- `quiz-card.ts` `showSummary` menampilkan tombol **"Salin hasil"** di **setiap** akhir misi, untuk semua siswa.
- `menu.ts` `teacherList` (`?guru=1`) menampilkan tombol "Salin laporan".
- `menu.ts` (Buku Catatan, `?guru=1`) menampilkan tombol **"Salin catatan"**.

Fungsi teks pendukungnya: `formatResult` (`quiz.ts`) dan `formatReport` (`teacher.ts`).

### 0.4 Biota saat menyelam (diukur dengan simulasi, bukan perkiraan)

Data `src/edu/biota.json` berisi **25 jenis**. Sumber pemunculannya ada di `src/world/reef.ts`
(`spawnsInCell`, `spawnsAround`, `activeKinds`). Pembatasnya ada di `src/game/quality.ts` (`kinds`, `schools`).

Simulasinya: 20 dasar laut acak, masing-masing diselami lurus 1 km, dan biota dimuat ulang setiap 100 m
(sama seperti `refreshLife`).

| Tingkat grafis | Jenis yang tampil sekaligus | Jenis yang sebenarnya ada di sekitar | Jenis yang terbuang |
|---|---|---|---|
| Sangat Hemat (`kinds: 4`, `schools: 1`) | **3,9** | 16,9 | ±13 |
| Hemat (`kinds: 5`, `schools: 2`) | **4,9** | 16,9 | ±12 |
| Tinggi (`kinds: 6`, `schools: 4`) | **6,0** | 16,9 | ±11 |

Seberapa sering tiap jenis terlihat dalam 20 penyelaman di **Sangat Hemat**, tingkat bawaan di HP:

- Selalu terlihat: karang, anemon, lamun, alga, bulu babi, ikan badut, kepiting.
- Terlihat 10–17 kali: ubur-ubur, bintang laut, plankton, cumi-cumi, ikan kakatua, lumba-lumba, gurita, kuda laut.
- Hampir tidak pernah: kima 7, pari manta 4, hiu paus 4, ikan napoleon 2, dugong 2, penyu hijau **1**, penyu sisik **0**.
- **Tidak pernah muncul sama sekali:** `ikan-lentera`, karena `spawnsInCell` tidak pernah menaruhnya, dan
  `paus`, yang hanya ada di misi Jejak Paus.

Penyebab utamanya:

1. `activeKinds` mengambil biota **terdekat** sampai batas jenis penuh. Biota dasar seperti karang, anemon,
   lamun, dan alga selalu paling dekat, sehingga semua jatah habis untuk biota yang **diam**. Hewan yang
   bergerak, seperti penyu, pari, hiu paus, dan dugong, hampir tidak kebagian.
2. Batas itu dihitung per **jenis**, padahal biaya gambar dihitung per **bentuk**. `biota-view.ts` sudah
   memakai satu `InstancedMesh` untuk setiap bentuk (±8 draw call), jadi menambah jenis hampir tidak
   menambah beban. Yang membebani adalah **jumlah instance**.
3. Peluang jenis langka dikalikan dua kali (`p × rarityChance`), dan tidak ada jaminan bahwa jenis
   langka akhirnya muncul.

Simulasi bisa diulang dengan skrip di 13F (`scripts/biota-census.mjs`).

### 0.5 Laporan uji di HP: zoom, joystick macet, dan terumbu tidak terlihat

| Gejala | Penyebab di kode | Pasti / dugaan |
|---|---|---|
| **Terumbu karang tidak terlihat** di Sensus Terumbu | (1) Kamera selam (`deep-sea.ts` `render`) dipasang **tetap** 11 m di belakang dan 5,4 m di atas kapal, dan **menatap lurus ke depan, sedikit ke atas** (`lookAt(... d.y + 1.8 ...)`). Dasar laut di bawah kapal tidak masuk bingkai. (2) Petak terumbu misi ditaruh tanpa memeriksa kedalaman. Dengan `floorSeed` misi 10, dasarnya **±31 m** (petak sehat) dan **±42 m** (petak memutih). Kapal mulai menyelam di −3 m, dan kabut air (`uDensity` 0,017) membuat benda 30–40 m jauhnya pudar 40–50%. (3) Tidak ada penanda petak terumbu di radar atau di permukaan. Pemain tidak tahu harus ke mana. Tangkapan layar 12C4 sendiri (`docs/screenshots/12c4/1-terumbu-sensus.webp`) menunjukkan "Petak terumbu: sensus 60 detik" tanpa satu karang pun di layar. | **Pasti** (dicek dengan simulasi kedalaman dan dibaca dari kode) |
| **Zoom tidak berfungsi** | (1) Saat menyelam, kamera tetap, sehingga zoom dan geser kamera **diabaikan**, padahal penggeser zoom tetap tampil dan bisa digeser. (2) Pada kamera **Sinematik**, jarak kamera diatur otomatis (`cinematicRange`), sehingga zoom tidak berpengaruh. (3) Cubit dua jari hanya bekerja bila **kedua** jari di kanvas. Bila satu jempol sedang di joystick, cubit dibaca sebagai geser kamera. | **Pasti** |
| **Joystick hanya maju, tidak bisa belok** | (1) Saat menekan **Muncul** setelah menyelam, `stepDive` memaksa `turn = 0` dan `thrust = 1` sampai kapal tiba di permukaan. Belok dimatikan sepenuhnya, tanpa keterangan di layar. (2) `drag()` di `touch.ts` mengabaikan sentuhan baru selama `pointer !== null`. Bila `pointerup` jari sebelumnya tidak pernah sampai, joystick "membeku" pada nilai terakhir (misalnya maju penuh) dan sentuhan berikutnya diabaikan. Ini bisa terjadi saat kartu soal atau menu muncul ketika jempol masih di joystick, karena menu membuat `#touch` `visibility: hidden`. `touch.helm` juga **tidak** di-nol-kan saat kartu soal atau menu dibuka. `Controls.clear()` hanya dipanggil pada resize, blur, dan ganti tab. | (1) **pasti**, (2) **dugaan kuat**, harus dibuktikan dengan uji Playwright |
| **Kontrol selam membingungkan** | Di bawah air, kecepatan maju selalu otomatis 6 m/s. Kapal tidak bisa berhenti atau melayang di tempat (kecuali di mode foto). Joystick ke atas berarti naik, padahal di permukaan berarti maju. Kamera tidak bisa diputar untuk melihat ke bawah. | **Pasti** |

---

## 13-0 — Perbaikan Cepat (kerjakan lebih dulu, sebelum 13A)

Sub-fase ini kecil dan harus selesai **sebelum** Fase 12 dideploy. Tanpa perbaikan ini, misi Sensus Terumbu tidak bisa dimainkan dengan wajar.

### 0-1. Terumbu karang terlihat dan mudah ditemukan

- **Petak terumbu misi harus berada di air dangkal.** Karang hidup butuh cahaya, jadi letaknya di sekitar 5–20 m. Ini sekaligus benar secara sains.
  - Tambah `reefShelf` di `src/world/seafloor.ts`: di sekitar setiap petak terumbu misi, dalam radius petak + 40 m,
    dasar diangkat halus ke **8–15 m** (petak sehat ±10 m, petak memutih ±13 m), dengan transisi ke dasar sekitarnya.
  - `depthAt` menerima daftar petak lewat `makeFloor(..., { reefs })`, sehingga sonar, tabrakan dasar, dan biota memakai dasar yang sama.
  - Tes: untuk semua misi yang punya `reefs`, kedalaman di pusat petak ada di 6–16 m, untuk berbagai heading awal.
- **Penanda petak terumbu:**
  - Petak tampil di radar dan sebagai penanda sasaran di permukaan ("Terumbu A · 140 m").
  - Petak juga dimasukkan ke `runner.markers`, atau ke penanda khusus yang ikut digambar radar.
  - Saat menyelam, tampilkan penunjuk arah ke petak terdekat yang belum disensus.
  - Bila kapal berada di atas petak, HUD selam menulis "Terumbu di bawahmu · dasar 11 m".
- **Kamera selam melihat ke bawah:**
  - Sudut pandang bawaan diturunkan 15–25° bila dasar ada dalam jarak 25 m.
  - Kamera mengikuti kedalaman, supaya dasar dan karang masuk bingkai.
- Tombol **"Mulai sensus" hanya aktif** bila kapal di atas petak **dan** cukup dekat ke dasar, yaitu ≤ 8 m di atas karang.
  Bila belum memenuhi, tombol menulis "Turun mendekati karang (masih 14 m)".
- Ganti `hint.census` menjadi langkah bernomor:
  1. Ikuti penanda Terumbu A.
  2. Tekan Selam.
  3. Turun sampai karang terlihat.
  4. Foto 5 biota.
  5. Mulai sensus.
- `check:layout` mendapat status "sensus di atas petak". Tangkapan layar di status itu harus menunjukkan karang. Periksa dengan melihat gambarnya sendiri, dan lampirkan di PR.

### 0-2. Zoom yang selalu bekerja (atau jelas kenapa tidak)

- Saat menyelam, kamera boleh **diputar** (geser di kanvas: memutar kamera mengelilingi kapal dan miring naik/turun) dan **di-zoom**
  (jarak 6–25 m, lewat cubit atau +/−).
- Kamera Sinematik: zoom menggeser jarak dasar sinematik (`range ± zoom`), sehingga zoom tetap terasa.
- Kalau ada mode yang memang tidak bisa di-zoom, penggeser zoom **disembunyikan** atau dibuat redup dengan tulisan "Zoom tidak tersedia di mode ini".
  Jangan biarkan penggeser bergerak tanpa efek.
- Cubit tetap bekerja walau satu jempol di joystick: hitung cubit dari **dua jari terakhir di kanvas** saja. Jari di `#touch` tidak dihitung, dan ini memang sudah dipisah.
  Bila hanya satu jari di kanvas, perilakunya tetap geser kamera. Pastikan tidak ada lompatan saat jari kedua masuk atau keluar: tetapkan ulang titik awal.

### 0-3. Joystick tidak pernah macet

- Saat kartu soal, menu, pengaturan, bantuan, atau Mode Foto **dibuka**, panggil `controls.clear()`. Ini mengosongkan `touch.helm`,
  melepaskan pointer capture (`releasePointerCapture`), dan mengatur ulang `pointer = null` di `drag()`.
- `drag()` dibuat tahan macet:
  - Bila `pointerdown` datang padahal `pointer` masih terisi, tetapi jari lama sudah tidak ada (`!element.hasPointerCapture(pointer)`), **ambil alih** jari baru.
    Jangan mengabaikannya.
  - Tambah batas aman: bila tidak ada `pointermove` atau `pointerup` dari jari itu selama 1,5 s dan capture sudah hilang, lakukan reset.
- Saat **Muncul**: kemudi tetap bisa dipakai. Hapus `turn = rising ? 0 : ...`, karena hanya laju naik yang perlu dipaksa.
  Tampilkan juga toast singkat "Naik ke permukaan…" supaya jelas kenapa kapal naik sendiri.
- **Uji Playwright** (`scripts/touch-check.mjs` atau di dalam `check:layout`), dengan emulasi sentuh (`hasTouch`, CDP `Input.dispatchTouchEvent`):
  1. Tahan joystick ke atas, lalu buka kartu soal dan lepas jari di atas kartu. Setelah kartu ditutup, `helm` = 0 dan sentuhan baru ke kiri menghasilkan `turn < 0`.
  2. Jempol di joystick dan dua jari lain mencubit kanvas. Hasilnya `zoomRatio` berubah.
  3. Saat menyelam, geser kanvas memutar kamera, dan cubit mengubah jarak.
  4. Saat Muncul, `turn` dari joystick masih menggerakkan haluan.
- Tulis di PR mana yang terbukti sebagai penyebab "hanya bisa maju" (dari uji 1 dan 4).

### Kriteria selesai 13-0

- `npm test`, `npm run build`, `npm run check:layout`, dan uji sentuh baru lulus.
- Tangkapan layar di `docs/screenshots/13-0/`:
  - Penanda Terumbu A di permukaan.
  - Karang terlihat jelas saat menyelam di atas petak, di tingkat Sangat Hemat.
  - Sensus berjalan.
- Perubahan kecil saja: jangan mulai mengerjakan tuas gas (13A) di sini.

---

## 13A — Kendali Gerak Baru: "Tuas Gas + Kemudi"

**Tujuan:** kapal tetap melaju walau jempol dilepas, belok tidak mengurangi gas, dan setiap tombol jelas artinya.

### A1. Tata letak sentuh bawaan (potret dan lanskap)

```
┌───────────────────────────────┐
│ ☰  ⚙  ?          kompas   ◎radar│
│                                │
│            (laut)              │
│                                │
│ [Aksi utama besar]             │  ← satu tombol kontekstual, ber-label
│                       ┌──┐     │
│  ◀━━━━━●━━━━━▶        │▲ │Penuh│  ← kanan: TUAS GAS vertikal bertakik
│     KEMUDI            │▮ │Sedang│
│                       │  │Pelan│
│  [📷] [⋯]             │▼ │Stop │
│                       └──┘Mundur│
└───────────────────────────────┘
```

- **Kemudi** (jempol kiri) adalah penggeser horizontal lebar, sekitar 45% lebar layar dan tinggi minimal 64 px.
  Geser untuk belok. Saat dilepas, kemudi **kembali lurus** secara halus (pegas 0,25 s). Pilihan
  "Kemudi tetap di posisi" ada di Pengaturan.
- **Tuas gas** (jempol kanan) adalah tuas vertikal dengan **5 takik**: Mundur, Stop, Pelan, Sedang, Penuh.
  - Tuas **tetap** di takik terakhir saat jempol dilepas. Inilah perbaikan utamanya.
  - Ketuk di atas atau di bawah tuas untuk naik atau turun satu takik.
  - Setiap takik memberi getar pendek, `navigator.vibrate(12)`, bila pengaturan `vibrate` menyala. Takik juga diberi bunyi "klik" UI.
  - Label takik ditulis kecil di samping tuas, beserta kecepatan saat ini dalam knot.
  - Mode Layar memakai takik yang sama dengan arti **bukaan layar**: Gulung, ¼, ½, ¾, Penuh. Angin tetap menentukan laju (lihat 12B).
- **Saat menyelam**, kontrol berubah bentuk. Bentuknya tetap mirip dan diberi label jelas:
  - **Kiri: stik selam dua arah.** Geser ke kiri/kanan untuk belok, ke atas untuk **Naik**, dan ke bawah untuk **Turun**.
    Saat dilepas, stik kembali ke tengah: kapal **menahan kedalaman** dan berjalan lurus. Di permukaan, bagian yang sama hanya
    bergerak kiri-kanan (kemudi). Saat menyelam, ia melebar menjadi stik, dengan label ▲ Naik dan ▼ Turun yang tampil di tepinya
    (animasi 200 ms). Dengan begitu sumbu atas/bawah **tidak pernah** berarti maju.
  - **Kanan: tuas kecepatan selam** dengan takik Diam (melayang), Pelan (1,2 m/s), Sedang (3 m/s), dan Cepat (6 m/s, laju yang sekarang).
    Tuas **tetap** di posisinya. Bawaannya **Pelan** saat mulai menyelam, supaya biota tidak kabur dan karang sempat terlihat.
    **Diam** dipakai untuk foto dan sensus: kapal melayang di tempat.
    `diveSpeed.calm` di mode foto cukup menjadi batas atas.
  - HUD selam menulis kedalaman, **jarak ke dasar** ("dasar 6 m di bawah"), dan tanda bila jarak ke dasar < 3 m.
  - Kamera selam bisa diputar dan di-zoom (lihat 13-0). Laci memuat tombol **"Lihat ke bawah"** untuk memiringkan kamera 45° ke dasar.
  - Papan ketik: W/S naik/turun, A/D belok, `[` dan `]` turun/naik satu takik kecepatan (R dan F sudah dipakai untuk reset kamera dan layar penuh). Gamepad: stik kiri untuk naik/turun dan belok, R2/L2 untuk takik kecepatan.
  - Logika murni `diveHelm(stick, notch)` menghasilkan `{ forward, vertical, turn }`. `DiveHelm` dan `stepDive` diperluas dengan `forward`
    (bawaan 1 untuk kompatibilitas tes lama). Tes: takik Diam menghasilkan laju 0, stik dilepas menahan kedalaman, dan belok tetap bisa saat Muncul.
- **Tombol Aksi utama** adalah satu tombol besar (minimal 64×64 px) dengan ikon dan **label teks**. Isinya mengikuti keadaan,
  dengan urutan prioritas:
  1. Jawab gerbang (bila gerbang siap)
  2. Selam / Muncul (bila ada sasaran selam atau sedang di bawah air)
  3. Foto Biota (bila ada biota dalam jarak foto)
  4. Sonar (di misi sonar)
  5. Pakai Kekuatan (bila ada kekuatan tersimpan; tampilkan jumlahnya)
  6. Klakson

  Fungsi kontekstual ini **murni dan dites**: `actionFor(state): ActionId` di `src/simulation/action.ts`.
- **Laci "⋯"** berisi tombol lain, semuanya ber-label: Kamera, Klakson, Layar/Mesin, Fokus, Sonar, Kekuatan, dan
  Tangkap Layar (13B). Laci terbuka di atas layar. Laci tertutup sendiri setelah sebuah tombol dipilih atau setelah 4 detik.
- **Tombol 📷 Tangkap Layar** selalu terlihat di samping laci (lihat 13B).
- **Penggeser zoom dihapus** dari layar. Zoom memakai cubit dua jari (sudah ada) dan tombol +/− di laci.
  Sisi kanan layar dipakai untuk tuas gas.

### A2. Pengaturan baru (Pengaturan → Kontrol)

- **Gaya kontrol:** "Tuas + Kemudi" (bawaan baru) atau "Joystick klasik" (perilaku lama). Pada gaya klasik, gas tetap dipertahankan
  saat dilepas bila "Tahan kecepatan" menyala (bawaan: menyala).
- **Tangan kidal:** menukar sisi kemudi dan tuas.
- **Ukuran tombol:** Kecil, Sedang (bawaan), Besar. Ini cukup diatur lewat variabel CSS `--touch-scale`.
- **Transparansi kontrol:** 40–100%.
- Semua pilihan disimpan di `SettingsStore` dengan migrasi aman. Pengaturan lama tidak boleh hilang (wajib ada tes).

### A3. Papan ketik dan gamepad

- W/S atau ↑/↓ **naik/turun satu takik** (sebelumnya harus ditahan). A/D atau ←/→ untuk kemudi, kembali lurus saat dilepas.
- Spasi menjalankan **Aksi utama**. Tab membuka laci. Tombol lama (K, C, Q, X, N, G, B, V) tetap berfungsi.
- **Gamepad** (Gamepad API, tanpa pustaka): stik kiri untuk kemudi, pemicu R2 dan L2 untuk naik/turun takik, A untuk Aksi utama,
  B untuk laci, Start untuk menu. Gamepad dibaca di loop yang sudah ada, tanpa event baru per frame. Ini opsional dan hanya aktif bila ada gamepad.

### A4. Logika murni dan tes

- `src/simulation/throttle.ts`:
  - `notches`, `stepNotch(cur, dir)`, `notchFromY(y, height)`, dan `thrustOf(notch, mode)`, yang memetakan takik ke `helm.thrust` untuk mesin, layar, dan selam.
  - `steerSpring(value, dt, held)`, untuk kemudi yang kembali lurus.
- Tes yang wajib ada:
  - Melepas tuas **tidak** mengubah `thrust`.
  - Belok penuh **tidak** mengurangi `thrust`.
  - Mode selam memetakan takik ke naik/turun.
  - Pengaturan lama dimigrasi dengan benar.
- `vessel.ts`: `autoCruise` dipertahankan untuk menu. Kapal kini berhenti hanya bila tuas di **Stop**.

### A5. Tutorial

- Misi 1 (`lepas-tambat`) mendapat 3 kartu pelatih (`#coach`) yang sudah ada polanya:
  1. "Geser tuas ke Sedang, lalu lepas. Kapal tetap melaju."
  2. "Geser kemudi untuk belok."
  3. "Tombol besar berubah sesuai keadaan."
- Kartu muncul sekali saja dan bisa diulang dari Bantuan.
- Isi Bantuan (`help.ts`) diperbarui untuk kedua gaya kontrol.

### Kriteria selesai 13A

- Di 390×844 dan 1280×720: tidak ada tombol yang bertumpuk dengan toast, radar, kartu sasaran, atau kartu soal.
  Tambahkan status ke `check:layout`: "tuas+kemudi", "laci terbuka", "selam (stik + tuas kecepatan)", dan "kidal".
- Ukuran sentuh minimal 48×48 px, kecuali takik yang memang bagian dari tuas.
- `npm test`, `npm run build`, dan `npm run check:layout` lulus. Bot `bench:balance` masih bisa menyelesaikan semua misi
  karena bot memakai `Helm`, bukan UI.
- Tangkapan layar di `docs/screenshots/13a/`: potret, lanskap, laci terbuka, menyelam, dan kidal.

---

## 13B — Hapus "Salin", Ganti dengan "Tangkap Layar"

### B1. Yang dihapus

- Di `showSummary`: tombol "Salin hasil", `textarea.quiz-copy`, dan teks status salin.
- Di `menu.ts`: tombol "Salin laporan" di `teacherList` dan tombol "Salin catatan" di Buku Catatan.
- `formatResult` (`quiz.ts`) dan `formatReport` (`teacher.ts`) dihapus, beserta tesnya. Bila fungsi itu masih dipakai, pakaiannya ikut dihapus.
- String `summary.copy`, `summary.copied`, `summary.copyfail`, `nb.copy`, dan kunci "salin" lain dihapus dari `strings.ts` (id dan en).
- **Yang tetap ada:** tampilan `?guru=1` yang hanya bisa dibaca, yaitu kunci jawaban, statistik per topik, dan soal paling sering salah.
  Guru tetap bisa melihatnya di layar tanpa tombol salin.

### B2. Tombol 📷 Tangkap Layar

Tombolnya muncul di tiga tempat:

- Saat bermain, selalu terlihat di samping laci "⋯".
- Di layar hasil misi, menggantikan tombol "Salin hasil".
- Di Kartu Biota, Ensiklopedia Laut, dan Buku Catatan.

Isinya:

- **Mode Foto saat bermain.** Tekan sekali, lalu:
  1. Permainan dijeda (laut membeku seperti saat kartu soal).
  2. Semua HUD disembunyikan.
  3. Kamera bisa diputar dan di-zoom bebas di sekitar kapal (pakai `CameraRig` yang ada).
  4. Bilah bawah tipis menampilkan [Batal], [⬤ Jepret], dan pilihan bingkai.
  5. Setelah jepret, tampil pratinjau dengan tombol [Bagikan] dan [Simpan].
- **Cara menjepret** (tanpa `preserveDrawingBuffer`, supaya tidak membebani setiap frame):
  1. Pasang penanda `capturePending`.
  2. Di loop render, **tepat setelah** `renderer.render`/post-processing frame itu, panggil `canvas.toBlob`.
     Cara lain yang juga boleh: `drawImage(canvas)` ke kanvas 2D di frame yang sama.
- **Bingkai** dibuat di kanvas 2D `src/ui/snapshot.ts`, tanpa pustaka baru:
  - "Polos": gambar saja, dengan logo kecil "Nusantara X" di pojok.
  - "Kartu Pelayaran": pita bawah berisi nama misi, bintang, skor, tanggal, dan **nama kapal** yang dipilih siswa sendiri
    (kolom opsional di Pengaturan; bawaannya "Pinisi-X"). **Tanpa** nama asli, kelas, atau sekolah.
  - "Kartu Biota" (dari Ensiklopedia): gambar biota, nama, dan satu fakta "Tahukah kamu".
- **Hasil:** JPEG kualitas 0,9, sisi terpanjang maksimal 1600 px. Pada Sangat Hemat, ukurannya mengikuti kanvas.
- **Bagikan dan simpan:**
  1. Bila `navigator.canShare({ files })` didukung, tombol [Bagikan] membuka lembar bagikan Android/iOS. Siswa bisa langsung kirim ke WhatsApp guru.
  2. Bila tidak didukung, tombol [Simpan] mengunduh lewat `<a download="nusantara-x-<misi>-<tanggal>.jpg">`.
  3. Di iOS lama yang tidak bisa mengunduh, buka gambar di tab baru dengan petunjuk "Tekan lama gambar → Simpan".
- **Layar hasil:** tombol "📷 Simpan Kartu Pelayaran" langsung membuat bingkai "Kartu Pelayaran" dengan latar adegan terakhir.
  Siswa tidak perlu masuk Mode Foto.
- Keamanan: tidak ada yang dikirim ke server. Semuanya terjadi di perangkat.
- Logika murni `snapshotLayout(width, height, frame)`, yang menghitung posisi teks dan ukuran keluaran, diberi tes.
  Bagian yang memakai DOM cukup diuji di `check:layout` (status "mode foto", "pratinjau").

### Kriteria selesai 13B

- Kata "Salin" tidak tersisa di UI: `grep -ri "salin\|copy" src/ui` hanya menyisakan komentar yang memang perlu.
- Di Chromium (Playwright), menjepret menghasilkan blob JPEG bukan hitam dengan ukuran > 20 KB.
  Ini juga dicek pada tingkat potato.
- Bench `potato` tidak turun saat tidak menjepret, karena tidak ada `preserveDrawingBuffer`.
- Tangkapan layar Mode Foto dan contoh Kartu Pelayaran disimpan di `docs/screenshots/13b/`.

---

## 13C — Mesin Variasi Soal

**Tujuan:** misi yang diulang memberi soal yang **berbeda**, angka yang berbeda, dan konsep yang tetap sama.

### C1. Slot konsep, bukan id tetap

- Tipe `quiz` di `ObjectiveDef` diperluas menjadi `{ type: 'quiz'; id?: string; pool?: string; konsep?: string }`.
  Bentuk lama `quiz('paus-1')` tetap sah.
- Setiap soal mendapat kolom opsional `konsep` (string pendek, misalnya `"paus-bernapas"` atau `"petir-jarak"`).
  Soal-soal dengan `konsep` sama adalah **varian** satu sama lain: kalimat, konteks, atau bentuk soalnya berbeda, tetapi yang diuji sama.
- Ke-11 misi yang memakai id tetap diubah menjadi `slot({ pool, konsep })`. Konsep diambil dari soal lama yang selama ini dipakai,
  sehingga materi misi tidak berubah dan hanya variannya yang bertambah.
- `validateTopic` diperluas: `konsep` harus berupa string bila ada. Selain itu ada **tes**: setiap `konsep` yang dipakai oleh misi harus punya **≥ 3 varian**
  (soal tetap atau generator, lihat C2).

### C2. Generator soal berangka (`src/edu/generators.ts`, murni, berbenih)

Satu generator menghasilkan `Soal` lengkap: `tanya`, `pilihan` atau `angka`, `benar`, `petunjuk`, dan `pembahasan` dengan angka yang sudah diisi.
Hasilnya selalu sama untuk `(seed, level)` yang sama, supaya bisa dites.

| id generator | konsep | contoh (angka acak dalam rentang wajar) |
|---|---|---|
| `gen-petir-jarak` | petir-jarak | "Guntur terdengar **6** detik setelah kilat. Kecepatan bunyi ±340 m/s. Berapa jaraknya?" → 2.040 m |
| `gen-sonar` | sonar-kedalaman | "Gema kembali setelah **0,04** s, bunyi di air 1.500 m/s. Kedalaman?" → 30 m |
| `gen-kecepatan` | kecepatan-waktu | jarak, kecepatan, dan waktu ditanya bergantian (cari salah satunya) |
| `gen-skala` | skala-peta | skala 1 : **50.000**, 3 cm di peta → … km |
| `gen-arah` | kompas-arah | "Haluan **Timur Laut**, putar 90° ke kanan. Sekarang menghadap?" |
| `gen-tekanan` | tekanan-kedalaman | "Setiap 10 m bertambah ±1 atm. Di **35** m?" → ±4,5 atm (termasuk 1 atm udara) |
| `gen-baterai` | energi-baterai | baterai 80%, mesin memakai **5%**/menit → sisa waktu? |
| `gen-tiba` | pulang-waktu | jarak, kecepatan, dan sisa waktu sebelum badai: "Sempat tidak?" |

Aturan generator:

- Angka dipilih agar hasilnya bulat atau mudah, tetap dalam materi kelas 6.
  - Tingkat 1 memakai bilangan bulat kecil.
  - Tingkat 3 memakai desimal satu angka.
- Pilihan pengecoh dibuat dari **kesalahan umum**, misalnya lupa membagi 2 pada sonar, lupa satuan, atau salah arah putaran.
  Pengecoh tidak dibuat dari angka acak.
- `pembahasan` menampilkan langkah hitungnya dengan angka soal itu.
- Bila ada data dari permainan siswa sendiri (soal lapangan 12D8, catatan 12D10), generator **memakai data itu lebih dulu**.
- Tes untuk setiap generator: 200 benih × 3 tingkat.
  - Jawaban benar ada tepat satu di antara pilihan.
  - Tidak ada pilihan kembar.
  - Angka berada dalam rentang.
  - Lulus `validateForm`.

### C3. Riwayat soal lintas sesi

- `Progress.seen: Record<soalIdAtauKonsepGen, number>` menyimpan nomor run terakhir soal itu keluar. Juga ditambahkan `Progress.run`, penghitung yang naik setiap misi dimulai.
  `migrateProgress` mengisi nilai kosong. Tes migrasi wajib.
- `pick()` di `adaptive.ts` mendapat opsi `seen` dan `run`, dengan urutan prioritas:
  1. Satu soal ulangan (yang dulu salah), seperti sekarang.
  2. Soal yang **belum pernah** keluar.
  3. Soal yang **paling lama** tidak keluar.
  4. Bila slot punya generator, generator ikut diundi sebagai satu "soal" yang selalu segar.
- **Jaminan** yang dites: tiga kali mengulang misi yang sama berturut-turut tidak menampilkan soal yang sama dua kali,
  selama total varian konsep itu ≥ 3.
- Bentuk soal juga divariasikan. Bila ada varian dengan `bentuk` berbeda (pilihan, benar-salah, angka, urutkan), utamakan bentuk yang berbeda dari kemunculan sebelumnya.

### C4. Penanda di layar

- Soal yang baru pertama kali keluar mendapat pita kecil "**Baru!**" di kartu soal.
- Jurnal mendapat baris baru: "**Konsep dikuasai: 34/60**". Sebuah konsep dianggap dikuasai bila 2 varian berbeda dijawab benar pada percobaan pertama.
  Ini memberi tujuan setelah tamat.

### Kriteria selesai 13C

- `npm test` mencakup:
  - Generator.
  - `pick` dengan `seen`.
  - Jaminan tanpa ulang 3×.
  - Setiap konsep misi punya ≥ 3 varian. Tes ini boleh **gagal sementara** sampai 13D selesai: tandai `todo` lalu aktifkan di 13D.
- Tidak ada id soal tetap yang tersisa di `missions.ts`, kecuali yang memang harus tetap karena cerita.
  Daftar pengecualiannya ditulis di PR.

---

## 13D — Isi Bank Soal Varian (konten)

**Tujuan:** setiap konsep yang dipakai misi punya **≥ 3 varian**, dan topik inti punya **≥ 12 soal**.

- Inventaris dulu: tulis tabel di PR (konsep → varian yang sudah ada → kekurangannya).
- Tambahkan sekitar **120–150 soal baru**. Bila generator dari 13C sudah menutup sebuah konsep, tidak perlu menulis soal tetap untuknya.
  Perkiraan sebaran:
  - kompas/arah 10
  - petir & bunyi 8
  - paus & biota 15
  - bintang 10
  - pulang/kecepatan 8
  - keselamatan 10
  - angin & energi 12
  - cuaca & fenomena 15
  - dasar laut & tekanan 15
  - lingkungan 12
  - nusantara/budaya bahari 12
- Setiap varian harus **benar-benar berbeda**, bukan sekadar sinonim. Ragam yang dipakai:
  - **Konteks:** di kapal, di pantai, atau di kampung nelayan.
  - **Arah soal:** diberi sebab lalu tanya akibat, atau diberi akibat lalu tanya sebab.
  - **Bentuk:** pilihan, benar-salah, urutkan, atau angka.
  - **Gambar SVG kecil** yang sudah ada, misalnya mawar angin atau profil dasar laut, bila ada.
- Bahasa: kalimat pendek, maksimal 25 kata per soal, dan kata sulit dijelaskan di `petunjuk`. Sesuai IPAS, Matematika, dan IPS Kurikulum Merdeka kelas 6.
- Semua soal baru diberi `"perluCekGuru": true` dan didaftar di `docs/RILIS.md` bagian 4 (id dan konsep).
- Jangan menulis angka atau fakta yang ragu. Bila ragu, jangan masukkan soalnya.
- Aktifkan tes "≥ 3 varian per konsep" dari 13C.

### Kriteria selesai 13D

- `validateTopic` lulus untuk semua berkas, dan tidak ada id kembar.
- Bot keseimbangan (`bench:balance`) masih bisa menyelesaikan semua misi.
- Laporan di PR: jumlah soal per topik sebelum dan sesudah, serta jumlah konsep dan variannya.

---

## 13E — Setelah Tamat: Selalu Ada yang Baru

Semua mode di bawah terbuka setelah **Bab 4 selesai**, atau langsung terbuka dengan `?guru=1` supaya guru bisa mencobanya.

1. **Pelayaran Harian.**
   - Satu misi campuran per hari dengan benih = tanggal (`YYYYMMDD`).
     Semua siswa yang bermain di hari yang sama mendapat laut, sasaran, cuaca, dan soal yang sama, jadi seru dibandingkan di kelas.
   - Susunannya dari potongan misi yang ada: 3–4 tujuan acak dari jenis yang sudah dikenal (reach, rescue, gate-quiz,
     sonar-profile, dive-find, census, dan seterusnya) ditambah 1 fenomena acak.
   - Rekor harian disimpan lokal dan bisa dijepret dengan 13B.
   - Logika murni: `src/game/daily.ts`, dengan `dailyMission(dateSeed)`. Tes memastikan:
     - Benih sama menghasilkan misi sama.
     - Misinya selalu bisa diselesaikan oleh bot.
     - Tidak ada sasaran di dalam karang.
2. **Remix Misi ("Musim 2").**
   - Saat misi lama diulang setelah tamat, pilihan **"Remix"** muncul. Isinya:
     - Arah angin, posisi sasaran (diputar atau digeser ±30%), cuaca, dan waktu (siang/malam) diacak dengan benih per percobaan.
     - Satu fenomena tambahan dari 12C2.
     - Soal dari slot konsep (13C).
   - Bintang Remix dicatat terpisah, dengan ikon bintang biru.
3. **Latihan Topik.**
   - Pilih satu topik, misalnya "Dasar Laut", lalu berlayar santai di laut tenang. Di sepanjang jalur ada gerbang jawaban berisi soal topik itu (10 soal).
     Generator diutamakan. Tidak ada kegagalan, dan hasilnya hanya grafik kecil "benar pertama kali".
4. **Mode Ahli.**
   - Tingkat Sulit, soal tingkat 3 lebih dulu, timer soal sesuai `quizTimer`, dan tanpa panah sasaran.
   - Lencana khusus "Nakhoda Ahli" per bab.
5. **Lencana koleksi variasi.** Contohnya:
   - "Penjelajah Soal": 100 soal berbeda dijawab.
   - "Ahli Hitung": 20 soal generator benar.
   - "Tujuh Hari Berlayar": Pelayaran Harian 7 hari, tidak harus berturut-turut.

Batas kerja sub-fase ini: **jangan** membuat sistem misi baru. Pakai `MissionDef`, objektif, fenomena, dan bot yang sudah ada.

### Kriteria selesai 13E

- Tes `daily.ts` dan remix (benih, keterselesaian oleh bot).
- `check:layout` mendapat status menu "Setelah Tamat".
- Progres lama terbaca, dan mode baru terkunci sampai Bab 4 selesai.

---

## 13F — Biota Lebih Ramai Saat Menyelam

**Sasaran yang diukur** (`scripts/biota-census.mjs`, simulasi yang sama dengan bagian 0.4):

| Ukuran | Sekarang (Sangat Hemat) | Sasaran |
|---|---|---|
| Jenis tampil sekaligus | 3,9 | **≥ 8** (Sangat Hemat), ≥ 10 (Hemat), ≥ 12 (Tinggi) |
| Hewan bergerak di setiap titik muat ulang | sering 0–1 | **≥ 3** |
| Jenis yang pernah terlihat dalam 20 penyelaman 1 km | 22 dari 25 | **≥ 24** (semua kecuali paus misi) |
| Penyu sisik / penyu hijau / dugong | 0 / 1 / 2 dari 20 | ≥ 5 dari 20 per jenis |
| bench `potato` saat menyelam | (ukur dulu) | turun ≤ 1 fps |

### F1. Ganti pembatas jenis menjadi anggaran per bentuk

- `activeKinds(spawns, limit)` diganti dengan `selectLife(spawns, budget)`. `budget` berasal dari `quality.ts`:
  - `kinds` dinaikkan ke 8, 10, 12, 12.
  - Ditambah `instances` (perkiraan 160/260/400/600), yaitu total instance semua `InstancedMesh`.
  - Ditambah `perShape` (batas instance per bentuk).
- **Jatah tiga golongan**, dari jumlah jenis yang tampil:
  - Diam (karang, anemon, lamun, alga, kima, bintang laut, bulu babi, kepiting) **≤ 45%**.
  - Kawanan ikan dan cumi-cumi ≥ 25%.
  - Hewan besar yang bergerak (penyu, pari, hiu paus, dugong, lumba-lumba, napoleon) **minimal 1 setiap titik** bila ada dalam 3×3 sel.
- Bila anggaran instance hampir habis, kurangi jumlah **instance per jenis** (misalnya karang 16 → 8, kawanan 18 → 10). **Jangan** membuang jenis.
- Fungsi ini murni dan dites: dengan input yang diketahui, hasilnya harus memenuhi jatah dan anggaran.

### F2. Jenis yang hilang

- **Ikan lentera** dimunculkan dengan **migrasi vertikal harian**, sesuai fakta di `biota.json` (`tahukahKamu`):
  - Pada misi **malam** (`kabut-malam`, `bintang-penunjuk`, dan Remix malam), muncul kawanan ikan lentera di kedalaman 10–40 m dengan
    titik menyala. Shader `biota-view` cukup diberi warna emisif untuk jenis ini.
  - Pada siang hari, ikan lentera hanya muncul di dasar terdalam (> 50 m), sedikit dan redup.
  - Ini sekaligus menjadi pemicu Buku Catatan (12D10): "Kenapa ikan lentera ada di dekat permukaan pada malam hari, tapi tidak pada siang hari?"
- **Paus** tetap khusus misi Jejak Paus. Tambahkan juga peluang kecil (5%) paus lewat di kejauhan di misi lain, cukup sebagai siluet.
  Paus yang lewat **tidak bisa** didekati di bawah 30 m (etika).

### F3. Kelangkaan yang adil

- Peluang jenis tidak lagi dikalikan dua kali. Pakai `rarityChance` saja.
- **Penjamin kelangkaan:** `Progress.biotaMiss[id]` naik setiap penyelaman tanpa jenis itu. Setiap kali naik, peluangnya bertambah 15%.
  Peluang kembali normal setelah jenis itu terlihat. Benih dunia tetap menentukan posisi, sehingga sensus (12C4) tetap konsisten selama satu penyelaman.
- Habitat diberi variasi:
  - Padang lamun lebih sering ditemani dugong dan penyu hijau.
  - Terumbu sehat lebih sering ditemani penyu sisik dan napoleon.
  - Laut terbuka lebih sering ditemani pari manta dan hiu paus.

### F4. Membantu siswa menemukan biota

- **Penanda "Biota di sekitar"** di HUD selam, berupa angka kecil: "🐠 5 jenis · 2 belum tercatat".
  Hitungannya dari `spawnsAround` yang sudah ada. Arah jenis yang belum tercatat ditunjukkan dengan titik di radar.
- Saat foto biota (Kamera Biota 12C4) berhasil, **Tombol Aksi utama** (13A) menampilkan "Foto Biota".
- Ensiklopedia Laut menampilkan "Tercatat 14/24", dan setiap jenis yang belum tercatat diberi petunjuk habitat
  ("Sering di padang lamun, siang hari").

### Kriteria selesai 13F

- `scripts/biota-census.mjs` (`npm run bench:biota`) mencetak tabel bagian 0.4 untuk keadaan sebelum dan sesudah. Tempel hasilnya di PR. Semua sasaran tercapai.
- Bench `potato` saat menyelam: angka sebelum dan sesudah ditulis di PR, dengan penurunan ≤ 1 fps.
- Sensus Terumbu (12C4) tetap konsisten: hitungan dua kali di petak yang sama menghasilkan angka yang sama (tes yang ada harus tetap lulus).
- Tangkapan layar menyelam di siang hari dan ikan lentera di malam hari disimpan di `docs/screenshots/13f/`.

---

## 13G — Uji, Penyeimbangan, Catatan Rilis

1. Jalankan `npm test`, `npm run build`, `npm run check:layout`, `bench:quality`, `bench:balance`, dan `bench:biota`.
2. Perbarui bot keseimbangan supaya memakai tuas bertakik (tuas tetap di posisi) dan memastikan semua misi, semua tingkat, dan Remix bisa diselesaikan.
3. Perbarui `docs/RILIS.md`:
   - Daftar soal baru `perluCekGuru`.
   - Perubahan kontrol, dengan petunjuk untuk siswa yang sudah terbiasa joystick: Pengaturan → Gaya kontrol.
   - Penghapusan fitur Salin dan alasannya.
   - Hal yang belum teruji di HP sungguhan.
4. Ambil tangkapan layar HP di `docs/screenshots/fase-13/`.
5. **Deploy:** sesuai keinginan pemilik, deploy dikerjakan Sonnet **setelah semua PR 13A–13G ter-merge**. Lihat prompt "13-Deploy" di bawah.
   Deployment lama dicatat untuk rollback.

---

## Aturan kerja (sama dengan Fase 12, ditambah)

- Satu cabang dan satu PR draf untuk setiap sub-fase, dibuat dari `main` terbaru. Merge dilakukan **berurutan**.
- Logika murni ditaruh di modul tanpa DOM atau Three, dan dites dengan `node:test`. Tes ditulis lebih dulu untuk logika baru.
- Jangan menambah dependensi npm.
- Semua teks ditaruh di `src/ui/strings.ts` (id dan en).
- Tingkat **Sangat Hemat** harus tetap jalan. Ukur `bench:quality` sebelum dan sesudah, lalu tulis angkanya di PR.
- Sebelum PR: `npm test`, `npm run build`, dan `npm run check:layout` harus lulus.
- `migrateProgress` dan migrasi pengaturan harus aman: progres dan pengaturan lama tidak boleh hilang atau terkunci (wajib ada tes).
- Privasi: tangkapan layar tidak memuat nama asli, kelas, sekolah, atau data lain. Tidak ada yang dikirim ke server.
- Jangan ubah pengaturan Vercel. Jangan hapus atau merge `tahap-1-pondasi`. Jangan force-push.

---

## Prompt untuk Sonnet (salin satu per sesi, berurutan)

**Prompt 0 — rencana**
> Repo HanfaEdu/storm-passage. Ada PR draf berisi `docs/FASE-13-KENDALI-VARIASI.md`. Baca dokumennya. Bila tidak ada konflik, tandai PR siap (`ready_for_review`) lalu merge ke `main`. Jangan ubah isi rencana tanpa menyebutkannya di PR.

**13-0 (perbaikan cepat, kerjakan sebelum 13A dan sebelum deploy Fase 12)**
> Baca `docs/FASE-13-KENDALI-VARIASI.md` bagian 0.5 dan 13-0. Kerjakan **13-0** saja, di repo HanfaEdu/storm-passage, dengan cabang dari `main` terbaru. (1) Terumbu: `reefShelf` di `seafloor.ts` supaya petak terumbu misi berada di dasar 8–15 m (tes untuk semua misi ber-`reefs` dan berbagai heading), penanda Terumbu A/B di radar dan permukaan, penunjuk arah saat menyelam, kamera selam miring ke bawah bila dasar dekat, tombol sensus aktif hanya bila ≤ 8 m di atas karang, dan petunjuk bernomor. (2) Zoom: kamera selam bisa diputar dan di-zoom, zoom berpengaruh di mode Sinematik, penggeser disembunyikan atau diredupkan bila tidak berfungsi, dan cubit tetap bekerja walau jempol di joystick. (3) Joystick: `controls.clear()` saat kartu soal, menu, pengaturan, bantuan, atau mode foto dibuka; `drag()` mengambil alih bila pointer lama hilang; belok tetap bisa saat Muncul. Tulis uji sentuh Playwright untuk 4 skenario di dokumen dan laporkan di PR penyebab "hanya bisa maju" yang terbukti. Lihat sendiri tangkapan layar karang saat sensus di tingkat Sangat Hemat, lalu simpan di `docs/screenshots/13-0/`. PR draf, jangan deploy.

**13A**
> Pastikan 13-0 sudah ada di `main`. Baca `docs/FASE-13-KENDALI-VARIASI.md` bagian 0.1, 0.5, 13A, dan "Aturan kerja". Kerjakan **13A** saja: tuas gas bertakik yang tetap di posisi, kemudi yang kembali lurus, Tombol Aksi utama kontekstual (`src/simulation/action.ts`), laci "⋯" ber-label, penghapusan penggeser zoom, stik selam dua arah + tuas kecepatan selam (Diam/Pelan/Sedang/Cepat, `diveHelm` murni + tes), pengaturan Gaya kontrol/kidal/ukuran/transparansi, papan ketik bertakik, gamepad opsional, dan tutorial misi 1. Logika di `src/simulation/throttle.ts` ditulis dengan tes lebih dulu. Tambah status `check:layout` (tuas+kemudi, laci terbuka, selam, kidal). Ukur `bench:quality` potato sebelum/sesudah. Buat cabang dari `main` terbaru, lalu PR draf dengan tangkapan layar di `docs/screenshots/13a/`. Jangan deploy.

**13B**
> Baca `docs/FASE-13-KENDALI-VARIASI.md` bagian 0.3, 13B, dan "Aturan kerja". Pastikan 13A sudah ada di `main`. Hapus semua fitur Salin (Salin hasil, Salin laporan, Salin catatan, `formatResult`, `formatReport`, string terkait). Tampilan `?guru=1` tetap ada tanpa tombol salin. Buat tombol 📷 Tangkap Layar: Mode Foto (jeda, HUD hilang, kamera bebas, jepret), penjepretan tanpa `preserveDrawingBuffer` (toBlob tepat setelah render), bingkai Polos/Kartu Pelayaran/Kartu Biota di kanvas 2D (`src/ui/snapshot.ts`, tata letak murni + tes), serta Bagikan (Web Share files) atau Simpan (unduh), dengan cadangan untuk iOS. Kolom opsional "nama kapal" di Pengaturan; tanpa data pribadi. Uji di Playwright bahwa hasil jepret JPEG tidak hitam dan > 20 KB, termasuk di potato. PR draf, jangan deploy.

**13C**
> Baca `docs/FASE-13-KENDALI-VARIASI.md` bagian 0.2, 13C, dan "Aturan kerja". Kerjakan mesin variasi soal: kolom `konsep`, slot `{pool, konsep}` menggantikan id tetap di 11 misi (pengecualian karena cerita ditulis di PR), generator berangka berbenih di `src/edu/generators.ts` (8 generator di tabel, pengecoh dari kesalahan umum, pembahasan berlangkah), `Progress.seen` dan `Progress.run` dengan migrasi, `pick()` yang mengutamakan soal belum pernah dan paling lama, pita "Baru!", dan "Konsep dikuasai" di Jurnal. Tes: setiap generator 200 benih × 3 tingkat, `pick` dengan `seen`, jaminan 3× ulang tanpa soal kembar. Tes "≥ 3 varian per konsep" ditandai `todo` dulu. PR draf, jangan deploy.

**13D**
> Baca `docs/FASE-13-KENDALI-VARIASI.md` bagian 13D. Pastikan 13C sudah ada di `main`. Buat tabel inventaris konsep → varian di PR, lalu tulis ±120–150 soal varian baru sampai setiap konsep misi punya ≥ 3 varian (generator ikut dihitung) dan topik inti punya ≥ 12 soal. Varian harus berbeda konteks, arah, atau bentuk, bukan sinonim. Kalimat pendek, sesuai Kurikulum Merdeka kelas 6, dan semuanya diberi `"perluCekGuru": true`. Jangan masukkan fakta yang ragu. Daftar di `docs/RILIS.md` bagian 4. Aktifkan tes "≥ 3 varian". Jalankan `bench:balance`. PR draf, jangan deploy.

**13E**
> Baca `docs/FASE-13-KENDALI-VARIASI.md` bagian 13E. Pastikan 13C dan 13D sudah ada di `main`. Kerjakan mode setelah tamat: Pelayaran Harian (`src/game/daily.ts`, benih tanggal, tes keterselesaian bot), Remix Misi (bintang biru terpisah), Latihan Topik, Mode Ahli, dan lencana variasi. Mode baru terbuka setelah Bab 4 atau dengan `?guru=1`. Pakai `MissionDef` dan objektif yang sudah ada, tanpa sistem misi baru. Progres lama harus aman (tes). PR draf, jangan deploy.

**13F**
> Baca `docs/FASE-13-KENDALI-VARIASI.md` bagian 0.4, 13F, dan "Aturan kerja". Buat `scripts/biota-census.mjs` (`npm run bench:biota`) dan catat angka sebelum perubahan. Ganti `activeKinds` dengan `selectLife` (anggaran per bentuk/instance dan jatah diam ≤ 45%, kawanan ≥ 25%, minimal 1 hewan besar), naikkan `kinds` di `quality.ts`, munculkan ikan lentera dengan migrasi vertikal malam/siang (emisif), siluet paus lewat 5%, hapus perkalian ganda peluang langka, tambah penjamin kelangkaan `Progress.biotaMiss` dan variasi habitat, serta penanda "Biota di sekitar" dan petunjuk habitat di Ensiklopedia. Semua sasaran tabel 13F harus tercapai; tempel tabel sebelum/sesudah dan angka `bench:quality` potato saat menyelam di PR. Tes sensus yang ada harus tetap lulus. PR draf, jangan deploy.

**13G**
> Baca `docs/FASE-13-KENDALI-VARIASI.md` bagian 13G. Pastikan 13A–13F sudah ada di `main`. Perbarui bot keseimbangan untuk tuas bertakik dan Remix, jalankan semua pemeriksaan dan bench, ambil tangkapan layar HP di `docs/screenshots/fase-13/`, dan perbarui `docs/RILIS.md`. PR draf, jangan deploy.

**13-Deploy (setelah PR 13G ter-merge)**
> Repo HanfaEdu/storm-passage, proyek Vercel `nusantara-x` (tim hanfaedutech). Di `main` terbaru jalankan `npm ci`, `npm test`, `npm run build`, dan `npm run check:layout`. Bila semua lulus, buat deployment produksi dari `main`. Bila domain `nusantara-x-eight.vercel.app` tidak otomatis pindah, promote deployment itu. Buka tautan produksi dan pastikan menu, misi 1 (tuas gas), Tangkap Layar, dan menyelam berjalan. Catat ID deployment baru dan yang lama (untuk rollback) di `docs/RILIS.md` bagian 0 lewat PR kecil. Jangan ubah pengaturan proyek Vercel.
