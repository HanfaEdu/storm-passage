// 13B: where everything goes on a saved picture. Pure numbers and text: no DOM, no Three, so it can be tested.

export type Frame = 'plain' | 'voyage' | 'biota' | 'note'
export type ShotPlace = 'play' | 'result' | 'biota' | 'note'

/** What a picture is made of; every text is already in the player's language. */
export interface ShotRequest {
  frame: Frame
  /** The mission's name (Voyage Card) or the page's title (cards). */
  title: string
  stars?: number
  score?: number
  lines?: string[]
  /** The inside of a 24×24 SVG icon (the biota card). */
  icon?: string
  /** True when the live canvas is the background (play and result); false for cards on their own background. */
  scene: boolean
}

export const defaultShipName = 'Pinisi-X'
export const maxShipName = 24
export const maxSide = 1600

/** The picture keeps the canvas's shape; its long side is at most 1600 px (smaller canvases stay as they are). */
export function snapshotSize(width: number, height: number, cap = maxSide) {
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))
  const long = Math.max(w, h)
  if (long <= cap) return { w, h }
  const k = cap / long
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

/** The ship's name as the student typed it: trimmed, short, never empty. */
export function shipNameOf(raw: string | undefined) {
  const name = (raw ?? '').trim().slice(0, maxShipName).trim()
  return name || defaultShipName
}

/** Which frames each place offers. */
export function shotFrames(place: ShotPlace): Frame[] {
  if (place === 'play') return ['plain', 'voyage']
  if (place === 'result') return ['voyage']
  return [place]
}

export function snapshotFilename(mission: string, date: string) {
  const slug = mission
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return ['nusantara-x', slug, date].filter(Boolean).join('-') + '.jpg'
}

/** Break text into lines that `fits` (a width test from the canvas). A word longer than a line stays whole. */
export function wrapText(text: string, fits: (line: string) => boolean) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (line && !fits(next)) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

export interface Place {
  x: number
  y: number
  size: number
  align: 'left' | 'right' | 'center'
}
export interface Layout {
  logo: { x: number; y: number; w: number; h: number; size: number }
  band: { x: number; y: number; w: number; h: number } | null
  facts: Record<string, Place>
  title?: Place
  icon?: { x: number; y: number; size: number }
  text?: { x: number; y: number; w: number; h: number; size: number; gap: number }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function snapshotLayout(w: number, h: number, frame: Frame): Layout {
  const unit = Math.min(w, h)
  const size = clamp(Math.round(unit * 0.035), 12, 36)
  const pad = Math.round(unit * 0.03)
  const logoW = Math.round(size * 7.2)
  const logoH = Math.round(size * 1.3)
  const logo = { x: w - pad - logoW, y: h - pad - logoH, w: logoW, h: logoH, size }
  if (frame === 'plain') return { logo, band: null, facts: {} }
  if (frame === 'voyage') {
    const bandH = clamp(Math.round(h * 0.16), 64, Math.round(h * 0.3))
    const band = { x: 0, y: h - bandH, w, h: bandH }
    const big = clamp(Math.round(bandH * 0.3), 12, 40)
    const small = clamp(Math.round(bandH * 0.2), 9, 26)
    const left = Math.round(pad * 1.2)
    const right = w - left
    const row1 = band.y + Math.round(bandH * 0.42)
    const row2 = band.y + Math.round(bandH * 0.78)
    return {
      logo: { ...logo, y: band.y - logoH - Math.round(pad * 0.4) },
      band,
      facts: {
        mission: { x: left, y: row1, size: big, align: 'left' },
        ship: { x: left, y: row2, size: small, align: 'left' },
        date: { x: Math.round(w * 0.5), y: row2, size: small, align: 'center' },
        stars: { x: right, y: row2, size: small, align: 'right' },
        score: { x: right, y: row1, size: big, align: 'right' },
      },
    }
  }
  // Cards on their own background (the biota card and the notebook page).
  const margin = Math.round(w * 0.08)
  const titleSize = clamp(Math.round(w * 0.06), 20, 90)
  const textSize = clamp(Math.round(w * 0.034), 12, 44)
  const top = frame === 'biota' ? Math.round(h * 0.34) : Math.round(h * 0.16)
  return {
    logo,
    band: null,
    facts: {},
    title: { x: Math.round(w / 2), y: top - Math.round(titleSize * 0.4), size: titleSize, align: 'center' },
    icon: frame === 'biota' ? { x: Math.round(w / 2), y: Math.round(h * 0.17), size: Math.round(h * 0.18) } : undefined,
    text: { x: margin, y: top + Math.round(titleSize * 0.8), w: w - 2 * margin, h: h - top - Math.round(titleSize * 0.8) - logoH - 2 * pad, size: textSize, gap: Math.round(textSize * 0.45) },
  }
}
