// Graphics presets and how one is chosen. Pure logic: no DOM, no WebGL.
// 'potato' is shown to players as "Sangat Hemat" (very light).
export type Level = 'potato' | 'low' | 'medium' | 'high'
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
  depthEvery: 1 | 2 | 3 // redraw the underwater layer every N frames
  frameCap: number // most frames drawn per second; 0 = every display refresh
  plankton: number // drifting points in the underwater scene (dive mode)
  fish: number // fish per school (12C4), and how many schools and kinds of sea life live at once
  schools: number
  kinds: number
  instances: number // 13F: animals drawn in all (every InstancedMesh together) ...
  perShape: number // ... and in one shape (the view's mesh holds 200)
  seabed: number // vertices per side of the sea floor grid
  faintStars: number // decorative dim stars in the clear night sky (the 64 real stars are always drawn)
  hdr: boolean // allow half-float targets when the GPU has them
}

// Medium is the old phone setting and high the old desktop setting, so the
// earlier look can be compared one to one. Low is the new, lighter tier.
export const presets: Record<Level, Quality> = {
  potato: { level: 'potato', pixelBudget: 3.6e5, maxDpr: 1, oceanGrid: [192, 120], spray: 8192, sprayDetail: 0.3, rain: 6000, msaa: 0, bloomLevels: 3, depthScale: 0.4, depthEvery: 3, frameCap: 30, plankton: 150, fish: 20, schools: 2, kinds: 8, instances: 160, perShape: 80, seabed: 25, faintStars: 60, hdr: false },
  low: { level: 'low', pixelBudget: 0.9e6, maxDpr: 1.5, oceanGrid: [256, 160], spray: 16384, sprayDetail: 0.5, rain: 12000, msaa: 0, bloomLevels: 3, depthScale: 0.5, depthEvery: 2, frameCap: 0, plankton: 300, fish: 30, schools: 3, kinds: 10, instances: 260, perShape: 120, seabed: 33, faintStars: 100, hdr: false },
  medium: { level: 'medium', pixelBudget: 1.31e6, maxDpr: 2, oceanGrid: [336, 208], spray: 28672, sprayDetail: 0.61, rain: 20700, msaa: 4, bloomLevels: 5, depthScale: 0.61, depthEvery: 1, frameCap: 0, plankton: 500, fish: 40, schools: 4, kinds: 12, instances: 400, perShape: 160, seabed: 41, faintStars: 160, hdr: true },
  high: { level: 'high', pixelBudget: 2.53e6, maxDpr: 3, oceanGrid: [512, 320], spray: 65536, sprayDetail: 1, rain: 37100, msaa: 4, bloomLevels: 5, depthScale: 0.79, depthEvery: 1, frameCap: 0, plankton: 700, fish: 50, schools: 5, kinds: 12, instances: 600, perShape: 200, seabed: 49, faintStars: 240, hdr: true },
}

export const defaultSetting: Level = 'low'

export interface DeviceInfo {
  coarse: boolean // touch screen as the main pointer
  cores: number
  memory?: number // GB, from navigator.deviceMemory when the browser has it
  gpu?: string // unmasked renderer string, when exposed
}

export function isSetting(value: unknown): value is Setting {
  return value === 'potato' || value === 'low' || value === 'medium' || value === 'high' || value === 'auto'
}

/** The next lighter level, or null when this is already the lightest. */
export function lighterLevel(level: Level): Level | null {
  return level === 'high' ? 'medium' : level === 'medium' ? 'low' : level === 'low' ? 'potato' : null
}

/**
 * True when a frame arriving `elapsed` ms after the last drawn one should be
 * skipped to honour `cap` frames per second. Two milliseconds of slack stop a
 * 60 Hz display (16.7 ms) from landing just under a 33 ms budget and halving
 * the rate again.
 */
export function skipFrame(elapsed: number, cap: number) {
  return cap > 0 && elapsed < 1000 / cap - 2
}

export function autoLevel(info: DeviceInfo): Level {
  // A software renderer is slow whatever else the device claims.
  if (info.gpu && /swiftshader|llvmpipe|software/i.test(info.gpu)) return 'low'
  // Weak phones: little memory, or a touch screen with a modest CPU.
  if (info.memory !== undefined && info.memory <= 4) return 'potato'
  if (info.coarse && info.cores <= 8) return 'potato'
  if (info.cores <= 4) return 'low'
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

/** What the sea life of one graphics level can carry (13F); `selectLife` in `world/reef.ts` takes this. */
export const lifeBudget = (q: Quality) => ({ kinds: q.kinds, schools: q.schools, instances: q.instances, perShape: q.perShape, fish: q.fish })
