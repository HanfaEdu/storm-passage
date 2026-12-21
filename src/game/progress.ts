// Mission progress: what is unlocked, the best result per mission, a journal.
// Pure logic plus storage helpers that never throw.
import type { BiotaRecord } from '../edu/biota.ts'
import { pityMax } from '../world/reef.ts'
import { sanitizeNotebook, type Entry } from '../edu/notebook.ts'
import { emptyAfter, sanitizeAfter, type AfterState } from './after-state.ts'
import { clampCoins } from './coins.ts'
import { sanitizeLook, defaultLook, type Look } from './cosmetics.ts'
import { buy, noUpgrades, sanitizeUpgrades, type PartId, type Upgrades } from './upgrades.ts'

export interface Best {
  stars: number
  time: number
  /** Best score over all runs (12A). Missing in saves from before scores existed. */
  score?: number
  /** The three named goals of the run that set the stars: finished, on time, the mission's own. */
  goals?: [boolean, boolean, boolean]
}

/** What a student did on one question. */
export interface EduEntry {
  /** Answers given on this question, over all runs. */
  tries: number
  /** True when the latest finished run was right on the first answer. */
  firstTry: boolean
}

export interface Progress {
  unlocked: number // highest mission number the player may start (1-based)
  best: Record<string, Best>
  journal: string[]
  distance: number // metres sailed in free roam
  edu: Record<string, EduEntry> // quiz results by question id
  /** 12C2: kinds of natural phenomena whose info card has been shown (once each). */
  nature: string[]
  /** 12C4: sea life seen, photographed and identified, by biota id. */
  biota: Record<string, BiotaRecord>
  /** 12D: the highest answer combo reached (shown in teacher mode). */
  bestCombo: number
  /** 12D10: the Explorer's Notebook (at most 200 entries). */
  notebook: Entry[]
  /** 12E: Keping Rempah, the shipyard's currency. */
  coins: number
  /** 12E: tiers bought in the shipyard (0..3 per part). */
  upgrades: Upgrades
  /** 12E: the sail pattern and hull colour chosen. */
  cosmetics: Look
  /** 12F: which campaign order `unlocked` counts along (1 = before the chapters, 2 = the four chapters). */
  order: number
  /** 13C: the run number each question (or generator) last came up in; a new run starts with every mission. */
  seen: Record<string, number>
  /** 13C: how many runs have been started; with `seen` it tells which questions are fresh. */
  run: number
  /** 13F: dives in a row without meeting this kind of sea life (0 is not stored); each one raises its chance a little (pity). */
  biotaMiss: Record<string, number>
  /** 13E: what was done after the campaign: daily voyages, remixes, practice, expert runs. */
  after: AfterState
}

/** The history keeps at most this many entries (the newest). */
export const maxSeen = 600
/** Generated questions are kept in `edu` only a few per generator, so that the file stays small. */
export const maxGeneratedKept = 4

/** The campaign order new progress is written in. */
export const campaignVersion = 2

export const progressKey = 'storm-passage.progress'

export function emptyProgress(): Progress {
  return { unlocked: 1, best: {}, journal: [], distance: 0, edu: {}, nature: [], biota: {}, bestCombo: 0, notebook: [], coins: 0, upgrades: noUpgrades(), cosmetics: defaultLook(), order: campaignVersion, seen: {}, run: 0, after: emptyAfter(), biotaMiss: {} }
}

