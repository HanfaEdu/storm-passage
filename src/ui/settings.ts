import type { Setting } from '../game/quality.ts'
import { boatDesigns } from '../boat/design.ts'
import { difficulties } from '../game/difficulty.ts'
import { controlStyles, touchSizes, type Lang, type Settings, type SettingsStore } from '../game/settings.ts'
import { cameraModes } from '../simulation/cameras.ts'
import { el, setModal, trapFocus } from './layout.ts'
import { setLang, t, type StringKey } from './strings.ts'

/** A link override (`?quality=`, `?lang=`) must not come back after a deliberate change. */
export function dropUrlParam(name: string) {
  const url = new URL(location.href)
  if (!url.searchParams.has(name)) return
  url.searchParams.delete(name)
  try {
    history.replaceState(history.state, '', url)
  } catch {
    // Some browsers disallow changing file URLs.
  }
}

type Bool = 'showFps' | 'uiSounds' | 'invertY' | 'shake' | 'lightning' | 'encounters' | 'vibrate' | 'radar' | 'horizon' | 'leftHanded' | 'holdSpeed' | 'steerHold'

const qualityChoices: Setting[] = ['potato', 'low', 'medium', 'high', 'auto']
const langChoices: { value: Lang; label: string }[] = [
  { value: 'id', label: 'Indonesia' },
  { value: 'en', label: 'English' },
]

/**
 * The settings dialog: a 360 px panel at the top left on a desktop, a bottom
 * sheet (at most 80% of the screen) on a phone. It is modal: focus stays
 * inside, Esc or a tap outside closes it.
 */
export class SettingsPanel {
  private readonly root = document.getElementById('settings-sheet')!
  private opener: HTMLElement | null = null
  private sync: (() => void)[] = []
  private firstFocus!: HTMLElement
  private applyRow!: HTMLElement
  private readonly running: Setting

