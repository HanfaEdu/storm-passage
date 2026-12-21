// The Daily Voyage (13E): one mixed mission a day. The date is the seed, so the sea, the goals, the weather and the questions are
// the same for everyone that day. It is an ordinary `MissionDef` built from the kinds of goal the campaign already has, so the
// runner, the HUD and the balance bot play it without knowing it is special. Pure: no DOM, no Three.js.
import { mulberry32 } from '../edu/generators.ts'
import type { PhenomenonDef } from '../world/phenomena.ts'
import { missions, type MissionDef, type ObjectiveDef, type Point } from './missions.ts'

/** The number of the daily mission's texts (`m101.*`). */
export const dailyNumber = 101

/** 20261221 for the 21st of December 2026, from the local calendar date. */
export const dateSeed = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()

export const dailyId = (seed: number) => `harian-${seed}`
/** The seed in a daily mission's id, or null. */
export function dailySeedOf(id: string): number | null {
  const m = /^harian-(\d{8})$/.exec(id)
  return m ? Number(m[1]) : null
}

/** Topics whose questions suit answer gates, and the idea slots the campaign already uses (each has several variants). */
export const dailyGatePools = ['kompas', 'petir', 'angin', 'laut', 'fenomena', 'skala', 'cuaca', 'keselamatan', 'kecepatan'] as const
const slotPairs = (() => {
  const seen = new Set<string>()
  const out: { pool: string; konsep: string }[] = []
  for (const m of missions)
    for (const o of m.objectives)
      if (o.type === 'quiz' && o.pool && o.konsep && !seen.has(o.konsep)) {
        seen.add(o.konsep)
        out.push({ pool: o.pool, konsep: o.konsep })
      }
  return out
})()

type Group = 'reach' | 'rescue' | 'gate' | 'quiz' | 'thunder' | 'coordinate' | 'field'
const surface: Group[] = ['reach', 'rescue', 'gate', 'quiz', 'thunder', 'coordinate', 'field']
const positional = new Set<Group>(['reach', 'rescue', 'coordinate'])
/** Seconds each kind of goal takes besides sailing, a little generous (the par comes from here). */
const extra: Record<Group | 'sonar' | 'dive-find' | 'census', number> = {
  reach: 8,
  rescue: 55,
  gate: 40,
  quiz: 25,
  thunder: 45,
  coordinate: 10,
  field: 25,
  sonar: 90,
  'dive-find': 150,
  census: 160,
}

const limit = 950
const pointAt = (fwd: number, right: number): Point => ({ fwd: Math.round(fwd), right: Math.round(right) })