export function sanitizeProgress(raw: unknown): Progress {
  const out = emptyProgress()
  if (!raw || typeof raw !== 'object') return out
  const o = raw as Record<string, unknown>
  // Saved before 12F has no marker: it counts along the old order.
  out.order = typeof o.order === 'number' && Number.isFinite(o.order) ? Math.floor(o.order) : 1
  if (typeof o.unlocked === 'number' && Number.isFinite(o.unlocked)) out.unlocked = Math.max(1, Math.floor(o.unlocked))
  if (o.best && typeof o.best === 'object') {
    for (const [id, value] of Object.entries(o.best as Record<string, unknown>)) {
      const v = value as Record<string, unknown> | null
      if (v && typeof v.stars === 'number' && typeof v.time === 'number' && Number.isFinite(v.time)) {
        const best: Best = { stars: Math.min(3, Math.max(0, Math.floor(v.stars))), time: Math.max(0, v.time) }
        if (typeof v.score === 'number' && Number.isFinite(v.score) && v.score >= 0) best.score = Math.round(v.score)
        if (Array.isArray(v.goals) && v.goals.length === 3 && v.goals.every((g) => typeof g === 'boolean'))
          best.goals = [v.goals[0], v.goals[1], v.goals[2]]
        out.best[id] = best
      }
    }
  }
  if (o.edu && typeof o.edu === 'object') {
    for (const [id, value] of Object.entries(o.edu as Record<string, unknown>)) {
      const v = value as Record<string, unknown> | null
      if (v && typeof v.tries === 'number' && Number.isFinite(v.tries) && typeof v.firstTry === 'boolean')
        out.edu[id] = { tries: Math.max(0, Math.floor(v.tries)), firstTry: v.firstTry }
    }
  }
  if (o.biota && typeof o.biota === 'object') {
    for (const [id, value] of Object.entries(o.biota as Record<string, unknown>)) {
      const v = value as Record<string, unknown> | null
      if (!v || typeof v.photos !== 'number' || !Number.isFinite(v.photos)) continue
      const rec: BiotaRecord = { seen: v.seen === true || v.photos > 0, identified: v.identified === true, photos: Math.max(0, Math.floor(v.photos)) }
      if (typeof v.depth === 'number' && Number.isFinite(v.depth)) rec.depth = Math.max(0, Math.round(v.depth))
      if (typeof v.zone === 'string') rec.zone = v.zone.slice(0, 20)
      if (v.best === true) rec.best = true
      out.biota[id.slice(0, 40)] = rec
      if (Object.keys(out.biota).length >= 60) break
    }
  }
  if (typeof o.run === 'number' && Number.isFinite(o.run)) out.run = Math.max(0, Math.floor(o.run))
  if (o.seen && typeof o.seen === 'object') {
    const entries: [string, number][] = []
    for (const [key, value] of Object.entries(o.seen as Record<string, unknown>)) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) continue
      entries.push([key.slice(0, 60), Math.floor(value)])
    }
    // Keep the newest entries; the run counter is never behind what the history says.
    entries.sort((a, b) => a[1] - b[1])
    for (const [key, value] of entries.slice(-maxSeen)) {
      out.seen[key] = value
      if (value > out.run) out.run = value
    }
  }
  out.after = sanitizeAfter(o.after)
  if (o.biotaMiss && typeof o.biotaMiss === 'object') {
    for (const [id, value] of Object.entries(o.biotaMiss as Record<string, unknown>)) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) continue
      out.biotaMiss[id.slice(0, 40)] = Math.min(pityMax, Math.floor(value))
      if (Object.keys(out.biotaMiss).length >= 60) break
    }
  }
  if (Array.isArray(o.nature)) out.nature = o.nature.filter((e): e is string => typeof e === 'string').slice(0, 50)
  out.notebook = sanitizeNotebook(o.notebook)
  out.coins = clampCoins(o.coins)
  out.upgrades = sanitizeUpgrades(o.upgrades)
  out.cosmetics = sanitizeLook(o.cosmetics)
  if (typeof o.bestCombo === 'number' && Number.isFinite(o.bestCombo)) out.bestCombo = Math.min(99, Math.max(0, Math.floor(o.bestCombo)))
  if (typeof o.distance === 'number' && Number.isFinite(o.distance)) out.distance = Math.max(0, o.distance)
  if (Array.isArray(o.journal)) out.journal = o.journal.filter((e): e is string => typeof e === 'string').slice(0, 200)
  return out
}

export function loadProgress(read: (key: string) => string | null): Progress {
  const stored = read(progressKey)
  if (stored === null) return emptyProgress()
  try {
    return sanitizeProgress(JSON.parse(stored))
  } catch {
    return emptyProgress()
  }
}

/** True once the player has done anything worth a "Continue" button. */
export function hasProgress(p: Progress) {
  return p.unlocked > 1 || Object.keys(p.best).length > 0 || p.journal.length > 0 || p.notebook.length > 0 || p.coins > 0 || p.distance > 0 || Object.keys(p.edu).length > 0 || Object.keys(p.biota).length > 0
}

