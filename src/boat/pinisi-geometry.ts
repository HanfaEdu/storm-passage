// Pinisi-X: a Bugis-Makassar pinisi (UNESCO 2017) with quiet modern touches.
// Pure geometry, no shaders and no DOM, so tests can measure it. Hull space:
// bow towards -Z, the same envelope as the Storm Boat (z -6.76..+6.26) because
// the 24 buoyancy probes in `vessel.ts` are calibrated for it.
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { Yard, type Finish, type Pt } from './yard.ts'

export const hullBounds = { bow: -6.76, stern: 6.26 }
export const deckY = 1.3

const beam = (z: number) =>
  2.18 - 0.123 * Math.max(z / 6.26, 0) ** 3 - 2.105 * Math.max(-z / 6.76, 0) ** 2.73
/** Deck edge height: a long low waist, a high curved bow and a raised quarterdeck aft. */
export const sheer = (z: number) =>
  1.25 + 1.55 * Math.max(-z / 6.76, 0) ** 2.6 + 1.1 * Math.max(z / 6.26, 0) ** 1.8

// Finish = [colour, roughness, metal, emissive]. Wood is rough and never metal,
// so the weathering in `finish.glsl` (rust, chipped paint) does not apply to it.
const wood = (hex: number): Finish => [hex, 0.74, 0, 0]
const planks: Finish[] = [wood(0x6b4528), wood(0x5a3822), wood(0x76502f), wood(0x4f321e)]
const wale = wood(0x35200f)
const hullTar = wood(0x2a1a12)
const deckPlanks: Finish[] = [wood(0x8a6a46), wood(0x7c5e3e), wood(0x94744e)]
const houseWood = wood(0x7b5636)
const darkWood = wood(0x3f2815)
const iron: Finish = [0x303841, 0.39, 0.69]
const steel: Finish = [0x8898a2, 0.3, 0.8]
const rope: Finish = [0xb3b49d, 0.89, 0]
const bronze: Finish = [0x8f6232, 0.34, 0.69]
const glass = (brightness: number): Finish => [0x273847, 0.17, 0.21, -brightness]
const red: Finish = [0xd10a0a, 0.7, 0]
const white: Finish = [0xf3f3f3, 0.7, 0]

export interface MastSpec {
  /** Hinge position on the deck. */
  z: number
  /** Length above the hinge. */
  height: number
  /** Scale it telescopes to when lowered. */
  folded: number
}
export const masts: MastSpec[] = [
  { z: -3.4, height: 8.4, folded: 0.3 },
  { z: -0.9, height: 7.4, folded: 0.4 },
]

function frame(s: number, z: number, w: number, h: number): Pt {
  const below = Math.max(0, 1 - h)
  const y = h >= 0 ? sheer(z) * h : h * 1.45
  return [
    s * beam(z) * w,
    y,
    z +
      Math.max(-z / 6.76, 0) ** 5 * below * 1.04 -
      Math.max(z / 6.26, 0) ** 3 * Math.max(0, 0.31 - h) * 0.37,
  ]
}

const stations = Array.from({ length: 41 }, (_, i) => -6.76 + i * (13.02 / 40))

