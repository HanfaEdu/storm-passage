import assert from 'node:assert/strict'
import test from 'node:test'
import { FpsGuard } from '../src/game/fps-guard.ts'
import { autoLevel, pickSetting, presets, resolveQuality } from '../src/game/quality.ts'

const url = (query = '') => new URLSearchParams(query)

test('URL beats the saved choice, which beats the default (low)', () => {
  assert.equal(resolveQuality(null, url()).level, 'low')
  assert.equal(resolveQuality('high', url()).level, 'high')
  assert.equal(resolveQuality('high', url('quality=medium')).level, 'medium')
  assert.equal(resolveQuality('medium', url('quality=bogus')).level, 'medium')
  assert.equal(resolveQuality('bogus', url()).level, 'low')
  assert.equal(pickSetting('auto', url()), 'auto')
})

test('auto follows memory, cores, touch and software renderers', () => {
  const strong = { coarse: false, cores: 12, memory: 8, gpu: 'NVIDIA GeForce RTX' }
  assert.equal(autoLevel(strong), 'high')
  assert.equal(autoLevel({ ...strong, memory: 4 }), 'low')
  assert.equal(autoLevel({ ...strong, memory: undefined, cores: 4 }), 'low')
  assert.equal(autoLevel({ ...strong, coarse: true }), 'medium')
  assert.equal(autoLevel({ ...strong, gpu: 'Google SwiftShader' }), 'low')
  assert.equal(autoLevel({ ...strong, gpu: 'llvmpipe (LLVM 15)' }), 'low')
  assert.equal(autoLevel({ coarse: false, cores: 8 }), 'high')
  assert.equal(resolveQuality('auto', url(), { coarse: true, cores: 8 }).level, 'medium')
})

test('presets get lighter from high to low, and medium keeps the old phone values', () => {
  const { low, medium, high } = presets
  for (const key of ['pixelBudget', 'spray', 'rain', 'sprayDetail', 'depthScale']) {
    assert.ok(low[key] < medium[key] && medium[key] < high[key], key)
  }
  assert.ok(low.oceanGrid[0] * low.oceanGrid[1] < medium.oceanGrid[0] * medium.oceanGrid[1])
  assert.deepEqual(medium.oceanGrid, [336, 208])
  assert.deepEqual(high.oceanGrid, [512, 320])
  assert.equal(medium.spray, 28672)
  assert.equal(medium.rain, 20700)
  assert.equal(high.spray, 65536)
  assert.equal(high.rain, 37100)
  assert.equal(low.msaa, 0)
  assert.equal(low.depthEvery, 2)
})

// 60 frames of `fps` to feed the guard, one second at a time.
function run(guard, fps, seconds) {
  const out = []
  for (let i = 0; i < fps * seconds; i++) out.push(guard.sample(1 / fps))
  return out.filter(Boolean)
}

test('fps guard suggests a lower level only once per session', () => {
  const guard = new FpsGuard('high')
  assert.deepEqual(run(guard, 15, 20), ['suggest-lower'])
  assert.deepEqual(run(guard, 15, 20), [])
})

test('fps guard stays quiet at a healthy frame rate and during the grace time', () => {
  assert.deepEqual(run(new FpsGuard('high'), 60, 30), [])
  const slowStart = new FpsGuard('medium')
  assert.deepEqual(run(slowStart, 10, 3), [])
})

test('fps guard ignores paused and stalled frames', () => {
  const guard = new FpsGuard('high')
  for (let i = 0; i < 2000; i++) guard.sample(1 / 10, false)
  for (let i = 0; i < 200; i++) guard.sample(5)
  assert.deepEqual(run(guard, 60, 20), [])
})

test('at low it shrinks the image at most twice, never suggests', () => {
  const guard = new FpsGuard('low')
  assert.deepEqual(run(guard, 15, 60), ['shrink', 'shrink'])
  const fine = new FpsGuard('low')
  assert.deepEqual(run(fine, 22, 20), [])
})
