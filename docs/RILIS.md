# Catatan rilis dan rollback — Nusantara X

Dokumen ini **hanya catatan**. Tidak ada langkah di sini yang sudah dijalankan: deploy produksi dan
pengaturan Vercel sengaja **tidak disentuh** oleh pekerjaan Fase 11 (aturan proyek: jangan deploy
ke produksi dan jangan ubah pengaturan Vercel tanpa persetujuan pemilik). Pemilik repositori yang
menjalankan langkah di bawah ini.

## 1. Sebelum rilis (semua harus tercentang)

- [ ] `main` memuat Fase 11A–11H (cek riwayat PR #2–#17 dan seterusnya sudah ter-*merge*).
- [ ] Di `main`: `npm ci`, `npm test`, `npm run build`, `npm run check:layout` semuanya lulus.
- [ ] `dist/index.html` dibuka langsung dari berkas (tanpa server) dan menu tampil.
- [ ] **Uji di HP sungguhan** (belum dilakukan oleh pengembang): kampanye misi 1–9 sampai selesai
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

Total soal bertanda: 107. Fakta ditulis konservatif dan perlu dirujuk ke buku IPAS/Matematika Kurikulum Merdeka kelas 6 oleh guru. Kartu Pengetahuan dari Botol Pesan memakai `pembahasan` soal-soal ini; soal lapangan (`lapangan-*`) dibuat saat bermain dan tidak ada di bank.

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
| petir | IPAS | `petir-2`..`petir-4` (3) | soal 2–4 (kecepatan bunyi 340 m/detik dibulatkan) |
| pulang | Matematika | `pulang-3`..`pulang-5` (3) | soal 3–5 (hitungan jarak/kecepatan/waktu) |
| skala | Matematika | `skala-1`..`skala-6` (6) | konversi cm–m–km, hitungan skala (jawaban angka) |

### 12D10: Buku Catatan Penjelajah (yang perlu dicek guru)

Pertanyaan kesimpulan (`science-questions.ts`) dibuat saat bermain dari data siswa sendiri; teksnya Bahasa Indonesia. Pernyataan yang dianggap "didukung data" hanya dibuat bila data benar-benar mendukungnya (gerak searah angin dalam 45°; kapal lurus tanpa belok). Panduan diskusi per fenomena ada di `docs/PANDUAN-GURU-SAINS.md` dan memuat butir bertanda **[perlu dicek guru]**: musim pancaroba di wilayah sekolah, perilaku pusaran arus, dan penjelasan batu apung.

 (isi setelah uji)

| Soal / layar | Siswa bingung karena | Usulan |
| --- | --- | --- |
| | | |
