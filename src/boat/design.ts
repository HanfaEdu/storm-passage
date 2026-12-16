// Pure data about the playable boats; no three.js, so settings and tests can import it.
export type BoatDesign = 'pinisi' | 'storm'
export const boatDesigns: BoatDesign[] = ['pinisi', 'storm']
export const isBoatDesign = (v: unknown): v is BoatDesign =>
  typeof v === 'string' && (boatDesigns as string[]).includes(v)

type Pt = [number, number, number]

/** Per-boat positions in hull space (bow towards -Z). */
export const boatRig: Record<
  BoatDesign,
  { bridgeEye: { x: number; y: number; z: number }; cabin: Pt; search: Pt }
> = {
  // Eye at the front of the wheelhouse: just ahead of the windscreen, at window height.
  storm: { bridgeEye: { x: 0, y: 3.5, z: -3.45 }, cabin: [0, 3.04, -0.71], search: [0, 4.501, -2.405] },
  // Wheelhouse aft; the eye is ahead of its windscreen (z 2.75), under the mainsail boom, and off the centreline so the mast does not fill the view.
  pinisi: { bridgeEye: { x: 0.5, y: 2.95, z: 2.75 }, cabin: [0, 2.6, 4.1], search: [0, 4.2, -3.8] },
}
