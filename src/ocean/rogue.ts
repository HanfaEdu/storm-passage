import { randomStream, smooth, TAU } from '../simulation/math.ts'

// The nearest front in a long, travelling train of exceptional swells.
// Course and speed of the boat determine if and when it intercepts a crest.
export class RogueWave {
  x = 0
  z = 0
  nx = 0
  nz = -1
  distance = 0
  amplitude = 0
  phase = 0
  private spacing = 6350
  private seed = 0
  private leading = 0
  private current = NaN
  private peak = 0
  private offset = 0
  // A scripted wave (missions) replaces the natural train until released.
  private forced = false
  private forcedPeak = 0
  private saved?: { x: number; z: number; nx: number; nz: number }

  /**
   * Send one exceptional crest at the point (atX, atZ), arriving `eta` seconds
   * after clock time `now` (the same clock that is passed to `update`). `from`
   * is the compass-style bearing the swell comes from, in the boat's heading
   * convention (0 = towards -Z, clockwise positive).
   */
  trigger(now: number, atX: number, atZ: number, from: number, eta: number, peak = 135) {
    this.saved ??= { x: this.x, z: this.z, nx: this.nx, nz: this.nz }
    this.x = atX
    this.z = atZ
    this.nx = Math.sin(from)
    this.nz = -Math.cos(from)
    this.leading = 29 * (now + eta)
    this.forced = true
    this.forcedPeak = peak
    this.current = NaN
  }

  /** Give the sea back to its natural train of swells. */
  release() {
    if (!this.forced && !this.saved) return
    if (this.saved) Object.assign(this, this.saved)
    this.saved = undefined
    this.forced = false
    this.current = NaN
    this.amplitude = 0
  }

  get scripted() {
    return this.forced
  }

  /** Signed distance of a point behind the crest line: negative while the crest is still to come. */
  offsetAt(x: number, z: number) {
    return (x - this.x) * this.nx + (z - this.z) * this.nz - this.distance
  }

  setWeather(seed: number) {
    const rand = randomStream(seed)
    const angle = rand() * TAU
    this.nx = Math.sin(angle)
    this.nz = -Math.cos(angle)
    this.x = rand() * 800 - 400
    this.z = rand() * 800 - 400
    this.spacing = 4800 + rand() * 3450
    this.leading = this.spacing * (0.24 + 0.52 * rand())
    this.seed = seed
    this.current = NaN
  }

  update(t: number, x: number, z: number) {
    const along = (x - this.x) * this.nx + (z - this.z) * this.nz
    const leading = this.leading - 29 * t
    const id = this.forced ? 0 : Math.round((along - leading) / this.spacing)
    if (this.forced && this.current !== 0) {
      this.peak = this.forcedPeak
      this.offset = 0
      this.current = 0
    } else if (!this.forced && id !== this.current) {
      const rand = randomStream(this.seed ^ Math.imul(id, 0x51d7348d))
      this.peak = 121 + 23 * rand()
      // Irregular spacing between packets, bounded so the nearest one only
      // changes when both are beyond the visible range.
      this.offset = this.spacing * (rand() - 0.5) * 0.28
      this.current = id
    }
    this.distance = leading + id * this.spacing + this.offset
    this.phase = t * 0.41
    const d = along - this.distance
    // Distant packets are lost in the storm haze. At sailing distance the
    // profile is identical for every observer and independent of the camera.
    this.amplitude = this.peak * (1 - smooth(710, 1220, Math.abs(d)))
    return 0.13 * (1 - smooth(175, 550, Math.abs(d))) + 0.87 * Math.exp(-((d + 31) ** 2) / 15600)
  }

  bend(s: number) {
    return 12 * Math.sin(0.018 * s + this.phase * 0.4) + 3.6 * Math.sin(0.063 * s - this.phase)
  }

  // Vertical speed of the travelling face, inherited by the thrown spray.
  velocity(x: number, z: number) {
    if (!this.amplitude) return 0
    return (this.height(x + this.nx, z + this.nz) - this.height(x - this.nx, z - this.nz)) * 14.5
  }

  // This profile and its slope are evaluated per vertex in surface.vert.glsl.
  height(x: number, z: number) {
    if (!this.amplitude) return 0
    const dx = x - this.x,
      dz = z - this.z
    const s = dz * this.nx - dx * this.nz
    const d = dx * this.nx + dz * this.nz - this.distance + this.bend(s)
    if (d < -360 || d > 570) return 0
    const ridge =
      0.96 + 0.092 * Math.sin(s * 0.025 - this.phase * 0.55) + 0.029 * Math.sin(s * 0.088 + this.phase)
    const a = d / (d < 0 ? 78 : 136)
    const b = (d + 129) / 59
    const c = (d - 212) / 87
    return (
      this.amplitude * (ridge * Math.exp(-a * a) - 0.122 * Math.exp(-b * b) - 0.054 * Math.exp(-c * c))
    )
  }
}
