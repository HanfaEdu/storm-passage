import {
  HalfFloatType,
  LinearMipmapLinearFilter,
  Mesh,
  Scene,
  UnsignedByteType,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three'
import type { Quality } from '../game/quality.ts'
import type { World } from '../render/world.ts'
import type { Encounters, OffshoreField } from '../simulation/encounters.ts'
import { makeWhale } from './whale.ts'
import { makeJellyfish } from './jellyfish.ts'
import { makeAbyss } from './abyss.ts'

// Normally no underwater layer is in range. Allocate its buffers on first
// use. Separate sources let animals pass above the ruins without either
// encounter waiting for the other to finish.
class Layer {
  private readonly scene = new Scene()
  private readonly target: WebGLRenderTarget
  private readonly subject: Mesh
  private readonly scale: number
  /** True once the target holds a picture, so a skipped frame still has one to show. */
  drawn = false

  constructor(subject: Mesh, scale: number, hdr: boolean) {
    this.subject = subject
    this.scene.add(subject)
    this.scale = scale
    this.target = new WebGLRenderTarget(1, 1, {
      type: hdr ? HalfFloatType : UnsignedByteType,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    })
  }

  get texture() {
    return this.target.texture
  }

  draw(renderer: WebGLRenderer, camera: PerspectiveCamera, field: OffshoreField, world: World) {
    const { subject, target, scale } = this
    subject.position.copy(field.center)
    subject.rotation.y = field.angle
    const { x, y } = world.uSize.value
    target.setSize(Math.max(1, Math.round(x * scale)), Math.max(1, Math.round(y * scale)))
    renderer.setRenderTarget(target)
    renderer.render(this.scene, camera)
    this.drawn = true
  }
}

export class Depth {
  private readonly world: World
  private readonly whale: Layer
  private readonly jellyfish: Layer
  private readonly abyss: Layer
  private readonly scale: number
  private readonly every: number
  private frame = 0
  constructor(world: World, hdr: boolean, quality: Quality) {
    this.world = world
    this.scale = quality.depthScale
    this.every = quality.depthEvery
    const compact = quality.level !== 'high'
    const whale = makeWhale(world)
    whale.scale.setScalar(2.14)
    const ruins = makeAbyss(world, compact)
    ruins.scale.set(2.37, 1.63, 2.37)
    ruins.rotation.x = 0.091
    ruins.rotation.z = -0.048
    this.whale = new Layer(whale, this.scale * 0.62, hdr)
    this.jellyfish = new Layer(makeJellyfish(world, compact), this.scale, hdr)
    this.abyss = new Layer(ruins, this.scale, hdr)
    world.uWhale.value = this.whale.texture
    world.uJellies.value = this.jellyfish.texture
    world.uRuins.value = this.abyss.texture
  }

  render(renderer: WebGLRenderer, camera: PerspectiveCamera, events: Encounters, reveal: number) {
    const { world } = this
    const { whale, jellyfish, abyss } = events
    const amounts = world.uEncounter.value
    amounts.set(whale.visibility, jellyfish.visibility, abyss.visibility * reveal, 0)
    if (!amounts.x && !amounts.y && !amounts.z) return
    amounts.w = Math.log2((world.uSize.value.y * this.scale) / 640)
    // Lighter tiers redraw the underwater layers every other frame; the target
    // keeps the last picture in between. A layer never drawn is always drawn.
    const skip = this.frame++ % this.every !== 0
    const alpha = renderer.getClearAlpha()
    renderer.setClearAlpha(0)
    const layers = [
      [amounts.x, this.whale, whale],
      [amounts.y, this.jellyfish, jellyfish],
      [amounts.z, this.abyss, abyss],
    ] as const
    for (const [amount, layer, field] of layers) {
      if (!amount) layer.drawn = false
      else if (!skip || !layer.drawn) layer.draw(renderer, camera, field, world)
    }
    renderer.setClearAlpha(alpha)
  }
}
