import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { QuizSession, formatResult, isoDate, shuffled, validateTopic } from '../src/edu/quiz.ts'
import { emptyProgress, hasProgress, recordQuiz, recordResult, sanitizeProgress } from '../src/game/progress.ts'
import { cues } from '../src/game/cues.ts'

const dir = new URL('../src/edu/soal/', import.meta.url)
const topics = readdirSync(dir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => ({ name, data: JSON.parse(readFileSync(new URL(name, dir), 'utf8')) }))
const all = topics.flatMap((t) => t.data.soal)
const isChoice = (s) => !s.bentuk || s.bentuk === 'pilihan' || s.bentuk === 'benar-salah'
const choiceOnly = all.filter(isChoice)

/** Right answer for the forms that are not a choice, given what the session shows. */
function submitRight(session, s, asked) {
  if (s.bentuk === 'angka') return session.submit(s.jawabAngka)
  if (s.bentuk === 'arah') return session.submit(s.jawabArah)
  // urutkan: tap the items in their right order; `order[i]` is the right position of the item shown at place i.
  const shown = asked.order.map((pos, i) => ({ pos, i })).sort((a, b) => a.pos - b.pos).map((x) => x.i)
  return session.submit(shown)
}

// A repeatable "random" source: a small linear congruential generator.
function seeded(seed) {
  let x = seed
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296
    return x / 4294967296
  }
}

test('bank: every topic file is sound', () => {
  assert.ok(topics.length >= 4)
  for (const { name, data } of topics) {
    assert.deepEqual(validateTopic(data), [], name)
    assert.equal(data.topik + '.json', name)
  }
})

test('bank: the 9 questions of the old branch all came over, unchanged in their wording', () => {
  const ids = all.map((s) => s.id)
  for (const id of ['kompas-1', 'kompas-2', 'kompas-3', 'petir-1', 'paus-1', 'paus-2', 'paus-3', 'pulang-1', 'pulang-2'])
    assert.ok(ids.includes(id), id)
  const old = JSON.parse(readFileSync(new URL('./fixtures/soal-lama.json', import.meta.url), 'utf8'))
  for (const [topic, list] of Object.entries(old)) {
    list.forEach((q, i) => {
      const now = all.find((s) => s.id === `${topic}-${i + 1}`)
      assert.equal(now.tanya, q.tanya)
      assert.deepEqual(now.pilihan, q.pilihan)
      assert.equal(now.benar, q.benar)
      assert.equal(now.petunjuk, q.petunjuk)
    })
  }
})

test('bank: the questions added for the campaign are in their own topics', () => {
  const counts = Object.fromEntries(topics.map((t) => [t.data.topik, t.data.soal.length]))
  // 11C topics (their first questions are kept as written); 12D9 added more of each plus new topic files.
  for (const [topic, least] of Object.entries({ bintang: 3, kompas: 4, keselamatan: 1, paus: 3, petir: 1, pulang: 2 }))
    assert.ok(counts[topic] >= least, topic)
})

test('bank: ids are unique, the right answer exists, every question has a hint and an explanation', () => {
  assert.equal(new Set(all.map((s) => s.id)).size, all.length)
  for (const s of all) {
    if (!s.bentuk || s.bentuk === 'pilihan' || s.bentuk === 'benar-salah') assert.ok(s.pilihan[s.benar], s.id)
    assert.ok(s.petunjuk.length > 5, s.id)
    assert.ok(s.pembahasan.length > 5, s.id)
    assert.ok([1, 2, 3].includes(s.tingkat), s.id)
  }
})

