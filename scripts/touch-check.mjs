// Touch test (13-0): four scenarios on a real touch screen (Chromium with CDP touch events), against the built game.
//   1. A thumb holds the joystick up, a question card opens and the thumb is lifted over the card. When the card is
//      closed the joystick is at rest, and a new touch to the left turns the boat to port.
//   2. A thumb on the joystick and two other fingers pinching the canvas change the zoom.
//   3. Under water: dragging the canvas turns the camera and pinching changes its distance.
//   4. While rising ("Muncul") the joystick still steers.
//   5. (13A) The lever style: the throttle lever stays at its notch after the finger is lifted, the rudder springs back
//      to centre while the thrust stays, and under water the stick is two-way (up rises, released holds depth).
// Scenarios 1–4 run under the classic joystick style without "hold speed" (the 13-0 behaviour: the stick is at rest when
// lifted or cleared); 5 runs under the lever style (the default).
// Run `npm run build` first, or `npm run check:touch`. `node scripts/touch-check.mjs --report` prints what was seen
// without failing (the result of scenarios 1 and 4 on the old code is what the PR reports).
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
const report = process.argv.includes('--report')

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
let page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()))
let cdp = await context.newCDPSession(page)

// --- finger helpers: each finger has an id; every event lists all fingers that are down ---
const down = new Map()
const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down].map(([id, p]) => ({ x: p.x, y: p.y, id })) })
const press = async (id, x, y) => { down.set(id, { x, y }); await send('touchStart') }
const slide = async (id, x, y) => { down.set(id, { x, y }); await send('touchMove') }
const lift = async (id) => { down.delete(id); await send('touchEnd') }
const releaseAll = async () => { down.clear(); await send('touchEnd') }

