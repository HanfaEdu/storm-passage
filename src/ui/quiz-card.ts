import type { ShotRequest } from './snapshot-layout.ts'
import type { Asked, Outcome, QuizSession, Summary } from '../edu/quiz.ts'
import type { CueName } from '../game/cues.ts'
import { biotaById, keyStep, validChain, type Biota, type KeyStep } from '../edu/biota.ts'
import { accuracy, bars, conclusion, type CensusTable } from '../edu/census.ts'
import type { Arah } from '../edu/forms.ts'
import { el, setModal, trapFocus } from './layout.ts'
import { t } from './strings.ts'

export interface QuizHooks {
  /** Play a sound cue. */
  cue(name: CueName): void
  /** Called when the card opens or closes, so the game can stand still behind it. */
  onOpen(open: boolean): void
  /** 13B: make a picture (the Voyage Card from the summary, the Biota Card). */
  shot?(request: ShotRequest): void
}

export interface SummaryView {
  /** Mission or session name, for the Voyage Card. */
  mission: string
  summary: Summary
  /** The questions to review, as text for the screen. */
  repeat: { id: string; tanya: string }[]
}

/**
 * The quiz card: a modal in the style of the help dialog. `ask` shows one
 * question and resolves when the student has the right answer and taps
 * "Continue". A wrong answer plays a soft cue, shows the hint and lets the
 * student try again. `showSummary` ends a run of questions.
 */
export class QuizCard {
  private readonly root = document.getElementById('quiz')!
  private readonly hooks: QuizHooks

  constructor(hooks: QuizHooks) {
    this.hooks = hooks
    trapFocus(this.root)
    this.root.addEventListener('keydown', (event) => {
      // Number keys pick a choice on a keyboard: 1 is the first button shown.
      const n = Number(event.key)
      if (!Number.isInteger(n) || n < 1 || event.ctrlKey || event.metaKey || event.altKey) return
      const buttons = this.root.querySelectorAll<HTMLButtonElement>('.quiz-choice')
      const button = buttons[n - 1]
      if (button && !button.disabled) button.click()
    })
  }

  get isOpen() {
    return !this.root.hidden
  }

  private show(card: HTMLElement) {
    this.root.replaceChildren(card)
    this.root.hidden = false
    setModal('quiz', true)
    this.hooks.onOpen(true)
  }

  private close() {
    this.root.hidden = true
    this.root.replaceChildren()
    setModal('quiz', false)
    this.hooks.onOpen(false)
  }

  /** `seconds` (13E, Expert Mode) puts a countdown on the card: when it runs out the answer counts as one miss, and it starts again. */
  ask(session: QuizSession, id: string, fresh = false, seconds: number | null = null): Promise<Outcome> {
    const asked = session.ask(id)
    return new Promise((resolve) => {
      let ticking: number | undefined
      const card = this.questionCard(session, asked, fresh, () => {
        window.clearInterval(ticking)
        const outcome = session.lastOutcome ?? { id, attempts: 1, firstTry: true }
        this.close()
        resolve(outcome)
      })
      if (seconds) {
        const timer = el('p', 'quiz-timer')
        timer.id = 'quiz-timer'
        const bar = el('span', 'quiz-timer-bar')
        const fill = el('i')
        bar.append(fill)
        const label = el('span', undefined, t('quiz.timer', { s: seconds }))
        timer.append(bar, label)
        card.insertBefore(timer, card.children[1] ?? null)
        let left = seconds
        ticking = window.setInterval(() => {
          if (session.lastOutcome) {
            window.clearInterval(ticking)
            return
          }
          left = Math.max(0, left - 0.25)
          fill.style.width = `${Math.round((100 * left) / seconds)}%`
          label.textContent = t('quiz.timer', { s: Math.ceil(left) })
          if (left > 0) return
          left = seconds
          const miss = session.miss()
          this.hooks.cue('wrong')
          const feedback = card.querySelector('.quiz-feedback')
          feedback?.replaceChildren(el('p', 'quiz-verdict wrong', t('quiz.timeout')), el('p', undefined, `${t('quiz.hint')}: ${miss.petunjuk}`))
        }, 250)
        fill.style.width = '100%'
      }
      this.show(card)
      card.querySelector<HTMLButtonElement>('.quiz-choice')?.focus({ preventScroll: true })
    })
  }

