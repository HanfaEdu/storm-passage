// Balance bot (12G). Plays every mission at every difficulty with a simple pilot and reports whether it
// finishes, how long it takes against `par`, and how many stars it gets.
//
//   node --experimental-strip-types scripts/balance.mjs            table of all missions x levels
//   node --experimental-strip-types scripts/balance.mjs --check    also exit 1 if a target is missed
//   node --experimental-strip-types scripts/balance.mjs peta-gema  only the missions named
//
// What is real: the Vessel (same dynamics as the game, on a flat sea), the wind field and sail force of each
// mission and level, the battery, the hazards (same scatter and density as the game), the hull and the
// MissionRunner itself. What is a stand-in, so read the table with that in mind:
//   - Questions: the bot always answers right, after a fixed thinking time (it keeps sailing meanwhile).
//   - Waves, slams and phenomena (whirlpools, waterspouts, debris, ...) are not simulated: no hull damage from them.
//   - Diving parts (depth, river, whale, photos, census, sonar) run on fixed assumed durations (see `diveRates`).
//   - The sea is flat, so speed is a little higher than in a heavy swell.
import { missions } from '../src/game/missions.ts'
import { difficulties } from '../src/game/difficulty.ts'
import { play, skills } from './bot.mjs'
import { angleBetween } from '../src/game/mission-runner.ts'
import { speedScale } from '../src/simulation/vessel.ts'

const args = process.argv.slice(2)
const check = args.includes('--check')
const only = args.filter((a) => !a.startsWith('--'))

const deg = (r) => Math.round((r * 180) / Math.PI)

const pad = (v, n) => String(v).padEnd(n)
const chosen = missions.filter((m) => only.length === 0 || only.includes(m.id))
const problems = []
const warnings = []

for (const skill of Object.keys(skills)) {
  const rows = chosen.map((def) => ({ def, byLevel: Object.fromEntries(difficulties.map((l) => [l, play(def, l, skill)])) }))
  const notes = []
  console.log(`\n=== Pilot ${skill} ===`)
  console.log(pad('misi', 21) + difficulties.map((l) => pad(l, 30)).join(''))
  console.log('-'.repeat(21 + 30 * difficulties.length))
  for (const { def, byLevel } of rows) {
    const cells = difficulties.map((l) => {
      const r = byLevel[l]
      const text = r.ok
        ? `OK  ${String(Math.round(r.time)).padStart(4)}s/${r.par}s ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)} L${Math.round(r.hull)}`
        : `GAGAL ${r.reason} ${Math.round(r.time)}s L${Math.round(r.hull)}`
      if (!r.ok && r.note) notes.push(`${def.id} (${l}): ${r.note}`)
      return pad(text, 30)
    })
    console.log(pad(def.id, 21) + cells.join(''))
  }
  if (notes.length) console.log('\n' + notes.join('\n'))
  console.log('')
  const count = (l) => rows.filter((r) => r.byLevel[l].ok).length
  const onTime = (l) => rows.filter((r) => r.byLevel[l].ok && r.byLevel[l].time <= r.def.par).length
  for (const l of difficulties) console.log(`${pad(l, 8)} selesai ${count(l)}/${rows.length}, dalam par ${onTime(l)}/${rows.length}`)

  for (const { def, byLevel } of rows) {
    const m = byLevel.mudah
    const n = byLevel.normal
    if (skill === 'mahir') {
      // The targets of 12G: Mudah finishes everything and can reach the time star; Normal finishes everything.
      if (!m.ok) problems.push(`${def.id}: Mudah tidak selesai (${m.reason})`)
      else if (m.time > def.par) problems.push(`${def.id}: Mudah selesai ${Math.round(m.time)} s, lewat par ${def.par} s (bintang 2 tak tercapai)`)
      if (!n.ok) problems.push(`${def.id}: Normal tidak selesai (${n.reason})`)
      // A par the good pilot barely makes leaves a real student no room.
      if (n.ok && n.time > 0.8 * def.par) warnings.push(`${def.id}: par ${def.par} s ketat (pilot mahir ${Math.round(n.time)} s di Normal)`)
    } else if (!m.ok) warnings.push(`${def.id}: pilot pemula tidak selesai di Mudah (${m.reason})`)
    else if (m.time > def.par) warnings.push(`${def.id}: pilot pemula melewati par di Mudah (${Math.round(m.time)} s dari ${def.par} s)`)
  }
}

if (warnings.length) console.log('\nCatatan (tidak menggagalkan):\n- ' + warnings.join('\n- '))
console.log(problems.length ? '\nPerlu perhatian:\n- ' + problems.join('\n- ') : '\nSasaran bot mahir tercapai: Mudah selesai + par, Normal selesai.')
void deg
void angleBetween
void speedScale
if (check && problems.length) process.exit(1)
