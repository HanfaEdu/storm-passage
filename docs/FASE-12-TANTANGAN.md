# Fase 12 — Tantangan & Keseruan

> Dokumen kerja untuk dieksekusi Sonnet per sub-fase (12A → 12B → 12C → 12C2 → 12C3 → 12C4 → 12D → 12D10 → 12E → 12F → 12G). Satu sub-fase = satu cabang + satu PR draf.
> Bahasa UI: Indonesia (dengan padanan `?lang=en` di `src/ui/strings.ts`). Sasaran: siswa kelas 6, HP kelas menengah-bawah.

## 0. Masalah yang mau diselesaikan

Hasil main pemilik: *"masih membosankan, terlalu mudah, hanya terombang-ambing di ombak."* Penyebab yang terlihat di kode `main` (ff16b5c):

| Gejala | Penyebab di kode |
|---|---|
| Tidak ada rasa terancam | `src/game/hull.ts`: lambung pulih sendiri (`repairRate`) saat pelan; tidak ada rintangan (karang, batu, kapal lain). Gagal hanya bila lambung 0, waktu habis, atau ombak besar di misi 7. |
| Tidak ada keterampilan | Kendali cuma gas + belok (`Helm { thrust, turn }`). Tidak ada angin: arah apa pun sama cepatnya. Penanda tujuan selalu tampak. |
| Soal terasa seperti ujian yang menyela | `quiz` muncul sebagai kartu yang membekukan laut, salah jawab tidak ada akibatnya selain petunjuk, total baru **14 soal**. |
| Tidak ada ganjaran | Bintang hanya `1 + (waktu ≤ par) + (lambung ≥ 60)`. Tidak ada skor, koin, peningkatan kapal, atau koleksi. |

**Prinsip Fase 12**
1. **Setiap misi punya keputusan.** Pemain selalu memilih: cepat vs aman, layar vs mesin, jalur pendek berkarang vs jalur jauh.
2. **Soal adalah bagian dari pelayaran, bukan jeda.** Jawaban dipilih dengan *berlayar* (gerbang jawaban), dan jawaban benar memberi kekuatan nyata di laut.
3. **Gagal itu murah dan cepat diulang**, tapi terasa. Mulai ulang dari pos terakhir, bukan dari awal.
4. **Tetap ringan.** Semua tambahan visual harus lolos di tingkat `potato` (Sangat Hemat) tanpa turun di bawah 30 fps. Tidak ada aset unduhan baru di atas 150 KB total per sub-fase.
5. **Mudah tetap ramah.** Tingkat *Mudah* (bawaan) tidak boleh membuat siswa yang lambat membaca frustrasi.

---

## 12A — Fondasi: Tingkat Kesulitan, Skor, Bintang, Pos Pemeriksaan

**Tujuan:** kerangka untuk semua tantangan berikutnya.

### Tingkat kesulitan
Tambahkan `difficulty: 'mudah' | 'normal' | 'sulit'` di `src/game/settings.ts` (bawaan `mudah`, tersimpan, ada di layar Pengaturan dan dipilih sekali di onboarding).

Buat `src/game/difficulty.ts` (logika murni, dites):
```ts
export interface DifficultyRules {
  hullDamage: number      // pengali kerusakan: mudah 0.6, normal 1, sulit 1.4
  autoRepair: boolean     // mudah: true (lambat), normal/sulit: false
  windAssist: number      // 12B: mudah 1 (layar otomatis penuh), normal 0.5, sulit 0
  quizTimer: number|null  // 12D: detik bonus kilat; mudah null (tanpa batas), normal 20, sulit 12
  hazardDensity: number   // 12C: mudah 0.6, normal 1, sulit 1.3
  showGoalArrow: boolean  // mudah/normal true; sulit: hanya kompas & radar
  checkpoints: boolean    // semua true; sulit: maks 1 pos per misi
}
export function rulesFor(d: Difficulty): DifficultyRules
```
`Hull.update` menerima `rules` (pengali kerusakan, boleh/tidak pulih sendiri).

### Skor & bintang baru
Ganti rumus bintang di `mission-runner.ts` dengan **tiga tujuan bernama** per misi (tampil di briefing dan layar hasil, masing-masing centang):
- ⭐1 **Selesai** (selalu).
- ⭐2 **Tepat waktu** (`time ≤ par`).
- ⭐3 **Tujuan khusus** per misi, field baru `MissionDef.bonus`:
  `{ kind: 'hull', min: 70 } | { kind: 'quiz-first-try', min: number } | { kind: 'no-engine' } | { kind: 'no-assist' } | { kind: 'collect', n: number }`.

**Skor** (angka, untuk rekor dan rasa "bisa lebih baik"):
`skor = 1000 + max(0, par − waktu) × 5 + lambung × 3 + kombo_soal × 50 + koleksi × 25`, dikali `1.0 / 1.25 / 1.5` untuk mudah/normal/sulit. Simpan `bestScore` per misi di `Progress.best` (perluas `Best`, tetap kompatibel lewat `sanitizeProgress`).

Layar hasil: animasi bintang satu per satu (pakai sistem toast/overlay yang ada, CSS saja), skor menghitung naik, label **"Rekor baru!"** bila lebih baik.

### Pos pemeriksaan (checkpoint)
Setiap kali `objective-done` untuk tujuan bertipe `reach`/`rescue`/`coordinate`, simpan snapshot (posisi, haluan, indeks tujuan, waktu, lambung, baterai di 12B). Saat gagal, layar gagal menawarkan **"Ulang dari pos terakhir"** (bawaan) dan **"Ulang misi"**. Ulang dari pos: bintang ⭐2 masih mungkin, tapi skor dikurangi 200.

### Kriteria selesai
- `npm test` menambah tes `difficulty.test.ts`, skor, bonus per jenis, dan checkpoint di `mission-runner.test.ts`.
- Progres lama terbaca tanpa kehilangan bintang (tes migrasi).
- `check:layout` lulus (layar hasil baru ikut diperiksa di 4 ukuran).

---

## 12B — Angin, Layar, dan Baterai (keterampilan berlayar)

**Tujuan:** arah yang dipilih pemain *berarti sesuatu*. Ini sekaligus materi IPAS (angin, energi surya).

### Model angin — `src/simulation/wind.ts` (murni, dites)
- `Wind { from: number /* rad, konvensi heading */, speed: number /* m/s */, gust: number }`.
- Berubah pelan (arah bergeser ±20° tiap 40–90 s dengan *ease*), embusan (gust) acak 3–6 s. Seed per misi agar tes deterministik.
- `MissionDef.wind?: { from: number; speed: number; shifts?: boolean }` (relatif ke haluan awal, seperti `rogue.from`).
- Arah angin juga memutar arah utama ombak ringan (opsional, hanya bila murah: geser fase arah di `spectrum.ts` tidak perlu; cukup partikel *spindrift* dan hujan miring searah angin).

### Kurva layar (polar sederhana)
`sailForce(twa)` dengan `twa` = sudut angin terhadap haluan (0 = angin dari depan):
| twa | Gaya layar | Keterangan untuk HUD |
|---|---|---|
| 0–40° | 0 (zona mati, layar berkibar) | "Melawan angin! Zig-zag." |
| 40–60° | 0.55 | "Menyerong angin" |
| 60–120° | 1.0 | "Angin samping — tercepat" |
| 120–160° | 0.85 | "Angin buritan serong" |
| 160–180° | 0.7 | "Angin dari belakang" |

Interpolasi halus (bukan tangga). Kecepatan layar maksimum ≈ kecepatan jelajah sekarang × 1.15 pada angin sedang.

### Dua mode tenaga (satu tombol di HUD, ikon layar ⇄ baling-baling)
- **Layar** (bawaan): gratis, kecepatan ikut kurva angin. Gas (`thrust`) mengatur seberapa lebar layar dibuka (0–1). Di Mudah, `windAssist=1` → zona mati dipersempit jadi 0–25° dan gaya minimum 0.35 agar tidak macet.
- **Mesin listrik**: kecepatan seperti sekarang, tidak peduli angin, tapi **menguras baterai** (100% habis dalam ±90 s gas penuh).
- **Baterai** diisi panel surya di layar: +0.4%/s saat mode Layar dan cuaca tidak badai (`calm` atau hujan ringan), +0.1%/s saat badai. Baterai habis → mesin mati, pesan "Baterai habis, kembangkan layar!".
- Di `Vessel.advance`, tambahkan masukan `power: { mode: 'sail'|'engine'; sail: number; engine: number }`; tetap pertahankan `Helm` lama agar kendali joystick tidak berubah.

