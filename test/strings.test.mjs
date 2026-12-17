import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveLang } from '../src/ui/strings.ts'

test('language: URL beats saved value, default is Indonesian', () => {
  assert.equal(resolveLang(new URLSearchParams(), null), 'id')
  assert.equal(resolveLang(new URLSearchParams(), 'en'), 'en')
  assert.equal(resolveLang(new URLSearchParams('lang=en'), 'id'), 'en')
  assert.equal(resolveLang(new URLSearchParams('lang=fr'), 'xx'), 'id')
})

test('12A texts exist in both languages, with their placeholders', async () => {
  const { initLang, t } = await import('../src/ui/strings.ts')
  const keys = [
    'settings.difficulty', 'difficulty.mudah', 'difficulty.normal', 'difficulty.sulit',
    'difficulty.mudah.detail', 'difficulty.normal.detail', 'difficulty.sulit.detail',
    'briefing.stars', 'briefing.best', 'goal.finished', 'goal.time', 'goal.done', 'goal.todo',
    'bonus.hull', 'bonus.quiz-first-try', 'bonus.no-engine', 'bonus.no-assist', 'bonus.collect',
    'result.score', 'result.record', 'result.level', 'result.resume', 'result.restart', 'obj.saved',
  ]
  for (const lang of ['id', 'en']) {
    initLang(new URLSearchParams(`lang=${lang}`), null)
    for (const key of keys) assert.ok(t(key)?.length > 0, `${lang} ${key}`)
    assert.match(t('goal.time', { par: '2:00' }), /2:00/)
    assert.match(t('bonus.hull', { min: 70 }), /70/)
    assert.match(t('bonus.quiz-first-try', { min: 3 }), /3/)
    assert.match(t('bonus.collect', { n: 5 }), /5/)
    assert.match(t('briefing.best', { score: 1234 }), /1234/)
    assert.match(t('obj.saved', { label: 'X' }), /X/)
  }
  initLang(new URLSearchParams(), null)
})
