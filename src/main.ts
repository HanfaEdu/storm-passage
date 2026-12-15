import { Scene, WebGLRenderer } from 'three'
import { StormAudio } from './atmosphere/audio.ts'
import { Lightning } from './atmosphere/lightning.ts'
import { rain } from './atmosphere/rain.ts'
import { makeSky } from './atmosphere/sky.ts'
import { Spray } from './atmosphere/spray.ts'
import { makeBoat } from './boat/boat.ts'
import { Depth } from './depth/depth.ts'
import { Ocean } from './ocean/grid.ts'
import { Lens } from './render/post.ts'
import { loadMaps, placeLights, worldUniforms } from './render/world.ts'
import { Chase } from './simulation/camera.ts'
import { Controls, initialEncounters } from './simulation/controls.ts'
import { Encounters } from './simulation/encounters.ts'
import { Vessel } from './simulation/vessel.ts'
import { FpsGuard } from './game/fps-guard.ts'
import { detectDevice, loadSaved, resolveQuality, saveSetting } from './game/quality.ts'
import './ui/hud.css'
import { needsOnboarding, runOnboarding } from './ui/help.ts'
import { applyStrings, initLang } from './ui/strings.ts'
import { toast } from './ui/toast.ts'
import { currentSetting, mountFps, mountQuality } from './ui/quality-panel.ts'
import { t } from './ui/strings.ts'

declare function loadingProgress(percent: number): void
const options = new URLSearchParams(location.search)
initLang(options)
applyStrings()
const loading = document.getElementById('loading')!
const meter = document.getElementById('progress')!
meter.dataset.started = 'true'
meter.textContent = 'Preparing scene'
loadingProgress(100)

function showError(error: unknown) {
  console.error(error)
  meter.hidden = true
  document.getElementById('failure')!.textContent =
    'Unable to start the game. Check that WebGL 2 and hardware acceleration are enabled.'
  document.getElementById('retry')!.hidden = false
}

function reveal() {
  document.getElementById('zone-tl')!.hidden = false
  loading.classList.add('ready')
  loading.setAttribute('aria-hidden', 'true')
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) loading.remove()
  else window.setTimeout(() => loading.remove(), 350)
}

async function launch() {
  const canvas = document.querySelector('canvas')!
  const renderer = new WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  })
  const quality = resolveQuality(loadSaved(), options, detectDevice(renderer))
  // Touch controls depend on the screen; graphics depend only on the chosen quality.
  const hdr =
    quality.hdr &&
    (renderer.extensions.has('EXT_color_buffer_float') ||
      renderer.extensions.has('EXT_color_buffer_half_float'))
  const maps = loadMaps()
  const sound = new StormAudio()
  const world = worldUniforms(await maps)
  const ocean = new Ocean(renderer, world, hdr, quality)
  const depth = new Depth(world, hdr, quality)
  const vessel = new Vessel()
  const boat = makeBoat(world)
  const spray = new Spray(world, quality)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const flashes = !reduced && options.get('lightning') !== 'off'
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]
  const storm = new Lightning(world, flashes, seed ^ 0x243f6a88)
  const events = new Encounters(ocean.sea.rogue, seed, initialEncounters(options))
  const camera = new Chase()
  const post = new Lens(renderer, world, hdr, quality)
  const controls = new Controls(canvas, camera, sound, storm, events.enabled)
  const scene = new Scene()
  // Test hook for scripts/layout-check.mjs; inert unless the URL asks for it.
  if (options.get('debug') === '1') Object.assign(window, { stormPassage: { toast } })
  scene.add(makeSky(world), ocean.mesh, boat.group, spray.group, storm.mesh, rain(world, quality))
  // The frame guard may shrink the budget a little on a struggling device.
  let pixelBudget = quality.pixelBudget
  function resize() {
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight)
    const scale = Math.min(devicePixelRatio, quality.maxDpr, Math.sqrt(pixelBudget / (w * h)))
    post.resize(Math.round(w * scale), Math.round(h * scale))
    camera.resize(w / h)
  }
  window.addEventListener('resize', resize)
  resize()
  mountQuality(currentSetting(options))
  const fpsMeter = mountFps()
  const guard = new FpsGuard(quality.level)
  const startTime = 2.3
  let time = startTime
  let last = 0
  // Enter the scene already under way. Integrate the actual hull and spray
  // through the preceding trough so there is no burst of particles at startup.
  vessel.position.set(-57, 0, -9.12)
  events.update(0, vessel.position)
  for (let i = 6; i > 0; i--) ocean.sea.update(startTime - 0.6 - i * 0.18, 0.18)
  for (let i = 11; i >= 0; i--) {
    const t = startTime - i * 0.05
    ocean.sea.update(t, 0.05)
    vessel.step(0.05, ocean.sea, controls.helm)
    camera.update(vessel, ocean.sea, 0.05)
    spray.update(vessel, ocean.sea, camera.camera.position, t, 0.05)
  }
  function watchFrames(real: number) {
    const verdict = guard.sample(real, !controls.paused)
    if (verdict === 'suggest-lower')
      toast.push({
        id: 'quality',
        kind: 'warn',
        text: t('quality.heavy'),
        duration: 12000,
        action: {
          label: t('quality.lower'),
          run: () => {
            saveSetting('low')
            location.reload()
          },
        },
      })
    else if (verdict === 'shrink') {
      pixelBudget *= 0.85
      resize()
    }
  }
  function tick(ms: number) {
    const first = last === 0
    const delta = first ? 1 / 60 : Math.max(0, Math.min(0.067, (ms - last) * 0.001))
    const real = (ms - last) * 0.001
    last = ms
    if (first || controls.needsDraw) {
      fpsMeter.frame(ms)
      if (!first) watchFrames(real)
      const dt = controls.paused ? 0 : delta
      const changed = controls.encounters !== events.enabled
      if (first || dt > 0 || changed) {
        time += dt
        world.uTime.value = time
        const hadWave = ocean.sea.rogue.amplitude > 0
        if (changed) events.setEnabled(controls.encounters)
        events.update(time - startTime, vessel.position)
        if (changed && (hadWave || ocean.sea.rogue.amplitude > 0)) spray.resetSurface()
        if (first || dt > 0) {
          ocean.sea.update(time, dt)
          vessel.step(dt, ocean.sea, controls.sample())
        } else {
          // Rebase a paused hull without advancing the clock or helm.
          vessel.followWave(ocean.sea)
        }
        boat.update(vessel, time, renderer)
        placeLights(world, vessel)
        ocean.upload(renderer, vessel, time)
        world.uStorm.value = ocean.sea.surge
      }
      camera.update(vessel, ocean.sea, delta)
      const thunder = storm.update(
        time - startTime,
        camera.camera.position,
        vessel.position,
        events.enabled,
      )
      if (dt > 0) {
        spray.update(vessel, ocean.sea, camera.camera.position, time, dt)
        sound.update(
          time,
          vessel,
          ocean.sea.surge,
          thunder,
          camera.camera,
          storm.mesh.position,
          events,
          storm.pressure,
        )
      }
      depth.render(renderer, camera.camera, events, storm.reveal)
      post.render(scene, camera.camera, dt)
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame((ms) => {
    try {
      tick(ms)
      reveal()
      if (controls.touchActive && needsOnboarding(options)) runOnboarding(() => canvas.focus())
    } catch (error) {
      showError(error)
    }
  })
}
launch().catch(showError)
