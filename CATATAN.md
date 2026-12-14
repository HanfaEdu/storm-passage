# Catatan pengembangan: Ekspedisi Laut Badai

## Status
Tahap 1 (pondasi misi) di branch `tahap-1-pondasi`. Mode hemat selalu aktif di HP; di laptop opsional.
Redmi Note 10 Pro: lancar dengan mode hemat, layar putih tanpa mode hemat. Belum diuji di perangkat sekolah.

## Peta berkas
- `src/misi/alur.ts`: layar mulai, urutan pelampung, soal, rangkuman
- `src/misi/navigasi.ts`: kompas dan koordinat
- `src/misi/pelampung.ts`: pelampung di laut
- `src/misi/soal.json`: bank soal (`benar` dihitung dari 0)

## Perintah
`npm test`, `npm run build` (online), `npm run build:offline` (satu HTML).

## Berikutnya
Tahap 2: Misi 1 (penyempurnaan) dan Misi 2 (jarak petir).

Asal: fork dari heldeneye/storm-passage (lisensi MIT).
