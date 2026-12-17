// Short synthesized sound cues for the game's own events. Pure data: the audio
// mixer turns each note into an oscillator, so the table can be tested without
// a sound device.

export type CueName = 'checkpoint' | 'complete' | 'fail' | 'warn' | 'horn' | 'ui' | 'wrong' | 'rumble' | 'bump'

export interface Note {
  wave: OscillatorType
  /** Start and end frequency in Hz (a glide when they differ). */
  from: number
  to: number
  /** Seconds after the cue starts. */
  at: number
  length: number
  gain: number
  /** Optional low-pass cutoff in Hz. */
  lowpass?: number
}

export const cues: Record<CueName, Note[]> = {
  checkpoint: [{ wave: 'sine', from: 880, to: 1320, at: 0, length: 0.25, gain: 0.22 }],
  // C major arpeggio: C5, E5, G5.
  complete: [
    { wave: 'triangle', from: 523.25, to: 523.25, at: 0, length: 0.32, gain: 0.2 },
    { wave: 'triangle', from: 659.25, to: 659.25, at: 0.16, length: 0.32, gain: 0.2 },
    { wave: 'triangle', from: 783.99, to: 783.99, at: 0.32, length: 0.6, gain: 0.22 },
  ],
  fail: [{ wave: 'sawtooth', from: 220, to: 110, at: 0, length: 0.9, gain: 0.2, lowpass: 700 }],
  // A quiet, short step down: "not yet", not a failure.
  wrong: [{ wave: 'sine', from: 330, to: 247, at: 0, length: 0.32, gain: 0.1, lowpass: 900 }],
  warn: [
    { wave: 'square', from: 1000, to: 1000, at: 0, length: 0.1, gain: 0.08, lowpass: 2400 },
    { wave: 'square', from: 1000, to: 1000, at: 0.2, length: 0.1, gain: 0.08, lowpass: 2400 },
  ],
  // A low swell building up: the big wave warning.
  rumble: [{ wave: 'sawtooth', from: 70, to: 110, at: 0, length: 1.1, gain: 0.26, lowpass: 380 }],
  bump: [{ wave: 'sawtooth', from: 150, to: 55, at: 0, length: 0.35, gain: 0.3, lowpass: 500 }],
  horn: [
    { wave: 'sawtooth', from: 110, to: 110, at: 0, length: 1.2, gain: 0.3, lowpass: 900 },
    { wave: 'sawtooth', from: 138.6, to: 138.6, at: 0, length: 1.2, gain: 0.3, lowpass: 900 },
  ],
  // A 4 ms click, softened by the envelope.
  ui: [{ wave: 'sine', from: 1800, to: 1200, at: 0, length: 0.004, gain: 0.1 }],
}

/** Warnings repeat at most this often (seconds). */
export const warnGap = 4

export function cueDuration(name: CueName) {
  return Math.max(...cues[name].map((n) => n.at + n.length))
}

/** Rate limiter for repeating cues; returns true when the cue may play now. */
export class CueGate {
  private last = new Map<CueName, number>()
  private readonly gaps: Partial<Record<CueName, number>>
  constructor(gaps: Partial<Record<CueName, number>> = { warn: warnGap, ui: 0.03 }) {
    this.gaps = gaps
  }
  allow(name: CueName, now: number) {
    const gap = this.gaps[name] ?? 0
    const last = this.last.get(name)
    if (last !== undefined && now - last < gap) return false
    this.last.set(name, now)
    return true
  }
}
