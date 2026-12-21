import { radarPoint } from '../game/nav.ts'

export interface RadarItem {
  x: number
  z: number
  kind: 'goal' | 'next' | 'done' | 'creature' | 'hazard' | 'kit' | 'reef' | 'life'
  /** The letter beside a reef plot's ring. */
  label?: string
  /** A reef plot whose census is done: drawn faint. */
  faint?: boolean
}

/** Radar range in metres; the shipyard's Lamps and Radar add to it (12E). */
export const baseRadarRange = 400

/** A small heading-up radar on a 2D canvas, drawn a few times a second. */
export class Radar {
  private readonly canvas = document.getElementById('radar') as HTMLCanvasElement
  private readonly g = this.canvas.getContext('2d')!
  /** Metres from the centre to the rim. */
  range = baseRadarRange
  private size = 0
  private ratio = 1

  private fit() {
    const css = this.canvas.clientWidth
    const ratio = Math.min(2, devicePixelRatio || 1)
    if (css === this.size && ratio === this.ratio) return
    this.size = css
    this.ratio = ratio
    this.canvas.width = this.canvas.height = Math.round(css * ratio)
  }

  show(on: boolean) {
    this.canvas.hidden = !on
  }

  draw(boatX: number, boatZ: number, heading: number, items: RadarItem[]) {
    if (this.canvas.hidden) return
    this.fit()
    const { g } = this
    const px = this.size * this.ratio
    if (px === 0) return
    const mid = px / 2
    const rim = mid - 2 * this.ratio
    g.clearRect(0, 0, px, px)
    g.lineWidth = this.ratio
    g.strokeStyle = '#ffffff2e'
    for (const f of [0.5, 1]) {
      g.beginPath()
      g.arc(mid, mid, rim * f, 0, Math.PI * 2)
      g.stroke()
    }
    g.beginPath()
    g.moveTo(mid, mid - rim)
    g.lineTo(mid, mid + rim)
    g.moveTo(mid - rim, mid)
    g.lineTo(mid + rim, mid)
    g.stroke()
    for (const item of items) {
      const b = radarPoint(item.x - boatX, item.z - boatZ, heading, this.range)
      const x = mid + b.x * rim
      const y = mid + b.y * rim
      const r = (item.kind === 'goal' ? 4.5 : item.kind === 'life' ? 2.4 : 3.2) * this.ratio
      if (item.kind === 'reef') {
        // A ring with its letter: a reef plot to dive on (13-0).
        g.strokeStyle = item.faint ? '#7fe0d060' : '#7fe0d0'
        g.lineWidth = 1.6 * this.ratio
        g.beginPath()
        g.arc(x, y, 5.6 * this.ratio, 0, Math.PI * 2)
        g.stroke()
        g.fillStyle = item.faint ? '#7fe0d070' : '#d9fff7'
        g.font = `bold ${Math.round(8 * this.ratio)}px sans-serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(item.label ?? '', x, y + 0.5 * this.ratio)
        g.lineWidth = this.ratio
        g.strokeStyle = '#ffffff2e'
        continue
      }
      g.fillStyle =
        item.kind === 'goal'
          ? '#ffbc74'
          : item.kind === 'next'
            ? '#ffffffb0'
            : item.kind === 'done'
              ? '#ffffff40'
              : item.kind === 'hazard'
                ? '#ff7a3dd0'
                : item.kind === 'kit'
                  ? '#6fe39a'
                  : item.kind === 'life'
                    ? '#ffe9a8e0'
                    : '#7fd8ffa0'
      g.beginPath()
      if (item.kind === 'goal' || item.kind === 'next') {
        g.moveTo(x, y - r)
        g.lineTo(x + r, y)
        g.lineTo(x, y + r)
        g.lineTo(x - r, y)
        g.closePath()
      } else g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
    }
    // The boat, always facing up.
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.moveTo(mid, mid - 6 * this.ratio)
    g.lineTo(mid + 4 * this.ratio, mid + 5 * this.ratio)
    g.lineTo(mid, mid + 3 * this.ratio)
    g.lineTo(mid - 4 * this.ratio, mid + 5 * this.ratio)
    g.closePath()
    g.fill()
  }
}
