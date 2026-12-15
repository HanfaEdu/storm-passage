// Plays one mission: objectives, timer, script, stars. Pure logic. The caller
// feeds it the boat's state each step and acts on the events it returns.
import type { MissionDef, ObjectiveDef } from './missions.ts'

export interface Origin {
  x: number
  z: number
  heading: number
}

export interface RogueInfo {
  /** Bearing the swell comes from (heading convention). */
  bearing: number
  /** Signed metres behind the crest line: negative while the crest is still to come. */
  d: number
  active: boolean
}

export interface BoatState {
  x: number
  z: number
  speed: number
  heading: number
  hull: number // 0..100
  rogue?: RogueInfo
}

export type FailReason = 'time' | 'hull' | 'wave'

export type RunnerEvent =
  | { type: 'objective-done'; index: number }
  | { type: 'mission-complete'; stars: number; time: number; hull: number }
  | { type: 'mission-failed'; reason: FailReason; time: number }
  | { type: 'rogue'; from: number; eta: number } // `from` is absolute here
  | { type: 'hint'; key: string }
  | { type: 'wave-missed' }

export interface ObjectiveView {
  index: number
  kind: string
  n: number // position among objectives of the same kind
  total: number
  x: number
  z: number
  radius: number
  distance: number | null
  bearing: number | null // absolute, heading convention
  progress: number // 0..1
}

export interface Marker {
  kind: string
  x: number
  z: number
  current: boolean
  done: boolean
}

const TAU = Math.PI * 2
/** Smallest absolute angle between two bearings. */
export function angleBetween(a: number, b: number) {
  const d = (((a - b) % TAU) + TAU * 1.5) % TAU - Math.PI
  return Math.abs(d)
}

/** Bearing from one point to another, in the heading convention (0 = -Z, clockwise). */
export function bearingTo(fromX: number, fromZ: number, toX: number, toZ: number) {
  return Math.atan2(toX - fromX, -(toZ - fromZ))
}

export const intoWaveLimit = (35 * Math.PI) / 180
export const rescueSpeed = 4

interface Resolved {
  def: ObjectiveDef
  x: number
  z: number
  radius: number
  kind: string
  n: number
  total: number
}

export class MissionRunner {
  readonly def: MissionDef
  elapsed = 0
  done = false
  private index = 0
  private hold = 0
  private passes = 0
  private lastD: number | null = null
  private scripted = 0
  private readonly goals: Resolved[]
  private readonly origin: Origin

  constructor(def: MissionDef, origin: Origin) {
    this.def = def
    this.origin = origin
    const sin = Math.sin(origin.heading),
      cos = Math.cos(origin.heading)
    const counts = new Map<string, number>()
    for (const o of def.objectives) {
      const kind = 'kind' in o ? o.kind : o.type
      counts.set(kind, (counts.get(kind) ?? 0) + 1)
    }
    const seen = new Map<string, number>()
    this.goals = def.objectives.map((o) => {
      const kind = 'kind' in o ? o.kind : o.type
      const n = (seen.get(kind) ?? 0) + 1
      seen.set(kind, n)
      const at = 'at' in o ? o.at : { fwd: 0, right: 0 }
      return {
        def: o,
        // Forward is (sin h, -cos h); starboard is (cos h, sin h).
        x: origin.x + at.fwd * sin + at.right * cos,
        z: origin.z - at.fwd * cos + at.right * sin,
        radius: o.type === 'reach' ? o.radius : o.type === 'rescue' ? (o.radius ?? 14) : 0,
        kind,
        n,
        total: counts.get(kind)!,
      }
    })
  }

  /** Where the boat started, for scripted events. */
  get start() {
    return this.origin
  }

  get remaining() {
    return this.def.timer === undefined ? null : Math.max(0, this.def.timer - this.elapsed)
  }

  get current(): ObjectiveView | null {
    const g = this.goals[this.index]
    if (!g) return null
    return this.view(g, this.index)
  }

  /** Where the boat is relative to the current goal, when it has a place. */
  private view(g: Resolved, index: number, s?: { x: number; z: number }): ObjectiveView {
    const placed = g.def.type === 'reach' || g.def.type === 'rescue'
    let progress = 0
    if (g.def.type === 'rescue') progress = Math.min(1, this.hold / (g.def.hold ?? 3))
    else if (g.def.type === 'survive') progress = Math.min(1, this.elapsed / g.def.seconds)
    return {
      index,
      kind: g.kind,
      n: g.n,
      total: g.total,
      x: g.x,
      z: g.z,
      radius: g.radius,
      distance: placed && s ? Math.hypot(g.x - s.x, g.z - s.z) : null,
      bearing: placed && s ? bearingTo(s.x, s.z, g.x, g.z) : null,
      progress,
    }
  }

  /** Current goal including distance and bearing from the boat. */
  viewFrom(s: { x: number; z: number }): ObjectiveView | null {
    const g = this.goals[this.index]
    return g ? this.view(g, this.index, s) : null
  }

  /** Every placed goal, for the radar and markers. */
  get markers(): Marker[] {
    return this.goals
      .map((g, i) => ({ g, i }))
      .filter(({ g }) => g.def.type === 'reach' || g.def.type === 'rescue')
      .map(({ g, i }) => ({ kind: g.kind, x: g.x, z: g.z, current: i === this.index, done: i < this.index }))
  }

  update(dt: number, s: BoatState): RunnerEvent[] {
    const events: RunnerEvent[] = []
    if (this.done) return events
    this.elapsed += dt
    // Script first, so a wave can be sent the moment its time comes.
    const script = this.def.script
    while (this.scripted < script.length && script[this.scripted].at <= this.elapsed) {
      const a = script[this.scripted++].action
      if (a.do === 'rogue') events.push({ type: 'rogue', from: this.origin.heading + a.from, eta: a.eta })
      else events.push({ type: 'hint', key: a.key })
    }
    if (s.hull <= 0) return this.fail('hull', events)
    if (this.def.timer !== undefined && this.elapsed > this.def.timer) return this.fail('time', events)

    const g = this.goals[this.index]
    if (g) {
      const o = g.def
      let met = false
      if (o.type === 'reach') met = Math.hypot(g.x - s.x, g.z - s.z) <= o.radius
      else if (o.type === 'rescue') {
        const inside = Math.hypot(g.x - s.x, g.z - s.z) <= g.radius && s.speed < rescueSpeed
        this.hold = inside ? this.hold + dt : 0
        met = this.hold >= (o.hold ?? 3)
      } else if (o.type === 'survive') met = this.elapsed >= o.seconds
      else if (o.type === 'heading-into') {
        const r = s.rogue
        if (r && r.active) {
          if (this.lastD !== null && this.lastD < 0 && r.d >= 0) {
            this.passes++
            if (angleBetween(s.heading, r.bearing) < intoWaveLimit) met = true
            else if (this.passes >= o.chances) return this.fail('wave', events)
            else events.push({ type: 'wave-missed' })
          }
          this.lastD = r.d
        } else this.lastD = null
      }
      if (met) {
        events.push({ type: 'objective-done', index: this.index })
        this.index++
        this.hold = 0
        this.lastD = null
      }
    }
    if (this.index >= this.goals.length) {
      this.done = true
      const time = this.elapsed
      const stars = 1 + Number(time <= this.def.par) + Number(s.hull >= 60)
      events.push({ type: 'mission-complete', stars, time, hull: s.hull })
    }
    return events
  }

  private fail(reason: FailReason, events: RunnerEvent[]) {
    this.done = true
    events.push({ type: 'mission-failed', reason, time: this.elapsed })
    return events
  }
}
