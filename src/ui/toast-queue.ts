// Pure toast queue: no DOM, no timers. The caller supplies the clock, which
// keeps the behaviour deterministic and testable under `node --test`.
export type ToastKind = 'info' | 'ok' | 'warn'

export interface ToastInput {
  id?: string
  text: string
  kind?: ToastKind
  /** Milliseconds on screen. 0 keeps the toast until it is dismissed. */
  duration?: number
  action?: { label: string; run?: () => void }
}

export interface Toast {
  key: number
  id?: string
  text: string
  kind: ToastKind
  action?: ToastInput['action']
  duration: number
  remaining: number
}

export interface ToastOptions {
  maxVisible?: number
  dedupeMs?: number
}

export class ToastQueue {
  private maxVisible: number
  private readonly dedupeMs: number
  private shown: Toast[] = []
  private waiting: Toast[] = []
  private recent = new Map<string, number>()
  private held = false
  private clock = 0
  private serial = 0

  constructor({ maxVisible = 2, dedupeMs = 1000 }: ToastOptions = {}) {
    this.maxVisible = maxVisible
    this.dedupeMs = dedupeMs
  }

  /** Returns the toast key, or -1 when the toast was dropped as a duplicate. */
  push(input: ToastInput, now: number): number {
    const text = input.text.trim()
    if (!text) return -1
    this.advance(now)
    const seen = this.recent.get(text)
    if (seen !== undefined && now - seen < this.dedupeMs) return -1
    this.recent.set(text, now)
    if (this.recent.size > 32)
      for (const [key, at] of this.recent) if (now - at >= this.dedupeMs) this.recent.delete(key)
    const duration = input.duration ?? 2200
    const make = (key: number): Toast => ({
      key,
      id: input.id,
      text,
      kind: input.kind ?? 'info',
      action: input.action,
      duration,
      remaining: duration || Infinity,
    })
    if (input.id !== undefined) {
      // The same id replaces the older toast in place, never stacks a second one.
      for (const list of [this.shown, this.waiting]) {
        const at = list.findIndex((toast) => toast.id === input.id)
        if (at >= 0) {
          list[at] = make(list[at].key)
          return list[at].key
        }
      }
    }
    const toast = make(++this.serial)
    this.waiting.push(toast)
    this.promote()
    return toast.key
  }

  /** Remove a toast by key or id, whether it is on screen or still waiting. */
  dismiss(which: number | string) {
    const keep = (toast: Toast) => (typeof which === 'number' ? toast.key : toast.id) !== which
    this.shown = this.shown.filter(keep)
    this.waiting = this.waiting.filter(keep)
    this.promote()
  }

  clear() {
    this.shown = []
    this.waiting = []
  }

  /** While held (a modal is open) nothing is visible and nothing expires. */
  hold(held: boolean, now: number) {
    this.advance(now)
    this.held = held
  }

  /** Advance the clock and return the toasts that should be on screen. */
  tick(now: number): readonly Toast[] {
    this.advance(now)
    return this.held ? [] : this.shown
  }

  /**
   * How many toasts may be on screen at once. Lowering it never hides one that is
   * already showing; it only holds back the next ones until room frees up.
   */
  setLimit(count: number, now: number) {
    this.advance(now)
    this.maxVisible = Math.max(1, Math.floor(count))
    this.promote()
  }

  get pending() {
    return this.shown.length + this.waiting.length
  }

  private advance(now: number) {
    const elapsed = this.clock === 0 ? 0 : Math.max(0, now - this.clock)
    this.clock = now
    if (this.held || elapsed === 0) return
    for (const toast of this.shown) toast.remaining -= elapsed
    this.shown = this.shown.filter((toast) => toast.remaining > 0)
    this.promote()
  }

  private promote() {
    while (this.shown.length < this.maxVisible && this.waiting.length)
      this.shown.push(this.waiting.shift()!)
  }
}
