// 13B: draws the saved picture on a 2D canvas and hands it to the share sheet or a download.
// Nothing here is sent anywhere: the picture is made and kept on the device.
import { isoDate } from '../edu/quiz.ts'
import { shipNameOf, snapshotFilename, snapshotLayout, snapshotSize, wrapText, type Frame, type ShotRequest } from './snapshot-layout.ts'
import { t } from './strings.ts'

export interface ComposeOptions {
  /** The live canvas, copied in the frame it was drawn (null for the cards on their own background). */
  scene: HTMLCanvasElement | null
  request: ShotRequest
  shipName: string
  date?: string
}

const cardSize = { w: 1080, h: 1350 }
const font = (size: number, weight = 600) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`

function loadIcon(inner: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="256" height="256" fill="none" stroke="#e8f6ff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  })
}

function logo(ctx: CanvasRenderingContext2D, l: ReturnType<typeof snapshotLayout>['logo']) {
  ctx.save()
  ctx.font = font(l.size, 700)
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = '#020b15cc'
  ctx.shadowBlur = Math.round(l.size * 0.3)
  ctx.fillText('Nusantara X', l.x + l.w, l.y + l.h / 2)
  ctx.restore()
}

/** Build the picture. Resolves with the finished canvas. */
export async function composePicture({ scene, request, shipName, date }: ComposeOptions): Promise<HTMLCanvasElement> {
  const frame: Frame = request.frame
  const onScene = request.scene && scene !== null
  const size = onScene ? snapshotSize(scene!.width, scene!.height) : cardSize
  const out = document.createElement('canvas')
  out.width = size.w
  out.height = size.h
  const ctx = out.getContext('2d')!
  const layout = snapshotLayout(size.w, size.h, onScene && (frame === 'biota' || frame === 'note') ? 'plain' : frame)
  if (onScene) {
    ctx.drawImage(scene!, 0, 0, size.w, size.h)
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, size.h)
    g.addColorStop(0, '#0b2a42')
    g.addColorStop(1, '#030c14')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size.w, size.h)
  }
  if (layout.band) {
    const { band, facts } = layout
    const g = ctx.createLinearGradient(0, band.y - band.h * 0.25, 0, band.y + band.h)
    g.addColorStop(0, '#02101c00')
    g.addColorStop(0.35, '#02101cd9')
    g.addColorStop(1, '#02101cf2')
    ctx.fillStyle = g
    ctx.fillRect(band.x, band.y - band.h * 0.25, band.w, band.h * 1.25)
    const put = (key: string, text: string, weight = 600, color = '#ffffff') => {
      const p = facts[key]
      if (!p || !text) return
      ctx.font = font(p.size, weight)
      ctx.textAlign = p.align
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = color
      ctx.fillText(text, p.x, p.y)
    }
    put('mission', request.title, 700)
    put('ship', shipNameOf(shipName), 500, '#bfe3f7')
    put('date', date ?? isoDate(new Date()), 500, '#bfe3f7')
    if (request.stars !== undefined) put('stars', '★'.repeat(request.stars) + '☆'.repeat(Math.max(0, 3 - request.stars)), 700, '#ffbc74')
    if (request.score !== undefined) put('score', t('shot.score', { n: request.score }), 700, '#ffbc74')
  }
  if (layout.title && layout.text) {
    ctx.textBaseline = 'alphabetic'
    if (layout.icon && request.icon) {
      const icon = await loadIcon(request.icon)
      if (icon) ctx.drawImage(icon, layout.icon.x - layout.icon.size / 2, layout.icon.y - layout.icon.size / 2, layout.icon.size, layout.icon.size)
    }
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    let titleSize = layout.title.size
    ctx.font = font(titleSize, 800)
    while (ctx.measureText(request.title).width > size.w * 0.84 && titleSize > 16) {
      titleSize -= 2
      ctx.font = font(titleSize, 800)
    }
    ctx.fillText(request.title, layout.title.x, layout.title.y + layout.title.size)
    const box = layout.text
    ctx.textAlign = 'left'
    ctx.font = font(box.size, 500)
    ctx.fillStyle = '#d6ebf7'
    const fits = (line: string) => ctx.measureText(line).width <= box.w
    let y = box.y + box.size
    for (const text of request.lines ?? []) {
      for (const line of wrapText(text, fits)) {
        if (y > box.y + box.h) break
        ctx.fillText(line, box.x, y)
        y += box.size * 1.35
      }
      y += box.gap
    }
  }
  logo(ctx, layout.logo)
  return out
}

export function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', 0.9))
}

export type Delivery = 'shared' | 'saved' | 'opened' | 'cancelled'

export function canShareFile(blob: Blob, name: string) {
  try {
    const file = new File([blob], name, { type: 'image/jpeg' })
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
  } catch {
    return false
  }
}

/** Open the share sheet (Android, iOS) with the picture as a file. */
export async function share(blob: Blob, name: string): Promise<Delivery> {
  const file = new File([blob], name, { type: 'image/jpeg' })
  try {
    await navigator.share({ files: [file], title: 'Nusantara X' })
    return 'shared'
  } catch (error) {
    return (error as { name?: string })?.name === 'AbortError' ? 'cancelled' : 'cancelled'
  }
}

/** Download the picture; where a download is impossible (old iOS), open it in a new tab. */
export function save(blob: Blob, name: string): Delivery {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const canDownload = 'download' in a
  if (canDownload) {
    a.href = url
    a.download = name
    a.rel = 'noopener'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    return 'saved'
  }
  window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  return 'opened'
}

export { snapshotFilename }
