// Fragile cargo (for the delivery missions): hard slams spoil it. 0..100. Pure logic.
export const slamLimit = 0.5
export const slamLoss = 15

export const cargoLoss = (slam: number) => (slam > slamLimit ? slam * slamLoss : 0)

export class Cargo {
  value = 100

  reset() {
    this.value = 100
  }

  /** A slam of 0..1 from the vessel; returns the points lost. */
  hit(slam: number) {
    const lost = Math.min(this.value, cargoLoss(slam))
    this.value -= lost
    return lost
  }
}