/** The planked hull, deck, wheelhouse and fixed fittings: one mesh, one draw call. */
export function pinisiHull() {
  const y = new Yard()
  // Strakes: alternating timber tones give visible plank lines without textures.
  const levels: [number, number, Finish][] = [
    [1, 1, wale],
    [0.998, 0.9, wale],
    [0.99, 0.78, planks[0]],
    [0.985, 0.66, planks[1]],
    [0.978, 0.54, planks[2]],
    [0.97, 0.42, planks[3]],
    [0.962, 0.3, planks[0]],
    [0.95, 0.18, planks[1]],
    [0.935, 0.06, planks[2]],
    [0.9, -0.12, planks[3]],
    [0.76, -0.36, hullTar],
    [0.5, -0.6, hullTar],
    [0.2, -0.8, hullTar],
    [0, -0.88, hullTar],
  ]
  for (const s of [-1, 1]) {
    let prev = stations.map((z) => frame(s, z, 1, 1))
    for (let j = 1; j < levels.length; j++) {
      const [w, h, f] = levels[j]
      const next = stations.map((z) => frame(s, z, w, h))
      y.panel(prev, next, f, s === 1)
      prev = next
    }
  }
  // Deck: lengthwise strips in three timber tones.
  const strips = 9
  for (let i = 0; i < strips; i++) {
    const a = stations.map((z) => [(-1 + (2 * i) / strips) * (beam(z) - 0.02), sheer(z), z] as Pt)
    const b = stations.map((z) => [(-1 + (2 * (i + 1)) / strips) * (beam(z) - 0.02), sheer(z), z] as Pt)
    y.panel(a, b, deckPlanks[i % 3], true)
  }
  // Transom and the closed stem.
  for (const z of [-6.76, 6.26]) {
    const a = levels.map(([w, h]) => frame(-1, z, w, h))
    const b = levels.map(([w, h]) => frame(1, z, w, h))
    y.panel(a, b, planks[2], z === 6.26)
  }
  y.rod([0, -1.2, 5.57], [0, -1.75, -4.84], 0.16, darkWood, 0.095)
  // Stem post (linggi): rises from the keel in one curve, past the bow.
  y.wire(
    [
      [0, -1.62, -4.84],
      [0, -0.1, -5.9],
      [0, 1.2, -6.7],
      [0, 2.9, -7.0],
    ],
    0.085,
    darkWood,
    20,
  )
  // Bulwarks, both faces, and a cap rail that follows the sheer.
  for (const s of [-1, 1]) {
    const lower = stations.map((z): Pt => [s * beam(z), sheer(z) - 0.02, z])
    const upper = stations.map((z): Pt => [s * (beam(z) - 0.02), sheer(z) + 0.46, z])
    const innerLower = stations.map((z): Pt => [s * (beam(z) - 0.09), sheer(z) - 0.02, z])
    const innerUpper = stations.map((z): Pt => [s * (beam(z) - 0.09), sheer(z) + 0.46, z])
    y.panel(lower, upper, planks[0], s === 1)
    y.panel(innerLower, innerUpper, planks[1], s === -1)
    y.wire(
      stations.map((z): Pt => [s * (beam(z) - 0.05), sheer(z) + 0.5, z]),
      0.05,
      wale,
      54,
      false,
      6,
    )
  }
  for (const z of [-6.76, 6.26]) {
    y.box([0, sheer(z) + 0.24, z + (z < 0 ? 0.06 : -0.04)], [beam(z) * 1.9, 0.5, 0.08], planks[0])
  }
  // Bowsprit (cucur), long and slightly raised.
  y.rod([0, 2.6, -6.2], [0, 3.9, -9.6], 0.105, darkWood, 0.055)
  y.rod([0, 3.9, -9.6], [0, 2.95, -7.2], 0.012, steel) // bobstay
  // Wheelhouse aft: small, wide windscreen. Windows sit where the shader's glass glows.
  const hz = 4.1
  y.box([0, 2.45, hz], [2.2, 1.8, 2.7], houseWood, 0.06)
  y.box([0, 3.42, hz], [2.5, 0.14, 3.0], darkWood, 0.04)
  y.box([0, 1.7, hz], [2.35, 0.2, 2.85], wale, 0.03)
  y.box([0, 2.7, hz - 1.37], [1.9, 0.66, 0.06], glass(1.5), 0.02)
  for (const s of [-1, 1]) {
    for (const dz of [-0.55, 0.55]) y.box([s * 1.11, 2.7, hz + dz], [0.06, 0.58, 0.8], glass(1.2), 0.02)
    y.rod([s * 1.12, 1.9, hz - 1.0], [s * 1.12, 3.4, hz - 1.0], 0.03, darkWood)
  }
  y.box([0, 2.7, hz + 1.37], [1.4, 0.5, 0.06], glass(0.8), 0.02)
  // Glass dome over the helm: it closes tight for diving.
  y.sphere([0, 3.5, hz], [0.85, 0.38, 0.85], glass(0.5))
  // Carved transom: a row of diamonds in bronze.
  for (let i = -4; i <= 4; i++) {
    y.box([i * 0.36, sheer(6.26) - 0.2, 6.3], [0.15, 0.15, 0.03], bronze, 0, [0, 0, Math.PI / 4])
  }
  y.rod([-beam(6.26) * 0.95, sheer(6.26) - 0.46, 6.3], [beam(6.26) * 0.95, sheer(6.26) - 0.46, 6.3], 0.02, bronze)
  // Lamp posts aft: the two deck floods in `placeLights` shine from here.
  for (const s of [-1, 1]) {
    y.rod([s * 1.36, 1.55, 4.54], [s * 1.36, 2.55, 4.54], 0.035, iron)
    y.sphere([s * 1.36, 2.6, 4.54], [0.1, 0.07, 0.1], steel)
  }
  // Two electric thruster pods under the stern.
  for (const s of [-1, 1]) {
    y.rod([s * 0.95, -0.35, 4.6], [s * 0.95, -0.9, 4.6], 0.05, iron)
    y.rod([s * 0.95, -0.9, 3.9], [s * 0.95, -0.9, 5.7], 0.2, iron, 0.2, 14)
    y.sphere([s * 0.95, -0.9, 3.9], [0.2, 0.2, 0.22], iron)
    y.sphere([s * 0.95, -0.9, 5.7], [0.2, 0.2, 0.22], iron)
  }
  // Mooring bollards, anchor and a coil of rope.
  for (const z of [-5.0, 5.4]) {
    for (const s of [-1, 1]) {
      y.rod([s * (beam(z) - 0.45), sheer(z), z], [s * (beam(z) - 0.45), sheer(z) + 0.4, z], 0.07, darkWood)
    }
  }
  y.rod([-1.1, sheer(-2.2), -2.2], [-1.1, sheer(-2.2) + 0.25, -2.2], 0.35, rope, 0.35, 14)
  y.rod([0, sheer(-5.3) + 0.1, -5.3], [0, sheer(-5.3) + 0.5, -5.3], 0.16, iron, 0.16, 10)
  // Chainplates where the shrouds land.
  for (const s of [-1, 1]) {
    for (const m of masts) y.box([s * (beam(m.z) - 0.1), sheer(m.z) + 0.2, m.z], [0.06, 0.3, 0.12], iron)
  }
  return y.finish()
}

