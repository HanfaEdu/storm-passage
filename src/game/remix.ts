// Remix of a mission (13E, "Musim 2"): the same mission with a different wind, weather, targets and one more phenomenon, new for
// every attempt (the seed). It is the original `MissionDef` copied with changes, so the runner, the HUD and the balance bot
// play it as they do the original. Pure: no DOM, no Three.js.
//
// What can move: the whole sea is turned by an angle and, when the mission has no fixed reefs, no plan with a time, no
// ghost and no sea floor to follow, stretched by up to 30%. A turn keeps every distance, so reefs and rafts keep their
// places in relation to each other; a mission tied to the shape of the sea floor (diving, sonar) keeps its places and
// changes only the wind, weather, questions and phenomenon.
import { mulberry32 } from '../edu/generators.ts'
import type { PhenomenonDef } from '../world/phenomena.ts'
import { missionById, type MissionDef, type ObjectiveDef, type Point } from './missions.ts'

export const remixId = (base: string, seed: number) => `remix-${base}-${seed}`

/** The mission and seed in a remix id, or null. */
export function remixOf(id: string): { base: string; seed: number } | null {
  const m = /^remix-(.+)-(\d{1,10})$/.exec(id)
  return m ? { base: m[1], seed: Number(m[2]) } : null
}

