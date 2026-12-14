import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveLang } from '../src/ui/strings.ts'

test('language: URL beats saved value, default is Indonesian', () => {
  assert.equal(resolveLang(new URLSearchParams(), null), 'id')
  assert.equal(resolveLang(new URLSearchParams(), 'en'), 'en')
  assert.equal(resolveLang(new URLSearchParams('lang=en'), 'id'), 'en')
  assert.equal(resolveLang(new URLSearchParams('lang=fr'), 'xx'), 'id')
})
