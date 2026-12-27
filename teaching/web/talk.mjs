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
  // none with headphones to a lot with loudspeakers. Every second of the guru's sound measures it again, whether or not the echo
  // sounds like speech: a browser that removes the echo well leaves almost nothing. The lowest of the last few counts, because the
  // learner may have been talking in one of them. In the very first second only silence can be interrupted.
  push(timeMs, {p, rms, hz}, guru = 0) {
    this.loud.push({timeMs, guru})
    while (timeMs - this.loud[0].timeMs > 350) this.loud.shift() // sound takes a moment to come back
    const out = Math.max(...this.loud.map(l => l.guru))
    this.seen.push({timeMs, p, rms, hz, out})
    if (guru > .02) {
      this.ratios.push(rms / out)
      if (this.ratios.length >= 30) { this.past = [...this.past, this.ratios.sort((a, b) => a - b)[27]].slice(-4); this.ratios = []; this.floor *= .8 }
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
// How much of each frequency there is, 0 to rate / 2. x is a power of two long.
export function spectrum(x) {
  const n = x.length, re = new Float64Array(n), im = new Float64Array(n), bits = Math.log2(n)
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= (i >> b & 1) << (bits - 1 - b); re[r] = x[i] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)) }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2, c = Math.cos(2 * Math.PI / size), s = -Math.sin(2 * Math.PI / size)
    for (let at = 0; at < n; at += size) for (let k = 0, u = 1, v = 0; k < half; k++) {
      const i = at + k, j = i + half, a = re[j] * u - im[j] * v, b = re[j] * v + im[j] * u
      re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b;
      [u, v] = [u * c - v * s, u * s + v * c]
    }
  }
  return Float32Array.from({length: n / 2}, (_, i) => Math.hypot(re[i], im[i]) * 4 / n)
}
// Is the learner playing while the guru talks or plays? We know exactly what the guru sends to the loudspeaker, so each frequency in the
// unprocessed microphone is compared with it. A held pitch that is much stronger there than the guru could have made it is the learner's.
export class Join {
  constructor({low, high, rate, size = 4096, spanMs = 170}) { Object.assign(this, {low, high, spanMs, step: rate / size, guru: [], shares: [], run: [], missed: 0, own: [], rest: 0}) }
  out(timeMs, amps) { this.guru.push({timeMs, amps}); while (timeMs - this.guru[0].timeMs > 500) this.guru.shift() }
  // The most the guru has just made near this frequency. The echo comes a little later than the sound.
  made(bin) { let most = 0; for (const {amps} of this.guru) for (let i = bin - 2; i <= bin + 2; i++) most = Math.max(most, amps[i] || 0); return most }
  measure(amps) {
    const from = Math.round(250 / this.step), to = Math.round(2500 / this.step), heard = []
    let top = 0
    for (let i = from; i < to; i += 5) { const g = this.made(i); top = Math.max(top, g); heard.push([g, amps[i]]) }
    if (top < .003) return false
    const r = heard.filter(([g]) => g > top * .25).map(([g, a]) => a / g).sort((a, b) => a - b)
    this.shares.push(r[Math.floor(r.length * .75)]); if (this.shares.length > 60) this.shares.shift()
    return true
  }
  get share() { return [...this.shares].sort((a, b) => a - b)[Math.floor(this.shares.length * .75)] ?? 0 } // of the guru's sound that comes back
  // note: the pitch the guru is playing, or null while it talks. Gives {hz, since, sure} once the learner has held a note.
  // sure: so much louder than the guru's echo that it needs no second look.
  push(timeMs, amps, note = null) {
    if (note !== this.note) { this.note = note; this.own = [] }
    while (this.guru.length && timeMs - this.guru[0].timeMs > 500) this.guru.shift()
    if (this.measure(amps) && this.shares.length < 5) return null // the first moments of the guru's sound tell how loud its echo is
    const first = Math.ceil(this.low / this.step), last = Math.floor(this.high / this.step)
    let at = first
    for (let i = first; i <= last; i++) if (amps[i] > amps[at]) at = i
    const lower = Math.round(at / 2)
    if (lower >= first) for (let i = lower - 1; i <= lower + 1; i++) if (amps[i] > amps[at] * .2 && amps[i] >= amps[i - 1] && amps[i] >= amps[i + 1]) { at = i; break }
    const [l, m, h] = [amps[at - 1], amps[at], amps[at + 1]].map(v => Math.log(v + 1e-9)), hz = (at + (l - h) / (2 * (l - 2 * m + h) || 1)) * this.step
    const around = []
    for (let i = Math.round(50 / this.step); i <= 220 / this.step; i++) around.push(amps[at - i] || 0, amps[at + i] || 0)
    const quiet = around.sort((a, b) => a - b)[around.length >> 1], made = this.made(at), same = note && Math.abs(1200 * Math.log2(hz / note)) < 70
    let limit = 4 * this.share * made
    if (same) { // on the same pitch the learner must be clearly louder than this very note has been so far
      const now = Math.max(...this.guru.slice(-7).map(g => Math.max(g.amps[at], g.amps[at + 1], g.amps[at - 1])).slice(0, 1), 0), steady = this.guru.length > 6 && now > made * .7
      if (!steady) { this.run = []; return null }
      this.own.push(amps[at] / made); if (this.own.length > 40) this.own.shift()
      if (this.own.length < 5) return null
      limit = 1.8 * Math.min(...this.own) * made
    }
    // A note that has been judged already may still be sounding. Only a new, louder start counts, or the same note after a gap.
    if (this.ringing) {
      const r = this.ringing, same = Math.abs(1200 * Math.log2(hz / r.hz)) < 100 && amps[at] > .002
      if (!same) { if (++r.gone >= 3) this.ringing = null } else if (amps[at] > 1.6 * r.amp) this.ringing = null
      else { r.amp = Math.min(r.amp, amps[at]); r.gone = 0 }
      if (this.ringing) { this.run = []; return null }
    }
    const mine = amps[at] > Math.max(.002, limit) && amps[at] > quiet * 10, near = mine && this.run.length && Math.abs(1200 * Math.log2(hz / this.run[0].hz)) < 45
    if (!near && this.run.length && ++this.missed <= 2) return null // the guru's words cover the note for a moment
    if (!near) this.run = []
    this.missed = 0
    if (!mine) return null
    this.run.push({timeMs, hz, amp: amps[at]})
    if (this.run.length < 4 || timeMs - this.run[0].timeMs < this.spanMs || timeMs < this.rest) return null
    return {hz, since: this.run[0].timeMs - 60, sure: !same && amps[at] > 2 * limit}
  }
  wrong(timeMs) { this.rest = timeMs + 600; this.run = [] } // it stopped together with the guru
  judged(hz) { this.ringing = {hz, amp: Infinity, gone: 0} }
  clear() { this.run = []; this.own = []; this.guru = [] }
}
// Has the learner finished speaking?
export class Question {
  constructor({quietMs = 750, waitMs = 7000, maxMs = 14000, started = false} = {}) { Object.assign(this, {quietMs, waitMs, maxMs, started, from: null, last: null, after: 0}) }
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