### HUD & visual (ringan)
- **Penunjuk angin** menempel di kompas: panah biru + busur hijau (sudut efisien) dan busur merah (zona mati) relatif ke haluan. Satu elemen SVG, diperbarui maks 10×/detik.
- **Bilah baterai** kecil di samping indikator lambung, ikon matahari kecil saat sedang mengisi.
- Layar 3D: `sails.vert.glsl` sudah punya `bulge`; tambahkan uniform `uFill` (0 berkibar → 1 menggembung) dan `uLuff` (getar kecil saat zona mati). Tidak ada geometri baru.
- Suara: kain layar berkibar (sintesis noise yang sudah ada di `audio.ts`, tanpa berkas baru).

### Tutorial (Misi 1 diperbarui)
Misi 1 `lepas-tambat` diberi angin dari depan-kiri; pelampung ke-2 sengaja berada di zona mati sehingga pemain diajari zig-zag lewat petunjuk `hint.tack`. Briefing menyebut tombol Layar/Mesin.

### Kriteria selesai
- Tes: kurva `sailForce` (zona mati 0, puncak di 90°, simetris kiri-kanan), pergeseran angin deterministik dengan seed, baterai turun/naik dan berhenti di 0/100.
- Di 360×640, penunjuk angin dan bilah baterai tidak bertabrakan (tambahkan ke `layout-check.mjs`).
- `bench:quality` tingkat potato: selisih fps < 3% dibanding sebelum 12B.

---

## 12C — Bahaya Nyata: Karang, Gosong, Ombak Bertanda, Muatan

**Tujuan:** ada yang harus *dihindari*, bukan hanya dituju.

### Karang & batu — `src/world/hazards.ts`
- Jenis: `reef` (karang dangkal, lingkaran r 8–25 m, air berwarna toska terang + buih tepi), `rock` (batu muncul r 3–6 m), `shoal` (gosong pasir, memperlambat 60% tanpa merusak).
- Gambar: **satu `InstancedMesh`** per jenis (batu = ikosahedron rendah poli dengan noise vertex; karang = cakram datar di bawah permukaan dengan warna di shader laut lewat uniform array maks 24 posisi). Tingkat potato: hanya batu + lingkaran buih, tanpa warna air.
- Tabrakan: jarak 2D lambung (pakai titik probe ujung haluan dan buritan) ke lingkaran. Tabrak batu: kerusakan `12 × kecepatan/10` + kapal terpental dan berhenti; karang: `4/s` selama di atasnya + kecepatan maks 3 m/s; gosong: hanya lambat.
- Tanda di radar (titik oranye) dan suar kecil berkedip pada batu besar (penanda yang benar di dunia nyata: pelampung bahaya bergaris hitam-merah, buat dari silinder sederhana).
- `MissionDef.hazards?: HazardDef[]` (posisi relatif `fwd/right`) + `MissionDef.hazardField?: { seed, count, area }` untuk sebaran acak yang tidak menutupi jalur wajib (validasi di tes: setiap tujuan punya koridor bebas lebar ≥ 30 m).

### Ombak besar bertanda
`rogue` yang sudah ada diberi **peringatan 6 detik**: garis putih di cakrawala, ikon ⚠ di tepi layar ke arah datangnya, suara gemuruh naik. Pemain yang menghadapkan haluan ≤ 35° (`intoWaveLimit`) dapat **"Tembus ombak!"** (+100 skor). Kena dari samping: kerusakan 25 dan kapal hampir terbalik (sudah ada `beamDamage`; naikkan sesuai `rules.hullDamage`).

### Muatan rapuh (untuk misi antar barang di 12F)
`cargo: number` 0–100. Setiap `slam > 0.5` mengurangi muatan `slam × 15`. Tampil sebagai ikon peti di HUD hanya saat misi bermuatan.

### Perbaikan tidak lagi gratis
Normal/Sulit: lambung tidak pulih sendiri. Pemulihan lewat **kotak perbaikan** mengapung (+25, ikon kunci pas) yang ditempatkan di misi, atau jawaban soal kombo (lihat 12D).

### Kriteria selesai
- Tes tabrakan (titik di dalam/luar lingkaran, kerusakan sebanding kecepatan), koridor bebas, pengurangan muatan.
- Misi 3 `jalur-suar` diberi ladang karang; misi 5 `sinyal-darurat` diberi batu di sekitar rakit (harus pelan-pelan mendekat).
- Tingkat potato tetap ≥ 30 fps di `bench:quality` dengan 24 bahaya aktif.

---

## 12C2 — Fenomena Alam & Rintangan Hidup

**Tujuan:** laut terasa hidup dan tidak bisa ditebak. Setiap fenomena mengajarkan satu hal tentang alam, dan yang mengajarkan adalah laut itu sendiri, bukan kartu soal.

### Aturan setiap fenomena
1. **Ada tanda peringatan** yang bisa dikenali 6–12 detik sebelum berbahaya. Siswa belajar *membaca alam*.
2. **Akibatnya jelas dan terasa**, tetapi tidak langsung menggagalkan misi. Misi gagal hanya lewat lambung habis atau muatan habis.
3. **Kartu Info Alam** muncul saat pertama kali ditemui: 2–3 kalimat, ikon SVG, satu fakta "tahukah kamu", lalu masuk Jurnal (12E). Di Mudah laut berhenti sebentar; di Normal/Sulit cukup spanduk tanpa berhenti. Kartu yang sama tidak muncul lagi.
4. **Ada 2–4 soal di bank** untuk tiap fenomena (D9). Soal itu boleh muncul *langsung setelah* fenomena dilewati. Contoh: "Barusan kamu melihat puting beliung. Ia terbentuk dari awan apa?"
5. **Hemat:** maksimal 2 fenomena aktif sekaligus. Di tingkat potato, efek dikurangi menjadi satu mesh sederhana tanpa partikel tambahan.

### Mesin bersama — `src/world/phenomena.ts` (murni, dites)
```ts
type Kind = 'waterspout' | 'whirlpool' | 'current' | 'fog' | 'debris' | 'fad' | 'ship' | 'pumice'
interface Phenomenon { kind: Kind; x: number; z: number; radius: number; vx: number; vz: number;
  phase: 'tanda' | 'aktif' | 'reda'; t: number; seed: number }
interface Effect { push: { x: number; z: number }; spin: number; damage: number; slow: number;
  visibility: number; engineJam?: number; solarOff?: number; cargo?: number; fling?: { x: number; z: number } }
export function step(p: Phenomenon, dt: number, wind: Wind): Phenomenon
export function effectOn(p: Phenomenon, boat: { x: number; z: number; speed: number; heading: number }, rules: DifficultyRules): Effect
```
`Vessel` mendapat `applyEffect(e: Effect, dt)` untuk mendorong, memutar, dan melempar dengan batas aman (kapal tidak boleh keluar dari air atau menembus pulau). Pengali kerusakan memakai `rules.hullDamage`. `MissionDef.phenomena?: PhenomenonDef[]` berisi posisi relatif dan detik mulai, seperti `script`.

### Daftar fenomena

