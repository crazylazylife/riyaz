// A second, echo-cancelled microphone for spoken doubts. The first one must stay unprocessed so that flute pitch stays true.
// Sound is held in memory for a moment only. A clip leaves this tab when the learner asks something, and at no other time.
import {Question, Talk, voice, wav} from './talk.mjs'
const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(2048); this.n = 0 }
  process([[x]]) { if (x) for (const v of x) { this.block[this.n++] = v; if (this.n === 2048) { this.port.postMessage(this.block); this.n = 0 } } return true }
})`
const BEFORE = 1600 // ms kept from before speech was noticed, so that the first words are not lost
let stream, ctx, blocks = [], talk, taking, opening = 0
export const isOpen = () => !!stream
export async function open({maxHz, onTalk = () => {}, guru = () => false}) {
  close()
  const mine = ++opening
  const media = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: false}})
  if (mine !== opening) return media.getTracks().forEach(t => t.stop())
  stream = media; ctx = new AudioContext(); talk = new Talk({maxHz})
  const url = URL.createObjectURL(new Blob([TAP], {type: 'text/javascript'}))
  try { await ctx.audioWorklet.addModule(url) } finally { URL.revokeObjectURL(url) }
  if (mine !== opening) return
  const tap = new AudioWorkletNode(ctx, 'tap', {numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit'})
  tap.port.onmessage = ({data}) => {
    const now = performance.now(), heard = voice(data, ctx?.sampleRate || 48000)
    blocks.push({now, data})
    if (taking) { const end = taking.question.push(now, heard); if (end) finish(end) } else {
      while (now - blocks[0].now > BEFORE) blocks.shift()
      if (talk.push(now, heard, guru())) { talk.clear(); onTalk() }
    }
  }
  ctx.createMediaStreamSource(media).connect(tap)
  await ctx.resume()
}
export function close() {
  opening++; cancel()
  stream?.getTracks().forEach(t => t.stop()); ctx?.close()
  stream = ctx = null; blocks = []
}
// Collects one question. Gives a WAV clip, or null when nothing was said.
export function take({started = false} = {}) {
  const before = started ? blocks : [] // the words that made us notice
  cancel()
  blocks = before
  return new Promise(resolve => { taking = {resolve, question: new Question({started})} })
}
export function cancel() { const t = taking; taking = null; blocks = []; t?.resolve(null) }
async function finish(end) {
  const {resolve} = taking, rate = ctx.sampleRate, mine = blocks
  taking = null; blocks = []; talk.clear()
  if (end === 'nothing') return resolve(null)
  try {
    const length = mine.reduce((n, b) => n + b.data.length, 0), off = new OfflineAudioContext(1, Math.ceil(length * 16000 / rate), 16000), buffer = off.createBuffer(1, length, rate)
    mine.reduce((at, b) => { buffer.copyToChannel(b.data, 0, at); return at + b.data.length }, 0)
    const source = off.createBufferSource()
    source.buffer = buffer; source.connect(off.destination); source.start()
    resolve(new Blob([wav((await off.startRendering()).getChannelData(0))], {type: 'audio/wav'}))
  } catch { resolve(null) }
}
addEventListener('pagehide', close)
