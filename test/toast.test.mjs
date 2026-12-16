import assert from 'node:assert/strict'
import test from 'node:test'
import { ToastQueue } from '../src/ui/toast-queue.ts'

const texts = (list) => list.map((toast) => toast.text)

test('shows at most two toasts and queues the rest', () => {
  const q = new ToastQueue()
  q.push({ text: 'a' }, 1000)
  q.push({ text: 'b' }, 1000)
  q.push({ text: 'c' }, 1000)
  assert.deepEqual(texts(q.tick(1000)), ['a', 'b'])
  assert.equal(q.pending, 3)
})

test('a queued toast appears once an earlier one expires', () => {
  const q = new ToastQueue()
  q.push({ text: 'a', duration: 1000 }, 1000)
  q.push({ text: 'b', duration: 3000 }, 1000)
  q.push({ text: 'c', duration: 1000 }, 1000)
  assert.deepEqual(texts(q.tick(1500)), ['a', 'b'])
  assert.deepEqual(texts(q.tick(2100)), ['b', 'c'])
  assert.deepEqual(texts(q.tick(3200)), ['b'])
  assert.deepEqual(texts(q.tick(4200)), [])
  assert.equal(q.pending, 0)
})

test('the same id replaces the old toast instead of stacking', () => {
  const q = new ToastQueue()
  q.push({ id: 'sound', text: 'Sound on' }, 1000)
  q.push({ id: 'sound', text: 'Sound off' }, 1200)
  assert.deepEqual(texts(q.tick(1200)), ['Sound off'])
  q.push({ id: 'x', text: 'one' }, 1300)
  q.push({ id: 'y', text: 'two' }, 1300)
  q.push({ id: 'y', text: 'three' }, 1400)
  assert.deepEqual(texts(q.tick(1400)), ['Sound off', 'one'])
  assert.equal(q.pending, 3)
  q.dismiss('x')
  assert.deepEqual(texts(q.tick(1400)), ['Sound off', 'three'])
})

test('identical text within one second is ignored', () => {
  const q = new ToastQueue()
  assert.notEqual(q.push({ text: 'Sound on' }, 5000), -1)
  assert.equal(q.push({ text: 'Sound on' }, 5600), -1)
  assert.notEqual(q.push({ text: 'Sound on' }, 6200), -1)
})

test('a held queue hides toasts and freezes their timers', () => {
  const q = new ToastQueue()
  q.push({ text: 'a', duration: 1000 }, 1000)
  q.tick(1400)
  q.hold(true, 1400)
  assert.deepEqual(q.tick(9000), [])
  q.hold(false, 9000)
  assert.deepEqual(texts(q.tick(9300)), ['a'])
  assert.deepEqual(texts(q.tick(9700)), [])
})

test('duration 0 stays until dismissed', () => {
  const q = new ToastQueue()
  const key = q.push({ text: 'Paused', duration: 0 }, 1000)
  assert.deepEqual(texts(q.tick(600000)), ['Paused'])
  q.dismiss(key)
  assert.deepEqual(q.tick(600001), [])
})

test('blank text is ignored', () => {
  const q = new ToastQueue()
  assert.equal(q.push({ text: '   ' }, 1000), -1)
  assert.equal(q.pending, 0)
})

test('a lower limit holds back the next toasts without hiding the ones showing', () => {
  const q = new ToastQueue()
  q.setLimit(1, 1000)
  const a = q.push({ text: 'a', duration: 0 }, 1000)
  const b = q.push({ text: 'b', duration: 0 }, 1000)
  assert.deepEqual(texts(q.tick(1100)), ['a'], 'one at a time')
  q.setLimit(2, 1200)
  assert.deepEqual(texts(q.tick(1300)), ['a', 'b'], 'raising the limit lets the waiting one in')
  q.setLimit(1, 1400)
  assert.deepEqual(texts(q.tick(1500)), ['a', 'b'], 'lowering it hides nothing')
  q.push({ text: 'c', duration: 0 }, 1600)
  assert.deepEqual(texts(q.tick(1700)), ['a', 'b'], 'but c waits')
  q.dismiss(a)
  assert.deepEqual(texts(q.tick(1800)), ['b'], 'still one on screen, so c keeps waiting')
  q.dismiss(b)
  assert.deepEqual(texts(q.tick(1900)), ['c'])
})