/** One mast and its crosstrees, with its hinge at the origin, +Y along the mast. */
export function pinisiMast(spec: MastSpec) {
  const y = new Yard()
  const h = spec.height
  y.rod([0, 0, 0], [0, h, 0], 0.16, darkWood, 0.075, 12)
  y.box([0, 0.35, 0], [0.5, 0.7, 0.5], darkWood, 0.05)
  y.rod([-0.18, 0.2, 0], [0.18, 0.2, 0], 0.07, steel) // hinge pin
  y.sphere([0, h + 0.04, 0], [0.1, 0.1, 0.1], bronze)
  // Spreaders for the shrouds.
  y.rod([-0.85, h * 0.62, 0], [0.85, h * 0.62, 0], 0.03, darkWood)
  // Boom and gaff of the main sail aft of the mast.
  y.rod([0, 3.0, 0.08], [0, 3.1, 2.7 + (spec.z < -2 ? -0.3 : 0.9)], 0.06, darkWood, 0.05)
  y.rod([0, h * 0.72, 0.08], [0, h * 0.72 + 0.45, 2.2 + (spec.z < -2 ? 0 : 0.5)], 0.05, darkWood, 0.04)
  return y.finish()
}

/** Pennant (umbul-umbul) at the masthead: red over white, seen from both sides. */
export function pinisiPennant(top: number) {
  const y = new Yard()
  const strip = (y0: number, y1: number, f: Finish) => {
    const a: Pt[] = [
      [0, y0, 0.1],
      [0, y0 - 0.02, 0.8],
      [0, y0, 1.5],
    ]
    const b: Pt[] = [
      [0, y1, 0.1],
      [0, y1 - 0.03, 0.8],
      [0, y1 + 0.02, 1.4],
    ]
    y.panel(a, b, f)
    y.panel(a, b, f, true)
  }
  strip(top + 0.45, top + 0.25, red)
  strip(top + 0.25, top + 0.05, white)
  return y.finish()
}

/** Standing rigging in deck space: shrouds, stays and the backstay. Origin at deck height. */
export function pinisiRigging() {
  const y = new Yard()
  const thin = 0.022
  for (const m of masts) {
    const spread = m.height * 0.62
    for (const s of [-1, 1]) {
      for (const dz of [-0.12, 0.12]) {
        y.rod([s * 0.85, spread, m.z], [s * (beam(m.z) - 0.1), sheer(m.z) + 0.2 - deckY, m.z + dz], thin, rope)
      }
      y.rod([0, m.height - 0.2, m.z], [s * 0.85, spread, m.z], thin, rope)
    }
  }
  const [fore, main] = masts
  y.rod([0, fore.height, fore.z], [0, 3.9 - deckY, -9.55], 0.03, steel) // forestay to the bowsprit
  y.rod([0, main.height, main.z], [0, 3.4 - deckY, 6.2], 0.03, steel) // backstay
  y.rod([0, fore.height - 0.4, fore.z], [0, main.height - 0.4, main.z], 0.02, rope)
  return y.finish()
}

