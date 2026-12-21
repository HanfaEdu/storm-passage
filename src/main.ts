import { Scene, WebGLRenderer } from 'three'
import { StormAudio } from './atmosphere/audio.ts'
import { Lightning } from './atmosphere/lightning.ts'
import { rain } from './atmosphere/rain.ts'
import { makeSky } from './atmosphere/sky.ts'
import { makeStarfield } from './atmosphere/starfield.ts'
import { Weather, wantedCalm } from './atmosphere/weather.ts'
import { Spray } from './atmosphere/spray.ts'
import { makeBoat } from './boat/boat.ts'
import { masts, pinisiHull, pinisiMast } from './boat/pinisi-geometry.ts'
import { actionFor, type ActionId, type ActionState } from './simulation/action.ts'
import { autopilot, depthMeters, DiveController, diveSpeed, floorClearance, startDive, stepDive, whaleDistance, whalePosition, type DiveWorld } from './dive/dive.ts'
import { DiveCamera } from './dive/dive-camera.ts'
import { censusOffer, floorGap, nextReef, reefLetter } from './world/reef-guide.ts'
import { depthAt, echoTime, lightZone, makeFloor, pressureAtm, profileStats, riverFeel, riverOf, SonarLog, SALINITY, type Floor, type River } from './world/seafloor.ts'
import { DeepSea } from './dive/deep-sea.ts'
import { Depth } from './depth/depth.ts'
import { allQuestions, topics } from './edu/bank.ts'
import { QuizSession, type Asked, type Outcome, type Soal } from './edu/quiz.ts'
import { Adaptive, pickSlot, startLevel } from './edu/adaptive.ts'
import { generate } from './edu/generators.ts'
import { conceptsMastered, slotSource } from './edu/slots.ts'
import { answerText, formOf, gateable, nearestDirection, type Bentuk } from './edu/forms.ts'
import { fieldQuestion } from './edu/field.ts'
import { mostMissed, topicStats } from './edu/teacher.ts'
import { collection } from './edu/collection.ts'
import { gearOf, maxTier, nextPrice, partIds, perTier, type PartId } from './game/upgrades.ts'
import { bottleCoins, comboCoins, comboLevel, missionCoins } from './game/coins.ts'
import { hullLooks, hullUnlocked, resolveLook, sailLooks, sailUnlocked, totalStars } from './game/cosmetics.ts'
import { amend, badges, conclude, judge, newEntry, predict, record, type CycleKind, type Entry } from './edu/notebook.ts'
import { conclusionQuestion } from './edu/science-questions.ts'
import { bottlesOf, bottlesWon, cardKey, cardQuestion, reachedBottle, settleBottle, type Bottle } from './game/bottles.ts'
import { straitPlan, straitPool, straitWaveEta, straitWaveSide, stormBack } from './game/strait.ts'
import { Combo, type Power as BoostPower } from './game/combo.ts'
import { GateBoard, layoutGates, letters } from './game/gates.ts'
import { chooseReward, powerNumbers, wrongGateDamage } from './game/powers.ts'
import { biota as biotaList, biotaById, photoRange, photoResult, scares, type PhotoResult } from './edu/biota.ts'
import { iconOf } from './edu/biota-icons.ts'
import { Census, plotsDone, type CensusTable } from './edu/census.ts'
import { habitatHint, luckFrom, selectLife, spawnsAround, type Patch } from './world/reef.ts'
import { lookOf } from './dive/biota-view.ts'
import { Ocean } from './ocean/grid.ts'
import { Lens } from './render/post.ts'
import { loadMaps, placeLights, worldUniforms } from './render/world.ts'
import { CameraRig } from './simulation/cameras.ts'
import { Controls, initialEncounters } from './simulation/controls.ts'
import { Encounters } from './simulation/encounters.ts'
import { speedScale, Vessel, type Drive } from './simulation/vessel.ts'
import { Power } from './simulation/power.ts'
import { deadAngle, sailPush, WindField, windRef, wrapPi, type SailPush } from './simulation/wind.ts'
import { FpsGuard } from './game/fps-guard.ts'
import { Flow } from './game/flow.ts'
import { detectDevice, isSetting, lifeBudget, lighterLevel, resolveQuality, skipFrame } from './game/quality.ts'
import { Hull, damageLevel } from './game/hull.ts'
import { MissionWorld } from './world/objects.ts'
import { HazardTracker, hazardsOf, kitsOf, pickKits, relative, repairKitAmount, type Hazard, type Kit } from './world/hazards.ts'
import { fogAmount, PhenomenaField, type Kind as NatureKind } from './world/phenomena.ts'
import { alamCards } from './edu/alam.ts'
import { throughBonus, WaveWatcher, waveEta, warningSeconds } from './game/wave-warning.ts'
import { hullAfterRestart, MissionRunner, type Checkpoint, type Marker, type ObjectiveView, type Origin, type RunnerEvent } from './game/mission-runner.ts'
import { rulesFor, type Difficulty, type DifficultyRules } from './game/difficulty.ts'
import { longestStreak, type BonusDef } from './game/scoring.ts'
import { chapterOf, chapters, isOpen, legacyOrder, slotOf, waitsFor } from './game/campaign.ts'
import { Cargo, slamLimit } from './game/cargo.ts'
import { faster, ghostAt, ghostKey, loadTrack, pathAlong, Recorder, type Track } from './game/ghost.ts'
import { isPlayable, missionById, missions as missionList, nextMission, unlockAfter, type MissionDef } from './game/missions.ts'
import { addGenRight, daysSailed, sanitizeAfter, practiceRound, recordDaily, recordExpert, recordPractice, recordRemix } from './game/after-state.ts'
import { afterOpen, collection as badgeList, expertBadges, expertId, practiceConcepts, practiceId, practiceKonsep, remixStars, resolveMission, badgeGoals } from './game/after.ts'
import { dailyId, dailyNumber, dateSeed } from './game/daily.ts'
import { remixId } from './game/remix.ts'
import {
  addDistance,
  addJournal,
  hasProgress,
  loadStoredProgress,
  migrateProgress,
  recordQuiz, recordNature, recordCombo, addCoins, buyUpgrade, chooseLook,
  recordResult,
  isNewRecord,
  bestScore,
  saveProgress, recordDive, recordIdentified, recordPhoto, startRun, markSeen } from './game/progress.ts'
import { browserStore } from './game/settings.ts'
import { mountFps } from './ui/fps.ts'
import { Hud } from './ui/hud.ts'
import './ui/hud.css'
import { needsOnboarding, runOnboarding } from './ui/help.ts'
import { baseRadarRange } from './ui/radar.ts'
import { Menu, type AfterView, type CollectionView, type MissionCard, type NotebookView, type ShipyardView, type ResultView, type TeacherExtra, type TeacherTopic } from './ui/menu.ts'
import { QuizCard } from './ui/quiz-card.ts'
import { ShotUi } from './ui/shot-ui.ts'
import { modalOpen } from './ui/layout.ts'
import { snapshotSize, type Frame, type ShotRequest } from './ui/snapshot-layout.ts'
import { dropUrlParam, SettingsPanel } from './ui/settings.ts'
import { applyStrings, initLang, onLang, t, type StringKey } from './ui/strings.ts'
import { toast } from './ui/toast.ts'

declare function loadingProgress(percent: number): void
const options = new URLSearchParams(location.search)
const store = browserStore()
// Links can ask for a quality, language or encounter setting for this visit only.
const askedQuality = options.get('quality')
if (isSetting(askedQuality)) store.override({ quality: askedQuality })
const askedEvent = options.get('event')
if (askedEvent === 'on' || askedEvent === 'off') store.override({ encounters: askedEvent === 'on' })
store.override({ lang: initLang(options, store.value.lang) })
applyStrings()
const loading = document.getElementById('loading')!
const meter = document.getElementById('progress')!
meter.dataset.started = 'true'
meter.textContent = t('loading.preparing')
loadingProgress(100)

function showError(error: unknown) {
  console.error(error)
  meter.hidden = true
  document.getElementById('failure')!.textContent =
    t('loading.error')
  document.getElementById('retry')!.hidden = false
}

function reveal() {
  document.getElementById('zone-tl')!.hidden = false
  loading.classList.add('ready')
  loading.setAttribute('aria-hidden', 'true')
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) loading.remove()
  else window.setTimeout(() => loading.remove(), 350)
}

