import type { CameraRig } from './cameras.ts'
import { clamp } from './math.ts'
import { notchFromY, notchTable, steerSpring, type ThrottleMode } from './throttle.ts'
import type { Helm } from './vessel.ts'
import type { Settings } from '../game/settings.ts'
import { t, type StringKey } from '../ui/strings.ts'
import type { ActionId } from './action.ts'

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

/** What the touch panel asks of the game (13A). */
export interface TouchApi {
  style(): 'lever' | 'classic'
  holdSpeed(): boolean
  steerHold(): boolean
  lever: { state(): { mode: ThrottleMode; notch: number; count: number }; set(notch: number): void; tap(direction: number): void }
  action(): void
  drawer(): void
  lookDown(): void
}

const actionIcons: Record<ActionId, string> = {
  answer: '<path d="M5 13l4 4L19 7"/>',
  dive: '<path d="M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M12 11v9M8.5 16.5 12 20l3.5-3.5"/>',
  surface: '<path d="M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M12 20v-9M8.5 14.5 12 11l3.5 3.5"/>',
  photo: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>',
  sonar: '<circle cx="12" cy="9" r="2"/><path d="M7.5 4.5a6.4 6.4 0 0 0 0 9M16.5 4.5a6.4 6.4 0 0 1 0 9M12 11v9M9 20h6"/>',
  boost: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  horn: '<path d="M4 10v4h3l6 4V6L7 10H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
}
/** The buttons that live in the drawer in the lever layout, in this order. */
const drawerIds = ['camera-button', 'horn-button', 'power-button', 'sonar-button', 'photo-button', 'boost-button', 'focus-button']
const touchScale = { small: 0.86, medium: 1, large: 1.18 }
const drawerSeconds = 4000

