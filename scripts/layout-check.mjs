// Fails when two HUD boxes overlap, or a box leaves the screen, at four screen
// sizes, in the worst case: menus, settings, help, long toasts, onboarding, and
// English text. Also exercises keyboard-only use, focus trapping, saved
// settings and the Esc/P flow. Uses the built single-file game (run
// `npm run build` first, or `npm run check:layout`).
import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const root = resolve(import.meta.dirname, '..')
const game = resolve(root, 'dist/index.html')
if (!existsSync(game)) {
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
  '#menu-button',
  '#settings-button',
  '#help-button',
  '.toast',
  '#objective',
  '#mission-action',
  '#compass',
  '#gauges',
  '#wind',
  '#wave-warning',
  '#radar',
  '#marker .diamond',
  '#marker .arrow',
  '#marker .distance',
  '#zone-bl #camera-button',
  '#zone-bl #horn-button',
  '#zone-bl #power-button',
  '#zone-bl #sonar-button',
  '#zone-bl #photo-button',
  '#zone-bl #boost-button',
  '#gate-board',
  '#viewfinder #shutter',
  '#census',
  '#shot-button',
  '#shot-bar',
  '#shot-preview .card',
  '#zone-bl #focus-button',
  '#stick',
  '#zoom',
  '#steer',
  '#lever',
  '#action-button',
  '#drawer-button',
  '#drawer',
  '#fps',
  '#settings-sheet .sheet',
  '#menu .column',
  '#help .card',
  '#coach .card',
  '#quiz .card',
]
const demoMissions = [1, 2, 3].map((n) => ({
  id: 'm' + n,
  number: n,
  title: `Misi ${n}: Lepas Tambat yang Sangat Panjang Judulnya`,
  summary: 'Ringkasan misi yang cukup panjang supaya baris membungkus dan kartu tetap rapi di layar sempit.',
  story: 'Badai datang dari barat. Kapal harus melewati beberapa pelampung sebelum gelombang berikutnya menghantam.',
  objectives: ['Capai pelampung pertama', 'Capai pelampung kedua', 'Capai pelampung ketiga'],
  stars: n - 1,
  // Long, worst-case wording for the three named goals (12A).
  goalNames: ['Selesaikan misi', 'Tepat waktu (maks. 2:00)', 'Jawab benar pada percobaan pertama: 3 soal'],
  bestGoals: n === 2 ? [true, true, false] : undefined,
  bestScore: n === 2 ? 1234 : 0,
  locked: n === 3,
  // 12F: chapter headings, a closed mission's reason and Nakhoda Daeng's line, all at their longest.
  chapter: n === 1 ? 'Bab 1 · Belajar Berlayar dan Membaca Angin dengan Teliti' : n === 3 ? 'Bab 4 · Rahasia Dasar Laut yang Sangat Dalam dan Gelap' : undefined,
  note: n === 3 ? 'Selesaikan semua misi Bab 2 untuk membukanya, lalu lanjutkan dengan misi berikutnya.' : undefined,
  guide: 'Nakhoda Daeng: "Layar tidak bisa menghadap angin, jadi belajarlah berkelok-kelok sampai tujuan tercapai dengan selamat."',
}))
const demoGoals = [
  { label: 'Selesaikan misi', done: true },
  { label: 'Tepat waktu (maks. 2:00)', done: true },
  { label: 'Jawab benar pada percobaan pertama: 3 soal', done: false },
]