async function launch() {
  const canvas = document.querySelector('canvas')!
  const renderer = new WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  })
  const quality = resolveQuality(store.value.quality, new URLSearchParams(), detectDevice(renderer))
  // Touch controls depend on the screen; graphics depend only on the chosen quality.
  const hdr =
    quality.hdr &&
    (renderer.extensions.has('EXT_color_buffer_float') ||
      renderer.extensions.has('EXT_color_buffer_half_float'))
  const maps = loadMaps()
  const sound = new StormAudio()
  sound.setVolume(store.value.volume / 100)
  const world = worldUniforms(await maps)
  const ocean = new Ocean(renderer, world, hdr, quality)
  const depth = new Depth(world, hdr, quality)
  const vessel = new Vessel()
  let boat = makeBoat(world, store.value.boat)
  const spray = new Spray(world, quality)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const flashes = !reduced && options.get('lightning') !== 'off'
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]
  const storm = new Lightning(world, flashes && store.value.lightning, seed ^ 0x243f6a88)
  // How far the storm has cleared (0 storm, 1 starry night). Missions, the setting and the end of the
  // last storm mission decide it; the sky eases there over a few seconds.
  const weather = new Weather()
  let stormOver = false
  let calmHold: number | null = null
  let skyClock: number | null = null
  const events = new Encounters(ocean.sea.rogue, seed, initialEncounters(options, store.value.encounters))
  const camera = new CameraRig()
  // No fly-in from the origin on the first frame; blends only apply after start-up.
  camera.instant = true
  camera.setMode(store.value.camera)
  camera.design = store.value.boat
  camera.stabilize = store.value.horizon
  camera.shake = store.value.shake && !reduced
  const post = new Lens(renderer, world, hdr, quality)
  const flow = new Flow()
  const settings = new SettingsPanel(store, canvas)
  // Mission numbers moved when the campaign grew to eight; keep what was finished.
  let progress = migrateProgress(
    loadStoredProgress(),
    missionList.map((m) => ({ id: m.id, unlocks: unlockAfter(m.id) })),
    undefined,
    legacyOrder,
  )
  const hull = new Hull()
  const missionWorld = new MissionWorld(world)
  let lastVibrate = -1
  const hudUi = new Hud()
  hudUi.onAction(() => {
    session?.runner.act()
    refreshHud()
  })
  hudUi.onDive(() => toggleDive())
  hudUi.onPower(() => togglePower())
  hudUi.onSonar(() => doSonar())
  hudUi.onPhoto(() => togglePhoto(), () => shoot())
  hudUi.onGate(() => gateReady(), () => useBoost())
  hudUi.onCensus(
    (delta) => {
      if (!census) return
      if (delta > 0) census.tap()
      else census.untap()
      refreshHud()
    },
    () => startCensus(),
  )
  const focusButton = document.getElementById('focus-button')!
  let focusHeld = false
  // The running mission, or null in free roam and at the menu.
  // Wind, sail and battery of a mission that has wind (`MissionDef.wind`); null otherwise.
  interface SailRun {
    field: WindField
    power: Power
    view: SailPush | null
    wind: { from: number; speed: number; gust: number }
    lastLuffHint: number
  }
  let session: {
    def: MissionDef
    runner: MissionRunner
    rules: DifficultyRules
    level: Difficulty
    sail: SailRun | null
    /** Reefs, rocks and shoals of the mission (12C) and what they do to the boat; null when it has none. */
    hazards: { list: Hazard[]; tracker: HazardTracker } | null
    kits: Kit[]
    /** 12D4: message bottles of the mission. */
    bottles: Bottle[]
    waveWatch: WaveWatcher
    /** Last hazard kind announced, so a toast is not repeated every step. */
    lastHazard: string | null
    lastHazardAt: number
    /** Natural phenomena (12C2) and what the boat is still carrying from them: seconds of engine jam, held by a rope, sail tangled. */
    pheno: { field: PhenomenaField; wind: { from: number; speed: number }; jam: number; hold: number; sailPen: number; sailFactor: number } | null
    /** 12F: fragile cargo (null when the mission carries none) and the time of the last slam it counted. */
    cargo: Cargo | null
    lastSlamAt: number
    /** 12F: the ghost ship of a race: the path it follows and the recorder of this run. */
    ghost: { track: Track; recorder: Recorder } | null
  } | null = null
  // The last restart point of the mission that was played: kept after a failure so the result screen can offer it.
  let lastCheckpoint: { id: string; origin: Origin; cp: Checkpoint } | null = null
  let resumeNext = false
  let sinceHud = 1
  let restartPending = false
  let freeMeters = 0
  let demoCards: MissionCard[] | null = null
  /** The three named goals of a mission in the player's language. */
  const goalNames = (m: MissionDef) => [
    t('goal.finished'),
    t('goal.time', { par: minutes(m.par) }),
    bonusName(m.bonus),
  ]
  /** The title of a mission as the player reads it: a remix or an expert run wears its base title with a tag. */
  const titleOf = (m: MissionDef) => {
    const v = m.variant
    const base = t(`m${m.number}.title` as StringKey)
    if (!v) return base
    if (v.kind === 'remix') return `${base} · ${t('variant.remix')}`
    if (v.kind === 'expert') return `${base} · ${t('variant.expert')}`
    if (v.kind === 'practice') return `${base} · ${t(`topic.${v.topic}` as StringKey)}`
    return base
  }
  const bonusName = (b: BonusDef) => {
    switch (b.kind) {
      case 'hull':
        return t('bonus.hull', { min: b.min })
      case 'quiz-first-try':
        return t('bonus.quiz-first-try', { min: b.min })
      case 'no-scare':
        return t('bonus.no-scare')
      case 'collect':
        return t('bonus.collect', { n: b.n })
      case 'no-engine':
        return t('bonus.no-engine')
      case 'no-assist':
        return t('bonus.no-assist')
      case 'cargo':
        return t('bonus.cargo', { min: b.min })
      case 'pings':
        return t('bonus.pings', { min: b.min })
      case 'beat-ghost':
        return t('bonus.beat-ghost')
    }
  }
  /** The date seed of today (the local calendar day); `?debug=1&day=20261221` sets another one for tests. */
  const dayOverride = options.get('debug') === '1' ? /^\d{8}$/.exec(options.get('day') ?? '')?.[0] : undefined
  const today = () => (dayOverride ? Number(dayOverride) : dateSeed(new Date()))
  /** 13E: the page After the Voyage. */
  const afterView = (): AfterView => {
    const record = progress.after.daily[String(today())]
    const topicList = topics.filter((x) => x.soal.length >= 10)
    return {
      open: afterOpen(progress, teacherMode),
      daily: { summary: t(`m${dailyNumber}.summary` as StringKey), done: !!record, stars: record?.stars ?? 0, days: daysSailed(progress.after), goal: badgeGoals.days },
      topics: topicList.map((x) => {
        const r = progress.after.practice[x.topik]
        return { id: x.topik, name: t(`topic.${x.topik}` as StringKey), best: r?.best ?? 0, total: r?.total ?? practiceRound, rounds: r?.rounds ?? 0 }
      }),
      badges: badgeList(progress).map((b) => ({ id: b.id, name: t(`badge.${b.id}` as StringKey), text: t(`badge.${b.id}.text` as StringKey), n: b.n, of: b.of, have: b.have })),
      expert: expertBadges(progress),
      remixStars: remixStars(progress),
    }
  }
  const cards = (): MissionCard[] =>
    demoCards ??
    missionList.map((m) => ({
      id: m.id,
      number: slotOf(m.id),
      chapter: t(`chapter.${chapters[chapterOf(m.id)].id}` as StringKey),
      note: waitsFor(m.id, progress) === 'chapter' ? t('chapter.waits') : undefined,
      guide: t(`daeng.${m.id}` as StringKey),
      title: t(`m${m.number}.title` as StringKey),
      summary: t(`m${m.number}.summary` as StringKey),
      story: t(`m${m.number}.story` as StringKey),
      objectives: Array.from({ length: m.goals }, (_, i) => t(`m${m.number}.g${i + 1}` as StringKey)),
      stars: progress.best[m.id]?.stars ?? 0,
      goalNames: goalNames(m),
      bestGoals: progress.best[m.id]?.goals,
      bestScore: bestScore(progress, m.id),
      variants:
        afterOpen(progress, teacherMode) && progress.best[m.id]
          ? { remix: progress.after.remix[m.id]?.stars ?? 0, expert: progress.after.expert[m.id]?.stars ?? 0 }
          : undefined,
      locked: !isOpen(m.id, progress) || !isPlayable(m),
      soon: !isPlayable(m),
    }))
  /** 13A: what the big button means now, and doing it. */
  /** The mission hints name keys; on a touch screen they name the lever and the rudder instead. */
  function touchHint(key: string) {
    if (!controls.touchActive) return key
    const lever = controls.style === 'lever'
    if (key === 'hint.throttle') return lever ? 'hint.throttle.lever' : 'hint.throttle.stick'
    if (key === 'hint.turn') return lever ? 'hint.turn.lever' : 'hint.turn.stick'
    return key
  }

  function actionState(): ActionState {
    const d = diveWorld
    const near = dive.submerged && d && deep ? deep.life.nearby(d.x, d.y, d.z, photoRange.max).some((n) => !n.scared) : false
    return {
      gateReady: Boolean(gateView()?.ready),
      diveWanted: Boolean(flow.playing && session?.def.needs === 'dive' && dive.phase === 'surface'),
      submerged: dive.submerged,
      rising: dive.phase === 'rising',
      biotaInRange: near,
      photoMode,
      sonar: sonarAllowed() && Boolean(session?.def.sonar),
      boosts: storedPowers.length,
    }
  }
  function runAction() {
    if (!flow.playing || controls.quizOpen) return
    const id: ActionId = actionFor(actionState())
    if (id === 'answer') gateReady()
    else if (id === 'dive' || id === 'surface') toggleDive()
    else if (id === 'photo') togglePhoto()
    else if (id === 'sonar') doSonar()
    else if (id === 'boost') useBoost()
    else sound.horn()
  }
  let shownAction = ''
  function showAction() {
    const state = actionState()
    const id = actionFor(state)
    const name = t(`action.${id}` as StringKey)
    const label = id === 'boost' && state.boosts > 1 ? `${name} ×${state.boosts}` : name
    const key = id + label
    if (key === shownAction) return
    shownAction = key
    controls.setAction({ id, name, label })
  }
  function cycleCamera() {
    const mode = camera.cycle()
    store.set({ camera: mode })
    toast.push({ id: 'camera', kind: 'info', text: t('camera.set', { name: t(`camera.${mode}` as StringKey) }), duration: 1600 })
  }
  const togglePause = () => {
    if (shotUi.isActive) {
      shotUi.cancel()
      return
    }
    if (quiz.isOpen) return
    if (settings.isOpen) settings.close()
    else if (flow.playing) flow.pause()
    else if (flow.screen === 'paused') flow.resume()
    else flow.back()
  }
  // 13B: the next drawn frame of the canvas is copied right after it is drawn (no preserveDrawingBuffer).
  let frameGrab: ((from: HTMLCanvasElement) => void) | null = null
  const grabFrame = () =>
    new Promise<HTMLCanvasElement>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        frameGrab = null
        reject(new Error('no frame'))
      }, 2500)
      frameGrab = (from) => {
        window.clearTimeout(timer)
        const size = snapshotSize(from.width, from.height)
        const copy = document.createElement('canvas')
        copy.width = size.w
        copy.height = size.h
        copy.getContext('2d')!.drawImage(from, 0, 0, size.w, size.h)
        resolve(copy)
      }
      controls.poke()
    })
  const shotUi = new ShotUi({
    grab: grabFrame,
    shipName: () => store.value.shipName,
    mode: (on) => {
      controls.shotMode = on
      controls.clear()
      controls.poke()
    },
    playRequest: (frame: Frame): ShotRequest => {
      const def = session?.def
      const best = def ? progress.best[def.id] : undefined
      return {
        frame,
        scene: true,
        title: def ? titleOf(def) : t('menu.free'),
        stars: frame === 'voyage' && best ? best.stars : undefined,
        score: frame === 'voyage' && best?.score ? best.score : undefined,
      }
    },
  })
  document.getElementById('shot-button')?.addEventListener('click', () => {
    if (flow.playing && !quiz.isOpen && !settings.isOpen && !modalOpen()) shotUi.open()
  })
  const controls = new Controls(canvas, camera, sound, storm, store, {
    togglePause,
    openSettings: () => settings.toggle(),
    horn: () => sound.horn(),
    cycleCamera,
    toggleDive,
    togglePower,
    sonar: () => doSonar(),
    photo: () => togglePhoto(),
    shutter: () => shoot(),
    boost: () => useBoost(),
    action: () => runAction(),
    drawer: () => controls.toggleDrawer(),
    notch: () => {
      sound.cue('ui')
      if (store.value.vibrate && 'vibrate' in navigator) navigator.vibrate(12)
    },
  })
  // Quiz cards freeze the sea (not the sound) while they are open.
  const quiz = new QuizCard({
    cue: (name) => sound.cue(name),
    onOpen: (open) => {
      controls.quizOpen = open
      controls.poke()
    },
    shot: (request) => void shotUi.make(request),
  })
  const quizSession = new QuizSession(allQuestions)
  const teacherMode = options.get('guru') === '1'
  const teacherStats = () => topicStats(topics, progress.edu)
  const teacherExtra = (): TeacherExtra | undefined => {
    if (!teacherMode) return undefined
    const missed = mostMissed(topics, progress.edu, 5).map((m) => t('teacher.missed.line', { id: m.id, n: m.tries, tanya: m.tanya }))
    return { missed }
  }
  const dirText = (d: string) => t(`dir.${d}` as StringKey)
  // ── 12E: the shipyard, the sail and hull looks, and the collection ──
  const bottleTotal = missionList.reduce((n, mission) => n + (mission.bottles?.spots.length ?? 0), 0)
  const stars = () => totalStars(progress.best)
  const shipyardView = (): ShipyardView => {
    const effectText = (id: PartId) =>
      t(`yard.${id}.effect` as StringKey, {
        gain: Math.round(perTier.layar.gain * 100),
        dead: perTier.layar.deadDegrees,
        damage: Math.round(perTier.lambung.damage * 100),
        capacity: Math.round(perTier.baterai.capacity * 100),
        charge: Math.round(perTier.baterai.charge * 100),
        radar: perTier.lampu.radar,
        eagle: perTier.lampu.eagle,
      })
    const total = stars()
    return {
      coins: progress.coins,
      stars: total,
      parts: partIds.map((id) => {
        const price = nextPrice(progress.upgrades, id)
        return { id, name: t(`yard.${id}.name` as StringKey), effect: effectText(id), tier: progress.upgrades[id], max: maxTier, price, canBuy: price !== null && progress.coins >= price }
      }),
      sails: sailLooks.map((l) => ({ id: l.id, name: t(`yard.sail.${l.id}` as StringKey), locked: !sailUnlocked(l, total), need: Math.max(0, l.stars - total), selected: resolveLook(progress.cosmetics, total).sail.id === l.id })),
      hulls: hullLooks.map((l) => ({ id: l.id, name: t(`yard.hull.${l.id}` as StringKey), locked: !hullUnlocked(l, total), need: Math.max(0, l.stars - total), selected: resolveLook(progress.cosmetics, total).hull.id === l.id })),
    }
  }
  const collectionView = (): CollectionView => {
    const c = collection({
      journal: progress.journal,
      nature: progress.nature,
      biotaKnown: biotaList.filter((b) => progress.biota[b.id]?.identified).length,
      bottleTotal,
      biotaTotal: biotaList.length,
      natureTotal: Object.keys(alamCards).length,
    })
    return { have: c.have, total: c.total, parts: c.parts.map((p) => ({ label: t(`collection.part.${p.id}` as StringKey), have: p.have, total: p.total })) }
  }
  /** The chosen sail pattern and hull colour go to the shaders (a locked choice shows the plain look). */
  function applyLook() {
    const look = resolveLook(progress.cosmetics, stars())
    world.uPattern.value = look.sail.pattern
    world.uHullTint.value.set(...look.hull.tint)
  }
  /** 12D10: the notebook page (and, in teacher mode, the read-only report). */
  const notebookView = (): NotebookView => {
    const dir = (b: string | null) => (b ? dirText(b) : '')
    const entries = progress.notebook
      .slice()
      .reverse()
      .map((e) => {
        const wind = e.windFrom !== null ? dirText(nearestDirection(e.windFrom)) : ''
        return {
          id: e.id,
          title: t(`nb.kind.${e.kind}` as StringKey),
          mission: missionById(e.mission) ? t(`m${missionById(e.mission)!.number}.title` as StringKey) : e.mission,
          guess: e.prediction ? t('nb.guess', { dir: dir(e.prediction) }) : t('nb.guess.none'),
          result:
            e.actual === null
              ? t('nb.result.none')
              : e.result === 'benar'
                ? t('nb.result.right', { dir: dir(e.actual) })
                : e.result === 'salah'
                  ? t('nb.result.wrong', { dir: dir(e.actual) })
                  : t('nb.result.seen', { dir: dir(e.actual) }),
          resultKind: e.result ?? ('' as const),
          conclusion: e.conclusion ? t('nb.conclusion', { text: e.conclusion }) : t('nb.conclusion.none'),
          data: e.samples.length ? t('nb.data', { readings: e.samples.length, wind: wind || '-', speed: e.windSpeed !== null ? e.windSpeed.toFixed(0) : '-' }) : '',
          points: e.samples.map((s) => ({ x: s.t, y: s.d })),
          runs: t('nb.runs', { n: e.runs }),
        }
      })
    const bs = badges(progress.notebook, { experiments: 0, natureCards: progress.nature.length })
    const view: NotebookView = {
      badges: bs.map((b) => ({
        id: b.id,
        label: t(`nb.badge.${b.id}` as StringKey),
        have: t('nb.badge.have', { a: b.have, n: b.need }),
        earned: b.earned,
        note: b.id === 'peneliti' ? t('nb.badge.soon') : undefined,
      })),
      entries,
    }
    // 13B: the notebook as a picture; the newest entries first, as many as fit.
    if (entries.length > 0) {
      const lines: string[] = []
      for (const e of entries.slice(0, 4)) lines.push(`${e.title} (${e.mission})`, `${e.guess} · ${e.result}`, e.conclusion)
      view.shot = { title: t('nb.report.title'), lines }
    }
    return view
  }
  const teacherList = (): TeacherTopic[] =>
    teacherMode
      ? topics.map((topic, i) => ({
          name: t(`edu.topic.${topic.topik}` as StringKey),
          stat: teacherStats()[i].answered > 0 ? t('teacher.stat', { a: teacherStats()[i].firstTry, n: teacherStats()[i].answered, total: teacherStats()[i].total }) : undefined,
          items: topic.soal.map((q) => ({
            id: q.id,
            tanya: q.tanya,
            answer: answerText(q),
            hint: q.petunjuk,
            explain: q.pembahasan,
            meta: t('teacher.meta', { mapel: topic.mapel, kelas: topic.kelas, n: q.tingkat }),
          })),
        }))
      : []
  document.getElementById('camera-button')!.addEventListener('click', cycleCamera)
  hudUi.setTouch(controls.touchActive)
  document.getElementById('horn-button')!.addEventListener('click', () => sound.horn())
  focusButton.addEventListener('pointerdown', (e) => {
    focusHeld = true
    focusButton.setPointerCapture(e.pointerId)
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    focusButton.addEventListener(type, () => (focusHeld = false))
  const minutes = (seconds: number) => {
    const s = Math.floor(seconds)
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  }
  /** 13F: "Often found in seagrass meadows" for a kind that is not logged yet. */
  const hintText = (id: string) => {
    const h = habitatHint(id)
    if (h.when === 'mission') return t('bio.hint.mission')
    const places = h.places.map((p) => t(`hab.${p}` as StringKey)).join(t('bio.hint.or'))
    return t(h.when === 'night' ? 'bio.hint.night' : 'bio.hint', { places })
  }
  const save = (next: typeof progress) => {
    progress = next
    saveProgress(progress)
  }
  // Diving: the boat closes up at the surface, then the underwater scene takes over the screen.
  const dive = new DiveController()
  dive.reduced = reduced
  let deep: DeepSea | null = null
  let diveWorld: DiveWorld | null = null
  let diveOrigin = { x: 0, z: 0 }
  let diveAuto = false
  let diveHold: number | null = null
  let wasUnder = false
  let whaleSeen = false
  const diveAllowed = () => !session || session.def.needs === 'dive'
  // The sea floor under this part of the world (12C3): one shape per mission (free roam uses seed 0), read by the sonar and the dive.
  let floor: Floor = makeFloor(0, 0)
  let river: River = riverOf(floor)
  const sonarLog = new SonarLog()
  let diveSensors: { atm: number; temp: number; salt: number; river: boolean } | null = null
  let pressureCardShown = false
  let lastPressureAlarm = -99
  let lastFloorHint = -99
  let riverWas = false
  let riverNear = false
  function resetFloor(seed: number, origin?: { x: number; z: number; heading: number }, plots: Patch[] = []) {
    floor = makeFloor(seed, origin?.heading ?? 0, origin, { reefs: plots })
    river = riverOf(floor)
    sonarLog.reset()
  }
  const sonarAllowed = () => flow.playing && (diveAllowed() || dive.submerged || !!session?.def.sonar)
  /** Send a ping from where the boat is and show the echo and the profile so far (a card that holds the sea still). */
  function doSonar() {
    if (!flow.playing || controls.quizOpen) return
    if (!sonarAllowed()) {
      toast.push({ id: 'sonar', kind: 'info', text: t('sonar.unavailable'), duration: 3000 })
      return
    }
    const easy = store.value.difficulty === 'mudah'
    const send = () => {
      const p = sonarLog.ping(floor, vessel.position.x, vessel.position.z)
      return { echo: p.echo, depth: easy ? p.depth : null, points: sonarLog.points.map((q) => ({ s: q.s, depth: q.depth })) }
    }
    sound.cue('ui')
    void quiz.showSonar({ ...send(), again: send })
  }
  // Sea life (12C4): reef plots, the camera, the identification key and the census.
  let reefs: Patch[] = []
  let lifeCenter: { x: number; z: number } | null = null
  let lifePatches: Patch[] = []
  let photoMode = false
  let photoPending: { id: string; quality: 'biasa' | 'bagus'; depth: number } | null = null
  let census: Census | null = null
  let censusPatch: Patch | null = null
  let censusTable: CensusTable = {}
  const runIdentified = new Set<string>()
  let lastScareAt = -99
  /** 13F: kinds that were on screen this dive, how many times the life was loaded, and what the marker "Biota di sekitar" says. */
  const diveSeen = new Set<string>()
  let diveLoads = 0
  let lifeInfo: { kinds: number; unrecorded: number; dots: { x: number; z: number; id: string }[] } | null = null
  /** A night mission: lantern fish come up near the surface (`kabut-malam`, `bintang-penunjuk` and any calm, starry mission such as a night Remix). */
  const nightDive = () => !!session && (session.def.calm === true || session.def.id === 'kabut-malam' || session.def.id === 'bintang-penunjuk')
  /** The marker's numbers as of now: a kind identified a moment ago is no longer "not logged". */
  const liveLife = (info: NonNullable<typeof lifeInfo>) => {
    const dots = info.dots.filter((d) => !progress.biota[d.id]?.identified)
    return { kinds: info.kinds, unrecorded: dots.length, dots }
  }
  /** The dive is over: kinds not met raise their pity, kinds met lose it (short dips change nothing). */
  function closeDiveLife() {
    if (diveLoads > 0) save(recordDive(progress, biotaList.map((b) => b.id).filter((id) => id !== 'paus'), diveSeen, diveLoads))
    diveSeen.clear()
    diveLoads = 0
    lifeInfo = null
  }
  const lifeSeed = () => floor.seed * 131 + 17
  const worldDepth = (lx: number, lz: number) => depthAt(floor, diveOrigin.x + lx, diveOrigin.z + lz)
  const shiftPatch = (p: Patch): Patch => ({ ...p, x: p.x - diveOrigin.x, z: p.z - diveOrigin.z })
  /** Reload the animals around the boat (every 100 m of travel). Positions go into dive-local metres. */
  function refreshLife() {
    if (!deep || !diveWorld) return
    const wx = diveOrigin.x + diveWorld.x
    const wz = diveOrigin.z + diveWorld.z
    // 13-0: the census counts parrotfish, so in a reef mission their school comes first and is never cut by the limits
    // of a light graphics level (before this, Sangat Hemat often left the plot with no fish to count).
    // 13F: night missions bring lantern fish up, and a kind missed in earlier dives gets a little luckier (pity).
    const found = spawnsAround(lifeSeed(), wx, wz, (x, z) => depthAt(floor, x, z), reefs, { night: nightDive(), luck: luckFrom(progress.biotaMiss) })
    if (session?.def.reefs) found.sort((a, b) => Number(b.id === 'ikan-kakatua' && !!b.patch) - Number(a.id === 'ikan-kakatua' && !!a.patch))
    const missed = new Set(Object.keys(progress.biotaMiss))
    const picked = selectLife(found, lifeBudget(quality), {
      pinned: session?.def.reefs ? (sp) => sp.id === 'ikan-kakatua' && !!sp.patch : undefined,
      prefer: missed,
    })
    diveLoads++
    for (const sp of picked) diveSeen.add(sp.id)
    // The marker "Biota di sekitar": the kinds on show within 150 m of here, and the nearest of those not yet logged shows on the radar.
    const nearPicked = picked.filter((sp) => Math.hypot(sp.x - wx, sp.z - wz) <= 150)
    const kinds = new Set(nearPicked.map((sp) => sp.id))
    const fresh: { x: number; z: number; id: string }[] = []
    for (const id of kinds) {
      if (progress.biota[id]?.identified) continue
      const nearest = nearPicked.find((sp) => sp.id === id)!
      fresh.push({ id, x: nearest.x, z: nearest.z })
    }
    lifeInfo = { kinds: kinds.size, unrecorded: fresh.length, dots: fresh.slice(0, 8) }
    lifePatches = []
    for (const sp of picked) if (sp.patch && !lifePatches.includes(sp.patch)) lifePatches.push(sp.patch)
    deep.life.set(
      picked.map((sp) => ({ ...sp, x: sp.x - diveOrigin.x, z: sp.z - diveOrigin.z, patch: sp.patch ? shiftPatch(sp.patch) : undefined })),
      lifeSeed(),
      quality.fish,
      worldDepth,
    )
    lifeCenter = { x: diveWorld.x, z: diveWorld.z }
  }
  /** The reef plot the boat is over, if any (world coordinates). */
  const patchHere = () => {
    if (!diveWorld) return null
    const wx = diveOrigin.x + diveWorld.x
    const wz = diveOrigin.z + diveWorld.z
    return lifePatches.find((p) => Math.hypot(p.x - wx, p.z - wz) <= p.radius) ?? null
  }
  /** The camera under water: it turns, zooms and tilts to the floor (13-0). */
  const diveCam = new DiveCamera()
  /** Metres between the diving boat and the floor under it. */
  const diveGap = () => (diveWorld ? floorGap(worldDepth(diveWorld.x, diveWorld.z), diveWorld.y) : Infinity)
  /** The reef plot to go to next: the nearest one whose census is not done. */
  const reefTarget = () => (session?.def.reefs?.length ? nextReef(vessel.position, reefs, (r) => censusTable[r.health] !== undefined) : null)
  /** While the mission asks for photos or a census, the goal card names the next plot ("Terumbu A") and its distance (13-0). */
  function reefGoal(goal: ObjectiveView | null): ObjectiveView | null {
    if (!goal || (goal.kind !== 'biota-photo' && goal.kind !== 'census')) return goal
    const r = reefTarget()
    if (!r) return goal
    const over = r.here && dive.submerged && diveWorld
    return {
      ...goal,
      x: r.x,
      z: r.z,
      radius: r.radius,
      distance: over ? null : r.distance,
      bearing: r.bearing,
      place: over ? t('reef.here', { m: Math.round(depthAt(floor, vessel.position.x, vessel.position.z)) }) : t('obj.reef', { n: r.letter }),
    }
  }
  const reefMarkers = (): Marker[] => {
    if (!reefs.length || !session?.def.reefs) return []
    const next = reefTarget()
    return reefs.map((r, i) => ({ kind: 'reef', label: reefLetter(i), x: r.x, z: r.z, current: next?.index === i, done: censusTable[r.health] !== undefined, hidden: false }))
  }
  function togglePhoto() {
    if (!flow.playing || controls.quizOpen || !dive.submerged) return
    photoMode = !photoMode
    diveCam.locked = photoMode
    controls.clear()
    toast.push({ id: 'photo', kind: 'info', text: t(photoMode ? 'photo.on' : 'photo.off'), duration: 3200 })
    controls.poke()
    refreshHud()
  }
  /** The camera's half field of view, radians: it follows the size of the frame on the screen. */
  function frameHalf() {
    const w = innerWidth
    const h = Math.max(1, innerHeight)
    const frame = Math.min(260, Math.max(150, 0.42 * Math.min(w, h)))
    // A little generous for young players: the frame is small on a phone.
    return Math.max(0.16, 1.5 * Math.atan(Math.tan(0.5416) * (frame / h)))
  }
  function shoot() {
    if (!flow.playing || controls.quizOpen || !dive.submerged || !diveWorld || !deep || !photoMode || photoPending) return
    const d = diveWorld
    const fx = Math.sin(d.heading)
    const fz = -Math.cos(d.heading)
    const speed = photoMode || census ? diveSpeed.calm : diveSpeed.cruise
    const half = frameHalf()
    type Target = { id: string; x: number; y: number; z: number }
    const targets: Target[] = deep.life.nearby(d.x, d.y, d.z, photoRange.max + 4)
    const w = whalePosition(d)
    targets.push({ id: 'paus', x: w.x, y: w.y, z: w.z })
    // The viewfinder is the bow camera: 2.5 m ahead and 1.2 m above the boat, looking at a point 20 m ahead and 2.2 m below it.
    const camY = Math.min(-0.7, d.y + 1.2)
    const axisElev = Math.atan2(d.y - 2.2 - camY, 17.5)
    let best: { id: string; result: PhotoResult; off: number } | null = null
    for (const tg of targets) {
      const dx = tg.x - d.x, dy = tg.y - d.y, dz = tg.z - d.z
      const dist = Math.hypot(dx, dy, dz)
      if (dist < 1e-3) continue
      const cx = tg.x - (d.x + fx * 2.5), cy = tg.y - camY, cz = tg.z - (d.z + fz * 2.5)
      // Sideways error counts in full; up and down count half, since the boat cannot tilt the view and the floor sits below it.
      const yaw = Math.atan2(Math.sin(Math.atan2(cx, -cz) - d.heading), Math.cos(Math.atan2(cx, -cz) - d.heading))
      const pitch = Math.atan2(cy, Math.hypot(cx, cz)) - axisElev
      const off = Math.hypot(yaw, pitch / 2)
      const result = photoResult({ distance: dist, closing: speed * Math.max(0, (dx * fx + dz * fz) / dist), speed, off, half })
      const rank = (r: PhotoResult) => (r === 'bagus' ? 2 : r === 'biasa' ? 1 : 0)
      if (!best || rank(result) > rank(best.result) || (rank(result) === rank(best.result) && off < best.off)) best = { id: tg.id, result, off }
    }
    sound.cue('ui')
    if (!best || best.result === 'gagal') {
      toast.push({ id: 'photo', kind: 'warn', text: t(!best || best.off > half * 1.6 ? 'photo.none' : 'photo.far'), duration: 2600 })
      return
    }
    photoPending = { id: best.id, quality: best.result, depth: -d.y }
  }
  /** Called after the frame is drawn: keep a small picture of what was in the viewfinder, then identify. */
  function developPhoto() {
    const pending = photoPending
    photoPending = null
    if (!pending) return
    let picture: string | null = null
    try {
      const small = document.createElement('canvas')
      small.width = 220
      small.height = 165
      const g = small.getContext('2d')
      if (g) {
        const w = canvas.width
        const h = canvas.height
        const fw = Math.min(w, Math.max(150, Math.min(260, 0.42 * Math.min(innerWidth, innerHeight))) * (w / innerWidth))
        const fh = fw * 0.75
        g.drawImage(canvas, (w - fw) / 2, (h - fh) / 2, fw, fh, 0, 0, small.width, small.height)
        picture = small.toDataURL('image/jpeg', 0.7)
      }
    } catch {
      picture = null
    }
    void afterPhoto(pending, picture)
  }
  async function afterPhoto(p: { id: string; quality: 'biasa' | 'bagus'; depth: number }, picture: string | null) {
    const b = biotaById(p.id)
    if (!b) return
    save(recordPhoto(progress, p.id, p.quality, p.depth, lightZone(p.depth)))
    toast.push({ id: 'photo', kind: 'ok', text: t(p.quality === 'bagus' ? 'photo.saved.good' : 'photo.saved', { name: b.nama }), duration: 2600 })
    if (progress.biota[p.id]?.identified) {
      runIdentified.add(p.id)
      return
    }
    toast.push({ id: 'photo2', kind: 'info', text: t('photo.unknown'), duration: 2600 })
    const found = await quiz.showKey({ expected: b, photo: picture })
    if (!found) return
    save(recordIdentified(progress, p.id))
    runIdentified.add(p.id)
    const rec = progress.biota[p.id]
    await quiz.showBiota({ id: p.id, photos: rec?.photos ?? 0, depth: rec?.depth, icon: iconOf(p.id) })
  }
  /** Offer, start and finish the 60-second reef census. */
  function startCensus() {
    if (!diveWorld || !deep || census || controls.quizOpen) return
    const patch = patchHere()
    if (!patch) return
    const offer = censusOffer(true, diveGap())
    if (!offer?.ready) {
      if (offer) toast.push({ id: 'census', kind: 'info', text: t('census.low', { m: offer.gap }), duration: 2600 })
      return
    }
    const wx = diveOrigin.x + diveWorld.x
    const wz = diveOrigin.z + diveWorld.z
    const school = deep.life.nearby(diveWorld.x, diveWorld.y, diveWorld.z, 400).find((n) => n.id === 'ikan-kakatua' && n.patch && Math.hypot(n.patch.x + diveOrigin.x - patch.x, n.patch.z + diveOrigin.z - patch.z) < 1)
    census = new Census(patch.health, school?.n ?? 0)
    censusPatch = patch
    void wx, wz
    photoMode = false
    toast.push({ id: 'census', kind: 'info', text: t('census.hint'), duration: 5200 })
    sound.cue('ui')
  }
  function stepCensus(dt: number) {
    if (!census || !diveWorld) return
    const patch = patchHere()
    // Leaving the plot or surfacing ends the census without a result.
    if (!patch || patch !== censusPatch) {
      census = null
      censusPatch = null
      return
    }
    if (census.update(dt)) {
      const done = census
      census = null
      censusPatch = null
      censusTable = { ...censusTable, [done.health]: done.result() }
      toast.push({ id: 'census', kind: 'ok', text: t('census.done', { plot: t(`census.plot.${done.health}` as StringKey) }), duration: 3000 })
      sound.cue('checkpoint')
      void quiz.showCensus({ table: censusTable })
    }
  }
  const censusView = () => {
    if (!diveWorld || !dive.submerged || controls.quizOpen) return null
    if (census) return { mode: 'run' as const, title: t(`census.title.${census.health}` as StringKey), start: '', count: census.counted, left: census.left }
    const patch = patchHere()
    if (!patch || (session && !session.def.reefs)) return null
    const offer = censusOffer(true, diveGap())!
    return { mode: 'offer' as const, title: t('census.offer'), start: offer.ready ? t('census.begin') : t('census.low', { m: offer.gap }), ready: offer.ready, count: 0, left: 60 }
  }
  function toggleDive() {
    if (!flow.playing || controls.quizOpen) return
    const result = dive.toggle({ speed: vessel.speed, allowed: diveAllowed() })
    if (result === 'speed' || result === 'mission')
      toast.push({ id: 'dive', kind: 'warn', text: t(`dive.${result}` as StringKey), duration: 3200 })
    else if (result === 'surface') toast.push({ id: 'dive', kind: 'info', text: t('dive.rising'), duration: 2600 })
    controls.poke()
    refreshHud()
  }
  function resetDive() {
    closeDiveLife()
    camera.dive = null
    diveCam.locked = false
    dive.reset()
    boat.setDive(0)
    sound.submerge(false)
    wasUnder = false
    diveWorld = null
    photoMode = false
    photoPending = null
    census = null
    censusPatch = null
    lifeCenter = null
  }
  function enterDeep() {
    controls.resetLevers('dive')
    if (!deep) {
      deep = new DeepSea({ hull: pinisiHull(), masts: masts.map(pinisiMast) })
      deep.setPlankton(quality.plankton)
      deep.setSeabed(quality.seabed)
    }
    // The mission hint (the numbered reef steps) belongs to the surface: it would cover the census panel.
    toast.dismiss('hint')
    diveCam.reset()
    diveCam.locked = false
    camera.dive = diveCam
    diveWorld = startDive(vessel.heading)
    diveOrigin = { x: vessel.position.x, z: vessel.position.z }
    diveSeen.clear()
    diveLoads = 0
    whaleSeen = false
    pressureCardShown = false
    riverWas = false
    lifeCenter = null
    photoMode = false
    census = null
    if (deep) {
      refreshLife()
      deep.updateSeabed(0, 0, worldDepth, reefs.map(shiftPatch), true)
    }
    vessel.speed = 0
    vessel.throttle = 0
    vessel.yawRate = 0
    sound.submerge(true)
    toast.push({ id: 'dive', kind: 'info', text: t(controls.touchActive && controls.style === 'lever' ? 'dive.down.lever' : 'dive.down'), duration: 5200 })
  }
  function leaveDeep() {
    closeDiveLife()
    camera.dive = null
    diveCam.locked = false
    sound.submerge(false)
    diveWorld = null
    photoMode = false
    census = null
    censusPatch = null
    vessel.followWave(ocean.sea)
    spray.resetSurface()
    toast.push({ id: 'dive', kind: 'ok', text: t('dive.surfaced'), duration: 2200 })
  }
  /** One step of the underwater scene: motion, position for the HUD and mission, and discoveries. */
  function stepUnder(dt: number) {
    const d = diveWorld!
    const helm = diveAuto ? autopilot(d) : controls.sampleDive()
    const wx = () => diveOrigin.x + d.x
    const wz = () => diveOrigin.z + d.z
    if (stepDive(d, helm, dt, dive.phase === 'rising', (lx, lz) => depthAt(floor, diveOrigin.x + lx, diveOrigin.z + lz), photoMode || census !== null)) dive.surfaced()
    // The bottom current: cold, salty, dense water running down the slope. It carries the boat with it.
    const feel = riverFeel(floor, river, wx(), wz(), -d.y)
    if (feel.inside && dt > 0) {
      d.x += feel.push.x * dt
      d.z += feel.push.z * dt
    }
    diveSensors = { atm: pressureAtm(-d.y), temp: feel.temperature, salt: feel.salinity, river: feel.inside }
    // Sea floor and sea life follow the boat; a fast boat close to an animal frightens it (12C4).
    if (deep && dt > 0) {
      if (!lifeCenter || Math.hypot(d.x - lifeCenter.x, d.z - lifeCenter.z) > 100) refreshLife()
      deep.updateSeabed(d.x, d.z, worldDepth, reefs.map(shiftPatch))
      deep.life.update(dt, time, { x: d.x, y: d.y, z: d.z }, worldDepth)
      // The pace the boat actually made this step (13A: it can hover, so a still boat frightens nothing).
      const speed = d.speed ?? diveSpeed.cruise
      const fx = Math.sin(d.heading)
      const fz = -Math.cos(d.heading)
      for (const n of deep.life.nearby(d.x, d.y, d.z, 6)) {
        if (n.scared || lookOf(n.id).speed <= 0) continue
        const dx = n.x - d.x, dz = n.z - d.z
        const closing = speed * Math.max(0, (dx * fx + dz * fz) / Math.max(1e-3, Math.hypot(dx, dz)))
        if (!scares(n.distance, closing)) continue
        deep.life.scare(d.x, d.y, d.z)
        if (time - lastScareAt > 5) {
          lastScareAt = time
          session?.runner.addScare()
          sound.cue('warn')
          toast.push({ id: 'photo', kind: 'warn', text: t('photo.scared'), duration: 3600 })
        }
        break
      }
      stepCensus(dt)
    }
    const nearRiver = feel.salinity > SALINITY + 0.15
    if (feel.inside && !riverWas) toast.push({ id: 'river', kind: 'info', text: t('river.in'), duration: 6000 })
    else if (nearRiver && !feel.inside && !riverNear && !riverWas) toast.push({ id: 'river', kind: 'info', text: t('river.near'), duration: 4000 })
    riverWas = feel.inside
    riverNear = nearRiver
    if (d.pressureLimit && time - lastPressureAlarm > 6) {
      lastPressureAlarm = time
      sound.cue('warn')
      toast.push({ id: 'pressure', kind: 'warn', text: t('pressure.alarm'), duration: 3500 })
      if (!pressureCardShown) {
        pressureCardShown = true
        void quiz.showInfo({
          icon: '<path d="M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5"/>',
          title: t('pressure.title'),
          text: t('pressure.text'),
          fact: t('pressure.fact'),
          check: false,
        })
      }
    }
    const rest = depthAt(floor, wx(), wz()) - floorClearance
    if (helm.thrust < 0 && -d.y >= rest - 0.05 && -d.y < 59 && time - lastFloorHint > 8) {
      lastFloorHint = time
      toast.push({ id: 'floor', kind: 'info', text: t('floor.near'), duration: 2500 })
    }
    vessel.position.x = diveOrigin.x + d.x
    vessel.position.z = diveOrigin.z + d.z
    vessel.heading = d.heading
    vessel.speed = 0
    const near = whaleDistance(d) < 14
    if (near && !whaleSeen) {
      whaleSeen = true
      toast.push({ id: 'whale', kind: 'ok', text: t('dive.whale'), duration: 3000 })
      sound.cue('checkpoint')
    }
    if (!session && events.enabled && dt > 0) {
      const found: string[] = []
      if (near) found.push('whale')
      if (-d.y > 12 && Math.hypot(vessel.position.x - events.abyss.center.x, vessel.position.z - events.abyss.center.z) < 90) found.push('abyss')
      for (const key of found)
        if (!progress.journal.includes(key)) {
          save(addJournal(progress, key))
          toast.push({ id: 'journal', kind: 'ok', text: t('journal.new', { entry: t(`journal.${key}` as StringKey) }), duration: 4500 })
        }
    }
  }
  function endSession() {
    resetDive()
    if (session) {
      events.releaseWave()
      storm.tempo = 1
      storm.auto = true
      session = null
      vessel.speedLimit = null
      vessel.slowdown = 0
      fogVeil.style.opacity = '0'
      resetFloor(0)
      reefs = []
      censusTable = {}
      runIdentified.clear()
      lab = null
      missionWorld.clear()
      gateRun = null
      strait = null
      storedPowers = []
      tailwindLeft = eagleLeft = 0
    }
    if (freeMeters > 0) {
      save(addDistance(progress, freeMeters))
      freeMeters = 0
    }
    hudUi.clearGoal()
  }
  /** Advance the wind and the battery and say what drives the boat this frame (undefined: no wind, drive as before). */
  function driveStep(dt: number): Drive | undefined {
    const sail = session?.sail
    if (!session || !sail || !flow.playing) return undefined
    sail.field.update(dt)
    sail.wind = sail.field.state
    if (tailwindLeft > 0) {
      tailwindLeft -= dt
      sail.wind = { from: wrapPi(vessel.heading + Math.PI), speed: Math.max(sail.wind.speed, windRef), gust: 0 }
    }
    const gear = gearOf(progress.upgrades)
    const push = sailPush(sail.wind, vessel.heading, session.rules.windAssist, { gain: gear.sailGain, trim: gear.deadTrim })
    sail.view = push
    if (dt > 0 && sail.power.update(dt, { load: vessel.engineLoad, calm: weather.value }) === 'empty') {
      toast.push({ id: 'power', kind: 'warn', text: t('power.empty'), duration: 4500 })
      sound.cue('warn')
    }
    // Pointing into the wind: say so now and then, so the player learns why the boat stalls.
    if (sail.power.mode === 'sail' && push.zone === 'luff' && time - sail.lastLuffHint > 14) {
      sail.lastLuffHint = time
      toast.push({ id: 'luff', kind: 'info', text: t('wind.zone.luff'), duration: 2800 })
    }
    const ph = session.pheno
    return { mode: sail.power.mode, push: push.push * (ph && ph.sailPen > 0 ? ph.sailFactor : 1), luff: push.luff }
  }
  function togglePower() {
    const sail = session?.sail
    if (!sail || !flow.playing) return
    if (session?.pheno && session.pheno.jam > 0) {
      toast.push({ id: 'power', kind: 'warn', text: t('pheno.jammed'), duration: 2500 })
      return
    }
    const before = sail.power.mode
    const next = sail.power.toggle()
    toast.push({
      id: 'power',
      kind: next === before ? 'warn' : 'info',
      text: t(next === before ? 'power.flat' : next === 'engine' ? 'power.on.engine' : 'power.on.sail'),
      duration: 3500,
    })
    refreshHud()
  }
  /** 12F: the path the ghost follows: the best saved run of this mission, or the mission's own default. */
  function ghostOf(def: MissionDef, origin: Origin): { track: Track; recorder: Recorder } | null {
    if (!def.ghost) return null
    const saved = loadTrack((k) => {
      try {
        return localStorage.getItem(k)
      } catch {
        return null
      }
    })
    const points = def.ghost.path.map((p) => {
      const w = relative(origin, p.fwd, p.right)
      return { x: w.x - origin.x, z: w.z - origin.z }
    })
    const track = saved && saved.mission === def.id ? saved : pathAlong(def.id, points, def.ghost.speed)
    return { track, recorder: new Recorder() }
  }
  function beginSession() {
    controls.resetLevers()
    endSession()
    stormOver = false
    const def = flow.mode === 'mission' && flow.missionId ? resolveMission(flow.missionId) : undefined
    if (!def) return
    // Starting again from a checkpoint keeps the answers already given and the goals already reached.
    const resume = resumeNext && lastCheckpoint?.id === def.id ? lastCheckpoint : null
    resumeNext = false
    if (!resume) lastCheckpoint = null
    // 13E: Expert Mode is always the hard level, whatever the setting says.
    const level: Difficulty = def.variant?.kind === 'expert' ? 'sulit' : store.value.difficulty
    const gear = gearOf(progress.upgrades)
    const base = rulesFor(level)
    // 12E: the Ulin Hull takes less damage from everything that uses the difficulty's damage factor.
    const rules = { ...base, hullDamage: base.hullDamage * gear.hullDamage }
    hull.reset()
    if (resume) {
      hull.restore(hullAfterRestart(resume.cp))
      vessel.placeAt(resume.cp.x, resume.cp.z, resume.cp.heading)
    } else quizSession.reset()
    const origin = resume?.origin ?? { x: vessel.position.x, z: vessel.position.z, heading: vessel.heading }
    const hazardList = hazardsOf(def, origin, base.hazardDensity)
    const ghost = ghostOf(def, origin)
    session = {
      def,
      rules,
      level,
      // The same mission always has the same wind. The battery is not part of a checkpoint: a restart gets 60%.
      sail: def.wind
        ? {
            field: new WindField(def.windSeed ?? def.number * 7919 + 13, {
              from: origin.heading + def.wind.from,
              speed: def.wind.speed,
              shifts: def.wind.shifts,
            }),
            power: Object.assign(new Power(resume ? 0.6 : 1), { capacity: gear.batteryCapacity, charge: gear.solarCharge }),
            view: null,
            wind: { from: origin.heading + def.wind.from, speed: def.wind.speed, gust: 0 },
            lastLuffHint: -99,
          }
        : null,
      hazards: hazardList.length ? { list: hazardList, tracker: new HazardTracker(hazardList) } : null,
      kits: kitsOf(def, origin),
      bottles: bottlesOf(def.bottles?.spots, (fwd, right) => relative(origin, fwd, right)),
      waveWatch: new WaveWatcher(),
      lastHazard: null,
      lastHazardAt: -99,
      cargo: def.cargo ? new Cargo() : null,
      lastSlamAt: -99,
      ghost,
      pheno: def.phenomena?.length
        ? {
            field: new PhenomenaField(def.phenomena, origin, {
              from: origin.heading + (def.wind?.from ?? 0.5),
              speed: def.wind?.speed ?? 8,
            }),
            wind: { from: origin.heading + (def.wind?.from ?? 0.5), speed: def.wind?.speed ?? 8 },
            jam: 0,
            hold: 0,
            sailPen: 0,
            sailFactor: 1,
          }
        : null,
      runner: new MissionRunner(def, origin, {
        resume: resume?.cp,
        maxCheckpoints: rules.checkpoints ? rules.maxCheckpoints : 0,
        difficulty: level,
        ghostTime: ghost?.track.time,
        quizStats: () => {
          const flags = quizSession.firstTryFlags()
          return { firstTry: flags.filter(Boolean).length, combo: longestStreak(flags) }
        },
      }),
    }
    storm.tempo = 1 + (def.stormier ?? 0)
    if (!resume) {
      resetPlayState()
      save(startRun(progress))
      badgesAtStart = badgesNow()
    } else clearGates()
    // The reef plots come first: the floor rises to a lit shelf under each one (13-0).
    reefs = (def.reefs ?? []).map((r) => ({ ...relative(origin, r.at.fwd, r.at.right), radius: r.radius, health: r.health }))
    resetFloor(def.floorSeed ?? def.number, origin, reefs)
    runIdentified.clear()
    lab = null
    censusTable = {}
    lastScareAt = -99
    // Each reef plot gets a tall light on the surface, so it can be found from far away (13-0).
    const reefLights = reefs.map((r) => ({ kind: 'beacon', x: r.x, z: r.z, current: false, done: false, hidden: false }))
    missionWorld.setup([...session.runner.markers, ...reefLights], session.runner.start)
    // Potato quality keeps the reef rocks and rings but skips the water tint in the sea shader.
    missionWorld.setBottles(session.bottles)
    missionWorld.setGhost(!!session.ghost)
    if (hazardList.length || session.kits.length) missionWorld.setHazards(hazardList, session.kits, quality.level !== 'potato')
    if (def.needs === 'dive') toast.push({ id: 'dive-hint', kind: 'info', text: t(controls.touchActive && controls.style === 'lever' ? 'dive.hint.lever' : 'dive.hint'), duration: 6000 })
    sinceHud = 1
    hudUi.setRadarRange(baseRadarRange + gear.radarBonus)
  }
  /** Show one question; its result goes into the saved progress. Used by the quiz missions (11C). */
  /** 13C: ids of the questions shown for the first time (they get the "Baru!" ribbon). */
  const freshIds = new Set<string>()
  /** A finished question goes into the progress; a generated one answered right at the first go counts for "Ahli Hitung" (13E). */
  function recordAnswer(outcome: { id: string; attempts: number; firstTry: boolean }) {
    save(recordQuiz(progress, outcome.id, outcome.attempts, outcome.firstTry))
    if (outcome.firstTry && outcome.id.startsWith('gen-')) save({ ...progress, after: addGenRight(progress.after) })
  }
  async function askQuestion(id: string) {
    // Expert Mode puts the level's answer timer on the cards.
    const seconds = session?.def.variant?.kind === 'expert' ? session.rules.quizTimer : null
    const outcome = await quiz.ask(quizSession, id, freshIds.delete(id), seconds)
    recordAnswer(outcome)
    return outcome
  }
  // ── 12D: answer gates, combo, crew spirit and powers ──
  let combo = new Combo()
  /** 12E: the combo-of-5 coins are paid once per run. */
  let comboPaid = false
  /** 12F: Nakhoda Daeng cheers once per run when the combo is high. */
  let guideCheered = false
  let adaptive = new Adaptive(2)
  /** Questions already asked in this mission, and whether a spaced-repetition question was given. */
  const usedQuestions = new Set<string>()
  let reviewGiven = false
  /** 13C: the form of the question asked last, so the next one tries a different form. */
  let lastForm: Bentuk | undefined
  /** 13E: gates asked so far in a practice round (each takes the next idea of the topic). */
  let practiceGates = 0
  /** 13E: the badges held when the run began, so that the result can say which one is new. */
  const badgesNow = () => new Set([...badgeList(progress).filter((b) => b.have).map((b) => b.id as string), ...expertBadges(progress).filter((b) => b.have).map((b) => `ahli-${b.chapter}`)])
  let badgesAtStart = new Set<string>()
  let storedPowers: BoostPower[] = []
  let tailwindLeft = 0
  let eagleLeft = 0
  let waveCalm = false
  /** 12D7: the Strait Guard round being played (null outside it); `back` pushes the storm away (0..1). */
  let strait: { total: number; asked: number; right: number; wrong: number; scale: number } | null = null
  interface GateRun {
    asked: Asked
    board: GateBoard | null
    /** Seconds until the gates appear (Easy waits for "Ready" or 8 s); 0 once they are up. */
    waitLeft: number
    note: string
    noteKind: '' | 'ok' | 'wrong'
    reward?: string
    /** After the right gate: seconds the explanation stays up before the next goal. */
    closing: number
    prev: { x: number; z: number } | null
    resolve: () => void
  }
  let gateRun: GateRun | null = null
  /** Layout-check only: a board and a power button drawn without a mission. */
  let gateDemo: import('./ui/hud.ts').GateView | null = null
  let demoBoost = false
  function resetPlayState() {
    combo = new Combo()
    comboPaid = false
    guideCheered = false
    // Expert Mode starts with the questions of level 3; practice and the rest start by the level.
    adaptive = new Adaptive(session?.def.variant?.kind === 'expert' ? 3 : startLevel(session?.level ?? 'normal'))
    practiceGates = 0
    usedQuestions.clear()
    reviewGiven = false
    lastForm = undefined
    freshIds.clear()
    storedPowers = []
    tailwindLeft = eagleLeft = 0
    waveCalm = false
    strait = null
    clearGates()
  }
  function clearGates() {
    gateRun = null
    missionWorld.setGates(null)
    missionWorld.setEagle(null)
  }
  /**
   * The next question of a topic for the player's level; a question missed before comes back once per mission. With the
   * history of earlier runs (13C): one never asked first, then the one asked longest ago, and a different form each time.
   * `konsep` narrows it to the variants of one idea (a slot); the idea's generator, if any, is one more candidate.
   */
  function fromPool(pool: string, konsep?: string): Soal | undefined {
    const topic = topics.find((x) => x.topik === pool)
    if (!topic) return undefined
    const source = konsep ? slotSource(topics, pool, konsep) : { soal: topic.soal, gen: undefined }
    const candidates = source.soal.length || source.gen ? source : { soal: topic.soal, gen: undefined }
    const review = candidates.soal.filter((s) => progress.edu[s.id]?.firstTry === false).map((s) => s.id)
    const choice = pickSlot(candidates.soal, adaptive.level, {
      used: usedQuestions,
      review,
      reviewGiven,
      seen: progress.seen,
      run: progress.run,
      lastForm,
      gen: candidates.gen,
    })
    if (!choice) return undefined
    if (choice.review) reviewGiven = true
    let soal = choice.soal
    if (!soal && choice.gen) {
      soal = generate(choice.gen, 1 + Math.floor(Math.random() * 999999), adaptive.level)
      quizSession.add(soal)
    }
    if (!soal) return undefined
    if (choice.fresh) freshIds.add(soal.id)
    lastForm = formOf(soal)
    save(markSeen(progress, choice.soal ? soal.id : (choice.gen as string)))
    return soal
  }
  function givePower(p: BoostPower) {
    if (!session) return
    const s = session
    toast.push({ id: 'power-use', kind: 'ok', text: t(`power.${p}.use` as StringKey), duration: 4200 })
    sound.cue('checkpoint')
    if (p === 'angin-buritan') tailwindLeft = powerNumbers.tailwind
    else if (p === 'isi-surya' && s.sail) s.sail.power.battery = Math.min(1, s.sail.power.battery + powerNumbers.solar)
    else if (p === 'tambal-lambung') hull.heal(powerNumbers.patch)
    else if (p === 'mata-elang') {
      const near = (s.hazards?.list ?? []).filter((h) => Math.hypot(h.x - vessel.position.x, h.z - vessel.position.z) < powerNumbers.eagleRadius)
      missionWorld.setEagle(near)
      eagleLeft = powerNumbers.eagle + gearOf(progress.upgrades).eagleBonus
    } else if (p === 'penenang-ombak') waveCalm = true
  }
  const rewardContext = () => ({
    battery: session?.sail ? session.sail.power.battery : null,
    hull: hull.value,
    hazards: !!session?.hazards,
    wind: !!session?.sail,
    waves: !!session?.def.script.some((x) => x.action.do === 'rogue'),
  })
  function useBoost() {
    if (!session || !flow.playing || controls.quizOpen) return
    const p = storedPowers.shift()
    if (!p) {
      toast.push({ id: 'power-use', kind: 'info', text: t('power.none'), duration: 2200 })
      return
    }
    combo.use()
    givePower(p)
    refreshHud()
  }
  /** One question finished (on a card or at the gates): combo, crew spirit, the level and the reward. */
  function afterAnswer(outcome: Outcome, reward?: string) {
    adaptive.record(outcome.firstTry)
    if (!session) return
    if (!outcome.firstTry) {
      combo.wrong()
      return
    }
    const r = combo.right(true)
    if (combo.best > progress.bestCombo) save(recordCombo(progress, combo.best))
    if (r.level >= comboLevel && !comboPaid) {
      comboPaid = true
      save(addCoins(progress, comboCoins))
      toast.push({ id: 'combo-coins', kind: 'ok', text: t('coins.combo', { n: comboCoins }), duration: 3500 })
    }
    if (r.level >= comboLevel && !guideCheered) {
      guideCheered = true
      toast.push({ id: 'daeng', kind: 'info', text: t('daeng.combo'), duration: 3600 })
    }
    toast.push({ id: 'combo', kind: 'ok', text: `${t('gate.combo', { n: r.level, spirit: combo.spirit })} · ${t('gate.spirit', { n: r.gained })}`, duration: 3200 })
    givePower(reward ? (reward as BoostPower) : chooseReward(rewardContext()))
    if (r.power) {
      const p = chooseReward(rewardContext())
      storedPowers.push(p)
      toast.push({ id: 'power-ready', kind: 'ok', text: t('gate.power.ready', { name: t(`power.${p}` as StringKey) }), duration: 6000 })
    }
  }
  function placeGates() {
    const run = gateRun
    if (!run || !session) return
    const wind = session.sail?.wind
    const gates = layoutGates({
      from: { x: vessel.position.x, z: vessel.position.z },
      heading: vessel.heading,
      count: run.asked.choices.length,
      distance: 150,
      spacing: 40,
      windFrom: wind?.from,
      dead: wind ? deadAngle(session.rules.windAssist, gearOf(progress.upgrades).deadTrim) : undefined,
    })
    run.board = new GateBoard(gates, run.asked.correct)
    run.waitLeft = 0
    run.prev = { x: vessel.position.x, z: vessel.position.z }
    run.note = ''
    toast.push({ id: 'gate-note', kind: 'info', text: t('gate.hint'), duration: 6000 })
    missionWorld.setGates(gates)
  }
  function gateReady() {
    if (gateRun && !gateRun.board) placeGates()
  }
  /** Ask a question with answer gates when it fits (a short choice question at the surface), else on the card. */
  async function askGates(soal: Soal, reward?: string): Promise<void> {
    usedQuestions.add(soal.id)
    if (!session || dive.submerged || !gateable(soal)) {
      afterAnswer(await askQuestion(soal.id), reward)
      return
    }
    const asked = quizSession.ask(soal.id)
    await new Promise<void>((resolve) => {
      gateRun = {
        asked,
        board: null,
        waitLeft: session!.level === 'mudah' ? 8 : 0,
        note: '',
        noteKind: '',
        reward,
        closing: -1,
        prev: null,
        resolve,
      }
      if (gateRun.waitLeft === 0) placeGates()
      else toast.push({ id: 'gate-note', kind: 'info', text: t('gate.wait'), duration: 7000 })
    })
  }
  function gateStep(dt: number) {
    const run = gateRun
    if (!run || !session) return
    if (!run.board) {
      run.waitLeft -= dt
      if (run.waitLeft <= 0) placeGates()
      return
    }
    if (run.closing >= 0) {
      run.closing -= dt
      if (run.closing < 0) {
        gateRun = null
        missionWorld.setGates(null)
        run.resolve()
      }
      return
    }
    const here = { x: vessel.position.x, z: vessel.position.z }
    const ev = run.prev ? run.board.step(run.prev, here) : null
    run.prev = here
    if (!ev) return
    const answer = quizSession.answer(ev.choice)
    const label = letters[ev.choice]
    if (ev.type === 'wrong') {
      combo.wrong()
      sound.cue('wrong')
      missionWorld.markGate(ev.choice, false)
      if (strait) callStraitWave()
      // Practice cannot fail: a wrong gate costs nothing.
      const damage = session.def.variant?.kind === 'practice' ? 0 : wrongGateDamage(session.level) * gearOf(progress.upgrades).hullDamage
      if (damage > 0) hull.hit(damage)
      run.note = t('gate.wrong.short', { label })
      run.noteKind = 'wrong'
      toast.push({ id: 'gate-note', kind: 'warn', text: `${t('gate.wrong', { label, hint: answer.petunjuk ?? '' })}${damage > 0 ? ' ' + t('gate.wrong.hit') : ''}${strait ? ' ' + t('strait.wave') : ''}`, duration: 9000 })
      return
    }
    sound.cue('checkpoint')
    missionWorld.markGate(ev.choice, true)
    const outcome = quizSession.lastOutcome ?? { id: run.asked.id, attempts: 1, firstTry: true }
    recordAnswer(outcome)
    run.note = t('gate.right.short')
    run.noteKind = 'ok'
    toast.push({ id: 'gate-note', kind: 'ok', text: t('gate.right', { text: answer.pembahasan ?? '' }), duration: 9000 })
    if (strait) strait.right++
    run.closing = strait ? 1.5 : 4.5
    afterAnswer(outcome, run.reward)
  }
  /** 12D7: a wrong answer in the Strait Guard calls one marked big wave from the side. */
  function callStraitWave() {
    if (!strait || !session) return
    strait.wrong++
    const peak = 135 * strait.scale
    events.forceWave(
      time - startTime,
      vessel.position.clone().addScaledVector(vessel.course, straitWaveEta),
      vessel.heading + straitWaveSide(strait.wrong),
      straitWaveEta,
      peak,
    )
  }
  /** 12D7: ask the Strait Guard's rapid questions one after another; the caller finishes the objective afterwards. */
  async function runStrait(questions: number) {
    if (!session) return
    const plan = straitPlan(session.level, questions)
    strait = { total: plan.questions, asked: 0, right: 0, wrong: 0, scale: plan.waveScale }
    toast.push({ id: 'strait', kind: 'warn', text: t('strait.start', { n: plan.questions }), duration: 5000 })
    for (let i = 0; i < plan.questions; i++) {
      if (!session || !strait) return
      strait.asked = i + 1
      let soal: Soal | undefined
      // One pool after the other, so that only the question really asked counts as seen (13C).
      for (const p of [straitPool(i), 'kompas', 'cuaca']) {
        const found = fromPool(p)
        if (found && gateable(found)) {
          soal = found
          break
        }
      }
      if (!soal) continue
      toast.push({ id: 'strait', kind: 'info', text: t('strait.question', { n: i + 1, total: plan.questions }), duration: 3500 })
      await askGates(soal)
    }
    if (session && strait) toast.push({ id: 'strait', kind: 'ok', text: t('strait.passed'), duration: 5000 })
    strait = null
  }
  function powerStep(dt: number) {
    if (eagleLeft > 0) {
      eagleLeft -= dt
      if (eagleLeft <= 0) missionWorld.setEagle(null)
    }
  }
  /** What the HUD shows for the gate board and the stored power. */
  function gateView() {
    const run = gateRun
    if (!run) return null
    const sunk = new Set(run.board?.gates.filter((g) => g.sunk).map((g) => g.choice))
    return {
      combo: t('gate.combo.short', { n: combo.level, spirit: combo.spirit }),
      question: run.asked.tanya,
      rows: run.asked.choices.map((text, i) => ({
        label: letters[i],
        text,
        state: (run.board?.done && i === run.asked.correct ? 'right' : sunk.has(i) ? 'sunk' : 'open') as 'open' | 'sunk' | 'right',
      })),
      note: run.note,
      noteKind: run.noteKind,
      ready: run.board ? null : t('gate.ready'),
    }
  }
  /** End-of-run summary for the questions answered since the last reset. */
  function showQuizSummary(mission: string) {
    const summary = quizSession.summary()
    const repeat = summary.wrong.map((id) => ({ id, tanya: allQuestions.find((q) => q.id === id)?.tanya ?? id }))
    return quiz.showSummary({ mission, summary, repeat })
  }
  const labelFor = (kind: string, n: number, total: number) =>
    t(`obj.${kind}` as StringKey, { n, total })
  async function finish(event: RunnerEvent) {
    if (!session || (event.type !== 'mission-complete' && event.type !== 'mission-failed')) return
    const { def, level } = session
    const won = event.type === 'mission-complete'
    const view: ResultView = {
      success: won,
      title: titleOf(def),
      reason: won ? undefined : `${t(`result.reason.${event.reason}` as StringKey)} ${t('daeng.fail')}`,
      time: minutes(event.time),
      hull: `${Math.round(hull.value)}%`,
      stars: won ? event.stars : 0,
      hasNext: won && !def.variant && nextMission(def.id) !== undefined,
      level: t(`difficulty.${level}` as StringKey),
      canResume: !won && lastCheckpoint?.id === def.id,
    }
    if (won) {
      const names = goalNames(def)
      view.goals = event.goals.map((done, i) => ({ label: names[i], done }))
      view.score = event.score
      view.record = isNewRecord(progress, def.id, event.score)
    }
    sound.cue(won ? 'complete' : 'fail')
    const kind = def.variant?.kind
    const wasOpen = afterOpen(progress)
    // 12E: Keping Rempah for the stars and the score (a practice round pays none, and a day's voyage pays once).
    const dayDone = def.variant?.kind === 'daily' && !!progress.after.daily[String(def.variant.seed)]
    if (won && kind !== 'practice' && !dayDone) {
      const earned = missionCoins(event.stars, event.score)
      save(addCoins(progress, earned))
      view.coins = { earned, total: progress.coins }
    }
    if (won) {
      const run = { stars: event.stars, time: event.time, score: event.score }
      if (!def.variant) save(recordResult(progress, def.id, unlockAfter(def.id) - 1, event.stars, event.time, { score: event.score, goals: event.goals }))
      else if (def.variant.kind === 'daily') {
        save({ ...progress, after: recordDaily(progress.after, String(def.variant.seed), run) })
        if (dayDone) (view.notes ??= []).push(t('result.day.again'))
      } else if (def.variant.kind === 'remix') {
        save({ ...progress, after: recordRemix(progress.after, def.variant.base, run) })
        view.blue = true
      } else if (def.variant.kind === 'expert') save({ ...progress, after: recordExpert(progress.after, def.variant.base, run) })
      else if (def.variant.kind === 'practice') {
        const flags = quizSession.firstTryFlags()
        const right = flags.filter(Boolean).length
        save({ ...progress, after: recordPractice(progress.after, def.variant.topic, right, Math.max(flags.length, practiceRound)) })
        ;(view.notes ??= []).push(t('result.practice', { right, total: Math.max(flags.length, practiceRound) }))
      }
      // A badge earned in this run (a question count, a seventh day, a whole chapter in Expert Mode).
      for (const id of badgesNow()) {
        if (badgesAtStart.has(id)) continue
        const name = id.startsWith('ahli-') ? t('badge.ahli', { chapter: t(`chapter.${id.slice(5)}` as StringKey).split(' · ')[0] }) : t(`badge.${id}` as StringKey)
        ;(view.notes ??= []).push(t('result.badge', { name }))
      }
      // The last mission of the campaign opens the new modes: say so once.
      if (!wasOpen && afterOpen(progress)) (view.notes ??= []).push(t('result.after.opened'))
    }
    // 12F: the quickest run of a race is kept (one recording) and becomes the next ghost.
    if (won && session.ghost) {
      const run = session.ghost.recorder.finish(def.id, event.time)
      const old = loadTrack((k) => {
        try {
          return localStorage.getItem(k)
        } catch {
          return null
        }
      })
      const best = faster(old, run)
      try {
        localStorage.setItem(ghostKey, JSON.stringify(best))
      } catch {
        // Private mode: the race still works, it just forgets.
      }
    }
    // A finished mission has nothing to start again from.
    if (won) lastCheckpoint = null
    // The last storm of the campaign is over: the sky clears behind the result screen.
    if (won && def.id === 'pulang-sebelum-badai') stormOver = true
    // A mission with questions ends with the summary card, then the result screen.
    if (won) await concludeLab()
    if (won && quizSession.summary().total > 0) await showQuizSummary(view.title)
    menu.showResult(view)
    flow.finish()
  }
  function handle(event: RunnerEvent) {
    if (!session) return
    if (event.type === 'objective-done') {
      const goal = session.def.objectives[event.index]
      const kind = 'kind' in goal ? goal.kind : goal.type
      let n = 0,
        total = 0
      session.def.objectives.forEach((o, i) => {
        if (('kind' in o ? o.kind : o.type) !== kind) return
        total++
        if (i <= event.index) n++
      })
      sound.cue('checkpoint')
      // Questions and counts give their own feedback.
      if (!['quiz', 'gate-quiz', 'field-quiz', 'strait-guard', 'plan', 'count-thunder', 'dive-find', 'biota-photo', 'census'].includes(kind))
        toast.push({ id: 'objective', kind: 'ok', text: t('obj.done', { label: labelFor(kind, n, total) }), duration: 2400 })
    } else if (event.type === 'checkpoint') {
      const cp = session.runner.checkpoint
      if (cp) lastCheckpoint = { id: session.def.id, origin: session.runner.start, cp }
      // The same toast as "reached", with the news that a restart point was saved.
      const goal = session.def.objectives[event.index - 1]
      if (goal) {
        const kind = 'kind' in goal ? goal.kind : goal.type
        let n = 0,
          total = 0
        session.def.objectives.forEach((o, i) => {
          if (('kind' in o ? o.kind : o.type) !== kind) return
          total++
          if (i < event.index) n++
        })
        toast.push({ id: 'objective', kind: 'ok', text: t('obj.saved', { label: labelFor(kind, n, total) }), duration: 2600 })
      }
    } else if (event.type === 'quiz') {
      if (event.question) quizSession.add(event.question)
      const runner = session.runner
      // 13C: a slot (pool + idea) picks its variant now; a fixed id and the questions made on the spot go straight on.
      const id = event.id ?? (event.pool ? fromPool(event.pool, event.konsep)?.id : undefined)
      if (!id) runner.quizDone()
      else {
        usedQuestions.add(id)
        void askQuestion(id).then((outcome) => {
          afterAnswer(outcome)
          runner.quizDone()
        })
      }
    } else if (event.type === 'gate-quiz') {
      const runner = session.runner
      // Practice takes the ideas of the topic one after the other, those with a generator first.
      const practice = session.def.variant?.kind === 'practice'
      const konsep = practice ? practiceKonsep(practiceConcepts(topics.find((x) => x.topik === event.pool)?.soal ?? []), practiceGates++) : event.konsep
      const soal = event.id ? allQuestions.find((q) => q.id === event.id) : fromPool(event.pool ?? '', konsep)
      if (!soal) runner.quizDone()
      else void askGates(soal, event.reward).then(() => runner.quizDone())
    } else if (event.type === 'strait') {
      const runner = session.runner
      void runStrait(event.questions).then(() => runner.quizDone())
    } else if (event.type === 'field-quiz') {
      const runner = session.runner
      const target = runner.markers.find((m) => !m.done && !m.hidden)
      const soal = fieldQuestion(event.kind, event.round, {
        windFrom: session.sail ? session.sail.wind.from : null,
        heading: vessel.heading,
        radar: target ? Math.hypot(target.x - vessel.position.x, target.z - vessel.position.z) : null,
      })
      if (!soal) runner.quizDone()
      else {
        quizSession.add(soal)
        usedQuestions.add(soal.id)
        void askQuestion(soal.id).then((outcome) => {
          afterAnswer(outcome)
          runner.quizDone()
        })
      }
    } else if (event.type === 'strike') {
      storm.strike(event.distance, event.bearing)
      toast.push({ id: 'thunder', kind: 'info', text: t('thunder.flash'), duration: 2500 })
    } else if (event.type === 'thunder') {
      toast.push({ id: 'thunder', kind: 'info', text: t('thunder.heard'), duration: 1800 })
    } else if (event.type === 'thunder-retry') {
      toast.push({ id: 'thunder', kind: 'warn', text: t('thunder.retry'), duration: 4500 })
    } else if (event.type === 'timer') {
      toast.push({ id: 'timer', kind: 'warn', text: t('timer.storm', { s: event.seconds }), duration: 5000 })
    } else if (event.type === 'rogue') {
      events.forceWave(
        time - startTime,
        vessel.position.clone().addScaledVector(vessel.course, event.eta),
        event.from,
        event.eta,
        waveCalm ? 135 * powerNumbers.calm : undefined,
      )
      waveCalm = false
    } else if (event.type === 'hint') {
      toast.push({ id: 'hint', kind: 'info', text: t(touchHint(event.key) as StringKey), duration: event.key === 'hint.census' ? 14000 : 5000 })
    } else if (event.type === 'wave-missed') {
      toast.push({ id: 'wave', kind: 'warn', text: t('obj.wave-missed'), duration: 4500 })
    } else finish(event)
  }
  const menu = new Menu(
    flow,
    {
      startFree: () => flow.start('free'),
      startMission: (id) => flow.launch(id),
      restart: () => {
        restartPending = true
        flow.restart()
      },
      restartFromCheckpoint: () => {
        resumeNext = true
        restartPending = true
        flow.restart()
      },
      setDifficulty: (level) => store.set({ difficulty: level }),
      resume: () => flow.resume(),
      toMenu: () => flow.toMenu(),
      nextMission: () => {
        const next = flow.missionId ? nextMission(flow.missionId) : undefined
        if (next) flow.launch(next.id)
      },
      openSettings: () => settings.open(),
      openHelp: () => controls.help.toggle(true),
      showBiota: (id) => {
        const rec = progress.biota[id]
        void quiz.showBiota({ id, photos: rec?.photos ?? 0, depth: rec?.depth, icon: iconOf(id) })
      },
      buyPart: (part) => {
        const next = buyUpgrade(progress, part as PartId)
        if (next === progress) return
        save(next)
        sound.cue('checkpoint')
        menu.render()
      },
      chooseLook: (kind, id) => {
        save(chooseLook(progress, kind, id))
        applyLook()
        menu.render()
      },
      shot: (request) => void shotUi.make(request),
      startDaily: () => flow.launch(dailyId(today())),
      startPractice: (topic) => flow.launch(practiceId(topic, 1 + Math.floor(Math.random() * 99999))),
      startRemix: (id) => flow.launch(remixId(id, 1 + Math.floor(Math.random() * 99999))),
      startExpert: (id) => flow.launch(expertId(id)),
      showWeb: () => void quiz.showWeb({ pool: biotaList.filter((b) => progress.biota[b.id]?.identified).map((b) => b.id) }),
    },
    () => ({
      hasProgress: hasProgress(progress),
      missions: cards(),
      journal: progress.journal.map(journalLine),
      distance: progress.distance,
      concepts: conceptsMastered(progress.edu, topics),
      difficulty: store.value.difficulty,
      biota: biotaList.map((b) => ({ id: b.id, hint: hintText(b.id), name: b.nama, state: progress.biota[b.id]?.identified ? ('known' as const) : progress.biota[b.id]?.seen ? ('seen' as const) : ('unknown' as const) })),
      teacher: teacherList(),
      teacherExtra: teacherExtra(),
      notebook: notebookView(),
      shipyard: shipyardView(),
      collection: collectionView(),
      after: afterView(),
      coins: progress.coins,
    }),
  )
  // A soft click on every menu, settings and HUD button (the horn has its own sound).
  document.addEventListener('click', (e) => {
    const button = (e.target as Element | null)?.closest?.('button')
    if (!button || button.id === 'horn-button' || !store.value.uiSounds) return
    if (button.closest('#menu, #settings-sheet, #help, #hud')) sound.cue('ui')
  })
  applyLook()
  const fpsMeter = mountFps(store.value.showFps)
  let onboarded = false
  flow.on((f, from) => {
    if (f.playing && (from !== 'paused' || restartPending)) beginSession()
    else if (f.screen === 'menu' || f.screen === 'result') endSession()
    if (!f.playing) shotUi.cancel()
    restartPending = false
    hudUi.setPlaying(f.playing)
    controls.inputLocked = !f.playing
    controls.frozen = f.frozen
    sound.pause(controls.soundPaused)
    camera.cinematic(f.atMenu)
    // Behind the menu the boat cruises on its own.
    if (f.atMenu) vessel.cruise()
    controls.poke()
    if (f.playing) {
      canvas.focus({ preventScroll: true })
      if (!onboarded && from === 'menu' && controls.touchActive && needsOnboarding(options)) {
        onboarded = true
        runOnboarding(() => canvas.focus())
      }
    }
  })
  camera.cinematic(true)
  controls.inputLocked = true
  store.on((value, changed) => {
    if (changed.includes('volume')) sound.setVolume(value.volume / 100)
    if (changed.includes('lightning')) storm.enabled = value.lightning
    if (changed.includes('showFps')) fpsMeter.show(value.showFps)
    if (changed.includes('camera')) camera.setMode(value.camera)
    if (changed.includes('boat')) {
      const next = makeBoat(world, value.boat)
      scene.remove(boat.group)
      boat.dispose()
      boat = next
      scene.add(boat.group)
      camera.design = value.boat
    }
    if (changed.includes('horizon')) camera.stabilize = value.horizon
    if (changed.includes('shake')) camera.shake = value.shake && !reduced
    controls.poke()
  })
  onLang(() => {
    settings.rebuild()
    controls.help.build()
    shotUi.build()
    hudUi.buildCompass()
    menu.render()
  })
  // Test hook for scripts/layout-check.mjs; inert unless the URL asks for it.
  if (options.get('debug') === '1')
    Object.assign(window, {
      stormPassage: {
        toast,
        flow,
        menu,
        quiz: {
          ask: (id: string, fresh = false) => {
            if (fresh) freshIds.add(id)
            return askQuestion(id)
          },
          /** Add a made-up question (any form) and ask it on the card. */
          askNew: (q: Soal) => {
            quizSession.add(q)
            return askQuestion(q.id)
          },
          /** 13E (debug): a question card with the Expert Mode countdown. */
          askTimed: (id: string, seconds: number) => quiz.ask(quizSession, id, false, seconds),
          /** 13C (debug): the variant a mission slot would ask now. */
          slot: (pool: string, konsep: string) => {
            const soal = fromPool(pool, konsep)
            return soal ? { id: soal.id, fresh: freshIds.has(soal.id), tanya: soal.tanya } : null
          },
          summary: showQuizSummary,
          reset: () => quizSession.reset(),
          idOf: (text: string) => allQuestions.find((q) => q.tanya === text)?.id ?? '',
          answerOf: (id: string) => {
            const q = allQuestions.find((x) => x.id === id)
            return q ? q.pilihan[q.benar] : ''
          },
        },
        hull,
        refreshHud,
        phenomena: () => (session?.pheno?.field.active ?? []).map((p) => ({ kind: p.kind, phase: p.phase, x: p.x, z: p.z, radius: p.radius })),
        phenoSpeed: (k: number) => (phenoSpeed = k),
        sonar: doSonar,
        diveY: (y: number) => { if (diveWorld) diveWorld.y = y },
        /** Put the diving boat at world (x, z). */
        diveAt: (x: number, z: number) => { if (diveWorld) { diveWorld.x = x - diveOrigin.x; diveWorld.z = z - diveOrigin.z } },
        seaFloor: () => ({ floor, river, log: sonarLog.points, sensors: diveSensors }),
        /** Sea life near the boat (dive-local metres) and the reef plot the boat is over. */
        life: () => ({
          near: deep && diveWorld ? deep.life.nearby(diveWorld.x, diveWorld.y, diveWorld.z, 120).map((n) => ({ id: n.id, d: Math.round(n.distance), x: Math.round(n.x * 10) / 10, y: Math.round(n.y * 10) / 10, z: Math.round(n.z * 10) / 10, n: n.n, scared: n.scared, health: n.patch?.health })) : [],
          patch: patchHere(),
          patches: lifePatches.map((p) => ({ x: Math.round(p.x - diveOrigin.x), z: Math.round(p.z - diveOrigin.z), r: p.radius, health: p.health })),
          photoMode,
          census: census ? { count: census.counted, left: census.left, truth: census.truth } : null,
          table: censusTable,
          found: [...runIdentified],
        }),
        /** 12D: the answer gates up now, the combo and the powers; `placeBoat` puts the boat somewhere. */
        demoGate: (view: import('./ui/hud.ts').GateView | null, boost = false) => {
          gateDemo = view
          demoBoost = boost
          refreshHud()
        },
        gates: () => ({
          up: !!gateRun,
          closing: gateRun?.closing,
          note: gateRun?.note,
          waiting: !!gateRun && !gateRun.board,
          question: gateRun?.asked.tanya,
          correct: gateRun?.asked.correct,
          gates: gateRun?.board?.gates.map((g) => ({ label: g.label, x: g.x, z: g.z, facing: g.facing, sunk: g.sunk, choice: g.choice })) ?? [],
          combo: combo.level,
          spirit: combo.spirit,
          best: combo.best,
          stored: [...storedPowers],
          level: adaptive.level,
          battery: session?.sail?.power.battery ?? null,
          boat: { x: vessel.position.x, z: vessel.position.z, heading: vessel.heading },
          goal: session?.runner.current ? { x: session.runner.current.x, z: session.runner.current.z } : null,
        }),
        placeBoat: (x: number, z: number, heading: number) => vessel.placeAt(x, z, heading),
        gateReady: () => gateReady(),
        bottles: () => session?.bottles.map((b) => ({ ...b })) ?? [],
        /** 12D10 test hooks: the notebook cycle state, and a notebook filled from outside. */
        concludeLab: () => concludeLab(),
        /** 13E test hooks: the mission being played, the saved after-the-voyage state, and a finished run. */
        mission: () =>
          session
            ? { id: session.def.id, variant: session.def.variant ?? null, level: session.level, adaptive: adaptive.level, goals: session.def.objectives.length, calm: !!session.def.calm, wind: session.def.wind ?? null, par: session.def.par }
            : null,
        afterState: () => progress.after,
        seedAfter: (raw: unknown) => {
          save({ ...progress, after: sanitizeAfter(raw) })
          menu.render()
        },
        finishRun: (stars = 3, won = true) =>
          finish(won ? { type: 'mission-complete', stars, goals: [true, stars > 1, stars > 2], score: 1500 + stars * 100, time: 100, hull: 90 } : { type: 'mission-failed', reason: 'hull', time: 40 }),
        /** 12E test hooks: coins and stars given from outside. */
        giveCoins: (n: number) => {
          save(addCoins(progress, n))
          menu.render()
        },
        giveStars: (stars: number) => {
          const best: Record<string, { stars: number; time: number }> = {}
          let left = stars
          for (const m of missionList) {
            const s = Math.min(3, left)
            if (s > 0) best[m.id] = { stars: s, time: 100 }
            left -= s
          }
          save({ ...progress, best: { ...progress.best, ...best } })
          applyLook()
          menu.render()
        },
        lab: () => (lab ? { ...lab.entry, tested: lab.tested } : null),
        seedNotebook: (entries: Entry[]) => {
          progress = { ...progress, notebook: entries }
          saveProgress(progress)
          menu.render()
        },
        strait: (n = 5) => void runStrait(n),
        waveInfo: () => ({ ...waveSample(), amplitude: events.rogue.amplitude, enabled: events.enabled }),
        straitState: () => (strait ? { ...strait, calm: weather.value } : null),
        boost: () => useBoost(),
        givePower: (p: BoostPower) => givePower(p),
        stockPower: (p: BoostPower) => storedPowers.push(p),
        /** Move the dive-local boat (x, z metres; optional heading) so a test can reach a reef. */
        diveTo: (x: number, z: number, heading?: number) => {
          if (!diveWorld) return
          diveWorld.x = x
          diveWorld.z = z
          if (heading !== undefined) diveWorld.heading = heading
        },
        /** Show the identification key / biota card / food web / census result for the layout check. */
        showKey: (id: string) => quiz.showKey({ expected: biotaById(id)!, photo: null }),
        showBiota: (id: string) => quiz.showBiota({ id, photos: 2, depth: 12, icon: iconOf(id) }),
        showWeb: (ids: string[]) => quiz.showWeb({ pool: ids }),
        showCensus: (table: CensusTable) => quiz.showCensus({ table }),
        startCensus: () => startCensus(),
        censusAdvance: (seconds: number) => census?.update(seconds),
        photo: () => togglePhoto(),
        shoot: () => shoot(),
        showSonar: () => {
          for (const u of [0, 60, 120, 180, 240]) sonarLog.ping(floor, vessel.position.x + u * floor.dx, vessel.position.z + u * floor.dz)
          return quiz.showSonar({ echo: echoTime(40), depth: 40, points: sonarLog.points.map((q) => ({ s: q.s, depth: q.depth })), again: () => null })
        },
        /** Open a nature info card (for the layout check); resolves when it is closed. */
        showNature: (kind: NatureKind) => {
          const card = alamCards[kind]
          return quiz.showInfo({
            icon: card.icon,
            title: t(`alam.${kind}.title` as StringKey),
            text: t(`alam.${kind}.text` as StringKey),
            fact: t(`alam.${kind}.fact` as StringKey),
            check: card.perluCekGuru,
          })
        },
        forceHud: (state: typeof hudForce) => (hudForce = state),
        view: (yaw: number, tilt: number, range: number) => camera.chase.view(yaw, tilt, range),
        flash: (value: number | null) => (storm.hold = value),
        /** Hold the boat in a pose between surface (0) and closed (1); null hands it back to the dive. */
        dive: (amount: number | null) => (diveHold = amount),
        /** What the input layer holds (13-0 touch test): the sampled helm, the joystick, the heading and the camera zoom. */
        input: () => ({
          helm: { ...controls.helm },
          touch: controls.touchHelm,
          lever: controls.leverView(),
          quizOpen: controls.quizOpen,
          heading: diveWorld ? diveWorld.heading : vessel.heading,
          zoom: camera.zoomRatio,
        }),
        /** 13B: the picture the preview shows, measured: its type, size and how bright and varied it is. */
        async shotInfo() {
          const blob = shotUi.lastBlob
          if (!blob) return null
          const bitmap = await createImageBitmap(blob)
          const probe = document.createElement('canvas')
          probe.width = 64
          probe.height = 64
          const c = probe.getContext('2d')!
          c.drawImage(bitmap, 0, 0, 64, 64)
          const px = c.getImageData(0, 0, 64, 64).data
          let sum = 0
          let sum2 = 0
          for (let i = 0; i < px.length; i += 4) {
            const l = (px[i] + px[i + 1] + px[i + 2]) / 3
            sum += l
            sum2 += l * l
          }
          const n = px.length / 4
          const mean = sum / n
          return { type: blob.type, size: blob.size, width: bitmap.width, height: bitmap.height, mean, deviation: Math.sqrt(Math.max(0, sum2 / n - mean * mean)) }
        },
        diveCam: () => ({ yaw: diveCam.yaw, pitch: diveCam.pitch, range: diveCam.range, tilt: diveCam.tilt, locked: diveCam.locked }),
        /** The mission's reef plots and the guide to the next one (13-0). */
        reefInfo: () => ({ origin: { ...diveOrigin }, plots: reefs.map((r) => ({ x: r.x, z: r.z, r: r.radius, health: r.health })), next: reefTarget(), gap: diveGap(), floorHere: depthAt(floor, vessel.position.x, vessel.position.z) }),
        diveState: () => ({ phase: dive.phase, amount: dive.amount, depth: diveWorld ? -diveWorld.y : null, whale: diveWorld ? whaleDistance(diveWorld) : null }),
        diveAuto: (on: boolean) => (diveAuto = on),
        /** Hold the sky at a clearing between 0 (storm) and 1 (stars); null hands it back. */
        calm: (value: number | null) => (calmHold = value),
        /** Set the sky's clock, in seconds of play; null follows the game. */
        skyClock: (seconds: number | null) => (skyClock = seconds),
        forceDive() {
          vessel.speed = 0
          vessel.throttle = 0
          toggleDive()
        },
        boatInfo: () => ({ design: boat.design, triangles: boat.triangles }),
        setBoat: (design: 'pinisi' | 'storm') => store.set({ boat: design }),
        info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
        warp(x: number, z: number, heading?: number) {
          vessel.position.x = x
          vessel.position.z = z
          if (heading !== undefined) vessel.heading = heading
        },
        goals: () => session?.runner.markers ?? [],
        hazards: () => ({ list: session?.hazards?.list ?? [], kits: session?.kits ?? [], hull: hull.value, collected: session?.runner.collectedCount ?? 0 }),
        /** Wind, battery and mode of the running mission (null without wind). */
        sail: () =>
          session?.sail
            ? { wind: session.sail.wind, battery: session.sail.power.battery, mode: session.sail.power.mode, zone: session.sail.view?.zone ?? null, fill: vessel.sailFill, luff: vessel.sailLuff }
            : null,
        togglePower,
        setBattery: (value: number) => session?.sail && (session.sail.power.battery = value),
        demoMissions(list: MissionCard[]) {
          demoCards = list
          menu.render()
        },
      },
    })
  const scene = new Scene()
  const starfield = makeStarfield(world, { faint: quality.faintStars, pixelScale: 1 })
  scene.add(makeSky(world), starfield.group, ocean.mesh, boat.group, spray.group, storm.mesh, rain(world, quality), missionWorld.group)
  // The frame guard may shrink the budget a little on a struggling device.
  let pixelBudget = quality.pixelBudget
  function resize() {
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight)
    const scale = Math.min(devicePixelRatio, quality.maxDpr, Math.sqrt(pixelBudget / (w * h)))
    post.resize(Math.round(w * scale), Math.round(h * scale))
    camera.resize(w / h)
  }
  window.addEventListener('resize', resize)
  resize()
  const guard = new FpsGuard(quality.level)
  const startTime = 2.3
  let time = startTime
  let last = 0
  // Enter the scene already under way. Integrate the actual hull and spray
  // through the preceding trough so there is no burst of particles at startup.
  vessel.position.set(-57, 0, -9.12)
  events.update(0, vessel.position)
  for (let i = 6; i > 0; i--) ocean.sea.update(startTime - 0.6 - i * 0.18, 0.18)
  for (let i = 11; i >= 0; i--) {
    const t = startTime - i * 0.05
    ocean.sea.update(t, 0.05)
    vessel.step(0.05, ocean.sea, controls.helm)
    camera.update(vessel, ocean.sea, 0.05)
    spray.update(vessel, ocean.sea, camera.camera.position, t, 0.05)
  }
  camera.instant = reduced
  function watchFrames(real: number) {
    const verdict = guard.sample(real, !controls.paused)
    const lighter = lighterLevel(quality.level)
    if (verdict === 'suggest-lower' && lighter)
      toast.push({
        id: 'quality',
        kind: 'warn',
        text: t('quality.heavy', { to: t(`quality.${lighter}` as StringKey) }),
        duration: 12000,
        action: {
          label: t('quality.lower'),
          run: () => {
            store.set({ quality: lighter })
            dropUrlParam('quality')
            location.reload()
          },
        },
      })
    else if (verdict === 'shrink') {
      pixelBudget *= 0.85
      resize()
    }
  }
  // The phone ran out of graphics memory. Stop drawing and offer the lightest
  // level, which uses far less of it.
  let contextLost = false
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    contextLost = true
    canvas.style.visibility = 'hidden' // show the dark page, not the browser's broken-canvas picture
    sound.pause(true)
    toast.push({
      id: 'context',
      kind: 'warn',
      text: t('context.lost'),
      duration: 0,
      action: {
        label: t('context.reload'),
        run: () => {
          store.set({ quality: 'potato' })
          dropUrlParam('quality')
          location.reload()
        },
      },
    })
  })
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false
    canvas.style.visibility = ''
    sound.pause(controls.soundPaused)
    toast.dismiss('context')
  })
  let lastX = vessel.position.x
  let lastZ = vessel.position.z
  // Test hook: HUD fields held by the layout check (the cargo bar and the big-wave sign have no mission yet).
  let hudForce: { wave?: { rel: number; eta: number } | null; cargo?: number | null } = {}
  /** Hazards within radar range, so the radar does not get crowded. */
  function nearHazards(list: Hazard[]) {
    const out: { x: number; z: number }[] = []
    for (const h of list)
      if (Math.hypot(h.x - vessel.position.x, h.z - vessel.position.z) < 600 + gearOf(progress.upgrades).radarBonus) out.push(h)
    return out
  }
  /** The big wave coming for the boat, for the screen sign (only while a mission runs and under 6 s away). */
  function waveSample() {
    const wave = events.rogue
    const active = events.enabled && wave.amplitude > 40
    return { d: wave.offsetAt(vessel.position.x, vessel.position.z), active, bearing: Math.atan2(wave.nx, -wave.nz) }
  }
  function currentWave() {
    if (!session) return null
    const sample = waveSample()
    const eta = waveEta(sample, { heading: vessel.heading, speed: vessel.speed / speedScale })
    return eta !== null && eta <= warningSeconds
      ? { rel: wrapPi(sample.bearing - vessel.heading), eta }
      : null
  }
  // The navigation HUD, about ten times a second.
  function refreshHud() {
    const goal = reefGoal(session?.runner.viewFrom(vessel.position) ?? null)
    controls.refreshZoom(camera.zoomAvailable)
    showAction()
    // A two-line goal card and the mission button leave room for one toast, not two.
    // The census panel sits above the round buttons, in the toasts' way: one toast there too.
    // On a short phone the rudder, the big button and the gauges take the left side: one toast at a time.
    toast.limit(goal?.coord || session?.runner.action || censusView() || (controls.touchActive && innerHeight < 700) ? 1 : 2)
    const surviveSeconds = session?.def.objectives.reduce((a, o) => (o.type === 'survive' ? o.seconds : a), 0) ?? 0
    hudUi.update({
      boat: {
        x: vessel.position.x,
        z: vessel.position.z,
        heading: vessel.heading,
        speed: vessel.speed,
        throttle: vessel.throttle,
      },
      hull: session ? hull.value : null,
      gate: gateDemo ?? gateView(),
      boost: demoBoost ? { count: 2, label: t('power.mata-elang') } : storedPowers.length ? { count: storedPowers.length, label: t(`power.${storedPowers[0]}` as StringKey) } : null,
      goal,
      goals: [...(session?.runner.markers ?? []), ...reefMarkers()],
      remaining: session?.runner.remaining ?? null,
      surviveLeft: session && goal?.kind === 'survive' ? surviveSeconds - session.runner.elapsed : null,
      creature:
        events.enabled && events.whale.visibility > 0.3
          ? { x: events.whale.center.x, z: events.whale.center.z }
          : null,
      camera: camera.camera,
      radar: store.value.radar,
      blind: session?.runner.blind ?? false,
      goalArrow: session?.rules.showGoalArrow ?? true,
      sail:
        session?.sail?.view
          ? {
              rel: wrapPi(session.sail.wind.from - vessel.heading),
              zone: session.sail.view.zone,
              assist: session.rules.windAssist,
              trim: gearOf(progress.upgrades).deadTrim,
              mode: session.sail.power.mode,
              battery: session.sail.power.battery,
              charging: session.sail.power.charging,
            }
          : null,
      hazards: session
        ? [
            ...(session.hazards ? nearHazards(session.hazards.list) : []),
            ...(session.pheno ? session.pheno.field.active.filter((p) => p.kind !== 'fog') : []),
          ]
        : undefined,
      kits: session ? session.kits.filter((k) => !k.taken) : undefined,
      cargo: session?.cargo ? Math.round(session.cargo.value) : null,
      wave: currentWave(),
      ...hudForce,
      action: session?.runner.action ?? null,
      dive: {
        visible: flow.playing && diveAllowed(),
        action: dive.action,
        depth: dive.submerged && diveWorld ? depthMeters(diveWorld.y) : null,
        extra: dive.submerged && diveWorld ? diveSensors : null,
        floor: dive.submerged && diveWorld && Number.isFinite(diveGap()) ? Math.max(0, Math.round(diveGap())) : null,
        sonar: sonarAllowed(),
        photo: dive.submerged ? { on: photoMode, hint: t('photo.hint') } : null,
        life: dive.submerged && lifeInfo ? liveLife(lifeInfo) : null,
        census: censusView(),
      },
    })
  }
  const fogVeil = document.getElementById('fog-veil')!
  // Test hook: run the phenomena clock faster (the software renderer plays a mission slowly).
  let phenoSpeed = 1
  let fogShown = 0
  /** The first time a kind of phenomenon appears its info card is shown (a full card on Easy, a banner otherwise). */
  function natureCard(kind: NatureKind) {
    if (progress.nature.includes(kind)) return
    save(recordNature(progress, kind))
    const card = alamCards[kind]
    const title = t(`alam.${kind}.title` as StringKey)
    if (store.value.difficulty === 'mudah') {
      void quiz.showInfo({
        icon: card.icon,
        title,
        text: t(`alam.${kind}.text` as StringKey),
        fact: t(`alam.${kind}.fact` as StringKey),
        check: card.perluCekGuru,
      })
    } else toast.push({ id: 'alam-' + kind, kind: 'info', text: `${title}: ${t(`alam.${kind}.fact` as StringKey)}`, duration: 7000 })
  }
  // ── 12D10: the Explorer's Notebook cycle (observe, guess, test, conclude), for two phenomena ──
  const labMissions: Record<string, CycleKind> = { 'tembok-air': 'waterspout', 'sinyal-darurat': 'ship' }
  interface Lab {
    entry: Entry
    kind: CycleKind
    /** Phenomena clock at the first reading and at the next one. */
    t0: number
    next: number
    tested: boolean
  }
  let lab: Lab | null = null
  const labPoints = { observe: 10, guess: 10, right: 10 }
  /** Readings every 2 s from the first warning; the test comes after ~20 s of the phenomenon or when it ends. */
  function labStep(started: readonly string[], ended: readonly string[], now: number) {
    const s = session
    const kind = s ? labMissions[s.def.id] : undefined
    if (!s?.pheno || !kind) return
    if (!lab && started.includes(kind)) {
      lab = { entry: { ...newEntry(s.def.id, kind), windFrom: s.pheno.wind.from, windSpeed: s.pheno.wind.speed }, kind, t0: now, next: now, tested: false }
      void askPrediction(lab)
    }
    if (!lab || lab.tested) return
    const p = s.pheno.field.active.find((x) => x.kind === kind)
    if (p && now >= lab.next) {
      const t1 = Math.round((now - lab.t0) * 10) / 10
      lab.entry = { ...lab.entry, samples: [...lab.entry.samples, { t: t1, x: p.x, z: p.z, d: Math.hypot(vessel.position.x - p.x, vessel.position.z - p.z) }] }
      lab.next = now + 2
    }
    if (ended.includes(kind) || (p && now - lab.t0 >= 20 && lab.entry.samples.length >= 3)) testLab()
  }
  /** Duga: one tap on the compass rose, nothing judged yet. Skipped on Easy (and the student may pass). */
  async function askPrediction(l: Lab) {
    if (store.value.difficulty === 'mudah') return
    const dir = await quiz.predictDirection({ title: t('lab.predict.title'), question: t(`lab.predict.q.${l.kind}` as StringKey), help: t('lab.predict.help') })
    if (!dir || lab !== l || l.tested) return
    l.entry = predict(l.entry, dir)
    toast.push({ id: 'lab', kind: 'info', text: t('lab.guess', { dir: dirText(dir) }), duration: 3500 })
  }
  /** Uji: compare the guess with what the model really did, mark it in the notebook, and score the curiosity (never the miss). */
  function testLab() {
    const l = lab
    if (!l || l.tested || !session) return
    l.tested = true
    const e = judge(l.entry)
    l.entry = e
    save({ ...progress, notebook: record(progress.notebook, e) })
    if (e.actual === null) return
    const points = labPoints.observe + (e.prediction ? labPoints.guess : 0) + (e.result === 'benar' ? labPoints.right : 0)
    session.runner.addBonus(points)
    if (e.result === 'benar') toast.push({ id: 'lab', kind: 'ok', text: t('lab.right', { dir: dirText(e.actual), n: points }), duration: 5000 })
    else if (e.result === 'salah') toast.push({ id: 'lab', kind: 'info', text: t('lab.wrong', { dir: dirText(e.actual), n: points }), duration: 7000 })
    else toast.push({ id: 'lab', kind: 'info', text: t('lab.saved', { n: points }), duration: 4000 })
  }
  /** Simpulkan: at the end of a won mission, pick the conclusion the student's own data supports. */
  async function concludeLab() {
    const l = lab
    if (!l) return
    testLab()
    const q = conclusionQuestion(l.entry)
    if (!q) return
    const outcome = await quiz.ask(new QuizSession([q]), q.id)
    const e = conclude(l.entry, q.pilihan[0], outcome.firstTry)
    l.entry = e
    save({ ...progress, notebook: amend(progress.notebook, e) })
    toast.push({ id: 'lab', kind: 'ok', text: t('lab.concluded'), duration: 3000 })
  }
  /** Waterspouts, whirlpools, currents, fog, litter, floats, ships and pumice (12C2). */
  /** 12F: a hard slam spoils fragile cargo (at most once every 0.6 s, like the hull's vibration). */
  function cargoStep() {
    const c = session?.cargo
    if (!session || !c || vessel.slam <= slamLimit || time - session.lastSlamAt < 0.6) return
    session.lastSlamAt = time
    const lost = c.hit(vessel.slam)
    if (lost > 0) toast.push({ id: 'cargo', kind: 'warn', text: t('cargo.spoiled', { n: Math.round(c.value) }), duration: 2500 })
  }
  /** 12F: record this run and move the ghost ship along its path. */
  function ghostStep(dt: number) {
    const g = session?.ghost
    if (!session || !g) return
    g.recorder.push(dt, vessel.position.x, vessel.position.z)
    const o = session.runner.start
    const at = ghostAt(g.track, session.runner.elapsed)
    const ahead = ghostAt(g.track, session.runner.elapsed + 1)
    const heading = Math.atan2(ahead.x - at.x, -(ahead.z - at.z))
    missionWorld.moveGhost(o.x + at.x, o.z + at.z, Number.isFinite(heading) && !(ahead.x === at.x && ahead.z === at.z) ? heading : o.heading, ocean.sea)
  }
  function phenomenaStep(dt: number) {
    const ph = session?.pheno
    if (!session || !ph) return
    const sail = session.sail
    ph.jam = Math.max(0, ph.jam - dt)
    ph.hold = Math.max(0, ph.hold - dt)
    ph.sailPen = Math.max(0, ph.sailPen - dt)
    const r = ph.field.update(
      dt * phenoSpeed,
      session.runner.elapsed * phenoSpeed,
      { x: vessel.position.x, z: vessel.position.z, speed: vessel.speed / speedScale, heading: vessel.heading, engine: sail?.power.mode === 'engine' },
      session.rules,
    )
    vessel.position.x += r.effect.push.x * dt
    vessel.position.z += r.effect.push.z * dt
    vessel.heading += r.effect.spin * dt
    if (r.effect.damage > 0) hull.hit(r.effect.damage * dt)
    // A whirlpool shakes the cargo as it shakes the boat.
    if (session.cargo && Math.abs(r.effect.spin) > 0.05) session.cargo.lose(5 * dt)
    vessel.slowdown = Math.max(vessel.slowdown, r.effect.slow, sail?.power.mode === 'engine' ? 1 - r.effect.engine : 0)
    if (ph.hold > 0) vessel.bump(0, 0)
    if (ph.jam > 0 && sail?.power.mode === 'engine') sail.power.setMode('sail')
    for (const kind of r.started) {
      sound.cue(kind === 'ship' ? 'horn' : 'rumble')
      toast.push({ id: 'pheno-' + kind, kind: 'warn', text: t(`alam.${kind}.warn` as StringKey), duration: 5000 })
      natureCard(kind)
    }
    labStep(r.started, r.ended, session.runner.elapsed * phenoSpeed)
    for (const shot of r.shots) {
      switch (shot.type) {
        case 'fling':
          vessel.position.x += shot.x
          vessel.position.z += shot.z
          vessel.speed = 0
          sound.cue('bump')
          toast.push({ id: 'pheno-hit', kind: 'warn', text: t('pheno.caught'), duration: 4000 })
          break
        case 'hit':
          hull.hit(shot.damage)
          session.cargo?.lose(20)
          if (shot.from === 'ship') toast.push({ id: 'pheno-ship', kind: 'warn', text: t('pheno.ship'), duration: 3000 })
          break
        case 'sail':
          ph.sailPen = shot.seconds
          ph.sailFactor = shot.factor
          break
        case 'jam':
          ph.jam = shot.seconds
          toast.push({ id: 'pheno-jam', kind: 'warn', text: t('pheno.jam'), duration: 3500 })
          break
        case 'tangle':
          ph.hold = shot.seconds
          session.runner.addBonus(shot.points)
          toast.push({ id: 'pheno-tangle', kind: 'warn', text: t('pheno.tangle'), duration: 3500 })
          break
        case 'collect':
          session.runner.addBonus(shot.points)
          session.runner.addCollected(1)
          sound.cue('checkpoint')
          toast.push({ id: 'pheno-collect', kind: 'ok', text: t('pheno.collect'), duration: 3000 })
          break
        default:
          break
      }
    }
    const fog = Math.round(fogAmount(r.effect.visibility) * 60) / 100
    if (fog !== fogShown) {
      fogShown = fog
      fogVeil.style.opacity = String(fog)
    }
  }
  /** 12D4: a bottle the boat reaches opens a short question; right = a Knowledge Card in the journal, wrong = the bottle is lost. */
  function bottleStep() {
    const s = session
    if (!s || !s.bottles.length || gateRun || strait || controls.quizOpen) return
    const i = reachedBottle(s.bottles, vessel.position)
    if (i < 0) return
    const topic = s.def.bottles?.topic ?? ''
    const soal = fromPool(topic)
    if (!soal) return
    s.bottles[i].state = 'open'
    missionWorld.hideBottle(i)
    sound.cue('checkpoint')
    toast.push({ id: 'bottle', kind: 'info', text: t('bottle.found'), duration: 2800 })
    usedQuestions.add(soal.id)
    void askQuestion(soal.id).then((outcome) => {
      afterAnswer(outcome)
      if (session !== s) return
      const right = outcome.firstTry
      settleBottle(s.bottles, i, right)
      if (right) {
        save(addCoins(addJournal(progress, cardKey(soal.id)), bottleCoins))
        s.runner.addCollected(1)
        toast.push({ id: 'bottle', kind: 'ok', text: t('bottle.won', { won: bottlesWon(s.bottles), total: s.bottles.length, coins: bottleCoins }), duration: 5000 })
      } else {
        toast.push({ id: 'bottle', kind: 'warn', text: t('bottle.lost'), duration: 5000 })
      }
    })
  }
  /** What the journal shows for one entry: a Knowledge Card shows the explanation of its question. */
  function journalLine(key: string): string {
    const id = cardQuestion(key)
    if (id === null) return t(`journal.${key}` as StringKey)
    const soal = allQuestions.find((q) => q.id === id)
    return t('journal.kartu', { text: soal ? soal.pembahasan : id })
  }
  /** Reefs, rocks, shoals and repair kits (12C): what the boat feels each step. */
  function hazardStep(dt: number) {
    if (!session) return
    vessel.speedLimit = null
    vessel.slowdown = 0
    if (session.hazards) {
      const c = session.hazards.tracker.step(
        dt,
        { x: vessel.position.x, z: vessel.position.z, heading: vessel.heading },
        vessel.speed,
        session.rules,
      )
      if (c.speedCap !== null) vessel.speedLimit = c.speedCap
      vessel.slowdown = c.slow
      if (c.stop && c.push) vessel.bump(c.push.x, c.push.z)
      if (c.damage > 0) hull.hit(c.damage)
      const kind = c.hazard?.kind ?? null
      if (kind && (kind !== session.lastHazard || time - session.lastHazardAt > 6)) {
        if (kind === 'rock') {
          sound.cue('bump')
          navigator.vibrate?.(60)
        }
        toast.push({ id: 'hazard', kind: kind === 'shoal' ? 'info' : 'warn', text: t(`hazard.${kind}` as StringKey), duration: 3000 })
        session.lastHazardAt = time
      }
      session.lastHazard = kind
    }
    if (session.kits.length) {
      const gained = pickKits(session.kits, vessel.position)
      if (gained > 0) {
        const room = 100 - hull.value
        hull.heal(gained)
        session.runner.addCollected(gained / repairKitAmount)
        sound.cue('checkpoint')
        toast.push({ id: 'kit', kind: 'ok', text: room > 0 ? t('kit.pick', { n: Math.round(Math.min(room, gained)) }) : t('kit.full'), duration: 2800 })
      }
    }
  }
  // Everything the mission and the journal need once per simulated step.
  function playStep(dt: number, underwater = false) {
    const wave = events.rogue
    sinceHud += dt
    if (vessel.slam > 0.8 && time - lastVibrate > 0.6 && store.value.vibrate) {
      lastVibrate = time
      navigator.vibrate?.(30)
    }
    if (sinceHud >= 0.1) {
      sinceHud = 0
      refreshHud()
    }
    storm.auto = !session?.runner.quietSky
    if (session && underwater) {
      const found = session.runner.update(dt, {
        x: vessel.position.x,
        z: vessel.position.z,
        speed: 0,
        heading: vessel.heading,
        hull: hull.value,
        rogue: { bearing: 0, d: 1e9, active: false },
        whaleDistance: diveWorld ? whaleDistance(diveWorld) : null,
        lifeFound: runIdentified.size,
        plotsDone: plotsDone(censusTable),
        depth: diveWorld ? depthMeters(diveWorld.y) : 0,
        inRiver: diveSensors?.river ?? false,
        profile: session.def.sonar ? profileStats(sonarLog.points) : undefined,
      })
      for (const event of found) handle(event)
      return
    }
    if (underwater) return
    if (session) {
      const crest = events.enabled && wave.amplitude > 40
      const d = wave.offsetAt(vessel.position.x, vessel.position.z)
      hull.update(
        dt,
        {
          slam: vessel.slam,
          roll: vessel.roll,
          speed: vessel.speed,
          crest: crest && Math.abs(d) < 60,
        },
        session.rules,
      )
      hazardStep(dt)
      phenomenaStep(dt)
      cargoStep()
      ghostStep(dt)
      gateStep(dt)
      powerStep(dt)
      bottleStep()
      const sample = waveSample()
      for (const w of session.waveWatch.update(dt, sample, { heading: vessel.heading, speed: vessel.speed / speedScale })) {
        if (w.type === 'warning') {
          sound.cue('rumble')
          const side = Math.abs(w.rel) < Math.PI / 4 ? 'front' : Math.abs(w.rel) > (3 * Math.PI) / 4 ? 'back' : w.rel > 0 ? 'right' : 'left'
          toast.push({ id: 'wave-warn', kind: 'warn', text: t('wave.warn.toast', { side: t(`side.${side}` as StringKey), s: Math.ceil(w.eta) }), duration: 3500 })
        } else if (w.into) {
          session.runner.addBonus(throughBonus)
          toast.push({ id: 'wave-through', kind: 'ok', text: t('wave.through', { n: throughBonus }), duration: 2600 })
          sound.cue('checkpoint')
        }
      }
      const found = session.runner.update(dt, {
        x: vessel.position.x,
        z: vessel.position.z,
        speed: vessel.speed,
        heading: vessel.heading,
        hull: hull.value,
        rogue: { bearing: Math.atan2(wave.nx, -wave.nz), d, active: crest },
        cargo: session.cargo?.value,
        profile: session.def.sonar ? profileStats(sonarLog.points) : undefined,
      })
      for (const event of found) handle(event)
      if (hull.value < 25 && hull.value > 0) sound.cue('warn')
      return
    }
    // Free roam: distance and discoveries for the journal.
    freeMeters += Math.hypot(vessel.position.x - lastX, vessel.position.z - lastZ)
    if (events.enabled) {
      const seen: [string, boolean][] = [
        ['whale', events.whale.visibility > 0.6],
        ['jellyfish', events.jellyfish.visibility > 0.6],
        ['abyss', events.abyss.visibility > 0.6],
        ['rogue', wave.amplitude > 90 && Math.abs(wave.offsetAt(vessel.position.x, vessel.position.z)) < 150],
      ]
      for (const [key, hit] of seen)
        if (hit && !progress.journal.includes(key)) {
          save(addJournal(progress, key))
          toast.push({ id: 'journal', kind: 'ok', text: t('journal.new', { entry: t(`journal.${key}` as StringKey) }), duration: 4500 })
        }
    }
  }
  function tick(ms: number) {
    const first = last === 0
    // Light levels draw at most `frameCap` frames per second.
    if (!first && (contextLost || skipFrame(ms - last, quality.frameCap))) {
      requestAnimationFrame(tick)
      return
    }
    const delta = first ? 1 / 60 : Math.max(0, Math.min(0.067, (ms - last) * 0.001))
    const real = (ms - last) * 0.001
    last = ms
    controls.poll()
    controls.setDriveMode(dive.submerged ? 'dive' : session?.sail?.power.mode === 'sail' ? 'sail' : 'engine')
    if (first || controls.needsDraw) {
      fpsMeter.frame(ms)
      if (!first) watchFrames(real)
      const dt = controls.paused ? 0 : delta
      dive.update(dt)
      boat.setDive(diveHold ?? dive.amount)
      const under = dive.submerged
      if (under !== wasUnder) {
        wasUnder = under
        if (under) enterDeep()
        else leaveDeep()
      }
      if (under && diveWorld && deep) {
        // Under water the surface sea, spray and post-processing are skipped altogether.
        time += dt
        world.uTime.value = time
        if (dt > 0) {
          stepUnder(dt)
          if (flow.playing) playStep(dt, true)
        }
        if (diveWorld) {
          deep.place(diveWorld, controls.helm, dt)
          diveCam.update(dt, diveGap())
          deep.render(renderer, diveWorld, photoMode, diveCam.pose(diveWorld, worldDepth))
          developPhoto()
        }
        requestAnimationFrame(tick)
        return
      }
      // The Strait Guard calls big waves, so the sea may carry them even in a mission without encounters.
      const wantEncounters = (session ? session.def.encounters : controls.encounters) || strait !== null
      if (calmHold !== null) weather.snap(calmHold)
      else weather.target = Math.min(1, wantedCalm({ mission: session?.def ?? null, setting: store.value.weather, stormOver }) + (strait ? stormBack(strait.right, strait.total) * 0.8 : 0))
      weather.update(delta)
      world.uCalm.value = weather.value
      storm.calm = !weather.lightningAllowed
      sound.setCalm(weather.value)
      starfield.update(skyClock ?? time - startTime, weather.value, renderer.getPixelRatio())
      const changed = wantEncounters !== events.enabled
      if (first || dt > 0 || changed) {
        time += dt
        world.uTime.value = time
        const hadWave = ocean.sea.rogue.amplitude > 0
        if (changed) events.setEnabled(wantEncounters)
        events.update(time - startTime, vessel.position)
        if (changed && (hadWave || ocean.sea.rogue.amplitude > 0)) spray.resetSurface()
        if (first || dt > 0) {
          ocean.sea.update(time, dt)
          vessel.step(dt, ocean.sea, controls.sample(), driveStep(dt))
          if (flow.playing) playStep(dt)
          lastX = vessel.position.x
          lastZ = vessel.position.z
        } else {
          // Rebase a paused hull without advancing the clock or helm.
          vessel.followWave(ocean.sea)
        }
        boat.update(vessel, time, renderer)
        placeLights(world, vessel, boat.design)
        const view = session?.runner.viewFrom(vessel.position)
        if (session?.pheno) missionWorld.updatePhenomena(session.pheno.field.active, ocean.sea, time, dt)
        missionWorld.update(
          time,
          dt,
          ocean.sea,
          view && view.distance !== null ? { x: view.x, z: view.z, radius: view.radius } : null,
        )
        post.damage.value = session ? damageLevel(hull.value, time) : 0
        ocean.upload(renderer, vessel, time)
        world.uStorm.value = ocean.sea.surge
      }
      const lookAt = flow.playing && (focusHeld || controls.isHeld('KeyT')) ? session?.runner.viewFrom(vessel.position)?.bearing : null
      camera.focus(lookAt ?? null)
      camera.update(vessel, ocean.sea, delta)
      const thunder = storm.update(
        time - startTime,
        camera.camera.position,
        vessel.position,
        events.enabled,
      )
      if (dt > 0) {
        spray.update(vessel, ocean.sea, camera.camera.position, time, dt)
        sound.update(
          time,
          vessel,
          ocean.sea.surge,
          thunder,
          camera.camera,
          storm.mesh.position,
          events,
          storm.pressure,
        )
      }
      depth.render(renderer, camera.camera, events, storm.reveal)
      post.render(scene, camera.camera, dt)
      if (frameGrab) {
        const take = frameGrab
        frameGrab = null
        take(canvas)
      }
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame((ms) => {
    try {
      tick(ms)
      reveal()
    } catch (error) {
      showError(error)
    }
  })
}
launch().catch(showError)
