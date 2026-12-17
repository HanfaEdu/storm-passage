// The sea floor of the dive scene (12C4): a grid under the boat that follows `depthAt` from seafloor.ts,
// tinted sand, reef and bleached reef. One draw call; the heights are recomputed when the boat has moved 30 m.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, type Scene } from 'three'
import { insidePatch, type Patch } from '../world/reef.ts'

export class Seabed {
  private mesh: Mesh
  private geometry = new BufferGeometry()
  private material: ShaderMaterial
  private cx = Infinity
  private cz = Infinity
  private size: number
  private cell: number

  /** `grid` vertices per side (potato 25, others 41) covering `span` metres. */
  constructor(private scene: Scene, uniforms: Record<string, { value: unknown }>, fogChunk: string, grid: number, span = 320) {
    this.size = grid
    this.cell = span / (grid - 1)
    const count = grid * grid
    this.geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3))
    this.geometry.setAttribute('shade', new Float32BufferAttribute(new Float32Array(count * 3), 3))
    const index: number[] = []
    for (let i = 0; i < grid - 1; i++)
      for (let j = 0; j < grid - 1; j++) {
        const a = i * grid + j
        index.push(a, a + grid, a + 1, a + 1, a + grid, a + grid + 1)
      }
    this.geometry.setIndex(index)
    this.material = new ShaderMaterial({
      uniforms,
      vertexShader: `attribute vec3 shade; varying vec3 vWorld, vShade;
        void main(){ vShade = shade; vWorld = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.); }`,
      fragmentShader: `varying vec3 vShade; ${fogChunk}
        void main(){ vec2 g = fract(vWorld.xz*.35); float n = .92 + .08*sin(vWorld.x*1.7)*sin(vWorld.z*1.3); gl_FragColor = vec4(fogged(vShade*n), 1.); }`,
      side: DoubleSide,
    })
    this.mesh = new Mesh(this.geometry, this.material)
    this.mesh.frustumCulled = false
    scene.add(this.mesh)
  }

  /** Recompute when the boat has moved far enough, or `force`. */
  update(x: number, z: number, depthAt: (x: number, z: number) => number, patches: Patch[], force = false) {
    if (!force && Math.hypot(x - this.cx, z - this.cz) < 30) return
    this.cx = x
    this.cz = z
    const n = this.size
    const pos = this.geometry.getAttribute('position')
    const shade = this.geometry.getAttribute('shade')
    const half = ((n - 1) * this.cell) / 2
    // Snap to the grid so the floor does not shimmer as it follows the boat.
    const ox = Math.round(x / this.cell) * this.cell - half
    const oz = Math.round(z / this.cell) * this.cell - half
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const wx = ox + j * this.cell
        const wz = oz + i * this.cell
        const d = depthAt(wx, wz)
        const k = i * n + j
        pos.setXYZ(k, wx, -d, wz)
        const patch = patches.find((p) => insidePatch(p, wx, wz))
        const deep = Math.min(1, d / 80)
        let r = 0.62 - 0.35 * deep, g = 0.56 - 0.3 * deep, b = 0.42 - 0.2 * deep
        if (patch) {
          if (patch.health === 'sehat') { r = 0.25; g = 0.36; b = 0.3 } else { r = 0.62; g = 0.6; b = 0.55 }
        }
        shade.setXYZ(k, r, g, b)
      }
    pos.needsUpdate = true
    shade.needsUpdate = true
    this.geometry.computeVertexNormals()
  }

  dispose() {
    this.scene.remove(this.mesh)
    this.geometry.dispose()
    this.material.dispose()
  }
}
