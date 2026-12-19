// The underwater world for the dive mode: light enough for phones (about 20 draw calls).
// Ported from the old Nusantara X branch (`src/selam/laut-dalam.ts`), reworked to show the
// closed-up Pinisi-X and to take its motion from the pure functions in dive.ts.
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three'
import { deckY, masts } from '../boat/pinisi-geometry.ts'
import { whalePosition, type DiveWorld } from './dive.ts'
import type { DivePose } from './dive-camera.ts'
import { colorsAt } from '../world/seafloor.ts'
import { BiotaView } from './biota-view.ts'
import { Seabed } from './seabed.ts'

const fog = `
  uniform vec3 uColorLoss;
  uniform float uDensity;
  uniform vec3 uFogColor;
  varying vec3 vWorld;
  vec3 fogged(vec3 c) {
    float f = 1. - exp(-distance(cameraPosition, vWorld) * uDensity);
    return mix(c * uColorLoss, uFogColor, f);
  }`

export interface BoatParts {
  hull: BufferGeometry
  /** One per mast, hinge at the origin, in the same order as `masts`. */
  masts: BufferGeometry[]
}

export class DeepSea {
  private scene = new Scene()
  private camera = new PerspectiveCamera(62, 1, 0.3, 900)
  private boat = new Group()
  private whale = new Group()
  private tail = new Group()
  private uniforms = {
    uTime: { value: 0 },
    // Depth tint (12C3): red fades first, then green; the water gets thicker and darker.
    uColorLoss: { value: new Vector3(1, 1, 1) },
    uDensity: { value: 0.017 },
    uFogColor: { value: new Vector3(0.012, 0.11, 0.17) },
  }
  private time = 0
  private size = new Vector2()
  private owned: { dispose(): void }[] = []
  readonly life: BiotaView
  private seabed: Seabed | null = null

