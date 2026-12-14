import { loadSaved, pickSetting, saveSetting, type Setting } from '../game/quality.ts'

const fpsKey = 'storm-passage.fps'

const settings: Setting[] = ['low', 'medium', 'high', 'auto']

/**
 * The quality radio group in the settings panel. Changing it saves the choice
 * at once. Particle counts and grid sizes are fixed when the game starts, so
 * the new level takes effect after a reload, which the player confirms.
 */
export function mountQuality(active: Setting) {
  const group = document.getElementById('quality')!
  const buttons = [...group.querySelectorAll<HTMLButtonElement>('button')]
  const apply = document.getElementById('quality-apply')!
  let chosen = active

  const show = (value: Setting, focus = false) => {
    chosen = value
    for (const button of buttons) {
      const on = button.dataset.value === value
      button.setAttribute('aria-checked', String(on))
      button.tabIndex = on ? 0 : -1
      if (on && focus) button.focus({ preventScroll: true })
    }
  }
  const choose = (value: Setting, focus = false) => {
    show(value, focus)
    saveSetting(value)
    apply.hidden = value === active
  }
  show(active)

  for (const button of buttons) {
    button.addEventListener('click', () => choose(button.dataset.value as Setting))
    button.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
      if (!step) return
      event.preventDefault()
      event.stopPropagation()
      choose(settings[(settings.indexOf(chosen) + step + settings.length) % settings.length], true)
    })
  }
  document.getElementById('quality-reload')!.addEventListener('click', () => location.reload())
  document.getElementById('quality-later')!.addEventListener('click', () => {
    apply.hidden = true
  })
}

/** Where the saved or requested setting stands, for the page to build from. */
export function currentSetting(options: URLSearchParams): Setting {
  return pickSetting(loadSaved(), options)
}

export function fpsWanted() {
  try {
    return localStorage.getItem(fpsKey) === 'on'
  } catch {
    return false
  }
}

/** A small frames-per-second readout, off unless the player asks for it. */
export function mountFps() {
  const switchEl = document.getElementById('fps-switch') as HTMLInputElement
  const zone = document.getElementById('zone-tr')!
  const out = document.getElementById('fps')!
  let frames = 0
  let since = performance.now()
  const apply = (on: boolean) => {
    zone.hidden = !on
    out.hidden = !on
    frames = 0
    since = performance.now()
  }
  switchEl.checked = fpsWanted()
  apply(switchEl.checked)
  switchEl.addEventListener('change', () => {
    try {
      localStorage.setItem(fpsKey, switchEl.checked ? 'on' : 'off')
    } catch {
      // Storage can be blocked on private or offline pages.
    }
    apply(switchEl.checked)
  })
  return {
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
