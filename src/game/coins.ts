// Keping Rempah (12E): the shipyard's currency. How much a run earns, from one place.
/** For the mission's stars: 0 stars none (a failed run), then 50, 100, 150. */
export const starCoins: readonly number[] = [0, 50, 100, 150]
/** For a bottle opened right: 25. */
export const bottleCoins = 25
/** For reaching an answer combo of 5 (once per run): 50. */
export const comboCoins = 50
/** The combo level that earns it. */
export const comboLevel = 5
/** One coin per this many score points. */
export const scorePerCoin = 50

/** Coins for finishing a mission: the star bonus plus score ÷ 50 (rounded down). */
export function missionCoins(stars: number, score: number): number {
  const s = Math.min(3, Math.max(0, Math.floor(Number.isFinite(stars) ? stars : 0)))
  const points = Number.isFinite(score) ? Math.max(0, score) : 0
  return starCoins[s] + Math.floor(points / scorePerCoin)
}

/** Coins are whole numbers between 0 and 999 999. */
export const clampCoins = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(999_999, Math.max(0, Math.floor(n))) : 0)
