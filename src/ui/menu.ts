import { difficulties, type Difficulty } from '../game/difficulty.ts'
import type { Flow } from '../game/flow.ts'
import { chartOf, type Point } from '../edu/chart.ts'
import { el, setModal, trapFocus } from './layout.ts'
import { t, type StringKey } from './strings.ts'
import type { ShotRequest } from './snapshot-layout.ts'

/** What the mission list and briefing need to know about one mission. */
export interface MissionCard {
  id: string
  number: number
  title: string
  summary: string
  story: string
  objectives: string[]
  stars: number // best result, 0–3
  /** The three named goals (finished, on time, the mission's own), already in words. */
  goalNames?: string[]
  /** Which of them the best run met; absent for saves from before goals were kept. */
  bestGoals?: boolean[]
  bestScore?: number
  locked: boolean
  /** Locked because the feature it needs is not built yet. */
  soon?: boolean
  /** 12F: the chapter's name (a heading above its first card), and what a closed mission waits for. */
  chapter?: string
  note?: string
  /** 12F: Nakhoda Daeng's opening line, shown in the briefing. */
  guide?: string
  /** 13E: after the campaign a finished mission can be played as a Remix or in Expert Mode; the stars of each. */
  variants?: { remix: number; expert: number }
}

/** 13E: the page "After the Voyage"; every text is already in the player's language. */
export interface AfterView {
  open: boolean
  daily: { summary: string; done: boolean; stars: number; days: number; goal: number }
  topics: { id: string; name: string; best: number; total: number; rounds: number }[]
  badges: { id: string; name: string; text: string; n: number; of: number; have: boolean }[]
  expert: { chapter: string; n: number; of: number; have: boolean }[]
  remixStars: number
}

export interface ResultView {
  success: boolean
  title: string
  reason?: string
  time: string
  hull?: string
  stars: number
  hasNext: boolean
  /** The three named goals with a tick for each one met (12A). */
  goals?: { label: string; done: boolean }[]
  score?: number
  /** True when the score beat an earlier one. */
  record?: boolean
  /** A failed run that has a checkpoint to start again from. */
  canResume?: boolean
  /** The level the mission was sailed on, in words. */
  level?: string
  /** 12E: Keping Rempah earned by this run and the purse after it. */
  coins?: { earned: number; total: number }
  /** 13E: a line under the verdict: the practice round's first-try count, or "a new mode is open". */
  notes?: string[]
  /** 13E: the stars are Remix stars: drawn in blue. */
  blue?: boolean
}

export interface MenuActions {
  startFree(): void
  startMission(id: string): void
  restart(): void
  /** Start the failed mission again from its last checkpoint. */
  restartFromCheckpoint(): void
  setDifficulty(level: Difficulty): void
  resume(): void
  toMenu(): void
  nextMission(): void
  openSettings(): void
  openHelp(): void
  /** 12C4: open a Biota Card, or the food web, from the Sea Encyclopedia. */
  showBiota(id: string): void
  showWeb(): void
  /** 12E: buy the next tier of a shipyard part; choose a sail pattern or a hull colour. */
  buyPart(part: string): void
  chooseLook(kind: 'sail' | 'hull', id: string): void
  /** 13B: make a picture: the Voyage Card from the result, the notes page. */
  shot(request: ShotRequest): void
  /** 13E: the Daily Voyage, a practice round of a topic, a remix or an expert run of a finished mission. */
  startDaily(): void
  startPractice(topic: string): void
  startRemix(id: string): void
  startExpert(id: string): void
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
  /** 12D: how the student did on this topic ("2/3 right on the first try"); empty when nothing is answered yet. */
  stat?: string
  items: TeacherItem[]
}
/** 12D: the teacher's overview: the most-missed questions. */
export interface TeacherExtra {
  missed: string[]
}

/** 12D10: what the Explorer's Notebook page shows; every text is already in the player's language. */
export interface NotebookView {
  badges: { id: string; label: string; have: string; earned: boolean; note?: string }[]
  entries: {
    id: string
    title: string
    mission: string
    guess: string
    result: string
    resultKind: 'benar' | 'salah' | ''
    conclusion: string
    data: string
    /** Distance to the boat over time. */
    points: Point[]
    runs: string
  }[]
  /** 13B: the notebook as lines for the "Notes" picture. */
  shot?: { title: string; lines: string[] }
}

