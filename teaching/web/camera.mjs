// Opens the camera and microphone for posture checks. Frames are read in this tab and dropped: nothing is stored or sent.
// Measuring belongs to prototype/vision.mjs. This file only feeds it and draws the learner's mirror.
import {hear} from './tone.mjs'
import {posture} from './posture.mjs'

let scan, stream, audio, analyser, samples, video, tools, models, opening = 0
export const canvas = document.createElement('canvas')
canvas.width = 960; canvas.height = 540; canvas.className = 'mirror'
const view = canvas.getContext('2d')
const still = document.createElement('canvas'), pixels = still.getContext('2d', {willReadFrequently: true})
const COLOURS = {line: '#fffaf0', good: '#eda41f', bad: '#ad2d1c', ink: '#1f1510'}

export const isOpen = () => !!stream
export const canSee = () => !!(stream && models)
export async function open({sight = true} = {}) {
  if (stream && (video || !sight)) return
  close()
  const mine = ++opening
  const media = await navigator.mediaDevices.getUserMedia({video: sight && {width: {ideal: 1280}, height: {ideal: 720}, facingMode: 'user'},
    audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}})
  if (mine !== opening) return media.getTracks().forEach(t => t.stop())
  stream = media
  if (sight) video = Object.assign(document.createElement('video'), {srcObject: media, muted: true, playsInline: true})
  audio = new AudioContext()
  analyser = audio.createAnalyser(); analyser.fftSize = 4096; samples = new Float32Array(4096)
  audio.createMediaStreamSource(media).connect(analyser)
  await Promise.all([video?.play(), audio.resume()])
  if (!sight) return
  // Without the models the microphone still works, so sound steps can be confirmed.
  try { tools = await import('./vision/vision.mjs'); const loaded = await tools.load(); if (mine === opening) models = loaded } catch (e) { console.warn('Camera checks unavailable. Run setup.sh at the root.', e) }
}
export function close() {
  scan = undefined
  tools?.resetTracking?.(still)
  opening++
  stream?.getTracks().forEach(t => t.stop())
  audio?.close()
  if (video) video.srcObject = null
  stream = audio = analyser = video = models = null
}
export function listen() {
  if (!analyser) return {kind: 'silence', hz: null}
  analyser.getFloatTimeDomainData(samples)
  return hear(samples, audio.sampleRate)
}
export function look({marks = true, check, measure = true} = {}) {
  if (!video?.videoWidth) return null
  const h = Math.round(960 * video.videoHeight / video.videoWidth)
  for (const c of [canvas, still]) { c.width = 960; c.height = h }
  pixels.drawImage(video, 0, 0, 960, h)
  view.drawImage(still, 0, 0)
  if (!models || !measure) return null
  const seen = tools.analyse(still, models), face = models.face.detect(still).detections
  if (face.length === 1) seen.eyes = face[0].keypoints.slice(0, 2).map(p => [p.x * 960, p.y * h]).sort((a, b) => a[0] - b[0])
  scan ??= tools.calibration()
  const frame = tools.read(pixels), pose = tools.track(frame, seen, null, scan.layout)
  const {pair} = pose, values = posture(seen, pair)
  if (check === 'lips') values.lips = tools.placement(seen, pose, tools.lipPoints(still, models.lips, seen))
  values.roll = scan.update(frame, seen, pose, performance.now(), check === 'fingers')
  if (marks) draw(pair, values)
  return values
}
const PART = {index: [8, 7, 6], middle: [12, 11, 10], ring: [16, 15]}
function draw(pair, {parts, level}) {
  const stroke = (points, width, colour) => {
    view.beginPath(); points.forEach((p, i) => i ? view.lineTo(...p) : view.moveTo(...p))
    view.lineWidth = width; view.strokeStyle = colour; view.lineCap = view.lineJoin = 'round'; view.stroke()
  }
  if (pair) { stroke(pair, 9, COLOURS.ink); stroke(pair, 4, level === true ? COLOURS.good : COLOURS.line) }
  // Mark the part of each finger that should lie over its hole.
  for (const {hand, parts: verdicts} of parts) for (const [name, joints] of Object.entries(PART)) {
    const points = (name === 'ring' ? joints : joints.slice(1)).map(j => hand[j])
    stroke(points, 14, COLOURS.ink); stroke(points, 8, verdicts[name] === true ? COLOURS.good : verdicts[name] === null ? COLOURS.line : COLOURS.bad)
  }
}
addEventListener('pagehide', close)
