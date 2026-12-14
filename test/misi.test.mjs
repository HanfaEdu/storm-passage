import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { arahKe, derajat, koordinat, namaArah } from '../src/misi/navigasi.ts'

test('Kompas: -Z adalah Utara dan +X adalah Timur', () => {
  assert.equal(namaArah(derajat(arahKe(0, 0, 0, -10))), 'Utara')
  assert.equal(namaArah(derajat(arahKe(0, 0, 10, 0))), 'Timur')
  assert.equal(namaArah(derajat(arahKe(0, 0, -10, 10))), 'Barat Daya')
  assert.equal(derajat(-Math.PI / 2), 270)
  assert.equal(namaArah(350), 'Utara')
})

test('Koordinat dibulatkan per 10 m', () => {
  assert.equal(koordinat(-34, 216), '220 m Utara, 30 m Barat')
})

test('Setiap soal punya jawaban benar di antara pilihannya', () => {
  const soal = JSON.parse(readFileSync(new URL('../src/misi/soal.json', import.meta.url)))
  for (const s of soal) assert.ok(s.tanya && s.petunjuk && s.pilihan[s.benar], s.id)
})
