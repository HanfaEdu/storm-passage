import { el, setModal } from './layout.ts'
import { t, type StringKey } from './strings.ts'

const onboardedKey = 'storm-passage.onboarded'

const keys: [string, StringKey][] = [
  ['W', 'help.key.accelerate'],
  ['S', 'help.key.slow'],
  ['A / D', 'help.key.steer'],
  ['⟵ ⟶ ↑ ↓', 'help.key.steer'],
  ['', 'help.key.look'],
  ['', 'help.key.zoom'],
  ['', 'help.key.free'],
  ['Esc', 'help.key.release'],
  ['R', 'help.key.reset'],
  ['Space', 'help.key.action'],
  ['[ / ]', 'help.key.lever'],
  ['W / S', 'help.key.dive.vertical'],
  ['Tab', 'help.key.drawer'],
  ['P', 'help.key.pause'],
  ['M', 'help.key.sound'],
  ['L', 'help.key.lightning'],
  ['X', 'help.key.power'],
  ['N', 'help.key.sonar'],
  ['G', 'help.key.photo'],
  ['B', 'help.key.boost'],
  ['E', 'help.key.encounters'],
  ['F', 'help.key.fullscreen'],
  ['H', 'help.key.help'],
]

const stickIcon =
  '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="9" fill="currentColor"/><path d="M32 12v-0M32 8l-4 5h8zM32 56l-4-5h8zM8 32l5-4v8zM56 32l-5-4v8z" fill="currentColor"/></svg>'
const swipeIcon =
  '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 40h44M10 40l8-8M10 40l8 8M54 40l-8-8M54 40l-8 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="22" r="6" fill="currentColor"/></svg>'
const pinchIcon =
  '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M44 8v48M44 8l-6 7M44 8l6 7M44 56l-6-7M44 56l6-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="18" cy="24" r="5" fill="currentColor"/><circle cx="26" cy="40" r="5" fill="currentColor"/></svg>'

export class Help {
  private readonly panel: HTMLElement
  private closeButton!: HTMLButtonElement
  private returnTo: HTMLElement | null = null

  constructor(
    private readonly canvas: HTMLElement,
    private readonly opener: HTMLElement,
  ) {
    this.panel = document.getElementById('help')!
    this.build()
    this.panel.addEventListener('pointerdown', (event) => {
      if (event.target === this.panel) this.toggle(false)
    })
    this.panel.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' || event.key === 'h' || event.key === 'H') {
        event.preventDefault()
        event.stopPropagation()
        this.toggle(false)
      } else if (event.key === 'Tab') {
        // Keep focus inside the dialog; the close button is its only control.
        event.preventDefault()
        this.closeButton.focus()
      }
    })
    opener.addEventListener('click', () => this.toggle())
  }

  /** Build the dialog text again, e.g. after a language change. */
  build() {
    const card = el('div', 'card')
    card.setAttribute('role', 'dialog')
    card.setAttribute('aria-modal', 'true')
    card.setAttribute('aria-labelledby', 'help-title')
    const head = el('header')
    const title = el('h2', undefined, t('help.title'))
    title.id = 'help-title'
    this.closeButton = el('button', 'icon')
    this.closeButton.type = 'button'
    this.closeButton.setAttribute('aria-label', t('close'))
    this.closeButton.setAttribute('aria-keyshortcuts', 'Escape')
    this.closeButton.innerHTML =
      '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>'
    this.closeButton.addEventListener('click', () => this.toggle(false))
    head.append(title, this.closeButton)

    const keyboard = el('section')
    keyboard.append(el('h3', undefined, t('help.keyboard')))
    const list = el('dl')
    for (const [key, label] of keys) {
      const row = el('div')
      const dt = el('dt')
      if (key) dt.append(el('kbd', undefined, key))
      row.append(dt, el('dd', undefined, t(label)))
      list.append(row)
    }
    keyboard.append(list)

    const touch = el('section')
    touch.append(el('h3', undefined, t('help.touch')))
    const gestures = el('ul', 'gestures')
    for (const [icon, label] of [
      [stickIcon, 'help.touch.stick'],
      [swipeIcon, 'help.touch.swipe'],
      [pinchIcon, 'help.touch.pinch'],
    ] as const) {
      const item = el('li')
      const art = el('span', 'art')
      art.innerHTML = icon
      item.append(art, el('span', undefined, t(label)))
      gestures.append(item)
    }
    touch.append(gestures)
    touch.append(el('p', 'lever-help', t('help.lever')))
    const replay = el('button', 'quiet', t('help.replay'))
    replay.type = 'button'
    replay.addEventListener('click', () => {
      this.toggle(false)
      runOnboarding(() => this.canvas.focus({ preventScroll: true }))
    })
    touch.append(replay)

    card.append(head, keyboard, touch)
    this.panel.replaceChildren(card)
    if (this.isOpen) this.closeButton.focus({ preventScroll: true })
  }

  get isOpen() {
    return !this.panel.hidden
  }

  toggle(open = !this.isOpen) {
    if (open === this.isOpen) return
    this.panel.hidden = !open
    this.opener.setAttribute('aria-expanded', String(open))
    setModal('help', open)
    if (open) {
      this.returnTo = document.activeElement as HTMLElement | null
      this.closeButton.focus({ preventScroll: true })
    } else {
      const target =
        this.returnTo && document.contains(this.returnTo) && this.returnTo !== document.body
          ? this.returnTo
          : this.canvas
      target.focus({ preventScroll: true })
    }
  }
}

