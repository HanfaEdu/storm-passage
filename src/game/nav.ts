// Pure helpers for the navigation HUD: compass, on-screen goal marker, radar,
// speed and hull tones. No DOM, so they can be tested directly.
const DEG = 180 / Math.PI

/** Wrap an angle to -π..π. */
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** Heading in whole degrees, 0..359 (0 = the direction the boat starts facing). */
export const headingDegrees = (heading: number) => Math.round((((heading * DEG) % 360) + 360) % 360) % 360

/** knots from metres per second */
export const knots = (speed: number) => speed / 0.5144

/**
 * Pixels to shift a compass strip that repeats every 360°, so the boat's
 * heading sits under the centre mark. The strip draws 15° per `pixelsPerDegree * 15` px.
 */
export function compassShift(heading: number, pixelsPerDegree: number) {
  const degrees = ((heading * DEG) % 360 + 360) % 360
  return -degrees * pixelsPerDegree
}

/** Where a goal sits on the compass window: -1..1 across the visible half-width, or clamped to ±1. */
export function compassGoal(relative: number, halfWindowDegrees: number) {
  const x = (wrapAngle(relative) * DEG) / halfWindowDegrees
  return { x: Math.max(-1, Math.min(1, x)), clamped: Math.abs(x) > 1 }
}

export type HullTone = 'ok' | 'warn' | 'critical'
export const hullTone = (hull: number): HullTone => (hull < 25 ? 'critical' : hull < 50 ? 'warn' : 'ok')

export interface SafeBox {
  left: number
  top: number
  right: number
  bottom: number
}

export interface Marker {
  x: number
  y: number
  onScreen: boolean
  /** Direction the edge arrow points, radians from straight up, clockwise. */
  angle: number
}

/**
 * Put a goal on the screen. `ndcX/ndcY` are projected coordinates (-1..1, y up),
 * `behind` is true when the goal is behind the camera. Goals outside the safe
 * box (or behind) turn into an arrow on the box's edge, pointing at them.
 */
export function placeMarker(ndcX: number, ndcY: number, behind: boolean, width: number, height: number, box: SafeBox): Marker {
  let x = ((ndcX + 1) / 2) * width
  let y = ((1 - ndcY) / 2) * height
  if (behind) {
    // Behind the camera the projection mirrors; push to the side it would leave by.
    x = width - x
    y = height - y
  }
  const inside = !behind && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
  if (inside) return { x, y, onScreen: true, angle: 0 }
  const cx = (box.left + box.right) / 2
  const cy = (box.top + box.bottom) / 2
  let dx = x - cx
  let dy = y - cy
  if (behind && Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = 1
  const halfW = (box.right - box.left) / 2
  const halfH = (box.bottom - box.top) / 2
  const scale = Math.min(halfW / Math.max(1e-6, Math.abs(dx)), halfH / Math.max(1e-6, Math.abs(dy)))
  return { x: cx + dx * scale, y: cy + dy * scale, onScreen: false, angle: Math.atan2(dx, -dy) }
}

export interface Blip {
  x: number // -1..1 across the radar, right positive
  y: number // -1..1 down the radar (ahead of the boat is negative)
  edge: boolean
}

/**
 * A point on the radar, heading-up: the boat is in the middle facing up and
 * `range` metres reach the rim. Far points are held on the rim.
 */
export function radarPoint(dx: number, dz: number, heading: number, range: number): Blip {
  // Rotate world offset into the boat frame: forward = (sin h, -cos h), starboard = (cos h, sin h).
  const s = Math.sin(heading)
  const c = Math.cos(heading)
  const right = dx * c + dz * s
  const ahead = dx * s - dz * c
  const r = Math.hypot(right, ahead) / range
  const k = r > 1 ? 1 / r : 1
  return { x: right * k / range, y: -ahead * k / range, edge: r > 1 }
}

export function formatDistance(metres: number) {
  return metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres)} m`
}


/** A compass offset as text, rounded to 10 m, e.g. "U 220 · T 60". `names` are the four letters. */
export function formatCoordinate(c: { north: number; east: number }, names: { n: string; s: string; e: string; w: string }) {
  const round = (v: number) => Math.round(Math.abs(v) / 10) * 10
  return `${c.north >= 0 ? names.n : names.s} ${round(c.north)} · ${c.east >= 0 ? names.e : names.w} ${round(c.east)}`
}
