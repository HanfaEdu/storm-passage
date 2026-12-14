import { hullShadows } from './shadows.ts'
import shadows from './shadow.glsl?raw'
import { Group, Matrix3, Mesh, ShaderMaterial, type WebGLRenderer } from 'three'
import type { Vessel } from '../simulation/vessel.ts'
import type { World } from '../render/world.ts'
import common from '../render/common.glsl?raw'
import finish from './finish.glsl?raw'
import { Yard } from './yard.ts'
import { antena, badanKapal, pendorong } from './kapal.ts'

function bangun(isi: (y: Yard) => void) {
  const yard = new Yard()
  isi(yard)
  return yard.finish()
}

/** Salinan bentuk kapal untuk mode selam: badan, pendorong kiri, pendorong kanan. */
export function bentukKapal() {
  return [bangun(badanKapal), ...[-1, 1].map((s) => bangun((y) => pendorong(y, s)))]
}

export function makeBoat(world: World) {
  const geometry = bangun(badanKapal)
  const lighting = hullShadows(geometry)
  const toHull = new Matrix3()
  const material = new ShaderMaterial({
    uniforms: { ...world, ...lighting.uniforms, toHull: { value: toHull } },
    vertexShader: `
      uniform mat3 toHull;
      uniform vec3 uHull;
      attribute vec3 albedo, surface;
      varying vec3 vTint, vFinish, vNormal, vWorld, vLocal, vAxis;
      void main() {
        vTint=albedo; vFinish=surface;
        vNormal=mat3(modelMatrix)*normal;
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        vLocal=toHull*(vWorld-uHull);
        vAxis=toHull*vNormal;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,
    fragmentShader: common + shadows + finish,
  })
  const group = new Group()
  const badan = new Mesh(geometry, material)
  const radar = new Mesh(bangun(antena), material)
  radar.position.set(0, 2.9, 1.95)
  const sayap = [-1, 1].map((s) => {
    const mesh = new Mesh(
      bangun((y) => pendorong(y, s)),
      material,
    )
    mesh.position.set(s * 2.15, 0.95, 3.2)
    return mesh
  })
  group.add(badan, radar, ...sayap)
  return {
    group,
    update(vessel: Vessel, t: number, renderer: WebGLRenderer) {
      lighting.render(renderer, world, vessel)
      group.position.copy(vessel.position)
      group.quaternion.copy(vessel.attitude)
      group.updateMatrix()
      toHull.setFromMatrix4(group.matrix).transpose()
      radar.rotation.y = t * 1.65
    },
  }
}
