// Nature info cards (12C2): one per kind of phenomenon. The words live in `ui/strings.ts` (`alam.<kind>.title|text|fact|warn`).
// `perluCekGuru` marks what a teacher should check before using it in class; nothing here is invented, but the
// two flagged cards touch larger topics (ocean currents, volcanoes) that are only summarised.
import type { Kind } from '../world/phenomena.ts'

export interface AlamCard {
  kind: Kind
  /** Inner markup of a 24x24 stroke icon. */
  icon: string
  perluCekGuru: boolean
}

export const alamCards: Record<Kind, AlamCard> = {
  waterspout: { kind: 'waterspout', icon: '<path d="M4 5h16M6 9h12M8 13h8M10 17h4M12 21v-1"/>', perluCekGuru: false },
  whirlpool: { kind: 'whirlpool', icon: '<circle cx="12" cy="12" r="9"/><path d="M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0M12 8a4 4 0 1 1-4 4"/>', perluCekGuru: false },
  current: { kind: 'current', icon: '<path d="M3 8h13l-3-3M21 16H8l3 3M3 12h18"/>', perluCekGuru: true },
  fog: { kind: 'fog', icon: '<path d="M4 8h12M8 12h12M4 16h12M8 20h8"/>', perluCekGuru: false },
  debris: { kind: 'debris', icon: '<path d="M6 7l5-3 2 4-5 3zM13 14l5-2 2 4-5 2zM4 18h4"/>', perluCekGuru: false },
  fad: { kind: 'fad', icon: '<path d="M6 4v16M6 5h9l-2 3 2 3H6M3 20h6M16 20a2 2 0 1 0 4 0a2 2 0 1 0-4 0"/>', perluCekGuru: false },
  ship: { kind: 'ship', icon: '<path d="M3 15l2 4h14l2-4zM7 15V9h10v6M10 9V6h4v3"/>', perluCekGuru: false },
  pumice: { kind: 'pumice', icon: '<path d="M5 15a4 4 0 0 1 4-5a5 5 0 0 1 9 2a3 3 0 0 1 1 6H6a3 3 0 0 1-1-3zM9 15h.01M13 14h.01M15 17h.01"/>', perluCekGuru: true },
}
