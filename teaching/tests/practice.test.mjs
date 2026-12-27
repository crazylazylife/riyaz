import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Attempt, toAttempt} from '../web/attempt.mjs'
import {validAttempt} from '../src/validate.mjs'
import {buildLesson} from '../lessons/index.mjs'

const goal = {note: 'Sa', hz: 440, holdMs: 1000, holes: '111000'}
// parts: [ms, hz or null]. One frame every 75 ms, like the lab.
function play(attempt, ...parts) {
  let t = 1000
  for (const [ms, hz] of parts) for (const end = t + ms; t < end; t += 75) {
    const r = attempt.push({timeMs: t, pitchHz: hz})
    if (r) return r
  }
  return null
}
test('a steady note passes, silence and a knock never do', () => {
  const good = play(new Attempt(goal), [500, null], [2000, 443])
  assert.equal(good.pass, true)
  assert.ok(good.holdMs >= 1000 && good.pitchHz === 443)
  assert.deepEqual(play(new Attempt(goal), [9000, null]), {pass: false, pitchHz: null, holdMs: 0})
  assert.deepEqual(play(new Attempt(goal), [500, null], [150, 440], [8000, null]), {pass: false, pitchHz: null, holdMs: 0})
})
test('wrong, short and wavering notes fail with their measurements', () => {
  const wrong = play(new Attempt(goal), [5000, 392])
  assert.deepEqual([wrong.pass, wrong.pitchHz], [false, 392])
  const short = play(new Attempt(goal), [700, 440], [900, null])
  assert.equal(short.pass, false)
  assert.ok(short.holdMs > 0 && short.holdMs < 1000)
  const waver = play(new Attempt(goal), ...Array.from({length: 60}, (_, i) => [75, i % 2 ? 440 : 470]))
  assert.equal(waver.pass, false)
})
test('in a phrase the previous note may ring on, and a restarted clock is safe', () => {
  const next = {...goal, hz: 493.88}
  assert.equal(play(new Attempt(next, {previousHz: 440}), [600, 440], [1600, 494]).pass, true)
  const a = new Attempt(goal)
  a.push({timeMs: 90000, pitchHz: 440})
  assert.equal(play(a, [2000, 440]).pass, true)
})
test('attempts follow v1 and never carry a camera claim', () => {
  for (const [id, instrument] of [['bansuri-sa-01', 'bansuri'], ['guitar-e-01', 'guitar']]) for (const pass of [true, false]) {
    const target = buildLesson(id, {saHz: 440}).targets[0]
    const a = toAttempt({lessonId: id, instrument, locale: 'hi-IN', target}, {pass, pitchHz: pass ? target.hz : null, holdMs: pass ? 1000 : 0}, 'a1')
    assert.ok(validAttempt(a), id)
    assert.equal(a.observation.visionVerified, false)
    assert.equal(a.allowedActions.includes('advance'), pass)
  }
})

test('plucks are counted one by one, and a string out of tune says which way', async () => {
  const {Rings} = await import('../web/tone.mjs'), {KEYS, nearestKey} = await import('../web/keys.mjs')
  const pluck = (r, at, hz) => { for (let t = 0; t < 900; t += 50) r.push(at + t, {kind: 'tone', hz, rms: .2 * Math.exp(-t / 500)}) }
  const five = new Rings({count: 5, hz: 329.63}); for (let i = 0; i < 4; i++) pluck(five, i * 900, 329.63)
  assert.equal(five.done, 4, 'also when the string is plucked again before it stops'); assert.equal(five.finished, false)
  pluck(five, 3600, 330); assert.equal(five.finished, true)
  for (const [hz, key] of [[318, 'tuneLow'], [340, 'tuneHigh'], [247, 'string'], [329.7, null]]) {
    const r = new Rings({hz: 329.63, cents: 20, holdMs: 700}); for (let i = 0; i < 4; i++) pluck(r, i * 900, hz)
    key ? assert.equal(r.advice(3600).key, key, String(hz)) : assert.equal(r.finished, true)
  }
  const none = new Rings({hz: 329.63}); for (let t = 0; t < 3000; t += 50) none.push(t, {kind: 'silence', hz: null, rms: 0})
  assert.equal(none.advice(3000).key, 'pluck')
  // A C sharp flute, as printed and as a learner's really sounds.
  assert.ok(KEYS.some(k => k.name.startsWith('C♯') && k.hz === 554.37)); assert.equal(KEYS.length, 25)
  assert.match(nearestKey(566).name, /^C♯/); assert.equal(nearestKey(566).cents, 36)
})
test('a breathy moment does not end a note, and silence does', () => {
  const push = (a, ...parts) => { let t = 1000; for (const [ms, hz, rms] of parts) for (const end = t + ms; t < end; t += 50) { const r = a.push({timeMs: t, pitchHz: hz, rms}); if (r) return r } return null }
  assert.equal(push(new Attempt(goal), [600, 440, .05], [450, null, .04], [900, 440, .05]).pass, true)
  const short = push(new Attempt(goal), [600, 440, .05], [900, null, .003])
  assert.equal(short.pass, false); assert.ok(short.holdMs >= 500 && short.holdMs <= 600)
  assert.equal(push(new Attempt(goal), [600, 440, .05], [4000, null, .04]).pass, false, 'only air is not a note')
})
test('a note noticed over the guru counts from its beginning', () => {
  const push = (a, ms, then) => { for (let t = 5000; t < 7000; t += 50) { const r = a.push({timeMs: t, pitchHz: t < 5000 + ms ? 440 : null, rms: t < 5000 + ms ? .05 : 0}); if (r) return r } return null }
  assert.equal(push(new Attempt(goal), 500).pass, false)
  assert.equal(push(new Attempt(goal, {heard: {since: 4400, hz: 440, rms: .05}}), 500).pass, true)
})
