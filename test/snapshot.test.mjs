import { test } from 'node:test'
import assert from 'node:assert/strict'
import { snapshotSize, snapshotLayout, wrapText, snapshotFilename, shipNameOf, shotFrames } from '../src/ui/snapshot-layout.ts'

test('snapshotSize keeps the shape and caps the long side at 1600', () => {
  assert.deepEqual(snapshotSize(800, 600), { w: 800, h: 600 })
  assert.deepEqual(snapshotSize(3200, 1600), { w: 1600, h: 800 })
  assert.deepEqual(snapshotSize(1200, 2400), { w: 800, h: 1600 })
  assert.deepEqual(snapshotSize(0, 0), { w: 1, h: 1 })
  const s = snapshotSize(2560, 1440)
  assert.equal(Math.max(s.w, s.h), 1600)
})

test('plain frame: only a small logo in the corner', () => {
  const l = snapshotLayout(1200, 800, 'plain')
  assert.equal(l.band, null)
  assert.ok(l.logo.x > 600 && l.logo.y > 400, 'the logo sits in the lower right corner')
  assert.ok(l.logo.x + l.logo.w <= 1200 && l.logo.y + l.logo.h <= 800)
  assert.ok(l.logo.size >= 12 && l.logo.size <= 36)
})

test('voyage frame: a band along the bottom with the five facts inside it', () => {
  for (const [w, h] of [[1200, 800], [800, 1600], [400, 300]]) {
    const l = snapshotLayout(w, h, 'voyage')
    assert.ok(l.band && l.band.x === 0 && l.band.w === w && l.band.y + l.band.h === h, `band at the bottom ${w}x${h}`)
    assert.ok(l.band.h >= 64 && l.band.h <= h * 0.3)
    for (const key of ['mission', 'ship', 'date', 'stars', 'score']) {
      const f = l.facts[key]
      assert.ok(f, `${key} placed`)
      assert.ok(f.x >= 0 && f.x <= w && f.y >= l.band.y && f.y <= h, `${key} inside the band`)
      assert.ok(f.size >= 9)
    }
    assert.equal(l.facts.mission.align, 'left')
    assert.equal(l.facts.score.align, 'right')
  }
})

test('biota and note cards are drawn on a plain card, with a text box', () => {
  for (const frame of ['biota', 'note']) {
    const l = snapshotLayout(1080, 1350, frame)
    assert.ok(l.text, `${frame} has a text box`)
    assert.ok(l.text.x >= 0 && l.text.x + l.text.w <= 1080 && l.text.y + l.text.h <= 1350)
    assert.ok(l.title && l.title.size > l.text.size)
  }
  assert.ok(snapshotLayout(1080, 1350, 'biota').icon)
})

test('wrapText breaks on words and never loses a word', () => {
  const fits = (s) => s.length <= 12
  const lines = wrapText('the quick brown fox jumps over the lazy dog', fits)
  assert.ok(lines.every(fits))
  assert.equal(lines.join(' '), 'the quick brown fox jumps over the lazy dog')
  assert.deepEqual(wrapText('', fits), [])
  // a single word longer than the line stays whole instead of looping forever
  assert.deepEqual(wrapText('supercalifragilistic ok', fits), ['supercalifragilistic', 'ok'])
})

test('snapshotFilename is plain ascii with the mission and the date', () => {
  assert.equal(snapshotFilename('Lepas Tambat', '2026-12-20'), 'nusantara-x-lepas-tambat-2026-12-20.jpg')
  assert.equal(snapshotFilename('', '2026-12-20'), 'nusantara-x-2026-12-20.jpg')
  assert.equal(snapshotFilename('Ékspedisi ¡Laut!', '2026-12-20'), 'nusantara-x-ekspedisi-laut-2026-12-20.jpg')
})

test('shipNameOf trims, caps the length and falls back to the default', () => {
  assert.equal(shipNameOf(undefined), 'Pinisi-X')
  assert.equal(shipNameOf('   '), 'Pinisi-X')
  assert.equal(shipNameOf('  Bintang Timur  '), 'Bintang Timur')
  assert.equal(shipNameOf('x'.repeat(60)).length, 24)
})

test('shotFrames lists the frames a place offers', () => {
  assert.deepEqual(shotFrames('play'), ['plain', 'voyage'])
  assert.deepEqual(shotFrames('result'), ['voyage'])
  assert.deepEqual(shotFrames('biota'), ['biota'])
  assert.deepEqual(shotFrames('note'), ['note'])
})
