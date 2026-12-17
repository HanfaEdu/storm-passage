import { Group, Matrix3, Mesh, ShaderMaterial, DoubleSide, type BufferGeometry, type WebGLRenderer } from 'three'
import type { Vessel } from '../simulation/vessel.ts'
import type { World } from '../render/world.ts'
import { clamp } from '../simulation/math.ts'
import common from '../render/common.glsl?raw'
import sailVertex from './sails.vert.glsl?raw'
import sailFragment from './sails.frag.glsl?raw'
import lampFragment from './lamps.glsl?raw'
import { hullShadows } from './shadows.ts'
import { hullMaterial, type Boat } from './material.ts'
import {
  deckY,
  masts,
  pinisiHull,
  pinisiLamps,
  pinisiMast,
  pinisiPennant,
  pinisiPods,
  pinisiRigging,
  pinisiSails,
  triangles,
} from './pinisi-geometry.ts'

const smooth = (x: number) => x * x * (3 - 2 * x)

function lampMaterial(world: World, gain: number) {
  return new ShaderMaterial({
    uniforms: { ...world, uGain: { value: gain }, uDive: { value: 0 } },
    vertexShader: `
      attribute vec3 albedo, surface;
      varying vec3 vTint, vWorld;
      varying float vTone;
      void main() {
        vTint = albedo; vTone = surface.y;
        vWorld = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader: common + lampFragment,
  })
}

/** Pinisi-X: planked hull, five sails with solar cells, a glass-domed helm. */
export function makePinisi(world: World): Boat {
  const hullGeometry = pinisiHull()
  const lighting = hullShadows(hullGeometry)
  const toHull = new Matrix3()
  const material = hullMaterial(world, lighting.uniforms, toHull, { PINISI: '' })
  const cloth = new ShaderMaterial({
    uniforms: { ...world, uBillow: { value: 0.7 }, uLuff: { value: 0 } },
    vertexShader: sailVertex,
    fragmentShader: common + sailFragment,
    side: DoubleSide,
  })
  const led = lampMaterial(world, 3.2)
  const podGlow = lampMaterial(world, 0.4)
  const group = new Group()
  const owned: BufferGeometry[] = [hullGeometry]
  const keep = <T extends BufferGeometry>(g: T) => (owned.push(g), g)

  group.add(new Mesh(hullGeometry, material))
  const rigging = new Mesh(keep(pinisiRigging()), material)
  rigging.position.y = deckY
  const lamps = new Mesh(keep(pinisiLamps()), led)
  const pods = new Mesh(keep(pinisiPods()), podGlow)
  group.add(rigging, lamps, pods)

  const { mastSails, jib } = pinisiSails()
  const jibMesh = new Mesh(keep(jib), cloth)
  // The jib geometry is in hull space; move its origin to the tack so it furls towards it.
  jibMesh.geometry.translate(0, -3.85, 9.5)
  jibMesh.position.set(0, 3.85, -9.5)
  group.add(jibMesh)

  const mastGroups = masts.map((spec, i) => {
    const g = new Group()
    g.position.set(0, deckY, spec.z)
    g.add(new Mesh(keep(pinisiMast(spec)), material))
    const main = new Mesh(keep(mastSails[i].main), cloth)
    const top = new Mesh(keep(mastSails[i].top), cloth)
    g.add(main, top)
    if (i === 0) g.add(new Mesh(keep(pinisiPennant(spec.height)), material))
    group.add(g)
    return { g, spec, main, top }
  })
  // The main sail's foot is at about the boom; scale about it by moving the pivot there.
  for (const m of mastGroups) {
    for (const sail of [m.main, m.top]) {
      const foot = sail.geometry.boundingBox ?? (sail.geometry.computeBoundingBox(), sail.geometry.boundingBox!)
      const footY = foot.min.y // read first: translate() recomputes this same box in place
      sail.geometry.translate(0, -footY, 0)
      sail.position.y = footY
    }
  }

  let dive = 0
  const total = triangles(...owned)
  return {
    design: 'pinisi',
    group,
    triangles: total,
    update(vessel: Vessel, _t: number, renderer: WebGLRenderer) {
      lighting.render(renderer, world, vessel)
      group.position.copy(vessel.position)
      group.quaternion.copy(vessel.attitude)
      group.updateMatrix()
      toHull.setFromMatrix4(group.matrix).transpose()
      // Sails fill more as the boat speeds up and shake in gusts of the storm. Under wind-driven sail the fill comes
      // from the sail itself, and a luffing sail flaps.
      const fill = vessel.sailFill ?? clamp(0.55 + Math.abs(vessel.speed) * 0.02, 0.5, 0.95)
      cloth.uniforms.uBillow.value = fill * (1 - 0.85 * dive)
      cloth.uniforms.uLuff.value = vessel.sailLuff * (1 - dive)
      podGlow.uniforms.uGain.value = 0.35 + 3 * Math.min(1, Math.abs(vessel.throttle))
    },
    setDive(amount: number) {
      dive = clamp(amount, 0, 1)
      const fold = smooth(dive)
      const furl = smooth(clamp(dive * 1.8, 0, 1))
      for (const m of mastGroups) {
        m.g.rotation.x = fold * 1.45
        m.g.scale.setScalar(1 + (m.spec.folded - 1) * fold)
        for (const sail of [m.main, m.top]) sail.scale.y = 1 - 0.95 * furl
      }
      jibMesh.scale.setScalar(1 - 0.95 * furl)
      rigging.scale.y = 1 - 0.98 * furl
      rigging.visible = furl < 0.99
      led.uniforms.uDive.value = dive
    },
    dispose() {
      lighting.dispose()
      for (const g of owned) g.dispose()
      material.dispose()
      cloth.dispose()
      led.dispose()
      podGlow.dispose()
    },
  }
}
