// Which screen the player is on. Pure: the UI reads it and tells it what happened.
export type Screen = 'menu' | 'missions' | 'journal' | 'shipyard' | 'after' | 'briefing' | 'playing' | 'paused' | 'result'
export type Mode = 'free' | 'mission'

export type FlowListener = (flow: Flow, from: Screen) => void

export class Flow {
  screen: Screen = 'menu'
  mode: Mode | null = null
  missionId: string | null = null
  private listeners = new Set<FlowListener>()

  on(listener: FlowListener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Menu, mission list, briefing and result show over a live, drifting sea. */
  get atMenu() {
    return this.screen === 'menu' || this.screen === 'missions' || this.screen === 'journal' || this.screen === 'shipyard' || this.screen === 'after' || this.screen === 'briefing' || this.screen === 'result'
  }
  /** The simulation stands still only for the pause menu. */
  get frozen() {
    return this.screen === 'paused'
  }
  get playing() {
    return this.screen === 'playing'
  }

  private go(screen: Screen) {
    const from = this.screen
    this.screen = screen
    for (const listener of this.listeners) listener(this, from)
  }

  openMissions() {
    if (this.screen === 'menu') this.go('missions')
  }
  openJournal() {
    if (this.screen === 'menu') this.go('journal')
  }
  /** 12E: the shipyard, from the main menu. */
  openShipyard() {
    if (this.screen === 'menu') this.go('shipyard')
  }
  /** 13E: the modes after the campaign, from the main menu. */
  openAfter() {
    if (this.screen === 'menu') this.go('after')
  }
  /** Straight into a mission: from the menu ("Continue"), the briefing, the After the Voyage page, or the result ("Next"). */
  launch(id: string) {
    if (this.screen === 'menu' || this.screen === 'briefing' || this.screen === 'result' || this.screen === 'after') {
      this.mode = 'mission'
      this.missionId = id
      this.go('playing')
    }
  }
  brief(id: string) {
    if (this.screen === 'missions') {
      this.missionId = id
      this.go('briefing')
    }
  }
  /** Free roam from the menu, or the briefed mission. */
  start(mode: Mode) {
    if (mode === 'free' && this.screen === 'menu') {
      this.mode = 'free'
      this.missionId = null
      this.go('playing')
    } else if (mode === 'mission' && (this.screen === 'briefing' || this.screen === 'result') && this.missionId) {
      this.mode = 'mission'
      this.go('playing')
    }
  }
  pause() {
    if (this.screen === 'playing') this.go('paused')
  }
  resume() {
    if (this.screen === 'paused') this.go('playing')
  }
  /** Start the current mission over, from the pause menu or the result screen. */
  restart() {
    if ((this.screen === 'paused' || this.screen === 'result') && this.mode === 'mission') this.go('playing')
  }
  finish() {
    if (this.screen === 'playing' && this.mode === 'mission') this.go('result')
  }
  /** One step back from a sub-screen; the main menu has nowhere to go. */
  back() {
    if (this.screen === 'missions' || this.screen === 'journal' || this.screen === 'shipyard' || this.screen === 'after') this.go('menu')
    else if (this.screen === 'briefing') this.go('missions')
    else if (this.screen === 'result') this.toMenu()
  }
  toMenu() {
    if (this.screen === 'menu') return
    this.mode = null
    this.missionId = null
    this.go('menu')
  }
}
