// Combo chain and crew spirit (12D2). Pure logic.

export const comboMax = 5
export const spiritFull = 100
export const spiritPerCombo = 20

export type Power = 'angin-buritan' | 'isi-surya' | 'tambal-lambung' | 'mata-elang' | 'penenang-ombak'
export const powers: readonly Power[] = ['angin-buritan', 'isi-surya', 'tambal-lambung', 'mata-elang', 'penenang-ombak']

export class Combo {
  /** Right answers in a row on the first try. */
  streak = 0
  /** Highest multiplier reached. */
  best = 1
  /** Crew spirit 0..100. */
  spirit = 0
  /** Powers earned and not yet used. */
  stored = 0

  /** Multiplier now: x1 after the first right answer, up to x5. */
  get level() {
    return Math.min(comboMax, Math.max(1, this.streak))
  }

  /**
   * A right answer. Only a first-try answer raises the combo and gives spirit (+20 × the new multiplier);
   * a right answer after a miss changes nothing. Returns the spirit gained and whether a power was earned.
   */
  right(firstTry: boolean): { gained: number; power: boolean; level: number } {
    if (!firstTry) return { gained: 0, power: false, level: this.level }
    this.streak++
    const level = this.level
    this.best = Math.max(this.best, level)
    const gained = spiritPerCombo * level
    this.spirit += gained
    let power = false
    while (this.spirit >= spiritFull) {
      this.spirit -= spiritFull
      this.stored++
      power = true
    }
    return { gained, power, level }
  }

  /** A wrong answer: back to ×1. Nothing else is taken away. */
  wrong() {
    this.streak = 0
  }

  /** Use one stored power; false when there is none. */
  use(): boolean {
    if (this.stored <= 0) return false
    this.stored--
    return true
  }
}
