// A simple line chart as numbers: points mapped into a box, ready for an SVG path. Pure; the UI draws it.
export interface Point {
  x: number
  y: number
}

export interface Chart {
  /** An SVG path (`M x y L x y ...`) or an empty string for fewer than two points. */
  path: string
  /** Where to draw a dot for each point (a single point still shows as one dot). */
  dots: Point[]
  xmax: number
  ymax: number
  /** True when there is nothing to draw. */
  empty: boolean
}

const r = (n: number) => Math.round(n * 10) / 10

/** Map `points` into a `width` × `height` box with `pad` around it. Handles no points, one point and equal values without NaN. */
export function chartOf(points: readonly Point[], width: number, height: number, pad = 8): Chart {
  const good = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
  if (good.length === 0) return { path: '', dots: [], xmax: 0, ymax: 0, empty: true }
  const xs = good.map((p) => p.x)
  const ys = good.map((p) => p.y)
  const xmin = Math.min(...xs)
  const xmax = Math.max(...xs)
  const ymin = Math.min(0, ...ys)
  const ymax = Math.max(...ys)
  const w = Math.max(1, width - pad * 2)
  const h = Math.max(1, height - pad * 2)
  const sx = (x: number) => (xmax === xmin ? pad + w / 2 : pad + ((x - xmin) / (xmax - xmin)) * w)
  const sy = (y: number) => (ymax === ymin ? pad + h / 2 : pad + h - ((y - ymin) / (ymax - ymin)) * h)
  const dots = good.map((p) => ({ x: r(sx(p.x)), y: r(sy(p.y)) }))
  const path = good.length >= 2 ? dots.map((d, i) => `${i === 0 ? 'M' : 'L'}${d.x} ${d.y}`).join(' ') : ''
  return { path, dots, xmax, ymax, empty: false }
}
