import type { PerspectiveCamera } from 'three'
import { Vector3 } from 'three'
import {
  compassGoal,
  compassShift,
  formatCoordinate,
  formatDistance,
  hullTone,
  knots,
  placeMarker,
  wrapAngle,
} from '../game/nav.ts'
import type { Marker as Goal, ObjectiveView, RunnerAction } from '../game/mission-runner.ts'
import { Radar, type RadarItem } from './radar.ts'
import { t, type StringKey } from './strings.ts'

export interface HudState {
  boat: { x: number; z: number; heading: number; speed: number; throttle: number }
  /** Null in free roam, where the hull does not matter. */
  hull: number | null
  goal: ObjectiveView | null
  goals: Goal[]
  remaining: number | null
  /** Seconds left in a survive goal. */
  surviveLeft: number | null
  creature: { x: number; z: number } | null
  camera: PerspectiveCamera
  radar: boolean
  /** The star mission: compass and radar go dark until the player asks for help. */
  blind: boolean
  /** False on the hard level: no goal arrow on the card or in the world, only the compass and the radar. */
  goalArrow?: boolean
  /** The mission button: ask for help, call a strike, start or stop counting. */
  action: RunnerAction | null
  /** The Dive / Surface button and the depth gauge. */
  dive: { visible: boolean; action: 'dive' | 'surface' | null; depth: number | null }
}

const pixelsPerDegree = 2
const names = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const
const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖']
const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const label = (kind: string, n: number, total: number) => t(`obj.${kind}` as StringKey, { n, total })

/**
 * The navigation HUD. `update` is meant to be called about ten times a second:
 * it writes text and transforms only, and skips values that did not change.
 */
export class Hud {
  private readonly root = document.getElementById('hud')!
  private readonly strip = document.getElementById('compass-strip')!
  private readonly compass = document.getElementById('compass')!
  private readonly compassGoal = document.getElementById('compass-goal')!
  private readonly card = document.getElementById('objective')!
  private readonly cardArrow = document.getElementById('objective-arrow')!
  private readonly cardText = document.getElementById('objective-text')!
  private readonly cardExtra = document.getElementById('objective-extra')!
  private readonly action = document.getElementById('mission-action') as HTMLButtonElement
  private readonly zoom = document.getElementById('zoom')
  private readonly diveButton = document.getElementById('dive-button') as HTMLButtonElement
  private readonly depth = document.getElementById('depth')!
  private readonly depthValue = document.getElementById('depth-value')!
  private readonly speedBox = document.getElementById('speed')!
  private readonly throttleBox = document.getElementById('throttle')!
  private readonly marker = document.getElementById('marker')!
  private readonly radarNode = document.getElementById('radar')
  private readonly diveNode = document.getElementById('dive-button')
  private readonly stickNode = document.getElementById('stick')
  private readonly markerDistance = this.marker.querySelector<HTMLElement>('.distance')!
  private readonly speed = document.getElementById('speed-value')!
  private readonly throttle = document.getElementById('throttle-fill')!
  private readonly hull = document.getElementById('hull')!
  private readonly hullFill = document.getElementById('hull-fill')!
  private readonly radar = new Radar()
  private readonly point = new Vector3()
  private readonly forward = new Vector3()
  private last: Record<string, string> = {}

  constructor() {
    this.buildCompass()
  }

  /** What to do when the mission button is pressed. */
  onAction(run: () => void) {
    this.action.addEventListener('click', run)
  }

  /** What to do when the Dive / Surface button is pressed. */
  onDive(run: () => void) {
    this.diveButton.addEventListener('click', run)
  }

  /** Rebuild the strip's letters, e.g. after a language change. */
  buildCompass() {
    const frag = document.createDocumentFragment()
    // Three turns, so the strip can wrap without a seam.
    for (let deg = -360; deg < 720; deg += 15) {
      const tick = document.createElement('span')
      tick.style.left = (deg + 360) * pixelsPerDegree + 'px'
      const wrapped = (deg + 720) % 360
      if (wrapped % 45 === 0) {
        tick.className = 'major'
        const b = document.createElement('b')
        b.textContent = t(`dir.${names[wrapped / 45]}` as StringKey)
        tick.append(b)
      }
      frag.append(tick)
    }
    this.strip.replaceChildren(frag)
    this.last.shift = ''
  }

