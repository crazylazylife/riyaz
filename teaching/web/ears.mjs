// A second, echo-cancelled microphone for the learner's words. The first one must stay unprocessed so that flute pitch stays true.
// Silero, a small open model, finds speech here in the tab. Sound is held in memory for a moment only,
// and a clip is handed over only when someone has spoken.
import {Question, Talk, voice, wav} from './talk.mjs'
import {log, warn} from './log.mjs'
import {tap} from './tap.mjs'
const RATE = 16000, BLOCK = 512 // what the model expects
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
  model ??= silero().catch(e => { warn('Voice detector unavailable, using pitch only.', e); return null })
  const media = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: false}})
  const ear = await model
  if (mine !== opening) return media.getTracks().forEach(t => t.stop())
  stream = media; ctx = new AudioContext({sampleRate: RATE}); talk ??= new Talk(); talk.maxHz = maxHz ?? talk.maxHz; talk.clear() // it keeps what it knows about this room
  let state = ear && new ear.ort.Tensor('float32', new Float32Array(256), [2, 1, 128]), queue = Promise.resolve()
  await tap(ctx, ctx.createMediaStreamSource(media), BLOCK, (data, now) => {
    const out = guru()
    queue = queue.then(async () => {
      if (mine !== opening) return
      const heard = voice(data, RATE)
      if (ear) {
        const result = await ear.session.run({input: new ear.ort.Tensor('float32', data, [1, BLOCK]), state, sr: ear.sr})
        state = result.stateN; heard.p = result.output.data[0]
      } else heard.p = heard.hz && heard.rms > .008 ? .9 : 0
      if (mine === opening) hear(now, data, heard, onTalk, out)
    }).catch(e => warn('Listening stopped for one moment.', e))
  })
  if (mine !== opening) return
  await ctx.resume()
  live = mine === opening
  log('listening for speech', {live, detector: !!ear, maxHz: Math.round(talk.maxHz)})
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