  constructor(
    private readonly store: SettingsStore,
    private readonly canvas: HTMLElement,
  ) {
    this.running = store.value.quality
    this.build()
    trapFocus(this.root)
    this.root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        this.close()
      }
    })
    store.on(() => this.sync.forEach((fn) => fn()))
  }

  get isOpen() {
    return !this.root.hidden
  }

  open() {
    if (this.isOpen) return
    this.opener = document.activeElement as HTMLElement | null
    this.root.hidden = false
    setModal('settings', true)
    this.sync.forEach((fn) => fn())
    this.firstFocus.focus({ preventScroll: true })
  }

  close() {
    if (!this.isOpen) return
    this.root.hidden = true
    setModal('settings', false)
    const back = this.opener && document.contains(this.opener) && this.opener !== document.body ? this.opener : this.canvas
    back.focus({ preventScroll: true })
  }

  toggle() {
    if (this.isOpen) this.close()
    else this.open()
  }

  /** Rebuild all text, e.g. after a language change. */
  rebuild() {
    const wasOpen = this.isOpen
    this.build()
    this.root.hidden = !wasOpen
    if (wasOpen) this.firstFocus.focus({ preventScroll: true })
  }

  private build() {
    this.sync = []
    const scrim = el('div', 'scrim')
    scrim.addEventListener('pointerdown', () => this.close())
    const sheet = el('div', 'sheet')
    sheet.setAttribute('role', 'dialog')
    sheet.setAttribute('aria-modal', 'true')
    sheet.setAttribute('aria-labelledby', 'settings-title')

    const head = el('header')
    const title = el('h2', undefined, t('settings'))
    title.id = 'settings-title'
    const close = el('button', 'icon')
    close.type = 'button'
    close.id = 'settings-close'
    close.setAttribute('aria-label', t('close'))
    close.innerHTML =
      '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>'
    close.addEventListener('click', () => this.close())
    head.append(title, close)

    const body = el('div', 'body')
    body.append(
      this.group('settings.graphics', [this.quality(), this.switchRow('fps', 'showFps', 'fps-switch')]),
      this.group('settings.boat', [this.boatChoice(), this.shipNameRow()]),
      this.group('settings.weather', [this.weatherChoice()]),
      this.group('settings.sound', [this.slider('volume', 'volume', 0, 100, 1, (v) => v + '%'), this.switchRow('ui.sounds', 'uiSounds')]),
      this.group('settings.camera', [
        this.slider('sensitivity', 'sensitivity', 0.5, 2, 0.1, (v) => v.toFixed(1) + '×'),
        this.view(),
        this.switchRow('horizon', 'horizon'),
        this.switchRow('invert', 'invertY'),
        this.switchRow('shake', 'shake'),
      ]),
      this.group('settings.controls', [
        this.choice('control-style', 'control.style', controlStyles.map((value) => ({ value, label: t(`control.style.${value}` as StringKey) })), () => this.store.value.controlStyle, (value) => this.store.set({ controlStyle: value })),
        this.switchRow('control.left', 'leftHanded', 'left-handed', undefined, 'control.left.detail'),
        this.choice('touch-size', 'control.size', touchSizes.map((value) => ({ value, label: t(`control.size.${value}` as StringKey) })), () => this.store.value.touchSize, (value) => this.store.set({ touchSize: value })),
        this.slider('control.opacity', 'controlOpacity', 40, 100, 5, (v) => v + '%'),
        this.switchRow('control.hold', 'holdSpeed'),
        this.switchRow('control.steerhold', 'steerHold'),
      ]),
      this.group('settings.difficulty', [this.difficultyChoice()]),
      this.group('settings.gameplay', [
        this.switchRow('lightning', 'lightning', 'lightning-switch', 'L'),
        this.switchRow('encounters', 'encounters', 'encounters', 'E', 'encounters.detail'),
        this.switchRow('vibrate', 'vibrate'),
        this.switchRow('radar', 'radar', 'radar-switch'),
      ]),
      this.group('settings.language', [this.language()]),
    )
    sheet.append(head, body)
    this.root.replaceChildren(scrim, sheet)
    this.firstFocus = close
  }

  private group(heading: StringKey, rows: HTMLElement[]) {
    const section = el('section')
    section.append(el('h3', undefined, t(heading)), ...rows)
    return section
  }

  private switchRow(label: StringKey, key: Bool, id?: string, shortcut?: string, detail?: StringKey) {
    const row = el('label', 'row')
    const text = el('span')
    const name = el('span', 'name', t(label))
    name.id = (id ?? key) + '-title'
    text.append(name)
    const input = el('input', 'switch')
    input.type = 'checkbox'
    input.setAttribute('role', 'switch')
    input.autocomplete = 'off'
    if (id) input.id = id
    input.setAttribute('aria-labelledby', name.id)
    if (shortcut) input.setAttribute('aria-keyshortcuts', shortcut)
    if (detail) {
      const small = el('small', undefined, t(detail))
      small.id = name.id + '-detail'
      text.append(small)
      input.setAttribute('aria-describedby', small.id)
    }
    input.addEventListener('change', () => {
      this.store.set({ [key]: input.checked } as Partial<Settings>)
      if (key === 'encounters') dropUrlParam('event')
    })
    this.sync.push(() => (input.checked = Boolean(this.store.value[key])))
    row.append(text, input)
    return row
  }

  /** 13B: the name printed on the Voyage Card. */
  private shipNameRow() {
    const row = el('label', 'row ship-name')
    const name = el('span', 'name', t('ship.name'))
    const input = el('input')
    input.type = 'text'
    input.id = 'ship-name'
    input.maxLength = 24
    input.autocomplete = 'off'
    input.spellcheck = false
    input.placeholder = t('ship.name.default')
    input.setAttribute('aria-label', t('ship.name'))
    // Typing must not move the boat or open menus: the game's keys stop at the field.
    input.addEventListener('keydown', (event) => event.stopPropagation())
    input.addEventListener('change', () => this.store.set({ shipName: input.value }))
    this.sync.push(() => {
      if (document.activeElement !== input) input.value = this.store.value.shipName
    })
    row.append(name, input)
    return row
  }

  private slider(label: StringKey, key: 'volume' | 'sensitivity' | 'controlOpacity', min: number, max: number, step: number, show: (v: number) => string) {
    const row = el('label', 'row slider')
    const name = el('span', 'name', t(label))
    const out = el('output')
    const input = el('input')
    input.type = 'range'
    input.min = String(min)
    input.max = String(max)
    input.step = String(step)
    input.id = key + '-range'
    input.setAttribute('aria-label', t(label))
    input.addEventListener('input', () => {
      const v = Number(input.value)
      out.textContent = show(v)
      this.store.set({ [key]: v } as Partial<Settings>)
    })
    this.sync.push(() => {
      input.value = String(this.store.value[key])
      input.style.setProperty('--fill', ((Number(input.value) - min) / (max - min)) * 100 + '%')
      out.textContent = show(Number(input.value))
    })
    const top = el('span', 'top')
    top.append(name, out)
    row.append(top, input)
    input.addEventListener('input', () => input.style.setProperty('--fill', ((Number(input.value) - min) / (max - min)) * 100 + '%'))
    return row
  }

  private segmented<T extends string>(id: string, labelKey: StringKey | null, choices: { value: T; label: string }[], current: () => T, choose: (v: T) => void) {
    const group = el('div', 'segmented')
    group.id = id
    group.setAttribute('role', 'radiogroup')
    if (labelKey) group.setAttribute('aria-label', t(labelKey))
    const buttons = choices.map(({ value, label }) => {
      const b = el('button', undefined, label)
      b.type = 'button'
      b.setAttribute('role', 'radio')
      b.dataset.value = value
      b.addEventListener('click', () => choose(value))
      b.addEventListener('keydown', (event) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
        if (!step) return
        event.preventDefault()
        event.stopPropagation()
        const at = choices.findIndex((c) => c.value === current())
        const next = choices[(at + step + choices.length) % choices.length].value
        choose(next)
        group.querySelector<HTMLElement>(`[data-value="${next}"]`)?.focus()
      })
      return b
    })
    group.append(...buttons)
    this.sync.push(() => {
      for (const b of buttons) {
        const on = b.dataset.value === current()
        b.setAttribute('aria-checked', String(on))
        b.tabIndex = on ? 0 : -1
      }
    })
    return group
  }

  private quality() {
    const wrap = el('div', 'row block')
    const name = el('span', 'name', t('quality'))
    name.id = 'quality-title'
    const detail = el('small', undefined, t('quality.detail'))
    detail.id = 'quality-detail'
    const choices = qualityChoices.map((value) => ({ value, label: t(`quality.${value}` as StringKey) }))
    const group = this.segmented('quality', null, choices, () => this.store.value.quality, (value) => {
      this.store.set({ quality: value })
      dropUrlParam('quality')
      this.applyRow.hidden = value === this.running
    })
    group.setAttribute('aria-labelledby', 'quality-title')
    group.setAttribute('aria-describedby', 'quality-detail')
    this.applyRow = el('div')
    this.applyRow.id = 'quality-apply'
    this.applyRow.setAttribute('role', 'group')
    this.applyRow.setAttribute('aria-live', 'polite')
    this.applyRow.hidden = this.store.value.quality === this.running
    const actions = el('span', 'actions')
    const reload = el('button', undefined, t('quality.reload'))
    reload.type = 'button'
    reload.id = 'quality-reload'
    reload.addEventListener('click', () => location.reload())
    const later = el('button', 'quiet', t('quality.later'))
    later.type = 'button'
    later.id = 'quality-later'
    later.addEventListener('click', () => (this.applyRow.hidden = true))
    actions.append(reload, later)
    this.applyRow.append(el('span', undefined, t('quality.apply')), actions)
    wrap.append(name, detail, group, this.applyRow)
    return wrap
  }

  /** A labelled row of choices (13A: control style and button size). */
  private choice<T extends string>(id: string, label: StringKey, choices: { value: T; label: string }[], current: () => T, choose: (v: T) => void) {
    const wrap = el('div', 'row block')
    wrap.append(this.segmented(id, label, choices, current, choose))
    return wrap
  }

  private view() {
    const wrap = el('div', 'row block')
    wrap.append(
      this.segmented(
        'camera-view',
        'camera.view',
        cameraModes.map((value) => ({ value, label: t(`camera.${value}` as StringKey) })),
        () => this.store.value.camera,
        (value) => this.store.set({ camera: value }),
      ),
    )
    return wrap
  }

  private boatChoice() {
    const wrap = el('div', 'row block')
    wrap.append(
      this.segmented(
        'boat-design',
        'settings.boat',
        boatDesigns.map((value) => ({ value, label: t(`boat.${value}` as StringKey) })),
        () => this.store.value.boat,
        (value) => this.store.set({ boat: value }),
      ),
    )
    return wrap
  }

  private difficultyChoice() {
    const wrap = el('div', 'row block')
    const detail = el('small', undefined)
    detail.id = 'difficulty-detail'
    const show = () => (detail.textContent = t(`difficulty.${this.store.value.difficulty}.detail` as StringKey))
    show()
    this.sync.push(show)
    wrap.append(
      this.segmented(
        'difficulty',
        'settings.difficulty',
        difficulties.map((value) => ({ value, label: t(`difficulty.${value}` as StringKey) })),
        () => this.store.value.difficulty,
        (value) => this.store.set({ difficulty: value }),
      ),
      detail,
    )
    return wrap
  }

  private weatherChoice() {
    const wrap = el('div', 'row block')
    wrap.append(
      this.segmented(
        'weather',
        'settings.weather',
        (['storm', 'calm'] as const).map((value) => ({ value, label: t(`weather.${value}` as StringKey) })),
        () => this.store.value.weather,
        (value) => this.store.set({ weather: value }),
      ),
    )
    return wrap
  }

  private language() {
    const wrap = el('div', 'row block')
    wrap.append(
      this.segmented('language', 'settings.language', langChoices, () => this.store.value.lang, (value) => {
        this.store.set({ lang: value })
        dropUrlParam('lang')
        setLang(value)
      }),
    )
    return wrap
  }
}
