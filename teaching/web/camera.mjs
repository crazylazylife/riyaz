// Opens the camera and microphone for posture checks. Frames are read in this tab and dropped: nothing is stored or sent.
// Measuring belongs to prototype/vision.mjs. This file only feeds it and draws the learner's mirror.
import {log, warn} from './log.mjs'
import {hear} from './tone.mjs'
import {tap} from './tap.mjs'
import {clearFaces, closing, fingering, onGuitar, placeOnNeck, posture} from './posture.mjs'
import {direct as arrows, strings} from './directions.mjs'

let savedAt = -Infinity
let hands, scan, stream, audio, analyser, samples, video, tools, models, ready, opening = 0
export const canvas = document.createElement('canvas')
canvas.width = 960; canvas.height = 540
// What the learner sees: the camera's own video at its full speed, and over it the marks, redrawn whenever a frame has been measured.
export const picture = document.createElement('div')
picture.className = 'mirror'; picture.append(canvas)
const show = media => { video = Object.assign(document.createElement('video'), {srcObject: media, muted: true, playsInline: true}); picture.replaceChildren(video, canvas); view.clearRect(0, 0, canvas.width, canvas.height) }
const view = canvas.getContext('2d')
const still = document.createElement('canvas'), pixels = still.getContext('2d', {willReadFrequently: true})

export const isOpen = () => !!stream
let onSound = null
export const everyBlock = fn => { onSound = fn } // the unprocessed microphone, block by block
export const hasVideo = () => !!(stream && video)
export const canSee = () => !!(stream && models)
const PICTURE = {width: {ideal: 1280}, height: {ideal: 720}, facingMode: 'user'}
// One request after another: the lesson may want the microphone and the picture at the same moment.
let queue = Promise.resolve()
export const open = options => queue = queue.catch(() => {}).then(() => start(options))
async function start({sight = true} = {}) {
  if (stream && (video || !sight)) return
  if (stream) { // the microphone is already on. The picture joins it, and a note that is sounding is not lost.
    const mine = opening, media = await navigator.mediaDevices.getUserMedia({video: PICTURE})
    if (mine !== opening) return media.getTracks().forEach(t => t.stop())
    media.getTracks().forEach(t => stream.addTrack(t))
    show(media)
    await video.play()
    return loadModels(mine)
  }
  close()
  const mine = ++opening
  const media = await navigator.mediaDevices.getUserMedia({video: sight && PICTURE,
    audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}})
  if (mine !== opening) return media.getTracks().forEach(t => t.stop())
  stream = media
  if (sight) show(media)
  audio = new AudioContext()
  analyser = audio.createAnalyser(); analyser.fftSize = 4096; samples = new Float32Array(4096)
  const mic = audio.createMediaStreamSource(media)
  mic.connect(analyser)
  await Promise.all([video?.play(), audio.resume()])
  tap(audio, mic, 2048, (x, t) => { if (mine === opening) onSound?.(x, t, rate) }).catch(e => mine === opening && warn('Notes over the guru may be missed.', e))
  const rate = audio.sampleRate, used = media.getAudioTracks()[0]?.getSettings?.() || {}
  log('microphone', {rate, echo: used.echoCancellation, noise: used.noiseSuppression, gain: used.autoGainControl, sight})
  if (sight) return loadModels(mine)
}
// Loads the models and looks at one empty picture, which is the slow part of the first frame. Called before a lesson is chosen,
// so that tracking is there as soon as the camera is. No permission is needed for it.
export function prepare() {
  return ready ??= (async () => {
    const from = performance.now(), since = () => Math.round(performance.now() - from)
    tools = await import('./vision/vision.mjs')
    const loaded = await tools.load(), loadedMs = since(), blank = document.createElement('canvas')
    blank.width = 960; blank.height = 540; blank.getContext('2d').fillRect(0, 0, 960, 540)
    for (const m of [loaded.hands, loaded.face, loaded.lips]) m?.detect(blank)
    log('tracking models', {loadedMs, warmMs: since(), lips: !!loaded.lips})
    return loaded
  })().catch(e => { ready = null; throw e })
}
// Without the models the microphone still works, so sound steps can be confirmed.
async function loadModels(mine) {
  const from = performance.now()
  try { const loaded = await prepare(); log('tracking ready', {waitedMs: Math.round(performance.now() - from)}); if (mine === opening) models = {...loaded, face: {detect: c => ({detections: clearFaces(loaded.face.detect(c).detections)})}} } catch (e) { warn('Camera checks unavailable. Run setup.sh at the root.', e) }
}
export function close() {
  scan = hands = undefined
  tools?.resetTracking?.(still)
  opening++
  stream?.getTracks().forEach(t => t.stop())
  audio?.close()
  if (video) { video.srcObject = null; picture.replaceChildren(canvas) }
  stream = audio = analyser = video = models = null
}
export const forget = () => { hands = undefined } // the neck now points the other way
export function listen() {
  if (!analyser) return {kind: 'silence', hz: null}
  analyser.getFloatTimeDomainData(samples)
  return {...hear(samples, audio.sampleRate), rms: Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / samples.length)}
}
// holes: the note's pattern, drawn over the flute. direction(values) picks what to show: {key, hole, text, good}.
// calibrate: may ask for the short six-hole scan when tracking stays unsure. A saved scan serves every later note while the camera is open.
export function look({check, calibrate = check === 'fingers', holes = null, direction = () => null, guitar = null} = {}) {
  if (!video?.videoWidth) return null
  const h = Math.round(960 * video.videoHeight / video.videoWidth), now = performance.now()
  if (video.paused) video.play().catch(() => {}) // a browser may pause it when the page moves it
  if (still.height !== h || still.width !== 960) for (const c of [canvas, still]) { c.width = 960; c.height = h }
  pixels.drawImage(video, 0, 0, 960, h)
  if (!models) return null
  if (guitar) { // in the raw picture a right-handed player's neck points to the right
    hands ??= tools.guitarTracker({headstock: guitar.lefty ? 'left' : 'right'})
    const found = hands.detect(still, models, now), values = onGuitar(found)
    view.clearRect(0, 0, 960, h)
    strings(view, {now, hands: found.hands, finger: guitar.finger, place: placeOnNeck(found.neck, guitar.fret, guitar.string), ...direction(values)})
    return values
  }
  const seen = tools.analyse(still, models), face = models.face.detect(still).detections
  if (face.length === 1) seen.eyes = face[0].keypoints.slice(0, 2).map(p => [p.x * 960, p.y * h]).sort((a, b) => a[0] - b[0])
  scan ??= tools.calibration()
  const frame = tools.read(pixels), pose = tools.track(frame, seen, null, scan.layout)
  const {pair} = pose, values = posture(seen, pair)
  if (check === 'lips') values.lips = tools.placement(seen, pose, tools.lipPoints(still, models.lips, seen))
  else if (holes) values.lips = null // the rough estimate is not good enough to correct someone while they play
  if (holes) { values.holes = fingering(pose, holes); values.near = closing(values, holes, pose.raised) }
  values.roll = scan.update(frame, seen, pose, now, calibrate)
  if (values.roll.saved) savedAt = now
  view.clearRect(0, 0, 960, h) // only now, so that the marks never blink while a frame is measured
  arrows(view, {now, seen, pose, values, holes, saved: now - savedAt < 2500, ...direction(values)})
  return values
}
addEventListener('pagehide', close)
