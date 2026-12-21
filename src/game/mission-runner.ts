// Plays one mission: objectives, timer, script, stars. Pure logic. The caller
// feeds it the boat's state each step and acts on the events it returns.
import { countAccepted, thunderDelay, thunderQuestion } from '../edu/thunder.ts'
import type { Soal } from '../edu/quiz.ts'
import type { MissionDef, Offset } from './missions.ts'
import { defaultDifficulty, type Difficulty } from './difficulty.ts'
import { evaluateGoals, scoreFor, starsFrom, type Goals, type RunStats } from './scoring.ts'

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
  /** While diving: metres to the whale, or null when none is near. Undefined at the surface. */
  whaleDistance?: number | null
  /** 12C4: kinds of sea life photographed and identified in this run, and reef plots counted. */
  lifeFound?: number
  plotsDone?: number
  /** 12F: depth in metres while diving (0 at the surface), and whether the boat is inside the undersea river. */
  depth?: number
  inRiver?: boolean
  /** 12F: the sonar profile so far: separate readings and the depth range they cover. */
  profile?: { points: number; relief: number }
  /** 12F: the fragile cargo left, 0..100. */
  cargo?: number
}

/**
 * Where a run can start again: saved each time a reach, rescue or coordinate goal is
 * done. `index` is the goal to carry on with; the clock, hull and deadline are kept.
 */
export interface Checkpoint {
  index: number
  elapsed: number
  x: number
  z: number
  heading: number
  hull: number
  deadline: number | null
  assistUsed: boolean
  /** How many checkpoints this mission has saved so far (for the per-level limit). */
  saved: number
}

/** A restart never begins with a hull worse than this, so a run is not lost before it begins. */
export const resumeHullFloor = 50
export const hullAfterRestart = (checkpoint: Checkpoint) => Math.max(checkpoint.hull, resumeHullFloor)

/** What the runner needs from outside to judge the stars and the score. */
export interface RunnerOptions {
  /** Start again from this checkpoint instead of from the beginning. */
  resume?: Checkpoint
  /** How many checkpoints the mission may save (default: no limit; 0 turns them off). */
  maxCheckpoints?: number
  /** Questions answered right first time, and the longest streak of them. */
  quizStats?: () => { firstTry: number; combo: number }
  difficulty?: Difficulty
  /** 12F: seconds the ghost ship took (the player beats it by finishing sooner). */
  ghostTime?: number
}

export type FailReason = 'time' | 'hull' | 'wave'

export type RunnerEvent =
  | { type: 'objective-done'; index: number }
  /** A restart point was saved; `index` is the goal it resumes at. */
  | { type: 'checkpoint'; index: number }
  | { type: 'mission-complete'; stars: number; goals: Goals; score: number; time: number; hull: number }
  | { type: 'mission-failed'; reason: FailReason; time: number }
  | { type: 'rogue'; from: number; eta: number } // `from` is absolute here
  | { type: 'hint'; key: string }
  | { type: 'wave-missed' }
  /** Show a question; answer with `quizDone()`. `question` is set when it was made on the spot. */
  | { type: 'quiz'; id?: string; pool?: string; konsep?: string; question?: Soal }
  /** 12D1: ask a question with answer gates (or on the card if it does not fit); answer with `quizDone()`. */
  | { type: 'gate-quiz'; id?: string; pool?: string; konsep?: string; reward?: string }
  /** 12D7: the Strait Guard round: `questions` rapid gate questions; answer with `quizDone()` when it is over. */
  | { type: 'strait'; questions: number }
  /** 12D8: a question read from the world; the caller builds it (it knows the wind, compass and radar). */
  | { type: 'field-quiz'; kind: 'wind' | 'radar' | 'heading'; round: number }
  /** A thunder strike for the count; `bearing` is where to draw it, in the heading convention. */
  | { type: 'strike'; distance: number; bearing: number }
  | { type: 'thunder' }
  | { type: 'thunder-retry' }
  /** The mission now has a deadline `seconds` from now. */
  | { type: 'timer'; seconds: number }

/** What the one mission button does right now. */
export type RunnerAction = 'assist' | 'call' | 'start' | 'stop'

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
  /** For a coordinate goal: where it is, and where the boat is, in metres from the start. */
  coord: Offset | null
  here: Offset | null
  /** 13-0: a name that replaces the goal's label on the card ("Terumbu A"), set by the game for reef plots. */
  place?: string
}

