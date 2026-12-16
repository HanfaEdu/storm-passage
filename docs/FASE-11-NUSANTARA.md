# Fase 11 — Menyatukan Nusantara X ke Storm Passage

Lanjutan dari `docs/RENCANA-PENGEMBANGAN.md` (Fase 1–10 sudah selesai di `main`).
Tujuan fase ini: semua yang bagus dari cabang **`tahap-1-pondasi`** ("Nusantara X —
Ekspedisi Laut Badai") pindah ke `main`, sehingga hanya ada **satu** game. Game itu
punya grafis, menu, HUD, dan misi dari Fase 1–10, ditambah **petualangan soal untuk
kelas 6**, **kapal bertema Nusantara**, dan **mode menyelam**.

Cara kerja sama seperti dokumen sebelumnya: kerjakan sub-fase **berurutan**.
Satu sub-fase = satu PR draf ke `main` yang lulus `npm test`, `npm run build`, dan
`npm run check:layout`, lengkap dengan screenshot (Playwright, `deviceScaleFactor: 2`).

> **Status situs saat ini:** `nusantara-x-eight.vercel.app` sudah di-rollback ke versi
> Nusantara X yang ada soalnya, agar siswa tetap bisa memakainya. **Jangan deploy `main`
> ke produksi sampai 11H selesai.** Cara deploy ada di 11H.

---

## 1. Inventaris Nusantara X: apa yang dibawa, apa yang tidak

Sumber: `git show origin/tahap-1-pondasi:<file>`. Cabang itu bercabang dari versi
Storm Passage *sebelum* Fase 1, jadi **jangan di-merge**. Setiap bagian **dipindah
manual** ke struktur `main`.

| Bagian di Nusantara X | File asal | Keputusan | Ke mana di `main` |
| --- | --- | --- | --- |
| Bank soal kelas 6 (9 soal: kompas, petir, paus, pulang) + petunjuk | `src/misi/soal.json` | **Bawa**, format diperluas (11B) | `src/edu/soal/*.json` |
| Kartu soal yang membekukan laut, "benar di percobaan pertama", rangkuman | `src/misi/ui.ts`, `alur.ts` | **Bawa**, tulis ulang memakai gaya panel `main` | `src/edu/quiz.ts` (logika), `src/ui/quiz-card.ts` (DOM) |
| Hitungan arah mata angin, koordinat "220 m Utara, 30 m Barat", jarak petir (343 m/s) | `src/misi/navigasi.ts` | **Bawa**, gabungkan dengan `src/game/nav.ts` (hindari fungsi ganda) | `src/game/nav.ts` |
| Misi 1 Cari Pelampung (koordinat + soal kompas) | `misi1.ts` | **Bawa** sebagai misi baru | `missions.ts` |
| Misi 2 Jarak Petir (hitung detik kilat→guntur) | `misi2.ts` | **Bawa** sebagai misi baru | `missions.ts` |
| Misi 3 Jejak Paus (menyelam, ikuti paus bernapas) | `misi3.ts` | **Bawa** sebagai misi baru | `missions.ts` + 11E |
| Misi 4 Pulang Sebelum Badai (hitung dulu, lalu berlayar) | `misi4.ts` | **Gabung** dengan misi `cahaya-pulang` (dua-duanya ke mercusuar) | `missions.ts` |
| Dunia bawah laut ringan + kapal selam + paus | `src/selam/laut-dalam.ts` | **Bawa** (11E) | `src/dive/` |
| Suara teredam saat menyelam (`submerge`, lowpass 420 Hz) | `atmosphere/audio.ts` | **Bawa** | `atmosphere/audio.ts` |
| Mode hemat: 3,6e5 piksel + batas 30 FPS + pesan saat memori grafis habis | `main.ts` | **Bawa** sebagai tingkat baru **Sangat Hemat** (11F) | `game/quality.ts` |
| Tombol bantuan "Antar ke paus" / bantuan arah | `misi1.ts`, `misi3.ts` | **Bawa** sebagai opsi "Bantuan navigasi" | `missions.ts` + HUD |
| Kapal futuristik putih-neon "Nusantara X" | `src/boat/kapal.ts` | **Tidak dipakai apa adanya.** Diganti desain baru Pinisi-X (11D). Sebagian ide dipakai: pendorong samping, kubah kaca | `src/boat/pinisi.ts` |
| Langit aurora | `render/common.glsl`, `sky.glsl` | **Tidak dibawa.** Aurora tidak terjadi di langit Indonesia (khatulistiwa), jadi keliru secara sains untuk game edukasi. Diganti **langit berbintang untuk navigasi** (11G) | `atmosphere/sky.glsl` |
| Teks UI bahasa Indonesia, judul "Nusantara X" | `index.html` | **Bawa** lewat `src/ui/strings.ts` (sudah ada id/en) | 11A |
| Layar "mulai dari misi" untuk uji coba | `alur.ts` | Sudah tercakup oleh menu Pilih Misi di `main` | — |

**Catatan HP:** `CATATAN.md` di cabang itu mencatat **Redmi Note 10 Pro menampilkan layar
putih tanpa mode hemat**. Tingkat **Hemat** di `main` masih 0,9 juta piksel (2,5× lebih
berat dari mode hemat Nusantara X). Ini **risiko utama**, jadi 11F dikerjakan **lebih awal**
(urutan kedua).

---

## 2. Keputusan desain kapal

Pertanyaannya: kapal layar tradisional dengan sentuhan teknologi modern, atau kapal yang
bisa berlayar dan berubah ke mode menyelam?

### Rekomendasi: **gabungkan keduanya, yaitu "Pinisi-X"**

Bentuk luarnya **pinisi** (kapal layar Bugis-Makassar, warisan budaya UNESCO 2017),
dengan **teknologi modern yang tetap terlihat tradisional**. Mode menyelam adalah
**kemampuan khusus**, bukan bentuk utama kapal.

Alasannya:
- **Identitas Nusantara.** Kapal futuristik putih-neon di Nusantara X bisa berasal dari
  negara mana saja. Siluet pinisi langsung dikenali anak Indonesia sebagai "kapal kita".
- **Misi paus butuh menyelam,** dan bagian ini paling disukai anak. Kalau kapal tidak bisa
  menyelam, misi itu hilang.
- **Bahan pelajaran.** Layar dan angin mengajarkan arah angin. Panel surya di layar
  mengajarkan energi terbarukan dan listrik. Navigasi bintang ala pelaut Bugis
  menyambungkan budaya dengan IPA.
- Kapal selam murni kehilangan layar dan tiang, padahal itu ciri visual terkuat di
  permukaan laut. Padahal sebagian besar waktu bermain ada di permukaan.

### Spesifikasi Pinisi-X (untuk `src/boat/pinisi.ts`)

**Wajib:** ukuran lambung **sama** dengan kapal sekarang (panjang ±13 m dari z −6,76
sampai +6,26, lebar ±3,8 m). 24 probe apung di `vessel.ts` dan percikan ombak
dikalibrasi untuk ukuran itu. Ubah *bentuk*, jangan ubah *dimensi*.

| Bagian | Desain | Sentuhan modern |
| --- | --- | --- |
| Lambung | Papan kayu jati/ulin cokelat tua bersusun (garis papan horizontal lewat `albedo`/`surface` di `Yard`). Haluan melengkung naik (linggi) dan buritan tinggi khas pinisi | Garis lampu LED **hangat** (jingga-emas, *bukan* cyan neon) di sepanjang tepi dek. Lunas logam gelap |
| Tiang | 2 tiang kayu (depan lebih tinggi) + cucur (bowsprit) panjang di haluan | Tiang berengsel di pangkal agar bisa rebah saat menyelam |
| Layar | Disederhanakan dari 7 layar pinisi menjadi **5**: 2 layar utama bersudut (gaff), 2 layar puncak, 1 layar segitiga di cucur. Kain putih gading | Kisi tipis sel surya biru gelap di layar utama, berkilau saat kilat. Layar menggembung ke arah angin (geser vertex di shader, tanpa simulasi kain) |
| Anjungan | Rumah kemudi kayu kecil di buritan | Kaca depan lebar + kubah kaca yang menutup rapat saat menyelam (ide dari `kapal.ts`) |
| Penggerak | — | 2 pod pendorong listrik di bawah buritan (ide dari `pendorong()` di `kapal.ts`), menyala saat mesin dipakai |
| Ornamen | Ukiran sederhana di buritan (pola geometris lewat shader, bukan tekstur baru), umbul-umbul merah-putih di puncak tiang | Lampu navigasi merah (kiri) dan hijau (kanan) sesuai aturan pelayaran |

- Anggaran: ≤ 25.000 segitiga, tetap **satu** draw call untuk badan kapal (pola `Yard`
  di `boat.ts`). Layar boleh jadi mesh kedua karena shadernya berbeda.
- Material tetap memakai `finish.glsl` dan shadow yang ada agar kapal menyatu dengan cahaya badai.
- Kapal lama ("Kapal Badai") tetap ada sebagai pilihan di **Pengaturan → Kapal**.
  Default: **Pinisi-X**.

### Transformasi ke mode selam (±2,5 detik)

1. Layar tergulung (skala vertikal layar 1 → 0,05).
2. Tiang dan cucur rebah ke belakang, berputar di engsel pangkal hingga sejajar dek.
3. Kubah kaca anjungan menutup, lampu dek berubah biru redup.
4. Gelembung dan busa memakai partikel `spray` yang ada; kapal turun dari permukaan.
5. Pindah ke adegan bawah laut (11E).

Muncul ke permukaan = urutan terbalik. Animasi memakai `damp()` di `simulation/math.ts`.
Bila `prefers-reduced-motion`, transformasi langsung tanpa animasi.

### Angin (opsional, kecil, edukatif)
- Arah angin badai sudah ada di spektrum laut. Tampilkan panah angin kecil di kompas HUD.
- Berlayar searah angin (selisih < 60°) memberi bonus laju sampai +15%, dan layar
  menggembung penuh. Melawan angin: layar mengempis dan tidak ada bonus.
- Implementasi: tambahkan field opsional `boost = 1` di `Vessel` yang mengalikan gaya
  dorong. Nilai default 1 menjaga **semua tes lama tetap lulus**. Jangan ubah angka lain di `step()`.

---

## 3. Sub-fase

### 11A — Identitas & nama
- Judul game: **"Nusantara X: Ekspedisi Laut Badai"**. Teks layar loading "NUSANTARA X".
  Ambil `cover.jpg` dari cabang itu, atau buat cover baru dengan Pinisi-X setelah 11D.
- Bahasa default `id` sudah ada. Pastikan semua teks baru masuk `src/ui/strings.ts` (id + en).
- README: jelaskan asal (fork Storm Passage, lisensi MIT tetap dicantumkan) dan tujuan
  edukasi kelas 6.
- **Selesai bila:** tidak ada teks "Storm Passage" yang tampil ke pemain, kecuali di
  README/lisensi.

### 11F — Sangat Hemat untuk HP lemah (dikerjakan **kedua**)
- Tambahkan tingkat `'potato'`, berlabel **"Sangat Hemat"**, di `src/game/quality.ts`:
  `pixelBudget: 3.6e5`, `maxDpr: 1`, `frameCap: 30` (field baru), `oceanGrid: [192, 120]`,
  `spray: 8192`, `rain: 6000`, `msaa: 0`, `bloomLevels: 3`, `depthScale: 0.4`,
  `depthEvery: 3`, `hdr: false`.
- `frameCap`: di `tick()`, lewati frame bila `ms - last < 1000/frameCap - 2`
  (pola yang sudah terbukti di `main.ts` Nusantara X).
- Tangani `webglcontextlost`: jeda game, tampilkan toast `warn` "Memori grafis HP penuh.
  Tutup aplikasi lain, lalu muat ulang." dengan tombol "Muat ulang + Sangat Hemat"
  (simpan pilihan, lalu reload).
- Aturan **Otomatis**: `deviceMemory ≤ 4` **atau** layar sentuh dengan `hardwareConcurrency ≤ 8`
  → Sangat Hemat. Default untuk pengguna baru di HP tetap **Hemat**. Kalau FPS guard melihat
  < 20 FPS di Hemat, tawarkan Sangat Hemat.
- **Selesai bila:** tes `quality.test.mjs` mencakup tingkat baru dan `frameCap`. Uji di
  Playwright dengan CPU throttling 6× tetap jalan. **Minta pemilik menguji di Redmi Note
  10 Pro** sebelum lanjut (tulis di PR).

### 11B — Mesin soal & bank soal
**Format bank soal** (`src/edu/soal/*.json`, satu file per topik):
```json
{
  "topik": "kompas",
  "mapel": "IPAS",
  "kelas": 6,
  "soal": [
    {
      "id": "kompas-1",
      "tanya": "Kapal menghadap Utara, lalu belok ke kanan seperempat putaran (90°). Sekarang kapal menghadap ke mana?",
      "pilihan": ["Barat", "Timur", "Selatan"],
      "benar": 1,
      "petunjuk": "Bayangkan peta: Utara di atas. Arah mana yang ada di sebelah kanan?",
      "pembahasan": "Dari Utara, putar 90° searah jarum jam → Timur.",
      "tingkat": 1
    }
  ]
}
```
- Pindahkan 9 soal dari `soal.json` lama apa adanya, lalu tambahkan `id`, `pembahasan`,
  dan `tingkat` (1 mudah – 3 sulit).
- **Logika murni** `src/edu/quiz.ts`: `QuizSession` dengan `ask(id)`, `answer(i)`
  (hasilnya `'benar' | 'salah'`; kesempatan kedua menampilkan petunjuk), `summary()`
  (benar di percobaan pertama, daftar soal yang salah). Acak urutan pilihan per sesi,
  dan simpan pemetaan ke indeks `benar`.
- **Kartu soal** `src/ui/quiz-card.ts`: panel modal bergaya panel `main` (`--panel-bg`,
  fokus terkunci, tombol pilihan ≥ 48 px). Saat kartu tampil, simulasi dijeda (sumber
  jeda baru `quizOpen`, sama seperti `menuOpen`). Benar → suara `checkpoint` + pembahasan
  singkat. Salah → suara `fail` pelan + petunjuk, lalu boleh mencoba lagi.
- Progres per soal disimpan di `progress.ts`: `edu: { [soalId]: { tries, firstTry } }`.
- **Layar rangkuman** di akhir setiap misi edukasi: skor "Benar di percobaan pertama: 7
  dari 9", daftar soal yang perlu diulang, dan tombol **"Salin hasil"**. Tombol ini
  menyalin teks ringkas (nama misi, skor, tanggal) agar siswa bisa mengirimnya ke guru
  lewat WhatsApp. Tanpa server, tanpa akun.
- **Mode guru** (`?guru=1`): di menu Pilih Misi tampil daftar semua soal beserta
  jawabannya, untuk pengecekan.
- Tes `test/quiz.test.mjs`: setiap soal punya `pilihan[benar]`, `id` unik, dan petunjuk;
  pengacakan tidak merusak jawaban; ringkasan dihitung benar.

### 11C — Misi edukasi masuk ke kampanye
Tambahkan tipe tujuan baru di `mission-runner.ts` (tetap logika murni, dites di Node):

| Tipe | Perilaku | Dari |
| --- | --- | --- |
| `quiz` | Tampilkan soal `soalId` ketika tujuan sebelumnya selesai. Lanjut setelah dijawab benar | semua |
| `coordinate` | Seperti `reach`, tetapi **tanpa** penanda berlian di layar. HUD hanya menampilkan koordinat tujuan ("220 m Utara, 30 m Barat") dan posisi kapal. Tombol "Bantuan navigasi" memunculkan penanda | `misi1.ts` |
| `count-thunder` | Kilat dipicu pada jarak tertentu (`storm.strike(jarak, arah)`, salin dari cabang itu). Pemain menekan "Mulai hitung" saat kilat dan "Stop" saat guntur, lalu menjawab jaraknya (pilihan ganda). Toleransi ±1 detik | `misi2.ts` |
| `dive-find` | Mode selam; temukan paus (< 14 m selama 1 s), ikuti paus naik bernapas, lihat semburan | `misi3.ts` |
| `plan` | Soal hitungan *sebelum* berangkat. Jawaban yang dipilih menentukan batas waktu misi | `misi4.ts` |

**Urutan kampanye baru (8 misi):**
1. Lepas Tambat (tutorial, sudah ada)
2. **Cari Pelampung** (`coordinate` ×3 + `quiz` kompas ×3)
3. Jalur Suar (sudah ada; tambah 1 soal kompas di akhir)
4. **Jarak Petir** (`count-thunder` ×3 + `quiz` petir)
5. Sinyal Darurat (sudah ada; tambah soal ringan tentang keselamatan di laut, buat baru)
6. **Jejak Paus** (`dive-find` + `quiz` paus ×3)
7. Tembok Air (sudah ada)
8. **Pulang Sebelum Badai** (gabungan dengan Cahaya Pulang: `plan` dengan soal pulang ×2,
   lalu `reach` mercusuar → pelabuhan, timer dari jawaban)

Kunci progres lama (`storm-passage.progress`) dimigrasi: misi yang sudah selesai tetap
terbuka sesuai id-nya. Tambah tes migrasi.

**Selesai bila:** `test/missions.test.mjs` mencakup autopilot yang menyelesaikan misi 2 dan
8, `count-thunder` menghitung jarak dengan benar, dan migrasi progres aman.

### 11D — Kapal Pinisi-X
- Ikuti spesifikasi di bagian 2. File baru `src/boat/pinisi.ts` memakai API `Yard` yang sama
  (`panel`, `wire`, `rod`, `box`, `sphere`, `ring`). Lihat contoh di `kapal.ts` cabang itu
  dan `hull.ts` di `main`.
- Layar menjadi mesh terpisah dengan shader kecil: menggembung (`sin` + arah angin), kisi
  sel surya, dan menerima `uFlash` dari kilat.
- `makeBoat(world, design)` dengan `design: 'pinisi' | 'storm'`. Posisi mata kamera
  Anjungan (`cameras.ts`) disesuaikan per desain.
- Pengaturan → Kapal: Pinisi-X / Kapal Badai, disimpan di `settings`.
- **Selesai bila:** ada screenshot Pinisi-X dari 4 sudut di laut badai saat kilat (desktop
  & HP). Jumlah segitiga dicatat di PR. Tes fisika lama tetap lulus tanpa perubahan angka.

### 11E — Mode selam
- Pindahkan `src/selam/laut-dalam.ts` ke `src/dive/deep-sea.ts`. Ganti model kapal selamnya
  dengan Pinisi-X versi tertutup (tiang rebah, layar tergulung).
- Tombol **Selam/Muncul** (ikon gelombang dengan panah) di zona kanan-atas HUD, hanya
  aktif bila misi mengizinkan atau di Jelajah Bebas, dan kecepatan < 3 m/s.
  Keyboard: **Q**.
- Kontrol saat menyelam: joystick/W-S untuk naik-turun, A-D untuk belok (sama seperti
  cabang itu). HUD menampilkan pengukur kedalaman, sedangkan kompas dan radar tetap tampil.
- Suara diredam (`submerge`), dipindah dari cabang itu.
- Saat menyelam, render laut permukaan **dilewati** (hemat). Adegan bawah laut punya kabut
  dan jarak pandang sendiri; kualitasnya mengikuti preset (jumlah partikel plankton dan
  resolusi).
- Di Jelajah Bebas, menyelam dekat reruntuhan (`abyss` di `encounters.ts`) atau paus
  mencatatnya ke **Jurnal**.
- **Selesai bila:** transformasi bolak-balik 10× tanpa kebocoran memori (cek
  `renderer.info.memory` stabil), misi Jejak Paus bisa diselesaikan, dan `check:layout`
  lulus dengan HUD selam.

### 11G — Langit berbintang & navigasi bintang (pengganti aurora)
- Setelah badai reda (akhir misi 8 atau di Jelajah Bebas dengan pengaturan "Cuaca: reda"),
  awan menipis dan muncul langit berbintang.
- Bintang digambar di `sky.glsl` dari daftar ±60 bintang terang dengan posisi nyata
  (data kecil di kode, tanpa tekstur baru). Tonjolkan **Rasi Pari (Crux / Salib Selatan)**
  sebagai penunjuk arah Selatan, dan **Waluku (Orion)**, yang dikenal petani dan pelaut
  Nusantara.
- Misi bonus **"Bintang Penunjuk"** (bisa ditambahkan setelah kampanye): kompas HUD
  dimatikan, pemain berlayar ke Selatan memakai Rasi Pari, lalu menjawab soal tentang
  rotasi Bumi dan navigasi tradisional.

### 11H — Uji, ganti nama, deploy
1. Semua perintah lulus: `npm test`, `npm run build`, `npm run check:layout`.
2. Uji manual di HP: kampanye 1–8 sampai selesai di tingkat Hemat dan Sangat Hemat.
   **Uji bersama 2–3 siswa** (saran `CATATAN.md`) dan catat soal yang membingungkan.
3. Deploy: di Vercel, proyek **nusantara-x** → **Settings → Git → Production Branch** ganti
   ke `main`, lalu deploy. Deployment Nusantara X lama tetap tersimpan untuk rollback.
4. Setelah stabil, cabang `tahap-1-pondasi` boleh diarsipkan. **Jangan dihapus** sebelum
   pemilik setuju.

---

## 4. Kandidat soal tambahan (perlu dicek guru)

Soal yang ada sekarang (kompas, cahaya vs bunyi, mamalia laut, kecepatan = jarak : waktu)
sudah cocok untuk SD kelas atas. Topik tambahan yang **menyatu dengan alur game**
(cocokkan dulu dengan buku/Capaian Pembelajaran yang dipakai sekolah sebelum ditulis):

| Saat di game | Kandidat topik | Mapel |
| --- | --- | --- |
| Melihat kompas / bintang | Magnet Bumi & cara kerja kompas; rotasi Bumi dan gerak semu bintang | IPAS |
| Layar surya Pinisi-X, lampu kapal | Sumber energi terbarukan, rangkaian listrik sederhana | IPAS |
| Menyelam | Ekosistem laut, terumbu karang, rantai makanan | IPAS |
| Pasang & ombak raksasa | Pengaruh Bulan terhadap pasang surut (konsep sederhana) | IPAS |
| Peta, koordinat, pelabuhan | Membaca peta, skala, negara tetangga & selat di Indonesia | IPAS / IPS |
| Pinisi, navigasi bintang | Budaya bahari Nusantara, kerajaan maritim | IPS |
| Misi waktu & jarak | Kecepatan, waktu, jarak, perbandingan, pembulatan | Matematika |

Target: 3–5 soal per misi, total ±35 soal. Semua soal baru harus punya `petunjuk` dan
`pembahasan`.

---

## 5. Urutan kerja & aturan untuk agen pelaksana

Urutan PR: **11A → 11F → 11B → 11C → 11D → 11E → 11G → 11H**.

- Baca kode cabang lama dengan `git show origin/tahap-1-pondasi:<path>`. **Jangan**
  `git merge` cabang itu.
- Jangan ubah angka fisika di `vessel.ts`/`spectrum.ts`. Hanya boleh menambah `boost`
  (default 1), dan tes lama harus tetap lulus.
- Tanpa dependensi runtime baru selain `three`. Tanpa aset unduhan besar: kapal, layar,
  bintang, dan paus semuanya prosedural.
- Teks untuk pemain selalu lewat `strings.ts` (id + en).
- Soal adalah konten pendidikan. **Jangan mengarang fakta.** Tiap soal baru harus bisa
  dicek kebenarannya, dan tandai di PR agar diperiksa guru.
- Jangan deploy ke produksi sebelum 11H. Preview deploy per PR boleh.
