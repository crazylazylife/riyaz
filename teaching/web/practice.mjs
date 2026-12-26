// Listens for one attempt, grades it here, then asks the coach for one correction. Only numbers leave this tab.
import {Attempt, toAttempt} from './attempt.mjs'
import * as camera from './camera.mjs'

export async function practise(ask, {signal, onPitch}) {
  if (!camera.isOpen()) return null
  const attempt = new Attempt(ask.target, {previousHz: ask.previousHz})
  let result = null
  while (!result) {
    if (signal.aborted || !camera.isOpen()) return null
    const {hz} = camera.listen()
    onPitch(hz)
    result = attempt.push({timeMs: Math.round(performance.now()), pitchHz: hz})
    if (!result) await new Promise(r => setTimeout(r, 50))
  }
  let cue = null
  // Inside a phrase a right note needs no words.
  if (!(result.pass && ask.phrase)) try {
    const {coach} = await import('./app/coach.mjs')
    cue = await coach(toAttempt(ask, result, crypto.randomUUID()), AbortSignal.any([signal, AbortSignal.timeout(9000)]),
      (path, options) => fetch('/api/tutor/coach?voice=' + encodeURIComponent(ask.voice), options))
  } catch {}
  return {pass: result.pass, heard: result.pitchHz !== null, hz: result.pitchHz, holdMs: result.holdMs, cue}
}