test('validateTopic: catches broken questions', () => {
  const good = { topik: 'x', mapel: 'IPAS', kelas: 6, soal: [{ id: 'x-1', tanya: 'q', pilihan: ['a', 'b'], benar: 1, petunjuk: 'h', pembahasan: 'p', tingkat: 1 }] }
  assert.deepEqual(validateTopic(good), [])
  const bad = (change) => validateTopic({ ...good, soal: [{ ...good.soal[0], ...change }] })
  assert.ok(bad({ benar: 2 }).length > 0)
  assert.ok(bad({ benar: -1 }).length > 0)
  assert.ok(bad({ pilihan: ['a', 'a'] }).length > 0)
  assert.ok(bad({ petunjuk: '' }).length > 0)
  assert.ok(bad({ pembahasan: undefined }).length > 0)
  assert.ok(bad({ tingkat: 4 }).length > 0)
  assert.ok(bad({ id: 'y-1' }).length > 0)
  assert.ok(validateTopic({ ...good, soal: [good.soal[0], good.soal[0]] }).some((e) => e.includes('duplicate')))
  assert.ok(validateTopic(null).length > 0)
  assert.ok(validateTopic({ ...good, soal: [] }).length > 0)
})

test('shuffled: a permutation that leaves the input alone', () => {
  const input = [1, 2, 3, 4, 5, 6]
  const out = shuffled(input, seeded(7))
  assert.deepEqual(input, [1, 2, 3, 4, 5, 6])
  assert.deepEqual([...out].sort(), input)
  // An extreme random source still stays in range.
  assert.deepEqual([...shuffled(input, () => 0.999999999)].sort(), input)
  assert.deepEqual([...shuffled(input, () => 0)].sort(), input)
})

test('shuffling never breaks the answer, for every question and many shuffles', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const session = new QuizSession(all, seeded(seed))
    for (const s of all) {
      const asked = session.ask(s.id)
      if (!isChoice(s)) {
        assert.equal(submitRight(session, s, asked).verdict, 'benar', `${s.id} seed ${seed}`)
        continue
      }
      assert.deepEqual([...asked.choices].sort(), [...s.pilihan].sort())
      assert.equal(asked.choices[asked.correct], s.pilihan[s.benar], `${s.id} seed ${seed}`)
      assert.equal(session.answer(asked.correct).verdict, 'benar')
    }
  }
})

test('shuffling really changes the order for some sessions', () => {
  const orders = new Set()
  for (let seed = 1; seed <= 30; seed++) orders.add(new QuizSession(all, seeded(seed)).ask('paus-1').choices.join('|'))
  assert.ok(orders.size > 1)
})

test('a wrong answer gives the hint and allows another try; the right one gives the explanation', () => {
  const session = new QuizSession(all, seeded(3))
  const asked = session.ask('kompas-1')
  const wrong = asked.choices.findIndex((_, i) => i !== asked.correct)
  const first = session.answer(wrong)
  assert.equal(first.verdict, 'salah')
  assert.equal(first.done, false)
  assert.equal(first.attempt, 1)
  assert.match(first.petunjuk, /peta/)
  assert.equal(session.lastOutcome, null)
  const second = session.answer(asked.correct)
  assert.equal(second.verdict, 'benar')
  assert.equal(second.done, true)
  assert.equal(second.attempt, 2)
  assert.match(second.pembahasan, /Timur/)
  assert.deepEqual(session.lastOutcome, { id: 'kompas-1', attempts: 2, firstTry: false })
})

test('summary counts first-try answers and lists the questions to review', () => {
  const session = new QuizSession(all, seeded(11))
  assert.deepEqual(session.summary(), { total: 0, firstTry: 0, wrong: [] })
  for (const s of choiceOnly) {
    const asked = session.ask(s.id)
    if (s.id === 'paus-2' || s.id === 'pulang-2') session.answer((asked.correct + 1) % asked.choices.length)
    session.answer(asked.correct)
  }
  assert.deepEqual(session.summary(), { total: choiceOnly.length, firstTry: choiceOnly.length - 2, wrong: ['paus-2', 'pulang-2'] })
  session.reset()
  assert.deepEqual(session.summary(), { total: 0, firstTry: 0, wrong: [] })
})

test('questions not finished are not counted', () => {
  const session = new QuizSession(all, seeded(2))
  const asked = session.ask('petir-1')
  session.answer((asked.correct + 1) % asked.choices.length)
  assert.equal(session.summary().total, 0)
})