| # | Fenomena | Tanda peringatan | Akibat jika kena | Cara menghindar / keputusan | Pelajaran (kartu & soal) |
|---|---|---|---|---|---|
| 1 | **Puting beliung laut** (*waterspout*) | Awan kumulonimbus menghitam di satu titik, corong turun perlahan (10 s), lingkaran buih berputar di permukaan, angin berbelok ke arahnya | Kapal tersedot dan berputar 2–3 s, lalu **terlempar 80–150 m** menjauh dengan arah acak. Lambung −15 (Mudah −6), muatan −30, layar kusut sehingga gaya layar −50% selama 8 s | Puting beliung bergerak 3–6 m/s mengikuti angin. Berlayar **tegak lurus terhadap arah geraknya**, jangan mendekat. Radius bahaya 25 m, tarikan mulai 60 m | Terbentuk dari awan kumulonimbus; sering terjadi di musim pancaroba; berlangsung singkat (menit); peringatan cuaca dari BMKG; menghindar tegak lurus arah gerak; jangan mendekat untuk memotret |
| 2 | **Pusaran arus** di selat sempit | Air berputar dengan pola buih melingkar dan riak berbeda warna | Arus melingkar menarik kapal ke tengah. Di pusat kapal berputar dan lambung −4/s | Mesin penuh bisa lolos; mode layar saja sulit, jadi pemain perlu memutuskan kapan memakai baterai. Lewati pinggirnya searah putaran untuk dapat tambahan laju | Arus pasang-surut menguat di selat sempit; air laut bergerak karena pasang-surut (gaya tarik bulan) |
| 3 | **Sabuk arus laut** | Pita panjang dengan garis buih dan warna air berbeda; panah kecil di radar setelah dilihat | Kapal terdorong menyamping 2–4 m/s | Searah arus: lebih cepat sampai. Melawan arus: lambat. Ini keputusan rute | Arus laut; Indonesia dilalui arus besar antarsamudra, yaitu Arus Lintas Indonesia (*perluCekGuru*) |
| 4 | **Kabut laut** | Cakrawala memutih, suara terompet kabut kapal lain dari kejauhan | Jarak pandang turun menjadi 60–120 m (pakai uniform kabut yang ada), penanda tujuan memudar | Andalkan kompas, radar, dan suara | Kabut adalah awan yang menyentuh permukaan; alasan kapal membunyikan terompet saat berkabut |
| 5 | **Sampah plastik & jaring hanyut** | Bercak warna-warni mengapung, burung berputar di atasnya | Mode mesin: **baling-baling terlilit**, mesin mati 5 s | Lewati pelan dengan layar untuk **memungut sampah** (+poin "Penjaga Laut", +koin). Ini sisi positif, bukan sekadar rintangan | Sampah plastik membahayakan penyu dan ikan; plastik terurai sangat lama; mengurangi sampah |
| 6 | **Rumpon & jaring nelayan** | Bendera kecil dan pelampung berderet | Menabrak tali: kapal tertahan 3 s, nelayan "marah" (teks), skor −50 | Lewati memutar di luar deretan pelampung | Rumpon adalah alat bantu nelayan mengumpulkan ikan; menghormati wilayah tangkap nelayan |
| 7 | **Kapal kargo/tanker** di jalur pelayaran | Klakson panjang, lampu navigasi (merah di kiri, hijau di kanan), garis jalur di radar | Ombak buritan besar (pakai sistem *rogue* kecil). Tabrakan: lambung −40 | Kapal besar tidak bisa berhenti mendadak. Menyeberang **di belakangnya**, jangan memotong di depan | Aturan sederhana di laut: kapal kecil mengalah, arti lampu merah/hijau kapal |
| 8 | **Petir dekat tiang** | Selang kilat-guntur < 3 s (pakai hitungan di `edu/thunder.ts`) | Bila layar masih terkembang: panel surya padam 20 s (baterai tidak mengisi), layar −30% sebentar | Gulung layar dan jalan dengan mesin sebentar, atau menjauh | Petir menyambar benda tinggi; fungsi penangkal petir; menghitung jarak petir (lanjutan misi 4) |
| 9 | **Rakit batu apung** dari gunung api bawah laut (langka, bab 3) | Hamparan abu-abu mengapung dan bau belerang (teks), langit berkabut abu | Kecepatan −50% di atasnya, saringan mesin tersumbat sehingga mesin −30% sampai keluar | Cari celah atau putari | Indonesia di Cincin Api; batu apung mengapung karena berpori (*perluCekGuru*) |

### Kejadian baik (supaya laut tidak hanya menakutkan)
- **Lumba-lumba pemandu:** sekawanan muncul di sisi kapal. Mengikuti mereka 20 s membawa kapal ke jalur aman atau botol pesan, ditambah koin. Kartu: lumba-lumba bernapas dengan paru-paru (mamalia).
- **Plankton berpendar** (malam, misi 12): jejak kapal bercahaya biru. Kartu tentang bioluminesensi.
- **Burung laut** terbang ke satu arah sore hari, petunjuk daratan dekat (navigasi tradisional pelaut Nusantara, *perluCekGuru*).
- **Pelangi** setelah badai reda. Soal: pembiasan dan penguraian cahaya matahari oleh titik air.

### Sengaja tidak dibuat sebagai rintangan
- **Tsunami**: terlalu menakutkan dan sensitif bagi siswa di daerah yang pernah terdampak. Cukup menjadi **Kartu Siaga Bencana** di Jurnal (tanda: gempa kuat lalu air laut surut tiba-tiba, maka segera ke tempat tinggi). Guru yang memutuskan apakah kartu ini ditampilkan (`?guru=1` → pengaturan).
- **Hewan berbahaya yang menyerang** (hiu dan sejenisnya): menanamkan rasa takut yang keliru. Hewan hanya muncul sebagai pengetahuan.

### Visual (tetap ringan)
- **Puting beliung:** satu `CylinderGeometry` meruncing (24 segmen) dengan shader noise berputar dan transparan, ditambah cincin semprotan dari sistem `spray.ts` yang ada, ditambah penggelapan awan lokal lewat uniform di `sky.ts`. Potato: silinder saja, tanpa semprotan.
- **Pusaran, arus, batu apung, sampah:** digambar di shader permukaan laut lewat array uniform (maks 8 entri: posisi, radius, jenis) yang berbagi slot dengan karang 12C. Tidak ada mesh baru selain sampah (InstancedMesh kecil).
- **Kapal kargo:** satu mesh kotak bertingkat rendah-poli (< 400 segitiga) dengan lampu navigasi emissive.
- **Lumba-lumba:** pakai ulang pola `jellyfish`/`whale` (vertex animation) dengan mesh kecil.

### Kriteria selesai
- Tes `phenomena.test.ts`: tarikan puting beliung naik saat makin dekat; lemparan menjauh dari pusat dan dibatasi 150 m; menghindar tegak lurus 6 s sebelum tiba berarti lolos; arus searah mempercepat dan berlawanan memperlambat; baling-baling terlilit hanya dalam mode mesin; tidak pernah lebih dari 2 fenomena aktif.
- Kartu Info Alam hanya sekali per jenis (tersimpan di `Progress`).
- `bench:quality` di potato dengan puting beliung aktif: ≥ 30 fps.
- `check:layout` dengan Kartu Info Alam terbuka di 4 ukuran.

---

## 12C3 — Menjelajah Dasar Laut: Topografi, Palung, dan Sungai Bawah Laut

**Tujuan:** mode selam (`src/dive/`, kini sampai −26 m) dikembangkan untuk mengenal **bentuk dasar laut** dan **fenomena bawah laut**, dengan siklus ilmiah 12D10.

### Batas kedalaman yang jujur (ini juga pelajaran)
Pinisi-X mode selam aman sampai **±60 m** (naikkan `diveLimits.bottom` ke −60 dengan pengukur tekanan). Lebih dalam dari itu memakai **ROV** (robot penyelam bertali, dikendalikan dari kapal) dengan kamera. Saat siswa mencoba menyelam terlalu dalam, alarm tekanan dan Kartu Info: "Setiap turun 10 m, tekanan air bertambah kira-kira 1 atmosfer. Karena itu palung hanya bisa dijelajahi robot atau kapal selam khusus." Ini sekaligus soal (`angka`: tekanan di 30 m ≈ berapa atmosfer tambahan?).

### Pemetaan dengan sonar (gema), alat utama
- Tombol **Sonar** di permukaan atau saat menyelam: kapal mengirim "ping". Game menampilkan **waktu gema** lalu menggambar titik dasar laut di **grafik profil** (penampang melintang).
- Rumus yang dipelajari: **kedalaman = kecepatan bunyi di air × waktu gema ÷ 2** (kecepatan bunyi di air laut ±1.500 m/s). Di Mudah, game yang menghitung dan siswa hanya membaca grafik. Di Normal/Sulit, sesekali siswa menghitung sendiri (soal `angka`).
- Berlayar lurus sambil ping setiap 50 m menghasilkan **peta profil dasar laut** buatan siswa sendiri. Bentuk landas, lereng, dan palung muncul dari data, bukan digambar duluan. Inilah momen "menemukan".