export function touchControls(camera: CameraRig, unlock: () => void, wake: () => void, api: TouchApi) {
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
      // Classic joystick: with "hold speed" the boat keeps its speed when the thumb is lifted.
      helm.turn = 0
      if (!api.holdSpeed()) helm.thrust = 0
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
  // ── 13A: the rudder (a stick under water), the throttle lever, the big button and the drawer ──
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
  const steerEl = byId('steer')
  const leverEl = byId('lever')
  const leverBody = byId('lever-body')
  const leverTrack = byId('lever-track')
  const leverKnob = byId('lever-knob')
  const notchList = byId('lever-notches')
  const actionButton = byId<HTMLButtonElement>('action-button')
  const actionIcon = document.getElementById('action-icon')!
  const actionLabel = byId('action-label')
  const drawerButton = byId<HTMLButtonElement>('drawer-button')
  const drawer = byId('drawer')
  const zoomBl = document.getElementById('zone-bl')!
  let mode: ThrottleMode = 'engine'
  let padX = 0
  let padY = 0
  let padHeld = false
  let shown = ''
  const writePad = () => {
    const key = padX.toFixed(3) + padY.toFixed(3)
    if (key === shown) return
    shown = key
    steerEl.style.setProperty('--sx', padX.toFixed(3))
    steerEl.style.setProperty('--sy', padY.toFixed(3))
    steerEl.setAttribute('aria-valuenow', String(Math.round(padX * 100)))
  }
  const resetSteer = drag(
    steerEl,
    (e, box) => {
      const knob = steerEl.querySelector('#steer-knob')!.getBoundingClientRect().width / 2 || 24
      const travelX = Math.max(1, box.width / 2 - knob)
      const travelY = Math.max(1, box.height / 2 - knob)
      padX = clamp((e.clientX - box.left - box.width / 2) / travelX, -1, 1)
      padY = mode === 'dive' ? clamp(-(e.clientY - box.top - box.height / 2) / travelY, -1, 1) : 0
      padHeld = true
      writePad()
    },
    () => {
      padHeld = false
    },
  )
  /** The rudder (surface): -1..1; it springs back to centre in 0.25 s unless "rudder stays" is on. */
  const advance = (dt: number) => {
    if (!padHeld) {
      if (!(mode !== 'dive' && api.steerHold())) padX = steerSpring(padX, dt, false)
      padY = steerSpring(padY, dt, false)
    }
    writePad()
  }
  const steer = (dt: number) => {
    advance(dt)
    return padX
  }
  /** The dive stick: x turns, y climbs (+) or descends (-). Released, it is at rest and the depth is held. */
  const diveStick = (dt: number) => {
    advance(dt)
    return { x: padX, y: padY }
  }

  const knobSize = () => leverKnob.getBoundingClientRect().height || 44
  let grabbed = false
  leverBody.addEventListener('pointerdown', (e) => {
    const k = leverKnob.getBoundingClientRect()
    const near = Math.abs(e.clientY - (k.top + k.height / 2)) <= Math.max(30, k.height * 0.8)
    grabbed = near
    if (!near) api.lever.tap(e.clientY < k.top + k.height / 2 ? 1 : -1)
    wake()
  })
  const resetLever = drag(leverBody, (e) => {
    if (!grabbed) return
    const box = leverTrack.getBoundingClientRect()
    const r = knobSize() / 2
    api.lever.set(notchFromY(e.clientY - box.top - r, Math.max(1, box.height - 2 * r), api.lever.state().count))
  })
  const refreshLever = () => {
    const v = api.lever.state()
    const table = notchTable[v.mode]
    leverEl.style.setProperty('--lf', String(v.count > 1 ? v.notch / (v.count - 1) : 0))
    leverEl.setAttribute('aria-valuemax', String(v.count - 1))
    leverEl.setAttribute('aria-valuenow', String(v.notch))
    const name = t(`notch.${v.mode}.${table[v.notch].id}` as StringKey)
    leverEl.setAttribute('aria-valuetext', name)
    for (const li of notchList.children) li.classList.toggle('on', Number((li as HTMLElement).dataset.i) === v.notch)
  }
  const buildNotches = () => {
    const table = notchTable[mode]
    notchList.replaceChildren(
      ...table
        .map((n, i) => {
          const li = document.createElement('li')
          li.dataset.i = String(i)
          li.style.setProperty('--nf', String(table.length > 1 ? i / (table.length - 1) : 0))
          li.textContent = t(`notch.${mode}.${n.id}` as StringKey)
          return li
        })
        .reverse(),
    )
    byId('lever-head').textContent = t(`lever.head.${mode}` as StringKey)
    steerEl.setAttribute('aria-label', t(mode === 'dive' ? 'steer.label.dive' : 'steer.label'))
    byId('lookdown-button').hidden = mode !== 'dive'
    refreshLever()
  }
  const setMode = (next: ThrottleMode) => {
    const wasDive = mode === 'dive'
    mode = next
    document.body.dataset.dive = next === 'dive' ? '1' : '0'
    if (wasDive !== (next === 'dive')) padX = padY = 0
    buildNotches()
  }

  // The big button.
  const setAction = (view: { id: ActionId; name: string; label: string } | null) => {
    actionButton.dataset.action = view?.id ?? ''
    actionButton.disabled = !view
    if (!view) return
    actionIcon.innerHTML = actionIcons[view.id]
    actionLabel.textContent = view.label
    actionButton.setAttribute('aria-label', t('action.aria', { name: view.name }))
  }
  actionButton.addEventListener('click', () => {
    wake()
    api.action()
  })

  // The drawer of labelled buttons, closed after a choice or four idle seconds.
  let drawerTimer = 0
  const setDrawer = (open: boolean) => {
    drawer.hidden = !open
    drawerButton.setAttribute('aria-expanded', String(open))
    clearTimeout(drawerTimer)
    if (open) drawerTimer = window.setTimeout(() => setDrawer(false), drawerSeconds)
  }
  drawerButton.addEventListener('click', () => {
    wake()
    setDrawer(drawer.hidden)
  })
  drawer.addEventListener('click', (e) => {
    const hit = (e.target as HTMLElement).closest('button')
    if (hit) setDrawer(false)
  })
  drawer.addEventListener('pointerdown', () => {
    if (!drawer.hidden) setDrawer(true)
  })
  byId('zoom-in-drawer').addEventListener('click', () => setZoom(camera.zoomRatio + 0.1))
  byId('zoom-out-drawer').addEventListener('click', () => setZoom(camera.zoomRatio - 0.1))
  byId('lookdown-button').addEventListener('click', () => api.lookDown())

  const movable = drawerIds.map((id) => document.getElementById(id)).filter((n): n is HTMLElement => Boolean(n))
  /** Lever layout: the round buttons move into the drawer, where each has a label. Classic: back in the row. */
  const applyStyle = () => {
    const lever = api.style() === 'lever'
    document.body.dataset.ctl = lever ? 'lever' : 'classic'
    actionButton.hidden = !lever
    drawerButton.hidden = !lever
    if (lever) drawer.insertBefore(document.createDocumentFragment(), null)
    const home = lever ? drawer : zoomBl
    for (const node of movable) home.append(node)
    // The zoom +/- buttons stay first in the drawer.
    if (lever) drawer.prepend(byId('zoom-in-drawer'), byId('zoom-out-drawer'))
    if (!lever) setDrawer(false)
  }
  const applySettings = (v: Readonly<Settings>) => {
    const root = document.documentElement.style
    root.setProperty('--touch-scale', String(touchScale[v.touchSize]))
    root.setProperty('--touch-opacity', String(v.controlOpacity / 100))
    document.body.dataset.hand = v.leftHanded ? 'left' : 'right'
    applyStyle()
  }
  const clear = () => {
    resetStick()
    resetZoom()
    resetSteer()
    resetLever()
    grabbed = false
  }
  /** Dim the zoom slider and say so when the zoom does nothing in the current mode. */
  const zoomPanel = document.getElementById('zoom')!
  const setZoomAvailable = (on: boolean) => {
    panel.classList.toggle('zoom-off', !on)
    zoomPanel.toggleAttribute('aria-disabled', !on)
    track.tabIndex = on ? 0 : -1
    for (const button of [closer, farther, byId<HTMLButtonElement>('zoom-in-drawer'), byId<HTMLButtonElement>('zoom-out-drawer')]) button.disabled = !on
    zoomPanel.title = on ? '' : t('zoom.unavailable')
  }
  window.addEventListener('resize', clear)
  sync()
  panel.hidden = false
  buildNotches()
  return {
    helm,
    clear,
    sync,
    setZoomAvailable,
    steer,
    diveStick,
    setMode,
    refreshLever,
    setAction,
    applySettings,
    toggleDrawer: () => setDrawer(drawer.hidden),
    /** Plain text for the lever's speed readout. */
    setSpeedText: (text: string) => void (byId('lever-speed').textContent = text),
    /** A new language: rebuild the labels. */
    relabel: buildNotches,
  }
}
