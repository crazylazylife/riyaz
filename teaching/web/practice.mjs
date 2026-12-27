// Listens for one attempt, grades it here, then asks the coach for one correction. Only numbers leave this tab.
import {Attempt, toAttempt} from './attempt.mjs'
import * as camera from './camera.mjs'

export async function practise(ask, {signal, onPitch}) {
  if (!camera.isOpen()) return null
  const attempt = new Attempt(ask.target, {previousHz: ask.previousHz, heard: ask.heard})
  let result = null
  while (!result) {
    if (signal.aborted || !camera.isOpen()) return null
    const {hz, rms} = camera.listen()
    onPitch(hz)
    result = attempt.push({timeMs: Math.round(performance.now()), pitchHz: hz, rms})
    if (!result) await new Promise(r => setTimeout(r, 50))
  }
  // The guru answers after the note, not over it. A string may ring for long, so there it waits only a little.
  const over = result.pass && ask.phrase || result.pitchHz === null ? null : ended(result.pitchHz, ask.instrument === 'guitar' ? 1200 : 4000, signal)
  let cue = null
  // Inside a phrase a right note needs no words.
  if (!(result.pass && ask.phrase)) try {
    const {coach} = await import('./app/coach.mjs')
    cue = await coach(toAttempt(ask, result, crypto.randomUUID()), AbortSignal.any([signal, AbortSignal.timeout(9000)]),
      (path, options) => fetch('/api/tutor/coach?voice=' + encodeURIComponent(ask.voice), options))
  } catch {}
  await over
  return {pass: result.pass, heard: result.pitchHz !== null, hz: result.pitchHz, holdMs: result.holdMs, cue}
}
async function ended(hz, ms, signal) {
  const until = performance.now() + ms
  for (let quiet = 0; quiet < 4 && performance.now() < until && !signal.aborted && camera.isOpen();) {
    const now = camera.listen().hz
    quiet = now && Math.abs(1200 * Math.log2(now / hz)) < 100 ? 0 : quiet + 1
    await new Promise(r => setTimeout(r, 50))
  }
}
