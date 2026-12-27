// Grades one attempt at one note: push({timeMs, pitchHz, rms}) → null | {pass, pitchHz, holdMs}.
// A breathy moment has no clear pitch, but while it is about as loud as the note was, the note has not ended.
export const RULES = {toleranceCents: 35, inTune: 0.8, attackMs: 200, gapMs: 350, blipMs: 300, waitMs: 8000, extraMs: 2500, leadMs: 3000, still: 0.4, airMs: 1500}
const cents = (a, b) => 1200 * Math.log2(a / b)
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

export class Attempt {
  // previousHz: in a phrase, the last note may still be sounding. Ignore it briefly.
  // heard: {since, hz, rms}, a note that was already sounding when it was noticed over the guru. It counts from its beginning.
  constructor(target, {previousHz = null, heard = null} = {}) {
    Object.assign(this, {target, previousHz, heard, start: null})
    this.clear()
  }
  clear() { this.samples = []; this.onset = this.lastVoiced = this.lastSound = null; this.loud = 0 }

  push({timeMs, pitchHz, rms = 0}) {
    if (this.start === null || timeMs < this.start || timeMs < (this.now ?? 0)) { this.start = timeMs; this.clear() }
    if (this.heard) {
      const {since, hz, rms: loud = 0} = this.heard
      this.heard = null
      if (since < timeMs && timeMs - since < 5000) {
        this.start = this.onset = since; this.lastVoiced = this.lastSound = timeMs; this.loud = loud
        for (let t = since + RULES.attackMs; t < timeMs; t += 50) this.samples.push({t, hz})
      }
    }
    this.now = timeMs
    if (pitchHz && this.previousHz && this.onset === null && timeMs - this.start < RULES.leadMs &&
      Math.abs(cents(pitchHz, this.previousHz)) < 50) return null
    if (pitchHz) {
      this.onset ??= timeMs
      this.lastVoiced = this.lastSound = timeMs
      this.loud = this.loud ? this.loud * .7 + rms * .3 : rms
    }
    const air = !pitchHz && this.onset !== null && this.loud > 0 && rms > this.loud * RULES.still && timeMs - this.lastVoiced < RULES.airMs
    if (air) this.lastSound = timeMs
    if (this.onset === null) return timeMs - this.start >= RULES.waitMs ? {pass: false, pitchHz: null, holdMs: 0} : null
    if (timeMs - this.onset >= RULES.attackMs) this.samples.push({t: timeMs, hz: pitchHz || null, air})

    const {holdMs, hz} = this.target
    let from = this.samples.findLastIndex(s => timeMs - s.t >= holdMs)
    if (from < 0 && this.samples.length && timeMs - this.onset >= holdMs) from = 0 // the attack is not judged for pitch, but it is part of the note
    if (pitchHz && from >= 0) {
      const recent = this.samples.slice(from), voiced = recent.filter(s => s.hz)
      const good = voiced.filter(s => Math.abs(cents(s.hz, hz)) <= RULES.toleranceCents)
      const middle = voiced.length && median(voiced.map(s => s.hz))
      if (good.length / recent.filter(s => !s.air).length >= RULES.inTune && voiced.length >= recent.length / 2 && Math.abs(cents(middle, hz)) <= RULES.toleranceCents)
        return this.result(true, middle, from ? timeMs - recent[0].t : timeMs - this.onset)
    }
    const ended = timeMs - this.lastSound > RULES.gapMs
    const voicedMs = this.lastVoiced - this.onset
    if (ended && voicedMs < RULES.blipMs) { this.clear(); return null } // a knock or a click, keep waiting
    if (ended || timeMs - this.onset > holdMs + RULES.extraMs) {
      const voiced = this.samples.filter(s => s.hz)
      if (!voiced.length) { this.clear(); return null }
      return this.result(false, median(voiced.map(s => s.hz)), voicedMs)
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
