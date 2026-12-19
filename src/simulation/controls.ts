import { touchControls } from './touch.ts'
import { clamp } from './math.ts'
import type { CameraRig } from './cameras.ts'
import type { Helm } from './vessel.ts'
import type { StormAudio } from '../atmosphere/audio.ts'
import type { Lightning } from '../atmosphere/lightning.ts'
import type { SettingsStore } from '../game/settings.ts'
import { Help } from '../ui/help.ts'
import { modalOpen, onModalOpen } from '../ui/layout.ts'
import { t } from '../ui/strings.ts'
import { notify, toast } from '../ui/toast.ts'

export { notify }
/** `?event=on|off` wins for this visit; otherwise the saved choice. */
export function initialEncounters(options: URLSearchParams, saved: boolean) {
  const override = options.get('event')
  if (override === 'off' || override === 'on') return override === 'on'
  return saved
}

export interface ControlHooks {
  /** Esc / P / the menu button: pause, resume or go back one screen. */
  togglePause(): void
  openSettings(): void
  /** K or the horn button. */
  horn(): void
  /** C or the camera button. */
  cycleCamera(): void
  /** Q or the Dive / Surface button. */
  toggleDive(): void
  /** X or the Sail / Engine button. */
  togglePower(): void
  /** N or the Sonar button. */
  sonar(): void
  /** G or the Photo button: biota camera mode (12C4). */
  photo(): void
  /** V: take the picture. */
  shutter(): void
  /** B or the Boost button: use a stored power (12D3). */
  boost(): void
}

type Pointer = { x: number; y: number }

export class Controls {
  readonly helm: Helm = { thrust: 0, turn: 0 }
  private readonly keys = new Set<string>()
  private readonly fingers = new Map<number, Pointer>()
  private readonly touch?: ReturnType<typeof touchControls>
  private hidden = false
  private stopped = false
  private drawUntil = 0
  private lastCursor = 0

  // 13-0: whenever a menu, the pause or a question card takes over, every finger is let go, so that nothing stays held.
  private lockedFlag = false
  private frozenFlag = false
  private quizFlag = false

  /** True while a menu is up: the boat ignores the helm and cruises. */
  get inputLocked() {
    return this.lockedFlag
  }
  set inputLocked(on: boolean) {
    if (on && !this.lockedFlag) this.clear()
    this.lockedFlag = on
  }
  /** True while the pause menu holds the simulation still. */
  get frozen() {
    return this.frozenFlag
  }
  set frozen(on: boolean) {
    if (on && !this.frozenFlag) this.clear()
    this.frozenFlag = on
  }
  /** True while a quiz card is up: the sea stands still, but sound keeps playing so the cues are heard. */
  get quizOpen() {
    return this.quizFlag
  }
  set quizOpen(on: boolean) {
    if (on && !this.quizFlag) this.clear()
    this.quizFlag = on
  }
  readonly help: Help

  get encounters() {
    return this.store.value.encounters
  }

  /** True when the on-screen joystick and zoom slider are in use. */
  /** True while a key is down (for hold-to-use keys such as T). */
  isHeld(code: string) {
    return this.keys.has(code)
  }

  get touchActive() {
    return Boolean(this.touch)
  }

  /** What the on-screen joystick holds right now (null without a touch screen). For tests. */
  get touchHelm() {
    return this.touch ? { ...this.touch.helm } : null
  }

