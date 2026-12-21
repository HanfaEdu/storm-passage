# Catatan rilis dan rollback — Nusantara X

Dokumen ini catatan rilis. Deploy produksi hanya dilakukan atas permintaan pemilik repositori, dan pengaturan
Vercel tidak diubah. Bagian 0 menunjukkan yang tayang sekarang dan tujuan rollback.

## 0. Keadaan produksi saat ini (diperbarui setelah deploy Fase 12 + 13-0)

- Tautan produksi: `https://nusantara-x-eight.vercel.app` (proyek Vercel `nusantara-x`, tim `hanfa1`).
- Yang tayang sekarang: **`main` @ `cf8e8a3`** (merge PR #34, Fase 13-0), deployment **`dpl_GEJE4oMELk7P5pteq8ZhCLxKx4Vr`**. Status READY, domain `nusantara-x-eight.vercel.app` pindah otomatis (tanpa promote).
- Isi: Fase 12A–12G dan 13-0 (terumbu di dasar 8–15 m, kamera selam, zoom, joystick tahan macet).
- Uji sebelum deploy di `main`: `npm ci`, `npm test` (377 lulus), `npm run build`; `npm run check:layout` penuh lulus di 4 ukuran pada pohon kode yang identik (`35e1ec8`, hash tree sama dengan `main`).
- Uji asap di tautan produksi (390×844, Sangat Hemat): menu tampil (judul benar), misi 1 berjalan (kartu "Pelampung 1/3"), Sensus Terumbu: karang terlihat, tombol sensus aktif di ~6,5 m atas karang, sensus berjalan; tanpa galat halaman.
- Deployment untuk rollback (terbaru ke terlama):
  `dpl_4Vu8G16C1EEBystGK7PC22zM9hrs` (Fase 12A–12G, `main` @ `8543f6d`; versi sebelum 13-0, **tujuan rollback pertama**),
  `dpl_89V3hrRHUTdBEMbaMufKr4K9JgpL` (Fase 11, PR #20), `dpl_Fx1F9t6zqqF5BkuHBp2BBptjhRxk`,
  `dpl_4jM3m5T2MmJzQUUbhrPbFNdsd1Lx`, `dpl_77XEoqicHdXGArmiGCdo4u1FZ6HQ`, `dpl_CMRfCraAzHghdhosmCFHXbewu2ns`.
- Pengaturan proyek Vercel tidak diubah.

## 1. Sebelum rilis (semua harus tercentang)

- [ ] `main` memuat Fase 11A–11H dan 12A–12G (PR #21–#31 dan PR 12G sudah ter-*merge*).
- [ ] Di `main`: `npm ci`, `npm test`, `npm run build`, `npm run check:layout` semuanya lulus.
- [ ] `dist/index.html` dibuka langsung dari berkas (tanpa server) dan menu tampil.
- [ ] **Uji di HP sungguhan** (belum dilakukan oleh pengembang): kampanye (16 misi, 4 bab; bab Dasar Laut terbuka setelah bab 2 selesai) sampai selesai
  di tingkat **Hemat** dan **Sangat Hemat**, minimal di satu HP kelas Redmi Note 10 Pro. Catat
  bingkai/detik, apakah layar menghitam, dan apakah kapal bisa dikendalikan dengan joystick.
- [ ] **Uji bersama 2–3 siswa kelas 6**. Catat soal yang membingungkan (id soal, kata yang
  tidak dimengerti) di tabel bagian 5.
- [ ] Guru memeriksa semua soal baru (daftar di bagian 4).

## 2. Langkah deploy (dikerjakan pemilik)

1. Buka Vercel → proyek **nusantara-x** → **Settings → Git → Production Branch**, ganti ke `main`.
2. Deploy dari `main` (otomatis saat Production Branch diganti dan ada *push*, atau **Deployments →
   Redeploy**).
3. Buka tautan produksi di HP, mainkan misi 1 sampai selesai, lalu buka dengan `?lang=en`.
4. Tulis tautan bermain di bagian atas `README.md`.

## 3. Rollback

- Deployment Nusantara X yang lama **tetap tersimpan** di Vercel. Bila versi baru bermasalah:
  **Deployments** → pilih deployment lama yang sehat → **⋯ → Promote to Production** (atau
  **Instant Rollback**).
- Bila masalah ada di data pemain: kunci penyimpanan (`storm-passage.settings`,
  `storm-passage.progress`, `storm-passage.onboarded`) sengaja tidak diganti namanya, jadi progres
  lama tetap terbaca. `migrateProgress` hanya menambah/menyesuaikan, tidak menghapus bintang misi yang masih ada.
- Cabang `tahap-1-pondasi` **jangan di-*merge* dan jangan dihapus**. Setelah rilis stabil boleh
  *diarsipkan*; penghapusan hanya dengan persetujuan pemilik.

## 4. Soal yang perlu diperiksa guru

Soal ditulis oleh asisten pengembang dan belum ditinjau guru. Periksa kebenaran isi, tingkat kesulitan,
dan bahasa. Berkas ada di `src/edu/soal/*.json` (lihat juga `?guru=1`).

| Misi / topik | Soal | Yang perlu dicek |
| --- | --- | --- |
| Kompas | `kompas-4` | arah dan istilah mata angin |
| Petir | `petir-1`, soal hitung `petir-hitung-N` | kecepatan bunyi 343 m/s (udara ±20 °C) dipakai sebagai nilai bulat |
| Paus | `paus-1..3` (`paus-2` khususnya) | klaim biologi tentang mamalia laut |
| Pulang | `pulang-1..2` | hitungan jarak : kecepatan; batas waktu 60 detik |
| Keselamatan | `keselamatan-1` | prosedur sinyal darurat |
| Bintang | `bintang-1..3` | rotasi Bumi dan gerak semu bintang; aturan "panjangkan sumbu Rasi Pari ±4,5 kali" untuk menemukan Selatan; nama "Rasi Pari" / "Waluku" |
### 12D9: soal draf baru (semua bertanda `"perluCekGuru": true` di berkasnya)

Total soal bertanda: 109 dari 123 soal di bank (sisanya, 14 soal, adalah soal awal Fase 11 yang sudah dibahas di tabel di atas), ditambah 11 dari 25 entri `biota.json` dan 2 kartu info alam di `alam.ts`. Fakta ditulis konservatif dan perlu dirujuk ke buku IPAS/Matematika Kurikulum Merdeka kelas 6 oleh guru. Kartu Pengetahuan dari Botol Pesan memakai `pembahasan` soal-soal ini; soal lapangan (`lapangan-*`) dibuat saat bermain dan tidak ada di bank.

| Topik | Mapel | Soal bertanda | Yang perlu dicek |
| --- | --- | --- | --- |
| angin | IPAS | `angin-1`..`angin-9` (9) | penyebab angin, angin darat/laut, arah asal angin, zig-zag melawan angin |
| bintang | IPAS | `bintang-4`..`bintang-5` (2) | soal 4–5 (Bintang Utara/rasi) |
| biota | IPAS | `biota-1`..`biota-9` (9) | golongan hewan, adaptasi, rantai makanan terumbu, hiu paus = ikan |
| bunyi | IPAS | `bunyi-1`..`bunyi-7` (7) | kecepatan bunyi di air ±1.500 m/detik (nilai bulat, sama dengan permainan), hitungan sonar (angka) |
| cuaca | IPAS | `cuaca-1`..`cuaca-7` (7) | kumulonimbus, pancaroba, daur air singkat |
| dasarlaut | IPAS | `dasarlaut-1`..`dasarlaut-7` (7) | bentuk dasar laut, tekanan, air asin lebih rapat (sungai bawah laut) |
| energi | IPAS | `energi-1`..`energi-7` (7) | perubahan energi, sumber energi terbarukan, hukum kekekalan energi (kelas 6?) |
| fenomena | IPAS | `fenomena-1`..`fenomena-7` (7) | puting beliung & pancaroba, pelangi, kabut, pasang surut (gaya tarik Bulan) |
| kecepatan | Matematika | `kecepatan-1`..`kecepatan-7` (7) | rumus dan konversi km/jam ↔ m/detik (jawaban angka) |
| keselamatan | Umum | `keselamatan-2`..`keselamatan-4` (3) | soal 2–4 |
| kompas | IPAS | `kompas-5`..`kompas-10` (6) | soal 5–10 (arah, putaran 135°), soal bentuk arah |
| laut | IPAS | `laut-1`..`laut-7` (7) | rantai makanan, fitoplankton, dampak penangkapan berlebih |
| lingkungan | IPAS | `lingkungan-1`..`lingkungan-7` (7) | karang memutih (suhu), rumpon, lumba-lumba mamalia, penangkapan merusak |
| nusantara | IPS | `nusantara-1`..`nusantara-8` (8) | letak selat, Pinisi & UNESCO 2017, rempah Maluku, selat Malaka |
| paus | IPAS | `paus-4`..`paus-5` (2) | soal 4–5 |
| petir | IPAS | `petir-2`..`petir-6` (5) | soal 2–4 (kecepatan bunyi 340 m/detik dibulatkan); `petir-5` (dipakai misi Tembok Air) dan `petir-6` ditambah di 12F |
| pulang | Matematika | `pulang-3`..`pulang-5` (3) | soal 3–5 (hitungan jarak/kecepatan/waktu) |
| skala | Matematika | `skala-1`..`skala-6` (6) | konversi cm–m–km, hitungan skala (jawaban angka) |

### 13D: soal varian baru (124 soal, semua bertanda `"perluCekGuru": true`)

Ditulis untuk Fase 13D supaya misi yang diulang memberi soal berbeda (lihat 13C). Fakta ditulis konservatif dan sederhana; **guru perlu memeriksa** terutama: nama dan letak (Palung Mariana di Samudra Pasifik, Sunda Kelapa di Jakarta, Selat Bali/Laut Jawa), konsep IPAS (air asin lebih rapat sehingga air tawar mengapung di atasnya, es mencair dan air memuai sebagai penyebab naiknya permukaan laut, napas paus yang mengembun, sumbu Rasi Pari menunjuk ke Selatan, Bintang Utara hanya di belahan utara), urutan langkah menolong orang jatuh ke laut, dan hitungan angka. Kecepatan bunyi memakai 340 m/detik (udara) dan 1.500 m/detik (air), sama dengan permainan.

| Topik | Id baru | Konsep yang diperkaya |
| --- | --- | --- |
| angin | `angin-10`..`angin-14` (5) | - |
| bintang | `bintang-6`..`bintang-12` (7) | `bintang-gerak-semu`, `bintang-navigasi-malam`, `bintang-rasi-pari` |
| biota | `biota-10`..`biota-13` (4) | - |
| bunyi | `bunyi-8`..`bunyi-11` (4) | `sonar-kedalaman` |
| cuaca | `cuaca-8`..`cuaca-13` (6) | - |
| dasarlaut | `dasarlaut-8`..`dasarlaut-19` (12) | `dasarlaut-bentuk-urutan`, `dasarlaut-cahaya`, `dasarlaut-palung`, `dasarlaut-salinitas`, `tekanan-kedalaman` |
| energi | `energi-8`..`energi-13` (6) | `energi-baterai` |
| fenomena | `fenomena-8`..`fenomena-12` (5) | - |
| kecepatan | `kecepatan-8`..`kecepatan-13` (6) | `kecepatan-satuan`, `kecepatan-waktu` |
| keselamatan | `keselamatan-5`..`keselamatan-14` (10) | `keselamatan-apung` |
| kompas | `kompas-11`..`kompas-22` (12) | `kompas-arah` |
| laut | `laut-8`..`laut-13` (6) | - |
| lingkungan | `lingkungan-8`..`lingkungan-13` (6) | - |
| nusantara | `nusantara-9`..`nusantara-15` (7) | - |
| paus | `paus-6`..`paus-14` (9) | `paus-bernapas`, `paus-naik-permukaan`, `paus-semburan` |
| petir | `petir-7`..`petir-14` (8) | `petir-jarak`, `petir-kilat-guntur` |
| pulang | `pulang-6`..`pulang-12` (7) | `pulang-waktu` |
| skala | `skala-7`..`skala-10` (4) | - |

Selain itu ada generator soal berangka di `src/edu/generators.ts` (13C): angkanya dibuat saat bermain dan pengecohnya dari kesalahan umum, jadi tidak ada daftar tetap yang perlu diperiksa; periksa rumus di `pembahasan`-nya.

### 12D10: Buku Catatan Penjelajah (yang perlu dicek guru)

Pertanyaan kesimpulan (`science-questions.ts`) dibuat saat bermain dari data siswa sendiri; teksnya Bahasa Indonesia. Pernyataan yang dianggap "didukung data" hanya dibuat bila data benar-benar mendukungnya (gerak searah angin dalam 45°; kapal lurus tanpa belok). Panduan diskusi per fenomena ada di `docs/PANDUAN-GURU-SAINS.md` dan memuat butir bertanda **[perlu dicek guru]**: musim pancaroba di wilayah sekolah, perilaku pusaran arus, dan penjelasan batu apung.

 ## 5. Hasil uji bersama siswa (diisi pemilik)

Isi setelah uji dengan 2–3 siswa kelas 6. Pertanyaan yang dicari jawabannya ada di `docs/FASE-12-TANTANGAN.md`, bagian "Uji dengan siswa".

| Soal / layar | Siswa bingung karena | Usulan |
| --- | --- | --- |
| | | |

## 6. Keseimbangan misi (bot uji, 12G)

Jalankan: `npm run bench:balance` (Node murni, kurang dari 1 detik; `-- --check` keluar dengan kode 1 bila sasaran meleset;
`-- peta-gema` memainkan satu misi saja). Bot memakai `Vessel`, medan angin dan layar, baterai, bahaya (sebaran dan
kepadatan sama dengan permainan), lambung, dan `MissionRunner` asli. Dua pilot: **mahir** (membuka layar penuh, menjauhi
bahaya, zig-zag yang tepat, memakai mesin di zona mati) dan **pemula** (layar 70 %, pandangan pendek, merencanakan ulang tiap 4 detik, lambat menjawab).

Hasil terakhir (pilot mahir, laut datar): **16/16 misi selesai di ketiga tingkat, semuanya di bawah par** (bintang 2 mungkin
di semua misi di Mudah; Normal dan Sulit selesai semua). Pilot pemula juga selesai 16/16 di semua tingkat, tetapi
melewati par di **Lepas Tambat** pada Normal (223 s dari 120 s) dan Sulit (171 s): tutorial zig-zag memang butuh latihan.
Bot tidak membedakan Sulit dari Normal selain kerusakan: di **Sinyal Darurat** lambung mahir turun ke 85 / 75 / 65 %
(Mudah / Normal / Sulit) sehingga bintang 3 ("lambung min. 70 %") lolos di Mudah dan Normal tetapi hilang di Sulit.

**Yang ditemukan dan diperbaiki lewat bot:**
- `hazardDensity` di aturan tingkat (Mudah 0,6, Sulit 1,3) tidak pernah dipakai; semua tingkat memakai jumlah bahaya yang sama. Kini `hazardsOf(def, origin, density)` mengalikan jumlah sebaran (bahaya tetap tidak berubah). Bahaya Mudah adalah awalan dari Normal, dan koridor bebas tetap dijamin di semua tingkat (tes).
- **Tembok Air**: par 150 s sama dengan waktu bertahan 150 s, jadi bintang waktu mustahil. Par menjadi 190 s (tes baru: par harus lebih panjang dari waktu tunggu misi + 20 s).

**Batas bot (jangan dibaca lebih dari ini):** laut datar (tanpa hantaman ombak, ombak besar, fenomena alam), jawaban soal
selalu benar setelah waktu tetap, dan bagian selam (kedalaman, sungai, paus, foto biota, sensus) berjalan pada kecepatan
yang diasumsikan, bukan disimulasikan. Sonar permukaan (Peta Gema) disimulasikan sungguhan dengan lantai laut misi.
Angka waktu manusia yang sebenarnya hanya bisa didapat dari uji dengan siswa.

### 13E: mode setelah tamat (Pelayaran Harian, Remix, Latihan Topik, Mode Ahli)

Semua mode membuat `MissionDef` biasa; `scripts/bot.mjs` (bot yang sama dengan `bench:balance`) memainkannya di tes:
- **Pelayaran Harian**: 40 tanggal berbeda, bot mahir menyelesaikan semuanya di Mudah **dalam par** dan di Sulit; tidak ada tujuan di dalam karang, batu, atau gosong (Mudah, Normal, Sulit); tanggal yang sama selalu memberi misi yang sama (`test/daily.test.mjs`).
- **Remix**: 16 misi x 3 seed x Mudah/Normal, semuanya selesai oleh bot; tujuan hanya berputar sampai 0,8 rad dan memanjang/memendek paling banyak 30 %; misi yang terikat dasar laut (selam, sonar) hanya berganti angin, cuaca dan soal (`test/remix.test.mjs`).
- **Latihan Topik**: 10 pelampung + 10 gerbang soal, tanpa angin, karang, badai, atau batas waktu; salah menjawab di gerbang tidak merusak lambung.
- Simpanan baru `Progress.after` (harian, remix, ahli, latihan, penghitung soal hitungan); simpanan lama terbaca kosong dan mode terkunci sampai Bab 4 selesai (`test/after.test.mjs`).
- Bot diubah sedikit agar sesuai pemain nyata: memakai mesin saat tinggal profil sonar di laut berangin, dan untuk 140 m terakhir menuju rakit. Hasil `bench:balance` untuk 16 misi tidak berubah (Mudah 16/16 dalam par, Normal 15/16, Sulit 15/16 untuk pilot mahir).

### 13F: biota lebih ramai saat menyelam

`npm run bench:biota` (`scripts/biota-census.mjs`): 20 dasar laut, tiap dasar diselami lurus 1 km ke arah berbeda (sudut emas), biota dimuat ulang tiap 100 m seperti `refreshLife`. "Jenis hewan bergerak" menghitung jenis berbentuk ikan, penyu, pari, ubur-ubur, cumi-cumi, dan mamalia yang tampil di titik itu. Angka sebelum (kode 13E, `BIOTA_ROOT=<salinan main>`):

| Tingkat grafis | Jenis tampil | Jenis di sekitar | Jenis hewan bergerak/titik | Titik <3 hewan | Instance | Jenis terlihat | Sisik | Hijau | Dugong |
|---|---|---|---|---|---|---|---|---|---|
| Sangat Hemat | 4.0 | 17.3 | 1.1 | 98% | 368 | 21/25 | 0/20 | 3/20 | 5/20 |
| Hemat | 5.0 | 17.3 | 1.6 | 86% | 425 | 23/25 | 1/20 | 4/20 | 5/20 |
| Sedang | 6.0 | 17.3 | 2.0 | 69% | 459 | 23/25 | 2/20 | 7/20 | 5/20 |
| Tinggi | 6.0 | 17.3 | 2.0 | 69% | 461 | 23/25 | 2/20 | 7/20 | 5/20 |

Sesudah (13F):

| Tingkat grafis | Jenis tampil | Jenis di sekitar | Jenis hewan bergerak/titik | Titik <3 hewan | Instance | Jenis terlihat | Sisik | Hijau | Dugong |
|---|---|---|---|---|---|---|---|---|---|
| Sangat Hemat | 8.0 | 21.8 | 5.0 | 0% | 122 | 24/25 | 11/20 | 20/20 | 10/20 |
| Hemat | 10.0 | 21.8 | 6.7 | 0% | 167 | 24/25 | 12/20 | 20/20 | 11/20 |
| Sedang | 12.0 | 21.8 | 7.5 | 0% | 278 | 24/25 | 13/20 | 20/20 | 15/20 |
| Tinggi | 12.0 | 21.8 | 7.5 | 0% | 316 | 24/25 | 13/20 | 20/20 | 15/20 |

- `activeKinds` diganti `selectLife(spawns, budget)` (murni, `src/world/reef.ts`): minimal satu hewan besar, kawanan ≥ 25 %, jenis diam ≤ 45 % selama masih ada jenis lain di dekat, lalu anggaran instance (`kinds` 8/10/12/12, `instances` 160/260/400/600, `perShape` 80/120/160/200, `schools` 2/3/4/5) yang mengurangi **jumlah per jenis** (karang, kawanan), bukan jenisnya. Petak sensus (kakatua) tetap utuh dan tidak dikurangi.
- Peluang jenis memakai `rarityChance` sekali (dulu dikalikan dua kali), dikalikan afinitas habitat (penyu sisik: terumbu sehat; dugong dan penyu hijau: padang lamun; pari manta dan hiu paus: laut terbuka), ditambah **penjamin** `Progress.biotaMiss`: +15 % tiap penyelaman (minimal 3 pemuatan, ±200 m) tanpa jenis itu, maksimal 6 kali, kembali 0 begitu terlihat. Lemparan acak tiap kandidat tetap diambil, jadi keberuntungan tidak menggeser posisi hewan lain (`test/life.test.mjs`).
- Ikan lentera: malam (`calm`: Bintang Penunjuk, Sensus Terumbu, Sungai Dasar, Palung, dan Remix malam) kawanan 24 ekor bercahaya di 10–40 m; siang hanya 6 ekor redup di dasar > 50 m. Cahaya dibuat di shader `biota-view` (atribut `glow` per instance).
- HUD selam: "🐠 n jenis · m belum tercatat" (jenis yang tampil dalam 150 m) dan titik kuning kecil di radar untuk yang belum tercatat; tombol Aksi utama berbunyi "Foto Biota"; Jurnal menampilkan "Tercatat n/25" dan petunjuk tempat mencari tiap jenis yang belum tercatat (nama tetap disembunyikan).
- `bench:quality` scenario `dive` (potato, 20 detik): 60,0 fps sebelum dan sesudah di mesin ini; **angka ini tidak membedakan** karena adegan selam di software GL selalu secepat vsync. Ukuran yang lebih berguna di dekat titik muat: panggilan gambar 16 → 18 dan segitiga 15,1 rb → 17,5 rb (potato), hewan 2 jenis/13 instance → 5 jenis/19 instance dalam 120 m.

### 13A–13B: perubahan kontrol dan penghapusan Salin (untuk guru dan siswa)

- **Kontrol sentuh baru (13A):** gas sekarang **tuas bertakik** yang tetap di posisinya saat jempol diangkat (mesin: mundur, henti, pelan, sedang, penuh; layar: gulung sampai penuh dalam seperempat; selam: diam, pelan, sedang, cepat), kemudi kembali lurus sendiri, satu **tombol Aksi utama** yang berubah menurut keadaan (Jawab, Selam, Muncul, Foto Biota, Sonar, Kekuatan, Klakson), dan tombol lain ada di laci "⋯". Penggeser zoom dihapus (cubit tetap bekerja). Kapal tidak lagi berhenti sendiri saat jempol lepas.
- **Siswa yang sudah terbiasa joystick lama:** Pengaturan → Kontrol → **Gaya kontrol** → "Joystick klasik". Pengaturan itu juga memuat tangan kidal, ukuran tombol, dan transparansi; keyboard dan gamepad ikut memakai takik.
- **Fitur Salin dihapus (13B):** "Salin hasil", "Salin laporan", dan "Salin catatan" (beserta `formatResult` dan `formatReport`) dihapus karena menyalin teks hasil siswa ke papan klip mudah membocorkan nama dan nilai ke tempat yang tidak diawasi, dan tombolnya tampil di setiap akhir misi untuk semua siswa. Gantinya **Tangkap Layar** (Mode Foto, bingkai Polos, Kartu Pelayaran, atau Kartu Biota; Bagikan atau Simpan). Kartu hanya memuat nama kapal yang diketik sendiri (opsional); tidak ada yang dikirim ke server. Tampilan `?guru=1` tetap ada, hanya tanpa tombol salin.
- **13G, bot keseimbangan:** `scripts/bot.mjs` kini memilih takik terdekat (`snapToNotch`, `BOT_LEVER=off` untuk pedal lama). Hasil `bench:balance`: pilot mahir menyelesaikan 16/16 misi **dan dalam par 16/16** di Mudah, Normal, dan Sulit; pilot pemula menyelesaikan 16/16 di ketiganya (hanya Lepas Tambat melewati par). Remix dan Pelayaran Harian ikut diuji dengan takik yang sama oleh `npm test` (501 lulus).

## 7. Ukuran dan kinerja (12G)

- `dist/index.html`: **2.200,38 kB** (gzip 1.178,39 kB; 1 kB = 1000 byte) = 2,10 MiB. Sasaran "≤ 2,2 MB" tercapai bila MB = MiB, dan **pas di batas** bila MB = 1.000.000 byte (lebih 0,4 kB). 12G tidak menambah aset; sejak 12E ukuran naik hanya dari kode dan teks.
- `npm run bench:quality` (Chromium tanpa GPU, software GL, jadi hanya untuk membandingkan, bukan angka perangkat sebenarnya), 10 detik, 1280×720: free roam potato 2,7 fps / low 1,2 / medium 0,7 / high 0,6; misi 1 potato 3,2 / low 1,4 / medium 0,7 / high 0,6; misi Jalur Suar (18 bahaya) potato 2,1 / high 0,5. Pembanding Fase 12C: free roam potato 2,0–2,5 fps di mesin yang sama. **Angka di atas belum membuktikan ≥ 30 fps di HP**; itu hanya bisa diukur di HP sungguhan (bagian 1).
- Tangkapan layar HP (390×844, DPR 2) ada di `docs/screenshots/fase-12/`.
- **13G (setelah 13F):** `dist/index.html` **2.339.095 byte** (2,23 MiB), jadi sasaran "≤ 2,2 MB" **tidak lagi tercapai** (naik dari kode dan teks 13A–13F; tidak ada aset baru). `bench:quality` potato 20 detik, 1280×720, software GL: free roam 3,0 fps, misi 1 3,3 fps (sebelumnya 3,3 dan 3,5 di 13D/13E, selisih dalam derau ±0,4), selam 60,0 fps (sama dengan sebelum 13F). Angka ini hanya pembanding antarbangunan, bukan angka HP.
- Tangkapan layar HP 13G (390×844, DPR 2): `docs/screenshots/fase-13/` (menu, misi 1 dengan tuas gas, selam dengan penanda biota, menu Setelah Tamat, Jurnal dengan Ensiklopedia).

## 8. Yang belum ada atau belum teruji (jujur)
- 13E: pewaktu soal Mode Ahli (12 detik di tingkat Sulit) hanya dipasang di **kartu soal**; soal di gerbang jawaban memakai ruang dan waktu pelayaran sendiri. Habis waktu dihitung satu jawaban salah (bukan gagal misi).
- 13E: bagian selam dan sonar pada Pelayaran Harian diuji bot dengan kecepatan yang diasumsikan (sama dengan misi kampanye); sensus dan paus di dalamnya belum dimainkan manusia.
- 13E: "siang/malam" pada Remix berarti langit badai atau langit bersih berbintang (belum ada siklus hari sungguhan).

- 13F: **siluet paus 5 % di misi lain tidak dibuat**: paus sudah ada di setiap penyelaman (mengorbit; kapal berhenti 9 m darinya; misi Jejak Paus butuh ≤ 14 m), jadi aturan "tak bisa didekati < 30 m" tidak dapat diberlakukan tanpa merusak misi itu. Pertanyaan Buku Catatan "kenapa ikan lentera dekat permukaan pada malam hari" juga belum dibuat.
- 13F: rata-rata 12 jenis di Sedang/Tinggi tercapai (11,99 pada satu titik palung, karena laut terbuka hanya memuat 10 jenis); angka frame di HP sungguhan belum diukur.
- 13F: penyu hijau terlihat di 20 dari 20 penyelaman (jenis "jarang" yang hidup di tiga habitat); sasaran ≥ 5/20 untuk tiga jenis tercapai, tetapi penyu hijau jadi biasa.
- Belum diuji di HP sungguhan dan bersama siswa (bagian 1 dan 5).
- 13A–13G: tuas gas bertakik, Tangkap Layar (Bagikan lewat Web Share files, cadangan unduh di iOS), pewaktu Mode Ahli, dan penanda biota baru **hanya diuji di Chromium tanpa GPU dan ukuran layar tiruan** (`check:layout` 4 ukuran, skrip Playwright, bot); belum dengan jempol sungguhan, HP kelas Redmi Note 10 Pro, atau siswa.
- Dari rencana Fase 12 yang belum dibuat: lumba-lumba pemandu, ROV/biota berpendar/ventilasi hidrotermal, siklus penuh buku catatan di Sungai Dasar, klakson berarah dan baling-baling angin di Kabut Malam, titik radar kapal hantu.
- Misi **Sungai Dasar**: penyelesaiannya (soal "urutkan" setelah naik) hanya diuji lewat tes unit; uji otomatis di peramban berhenti di kartu itu.
- Kapal hantu di Lomba Pinisi tampak besar bila dekat kamera saat start.
- Bot keseimbangan belum mewakili ombak, fenomena alam, atau siswa sungguhan (bagian 6).
- Deploy produksi dan pengaturan Vercel: tidak disentuh.