/**
 * Record a finished mission (`number` is its 1-based place in the list).
 * Keeps the better star count; among equal stars, the faster time. A completed
 * mission unlocks the next one. The best score is kept on its own: a run that
 * is worse for stars can still be the best for score. Returns a new object.
 */
export function recordResult(
  p: Progress,
  id: string,
  number: number,
  stars: number,
  time: number,
  extra?: { score: number; goals: [boolean, boolean, boolean] },
): Progress {
  const old = p.best[id]
  const better = !old || stars > old.stars || (stars === old.stars && time < old.time)
  const base: Best | undefined = better ? { stars, time, ...(extra ? { goals: extra.goals } : {}) } : old
  const score = extra ? Math.max(old?.score ?? 0, Math.round(extra.score)) : old?.score
  const entry = base && score !== undefined ? { ...base, score } : base
  return {
    unlocked: Math.max(p.unlocked, number + 1),
    best: entry ? { ...p.best, [id]: entry } : p.best,
    journal: p.journal,
    distance: p.distance,
    edu: p.edu,
    nature: p.nature,
    biota: p.biota,
    bestCombo: p.bestCombo,
    notebook: p.notebook,
    coins: p.coins,
    upgrades: p.upgrades,
    cosmetics: p.cosmetics,
    order: p.order,
    seen: p.seen,
    run: p.run,
    after: p.after,
    biotaMiss: p.biotaMiss,
  }
}

/** Add Keping Rempah (never below 0 or above the cap). */
export function addCoins(p: Progress, n: number): Progress {
  const coins = clampCoins(p.coins + Math.floor(n))
  return coins === p.coins ? p : { ...p, coins }
}

/** Buy the next tier of a part; returns the same progress when it cannot be bought. */
export function buyUpgrade(p: Progress, part: PartId): Progress {
  const next = buy({ coins: p.coins, upgrades: p.upgrades }, part)
  return next ? { ...p, ...next } : p
}

/** Choose a sail pattern or a hull colour (whether it is open is checked where it is drawn). */
export function chooseLook(p: Progress, kind: keyof Look, id: string): Progress {
  return { ...p, cosmetics: sanitizeLook({ ...p.cosmetics, [kind]: id }) }
}

/** The best score of a mission, 0 when none is saved. */
export const bestScore = (p: Progress, id: string) => p.best[id]?.score ?? 0

/** True when `score` beats an earlier score. A first score has nothing to beat, so it is not a "record". */
export function isNewRecord(p: Progress, id: string, score: number) {
  const old = bestScore(p, id)
  return old > 0 && score > old
}

/** Add metres sailed in free roam. */
export function addDistance(p: Progress, metres: number): Progress {
  return metres > 0 ? { ...p, distance: p.distance + metres } : p
}

/** Add a discovery once; ignores repeats. */
export function addJournal(p: Progress, entry: string): Progress {
  return p.journal.includes(entry) ? p : { ...p, journal: [...p.journal, entry] }
}

/** Keep the highest combo reached; never lowers it. */
export function recordCombo(p: Progress, level: number): Progress {
  const n = Math.min(99, Math.max(0, Math.floor(level)))
  return n > p.bestCombo ? { ...p, bestCombo: n } : p
}

/** Remember that a phenomenon's info card was shown; ignores repeats. */
export function recordNature(p: Progress, kind: string): Progress {
  return p.nature.includes(kind) ? p : { ...p, nature: [...p.nature, kind] }
}

/** A photo of `id`: it is seen from now on; `identified` keeps what the key already found. */
export function recordPhoto(p: Progress, id: string, quality: 'biasa' | 'bagus', depth: number, zone: string): Progress {
  const old = p.biota[id]
  const rec: BiotaRecord = {
    seen: true,
    identified: old?.identified ?? false,
    photos: (old?.photos ?? 0) + 1,
    depth: old?.depth ?? Math.max(0, Math.round(depth)),
    zone: old?.zone ?? zone,
    best: old?.best || quality === 'bagus' || undefined,
  }
  if (!rec.best) delete rec.best
  return { ...p, biota: { ...p.biota, [id]: rec } }
}

/** The student identified `id` with the key. */
export function recordIdentified(p: Progress, id: string): Progress {
  const old = p.biota[id]
  return { ...p, biota: { ...p.biota, [id]: { ...(old ?? { photos: 0 }), seen: true, identified: true } as BiotaRecord } }
}

