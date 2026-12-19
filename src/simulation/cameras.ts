import { Euler, Quaternion, Vector3 } from 'three'
import { Chase } from './camera.ts'
import { clamp, damp } from './math.ts'
import type { Sea } from '../ocean/spectrum.ts'
import type { Vessel } from './vessel.ts'
import { boatRig, type BoatDesign } from '../boat/design.ts'
import type { DiveCamera } from '../dive/dive-camera.ts'

export type CameraMode = 'chase' | 'bridge' | 'cinematic'
export const cameraModes: CameraMode[] = ['chase', 'bridge', 'cinematic']

export function nextMode(mode: CameraMode): CameraMode {
  return cameraModes[(cameraModes.indexOf(mode) + 1) % cameraModes.length]
}

// Eye at the front of the wheelhouse, in the boat's frame (bow towards -Z). The
// wheelhouse is a solid shell without an interior, so the eye sits just ahead of
// the windscreen (z = -3.17), at window height, looking out over the foredeck.
export const bridgeEye = boatRig.storm.bridgeEye
const lookLimit = { yaw: (110 * Math.PI) / 180, pitch: (35 * Math.PI) / 180 }
const cineRange = { min: 0.35, max: 1.45 }
const blendTime = 0.6
const returnAfter = 2
const shakeMeters = 0.25
const shakeRadians = (1.2 * Math.PI) / 180

/**
 * Slow, bounded wobble that grows with the hull's impact (0..1+). Three
 * incommensurate sines per axis make it look random without any random state,
 * so it is repeatable and testable. Every value stays within +-1.
 */
export function shakeNoise(t: number, seed: number) {
  return (Math.sin(t * 23.1 + seed) + Math.sin(t * 37.7 + seed * 2.3) * 0.6 + Math.sin(t * 11.3 + seed * 4.1) * 0.4) / 2
}
export function shakeAmount(impact: number) {
  return clamp(impact, 0, 1)
}

/**
 * One camera, three viewpoints. The `Chase` camera stays the single
 * PerspectiveCamera of the game, so the renderer, spray, depth and sound need
 * no changes. This class forwards the controls to whichever view is active and
 * blends between views.
 */
export class CameraRig {
  readonly chase = new Chase()
  readonly camera = this.chase.camera
  mode: CameraMode = 'chase'
  /** Keep the horizon calmer in the bridge view by damping most of the roll. */
  stabilize = true
  /** Shake the view on heavy impacts (settings, off with reduced motion). */
  shake = true
  /** Switch instantly instead of blending (reduced motion). */
  instant = false
  private menu = false
  private clock = 0
  private aspect = 1
  private lookYaw = 0
  private lookPitch = 0
  private idle = 0
  private fov = 62
  private chaseFov = 44
  private focusBearing: number | null = null
  private blend = 1
  private readonly from = { position: new Vector3(), quaternion: new Quaternion(), fov: 44, near: 0.11 }
  private readonly euler = new Euler(0, 0, 0, 'YXZ')
  private readonly turn = new Quaternion()
  private readonly body = new Quaternion()
  /** Which boat the Bridge view sits on. */
  design: BoatDesign = 'pinisi'
  private readonly eye = new Vector3()
  /** 13-0: set while the boat is under water. Drag, zoom and reset then act on this camera instead of the surface one. */
  dive: DiveCamera | null = null
  /** 13-0: the Cinematic view breathes the distance by itself; the zoom scales that distance (0.35 close ... 1.45 far). */
  private cineScale = 1

  /** False in a mode where the zoom does nothing (the biota camera under water): the slider is dimmed then. */
  get zoomAvailable() {
    return !this.dive?.locked
  }

  /** The view in use: menus always get the slow orbit. */
  get effective(): CameraMode {
    return this.menu ? 'cinematic' : this.mode
  }

  private begin() {
    // Remember where the camera is, to blend away from it.
    const { camera, from } = this
    from.position.copy(camera.position)
    from.quaternion.copy(camera.quaternion)
    from.fov = camera.fov
    from.near = camera.near
    this.blend = this.instant ? 1 : 0
  }

  private sync() {
    this.chase.cinematic(this.effective === 'cinematic')
  }

  setMode(mode: CameraMode) {
    if (mode === this.mode) return
    this.begin()
    this.mode = mode
    this.lookYaw = this.lookPitch = 0
    this.sync()
  }

  cycle() {
    this.setMode(nextMode(this.mode))
    return this.mode
  }

  /** Menus, the mission list and results show the slow orbit whatever the view. */
  cinematic(on: boolean) {
    if (on === this.menu) return
    this.begin()
    this.menu = on
    this.sync()
  }

  resize(aspect: number) {
    this.aspect = aspect
    this.chase.resize(aspect)
    this.chaseFov = this.camera.fov
  }

  pan(dx: number, dy: number) {
    if (this.dive) {
      if (!this.dive.locked) this.dive.pan(dx, dy)
      return
    }
    if (this.effective === 'bridge') {
      this.idle = 0
      this.focusBearing = null
      this.lookYaw = clamp(this.lookYaw - dx * 0.0047, -lookLimit.yaw, lookLimit.yaw)
      this.lookPitch = clamp(this.lookPitch + dy * 0.0038, -lookLimit.pitch, lookLimit.pitch)
    } else this.chase.pan(dx, dy)
  }

