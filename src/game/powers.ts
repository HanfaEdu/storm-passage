// Powers earned by right answers (12D3). Pure: which power a right answer gives and the numbers of each effect.
import type { Power } from './combo.ts'

export const powerNumbers = {
  /** Seconds of wind from behind the boat. */
  tailwind: 12,
  /** Battery fraction added. */
  solar: 0.4,
  /** Hull points mended. */
  patch: 20,
  /** Seconds, and the radius (m) within which hazards light up. */
  eagle: 20,
  eagleRadius: 300,
  /** The next rogue wave comes this fraction as high. */
  calm: 0.6,
} as const

export interface RewardContext {
  /** Battery 0..1, or null when the mission has no wind/battery. */
  battery: number | null
  hull: number
  /** The mission has reefs or rocks. */
  hazards: boolean
  /** The mission has wind (so a tailwind means something). */
  wind: boolean
  /** The mission has a big wave scripted. */
  waves: boolean
}

/** The powers that make sense in this mission, with weights: a low battery makes Solar Charge likelier, and so on. */
export function rewardWeights(c: RewardContext): [Power, number][] {
  const out: [Power, number][] = []
  if (c.wind) out.push(['angin-buritan', 2])
  if (c.battery !== null) out.push(['isi-surya', c.battery < 0.3 ? 5 : 1])
  out.push(['tambal-lambung', c.hull < 60 ? 4 : 1])
  if (c.hazards) out.push(['mata-elang', 2])
  if (c.waves) out.push(['penenang-ombak', 2])
  return out
}

/** Pick one by weight with `random` in [0, 1). */
export function chooseReward(c: RewardContext, random: () => number = Math.random): Power {
  const list = rewardWeights(c)
  const total = list.reduce((s, [, w]) => s + w, 0)
  let r = random() * total
  for (const [p, w] of list) {
    r -= w
    if (r < 0) return p
  }
  return list[list.length - 1][0]
}

/** Hull damage of a wrong gate: none on Easy, 5 on Normal, a little more on Hard. */
export const wrongGateDamage = (level: string) => (level === 'mudah' ? 0 : level === 'sulit' ? 7 : 5)
