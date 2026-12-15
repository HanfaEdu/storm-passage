// Graphics presets and how one is chosen. Pure logic: no DOM, no WebGL.
export type Level = 'low' | 'medium' | 'high'
export type Setting = Level | 'auto'

export interface Quality {
  level: Level
  pixelBudget: number // largest render size, in pixels (w*h)
  maxDpr: number
  oceanGrid: [number, number] // polarGrid(slices, rings)
  spray: number // droplet capacity
  sprayDetail: number // emission scale
  rain: number // raindrop count
  msaa: 0 | 2 | 4 // samples of the main render target
  bloomLevels: 3 | 4 | 5
  depthScale: number // underwater layer resolution, relative to the screen
  depthEvery: 1 | 2 // redraw the underwater layer every N frames
  hdr: boolean // allow half-float targets when the GPU has them
}

// Medium is the old phone setting and high the old desktop setting, so the
// earlier look can be compared one to one. Low is the new, lighter tier.
export const presets: Record<Level, Quality> = {
  low: { level: 'low', pixelBudget: 0.9e6, maxDpr: 1.5, oceanGrid: [256, 160], spray: 16384, sprayDetail: 0.5, rain: 12000, msaa: 0, bloomLevels: 3, depthScale: 0.5, depthEvery: 2, hdr: false },
  medium: { level: 'medium', pixelBudget: 1.31e6, maxDpr: 2, oceanGrid: [336, 208], spray: 28672, sprayDetail: 0.61, rain: 20700, msaa: 4, bloomLevels: 5, depthScale: 0.61, depthEvery: 1, hdr: true },
  high: { level: 'high', pixelBudget: 2.53e6, maxDpr: 3, oceanGrid: [512, 320], spray: 65536, sprayDetail: 1, rain: 37100, msaa: 4, bloomLevels: 5, depthScale: 0.79, depthEvery: 1, hdr: true },
}

export const storageKey = 'storm-passage.quality'
export const defaultSetting: Level = 'low'

export interface DeviceInfo {
  coarse: boolean // touch screen as the main pointer
  cores: number
  memory?: number // GB, from navigator.deviceMemory when the browser has it
  gpu?: string // unmasked renderer string, when exposed
}

export function isSetting(value: unknown): value is Setting {
  return value === 'low' || value === 'medium' || value === 'high' || value === 'auto'
}

export function autoLevel(info: DeviceInfo): Level {
  // A software renderer is slow whatever else the device claims.
  if (info.gpu && /swiftshader|llvmpipe|software/i.test(info.gpu)) return 'low'
  if ((info.memory !== undefined && info.memory <= 4) || info.cores <= 4) return 'low'
  if (info.coarse) return 'medium'
  return 'high'
}

/** The URL wins over the saved choice, which wins over the default. */
export function pickSetting(saved: string | null, url: URLSearchParams): Setting {
  const asked = url.get('quality')
  if (isSetting(asked)) return asked
  if (isSetting(saved)) return saved
  return defaultSetting
}

export function resolveQuality(
  saved: string | null,
  url: URLSearchParams,
  info: DeviceInfo = { coarse: false, cores: 8 },
): Quality {
  const setting = pickSetting(saved, url)
  return presets[setting === 'auto' ? autoLevel(info) : setting]
}

export function loadSaved(): string | null {
  try {
    return localStorage.getItem(storageKey)
  } catch {
    return null
  }
}

export function saveSetting(setting: Setting) {
  try {
    localStorage.setItem(storageKey, setting)
  } catch {
    // Storage can be blocked on private or offline pages.
  }
  // A deliberate choice in the game replaces whatever the link asked for.
  const url = new URL(location.href)
  if (!url.searchParams.has('quality')) return
  url.searchParams.delete('quality')
  try {
    history.replaceState(history.state, '', url)
  } catch {
    // Some browsers disallow changing file URLs.
  }
}

/** Reads what the browser will tell us; never throws. */
export function detectDevice(renderer?: { getContext(): WebGLRenderingContext | WebGL2RenderingContext }): DeviceInfo {
  const nav = navigator as Navigator & { deviceMemory?: number }
  let gpu: string | undefined
  try {
    const gl = renderer?.getContext()
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    if (gl && ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  } catch {
    // Some browsers hide the renderer string.
  }
  return {
    coarse: matchMedia('(pointer: coarse)').matches,
    cores: nav.hardwareConcurrency || 4,
    memory: nav.deviceMemory,
    gpu,
  }
}
