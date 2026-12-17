import test from 'node:test'
import assert from 'node:assert/strict'
import { judgeNumber, judgeDirection, judgeOrder, nearestDirection, bearingOfDirection, validateForm, gateable, directions } from '../src/edu/forms.ts'
import { QuizSession, validateTopic } from '../src/edu/quiz.ts'

const base = { tanya: 'Q', petunjuk: 'p', pembahasan: 'b', tingkat: 1 }
const num = { ...base, id: 't-1', pilihan: [], benar: 0, bentuk: 'angka', jawabAngka: 1029, toleransi: 30, satuan: 'm' }
const dir = { ...base, id: 't-2', pilihan: [], benar: 0, bentuk: 'arah', jawabArah: 'TL' }
const ord = { ...base, id: 't-3', pilihan: ['lamun', 'penyu', 'hiu'], benar: 0, bentuk: 'urutkan' }
const tf = { ...base, id: 't-4', pilihan: ['Benar', 'Salah'], benar: 1, bentuk: 'benar-salah' }

test('judge number uses the tolerance both ways', () => {
  assert.equal(judgeNumber(num, 1029), true)
  assert.equal(judgeNumber(num, 1059), true)
  assert.equal(judgeNumber(num, 999), true)
  assert.equal(judgeNumber(num, 1060), false)
  assert.equal(judgeNumber(num, NaN), false)
  assert.equal(judgeNumber({ jawabAngka: 5 }, 5), true)
  assert.equal(judgeNumber({ jawabAngka: 5 }, 5.1), false)
})
test('judge direction and the compass helpers', () => {
  assert.equal(judgeDirection(dir, 'TL'), true)
  assert.equal(judgeDirection(dir, 'T'), false)
  assert.equal(judgeDirection(dir, 'xx'), false)
  assert.equal(nearestDirection(0), 'U')
  assert.equal(nearestDirection(Math.PI / 2 + 0.1), 'T')
  assert.equal(nearestDirection(-0.2), 'U')
  assert.equal(nearestDirection(-Math.PI / 2), 'B')
  assert.equal(nearestDirection(Math.PI * 2 - 0.1), 'U')
  directions.forEach((d, i) => assert.equal(nearestDirection(bearingOfDirection(d)), d, String(i)))
})
test('judge order needs all items once in the right order', () => {
  assert.equal(judgeOrder(3, [0, 1, 2]), true)
  assert.equal(judgeOrder(3, [0, 2, 1]), false)
  assert.equal(judgeOrder(3, [0, 1]), false)
  assert.equal(judgeOrder(3, [0, 1, 1]), false)
})
test('validateForm catches broken questions of each form', () => {
  assert.deepEqual(validateForm(num, 'x'), [])
  assert.deepEqual(validateForm(dir, 'x'), [])
  assert.deepEqual(validateForm(ord, 'x'), [])
  assert.deepEqual(validateForm(tf, 'x'), [])
  assert.ok(validateForm({ ...num, jawabAngka: undefined }, 'x').length)
  assert.ok(validateForm({ ...num, toleransi: -1 }, 'x').length)
  assert.ok(validateForm({ ...dir, jawabArah: 'Z' }, 'x').length)
  assert.ok(validateForm({ ...ord, pilihan: ['a', 'b'] }, 'x').length)
  assert.ok(validateForm({ ...ord, pilihan: ['a', 'a', 'b'] }, 'x').length)
  assert.ok(validateForm({ ...tf, pilihan: ['Benar'] }, 'x').length)
  assert.ok(validateForm({ ...tf, bentuk: 'aneh' }, 'x').length)
})
test('validateTopic accepts every form and still rejects broken plain questions', () => {
  const topic = { topik: 't', mapel: 'm', kelas: 6, soal: [num, dir, ord, tf] }
  assert.deepEqual(validateTopic(topic), [])
  assert.ok(validateTopic({ ...topic, soal: [{ ...base, id: 't-9', pilihan: ['a'], benar: 0 }] }).length)
})
test('session: number, direction, order and true/false', () => {
  const session = new QuizSession([num, dir, ord, tf], () => 0.3)
  let asked = session.ask('t-1')
  assert.equal(asked.bentuk, 'angka')
  assert.equal(asked.satuan, 'm')
  assert.equal(session.submit(500).verdict, 'salah')
  assert.equal(session.submit(1040).verdict, 'benar')
  assert.deepEqual(session.lastOutcome, { id: 't-1', attempts: 2, firstTry: false })
  asked = session.ask('t-2')
  assert.equal(session.submit('TL').verdict, 'benar')
  assert.equal(session.lastOutcome.firstTry, true)
  asked = session.ask('t-3')
  assert.equal(asked.choices.length, 3)
  assert.ok(asked.order.some((v, i) => v !== i), 'shown shuffled')
  const shownRight = [0, 1, 2].map((right) => asked.order.indexOf(right))
  assert.equal(session.submit(shownRight.slice().reverse()).verdict, 'salah')
  assert.equal(session.submit(shownRight).verdict, 'benar')
  asked = session.ask('t-4')
  assert.deepEqual(asked.choices, ['Benar', 'Salah'], 'true/false is not shuffled')
  assert.equal(asked.correct, 1)
  assert.equal(session.answer(0).verdict, 'salah')
  assert.equal(session.answer(1).verdict, 'benar')
})
test('session refuses the wrong kind of answer', () => {
  const session = new QuizSession([num, tf])
  session.ask('t-1')
  assert.throws(() => session.answer(0))
  session.ask('t-4')
  assert.throws(() => session.submit(3))
})
test('gateable: choice or true/false, up to 3 choices, short text', () => {
  assert.equal(gateable(tf), true)
  assert.equal(gateable({ ...base, pilihan: ['a', 'b', 'c'] }), true)
  assert.equal(gateable({ ...base, pilihan: ['a', 'b', 'c', 'd'] }), false)
  assert.equal(gateable({ ...base, tanya: 'x'.repeat(141), pilihan: ['a', 'b'] }), false)
  assert.equal(gateable(num), false)
  assert.equal(gateable(ord), false)
})