  constructor(
    canvas: HTMLCanvasElement,
    camera: CameraRig,
    sound: StormAudio,
    storm: Lightning,
    private readonly store: SettingsStore,
    hooks: ControlHooks,
  ) {
    const wake = () => {
      this.drawUntil = performance.now() + 690
      canvas.classList.remove('idle')
      clearTimeout(this.lastCursor)
      this.lastCursor = window.setTimeout(() => canvas.classList.add('idle'), 2000)
    }
    this.help = new Help(canvas, document.getElementById('help-button')!)
    const changed = () => {
      wake()
      if (!modalOpen()) notify(t(this.encounters ? 'encounters.on' : 'encounters.off'))
    }
    document.getElementById('menu-button')!.addEventListener('click', () => hooks.togglePause())
    document.getElementById('settings-button')!.addEventListener('click', () => hooks.openSettings())
    wake()
    if (
      matchMedia('(pointer: coarse)').matches ||
      new URLSearchParams(location.search).get('controls') === 'touch'
    ) {
      this.touch = touchControls(camera, () => sound.unlock(), wake)
    }
    const resetCamera = () => {
      camera.reset()
      this.touch?.sync()
    }
    const clear = () => this.clear()
    onModalOpen(clear)
    document.addEventListener('visibilitychange', () => {
      this.hidden = document.hidden
      clear()
      sound.pause(this.soundPaused)
      wake()
    })
    window.addEventListener('blur', clear)
    window.addEventListener('resize', wake)
    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const key = event.code
      // The help dialog handles its own keys; the boat ignores the keyboard meanwhile.
      if (this.help.isOpen) {
        if (key !== 'Tab') event.preventDefault()
        if (key === 'KeyH' || key === 'Escape') this.help.toggle(false)
        return
      }
      // Esc and P belong to the menu. With the pointer locked the browser has
      // already used Esc to release it.
      if (key === 'Escape' || key === 'KeyP') {
        if (document.pointerLockElement || event.repeat) return
        event.preventDefault()
        hooks.togglePause()
        return
      }
      if (modalOpen()) return
      if (
        ![
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'KeyR',
          'KeyF',
          'KeyH',
          'KeyE',
          'KeyL',
          'KeyM',
          'KeyK',
          'KeyT',
          'KeyC',
          'KeyQ',
          'KeyX',
          'KeyN',
          'KeyG',
          'KeyV',
          'KeyB',
          'KeyP',
          'Space',
          'ArrowUp',
          'ArrowLeft',
          'ArrowRight',
          'ArrowDown',
          'Escape',
        ].includes(key)
      )
        return
      if (key !== 'Escape') event.preventDefault()
      this.keys.add(key)
      if (event.repeat) return
      wake()
      if (key !== 'KeyM' && key !== 'Escape' && key !== 'KeyE') sound.unlock()
      switch (key) {
        case 'KeyE':
          this.store.set({ encounters: !this.encounters })
          changed()
          break
        case 'KeyH':
          this.help.toggle(true)
          break
        case 'KeyF':
          if (document.fullscreenElement) void document.exitFullscreen()
          else if (document.fullscreenEnabled)
            void document.documentElement
              .requestFullscreen()
              .catch(() => notify(t('fullscreen.unavailable')))
          else notify(t('fullscreen.browser'))
          break
        case 'KeyR':
          resetCamera()
          break
        case 'KeyK':
          hooks.horn()
          break
        case 'KeyC':
          hooks.cycleCamera()
          break
        case 'KeyQ':
          hooks.toggleDive()
          break
        case 'KeyX':
          hooks.togglePower()
          break
        case 'KeyN':
          hooks.sonar()
          break
        case 'KeyG':
          hooks.photo()
          break
        case 'KeyV':
          hooks.shutter()
          break
        case 'KeyB':
          hooks.boost()
          break
        case 'KeyM':
          notify(t(sound.toggle() ? 'sound.on' : 'sound.off'))
          break
        case 'KeyL':
          storm.enabled = !storm.enabled
          this.store.set({ lightning: storm.enabled })
          notify(t(storm.enabled ? 'lightning.on' : 'lightning.off'))
          break
        case 'Space':
          this.stopped = !this.stopped
          sound.pause(this.soundPaused)
          if (this.stopped) toast.push({ id: 'pause', text: t('paused'), duration: 0 })
          else toast.dismiss('pause')
          break
      }
    })
    window.addEventListener('keyup', (event) => this.keys.delete(event.code))
    canvas.addEventListener('pointerdown', (e) => {
      wake()
      sound.unlock()
      canvas.focus({ preventScroll: true })
      if (document.pointerLockElement === canvas) return
      // A finger whose pointerup never came (it was lifted over a card, say) must not count as a second finger.
      for (const id of this.fingers.keys()) if (!canvas.hasPointerCapture(id)) this.fingers.delete(id)
      canvas.setPointerCapture(e.pointerId)
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    })
    canvas.addEventListener('pointermove', (e) => {
      wake()
      if (document.pointerLockElement === canvas) {
        this.pan(camera, e.movementX, e.movementY)
        return
      }
      const p = this.fingers.get(e.pointerId)
      if (!p) return
      const x = e.clientX,
        y = e.clientY
      if (this.fingers.size >= 2) {
        // A pinch is the two newest fingers on the canvas. A finger on the joystick is not in this list at all.
        const pair = [...this.fingers.keys()].slice(-2)
        if (pair.includes(e.pointerId)) {
          const other = this.fingers.get(pair[0] === e.pointerId ? pair[1] : pair[0])!
          const old = Math.max(1, Math.hypot(other.x - p.x, other.y - p.y))
          const dist = Math.max(1, Math.hypot(other.x - x, other.y - y))
          this.zoomBy(camera, Math.log(old / dist))
        }
      } else {
        this.pan(camera, x - p.x, y - p.y)
      }
      p.x = x
      p.y = y
    })
    const release = (e: PointerEvent) => {
      this.fingers.delete(e.pointerId)
    }
    canvas.addEventListener('pointerup', release)
    canvas.addEventListener('pointercancel', release)
    canvas.addEventListener('lostpointercapture', release)
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    canvas.addEventListener('dblclick', () => {
      if (document.pointerLockElement) document.exitPointerLock()
      else if (canvas.requestPointerLock) void canvas.requestPointerLock()?.catch(resetCamera)
      else resetCamera()
    })
    canvas.addEventListener(
      'wheel',
      (e) => {
        wake()
        this.zoomBy(camera, e.deltaY * (e.deltaMode === 1 ? 0.037 : 0.00125))
        e.preventDefault()
      },
      { passive: false },
    )
  }

  /** Zoom, or say why not: the biota camera under water has a fixed view. */
  private zoomBy(camera: CameraRig, delta: number) {
    if (!camera.zoomAvailable) {
      if (performance.now() - this.zoomNote > 4000) {
        this.zoomNote = performance.now()
        notify(t('zoom.unavailable'))
      }
      return
    }
    camera.zoom(delta)
    this.touch?.sync()
  }

  private zoomNote = -9999

  /** Let go of every key, finger and joystick. Called when a card, a menu or the photo mode takes over the screen. */
  clear() {
    this.keys.clear()
    this.fingers.clear()
    this.touch?.clear()
  }

  /** Keep the zoom slider in step with the camera, and dim it when the zoom does nothing (13-0). */
  refreshZoom(available: boolean) {
    this.touch?.sync()
    this.touch?.setZoomAvailable(available)
  }

  private pan(camera: CameraRig, dx: number, dy: number) {
    const { sensitivity, invertY } = this.store.value
    camera.pan(dx * sensitivity, dy * sensitivity * (invertY ? -1 : 1))
  }

  /** Draw a few more frames even while paused, e.g. after a menu change. */
  poke() {
    this.drawUntil = performance.now() + 690
  }

  /** Sound is silenced by pause, Space and a hidden tab, but not by a quiz card. */
  get soundPaused() {
    return this.stopped || this.hidden || this.frozen
  }
  get paused() {
    return this.soundPaused || this.quizOpen
  }
  get needsDraw() {
    return !this.paused || performance.now() < this.drawUntil
  }

  sample() {
    if (this.inputLocked || this.quizOpen) {
      this.helm.thrust = this.helm.turn = 0
      return this.helm
    }
    const held = (key: string, arrow: string) => Number(this.keys.has(key) || this.keys.has(arrow))
    this.helm.thrust = clamp(
      held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') + (this.touch?.helm.thrust ?? 0),
      -1,
      1,
    )
    this.helm.turn = clamp(
      held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + (this.touch?.helm.turn ?? 0),
      -1,
      1,
    )
    return this.helm
  }
}
