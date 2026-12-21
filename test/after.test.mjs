import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { emptyProgress, sanitizeProgress, migrateProgress, loadProgress, progressKey, recordResult } from '../src/game/progress.ts'
import {
  emptyAfter, sanitizeAfter, recordDaily, recordRemix, recordExpert, recordPractice, addGenRight, daysSailed, maxDays, isDateSeed,
} from '../src/game/after-state.ts'
import {
  afterOpen, resolveMission, practiceMission, practiceOf, practiceId, practiceConcepts, practiceKonsep, expertMission, expertId, expertOf,
  baseIdOf, collection, expertBadges, remixStars, distinctAnswered,
} from '../src/game/after.ts'
import { missions } from '../src/game/missions.ts'
import { chapters, campaignOrder, legacyOrder } from '../src/game/campaign.ts'
import { dailyMission } from '../src/game/daily.ts'
import { remixMission } from '../src/game/remix.ts'
import { play } from '../scripts/bot.mjs'

const dir = new URL('../src/edu/soal/', import.meta.url)
const topics = readdirSync(dir).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(readFileSync(new URL(n, dir), 'utf8')))

const finished = (ids) => Object.fromEntries(ids.map((id) => [id, { stars: 1, time: 100 }]))

test('13E state: an old save has no `after` and reads as empty; the campaign progress is untouched', () => {
  const old = { unlocked: 7, best: finished(['lepas-tambat']), journal: ['a'], distance: 12, edu: {}, nature: [], biota: {}, bestCombo: 2 }
  const p = sanitizeProgress(old)
  assert.deepEqual(p.after, emptyAfter())
  assert.equal(p.unlocked, 7)
  assert.equal(p.best['lepas-tambat'].stars, 1)
  assert.deepEqual(emptyProgress().after, emptyAfter())
  const text = JSON.stringify(old)
  assert.deepEqual(loadProgress((k) => (k === progressKey ? text : null)).after, emptyAfter())
})

test('13E state: broken `after` data is dropped, good data survives a round trip', () => {
  for (const junk of [null, 5, 'x', [], { daily: 5, remix: [], expert: 'x', practice: null, genRight: 'a' }, { daily: { '2026': { stars: 3, time: 1 }, '20260101': { stars: 'x' } } }])
    assert.deepEqual(sanitizeAfter(junk), emptyAfter())
  let a = emptyAfter()
  a = recordDaily(a, '20261221', { stars: 2, time: 200, score: 1500 })
  a = recordRemix(a, 'lepas-tambat', { stars: 3, time: 90, score: 2000 })
  a = recordExpert(a, 'lepas-tambat', { stars: 1, time: 100 })
  a = recordPractice(a, 'dasarlaut', 7, 10)
  a = addGenRight(a)
  assert.deepEqual(sanitizeAfter(JSON.parse(JSON.stringify(a))), a)
  const p = { ...emptyProgress(), after: a }
  assert.deepEqual(sanitizeProgress(JSON.parse(JSON.stringify(p))).after, a)
  // Out-of-range numbers are clamped.
  const clamped = sanitizeAfter({ remix: { x: { stars: 9, time: -4, score: -1, runs: 0 } }, practice: { t: { best: 50, last: -3, total: 10, rounds: 2 } }, genRight: -5 })
  assert.equal(clamped.remix.x.stars, 3)
  assert.equal(clamped.remix.x.time, 0)
  assert.equal(clamped.practice.t.best, 10)
  assert.equal(clamped.practice.t.last, 0)
  assert.equal(clamped.genRight, 0)
})

test('13E state: migrateProgress and recordResult keep `after`; remix and daily records never enter `best`', () => {
  const a = recordDaily(emptyAfter(), '20261221', { stars: 1, time: 10, score: 1 })
  const p = { ...emptyProgress(), after: a }
  const m = migrateProgress(p, campaignOrder.map((id, i) => ({ id, unlocks: i + 1 })), undefined, legacyOrder)
  assert.deepEqual(m.after, a)
  const r = recordResult(p, 'lepas-tambat', 1, 3, 50)
  assert.deepEqual(r.after, a)
  assert.deepEqual(Object.keys(r.best), ['lepas-tambat'])
})

test('13E state: the daily record keeps the best run of a day, the newest 90 days, and only real dates', () => {
  let a = emptyAfter()
  a = recordDaily(a, '20261221', { stars: 2, time: 200, score: 1500 })
  a = recordDaily(a, '20261221', { stars: 1, time: 100, score: 3000 })
  assert.equal(a.daily['20261221'].stars, 2, 'fewer stars never replaces')
  a = recordDaily(a, '20261221', { stars: 2, time: 150, score: 1600 })
  assert.equal(a.daily['20261221'].score, 1600)
  assert.equal(recordDaily(a, 'harian', { stars: 3, time: 1, score: 1 }), a)
  assert.ok(isDateSeed('20261221') && !isDateSeed('2026122') && !isDateSeed('abcdefgh'))
  for (let i = 0; i < maxDays + 20; i++) a = recordDaily(a, String(20260101 + i), { stars: 1, time: 1, score: 1 })
  assert.equal(Object.keys(a.daily).length, maxDays)
  assert.equal(daysSailed(a), maxDays)
  assert.ok(!a.daily['20260101'], 'the oldest day went first')
})

