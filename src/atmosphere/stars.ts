// The night sky after the storm: real positions of 64 bright stars, and the
// geometry that turns them into directions over the sea. Pure maths, no DOM and no three.
// Positions are J2000 (right ascension in hours, declination in degrees) and magnitudes are
// rounded; they are written here by hand from well-known star tables. A teacher should
// confirm them before the questions about them go to pupils.
import { clamp, randomStream } from '../simulation/math.ts'

export interface Star {
  id: string
  /** Common name. */
  name: string
  /** Right ascension, hours. */
  ra: number
  /** Declination, degrees. */
  dec: number
  /** Apparent magnitude (smaller is brighter). */
  mag: number
  /** Noticeably orange or red to the eye. */
  warm?: true
}

export const stars: Star[] = [
  { id: 'sirius', name: 'Sirius', ra: 6.752, dec: -16.716, mag: -1.46 },
  { id: 'canopus', name: 'Canopus', ra: 6.399, dec: -52.696, mag: -0.74 },
  { id: 'rigil-kent', name: 'Rigil Kentaurus', ra: 14.66, dec: -60.835, mag: -0.27 },
  { id: 'arcturus', name: 'Arcturus', ra: 14.261, dec: 19.182, mag: -0.05, warm: true },
  { id: 'vega', name: 'Vega', ra: 18.616, dec: 38.784, mag: 0.03 },
  { id: 'capella', name: 'Capella', ra: 5.278, dec: 45.998, mag: 0.08 },
  { id: 'rigel', name: 'Rigel', ra: 5.242, dec: -8.202, mag: 0.13 },
  { id: 'procyon', name: 'Procyon', ra: 7.655, dec: 5.225, mag: 0.34 },
  { id: 'achernar', name: 'Achernar', ra: 1.629, dec: -57.237, mag: 0.46 },
  { id: 'betelgeuse', name: 'Betelgeuse', ra: 5.919, dec: 7.407, mag: 0.42, warm: true },
  { id: 'hadar', name: 'Hadar', ra: 14.064, dec: -60.373, mag: 0.61 },
  { id: 'altair', name: 'Altair', ra: 19.846, dec: 8.868, mag: 0.77 },
  { id: 'acrux', name: 'Acrux', ra: 12.443, dec: -63.099, mag: 0.76 },
  { id: 'aldebaran', name: 'Aldebaran', ra: 4.599, dec: 16.509, mag: 0.85, warm: true },
  { id: 'antares', name: 'Antares', ra: 16.49, dec: -26.432, mag: 0.96, warm: true },
  { id: 'spica', name: 'Spica', ra: 13.42, dec: -11.161, mag: 0.97 },
  { id: 'pollux', name: 'Pollux', ra: 7.755, dec: 28.026, mag: 1.14, warm: true },
  { id: 'fomalhaut', name: 'Fomalhaut', ra: 22.961, dec: -29.622, mag: 1.16 },
  { id: 'mimosa', name: 'Mimosa', ra: 12.795, dec: -59.689, mag: 1.25 },
  { id: 'deneb', name: 'Deneb', ra: 20.69, dec: 45.28, mag: 1.25 },
  { id: 'regulus', name: 'Regulus', ra: 10.139, dec: 11.967, mag: 1.35 },
  { id: 'adhara', name: 'Adhara', ra: 6.977, dec: -28.972, mag: 1.5 },
  { id: 'castor', name: 'Castor', ra: 7.577, dec: 31.888, mag: 1.58 },
  { id: 'gacrux', name: 'Gacrux', ra: 12.519, dec: -57.113, mag: 1.64, warm: true },
  { id: 'shaula', name: 'Shaula', ra: 17.56, dec: -37.104, mag: 1.62 },
  { id: 'bellatrix', name: 'Bellatrix', ra: 5.419, dec: 6.35, mag: 1.64 },
  { id: 'elnath', name: 'Elnath', ra: 5.438, dec: 28.607, mag: 1.65 },
  { id: 'miaplacidus', name: 'Miaplacidus', ra: 9.22, dec: -69.717, mag: 1.67 },
  { id: 'alnilam', name: 'Alnilam', ra: 5.604, dec: -1.202, mag: 1.69 },
  { id: 'alnair', name: 'Alnair', ra: 22.137, dec: -46.961, mag: 1.74 },
  { id: 'alnitak', name: 'Alnitak', ra: 5.679, dec: -1.943, mag: 1.77 },
  { id: 'alioth', name: 'Alioth', ra: 12.9, dec: 55.96, mag: 1.77 },
  { id: 'regor', name: 'Gamma Velorum', ra: 8.159, dec: -47.337, mag: 1.78 },
  { id: 'dubhe', name: 'Dubhe', ra: 11.062, dec: 61.751, mag: 1.79 },
  { id: 'mirfak', name: 'Mirfak', ra: 3.405, dec: 49.861, mag: 1.79 },
  { id: 'wezen', name: 'Wezen', ra: 7.14, dec: -26.393, mag: 1.84 },
  { id: 'kaus-australis', name: 'Kaus Australis', ra: 18.403, dec: -34.385, mag: 1.85 },
  { id: 'avior', name: 'Avior', ra: 8.375, dec: -59.509, mag: 1.86 },
  { id: 'alkaid', name: 'Alkaid', ra: 13.792, dec: 49.313, mag: 1.86 },
  { id: 'sargas', name: 'Sargas', ra: 17.622, dec: -42.998, mag: 1.87 },
  { id: 'atria', name: 'Atria', ra: 16.811, dec: -69.028, mag: 1.92, warm: true },
  { id: 'alhena', name: 'Alhena', ra: 6.629, dec: 16.399, mag: 1.93 },
  { id: 'peacock', name: 'Peacock', ra: 20.4275, dec: -56.735, mag: 1.94 },
  { id: 'polaris', name: 'Polaris', ra: 2.53, dec: 89.264, mag: 1.98 },
  { id: 'mirzam', name: 'Mirzam', ra: 6.378, dec: -17.956, mag: 1.98 },
  { id: 'alphard', name: 'Alphard', ra: 9.46, dec: -8.659, mag: 1.98, warm: true },
  { id: 'hamal', name: 'Hamal', ra: 2.12, dec: 23.463, mag: 2.0, warm: true },
  { id: 'diphda', name: 'Diphda', ra: 0.727, dec: -17.987, mag: 2.04, warm: true },
  { id: 'nunki', name: 'Nunki', ra: 18.921, dec: -26.297, mag: 2.05 },
  { id: 'menkent', name: 'Menkent', ra: 14.112, dec: -36.37, mag: 2.06, warm: true },
  { id: 'alpheratz', name: 'Alpheratz', ra: 0.14, dec: 29.091, mag: 2.06 },
  { id: 'saiph', name: 'Saiph', ra: 5.796, dec: -9.67, mag: 2.06 },
  { id: 'kochab', name: 'Kochab', ra: 14.845, dec: 74.156, mag: 2.08, warm: true },
  { id: 'rasalhague', name: 'Rasalhague', ra: 17.582, dec: 12.56, mag: 2.08 },
  { id: 'beta-gruis', name: 'Beta Gruis', ra: 22.711, dec: -46.885, mag: 2.11, warm: true },
  { id: 'gamma-cen', name: 'Muhlifain', ra: 12.692, dec: -48.96, mag: 2.17 },
  { id: 'suhail', name: 'Suhail', ra: 9.133, dec: -43.433, mag: 2.21 },
  { id: 'mintaka', name: 'Mintaka', ra: 5.533, dec: -0.299, mag: 2.23 },
  { id: 'eltanin', name: 'Eltanin', ra: 17.943, dec: 51.489, mag: 2.23, warm: true },
  { id: 'aspidiske', name: 'Aspidiske', ra: 9.285, dec: -59.275, mag: 2.25 },
  { id: 'dschubba', name: 'Dschubba', ra: 16.006, dec: -22.622, mag: 2.29 },
  { id: 'epsilon-sco', name: 'Epsilon Scorpii', ra: 16.836, dec: -34.293, mag: 2.29, warm: true },
  { id: 'alpha-lupi', name: 'Alpha Lupi', ra: 14.699, dec: -47.388, mag: 2.3 },
  { id: 'imai', name: 'Imai', ra: 12.252, dec: -58.749, mag: 2.8 },
]