async function measure(page) {
  return page.evaluate((selectors) => {
    const out = []
    for (const selector of selectors)
      for (const [i, el] of document.querySelectorAll(selector).entries()) {
        const style = getComputedStyle(el)
        if (el.closest('[hidden]') || style.display === 'none' || style.visibility === 'hidden') continue
        if (el.closest('#toasts') && getComputedStyle(document.getElementById('toasts')).opacity === '0') continue
        let r = el.getBoundingClientRect()
        // A toast that does not fit is clipped by its column; only the part that shows counts.
        if (el.closest('#toasts')) {
          const c = document.getElementById('toasts').getBoundingClientRect()
          const left = Math.max(r.left, c.left), top = Math.max(r.top, c.top)
          const right = Math.min(r.right, c.right), bottom = Math.min(r.bottom, c.bottom)
          if (right <= left || bottom <= top) continue
          r = { left, top, width: right - left, height: bottom - top }
        }
        if (r.width === 0 || r.height === 0) continue
        out.push({
          id: selector + (i ? '#' + i : ''),
          modal: Boolean(el.closest('#help, #coach, #menu, #quiz, #drawer, #shot-preview')), // the drawer is a pop-up: it covers what is behind it until a choice or 4 s
          // The goal marker floats over the sea; a toast may pass over it.
          overlay: selector.startsWith('#marker') || selector === '#viewfinder #shutter', // the viewfinder frame is see-through; a toast may pass over it
          floating: selector === '#wave-warning',
          toast: selector === '.toast',
          scrolls: Boolean(el.closest('#menu')),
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
    // A menu column may be taller than a short screen; the menu scrolls.
    const tooLow = !b.scrolls && (b.y < -0.5 || b.y + b.h > vh + 0.5)
    if (b.x < -0.5 || b.x + b.w > vw + 0.5 || tooLow)
      found.push(`${label}: ${b.id} leaves the screen (${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)} in ${vw}x${vh})`)
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j]
      // Menus and dialogs are meant to cover the screen behind them.
      if (a.modal || b.modal) continue
      // The big-wave sign floats over the sea and may pass over HUD parts; it only has to stay on screen.
      if (a.floating || b.floating) continue
      if ((a.overlay && b.toast) || (b.overlay && a.toast)) continue
      const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      if (w > 1 && h > 1) found.push(`${label}: ${a.id} overlaps ${b.id} by ${Math.round(w)}x${Math.round(h)}`)
    }
  return found
}

// `node scripts/layout-check.mjs 360x640` runs one size; `--trace` logs saved settings per step.
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const trace = process.argv.includes('--trace')
// `--quiz-only` runs just the quiz states (section H), for quick iteration.
const quizOnly = process.argv.includes('--quiz-only')
// `--dive-only` runs just the dive HUD (section J).
const diveOnly = process.argv.includes('--dive-only')
// `--reef-only` runs just the reef census states (13-0).
const reefOnly = process.argv.includes('--reef-only')
// `--lever-only` runs just the 13A touch layout states (lever + rudder, drawer, dive stick, left-handed, classic).
const leverOnly = process.argv.includes('--lever-only')
const browser = await chromium.launch()
const failures = []
for (const size of sizes.filter((s) => !only.length || only.includes(s.name))) {
  const contexts = []
  const errors = []
  let seen = 0
  const fail = (message) => failures.push(`${size.name}: ${message}`)
  const query = '?debug=1&lightning=off' + (size.touch ? '&controls=touch' : '')

  // Each scenario gets a fresh browser context, so storage starts empty and
  // survives reloads within the scenario. `onboarding=0` hides the touch hints.
  async function tab(extra = '&onboarding=0') {
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: 1,
      hasTouch: size.touch,
      isMobile: size.touch,
    })
    contexts.push(context)
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(pathToFileURL(game) + query + extra)
    await page.waitForSelector('#zone-tl:not([hidden])', { timeout: 90000 })
    await page.waitForSelector('#loading', { state: 'detached', timeout: 5000 })
    return page
  }
  async function check(page, label, shot) {
    if (trace)
      console.log(label.padEnd(36), await page.evaluate(() => {
        try { const v = JSON.parse(localStorage.getItem('storm-passage.settings') ?? 'null'); return v ? `volume=${v.volume} fps=${v.showFps}` : 'NO SETTINGS' } catch { return 'unreadable' }
      }).catch(() => 'n/a'))
    const result = await measure(page)
    seen++
    for (const p of problems(result, `${size.name} ${label}`)) failures.push(p)
    if (shot) await page.screenshot({ path: resolve(root, `scratch/layout-${size.name}-${shot}.png`) })
  }
  const screen = (page) => page.evaluate(() => window.stormPassage.flow.screen)
  const expectScreen = async (page, want, label) => {
    const got = await screen(page)
    if (got !== want) fail(`${label}: expected screen "${want}", got "${got}"`)
  }
  const sheetOpen = (page) => page.evaluate(() => !document.getElementById('settings-sheet').hidden)
  const openSheet = async (page) => {
    if (!(await sheetOpen(page))) {
      // While a menu is up it covers the HUD button, so use the menu's own button.
      const opener = await page.evaluate(() => {
        const menu = document.getElementById('menu')
        if (menu.hidden) return '#settings-button'
        return menu.dataset.screen === 'paused' ? '#pause-settings' : '#menu-settings'
      })
      await page.click(opener)
    }
    await page.waitForSelector('#settings-sheet:not([hidden])')
  }
  const closeSheet = async (page) => {
    if (await sheetOpen(page)) await page.click('#settings-close')
    await page.waitForSelector('#settings-sheet', { state: 'hidden' })
  }

  try {
  let page
  // ── 13-0: the reef census: the marker at the surface, the guide under water, and the census over a plot ──
  async function reefStates() {
  page = await tab()
  await page.evaluate(() => window.stormPassage.flow.launch('sensus-terumbu'))
  await page.waitForSelector('#objective:not([hidden])')
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('1.')), null, { timeout: 25000 }).catch(() => {})
  await check(page, '13-0 reef mission at the surface: card "Terumbu A", radar letters and the numbered hint', 'reef-surface')
  {
    const info = await page.evaluate(() => window.stormPassage.reefInfo())
    const A = info.plots[0]
    const b = await page.evaluate(() => window.stormPassage.gates().boat)
    const h = Math.atan2(A.x - b.x, -(A.z - b.z))
    await page.evaluate(([x, z, heading]) => window.stormPassage.warp(x, z, heading), [A.x - Math.sin(h) * 70, A.z + Math.cos(h) * 70, h])
    await page.waitForTimeout(800)
    await page.evaluate(() => window.stormPassage.forceDive())
    await page.waitForFunction(() => window.stormPassage.diveState().phase === 'under', null, { timeout: 90000 })
    await page.waitForSelector('#depth:not([hidden])')
    const origin = (await page.evaluate(() => window.stormPassage.reefInfo())).origin
    await page.evaluate(([x, z]) => { window.stormPassage.diveTo(x, z, 0); window.stormPassage.diveY(-3) }, [A.x - origin.x, A.z - origin.z])
    await page.waitForSelector('#census:not([hidden])', { timeout: 20000 })
    await page.waitForTimeout(1200)
    // The warp above scares the fish (a toast) and can stack a second one for a few seconds: look at the settled state.
    await page.waitForFunction(() => document.querySelectorAll('.toast').length <= 1, null, { timeout: 15000 })
    await check(page, '13-0 census over a plot, close enough to the coral', 'reef-census-ready')
    const B = info.plots[1]
    await page.evaluate(([x, z]) => { window.stormPassage.diveTo(x, z, 0); window.stormPassage.diveY(-2.4) }, [B.x - origin.x, B.z - origin.z])
    await page.waitForFunction(() => document.getElementById('census-start').disabled, null, { timeout: 20000 })
    await page.waitForFunction(() => document.querySelectorAll('.toast').length <= 1, null, { timeout: 15000 })
    await check(page, '13-0 census over the bleached plot, still too high ("Turun mendekati karang")', 'reef-census-high')
    await page.evaluate(([x, z]) => { window.stormPassage.diveTo(x, z, 0); window.stormPassage.diveY(-3) }, [A.x - origin.x, A.z - origin.z])
    await page.waitForFunction(() => !document.getElementById('census-start').disabled, null, { timeout: 20000 })
    await page.click('#census-start')
    await page.waitForFunction(() => document.getElementById('census').dataset.mode === 'run', null, { timeout: 20000 })
    await page.waitForFunction(() => document.querySelectorAll('.toast').length <= 1, null, { timeout: 15000 })
    await check(page, '13-0 census running', 'reef-census-run')
  }
  await page.close()
  }
  // ── 13B: photo mode (all sizes) ──
  async function shotStates() {
    const start = async (page, id = 'lepas-tambat') => {
      await page.evaluate((m) => window.stormPassage.flow.launch(m), id)
      await page.waitForSelector('#objective:not([hidden])')
      await page.waitForTimeout(800)
    }
    page = await tab()
    await start(page)
    await page.click('#shot-button')
    await page.waitForSelector('#shot-bar:not([hidden])')
    await page.waitForTimeout(400)
    await check(page, '13B photo mode: the HUD is gone, the bar is shown', 'shot-mode')
    await page.click('#shot-shoot')
    await page.waitForSelector('#shot-preview:not([hidden]) .shot-image', { timeout: 20000 })
    await check(page, '13B preview with Share and Save', 'shot-preview-play')
    await page.click('#shot-close')
    await page.click('#shot-cancel')
    await page.waitForSelector('#shot-bar', { state: 'hidden' })
    await page.close()

  }
  // ── 13A: the lever + rudder touch layout (touch sizes only) ──
  async function leverStates() {
    if (!size.touch) return
    const reload = async (page, patch) => {
      await page.evaluate((p) => localStorage.setItem('storm-passage.settings', JSON.stringify(p)), patch)
      await page.reload()
      await page.waitForSelector('#zone-tl:not([hidden])', { timeout: 90000 })
      await page.waitForSelector('#loading', { state: 'detached', timeout: 5000 })
    }
    const start = async (page, id = 'lepas-tambat') => {
      await page.evaluate((m) => window.stormPassage.flow.launch(m), id)
      await page.waitForSelector('#objective:not([hidden])')
      await page.waitForTimeout(800)
    }
    page = await tab()
    await start(page)
    await check(page, '13A lever and rudder at the surface', 'lever-surface')
    await page.click('#drawer-button')
    await page.waitForSelector('#drawer:not([hidden])')
    await check(page, '13A drawer open (labelled buttons)', 'lever-drawer')
    await page.click('#drawer-button')
    await page.close()
    // Under water: free roam, where the dive button is always allowed.
    page = await tab()
    await page.click('#menu-free')
    await page.waitForSelector('#drawer-button:not([hidden])')
    await page.evaluate(() => window.stormPassage.forceDive())
    await page.waitForFunction(() => window.stormPassage.diveState().phase === 'under', null, { timeout: 90000 })
    await page.waitForSelector('#depth:not([hidden])')
    await page.waitForTimeout(600)
    await check(page, '13A under water: dive stick and speed lever', 'lever-dive')
    await page.evaluate(() => window.stormPassage.toast.push({ text: 'Dasar dekat: 2 m! Naik sedikit.' }))
    await check(page, '13A under water with a toast', 'lever-dive-toast')
    await page.close()

    page = await tab()
    await reload(page, { leftHanded: true })
    await start(page)
    await check(page, '13A left-handed: lever left, rudder right', 'lever-left')
    await page.click('#drawer-button')
    await page.waitForSelector('#drawer:not([hidden])')
    await check(page, '13A left-handed with the drawer open', 'lever-left-drawer')
    await page.close()

    page = await tab()
    await reload(page, { touchSize: 'large', controlOpacity: 100 })
    await start(page)
    await check(page, '13A large controls', 'lever-large')
    await page.close()

    page = await tab()
    await reload(page, { controlStyle: 'classic' })
    await start(page)
    await check(page, '13A classic joystick style', 'lever-classic')
    await page.close()
  }
  if (leverOnly) {
    await shotStates()
    await leverStates()
  } else if (reefOnly) {
    await reefStates()
  } else {
  if (!quizOnly && !diveOnly) {
  // ── A. Main menu, then free roam with the worst-case HUD ──
  page = await tab()
  await check(page, 'main menu', 'menu')
  await expectScreen(page, 'menu', 'at start')
  const focusedFirst = await page.evaluate(() => document.activeElement?.id)
  if (focusedFirst !== 'menu-missions') fail(`main menu should focus "menu-missions", focus is on "${focusedFirst}"`)
  await page.click('#menu-free')
  await page.waitForSelector('#menu', { state: 'hidden' })
  await expectScreen(page, 'playing', 'after Free Roam')
  await check(page, 'free roam idle', 'idle')
  await page.evaluate((text) => {
    for (const n of [1, 2, 3]) window.stormPassage.toast.push({ text: `${n}. ${text}` })
  }, longText)
  await check(page, 'three long toasts', 'toasts')
  await page.evaluate(() =>
    window.stormPassage.toast.push({ kind: 'warn', text: 'Turunkan?', action: { label: 'Turunkan' }, duration: 0 }),
  )
  await check(page, 'warn toast with action')
  for (const key of ['KeyM', 'KeyL', 'KeyE', 'KeyM', 'KeyL', 'KeyE']) await page.keyboard.press(key)
  await check(page, 'after rapid keys')

  // Settings sheet: open and close repeatedly, then every control in it.
  for (let i = 0; i < 3; i++) {
    await openSheet(page)
    await closeSheet(page)
  }
  await openSheet(page)
  await page.evaluate((text) => window.stormPassage.toast.push({ text }), longText)
  for (const wait of [0, 200, 600]) {
    await page.waitForTimeout(wait)
    await check(page, `settings open +${wait}ms`, wait === 600 ? 'settings' : undefined)
  }
  await page.click('#quality [data-value="high"]')
  await page.waitForSelector('#quality-apply:not([hidden])')
  await check(page, 'quality apply row', 'quality')
  await page.click('#quality-later')
  await page.click('#quality [data-value="low"]')
  await page.click('#fps-switch')
  await page.evaluate(() => {
    const r = document.getElementById('volume-range')
    r.value = '35'
    r.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await closeSheet(page)
  await page.waitForTimeout(700)
  await check(page, 'settings closed, fps shown', 'after-close')

  // Focus stays inside the sheet however many times Tab is pressed; Esc closes it.
  await openSheet(page)
  for (let i = 0; i < 45; i++) await page.keyboard.press('Tab')
  const inside = await page.evaluate(() => document.getElementById('settings-sheet').contains(document.activeElement))
  if (!inside) fail('Tab left the settings sheet')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#settings-sheet', { state: 'hidden' })
  await expectScreen(page, 'playing', 'Esc inside settings must not pause the game')

  // Help is a dialog, not a toast.
  await page.keyboard.press('KeyH')
  await page.waitForSelector('#help:not([hidden])')
  const helpAsToast = await page.evaluate(() =>
    [...document.querySelectorAll('.toast')].some((t) => /W Accelerate|Drag to look|Tambah kecepatan/.test(t.textContent)),
  )
  if (helpAsToast) fail('help text appeared as a toast')
  await check(page, 'help dialog', 'help')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#help', { state: 'hidden' })

  // ── B. Pause menu and the Esc / P flow ──
  await page.keyboard.press('Escape')
  await page.waitForSelector('#menu:not([hidden])')
  await expectScreen(page, 'paused', 'Esc while playing')
  await check(page, 'pause menu', 'pause')
  const resumeFocus = await page.evaluate(() => document.activeElement?.id)
  if (resumeFocus !== 'pause-resume') fail(`pause menu should focus "pause-resume", focus is on "${resumeFocus}"`)
  await page.keyboard.press('Escape')
  await expectScreen(page, 'playing', 'Esc while paused')
  await page.keyboard.press('KeyP')
  await expectScreen(page, 'paused', 'P while playing')
  await page.keyboard.press('Enter') // keyboard only: Resume is focused
  await expectScreen(page, 'playing', 'Enter on Resume')
  await page.click('#menu-button')
  await expectScreen(page, 'paused', 'menu button')
  await page.click('#pause-settings')
  await page.waitForSelector('#settings-sheet:not([hidden])')
  await check(page, 'settings over pause menu', 'pause-settings')
  await page.keyboard.press('Escape')
  await expectScreen(page, 'paused', 'Esc closes settings only')
  await page.click('#pause-help')
  await page.waitForSelector('#help:not([hidden])')
  await check(page, 'help over pause menu')
  await page.keyboard.press('Escape')
  await page.click('#pause-quit')
  await expectScreen(page, 'menu', 'quit to menu')

  // ── C. Missions, briefing and result with demo data ──
  await page.evaluate((cards) => window.stormPassage.demoMissions(cards), demoMissions)
  await page.click('#menu-missions')
  await check(page, 'mission list', 'missions')
  await page.click('[data-mission="m1"]')
  await check(page, 'briefing', 'briefing')
  await page.evaluate((goals) => {
    const { flow, menu } = window.stormPassage
    flow.start('mission')
    flow.finish()
    menu.showResult({ success: true, title: 'Misi 1', time: '01:42', hull: '84%', stars: 2, hasNext: true, goals, score: 2345, record: true, level: 'Normal', coins: { earned: 174, total: 12345 } })
  }, demoGoals)
  await check(page, 'result (success)', 'result')
  await page.evaluate(() => {
    const { flow, menu } = window.stormPassage
    flow.restart()
    flow.finish()
    menu.showResult({ success: false, title: 'Misi 1', reason: 'Kapal rusak berat.', time: '00:51', stars: 0, hasNext: false, canResume: true, level: 'Sulit' })
  })
  await check(page, 'result (failed)')
  await page.evaluate(() => {
    const { flow, menu } = window.stormPassage
    flow.restart()
    flow.finish()
    menu.showResult({ success: false, title: 'Misi 1', reason: 'Waktu habis.', time: '05:00', stars: 0, hasNext: false })
  })
  await check(page, 'result (failed, no checkpoint)')
  await page.evaluate(() => window.stormPassage.flow.toMenu())

  // ── D. Saved settings survive a reload ──
  await page.reload()
  await page.waitForSelector('#zone-tl:not([hidden])', { timeout: 90000 })
  await openSheet(page)
  const volume = await page.inputValue('#volume-range')
  const fpsOn = await page.isChecked('#fps-switch')
  if (volume !== '35') fail(`volume did not persist (got ${volume})`)
  if (!fpsOn) fail('FPS switch did not persist')

  // ── E. English: switch live and check the longer words still fit ──
  await page.click('#language [data-value="en"]')
  await page.waitForFunction(() => document.documentElement.lang === 'en')
  await check(page, 'settings in English', 'english-settings')
  await closeSheet(page)
  await check(page, 'main menu in English', 'english-menu')
  const freeLabel = await page.textContent('#menu-free')
  if (!/Free Roam/.test(freeLabel ?? '')) fail(`language did not switch (menu says "${freeLabel}")`)
  await page.close()

  // ── F. Touch onboarding (touch sizes only) ──
  if (size.touch) {
    page = await tab('&onboarding=1')
    await page.click('#menu-free')
    for (let step = 0; step < 3; step++) {
      await page.waitForSelector('#coach:not([hidden])')
      await check(page, `onboarding step ${step + 1}`, `coach-${step + 1}`)
      await page.click('#coach .primary')
    }
    await page.waitForSelector('#coach', { state: 'hidden' })
    await page.close()
  }

  // ── G. A real mission: objective line, toasts, real mission list, journal ──
  page = await tab()
  await page.click('#menu-missions')
  await check(page, 'real mission list', 'real-missions')
  await page.click('[data-mission="lepas-tambat"]')
  await page.click('#briefing-sail')
  await page.waitForSelector('#objective:not([hidden])')
  await page.waitForFunction(() => document.getElementById('objective-text').textContent.length > 0)
  await check(page, 'mission objective', 'objective')
  await page.evaluate((text) => {
    for (const n of [1, 2, 3]) window.stormPassage.toast.push({ text: `${n}. ${text}` })
  }, longText)
  await check(page, 'objective with three long toasts', 'objective-toasts')
  // Mission 1 has wind: the wind dial, the battery bar beside the hull bar and the Sail / Engine button are shown.
  await page.evaluate(() => {
    const sp = window.stormPassage
    sp.hull.value = 35
    sp.setBattery(0.2)
    sp.togglePower()
    sp.refreshHud()
  })
  await check(page, 'wind HUD: engine on, low battery and hull', 'wind-engine')
  // 12C2: the nature info card (the quiz card in a new role), in Indonesian and with the teacher note.
  for (const kind of ['waterspout', 'current']) {
    await page.evaluate((kind) => { window.__info = window.stormPassage.showNature(kind) }, kind)
    await page.waitForSelector('#quiz:not([hidden]) .quiz-fact')
    await check(page, `nature info card: ${kind}`, `nature-${kind}`)
    await page.click('#quiz .quiz-next')
    await page.waitForSelector('#quiz', { state: 'hidden' })
  }
  // 12C: the big-wave sign on each edge, and the cargo bar beside hull and battery.
  for (const [name, rel] of [['ahead', 0], ['right', Math.PI / 2], ['behind', Math.PI], ['left', -Math.PI / 2], ['corner', 0.9]]) {
    await page.evaluate((rel) => {
      window.stormPassage.forceHud({ wave: { rel, eta: 4.2 }, cargo: 60 })
      window.stormPassage.refreshHud()
    }, rel)
    await check(page, `big-wave sign ${name} with cargo bar`, `wave-${name}`)
  }
  await page.evaluate(() => {
    window.stormPassage.forceHud({})
    window.stormPassage.refreshHud()
  })
  await page.evaluate(() => window.stormPassage.flow.toMenu())
  await page.waitForSelector('#menu-journal')
  await page.click('#menu-journal')
  await check(page, 'journal', 'journal')
  // 12D10: the Explorer's Notebook with a full entry, an entry with one point, one without data, and the longest texts.
  await page.evaluate(() => {
    const line = (n) => Array.from({ length: n }, (_, i) => ({ t: i * 2, x: 0, z: -i * 3, d: 300 - i * 24 }))
    const base = { windFrom: 0.5, windSpeed: 8, actual: 'BD', runs: 1, supported: true }
    window.stormPassage.seedNotebook([
      { ...base, id: 'tembok-air:waterspout', mission: 'tembok-air', kind: 'waterspout', samples: line(11), prediction: 'TL', result: 'salah', conclusion: 'Puting beliung bergerak searah dengan tiupan angin, bukan melawan arah angin, dan juga tidak acak sama sekali sepanjang pengamatan.', runs: 12 },
      { ...base, id: 'sinyal-darurat:ship', mission: 'sinyal-darurat', kind: 'ship', samples: line(1), prediction: 'BD', result: 'benar', conclusion: null, supported: null },
      { ...base, id: 'x:ship', mission: 'x', kind: 'ship', samples: [], prediction: null, actual: null, result: null, conclusion: null, supported: null },
    ])
  })
  await check(page, 'journal with notebook', 'journal-notebook')
  await page.evaluate(() => window.stormPassage.seedNotebook([]))
  await page.click('#journal-back')
  // 12E: the shipyard with an empty purse, then rich with every look open and every part maxed.
  await page.click('#menu-shipyard')
  await check(page, 'shipyard', 'shipyard')
  await page.evaluate(() => {
    window.stormPassage.giveCoins(99999)
    window.stormPassage.giveStars(30)
  })
  for (const part of ['layar', 'lambung', 'baterai', 'lampu']) for (let i = 0; i < 3; i++) await page.click(`#yard-buy-${part}`).catch(() => {})
  await page.click('#yard-sail-kawung')
  await page.click('#yard-hull-biru')
  await check(page, 'shipyard maxed with looks', 'shipyard-rich')
  await page.click('#yard-back')
  // 13E: After the Voyage. Locked first; then open with the campaign done, the page with a long day and every badge, and the
  // mission page with its Remix and Expert buttons.
  if (!(await page.evaluate(() => document.getElementById('menu-after')?.getAttribute('aria-disabled') === 'true'))) fail('After the Voyage must be locked before chapter 4 is done')
  await check(page, 'main menu with the locked After the Voyage', 'menu-after-locked')
  await page.evaluate(() => window.stormPassage.giveStars(48))
  await page.click('#menu-after')
  await page.waitForSelector('#after-daily')
  await check(page, 'after the voyage (nothing done yet)', 'after')
  await page.evaluate(() => {
    const day = { stars: 3, time: 200, score: 2500 }
    const daily = {}
    for (let i = 1; i <= 9; i++) daily[`2026120${i}`] = day
    daily[`${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}`] = day
    const practice = {}
    for (const t of ['angin', 'bintang', 'biota', 'bunyi', 'cuaca', 'dasarlaut', 'energi', 'fenomena', 'kecepatan', 'keselamatan', 'kompas', 'laut', 'lingkungan', 'nusantara', 'paus', 'petir', 'pulang', 'skala']) practice[t] = { best: 9, last: 7, total: 10, rounds: 3 }
    const expert = Object.fromEntries(['peta-gema', 'sungai-dasar', 'turun-ke-palung', 'lepas-tambat'].map((id) => [id, { stars: 3, time: 100 }]))
    window.stormPassage.seedAfter({ daily, practice, expert, remix: { 'lepas-tambat': { stars: 3, time: 90, score: 2000, runs: 2 } }, genRight: 25 })
  })
  await page.click('#after-back')
  await page.click('#menu-after')
  await page.waitForSelector('#after-daily')
  await check(page, 'after the voyage (days sailed, practice chart, badges)', 'after-done')
  await page.click('#after-back')
  await page.click('#menu-missions')
  await page.click('[data-mission="lepas-tambat"]')
  await page.waitForSelector('#briefing-remix')
  await check(page, 'briefing with Remix and Expert Mode', 'briefing-after')
  await page.click('#briefing-back')
  await page.click('#missions-back')
  await page.close()
  // The same page in English, the longest texts.
  page = await tab('&onboarding=0&lang=en')
  await page.evaluate(() => window.stormPassage.giveStars(48))
  await page.click('#menu-after')
  await page.waitForSelector('#after-daily')
  await check(page, 'after the voyage in English', 'after-en')
  await page.click('#after-back')
  await page.click('#menu-missions')
  await page.click('[data-mission="lepas-tambat"]')
  await page.waitForSelector('#briefing-remix')
  await check(page, 'briefing with Remix and Expert Mode in English', 'briefing-after-en')
  await page.close()

  }
  if (!diveOnly) {
  // ── H. Quiz card, summary and teacher list (worst case: the longest question, English) ──
  page = await tab('&onboarding=0&guru=1')
  await page.click('#menu-missions')
  await page.click('#menu .teacher > summary')
  await check(page, 'teacher list', 'teacher')
  await page.click('#missions-back')
  await page.click('#menu-free')
  await expectScreen(page, 'playing', 'free roam before quiz')
  await page.evaluate(() => {
    window.stormPassage.quiz.reset()
    window.__quizDone = window.stormPassage.quiz.ask('pulang-2')
  })
  await page.waitForSelector('#quiz:not([hidden])')
  await check(page, 'quiz question', 'quiz-question')
  const quizFocus = await page.evaluate(() => document.getElementById('quiz').contains(document.activeElement))
  if (!quizFocus) fail('quiz card did not take focus')
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab')
  if (!(await page.evaluate(() => document.getElementById('quiz').contains(document.activeElement)))) fail('Tab left the quiz card')
  await page.keyboard.press('Escape')
  await expectScreen(page, 'playing', 'Esc must not pause while a quiz card is open')
  if (await page.evaluate(() => document.getElementById('quiz').hidden)) fail('Esc closed the quiz card')
  // First a wrong answer (the hint shows), then the right one.
  const right = await page.evaluate(() => window.stormPassage.quiz.answerOf('pulang-2'))
  const texts = await page.$$eval('.quiz-choice', (nodes) => nodes.map((n) => n.textContent.replace(/^\d/, '')))
  const wrongAt = texts.findIndex((text) => text !== right)
  await (await page.$$('.quiz-choice'))[wrongAt].click()
  await page.waitForSelector('.quiz-verdict.wrong')
  await check(page, 'quiz hint after a wrong answer', 'quiz-hint')
  await (await page.$$('.quiz-choice'))[texts.findIndex((text) => text === right)].click()
  await page.waitForSelector('.quiz-next')
  await check(page, 'quiz explanation', 'quiz-explain')
  await page.click('.quiz-next')
  await page.waitForSelector('#quiz', { state: 'hidden' })
  const outcome = await page.evaluate(() => window.__quizDone)
  if (!outcome || outcome.id !== 'pulang-2') fail('quiz did not resolve with its outcome')
  // 13E: the Expert Mode countdown on the longest question.
  await page.evaluate(() => {
    window.__quizDone = window.stormPassage.quiz.askTimed('pulang-2', 12)
  })
  await page.waitForSelector('#quiz-timer')
  await check(page, 'quiz question with the expert timer', 'quiz-timer')
  const right2 = await page.evaluate(() => window.stormPassage.quiz.answerOf('pulang-2'))
  const texts2 = await page.$$eval('.quiz-choice', (nodes) => nodes.map((n) => n.textContent.replace(/^[0-9]/, '')))
  await (await page.$$('.quiz-choice'))[texts2.findIndex((text) => text === right2)].click()
  await page.waitForSelector('.quiz-next')
  await page.click('.quiz-next')
  await page.waitForSelector('#quiz', { state: 'hidden' })
  await page.evaluate(() => {
    window.__quizDone = window.stormPassage.quiz.ask('paus-2')
  })
  await page.waitForSelector('#quiz:not([hidden])')
  await page.keyboard.press('1')
  await page.keyboard.press('2')
  await page.keyboard.press('3')
  await page.waitForSelector('.quiz-next')
  await page.click('.quiz-next')
  await page.evaluate(() => {
    window.__summary = window.stormPassage.quiz.summary('Misi demo dengan judul yang cukup panjang')
  })
  await page.waitForSelector('#quiz:not([hidden])')
  await check(page, 'quiz summary', 'quiz-summary')
  // 13B: "Save Voyage Card" opens the picture preview over the summary.
  await page.click('#summary-shot')
  await page.waitForSelector('#shot-preview:not([hidden]) .shot-image')
  await check(page, 'picture preview over the quiz summary', 'shot-preview')
  await page.click('#shot-close')
  await page.waitForSelector('#shot-preview', { state: 'hidden' })
  await page.click('.quiz-actions .quiz-choice')
  await page.waitForSelector('#quiz', { state: 'hidden' })
  await expectScreen(page, 'playing', 'after the quiz')
  await page.close()
  page = await tab('&onboarding=0&lang=en')
  await page.click('#menu-free')
  await page.evaluate(() => {
    window.stormPassage.quiz.reset()
    window.stormPassage.quiz.ask('kompas-2', true)
  })
  await page.waitForSelector('#quiz:not([hidden]) .quiz-new')
  await check(page, 'quiz question in English with the New! ribbon', 'quiz-english')
  await page.close()

  // ── I. The new mission HUDs: coordinate card with the help button, thunder count, plan question ──
  page = await tab()
  await page.evaluate(() => window.stormPassage.flow.launch('cari-pelampung'))
  await page.waitForSelector('#objective:not([hidden])')
  await page.waitForSelector('#mission-action:not([hidden])')
  await page.waitForFunction(() => document.getElementById('objective-text').textContent.includes('\n'))
  await check(page, 'coordinate goal with help button', 'coordinate')
  await page.evaluate((text) => {
    for (const n of [1, 2, 3]) window.stormPassage.toast.push({ text: `${n}. ${text}` })
  }, longText)
  await check(page, 'coordinate goal with three long toasts', 'coordinate-toasts')
  await page.click('#mission-action')
  await page.waitForSelector('#mission-action', { state: 'hidden' })
  await check(page, 'coordinate goal after asking help', 'coordinate-help')
  await page.evaluate(() => window.stormPassage.flow.toMenu())
  await page.evaluate(() => window.stormPassage.flow.launch('jarak-petir'))
  await page.waitForSelector('#mission-action:not([hidden])')
  await check(page, 'thunder: call a strike', 'thunder-call')
  await page.click('#mission-action')
  await page.waitForFunction(() => document.getElementById('mission-action').textContent.length > 0 && !document.getElementById('mission-action').hidden)
  await check(page, 'thunder: start counting', 'thunder-start')
  await page.click('#mission-action')
  await check(page, 'thunder: stop', 'thunder-stop')
  await page.evaluate(() => window.stormPassage.flow.toMenu())
  await page.evaluate(() => window.stormPassage.flow.launch('pulang-sebelum-badai'))
  await page.waitForSelector('#quiz:not([hidden])')
  await check(page, 'plan question before leaving', 'plan')
  await page.close()
  // ── K. Star mission: compass and radar are dark, the hint is long, and help brings them back ──
  for (const lang of ['id', 'en']) {
    page = await tab(`&onboarding=0&lang=${lang}`)
    await page.evaluate(() => window.stormPassage.flow.launch('bintang-penunjuk'))
    await page.waitForSelector('#mission-action:not([hidden])')
    await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent.length > 120), null, { timeout: 120000 })
    await check(page, `star mission: dark instruments and the hint (${lang})`, `star-mission-${lang}`)
    const dark = await page.evaluate(
      () => getComputedStyle(document.getElementById('compass')).visibility === 'hidden' && document.getElementById('radar').hidden,
    )
    if (!dark) fail('compass and radar should be dark in the star mission')
    await page.click('#mission-action')
    await page.waitForSelector('#mission-action', { state: 'hidden' })
    const back = await page.evaluate(
      () => getComputedStyle(document.getElementById('compass')).visibility !== 'hidden' && !document.getElementById('radar').hidden,
    )
    if (!back) fail('compass and radar should come back after asking for help')
    await check(page, `star mission after asking help (${lang})`, `star-help-${lang}`)
    await page.close()
  }
  }
  // ── L. 12F missions: the cargo bar, the surface sonar, the race question and the foggy-night hint ──
  for (const [id, label] of [['antar-rempah', 'cargo'], ['peta-gema', 'sonar'], ['kabut-malam', 'fog']]) {
    page = await tab()
    await page.evaluate((m) => window.stormPassage.flow.launch(m), id)
    await page.waitForSelector('#objective:not([hidden])')
    // The hint toast can queue behind the fog warning: wait for it a while, then check what is on screen anyway.
    await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent.length > 100), null, { timeout: 25000 }).catch(() => {})
    if (id === 'antar-rempah' && (await page.evaluate(() => document.getElementById('cargo').hidden))) fail('the cargo bar should show in Antar Rempah')
    if (id === 'peta-gema' && (await page.evaluate(() => document.getElementById('sonar-button').hidden))) fail('the sonar button should show at the surface in Peta Gema')
    await check(page, `12F mission: ${label} (${id})`, `f-${label}`)
    await page.close()
  }
  page = await tab()
  await page.evaluate(() => window.stormPassage.flow.launch('lomba-pinisi'))
  await page.waitForSelector('#quiz:not([hidden]) .quiz-card')
  await check(page, 'race: the first question, before the clock', 'race-question')
  await page.close()
  await reefStates()
  await leverStates()
  await shotStates()
  // ── J. Dive mode: button under the radar, depth gauge and the surface button ──
  page = await tab()
  await page.click('#menu-free')
  await page.waitForSelector('#menu', { state: 'hidden' })
  await page.waitForSelector('#dive-button:not([hidden])')
  await check(page, 'free roam with dive button and sonar button', 'dive-button')
  // 12D: the answer-gate board at its longest (140-character question, long choices), with the Ready button;
  // then after a wrong gate with a stored power; then the other question forms on the card.
  const longQ = 'Sebuah kapal berlayar dari pulau A menuju pulau B melawan angin dari arah timur laut sejauh dua belas kilometer. Ke mana haluannya?'.slice(0, 140)
  const board = (over) => ({
    combo: 'Kombo ×3 · Semangat 60%',
    question: longQ,
    rows: [
      { label: 'A', text: 'Menghadap ke barat daya', state: 'open' },
      { label: 'B', text: 'Menghadap ke timur laut, tepat melawan arah angin', state: 'open' },
      { label: 'C', text: 'Menghadap ke tenggara', state: 'open' },
    ],
    note: '',
    noteKind: '',
    ready: 'Siap',
    ...over,
  })
  await page.evaluate((v) => window.stormPassage.demoGate(v), board())
  await page.waitForSelector('#gate-board:not([hidden])')
  await check(page, 'gate board: longest question with the Ready button', 'gate-board')
  await page.evaluate((v) => window.stormPassage.demoGate(v, true), board({ ready: null, note: 'Gerbang B salah.', noteKind: 'wrong', rows: [{ label: 'A', text: 'Menghadap ke barat daya', state: 'open' }, { label: 'B', text: 'Menghadap ke timur laut, tepat melawan arah angin', state: 'sunk' }, { label: 'C', text: 'Menghadap ke tenggara', state: 'open' }] }))
  // In the lever style the button sits in the closed drawer (display: none), so wait for it to be unhidden, not visible.
  await page.waitForFunction(() => !document.getElementById('boost-button').hidden)
  await check(page, 'gate board after a wrong gate, with a stored power', 'gate-wrong')
  await page.click('#gate-board')
  await check(page, 'gate board enlarged by a tap', 'gate-big')
  await page.evaluate(() => window.stormPassage.demoGate(null))
  const base = { petunjuk: 'petunjuk', pembahasan: 'pembahasan', tingkat: 1 }
  const forms = [
    { id: 'demo-angka', bentuk: 'angka', jawabAngka: 12, toleransi: 1, satuan: 'km', pilihan: [], benar: 0, tanya: longQ },
    { id: 'demo-arah', bentuk: 'arah', jawabArah: 'TL', pilihan: [], benar: 0, tanya: 'Angin bertiup dari barat daya. Ke arah mana angin itu bergerak?' },
    { id: 'demo-urut', bentuk: 'urutkan', pilihan: ['Lamun dan alga', 'Ikan kecil', 'Ikan kakap', 'Hiu'], benar: 0, tanya: 'Urutkan rantai makanan laut dari produsen sampai pemangsa puncak.' },
    { id: 'demo-bs', bentuk: 'benar-salah', pilihan: ['Benar', 'Salah'], benar: 0, tanya: 'Lumba-lumba adalah mamalia yang bernapas dengan paru-paru.' },
  ]
  for (const f of forms) {
    await page.evaluate((q) => { window.__ask = window.stormPassage.quiz.askNew(q) }, { ...base, ...f })
    await page.waitForSelector('#quiz:not([hidden]) .quiz-card')
    await check(page, `question form: ${f.bentuk}`, `form-${f.bentuk}`)
    if (f.bentuk === 'angka') {
      await page.fill('#quiz-number', '12')
      await page.click('.quiz-number .quiz-next')
    } else if (f.bentuk === 'arah') await page.click('.quiz-dir:has(b:text-is("TL"))')
    else if (f.bentuk === 'urutkan') {
      for (const item of f.pilihan) await page.click(`.quiz-order:has-text("${item}")`)
      await page.click('.quiz-actions .quiz-next >> nth=0')
    } else await page.click('.quiz-choice >> nth=0')
    await page.waitForSelector('.quiz-feedback .quiz-next')
    await check(page, `question form: ${f.bentuk}, answered right`, undefined)
    await page.click('.quiz-feedback .quiz-next')
    await page.waitForSelector('#quiz', { state: 'hidden' })
  }
  // 12C3: the sonar card with a profile (pings 60 m apart), then closed again.
  await page.evaluate(() => { window.__sonar = window.stormPassage.showSonar() })
  await page.waitForSelector('#quiz:not([hidden]) .sonar-chart')
  await check(page, 'sonar card with profile', 'sonar-card')
  await page.click('#quiz .quiz-next:last-of-type')
  await page.waitForSelector('#quiz', { state: 'hidden' })
  await page.evaluate(() => window.stormPassage.forceDive())
  await page.waitForFunction(() => window.stormPassage.diveState().phase === 'under', null, { timeout: 90000 })
  await page.waitForSelector('#depth:not([hidden])')
  await page.waitForSelector('#dive-extra:not([hidden])')
  await check(page, 'under water: depth gauge with pressure, temperature and salinity', 'dive-under')
  await page.evaluate((text) => {
    for (const n of [1, 2, 3]) window.stormPassage.toast.push({ text: `${n}. ${text}` })
  }, longText)
  await check(page, 'under water with three long toasts', 'dive-toasts')
  // 12C4: photo mode (viewfinder), identification key, Biota Card, food web.
  await page.evaluate(() => window.stormPassage.photo())
  await page.waitForSelector('#viewfinder:not([hidden])')
  await check(page, 'photo mode: viewfinder with shutter and hint', 'photo-frame')
  await page.evaluate(() => window.stormPassage.photo())
  await page.waitForSelector('#viewfinder', { state: 'hidden' })
  await page.evaluate(() => { window.__key = window.stormPassage.showKey('karang') })
  await page.waitForSelector('#quiz:not([hidden]) .quiz-choice')
  await check(page, 'identification key: first question', 'key-question')
  await page.click('#quiz .quiz-next:last-of-type')
  await page.waitForSelector('#quiz', { state: 'hidden' })
  await page.evaluate(() => { window.__bio = window.stormPassage.showBiota('kuda-laut') })
  await page.waitForSelector('#quiz:not([hidden]) .quiz-next')
  await check(page, 'biota card', 'biota-card')
  await page.click('#quiz .quiz-next')
  await page.waitForSelector('#quiz', { state: 'hidden' })
  await page.evaluate(() => { window.__web = window.stormPassage.showWeb(['lamun', 'penyu-hijau', 'zooplankton', 'fitoplankton', 'ikan-kakatua', 'hiu-paus']) })
  await page.waitForSelector('#quiz:not([hidden]) .quiz-choice')
  await check(page, 'food web card', 'web-card')
  await page.click('#quiz .quiz-next:has-text("Tutup")')
  await page.waitForSelector('#quiz', { state: 'hidden' })
  await page.evaluate(() => { window.__census = window.stormPassage.showCensus({ sehat: { counted: 15, truth: 18 } }) })
  await page.waitForSelector('#quiz:not([hidden]) .quiz-next')
  await check(page, 'census result with one plot', 'census-one')
  await page.click('#quiz .quiz-next:last-of-type')
  await page.waitForSelector('#quiz', { state: 'hidden' })
  await page.evaluate(() => window.stormPassage.forceDive())
  await page.waitForFunction(() => window.stormPassage.diveState().phase === 'surface', null, { timeout: 90000 })
  await check(page, 'back at the surface', 'dive-surfaced')
  await page.close()
  page = await tab('&onboarding=0&lang=en')
  await page.click('#menu-free')
  await page.waitForSelector('#dive-button:not([hidden])')
  await page.evaluate(() => window.stormPassage.forceDive())
  await page.waitForFunction(() => window.stormPassage.diveState().phase === 'under', null, { timeout: 90000 })
  await check(page, 'under water (English)', 'dive-under-en')
  await page.evaluate(() => { window.__census = window.stormPassage.showCensus({ sehat: { counted: 17, truth: 18 }, memutih: { counted: 5, truth: 6 } }) })
  await page.waitForSelector('#quiz:not([hidden]) .quiz-choice')
  await check(page, 'census with two plots: conclusion question (English)', 'census-two-en')
  await page.close()
  // The real list: nine missions, one locked behind its own prerequisite, one coming soon.
  page = await tab('&onboarding=0&lang=en')
  await page.click('#menu-missions')
  await check(page, 'real mission list of nine (English)', 'campaign')
  await page.close()
  }
  } catch (error) {
    fail(`script stopped early: ${String(error.message).split('\n').slice(0, 4).join(' ')}`)
    console.error(`${size.name}: script stopped early after ${seen} states:`, String(error.message).split('\n').slice(0, 6).join(' | '))
  }
  if (errors.length) fail(`page errors: ${[...new Set(errors)].join(' | ')}`)
  console.log(`${size.name}: ${seen} states checked`)
  for (const context of contexts) await context.close()
}
await browser.close()

if (failures.length) {
  console.error('\nLayout check FAILED:\n' + [...new Set(failures)].map((f) => ' - ' + f).join('\n'))
  process.exit(1)
}
console.log('\nLayout check passed at all sizes. Screenshots are in scratch/.')
