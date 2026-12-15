import test from 'node:test'
import assert from 'node:assert/strict'
import { cues, CueGate, cueDuration, warnGap } from '../src/game/cues.ts'
import { damageLevel } from '../src/game/hull.ts'
import { shakeNoise, shakeAmount } from '../src/simulation/cameras.ts'

test('every cue has notes with sane values', () => {
  for (const [name, notes] of Object.entries(cues)) {
    assert.ok(notes.length > 0, name)
    for (const n of notes) {
      assert.ok(n.from > 20 && n.to > 20 && n.from < 4000 && n.to < 4000, name)
      assert.ok(n.length > 0 && n.at >= 0 && n.gain > 0 && n.gain <= 0.4, name)
    }
  }
  assert.ok(cueDuration('ui') < 0.01)
  assert.ok(cueDuration('horn') >= 1.2)
})

test('the checkpoint cue rises, the fail cue falls', () => {
  assert.ok(cues.checkpoint[0].to > cues.checkpoint[0].from)
  assert.ok(cues.fail[0].to < cues.fail[0].from)
  assert.equal(cues.complete.length, 3)
})

test('warnings are rate limited', () => {
  const gate = new CueGate()
  assert.equal(gate.allow('warn', 10), true)
  assert.equal(gate.allow('warn', 10 + warnGap - 0.1), false)
  assert.equal(gate.allow('warn', 10 + warnGap + 0.1), true)
  assert.equal(gate.allow('checkpoint', 10), true)
  assert.equal(gate.allow('checkpoint', 10), true)
})

test('damage vignette: none above half hull, strong near zero, pulsing below a quarter', () => {
  assert.equal(damageLevel(100, 3), 0)
  assert.equal(damageLevel(50, 3), 0)
  const mid = damageLevel(40, 3)
  assert.ok(mid > 0 && mid < damageLevel(26, 3) + 1e-9)
  const samples = Array.from({ length: 40 }, (_, i) => damageLevel(10, i * 0.05))
  assert.ok(Math.max(...samples) - Math.min(...samples) > 0.15)
  for (const v of samples) assert.ok(v >= 0 && v <= 1)
})

test('camera shake noise stays within +-1 and amount is clamped', () => {
  for (let t = 0; t < 200; t += 0.173)
    for (let seed = 1; seed <= 6; seed++) assert.ok(Math.abs(shakeNoise(t, seed)) <= 1)
  assert.equal(shakeAmount(-1), 0)
  assert.equal(shakeAmount(5), 1)
  assert.equal(shakeAmount(0.4), 0.4)
})