export const starById = new Map(stars.map((s) => [s.id, s]))

/** Pairs of stars joined by a faint line: the Southern Cross with its pointers, and Orion. */
export const lines: [string, string][] = [
  // Rasi Pari (Crux, the Southern Cross): the long bar, then the short bar.
  ['gacrux', 'acrux'],
  ['mimosa', 'imai'],
  // The two "pointers" beside it: Alpha and Beta Centauri.
  ['rigil-kent', 'hadar'],
  // Waluku (Orion): shoulders, belt, feet.
  ['betelgeuse', 'bellatrix'],
  ['betelgeuse', 'alnitak'],
  ['bellatrix', 'mintaka'],
  ['alnitak', 'alnilam'],
  ['alnilam', 'mintaka'],
  ['alnitak', 'saiph'],
  ['mintaka', 'rigel'],
  ['saiph', 'rigel'],
]

/** The four stars of Rasi Pari in the order top (north), bottom (south), left arm, right arm. */
export const crux = { top: 'gacrux', bottom: 'acrux', arms: ['mimosa', 'imai'] } as const
/** The three stars of Waluku's belt. */
export const orionBelt = ['alnitak', 'alnilam', 'mintaka'] as const

/** Where the boat is, for the sky: about 5° south of the equator (the Sulawesi and Flores seas). */
export const observer = { latitude: -5 }

