# Nusantara X: Ekspedisi Laut Badai

Game 3D di peramban: pilot kapal kecil menembus badai di laut, selesaikan misi, dan (secara bertahap) belajar IPAS dan matematika kelas 6 lewat petualangan. *A 3D browser game: sail a small boat through a storm at sea, finish missions and, step by step, learn grade-6 science and maths along the way.*

Tautan bermain akan dicantumkan di sini setelah pemilik merilisnya ke produksi (langkah dan cara rollback ada di [docs/RILIS.md](docs/RILIS.md)). Sampai saat itu, jalankan sendiri dengan langkah di bagian [Run locally](#run-locally).

## Asal dan tujuan

**Asal.** Nusantara X adalah *fork* dari [Storm Passage](https://github.com/heldeneye/storm-passage) karya Heldeneye, dirilis dengan lisensi MIT. Lisensi dan hak cipta asli tetap dicantumkan di [LICENSE](LICENSE). Mesin laut, badai, dan kapalnya berasal dari proyek itu; menu, misi, HUD, kamera, dan pengaturan dikembangkan di sini (lihat `docs/`).

**Tujuan.** Menjadi permainan belajar untuk siswa **kelas 6 SD**. Rencananya soal-soal IPAS (arah mata angin, cahaya dan bunyi, makhluk laut) dan matematika (kecepatan, jarak, waktu) menyatu dengan misi, tanpa server dan tanpa akun. Bahasa utama Indonesia; bahasa Inggris tersedia di Pengaturan. Rincian ada di [docs/FASE-11-NUSANTARA.md](docs/FASE-11-NUSANTARA.md).

**Status.** Fase 11A–11H dan 12A–12G selesai di sisi kode: identitas, bank soal, kampanye 16 misi dalam 4 bab (angin dan layar, karang dan bahaya, fenomena alam, dasar laut dan sonar, biota, gerbang jawaban, galangan kapal, kapal hantu), tingkat kesulitan, tingkat grafis Sangat Hemat, bot uji keseimbangan (`npm run bench:balance`), dan catatan rilis. **Belum dilakukan:** deploy produksi (sengaja tidak disentuh), uji di HP sungguhan, dan uji bersama siswa; semuanya ada di daftar periksa [docs/RILIS.md](docs/RILIS.md).

## Preview

![A small boat crossing rough seas as lightning strikes in the distance](docs/storm-horizon.jpg)

## Missions

Pick **Missions** in the main menu (or **Continue**), read the briefing and sail. Each mission awards up to three stars: one for finishing, one for beating the par time and one for keeping the hull at 60% or more. Finishing a mission unlocks the next. **Free sailing** has no goals.

In a mission the compass strip, the goal card and the help button sit in the top-right corner, and the radar (with the dive button under it) on the right side, so the middle of the screen stays clear. When the goal is off-screen, a dart-shaped arrow at the edge of the screen points to it: the red tip is the end that points the way.

1. **Lepas Tambat** — learn the helm: three buoys.
2. **Cari Pelampung** — sail to written coordinates (no marker on screen) and answer a compass question at each buoy.
3. **Jalur Suar** — six winding buoys in five minutes, then one compass question.
4. **Jarak Petir** — call a strike, count the seconds from flash to thunder, and work out the distance (gap × 343 m/s).
5. **Sinyal Darurat** — find the red beacon and rescue two rafts of survivors, then one safety question.
6. **Jejak Paus** — dive and find the whale. *Coming soon: it unlocks with the diving mode.*
7. **Tembok Air** — face two rogue waves bow-on, then survive.
8. **Pulang Sebelum Badai** — answer two sums to plan the trip, then reach the lighthouse and the harbour within the 60 seconds the sums give you.
9. **Bintang Penunjuk** — the storm has cleared and the compass and radar are dark. Find the Southern Cross (Rasi Pari) in the night sky, extend its long axis to find south, sail about 450 m that way, then answer three questions about stars and direction. The *Navigation help* button brings the instruments back. Tip: switch to the **Bridge** camera and drag up to look at the sky.

Progress from the older five-mission campaign is kept by mission name.

The hull takes damage from heavy slams and from being hit side-on by a big wave, and slowly repairs when you ease off. A red edge on the screen warns you as it gets low. The **Journal** records distance sailed and what you have seen at sea.

## Questions (for teachers)

The question bank lives in `src/edu/soal/*.json`, one file per topic (kompas, petir, paus, pulang, keselamatan, bintang). Each question has a hint (`petunjuk`), an explanation (`pembahasan`) and a level from 1 to 3. A wrong answer plays a soft sound, shows the hint and lets the student try again. At the end of a run the summary screen shows "right on the first try: N of M" and a **Save Voyage Card** button (📷 Tangkap Layar): a picture of the last scene with the mission, stars, score and a ship name the student chose (default "Pinisi-X"; never a real name, class or school). The 📷 button is also on the HUD during play, on Biota cards and in the notebook. Pictures are made on the device and shared or saved by the student; nothing is uploaded.

**Question variety (13C).** A mission no longer asks for a fixed question: each question is a *slot* (a topic and an idea, `konsep`). Questions with the same `konsep` are variants of one another, and numeric ideas also have a seeded generator (`src/edu/generators.ts`: lightning distance, sonar depth, speed, map scale, compass turns, pressure, battery, arrival time) whose numbers change every time. The progress file remembers in which run each question came up (`seen`, `run`), so a repeated mission asks a question never asked before, then the one asked longest ago, in a different form when possible. A question seen for the first time carries a "Baru!" ribbon, and the journal shows "Konsep dikuasai: n/total" (an idea is mastered when two different variants were right on the first try).

**More sea life (13F).** While diving, `selectLife` (`src/world/reef.ts`) now chooses what is alive from a per-level budget (kinds 8/10/12/12, instances, instances per shape): at least one large animal, schools of at least a quarter of the kinds, still life at most 45%, and when the budget runs out it shows fewer corals or fewer fish per school, never fewer kinds. Chances use each kind's rarity once, times its habitat, plus a small pity bonus (`Progress.biotaMiss`, +15% per dive without it). Lantern fish rise to 10–40 m on night missions and glow. The dive HUD says how many kinds are around and how many are not in the encyclopedia yet. `npm run bench:biota` prints the census table.

**After the campaign (13E).** Once Chapter 4 is finished (or at once with `?guru=1`) the main menu opens **After the Voyage**: (1) the **Daily Voyage**, one mixed mission a day whose seed is the date (`YYYYMMDD`), so the sea, goals, weather and questions are the same for everyone that day (`src/game/daily.ts`: 3–4 goals of kinds the campaign already has, one natural phenomenon, scattered reefs that never block a leg); (2) **Mission Remix**, offered on the page of a finished mission (`src/game/remix.ts`): a new wind quarter, weather or starry night, the whole sea turned (and stretched by up to ±30% when nothing is fixed to a reef, a ghost, a timed plan or the sea floor), one more phenomenon and questions drawn from concept slots; its stars are the blue ones and are kept apart from the campaign stars; (3) **Topic Practice**: calm sea, ten buoys with an answer gate each from one topic, generated questions first, nothing that can fail the run; the result is a small first-try chart per topic; (4) **Expert Mode** on the same mission page: the hard level, level-3 questions first, a countdown on question cards, no goal arrow; finishing a whole chapter this way earns "Nakhoda Ahli"; (5) the badges **Penjelajah Soal** (100 different questions), **Ahli Hitung** (20 generated questions right on the first try) and **Tujuh Hari Berlayar** (the Daily Voyage on 7 different days). None of this is a new mission system: every mode builds an ordinary `MissionDef`, and the balance bot (`scripts/bot.mjs`, also used by `npm run bench:balance`) plays them in the tests. Progress keeps the new records in `Progress.after`, apart from `best`; an older save reads as empty, and `?debug=1&day=20261221` fixes the date for tests.

Add `?guru=1` to the address to see every question with its answer, hint and explanation under **Missions**. Questions are Indonesian, aimed at grade 6 (IPAS and Mathematics); please have a teacher check any new question before it ships.

## Controls

- **Desktop** — **W/S** or **↑/↓** move the throttle lever one notch (it stays where you put it), **A/D** or **←/→** steer (the rudder returns to centre when you let go). **[** / **]** also step the lever. Drag to look around and scroll to zoom. **Space** is the main action (answer a gate, dive, surface, take a photo, horn); **Tab** opens the drawer of other buttons. Under water **W/S** climb and descend, **[** / **]** set the dive speed (Still / Slow / Medium / Fast).
- **Mobile** — The right thumb slides the **throttle lever** (Reverse–Stop–Slow–Medium–Full for the engine, Furled–¼–½–¾–Full for the sail) and lets go: the boat keeps its speed. The left thumb slides the **rudder**, which springs back to centre; under water it becomes a two-way stick (up climbs, down descends) and the lever sets the dive speed. One big button changes with the situation, and **⋯** opens a drawer of labelled buttons. Settings → Controls has left-handed mode, control size, opacity and the **classic joystick** style. Swipe to look around, pinch to zoom.
- **Gamepad (optional)** — left stick steers (and climbs under water), **R2/L2** step the lever, **A** is the main action, **B** the drawer, **Start** pauses.
- **Keys** — **C** camera (chase, bridge, cinematic) · **T** (hold) look at the current goal · **K** horn · **Q** dive / surface · **X** sail / electric engine (missions with wind) · **P** or **Esc** pause · **R** reset the view · **M** mute · **E** rare encounters · **L** lightning · **F** fullscreen · **H** help · **Space** main action.
- **Dive** — Slow below 3 m/s and press **Q** or the Dive button under the radar (in a mission, only where the mission asks for it). The sails furl, the masts telescope down and the hull closes up in 2.5 seconds, then the camera goes underwater: **W** rises, **S** sinks, **A/D** steer (forward speed is automatic), the depth shows in metres and the sound is muffled. Press **Q** again to surface. With reduced motion the change is instant.
- **Rare encounters** — Open **Settings → Rare encounters** in the top-left corner or press **E** to toggle whales, jellyfish, underwater ruins, and rogue waves together. Missions decide this for themselves.

## Settings

Language (Bahasa Indonesia or English), boat, weather (storm or calm), graphics quality, volume, interface sounds, camera view and horizon levelling, camera shake, vibration, FPS counter, radar, lightning flashes, and rare encounters. Settings are stored in your browser.

**Boat** is *Pinisi-X* (the default) or the original *Storm Boat*. Pinisi-X is a Bugis-Makassar *pinisi* (UNESCO Intangible Cultural Heritage, 2017) simplified to five sails: two gaff mainsails with a thin solar-cell grid, two topsails and a jib on the bowsprit, with warm LED strips, running lights (red to port, green to starboard) and two electric thruster pods. It has the same hull size as the Storm Boat, so the handling is identical. It is built entirely from code, with no downloaded models.

**Weather** is *Storm* (the default) or *Calm*. In free sailing, Calm clears the sky to a starry night with the Southern Cross and Orion's belt (about sixty real bright stars, drawn from a short hand-written list, plus faint decorative ones), with no lightning and little rain. The stars turn slowly as you play. The sea itself keeps its waves: the wave physics are the same in both. Missions choose their own weather, and the sky clears after you finish *Pulang Sebelum Badai*.

**Graphics quality** can be *Low* (the default), *Medium*, *High* or *Auto*. Auto picks a preset from what the browser reveals about the device, and every setting lowers the render resolution a little if frames run slow. Reduced-motion browsers get no camera shake and no lightning flashes.

Links can ask for a setting for one visit only: `?quality=low|medium|high|auto`, `?lightning=off`, `?event=off` (or `on`) and `?lang=en` (or `id`).

## Run locally

Use Node.js 24 and a browser that supports WebGL 2.

```sh
npm ci
npm run dev
```

Use `npm test` to run the test suite and `npm run check:layout` to check the HUD at four screen sizes (needs Playwright). For offline play, run `npm run build` and open `dist/index.html` in your browser; the build is a single file of about 1.9 MB.

## License

Released under the [MIT License](LICENSE).
