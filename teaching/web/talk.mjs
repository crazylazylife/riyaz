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
const SPAN = 800
export class Talk {
  constructor({maxHz = 340} = {}) { Object.assign(this, {maxHz, seen: []}) }
  // guru: the guru is speaking, and some of that may leak back into the microphone, so more is needed.
  push(timeMs, {rms, hz}, guru = false) {
    this.seen.push({timeMs, rms, hz})
    while (timeMs - this.seen[0].timeMs > SPAN) this.seen.shift()
    const low = this.seen.filter(s => s.hz && s.hz < this.maxHz && s.rms > (guru ? .02 : .008)), high = this.seen.filter(s => s.hz >= this.maxHz)
    if (low.length < this.seen.length * (guru ? .5 : .35) || low.length < 6 || high.length > low.length) return false
    const pitch = low.map(s => 1200 * Math.log2(s.hz)).sort((a, b) => a - b), at = q => pitch[Math.floor(q * (pitch.length - 1))]
    return at(.9) - at(.1) > 70 // a drone or a hum stays on one pitch, talking does not
  }
  clear() { this.seen = [] }
}
// Has the learner finished asking?
export class Question {
  constructor({quietMs = 1200, waitMs = 7000, maxMs = 14000, started = false} = {}) { Object.assign(this, {quietMs, waitMs, maxMs, started, peak: 0, from: null, last: null}) }
  push(timeMs, {rms, hz}) {
    this.from ??= timeMs; this.last ??= timeMs
    if (hz && rms > .008) this.started = true
    this.peak = Math.max(this.peak * .995, rms)
    if (rms > Math.max(.006, this.peak * .15)) this.last = timeMs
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
