// Grades one attempt at one note: push(frame) → null | {pass, pitchHz, holdMs}.
export const RULES = {toleranceCents: 35, inTune: 0.8, attackMs: 200, gapMs: 350, blipMs: 300, waitMs: 8000, extraMs: 2500, leadMs: 3000}
const cents = (a, b) => 1200 * Math.log2(a / b)
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

export class Attempt {
  // previousHz: in a phrase, the last note may still be sounding. Ignore it briefly.
  constructor(target, {previousHz = null} = {}) {
    Object.assign(this, {target, previousHz, start: null})
    this.clear()
  }
  clear() { this.samples = []; this.onset = null; this.lastVoiced = null }

  push({timeMs, pitchHz}) {
    if (this.start === null || timeMs < this.start || timeMs < (this.now ?? 0)) { this.start = timeMs; this.clear() }
    this.now = timeMs
    if (pitchHz && this.previousHz && this.onset === null && timeMs - this.start < RULES.leadMs &&
      Math.abs(cents(pitchHz, this.previousHz)) < 50) return null
    if (pitchHz) {
      this.onset ??= timeMs
      this.lastVoiced = timeMs
    }
    if (this.onset === null) return timeMs - this.start >= RULES.waitMs ? {pass: false, pitchHz: null, holdMs: 0} : null
    if (timeMs - this.onset >= RULES.attackMs) this.samples.push({t: timeMs, hz: pitchHz || null})

    const {holdMs, hz} = this.target
    const from = this.samples.findLastIndex(s => timeMs - s.t >= holdMs)
    if (pitchHz && from >= 0) {
      const recent = this.samples.slice(from), voiced = recent.filter(s => s.hz)
      const good = voiced.filter(s => Math.abs(cents(s.hz, hz)) <= RULES.toleranceCents)
      const middle = voiced.length && median(voiced.map(s => s.hz))
      if (good.length / recent.length >= RULES.inTune && Math.abs(cents(middle, hz)) <= RULES.toleranceCents)
        return this.result(true, middle, timeMs - recent[0].t)
    }
    const ended = timeMs - this.lastVoiced > RULES.gapMs
    const voicedMs = this.lastVoiced - this.onset
    if (ended && voicedMs < RULES.blipMs) { this.clear(); return null } // a knock or a click, keep waiting
    if (ended || timeMs - this.onset > holdMs + RULES.extraMs) {
      const voiced = this.samples.filter(s => s.hz)
      if (!voiced.length) { this.clear(); return null }
      return this.result(false, median(voiced.map(s => s.hz)), Math.max(0, this.lastVoiced - this.onset - RULES.attackMs))
    }
    return null
  }
  result(pass, hz, holdMs) { return {pass, pitchHz: Number(hz.toFixed(2)), holdMs: Math.round(holdMs)} }
}

export const toAttempt = ({lessonId, instrument, locale, target}, {pass, pitchHz, holdMs}, attemptId) => ({
  version: 1, type: 'attempt', attemptId, lessonId, instrument, locale, target,
  // Finger estimates are not verified, so the coach never receives them.
  observation: {pitchHz, holdMs, holes: instrument === 'bansuri' ? '??????' : null, visionVerified: false},
  allowedActions: pass ? ['advance'] : ['retry', 'replay', 'slow_down']
})