export function dailyMission(seed: number): MissionDef {
  const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0)
  for (let i = 0; i < 4; i++) rng()
  const int = (n: number) => Math.floor(rng() * n)
  const pick = <T>(list: readonly T[]): T => list[int(list.length)]

  // 3 or 4 goals in all; a dive or sonar goal, when there is one, comes first (as in the campaign's own missions).
  const total = 3 + int(2)
  const roll = rng()
  const special = roll < 0.4 ? null : roll < 0.6 ? 'sonar' : roll < 0.8 ? 'dive-find' : 'census'
  const groups: Group[] = []
  const count = (g: Group) => groups.filter((x) => x === g).length
  // One real leg at least, so that the voyage goes somewhere.
  groups.push(pick<Group>(['reach', 'rescue', 'coordinate']))
  while (groups.length < total - (special ? 1 : 0)) {
    const g = pick(surface)
    if (count(g) < 2) groups.push(g)
  }
  // Shuffle (the leg stays in the mix, not always first).
  for (let i = groups.length - 1; i > 0; i--) {
    const j = int(i + 1)
    ;[groups[i], groups[j]] = [groups[j], groups[i]]
  }
  const lastLeg = groups.map((g, i) => (positional.has(g) ? i : -1)).reduce((a, b) => Math.max(a, b), -1)

  // Where the legs go: each one 190–340 m on from the last, turning up to a radian, and always in reach of the start.
  const points: Point[] = []
  let heading = (rng() * 2 - 1) * 0.9
  let fwd = 0
  let right = 0
  const place = () => {
    for (let attempt = 0; attempt < 30; attempt++) {
      let h = heading + (rng() * 2 - 1) * 1.0
      const d = 190 + rng() * 150
      let f = fwd + Math.cos(h) * d
      let r = right + Math.sin(h) * d
      if (Math.hypot(f, r) > limit) {
        // Too far out: turn back towards the start.
        h = Math.atan2(-right, -fwd) + (rng() * 2 - 1) * 0.5
        f = fwd + Math.cos(h) * d
        r = right + Math.sin(h) * d
      }
      const p = pointAt(f, r)
      if (Math.hypot(p.fwd, p.right) < 120) continue
      if (points.some((q) => Math.hypot(q.fwd - p.fwd, q.right - p.right) < 130)) continue
      heading = h
      fwd = f
      right = r
      points.push(p)
      return p
    }
    // Always possible to fall back on a straight run.
    const p = pointAt(fwd + Math.cos(heading) * 200, right + Math.sin(heading) * 200)
    fwd = p.fwd
    right = p.right
    points.push(p)
    return p
  }

  const objectives: ObjectiveDef[] = []
  let par = 20
  let quizzes = 0
  const needs: MissionDef['needs'] = special === 'dive-find' || special === 'census' ? 'dive' : undefined
  let sonar = false
  let floorSeed: number | undefined
  let reefs: MissionDef['reefs']
  if (special === 'sonar') {
    sonar = true
    floorSeed = 14
    objectives.push({ type: 'sonar-profile', points: 12, relief: 600 })
    par += extra.sonar
  } else if (special === 'dive-find') {
    floorSeed = 6
    objectives.push({ type: 'dive-find' })
    par += extra['dive-find']
  } else if (special === 'census') {
    floorSeed = 10
    reefs = [{ at: pointAt(140, -30), radius: 44, health: pick(['sehat', 'memutih'] as const) }]
    objectives.push({ type: 'census', plots: 1 })
    par += extra.census
  }

  groups.forEach((g, i) => {
    par += extra[g]
    if (g === 'reach') {
      const at = place()
      const kind = i === lastLeg ? 'harbor' : pick(['buoy', 'buoy', 'beacon', 'light'] as const)
      objectives.push({ type: 'reach', kind, at, radius: kind === 'buoy' ? 26 : kind === 'harbor' ? 30 : 40 })
    } else if (g === 'rescue') {
      objectives.push({ type: 'rescue', kind: 'raft', at: place() })
    } else if (g === 'coordinate') {
      const at = place()
      // The compass way: north and east of the start (the sea's own axes, as the campaign's coordinate buoys).
      objectives.push({ type: 'coordinate', kind: 'buoy', at: { north: at.fwd, east: at.right }, radius: 30 })
    } else if (g === 'gate') objectives.push({ type: 'gate-quiz', pool: pick(dailyGatePools) })
    else if (g === 'quiz') {
      const s = pick(slotPairs)
      objectives.push({ type: 'quiz', pool: s.pool, konsep: s.konsep })
    } else if (g === 'thunder') objectives.push({ type: 'count-thunder', delay: 2 + int(5) })
    else objectives.push({ type: 'field-quiz', ask: pick(['wind', 'heading'] as const) })
    if (g === 'gate' || g === 'quiz' || g === 'field') quizzes++
  })
  // The sailing itself, about 6.5 m/s on the way, plus the time of each goal.
  const legPoints = points
  let length = 0
  let from = { fwd: 0, right: 0 }
  for (const p of legPoints) {
    length += Math.hypot(p.fwd - from.fwd, p.right - from.right)
    from = p
  }
  par = Math.max(100, Math.round((par + length / 6.5) / 5) * 5)

  // Scattered reefs that never block a leg; at least 6, at most 11.
  const fs = legPoints.map((p) => p.fwd)
  const rs = legPoints.map((p) => p.right)
  const area = {
    fwd: [Math.floor(Math.min(0, ...fs) - 160), Math.ceil(Math.max(0, ...fs) + 160)] as [number, number],
    right: [Math.floor(Math.min(0, ...rs) - 160), Math.ceil(Math.max(0, ...rs) + 160)] as [number, number],
  }

  // One natural phenomenon beside the first leg (never on a goal).
  const first = legPoints[0] ?? pointAt(200, 0)
  const side = rng() < 0.5 ? -1 : 1
  const mid = { fwd: first.fwd / 2, right: first.right / 2 }
  const norm = Math.hypot(first.fwd, first.right) || 1
  const off = 150 + rng() * 60
  const at = pointAt(mid.fwd + (-first.right / norm) * off * side, mid.right + (first.fwd / norm) * off * side)
  const kind = pick(['whirlpool', 'current', 'fog', 'debris', 'fad', 'ship', 'waterspout', 'pumice'] as const)
  const angle = Math.atan2(first.right, first.fwd)
  const phenomenon: PhenomenonDef = { kind, at, start: 20 + int(60) }
  if (kind === 'ship') Object.assign(phenomenon, { heading: angle + (side * Math.PI) / 2, speed: 6 })
  else if (kind === 'current') Object.assign(phenomenon, { heading: angle, speed: 2.5 })
  else if (kind === 'whirlpool' || kind === 'fog') phenomenon.radius = kind === 'fog' ? 220 : 60

  const calm = special !== null || rng() < 0.2
  const storm = [0, 0.3, 0.6][int(3)]
  const kitAt = legPoints[1] ?? first
  const bonusQuiz = quizzes >= 2 && rng() < 0.6
  return {
    id: dailyId(seed),
    number: dailyNumber,
    variant: { kind: 'daily', seed },
    par,
    bonus: bonusQuiz ? { kind: 'quiz-first-try', min: 2 } : { kind: 'hull', min: 70 },
    encounters: special === 'dive-find',
    ...(calm ? { calm: true } : storm > 0 ? { stormier: storm } : {}),
    wind: { from: Math.round((rng() * 2 - 1) * 120) / 100, speed: 6 + Math.round(rng() * 4), shifts: rng() < 0.3 },
    windSeed: seed * 31 + 7,
    hazardField: { seed: 1 + int(9000), count: 6 + int(6), area },
    repairKits: [pointAt(kitAt.fwd * 0.5 + 40, kitAt.right * 0.5)],
    phenomena: [phenomenon],
    ...(reefs ? { reefs } : {}),
    ...(needs ? { needs } : {}),
    ...(sonar ? { sonar: true } : {}),
    ...(floorSeed !== undefined ? { floorSeed } : {}),
    objectives,
    script: [],
    goals: 3,
  }
}