test('13E state: remix stars are kept apart (best of runs, counted runs); practice keeps the best and the last round', () => {
  let a = recordRemix(emptyAfter(), 'jalur-suar', { stars: 2, time: 300, score: 1000 })
  a = recordRemix(a, 'jalur-suar', { stars: 1, time: 100, score: 4000 })
  assert.equal(a.remix['jalur-suar'].stars, 2)
  assert.equal(a.remix['jalur-suar'].runs, 2)
  assert.equal(remixStars({ after: a }), 2)
  let b = recordPractice(emptyAfter(), 'petir', 8, 10)
  b = recordPractice(b, 'petir', 5, 10)
  assert.deepEqual(b.practice.petir, { best: 8, last: 5, total: 10, rounds: 2 })
  assert.equal(recordPractice(b, 'petir', 5, 0), b)
})

test('13E open: the new modes wait for the whole of chapter 4, and `?guru=1` opens them', () => {
  const last = chapters[chapters.length - 1].missions
  assert.deepEqual(last, ['peta-gema', 'sungai-dasar', 'turun-ke-palung'])
  assert.equal(afterOpen(emptyProgress()), false)
  assert.equal(afterOpen(emptyProgress(), true), true)
  assert.equal(afterOpen({ best: finished(campaignOrder.slice(0, -1)) }), false, 'one mission short')
  assert.equal(afterOpen({ best: finished(last) }), true)
  assert.equal(afterOpen({ best: finished(campaignOrder) }), true)
  // A save from before the chapters, with the old missions done, does not open it by accident.
  assert.equal(afterOpen({ best: finished(legacyOrder) }), false)
})

test('13E resolve: every kind of id gives a mission; unknown ones do not', () => {
  for (const m of missions) assert.equal(resolveMission(m.id), m)
  assert.deepEqual(resolveMission('harian-20261221'), dailyMission(20261221))
  assert.deepEqual(resolveMission('remix-jalur-suar-5'), remixMission(missions.find((m) => m.id === 'jalur-suar'), 5))
  assert.deepEqual(resolveMission(practiceId('dasarlaut', 3)), practiceMission('dasarlaut', 3))
  assert.deepEqual(resolveMission(expertId('peta-gema')), expertMission(missions.find((m) => m.id === 'peta-gema')))
  for (const bad of ['', 'x', 'harian-1', 'remix-x-1', 'latihan-1', 'ahli-nope']) assert.equal(resolveMission(bad), undefined, bad)
  assert.equal(expertOf('ahli-peta-gema'), 'peta-gema')
  assert.equal(expertOf('peta-gema'), null)
  assert.deepEqual(practiceOf('latihan-dasarlaut-3'), { topic: 'dasarlaut', seed: 3 })
})

test('13E resolve: base ids for the result (campaign, remix, expert) and none for daily and practice', () => {
  const m = missions[0]
  assert.equal(baseIdOf(m), m.id)
  assert.equal(baseIdOf(remixMission(m, 1)), m.id)
  assert.equal(baseIdOf(expertMission(m)), m.id)
  assert.equal(baseIdOf(dailyMission(20260101)), null)
  assert.equal(baseIdOf(practiceMission('petir', 1)), null)
})

test('13E practice: ten buoys with a question each, calm sea, nothing that can fail the run', () => {
  const m = practiceMission('dasarlaut', 4)
  assert.equal(m.objectives.filter((o) => o.type === 'gate-quiz').length, 10)
  assert.equal(m.objectives.filter((o) => o.type === 'reach').length, 10)
  assert.ok(m.objectives.filter((o) => o.type === 'gate-quiz').every((o) => o.pool === 'dasarlaut' && !o.id))
  assert.ok(m.calm && !m.wind && !m.timer && !m.hazards && !m.hazardField && !m.encounters && !m.phenomena && !m.stormier)
  assert.deepEqual(practiceMission('dasarlaut', 4), m)
  const out = play(m, 'sulit', 'pemula')
  assert.ok(out.ok, `${out.reason}`)
  assert.ok(out.hull >= 99, 'the hull stays whole')
  assert.ok(out.time <= m.par)
})

test('13E practice: ideas with a generator come first, then the rest, and the list goes round', () => {
  const dasar = topics.find((t) => t.topik === 'dasarlaut')
  const concepts = practiceConcepts(dasar.soal)
  assert.ok(concepts.length >= 4)
  const kecepatan = practiceConcepts(topics.find((t) => t.topik === 'kecepatan').soal)
  assert.ok(kecepatan[0].startsWith('kecepatan'), kecepatan.join())
  assert.deepEqual(practiceConcepts([]), [])
  assert.equal(practiceKonsep([], 3), undefined)
  assert.equal(practiceKonsep(['a', 'b'], 0), 'a')
  assert.equal(practiceKonsep(['a', 'b'], 3), 'b')
  // Topics with generators: the generated ideas lead.
  const withGen = practiceConcepts(topics.find((t) => t.topik === 'petir').soal)
  assert.ok(withGen.length >= 1)
})

