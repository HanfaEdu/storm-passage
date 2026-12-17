// "12/30 cards" (12E): everything the student can collect, counted in one place.
export interface CollectionInput {
  /** Journal keys the student has: discoveries (`whale`, …) and Knowledge Cards (`kartu:<id>`). */
  journal: readonly string[]
  /** Nature info cards seen, by kind. */
  nature: readonly string[]
  /** Sea animals identified with the key. */
  biotaKnown: number
  /** How many Knowledge Cards exist (every bottle spot of every mission). */
  bottleTotal: number
  /** How many sea animals there are, and how many kinds of phenomena have a card. */
  biotaTotal: number
  natureTotal: number
}

export const discoveries = ['whale', 'jellyfish', 'abyss', 'rogue'] as const

export interface Collection {
  have: number
  total: number
  parts: { id: 'kartu' | 'alam' | 'biota' | 'temuan'; have: number; total: number }[]
}

export function collection(i: CollectionInput): Collection {
  const cards = new Set(i.journal.filter((k) => k.startsWith('kartu:')))
  const found = discoveries.filter((d) => i.journal.includes(d)).length
  const parts: Collection['parts'] = [
    { id: 'kartu', have: Math.min(cards.size, i.bottleTotal), total: i.bottleTotal },
    { id: 'alam', have: Math.min(new Set(i.nature).size, i.natureTotal), total: i.natureTotal },
    { id: 'biota', have: Math.min(i.biotaKnown, i.biotaTotal), total: i.biotaTotal },
    { id: 'temuan', have: found, total: discoveries.length },
  ]
  return { have: parts.reduce((s, p) => s + p.have, 0), total: parts.reduce((s, p) => s + p.total, 0), parts }
}