test('misuse is refused', () => {
  const session = new QuizSession(all, seeded(2))
  assert.throws(() => session.ask('nope'), /unknown question/)
  assert.throws(() => session.answer(0), /no open question/)
  const asked = session.ask('petir-1')
  assert.throws(() => session.answer(9), /out of range/)
  assert.throws(() => session.answer(-1), /out of range/)
  assert.throws(() => session.answer(1.5), /out of range/)
  session.answer(asked.correct)
  assert.throws(() => session.answer(asked.correct), /no open question/)
  assert.equal(session.has('petir-1'), true)
  assert.equal(session.has('nope'), false)
})

test('asking the same question again starts it afresh', () => {
  const session = new QuizSession(all, seeded(5))
  let asked = session.ask('paus-1')
  session.answer((asked.correct + 1) % asked.choices.length)
  session.answer(asked.correct)
  assert.equal(session.summary().firstTry, 0)
  asked = session.ask('paus-1')
  session.answer(asked.correct)
  assert.deepEqual(session.summary(), { total: 1, firstTry: 1, wrong: [] })
})

test('formatResult and isoDate', () => {
  assert.equal(isoDate(new Date(2026, 0, 5, 23, 59)), '2026-01-05')
  assert.equal(isoDate(new Date(2026, 11, 16)), '2026-12-16')
  const text = formatResult({ game: 'Nusantara X', mission: 'Jarak Petir', score: 'Benar di percobaan pertama: 7 dari 9', date: '2026-12-16', repeat: 'Perlu diulang: paus-2' })
  assert.equal(text.split('\n').length, 4)
  assert.ok(text.startsWith('Nusantara X – Jarak Petir'))
  assert.equal(formatResult({ game: 'g', mission: 'm', score: 's', date: 'd' }).split('\n').length, 3)
})

test('progress: quiz results are stored, summed and sanitized', () => {
  let p = emptyProgress()
  assert.deepEqual(p.edu, {})
  assert.equal(hasProgress(p), false)
  p = recordQuiz(p, 'kompas-1', 2, false)
  assert.deepEqual(p.edu['kompas-1'], { tries: 2, firstTry: false })
  assert.equal(hasProgress(p), true)
  p = recordQuiz(p, 'kompas-1', 1, true)
  assert.deepEqual(p.edu['kompas-1'], { tries: 3, firstTry: true })
  // Other progress updates keep it.
  assert.deepEqual(recordResult(p, 'm1', 1, 3, 40).edu, p.edu)
  // An old save without `edu` still loads; junk entries are dropped.
  assert.deepEqual(sanitizeProgress({ unlocked: 2, best: {}, journal: [], distance: 0 }).edu, {})
  const messy = sanitizeProgress({ edu: { a: { tries: 2.9, firstTry: true }, b: { tries: 'x', firstTry: true }, c: null, d: { tries: -4, firstTry: false } } })
  assert.deepEqual(messy.edu, { a: { tries: 2, firstTry: true }, d: { tries: 0, firstTry: false } })
  assert.deepEqual(sanitizeProgress(JSON.parse(JSON.stringify(p))).edu, p.edu)
})

test('the soft "wrong" cue is quieter than the fail cue', () => {
  const peak = (name) => Math.max(...cues[name].map((n) => n.gain))
  assert.ok(peak('wrong') < peak('fail'))
  assert.ok(Math.max(...cues.wrong.map((n) => n.at + n.length)) < 0.6)
})

test('firstTryFlags: one flag per finished question, in the order they were finished', () => {
  const session = new QuizSession(all, seeded(5))
  assert.deepEqual(session.firstTryFlags(), [])
  for (const id of ['kompas-1', 'kompas-2', 'kompas-3']) {
    const asked = session.ask(id)
    if (id === 'kompas-2') session.answer((asked.correct + 1) % asked.choices.length)
    session.answer(asked.correct)
  }
  assert.deepEqual(session.firstTryFlags(), [true, false, true])
  session.reset()
  assert.deepEqual(session.firstTryFlags(), [])
})
