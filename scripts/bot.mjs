// The balance bot as a module (13E): `play(def, level, skill)` sails one mission with a simple pilot and says how it went.
// `scripts/balance.mjs` prints the table; the tests of the daily voyage and the remix use it to prove a mission can be finished.
import { MissionRunner, angleBetween, bearingTo } from '../src/game/mission-runner.ts'
import { rulesFor } from '../src/game/difficulty.ts'
import { Hull } from '../src/game/hull.ts'
import { Vessel, speedScale } from '../src/simulation/vessel.ts'
import { WindField, deadAngle, sailPush, wrapPi } from '../src/simulation/wind.ts'
import { Power } from '../src/simulation/power.ts'
import { HazardTracker, hazardsOf, kitsOf, pickKits, relative, repairKitAmount } from '../src/world/hazards.ts'
import { pathAlong } from '../src/game/ghost.ts'
import { SonarLog, makeFloor, pingSpacing, profileStats } from '../src/world/seafloor.ts'
import { notchTable } from '../src/simulation/throttle.ts'

const dt = 0.05
/**
 * 13G: the thrust a notched lever can give. The 13A lever stays at its notch (engine: reverse, stop, slow, medium, full; sail: furled to full in
 * quarters), so a pilot asking for 0.7 gets the nearest notch, as a player does. `BOT_LEVER=off` returns the old continuous pedal.
 */
export const snapToNotch = (thrust, mode) => {
  if (process.env.BOT_LEVER === 'off') return thrust
  let best = notchTable[mode][0].thrust
  for (const n of notchTable[mode]) if (Math.abs(n.thrust - thrust) < Math.abs(best - thrust) - 1e-9) best = n.thrust
  return best
}
const maxSeconds = 1500
const flat = { height: () => 0, rogue: undefined }
/** Seconds the bot takes to answer, by kind of question (it keeps sailing). */
const thinking = { quiz: 8, gate: 10, field: 7, strait: 0 }
/** Assumed pace of the diving objectives. */
const diveRates = { descend: 2.5, photoEvery: 25, plotEvery: 70, pingEvery: 3 }
const diveGoals = new Set(['depth-reach', 'river-ride', 'dive-find', 'biota-photo', 'census', 'sonar-profile'])
/** A goal the bot only fakes by waiting: diving work, and a sonar profile in a mission whose sonar does not work from the surface. */
const stubbed = (def, kind) => diveGoals.has(kind) && !(kind === 'sonar-profile' && def.sonar)

const deg = (r) => Math.round((r * 180) / Math.PI)

/** Two pilots: a good one, and a beginner who opens the sail only to 70%, looks less far ahead, answers slowly and re-plans every few seconds. */
export const skills = {
  mahir: { open: 1, gain: 1.6, look: 1, margin: 16, think: 1, replan: 0 },
  pemula: { open: 0.7, gain: 0.9, look: 0.5, margin: 9, think: 1.8, replan: 4 },
}

