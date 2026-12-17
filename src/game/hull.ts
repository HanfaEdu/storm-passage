// Hull integrity for missions: 100 down to 0. Pure logic, fed once per step
// with what the vessel feels. Slow, careful sailing in heavy water repairs it.
export interface HullFeel {
  slam: number // 0..1 bow impact from the vessel
  roll: number // radians
  speed: number // m/s over the water
  /** True while a rogue crest is on top of the boat. */
  crest: boolean
}

export const hullRules = {
  slamThreshold: 0.35,
  slamRate: 3, // per second per unit of slam above the threshold
  spikeLevel: 0.8,
  spikeDamage: 0.35,
  spikeGap: 0.6, // seconds between single hits
  beamRoll: 0.6,
  beamDamage: 25,
  beamGap: 2,
  repairRate: 0.4,
  repairSpeed: 3,
  repairQuiet: 5, // seconds without a slam before repairs start
}

/** What a difficulty level changes about the hull. */
export interface HullRules {
  hullDamage: number
  autoRepair: boolean
}

const standardRules: HullRules = { hullDamage: 1, autoRepair: true }

export class Hull {
  value = 100
  private quiet = Infinity
  private spikeWait = 0
  private beamWait = 0

  reset() {
    this.value = 100
    this.quiet = Infinity
    this.spikeWait = this.beamWait = 0
  }

  /** Set the hull directly, e.g. when a run starts again from a checkpoint. */
  restore(value: number) {
    this.value = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 100
    this.quiet = Infinity
    this.spikeWait = this.beamWait = 0
  }

  /** Damage from outside the sea model (reefs, rocks); already scaled by the difficulty. */
  hit(amount: number) {
    if (amount > 0) {
      this.value = Math.max(0, this.value - amount)
      this.quiet = 0
    }
  }

  /** Repair kit: adds up to 100 and never past it. */
  heal(amount: number) {
    this.value = Math.min(100, this.value + Math.max(0, amount))
  }

  get broken() {
    return this.value <= 0
  }

  update(dt: number, feel: HullFeel, rules: HullRules = standardRules) {
    const r = hullRules
    this.spikeWait = Math.max(0, this.spikeWait - dt)
    this.beamWait = Math.max(0, this.beamWait - dt)
    if (feel.slam > 0.1) this.quiet = 0
    else this.quiet += dt
    let damage = Math.max(0, feel.slam - r.slamThreshold) * r.slamRate * dt
    if (feel.slam > r.spikeLevel && this.spikeWait === 0) {
      damage += r.spikeDamage
      this.spikeWait = r.spikeGap
    }
    if (feel.crest && Math.abs(feel.roll) > r.beamRoll && this.beamWait === 0) {
      damage += r.beamDamage
      this.beamWait = r.beamGap
    }
    damage *= rules.hullDamage
    if (damage > 0) this.value = Math.max(0, this.value - damage)
    else if (rules.autoRepair && feel.speed < r.repairSpeed && this.quiet > r.repairQuiet)
      this.value = Math.min(100, this.value + r.repairRate * dt)
  }
}

/**
 * Strength of the red edge on screen: nothing above half hull, rising to full
 * at zero, and below a quarter it pulses (about 1.4 Hz) so it cannot be missed.
 */
export function damageLevel(hull: number, time: number) {
  const base = Math.min(1, Math.max(0, (50 - hull) / 50))
  if (base === 0) return 0
  if (hull >= 25) return base * 0.6
  const pulse = 0.5 + 0.5 * Math.sin(time * Math.PI * 2 * 1.4)
  return base * (0.55 + 0.45 * pulse)
}
