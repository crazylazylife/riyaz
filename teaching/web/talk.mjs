// Is someone talking to the guru? Speech is told from the flute by its low, moving pitch. Pure functions, tested without a microphone.
export function voice(x, rate) {
  let power = 0
  for (const a of x) power += a * a
  const rms = Math.sqrt(power / x.length)
  if (rms < .004) return {rms, hz: null}
  const first = Math.floor(rate / 1600), last = Math.min(Math.ceil(rate / 75), x.length >> 1), r = new Float32Array(last + 2)
  let top = 0
  for (let lag = first; lag <= last; lag++) {
    let diff = 0, sum = 0
    for (let i = 0; i < x.length - last; i += 2) { const a = x[i], b = x[i + lag]; diff += (a - b) ** 2; sum += a * a + b * b }
    r[lag] = 1 - diff / (sum || 1)
  }
  for (let lag = first + 1; lag < last; lag++) if (r[lag] > r[lag - 1] && r[lag] >= r[lag + 1]) top = Math.max(top, r[lag])
  if (top < .7) return {rms, hz: null}
  // The shortest lag that is nearly the best one, so a flute note is never taken for a voice an octave lower.
  for (let lag = first + 1; lag < last; lag++) if (r[lag] >= top * .9 && r[lag] > r[lag - 1] && r[lag] >= r[lag + 1]) return {rms, hz: rate / lag}
  return {rms, hz: null}
}
const pitches = seen => seen.map(s => 1200 * Math.log2(s.hz)).sort((a, b) => a - b)
// p is how sure the voice model is that this moment is speech. It is sometimes fooled by long low flute notes, humming and drones,
// so a sound that stays on one pitch, or sits up in the flute's range, does not count as talking.
export class Talk {
  constructor({maxHz = 340} = {}) { Object.assign(this, {maxHz, seen: [], loud: [], ratios: [], past: [], floor: 0, last: 0}) }
  // guru: how loud the guru is at this moment, 0 when silent. leak: how much of that reaches the microphone, from
  // none with headphones to a lot with loudspeakers. Every second and a half of the guru's speech measures it again. The lowest of the last
  // few counts, because the learner may have been talking in one of them. Until the first is done, only silence can be interrupted.
  push(timeMs, {p, rms, hz}, guru = 0) {
    this.loud.push({timeMs, guru})
    while (timeMs - this.loud[0].timeMs > 350) this.loud.shift() // sound takes a moment to come back
    const out = Math.max(...this.loud.map(l => l.guru))
    this.seen.push({timeMs, p, rms, hz, out})
    if (guru > .02 && p > .5) {
      this.ratios.push(rms / out)
      if (this.ratios.length >= 45) { this.past = [...this.past, this.ratios.sort((a, b) => a - b)[40]].slice(-4); this.ratios = []; this.floor *= .8 }
    }
    while (timeMs - this.seen[0].timeMs > (out ? 640 : 380)) this.seen.shift()
    if (out && !this.past.length) return false
    const sure = this.seen.filter(s => s.p > .6 && s.rms > Math.max(.005, 1.15 * this.leak * s.out))
    // Nine in ten moments of echo stay below the leak, so seven louder ones in 0.6 s are somebody else.
    if (sure.length < (out ? 7 : 9)) return false
    const sung = sure.filter(s => s.hz), low = sung.filter(s => s.hz < this.maxHz)
    if (sung.length - low.length > sure.length / 2) return false
    const pitch = pitches(low), at = q => pitch[Math.floor(q * (pitch.length - 1))]
    if (low.length >= sure.length * .7 && at(.9) - at(.1) <= 50) return false // one held pitch. Otherwise consonants and breath between the pitches: words
    this.last = Math.max(...sure.map(s => s.out ? s.rms / s.out : 0))
    return true
  }
  get leak() { return Math.max(this.floor, this.past.length ? Math.min(...this.past) : 0) }
  learn() { this.floor = Math.min(2, Math.max(this.floor, this.last)) } // the guru turned out to have interrupted itself
  clear() { this.seen = [] }
}
// Is the learner already playing while the guru talks or plays? Looks for one held pitch in the unprocessed microphone.
// The guru's own note is on the same pitch, so there it must also be clearly louder than the note alone has ever been.
export class Over {
  constructor({low, high, spanMs = 350} = {}) { Object.assign(this, {low, high, spanMs, seen: [], loud: [], own: null, rest: 0, missed: 0}) }
  push(timeMs, {hz, rms}, {out, note = null}) {
    // While the guru's own note swells or fades, and its echo lags behind, nothing can be compared.
    this.loud.push({timeMs, out})
    while (timeMs - this.loud[0].timeMs > 300) this.loud.shift()
    const top = Math.max(...this.loud.map(l => l.out))
    if (note && this.loud.some(l => l.out < top * .8)) { this.seen = []; return null }
    const fits = hz >= this.low && hz <= this.high, near = fits && this.seen.length && Math.abs(1200 * Math.log2(hz / this.seen[0].hz)) < 45
    if (!near && this.seen.length && ++this.missed <= 2) return null // the guru's words cover the note for a moment
    if (!near) this.seen = []
    this.missed = 0
    if (!fits) return null
    this.seen.push({timeMs, hz, share: out ? rms / out : Infinity, rms})
    while (timeMs - this.seen[0].timeMs > this.spanMs * 1.6) this.seen.shift()
    if (this.seen.length < 4 || timeMs - this.seen[0].timeMs < this.spanMs) return null
    const share = this.seen.map(s => s.share).sort((a, b) => a - b)[this.seen.length >> 1]
    if (note && Math.abs(1200 * Math.log2(hz / note)) < 60) {
      const own = this.own
      this.own = Math.min(own ?? share, share)
      if (own === null || share < own * 1.6) return null
    }
    return timeMs < this.rest ? null : {hz, rms: this.seen.at(-1).rms, share}
  }
  // The guru went quiet and the note went with it, so it was the guru's own.
  wrong(timeMs, {share}, note) { if (note) this.own = share; this.rest = timeMs + 2500; this.seen = [] }
  clear() { this.seen = []; this.loud = [] }
}
// Has the learner finished speaking?
export class Question {
  constructor({quietMs = 900, waitMs = 7000, maxMs = 14000, started = false} = {}) { Object.assign(this, {quietMs, waitMs, maxMs, started, from: null, last: null, after: 0}) }
  push(timeMs, {p}) {
    this.from ??= timeMs; this.last ??= timeMs
    if (p > .5) { this.started = true; this.last = timeMs; if (timeMs - this.from > 300) this.after++ } // after: speech that went on once the guru was quiet
    if (!this.started) return timeMs - this.from > this.waitMs ? 'nothing' : null
    return timeMs - this.last > this.quietMs || timeMs - this.from > this.maxMs ? 'done' : null
  }
}
// 16 kHz, one channel, 16 bits: what speech recognition works best with.
export function wav(x, rate = 16000) {
  const out = new DataView(new ArrayBuffer(44 + x.length * 2)), text = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF'); out.setUint32(4, 36 + x.length * 2, true); text(8, 'WAVEfmt '); out.setUint32(16, 16, true)
  out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true)
  text(36, 'data'); out.setUint32(40, x.length * 2, true)
  x.forEach((v, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true))
  return out.buffer
}
