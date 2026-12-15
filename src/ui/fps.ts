/** A small frames-per-second readout, shown only when the player asks for it. */
export function mountFps(wanted: boolean) {
  const zone = document.getElementById('zone-tr')!
  const out = document.getElementById('fps')!
  let frames = 0
  let since = performance.now()
  const show = (on: boolean) => {
    zone.hidden = !on
    out.hidden = !on
    frames = 0
    since = performance.now()
  }
  show(wanted)
  return {
    show,
    /** Call once per drawn frame. The number updates twice a second. */
    frame(now: number) {
      if (out.hidden) return
      frames++
      if (now - since < 500) return
      out.textContent = Math.round((frames * 1000) / (now - since)) + ' FPS'
      frames = 0
      since = now
    },
  }
}