// Lamps are shader-lit with a flat colour and need no PBR attributes.
export function pinisiLamps() {
  const y = new Yard()
  const warm: Finish = [0xffb656, 0.2, 1, 14] // metal flag = takes the diving tint
  const portLight: Finish = [0xff1a10, 0.2, 0, 6]
  const starboardLight: Finish = [0x10ffb0, 0.2, 0, 5]
  // LED strip under the cap rail on both sides.
  for (const s of [-1, 1]) {
    y.wire(
      stations.filter((_, i) => i % 2 === 0).map((z): Pt => [s * (beam(z) - 0.095), sheer(z) + 0.4, z]),
      0.018,
      warm,
      40,
      false,
      4,
    )
    y.sphere([s * 1.36, 2.6, 4.54], [0.07, 0.05, 0.07], warm)
  }
  // Running lights: red to port (left), green to starboard (right).
  y.sphere([-(beam(-1.8) - 0.1), sheer(-1.8) + 0.58, -1.8], [0.11, 0.11, 0.11], portLight)
  y.sphere([beam(-1.8) - 0.1, sheer(-1.8) + 0.58, -1.8], [0.11, 0.11, 0.11], starboardLight)
  y.sphere([0, 1.3 + masts[0].height + 0.2, masts[0].z], [0.07, 0.07, 0.07], warm)
  return y.finish()
}

/** Rings on the thruster pods; their brightness follows the throttle. */
export function pinisiPods() {
  const y = new Yard()
  const glow: Finish = [0xffa040, 0.2, 1, 10]
  for (const s of [-1, 1]) y.ring([s * 0.95, -0.9, 5.74], 0.17, 0.035, glow, [0, 0, 0])
  return y.finish()
}

export interface SailSpec {
  /** Corners: [tack, clew, head-at-luff, head-at-leech] in the parent's frame. */
  corners: [Pt, Pt, Pt, Pt]
  /** Cells for solar panels. */
  solar: boolean
  /** Billow amplitude in metres. */
  bulge: number
}

/**
 * A sail as a bilinear patch. `uv.x` runs from the luff to the leech, `uv.y`
 * from the foot to the head. The shader billows it along X; `bulge` is baked
 * per vertex so each sail can have its own depth.
 */
export function sailGeometry(spec: SailSpec, nu = 12, nv = 10) {
  const [p00, p10, p01, p11] = spec.corners
  const pos: number[] = []
  const uv: number[] = []
  const bulge: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= nv; j++) {
    const v = j / nv
    for (let i = 0; i <= nu; i++) {
      const u = i / nu
      for (let k = 0; k < 3; k++) {
        pos.push(
          (1 - u) * (1 - v) * p00[k] + u * (1 - v) * p10[k] + (1 - u) * v * p01[k] + u * v * p11[k],
        )
      }
      uv.push(u, v)
      bulge.push(spec.bulge)
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i
      const b = a + 1
      const c = a + nu + 1
      const d = c + 1
      idx.push(a, b, c, b, d, c)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setAttribute('bulge', new Float32BufferAttribute(bulge, 1))
  g.setAttribute('solar', new Float32BufferAttribute(new Array(pos.length / 3).fill(spec.solar ? 1 : 0), 1))
  g.setIndex(idx)
  return g
}

/**
 * The five sails (simplified from a pinisi's seven): a gaff main and a topsail on each
 * mast, and a jib on the bowsprit. Mast sails are in mast space (hinge at the origin,
 * +Y up the mast, +Z aft); the jib is in hull space.
 */
export function pinisiSails() {
  const mastSails = masts.map((m, i) => {
    const fore = i === 0
    const clew = fore ? 2.3 : 3.6
    const peak = fore ? 2.0 : 2.7
    const throat = m.height * 0.72
    return {
      main: sailGeometry({
        corners: [
          [0, 3.05, 0.14],
          [0, 3.15, clew],
          [0, throat, 0.14],
          [0, throat + 0.4, peak],
        ],
        solar: true,
        bulge: 0.55,
      }),
      top: sailGeometry(
        {
          corners: [
            [0, throat + 0.05, 0.14],
            [0, throat + 0.45, peak],
            [0, m.height - 0.15, 0.1],
            [0, m.height - 0.15, 0.1],
          ],
          solar: false,
          bulge: 0.3,
        },
        8,
        6,
      ),
    }
  })
  const jib = sailGeometry(
    {
      corners: [
        [0, 3.85, -9.5],
        [0, 3.2, -4.2],
        [0, deckY + masts[0].height - 0.3, masts[0].z - 0.15],
        [0, deckY + masts[0].height - 0.3, masts[0].z - 0.15],
      ],
      solar: false,
      bulge: 0.4,
    },
    10,
    8,
  )
  return { mastSails, jib }
}

/** Number of triangles in any set of geometries. */
export function triangles(...geometries: BufferGeometry[]) {
  return geometries.reduce((sum, g) => sum + (g.index ? g.index.count : g.getAttribute('position').count) / 3, 0)
}
