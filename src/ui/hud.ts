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
import { deadAngle, wrapPi, type SailZone } from '../simulation/wind.ts'
import { Radar, type RadarItem } from './radar.ts'
import { t, type StringKey } from './strings.ts'

/** Wind and power, for missions with wind (see `MissionDef.wind`). */
export interface SailView {
  /** Where the wind comes from relative to the bow, radians, positive to starboard. */
  rel: number
  zone: SailZone
  /** The difficulty's wind assist, 0..1 (sizes the red arc). */
  assist: number
  /** Radians off the dead zone from the shipyard's Woven Sail (12E). */
  trim?: number
  mode: 'sail' | 'engine'
  /** 0..1 */
  battery: number
  charging: boolean
}

/** 12D1: the question board of a gate-quiz. */
export interface GateView {
  combo: string
  question: string
  rows: { label: string; text: string; state: 'open' | 'sunk' | 'right' }[]
  note: string
  noteKind: '' | 'ok' | 'wrong'
  /** Show the "Ready" button (Easy level: the gates wait for it). */
  ready: string | null
}

export interface HudState {
  /** The answer-gate board, or null when none is up. */
  gate?: GateView | null
  /** Stored powers (12D3): how many, and the name of the next, or null when none. */
  boost?: { count: number; label: string } | null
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
  /** Null when the mission has no wind: the dial, battery bar and Sail/Engine button stay hidden. */
  sail?: SailView | null
  /** Hazards near enough to matter for the radar (12C), kits to pick up, and the cargo level (0..100, null = no cargo). */
  hazards?: { x: number; z: number }[]
  kits?: { x: number; z: number }[]
  cargo?: number | null
  /** A big wave is coming: the direction off the bow (radians, positive to starboard) and seconds left. */
  wave?: { rel: number; eta: number } | null
  /** The mission button: ask for help, call a strike, start or stop counting. */
  action: RunnerAction | null
  /** The Dive / Surface button and the depth gauge. */
  dive: {
    visible: boolean
    action: 'dive' | 'surface' | null
    depth: number | null
    /** Pressure (atm), temperature (°C) and salinity (‰) while under water; `river` when in the bottom current. */
    extra?: { atm: number; temp: number; salt: number; river: boolean } | null
    /** 13A: metres from the boat down to the sea floor, when it is within sensor range. */
    floor?: number | null
    /** Show the Sonar button. */
    sonar?: boolean
    /** Photo button (12C4): shown while under water; `on` is photo mode. */
    photo?: { on: boolean; hint: string } | null
    /** 13F: kinds of sea life in the nine cells around, how many are not logged yet, and where the nearest of those are (radar dots). */
    life?: { kinds: number; unrecorded: number; dots: { x: number; z: number }[] } | null
    /** The reef census counter (12C4), or null when none is running. */
    census?: { mode: 'offer' | 'run'; title: string; start: string; count: number; left: number; ready?: boolean } | null
  }
}

