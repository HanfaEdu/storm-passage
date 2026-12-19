import type { CameraRig } from './cameras.ts'
import { clamp } from './math.ts'
import type { Helm } from './vessel.ts'
import { t } from '../ui/strings.ts'

// A finger on one control must never take over the other control or the camera.
// 13-0: a control also never stays held by a finger that is gone. A new finger takes over when the old one no longer
// holds the capture, and a finger that has been silent for 1.5 s without the capture lets go.
const silentLimit = 1500

function drag(
  element: HTMLElement,
  move: (e: PointerEvent, bounds: DOMRect) => void,
  release?: () => void,
) {
  let pointer: number | null = null
  let bounds: DOMRect
  let seen = 0
  let watch = 0
  const holds = () => {
    if (pointer === null) return false
    try {
      return element.hasPointerCapture(pointer)
    } catch {
      return false
    }
  }
  const reset = () => {
    clearTimeout(watch)
    pointer = null
    element.classList.remove('live')
    release?.()
  }
  // Every event from the finger re-arms the watch; it only acts when the capture is gone as well.
  const arm = () => {
    seen = performance.now()
    clearTimeout(watch)
    watch = window.setTimeout(() => {
      if (pointer !== null && !holds() && performance.now() - seen >= silentLimit) reset()
      else if (pointer !== null) arm()
    }, silentLimit)
  }
  element.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    if (pointer !== null) {
      // The old finger is still down and holds the control: this one is a second finger, ignore it.
      if (holds()) return
      reset()
    }
    pointer = e.pointerId
    try {
      element.setPointerCapture(pointer)
    } catch {
      // The finger vanished at once: nothing to hold.
      pointer = null
      return
    }
    bounds = element.getBoundingClientRect()
    element.classList.add('live')
    arm()
    move(e, bounds)
  })
  element.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return
    seen = performance.now()
    move(e, bounds)
  })
  const end = (e: PointerEvent) => {
    if (e.pointerId === pointer) reset()
  }
  element.addEventListener('pointerup', end)
  element.addEventListener('pointercancel', end)
  element.addEventListener('lostpointercapture', end)
  return reset
}

export function touchControls(camera: CameraRig, unlock: () => void, wake: () => void) {
  const panel = document.getElementById('touch')!
  const stick = document.getElementById('stick')!
  const track = document.getElementById('slider')!
  const [closer, farther] = panel.querySelectorAll('button')
  const helm: Helm = { turn: 0, thrust: 0 }

  const resetStick = drag(
    stick,
    (e, box) => {
      const x = e.clientX - box.left - box.width / 2
      const y = e.clientY - box.top - box.height / 2
      const length = Math.hypot(x, y)
      const radius = box.width * 0.35
      const scale = Math.min(1, radius / Math.max(1, length))
      stick.style.setProperty('--x', x * scale + 'px')
      stick.style.setProperty('--y', y * scale + 'px')
      // Allow a thumb to rest at the centre without switching off cruise.
      const power = clamp((length - 5) / (radius - 5), 0, 1) / Math.max(1, length)
      helm.turn = x * power
      helm.thrust = -y * power
    },
    () => {
      helm.turn = helm.thrust = 0
      stick.style.removeProperty('--x')
      stick.style.removeProperty('--y')
    },
  )

  for (let i = 0; i <= 24; i++) track.append(document.createElement('i'))
  const sync = () => {
    const percent = Math.round(camera.zoomRatio * 1000) / 10
    track.style.setProperty('--zoom', percent + '%')
    track.setAttribute('aria-valuenow', String(percent))
  }
  const setZoom = (ratio: number) => {
    camera.zoomRatio = ratio
    sync()
    wake()
  }
  const resetZoom = drag(track, (e, box) => {
    setZoom((box.bottom - e.clientY) / box.height)
  })
  closer.addEventListener('click', () => setZoom(camera.zoomRatio + 0.1))
  farther.addEventListener('click', () => setZoom(camera.zoomRatio - 0.1))
  panel.addEventListener('pointerdown', unlock)
  panel.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target !== track) e.stopPropagation()
    if (e.target !== track) return
    const step: Record<string, number> = {
      ArrowUp: 0.05,
      ArrowRight: 0.05,
      ArrowDown: -0.05,
      ArrowLeft: -0.05,
      Home: -1,
      End: 1,
    }
    if (!Object.hasOwn(step, e.key)) return
    e.preventDefault()
    e.stopPropagation()
    setZoom(camera.zoomRatio + step[e.key])
  })
  const clear = () => {
    resetStick()
    resetZoom()
  }
  /** Dim the zoom slider and say so when the zoom does nothing in the current mode. */
  const zoomPanel = document.getElementById('zoom')!
  const setZoomAvailable = (on: boolean) => {
    panel.classList.toggle('zoom-off', !on)
    zoomPanel.toggleAttribute('aria-disabled', !on)
    track.tabIndex = on ? 0 : -1
    for (const button of [closer, farther]) button.disabled = !on
    zoomPanel.title = on ? '' : t('zoom.unavailable')
  }
  window.addEventListener('resize', clear)
  sync()
  panel.hidden = false
  return { helm, clear, sync, setZoomAvailable }
}
