// Sail patterns and hull colours (12E), opened by the total stars earned. Purely cosmetic: nothing here changes how the
// boat sails. The patterns are drawn in the sail shader (`uPattern`), the colours tint the painted hull.
export interface SailLook {
  id: string
  /** Total stars needed to open it. */
  stars: number
  /** Value of the sail shader's `uPattern` (0 plain, 1 weave, 2 songket, 3 kawung). */
  pattern: number
}
export interface HullLook {
  id: string
  stars: number
  /** Multiplier on the painted hull colour. */
  tint: [number, number, number]
}

export const sailLooks: readonly SailLook[] = [
  { id: 'polos', stars: 0, pattern: 0 },
  { id: 'tenun', stars: 10, pattern: 1 },
  { id: 'songket', stars: 18, pattern: 2 },
  { id: 'kawung', stars: 24, pattern: 3 },
]
export const hullLooks: readonly HullLook[] = [
  { id: 'kayu', stars: 0, tint: [1, 1, 1] },
  { id: 'merah', stars: 6, tint: [1.6, 0.5, 0.45] },
  { id: 'biru', stars: 14, tint: [0.5, 0.85, 1.6] },
  { id: 'hijau', stars: 22, tint: [0.6, 1.4, 0.7] },
]

export interface Look {
  sail: string
  hull: string
}
export const defaultLook = (): Look => ({ sail: 'polos', hull: 'kayu' })

/** Total stars over all missions. */
export const totalStars = (best: Record<string, { stars: number }>) => Object.values(best).reduce((sum, b) => sum + b.stars, 0)

export const sailUnlocked = (look: SailLook, stars: number) => stars >= look.stars
export const hullUnlocked = (look: HullLook, stars: number) => stars >= look.stars

/** The sail and hull to draw: a locked or unknown choice falls back to the plain default. */
export function resolveLook(look: Look, stars: number): { sail: SailLook; hull: HullLook } {
  const sail = sailLooks.find((s) => s.id === look.sail && sailUnlocked(s, stars)) ?? sailLooks[0]
  const hull = hullLooks.find((h) => h.id === look.hull && hullUnlocked(h, stars)) ?? hullLooks[0]
  return { sail, hull }
}

/** Read a stored choice; ids that do not exist go back to the default. */
export function sanitizeLook(raw: unknown): Look {
  const out = defaultLook()
  if (!raw || typeof raw !== 'object') return out
  const o = raw as Record<string, unknown>
  if (typeof o.sail === 'string' && sailLooks.some((s) => s.id === o.sail)) out.sail = o.sail
  if (typeof o.hull === 'string' && hullLooks.some((h) => h.id === o.hull)) out.hull = o.hull
  return out
}