/** Dives shorter than this many life loads (every 100 m) do not count for the pity of 13F. */
export const minDiveLoads = 3

/**
 * A dive ended (13F): kinds of `ids` that were on screen at some point lose their miss count, the others gain one (at most `pityMax`).
 * Short dives change nothing, so that a quick dip does not make every rare animal likelier.
 */
export function recordDive(p: Progress, ids: readonly string[], seen: ReadonlySet<string>, loads: number): Progress {
  if (loads < minDiveLoads) return p
  const biotaMiss: Record<string, number> = {}
  for (const id of ids) {
    if (seen.has(id)) continue
    const n = Math.min(pityMax, (p.biotaMiss[id] ?? 0) + 1)
    biotaMiss[id] = n
  }
  return { ...p, biotaMiss }
}

/** Biota identified so far. */
export const identifiedCount = (p: Progress) => Object.values(p.biota).filter((b) => b.identified).length

/** Record a finished question: adds its answers to `tries`, keeps the latest first-try result. */
export function recordQuiz(p: Progress, id: string, attempts: number, firstTry: boolean): Progress {
  const old = p.edu[id]
  const edu = { ...p.edu, [id]: { tries: (old?.tries ?? 0) + Math.max(1, Math.floor(attempts)), firstTry } }
  // A generated question ("gen-sonar-17") has a new id every time: keep only the latest few of each generator.
  const generated = /^(gen-.+)-\d+$/.exec(id)
  if (generated) {
    const mine = Object.keys(edu).filter((k) => k.startsWith(generated[1] + '-') && /^\d+$/.test(k.slice(generated[1].length + 1)))
    for (const k of mine.slice(0, Math.max(0, mine.length - maxGeneratedKept))) delete edu[k]
  }
  return { ...p, edu }
}

/** A mission starts: the run counter goes up. */
export const startRun = (p: Progress): Progress => ({ ...p, run: p.run + 1 })

/** `key` (a question id or a generator id) came up in the current run. */
export function markSeen(p: Progress, key: string): Progress {
  const seen = { ...p.seen }
  delete seen[key]
  seen[key] = p.run
  const keys = Object.keys(seen)
  if (keys.length > maxSeen) for (const k of keys.slice(0, keys.length - maxSeen)) delete seen[k]
  return { ...p, seen }
}

export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(progressKey, JSON.stringify(p))
  } catch {
    // Storage can be blocked; progress then lasts only for this visit.
  }
}

export function loadStoredProgress(): Progress {
  return loadProgress((key) => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  })
}

/**
 * The campaign grew from 5 to 8 missions, so mission numbers moved. What a
 * player finished is kept by mission id: each finished mission unlocks what
 * follows it in the new order. `cahaya-pulang` is now part of
 * `pulang-sebelum-badai`; finishing it used to open the end of the campaign,
 * so it opens everything but keeps no stars for the new mission.
 */
export function migrateProgress(
  p: Progress,
  campaign: { id: string; unlocks: number }[],
  retired: Record<string, string> = { 'cahaya-pulang': 'pulang-sebelum-badai' },
  /** 12F: the order `unlocked` counted along before the chapters; when given, it is mapped once (see `order`). */
  legacy?: string[],
): Progress {
  const known = new Map(campaign.map((m) => [m.id, m.unlocks]))
  const best: Record<string, Best> = {}
  let unlocked = 1
  for (const [id, result] of Object.entries(p.best)) {
    if (known.has(id)) {
      best[id] = result
      unlocked = Math.max(unlocked, known.get(id)!)
    } else if (retired[id] && known.has(retired[id])) {
      // Everything up to the merged mission was already open.
      unlocked = Math.max(unlocked, campaign.length)
    }
  }
  let order = p.order
  if (legacy) {
    if (p.order < campaignVersion) {
      // The old count opened the first `p.unlocked` missions of the old order: whatever place they have now stays open.
      for (const id of legacy.slice(0, p.unlocked)) {
        const place = campaign.findIndex((m) => m.id === id) + 1
        unlocked = Math.max(unlocked, place)
      }
    } else unlocked = Math.max(unlocked, p.unlocked)
    order = campaignVersion
  }
  // Never lock what was open before, unless that was only the old numbering.
  return { ...p, best, unlocked: Math.min(Math.max(unlocked, 1), campaign.length), order }
}
