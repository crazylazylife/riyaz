// A second, echo-cancelled microphone for the learner's words. The first one must stay unprocessed so that flute pitch stays true.
// Silero, a small open model, finds speech here in the tab. Sound is held in memory for a moment only,
// and a clip is handed over only when someone has spoken.
import {Question, Talk, voice, wav} from './talk.mjs'
const RATE = 16000, BLOCK = 512 // what the model expects
const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(${BLOCK}); this.n = 0 }
  process([[x]]) { if (x) for (const v of x) { this.block[this.n++] = v; if (this.n === ${BLOCK}) { this.port.postMessage(this.block); this.n = 0 } } return true }
})`
const BEFORE = 1300 // ms kept from before speech was noticed, so that the first words are not lost
let stream, ctx, blocks = [], talk, taking, opening = 0, live = false, model
export const isOpen = () => live
let wentOn = true
export const keptTalking = () => wentOn // did the last clip go on after the guru fell silent?
export const ownVoice = () => talk?.learn()

async function silero() {
  const ort = await import('./ort/ort.wasm.min.mjs')
  ort.env.wasm.wasmPaths = new URL('./ort/', import.meta.url).href
  ort.env.wasm.numThreads = 1
  return {ort, session: await ort.InferenceSession.create(new URL('./ear/silero_vad_v5.onnx', import.meta.url).href), sr: new ort.Tensor('int64', BigInt64Array.of(16000n))}
}
export async function open({maxHz, onTalk = () => {}, guru = () => 0}) {
  close()
  const mine = ++opening
  model ??= silero().catch(e => { console.warn('Voice detector unavailable, using pitch only.', e); return null })
  const media = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: false}})
  const ear = await model
  if (mine !== opening) return media.getTracks().forEach(t => t.stop())
  stream = media; ctx = new AudioContext({sampleRate: RATE}); talk ??= new Talk(); talk.maxHz = maxHz ?? talk.maxHz; talk.clear() // it keeps what it knows about this room
  const url = URL.createObjectURL(new Blob([TAP], {type: 'text/javascript'}))
  try { await ctx.audioWorklet.addModule(url) } finally { URL.revokeObjectURL(url) }
  if (mine !== opening) return
  const tap = new AudioWorkletNode(ctx, 'tap', {numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit'})
  const from = performance.now()
  let count = 0, skew = 0, state = ear && new ear.ort.Tensor('float32', new Float32Array(256), [2, 1, 128]), queue = Promise.resolve()
  tap.port.onmessage = ({data}) => {
    // Times come from the sound itself: camera work can hold messages up and deliver them in a bunch.
    const heardAt = from + ++count * BLOCK / RATE * 1000, late = performance.now() - heardAt
    skew = count === 1 ? late : Math.min(skew + .05, late)
    const now = heardAt + skew, out = guru()
    queue = queue.then(async () => {
      if (mine !== opening) return
      const heard = voice(data, RATE)
      if (ear) {
        const result = await ear.session.run({input: new ear.ort.Tensor('float32', data, [1, BLOCK]), state, sr: ear.sr})
        state = result.stateN; heard.p = result.output.data[0]
      } else heard.p = heard.hz && heard.rms > .008 ? .9 : 0
      if (mine === opening) hear(now, data, heard, onTalk, out)
    }).catch(e => console.warn('Listening stopped for one moment.', e))
  }
  ctx.createMediaStreamSource(media).connect(tap)
  await ctx.resume()
  live = mine === opening
}
function hear(now, data, heard, onTalk, guru) {
  blocks.push({now, data})
  if (taking) { const end = taking.question.push(now, heard); if (end) finish(end) } else {
    while (now - blocks[0].now > BEFORE) blocks.shift()
    if (talk.push(now, heard, guru)) {
      if (guru) blocks = blocks.filter(b => now - b.now < 800) // before that it was mostly the guru
      talk.clear(); onTalk()
    }
  }
}
export function close() {
  opening++; live = false; cancel()
  stream?.getTracks().forEach(t => t.stop()); ctx?.close()
  stream = ctx = null; blocks = []
}
// Collects what is being said. Gives a WAV clip, or null when nothing was said.
export function take({started = false} = {}) {
  const before = started ? blocks : [] // the words that made us notice
  cancel()
  blocks = before
  return new Promise(resolve => { taking = {resolve, question: new Question({started})} })
}
export function cancel() { const t = taking; taking = null; blocks = []; t?.resolve(null) }
function finish(end) {
  const {resolve, question} = taking, mine = blocks
  wentOn = question.after >= 4
  taking = null; blocks = []; talk.clear()
  if (end === 'nothing') return resolve(null)
  const all = new Float32Array(mine.length * BLOCK)
  mine.forEach((b, i) => all.set(b.data, i * BLOCK))
  resolve(new Blob([wav(all)], {type: 'audio/wav'}))
}
addEventListener('pagehide', close)
