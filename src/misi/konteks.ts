import type { Sea } from '../ocean/spectrum.ts'
import type { Vessel } from '../simulation/vessel.ts'
import type { Helm } from '../simulation/vessel.ts'
import type { UI } from './ui.ts'

/** Hal yang boleh diminta misi kepada game. */
export interface Kendali {
  tahan(ditahan: boolean): void
  petir(nyala: boolean): void
  petirAcak(nyala: boolean): void
  sambar(jarak: number): void
  kecepatan(mps: number | null): void
  kamera(): void
  suara(): void
  hematAwal: boolean
  hemat(nyala: boolean): void
}

export interface Konteks {
  kendali: Kendali
  ui: UI
  /** Posisi dan haluan kapal terbaru. */
  kapal: { x: number; z: number; haluan: number }
  selesai(): void
}

export interface Misi {
  judul: string
  pengantar: string
  mulai(): void
  update?(vessel: Vessel, sea: Sea, time: number): void
  selam?(dt: number, helm: Helm): void
}