const hash = (text: string) => {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Missions whose places follow the sea floor: they cannot be moved on the sea. */
export const floorBound = (m: MissionDef) => m.floorSeed !== undefined || !!m.sonar || m.needs === 'dive'

const positional = (o: ObjectiveDef) => o.type === 'reach' || o.type === 'rescue' || o.type === 'coordinate'
const pointOf = (o: ObjectiveDef): Point | null =>
  o.type === 'reach' || o.type === 'rescue' ? o.at : o.type === 'coordinate' ? { fwd: o.at.north, right: o.at.east } : null

const extraKinds = ['whirlpool', 'current', 'fog', 'debris', 'fad', 'ship', 'pumice'] as const

export function remixMission(base: MissionDef, seed: number): MissionDef {
  const rng = mulberry32((hash(base.id) ^ Math.imul(seed + 1, 2654435761)) >>> 0)
  for (let i = 0; i < 3; i++) rng()
  const int = (n: number) => Math.floor(rng() * n)
  const movable = !floorBound(base)
  const stretchable = movable && !base.hazards && !base.reefs && !base.ghost && !base.objectives.some((o) => o.type === 'plan')
  const turn = movable ? Math.round((rng() * 2 - 1) * 0.8 * 100) / 100 : 0
  const stretch = stretchable ? Math.round((0.7 + rng() * 0.6) * 100) / 100 : 1
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  const move = (p: Point): Point => ({
    fwd: Math.round((p.fwd * c - p.right * s) * stretch),
    right: Math.round((p.fwd * s + p.right * c) * stretch),
  })
  // The way south under the stars has no place to move: it is longer or shorter instead.
  const southStretch = base.objectives.some((o) => o.type === 'star-south') ? Math.round((0.8 + rng() * 0.4) * 100) / 100 : 1
  const objectives = base.objectives.map((o): ObjectiveDef => {
    if (o.type === 'star-south') return { ...o, distance: Math.round((o.distance * southStretch) / 10) * 10 }
    if (o.type === 'reach' || o.type === 'rescue') return { ...o, at: move(o.at) }
    if (o.type === 'coordinate') {
      const p = move({ fwd: o.at.north, right: o.at.east })
      return { ...o, at: { north: p.fwd, east: p.right } }
    }
    // A fixed gate question of the tutorial ("kompas-4") becomes a draw from its topic.
    if (o.type === 'gate-quiz' && o.id) {
      const pool = o.id.replace(/-\d+$/, '')
      return { type: 'gate-quiz', pool, ...(o.reward ? { reward: o.reward } : {}) }
    }
    return o
  })

  // Weather: a clear starry night or a day with the storm at one of three strengths. Missions that need the storm or the stars stay as they are.
  const needsStorm = base.objectives.some((o) => o.type === 'count-thunder' || o.type === 'strait-guard' || o.type === 'plan' || o.type === 'heading-into')
  const needsStars = base.objectives.some((o) => o.type === 'star-south')
  let calm = base.calm
  let stormier = base.stormier
  // A clear dive or sonar mission may be sailed by day instead, with a light storm over the surface (below it nothing changes).
  if (base.calm && (base.needs === 'dive' || base.sonar) && !needsStars && rng() < 0.5) {
    calm = false
    stormier = [0, 0.3][int(2)] || undefined
  }
  if (!base.calm && !needsStorm && !needsStars && base.stormier === undefined) {
    if (rng() < 0.4) calm = true
    else stormier = [0, 0.3, 0.6][int(3)] || undefined
  }

  // Wind from another quarter, its own gusts.
  const wind = base.wind ? { ...base.wind, from: Math.round((base.wind.from + (rng() * 2 - 1) * 0.7) * 100) / 100 } : undefined

  const phenomena: PhenomenonDef[] = (base.phenomena ?? []).map((p) => ({
    ...p,
    at: move(p.at),
    ...(p.heading !== undefined ? { heading: p.heading + turn } : {}),
  }))

  // One more phenomenon, beside the way to the first target and never on a target or a reef.
  const targets = objectives.filter(positional).map(pointOf).filter((p): p is Point => !!p)
  // A mission with no place to sail to (thunder counting, the wave test) gets its phenomenon ahead; one under the stars gets none.
  const first = targets[0] ?? (needsStars ? undefined : { fwd: 300, right: 0 })
  if (movable && first) {
    const kinds = extraKinds.filter((k) => !phenomena.some((p) => p.kind === k))
    const kind = kinds[int(kinds.length)]
    const norm = Math.hypot(first.fwd, first.right) || 1
    for (let attempt = 0; attempt < 12; attempt++) {
      const side = rng() < 0.5 ? -1 : 1
      const along = 0.35 + rng() * 0.3
      const off = (150 + rng() * 60) * side
      const at = {
        fwd: Math.round(first.fwd * along + (-first.right / norm) * off),
        right: Math.round(first.right * along + (first.fwd / norm) * off),
      }
      const clear = targets.every((p) => Math.hypot(p.fwd - at.fwd, p.right - at.right) > 110)
      const hazards = (base.hazards ?? []).map((h) => ({ ...h, at: move(h.at) }))
      if (!clear || hazards.some((h) => Math.hypot(h.at.fwd - at.fwd, h.at.right - at.right) < h.radius + 90)) continue
      const angle = Math.atan2(first.right, first.fwd)
      const def: PhenomenonDef = { kind, at, start: 30 + int(70) }
      if (kind === 'ship') Object.assign(def, { heading: angle + (side * Math.PI) / 2, speed: 6 })
      else if (kind === 'current') Object.assign(def, { heading: angle, speed: 2.5 })
      else if (kind === 'fog') def.radius = 200
      else if (kind === 'whirlpool') def.radius = 55
      phenomena.push(def)
      break
    }
  }

  const out: MissionDef = {
    ...base,
    id: remixId(base.id, seed),
    variant: { kind: 'remix', base: base.id, seed },
    par: Math.round((base.par * (0.4 + 0.6 * stretch * southStretch)) / 5) * 5 || base.par,
    objectives,
    ...(wind ? { wind, windSeed: seed * 13 + base.number * 7919 + 13 } : {}),
    ...(phenomena.length ? { phenomena } : {}),
  }
  if (base.timer !== undefined && stretchable) out.timer = Math.round((base.timer * (0.4 + 0.6 * stretch)) / 5) * 5
  if (calm) out.calm = true
  else delete out.calm
  if (stormier !== undefined) out.stormier = stormier
  else delete out.stormier
  if (base.hazards) out.hazards = base.hazards.map((h) => ({ ...h, at: move(h.at) }))
  if (base.hazardField)
    out.hazardField = {
      ...base.hazardField,
      seed: 1 + ((base.hazardField.seed * 7 + seed * 13) % 9000),
      area: { fwd: base.hazardField.area.fwd.map((v) => Math.round(v * stretch)) as [number, number], right: base.hazardField.area.right.map((v) => Math.round(v * stretch)) as [number, number] },
    }
  if (base.repairKits) out.repairKits = base.repairKits.map(move)
  if (base.bottles) out.bottles = { ...base.bottles, spots: base.bottles.spots.map(move) }
  if (base.ghost) out.ghost = { ...base.ghost, path: base.ghost.path.map(move) }
  return out
}

/** The remix of the mission named in `id`, or undefined. */
export function remixById(id: string): MissionDef | undefined {
  const r = remixOf(id)
  const base = r && missionById(r.base)
  return r && base ? remixMission(base, r.seed) : undefined
}
