import { formatResult, isoDate } from '../edu/quiz.ts'
import type { Asked, Outcome, QuizSession, Summary } from '../edu/quiz.ts'
import type { CueName } from '../game/cues.ts'
import { el, setModal, trapFocus } from './layout.ts'
import { t } from './strings.ts'

export interface QuizHooks {
  /** Play a sound cue. */
  cue(name: CueName): void
  /** Called when the card opens or closes, so the game can stand still behind it. */
  onOpen(open: boolean): void
}

export interface SummaryView {
  /** Mission or session name, for the copied text. */
  mission: string
  summary: Summary
  /** The questions to review, as text for the screen and ids for the copy. */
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

  ask(session: QuizSession, id: string): Promise<Outcome> {
    const asked = session.ask(id)
    return new Promise((resolve) => {
      const card = this.questionCard(session, asked, () => {
        const outcome = session.lastOutcome ?? { id, attempts: 1, firstTry: true }
        this.close()
        resolve(outcome)
      })
      this.show(card)
      card.querySelector<HTMLButtonElement>('.quiz-choice')?.focus({ preventScroll: true })
    })
  }

  private questionCard(session: QuizSession, asked: Asked, next: () => void) {
    const card = el('section', 'card quiz-card')
    card.setAttribute('role', 'dialog')
    card.setAttribute('aria-modal', 'true')
    const heading = el('h2', undefined, asked.tanya)
    heading.id = 'quiz-question'
    card.setAttribute('aria-labelledby', heading.id)
    const eyebrow = el('p', 'quiz-eyebrow')
    eyebrow.append(el('span', undefined, t('quiz.heading')), el('span', undefined, t('quiz.level', { n: asked.tingkat })))
    const choices = el('div', 'quiz-choices')
    choices.setAttribute('role', 'group')
    choices.setAttribute('aria-label', t('quiz.choices'))
    const feedback = el('div', 'quiz-feedback')
    feedback.setAttribute('role', 'status')
    feedback.setAttribute('aria-live', 'polite')
    const buttons = asked.choices.map((text, i) => {
      const b = el('button', 'quiz-choice')
      b.type = 'button'
      b.append(el('span', 'quiz-key', String(i + 1)), el('span', undefined, text))
      b.addEventListener('click', () => {
        const answer = session.answer(i)
        feedback.replaceChildren()
        if (answer.verdict === 'salah') {
          this.hooks.cue('wrong')
          b.disabled = true
          b.classList.add('wrong')
          feedback.append(el('p', 'quiz-verdict wrong', t('quiz.wrong')), el('p', undefined, `${t('quiz.hint')}: ${answer.petunjuk}`))
          buttons.find((other) => !other.disabled)?.focus({ preventScroll: true })
          return
        }
        this.hooks.cue('checkpoint')
        for (const other of buttons) other.disabled = true
        b.classList.add('correct')
        const go = el('button', 'quiz-next', t('quiz.continue'))
        go.type = 'button'
        go.addEventListener('click', next)
        feedback.append(el('p', 'quiz-verdict ok', t('quiz.correct')), el('p', undefined, `${t('quiz.explain')}: ${answer.pembahasan}`), go)
        // Scrolls the card so the button and the explanation above it are in view.
        go.focus()
      })
      return b
    })
    choices.append(...buttons)
    card.append(eyebrow, heading, choices, feedback)
    return card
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
      const status = el('p', 'quiz-status')
      status.setAttribute('role', 'status')
      status.setAttribute('aria-live', 'polite')
      const copyBox = el('textarea', 'quiz-copy')
      copyBox.readOnly = true
      copyBox.hidden = true
      copyBox.rows = 4
      copyBox.setAttribute('aria-label', t('summary.copy'))
      const actions = el('div', 'quiz-actions')
      const copy = el('button', 'quiz-next', t('summary.copy'))
      copy.type = 'button'
      copy.addEventListener('click', () => {
        const text = formatResult({
          game: t('game.name'),
          mission: view.mission,
          score,
          date: isoDate(new Date()),
          repeat: view.repeat.length ? `${t('summary.repeat')} ${view.repeat.map((r) => r.id).join(', ')}` : undefined,
        })
        const failed = () => {
          status.textContent = t('summary.copyfail')
          copyBox.value = text
          copyBox.hidden = false
          copyBox.focus()
          copyBox.select()
        }
        if (!navigator.clipboard?.writeText) return failed()
        navigator.clipboard.writeText(text).then(() => {
          copyBox.hidden = true
          status.textContent = t('summary.copied')
        }, failed)
      })
      const done = el('button', 'quiz-choice', t('summary.close'))
      done.type = 'button'
      done.addEventListener('click', () => {
        this.close()
        resolve()
      })
      actions.append(copy, done)
      card.append(status, copyBox, actions)
      this.show(card)
      copy.focus({ preventScroll: true })
    })
  }
}