/** The sky begins here (local sidereal time, hours) and turns slowly afterwards. */
export const sky = {
  start: 9.5,
  /** Hours of sky turned per minute of play. About 0.75° of arc per minute: slow, but you can see it move. */
  perMinute: 0.05,
  /** After this the turning stops, so the Southern Cross never sets during a long free roam. */
  end: 10.5,
}

/** Local sidereal time, in hours, after `seconds` of play. */
export function siderealTime(seconds: number) {
  return clamp(sky.start + (Math.max(0, seconds) / 60) * sky.perMinute, sky.start, sky.end)
}

const RAD = Math.PI / 180
const HOUR = 15 * RAD

export interface Direction {
  east: number
  north: number
  up: number
}

/** The unit vector toward a star: east, north and up, for an observer at `latitude`. */
export function horizonVector(ra: number, dec: number, lst: number, latitude: number): Direction {
  const h = (lst - ra) * HOUR
  const d = dec * RAD
  const p = latitude * RAD
  return {
    east: -Math.cos(d) * Math.sin(h),
    north: Math.cos(p) * Math.sin(d) - Math.sin(p) * Math.cos(d) * Math.cos(h),
    up: Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h),
  }
}

/** Altitude above the horizon and compass bearing (0 = north, 90 = east), degrees. */
export function altAz(v: Direction) {
  const alt = Math.asin(clamp(v.up, -1, 1)) / RAD
  const az = (Math.atan2(v.east, v.north) / RAD + 360) % 360
  return { alt, az }
}

/** A direction in the game's world: heading 0 looks along -Z, so x is east, y is up and z is south. */
export const toWorld = (v: Direction) => ({ x: v.east, y: v.up, z: -v.north })

/** The star's fixed direction on the celestial sphere (X toward RA 0h, Z toward the north pole). */
export function celestial(ra: number, dec: number) {
  const a = ra * HOUR
  const d = dec * RAD
  return { x: Math.cos(d) * Math.cos(a), y: Math.cos(d) * Math.sin(a), z: Math.sin(d) }
}

/**
 * The 3×3 matrix (row-major) that turns a `celestial` direction into a world direction at one
 * moment, so the GPU can rotate every star at once: world = M · celestial.
 */
export function skyMatrix(lst: number, latitude: number) {
  const s = Math.sin(lst * HOUR)
  const c = Math.cos(lst * HOUR)
  const sp = Math.sin(latitude * RAD)
  const cp = Math.cos(latitude * RAD)
  return [
    // x = east
    -s, c, 0,
    // y = up
    cp * c, cp * s, sp,
    // z = south = -north
    sp * c, sp * s, -cp,
  ]
}

/** Faint decorative stars. They are random, fixed by `seed`, and not real star positions. */
export function faintStars(count: number, seed = 811) {
  const rand = randomStream(seed)
  const out: { ra: number; dec: number; mag: number }[] = []
  for (let i = 0; i < count; i++) {
    out.push({ ra: rand() * 24, dec: Math.asin(rand() * 2 - 1) / RAD, mag: 3.3 + rand() * 1.6 })
  }
  return out
}

/** 0..1 brightness for a magnitude: Sirius is 1, a magnitude 4.9 star is faint but there. */
export const brightness = (mag: number) => clamp(1.05 - (mag + 1.5) * 0.15, 0.12, 1)