### Bentang dasar laut yang dikenalkan (dunia game disederhanakan, skala diberi tahu)
| Bentuk | Di game | Pelajaran |
|---|---|---|
| **Pantai & terumbu karang** | 0–30 m, dapat diselami, warna-warni, ikan | ekosistem terumbu, zona cahaya |
| **Landas kontinen** (dangkalan) | dasar landai 30–200 m, di sonar tampak datar | contoh: Dangkalan Sunda & Sahul (*perluCekGuru*) |
| **Lereng benua** | dasar menurun curam di sonar | perubahan kedalaman mendadak |
| **Gunung laut** | puncak bawah laut di profil sonar; puncaknya dapat diselami | gunung api bawah laut, Cincin Api |
| **Palung laut** | profil sonar menukik sangat dalam; dijelajahi ROV | Palung Jawa (Sunda) dan Laut Banda termasuk bagian terdalam laut Indonesia (*perluCekGuru* untuk angka kedalaman) |
| **Punggung laut** (opsional) | bukit memanjang di profil | bentuk muka bumi di dasar laut |

Grafik profil memakai **skala tegak dilebih-lebihkan** dan diberi tulisan "skala tegak diperbesar". Ini juga dijelaskan ke siswa (kaitan skala peta di `skala.json`).

### Zona cahaya & kehidupan (saat menyelam / ROV)
- 0–200 m **zona terang** (fotosintesis, terumbu, ikan berwarna): `abyss.ts` sudah punya berkas cahaya; kurangi intensitas dan geser warna ke biru sesuai kedalaman (merah hilang lebih dulu, jadi soal: "Mengapa benda merah tampak gelap di kedalaman?").
- 200–1.000 m **zona senja** (hanya lewat ROV): gelap kebiruan, ubur-ubur berpendar (pakai `jellyfish` yang ada).
- > 1.000 m **zona gelap** (ROV): hitam, hanya lampu ROV, hewan berpendar.
- Pengukur di HUD selam: kedalaman, tekanan (atm), suhu (turun bertahap; termoklin terasa sebagai "lapisan" kabur di layar).

### Sungai bawah laut (fenomena utama selam)
Di dasar laut ada **aliran air yang lebih asin dan lebih dingin**, sehingga lebih berat (rapat). Air itu mengalir menuruni lereng seperti sungai, lengkap dengan "tepian" dan kelokan. Di game:
- **Tanda:** lapisan air berkilau beriak (efek pembiasan, pakai `depth/refraction.glsl`) yang membentuk alur di dasar; ikan menghindari lapisan itu; sensor suhu dan kadar garam di HUD melonjak saat mendekat.
- **Saat masuk:** kapal selam terbawa arus menuruni alur (dorongan sepanjang jalur kurva), dan HUD menampilkan suhu turun dan garam naik. Bisa dimanfaatkan untuk mempercepat perjalanan ke titik tujuan di bawah, atau harus dilawan.
- **Siklus ilmiah:** *Amati* (catat suhu & kadar garam di dalam vs di luar alur) → *Duga* ("Kenapa air ini mengalir ke bawah, tidak bercampur?") → *Uji* (eksperimen mini di Buku Catatan: "tuang" air asin dan air tawar di gelas virtual, animasi sederhana 2D, air asin tenggelam) → *Simpulkan* ("Air yang lebih asin/dingin lebih rapat sehingga tenggelam dan mengalir di dasar").
- Ditandai *perluCekGuru*: istilah "sungai bawah laut" dipakai untuk menyebut **arus densitas/aliran air asin di dasar laut**. Bahan rujukan guru perlu dicantumkan di `PANDUAN-GURU-SAINS.md`, dan **jangan menyebut lokasi nyata tertentu** kecuali guru sudah memastikannya.

### Fenomena bawah laut lain (opsional, pilih yang sempat)
- **Ventilasi hidrotermal** (zona gelap, ROV): cerobong mengeluarkan air panas, ditandai lonjakan suhu. Pelajaran: kehidupan tanpa sinar matahari (*perluCekGuru*).
- **Arus naik** (*upwelling*) di tepi lereng: air dingin kaya nutrisi naik dan ikan berkumpul. Pelajaran: kenapa nelayan mencari daerah ini.
- **Gua bawah laut / ceruk terumbu**: titik botol pesan & biota langka.

### Teknis
- Data dasar laut: `src/world/seafloor.ts` (murni). Fungsi `depthAt(x, z)` dari beberapa fungsi sederhana (landas, lereng sigmoid, palung Gaussian, gunung laut kerucut halus) per misi (seed). Sonar dan ROV membaca fungsi ini. Tes: palung lebih dalam dari landas, sonar mengembalikan `2 × kedalaman / 1500` detik.
- Visual dasar laut saat menyelam memakai `abyss.ts` yang ada (dasar tidak rata), ditambah satu mesh grid rendah (≤ 64×64) yang tingginya dari `depthAt` hanya di sekitar kapal selam. Potato: 32×32.
- ROV: kamera beralih ke sudut ROV dengan vignette dan tali digambar sebagai garis. Tidak ada scene baru, hanya geser `y` dunia selam dan ubah warna/kabut sesuai zona.
- Grafik profil sonar: SVG di panel, maksimal 100 titik.

### Kriteria selesai
- Tes `seafloor.test.ts`, `sonar` (rumus gema), zona cahaya dari kedalaman, sungai bawah laut mendorong searah alur dan hanya di dalam alur.
- Tingkat potato ≥ 30 fps saat menyelam dengan mesh dasar laut aktif.
- `check:layout`: HUD selam (kedalaman, tekanan, suhu, garam) dan panel sonar di 4 ukuran.

---

## 12C4 — Mengenal Biota Laut

**Tujuan:** siswa mengenal makhluk hidup laut dengan cara ilmuwan lapangan: **mengamati, memotret, mengidentifikasi, menggolongkan, menghitung populasi, dan memahami hubungan makan-dimakan**. Semuanya terhubung ke Buku Catatan (12D10) dan Jurnal (12E).

### Mekanik utama
1. **Kamera Biota:** tombol kamera saat menyelam (dan di permukaan untuk lumba-lumba, burung, penyu yang muncul). Memotret biota yang ada di bingkai menyimpan **foto lapangan** ke Buku Catatan dengan kedalaman, zona, dan waktu. Biota baru diberi tanda "?" sampai diidentifikasi.
2. **Kunci Determinasi (identifikasi ilmiah):** untuk mengenali biota "?", siswa menjawab 2–4 pertanyaan ciri bercabang dari fotonya sendiri, misalnya: *Bertulang belakang?* → *Bernapas dengan insang atau paru-paru?* → *Bersirip atau berkaki dayung?* Jawaban yang tepat membuka **Kartu Biota**. Ini latihan klasifikasi seperti di buku IPAS (vertebrata/invertebrata, ikan/mamalia/reptil).
3. **Kartu Biota** (Jurnal → Ensiklopedia Laut):
   - nama umum Indonesia, golongan, habitat dan zona kedalaman, makanannya;
   - satu **adaptasi** (misal: ikan badut kebal sengat anemon; lumba-lumba naik ke permukaan untuk bernapas);
   - satu "tahukah kamu";
   - status **dilindungi** bila benar (ditandai *perluCekGuru*);
   - kelangkaan di game (umum, jarang, langka) hanya untuk keseruan koleksi.
4. **Sensus Terumbu:** di area terumbu, siswa menghitung jumlah biota tertentu dalam waktu 60 detik (penghitung tap). Data masuk tabel dan grafik batang. Pertanyaan ilmiah: *"Di terumbu yang karangnya memutih, ikannya lebih banyak atau lebih sedikit? Mengapa?"*
5. **Jaring Makanan:** di Buku Catatan, siswa menyusun rantai/jaring makanan dari biota yang **sudah ia temukan sendiri** (ketuk berurutan: fitoplankton → zooplankton → ikan kecil → ikan besar/lumba-lumba). Bentuk soal `urutkan` dan `bagaimana-jika` ("Jika ikan kecil habis ditangkap, apa yang terjadi pada lumba-lumba?").
6. **Etika di laut:** biota tidak boleh disentuh, dikejar, atau diberi makan. Mendekat terlalu cepat (> 2 m/s dalam 5 m) membuat biota kabur dan **foto gagal**, dan Nakhoda Daeng mengingatkan. Siswa yang tenang mendapat foto terbaik. Tidak ada mekanik menangkap atau memancing biota.

