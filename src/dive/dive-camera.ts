// The camera under water (13-0): it turns round the boat and zooms, and it tilts down when the sea floor is close, so
// that the reef is in the picture. Pure: no DOM and no three.js, so it is tested with plain numbers.
import { clamp, damp } from '../simulation/math.ts'

/** Distance from the boat, metres: closest, farthest and the old fixed view (11 m behind, 5.4 m up). */
export const diveRange = { min: 6, max: 25, start: Math.hypot(11, 5.4) }
const baseElevation = Math.atan2(5.4, 11)
const zoomSpan = Math.log(diveRange.max / diveRange.min)
/** The view tilts down this far (radians, about 25 degrees) when the floor is within `tiltNear`. */
export const maxTilt = 0.43
export const tiltFar = 25
export const tiltNear = 10

/** How far the view should tilt down for a floor `gap` metres under the boat: 0 beyond 25 m, full within 10 m. */
export function tiltFor(gap: number) {
  const t = clamp((tiltFar - gap) / (tiltFar - tiltNear), 0, 1)
  return maxTilt * t * t * (3 - 2 * t)
}

export interface DiveBoat {
  x: number
  y: number
  z: number
  heading: number
}

export interface DivePose {
  eye: { x: number; y: number; z: number }
  look: { x: number; y: number; z: number }
}

export class DiveCamera {
  /** Turn round the boat, radians (0 = straight behind). */
  yaw = 0
  /** Extra lift of the camera over the old view, radians (positive = higher, looking down more steeply). */
  pitch = 0
  range = diveRange.start
  /** The automatic tilt towards the floor, damped. */
  tilt = 0
  /** True while a mode holds the camera still (the biota camera): the zoom slider is dimmed then. */
  locked = false

  pan(dx: number, dy: number) {
    this.yaw = clamp(this.yaw - dx * 0.0047, -Math.PI, Math.PI)
    this.pitch = clamp(this.pitch + dy * 0.0038, -0.45, 0.9)
  }

  /** A positive delta moves the camera away. */
  zoom(delta: number) {
    this.range = clamp(this.range * Math.exp(clamp(delta, -1, 1)), diveRange.min, diveRange.max)
  }

  /** 0 = farthest, 1 = closest, like the surface ruler. */
  get zoomRatio() {
    return Math.log(diveRange.max / this.range) / zoomSpan
  }

  set zoomRatio(value: number) {
    this.range = clamp(diveRange.max * Math.exp(-clamp(value, 0, 1) * zoomSpan), diveRange.min, diveRange.max)
  }

  /** 13A: the "look down" button: the camera rises to a 45 degree view of the boat and the floor below it. */
  lookDown() {
    this.yaw = 0
    this.pitch = Math.PI / 4 - baseElevation
  }

  reset() {
    this.yaw = 0
    this.pitch = 0
    this.range = diveRange.start
  }

  /** `gap` is the distance from the boat down to the floor; Infinity when there is none in range. */
  update(dt: number, gap: number) {
    this.tilt = damp(this.tilt, tiltFor(gap), 3, dt)
  }

  /**
   * Where the camera is and what it looks at. `floorAt` (depth of the floor, metres) keeps the eye above the sea floor
   * and under the surface.
   */
  pose(d: DiveBoat, floorAt?: (x: number, z: number) => number): DivePose {
    const h = d.heading + this.yaw
    const elevation = clamp(baseElevation + this.pitch, -0.1, 1.35)
    const ground = this.range * Math.cos(elevation)
    let ex = d.x - Math.sin(h) * ground
    let ez = d.z + Math.cos(h) * ground
    let ey = d.y + this.range * Math.sin(elevation)
    ey = Math.min(-0.7, ey)
    if (floorAt) ey = Math.max(ey, -floorAt(ex, ez) + 0.8)
    // Look a little ahead of the boat, less when the camera has gone round to the side.
    const ahead = 9 * (this.range / diveRange.start) * Math.max(0, Math.cos(this.yaw))
    const lx = d.x + Math.sin(d.heading) * ahead
    const lz = d.z - Math.cos(d.heading) * ahead
    const run = Math.max(4, Math.hypot(lx - ex, lz - ez))
    const ly = d.y + 1.8 - run * Math.tan(this.tilt)
    return { eye: { x: ex, y: ey, z: ez }, look: { x: lx, y: ly, z: lz } }
  }
}
