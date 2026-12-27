// Follows the learner through a tune, note by note, at the learner's own speed. It waits for the right note and never judges the rhythm.
// push({timeMs, hz, rms}) → null | 'right' | 'wrong' | 'done'
const RULES = {cents: 50, holdMs: 100, wrongMs: 260, dip: .7, rise: 1.5, longMs: 1400}
const off = (a, b) => Math.abs(1200 * Math.log2(a / b))
export class Follow {
  constructor(notes) { Object.assign(this, {notes, at: 0, missed: new Set(), since: null, wrong: null, fresh: true, loud: 0, low: Infinity, movedAt: null}) }
  get clean() { return this.at - this.missed.size }
  get goal() { return this.notes[this.at] }
  // since when nothing new has happened, for offering help
  idle(timeMs) { return timeMs - (this.movedAt ??= timeMs) }
  push({timeMs, hz, rms = 0}) {
    if (!this.goal) return null
    this.movedAt ??= timeMs
    const last = this.notes[this.at - 1]
    // The same note twice needs a new start: a gap, a dip in the breath, or a new pluck. Holding on for long also counts, so nobody gets stuck.
    if (!this.fresh) {
      this.low = Math.min(this.low, rms)
      if (!hz || rms < this.loud * RULES.dip || rms > this.low * RULES.rise || timeMs - this.movedAt > RULES.longMs) this.fresh = true
    }
    if (!hz) { this.since = this.wrong = null; return null }
    this.loud = Math.max(rms, this.loud * .97)
    if (off(hz, this.goal.hz) <= RULES.cents) {
      this.wrong = null
      if (!this.fresh) return null
      this.since ??= timeMs
      return timeMs - this.since >= RULES.holdMs ? this.next(timeMs) : null
    }
    this.since = null
    if (last && off(hz, last.hz) <= RULES.cents) { this.wrong = null; return null } // the last note is still sounding
    if (!this.wrong || off(hz, this.wrong.hz) > RULES.cents) { this.wrong = {hz, timeMs, told: false}; return null }
    if (this.wrong.told || timeMs - this.wrong.timeMs < RULES.wrongMs) return null
    this.wrong.told = true; this.movedAt = timeMs
    this.missed.add(this.at)
    return 'wrong'
  }
  next(timeMs) {
    const was = this.goal
    this.at++; this.since = this.wrong = null; this.movedAt = timeMs; this.low = Infinity
    this.fresh = !this.goal || off(was.hz, this.goal.hz) > RULES.cents
    return this.goal ? 'right' : 'done'
  }
}