### Daftar biota (± 22, bertahap)
| Golongan | Biota | Zona / tempat di game | Hal yang dipelajari |
|---|---|---|---|
| Tumbuhan & alga | Lamun, alga, **fitoplankton** | dangkal, permukaan | produsen, fotosintesis di laut |
| Hewan karang | **Karang (polip)**, anemon | terumbu | karang adalah hewan; karang memutih saat laut terlalu panas |
| Invertebrata | Bintang laut, bulu babi, kima raksasa, gurita, cumi-cumi, kepiting, **ubur-ubur** (sudah ada), zooplankton | terumbu & senja | tidak bertulang belakang; gurita berubah warna |
| Ikan | Ikan badut, ikan kakatua, kuda laut, ikan napoleon, **hiu paus**, pari manta, ikan lentera | terumbu, perairan terbuka, zona gelap | bernapas dengan insang; hiu paus pemakan plankton; ikan lentera berpendar |
| Reptil | Penyu hijau, penyu sisik | permukaan & terumbu | bernapas dengan paru-paru, bertelur di pantai, terancam sampah plastik |
| Mamalia | **Paus** (sudah ada), lumba-lumba, dugong | permukaan, padang lamun | menyusui, bernapas di permukaan |

Fakta per biota ditulis di `src/edu/biota.json` (bukan di kode), memakai skema `{ id, nama, golongan, zona, makan, adaptasi, tahukahKamu, dilindungi?, kunci: [...], perluCekGuru }`. **Status dilindungi dan angka (ukuran, umur, jumlah) wajib dicek guru.** Bila ragu, tulis tanpa angka. Sebutan "Indonesia berada di kawasan Segitiga Terumbu Karang dunia" juga ditandai *perluCekGuru*.

### Visual (tetap ringan)
- **Kawanan ikan:** satu `InstancedMesh` per jenis (mesh ikan ≤ 60 segitiga, gerak ekor di vertex shader seperti `whale.vert.glsl`), dan aturan kawanan sederhana (boids tiga aturan, dihitung 10×/detik, bukan setiap frame). Potato: 1 kawanan × 20 ikan; Hemat: 2 × 30; Tinggi: 4 × 50.
- **Biota lain:** mesh rendah-poli prosedural (penyu, pari, bintang laut, kima) ≤ 300 segitiga, tanpa tekstur baru; warna lewat atribut vertex.
- **Karang & lamun:** instans di dasar terumbu dari `seafloor.ts` (12C3); karang memutih = uniform warna.
- **Ikon kartu:** siluet SVG sederhana per biota (satu berkas sprite SVG ≤ 40 KB).
- Hanya biota di zona aktif yang dimuat; maksimal 6 jenis aktif sekaligus.

### Modul (murni, dites)
- `src/edu/biota.ts`: muat dan validasi `biota.json`, jalankan kunci determinasi (`identify(answers)`), cek urutan rantai makanan (`validChain`).
- `src/world/schools.ts`: pembaruan kawanan (deterministik dengan seed, untuk tes).
- `Progress.biota: Record<id, { seen: boolean; identified: boolean; photos: number }>`, kompatibel dengan progres lama.

### Misi
- **BARU** `sensus-terumbu` (Bab 2, setelah `jejak-paus`): selam di terumbu, potret dan identifikasi 5 biota, lakukan sensus di dua petak (karang sehat vs karang memutih), lalu simpulkan dari data. ⭐3: semua foto tanpa membuat biota kabur.
- Misi `turun-ke-palung` (Bab 4): biota zona senja & gelap (ikan lentera, ubur-ubur berpendar, cumi-cumi) dicatat lewat kamera ROV.
- Penyu dan dugong muncul acak di jelajah bebas (koleksi).

### Kriteria selesai
- Tes: setiap biota di `biota.json` dapat dicapai lewat kunci determinasi tepat satu jalan; rantai makanan valid/tidak valid; status progres biota tersimpan dan terbaca.
- `bench:quality` potato saat sensus (kawanan aktif) ≥ 30 fps.
- `check:layout`: kamera biota, kunci determinasi, dan Ensiklopedia Laut di 4 ukuran.

---

## 12D — Alur Soal yang Seru ⭐ (inti permintaan pemilik)

**Tujuan:** menjawab soal terasa seperti bagian petualangan dan berpengaruh di laut. Kartu soal yang membekukan laut tetap ada untuk soal panjang, tapi bukan satu-satunya cara.

### D1. Gerbang Jawaban (mekanik utama)
Soal muncul sebagai **papan di layar atas** (tidak membekukan laut), lalu di depan kapal muncul **2–3 gerbang pelampung berlabel A/B/C** sekitar 120–180 m di depan, terpisah ±40 m. Pemain **berlayar melewati gerbang** jawaban yang dipilih.
- Benar: gerbang menyala hijau, kembang api kecil (partikel *spray* yang ada, diwarnai), suara *ding*, **hadiah** (D3).
- Salah: gerbang merah, ombak kecil menghantam (kerusakan 5 di Normal, 0 di Mudah), **petunjuk** ditampilkan, gerbang yang salah tenggelam dan pemain berputar untuk mencoba lagi gerbang yang tersisa.
- Gerbang ditempatkan dengan mempertimbangkan angin (12B): jangan menaruh semua gerbang di zona mati.
- Di Mudah, waktu membaca: gerbang baru muncul setelah pemain menekan **"Siap"** atau 8 detik, mana yang lebih dulu. Papan soal bisa diperbesar (ketuk) untuk siswa yang butuh huruf besar.
- Soal dengan `pilihan` > 3 atau teks > 140 karakter tetap memakai kartu lama (`quiz-card.ts`).
- Objektif baru: `{ type: 'gate-quiz'; id: string; distance?: number }`. Logika lewat-gerbang di `mission-runner.ts`: segmen garis posisi kapal frame lalu → sekarang memotong garis gerbang (lebar 18 m). Tes murni.

### D2. Rantai Kombo & "Semangat Kru"
- Jawaban benar pada percobaan pertama menambah **kombo** (×1 → ×2 → ×3, maks ×5). Salah mengembalikan kombo ke ×1 (tidak menghukum lain).
- Meter **Semangat Kru** (0–100) naik +20 × kombo per jawaban benar. Penuh → pemain dapat **satu kekuatan** (D3) yang bisa dipakai kapan saja lewat tombol yang muncul.
- Kombo tampil sebagai angka besar beranimasi singkat di bawah papan soal (CSS transform saja).

### D3. Jawaban benar = kekuatan di laut
| Kekuatan | Efek | Kaitan materi |
|---|---|---|
| **Angin Buritan** | 12 s angin bertiup dari belakang kapal, layar penuh | angin |
| **Isi Surya** | baterai +40% | energi surya |
| **Tambal Lambung** | lambung +20 | — |
| **Mata Elang** | 20 s semua karang/batu dalam 300 m tampak terang & di radar | — |
| **Penenang Ombak** | ombak besar berikutnya datang dengan tinggi 60% | — |
Hadiah langsung per soal benar dipilih oleh misi (`reward` di objektif) atau acak dari yang relevan (baterai rendah → Isi Surya lebih mungkin).

### D4. Botol Pesan (soal opsional untuk koleksi)
Botol mengapung tersebar di misi (2–4 per misi). Mengambil botol membuka soal kartu singkat; benar → **Kartu Pengetahuan** masuk Jurnal (pakai `addJournal`) + koin (12E). Salah → botol hilang, bisa didapat lagi saat ulang misi. Bintang ⭐3 beberapa misi memakai `{ kind: 'collect', n }`.

### D5. Variasi bentuk soal (perluas `Soal`, tetap kompatibel)
Tambahkan field opsional `bentuk`:
- `'pilihan'` (bawaan, sekarang),
- `'benar-salah'` (2 gerbang: BENAR/SALAH — cocok untuk soal kilat),
- `'angka'` (jawaban angka, papan tombol angka di layar; untuk jarak = kecepatan × waktu, skala peta, jarak petir; field `jawabAngka`, `toleransi`),
- `'arah'` (pemain mengetuk arah di mawar kompas 8 arah; field `jawabArah: 'U'|'TL'|'T'|'TG'|'S'|'BD'|'B'|'BL'`),
- `'urutkan'` (3–4 kartu diurutkan dengan ketuk berurutan; misal urutan rantai makanan laut).
`validateTopic` diperluas sesuai bentuk. Kartu (`quiz-card.ts`) menangani semua bentuk; gerbang (D1) hanya `pilihan` ≤ 3 dan `benar-salah`.

