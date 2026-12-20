import { touchControls } from './touch.ts'
import { clamp } from './math.ts'
import type { CameraRig } from './cameras.ts'
import type { Helm } from './vessel.ts'
import { Lever, leverHelm, notchCount, type ThrottleMode } from './throttle.ts'
import { diveHelm, type DiveHelm } from '../dive/dive.ts'
import type { StormAudio } from '../atmosphere/audio.ts'
import type { Lightning } from '../atmosphere/lightning.ts'
import type { SettingsStore } from '../game/settings.ts'
import { Help } from '../ui/help.ts'
import { modalOpen, onModalOpen } from '../ui/layout.ts'
import { t } from '../ui/strings.ts'
import { notify } from '../ui/toast.ts'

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
  /** 13A: Space, the gamepad's A, or the big button: do what the main action is right now. */
  action(): void
  /** 13A: Tab (touch layout) or the gamepad's B: open or close the drawer of labelled buttons. */
  drawer(): void
  /** 13A: the throttle lever moved to another notch (key, gamepad or finger): click, buzz, refresh the HUD. */
  notch(): void
}

const dead = (v: number) => (Math.abs(v) < 0.2 ? 0 : (v - Math.sign(v) * 0.2) / 0.8)

type Pointer = { x: number; y: number }

export class Controls {
  readonly helm: Helm = { thrust: 0, turn: 0 }
  // 13A: the throttle levers stay at their notch. Engine and sail each keep their own; the dive one starts slow.
  private readonly levers: Record<ThrottleMode, Lever> = { engine: new Lever('engine'), sail: new Lever('sail'), dive: new Lever('dive') }
  private mode: ThrottleMode = 'engine'
  private lastSample = 0
  private padSeen = false
  private padHeld = new Set<number>()
  private pad = { steer: 0, vertical: 0 }
  private readonly hooks: ControlHooks
  private readonly keys = new Set<string>()
  private readonly fingers = new Map<number, Pointer>()
  private readonly touch?: ReturnType<typeof touchControls>
  private hidden = false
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
    this.hooks = hooks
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
      this.touch = touchControls(camera, () => sound.unlock(), wake, {
        style: () => this.style,
        holdSpeed: () => this.store.value.holdSpeed,
        steerHold: () => this.store.value.steerHold,
        lever: { state: () => this.leverView(), set: (n: number) => this.setNotch(n), tap: (d: number) => this.stepLever(d) },
        action: () => hooks.action(),
        drawer: () => hooks.drawer(),
        lookDown: () => camera.lookDown(),
      })
      this.touch.applySettings(this.store.value)
      this.store.on((value, changed) => {
        if (changed.some((k) => ['controlStyle', 'leftHanded', 'touchSize', 'controlOpacity'].includes(k))) this.touch?.applySettings(value)
        if (changed.includes('lang')) this.touch?.relabel()
      })
    }
    window.addEventListener('gamepadconnected', () => (this.padSeen = true))
    window.addEventListener('gamepaddisconnected', () => (this.padSeen = (navigator.getGamepads?.() ?? []).some(Boolean)))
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
      // 13B: in photo mode the keyboard belongs to the camera and the shutter bar.
      if (this.shotMode) return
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
          'BracketLeft',
          'BracketRight',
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
      // 13A: with the lever, W and S (or the arrows) move it one notch per press; under water they climb and descend.
      if (this.style === 'lever' && this.mode !== 'dive') {
        if (key === 'KeyW' || key === 'ArrowUp') this.stepLever(1)
        else if (key === 'KeyS' || key === 'ArrowDown') this.stepLever(-1)
      }
      switch (key) {
        case 'BracketRight':
          this.stepLever(1)
          break
        case 'BracketLeft':
          this.stepLever(-1)
          break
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
          hooks.action()
          break
      }
    })
    // Tab opens the drawer of labelled buttons, but only where there is a drawer (the touch layout).
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Tab' || event.shiftKey || !this.touch || this.style !== 'lever' || this.help.isOpen || modalOpen()) return
      event.preventDefault()
      hooks.drawer()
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

  /** Sound is silenced by pause and a hidden tab, but not by a quiz card. */
  get soundPaused() {
    return this.hidden || this.frozen
  }
  /** 13B: photo mode. The sea stands still, the camera stays free. */
  shotMode = false
  get paused() {
    return this.soundPaused || this.quizOpen || this.shotMode
  }
  get needsDraw() {
    return !this.paused || this.shotMode || performance.now() < this.drawUntil
  }

  /** The control style in use: the lever and rudder (default) or the classic joystick. */
  get style() {
    return this.store.value.controlStyle
  }

  /** What drives the boat now: the engine, the sail (opening), or the dive speed lever. */
  setDriveMode(mode: ThrottleMode) {
    if (mode === this.mode) return
    this.mode = mode
    this.touch?.setMode(mode)
  }

  get driveMode() {
    return this.mode
  }

  private get lever() {
    return this.levers[this.mode]
  }

  /** The lever as the screen shows it. */
  leverView() {
    return { mode: this.mode, notch: this.lever.notch, count: notchCount(this.mode) }
  }

  setNotch(notch: number) {
    const lever = this.lever
    const before = lever.notch
    lever.notch = Math.max(0, Math.min(lever.count - 1, Math.round(notch)))
    if (lever.notch !== before) {
      this.touch?.refreshLever()
      this.hooks.notch()
    }
  }

  stepLever(direction: number) {
    const before = this.lever.notch
    this.lever.step(direction)
    if (this.lever.notch !== before) {
      this.touch?.refreshLever()
      this.hooks.notch()
    }
  }

  /** A new mission, or a new dive: the levers go back to their starting notches. */
  resetLevers(which: ThrottleMode | 'all' = 'all') {
    for (const mode of ['engine', 'sail', 'dive'] as const) {
      if (which === 'all' || which === mode) this.levers[mode] = new Lever(mode)
    }
    this.touch?.refreshLever()
  }

  /** The big button: its icon and label (touch layout). */
  setAction(view: Parameters<NonNullable<typeof this.touch>['setAction']>[0]) {
    this.touch?.setAction(view)
  }
  setSpeedText(text: string) {
    this.touch?.setSpeedText(text)
  }
  toggleDrawer() {
    this.touch?.toggleDrawer()
  }

  /** The gamepad, once a frame: stick, triggers and buttons. Nothing happens without one. */
  poll() {
    if (!this.padSeen || !navigator.getGamepads) return
    const pad = [...navigator.getGamepads()].find((p) => p?.connected)
    if (!pad) {
      this.pad.steer = this.pad.vertical = 0
      return
    }
    this.pad.steer = dead(pad.axes[0] ?? 0)
    this.pad.vertical = -dead(pad.axes[1] ?? 0)
    const edge = (index: number, run: () => void) => {
      const down = Boolean(pad.buttons[index]?.pressed)
      if (down && !this.padHeld.has(index)) run()
      if (down) this.padHeld.add(index)
      else this.padHeld.delete(index)
    }
    if (this.style === 'lever') {
      edge(7, () => this.stepLever(1))
      edge(6, () => this.stepLever(-1))
    }
    edge(0, () => this.hooks.action())
    edge(1, () => this.hooks.drawer())
    edge(9, () => this.hooks.togglePause())
  }

  private elapsed() {
    const now = performance.now()
    const dt = this.lastSample ? Math.min(0.1, Math.max(0, (now - this.lastSample) / 1000)) : 0
    this.lastSample = now
    return dt
  }

  /** The helm for the surface. With the lever, the boat keeps the lever's notch and stops only at Stop (13A). */
  sample() {
    const dt = this.elapsed()
    if (this.inputLocked || this.quizOpen) {
      this.helm.thrust = this.helm.turn = 0
      this.helm.manual = false
      return this.helm
    }
    const held = (key: string, arrow: string) => Number(this.keys.has(key) || this.keys.has(arrow))
    const sideways = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
    if (this.style === 'lever') {
      const steer = clamp(sideways + (this.touch?.steer(dt) ?? 0) + this.pad.steer, -1, 1)
      Object.assign(this.helm, leverHelm(this.lever.notch, steer, this.mode === 'sail' ? 'sail' : 'engine'))
      return this.helm
    }
    this.helm.manual = false
    this.helm.thrust = clamp(held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') + (this.touch?.helm.thrust ?? 0), -1, 1)
    this.helm.turn = clamp(sideways + (this.touch?.helm.turn ?? 0) + this.pad.steer, -1, 1)
    return this.helm
  }

  /**
   * The helm under water. With the lever: a two-way stick (sideways turns, up climbs, down descends, released holds the
   * depth) and the speed lever alone sets the pace. The classic joystick keeps the old automatic pace.
   * `controls.helm` is kept in step for the scene (turn and climb).
   */
  sampleDive(): DiveHelm {
    const dt = this.elapsed()
    if (this.inputLocked || this.quizOpen) {
      this.helm.thrust = this.helm.turn = 0
      return { thrust: 0, turn: 0, forward: 0 }
    }
    const held = (key: string, arrow: string) => Number(this.keys.has(key) || this.keys.has(arrow))
    const sideways = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
    const upDown = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown')
    if (this.style === 'lever') {
      const pad = this.touch?.diveStick(dt) ?? { x: 0, y: 0 }
      const command = diveHelm({ x: sideways + pad.x + this.pad.steer, y: upDown + pad.y + this.pad.vertical }, this.levers.dive.notch)
      this.helm.thrust = command.vertical
      this.helm.turn = command.turn
      return command
    }
    const command = {
      thrust: clamp(upDown + (this.touch?.helm.thrust ?? 0) + this.pad.vertical, -1, 1),
      turn: clamp(sideways + (this.touch?.helm.turn ?? 0) + this.pad.steer, -1, 1),
    }
    this.helm.thrust = command.thrust
    this.helm.turn = command.turn
    return command
  }
}
