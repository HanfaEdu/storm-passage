import { toast } from './toast.ts'

// Panels that cover the sea (settings, help, onboarding) register here. While
// any is open the HUD gets `modal-open`, and toasts wait instead of competing.
const open = new Set<string>()

export function setModal(name: string, isOpen: boolean) {
  if (isOpen) open.add(name)
  else open.delete(name)
  const hud = document.getElementById('hud')
  hud?.classList.toggle('modal-open', open.size > 0)
  // Per-panel class, so CSS can treat one panel differently (e.g. `settings-open`).
  hud?.classList.toggle(name + '-open', isOpen)
  toast.hold(open.size > 0)
}

export function modalOpen() {
  return open.size > 0
}

export function reducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}
