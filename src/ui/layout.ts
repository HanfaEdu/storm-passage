import { toast } from './toast.ts'

// Panels that cover the sea (settings, help, onboarding) register here. While
// any is open the HUD gets `modal-open`, and toasts wait instead of competing.
const open = new Set<string>()

export function setModal(name: string, isOpen: boolean) {
  if (isOpen) open.add(name)
  else open.delete(name)
  document.getElementById('hud')?.classList.toggle('modal-open', open.size > 0)
  toast.hold(open.size > 0)
}

export function modalOpen() {
  return open.size > 0
}

export function reducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}
