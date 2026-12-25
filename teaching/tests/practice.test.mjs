import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Attempt} from '../web/attempt.mjs'
import {Session} from '../web/session.mjs'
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
test('the ladder makes it easier, then rests, and moving on is not a pass', () => {
  const s = new Session(buildLesson('guitar-e-01'))
  while (!s.playing) s.go(1)
  assert.deepEqual([1, 2, 3].map(() => s.record(false)), ['again', 'again', 'easier'])
  assert.equal(s.goal().holdMs, 500)
  assert.equal(s.record(true), 'next-note')
  assert.equal(s.goal().holdMs, 1000)
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(() => s.record(false)).at(-1), 'rest')
  assert.equal(s.passed, 1)
  s.moveOn()
  assert.equal(s.skipped, true)
  assert.equal(s.current.kind, 'reflect')
  s.go(1)
  assert.equal(s.finished, true)
})
