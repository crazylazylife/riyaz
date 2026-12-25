import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Session} from '../web/session.mjs'
import {buildLesson} from '../lessons/index.mjs'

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
