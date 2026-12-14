// Dunia bawah laut yang ringan untuk mode kapal selam (aman untuk HP).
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
  type WebGLRenderer,
} from 'three'
import type { Helm } from '../simulation/vessel.ts'
import { relatif } from '../misi/navigasi.ts'

const kabut = `
  uniform float uAtas;
  varying vec3 vDunia;
  vec3 berkabut(vec3 c) {
    float f = (1. - exp(-distance(cameraPosition, vDunia) * .017)) * (1. - uAtas);
    return mix(c, vec3(.012,.11,.17), f);
  }`

export class LautDalam {
  private scene = new Scene()
  private camera = new PerspectiveCamera(62, 1, 0.3, 900)
  private sub = new Group()
  private sayap: Mesh[] = []
  private paus = new Group()
  private ekor = new Group()
  private langit: Mesh
  private semburan: Points<BufferGeometry, ShaderMaterial>
  private uniforms = { uAtas: { value: 0 }, uWaktu: { value: 0 } }
  private waktu = 0
  private haluan = 0
  private sudut = -1.2
  private tujuanPaus = -17
  private lamaSembur = -1
  private ubah = 0
  private ukuran = new Vector2()

  /** `bentuk` = badan kapal, pendorong kiri, pendorong kanan. */
  constructor(bentuk: BufferGeometry[]) {
    const u = this.uniforms
    const materi = (vertex: string, fragment: string, extra = {}) =>
      new ShaderMaterial({ uniforms: u, vertexShader: vertex, fragmentShader: fragment, ...extra })
    const dasar = `
      varying vec3 vDunia, vNormal, vWarna, vDetail;
      attribute vec3 albedo, surface;
      void main() {
        vWarna = albedo; vDetail = surface;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vDunia = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vDunia,1.);
      }`
    const kapal = materi(
      dasar,
      `varying vec3 vNormal, vWarna, vDetail;
      ${kabut}
      void main() {
        float terang = .35 + .65 * max(dot(normalize(vNormal), normalize(vec3(.2,1.,.3))), 0.);
        vec3 c = pow(vWarna, vec3(.4545)) * terang;
        c += vWarna * max(vDetail.z, 0.) * .5 + vec3(1.,.62,.25) * max(-vDetail.z, 0.) * .35;
        gl_FragColor = vec4(berkabut(c), 1.);
      }`,
    )
    bentuk.forEach((g, i) => {
      const m = new Mesh(g, kapal)
      if (i) {
        this.sayap.push(m)
        m.position.set((i === 1 ? -1 : 1) * 2.15, 0.95, 3.2)
      }
      this.sub.add(m)
    })
    this.sub.scale.setScalar(0.6)

    const kulit = materi(
      `varying vec3 vDunia, vNormal; varying float vPerut;
      void main() {
        vNormal = normalize(mat3(modelMatrix) * normal);
        vPerut = position.y;
        vDunia = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vDunia,1.);
      }`,
      `varying vec3 vNormal; varying float vPerut;
      ${kabut}
      void main() {
        vec3 c = mix(vec3(.72,.84,.9), vec3(.2,.38,.56), smoothstep(-1.1,.2,vPerut));
        c *= .55 + .65 * max(dot(normalize(vNormal), normalize(vec3(.2,1.,.4))), 0.);
        gl_FragColor = vec4(berkabut(c), 1.);
      }`,
      { side: DoubleSide },
    )
    const profil = [
      [0.12, -7], [0.45, -5.6], [1.25, -3.2], [2.05, -0.4], [2.25, 2.4],
      [1.95, 4.6], [1.25, 6.2], [0.04, 7],
    ].map(([r, y]) => new Vector2(r, y))
    const tubuh = new LatheGeometry(profil, 24)
    tubuh.rotateX(-Math.PI / 2)
    this.paus.add(new Mesh(tubuh, kulit))
    const bidang = (titik: number[]) => {
      const g = new BufferGeometry()
      g.setAttribute('position', new Float32BufferAttribute(titik, 3))
      g.computeVertexNormals()
      return new Mesh(g, kulit)
    }
    this.ekor.add(bidang([0, 0, -0.6, -3.2, 0, 2.4, 0, 0, 1.1, 0, 0, -0.6, 0, 0, 1.1, 3.2, 0, 2.4]))
    this.ekor.position.z = 6.8
    this.paus.add(this.ekor)
    for (const s of [-1, 1]) {
      this.paus.add(bidang([s * 1.9, -0.8, -2.6, s * 4.8, -1.7, 0.6, s * 1.9, -0.9, -0.8]))
      const mata = new Mesh(
        new SphereGeometry(0.17, 10, 8),
        materi(
          `varying vec3 vDunia; void main(){ vDunia=(modelMatrix*vec4(position,1.)).xyz;
            gl_Position=projectionMatrix*viewMatrix*vec4(vDunia,1.); }`,
          `${kabut} void main(){ gl_FragColor=vec4(berkabut(vec3(.01)),1.); }`,
        ),
      )
      mata.position.set(s * 1.62, -0.2, -5)
      this.paus.add(mata)
    }

    this.langit = new Mesh(
      new SphereGeometry(400, 32, 24),
      materi(
        `varying vec3 vArah; void main(){ vArah=position;
          gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`,
        `uniform float uAtas, uWaktu; varying vec3 vArah;
        void main() {
          vec3 d = normalize(vArah);
          float a = atan(d.x, -d.z);
          vec3 air = mix(vec3(.004,.028,.06), vec3(.015,.14,.2), smoothstep(-.7,.25,d.y));
          air += vec3(.03,.2,.22) * smoothstep(.1,1.,d.y);
          air += vec3(.02,.09,.1) * pow(.5+.5*sin(a*13.+uWaktu*.4+3.*sin(a*5.-uWaktu*.2)),4.) * smoothstep(-.1,.8,d.y);
          vec3 udara = mix(vec3(.07,.13,.22), vec3(.008,.015,.05), smoothstep(0.,.6,d.y));
          udara += vec3(.04,.4,.28) * exp(-30.*pow(d.y-.22-.06*sin(a*3.+uWaktu*.1),2.)) * (.6+.4*sin(a*24.+uWaktu*.3));
          udara = mix(vec3(.012,.04,.07), udara, smoothstep(-.02,.02,d.y));
          gl_FragColor = vec4(mix(air, udara, uAtas), 1.);
        }`,
        { side: DoubleSide, depthWrite: false },
      ),
    )
    this.langit.renderOrder = -2
    this.langit.frustumCulled = false

    const permukaan = new Mesh(
      new PlaneGeometry(700, 700),
      materi(
        `varying vec3 vDunia; void main(){ vDunia=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(vDunia,1.); }`,
        `uniform float uWaktu; ${kabut}
        void main() {
          vec2 p = vDunia.xz;
          float r = sin(p.x*.55+uWaktu*1.3+sin(p.y*.31)) * sin(p.y*.47-uWaktu+sin(p.x*.23));
          float kilau = pow(abs(r), 3.);
          vec3 bawah = berkabut(vec3(.1,.45,.52) + vec3(.35,.5,.5)*kilau);
          vec3 atas = vec3(.015,.065,.1) + vec3(.1,.2,.24)*kilau;
          gl_FragColor = vec4(mix(bawah, atas, uAtas), mix(.22+.3*kilau, .86, uAtas));
        }`,
        { side: DoubleSide, transparent: true, depthWrite: false },
      ),
    )
    permukaan.rotation.x = -Math.PI / 2

    // Butiran melayang agar gerak kapal selam terasa.
    const butir = new BufferGeometry()
    const titik: number[] = []
    for (let i = 0; i < 700; i++)
      titik.push(((i * 37.7) % 120) - 60, -((i * 13.3) % 34) - 0.5, ((i * 71.9) % 150) - 105)
    butir.setAttribute('position', new Float32BufferAttribute(titik, 3))
    const salju = new Points(
      butir,
      materi(
        `uniform float uAtas; void main(){ vec4 m=viewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*m; gl_PointSize=(1.-uAtas)*clamp(60./-m.z,1.,5.); }`,
        `uniform float uAtas; void main(){ if(uAtas>.5) discard; gl_FragColor=vec4(.45,.7,.75,.5); }`,
        { transparent: true, depthWrite: false },
      ),
    )

    const uap = new BufferGeometry()
    const acak: number[] = []
    for (let i = 0; i < 500; i++)
      acak.push((i * 0.618) % 1, (i * 0.414) % 1, (i * 0.732) % 1)
    uap.setAttribute('position', new Float32BufferAttribute(acak, 3))
    this.semburan = new Points(
      uap,
      new ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader: `
          uniform float uWaktu; varying float vPudar;
          void main() {
            float umur = fract(uWaktu*.55 + position.x);
            float a = position.y*6.2832, lebar = position.z*(.15+umur*1.9);
            vec3 p = vec3(cos(a)*lebar, umur*6.5 - umur*umur*2.4, sin(a)*lebar);
            vec4 m = modelViewMatrix*vec4(p,1.);
            vPudar = 1.-umur;
            gl_Position = projectionMatrix*m;
            gl_PointSize = clamp(130./-m.z, 2., 14.);
          }`,
        fragmentShader: `
          varying float vPudar;
          void main() {
            float d = length(gl_PointCoord-.5);
            gl_FragColor = vec4(.85,.93,1., (1.-smoothstep(.2,.5,d))*vPudar*.6);
          }`,
      }),
    )
    this.semburan.position.set(0, 2.1, -4)
    this.semburan.frustumCulled = false
    this.semburan.renderOrder = 2
    this.paus.add(this.semburan)
    this.scene.add(this.langit, this.sub, this.paus, permukaan, salju)
    this.reset()
  }

  reset() {
    this.waktu = 0
    this.haluan = 0
    this.sudut = -1.2
    this.tujuanPaus = -17
    this.lamaSembur = -1
    this.ubah = 0
    this.uniforms.uAtas.value = 0
    this.semburan.visible = false
    this.sub.position.set(0, -9, 0)
    this.paus.position.set(0, -17, 0)
    this.gerakPaus(0)
  }

  naik() {
    this.tujuanPaus = -0.9
  }
  sembur() {
    this.tujuanPaus = -0.9
    this.paus.position.y = -0.9
    this.lamaSembur = 0
    this.semburan.visible = true
    this.uniforms.uAtas.value = 1
  }
  get pausDiPermukaan() {
    return this.paus.position.y > -1.8
  }

  /** Kemudi bantuan: arahkan kapal selam ke paus. */
  kemudiOtomatis(): Helm {
    const dx = this.paus.position.x - this.sub.position.x,
      dz = this.paus.position.z - this.sub.position.z
    const beda = Math.atan2(dx, -dz) - this.haluan
    const turn = Math.atan2(Math.sin(beda), Math.cos(beda))
    const naik = this.paus.position.y - this.sub.position.y
    return { turn: Math.max(-1, Math.min(1, turn * 2)), thrust: Math.max(-1, Math.min(1, naik / 3)) }
  }

  private gerakPaus(dt: number) {
    const p = this.paus.position
    if (this.lamaSembur < 0) this.sudut += dt * 0.08
    const x = 20 * Math.cos(this.sudut),
      z = -55 + 20 * Math.sin(this.sudut)
    p.set(x, p.y + Math.max(-2 * dt, Math.min(2 * dt, this.tujuanPaus - p.y)), z)
    this.paus.rotation.y = Math.PI - this.sudut
    this.ekor.rotation.x = 0.28 * Math.sin(this.waktu * 1.8)
  }

  update(dt: number, helm: Helm) {
    this.waktu += dt
    this.uniforms.uWaktu.value = this.waktu
    if (this.lamaSembur >= 0) this.lamaSembur += dt
    this.gerakPaus(dt)
    const s = this.sub.position,
      p = this.paus.position
    this.haluan += helm.turn * dt * 0.8
    const jarakDatar = Math.hypot(p.x - s.x, p.z - s.z)
    // Jaga jarak agar paus tidak tertabrak.
    const rapat = jarakDatar < 9
    const laju = rapat ? 0 : jarakDatar < 14 ? 1 : 6
    s.x += Math.sin(this.haluan) * laju * dt
    s.z -= Math.cos(this.haluan) * laju * dt
    s.y = Math.max(-26, Math.min(-2.2, s.y + helm.thrust * dt * 4.5))
    this.sub.rotation.set(helm.thrust * 0.18, -this.haluan, -helm.turn * 0.16, 'YXZ')
    // Perubahan wujud: pendorong samping melipat ke bawah saat menyelam.
    this.ubah = Math.min(1, this.ubah + dt * 0.5)
    this.sayap.forEach((m, i) => (m.rotation.z = (i ? -1 : 1) * 1.05 * this.ubah))
    return {
      jarak: Math.hypot(jarakDatar, p.y - s.y),
      selisih: p.y - s.y,
      kedalaman: -s.y,
      belok: relatif(this.haluan, Math.atan2(p.x - s.x, s.z - p.z)),
    }
  }

  render(renderer: WebGLRenderer) {
    renderer.getSize(this.ukuran)
    const aspek = this.ukuran.x / Math.max(1, this.ukuran.y)
    if (Math.abs(this.camera.aspect - aspek) > 0.001) {
      this.camera.aspect = aspek
      this.camera.updateProjectionMatrix()
    }
    const s = this.sub.position,
      p = this.paus.position
    if (this.lamaSembur >= 0) {
      // Adegan dari atas permukaan: paus menyembur.
      const a = this.paus.rotation.y + 1.35
      this.camera.position.set(p.x + 19 * Math.sin(a), 5, p.z + 19 * Math.cos(a))
      this.camera.lookAt(p.x, 1.8, p.z)
    } else {
      const dx = Math.sin(this.haluan),
        dz = -Math.cos(this.haluan)
      // Kapal selam berada di bagian bawah layar agar paus di depan terlihat.
      this.camera.position.set(s.x - dx * 11, Math.min(-0.7, s.y + 5.4), s.z - dz * 11)
      this.camera.lookAt(s.x + dx * 9, s.y + 1.8, s.z + dz * 9)
    }
    renderer.setRenderTarget(null)
    renderer.render(this.scene, this.camera)
  }
}
