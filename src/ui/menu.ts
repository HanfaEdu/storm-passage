import type { Flow } from '../game/flow.ts'
import { el, setModal, trapFocus } from './layout.ts'
import { t } from './strings.ts'

/** What the mission list and briefing need to know about one mission. */
export interface MissionCard {
  id: string
  number: number
  title: string
  summary: string
  story: string
  objectives: string[]
  stars: number // best result, 0–3
  locked: boolean
  /** Locked because the feature it needs is not built yet. */
  soon?: boolean
}

export interface ResultView {
  success: boolean
  title: string
  reason?: string
  time: string
  hull?: string
  stars: number
  hasNext: boolean
}

export interface MenuActions {
  startFree(): void
  startMission(id: string): void
  restart(): void
  resume(): void
  toMenu(): void
  nextMission(): void
  openSettings(): void
  openHelp(): void
}

/** One question for the teacher's list (`?guru=1`); text is the bank's own. */
export interface TeacherItem {
  id: string
  tanya: string
  answer: string
  hint: string
  explain: string
  meta: string
}
export interface TeacherTopic {
  name: string
  items: TeacherItem[]
}

export interface MenuData {
  hasProgress: boolean
  missions: MissionCard[]
  /** Localized journal lines and distance sailed in free roam, in metres. */
  journal: string[]
  distance: number
  /** Empty unless teacher mode is on. */
  teacher: TeacherTopic[]
}

const star = (on: boolean) => (on ? '★' : '☆')

/**
 * Main menu, mission list, briefing, result and pause menu. One container;
 * `render()` draws the screen the flow is on. Over a live sea the main menu,
 * mission screens and result sit on a left-hand gradient; the pause menu dims
 * the frozen scene.
 */
export class Menu {
  private readonly root = document.getElementById('menu')!
  private result?: ResultView

  constructor(
    private readonly flow: Flow,
    private readonly act: MenuActions,
    private readonly data: () => MenuData,
  ) {
    trapFocus(this.root)
    flow.on(() => this.render())
    this.render()
  }

  showResult(result: ResultView) {
    this.result = result
    this.render()
  }

  private teacherList(topics: TeacherTopic[]) {
    const box = el('details', 'teacher')
    box.append(el('summary', undefined, t('teacher.title')))
    for (const topic of topics) {
      box.append(el('h4', undefined, topic.name))
      const ol = el('ol')
      for (const q of topic.items) {
        const li = el('li')
        li.append(
          el('strong', undefined, q.tanya),
          el('small', undefined, q.meta + ' · ' + q.id),
          el('small', undefined, t('teacher.answer', { a: q.answer })),
          el('small', undefined, t('teacher.hint', { a: q.hint })),
          el('small', undefined, t('teacher.explain', { a: q.explain })),
        )
        ol.append(li)
      }
      box.append(ol)
    }
    return box
  }

