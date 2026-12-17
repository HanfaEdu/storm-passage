import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Hull } from '../src/game/hull.ts'
import { defaultDifficulty, difficulties, isDifficulty, rulesFor } from '../src/game/difficulty.ts'
import { defaults, sanitize } from '../src/game/settings.ts'

test('Three levels, Mudah is the default and the friendliest', () => {
  assert.deepEqual(difficulties, ['mudah', 'normal', 'sulit'])
  assert.equal(defaultDifficulty, 'mudah')
  assert.equal(defaults.difficulty, 'mudah')
  assert.ok(isDifficulty('sulit'))
  assert.ok(!isDifficulty('gila'))
  assert.ok(!isDifficulty(undefined))
})

test('Rules follow the Fase 12 table', () => {
  const mudah = rulesFor('mudah')
  const normal = rulesFor('normal')
  const sulit = rulesFor('sulit')
  assert.deepEqual([mudah.hullDamage, normal.hullDamage, sulit.hullDamage], [0.6, 1, 1.4])
  assert.deepEqual([mudah.autoRepair, normal.autoRepair, sulit.autoRepair], [true, false, false])
  assert.deepEqual([mudah.windAssist, normal.windAssist, sulit.windAssist], [1, 0.5, 0])
  assert.deepEqual([mudah.quizTimer, normal.quizTimer, sulit.quizTimer], [null, 20, 12])
  assert.deepEqual([mudah.hazardDensity, normal.hazardDensity, sulit.hazardDensity], [0.6, 1, 1.3])
  assert.deepEqual([mudah.showGoalArrow, normal.showGoalArrow, sulit.showGoalArrow], [true, true, false])
  assert.deepEqual([mudah.scoreMultiplier, normal.scoreMultiplier, sulit.scoreMultiplier], [1, 1.25, 1.5])
  for (const d of difficulties) assert.equal(rulesFor(d).checkpoints, true)
  assert.equal(sulit.maxCheckpoints, 1)
  assert.ok(mudah.maxCheckpoints > 1 && normal.maxCheckpoints > 1)
})

test('rulesFor falls back to Mudah for an unknown name', () => {
  assert.deepEqual(rulesFor('apa-saja'), rulesFor('mudah'))
})

test('Settings keep a valid difficulty and replace a bad one', () => {
  assert.equal(sanitize({ difficulty: 'sulit' }).difficulty, 'sulit')
  assert.equal(sanitize({ difficulty: 'impossible' }).difficulty, 'mudah')
  assert.equal(sanitize({}).difficulty, 'mudah')
  assert.equal(sanitize(null).difficulty, 'mudah')
})

const slam = { slam: 0.6, roll: 0, speed: 8, crest: false }
const calm = { slam: 0, roll: 0, speed: 1, crest: false }

test('Hull damage is scaled by the difficulty', () => {
  const lost = (d) => {
    const hull = new Hull()
    hull.update(1, slam, rulesFor(d))
    return 100 - hull.value
  }
  const base = lost('normal')
  assert.ok(base > 0)
  assert.ok(Math.abs(lost('mudah') - base * 0.6) < 1e-9)
  assert.ok(Math.abs(lost('sulit') - base * 1.4) < 1e-9)
})

test('Without rules the hull behaves as before (full damage, repairs itself)', () => {
  const a = new Hull()
  const b = new Hull()
  a.update(1, slam)
  b.update(1, slam, { hullDamage: 1, autoRepair: true })
  assert.equal(a.value, b.value)
})

test('Normal and Sulit do not repair on their own; Mudah does', () => {
  const after = (d) => {
    const hull = new Hull()
    hull.update(1, slam, rulesFor(d))
    const worn = hull.value
    for (let i = 0; i < 200; i++) hull.update(0.1, calm, rulesFor(d)) // 20 s of calm
    return [worn, hull.value]
  }
  const [mw, mv] = after('mudah')
  assert.ok(mv > mw, 'Mudah repairs slowly')
  for (const d of ['normal', 'sulit']) {
    const [w, v] = after(d)
    assert.equal(v, w, `${d} stays worn`)
  }
})

test('A repair never takes the hull above 100 and never revives a broken one', () => {
  const hull = new Hull()
  for (let i = 0; i < 100; i++) hull.update(0.5, calm, rulesFor('mudah'))
  assert.equal(hull.value, 100)
  hull.value = 0
  assert.ok(hull.broken)
})

test('Hull.restore sets a value between 0 and 100', () => {
  const hull = new Hull()
  hull.restore(42)
  assert.equal(hull.value, 42)
  hull.restore(900)
  assert.equal(hull.value, 100)
  hull.restore(-5)
  assert.equal(hull.value, 0)
  hull.restore(NaN)
  assert.equal(hull.value, 100)
})