test('13E expert: the same mission under its own id', () => {
  for (const m of missions) {
    const e = expertMission(m)
    assert.equal(e.id, `ahli-${m.id}`)
    assert.deepEqual(e.objectives, m.objectives)
    assert.equal(e.number, m.number)
    assert.deepEqual(e.variant, { kind: 'expert', base: m.id })
  }
})

test('13E badges: 100 questions, 20 generated rights, 7 days; Nakhoda Ahli per chapter', () => {
  const p = emptyProgress()
  assert.deepEqual(collection(p).map((b) => [b.id, b.n, b.of, b.have]), [['penjelajah-soal', 0, 100, false], ['ahli-hitung', 0, 20, false], ['tujuh-hari', 0, 7, false]])
  const edu = {}
  for (let i = 0; i < 99; i++) edu[`soal-${i}`] = { tries: 1, firstTry: true }
  edu['gen-sonar-7'] = { tries: 1, firstTry: true }
  edu['lapangan-angin-1'] = { tries: 1, firstTry: true }
  assert.equal(distinctAnswered(edu), 99, 'generated and field questions do not count as different questions')
  assert.equal(collection({ edu, after: emptyAfter() })[0].have, false)
  edu['soal-99'] = { tries: 2, firstTry: false }
  assert.equal(collection({ edu, after: emptyAfter() })[0].have, true)
  let a = emptyAfter()
  for (let i = 0; i < 20; i++) a = addGenRight(a)
  assert.equal(collection({ edu: {}, after: a })[1].have, true)
  // Seven days, not necessarily in a row.
  for (const d of ['20260103', '20260105', '20260112', '20260120', '20260121', '20260301']) a = recordDaily(a, d, { stars: 1, time: 1, score: 1 })
  assert.equal(collection({ edu: {}, after: a })[2].have, false)
  a = recordDaily(a, '20260909', { stars: 1, time: 1, score: 1 })
  assert.equal(collection({ edu: {}, after: a })[2].have, true)
  const b = expertBadges({ after: emptyAfter() })
  assert.deepEqual(b.map((x) => [x.chapter, x.n, x.of, x.have]), [['belajar', 0, 4, false], ['hidup', 0, 5, false], ['pulang', 0, 4, false], ['dasar', 0, 3, false]])
  let e = emptyAfter()
  for (const id of chapters[3].missions) e = recordExpert(e, id, { stars: 1, time: 50 })
  assert.equal(expertBadges({ after: e })[3].have, true)
  assert.equal(expertBadges({ after: e })[0].have, false)
})

test('13E flow: the After the Voyage page opens from the menu, launches a mission and goes back', async () => {
  const { Flow } = await import('../src/game/flow.ts')
  const flow = new Flow()
  flow.openAfter()
  assert.equal(flow.screen, 'after')
  assert.ok(flow.atMenu)
  flow.back()
  assert.equal(flow.screen, 'menu')
  flow.openAfter()
  flow.launch('harian-20261221')
  assert.equal(flow.screen, 'playing')
  assert.equal(flow.missionId, 'harian-20261221')
  assert.equal(flow.mode, 'mission')
  // Not from a mission list or a pause.
  const other = new Flow()
  other.openMissions()
  other.openAfter()
  assert.equal(other.screen, 'missions')
})

test('13E expert timer: running out of time counts as one miss, so the answer is no longer right on the first try', async () => {
  const { QuizSession } = await import('../src/edu/quiz.ts')
  const soal = { id: 't-1', tanya: 'Berapa 1+1?', pilihan: ['1', '2', '3'], benar: 1, tingkat: 3, petunjuk: 'Hitung.', pembahasan: 'Dua.' }
  const session = new QuizSession([soal], () => 0.5)
  const asked = session.ask('t-1')
  const miss = session.miss()
  assert.equal(miss.verdict, 'salah')
  assert.equal(miss.done, false)
  assert.equal(miss.petunjuk, 'Hitung.')
  assert.equal(session.lastOutcome, null, 'the question is still open')
  assert.equal(session.answer(asked.correct).verdict, 'benar')
  assert.deepEqual(session.lastOutcome, { id: 't-1', attempts: 2, firstTry: false })
  assert.throws(() => session.miss(), /no open question/)
})

test('13E expert: the hard level, and the answer timer of that level is a real number of seconds', async () => {
  const { rulesFor } = await import('../src/game/difficulty.ts')
  assert.equal(rulesFor('sulit').quizTimer, 12)
  assert.equal(rulesFor('sulit').showGoalArrow, false)
  assert.equal(rulesFor('sulit').windAssist, 0)
})
