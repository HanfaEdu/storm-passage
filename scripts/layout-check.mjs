// Fails when two HUD boxes overlap, or a box leaves the screen, at any of four
// screen sizes, in the worst case: settings open, long toasts, help dialog,
// touch onboarding. Uses the built single-file game (run `npm run build` first).
import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const root = resolve(import.meta.dirname, '..')
const page_ = resolve(root, 'dist/index.html')
if (!existsSync(page_)) {
  console.error('dist/index.html is missing. Run `npm run build` first.')
  process.exit(2)
}
mkdirSync(resolve(root, 'scratch'), { recursive: true })

const sizes = [
  { name: '360x640', width: 360, height: 640, touch: true },
  { name: '390x844', width: 390, height: 844, touch: true },
  { name: '844x390', width: 844, height: 390, touch: true },
  { name: '1280x720', width: 1280, height: 720, touch: false },
]
const longText =
  'Grafis terasa berat sekali di perangkat ini, coba turunkan kualitas ke Hemat supaya tetap lancar'
const interactive = [
  '#settings-button',
  '#help-button',
  '#settings-panel',
  '.toast',
  '#stick',
  '#zoom',
  '#fps',
  '#help .card',
  '#coach .card',
]

async function measure(page) {
  return page.evaluate((selectors) => {
    const out = []
    for (const selector of selectors)
      for (const [i, el] of document.querySelectorAll(selector).entries()) {
        const style = getComputedStyle(el)
        if (el.closest('[hidden]') || style.display === 'none' || style.visibility === 'hidden')
          continue
        // Toasts hidden by an open panel keep their box but are invisible.
        if (el.closest('#toasts') && getComputedStyle(document.getElementById('toasts')).opacity === '0')
          continue
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        out.push({
          id: selector + (i ? '#' + i : ''),
          modal: Boolean(el.closest('#help, #coach')),
          x: r.left,
          y: r.top,
          w: r.width,
          h: r.height,
        })
      }
    return { boxes: out, vw: innerWidth, vh: innerHeight }
  }, interactive)
}

function problems({ boxes, vw, vh }, label) {
  const found = []
  for (const b of boxes) {
    if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > vw + 0.5 || b.y + b.h > vh + 0.5)
      found.push(`${label}: ${b.id} leaves the screen (${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)} in ${vw}x${vh})`)
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j]
      // A modal dialog is meant to cover the screen; its own card is checked above.
      if (a.modal || b.modal) continue
      const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      if (w > 1 && h > 1) found.push(`${label}: ${a.id} overlaps ${b.id} by ${Math.round(w)}x${Math.round(h)}`)
    }
  return found
}

const browser = await chromium.launch()
const failures = []
for (const size of sizes) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 1,
    hasTouch: size.touch,
    isMobile: size.touch,
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const seen = []
  const open = async (query, onboarded) => {
    await page.addInitScript((value) => {
      try {
        localStorage.removeItem('storm-passage.quality')
        localStorage.removeItem('storm-passage.fps')
        if (value) localStorage.setItem('storm-passage.onboarded', '1')
        else localStorage.removeItem('storm-passage.onboarded')
      } catch {}
    }, onboarded)
    await page.goto(pathToFileURL(page_) + query)
    await page.waitForSelector('#zone-tl:not([hidden])', { timeout: 60000 })
    await page.waitForSelector('#loading', { state: 'detached', timeout: 5000 })
  }
  const check = async (label, shot) => {
    const result = await measure(page)
    seen.push(label)
    failures.push(...problems(result, `${size.name} ${label}`))
    if (shot) await page.screenshot({ path: resolve(root, `scratch/layout-${size.name}-${shot}.png`) })
  }
  // Click only when needed, so a check never silently tests the wrong state.
  const panel = async (open) => {
    const now = (await page.getAttribute('#settings-button', 'aria-expanded')) === 'true'
    if (now !== open) await page.click('#settings-button')
    await page.waitForFunction(
      (want) => document.getElementById('settings-panel').hidden === !want,
      open,
    )
  }
  const query = '?debug=1&lightning=off&lang=id' + (size.touch ? '&controls=touch' : '')

  // 1. Worst case with the game running: three long toasts, then rapid toggles.
  await open(query, true)
  await check('idle', 'idle')
  await page.evaluate((text) => {
    for (const n of [1, 2, 3]) window.stormPassage.toast.push({ text: `${n}. ${text}` })
  }, longText)
  await check('three long toasts', 'toasts')
  await page.evaluate(() =>
    window.stormPassage.toast.push({ kind: 'warn', text: 'Turunkan?', action: { label: 'Turunkan' }, duration: 0 }),
  )
  await check('warn toast with action')
  for (let i = 0; i < 5; i++) await page.click('#settings-button')
  await panel(true) // five clicks end open; make that explicit
  await page.keyboard.press('KeyM')
  await page.keyboard.press('KeyL')
  await page.keyboard.press('KeyE')
  await page.keyboard.press('KeyM')
  await check('settings open after rapid clicks and keys')
  await panel(true)
  await page.evaluate((text) => window.stormPassage.toast.push({ text }), longText)
  for (const wait of [0, 200, 600]) {
    await page.waitForTimeout(wait)
    await check(`settings open +${wait}ms`, wait === 600 ? 'settings' : undefined)
  }
  // Picking another quality shows the apply row; the FPS readout joins the HUD.
  await page.click('#quality [data-value="high"]')
  await page.waitForSelector('#quality-apply:not([hidden])')
  await check('quality apply row', 'quality')
  await page.click('#quality-later')
  await page.click('#quality [data-value="low"]')
  await page.click('#fps-switch')
  await panel(false)
  await page.waitForTimeout(700)
  await check('settings closed, fps shown', 'after-close')
  await panel(true)
  await page.click('#fps-switch')
  await panel(false)

  // 2. Help dialog: opens on H, and never as a toast.
  await page.keyboard.press('KeyH')
  await page.waitForSelector('#help:not([hidden])')
  const helpToast = await page.evaluate(() => [...document.querySelectorAll('.toast')].some((t) => /W Accelerate|Drag to look/.test(t.textContent)))
  if (helpToast) failures.push(`${size.name}: help text appeared as a toast`)
  await check('help dialog', 'help')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#help', { state: 'hidden' })

  // 3. Touch onboarding (touch sizes only).
  if (size.touch) {
    await open(query + '&onboarding=1', false)
    for (let step = 0; step < 3; step++) {
      await check(`onboarding step ${step + 1}`, `coach-${step + 1}`)
      await page.click('#coach .primary')
    }
    await page.waitForSelector('#coach', { state: 'hidden' })
  }
  if (errors.length) failures.push(`${size.name}: page errors: ${errors.join(' | ')}`)
  console.log(`${size.name}: ${seen.length} states checked`)
  await context.close()
}
await browser.close()

if (failures.length) {
  console.error('\nLayout check FAILED:\n' + [...new Set(failures)].map((f) => ' - ' + f).join('\n'))
  process.exit(1)
}
console.log('\nLayout check passed at all sizes. Screenshots are in scratch/.')
