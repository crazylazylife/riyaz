// Did the breath become a sound? The camera cannot see the air meet the edge, so the microphone answers that.
// This only separates silence, airy hiss and a clear tone. Grading notes stays with the main app.
export function hear(x, rate) {
  let power = 0
  for (const a of x) power += a * a
  if (power / x.length < 0.00003) return {kind: 'silence', hz: null}
  let prev = 0, older = 0
  for (let lag = Math.floor(rate / 2200) - 1; lag <= Math.ceil(rate / 120) + 1; lag++) {
    let diff = 0, sum = 0
    for (let i = 0; i < x.length - lag; i += 2) { const a = x[i], b = x[i + lag]; diff += (a - b) ** 2; sum += a * a + b * b }
    const r = 1 - diff / (sum || 1)
    if (older > 0 && prev > .86 && prev > older && prev >= r) return {kind: 'tone', hz: rate / (lag - 1 + (older - r) / (2 * (older - 2 * prev + r)))}
    older = prev; prev = r
  }
  return {kind: 'air', hz: null}
}
// Counts separate plucks of one string, or waits until the string is in tune (a small `cents`).
export class Rings {
  constructor({count = 1, hz, cents = 70, holdMs = 500}) { Object.assign(this, {count, hz, cents, holdMs, done: 0, run: [], recent: [], armed: true, rms: 0}) }
  push(timeMs, {kind, hz, rms = 0}) {
    const off = kind === 'tone' ? 1200 * Math.log2(hz / this.hz) : null, right = off !== null && Math.abs(off) <= this.cents
    this.recent.push({timeMs, off})
    while (timeMs - this.recent[0].timeMs > 3000) this.recent.shift()
    if (rms > this.rms * 1.6 && rms > .01) { this.armed = true; this.run = [] } // plucked again while the string still rang
    this.rms = rms
    if (off === null && timeMs - (this.run.at(-1)?.timeMs ?? -Infinity) > 200) { this.armed = true; this.run = [] }
    if (off !== null && !right) this.run = []
    if (right) this.run.push({timeMs})
    if (this.armed && this.run.length > 3 && timeMs - this.run[0].timeMs >= this.holdMs) { this.done++; this.armed = false }
    return this.finished
  }
  get held() { return this.armed && this.run.length ? Math.min(1, (this.run.at(-1).timeMs - this.run[0].timeMs) / this.holdMs) : 0 }
  get finished() { return this.done >= this.count }
  advice(timeMs) {
    if (this.recent.length < 10 || timeMs - this.recent[0].timeMs < 2500) return null
    const heard = this.recent.map(r => r.off).filter(o => o !== null).sort((a, b) => a - b), off = heard[heard.length >> 1]
    if (heard.length < this.recent.length * .15) return {key: 'pluck'}
    return Math.abs(off) > 350 ? {key: 'string'} : off < -this.cents ? {key: 'tuneLow'} : off > this.cents ? {key: 'tuneHigh'} : {key: 'pluck'}
  }
}
const cents = (a, b) => Math.abs(1200 * Math.log2(a / b))

// Counts long, steady tones. saHz sets the range, so talking or humming low does not count as the flute.
export class Breaths {
  constructor({count = 1, holdMs = 1000, saHz}) { Object.assign(this, {count, holdMs, saHz, done: 0, run: [], recent: [], armed: true, quiet: null}) }
  push(timeMs, {kind, hz}) {
    const flute = kind === 'tone' && hz > this.saHz * .6
    this.recent.push({timeMs, kind: flute ? (hz > this.saHz * 2.3 ? 'high' : 'tone') : kind === 'tone' ? 'silence' : kind})
    while (timeMs - this.recent[0].timeMs > 3000) this.recent.shift()
    if (!flute) {
      this.quiet ??= timeMs
      if (timeMs - this.quiet > 250) { this.armed = true; this.run = [] }
      return this.finished
    }
    this.quiet = null
    const steady = this.run.length ? [...this.run].map(r => r.hz).sort((a, b) => a - b)[this.run.length >> 1] : hz
    if (cents(hz, steady) > 80) this.run = []
    this.run.push({timeMs, hz})
    if (this.armed && hz <= this.saHz * 2.3 && timeMs - this.run[0].timeMs >= this.holdMs) { this.done++; this.armed = false }
    return this.finished
  }
  get held() { return this.armed && this.run.length ? Math.min(1, (this.run.at(-1).timeMs - this.run[0].timeMs) / this.holdMs) : 0 }
  get finished() { return this.done >= this.count }
  advice(timeMs) {
    const r = this.recent
    if (r.length < 10 || timeMs - r[0].timeMs < 2500) return null
    const share = k => r.filter(s => s.kind === k).length / r.length
    if (share('high') > .3) return {key: 'hard'}
    if (share('air') > .3) return {key: 'air'}
    if (share('tone') > .3) return {key: 'unsteady'}
    return {key: 'silence'}
  }
}
