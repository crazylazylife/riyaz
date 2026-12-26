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
