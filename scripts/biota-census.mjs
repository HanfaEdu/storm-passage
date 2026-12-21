// How much sea life is on screen while diving (13F). A simulation, not a browser run: 20 random sea floors, each dived
// straight for 1 km on its own heading, with the animals reloaded every 100 m like `refreshLife` in main.ts. Prints the table of docs 0.4/13F.
// Usage: node --experimental-strip-types scripts/biota-census.mjs [--json]
//   works with the old limiter (`activeKinds`) and the new one (`selectLife`), so the same script gives "before" and "after".
//   BIOTA_ROOT=<folder of another checkout> measures that checkout instead (the "before" numbers come from the code before the change).
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.env.BIOTA_ROOT ? resolve(process.env.BIOTA_ROOT) : resolve(import.meta.dirname, '..')
const load = (path) => import(pathToFileURL(resolve(root, path)).href)
const { makeFloor, depthAt } = await load('src/world/seafloor.ts')
const reef = await load('src/world/reef.ts')
const { presets, lifeBudget } = await load('src/game/quality.ts')
const { biota } = await load('src/edu/biota.ts')

const dives = 20
const length = 1000
const step = 100
const moving = new Set(['ikan', 'penyu', 'pari', 'ubur', 'sefalopoda', 'mamalia'])
const levels = [
  ['Sangat Hemat', 'potato'],
  ['Hemat', 'low'],
  ['Sedang', 'medium'],
  ['Tinggi', 'high'],
]
const json = process.argv.includes('--json')

/** What `refreshLife` shows at one point, for one graphics level. */
function shown(found, q) {
  if (reef.selectLife) return reef.selectLife(found, lifeBudget(q))
  const all = reef.activeKinds(found, q.kinds)
  let schools = 0
  return all.filter((sp) => (sp.n > 1 && reef.shapeOf[sp.id] === 'ikan' ? ++schools <= q.schools : true))
}

const result = {}
for (const [name, level] of levels) {
  const q = presets[level]
  let points = 0
  let kindsShown = 0
  let kindsAround = 0
  let movers = 0
  let moverPointsUnder3 = 0
  let instances = 0
  const seen = new Set()
  const divesWith = {}
  for (let seed = 1; seed <= dives; seed++) {
    const floor = makeFloor(seed * 7 + 3)
    const here = new Set()
    // A different heading for every dive (golden angle), so the dives cover shelf, slope and open water alike.
    const heading = seed * 2.399963
    for (let d = 0; d <= length; d += step) {
      const x = Math.cos(heading) * d
      const z = Math.sin(heading) * d
      const found = reef.spawnsAround(floor.seed * 131 + 17, x, z, (a, b) => depthAt(floor, a, b))
      const picked = shown(found, q)
      const ids = new Set(picked.map((s) => s.id))
      const m = new Set(picked.filter((s) => moving.has(reef.shapeOf[s.id])).map((s) => s.id)).size
      points++
      kindsShown += ids.size
      kindsAround += new Set(found.map((s) => s.id)).size
      movers += m
      if (m < 3) moverPointsUnder3++
      instances += picked.reduce((a, s) => a + (reef.shapeOf[s.id] === 'plankton' ? 0 : s.n), 0)
      for (const id of ids) {
        seen.add(id)
        here.add(id)
      }
    }
    for (const id of here) divesWith[id] = (divesWith[id] ?? 0) + 1
  }
  result[name] = {
    kindsShown: (kindsShown / points).toFixed(1),
    kindsAround: (kindsAround / points).toFixed(1),
    movers: (movers / points).toFixed(1),
    pointsUnder3: +((100 * moverPointsUnder3) / points).toFixed(0),
    instances: Math.round(instances / points),
    species: seen.size,
    sisik: divesWith['penyu-sisik'] ?? 0,
    hijau: divesWith['penyu-hijau'] ?? 0,
    dugong: divesWith.dugong ?? 0,
    missing: biota.map((b) => b.id).filter((id) => !seen.has(id)),
  }
}

if (json) console.log(JSON.stringify(result, null, 1))
else {
  console.log(`Biota saat menyelam: ${dives} dasar laut, ${length} m lurus, muat ulang tiap ${step} m, ${biota.length} jenis`)
  console.log('| Tingkat grafis | Jenis tampil | Jenis di sekitar | Jenis hewan bergerak/titik | Titik <3 hewan | Instance | Jenis terlihat | Sisik | Hijau | Dugong |')
  console.log('|---|---|---|---|---|---|---|---|---|---|')
  for (const [name, r] of Object.entries(result))
    console.log(`| ${name} | ${r.kindsShown} | ${r.kindsAround} | ${r.movers} | ${r.pointsUnder3}% | ${r.instances} | ${r.species}/${biota.length} | ${r.sisik}/20 | ${r.hijau}/20 | ${r.dugong}/20 |`)
  console.log(`Jenis yang tidak pernah terlihat (Sangat Hemat): ${result['Sangat Hemat'].missing.join(', ') || '-'}`)
}