export interface Marker {
  kind: string
  x: number
  z: number
  current: boolean
  done: boolean
  /** A coordinate goal the player has not asked help for: keep it off the screen and radar. */
  hidden: boolean
  /** 13-0: a letter drawn beside the radar blip (reef plots: A, B). */
  label?: string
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
  def: MissionDef['objectives'][number]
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
  private entered = -1
  private assisted = false
  private planStep = 0
  private waiting = false // a question is open for the current goal
  private deadline: number | null = null
  private diveHold = 0
  private thunder: { phase: 'idle' | 'flash' | 'counting' | 'asking'; strikeAt: number; from: number; heard: boolean; round: number } = {
    phase: 'idle',
    strikeAt: 0,
    from: 0,
    heard: false,
    round: 0,
  }
  private queue: RunnerEvent[] = []
  private lastHeading = 0
  private quizAnswered = false
  private planDone = false
  private assistEver = false
  private collected = 0
  private scares = 0
  private bonus = 0
  private saved: Checkpoint | null = null
  private readonly goals: Resolved[]
  private readonly origin: Origin
  private readonly options: RunnerOptions

  constructor(def: MissionDef, origin: Origin, options: RunnerOptions = {}) {
    this.def = def
    this.origin = origin
    this.options = options
    this.lastHeading = origin.heading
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
      // Forward is (sin h, -cos h); starboard is (cos h, sin h). Compass offsets ignore the heading.
      let x = origin.x
      let z = origin.z
      if (o.type === 'coordinate') {
        x += o.at.east
        z -= o.at.north
      } else if (o.type === 'star-south') {
        // Due south is +z; no heading or marker gives it away.
        z += o.distance
      } else if ('at' in o) {
        x += o.at.fwd * sin + o.at.right * cos
        z += -o.at.fwd * cos + o.at.right * sin
      }
      return {
        def: o,
        x,
        z,
        radius: o.type === 'reach' || o.type === 'coordinate' || o.type === 'star-south' ? o.radius : o.type === 'rescue' ? (o.radius ?? 14) : 0,
        kind,
        n,
        total: counts.get(kind)!,
      }
    })
    this.begin()
  }

  private begin() {
    const cp = this.options.resume
    if (cp) {
      // Carry on from the saved point: the clock, the deadline and what was already played.
      this.index = Math.min(this.goals.length, Math.max(0, cp.index))
      this.elapsed = cp.elapsed
      this.deadline = cp.deadline
      this.assistEver = cp.assistUsed
      this.saved = cp
      this.lastHeading = cp.heading
      while (this.scripted < this.def.script.length && this.def.script[this.scripted].at <= this.elapsed) this.scripted++
    }
    // The first goal is entered now, so a press before the first frame is not lost.
    if (this.index < this.goals.length) {
      this.entered = this.index
      this.enter(this.goals[this.index], this.queue)
    }
  }

  /** The latest restart point, or null before the first one. */
  get checkpoint(): Checkpoint | null {
    return this.saved
  }

  /** True once navigation help has been asked for in this run. */
  get assistUsed() {
    return this.assistEver
  }

  /** Where the boat started, for scripted events. */
  get start() {
    return this.origin
  }

  get remaining() {
    const limit = this.deadline ?? this.def.timer
    return limit === undefined || limit === null ? null : Math.max(0, limit - this.elapsed)
  }

  /** True while a thunder count is under way: the sky should hold no strikes of its own. */
  get quietSky() {
    return this.goals[this.index]?.def.type === 'count-thunder'
  }

  /**
   * True while the player must find the way by the stars: the compass and the radar stay dark
   * until they ask for navigation help.
   */
  get blind() {
    return this.goals[this.index]?.def.type === 'star-south' && !this.assisted
  }

  /** The button the HUD should offer, if any. */
  get action(): RunnerAction | null {
    const g = this.goals[this.index]
    if (!g || this.done) return null
    if (g.def.type === 'coordinate' || g.def.type === 'star-south') return this.assisted ? null : 'assist'
    if (g.def.type === 'count-thunder') {
      const phase = this.thunder.phase
      return phase === 'idle' ? 'call' : phase === 'flash' ? 'start' : phase === 'counting' ? 'stop' : null
    }
    return null
  }

  /** The player pressed the mission button. Events it causes come out of the next `update`. */
  act() {
    const g = this.goals[this.index]
    const action = this.action
    if (!g || !action) return
    const th = this.thunder
    if (action === 'assist') this.assisted = this.assistEver = true
    else if (action === 'call' && g.def.type === 'count-thunder') {
      th.phase = 'flash'
      th.strikeAt = this.elapsed
      th.heard = false
      this.queue.push({ type: 'strike', distance: g.def.delay * 343, bearing: this.lastHeading })
    } else if (action === 'start') {
      th.phase = 'counting'
      th.from = this.elapsed
    } else if (action === 'stop' && g.def.type === 'count-thunder') {
      const measured = this.elapsed - th.from
      if (countAccepted(measured, thunderDelay(g.def.delay * 343))) {
        th.phase = 'asking'
        this.waiting = true
        const question = thunderQuestion(g.n, measured)
        this.queue.push({ type: 'quiz', id: question.id, question })
      } else {
        th.phase = 'idle'
        this.queue.push({ type: 'thunder-retry' })
      }
    }
  }

  /** The question that was asked has been answered right. */
  quizDone() {
    if (!this.waiting) return
    this.waiting = false
    const g = this.goals[this.index]
    if (g?.def.type === 'plan') {
      this.planStep++
      if (this.planStep < g.def.quizzes.length) {
        this.waiting = true
        this.queue.push({ type: 'quiz', id: g.def.quizzes[this.planStep] })
      } else {
        this.planDone = true
      }
    } else this.quizAnswered = true
  }

  get current(): ObjectiveView | null {
    const g = this.goals[this.index]
    if (!g) return null
    return this.view(g, this.index)
  }

  /** Where the boat is relative to the current goal, when it has a place. */
  private view(g: Resolved, index: number, s?: { x: number; z: number }): ObjectiveView {
    const coordinate = g.def.type === 'coordinate'
    // A coordinate goal has no marker or bearing until the player asks for help.
    const hiddenGoal = coordinate || g.def.type === 'star-south'
    const placed = g.def.type === 'reach' || g.def.type === 'rescue' || (hiddenGoal && this.assisted)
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
      coord: coordinate ? { north: this.origin.z - g.z, east: g.x - this.origin.x } : null,
      here: coordinate && s ? { north: this.origin.z - s.z, east: s.x - this.origin.x } : null,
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
      .filter(({ g }) => g.def.type === 'reach' || g.def.type === 'rescue' || g.def.type === 'coordinate' || g.def.type === 'star-south')
      .map(({ g, i }) => ({
        kind: g.kind,
        x: g.x,
        z: g.z,
        current: i === this.index,
        done: i < this.index,
        hidden: (g.def.type === 'coordinate' || g.def.type === 'star-south') && i === this.index && !this.assisted,
      }))
  }

  update(dt: number, s: BoatState): RunnerEvent[] {
    const events: RunnerEvent[] = []
    if (this.done) return events
    // The Strait Guard's questions are not part of the sailing time (12D7).
    // In a race the first question comes before the clock starts, so it is not part of the time either.
    const untimed = this.goals[this.index]?.def.type === 'strait-guard' || (this.def.ghost !== undefined && this.goals[this.index]?.def.type === 'quiz')
    if (!untimed) this.elapsed += dt
    this.lastHeading = s.heading
    events.push(...this.queue)
    this.queue = []
    // Script first, so a wave can be sent the moment its time comes.
    const script = this.def.script
    while (this.scripted < script.length && script[this.scripted].at <= this.elapsed) {
      const a = script[this.scripted++].action
      if (a.do === 'rogue') events.push({ type: 'rogue', from: this.origin.heading + a.from, eta: a.eta })
      else events.push({ type: 'hint', key: a.key })
    }
    if (s.hull <= 0) return this.fail('hull', events)
    const limit = this.deadline ?? this.def.timer
    if (limit !== undefined && limit !== null && this.elapsed > limit) return this.fail('time', events)

    const g = this.goals[this.index]
    if (g) {
      const o = g.def
      if (this.entered !== this.index) {
        this.entered = this.index
        this.enter(g, events)
      }
      let met = false
      if (o.type === 'reach' || o.type === 'coordinate' || o.type === 'star-south') met = Math.hypot(g.x - s.x, g.z - s.z) <= o.radius
      else if (o.type === 'quiz' || o.type === 'gate-quiz' || o.type === 'field-quiz' || o.type === 'strait-guard') met = this.quizAnswered
      else if (o.type === 'count-thunder') {
        const th = this.thunder
        if ((th.phase === 'flash' || th.phase === 'counting') && !th.heard && this.elapsed - th.strikeAt >= o.delay) {
          th.heard = true
          events.push({ type: 'thunder' })
        }
        met = this.quizAnswered
      } else if (o.type === 'plan') {
        if (this.planDone) {
          const seconds = Math.ceil(o.distance / o.speed + o.margin)
          this.deadline = this.elapsed + seconds
          events.push({ type: 'timer', seconds })
          met = true
        }
      } else if (o.type === 'biota-photo') met = (s.lifeFound ?? 0) >= o.count
      else if (o.type === 'census') met = (s.plotsDone ?? 0) >= o.plots
      else if (o.type === 'depth-reach') met = (s.depth ?? 0) >= o.meters
      else if (o.type === 'sonar-profile') met = (s.profile?.points ?? 0) >= o.points && (s.profile?.relief ?? 0) >= o.relief
      else if (o.type === 'river-ride') {
        this.diveHold = s.inRiver ? this.diveHold + dt : 0
        met = this.diveHold >= o.hold
      }
      else if (o.type === 'dive-find') {
        const near = s.whaleDistance !== undefined && s.whaleDistance !== null && s.whaleDistance < (o.range ?? 14)
        this.diveHold = near ? this.diveHold + dt : 0
        met = this.diveHold >= (o.hold ?? 1)
      }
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
        this.save(g, s, events)
        this.hold = 0
        this.lastD = null
        // The next goal starts at once, so its question or button is ready this frame.
        const next = this.goals[this.index]
        if (next) {
          this.entered = this.index
          this.enter(next, events)
        }
      }
    }
    if (this.index >= this.goals.length) {
      this.done = true
      const time = this.elapsed
      const quiz = this.options.quizStats?.() ?? { firstTry: 0, combo: 0 }
      const stats: RunStats = {
        time,
        hull: s.hull,
        firstTry: quiz.firstTry,
        combo: quiz.combo,
        engineUsed: false, // 12B
        assistUsed: this.assistEver,
        collected: this.collected,
        bonus: this.bonus,
        scares: this.scares,
        cargo: s.cargo,
        pings: s.profile?.points,
        ghostBeaten: this.options.ghostTime !== undefined && time < this.options.ghostTime,
      }
      const goals = evaluateGoals(this.def, stats)
      const score = scoreFor(this.def, stats, this.options.difficulty ?? defaultDifficulty, { fromCheckpoint: !!this.options.resume })
      events.push({ type: 'mission-complete', stars: starsFrom(goals), goals, score, time, hull: s.hull })
    }
    return events
  }

  /** A repair kit or other pickup counts towards the "collect" goal and the score (12C). */
  addCollected(n = 1) {
    this.collected += n
  }

  /** Extra points for the result (e.g. riding through a big wave). */
  addBonus(points: number) {
    this.bonus += points
  }

  /** The boat frightened an animal (12C4): the "no-scare" star is lost. */
  addScare() {
    this.scares++
  }

  get collectedCount() {
    return this.collected
  }

  /** Save a restart point after a goal of a kind that has a place; nothing after the last goal. */
  private save(done: Resolved, s: BoatState, events: RunnerEvent[]) {
    const kind = done.def.type
    if (kind !== 'reach' && kind !== 'rescue' && kind !== 'coordinate') return
    if (this.index >= this.goals.length) return
    const count = this.saved?.saved ?? 0
    if (count >= (this.options.maxCheckpoints ?? Infinity)) return
    this.saved = {
      index: this.index,
      elapsed: this.elapsed,
      x: s.x,
      z: s.z,
      heading: s.heading,
      hull: s.hull,
      deadline: this.deadline,
      assistUsed: this.assistEver,
      saved: count + 1,
    }
    events.push({ type: 'checkpoint', index: this.index })
  }

  /** Called once as each goal becomes the current one. */
  private enter(g: Resolved, events: RunnerEvent[]) {
    this.assisted = false
    this.quizAnswered = false
    this.planDone = false
    this.planStep = 0
    this.diveHold = 0
    this.waiting = false
    this.thunder = { phase: 'idle', strikeAt: 0, from: 0, heard: false, round: g.n }
    const o = g.def
    if (o.type === 'quiz') {
      this.waiting = true
      events.push({ type: 'quiz', id: o.id, pool: o.pool, konsep: o.konsep })
    } else if (o.type === 'gate-quiz') {
      this.waiting = true
      events.push({ type: 'gate-quiz', id: o.id, pool: o.pool, reward: o.reward, ...(o.konsep ? { konsep: o.konsep } : {}) })
    } else if (o.type === 'strait-guard') {
      this.waiting = true
      events.push({ type: 'strait', questions: o.questions })
    } else if (o.type === 'field-quiz') {
      this.waiting = true
      events.push({ type: 'field-quiz', kind: o.ask, round: g.n })
    } else if (o.type === 'plan') {
      this.waiting = true
      events.push({ type: 'quiz', id: o.quizzes[0] })
    }
  }

  private fail(reason: FailReason, events: RunnerEvent[]) {
    this.done = true
    events.push({ type: 'mission-failed', reason, time: this.elapsed })
    return events
  }
}