/** 12E: the shipyard page; every text is already in the player's language. */
export interface ShipyardView {
  coins: number
  stars: number
  parts: { id: string; name: string; effect: string; tier: number; max: number; price: number | null; canBuy: boolean }[]
  sails: LookChoice[]
  hulls: LookChoice[]
}
export interface LookChoice {
  id: string
  name: string
  locked: boolean
  /** Stars still needed when locked. */
  need: number
  selected: boolean
}
/** 12E: "12/30 cards" and where they come from. */
export interface CollectionView {
  have: number
  total: number
  parts: { label: string; have: number; total: number }[]
}

export interface MenuData {
  hasProgress: boolean
  missions: MissionCard[]
  /** Localized journal lines and distance sailed in free roam, in metres. */
  journal: string[]
  distance: number
  /** 13C: ideas mastered (two different variants right on the first try) out of all ideas. */
  concepts?: { mastered: number; total: number }
  difficulty?: Difficulty
  /** The Sea Encyclopedia (12C4): every animal with what the student has done with it. */
  biota?: { id: string; name: string; state: 'unknown' | 'seen' | 'known'; /** 13F: where to look for it (shown while it is not logged). */ hint?: string }[]
  /** Empty unless teacher mode is on. */
  teacher: TeacherTopic[]
  teacherExtra?: TeacherExtra
  notebook?: NotebookView
  shipyard?: ShipyardView
  collection?: CollectionView
  /** 13E: After the Voyage. */
  after?: AfterView
  /** Keping Rempah in the purse, for the menu button. */
  coins?: number
}

const star = (on: boolean) => (on ? '★' : '☆')

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** A list of the three named goals; `done` is undefined when it is not known yet. */
function goalList(names: string[], done?: boolean[]) {
  const ul = el('ul', 'goals')
  names.forEach((name, i) => {
    const known = done !== undefined
    const li = el('li', known && done![i] ? 'done' : undefined)
    const mark = el('span', 'mark', known ? star(done![i]) : star(false))
    mark.setAttribute('aria-hidden', 'true')
    li.append(mark, el('span', undefined, name))
    if (known) li.setAttribute('aria-label', `${name}: ${t(done![i] ? 'goal.done' : 'goal.todo')}`)
    ul.append(li)
  })
  return ul
}

/**
 * Main menu, mission list, briefing, result and pause menu. One container;
 * `render()` draws the screen the flow is on. Over a live sea the main menu,
 * mission screens and result sit on a left-hand gradient; the pause menu dims
 * the frozen scene.
 */
export class Menu {
  private readonly root = document.getElementById('menu')!
  private result?: ResultView
  private counting = 0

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