  constructor(parts: BoatParts) {
    const u = this.uniforms
    const make = (vertex: string, fragment: string, extra = {}) => {
      const m = new ShaderMaterial({ uniforms: u, vertexShader: vertex, fragmentShader: fragment, ...extra })
      this.owned.push(m)
      return m
    }
    const own = <T extends { dispose(): void }>(x: T) => (this.owned.push(x), x)

    const hullMaterial = make(
      `varying vec3 vWorld, vNormal, vTint, vFinish;
      attribute vec3 albedo, surface;
      void main() {
        vTint = albedo; vFinish = surface;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vWorld = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
      }`,
      `varying vec3 vNormal, vTint, vFinish;
      ${fog}
      void main() {
        float lit = .35 + .65 * max(dot(normalize(vNormal), normalize(vec3(.2,1.,.3))), 0.);
        vec3 c = pow(vTint, vec3(.4545)) * lit;
        // Emissive lamps turn a dim blue underwater; glass keeps a faint glow.
        c += vec3(.12,.32,.8) * .35 * max(vFinish.z, 0.) * .15 + vec3(.1,.28,.6) * .25 * max(-vFinish.z, 0.);
        gl_FragColor = vec4(fogged(c), 1.);
      }`,
    )
    this.boat.add(new Mesh(own(parts.hull), hullMaterial))
    masts.forEach((spec, i) => {
      const mast = new Mesh(own(parts.masts[i]), hullMaterial)
      // Closed up: the mast lies back along the deck, telescoped short.
      mast.position.set(0, deckY, spec.z)
      mast.rotation.x = 1.45
      mast.scale.setScalar(spec.folded)
      this.boat.add(mast)
    })
    this.boat.scale.setScalar(0.6)

    const skin = make(
      `varying vec3 vWorld, vNormal; varying float vBelly;
      void main() {
        vNormal = normalize(mat3(modelMatrix) * normal);
        vBelly = position.y;
        vWorld = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
      }`,
      `varying vec3 vNormal; varying float vBelly;
      ${fog}
      void main() {
        vec3 c = mix(vec3(.72,.84,.9), vec3(.2,.38,.56), smoothstep(-1.1,.2,vBelly));
        c *= .55 + .65 * max(dot(normalize(vNormal), normalize(vec3(.2,1.,.4))), 0.);
        gl_FragColor = vec4(fogged(c), 1.);
      }`,
      { side: DoubleSide },
    )
    const profile = [
      [0.12, -7], [0.45, -5.6], [1.25, -3.2], [2.05, -0.4], [2.25, 2.4],
      [1.95, 4.6], [1.25, 6.2], [0.04, 7],
    ].map(([r, y]) => new Vector2(r, y))
    const body = own(new LatheGeometry(profile, 24))
    body.rotateX(-Math.PI / 2)
    this.whale.add(new Mesh(body, skin))
    const plane = (points: number[]) => {
      const g = own(new BufferGeometry())
      g.setAttribute('position', new Float32BufferAttribute(points, 3))
      g.computeVertexNormals()
      return new Mesh(g, skin)
    }
    this.tail.add(plane([0, 0, -0.6, -3.2, 0, 2.4, 0, 0, 1.1, 0, 0, -0.6, 0, 0, 1.1, 3.2, 0, 2.4]))
    this.tail.position.z = 6.8
    this.whale.add(this.tail)
    const eyeMaterial = make(
      `varying vec3 vWorld; void main(){ vWorld=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.); }`,
      `${fog} void main(){ gl_FragColor=vec4(fogged(vec3(.01)),1.); }`,
    )
    const eyeGeometry = own(new SphereGeometry(0.17, 10, 8))
    for (const s of [-1, 1]) {
      this.whale.add(plane([s * 1.9, -0.8, -2.6, s * 4.8, -1.7, 0.6, s * 1.9, -0.9, -0.8]))
      const eye = new Mesh(eyeGeometry, eyeMaterial)
      eye.position.set(s * 1.62, -0.2, -5)
      this.whale.add(eye)
    }

    // The sky seen from below: dim water with a brighter patch above.
    const sky = new Mesh(
      own(new SphereGeometry(400, 32, 24)),
      make(
        `varying vec3 vDir; void main(){ vDir=position;
          gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`,
        `uniform float uTime; varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float a = atan(d.x, -d.z);
          vec3 water = mix(vec3(.004,.028,.06), vec3(.015,.14,.2), smoothstep(-.7,.25,d.y));
          water += vec3(.03,.2,.22) * smoothstep(.1,1.,d.y);
          water += vec3(.02,.09,.1) * pow(.5+.5*sin(a*13.+uTime*.4+3.*sin(a*5.-uTime*.2)),4.) * smoothstep(-.1,.8,d.y);
          gl_FragColor = vec4(water, 1.);
        }`,
        { side: DoubleSide, depthWrite: false },
      ),
    )
    sky.renderOrder = -2
    sky.frustumCulled = false

    // The surface seen from underneath.
    const surface = new Mesh(
      own(new PlaneGeometry(700, 700)),
      make(
        `varying vec3 vWorld; void main(){ vWorld=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.); }`,
        `uniform float uTime; ${fog}
        void main() {
          vec2 p = vWorld.xz;
          float r = sin(p.x*.55+uTime*1.3+sin(p.y*.31)) * sin(p.y*.47-uTime+sin(p.x*.23));
          float glint = pow(abs(r), 3.);
          gl_FragColor = vec4(fogged(vec3(.1,.45,.52) + vec3(.35,.5,.5)*glint), .22 + .3*glint);
        }`,
        { side: DoubleSide, transparent: true, depthWrite: false },
      ),
    )
    surface.rotation.x = -Math.PI / 2

    // Drifting plankton so that motion reads. The count follows the quality preset.
    this.scene.add(sky, this.boat, this.whale, surface)
    this.life = new BiotaView(this.scene, this.uniforms, fog)
    this.plankton = make(
      `uniform float uTime; void main(){ vec4 m=viewMatrix*modelMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*m; gl_PointSize=clamp(60./-m.z,1.,5.); }`,
      `void main(){ gl_FragColor=vec4(.45,.7,.75,.5); }`,
      { transparent: true, depthWrite: false },
    )
  }

  private plankton: ShaderMaterial
  private points: Points | null = null