### D6. Soal yang menyesuaikan kemampuan
`src/edu/adaptive.ts` (murni): pilih soal berikutnya dari **kolam topik** (bukan id tetap) berdasarkan tingkat 1–3:
- mulai tingkat 1 (Mudah) / 2 (Normal/Sulit),
- 2 benar berturut di percobaan pertama → naik tingkat; 1 salah → turun tingkat,
- soal yang pernah salah (`Progress.edu[id].firstTry === false`) diprioritaskan muncul lagi di misi berikutnya (**ulangan berjarak**), maksimal 1 per misi,
- soal yang sama tidak muncul dua kali dalam satu misi.
Objektif baru `{ type: 'gate-quiz'; pool: string /* topik */ }` sebagai alternatif `id`.

### D7. "Penjaga Selat" — babak penentu tiap bab
Di akhir misi 4 dan misi 8: badai menebal, **5 soal kilat beruntun** lewat gerbang. Setiap jawaban salah memanggil satu ombak besar bertanda (12C) yang harus ditembus. Jawaban benar mendorong badai mundur (efek: hujan & kilat berkurang bertahap). Lulus bila kapal selamat sampai soal ke-5. Di Mudah: 3 soal dan ombak 60%.

### D8. Soal lapangan (jawabannya dari dunia game)
Soal yang hanya bisa dijawab dengan **mengamati**: "Ada berapa mercusuar di sebelah kiri?", "Ke arah mana angin bertiup sekarang?" (dibaca dari penunjuk angin), "Berapa jarak ke pelampung menurut radar?" (bentuk `angka`, dibuat saat itu seperti `thunderQuestion` di `src/edu/thunder.ts`). Sediakan pembuat soal `src/edu/field.ts` untuk: arah angin (8 arah), jarak radar (dibulatkan 50 m), haluan kapal.

### D9. Bank soal diperluas (draf, wajib diperiksa guru)
Target **≥ 60 soal** kelas 6 di `src/edu/soal/*.json`, setiap soal baru diberi `"perluCekGuru": true` (field diabaikan game, dipakai daftar di `docs/RILIS.md`). Topik baru:
| Berkas | Mapel | Isi |
|---|---|---|
| `angin.json` | IPAS | angin darat & angin laut, penyebab angin, arah angin vs layar |
| `energi.json` | IPAS | energi surya, perubahan energi (surya → listrik → gerak), energi terbarukan |
| `cuaca.json` | IPAS | awan kumulonimbus, tanda badai, musim hujan/kemarau di Indonesia |
| `laut.json` | IPAS | ekosistem terumbu karang, rantai makanan laut, menjaga laut dari sampah |
| `skala.json` | Matematika | skala peta (1 cm = … m), jarak sebenarnya |
| `kecepatan.json` | Matematika | kecepatan = jarak ÷ waktu, satuan km/jam ↔ m/detik (bentuk `angka`) |
| `fenomena.json` | IPAS | puting beliung (awan kumulonimbus, pancaroba, cara menghindar), pusaran & arus pasang-surut, kabut, pelangi, petir & penangkal petir |
| `lingkungan.json` | IPAS | sampah plastik di laut, terumbu karang, rumpon & nelayan, lumba-lumba sebagai mamalia |
| `dasarlaut.json` | IPAS/IPS | bentuk dasar laut (landas, lereng, gunung laut, palung), zona cahaya, tekanan air, sungai bawah laut (air asin lebih rapat) |
| `bunyi.json` | IPAS | gema & sonar, cepat rambat bunyi di udara vs air, menghitung kedalaman dari gema (bentuk `angka`) |
| `biota.json` (soal) → simpan sebagai `soal/biota.json`, terpisah dari data kartu `src/edu/biota.json` | IPAS | golongan hewan (vertebrata/invertebrata, ikan/reptil/mamalia), adaptasi, rantai & jaring makanan laut, produsen-konsumen, karang memutih, menjaga biota |
| `nusantara.json` | IPS/IPAS | pulau & selat besar, Pinisi (Bugis–Makassar, Warisan Budaya Takbenda UNESCO 2017), jalur rempah |
Tambah juga 2–3 soal per berkas lama agar kolam adaptif (D6) cukup (min. 3 soal per tingkat per topik yang dipakai misi). Semua fakta harus bisa dirujuk ke buku IPAS Kurikulum Merdeka kelas 6; bila ragu, jangan tulis.

### Mode guru (`?guru=1`) diperluas
Ringkasan per topik: jumlah benar pertama / total, soal yang paling sering salah, dan tombol **"Salin hasil"** yang memuat kombo tertinggi dan skor. Format tetap teks sederhana (`formatResult`).

### Kriteria selesai
- Tes: lewat gerbang (memotong/tidak memotong, arah lewat terbalik tetap dihitung), kombo & semangat, adaptif (naik/turun tingkat, ulangan berjarak, tidak ada duplikat), validasi semua bentuk, semua JSON lolos `validateTopic`.
- Papan soal tidak menutupi joystick/tombol di 4 ukuran `check:layout` (tambahkan status "gate-quiz terbuka").
- Laut **tidak** membeku untuk gerbang jawaban; tetap membeku untuk kartu.

---

## 12D10 — Buku Catatan Penjelajah: Berpikir Ilmiah

**Tujuan:** fenomena alam menjadi pemicu siswa **berpikir ilmiah**: mengamati, mengumpulkan data, menduga, menguji, dan menyimpulkan *bagaimana dan mengapa* fenomena terjadi. Kartu Info Alam (12C2) memberi fakta. Buku Catatan melatih *cara berpikir*.

### Siklus di setiap fenomena: Amati → Duga → Uji → Simpulkan
| Langkah | Yang terjadi di game | Contoh (puting beliung) |
|---|---|---|
| **1. Amati** | Saat tanda peringatan muncul, game **mencatat data otomatis**: waktu, arah & kecepatan angin, posisi fenomena, arah geraknya, jarak ke kapal. Ikon 🔍 berkedip; mengetuknya menyimpan "pengamatan" (+poin Penjelajah). | Tabel: t=0 s jarak 180 m; t=5 s 160 m; angin dari barat 9 m/s; corong bergerak ke timur. |
| **2. Duga** | Pertanyaan prediksi singkat **sebelum** fenomena tiba (gerbang atau ketuk arah/angka). Tidak ada salah-benar dulu; dugaan disimpan. | "Ke arah mana puting beliung bergerak 10 detik lagi?" (ketuk mawar kompas) |
| **3. Uji** | Fenomena benar-benar berjalan sesuai model fisika di `phenomena.ts`. Game membandingkan dugaan dengan kenyataan dan menandai ✔/✘ di catatan. | Corong ternyata bergerak ke timur, searah angin. ✔ |
| **4. Simpulkan** | Di layar hasil misi: pilih kesimpulan yang **didukung data** dari 3 pilihan, satu di antaranya terdengar benar tapi tidak didukung data. | "Puting beliung bergerak mengikuti arah angin." |

Aturan penting:
- **Data asli dari permainan siswa sendiri**, bukan angka karangan. Soal dibuat saat itu dari catatan, dengan pola `thunderQuestion` di `edu/thunder.ts`.
- Dugaan yang salah **tidak dihukum**; justru diberi pesan "Ilmuwan juga sering salah menduga. Apa yang berbeda dari dugaanmu?" dan +poin karena sudah menduga.
- Satu siklus maksimal satu kali per fenomena per misi agar tidak mengganggu permainan. Di Mudah, langkah Duga boleh dilewati.

### Buku Catatan Penjelajah (halaman menu, dari Jurnal)
- Daftar pengamatan per fenomena: tabel kecil + **grafik garis sederhana** (SVG, tanpa pustaka). Contoh grafik: jarak puting beliung vs waktu; kecepatan kapal vs sudut angin; kedalaman vs suhu/cahaya (saat menyelam).
- Kolom "Dugaanku", "Hasil", "Kesimpulanku".
- **Eksperimen bebas** (laboratorium terbuka) di mode jelajah bebas:
  - *Sudut layar terbaik:* berlayar di 5 sudut angin berbeda masing-masing 10 detik → grafik kecepatan → siswa menemukan sendiri sudut tercepat (kaitan 12B).
  - *Jarak petir:* catat 5 sambaran (selang & jarak) → pola "selang × 343 m".
  - *Arus searah vs melawan:* waktu tempuh 200 m di sabuk arus dua arah.
  - *Gema sonar* (lihat 12C3): waktu gema vs kedalaman.
- Lencana Ilmuwan: Pengamat (10 pengamatan), Peramal (5 dugaan tepat), Peneliti (3 eksperimen selesai), Ahli Laut (semua kartu).

