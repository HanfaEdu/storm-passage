import { fittings } from './details.ts'
import { hullShadows } from './shadows.ts'
import { Group, Matrix3, Mesh, type WebGLRenderer } from 'three'
import type { Vessel } from '../simulation/vessel.ts'
import type { World } from '../render/world.ts'
import { Yard } from './yard.ts'
import { hull } from './hull.ts'
import { cabin, rigging, rotatingRadar, wiperBlade } from './cabin.ts'
import { hullMaterial, type Boat, type BoatDesign } from './material.ts'
import { makePinisi } from './pinisi.ts'

export type { Boat, BoatDesign } from './material.ts'

/** The original orange work boat, kept as an option in Settings → Boat. */
function makeStormBoat(world: World): Boat {
  const yard = new Yard()
  hull(yard)
  cabin(yard)
  fittings(yard)
  rigging(yard)
  const geometry = yard.finish()
  const lighting = hullShadows(geometry)
  const toHull = new Matrix3()
  const material = hullMaterial(world, lighting.uniforms, toHull)
  const group = new Group()
  const cabinMesh = new Mesh(geometry, material)
  const radarGeometry = rotatingRadar()
  const radar = new Mesh(radarGeometry, material)
  radar.position.set(0, 6.98, 1.054)
  const blade = wiperBlade()
  const wipers = [-0.882, 0, 0.882].map((x) => {
    const wiper = new Mesh(blade, material)
    wiper.position.set(x, 2.762, -3.329)
    return wiper
  })
  group.add(cabinMesh, radar, ...wipers)
  const count = (g: { index: { count: number } | null; getAttribute(n: string): { count: number } }) =>
    (g.index ? g.index.count : g.getAttribute('position').count) / 3
  return {
    design: 'storm',
    group,
    triangles: count(geometry) + count(radarGeometry) + 3 * count(blade),
    update(vessel: Vessel, t: number, renderer: WebGLRenderer) {
      lighting.render(renderer, world, vessel)
      group.position.copy(vessel.position)
      group.quaternion.copy(vessel.attitude)
      group.updateMatrix()
      toHull.setFromMatrix4(group.matrix).transpose()
      radar.rotation.y = t * 1.65
      for (const wiper of wipers) {
        wiper.rotation.z = 0.383 * Math.cos(t * 4.24 + wiper.position.x * 0.18)
      }
    },
    setDive() {},
    dispose() {
      lighting.dispose()
      geometry.dispose()
      radarGeometry.dispose()
      blade.dispose()
      material.dispose()
    },
  }
}

export function makeBoat(world: World, design: BoatDesign = 'pinisi'): Boat {
  return design === 'storm' ? makeStormBoat(world) : makePinisi(world)
}