  /** Rebuild the plankton for a preset: `count` points in a 120×34×150 m box that follows the boat. */
  setPlankton(count: number) {
    if (this.points) {
      this.scene.remove(this.points)
      this.points.geometry.dispose()
    }
    const g = new BufferGeometry()
    const pts: number[] = []
    for (let i = 0; i < count; i++) pts.push(((i * 37.7) % 120) - 60, -((i * 13.3) % 34) - 0.5, ((i * 71.9) % 150) - 105)
    g.setAttribute('position', new Float32BufferAttribute(pts, 3))
    this.points = new Points(g, this.plankton)
    this.points.frustumCulled = false
    this.scene.add(this.points)
  }

  /** Build the sea floor for a preset (`grid` vertices per side). The floor follows the boat after that. */
  setSeabed(grid: number) {
    this.seabed?.dispose()
    this.seabed = new Seabed(this.scene, this.uniforms, fog, grid)
  }

  /** Keep the sea floor under the boat; call each frame with the world position of the boat. */
  updateSeabed(x: number, z: number, depthAt: (x: number, z: number) => number, patches: import('../world/reef.ts').Patch[], force = false) {
    this.seabed?.update(x, z, depthAt, patches, force)
  }

  /** Place the boat and whale from the dive state. */
  place(d: DiveWorld, helm: { thrust: number; turn: number }, dt: number) {
    this.time += dt
    this.uniforms.uTime.value = this.time
    // Colours by depth: red is gone within a few metres, blue lasts; below 200 m it is twilight, below 1000 m dark.
    const c = colorsAt(-d.y)
    this.uniforms.uColorLoss.value.set(0.25 + 0.75 * c.red, 0.35 + 0.65 * c.green, 0.5 + 0.5 * c.blue)
    const deep = Math.min(1, Math.max(0, (-d.y - 10) / 50))
    this.uniforms.uDensity.value = 0.017 + 0.012 * deep
    this.uniforms.uFogColor.value.set(0.012 * (1 - 0.7 * deep), 0.11 * (1 - 0.75 * deep), 0.17 * (1 - 0.6 * deep))
    const w = whalePosition(d)
    this.whale.position.set(w.x, w.y, w.z)
    this.whale.rotation.y = Math.PI - d.whaleAngle
    this.tail.rotation.x = 0.28 * Math.sin(this.time * 1.8)
    this.boat.position.set(d.x, d.y, d.z)
    this.boat.rotation.set(helm.thrust * 0.18, -d.heading, -helm.turn * 0.16, 'YXZ')
    if (this.points) this.points.position.set(d.x, 0, d.z)
  }

  /** `photo`: the biota camera sits at the bow and looks ahead, so the boat does not hide the animals. */
  render(renderer: WebGLRenderer, d: DiveWorld, photo = false, pose?: DivePose) {
    renderer.getSize(this.size)
    const aspect = this.size.x / Math.max(1, this.size.y)
    if (Math.abs(this.camera.aspect - aspect) > 0.001) {
      this.camera.aspect = aspect
      this.camera.updateProjectionMatrix()
    }
    const dx = Math.sin(d.heading)
    const dz = -Math.cos(d.heading)
    // The boat sits low in the frame so the whale ahead stays visible.
    if (photo) {
      this.camera.position.set(d.x + dx * 2.5, Math.min(-0.7, d.y + 1.2), d.z + dz * 2.5)
      this.camera.lookAt(d.x + dx * 20, d.y - 2.2, d.z + dz * 20)
    } else if (pose) {
      // 13-0: the camera turns round the boat, zooms and tilts down towards a near floor (src/dive/dive-camera.ts).
      this.camera.position.set(pose.eye.x, pose.eye.y, pose.eye.z)
      this.camera.lookAt(pose.look.x, pose.look.y, pose.look.z)
    } else {
      this.camera.position.set(d.x - dx * 11, Math.min(-0.7, d.y + 5.4), d.z - dz * 11)
      this.camera.lookAt(d.x + dx * 9, d.y + 1.8, d.z + dz * 9)
    }
    renderer.setRenderTarget(null)
    renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.life.dispose()
    this.seabed?.dispose()
    for (const x of this.owned) x.dispose()
    this.points?.geometry.dispose()
  }
}