  setPlaying(on: boolean) {
    this.root.classList.toggle('playing', on)
  }

  setTouch(on: boolean) {
    this.root.classList.toggle('touch', on)
  }

  private set(key: string, value: string, apply: () => void) {
    if (this.last[key] === value) return
    this.last[key] = value
    apply()
  }

  update(s: HudState) {
    const { boat, goal } = s
    const radarOn = s.radar && !s.blind
    this.root.classList.toggle('radar-on', radarOn)
    this.radar.show(radarOn)
    // The compass keeps its place (so the goal card does not jump); it is just dark.
    this.compass.style.visibility = s.blind ? 'hidden' : ''
    // Compass: the strip slides under the fixed mark.
    const shift = compassShift(boat.heading, pixelsPerDegree) - 360 * pixelsPerDegree
    this.set('shift', shift.toFixed(0), () => (this.strip.style.transform = `translateX(${shift.toFixed(0)}px)`))
    const half = Math.max(30, this.compass.clientWidth / 2 / pixelsPerDegree)
    const rel = goal && goal.bearing !== null ? wrapAngle(goal.bearing - boat.heading) : null
    this.set('cg', rel === null ? 'x' : rel.toFixed(2), () => {
      if (rel === null) this.compassGoal.hidden = true
      else {
        this.compassGoal.hidden = false
        this.compassGoal.style.setProperty('--gx', String(compassGoal(rel, half).x))
      }
    })
    // Speed and throttle.
    const kn = Math.max(0, Math.round(knots(Math.abs(boat.speed))))
    this.set('kn', String(kn), () => (this.speed.textContent = String(kn)))
    const th = Math.max(-1, Math.min(1, boat.throttle))
    this.set('th', th.toFixed(2), () => {
      this.throttle.style.left = (th >= 0 ? 50 : 50 + th * 50) + '%'
      this.throttle.style.width = Math.abs(th) * 50 + '%'
    })
    // Hull (missions only).
    const hullShown = s.hull !== null
    this.hull.hidden = !hullShown
    if (s.hull !== null) {
      const h = Math.max(0, Math.min(100, s.hull))
      this.set('hull', h.toFixed(0), () => {
        this.hullFill.style.width = h + '%'
        this.hull.dataset.tone = hullTone(h)
        this.hull.setAttribute('aria-label', `${t('hull.label')} ${Math.round(h)}%`)
      })
    }
    // Dive / Surface button and the depth gauge (which replaces speed while under water).
    const d = s.dive
    this.diveButton.hidden = !d.visible
    this.set('dive', `${d.visible}|${d.action}`, () => {
      const name = t(d.action === 'surface' ? 'surface.button' : 'dive.button')
      this.diveButton.setAttribute('aria-label', name)
      this.diveButton.title = name
      this.diveButton.dataset.mode = d.action ?? 'busy'
      this.diveButton.setAttribute('aria-disabled', String(d.action === null))
    })
    const under = d.depth !== null
    this.speedBox.hidden = under
    this.throttleBox.hidden = under
    this.depth.hidden = !under
    if (d.depth !== null) {
      const meters = d.depth
      this.set('depth', String(meters), () => {
        this.depthValue.textContent = String(meters)
        this.depth.setAttribute('aria-label', `${t('dive.depth')} ${meters} ${t('dive.unit')}`)
      })
    }
    // The mission button sits under the goal card.
    this.set('action', s.action ?? '', () => {
      this.action.hidden = s.action === null
      if (s.action) this.action.textContent = t(`action.${s.action}` as StringKey)
    })
    // Goal card.
    this.card.hidden = !goal
    if (goal) {
      let text = label(goal.kind, goal.n, goal.total)
      if (goal.coord) {
        // A coordinate goal: the written target, and the boat's own position under it.
        const names = { n: t('dir.n'), s: t('dir.s'), e: t('dir.e'), w: t('dir.w') }
        text = t('obj.coordinate', { label: text, c: formatCoordinate(goal.coord, names) })
        if (goal.here) text += '\n' + t('obj.here', { c: formatCoordinate(goal.here, names) })
      }
      if (goal.kind === 'raft' && goal.distance !== null && goal.distance <= goal.radius * 2) text = t('obj.rescue')
      let extra = goal.distance === null ? '' : formatDistance(goal.distance)
      if (goal.kind === 'survive' && s.surviveLeft !== null) extra = clock(s.surviveLeft)
      else if (s.remaining !== null) extra += `${extra ? ' · ' : ''}${clock(s.remaining)}`
      this.set('card', `${text}|${extra}`, () => {
        this.cardText.textContent = text
        this.cardExtra.textContent = extra
      })
      const arrow = rel === null || s.goalArrow === false ? '' : arrows[Math.round(rel / (Math.PI / 4) + 8) % 8]
      this.set('arrow', arrow, () => (this.cardArrow.textContent = arrow))
    }
    this.placeMarker(s)
    // Radar.
    const items: RadarItem[] = s.goals
      .filter((g) => !g.hidden)
      .map((g) => ({
        x: g.x,
        z: g.z,
        kind: g.current ? 'goal' : g.done ? 'done' : 'next',
      }))
    if (s.creature) items.push({ x: s.creature.x, z: s.creature.z, kind: 'creature' })
    this.radar.draw(boat.x, boat.z, boat.heading, items)
  }