export function play(def, level, skill) {
  const pilot = skills[skill]
  const rules = rulesFor(level)
  const origin = { x: 0, z: 0, heading: 0 }
  const vessel = new Vessel()
  vessel.placeAt(0, 0, 0)
  const hull = new Hull()
  const hazards = hazardsOf(def, origin, rules.hazardDensity)
  const tracker = new HazardTracker(hazards)
  const kits = kitsOf(def, origin)
  const sail = def.wind
    ? {
        field: new WindField(def.windSeed ?? def.number * 7919 + 13, { from: origin.heading + def.wind.from, speed: def.wind.speed, shifts: def.wind.shifts }),
        power: new Power(1),
        wind: { from: origin.heading + def.wind.from, speed: def.wind.speed, gust: 0 },
      }
    : null
  let answered = 0
  const floor = makeFloor(def.floorSeed ?? def.number, origin.heading, origin)
  const sonar = new SonarLog()
  let lastPing = null
  const ghostTime = def.ghost
    ? pathAlong(
        def.id,
        def.ghost.path.map((p) => {
          const w = relative(origin, p.fwd, p.right)
          return { x: w.x, z: w.z }
        }),
        def.ghost.speed,
      ).time
    : undefined
  const runner = new MissionRunner(def, origin, {
    maxCheckpoints: rules.checkpoints ? rules.maxCheckpoints : 0,
    difficulty: level,
    ghostTime,
    quizStats: () => ({ firstTry: answered, combo: answered }),
  })

  let t = 0
  let outcome = null
  let heading = 0 // the course the pilot wants
  let tackSide = 0
  let pending = [] // questions waiting for the bot's answer: { at, }
  let rogue = null
  const dive = { depth: 0, life: 0, plots: 0, points: 0, clock: 0, goal: -1 }
  let lastView = null
  let engineHold = 0
  let nextPlan = 0
  let lastHeadingPlan = 0

  const handle = (events) => {
    for (const e of events) {
      if (e.type === 'mission-complete') outcome = { ok: true, stars: e.stars, time: e.time, hull: e.hull, score: e.score }
      else if (e.type === 'mission-failed') outcome = { ok: false, reason: e.reason, time: e.time, hull: hull.value }
      else if (e.type === 'quiz') pending.push({ at: t + thinking.quiz * pilot.think })
      else if (e.type === 'gate-quiz') pending.push({ at: t + thinking.gate * pilot.think })
      else if (e.type === 'field-quiz') pending.push({ at: t + thinking.field * pilot.think })
      else if (e.type === 'strait') pending.push({ at: t + thinking.strait })
      else if (e.type === 'rogue') rogue = { bearing: e.from, t0: t, eta: e.eta }
      else if (e.type === 'thunder') runner.act() // 'stop': the count is as long as the gap
    }
  }
  handle(runner.update(0, state()))

  function state() {
    const goal = runner.current
    const diving = goal && stubbed(def, goal.kind) ? true : false
    const s = {
      x: vessel.position.x,
      z: vessel.position.z,
      speed: diving ? 0 : vessel.speed,
      heading: vessel.heading,
      hull: hull.value,
      cargo: 100,
    }
    if (rogue) {
      const d = (t - rogue.t0 - rogue.eta) * 25
      s.rogue = { bearing: rogue.bearing, d, active: d < 60 }
      if (d > 60) rogue = null
    }
    if (def.sonar) s.profile = profileStats(sonar.points)
    if (diving) {
      s.depth = dive.depth
      s.inRiver = true
      s.whaleDistance = 6
      s.lifeFound = dive.life
      s.plotsDone = dive.plots
      s.profile = { points: dive.points, relief: dive.relief ?? 0 }
    }
    return s
  }

  /** Is the straight run from here along `h` for `len` metres clear of every hazard? */
  const clearRun = (h, len, margin) => {
    const sx = Math.sin(h),
      sz = -Math.cos(h)
    for (let d = 0; d <= len; d += 8) {
      const x = vessel.position.x + sx * d
      const z = vessel.position.z + sz * d
      for (const k of hazards) if (Math.hypot(k.x - x, k.z - z) < k.radius + margin) return false
    }
    return true
  }

  while (!outcome && t < maxSeconds) {
    // Answers that are due.
    while (pending.length && pending[0].at <= t) {
      pending.shift()
      answered++
      runner.quizDone()
    }
    const goal = runner.current
    const action = runner.action
    if (action === 'call' || action === 'start') runner.act()

    if (sail) {
      sail.field.update(dt)
      sail.wind = sail.field.state
    }

    // --- Where to go ---
    let target = null
    let radius = 0
    let kind = ''
    if (goal && goal.radius > 0 && !stubbed(def, goal.kind)) {
      target = { x: goal.x, z: goal.z }
      radius = goal.radius
      kind = goal.kind
    }
    // A repair kit nearby when the hull is hurt (or the mission counts kits).
    const wantsKits = def.bonus.kind === 'collect' || hull.value < 70
    if (target && wantsKits) {
      let best = null
      for (const k of kits) {
        if (k.taken) continue
        const dk = Math.hypot(k.x - vessel.position.x, k.z - vessel.position.z)
        const detour = dk + Math.hypot(k.x - target.x, k.z - target.z) - Math.hypot(target.x - vessel.position.x, target.z - vessel.position.z)
        if (detour < 250 && (!best || detour < best.detour)) best = { k, detour }
      }
      if (best) {
        target = { x: best.k.x, z: best.k.z }
        radius = 6
        kind = 'kit'
      }
    }
    let wantHeading = vessel.heading
    if (rogue && goal && goal.kind === 'heading-into') wantHeading = rogue.bearing
    else if (target) wantHeading = bearingTo(vessel.position.x, vessel.position.z, target.x, target.z)
    const distance = target ? Math.hypot(target.x - vessel.position.x, target.z - vessel.position.z) : Infinity

    // --- Pick a course: closest to the goal that the wind allows and the hazards leave clear ---
    let engine = false
    const replan = t >= nextPlan
    if (replan) nextPlan = t + pilot.replan
    if (sail && target && !replan) heading = lastHeadingPlan
    else if (sail && target) {
      let best = null
      for (let k = -18; k <= 18; k++) {
        const h = wantHeading + k * 0.1
        const push = sailPush(sail.wind, h, rules.windAssist)
        const progress = Math.cos(wrapPi(h - wantHeading)) * push.force
        const look = Math.max(60, vessel.speed * 6) * pilot.look
        if (!clearRun(h, Math.min(look, distance + 10), pilot.margin)) continue
        const sticky = Math.abs(wrapPi(h - vessel.heading)) < 0.12 ? 0.05 : 0
        const side = tackSide !== 0 && Math.sign(wrapPi(h - wantHeading)) === tackSide ? 0.08 : 0
        const score = progress + sticky + side
        if (!best || score > best.score) best = { h, score, push }
      }
      heading = best ? best.h : wantHeading
      if (best && Math.abs(wrapPi(heading - wantHeading)) > 0.15) tackSide = Math.sign(wrapPi(heading - wantHeading))
      else tackSide = 0
      // Into the wind and slow: use the engine while the battery lasts.
      engineHold = Math.max(0, engineHold - dt)
      if (best && best.score < 0.2 && sail.power.battery > 0.2 && skill === 'mahir') engineHold = 6
      engine = engineHold > 0 && sail.power.battery > 0.05
      if (engine) heading = wantHeading
      lastHeadingPlan = heading
    } else if (target) {
      heading = wantHeading
      for (let k = 0; k <= 18 && !clearRun(heading, Math.min(80 * pilot.look, distance + 10), pilot.margin); k++)
        heading = wantHeading + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.12
    } else if (def.sonar) {
      // Sail along the slope, towards the deep, and ping each time the boat is a spacing further on (even past what the goal asks: the bonus counts readings).
      heading = Math.atan2(floor.dx, -floor.dz)
      // With wind about, the slope may lie upwind: a pilot who has only the profile left to do switches the engine on.
      engine = !!sail && sail.power.battery > 0.05
    } else heading = vessel.heading

    // A raft is reached slowly and straight: with wind about, a careful pilot uses the engine for the last stretch.
    if (sail && kind === 'raft' && distance < 140 && sail.power.battery > 0.05) {
      engine = true
      heading = wantHeading
    }

    // --- Helm and throttle ---
    const diff = wrapPi(heading - vessel.heading)
    const turn = Math.max(-1, Math.min(1, diff * pilot.gain))
    let thrust = pilot.open
    if (kind === 'raft') {
      const speed = Math.abs(vessel.speed)
      const wanted = Math.max(2, Math.min(40, (distance - radius) / 3))
      thrust = speed > wanted + 1 ? -0.6 : speed < wanted ? 0.7 * pilot.open : 0
      if (distance <= radius) thrust = speed > 3 ? -0.6 : 0
    } else if (distance < 140 && Math.abs(diff) > 0.5) thrust = pilot.open * 0.45 // easing off to come round on the goal

    // --- Step the boat ---
    const diving = goal && stubbed(def, goal.kind)
    if (!diving) {
      let drive
      if (sail) {
        sail.power.setMode(engine ? 'engine' : 'sail')
        const push = sailPush(sail.wind, vessel.heading, rules.windAssist)
        drive = { mode: sail.power.mode, push: push.push, luff: push.luff }
      }
      vessel.speedLimit = null
      vessel.slowdown = 0
      thrust = snapToNotch(thrust, sail && !engine ? 'sail' : 'engine')
      vessel.step(dt, flat, { thrust, turn }, drive)
      if (sail) sail.power.update(dt, { load: vessel.engineLoad, calm: 0.5 })
      hull.update(dt, { slam: 0, roll: 0, speed: vessel.speed, crest: false }, rules)
      const c = tracker.step(dt, { x: vessel.position.x, z: vessel.position.z, heading: vessel.heading }, vessel.speed, rules)
      if (c.speedCap !== null) vessel.speedLimit = c.speedCap
      vessel.slowdown = c.slow
      if (c.stop && c.push) vessel.bump(c.push.x, c.push.z)
      if (c.damage > 0) hull.hit(c.damage)
      if (def.sonar && (!lastPing || Math.hypot(vessel.position.x - lastPing.x, vessel.position.z - lastPing.z) >= pingSpacing)) {
        sonar.ping(floor, vessel.position.x, vessel.position.z)
        lastPing = { x: vessel.position.x, z: vessel.position.z }
      }
      const gained = pickKits(kits, vessel.position)
      if (gained > 0) {
        hull.heal(gained)
        runner.addCollected(gained / repairKitAmount)
      }
    } else {
      // Diving: the boat waits and the objective's numbers move at the assumed pace.
      if (dive.goal !== runner.current.index) {
        Object.assign(dive, { goal: runner.current.index, clock: 0 })
      }
      dive.clock += dt
      dive.depth = Math.min(1e4, dive.depth + diveRates.descend * dt)
      dive.life = Math.floor(dive.clock / diveRates.photoEvery)
      dive.plots = Math.floor(dive.clock / diveRates.plotEvery)
      dive.points = Math.floor(dive.clock / diveRates.pingEvery)
      dive.relief = 1e4
    }
    if (process.env.TRACE && Math.abs(t % 10) < dt) console.log(`t=${t.toFixed(0)} pos=(${vessel.position.x.toFixed(0)},${vessel.position.z.toFixed(0)}) hdg=${deg(vessel.heading)} want=${deg(heading)} spd=${vessel.speed.toFixed(1)} goal=${runner.current ? runner.current.index : '-'}`)
    t += dt
    handle(runner.update(dt, state()))
  }
  if (!outcome) {
    const g = runner.viewFrom(vessel.position)
    outcome = {
      ok: false,
      reason: 'timeout',
      time: runner.elapsed,
      hull: hull.value,
      note: g ? `di tujuan ${g.index + 1} (${g.kind}), jarak ${Math.round(g.distance ?? -1)} m, kecepatan ${vessel.speed.toFixed(1)} m/s` : '',
    }
  }
  return { ...outcome, par: def.par, hazards: hazards.length }
}
export { angleBetween, speedScale }
