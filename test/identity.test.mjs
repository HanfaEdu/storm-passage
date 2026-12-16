import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { initLang, t } from '../src/ui/strings.ts'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the game is called Nusantara X in both languages', () => {
  for (const lang of ['id', 'en']) {
    initLang(new URLSearchParams('lang=' + lang), null)
    assert.equal(t('game.name'), 'Nusantara X')
    assert.ok(t('game.title').startsWith('Nusantara X: '))
    assert.ok(t('game.subtitle').length > 3)
  }
  initLang(new URLSearchParams('lang=id'), null)
  assert.equal(t('game.title'), 'Nusantara X: Ekspedisi Laut Badai')
})

test('no player-visible text says Storm Passage', () => {
  const strings = read('../src/ui/strings.ts')
  assert.ok(!/storm passage/i.test(strings), 'strings.ts')
  const menu = read('../src/ui/menu.ts')
  assert.ok(!/storm passage/i.test(menu), 'menu.ts')
  assert.ok(!/storm passage/i.test(read('../src/main.ts')), 'main.ts')
  assert.ok(!/storm passage/i.test(read('../index.html')), 'index.html')
})

test('loading texts exist in both languages', () => {
  for (const lang of ['id', 'en']) {
    initLang(new URLSearchParams('lang=' + lang), null)
    for (const key of ['loading.progress', 'loading.label', 'loading.preparing', 'loading.retry', 'loading.slow', 'loading.error'])
      assert.ok(t(key).length > 3, `${lang} ${key}`)
  }
})

test('the loading page and the strings agree on the Indonesian and English wording', () => {
  const html = read('../index.html')
  for (const lang of ['id', 'en']) {
    initLang(new URLSearchParams('lang=' + lang), null)
    for (const key of ['game.subtitle', 'loading.label', 'loading.progress', 'loading.retry', 'loading.slow'])
      assert.ok(html.includes(t(key)), `${lang} ${key}: ${t(key)}`)
  }
})