### Bentuk soal ilmiah (perluas D5)
- `'prediksi'`: seperti `arah`/`angka`/`pilihan`, tetapi dinilai setelah fenomena terjadi.
- `'kesimpulan'`: pilih kesimpulan yang didukung data dari tabel yang ditampilkan.
- `'sebab-akibat'`: pasangkan sebab dengan akibat (2–3 pasang, ketuk berurutan). Contoh: "Udara panas naik dengan cepat dari laut hangat" → "Terbentuk awan kumulonimbus".
- `'bagaimana-jika'`: "Jika angin berbalik dari timur, ke mana puting beliung bergerak?"

### Mode guru
"Salin catatan" memuat pengamatan, dugaan, hasil, dan kesimpulan siswa sebagai teks sederhana untuk **diskusi kelas** (siapa yang dugaannya meleset, dan mengapa). Pertanyaan pemantik diskusi per fenomena disediakan di `docs/PANDUAN-GURU-SAINS.md` (dibuat di sub-fase ini, 1 halaman per fenomena: tujuan, pertanyaan pemantik, miskonsepsi umum).

### Modul (murni, dites)
- `src/edu/notebook.ts`: rekam pengamatan (`observe`), dugaan (`predict`), penilaian (`judge`), kesimpulan (`conclude`), serialisasi ke `Progress.notebook` (dibatasi 200 entri, kompatibel dengan progres lama).
- `src/edu/science-questions.ts`: pembuat soal dari data catatan (arah gerak, laju rata-rata, kedalaman dari gema).

### Kriteria selesai
- Tes: prediksi arah dinilai benar bila selisih ≤ 22.5°; kesimpulan "didukung data" konsisten dengan data simulasi; grafik menerima data kosong/1 titik tanpa galat; progres lama tetap terbaca.
- `check:layout`: halaman Buku Catatan & grafik di 4 ukuran.

---

## 12E — Ganjaran: Keping Rempah, Galangan Pinisi-X, Koleksi

### Mata uang
**Keping Rempah** (ikon cengkih/pala sederhana, SVG inline). Didapat: selesai misi (50/100/150 per bintang), skor ÷ 50, botol pesan (25), kombo ×5 (50). Simpan di `Progress.coins`.

### Galangan (layar menu baru dari menu utama)
4 bagian × 3 tingkat, harga 150 / 350 / 700:
| Bagian | Efek per tingkat |
|---|---|
| Layar Tenun | gaya layar +6%, zona mati −3° |
| Lambung Ulin | kerusakan −10% |
| Baterai Surya | kapasitas +20%, isi +15% |
| Lampu & Radar | jangkauan radar +100 m, Mata Elang +5 s |
Peningkatan **tidak wajib** untuk lulus misi mana pun (dites: setiap misi lulus di Normal dengan kapal dasar oleh bot sederhana di `mission-runner.test.ts` bila memungkinkan, minimal secara perhitungan jarak/waktu).

### Kosmetik
3–5 motif layar (pola geometris terinspirasi tenun/songket, dibuat prosedural di `sails.frag.glsl` dengan uniform `uPattern`, tanpa tekstur baru) dan warna lambung. Dibuka dengan bintang total (mis. 10, 18, 24 bintang).

### Jurnal / Koleksi
Halaman Jurnal menampilkan Kartu Pengetahuan (D4), biota yang ditemui saat menyelam (paus, ubur-ubur yang sudah ada), dan bintang/rasi yang dikenali (11G). Progres "12/30 kartu".

### Kriteria selesai
- `sanitizeProgress` menerima `coins`, `upgrades`, `cosmetics`; progres lama tetap terbaca (tes).
- Harga dan efek dari satu tabel data (`src/game/upgrades.ts`), dites.

---

## 12F — Misi Baru & Penataan Kampanye

Kampanye jadi **4 bab** (Bab 1–3 × 4 misi termasuk bonus bintang, Bab 4 dasar laut × 3 misi), setiap bab diakhiri babak penentu. Misi lama dipertahankan id-nya (progres aman), urutan & isinya diperbarui.

**Bab 1 — Belajar Berlayar** (angin & arah)
1. `lepas-tambat` — tutorial gas/belok/layar, zig-zag (12B).
2. `cari-pelampung` — koordinat + gerbang soal `kompas` (pool adaptif).
3. `jalur-suar` — ladang karang (12C) + botol pesan.
4. `jarak-petir` — hitung petir + petir dekat tiang (12C2) + **puting beliung pertama** muncul di tengah misi + **Penjaga Selat** (D7) topik petir/cuaca.

**Bab 2 — Laut yang Hidup** (ekosistem & keselamatan)
5. `sinyal-darurat` — rakit di antara batu, pendekatan pelan.
6. `jejak-paus` — menyelam + soal laut.
6b. **BARU** `sensus-terumbu` — potret & identifikasi 5 biota (Kunci Determinasi), sensus karang sehat vs memutih, simpulkan dari data (12C4).
7. **BARU** `antar-rempah` — bawa muatan rapuh (12C) dari pulau A ke B: jalur pendek lewat selat berpusaran vs jalur jauh menyusuri sabuk arus dan rumpon nelayan, dengan kapal kargo melintas. Bonus: muatan ≥ 80. Lumba-lumba pemandu muncul sekali.
8. `tembok-air` — ombak bertanda bertubi-tubi + **dua puting beliung** bergerak melintang + soal kilat benar-salah di sela ombak. Sampah hanyut di awal misi (pungut = bonus).

**Bab 3 — Pulang ke Nusantara** (perencanaan & navigasi)
9. **BARU** `kabut-malam` — kabut laut (12C2) dengan terompet kapal kargo yang harus dihindari hanya dari suara & radar, penanda tujuan mati, hanya kompas + penunjuk angin; soal arah (bentuk `arah`).
10. **BARU** `lomba-pinisi` — lomba waktu melawan **kapal hantu** (rekaman jalur terbaik pemain sendiri, atau jalur bawaan bila belum ada; simpan maks 1 rekaman, sampel 2 Hz, di `localStorage`). Soal kecepatan (bentuk `angka`).
11. `pulang-sebelum-badai` — perencanaan + **Penjaga Selat** akhir.
12. `bintang-penunjuk` — bonus malam cerah (11G).

**Bab 4 — Rahasia Dasar Laut** (topografi & berpikir ilmiah; terbuka setelah Bab 2)
13. **BARU** `peta-gema` — berlayar lurus sambil ping sonar, membuat profil dasar laut sendiri: landas → lereng → gunung laut. Bintang ⭐3: profil lengkap ≥ 20 titik. Soal: rumus gema.
14. **BARU** `sungai-dasar` — menyelam di lereng, menemukan sungai bawah laut lewat lonjakan suhu & garam, siklus Amati–Duga–Uji–Simpulkan penuh, lalu menumpang arusnya ke titik tujuan.
15. **BARU** `turun-ke-palung` — menyelam sampai batas aman, alarm tekanan, lalu meluncurkan ROV menembus zona senja & gelap; temukan 3 biota berpendar dan (opsional) ventilasi hidrotermal. Kesimpulan: mengapa manusia memakai robot ke palung.

Setiap misi: briefing 2–3 kalimat, 3 tujuan bintang bernama, dan **satu keputusan** yang dicatat di dokumen (kolom "keputusan pemain").

Petunjuk & cerita singkat: tokoh **Nakhoda Daeng** (pemandu, teks saja, tanpa gambar wajah) memberi 1 kalimat pembuka per misi dan reaksi singkat saat kombo tinggi / gagal.

### Kriteria selesai
- `migrateProgress` memetakan urutan lama → baru tanpa mengunci misi yang sudah terbuka (tes).
- Setiap misi baru punya tes runner minimal (selesai, gagal karena tujuan utamanya).

---

## 12G — Penyeimbangan, Uji, dan Rilis

1. **Bot uji keseimbangan** (`scripts/balance.mjs`, Node): jalankan `MissionRunner` + model angin + bahaya dengan "pilot sederhana" (arahkan ke tujuan, zig-zag bila zona mati, hindari lingkaran bahaya) untuk tiap misi × tiap tingkat. Laporkan: apakah lulus, waktu vs `par`. Sasaran: Mudah lulus semua dengan ⭐2 mungkin; Normal lulus semua; Sulit ⭐2 butuh pilot yang lebih baik (boleh gagal di bot).
2. `npm test`, `npm run build`, `npm run check:layout`, `npm run bench:quality` — semua lulus; catat ukuran `dist/index.html` (sasaran ≤ 2.2 MB).
3. Tangkapan layar HP (390×844, deviceScaleFactor 2) untuk: gerbang jawaban, penunjuk angin, karang, galangan, layar hasil — simpan di `docs/screenshots/fase-12/`.
4. Perbarui `docs/RILIS.md`: daftar soal `perluCekGuru`, langkah deploy, rollback.
5. **Jangan deploy ke produksi dan jangan ubah pengaturan Vercel**; pemilik yang memutuskan.