const pixelsPerDegree = 2
const names = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const
const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖']
const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
/** An arc of the wind dial between two angles off the bow (clockwise), radius 12. */
const arc = (a0: number, a1: number) => {
  const p = (a: number) => `${(12 * Math.sin(a)).toFixed(2)} ${(-12 * Math.cos(a)).toFixed(2)}`
  return `M${p(a0)} A12 12 0 0 1 ${p(a1)}`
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
  private readonly diveExtra = document.getElementById('dive-extra')!
  private readonly sonarButton = document.getElementById('sonar-button') as HTMLButtonElement
  private readonly photoButton = document.getElementById('photo-button') as HTMLButtonElement
  private readonly viewfinder = document.getElementById('viewfinder')!
  private readonly shutter = document.getElementById('shutter') as HTMLButtonElement
  private readonly viewfinderHint = document.getElementById('viewfinder-hint')!
  private readonly censusBox = document.getElementById('census')!
  private readonly gateBoard = document.getElementById('gate-board')!
  private readonly gateReady = document.getElementById('gate-ready') as HTMLButtonElement
  private readonly boostButton = document.getElementById('boost-button') as HTMLButtonElement
  private readonly speedBox = document.getElementById('speed')!
  private readonly throttleBox = document.getElementById('throttle')!
  private readonly marker = document.getElementById('marker')!
  private readonly radarNode = document.getElementById('radar')
  private readonly diveNode = document.getElementById('dive-button')
  private readonly stickNode = document.getElementById('stick')
  private readonly steerNode = document.getElementById('steer')
  private readonly leverNode = document.getElementById('lever')
  private readonly actionNode = document.getElementById('action-button')
  private readonly markerDistance = this.marker.querySelector<HTMLElement>('.distance')!
  private readonly speed = document.getElementById('speed-value')!
  private readonly leverSpeed = document.getElementById('lever-speed')!
  private readonly diveFloor = document.getElementById('dive-floor')!
  private readonly diveLife = document.getElementById('dive-life')!
  private readonly throttle = document.getElementById('throttle-fill')!
  private readonly hull = document.getElementById('hull')!
  private readonly bars = document.getElementById('bars')!
  private readonly battery = document.getElementById('battery')!
  private readonly batteryFill = document.getElementById('battery-fill')!
  private readonly wind = document.getElementById('wind') as unknown as SVGElement
  private readonly windArrow = document.getElementById('wind-arrow')!
  private readonly powerButton = document.getElementById('power-button') as HTMLButtonElement
  private readonly cargo = document.getElementById('cargo')!
  private readonly cargoFill = document.getElementById('cargo-fill')!
  private readonly waveWarning = document.getElementById('wave-warning')!
  private readonly waveEta = this.waveWarning.querySelector<HTMLElement>('.eta')!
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

  /** What to do when the Sail / Engine button is pressed. */
  onPower(run: () => void) {
    this.powerButton.addEventListener('click', run)
  }

  /** What to do when the Sonar button is pressed. */
  onSonar(run: () => void) {
    this.sonarButton.addEventListener('click', run)
  }

  /** What to do when the Photo button is pressed, and when the viewfinder is tapped. */
  onPhoto(toggle: () => void, shoot: () => void) {
    this.photoButton.addEventListener('click', toggle)
    this.shutter.addEventListener('click', shoot)
  }

  /** What to do when the board's Ready button and the Power button are pressed. */
  onGate(ready: () => void, boost: () => void) {
    this.gateReady.addEventListener('click', (e) => {
      e.stopPropagation()
      ready()
    })
    this.boostButton.addEventListener('click', boost)
    // Tapping the board makes its letters bigger (and again to make them small).
    this.gateBoard.addEventListener('click', () => this.gateBoard.classList.toggle('big'))
  }

  /** What to do when the census counter's + and - are pressed. */
  onCensus(change: (delta: number) => void, start: () => void) {
    document.getElementById('census-start')!.addEventListener('click', start)
    document.getElementById('census-plus')!.addEventListener('click', () => change(1))
    document.getElementById('census-minus')!.addEventListener('click', () => change(-1))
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

  /** Radar range in metres (12E). */
  setRadarRange(metres: number) {
    this.radar.range = metres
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
    this.set('kn', String(kn), () => {
      this.speed.textContent = String(kn)
      this.leverSpeed.textContent = `${kn} kn`
    })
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
    this.updateGate(s.gate ?? null)
    this.boostButton.hidden = !s.boost
    if (s.boost) {
      const b = s.boost
      this.set('boost', `${b.count}|${b.label}`, () => {
        document.getElementById('boost-count')!.textContent = String(b.count)
        const name = `${t('boost.button')}: ${b.label}`
        this.boostButton.setAttribute('aria-label', name)
        this.boostButton.title = name
      })
    }
    this.updateSail(s.sail ?? null, hullShown || s.cargo != null)
    this.updateCargo(s.cargo ?? null)
    this.updateWave(s.wave ?? null)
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
    this.sonarButton.hidden = !d.sonar
    this.photoButton.hidden = !under || !d.photo
    this.viewfinder.hidden = !(under && d.photo?.on)
    this.set('photo', `${d.photo?.on}|${d.photo?.hint}`, () => {
      this.photoButton.setAttribute('aria-pressed', String(!!d.photo?.on))
      this.viewfinderHint.textContent = d.photo?.hint ?? ''
    })
    this.censusBox.hidden = !(under && d.census)
    if (under && d.census) {
      const c = d.census
      this.censusBox.dataset.mode = c.mode
      this.set('census', `${c.mode}|${c.title}|${c.count}|${Math.ceil(c.left)}|${c.start}|${c.ready}`, () => {
        document.getElementById('census-title')!.textContent = c.title
        const begin = document.getElementById('census-start') as HTMLButtonElement
        begin.textContent = c.start
        begin.disabled = c.ready === false
        begin.setAttribute('aria-disabled', String(c.ready === false))
        document.getElementById('census-count')!.textContent = String(c.count)
        document.getElementById('census-time')!.textContent = `${Math.ceil(c.left)} s`
      })
    }
    // 13A: how far the sea floor is, with a warning inside 3 m.
    const floor = under ? (d.floor ?? null) : null
    const life = under ? d.life ?? null : null
    this.diveLife.hidden = life === null
    if (life) {
      this.set('life', `${life.kinds}|${life.unrecorded}`, () => {
        this.diveLife.textContent = t(life.unrecorded > 0 ? 'life.around.new' : 'life.around', { n: life.kinds, m: life.unrecorded })
        this.diveLife.dataset.new = String(life.unrecorded > 0)
      })
    }
    this.diveFloor.hidden = floor === null
    if (floor !== null) {
      this.set('floor', String(floor), () => {
        this.diveFloor.textContent = t(floor < 3 ? 'dive.floor.near' : 'dive.floor', { m: floor })
        this.diveFloor.dataset.near = String(floor < 3)
      })
    }
    this.diveExtra.hidden = !(under && d.extra)
    if (under && d.extra) {
      const e = d.extra
      this.set('extra', `${e.atm.toFixed(1)}|${e.temp.toFixed(1)}|${e.salt.toFixed(1)}|${e.river}`, () => {
        this.diveExtra.dataset.river = String(e.river)
        document.getElementById('dive-atm')!.textContent = `${e.atm.toFixed(1)} ${t('dive.atm')}`
        document.getElementById('dive-temp')!.textContent = `${Math.round(e.temp)}°C`
        document.getElementById('dive-salt')!.textContent = `${e.salt.toFixed(1)}‰`
      })
    }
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
      let text = goal.place ?? label(goal.kind, goal.n, goal.total)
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
      .map((g): RadarItem =>
        g.kind === 'reef'
          ? { x: g.x, z: g.z, kind: 'reef', label: g.label, faint: g.done }
          : { x: g.x, z: g.z, kind: g.current ? 'goal' : g.done ? 'done' : 'next' },
      )
    for (const h of s.hazards ?? []) items.push({ x: h.x, z: h.z, kind: 'hazard' })
    for (const k of s.kits ?? []) items.push({ x: k.x, z: k.z, kind: 'kit' })
    if (s.creature) items.push({ x: s.creature.x, z: s.creature.z, kind: 'creature' })
    for (const dot of s.dive.life?.dots ?? []) items.push({ x: dot.x, z: dot.z, kind: 'life' })
    this.radar.draw(boat.x, boat.z, boat.heading, items)
  }

  private updateCargo(cargo: number | null) {
    this.cargo.hidden = cargo === null
    if (cargo === null) return
    const c = Math.max(0, Math.min(100, cargo))
    this.set('cargo', c.toFixed(0), () => {
      this.cargoFill.style.width = c + '%'
      this.cargo.setAttribute('aria-label', `${t('cargo.label')} ${Math.round(c)}%`)
    })
    this.bars.hidden = false
  }

  /** The sign for a big wave: on the edge of the screen it comes from, with the seconds left. */
  private updateWave(wave: { rel: number; eta: number } | null) {
    this.waveWarning.hidden = !wave
    if (!wave) return
    const seconds = Math.max(0, Math.ceil(wave.eta))
    const rel = wrapPi(wave.rel)
    // Ahead: top centre; behind: bottom centre; to a side: that edge. In between the sign slides along the nearest edges.
    // The sign stays in a band across the middle of the screen: above it sit the card and the radar, below it the controls.
    const px = Math.round(Math.max(0.12, Math.min(0.88, 0.5 + 0.42 * Math.sin(rel) * 1.1)) * 20) / 20
    const py = Math.round((0.5 - 0.11 * Math.cos(rel)) * 20) / 20
    this.set('wave', `${seconds}|${px}|${py}`, () => {
      this.waveEta.textContent = t('wave.eta', { s: seconds })
      this.waveWarning.style.transform = `translate(${px * 100}vw, ${py * 100}vh) translate(-50%, -50%)`
      this.waveWarning.setAttribute('aria-label', t('wave.warning'))
    })
  }

  /** The wind dial, the battery bar and the Sail / Engine button. Hidden when the mission has no wind. */
  private updateSail(sail: SailView | null, hullShown: boolean) {
    this.wind.toggleAttribute('hidden', !sail)
    this.powerButton.hidden = !sail
    this.bars.hidden = !hullShown && !sail
    this.battery.hidden = !sail
    if (!sail) return
    const deg = Math.round(((wrapPi(sail.rel) * 180) / Math.PI) / 3) * 3
    this.set('wind', `${deg}|${sail.zone}|${sail.mode}`, () => {
      this.windArrow.setAttribute('transform', `rotate(${deg})`)
      this.wind.dataset.engine = String(sail.mode === 'engine')
      this.wind.setAttribute('aria-label', `${t('wind.label')}: ${t(`wind.zone.${sail.zone}` as StringKey)}`)
    })
    this.set('windarc', `${sail.assist.toFixed(2)}|${(sail.trim ?? 0).toFixed(3)}`, () => {
      const dead = deadAngle(sail.assist, sail.trim ?? 0)
      document.getElementById('wind-dead')!.setAttribute('d', arc(-dead, dead))
      document.getElementById('wind-fast-r')!.setAttribute('d', arc(Math.PI / 3, (2 * Math.PI) / 3))
      document.getElementById('wind-fast-l')!.setAttribute('d', arc((-2 * Math.PI) / 3, -Math.PI / 3))
    })
    const pct = Math.round(Math.max(0, Math.min(1, sail.battery)) * 100)
    this.set('battery', `${pct}|${sail.charging}`, () => {
      this.batteryFill.style.width = pct + '%'
      this.battery.dataset.tone = pct <= 10 ? 'critical' : pct <= 25 ? 'warn' : 'ok'
      this.battery.dataset.charging = String(sail.charging)
      this.battery.setAttribute('aria-label', `${t('battery.label')} ${pct}%`)
    })
    this.set('power', sail.mode, () => {
      const name = t(sail.mode === 'engine' ? 'power.engine' : 'power.sail')
      this.powerButton.dataset.mode = sail.mode
      this.powerButton.setAttribute('aria-label', `${t('power.toggle')}: ${name}`)
      this.powerButton.title = `${t('power.toggle')}: ${name}`
    })
  }

  private updateGate(g: GateView | null) {
    this.gateBoard.hidden = !g
    // The board takes the goal card's place while it is up.
    this.card.classList.toggle('under-gate', !!g)
    if (!g) {
      this.gateBoard.classList.remove('big')
      return
    }
    this.set('gate', JSON.stringify(g), () => {
      document.getElementById('gate-combo')!.textContent = g.combo
      document.getElementById('gate-q')!.textContent = g.question
      const list = document.getElementById('gate-choices')!
      list.replaceChildren(
        ...g.rows.map((r) => {
          const li = document.createElement('li')
          li.dataset.state = r.state
          const b = document.createElement('b')
          b.textContent = r.label
          const span = document.createElement('span')
          span.textContent = r.text
          li.append(b, span)
          return li
        }),
      )
      const note = document.getElementById('gate-note')!
      note.textContent = g.note
      note.dataset.kind = g.noteKind
      this.gateReady.hidden = !g.ready
      this.gateBoard.scrollTop = 0
      this.gateReady.textContent = g.ready ?? ''
    })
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
    let floor = stick && stick.width > 0 ? Math.min(bottom, stick.top - 44) : bottom
    // 13A: the rudder and the big button are thumb zones too; the lever takes a side.
    let left = 60
    for (const node of [this.steerNode, this.actionNode]) {
      if (!node || node.closest('[hidden]')) continue
      const r = node.getBoundingClientRect()
      if (r.width > 0) floor = Math.min(floor, r.top - 44)
    }
    if (this.leverNode && !this.leverNode.closest('[hidden]')) {
      const r = this.leverNode.getBoundingClientRect()
      if (r.width > 0) {
        if (r.left > w / 2) clear = Math.min(clear, r.left - 28)
        else left = Math.max(left, r.right + 28)
      }
    }
    const box = { left, right: Math.max(clear, left + 60), top: Math.max(0, Math.min(under, floor - 50)), bottom: floor }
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
