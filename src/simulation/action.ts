// 13A: what the one big button does right now. Pure and tested.
export type ActionId = 'answer' | 'dive' | 'surface' | 'photo' | 'sonar' | 'boost' | 'horn'

export interface ActionState {
  /** A gate is close and the answer card is ready to open. */
  gateReady: boolean
  /** The mission (or free roam) offers a dive here. */
  diveWanted: boolean
  submerged: boolean
  rising: boolean
  /** A photographable animal is within photo range. */
  biotaInRange: boolean
  /** Already in the biota camera: the shutter has its own button. */
  photoMode: boolean
  /** The mission uses the sonar. */
  sonar: boolean
  /** Stored powers. */
  boosts: number
}

/** Nothing going on. */
export const quiet: ActionState = {
  gateReady: false,
  diveWanted: false,
  submerged: false,
  rising: false,
  biotaInRange: false,
  photoMode: false,
  sonar: false,
  boosts: 0,
}

/**
 * Priority: answer a gate, dive or surface, photo, sonar, use a power, horn. Under water the button brings the boat
 * up; the one exception is an animal in photo range (otherwise a photo could never be the main action, because
 * photos are taken under water).
 */
export function actionFor(s: ActionState): ActionId {
  if (s.submerged) {
    if (s.biotaInRange && !s.photoMode && !s.rising) return 'photo'
    return 'surface'
  }
  if (s.gateReady) return 'answer'
  if (s.diveWanted) return 'dive'
  if (s.biotaInRange) return 'photo'
  if (s.sonar) return 'sonar'
  if (s.boosts > 0) return 'boost'
  return 'horn'
}