interface Step {
  target: string
  title: StringKey
  body: StringKey
}

const classicSteps: Step[] = [
  { target: '#stick', title: 'onboarding.stick.title', body: 'onboarding.stick.body' },
  { target: 'canvas', title: 'onboarding.swipe.title', body: 'onboarding.swipe.body' },
  { target: '#zoom', title: 'onboarding.zoom.title', body: 'onboarding.zoom.body' },
]
/** Mission 1 of the lever style: the throttle lever, the rudder, the big button. */
const leverSteps: Step[] = [
  { target: '#lever', title: 'coach.lever.title.1', body: 'coach.lever.1' },
  { target: '#steer', title: 'coach.lever.title.2', body: 'coach.lever.2' },
  { target: '#action-button', title: 'coach.lever.title.3', body: 'coach.lever.3' },
]

export function needsOnboarding(options: URLSearchParams) {
  if (options.get('onboarding') === '0') return false
  if (options.get('onboarding') === '1') return true
  try {
    return localStorage.getItem(onboardedKey) !== '1'
  } catch {
    return false
  }
}

/** Three short coach-marks for touch players, shown once. */
export function runOnboarding(done: () => void) {
  const layer = document.getElementById('coach')!
  const steps = document.body.dataset.ctl === 'lever' ? leverSteps : classicSteps
  let index = 0
  const ring = el('div', 'ring')
  const card = el('div', 'card')
  card.setAttribute('role', 'dialog')
  card.setAttribute('aria-modal', 'true')
  const counter = el('p', 'step')
  const heading = el('h2')
  const body = el('p')
  const actions = el('div', 'actions')
  const skip = el('button', 'quiet', t('onboarding.skip'))
  skip.type = 'button'
  const next = el('button', 'primary')
  next.type = 'button'
  actions.append(skip, next)
  card.append(counter, heading, body, actions)
  layer.replaceChildren(ring, card)

  const finish = () => {
    try {
      localStorage.setItem(onboardedKey, '1')
    } catch {
      // Storage can be blocked; the hint will simply show again next visit.
    }
    layer.hidden = true
    layer.replaceChildren()
    window.removeEventListener('resize', place)
    setModal('onboarding', false)
    done()
  }
  const place = () => {
    const target = document.querySelector<HTMLElement>(steps[index].target)
    if (!target || target.tagName === 'CANVAS') {
      ring.hidden = true
      return
    }
    const box = target.getBoundingClientRect()
    ring.hidden = false
    ring.style.setProperty('--x', box.left - 8 + 'px')
    ring.style.setProperty('--y', box.top - 8 + 'px')
    ring.style.setProperty('--w', box.width + 16 + 'px')
    ring.style.setProperty('--h', box.height + 16 + 'px')
  }
  const show = () => {
    const step = steps[index]
    counter.textContent = t('onboarding.step', { n: index + 1, total: steps.length })
    heading.textContent = t(step.title)
    body.textContent = t(step.body)
    next.textContent = t(index === steps.length - 1 ? 'onboarding.done' : 'onboarding.next')
    card.setAttribute('aria-label', t(step.title))
    place()
    next.focus({ preventScroll: true })
  }
  next.addEventListener('click', () => {
    if (index === steps.length - 1) finish()
    else {
      index++
      show()
    }
  })
  skip.addEventListener('click', finish)
  layer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') finish()
  })
  window.addEventListener('resize', place)
  layer.hidden = false
  setModal('onboarding', true)
  show()
}
