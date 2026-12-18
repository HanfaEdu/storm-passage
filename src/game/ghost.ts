// The ghost ship of "Lomba Pinisi" (12F): the player's own best path, sampled twice a second, raced again. Pure.
// A path is positions in metres from where the run began, so the same path fits any start.

/** Samples per second. */
export const sampleRate = 2
/** At most this many samples are kept (10 minutes). */
export const maxSamples = 1200

export interface Track {
  /** The mission the path belongs to. */
  mission: string
  /** Seconds the run took. */
  time: number
  /** x, z, x, z ... one pair every 1 / sampleRate seconds, from the start. */
  xz: number[]
}

export const ghostKey = 'storm-passage.ghost'

/** Collects positions while a run is on. */
export class Recorder {
  readonly xz: number[] = []
  private clock = 0
  private origin: { x: number; z: number } | null = null

  /** Call every step with the boat's position and the step in seconds. */
  push(dt: number, x: number, z: number) {
    this.origin ??= { x, z }
    if (this.xz.length === 0) this.xz.push(0, 0)
    this.clock += dt
    const step = 1 / sampleRate
    while (this.clock >= step && this.xz.length < maxSamples * 2) {
      this.clock -= step
      this.xz.push(x - this.origin.x, z - this.origin.z)
    }
  }

  /** The finished path. */
  finish(mission: string, time: number): Track {
    return { mission, time, xz: this.xz.slice() }
  }
}

/** Where the ghost is `t` seconds into the race (it stops at the end of its path). */
export function ghostAt(track: Track, t: number): { x: number; z: number; done: boolean } {
  const n = track.xz.length / 2
  if (n === 0) return { x: 0, z: 0, done: true }
  const f = Math.max(0, t) * sampleRate
  const i = Math.floor(f)
  if (i >= n - 1) return { x: track.xz[(n - 1) * 2], z: track.xz[(n - 1) * 2 + 1], done: true }
  const k = f - i
  const a = i * 2
  return {
    x: track.xz[a] + (track.xz[a + 2] - track.xz[a]) * k,
    z: track.xz[a + 1] + (track.xz[a + 3] - track.xz[a + 1]) * k,
    done: false,
  }
}

/** Length of the path, metres. */
export function pathLength(xz: readonly number[]) {
  let len = 0
  for (let i = 2; i < xz.length; i += 2) len += Math.hypot(xz[i] - xz[i - 2], xz[i + 1] - xz[i - 1])
  return len
}

/**
 * A path along the given points at a steady speed, for a player who has no record yet. The points are metres from the
 * start (x east, z south, like the world).
 */
export function pathAlong(mission: string, points: { x: number; z: number }[], speed: number): Track {
  const xz: number[] = [0, 0]
  let at = { x: 0, z: 0 }
  let carry = 0
  const step = speed / sampleRate
  for (const p of points) {
    const len = Math.hypot(p.x - at.x, p.z - at.z)
    let d = step - carry
    while (d <= len && xz.length < maxSamples * 2) {
      xz.push(at.x + ((p.x - at.x) * d) / len, at.z + ((p.z - at.z) * d) / len)
      d += step
    }
    carry = len - (d - step)
    at = p
  }
  xz.push(at.x, at.z)
  return { mission, time: (xz.length / 2 - 1) / sampleRate, xz }
}

/** The best of two runs on one mission: the quicker one. */
export const faster = (a: Track | null, b: Track): Track => (a && a.mission === b.mission && a.time <= b.time ? a : b)

/** Read a saved path; anything odd gives null. */
export function sanitizeTrack(raw: unknown): Track | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (typeof o.mission !== 'string' || typeof o.time !== 'number' || !Number.isFinite(o.time) || o.time <= 0) return null
  if (!Array.isArray(o.xz) || o.xz.length < 4 || o.xz.length % 2 !== 0 || o.xz.length > maxSamples * 2) return null
  if (!o.xz.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5)) return null
  return { mission: o.mission.slice(0, 40), time: o.time, xz: (o.xz as number[]).map((v) => Math.round(v * 10) / 10) }
}

export function loadTrack(read: (key: string) => string | null): Track | null {
  try {
    const raw = read(ghostKey)
    return raw === null ? null : sanitizeTrack(JSON.parse(raw))
  } catch {
    return null
  }
}

/** Metres the player is ahead of the ghost along the ghost's path: positive when the player is nearer the finish. */
export function lead(track: Track, t: number, x: number, z: number) {
  const g = ghostAt(track, t)
  const end = { x: track.xz[track.xz.length - 2], z: track.xz[track.xz.length - 1] }
  return Math.hypot(g.x - end.x, g.z - end.z) - Math.hypot(x - end.x, z - end.z)
}
