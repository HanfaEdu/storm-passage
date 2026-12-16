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
 (isi setelah uji)

| Soal / layar | Siswa bingung karena | Usulan |
| --- | --- | --- |
| | | |
