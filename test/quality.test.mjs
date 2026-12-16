import assert from 'node:assert/strict'
import test from 'node:test'
import { FpsGuard } from '../src/game/fps-guard.ts'
import { autoLevel, isSetting, lighterLevel, pickSetting, presets, resolveQuality, skipFrame } from '../src/game/quality.ts'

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
  assert.equal(autoLevel({ ...strong, memory: 4 }), 'potato')
  assert.equal(autoLevel({ ...strong, memory: undefined, cores: 4 }), 'low')
  assert.equal(autoLevel({ ...strong, coarse: true }), 'medium')
  // Touch screens with eight cores or fewer, and phones with 4 GB or less, get the lightest level.
  assert.equal(autoLevel({ coarse: true, cores: 8, memory: undefined }), 'potato')
  assert.equal(autoLevel({ coarse: true, cores: 6, memory: 6 }), 'potato')
  assert.equal(autoLevel({ coarse: true, cores: 9, memory: 8 }), 'medium')
  assert.equal(autoLevel({ coarse: true, cores: 12, memory: 4 }), 'potato')
  assert.equal(autoLevel({ ...strong, gpu: 'Google SwiftShader' }), 'low')
  assert.equal(autoLevel({ ...strong, gpu: 'llvmpipe (LLVM 15)' }), 'low')
  assert.equal(autoLevel({ coarse: false, cores: 8 }), 'high')
  assert.equal(resolveQuality('auto', url(), { coarse: true, cores: 12 }).level, 'medium')
  assert.equal(resolveQuality('auto', url(), { coarse: true, cores: 8 }).level, 'potato')
})

test('the lightest level matches the plan and is the only one that caps the frame rate', () => {
  const p = presets.potato
  assert.equal(p.level, 'potato')
  assert.equal(p.pixelBudget, 3.6e5)
  assert.equal(p.maxDpr, 1)
  assert.equal(p.frameCap, 30)
  assert.deepEqual(p.oceanGrid, [192, 120])
  assert.equal(p.spray, 8192)
  assert.equal(p.rain, 6000)
  assert.equal(p.msaa, 0)
  assert.equal(p.bloomLevels, 3)
  assert.equal(p.depthScale, 0.4)
  assert.equal(p.depthEvery, 3)
  assert.equal(p.hdr, false)
  for (const level of ['low', 'medium', 'high']) assert.equal(presets[level].frameCap, 0, level)
  assert.equal(resolveQuality('potato', url()).level, 'potato')
  assert.equal(resolveQuality(null, url('quality=potato')).level, 'potato')
  assert.ok(isSetting('potato'))
})

test('frame cap skips frames that arrive too soon, but not on a 60 Hz screen at 30 fps', () => {
  assert.equal(skipFrame(16.7, 30), true)
  assert.equal(skipFrame(33.4, 30), false)
  assert.equal(skipFrame(31.5, 30), false)
  assert.equal(skipFrame(10, 0), false)
  // A 60 Hz display delivers every 16.7 ms: drawing every second one gives 30 fps.
  let last = 0
  let drawn = 0
  for (let ms = 0; ms < 10000; ms += 1000 / 60) {
    if (last !== 0 && skipFrame(ms - last, 30)) continue
    last = ms || 0.001
    drawn++
  }
  assert.ok(drawn >= 29 * 10 && drawn <= 31 * 10, `drawn ${drawn}`)
})

test('lighterLevel steps down one level at a time', () => {
  assert.equal(lighterLevel('high'), 'medium')
  assert.equal(lighterLevel('medium'), 'low')
  assert.equal(lighterLevel('low'), 'potato')
  assert.equal(lighterLevel('potato'), null)
})

test('presets get lighter from high to low, and medium keeps the old phone values', () => {
  const { potato, low, medium, high } = presets
  for (const key of ['pixelBudget', 'spray', 'rain', 'sprayDetail', 'depthScale', 'faintStars']) {
    assert.ok(potato[key] < low[key] && low[key] < medium[key] && medium[key] < high[key], key)
  }
  assert.ok(potato.oceanGrid[0] * potato.oceanGrid[1] < low.oceanGrid[0] * low.oceanGrid[1])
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

test('at low it shrinks the image twice, then offers the lightest level once', () => {
  const guard = new FpsGuard('low')
  assert.deepEqual(run(guard, 15, 80), ['shrink', 'shrink', 'suggest-lower'])
  const fine = new FpsGuard('low')
  assert.deepEqual(run(fine, 22, 40), [])
})

test('at the lightest level it only shrinks, and never offers anything lower', () => {
  assert.deepEqual(run(new FpsGuard('potato'), 12, 120), ['shrink', 'shrink'])
  assert.deepEqual(run(new FpsGuard('potato'), 28, 40), [])
})
