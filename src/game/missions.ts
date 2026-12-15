// The five numbered missions. Everything is relative to where the boat is when
// the mission starts: `fwd` metres along the starting heading, `right` to starboard.
export interface Point {
  fwd: number
  right: number
}

export type ObjectiveDef =
  | { type: 'reach'; kind: 'buoy' | 'beacon' | 'light' | 'harbor'; at: Point; radius: number }
  | { type: 'rescue'; kind: 'raft'; at: Point; radius?: number; hold?: number }
  | { type: 'survive'; seconds: number }
  | { type: 'heading-into'; chances: number }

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
  timer?: number // fail when exceeded
  /** Natural swells and sea life: true/false forced for the mission. */
  encounters: boolean
  /** Extra lightning, 0..1. */
  stormier?: number
  objectives: ObjectiveDef[]
  script: ScriptStep[]
  goals: number // number of goal lines in the briefing (keys m<n>.g<i>)
}

const buoy = (fwd: number, right: number, radius = 18): ObjectiveDef => ({
  type: 'reach',
  kind: 'buoy',
  at: { fwd, right },
  radius,
})

export const missions: MissionDef[] = [
  {
    id: 'lepas-tambat',
    number: 1,
    par: 120,
    encounters: false,
    objectives: [buoy(120, 0), buoy(220, 80), buoy(320, -40)],
    script: [
      { at: 1.5, action: { do: 'hint', key: 'hint.throttle' } },
      { at: 8, action: { do: 'hint', key: 'hint.turn' } },
      { at: 16, action: { do: 'hint', key: 'hint.look' } },
    ],
    goals: 3,
  },
  {
    id: 'jalur-suar',
    number: 2,
    par: 210,
    timer: 300,
    encounters: false,
    objectives: [
      buoy(150, 60),
      buoy(330, -40),
      buoy(500, 120),
      buoy(700, 20),
      buoy(900, 160),
      buoy(1150, 60),
    ],
    script: [],
    goals: 2,
  },
  {
    id: 'sinyal-darurat',
    number: 3,
    par: 300,
    encounters: false,
    objectives: [
      { type: 'reach', kind: 'beacon', at: { fwd: 600, right: 250 }, radius: 40 },
      { type: 'rescue', kind: 'raft', at: { fwd: 700, right: 290 } },
      { type: 'rescue', kind: 'raft', at: { fwd: 770, right: 330 } },
    ],
    script: [],
    goals: 3,
  },
  {
    id: 'tembok-air',
    number: 4,
    par: 150,
    encounters: true,
    objectives: [{ type: 'heading-into', chances: 2 }, { type: 'survive', seconds: 150 }],
    script: [
      { at: 0, action: { do: 'rogue', from: 0.7, eta: 65 } },
      { at: 100, action: { do: 'rogue', from: -0.5, eta: 40 } },
    ],
    goals: 2,
  },
  {
    id: 'cahaya-pulang',
    number: 5,
    par: 420,
    encounters: false,
    stormier: 0.6,
    objectives: [
      { type: 'reach', kind: 'light', at: { fwd: 700, right: 120 }, radius: 40 },
      { type: 'reach', kind: 'light', at: { fwd: 1400, right: -100 }, radius: 40 },
      { type: 'reach', kind: 'light', at: { fwd: 2000, right: 150 }, radius: 40 },
      { type: 'reach', kind: 'harbor', at: { fwd: 2500, right: 60 }, radius: 25 },
    ],
    script: [],
    goals: 2,
  },
]

export function missionById(id: string) {
  return missions.find((m) => m.id === id)
}

export function nextMission(id: string) {
  const i = missions.findIndex((m) => m.id === id)
  return i >= 0 ? missions[i + 1] : undefined
}
