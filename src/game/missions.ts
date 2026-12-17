// The numbered missions: eight of the campaign and the bonus star mission. Most goals are relative to where the boat is when
// the mission starts: `fwd` metres along the starting heading, `right` to starboard.
// Coordinate goals use the compass instead: `north` and `east` metres from the start.
import type { BonusDef } from './scoring.ts'
import type { PhenomenonDef } from '../world/phenomena.ts'
import type { HazardDef, HazardField } from '../world/hazards.ts'
import type { Health } from '../world/reef.ts'

export interface Point {
  fwd: number
  right: number
}

export interface Offset {
  north: number
  east: number
}

export type ObjectiveDef =
  | { type: 'reach'; kind: 'buoy' | 'beacon' | 'light' | 'harbor'; at: Point; radius: number }
  | { type: 'rescue'; kind: 'raft'; at: Point; radius?: number; hold?: number }
  | { type: 'survive'; seconds: number }
  | { type: 'heading-into'; chances: number }
  /** Like a buoy, but with no marker on the screen: the player sails to the written coordinate. */
  | { type: 'coordinate'; kind: 'buoy'; at: Offset; radius: number }
  /** Show one question from the bank; continue once it is answered right. */
  | { type: 'quiz'; id: string }
  /** A strike `delay` seconds of thunder away. The player counts the gap and answers the distance. */
  | { type: 'count-thunder'; delay: number }
  /** Questions answered before leaving; the answers give the time limit: distance ÷ speed + margin. */
  | { type: 'plan'; quizzes: string[]; distance: number; speed: number; margin: number }
  /** Dive and stay within `range` metres of the whale for `hold` seconds. */
  | { type: 'dive-find'; range?: number; hold?: number }
  /**
   * Sail `distance` metres due south with the compass and radar dark: the player finds south
   * from Rasi Pari (the Southern Cross). Navigation help turns the instruments back on.
   */
  | { type: 'star-south'; distance: number; radius: number }
  /**
   * 12D1: a question on the board at the top and answer gates ahead. Either one fixed question (`id`) or one picked from a
   * topic (`pool`) by the player's level. `reward` is the power a right answer gives (else one is picked).
   */
  | { type: 'gate-quiz'; id?: string; pool?: string; reward?: string }
  /** 12D8: a question whose answer is read from the world (wind vane, compass, radar), made on the spot. */
  /** 12D7: the Strait Guard: rapid gate questions; each wrong answer calls a big wave, each right one pushes the storm back. */
  | { type: 'strait-guard'; questions: number }
  | { type: 'field-quiz'; ask: 'wind' | 'radar' | 'heading' }
  /** 12C4: photograph and identify `count` kinds of sea life during this run. */
  | { type: 'biota-photo'; count: number }
  /** 12C4: finish the 60-second census in `plots` reef plots. */
  | { type: 'census'; plots: number }

export type ScriptAction =
  | { do: 'rogue'; from: number; eta: number } // `from` relative to the starting heading, radians
  | { do: 'hint'; key: string }

export interface ScriptStep {
  at: number // mission seconds
  action: ScriptAction
}

export interface MissionDef {
  id: string
  number: number
  par: number // seconds for the time star
  /** The mission's own goal, the third star (see `scoring.ts`). */
  bonus: BonusDef
  timer?: number // fail when exceeded
  /** Natural swells and sea life: true/false forced for the mission. */
  encounters: boolean
  /** Extra lightning, 0..1. */
  stormier?: number
  /** The storm has cleared: thin cloud, no rain or lightning, and a sky full of stars. */
  calm?: boolean
  /**
   * Wind for the mission, from `from` radians relative to the starting heading (like `rogue.from`: 0 is dead ahead,
   * positive to starboard). With wind the boat sails (see `simulation/wind.ts`), has a battery and the Sail/Engine
   * button; without it the boat drives as before.
   */
  wind?: { from: number; speed: number; shifts?: boolean }
  /** Fixed reefs, rocks and shoals (12C), placed like goals: `fwd` ahead of the start, `right` to starboard. */
  hazards?: HazardDef[]
  /** A random scatter that always leaves a corridor of at least 30 m along every leg. */
  hazardField?: HazardField
  /** Reef plots for the census (12C4): `fwd` ahead of the start and `right` to starboard, with the reef's health. */
  reefs?: { at: Point; radius: number; health: Health }[]
  /** Floating repair kits (+25 hull). */
  repairKits?: Point[]
  /** 12D4: message bottles (2–4); each opens a short question from `topic`, a right answer is a Knowledge Card. */
  bottles?: { topic: string; spots: Point[] }
  /** Natural phenomena (12C2): placed like goals, started at a mission second, never more than two at once. */
  phenomena?: PhenomenonDef[]
  objectives: ObjectiveDef[]
  script: ScriptStep[]
  /** A feature the mission needs; it cannot be started until `features` has it. */
  needs?: 'dive'
  goals: number // number of goal lines in the briefing (keys m<n>.g<i>)
}

