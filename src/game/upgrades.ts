// The Pinisi-X shipyard (12E): four parts, three tiers each, paid with Keping Rempah. Prices and effects come from this
// one table. No upgrade is needed to finish a mission: the base boat is the reference every mission is balanced for.
export type PartId = 'layar' | 'lambung' | 'baterai' | 'lampu'
export const partIds: readonly PartId[] = ['layar', 'lambung', 'baterai', 'lampu']
export const maxTier = 3
/** Price of tier 1, 2 and 3 of any part. */
export const tierPrices: readonly number[] = [150, 350, 700]

export type Upgrades = Record<PartId, number>

export const noUpgrades = (): Upgrades => ({ layar: 0, lambung: 0, baterai: 0, lampu: 0 })

/** What one tier adds, per part. The text in the shipyard is written from these numbers. */
export const perTier = {
  /** Woven Sail: sail push +6%, dead zone −3° (the angle you cannot sail into the wind). */
  layar: { gain: 0.06, deadDegrees: 3 },
  /** Ulin Hull: hull damage −10%. */
  lambung: { damage: 0.1 },
  /** Solar Battery: capacity +20%, charge rate +15%. */
  baterai: { capacity: 0.2, charge: 0.15 },
  /** Lamps and Radar: radar range +100 m, Eagle Eye +5 s. */
  lampu: { radar: 100, eagle: 5 },
} as const

/** The multipliers and bonuses the game applies. All neutral (1 or 0) with no upgrades. */
export interface Gear {
  /** Multiplier on the sail's push. */
  sailGain: number
  /** Radians taken off the dead zone. */
  deadTrim: number
  /** Multiplier on hull damage. */
  hullDamage: number
  /** Multiplier on how long a full battery lasts under the engine. */
  batteryCapacity: number
  /** Multiplier on the solar charge rate. */
  solarCharge: number
  /** Extra radar range, metres. */
  radarBonus: number
  /** Extra seconds of the Eagle Eye power. */
  eagleBonus: number
}

export const clampTier = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(maxTier, Math.max(0, Math.floor(n))) : 0)

export function gearOf(u: Upgrades): Gear {
  const t = { layar: clampTier(u.layar), lambung: clampTier(u.lambung), baterai: clampTier(u.baterai), lampu: clampTier(u.lampu) }
  return {
    sailGain: 1 + perTier.layar.gain * t.layar,
    deadTrim: (perTier.layar.deadDegrees * t.layar * Math.PI) / 180,
    hullDamage: 1 - perTier.lambung.damage * t.lambung,
    batteryCapacity: 1 + perTier.baterai.capacity * t.baterai,
    solarCharge: 1 + perTier.baterai.charge * t.baterai,
    radarBonus: perTier.lampu.radar * t.lampu,
    eagleBonus: perTier.lampu.eagle * t.lampu,
  }
}

/** Price of the next tier of `part`, or null when it is fully upgraded. */
export function nextPrice(u: Upgrades, part: PartId): number | null {
  const tier = clampTier(u[part])
  return tier >= maxTier ? null : tierPrices[tier]
}

export interface Wallet {
  coins: number
  upgrades: Upgrades
}

/** Buy the next tier of `part`. Returns the new wallet, or null when it is maxed out or too expensive. */
export function buy(w: Wallet, part: PartId): Wallet | null {
  const price = nextPrice(w.upgrades, part)
  if (price === null || w.coins < price) return null
  return { coins: w.coins - price, upgrades: { ...w.upgrades, [part]: clampTier(w.upgrades[part]) + 1 } }
}

/** Read stored upgrades: unknown parts are dropped, tiers are clamped to 0..3. */
export function sanitizeUpgrades(raw: unknown): Upgrades {
  const out = noUpgrades()
  if (!raw || typeof raw !== 'object') return out
  const o = raw as Record<string, unknown>
  for (const id of partIds) out[id] = clampTier(o[id])
  return out
}

/** Everything the base boat is missing: the cost of buying all 12 tiers. */
export const fullPrice = partIds.length * tierPrices.reduce((a, b) => a + b, 0)