  private questionCard(session: QuizSession, asked: Asked, fresh: boolean, next: () => void) {
    const card = el('section', 'card quiz-card')
    card.setAttribute('role', 'dialog')
    card.setAttribute('aria-modal', 'true')
    const heading = el('h2', undefined, asked.tanya)
    heading.id = 'quiz-question'
    card.setAttribute('aria-labelledby', heading.id)
    const eyebrow = el('p', 'quiz-eyebrow')
    eyebrow.append(el('span', undefined, t('quiz.heading')), el('span', undefined, t('quiz.level', { n: asked.tingkat })))
    if (fresh) eyebrow.append(el('span', 'quiz-new', t('quiz.new')))
    const choices = el('div', 'quiz-choices')
    choices.setAttribute('role', 'group')
    choices.setAttribute('aria-label', t('quiz.choices'))
    const feedback = el('div', 'quiz-feedback')
    feedback.setAttribute('role', 'status')
    feedback.setAttribute('aria-live', 'polite')
    /** Show the verdict of one answer. Returns true when it was right (the question is finished). */
    const verdict = (answer: ReturnType<QuizSession['answer']>, lock: () => void) => {
      feedback.replaceChildren()
      if (answer.verdict === 'salah') {
        this.hooks.cue('wrong')
        feedback.append(el('p', 'quiz-verdict wrong', t('quiz.wrong')), el('p', undefined, `${t('quiz.hint')}: ${answer.petunjuk}`))
        return false
      }
      this.hooks.cue('checkpoint')
      lock()
      const go = el('button', 'quiz-next', t('quiz.continue'))
      go.type = 'button'
      go.addEventListener('click', next)
      feedback.append(el('p', 'quiz-verdict ok', t('quiz.correct')), el('p', undefined, `${t('quiz.explain')}: ${answer.pembahasan}`), go)
      // Scrolls the card so the button and the explanation above it are in view.
      go.focus()
      return true
    }
    let buttons: HTMLButtonElement[] = []
    if (asked.bentuk === 'angka') {
      const row = el('div', 'quiz-number')
      const label = el('label', undefined, t('quiz.number.label'))
      const input = el('input') as HTMLInputElement
      input.type = 'text'
      input.inputMode = 'decimal'
      input.autocomplete = 'off'
      input.id = 'quiz-number'
      label.htmlFor = input.id
      const unit = el('span', 'quiz-unit', asked.satuan ?? '')
      const send = el('button', 'quiz-next', t('quiz.number.send'))
      send.type = 'button'
      const submit = () => {
        const value = Number(input.value.trim().replace(',', '.'))
        if (input.value.trim() === '' || !Number.isFinite(value)) {
          feedback.replaceChildren(el('p', 'quiz-verdict wrong', t('quiz.number.bad')))
          return
        }
        if (verdict(session.submit(value), () => ((input.disabled = true), (send.disabled = true)))) return
        input.select()
      }
      send.addEventListener('click', submit)
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') submit()
        event.stopPropagation() // digits must not press the choice shortcuts
      })
      row.append(label, input, unit, send)
      choices.replaceWith(row)
      card.append(eyebrow, heading, row, feedback)
      queueMicrotask(() => input.focus({ preventScroll: true }))
      return card
    }
    if (asked.bentuk === 'arah') {
      const rose = el('div', 'quiz-rose')
      rose.setAttribute('role', 'group')
      rose.setAttribute('aria-label', t('quiz.dir.label'))
      // Laid out on a 3×3 grid like a map: north at the top.
      const cells: (Arah | null)[] = ['BL', 'U', 'TL', 'B', null, 'T', 'BD', 'S', 'TG']
      const btns: HTMLButtonElement[] = []
      for (const d of cells) {
        if (!d) {
          rose.append(el('span', 'quiz-rose-mid', '✛'))
          continue
        }
        const b = el('button', 'quiz-choice quiz-dir')
        b.type = 'button'
        b.append(el('b', undefined, d), el('span', undefined, t(`dir.${d}` as never)))
        b.addEventListener('click', () => {
          if (verdict(session.submit(d), () => btns.forEach((x) => (x.disabled = true)))) b.classList.add('correct')
          else {
            b.disabled = true
            b.classList.add('wrong')
          }
        })
        btns.push(b)
        rose.append(b)
      }
      choices.replaceWith(rose)
      card.append(eyebrow, heading, el('p', 'quiz-help', t('quiz.dir.label')), rose, feedback)
      return card
    }
    if (asked.bentuk === 'urutkan') {
      const tapped: number[] = []
      const items = asked.choices.map((text, i) => {
        const b = el('button', 'quiz-choice quiz-order')
        b.type = 'button'
        b.append(el('span', 'quiz-key', ''), el('span', undefined, text))
        b.addEventListener('click', () => {
          if (tapped.includes(i)) return
          tapped.push(i)
          b.disabled = true
          b.querySelector('.quiz-key')!.textContent = String(tapped.length)
          check.disabled = tapped.length < asked.choices.length
        })
        return b
      })
      const check = el('button', 'quiz-next', t('quiz.order.check'))
      check.type = 'button'
      check.disabled = true
      const reset = el('button', 'quiz-next quiz-secondary', t('quiz.order.reset'))
      reset.type = 'button'
      const clear = () => {
        tapped.length = 0
        for (const b of items) {
          b.disabled = false
          b.classList.remove('wrong')
          b.querySelector('.quiz-key')!.textContent = ''
        }
        check.disabled = true
      }
      reset.addEventListener('click', clear)
      check.addEventListener('click', () => {
        const answer = session.submit([...tapped])
        if (verdict(answer, () => ([...items, check, reset].forEach((x) => (x.disabled = true)), items.forEach((x) => x.classList.add('correct'))))) return
        for (const b of items) b.classList.add('wrong')
        window.setTimeout(clear, 900)
      })
      choices.replaceChildren(...items)
      card.append(eyebrow, heading, el('p', 'quiz-help', t('quiz.order.label')), choices, el('div', 'quiz-actions'), feedback)
      card.querySelector('.quiz-actions')!.append(check, reset)
      return card
    }
    buttons = asked.choices.map((text, i) => {
      const b = el('button', 'quiz-choice')
      b.type = 'button'
      b.append(el('span', 'quiz-key', String(i + 1)), el('span', undefined, text))
      b.addEventListener('click', () => {
        const answer = session.answer(i)
        const ok = verdict(answer, () => {
          for (const other of buttons) other.disabled = true
          b.classList.add('correct')
        })
        if (!ok) {
          b.disabled = true
          b.classList.add('wrong')
          buttons.find((other) => !other.disabled)?.focus({ preventScroll: true })
        }
      })
      return b
    })
    choices.append(...buttons)
    card.append(eyebrow, heading, choices, feedback)
    return card
  }

  /** 12D10: ask for a guess on the compass rose; nothing is judged here. `skip` lets the student pass (null). */
  predictDirection(view: { title: string; question: string; help: string }): Promise<Arah | null> {
    return new Promise((resolve) => {
      const card = el('section', 'card quiz-card')
      card.setAttribute('role', 'dialog')
      card.setAttribute('aria-modal', 'true')
      const heading = el('h2', undefined, view.title)
      heading.id = 'quiz-predict-title'
      card.setAttribute('aria-labelledby', heading.id)
      const eyebrow = el('p', 'quiz-eyebrow', t('lab.eyebrow'))
      const rose = el('div', 'quiz-rose')
      rose.setAttribute('role', 'group')
      rose.setAttribute('aria-label', t('quiz.dir.label'))
      const cells: (Arah | null)[] = ['BL', 'U', 'TL', 'B', null, 'T', 'BD', 'S', 'TG']
      const done = (answer: Arah | null) => {
        this.close()
        resolve(answer)
      }
      for (const d of cells) {
        if (!d) {
          rose.append(el('span', 'quiz-rose-mid', '✛'))
          continue
        }
        const b = el('button', 'quiz-choice quiz-dir')
        b.type = 'button'
        b.append(el('b', undefined, d), el('span', undefined, t(`dir.${d}` as never)))
        b.addEventListener('click', () => done(d))
        rose.append(b)
      }
      const skip = el('button', 'quiz-next quiz-secondary', t('lab.skip'))
      skip.type = 'button'
      skip.addEventListener('click', () => done(null))
      card.append(eyebrow, heading, el('p', undefined, view.question), el('p', 'quiz-help', view.help), rose, skip)
      this.show(card)
      rose.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
    })
  }

  /** A nature info card (12C2): a title, a few sentences and one fact. Resolves when the student continues. */
  showInfo(view: { icon: string; title: string; text: string; fact: string; check: boolean }): Promise<void> {
    return new Promise((resolve) => {
      const card = el('section', 'card quiz-card')
      card.setAttribute('role', 'dialog')
      card.setAttribute('aria-modal', 'true')
      const heading = el('h2', undefined, view.title)
      heading.id = 'quiz-info-title'
      card.setAttribute('aria-labelledby', heading.id)
      const eyebrow = el('p', 'quiz-eyebrow')
      const icon = el('span', 'info-icon')
      icon.innerHTML = `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${view.icon}</svg>`
      eyebrow.append(icon, el('span', undefined, t('alam.eyebrow')))
      const fact = el('p', 'quiz-fact')
      fact.append(el('b', undefined, t('alam.fact') + ' '), document.createTextNode(view.fact))
      card.append(eyebrow, heading, el('p', undefined, view.text), fact)
      if (view.check) card.append(el('p', 'quiz-check', t('alam.check')))
      const go = el('button', 'quiz-next', t('alam.continue'))
      go.type = 'button'
      go.addEventListener('click', () => {
        this.close()
        resolve()
      })
      card.append(go)
      this.show(card)
      go.focus({ preventScroll: true })
    })
  }

  /**
   * The sonar card (12C3): the latest echo and a profile of the sea floor from the pings so far. `again` sends another
   * ping from where the boat is. Resolves when closed.
   */
  showSonar(view: {
    echo: number
    depth: number | null
    points: { s: number; depth: number }[]
    again: () => { echo: number; depth: number | null; points: { s: number; depth: number }[] } | null
  }): Promise<void> {
    return new Promise((resolve) => {
      const card = el('section', 'card quiz-card')
      card.setAttribute('role', 'dialog')
      card.setAttribute('aria-modal', 'true')
      const heading = el('h2', undefined, t('sonar.title'))
      heading.id = 'quiz-sonar-title'
      card.setAttribute('aria-labelledby', heading.id)
      const result = el('p', 'quiz-score')
      const chart = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      chart.setAttribute('viewBox', '0 0 300 130')
      chart.setAttribute('class', 'sonar-chart')
      chart.setAttribute('role', 'img')
      chart.setAttribute('aria-label', t('sonar.profile'))
      const draw = (data: typeof view) => {
        result.replaceChildren()
        const echo = data.echo.toFixed(3).replace('.', ',')
        const lines = [t('sonar.echo', { s: echo }), data.depth !== null ? t('sonar.depth', { d: Math.round(data.depth) }) : t('sonar.hint', { s: echo })]
        result.append(...lines.flatMap((line, i) => (i ? [document.createElement('br'), line] : [line])))
        chart.replaceChildren()
        const pts = data.points
        const maxS = Math.max(100, ...pts.map((p) => p.s))
        const maxD = Math.max(20, ...pts.map((p) => p.depth))
        const x = (s: number) => 28 + (s / maxS) * 262
        const y = (d: number) => 14 + (d / maxD) * 90
        const ns = 'http://www.w3.org/2000/svg'
        const label = (text: string, lx: number, ly: number, anchor = 'start') => {
          const node = document.createElementNS(ns, 'text')
          node.setAttribute('x', String(lx))
          node.setAttribute('y', String(ly))
          node.setAttribute('text-anchor', anchor)
          node.textContent = text
          chart.append(node)
        }
        label('0 m', 2, 18)
        label(`${Math.round(maxD)} m`, 2, 108)
        label(t('sonar.axis'), 160, 124, 'middle')
        if (pts.length) {
          const line = document.createElementNS(ns, 'polyline')
          line.setAttribute('class', 'line')
          line.setAttribute('points', pts.map((p) => `${x(p.s).toFixed(1)},${y(p.depth).toFixed(1)}`).join(' '))
          chart.append(line)
          const last = pts[pts.length - 1]
          const dot = document.createElementNS(ns, 'circle')
          dot.setAttribute('class', 'dot')
          dot.setAttribute('cx', x(last.s).toFixed(1))
          dot.setAttribute('cy', y(last.depth).toFixed(1))
          dot.setAttribute('r', '3.5')
          chart.append(dot)
        } else label(t('sonar.empty'), 160, 64, 'middle')
      }
      draw(view)
      const again = el('button', 'quiz-next', t('sonar.again'))
      again.type = 'button'
      again.addEventListener('click', () => {
        const next = view.again()
        if (next) draw({ ...view, ...next })
      })
      const close = el('button', 'quiz-next', t('sonar.close'))
      close.type = 'button'
      close.addEventListener('click', () => {
        this.close()
        resolve()
      })
      card.append(heading, result, chart, el('p', 'sonar-note', t('sonar.scale')), el('p', 'sonar-note', t('sonar.formula') + '. ' + t('sonar.tip')), again, close)
      this.show(card)
      close.focus({ preventScroll: true })
    })
  }

  /** Common shell of the 12C4 cards. */
  private dialog(titleId: string, title: string, eyebrow?: string) {
    const card = el('section', 'card quiz-card')
    card.setAttribute('role', 'dialog')
    card.setAttribute('aria-modal', 'true')
    const heading = el('h2', undefined, title)
    heading.id = titleId
    card.setAttribute('aria-labelledby', heading.id)
    if (eyebrow) card.append(el('p', 'quiz-eyebrow', eyebrow))
    card.append(heading)
    return card
  }

  /** The Biota Card (12C4): what a student learns about one animal. */
  showBiota(view: { id: string; photos: number; depth?: number; icon: string }): Promise<void> {
    const b = biotaById(view.id)
    return new Promise((resolve) => {
      if (!b) return resolve()
      const card = this.dialog('quiz-biota-title', b.nama, t('bio.eyebrow'))
      const icon = el('span', 'info-icon')
      icon.innerHTML = `<svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${view.icon}</svg>`
      card.append(icon)
      const row = (label: string, text: string) => {
        const p = el('p', 'bio-row')
        p.append(el('b', undefined, label + ': '), document.createTextNode(text))
        return p
      }
      card.append(
        row(t('bio.card.golongan'), t(`bio.gol.${b.golongan}` as never)),
        row(t('bio.card.zona'), t(`bio.zona.${b.zona}` as never)),
        row(t('bio.card.makan'), b.makan),
        row(t('bio.card.adaptasi'), b.adaptasi),
        row(t('bio.card.tahu'), b.tahukahKamu),
      )
      if (b.dilindungi) card.append(el('p', 'quiz-verdict ok', t('bio.card.dilindungi')))
      const meta = [t('bio.card.rare', { r: t(`bio.langka.${b.langka}` as never) }), view.photos > 0 ? t('bio.photos', { n: view.photos }) : '', view.depth !== undefined ? t('bio.depth', { d: view.depth }) : ''].filter(Boolean)
      card.append(el('p', 'sonar-note', meta.join(' · ')))
      if (b.perluCekGuru) card.append(el('p', 'quiz-check', t('bio.card.cek')))
      const go = el('button', 'quiz-next', t('bio.close'))
      go.type = 'button'
      go.addEventListener('click', () => {
        this.close()
        resolve()
      })
      const photo = el('button', 'quiz-choice', t('shot.card.biota'))
      photo.type = 'button'
      photo.id = 'biota-shot'
      photo.addEventListener('click', () =>
        this.hooks.shot?.({
          frame: 'biota',
          title: b.nama,
          icon: view.icon,
          scene: false,
          lines: [`${t('bio.card.golongan')}: ${t(`bio.gol.${b.golongan}` as never)} · ${t('bio.card.zona')}: ${t(`bio.zona.${b.zona}` as never)}`, t('shot.facts', { fact: b.tahukahKamu })],
        }),
      )
      const row2 = el('div', 'quiz-actions')
      row2.append(go, photo)
      card.append(row2)
      this.show(card)
      go.focus({ preventScroll: true })
    })
  }

  /**
   * The identification key (12C4). The student answers questions about the animal in the photo; the right
   * path opens its card. Resolves with the biota when it is found, or null when the student chooses "later".
   */
  showKey(view: { expected: Biota; photo: string | null }): Promise<Biota | null> {
    return new Promise((resolve) => {
      const card = this.dialog('quiz-key-title', t('key.title'), t('key.eyebrow'))
      if (view.photo) {
        const img = document.createElement('img')
        img.className = 'key-photo'
        img.alt = t('key.photo')
        img.src = view.photo
        card.append(img)
      }
      const body = el('div', 'key-body')
      card.append(body)
      let answers: string[] = []
      let misses = 0
      const draw = (note?: string) => {
        const step: KeyStep = keyStep(answers)
        body.replaceChildren()
        if (step.kind !== 'question') return
        body.append(el('p', 'quiz-eyebrow', t('key.step', { n: answers.length + 1 })), el('p', 'key-question', step.node.tanya))
        if (note) body.append(el('p', 'quiz-verdict wrong', note))
        if (misses >= 2) body.append(el('p', undefined, t('key.hint', { gol: t(`bio.gol.${view.expected.golongan}` as never) })))
        const list = el('div', 'quiz-choices')
        list.setAttribute('role', 'group')
        step.node.pilihan.forEach((c, i) => {
          const b = el('button', 'quiz-choice')
          b.type = 'button'
          b.append(el('span', 'quiz-key', String(i + 1)), el('span', undefined, c.teks))
          b.addEventListener('click', () => {
            answers = [...answers, c.id]
            const next = keyStep(answers)
            if (next.kind === 'question') return draw()
            if (next.kind === 'result' && next.biota.id === view.expected.id) {
              this.hooks.cue('checkpoint')
              body.replaceChildren(el('p', 'quiz-verdict ok', t('key.ok', { name: next.biota.nama })))
              const open = el('button', 'quiz-next', t('key.open'))
              open.type = 'button'
              open.addEventListener('click', () => {
                this.close()
                resolve(next.biota)
              })
              body.append(open)
              open.focus({ preventScroll: true })
              return
            }
            // Wrong: start again from the first question.
            this.hooks.cue('wrong')
            misses++
            answers = []
            draw(t('key.wrong'))
          })
          list.append(b)
        })
        body.append(list)
        list.querySelector<HTMLButtonElement>('.quiz-choice')?.focus({ preventScroll: true })
      }
      draw()
      const later = el('button', 'quiz-next', t('key.later'))
      later.type = 'button'
      later.addEventListener('click', () => {
        this.close()
        resolve(null)
      })
      card.append(later)
      this.show(card)
      body.querySelector<HTMLButtonElement>('.quiz-choice')?.focus({ preventScroll: true })
    })
  }

  /**
   * The food web (12C4): tap the animals you have identified in order, producer first. `pool` are the ids the student
   * knows. When the chain is right a "what if" question about its first link follows. Resolves when closed.
   */
  showWeb(view: { pool: string[] }): Promise<void> {
    return new Promise((resolve) => {
      const card = this.dialog('quiz-web-title', t('web.title'))
      const close = el('button', 'quiz-next', t('bio.close'))
      close.type = 'button'
      close.addEventListener('click', () => {
        this.close()
        resolve()
      })
      if (view.pool.length < 3) {
        card.append(el('p', undefined, t('web.need')), close)
        this.show(card)
        close.focus({ preventScroll: true })
        return
      }
      card.append(el('p', undefined, t('web.q')))
      const chosen: string[] = []
      const picked = el('p', 'quiz-score')
      const feedback = el('div', 'quiz-feedback')
      feedback.setAttribute('role', 'status')
      feedback.setAttribute('aria-live', 'polite')
      const grid = el('div', 'quiz-choices')
      const buttons = view.pool.map((id) => {
        const b = el('button', 'quiz-choice', biotaById(id)?.nama ?? id)
        b.type = 'button'
        b.addEventListener('click', () => {
          if (b.disabled) return
          b.disabled = true
          chosen.push(id)
          update()
        })
        return b
      })
      grid.append(...buttons)
      const update = () => {
        picked.textContent = chosen.length ? t('web.picked', { chain: chosen.map((id) => biotaById(id)?.nama ?? id).join(' → ') }) : ''
        feedback.replaceChildren()
      }
      const check = el('button', 'quiz-next', t('web.check'))
      check.type = 'button'
      const reset = el('button', 'quiz-next', t('web.reset'))
      reset.type = 'button'
      reset.addEventListener('click', () => {
        chosen.length = 0
        for (const b of buttons) b.disabled = false
        update()
      })
      check.addEventListener('click', () => {
        feedback.replaceChildren()
        if (!validChain(chosen)) {
          this.hooks.cue('wrong')
          feedback.append(el('p', 'quiz-verdict wrong', t('web.no')))
          return
        }
        this.hooks.cue('checkpoint')
        feedback.append(el('p', 'quiz-verdict ok', t('web.ok')))
        // What if the first animal in the chain disappeared: what happens to the last?
        const a = biotaById(chosen[0])
        const z = biotaById(chosen[chosen.length - 1])
        if (!a || !z) return
        feedback.append(el('p', undefined, t('web.if', { a: a.nama, b: z.nama })))
        const options: [string, boolean][] = [
          [t('web.if.less', { b: z.nama }), true],
          [t('web.if.more', { b: z.nama }), false],
          [t('web.if.same'), false],
        ]
        const box = el('div', 'quiz-choices')
        for (const [text, right] of options) {
          const o = el('button', 'quiz-choice', text)
          o.type = 'button'
          o.addEventListener('click', () => {
            if (right) {
              this.hooks.cue('checkpoint')
              o.classList.add('correct')
              for (const other of box.querySelectorAll('button')) other.disabled = true
              box.after(el('p', 'quiz-verdict ok', t('web.if.ok', { b: z.nama })))
            } else {
              this.hooks.cue('wrong')
              o.disabled = true
              o.classList.add('wrong')
              box.after(el('p', 'quiz-verdict wrong', t('web.if.no', { b: z.nama })))
            }
          })
          box.append(o)
        }
        feedback.append(box)
      })
      const actions = el('div', 'quiz-actions')
      actions.append(check, reset, close)
      card.append(grid, picked, feedback, actions)
      this.show(card)
      buttons[0]?.focus({ preventScroll: true })
    })
  }

  /**
   * The census result (12C4): the table and a bar chart from the student's own counts, then the conclusion
   * they can support. Resolves with whether the conclusion matched the data.
   */
  showCensus(view: { table: CensusTable }): Promise<boolean> {
    return new Promise((resolve) => {
      const card = this.dialog('quiz-census-title', t('census.result.title'))
      const rows = (['sehat', 'memutih'] as const).filter((h) => view.table[h])
      for (const h of rows) {
        const r = view.table[h]!
        const line = el('p', 'bio-row', `${t('census.row', { plot: t(`census.plot.${h}` as never), n: r.counted, truth: r.truth })} (${t(`census.accuracy.${accuracy(r.counted, r.truth)}` as never)})`)
        card.append(line)
      }
      // Bar chart.
      const ns = 'http://www.w3.org/2000/svg'
      const chart = document.createElementNS(ns, 'svg')
      chart.setAttribute('viewBox', '0 0 300 110')
      chart.setAttribute('class', 'sonar-chart')
      chart.setAttribute('role', 'img')
      chart.setAttribute('aria-label', t('census.bars'))
      bars(view.table).forEach((b, i) => {
        const rect = document.createElementNS(ns, 'rect')
        const h = 70 * b.height
        rect.setAttribute('x', String(50 + i * 110))
        rect.setAttribute('y', String(85 - h))
        rect.setAttribute('width', '70')
        rect.setAttribute('height', String(Math.max(2, h)))
        rect.setAttribute('class', b.health === 'sehat' ? 'bar-good' : 'bar-bleach')
        const label = document.createElementNS(ns, 'text')
        label.setAttribute('x', String(85 + i * 110))
        label.setAttribute('y', String(80 - h))
        label.setAttribute('text-anchor', 'middle')
        label.textContent = String(b.counted)
        const name = document.createElementNS(ns, 'text')
        name.setAttribute('x', String(85 + i * 110))
        name.setAttribute('y', '102')
        name.setAttribute('text-anchor', 'middle')
        name.textContent = t(`census.plot.${b.health}` as never)
        chart.append(rect, label, name)
      })
      card.append(chart)
      const feedback = el('div', 'quiz-feedback')
      feedback.setAttribute('role', 'status')
      feedback.setAttribute('aria-live', 'polite')
      const finish = (ok: boolean) => {
        const go = el('button', 'quiz-next', t('census.close'))
        go.type = 'button'
        go.addEventListener('click', () => {
          this.close()
          resolve(ok)
        })
        feedback.append(el('p', 'quiz-check', t('census.check')), go)
        go.focus({ preventScroll: true })
      }
      const ask = (question: string, options: [string, boolean][], then: (ok: boolean) => void, wrong = t('census.mismatch')) => {
        feedback.replaceChildren(el('p', 'key-question', question))
        const box = el('div', 'quiz-choices')
        options.forEach(([text, right], i) => {
          const o = el('button', 'quiz-choice')
          o.type = 'button'
          o.append(el('span', 'quiz-key', String(i + 1)), el('span', undefined, text))
          o.addEventListener('click', () => {
            if (right) {
              this.hooks.cue('checkpoint')
              then(true)
            } else {
              this.hooks.cue('wrong')
              o.disabled = true
              o.classList.add('wrong')
              box.after(el('p', 'quiz-verdict wrong', wrong))
            }
          })
          box.append(o)
        })
        feedback.append(box)
      }
      const truth = conclusion(view.table)
      if (truth === null) {
        feedback.append(el('p', undefined, t('census.one')))
        finish(false)
      } else {
        ask(
          t('census.concl.q'),
          [
            [t('census.concl.sehat'), truth === 'sehat-lebih-banyak'],
            [t('census.concl.memutih'), truth === 'memutih-lebih-banyak'],
            [t('census.concl.sama'), truth === 'sama'],
          ],
          () =>
            ask(
              t('census.why.q'),
              [
                [t('census.why.a'), true],
                [t('census.why.b'), false],
                [t('census.why.c'), false],
              ],
              () => {
                feedback.replaceChildren(el('p', 'quiz-verdict ok', t('census.ok')))
                finish(true)
              },
              t('census.why.no'),
            ),
        )
      }
      card.append(feedback)
      this.show(card)
      card.querySelector<HTMLButtonElement>('.quiz-choice')?.focus({ preventScroll: true })
    })
  }

  /** The end-of-run screen. Resolves when the student closes it. */
  showSummary(view: SummaryView): Promise<void> {
    const { summary } = view
    return new Promise((resolve) => {
      const card = el('section', 'card quiz-card')
      card.setAttribute('role', 'dialog')
      card.setAttribute('aria-modal', 'true')
      const heading = el('h2', undefined, t('summary.title'))
      heading.id = 'quiz-summary-title'
      card.setAttribute('aria-labelledby', heading.id)
      const score =
        summary.total === 0 ? t('summary.none') : t('summary.score', { n: summary.firstTry, total: summary.total })
      card.append(heading, el('p', 'quiz-score', score))
      if (summary.total > 0 && view.repeat.length === 0) card.append(el('p', undefined, t('summary.perfect')))
      if (view.repeat.length > 0) {
        card.append(el('h3', undefined, t('summary.repeat')))
        const list = el('ul', 'quiz-repeat')
        for (const item of view.repeat) list.append(el('li', undefined, item.tanya))
        card.append(list)
      }
      const actions = el('div', 'quiz-actions')
      const shot = el('button', 'quiz-next', t('shot.card.save'))
      shot.type = 'button'
      shot.id = 'summary-shot'
      shot.addEventListener('click', () => this.hooks.shot?.({ frame: 'voyage', title: view.mission, scene: true }))
      const done = el('button', 'quiz-choice', t('summary.close'))
      done.type = 'button'
      done.addEventListener('click', () => {
        this.close()
        resolve()
      })
      actions.append(shot, done)
      card.append(actions)
      this.show(card)
      shot.focus({ preventScroll: true })
    })
  }
}