  private placeMarker(s: HudState) {
    const goal = s.goal
    if (!goal || goal.distance === null || s.dive.depth !== null || s.goalArrow === false) {
      this.marker.hidden = true
      return
    }
    const { camera } = s
    const p = this.point.set(goal.x, 8, goal.z)
    camera.getWorldDirection(this.forward)
    const behind = this.forward.dot(p.clone().sub(camera.position)) < 0
    p.project(camera)
    const w = innerWidth
    const h = innerHeight
    // Keep clear of the buttons, the compass column, the gauges and the thumb zones.
    const bottom = h - Math.min(h * 0.3, 160)
    const under = (this.card.hidden ? this.compass : this.card).getBoundingClientRect().bottom + 24
    // On touch screens the zoom slider runs down the right edge: stay clear of it too.
    const zoom = this.zoom && !this.zoom.closest('[hidden]') ? this.zoom.getBoundingClientRect() : null
    const right = zoom && zoom.width > 0 ? Math.min(w - 64, zoom.left - 60) : w - 64
    // The radar and the dive button sit on the right side: keep the marker clear of them as well.
    let clear = right
    for (const node of [this.radarNode, this.diveNode]) {
      if (!node || node.hidden) continue
      const r = node.getBoundingClientRect()
      if (r.width > 0) clear = Math.min(clear, r.left - 28)
    }
    // The joystick is a thumb zone: a marker and its label stay above it.
    const stick = this.stickNode && !this.stickNode.closest('[hidden]') ? this.stickNode.getBoundingClientRect() : null
    const floor = stick && stick.width > 0 ? Math.min(bottom, stick.top - 44) : bottom
    const box = { left: 60, right: Math.max(clear, 120), top: Math.max(0, Math.min(under, floor - 50)), bottom: floor }
    const m = placeMarker(p.x, p.y, behind, w, h, box)
    this.marker.hidden = false
    this.marker.dataset.edge = String(!m.onScreen)
    this.marker.style.transform = `translate(${m.x.toFixed(0)}px, ${m.y.toFixed(0)}px)`
    this.marker.style.setProperty('--angle', m.angle.toFixed(2) + 'rad')
    this.set('md', formatDistance(goal.distance), () => (this.markerDistance.textContent = formatDistance(goal.distance!)))
  }

  /** Clear everything mission-related when no mission runs. */
  clearGoal() {
    this.card.hidden = true
    this.marker.hidden = true
    this.compassGoal.hidden = true
    this.last.cg = ''
    this.last.card = ''
  }
}
