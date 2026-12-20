// 13B: the screenshot in a real browser. Opens photo mode in a mission, shoots every frame, and checks the picture:
// a JPEG over 20 KB, not black, with some variation. Run at "Sangat Hemat" (potato) and at the default quality.
// Run `npm run build` first, or `npm run check:shot`.
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require(existsSync('/opt/node-tools/node_modules/playwright') ? '/opt/node-tools/node_modules/playwright' : 'playwright')
const root = resolve(import.meta.dirname, '..')
const game = resolve(root, 'dist/index.html')
if (!existsSync(game)) {
  console.error('dist/index.html is missing. Run `npm run build` first.')
  process.exit(2)
}
const levels = (process.argv[2] || 'potato,low').split(',')
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let failed = 0
const record = (name, ok, note) => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${note ? '  (' + note + ')' : ''}`)
}
for (const level of levels) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addInitScript(() => localStorage.removeItem('storm-passage.progress'))
  await page.goto(pathToFileURL(game).href + `?debug=1&lightning=off&onboarding=0&controls=touch&quality=${level}`)
  await page.waitForSelector('#menu-free', { timeout: 120000 })
  await page.evaluate(() => window.stormPassage.flow.launch('lepas-tambat'))
  await page.waitForSelector('#objective:not([hidden])', { timeout: 60000 })
  await page.waitForTimeout(1500)
  record(`${level}: the Tangkap Layar button is on the HUD`, await page.isVisible('#shot-button'))
  const before = await page.evaluate(() => window.stormPassage.input().heading)
  await page.click('#shot-button')
  await page.waitForSelector('#shot-bar:not([hidden])')
  const hidden = await page.evaluate(() => getComputedStyle(document.getElementById('hud')).visibility)
  record(`${level}: photo mode hides the HUD`, hidden === 'hidden', `hud ${hidden}`)
  for (const frame of ['plain', 'voyage']) {
    await page.click(`#shot-frames [data-frame="${frame}"]`)
    await page.click('#shot-shoot')
    await page.waitForSelector('#shot-preview:not([hidden]) .shot-image', { timeout: 30000 })
    const info = await page.evaluate(() => window.stormPassage.shotInfo())
    record(`${level}/${frame}: a JPEG over 20 KB`, info && info.type === 'image/jpeg' && info.size > 20000, JSON.stringify(info))
    record(`${level}/${frame}: not black, with some variation`, info && info.mean > 8 && info.deviation > 6, info ? `mean ${info.mean.toFixed(1)}, deviation ${info.deviation.toFixed(1)}` : 'no picture')
    record(`${level}/${frame}: the long side is at most 1600 px`, info && Math.max(info.width, info.height) <= 1600, info ? `${info.width}x${info.height}` : '')
    await page.click('#shot-close')
    await page.waitForSelector('#shot-preview', { state: 'hidden' })
  }
  await page.click('#shot-cancel')
  await page.waitForSelector('#shot-bar', { state: 'hidden' })
  const back = await page.evaluate(() => getComputedStyle(document.getElementById('hud')).visibility)
  record(`${level}: leaving photo mode brings the HUD back`, back === 'visible', `hud ${back}`)
  // The Biota Card makes its own picture, without the sea behind it.
  await page.evaluate(() => { window.__biota = window.stormPassage.showBiota('kuda-laut') })
  await page.waitForSelector('#biota-shot', { timeout: 10000 })
  await page.click('#biota-shot')
  await page.waitForSelector('#shot-preview:not([hidden]) .shot-image', { timeout: 20000 })
  const card = await page.evaluate(() => window.stormPassage.shotInfo())
  record(`${level}/biota: a card picture of 1080x1350`, card && card.width === 1080 && card.height === 1350 && card.size > 20000, JSON.stringify(card))
  await context.close()
  record(`${level}: no page errors`, errors.length === 0, errors.join(' | '))
  void before
}
await browser.close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
