// 13B: the photo-mode bar (cancel, shoot, frame) and the preview with Share and Save.
import { isoDate } from '../edu/quiz.ts'
import { el, setModal } from './layout.ts'
import { canShareFile, composePicture, save, share, snapshotFilename, toJpeg, type Delivery } from './snapshot.ts'
import { shotFrames, type Frame, type ShotRequest } from './snapshot-layout.ts'
import { t, type StringKey } from './strings.ts'
import { toast } from './toast.ts'

export interface ShotHooks {
  /** Copy the next drawn frame of the live canvas; rejects when none comes. */
  grab(): Promise<HTMLCanvasElement>
  /** The play-mode request for a frame (mission name, best stars and score so far). */
  playRequest(frame: Frame): ShotRequest
  shipName(): string
  /** Photo mode on or off: the game stands still, the HUD hides. */
  mode(on: boolean): void
}

export class ShotUi {
  private readonly bar = document.getElementById('shot-bar')!
  private readonly preview = document.getElementById('shot-preview')!
  private active = false
  private frame: Frame = 'plain'
  private blob: Blob | null = null
  private name = ''
  private busy = false

  constructor(private readonly hooks: ShotHooks) {
    this.build()
    this.preview.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        this.closePreview()
      }
    })
  }

  get isActive() {
    return this.active
  }

  /** Rebuild the texts (language change). */
  build() {
    this.bar.replaceChildren()
    const hint = el('p', 'shot-hint', t('shot.hint'))
    const row = el('div', 'shot-row')
    const cancel = el('button', 'shot-cancel', t('shot.cancel'))
    cancel.type = 'button'
    cancel.id = 'shot-cancel'
    cancel.addEventListener('click', () => this.cancel())
    const shoot = el('button', 'shot-shoot')
    shoot.type = 'button'
    shoot.id = 'shot-shoot'
    shoot.setAttribute('aria-label', t('shot.shoot'))
    shoot.append(el('i'))
    shoot.addEventListener('click', () => void this.shoot())
    const frames = el('div', 'shot-frames')
    frames.id = 'shot-frames'
    frames.setAttribute('role', 'radiogroup')
    frames.setAttribute('aria-label', t('shot.frame'))
    for (const f of shotFrames('play')) {
      const b = el('button', undefined, t(`shot.frame.${f}` as StringKey))
      b.type = 'button'
      b.setAttribute('role', 'radio')
      b.dataset.frame = f
      b.setAttribute('aria-checked', String(f === this.frame))
      b.addEventListener('click', () => {
        this.frame = f
        for (const o of frames.querySelectorAll('button')) o.setAttribute('aria-checked', String(o === b))
      })
      frames.append(b)
    }
    row.append(cancel, shoot, frames)
    this.bar.append(hint, row)
  }

  /** Photo mode: the HUD goes, the camera is free, the bar shows. */
  open() {
    if (this.active) return
    this.active = true
    this.bar.hidden = false
    document.body.classList.add('shot-mode')
    this.hooks.mode(true)
    this.bar.querySelector<HTMLButtonElement>('#shot-shoot')?.focus({ preventScroll: true })
  }

  cancel() {
    if (!this.active) return
    this.active = false
    this.bar.hidden = true
    document.body.classList.remove('shot-mode')
    this.closePreview(false)
    this.hooks.mode(false)
  }

  private async shoot() {
    if (this.busy) return
    this.busy = true
    try {
      const scene = await this.hooks.grab()
      const request = this.hooks.playRequest(this.frame)
      await this.show(scene, request)
    } catch {
      toast.push({ kind: 'warn', text: t('shot.failed'), duration: 3000 })
    } finally {
      this.busy = false
    }
  }

  /** A picture made from outside photo mode: the Voyage Card from the result, a Biota Card, the notes. */
  async make(request: ShotRequest) {
    if (this.busy) return
    this.busy = true
    try {
      const scene = request.scene ? await this.hooks.grab() : null
      await this.show(scene, request)
    } catch {
      toast.push({ kind: 'warn', text: t('shot.failed'), duration: 3000 })
    } finally {
      this.busy = false
    }
  }

  private async show(scene: HTMLCanvasElement | null, request: ShotRequest) {
    const picture = await composePicture({ scene, request, shipName: this.hooks.shipName() })
    const blob = await toJpeg(picture)
    this.blob = blob
    this.name = snapshotFilename(request.title, isoDate(new Date()))
    this.openPreview(picture, blob)
  }

  private openPreview(picture: HTMLCanvasElement, blob: Blob) {
    const card = el('div', 'card shot-card')
    card.setAttribute('role', 'dialog')
    card.setAttribute('aria-modal', 'true')
    card.setAttribute('aria-label', t('shot.preview'))
    const img = document.createElement('img')
    img.alt = t('shot.preview')
    img.src = picture.toDataURL('image/jpeg', 0.8)
    img.className = 'shot-image'
    const status = el('p', 'shot-status')
    status.setAttribute('role', 'status')
    const actions = el('div', 'shot-actions')
    const say = (d: Delivery) => {
      if (d === 'saved') status.textContent = t('shot.saved')
      else if (d === 'shared') status.textContent = t('shot.shared')
      else if (d === 'opened') status.textContent = t('shot.opened')
    }
    if (canShareFile(blob, this.name)) {
      const b = el('button', 'quiz-next', t('shot.share'))
      b.type = 'button'
      b.id = 'shot-share'
      b.addEventListener('click', () => void share(blob, this.name).then(say))
      actions.append(b)
    }
    const saveButton = el('button', canShareFile(blob, this.name) ? 'quiz-choice' : 'quiz-next', t('shot.save'))
    saveButton.type = 'button'
    saveButton.id = 'shot-save'
    saveButton.addEventListener('click', () => say(save(blob, this.name)))
    const close = el('button', 'quiz-choice', this.active ? t('shot.retake') : t('shot.close'))
    close.type = 'button'
    close.id = 'shot-close'
    close.addEventListener('click', () => this.closePreview())
    actions.append(saveButton, close)
    card.append(img, status, actions)
    this.preview.replaceChildren(card)
    this.preview.hidden = false
    setModal('shot', true)
    saveButton.focus({ preventScroll: true })
  }

  closePreview(restoreFocus = true) {
    if (this.preview.hidden) return
    this.preview.hidden = true
    this.preview.replaceChildren()
    this.blob = null
    setModal('shot', false)
    if (restoreFocus && this.active) this.bar.querySelector<HTMLButtonElement>('#shot-shoot')?.focus({ preventScroll: true })
  }

  /** The picture the preview is showing, for the tests. */
  get lastBlob() {
    return this.blob
  }
}
