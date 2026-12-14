import {
  AdditiveBlending,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
} from 'three'
import type { Sea } from '../ocean/spectrum.ts'

const vertexShader = `
  varying vec3 vNormal;
  varying float vHeight;
  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vHeight = position.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`

function cat(r: number, g: number, b: number) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader: `
      varying vec3 vNormal;
      void main() {
        float terang = .35 + .65 * max(dot(normalize(vNormal), normalize(vec3(-.3, .7, .6))), 0.);
        gl_FragColor = vec4(vec3(${r}, ${g}, ${b}) * terang, 1.);
      }`,
  })
}

/** Mercusuar di atas karang: tujuan pulang yang terlihat dari jauh. */
export function buatMercusuar() {
  const group = new Group()
  const karang = cat(0.09, 0.11, 0.13)
  const putih = cat(0.82, 0.85, 0.88)
  const merah = cat(0.8, 0.08, 0.05)
  const bagian = (geo: CylinderGeometry | ConeGeometry | SphereGeometry, y: number, m: ShaderMaterial) => {
    const mesh = new Mesh(geo, m)
    mesh.position.y = y
    group.add(mesh)
    return mesh
  }
  bagian(new CylinderGeometry(9, 15, 10, 11), 0, karang)
  for (let i = 0; i < 6; i++)
    bagian(new CylinderGeometry(3.6 - (i + 1) * 0.25, 3.6 - i * 0.25, 4.4, 20), 7.2 + i * 4.4, i % 2 ? merah : putih)
  bagian(new ConeGeometry(2.9, 3, 16), 36, merah)
  const nyala = (rgb: string) =>
    new ShaderMaterial({ vertexShader, fragmentShader: `void main() { gl_FragColor = vec4(${rgb}, 1.); }` })
  bagian(new SphereGeometry(1.8, 16, 12), 33, nyala('7., 5.2, 2.2'))
  const sorot = new Group()
  sorot.position.y = 33
  const berkas = new ShaderMaterial({
    vertexShader,
    fragmentShader: `
      varying float vHeight;
      void main() { gl_FragColor = vec4(vec3(1., .82, .45) * .34 * (.5 + vHeight / 90.), 1.); }`,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  for (const s of [-1, 1]) {
    const sinar = new Mesh(new CylinderGeometry(0.5, 4.5, 90, 14, 1, true), berkas)
    sinar.rotation.z = (s * Math.PI) / 2
    sinar.position.x = s * 45
    sorot.add(sinar)
  }
  group.add(sorot)
  group.visible = false
  return {
    group,
    pasang(x: number, z: number) {
      group.position.set(x, 0, z)
      group.visible = true
    },
    lepas() {
      group.visible = false
    },
    update(_sea: Sea, time: number) {
      sorot.rotation.y = time * 0.9
    },
  }
}

/** Pelampung jingga berlampu, dengan berkas cahaya agar terlihat dari jauh. */
export function buatPelampung() {
  const group = new Group()
  const jingga = cat(0.95, 0.27, 0.04)
  const putih = cat(0.75, 0.78, 0.8)
  const badan = new Mesh(new CylinderGeometry(1.2, 1.5, 1.8, 20), jingga)
  badan.position.y = 0.4
  const gelang = new Mesh(new CylinderGeometry(1.23, 1.3, 0.45, 20), putih)
  gelang.position.y = 0.8
  const tiang = new Mesh(new ConeGeometry(0.7, 2.6, 16), jingga)
  tiang.position.y = 2.6
  const lampu = new Mesh(
    new SphereGeometry(0.34, 16, 12),
    new ShaderMaterial({
      uniforms: { uNyala: { value: 1 } },
      vertexShader,
      fragmentShader: `
        uniform float uNyala;
        void main() { gl_FragColor = vec4(vec3(5., 3.2, .9) * uNyala, 1.); }`,
    }),
  )
  lampu.position.y = 4.1
  const berkas = new Mesh(
    new CylinderGeometry(0.35, 0.35, 34, 10, 1, true),
    new ShaderMaterial({
      vertexShader,
      fragmentShader: `
        varying float vHeight;
        void main() { gl_FragColor = vec4(vec3(1., .62, .2) * .5 * (.5 - vHeight / 34.), 1.); }`,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  berkas.position.y = 21
  group.add(badan, gelang, tiang, lampu, berkas)
  group.visible = false
  return {
    group,
    pasang(x: number, z: number) {
      group.position.set(x, 0, z)
      group.visible = true
    },
    lepas() {
      group.visible = false
    },
    update(sea: Sea, time: number) {
      if (!group.visible) return
      group.position.y = sea.height(group.position.x, group.position.z)
      lampu.material.uniforms.uNyala.value = 0.55 + 0.45 * Math.sin(time * 5)
    },
  }
}
