import assert from 'node:assert/strict'
import test from 'node:test'
import { generate, generateWithAnswer, generatorByKonsep, generators, mulberry32, fmtNum } from '../src/edu/generators.ts'
import { formOf, validateForm } from '../src/edu/forms.ts'
import { QuizSession } from '../src/edu/quiz.ts'

const levels = [1, 2, 3]

test('13C: the number format uses the Indonesian comma and thousands dot', () => {
  assert.equal(fmtNum(2040), '2.040')
  assert.equal(fmtNum(4.5), '4,5')
  assert.equal(fmtNum(0.04), '0,04')
  assert.equal(fmtNum(1500000), '1.500.000')
  assert.equal(fmtNum(30), '30')
})

test('13C: the seeded random source repeats for a seed and differs between seeds', () => {
  const a = mulberry32(7)
  const b = mulberry32(7)
  assert.deepEqual([a(), a(), a()], [b(), b(), b()])
  assert.notEqual(mulberry32(7)(), mulberry32(8)())
  for (let i = 0, r = mulberry32(1); i < 500; i++) {
    const v = r()
    assert.ok(v >= 0 && v < 1)
  }
})

test('13C: eight generators, each with its own concept', () => {
  assert.deepEqual(
    generators.map((g) => g.id),
    ['gen-petir-jarak', 'gen-sonar', 'gen-kecepatan', 'gen-skala', 'gen-arah', 'gen-tekanan', 'gen-baterai', 'gen-tiba'],
  )
  assert.equal(new Set(generators.map((g) => g.konsep)).size, 8)
  for (const g of generators) assert.equal(generatorByKonsep(g.konsep), g)
  assert.equal(generatorByKonsep('tidak-ada'), undefined)
})

for (const g of generators) {
  test(`13C: ${g.id}: 200 seeds x 3 levels give sound, repeatable questions`, () => {
    const forms = new Set()
    for (const level of levels) {
      for (let seed = 1; seed <= 200; seed++) {
        const where = `${g.id} seed ${seed} level ${level}`
        const r = generateWithAnswer(g.id, seed, level)
        const s = r.soal
        assert.deepEqual(generate(g.id, seed, level), s, `${where}: same seed, same question`)
        assert.equal(s.konsep, g.konsep, where)
        assert.equal(s.tingkat, level, where)
        assert.ok(s.id.startsWith(g.id + '-'), where)
        assert.deepEqual(validateForm(s, where), [], where)
        for (const k of ['tanya', 'petunjuk', 'pembahasan']) assert.ok(typeof s[k] === 'string' && s[k].length > 8, `${where}: ${k}`)
        assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(s)), `${where}: no broken numbers`)
        assert.ok(r.answer >= g.range[0] && r.answer <= g.range[1], `${where}: answer ${r.answer} in [${g.range}]`)
        const form = formOf(s)
        forms.add(form)
        if (form === 'pilihan' || form === 'benar-salah') {
          assert.equal(new Set(s.pilihan).size, s.pilihan.length, `${where}: no twin choices`)
          assert.ok(s.pilihan.length >= 2 && s.pilihan.length <= 4, where)
          assert.ok(Number.isInteger(s.benar) && s.benar >= 0 && s.benar < s.pilihan.length, where)
          assert.equal(s.pilihan.filter((p) => p === r.correctText).length, 1, `${where}: one right choice`)
          assert.equal(s.pilihan[s.benar], r.correctText, where)
        } else if (form === 'angka') {
          assert.equal(s.jawabAngka, r.answer, where)
        }
        // The explanation shows the working with this question's own numbers.
        assert.ok(s.pembahasan.includes(r.correctText.split(' ')[0]), `${where}: pembahasan names the answer (${r.correctText})`)
      }
    }
    assert.ok(forms.size >= 1)
  })

  test(`13C: ${g.id}: different seeds give different numbers, and the engine can ask it`, () => {
    const texts = new Set()
    for (let seed = 1; seed <= 60; seed++) texts.add(generate(g.id, seed, 2).tanya)
    assert.ok(texts.size >= 5, `${g.id}: only ${texts.size} different questions in 60 seeds`)
    const q = new QuizSession([], mulberry32(3))
    const s = generate(g.id, 9, 2)
    q.add(s)
    const asked = q.ask(s.id)
    assert.equal(asked.id, s.id)
  })
}

test('13C: a level 1 question uses small whole numbers', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const r = generateWithAnswer('gen-petir-jarak', seed, 1)
    assert.ok(Number.isInteger(r.answer))
    assert.ok(r.answer <= 3400)
  }
})

test('13C: the sound questions state the speed they use, so a student can work them out', () => {
  assert.match(generate('gen-petir-jarak', 3, 1).tanya, /340/)
  assert.match(generate('gen-sonar', 3, 1).tanya, /1\.500/)
})

test('13C: the arrival question offers exactly Sempat or Tidak sempat at the low levels', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const s = generate('gen-tiba', seed, 1)
    assert.deepEqual([...s.pilihan].sort(), ['Sempat', 'Tidak sempat'])
  }
})

test('13C: the compass question never gives an answer outside the eight points', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const s = generate('gen-arah', seed, 3)
    if (formOf(s) === 'arah') assert.ok(['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'].includes(s.jawabArah))
  }
})