### Uji dengan siswa (diisi pemilik)
- Apakah siswa paham zig-zag tanpa dijelaskan guru? (catat menit sampai berhasil)
- Gerbang jawaban: apakah siswa sempat membaca soal sebelum gerbang lewat?
- Mana yang paling disukai: kombo, kekuatan, koin, lomba?
- Soal yang membingungkan (id + kata yang tidak dimengerti).

---

## Aturan kerja untuk semua sub-fase

- Satu sub-fase = satu cabang `claude/fase-12x-<topik>` dari `main` terbaru + PR **draf**. Jangan gabungkan beberapa sub-fase dalam satu PR.
- Logika baru ditaruh di modul **murni** (tanpa DOM/Three) dan dites dengan `node:test`, seperti `mission-runner.ts`, `quiz.ts`, `hull.ts`.
- Jangan pasang Playwright lagi (sudah terpasang global). Jangan tambah dependensi npm tanpa alasan tertulis di PR.
- Semua teks UI lewat `src/ui/strings.ts` (id + en).
- Tingkat `potato` harus tetap jalan; fitur visual berat boleh dimatikan di sana.
- Sebelum PR: `npm test && npm run build && npm run check:layout` lulus; sebut hasilnya di deskripsi PR.
- Jangan deploy produksi, jangan ubah pengaturan Vercel, jangan hapus/merge `tahap-1-pondasi`.

---

## Prompt untuk Sonnet (salin satu per sesi, berurutan)

**12A**
> Baca `docs/FASE-12-TANTANGAN.md` bagian 0, 12A, dan "Aturan kerja". Kerjakan **12A** saja (tingkat kesulitan, skor & tiga bintang bernama, pos pemeriksaan) di repo HanfaEdu/storm-passage. Buat cabang dari `main` terbaru, tulis tes dulu untuk logika murni, pastikan `npm test`, `npm run build`, `npm run check:layout` lulus, lalu buka PR draf dengan ringkasan dan tangkapan layar layar hasil di HP.

**12B**
> Baca `docs/FASE-12-TANTANGAN.md` bagian 12B dan "Aturan kerja". Pastikan 12A sudah ada di `main`. Kerjakan **12B** (model angin, kurva layar, mode Layar/Mesin, baterai surya, penunjuk angin di kompas, tutorial zig-zag di misi 1). Jaga fps tingkat potato (bandingkan `npm run bench:quality` sebelum/sesudah dan tulis angkanya di PR). PR draf.

**12C**
> Baca `docs/FASE-12-TANTANGAN.md` bagian 12C. Kerjakan **12C** (karang/batu/gosong dengan InstancedMesh, tabrakan, ombak besar bertanda, muatan rapuh, kotak perbaikan, lambung tidak pulih sendiri di Normal/Sulit). Pasang ke misi 3 dan 5 seperti tertulis. Tes koridor bebas wajib. PR draf.

**12C2**
> Baca `docs/FASE-12-TANTANGAN.md` bagian 12C2 dan "Aturan kerja". Pastikan 12A–12C sudah ada di `main`. Buat mesin fenomena murni `src/world/phenomena.ts` beserta tesnya, lalu kerjakan puting beliung, pusaran, sabuk arus, kabut, sampah & jaring, rumpon, kapal kargo, petir dekat tiang, dan batu apung, ditambah kejadian baik (lumba-lumba, plankton berpendar, burung laut, pelangi) dan Kartu Info Alam. Jangan buat tsunami atau hewan penyerang sebagai rintangan. Maksimal 2 fenomena aktif. Ukur `bench:quality` potato dengan puting beliung aktif dan tulis angkanya di PR. Boleh dibagi dua PR: (1) mesin + puting beliung + pusaran + arus + kartu; (2) sisanya. PR draf.

**12C3**
> Baca `docs/FASE-12-TANTANGAN.md` bagian 12C3 dan "Aturan kerja". Kerjakan `src/world/seafloor.ts` (murni + tes), sonar/gema dengan grafik profil SVG, batas selam −60 m dengan alarm tekanan, ROV untuk zona senja & gelap, zona cahaya, HUD selam (kedalaman, tekanan, suhu, garam), dan sungai bawah laut. Fakta yang ditandai *perluCekGuru* jangan diberi angka/lokasi nyata kecuali ada di buku Kurikulum Merdeka kelas 6. Ukur `bench:quality` potato saat menyelam. PR draf.

**12C4**
> Baca `docs/FASE-12-TANTANGAN.md` bagian 12C4. Pastikan 12C3 sudah ada di `main`. Kerjakan Kamera Biota, Kunci Determinasi, Kartu Biota/Ensiklopedia Laut, Sensus Terumbu, Jaring Makanan, dan etika (biota kabur bila didekati cepat; tanpa mekanik menangkap). Data biota di `src/edu/biota.json` dengan `perluCekGuru` untuk status dilindungi dan angka. Kawanan ikan dengan InstancedMesh dan boids 10×/detik; ukur `bench:quality` potato. PR draf.

**12D (dua sesi)**
> Sesi 1 — Baca `docs/FASE-12-TANTANGAN.md` bagian 12D. Kerjakan **D1, D2, D3, D5, D6** (gerbang jawaban, kombo & semangat kru, kekuatan, bentuk soal baru, soal adaptif). Laut tidak membeku untuk gerbang. Tambah status "gate-quiz terbuka" ke `check:layout`. PR draf.
>
> Sesi 2 — Kerjakan **D4, D7, D8, D9** (termasuk `fenomena.json` dan `lingkungan.json`) dan perluasan mode guru: botol pesan, Penjaga Selat, soal lapangan, dan bank soal ≥ 60 dengan `"perluCekGuru": true`. Hanya tulis fakta yang sesuai buku IPAS/Matematika Kurikulum Merdeka kelas 6; tandai yang ragu. Daftar semua soal baru di `docs/RILIS.md` bagian 4. PR draf.

**12D10**
> Baca `docs/FASE-12-TANTANGAN.md` bagian 12D10. Pastikan 12C2, 12C3, dan 12D sudah ada di `main`. Kerjakan Buku Catatan Penjelajah: `src/edu/notebook.ts` dan `src/edu/science-questions.ts` (murni + tes), siklus Amati–Duga–Uji–Simpulkan di setiap fenomena, grafik SVG, eksperimen bebas, lencana, bentuk soal `prediksi`/`kesimpulan`/`sebab-akibat`/`bagaimana-jika`, "Salin catatan" di mode guru, dan `docs/PANDUAN-GURU-SAINS.md`. Data soal harus dari permainan siswa sendiri. PR draf.

**12E**
> Baca `docs/FASE-12-TANTANGAN.md` bagian 12E. Kerjakan Keping Rempah, Galangan (4 bagian × 3 tingkat dari satu tabel data), kosmetik layar prosedural, dan halaman Jurnal/koleksi. Progres lama harus tetap terbaca (tes). PR draf.

**12F**
> Baca `docs/FASE-12-TANTANGAN.md` bagian 12F. Tata ulang kampanye jadi 4 bab, tambah misi `antar-rempah`, `kabut-malam`, `lomba-pinisi` (kapal hantu), `sensus-terumbu` di Bab 2, serta Bab 4 `peta-gema`, `sungai-dasar`, `turun-ke-palung`, Penjaga Selat di misi 4 dan 11, dan teks Nakhoda Daeng. `migrateProgress` tidak boleh mengunci misi yang sudah terbuka. PR draf.

**12G**
> Baca `docs/FASE-12-TANTANGAN.md` bagian 12G. Buat `scripts/balance.mjs`, jalankan untuk semua misi × tingkat, sesuaikan angka (par, kerusakan, angin) sampai sasaran tercapai, lalu jalankan semua pemeriksaan, ambil tangkapan layar, dan perbarui `docs/RILIS.md`. Jangan deploy. PR draf dengan tabel hasil bot.
