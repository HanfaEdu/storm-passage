// Finding the mission reef plots (13-0). Pure: the plots are labelled Terumbu A, B, ... in the order the mission lists
// them; the guide points to the nearest one whose census is not done yet; and the census may start only when the boat
// is close enough above the coral to count fish.
import type { ReefSite } from './seafloor.ts'

/** The census starts only when the boat is at most this many metres above the coral. */
export const censusReach = 8

export const reefLetter = (index: number) => String.fromCharCode(65 + index)

export interface ReefTarget {
  index: number
  letter: string
  x: number
  z: number
  radius: number
  /** Metres from the boat to the plot's centre. */
  distance: number
  /** Bearing to the centre, heading convention (0 = north = -Z, clockwise). */
  bearing: number
  /** The boat is over the plot (inside its radius). */
  here: boolean
}

/** The nearest plot whose census is not done, or null when all are done. `done` tells by the plot's health. */
export function nextReef(boat: { x: number; z: number }, reefs: readonly ReefSite[], done: (r: ReefSite) => boolean): ReefTarget | null {
  let best: ReefTarget | null = null
  reefs.forEach((r, index) => {
    if (done(r)) return
    const distance = Math.hypot(r.x - boat.x, r.z - boat.z)
    if (best && best.distance <= distance) return
    best = {
      index,
      letter: reefLetter(index),
      x: r.x,
      z: r.z,
      radius: r.radius,
      distance,
      bearing: Math.atan2(r.x - boat.x, -(r.z - boat.z)),
      here: distance <= r.radius,
    }
  })
  return best
}

/** Metres between the boat and the floor under it (`boatY` is negative below the surface). */
export const floorGap = (floorDepth: number, boatY: number) => Math.max(0, floorDepth + boatY)

export type CensusOffer = { ready: true } | { ready: false; gap: number }

/** Whether the census button is live: over a plot and at most `censusReach` metres above the coral. */
export function censusOffer(overPlot: boolean, gap: number): CensusOffer | null {
  if (!overPlot) return null
  return gap <= censusReach ? { ready: true } : { ready: false, gap: Math.ceil(gap) }
}