  // Bridge zoom is the field of view, 40° (close) to 75° (wide); the ruler reads 1 when close.
  get zoomRatio() {
    if (this.dive) return this.dive.zoomRatio
    if (this.effective === 'cinematic') return Math.log(cineRange.max / this.cineScale) / Math.log(cineRange.max / cineRange.min)
    return this.effective === 'bridge' ? (75 - this.fov) / 35 : this.chase.zoomRatio
  }

  set zoomRatio(value: number) {
    if (this.dive) {
      if (!this.dive.locked) this.dive.zoomRatio = value
    } else if (this.effective === 'cinematic') this.cineScale = cineRange.max * Math.exp(-clamp(value, 0, 1) * Math.log(cineRange.max / cineRange.min))
    else if (this.effective === 'bridge') this.fov = 75 - clamp(value, 0, 1) * 35
    else this.chase.zoomRatio = value
  }

  zoom(delta: number) {
    // A positive delta moves the camera away: widen the view.
    if (this.dive) {
      if (!this.dive.locked) this.dive.zoom(delta)
    } else if (this.effective === 'cinematic') this.cineScale = clamp(this.cineScale * Math.exp(clamp(delta, -1, 1)), cineRange.min, cineRange.max)
    else if (this.effective === 'bridge') this.fov = clamp(this.fov * Math.exp(clamp(delta, -1, 1) * 0.5), 40, 75)
    else this.chase.zoom(delta)
  }

  /** 13A: under water, tilt the camera 45 degrees down to the floor. */
  lookDown() {
    if (this.dive && !this.dive.locked) this.dive.lookDown()
  }

  reset() {
    this.focusBearing = null
    if (this.dive) {
      this.dive.reset()
      return
    }
    this.cineScale = 1
    if (this.effective === 'bridge') {
      this.lookYaw = this.lookPitch = 0
      this.fov = 62
    } else this.chase.reset()
  }

  /** Look along a bearing while held (e.g. at the goal); null lets go. */
  focus(bearing: number | null) {
    this.focusBearing = this.effective === 'bridge' ? bearing : null
    if (this.effective !== 'bridge') this.chase.focus(bearing)
    else this.chase.focus(null)
    if (bearing !== null) this.idle = 0
  }

  get focused() {
    return this.effective === 'bridge' ? this.focusBearing !== null : this.chase.focused
  }

  update(boat: Vessel, sea: Sea, dt: number) {
    this.clock += dt
    const mode = this.effective
    if (mode === 'bridge') this.bridge(boat, dt)
    else {
      if (mode === 'cinematic') {
        // Drift between 30 and 45 m from the boat, unhurried.
        const range = (37.5 + 7.5 * Math.sin(this.clock * 0.13)) * this.cineScale
        this.chase.cinematicRange(range)
      }
      this.chase.update(boat, sea, dt)
      this.restoreLens()
    }
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / blendTime)
      const e = this.blend * this.blend * (3 - 2 * this.blend)
      const { camera, from } = this
      camera.position.lerpVectors(from.position, camera.position, e)
      camera.quaternion.slerpQuaternions(from.quaternion, camera.quaternion, e)
      camera.fov = from.fov + (camera.fov - from.fov) * e
      camera.updateProjectionMatrix()
    }
    const amount = this.shake ? shakeAmount(boat.impact) : 0
    if (amount > 0.02) {
      const c = this.clock
      const { camera } = this
      camera.position.x += shakeNoise(c, 1) * shakeMeters * amount
      camera.position.y += shakeNoise(c, 2) * shakeMeters * amount
      camera.position.z += shakeNoise(c, 3) * shakeMeters * amount
      this.turn.setFromEuler(
        this.euler.set(shakeNoise(c, 4) * shakeRadians * amount, shakeNoise(c, 5) * shakeRadians * amount, shakeNoise(c, 6) * shakeRadians * amount),
      )
      camera.quaternion.multiply(this.turn)
    }
  }

  private restoreLens() {
    const { camera } = this
    if (camera.near !== 0.11 || camera.fov !== this.chaseFov) {
      camera.near = 0.11
      camera.fov = this.chaseFov
      camera.updateProjectionMatrix()
    }
  }

  private bridge(boat: Vessel, dt: number) {
    const { camera } = this
    if (this.focusBearing !== null)
      this.lookYaw = clamp(
        Math.atan2(Math.sin(this.focusBearing - boat.heading), Math.cos(this.focusBearing - boat.heading)),
        -lookLimit.yaw,
        lookLimit.yaw,
      )
    else {
      this.idle += dt
      if (this.idle > returnAfter) {
        this.lookYaw = damp(this.lookYaw, 0, 1.6, dt)
        this.lookPitch = damp(this.lookPitch, 0, 1.6, dt)
      }
    }
    // The boat's attitude, with part of the roll taken out if asked.
    const roll = this.stabilize ? boat.roll * 0.4 : boat.roll
    this.body.setFromEuler(this.euler.set(boat.pitch, -boat.heading, roll))
    const eye = boatRig[this.design].bridgeEye
    this.eye.set(eye.x, eye.y, eye.z).applyQuaternion(this.body).add(boat.position)
    camera.position.copy(this.eye)
    // Looking left or right turns about the boat's up axis, up or down about its beam.
    this.turn.setFromEuler(this.euler.set(this.lookPitch, -this.lookYaw, 0))
    camera.quaternion.copy(this.body).multiply(this.turn)
    const wide = clamp((1.45 - this.aspect) * 31 * 0.7, 0, 34)
    camera.fov = clamp(this.fov + wide, 40, 90)
    camera.near = 0.05
    camera.updateProjectionMatrix()
  }
}
