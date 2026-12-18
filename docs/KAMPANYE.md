# Kampanye Nusantara X (Fase 12F)

Kampanye terdiri dari **4 bab, 16 misi**. Urutan bab ada di `src/game/campaign.ts`; id misi tidak berubah (progres tersimpan per id), dan `number` pada `missions.ts` hanyalah kunci teks (`m<number>.title`, dst.), bukan urutan main.

Bab 1–3 terbuka satu per satu. **Bab 4 terbuka setelah semua misi Bab 2 selesai**, lalu berjalan berurutan di dalam bab itu (tidak perlu menamatkan Bab 3).

Tokoh pemandu **Nakhoda Daeng** (teks saja, tanpa gambar wajah) memberi satu kalimat pembuka per misi di layar pengarahan (`daeng.<id>`), satu sorakan saat kombo jawaban mencapai tingkat 5 (`daeng.combo`, sekali per pelayaran), dan satu kalimat penyemangat di bawah alasan gagal (`daeng.fail`).

## Bab 1 · Belajar Berlayar (angin & arah)

| # | Misi | Mekanik utama | Keputusan pemain yang dicatat |
|---|---|---|---|
| 1 | `lepas-tambat` | gas, belok, layar, berkelok melawan angin | kapan memutar haluan (tack) saat mendekati zona mati |
| 2 | `cari-pelampung` | koordinat tanpa penanda + gerbang soal `kompas` + arus + kabut | lewat jalur lurus atau menghindari arus |
| 3 | `jalur-suar` | ladang karang, botol pesan, radar | melebar menghindari karang atau menempuh celah sempit |
| 4 | `jarak-petir` | hitung jeda kilat–guntur, **puting beliung pertama** muncul di tengah misi (kartu info), Penjaga Selat | mendekat atau menjauhi puting beliung saat menghitung |

## Bab 2 · Laut yang Hidup (ekosistem & keselamatan)

| # | Misi | Mekanik utama | Keputusan pemain |
|---|---|---|---|
| 5 | `sinyal-darurat` | rakit di antara batu, kapal melintas, pendekatan pelan | lewat jalur suar yang aman atau memotong lewat batu |
| 6 | `jejak-paus` | menyelam, mencari paus, soal laut | seberapa dalam menyelam |
| 7 | `sensus-terumbu` | potret & kenali biota, sensus terumbu sehat vs memutih | biota mana yang dipotret dan petak mana yang dihitung dulu |
| 8 | **`antar-rempah`** | muatan rapuh (bilah Muatan), selat berpusaran vs jalur panjang di sabuk arus dengan rumpon dan kapal kargo, bonus muatan ≥ 80 | **jalur pendek lewat pusaran atau jalur panjang** |
| 9 | `tembok-air` | ombak raksasa bertanda, **dua puting beliung**, sampah hanyut (pungut = bonus), soal kilat benar-salah (`petir-5`), siklus Amati–Duga–Uji–Simpulkan | memilih haluan menghadapi ombak dan jarak dari puting beliung |

## Bab 3 · Pulang ke Nusantara (perencanaan & navigasi)

| # | Misi | Mekanik utama | Keputusan pemain |
|---|---|---|---|
| 10 | **`kabut-malam`** | kabut pekat dua gelombang, dua kapal kargo melintas, tiga koordinat tanpa penanda, soal arah (`kompas-10`) dan soal lapangan arah haluan | mengikuti koordinat lurus atau berbelok demi menghindari kapal yang terdengar |
| 11 | **`lomba-pinisi`** | balapan melawan **kapal hantu** (rekaman jalur tercepat sendiri: 2 sampel/detik, satu rekaman di `localStorage` kunci `storm-passage.ghost`; jalur bawaan bila belum ada), soal kecepatan (`kecepatan-6`, bentuk angka) yang tidak dihitung waktunya | memotong tikungan dekat pelampung atau melebar demi laju |
| 12 | `pulang-sebelum-badai` | rencana pelayaran dari soal, batas waktu dari hitungan, Penjaga Selat | berapa margin waktu yang dipilih |
| 13 | `bintang-penunjuk` | bonus malam cerah, kompas dan radar mati, Rasi Pari | mencari Selatan sendiri atau meminta bantuan navigasi |

## Bab 4 · Rahasia Dasar Laut (topografi & berpikir ilmiah; terbuka setelah Bab 2)

| # | Misi | Mekanik utama | Keputusan pemain |
|---|---|---|---|
| 14 | **`peta-gema`** | sonar bisa dipakai dari permukaan; berlayar lurus ke Utara sambil ping membuat profil landas → lereng → dataran → gunung laut; ⭐3 = ≥ 20 titik terpisah (≥ 25 m); soal rumus gema (`bunyi-5`) | seberapa rapat melakukan ping (lebih banyak titik = lebih lama) |
| 15 | **`sungai-dasar`** | menyelam di lereng, suhu turun dan garam naik dekat sungai bawah laut, tinggal 6 detik berturut-turut di saluran arus, soal air asin lebih berat dan urutan bentuk dasar laut | di mana menyelam dan seberapa dekat dasar |
| 16 | **`turun-ke-palung`** | menyelam sampai 52 m (batas perahu 60 m), alat ukur tekanan, soal tekanan, cahaya, dan palung | seberapa dalam dan berapa lama bertahan di batas aman |

## Yang sengaja belum ada (catatan jujur)

Spesifikasi 12F meminta beberapa hal yang **belum** dikerjakan di PR ini; tercatat di sini supaya tidak dikira selesai:

- **Lumba-lumba pemandu** di `antar-rempah` (butuh model dan perilaku hewan baru).
- **Terompet kapal kargo berarah** di `kabut-malam`: terompet lama (`horn`) berbunyi saat kapal muncul; radar tetap menyala dan menunjukkan kapal. Penunjuk angin tidak dipakai karena misi ini tanpa angin.
- **Siklus Amati–Duga–Uji–Simpulkan penuh** di `sungai-dasar`: misi ini memakai sensor suhu/garam dan soal, belum buku catatan penuh.
- **ROV, tiga biota berpendar, dan ventilasi hidrotermal** di `turun-ke-palung`: perahu hanya turun sampai batas 60 m dengan alarm tekanan yang sudah ada.
- **Penanda kapal hantu di radar**: kapal hantu hanya tampak sebagai badan kapal pucat di laut.
- Soal-soal baru (`petir-5`, `petir-6`) bertanda `perluCekGuru`.
- Soal bentuk `arah` dan `angka` memakai soal bank yang sudah ada.

## Migrasi progres

`Progress.order` (`1` = sebelum bab, `2` = empat bab). Progres lama tanpa penanda dianggap `1`: hitungan `unlocked` lama dipetakan **sekali** lewat `legacyOrder` ke urutan baru (`migrateProgress`), sehingga tidak ada misi yang sebelumnya terbuka menjadi terkunci. Setelahnya `order` menjadi `2` dan hitungan dibaca apa adanya.
