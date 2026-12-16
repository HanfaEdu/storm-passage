import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'

const dir = new URL('../src/textures/', import.meta.url)

test('textures are WebP and together stay under 900 KB', () => {
  const files = readdirSync(dir).filter((f) => !f.startsWith('.'))
  assert.deepEqual(files.sort(), ['foam.webp', 'metal.webp', 'sky.webp', 'spray.webp'])
  let total = 0
  for (const f of files) {
    const bytes = readFileSync(new URL(f, dir))
    assert.equal(bytes.subarray(0, 4).toString('latin1'), 'RIFF', f)
    assert.equal(bytes.subarray(8, 12).toString('latin1'), 'WEBP', f)
    total += statSync(new URL(f, dir)).size
  }
  assert.ok(total < 900 * 1024, `textures total ${total} bytes`)
})

test('the web manifest is valid and its icons exist', () => {
  const root = new URL('../public/', import.meta.url)
  const m = JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'))
  assert.equal(m.short_name, 'Nusantara X')
  assert.ok(m.name.startsWith('Nusantara X'))
  assert.ok(!/storm passage/i.test(JSON.stringify(m)))
  assert.equal(m.display, 'fullscreen')
  const sizes = m.icons.map((i) => i.sizes).sort()
  assert.deepEqual(sizes, ['192x192', '512x512'])
  for (const icon of m.icons) assert.ok(existsSync(new URL(icon.src, root)), icon.src)
})
