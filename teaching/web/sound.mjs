import {log, warn} from './log.mjs'
import {tap} from './tap.mjs'
// Reference notes are made in the browser, so practice costs no credits. Voice comes from the server.
let ctx
const context = () => { ctx ??= new AudioContext(); ctx.resume(); return ctx }
export const unlock = context
let voice = null, notes = []
export const isSpeaking = () => !!voice && !voice.paused
export const isPlaying = () => notes.length > 0
let sounding = null
export const playingHz = () => isPlaying() ? sounding : null
let master, meter, wave
// Calls back with every block the guru sends to the loudspeaker.
let listener = null
export const SIZE = 2048
export const onGuru = fn => { listener = fn; bus(context()); return ctx.sampleRate }
const bus = c => {
  if (!master) {
    master = c.createGain(); meter = c.createAnalyser(); meter.fftSize = 4096; wave = new Float32Array(4096)
    master.connect(meter).connect(c.destination)
    tap(c, master, SIZE, (x, t) => listener?.(x, t)).catch(e => warn('Notes over the guru may be missed.', e))
  }
  return master
}
// How loud the guru is right now, voice and notes together. Whatever the microphone hears of this is not the learner.
export function level() {
  if (!meter || !(isSpeaking() || isPlaying())) return 0
  meter.getFloatTimeDomainData(wave)
  return Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length)
}
// Someone is talking: the voice stops where it is and notes go quiet, until we know whether it was meant for the guru.
export function lower(to = .12) { voice?.pause(); if (master) master.gain.setTargetAtTime(to, ctx.currentTime, .03) }
// It goes on from just before the word it stopped in.
export function raise() { if (voice?.paused) { if (voice.currentTime > .5) voice.currentTime -= .5; voice.play().catch(() => {}) } if (master) master.gain.setTargetAtTime(1, ctx.currentTime, .03) }

export function hush() {
  if (voice) { voice.pause(); voice.done(); voice = null }
  notes.forEach(n => { try { n.stop() } catch {} })
  notes = []
}
// Resolves true if the line was heard, false if speech is unavailable.
export function speak(url) {
  hush()
  if (!url) return Promise.resolve(false)
  return new Promise(resolve => {
    const a = new Audio(url), c = context(), source = c.createMediaElementSource(a)
    source.connect(bus(c))
    const from = performance.now(), since = () => Math.round(performance.now() - from)
    a.onplaying = () => { a.onplaying = null; log('voice starts', {waitedMs: since()}) }
    a.done = () => { log(a.ended ? 'voice ends' : 'voice cut', {ms: since(), at: Number(a.currentTime.toFixed(1)), of: Number((a.duration || 0).toFixed(1))}); source.disconnect(); resolve(true) }
    a.onended = () => { if (voice === a) voice = null; a.done() }
    a.onerror = () => { log('voice failed', {ms: since(), code: a.error?.code}); if (voice === a) voice = null; resolve(false) }
    voice = a
    a.play().catch(e => { if (e.name !== 'AbortError') resolve(false) }) // paused while someone talks is not a failure
  })
}
function flute(c, hz, at, seconds) {
  const out = c.createGain()
  out.gain.setValueAtTime(0, at)
  out.gain.linearRampToValueAtTime(0.28, at + 0.09)
  out.gain.setValueAtTime(0.28, at + seconds - 0.12)
  out.gain.linearRampToValueAtTime(0, at + seconds)
  out.connect(bus(c))
  for (const [multiple, level] of [[1, 1], [2, 0.22], [3, 0.07]]) {
    const o = c.createOscillator(), g = c.createGain()
    o.frequency.value = hz * multiple
    g.gain.value = level
    o.connect(g).connect(out)
    o.start(at); o.stop(at + seconds)
    notes.push(o)
  }
}
function pluck(c, hz, at, seconds) {
  // Karplus-Strong string, rendered at a rate that keeps the loop length whole, so it stays in tune.
  const period = Math.round(c.sampleRate / hz - 0.5), rate = hz * (period + 0.5)
  const data = new Float32Array(Math.ceil(rate * seconds))
  for (let i = 0; i < period; i++) data[i] = Math.random() * 2 - 1
  for (let i = period + 1; i < data.length; i++) data[i] = 0.498 * (data[i - period] + data[i - period - 1])
  const fade = Math.floor(rate * 0.05)
  for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade
  const buffer = c.createBuffer(1, data.length, Math.min(96000, Math.max(8000, rate)))
  buffer.copyToChannel(data, 0)
  const s = c.createBufferSource(), g = c.createGain()
  s.buffer = buffer; g.gain.value = 0.5
  s.connect(g).connect(bus(c))
  s.start(at)
  notes.push(s)
}
export function playNotes(instrument, sequence, onNote = () => {}) {
  hush()
  log('guru plays', {notes: sequence.length, hz: Math.round(sequence[0].hz)})
  sounding = sequence[0].hz
  const c = context(), make = instrument === 'guitar' ? pluck : flute
  let at = c.currentTime + 0.05
  const mine = sequence.map(({hz, seconds}, i) => {
    make(c, hz, at, seconds)
    const wait = (at - c.currentTime) * 1000
    at += seconds + 0.06
    return setTimeout(() => { sounding = hz; onNote(i) }, wait)
  })
  const batch = notes
  return new Promise(resolve => {
    const end = setTimeout(() => { if (notes === batch) notes = []; resolve(true) }, (at - c.currentTime) * 1000 + 150)
    batch[0].addEventListener('ended', () => { if (notes !== batch) { mine.forEach(clearTimeout); clearTimeout(end); resolve(false) } })
  })
}