  render() {
    const { screen } = this.flow
    const open = screen !== 'playing'
    this.root.hidden = !open
    this.root.dataset.screen = screen
    setModal('menu', open)
    if (!open) return
    const column = el('div', 'column')
    const focus = { first: null as HTMLElement | null }
    const add = (node: HTMLElement) => {
      column.append(node)
      return node
    }
    const button = (label: string, onClick: () => void, opts: { primary?: boolean; disabled?: boolean; id?: string; hint?: string } = {}) => {
      const b = el('button', 'menu-button' + (opts.primary ? ' primary' : ''))
      b.type = 'button'
      if (opts.id) b.id = opts.id
      const text = el('span', undefined, label)
      b.append(text)
      if (opts.hint) b.append(el('small', undefined, opts.hint))
      if (opts.disabled) b.setAttribute('aria-disabled', 'true')
      b.addEventListener('click', () => {
        if (!opts.disabled) onClick()
      })
      if (!opts.disabled) focus.first ??= b
      return b
    }
    const title = (text: string, small = false) => add(el(small ? 'h2' : 'h1', small ? 'sub' : 'title', text))

    const { hasProgress, missions, journal, distance, teacher } = this.data()
    if (screen === 'menu') {
      title(t('game.name'))
      add(el('p', 'tagline', t('game.subtitle')))
      const list = add(el('div', 'buttons'))
      const unlocked = missions.filter((m) => !m.locked)
      if (hasProgress && unlocked.length)
        list.append(button(t('menu.continue'), () => this.act.startMission(unlocked[unlocked.length - 1].id), { primary: true, id: 'menu-continue' }))
      list.append(
        button(t('menu.missions'), () => this.flow.openMissions(), {
          id: 'menu-missions',
          primary: missions.length > 0 && !(hasProgress && unlocked.length),
          disabled: missions.length === 0,
          hint: missions.length === 0 ? t('menu.missions.soon') : undefined,
        }),
        button(t('menu.free'), () => this.act.startFree(), { id: 'menu-free', primary: missions.length === 0 }),
        button(t('menu.journal'), () => this.flow.openJournal(), { id: 'menu-journal' }),
        button(t('settings'), () => this.act.openSettings(), { id: 'menu-settings' }),
        button(t('help'), () => this.act.openHelp(), { id: 'menu-help' }),
      )
    } else if (screen === 'journal') {
      title(t('journal.title'), true)
      add(el('p', 'story', t('journal.distance', { km: (distance / 1000).toFixed(1) })))
      if (journal.length === 0) add(el('p', 'story', t('journal.empty')))
      else {
        const ul = add(el('ul', 'objectives'))
        for (const line of journal) ul.append(el('li', undefined, line))
      }
      add(button(t('missions.back'), () => this.flow.back(), { id: 'journal-back' }))
    } else if (screen === 'missions') {
      title(t('missions.title'), true)
      const list = add(el('div', 'cards'))
      for (const m of missions) {
        const card = el('button', 'card-button')
        card.type = 'button'
        card.dataset.mission = m.id
        if (m.locked) card.setAttribute('aria-disabled', 'true')
        const head = el('span', 'head')
        head.append(el('span', 'number', String(m.number)), el('strong', undefined, m.title))
        const stars = el('span', 'stars', m.locked ? '🔒' : [0, 1, 2].map((i) => star(i < m.stars)).join(''))
        stars.setAttribute('aria-label', m.locked ? t(m.soon ? 'missions.soon' : 'missions.locked') : t('missions.stars', { n: m.stars }))
        head.append(stars)
        card.append(head, el('small', undefined, m.soon ? t('missions.soon') : m.summary))
        card.addEventListener('click', () => {
          if (!m.locked) this.flow.brief(m.id)
        })
        if (!m.locked) focus.first ??= card
        list.append(card)
      }
      if (teacher.length > 0) add(this.teacherList(teacher))
      add(button(t('missions.back'), () => this.flow.back(), { id: 'missions-back' }))
    } else if (screen === 'briefing') {
      const m = missions.find((x) => x.id === this.flow.missionId)
      title(m?.title ?? '', true)
      add(el('p', 'story', m?.story ?? ''))
      add(el('h3', undefined, t('briefing.objectives')))
      const ul = add(el('ul', 'objectives'))
      for (const o of m?.objectives ?? []) ul.append(el('li', undefined, o))
      const list = add(el('div', 'buttons'))
      list.append(
        button(t('briefing.sail'), () => this.act.startMission(this.flow.missionId!), { primary: true, id: 'briefing-sail' }),
        button(t('missions.back'), () => this.flow.back(), { id: 'briefing-back' }),
      )
    } else if (screen === 'result' && this.result) {
      const r = this.result
      add(el('p', 'verdict ' + (r.success ? 'ok' : 'fail'), t(r.success ? 'result.success' : 'result.fail')))
      title(r.title, true)
      if (r.reason) add(el('p', 'story', r.reason))
      const stats = add(el('dl', 'stats'))
      const stat = (k: string, v: string) => {
        const d = el('div')
        d.append(el('dt', undefined, k), el('dd', undefined, v))
        stats.append(d)
      }
      stat(t('result.time'), r.time)
      if (r.hull) stat(t('result.hull'), r.hull)
      if (r.success) {
        const s = el('p', 'stars big', [0, 1, 2].map((i) => star(i < r.stars)).join(''))
        s.setAttribute('aria-label', t('missions.stars', { n: r.stars }))
        add(s)
      }
      const list = add(el('div', 'buttons'))
      if (r.success && r.hasNext) list.append(button(t('result.next'), () => this.act.nextMission(), { primary: true, id: 'result-next' }))
      list.append(
        button(t('result.retry'), () => this.act.restart(), { primary: !(r.success && r.hasNext), id: 'result-retry' }),
        button(t('result.menu'), () => this.act.toMenu(), { id: 'result-menu' }),
      )
    } else if (screen === 'paused') {
      title(t('pause.title'), true)
      const list = add(el('div', 'buttons'))
      list.append(button(t('pause.resume'), () => this.act.resume(), { primary: true, id: 'pause-resume' }))
      if (this.flow.mode === 'mission') list.append(button(t('pause.restart'), () => this.act.restart(), { id: 'pause-restart' }))
      list.append(
        button(t('settings'), () => this.act.openSettings(), { id: 'pause-settings' }),
        button(t('help'), () => this.act.openHelp(), { id: 'pause-help' }),
        button(t('pause.quit'), () => this.act.toMenu(), { id: 'pause-quit' }),
      )
    }
    this.root.replaceChildren(column)
    focus.first?.focus({ preventScroll: true })
  }
}