const results = []
const record = (name, ok, note) => {
  results.push({ name, ok, note })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${note ? '  (' + note + ')' : ''}`)
}
const input = () => page.evaluate(() => window.stormPassage.input())
const rect = (selector) => page.$eval(selector, (n) => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 } })
const settle = (ms = 250) => page.waitForTimeout(ms)

async function start(style = 'classic') {
  await page.addInitScript((s) => {
    localStorage.setItem('storm-passage.settings', JSON.stringify({ quality: 'potato', controlStyle: s, holdSpeed: false }))
    localStorage.removeItem('storm-passage.progress')
  }, style)
  await page.goto(pathToFileURL(game).href + '?debug=1&lightning=off&onboarding=0&quality=potato&controls=touch&event=off')
  await page.waitForSelector('#menu-free', { timeout: 120000 })
  await page.click('#menu-free')
  await page.waitForSelector(style === 'lever' ? '#lever' : '#stick')
  await settle(600)
}

const question = { id: 'touch-demo', tanya: 'Berapa banyak sisi segitiga?', pilihan: ['Tiga sisi', 'Empat sisi', 'Lima sisi'], benar: 0, petunjuk: 'p', pembahasan: 'b', tingkat: 1 }

/** Answer the open card rightly and close it. */
async function closeCard() {
  const right = question.pilihan[question.benar]
  await page.click(`.quiz-choice:has-text("${right}") >> nth=0`)
  await page.waitForSelector('.quiz-feedback .quiz-next')
  await page.click('.quiz-feedback .quiz-next')
  await page.waitForSelector('#quiz', { state: 'hidden' })
}

async function scenario1() {
  const stick = await rect('#stick')
  const upX = stick.cx
  await press(1, upX, stick.cy - stick.h * 0.33)
  await settle()
  const held = await input()
  record('1a. the joystick held up gives thrust', (held.touch?.thrust ?? 0) > 0.5, `touch ${JSON.stringify(held.touch)}`)
  await page.evaluate((q) => { window.__ask = window.stormPassage.quiz.askNew(q) }, question)
  await page.waitForSelector('#quiz:not([hidden]) .quiz-card')
  const card = await rect('#quiz .quiz-card')
  // The thumb is lifted over the card.
  await slide(1, card.cx, card.cy)
  await lift(1)
  await settle()
  await closeCard()
  await settle(400)
  const after = await input()
  record('1b. after the card, the joystick is at rest', after.touch && after.touch.thrust === 0 && after.touch.turn === 0 && after.helm.thrust === 0, `touch ${JSON.stringify(after.touch)}, helm ${JSON.stringify(after.helm)}`)
  const s2 = await rect('#stick')
  await press(2, s2.cx - s2.w * 0.33, s2.cy)
  await settle()
  const left = await input()
  record('1c. a new touch to the left turns to port (turn < 0)', left.helm.turn < -0.3, `helm ${JSON.stringify(left.helm)}`)
  await releaseAll()
  await settle()
  // A card opened with a thumb on the stick, and the thumb still down when it closes: the stick must not stay held.
  await press(3, s2.cx, s2.cy - s2.h * 0.33)
  await settle()
  await page.evaluate((q) => { window.__ask = window.stormPassage.quiz.askNew(q) }, question)
  await page.waitForSelector('#quiz:not([hidden]) .quiz-card')
  const during = await input()
  record('1d. while a card is open the joystick is cleared', during.touch && during.touch.thrust === 0, `touch ${JSON.stringify(during.touch)}`)
  await releaseAll()
  await closeCard()
  await settle()
}

async function scenario1Menu() {
  // A thumb is on the joystick when the menu opens; the menu hides the joystick (visibility: hidden) and the thumb lifts.
  const stick = await rect('#stick')
  await press(5, stick.cx, stick.cy - stick.h * 0.33)
  await settle()
  await page.keyboard.press('Escape')
  await page.waitForSelector('#menu:not([hidden])', { timeout: 5000 }).catch(() => {})
  await settle()
  const open = await page.evaluate(() => getComputedStyle(document.getElementById('touch')).visibility)
  record('1e. (setup) the menu is open and has hidden the joystick', open === 'hidden', `visibility ${open}`)
  await lift(5)
  await settle()
  await page.keyboard.press('Escape')
  await settle(500)
  const rest = await input()
  record('1f. after the menu, a thumb lifted behind it leaves the joystick at rest', rest.touch && rest.touch.thrust === 0 && rest.touch.turn === 0, `touch ${JSON.stringify(rest.touch)}`)
  const s2 = await rect('#stick')
  await press(7, s2.cx - s2.w * 0.33, s2.cy)
  await settle()
  const left = await input()
  record('1g. a new touch to the left turns to port (turn < 0)', left.helm.turn < -0.3, `helm ${JSON.stringify(left.helm)}`)
  await releaseAll()
  await settle()
}

async function scenario1Lost() {
  // The browser drops the finger without telling the stick: a pointerdown with no capture and no pointerup.
  await page.evaluate(() => {
    const stick = document.getElementById('stick')
    const r = stick.getBoundingClientRect()
    stick.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, pointerType: 'touch', isPrimary: true, clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.2, button: 0, bubbles: true }))
  })
  await settle()
  const stick = await rect('#stick')
  await press(8, stick.cx - stick.w * 0.33, stick.cy)
  await settle()
  const seized = await input()
  record('1h. a new finger takes over a stick whose old finger is gone (turn < 0)', seized.helm.turn < -0.3, `helm ${JSON.stringify(seized.helm)}`)
  await releaseAll()
  await settle()
  const rest = await input()
  record('1i. then the stick is at rest', rest.helm.turn === 0 && rest.helm.thrust === 0, `helm ${JSON.stringify(rest.helm)}`)
}

async function scenario2() {
  await page.evaluate(() => window.stormPassage.camera?.reset?.())
  const before = (await input()).zoom
  const stick = await rect('#stick')
  const canvas = await page.$eval('#scene, canvas', (n) => { const r = n.getBoundingClientRect(); return { w: r.width, h: r.height } })
  await press(10, stick.cx, stick.cy - stick.h * 0.2) // the thumb on the joystick
  const cx = canvas.w * 0.5
  const cy = canvas.h * 0.3
  await press(11, cx - 20, cy)
  await press(12, cx + 20, cy)
  await settle(100)
  for (let i = 1; i <= 10; i++) {
    await slide(11, cx - 20 - i * 9, cy)
    await slide(12, cx + 20 + i * 9, cy)
  }
  await settle(100)
  const mid = await input()
  await releaseAll()
  await settle()
  record('2. thumb on the joystick, two fingers on the canvas: spreading changes the zoom', Math.abs(mid.zoom - before) > 0.05, `zoom ${before.toFixed(2)} → ${mid.zoom.toFixed(2)}`)
}

async function dive() {
  await page.waitForSelector('#dive-button:not([hidden])')
  await page.evaluate(() => window.stormPassage.forceDive())
  await page.waitForFunction(() => window.stormPassage.diveState().phase === 'under', null, { timeout: 60000 })
  await settle(600)
}

async function scenario3() {
  const before = await page.evaluate(() => window.stormPassage.diveCam())
  const canvas = await page.$eval('canvas', (n) => { const r = n.getBoundingClientRect(); return { w: r.width, h: r.height } })
  const cx = canvas.w * 0.5
  const cy = canvas.h * 0.35
  // One finger drags: the camera turns round the boat and tilts.
  await press(20, cx, cy)
  for (let i = 1; i <= 8; i++) await slide(20, cx + i * 14, cy + i * 6)
  await lift(20)
  await settle()
  const turned = await page.evaluate(() => window.stormPassage.diveCam())
  record('3a. under water, a drag turns the camera round the boat', Math.abs(turned.yaw - before.yaw) > 0.2 && Math.abs(turned.pitch - before.pitch) > 0.05, `yaw ${before.yaw.toFixed(2)} → ${turned.yaw.toFixed(2)}, pitch ${before.pitch.toFixed(2)} → ${turned.pitch.toFixed(2)}`)
  // Two fingers pinch: the camera distance changes.
  await press(21, cx - 20, cy)
  await press(22, cx + 20, cy)
  for (let i = 1; i <= 8; i++) {
    await slide(21, cx - 20 - i * 10, cy)
    await slide(22, cx + 20 + i * 10, cy)
  }
  await releaseAll()
  await settle()
  const pinched = await page.evaluate(() => window.stormPassage.diveCam())
  record('3b. under water, a pinch changes the camera distance', Math.abs(pinched.range - turned.range) > 1, `range ${turned.range.toFixed(1)} → ${pinched.range.toFixed(1)} m`)
  const slider = await page.$eval('#zoom', (n) => ({ off: n.closest('#touch').classList.contains('zoom-off'), opacity: getComputedStyle(n).opacity }))
  record('3c. the zoom slider works under water (not dimmed)', !slider.off, JSON.stringify(slider))
}

async function scenario4() {
  // Press Surface, then steer to starboard on the stick while the boat rises by itself.
  await page.evaluate(() => window.stormPassage.diveY(-30))
  await settle(300)
  const h0 = (await input()).heading
  await page.click('#dive-button')
  await settle(200)
  const phase = await page.evaluate(() => window.stormPassage.diveState().phase)
  const stick = await rect('#stick')
  await press(30, stick.cx + stick.w * 0.33, stick.cy)
  await settle(1500)
  const mid = await input()
  await releaseAll()
  record('4a. (setup) the boat is rising', phase === 'rising', phase)
  record('4b. while rising, the joystick still steers the heading', Math.abs(mid.heading - h0) > 0.15, `heading ${h0.toFixed(2)} → ${mid.heading.toFixed(2)}, turn ${mid.helm.turn.toFixed(2)}`)
}

async function scenario5() {
  // The lever: drag the knob to the fourth notch of five (Sedang) and lift the finger.
  const notches = await page.$$eval('#lever-notches li', (nodes) => nodes.map((n) => { const r = n.getBoundingClientRect(); return { y: r.top + r.height / 2, text: n.textContent } }))
  const knob = await rect('#lever-knob')
  const target = notches.find((n) => /sedang/i.test(n.text)) ?? notches[2]
  await press(40, knob.cx, knob.cy)
  for (let i = 1; i <= 8; i++) await slide(40, knob.cx, knob.cy + ((target.y - knob.cy) * i) / 8)
  await settle()
  const held = await input()
  await lift(40)
  await settle(1500)
  const after = await input()
  record('5a. the lever dragged to Sedang stays there after the finger is lifted', after.lever.notch === 3 && Math.abs(after.helm.thrust - 0.65) < 0.02 && after.helm.manual === true, `lever ${JSON.stringify(after.lever)}, helm ${JSON.stringify(after.helm)} (held: notch ${held.lever.notch})`)
  // The rudder: slide to starboard, hold, lift. It springs back to centre; the thrust stays.
  const steer = await rect('#steer')
  await press(41, steer.cx, steer.cy)
  await slide(41, steer.cx + steer.w * 0.35, steer.cy)
  await settle(300)
  const turning = await input()
  await lift(41)
  // The spring takes 0.25 s of game time; the software renderer runs slowly, so wait for it by the clock of the game.
  await page.waitForFunction(() => window.stormPassage.input().helm.turn === 0, null, { timeout: 5000 }).catch(() => {})
  const straight = await input()
  record('5b. the rudder turns to starboard while held (turn > 0.3)', turning.helm.turn > 0.3, `helm ${JSON.stringify(turning.helm)}`)
  record('5c. lifted, the rudder is back at centre and the thrust is unchanged', straight.helm.turn === 0 && Math.abs(straight.helm.thrust - 0.65) < 0.02, `helm ${JSON.stringify(straight.helm)}`)
  // The big button is the horn in open water; the drawer opens and closes.
  await page.click('#drawer-button')
  const open = await page.evaluate(() => !document.getElementById('drawer').hidden)
  await page.click('#drawer-button')
  const closed = await page.evaluate(() => document.getElementById('drawer').hidden)
  record('5d. the ⋯ button opens and closes the drawer', open && closed, `open ${open}, closed ${closed}`)
}

async function scenario5Dive() {
  await page.evaluate(() => window.stormPassage.forceDive())
  await page.waitForFunction(() => window.stormPassage.diveState().phase === 'under', null, { timeout: 60000 })
  await settle(600)
  await page.evaluate(() => window.stormPassage.diveY(-12))
  await settle(300)
  const steer = await rect('#steer')
  const y0 = (await page.evaluate(() => window.stormPassage.diveState())).depth
  // Stick down: the boat sinks.
  await press(50, steer.cx, steer.cy)
  await slide(50, steer.cx, steer.cy + steer.h * 0.38)
  await settle(1200)
  const down1 = await input()
  const y1 = (await page.evaluate(() => window.stormPassage.diveState())).depth
  await lift(50)
  await settle(600)
  const y2 = (await page.evaluate(() => window.stormPassage.diveState())).depth
  await settle(1000)
  const y3 = (await page.evaluate(() => window.stormPassage.diveState())).depth
  record('5e. under water, the stick pulled down sinks the boat', y1 > y0 + 0.3, `depth ${y0.toFixed(1)} → ${y1.toFixed(1)} m, helm ${JSON.stringify(down1.helm)}`)
  record('5f. released, the stick springs back and the depth is held', Math.abs(y3 - y2) < 0.4, `depth ${y2.toFixed(1)} → ${y3.toFixed(1)} m`)
}

try {
  await start()
  await scenario1()
  await scenario1Menu()
  await scenario1Lost()
  await scenario2()
  if (!report || process.argv.includes('--dive')) {
    await dive()
    await scenario3()
    await scenario4()
  } else {
    await dive()
    await scenario4()
  }
  // 13A: the lever style, in a fresh page.
  await page.close().catch(() => {})
  page = await context.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  cdp = await context.newCDPSession(page)
  down.clear()
  await start('lever')
  await scenario5()
  await scenario5Dive()
} finally {
  await browser.close()
}
if (errors.length) console.log('page errors:', errors.join(' | '))
const failed = results.filter((r) => !r.ok)
console.log(`${results.length - failed.length}/${results.length} passed`)
if (!report && (failed.length || errors.length)) process.exit(1)
