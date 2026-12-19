import { toast } from './toast.ts'

// Panels that cover the sea (settings, help, onboarding) register here. While
// any is open the HUD gets `modal-open`, and toasts wait instead of competing.
const open = new Set<string>()

const openedHooks: (() => void)[] = []

/** Run `hook` each time a panel opens (13-0: the joystick lets go when any panel covers the sea). */
export function onModalOpen(hook: () => void) {
  openedHooks.push(hook)
}

export function setModal(name: string, isOpen: boolean) {
  if (isOpen && !open.has(name)) for (const hook of openedHooks) hook()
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

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

const focusable = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Keep Tab inside a modal container. Radio groups count once, by their checked button. */
export function trapFocus(container: HTMLElement) {
  container.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return
    const items = [...container.querySelectorAll<HTMLElement>(focusable)].filter(
      (node) => !node.closest('[hidden]') && node.offsetParent !== null && node.tabIndex >= 0,
    )
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (event.shiftKey && (active === first || !container.contains(active))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (active === last || !container.contains(active))) {
      event.preventDefault()
      first.focus()
    }
  })
}
