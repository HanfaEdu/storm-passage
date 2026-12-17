// Average frame time per quality level in headless Chromium (software GL, so
// the numbers are for comparing levels with each other, not for real devices).
// Usage: node scripts/quality-bench.mjs [seconds] [levels] [scenario]   (needs `npm run build` first)
//   levels    comma list of potato,low,medium,high (default: all four)
//   scenario  "free" (free roam, default) or "mission" (campaign Mission 1 under way: wind, sail, HUD)
//   BENCH_MISSION=<mission id> picks another mission for the "mission" scenario (started through the debug hook; default lepas-tambat via the menu; jalur-suar has the reef field).
//   BENCH_DIST=<path to an index.html> measures another build, e.g. the one before a change.
import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')
const root = resolve(import.meta.dirname, '..')
const file = process.env.BENCH_DIST ? resolve(process.env.BENCH_DIST) : resolve(root, 'dist/index.html')
if (!existsSync(file)) {
  console.error('dist/index.html is missing. Run `npm run build` first.')
  process.exit(2)
}
mkdirSync(resolve(root, 'scratch'), { recursive: true })
const seconds = Number(process.argv[2]) || 10
const levels = (process.argv[3] || 'potato,low,medium,high').split(',')
const scenario = process.argv[4] || 'free'
const browser = await chromium.launch()
const rows = []
for (const level of levels) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
  await page.goto(pathToFileURL(file) + `?quality=${level}&lightning=off&event=off${scenario === 'mission' ? '&debug=1' : ''}`)
  await page.waitForSelector('#loading', { state: 'detached', timeout: 120000 })
  if (scenario === 'mission') {
    // Start Mission 1 the way a player does, then let the boat sail on its own (no input: autopilot cruise).
    if (process.env.BENCH_MISSION) await page.evaluate((id) => window.stormPassage.flow.launch(id), process.env.BENCH_MISSION)
    else {
      await page.click('#menu-missions')
      await page.click('[data-mission="lepas-tambat"]')
      await page.click('#briefing-sail')
    }
    await page.waitForSelector('#objective:not([hidden])')
  }
  await page.waitForTimeout(3000) // let startup work and shader compilation settle
  const times = await page.evaluate(
    (ms) =>
      new Promise((done) => {
        const out = []
        let last = performance.now()
        const begin = last
        const step = (now) => {
          out.push(now - last)
          last = now
          if (now - begin < ms) requestAnimationFrame(step)
          else done(out.slice(1))
        }
        requestAnimationFrame(step)
      }),
    seconds * 1000,
  )
  await page.screenshot({ path: resolve(root, `scratch/quality-${level}.png`) })
  const mean = times.reduce((a, b) => a + b, 0) / times.length
  const sorted = [...times].sort((a, b) => a - b)
  rows.push({ level, frames: times.length, meanMs: mean, p95Ms: sorted[Math.floor(sorted.length * 0.95)], fps: 1000 / mean })
  await page.context().close()
}
await browser.close()
console.log('level   frames  mean ms  p95 ms   fps')
for (const r of rows)
  console.log(`${r.level.padEnd(7)} ${String(r.frames).padStart(6)}  ${r.meanMs.toFixed(1).padStart(7)}  ${r.p95Ms.toFixed(1).padStart(6)}  ${r.fps.toFixed(1).padStart(5)}`)
