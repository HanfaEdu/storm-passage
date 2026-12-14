# Catatan pengembangan: Nusantara X (dari Storm Passage)

## Status
Empat misi sudah jalan, di branch `tahap-1-pondasi`. Kapal baru (bisa jadi kapal selam) dan langit aurora.
Mode hemat selalu aktif di HP; di laptop opsional.
Redmi Note 10 Pro: Tahap 1 lancar dengan mode hemat, layar putih tanpa mode hemat.
Misi 2-4 baru diuji otomatis di komputer (belum di HP atau perangkat sekolah).

## Peta berkas
- `src/misi/alur.ts`: layar mulai, urutan misi, rangkuman
- `src/misi/misi1.ts` .. `misi4.ts`: kompas, jarak petir, jejak paus, pulang sebelum badai
- `src/misi/ui.ts`: HUD dan kartu soal; `konteks.ts`: tipe bersama
- `src/misi/navigasi.ts`: hitungan arah, koordinat, jarak
- `src/misi/pelampung.ts`: pelampung dan mercusuar
- `src/misi/soal.json`: bank soal per misi (`benar` dihitung dari 0)
- `src/selam/laut-dalam.ts`: dunia bawah laut, kapal selam, paus
- `src/boat/kapal.ts`: bentuk kapal

## Perintah
`npm test`, `npm run build` (online), `npm run build:offline` (satu HTML).
Layar awal punya pilihan "mulai dari misi" untuk uji coba.

## Berikutnya
Uji di HP dan bersama beberapa siswa, lalu sesuaikan soal dan tingkat kesulitan.

Asal: fork dari heldeneye/storm-passage (lisensi MIT).
