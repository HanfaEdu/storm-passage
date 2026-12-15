# Storm Passage

[**Play in your browser**](https://storm-passage.pages.dev/) · [Play without lightning flashes](https://storm-passage.pages.dev/?lightning=off)

Pilot a small boat through a storm at sea in this 3D browser game. Watch for whales and drifting jellyfish beneath the waves. A flash of lightning might reveal the ruins far below.

## Preview

https://github.com/user-attachments/assets/34fef485-d919-4ff1-ad47-4452a3c3f353

[![A small boat crossing rough seas as lightning strikes in the distance](docs/storm-horizon.jpg)](https://storm-passage.pages.dev/)

## Missions

Pick **Missions** in the main menu (or **Continue**), read the briefing and sail. Each mission awards up to three stars: one for finishing, one for beating the par time and one for keeping the hull at 60% or more. Finishing a mission unlocks the next. **Free sailing** has no goals.

1. **Lepas Tambat** — learn the helm: three buoys.
2. **Jalur Suar** — six winding buoys in five minutes.
3. **Sinyal Darurat** — find the red beacon and rescue two rafts of survivors.
4. **Tembok Air** — face two rogue waves bow-on, then survive.
5. **Cahaya Pulang** — follow the lighthouse beams home to the harbour, in a worse storm.

The hull takes damage from heavy slams and from being hit side-on by a big wave, and slowly repairs when you ease off. A red edge on the screen warns you as it gets low. The **Journal** records distance sailed and what you have seen at sea.

## Controls

- **Desktop** — **W/S** or **↑/↓** for speed, **A/D** or **←/→** to steer. Drag to look around and scroll to zoom.
- **Mobile** — Use the left joystick to steer and control speed. Swipe to look around and slide along the right edge to zoom. The buttons beside the joystick change camera, sound the horn and look at the goal.
- **Keys** — **C** camera (chase, bridge, cinematic) · **T** (hold) look at the current goal · **K** horn · **P** or **Esc** pause · **R** reset the view · **M** mute · **E** rare encounters · **L** lightning · **F** fullscreen · **H** help · **Space** freeze.
- **Rare encounters** — Open **Settings → Rare encounters** in the top-left corner or press **E** to toggle whales, jellyfish, underwater ruins, and rogue waves together. Missions decide this for themselves.

## Settings

Language (Bahasa Indonesia or English), graphics quality, volume, interface sounds, camera view and horizon levelling, camera shake, vibration, FPS counter, radar, lightning flashes, and rare encounters. Settings are stored in your browser.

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