const buoy = (fwd: number, right: number, radius = 18): ObjectiveDef => ({
  type: 'reach',
  kind: 'buoy',
  at: { fwd, right },
  radius,
})

/** Features that are built. A mission that needs a missing feature shows "coming soon". */
export const features = { dive: true }

export const isPlayable = (m: MissionDef) => !m.needs || features[m.needs]

const coordinate = (north: number, east: number, radius = 28): ObjectiveDef => ({
  type: 'coordinate',
  kind: 'buoy',
  at: { north, east },
  radius,
})
const quiz = (id: string): ObjectiveDef => ({ type: 'quiz', id })
/** 12D1: a question on answer gates (the player's level picks it from the topic's pool). */
const gatePool = (pool: string): ObjectiveDef => ({ type: 'gate-quiz', pool })
const gateId = (id: string): ObjectiveDef => ({ type: 'gate-quiz', id })
const guard = (questions = 5): ObjectiveDef => ({ type: 'strait-guard', questions })
const field = (ask: 'wind' | 'radar' | 'heading'): ObjectiveDef => ({ type: 'field-quiz', ask })

export const missions: MissionDef[] = [
  {
    id: 'lepas-tambat',
    number: 1,
    par: 120,
    bonus: { kind: 'hull', min: 70 },
    encounters: false,
    // The wind comes from ahead on the port side, 45° off the bow. The second buoy is almost straight
    // into it: the way there is a zig-zag.
    wind: { from: -0.78, speed: 8 },
    bottles: { topic: 'angin', spots: [{ fwd: 70, right: -50 }, { fwd: 170, right: 70 }, { fwd: 270, right: -20 }] },
    objectives: [buoy(120, 0), buoy(220, -80), buoy(320, 40)],
    script: [
      { at: 1.5, action: { do: 'hint', key: 'hint.throttle' } },
      { at: 8, action: { do: 'hint', key: 'hint.turn' } },
      { at: 16, action: { do: 'hint', key: 'hint.look' } },
      { at: 30, action: { do: 'hint', key: 'hint.tack' } },
    ],
    goals: 3,
  },
  {
    id: 'cari-pelampung',
    number: 2,
    par: 240,
    bonus: { kind: 'no-assist' },
    encounters: false,
    // A current across the course and, a little later, sea fog: the compass and the radar are the way through.
    phenomena: [
      { kind: 'current', at: { fwd: 240, right: 170 }, start: 5, heading: Math.PI / 2, speed: 2.5 },
      { kind: 'fog', at: { fwd: 200, right: 200 }, start: 60, radius: 220 },
    ],
    bottles: { topic: 'skala', spots: [{ fwd: 110, right: 30 }, { fwd: 240, right: 190 }] },
    objectives: [
      coordinate(220, 60),
      gatePool('kompas'),
      coordinate(260, 330),
      gatePool('kompas'),
      field('heading'),
      coordinate(30, 280),
      gatePool('kompas'),
    ],
    script: [{ at: 1.5, action: { do: 'hint', key: 'hint.coordinate' } }],
    goals: 3,
  },
  {
    id: 'jalur-suar',
    number: 3,
    par: 210,
    bonus: { kind: 'hull', min: 70 },
    timer: 300,
    encounters: false,
    // A reef field between the buoys: the straight legs stay clear, the wide turns do not.
    hazardField: { seed: 3, count: 18, area: { fwd: [90, 1250], right: [-240, 380] } },
    repairKits: [
      { fwd: 250, right: 10 },
      { fwd: 800, right: 90 },
    ],
    phenomena: [
      { kind: 'debris', at: { fwd: 560, right: 80 }, start: 10 },
      { kind: 'pumice', at: { fwd: 1000, right: 110 }, start: 60, radius: 55 },
    ],
    bottles: { topic: 'fenomena', spots: [{ fwd: 120, right: 20 }, { fwd: 420, right: 40 }, { fwd: 760, right: 70 }] },
    objectives: [
      buoy(150, 60),
      field('radar'),
      buoy(330, -40),
      buoy(500, 120),
      buoy(700, 20),
      buoy(900, 160),
      buoy(1150, 60),
      gateId('kompas-4'),
    ],
    script: [],
    goals: 3,
  },
  {
    id: 'jarak-petir',
    number: 4,
    par: 240,
    bonus: { kind: 'quiz-first-try', min: 3 },
    encounters: false,
    // Delays of 3, 2 and 5 seconds: 1029, 686 and 1715 m.
    objectives: [
      { type: 'count-thunder', delay: 3 },
      { type: 'count-thunder', delay: 2 },
      { type: 'count-thunder', delay: 5 },
      quiz('petir-1'),
      guard(),
    ],
    script: [{ at: 1.5, action: { do: 'hint', key: 'hint.thunder' } }],
    goals: 3,
  },
  {
    id: 'sinyal-darurat',
    number: 5,
    par: 300,
    bonus: { kind: 'hull', min: 70 },
    encounters: false,
    // Rocks stand around the rafts: come in slowly, along the lane from the beacon.
    hazards: [
      { kind: 'shoal', at: { fwd: 300, right: 60 }, radius: 14 },
      { kind: 'rock', at: { fwd: 735, right: 265 }, radius: 5 },
      { kind: 'rock', at: { fwd: 690, right: 335 }, radius: 4 },
      { kind: 'rock', at: { fwd: 705, right: 240 }, radius: 5 },
      { kind: 'rock', at: { fwd: 800, right: 300 }, radius: 5 },
      { kind: 'rock', at: { fwd: 760, right: 375 }, radius: 4 },
      { kind: 'rock', at: { fwd: 815, right: 350 }, radius: 5 },
    ],
    repairKits: [{ fwd: 650, right: 270 }],
    bottles: { topic: 'laut', spots: [{ fwd: 200, right: 0 }, { fwd: 420, right: 120 }] },
    // A big ship crosses the way to the rafts; fishers' floats lie to one side.
    phenomena: [
      { kind: 'ship', at: { fwd: 450, right: -260 }, start: 20, heading: Math.PI / 2, speed: 7 },
      { kind: 'fad', at: { fwd: 520, right: 120 }, start: 5 },
    ],
    objectives: [
      { type: 'reach', kind: 'beacon', at: { fwd: 600, right: 250 }, radius: 40 },
      { type: 'rescue', kind: 'raft', at: { fwd: 700, right: 290 } },
      { type: 'rescue', kind: 'raft', at: { fwd: 770, right: 330 } },
      quiz('keselamatan-1'),
    ],
    script: [],
    goals: 3,
  },
  {
    id: 'jejak-paus',
    number: 6,
    par: 300,
    bonus: { kind: 'quiz-first-try', min: 3 },
    encounters: true,
    needs: 'dive',
    objectives: [{ type: 'dive-find' }, quiz('paus-1'), quiz('paus-2'), quiz('paus-3')],
    script: [],
    goals: 3,
  },
  {
    id: 'tembok-air',
    number: 7,
    par: 150,
    bonus: { kind: 'hull', min: 70 },
    encounters: true,
    phenomena: [{ kind: 'waterspout', at: { fwd: 320, right: 60 }, start: 20 }],
    objectives: [{ type: 'heading-into', chances: 2 }, { type: 'survive', seconds: 150 }],
    script: [
      { at: 0, action: { do: 'rogue', from: 0.7, eta: 65 } },
      { at: 100, action: { do: 'rogue', from: -0.5, eta: 40 } },
    ],
    goals: 2,
  },
  {
    id: 'pulang-sebelum-badai',
    number: 8,
    par: 55,
    bonus: { kind: 'quiz-first-try', min: 2 },
    encounters: false,
    stormier: 0.6,
    phenomena: [{ kind: 'whirlpool', at: { fwd: 300, right: -70 }, start: 5, radius: 60 }],
    // 600 m at 12 m/s is 50 s; with a 10 s margin the storm arrives after 60 s.
    objectives: [
      { type: 'plan', quizzes: ['pulang-1', 'pulang-2'], distance: 600, speed: 12, margin: 10 },
      { type: 'reach', kind: 'light', at: { fwd: 520, right: 80 }, radius: 40 },
      { type: 'reach', kind: 'harbor', at: { fwd: 620, right: 30 }, radius: 25 },
      guard(),
    ],
    script: [],
    goals: 3,
  },
  {
    // A bonus after the campaign: the storm has cleared and the compass is dark.
    id: 'bintang-penunjuk',
    number: 9,
    par: 240,
    bonus: { kind: 'no-assist' },
    encounters: false,
    calm: true,
    objectives: [{ type: 'star-south', distance: 450, radius: 60 }, quiz('bintang-1'), quiz('bintang-2'), quiz('bintang-3')],
    script: [{ at: 1.5, action: { do: 'hint', key: 'hint.stars' } }],
    goals: 3,
  },
  {
    // The marine-biology mission: dive over two reef plots, photograph and identify sea life, count fish.
    id: 'sensus-terumbu',
    number: 10,
    par: 480,
    bonus: { kind: 'no-scare' },
    encounters: false,
    calm: true,
    needs: 'dive',
    reefs: [
      { at: { fwd: 140, right: -30 }, radius: 44, health: 'sehat' },
      { at: { fwd: 330, right: 60 }, radius: 44, health: 'memutih' },
    ],
    objectives: [{ type: 'biota-photo', count: 5 }, { type: 'census', plots: 2 }],
    script: [{ at: 1.5, action: { do: 'hint', key: 'hint.census' } }],
    goals: 3,
  },
]

export function missionById(id: string) {
  return missions.find((m) => m.id === id)
}

/** The mission after this one that can be played now. */
export function nextMission(id: string) {
  const i = missions.findIndex((m) => m.id === id)
  return i >= 0 ? missions.slice(i + 1).find(isPlayable) : undefined
}

/** The mission number that finishing this one unlocks (the next playable one). */
export function unlockAfter(id: string) {
  const own = missionById(id)
  return nextMission(id)?.number ?? (own ? own.number + 1 : 1)
}
