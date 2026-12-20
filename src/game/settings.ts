// All player settings live in one JSON object under `storm-passage.settings`.
import { cameraModes, type CameraMode } from '../simulation/cameras.ts'
// Pure logic plus a thin storage wrapper; nothing here touches the DOM.
import { isSetting, type Setting } from './quality.ts'
import { isBoatDesign, type BoatDesign } from '../boat/design.ts'
import type { WeatherSetting } from '../atmosphere/weather.ts'
import { defaultDifficulty, isDifficulty, type Difficulty } from './difficulty.ts'

export type Lang = 'id' | 'en'

export interface Settings {
  quality: Setting
  showFps: boolean
  volume: number // 0–100
  uiSounds: boolean
  sensitivity: number // 0.5–2
  invertY: boolean
  shake: boolean
  lightning: boolean
  encounters: boolean
  vibrate: boolean
  radar: boolean
  camera: CameraMode
  boat: BoatDesign
  /** Free roam: the storm, or the clear starry sky after it. */
  weather: WeatherSetting
  horizon: boolean
  lang: Lang
  /** How hard the missions are (12A). */
  difficulty: Difficulty
  /** 13A: the throttle lever and rudder (default), or the old joystick. */
  controlStyle: ControlStyle
  /** 13A: swap the sides of the rudder and the lever. */
  leftHanded: boolean
  touchSize: TouchSize
  /** 13A: how see-through the on-screen controls are, 40–100 %. */
  controlOpacity: number
  /** 13A: with the classic joystick, keep the speed when the thumb is lifted. */
  holdSpeed: boolean
  /** 13A: the rudder stays where it was left instead of springing back to centre. */
  steerHold: boolean
  /** 13B: the ship's name on the Voyage Card; the student's own choice, never a real name. Empty = "Pinisi-X". */
  shipName: string
}

export type ControlStyle = 'lever' | 'classic'
export type TouchSize = 'small' | 'medium' | 'large'
export const controlStyles: ControlStyle[] = ['lever', 'classic']
export const touchSizes: TouchSize[] = ['small', 'medium', 'large']

export const settingsKey = 'storm-passage.settings'

export const defaults: Settings = {
  quality: 'low',
  showFps: false,
  volume: 100,
  uiSounds: true,
  sensitivity: 1,
  invertY: false,
  shake: true,
  lightning: true,
  encounters: true,
  vibrate: true,
  radar: true,
  camera: 'chase',
  boat: 'pinisi',
  weather: 'storm',
  horizon: true,
  lang: 'id',
  difficulty: defaultDifficulty,
  controlStyle: 'lever',
  leftHanded: false,
  touchSize: 'medium',
  controlOpacity: 85,
  holdSpeed: true,
  steerHold: false,
  shipName: '',
}

const num = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
const bool = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback)

/** Accept anything; return a complete, in-range Settings object. */
export function sanitize(raw: unknown): Settings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    quality: isSetting(o.quality) ? o.quality : defaults.quality,
    showFps: bool(o.showFps, defaults.showFps),
    volume: Math.round(num(o.volume, 0, 100, defaults.volume)),
    uiSounds: bool(o.uiSounds, defaults.uiSounds),
    sensitivity: Math.round(num(o.sensitivity, 0.5, 2, defaults.sensitivity) * 10) / 10,
    invertY: bool(o.invertY, defaults.invertY),
    shake: bool(o.shake, defaults.shake),
    lightning: bool(o.lightning, defaults.lightning),
    encounters: bool(o.encounters, defaults.encounters),
    vibrate: bool(o.vibrate, defaults.vibrate),
    radar: bool(o.radar, defaults.radar),
    camera: cameraModes.includes(o.camera as CameraMode) ? (o.camera as CameraMode) : defaults.camera,
    boat: isBoatDesign(o.boat) ? o.boat : defaults.boat,
    weather: o.weather === 'calm' || o.weather === 'storm' ? o.weather : defaults.weather,
    horizon: bool(o.horizon, defaults.horizon),
    lang: o.lang === 'en' || o.lang === 'id' ? o.lang : defaults.lang,
    difficulty: isDifficulty(o.difficulty) ? o.difficulty : defaults.difficulty,
    controlStyle: controlStyles.includes(o.controlStyle as ControlStyle) ? (o.controlStyle as ControlStyle) : defaults.controlStyle,
    leftHanded: bool(o.leftHanded, defaults.leftHanded),
    touchSize: touchSizes.includes(o.touchSize as TouchSize) ? (o.touchSize as TouchSize) : defaults.touchSize,
    controlOpacity: Math.round(num(o.controlOpacity, 40, 100, defaults.controlOpacity)),
    holdSpeed: bool(o.holdSpeed, defaults.holdSpeed),
    steerHold: bool(o.steerHold, defaults.steerHold),
    shipName: typeof o.shipName === 'string' ? o.shipName.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24).trim() : defaults.shipName,
  }
}

type Reader = (key: string) => string | null

/** Read settings, falling back to the separate keys older versions used. */
export function loadSettings(read: Reader): Settings {
  const stored = read(settingsKey)
  if (stored !== null) {
    try {
      return sanitize(JSON.parse(stored))
    } catch {
      return { ...defaults }
    }
  }
  const legacy: Record<string, unknown> = {}
  const quality = read('storm-passage.quality')
  if (quality) legacy.quality = quality
  const fps = read('storm-passage.fps')
  if (fps) legacy.showFps = fps === 'on'
  const encounters = read('storm-passage.encounters')
  if (encounters) legacy.encounters = encounters !== 'off'
  const lang = read('storm-passage.lang')
  if (lang) legacy.lang = lang
  return sanitize(legacy)
}

export type Listener = (settings: Settings, changed: (keyof Settings)[]) => void

export class SettingsStore {
  private saved: Settings
  private session: Partial<Settings> = {}
  private listeners = new Set<Listener>()
  private readonly write: (key: string, value: string) => void

  constructor(read: Reader, write: (key: string, value: string) => void) {
    this.saved = loadSettings(read)
    this.write = write
  }

  /** What the game runs with: saved choices, then this visit's link overrides. */
  get value(): Readonly<Settings> {
    return { ...this.saved, ...this.session }
  }

  /** Apply a value for this visit only (e.g. from `?quality=`); nothing is written. */
  override(patch: Partial<Settings>) {
    const clean = sanitize({ ...this.saved, ...patch })
    for (const key of Object.keys(patch) as (keyof Settings)[]) Object.assign(this.session, { [key]: clean[key] })
  }

  /** A deliberate choice: saved, and it replaces any link override of the same key. */
  set(patch: Partial<Settings>) {
    const before = this.value
    for (const key of Object.keys(patch) as (keyof Settings)[]) delete this.session[key]
    this.saved = sanitize({ ...this.saved, ...patch })
    const after = this.value
    const changed = (Object.keys(after) as (keyof Settings)[]).filter((k) => after[k] !== before[k])
    try {
      this.write(settingsKey, JSON.stringify(this.saved))
    } catch {
      // Storage can be blocked on private or offline pages; the session still works.
    }
    if (!changed.length) return
    for (const listener of this.listeners) listener(after, changed)
  }

  on(listener: Listener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}

/** The store backed by localStorage, tolerant of storage being unavailable. */
export function browserStore() {
  return new SettingsStore(
    (key) => {
      try {
        return localStorage.getItem(key)
      } catch {
        return null
      }
    },
    (key, value) => localStorage.setItem(key, value),
  )
}
