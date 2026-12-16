import { Matrix3, ShaderMaterial } from 'three'
import type { World } from '../render/world.ts'
import common from '../render/common.glsl?raw'
import finish from './finish.glsl?raw'
import shadows from './shadow.glsl?raw'

/** The hull shader, shared by every boat design so they sit in the same storm light. */
export function hullMaterial(world: World, uniforms: ShaderMaterial['uniforms'], toHull: Matrix3, defines: Record<string, string> = {}) {
  return new ShaderMaterial({
    defines,
    uniforms: { ...world, ...uniforms, toHull: { value: toHull } },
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
}

import type { BoatDesign } from './design.ts'
export type { BoatDesign } from './design.ts'

export interface Boat {
  design: BoatDesign
  group: import('three').Group
  /** Triangles drawn per frame for this boat (every mesh). */
  triangles: number
  update(vessel: import('../simulation/vessel.ts').Vessel, t: number, renderer: import('three').WebGLRenderer): void
  /** 0 = sailing on the surface, 1 = closed up and ready to dive (Pinisi-X only). */
  setDive(amount: number): void
  dispose(): void
}
