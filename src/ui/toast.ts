import { ToastQueue, type ToastInput, type Toast } from './toast-queue.ts'

const queue = new ToastQueue()
const nodes = new Map<number, HTMLElement>()
let host: HTMLElement | undefined
let timer = 0
let signature = ''

function container() {
  return (host ??= document.getElementById('toasts')!)
}

function build(toast: Toast) {
  const el = document.createElement('div')
  el.className = 'toast'
  el.dataset.kind = toast.kind
  // Warnings interrupt a screen reader; everything else waits politely.
  el.setAttribute('role', toast.kind === 'warn' ? 'alert' : 'status')
  const text = document.createElement('span')
  text.textContent = toast.text
  el.append(text)
  if (toast.action) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = toast.action.label
    button.addEventListener('click', () => {
      toast.action?.run?.()
      queue.dismiss(toast.key)
      render()
    })
    el.append(button)
  }
  return el
}

function render() {
  const now = performance.now()
  const visible = queue.tick(now)
  const keys = visible.map((toast) => toast.key + ':' + toast.text).join('|')
  if (keys !== signature) {
    signature = keys
    const live = new Set(visible.map((toast) => toast.key))
    for (const [key, el] of nodes)
      if (!live.has(key)) {
        el.remove()
        nodes.delete(key)
      }
    for (const toast of visible) {
      let el = nodes.get(toast.key)
      // A toast replaced by id keeps its key but changes its words.
      if (el && el.firstElementChild!.textContent !== toast.text) {
        el.remove()
        el = undefined
      }
      if (!el) {
        el = build(toast)
        nodes.set(toast.key, el)
      }
      container().append(el)
    }
  }
  schedule(visible.length > 0 || queue.pending > 0)
}

function schedule(active: boolean) {
  clearTimeout(timer)
  // One coarse timer is enough to expire toasts; no per-frame work.
  if (active) timer = window.setTimeout(render, 120)
}

export const toast = {
  push(input: ToastInput) {
    const key = queue.push(input, performance.now())
    render()
    return key
  },
  dismiss(which: number | string) {
    queue.dismiss(which)
    render()
  },
  /** At most this many toasts on screen at once (a tall goal card leaves room for one). */
  limit(count: number) {
    queue.setLimit(count, performance.now())
  },
  /** Hide toasts and freeze their timers; use `setModal` from layout.ts, not this. */
  hold(held: boolean) {
    queue.hold(held, performance.now())
    render()
  },
}

/** Compatibility wrapper for the original single-line notice. */
export function notify(text: string, duration = 1800) {
  if (!text) toast.dismiss('notice')
  else toast.push({ id: 'notice', text, duration })
}