  /** Run the score up from zero; the final number is already in the text for anyone who cannot wait. */
  private countUp(node: HTMLElement, to: number) {
    cancelAnimationFrame(this.counting)
    if (reducedMotion() || to <= 0) return
    const start = performance.now() + 700 // after the first star lands
    const run = (now: number) => {
      if (!node.isConnected) return
      const k = Math.min(1, Math.max(0, (now - start) / 900))
      node.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))))
      if (k < 1) this.counting = requestAnimationFrame(run)
    }
    node.textContent = '0'
    this.counting = requestAnimationFrame(run)
  }

  /** The level chooser on the briefing; changes in place so the focus stays where it is. */
  private levelChoice(current: Difficulty) {
    const wrap = el('div', 'level')
    wrap.append(el('h3', undefined, t('settings.difficulty')))
    const group = el('div', 'segmented')
    group.id = 'briefing-difficulty'
    group.setAttribute('role', 'radiogroup')
    group.setAttribute('aria-label', t('settings.difficulty'))
    const detail = el('small', undefined, t(`difficulty.${current}.detail` as StringKey))
    detail.id = 'briefing-difficulty-detail'
    const buttons = difficulties.map((value) => {
      const b = el('button', undefined, t(`difficulty.${value}` as StringKey))
      b.type = 'button'
      b.dataset.value = value
      b.setAttribute('role', 'radio')
      const mark = (on: boolean) => {
        b.setAttribute('aria-checked', String(on))
        b.tabIndex = on ? 0 : -1
      }
      mark(value === current)
      b.addEventListener('click', () => {
        this.act.setDifficulty(value)
        for (const other of buttons) {
          const on = other.dataset.value === value
          other.setAttribute('aria-checked', String(on))
          other.tabIndex = on ? 0 : -1
        }
        detail.textContent = t(`difficulty.${value}.detail` as StringKey)
      })
      return b
    })
    group.append(...buttons)
    wrap.append(group, detail)
    return wrap
  }

  /** The Explorer's Notebook (12D10): badges, then one card per observation with a small line chart drawn in SVG. */
  private notebookPage(view: NotebookView) {
    const box = el('section', 'notebook')
    box.setAttribute('aria-labelledby', 'notebook-title')
    const heading = el('h3', 'sub', t('nb.title'))
    heading.id = 'notebook-title'
    box.append(heading)
    const row = el('ul', 'nb-badges')
    for (const b of view.badges) {
      const li = el('li', b.earned ? 'earned' : '')
      li.append(el('strong', undefined, b.label), el('span', undefined, b.have))
      if (b.note) li.append(el('small', undefined, b.note))
      row.append(li)
    }
    box.append(row)
    if (view.entries.length === 0) box.append(el('p', 'story', t('nb.empty')))
    for (const e of view.entries) {
      const card = el('article', 'nb-entry')
      card.dataset.entry = e.id
      card.append(el('h4', undefined, e.title), el('small', undefined, e.mission))
      const facts = el('ul', 'nb-facts')
      facts.append(el('li', undefined, e.guess), el('li', e.resultKind ? `nb-${e.resultKind}` : '', e.result), el('li', undefined, e.conclusion))
      card.append(facts)
      if (e.data) card.append(el('p', 'nb-data', e.data))
      const chart = chartOf(e.points, 280, 96)
      const ns = 'http://www.w3.org/2000/svg'
      const svg = document.createElementNS(ns, 'svg')
      svg.setAttribute('viewBox', '0 0 280 96')
      svg.setAttribute('class', 'nb-chart')
      svg.setAttribute('role', 'img')
      svg.setAttribute('aria-label', t('nb.chart'))
      if (chart.empty) {
        const text = document.createElementNS(ns, 'text')
        text.setAttribute('x', '140')
        text.setAttribute('y', '52')
        text.setAttribute('text-anchor', 'middle')
        text.textContent = t('nb.chart.empty')
        svg.append(text)
      } else {
        if (chart.path) {
          const line = document.createElementNS(ns, 'path')
          line.setAttribute('d', chart.path)
          line.setAttribute('class', 'line')
          svg.append(line)
        }
        for (const d of chart.dots) {
          const dot = document.createElementNS(ns, 'circle')
          dot.setAttribute('cx', String(d.x))
          dot.setAttribute('cy', String(d.y))
          dot.setAttribute('r', '2.6')
          dot.setAttribute('class', 'dot')
          svg.append(dot)
        }
      }
      card.append(svg, el('small', 'nb-axis', t('nb.chart')), el('small', undefined, e.runs))
      box.append(card)
    }
    if (view.shot) {
      const shot = el('button', 'quiz-next', t('shot.card.note'))
      shot.id = 'notebook-shot'
      shot.type = 'button'
      const request = view.shot
      shot.addEventListener('click', () => this.act.shot({ frame: 'note', title: request.title, lines: request.lines, scene: false }))
      box.append(shot)
    }
    return box
  }

  private teacherList(topics: TeacherTopic[], extra?: TeacherExtra) {
    const box = el('details', 'teacher')
    box.append(el('summary', undefined, t('teacher.title')))
    if (extra) {
      box.append(el('h4', undefined, t('teacher.missed')))
      if (extra.missed.length === 0) box.append(el('small', 'teacher-note', t('teacher.missed.none')))
      else {
        const ul = el('ul', 'teacher-missed')
        for (const line of extra.missed) ul.append(el('li', undefined, line))
        box.append(ul)
      }
    }
    for (const topic of topics) {
      box.append(el('h4', undefined, topic.stat ? `${topic.name} · ${topic.stat}` : topic.name))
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

    const { hasProgress, missions, journal, distance, concepts, teacher, teacherExtra, difficulty, biota, notebook, shipyard, collection, coins, after } = this.data()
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
        button(coins !== undefined ? `${t('menu.shipyard')} · ${coins}` : t('menu.shipyard'), () => this.flow.openShipyard(), { id: 'menu-shipyard' }),
        ...(after
          ? [button(t('menu.after'), () => this.flow.openAfter(), { id: 'menu-after', disabled: !after.open, hint: after.open ? undefined : t('menu.after.locked') })]
          : []),
        button(t('settings'), () => this.act.openSettings(), { id: 'menu-settings' }),
        button(t('help'), () => this.act.openHelp(), { id: 'menu-help' }),
      )
    } else if (screen === 'journal') {
      title(t('journal.title'), true)
      add(el('p', 'story', t('journal.distance', { km: (distance / 1000).toFixed(1) })))
      if (concepts && concepts.total > 0) add(el('p', 'story', t('journal.concepts', { n: concepts.mastered, total: concepts.total })))
      if (collection) {
        const box = add(el('section', 'collection'))
        box.append(el('h3', 'sub', t('collection.title', { have: collection.have, total: collection.total })))
        const ul = el('ul', 'nb-badges')
        for (const p of collection.parts) {
          const li = el('li', p.have >= p.total && p.total > 0 ? 'earned' : '')
          li.append(el('strong', undefined, p.label), el('span', undefined, t('nb.badge.have', { a: p.have, n: p.total })))
          ul.append(li)
        }
        box.append(ul)
      }
      if (journal.length === 0) add(el('p', 'story', t('journal.empty')))
      else {
        const ul = add(el('ul', 'objectives'))
        for (const line of journal) ul.append(el('li', undefined, line))
      }
      if (biota && biota.length) {
        add(el('h3', 'sub', t('bio.title')))
        const known = biota.filter((b) => b.state === 'known').length
        add(el('p', 'story', t('bio.count', { n: known, total: biota.length })))
        if (known === 0 && biota.every((b) => b.state === 'unknown')) add(el('p', 'story', t('bio.empty')))
        const grid = add(el('div', 'buttons bio-grid'))
        for (const b of biota) {
          const label = b.state === 'known' ? b.name : t('bio.unknown')
          const item = button(label, () => this.act.showBiota(b.id), { disabled: b.state !== 'known', id: `bio-${b.id}` })
          item.classList.add('bio-item', b.state)
          grid.append(item)
        }
        grid.append(button(t('web.button'), () => this.act.showWeb(), { id: 'bio-web' }))
        // 13F: where to look for the kinds that are not logged yet (the names stay hidden).
        const missing = biota.filter((b) => b.state !== 'known' && b.hint)
        if (missing.length) {
          add(el('h3', 'sub', t('bio.hints')))
          const list = add(el('ul', 'objectives bio-hints'))
          const groups = new Map<string, number>()
          for (const b of missing) groups.set(b.hint!, (groups.get(b.hint!) ?? 0) + 1)
          for (const [hint, n] of groups) list.append(el('li', undefined, n > 1 ? `? ×${n} — ${hint}` : `? — ${hint}`))
        }
      }
      if (notebook) add(this.notebookPage(notebook))
      add(button(t('missions.back'), () => this.flow.back(), { id: 'journal-back' }))
    } else if (screen === 'shipyard' && shipyard) {
      title(t('yard.title'), true)
      const purse = add(el('p', 'yard-coins'))
      purse.id = 'yard-coins'
      purse.append(el('span', 'clove', '✿'), el('strong', undefined, String(shipyard.coins)), el('span', undefined, ' ' + t('coins.name')))
      add(el('p', 'story', t('yard.intro')))
      const list = add(el('div', 'yard-parts'))
      for (const part of shipyard.parts) {
        const card = el('article', 'yard-part')
        card.dataset.part = part.id
        const dots = Array.from({ length: part.max }, (_, i) => (i < part.tier ? '●' : '○')).join(' ')
        const head = el('h4', undefined, part.name)
        const tier = el('span', 'yard-tier', dots)
        tier.setAttribute('aria-label', t('yard.tier', { n: part.tier, max: part.max }))
        head.append(tier)
        card.append(head, el('small', undefined, part.effect))
        const buyButton = button(part.price === null ? t('yard.full') : t('yard.buy', { price: part.price }), () => this.act.buyPart(part.id), {
          disabled: !part.canBuy,
          id: `yard-buy-${part.id}`,
        })
        card.append(buyButton)
        list.append(card)
      }
      const looks = (heading: string, kind: 'sail' | 'hull', items: LookChoice[]) => {
        add(el('h3', 'sub', heading))
        const row = add(el('div', 'buttons yard-looks'))
        for (const it of items) {
          const b = button(it.locked ? t('yard.locked', { name: it.name, stars: it.need }) : it.name, () => this.act.chooseLook(kind, it.id), { disabled: it.locked, id: `yard-${kind}-${it.id}` })
          b.setAttribute('aria-pressed', String(it.selected))
          if (it.selected) b.classList.add('selected')
          row.append(b)
        }
      }
      add(el('p', 'story', t('yard.stars', { n: shipyard.stars })))
      looks(t('yard.sails'), 'sail', shipyard.sails)
      looks(t('yard.hulls'), 'hull', shipyard.hulls)
      add(button(t('missions.back'), () => this.flow.back(), { id: 'yard-back' }))
    } else if (screen === 'after' && after) {
      title(t('after.title'), true)
      add(el('p', 'story', t('after.intro')))
      // The Daily Voyage.
      add(el('h3', undefined, t('after.daily')))
      const day = add(el('div', 'after-card'))
      day.id = 'after-daily-card'
      day.append(el('p', undefined, after.daily.summary))
      if (after.daily.done) day.append(el('p', 'best', t('after.daily.done', { n: after.daily.stars })))
      day.append(el('small', undefined, t('after.daily.days', { n: after.daily.days, goal: after.daily.goal })))
      day.append(button(t(after.daily.done ? 'after.daily.again' : 'after.daily.sail'), () => this.act.startDaily(), { primary: true, id: 'after-daily' }))
      // Remix and Expert Mode: they live on the page of each finished mission.
      add(el('h3', undefined, t('after.remix')))
      add(el('p', 'story', t('after.remix.text', { n: after.remixStars })))
      add(el('h3', undefined, t('after.expert')))
      add(el('p', 'story', t('after.expert.text')))
      const masters = add(el('div', 'after-masters'))
      for (const e of after.expert) {
        const chip = el('span', 'after-chip' + (e.have ? ' have' : ''), `${e.have ? '★ ' : ''}${t('badge.ahli', { chapter: t(`chapter.${e.chapter}` as StringKey).split(' · ')[0] })} · ${e.n}/${e.of}`)
        chip.dataset.chapter = e.chapter
        masters.append(chip)
      }
      // Topic Practice: a button for each topic and a small chart of the first-try answers.
      add(el('h3', undefined, t('after.practice')))
      add(el('p', 'story', t('after.practice.text')))
      const grid = add(el('div', 'after-topics'))
      for (const topic of after.topics) {
        const cell = el('div', 'after-topic')
        cell.append(button(topic.name, () => this.act.startPractice(topic.id), { id: `after-topic-${topic.id}` }))
        const bar = el('span', 'after-bar')
        bar.append(el('i'))
        ;(bar.firstElementChild as HTMLElement).style.width = `${topic.rounds ? Math.round((100 * topic.best) / topic.total) : 0}%`
        bar.setAttribute('role', 'img')
        bar.setAttribute('aria-label', topic.rounds ? t('after.practice.chart', { best: topic.best, total: topic.total }) : t('after.practice.none'))
        cell.append(bar, el('small', undefined, topic.rounds ? t('after.practice.bar', { best: topic.best, total: topic.total }) : t('after.practice.none')))
        grid.append(cell)
      }
      // The collection badges.
      add(el('h3', undefined, t('after.badges')))
      const shelf = add(el('div', 'after-badges'))
      for (const b of after.badges) {
        const card = el('article', 'after-badge' + (b.have ? ' have' : ''))
        card.dataset.badge = b.id
        card.append(el('h4', undefined, `${b.have ? '★ ' : ''}${b.name}`), el('small', undefined, b.text))
        const bar = el('span', 'after-bar')
        bar.append(el('i'))
        ;(bar.firstElementChild as HTMLElement).style.width = `${Math.round((100 * b.n) / b.of)}%`
        card.append(bar, el('small', undefined, b.have ? t('badge.have') : t('badge.progress', { n: b.n, of: b.of })))
        shelf.append(card)
      }
      add(button(t('missions.back'), () => this.flow.back(), { id: 'after-back' }))
    } else if (screen === 'missions') {
      title(t('missions.title'), true)
      const list = add(el('div', 'cards'))
      let lastChapter = ''
      for (const m of missions) {
        if (m.chapter && m.chapter !== lastChapter) {
          lastChapter = m.chapter
          list.append(el('h3', 'chapter', m.chapter))
        }
        const card = el('button', 'card-button')
        card.type = 'button'
        card.dataset.mission = m.id
        if (m.locked) card.setAttribute('aria-disabled', 'true')
        const head = el('span', 'head')
        head.append(el('span', 'number', String(m.number)), el('strong', undefined, m.title))
        const stars = el('span', 'stars', m.locked ? '🔒' : [0, 1, 2].map((i) => star(i < m.stars)).join(''))
        stars.setAttribute('aria-label', m.locked ? t(m.soon ? 'missions.soon' : 'missions.locked') : t('missions.stars', { n: m.stars }))
        head.append(stars)
        card.append(head, el('small', undefined, m.soon ? t('missions.soon') : m.locked && m.note ? m.note : m.summary))
        card.addEventListener('click', () => {
          if (!m.locked) this.flow.brief(m.id)
        })
        if (!m.locked) focus.first ??= card
        list.append(card)
      }
      if (teacher.length > 0) add(this.teacherList(teacher, teacherExtra))
      add(button(t('missions.back'), () => this.flow.back(), { id: 'missions-back' }))
    } else if (screen === 'briefing') {
      const m = missions.find((x) => x.id === this.flow.missionId)
      title(m?.title ?? '', true)
      add(el('p', 'story', m?.story ?? ''))
      if (m?.guide) add(el('p', 'guide', m.guide))
      add(el('h3', undefined, t('briefing.objectives')))
      const ul = add(el('ul', 'objectives'))
      for (const o of m?.objectives ?? []) ul.append(el('li', undefined, o))
      if (m?.goalNames?.length === 3) {
        add(el('h3', undefined, t('briefing.stars')))
        add(goalList(m.goalNames, m.bestGoals))
        if (m.bestScore) add(el('p', 'best', t('briefing.best', { score: m.bestScore })))
      }
      if (difficulty) add(this.levelChoice(difficulty))
      const list = add(el('div', 'buttons'))
      list.append(button(t('briefing.sail'), () => this.act.startMission(this.flow.missionId!), { primary: true, id: 'briefing-sail' }))
      // 13E: a finished mission can be sailed again with new wind and goals, or at the hard level.
      if (m?.variants)
        list.append(
          button(t('briefing.remix'), () => this.act.startRemix(m.id), { id: 'briefing-remix', hint: `${t('briefing.remix.hint')} ${t('briefing.remix.stars', { n: m.variants.remix })}` }),
          button(t('briefing.expert'), () => this.act.startExpert(m.id), { id: 'briefing-expert', hint: `${t('briefing.expert.hint')} ${t('briefing.expert.stars', { n: m.variants.expert })}` }),
        )
      list.append(button(t('missions.back'), () => this.flow.back(), { id: 'briefing-back' }))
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
      if (r.success && r.score !== undefined) {
        const d = el('div')
        const value = el('dd', undefined, String(r.score))
        value.id = 'result-score'
        d.append(el('dt', undefined, t('result.score')), value)
        stats.append(d)
        this.countUp(value, r.score)
      }
      if (r.level) stat(t('result.level'), r.level)
      if (r.coins) stat(t('coins.name'), t('result.coins', { n: r.coins.earned, total: r.coins.total }))
      if (r.success) {
        const s = el('p', 'stars big' + (r.blue ? ' blue' : ''))
        s.setAttribute('aria-label', t('missions.stars', { n: r.stars }))
        for (let i = 0; i < 3; i++) {
          const on = i < r.stars
          const one = el('span', 'star' + (on ? ' on' : ''), star(on))
          one.style.setProperty('--i', String(i))
          one.setAttribute('aria-hidden', 'true')
          s.append(one)
        }
        add(s)
        if (r.goals?.length === 3) add(goalList(r.goals.map((g) => g.label), r.goals.map((g) => g.done)))
        if (r.record) add(el('p', 'record', t('result.record')))
        for (const note of r.notes ?? []) add(el('p', 'story result-note', note))
      }
      const list = add(el('div', 'buttons'))
      if (r.success)
        list.append(button(t('shot.card.save'), () => this.act.shot({ frame: 'voyage', title: r.title, stars: r.stars, score: r.score, scene: true }), { id: 'result-shot' }))
      if (r.success && r.hasNext) list.append(button(t('result.next'), () => this.act.nextMission(), { primary: true, id: 'result-next' }))
      if (!r.success && r.canResume) list.append(button(t('result.resume'), () => this.act.restartFromCheckpoint(), { primary: true, id: 'result-resume' }))
      list.append(
        button(t(r.success ? 'result.retry' : 'result.restart'), () => this.act.restart(), {
          primary: !(r.success && r.hasNext) && !(!r.success && r.canResume),
          id: 'result-retry',
        }),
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
