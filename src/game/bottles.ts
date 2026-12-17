// "Botol Pesan" (12D4): message bottles floating on the sea. Taking one opens a short question; a right answer
// adds a Knowledge Card to the journal. A wrong answer loses the bottle (it is back the next time the mission is played).
// Pure logic: no DOM, no Three.js.

/** A bottle's place, set by the mission like a goal: `fwd` ahead of the start, `right` to starboard. */
export interface BottleSpot {
  fwd: number
  right: number
}

export interface Bottle {
  x: number
  z: number
  /** 'floating' until the boat reaches it; then 'open' while its question is up; then 'won' or 'lost'. */
  state: 'floating' | 'open' | 'won' | 'lost'
}

/** The boat picks a bottle up when it is this close, metres. */
export const bottleRadius = 16

/** Bottles of a mission in world coordinates; `at` converts a spot into world x and z. */
export function bottlesOf(spots: readonly BottleSpot[] | undefined, at: (fwd: number, right: number) => { x: number; z: number }): Bottle[] {
  return (spots ?? []).map((s) => ({ ...at(s.fwd, s.right), state: 'floating' as const }))
}

/**
 * The first floating bottle within reach of the boat, or -1. Only one bottle is open at a time: while any is
 * open, nothing else is picked up (the question must be answered first).
 */
export function reachedBottle(bottles: readonly Bottle[], pose: { x: number; z: number }): number {
  if (bottles.some((b) => b.state === 'open')) return -1
  return bottles.findIndex((b) => b.state === 'floating' && Math.hypot(b.x - pose.x, b.z - pose.z) <= bottleRadius)
}

/** Settle a bottle after its question: right → won, wrong → lost. Returns false for a bottle that was not open. */
export function settleBottle(bottles: Bottle[], index: number, right: boolean): boolean {
  const b = bottles[index]
  if (!b || b.state !== 'open') return false
  b.state = right ? 'won' : 'lost'
  return true
}

/** How many bottles were won (for the `collect` bonus and the summary). */
export const bottlesWon = (bottles: readonly Bottle[]) => bottles.filter((b) => b.state === 'won').length

/** The journal key of a Knowledge Card. The text comes from the question's own explanation. */
export const cardKey = (questionId: string) => `kartu:${questionId}`
export const isCardKey = (key: string) => key.startsWith('kartu:')
export const cardQuestion = (key: string) => (isCardKey(key) ? key.slice('kartu:'.length) : null)
