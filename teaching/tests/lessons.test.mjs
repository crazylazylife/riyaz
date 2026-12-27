import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {LESSONS, buildLesson, content, spokenLines} from '../lessons/index.mjs'
import {inScript, VOICES} from '../src/voices.mjs'
import {validTutorAttempt} from '../src/validate.mjs'

const locales = readdirSync(new URL('../lessons/locales/', import.meta.url)).map(f => f.replace('.json', ''))
const slots = s => (s.match(/\{\w+\}/g) || []).sort().join()

test('every language has the same lines, placeholders and script as English', () => {
  const en = content('en-IN')
  for (const l of locales) {
    assert.deepEqual(Object.keys(content(l)).sort(), Object.keys(en).sort(), l)
    for (const [k, v] of Object.entries(content(l))) assert.equal(slots(v), slots(en[k]), l + ' ' + k)
    for (const line of spokenLines(l)) assert.ok(inScript(line, l) && line.length <= 320, `${l}: ${line}`)
    assert.equal(VOICES[l].voices.length, 2)
  }
})
test('every lesson builds in every language with targets the contract accepts', () => {
  for (const locale of locales) for (const {id} of LESSONS) {
    const lesson = buildLesson(id, {locale, saHz: 440})
    assert.ok(lesson.title && lesson.steps.every(s => s.text), id)
    for (const target of lesson.targets) {
      const flute = lesson.instrument === 'bansuri'
      assert.ok(validTutorAttempt({version: 1, type: 'attempt', attemptId: 'x', lessonId: id, instrument: lesson.instrument, locale, target,
        observation: {pitchHz: null, holdMs: 0, holes: flute ? '??????' : null, visionVerified: false}, allowedActions: ['retry']}), id)
    }
  }
})
test('flute targets follow the learner’s own Sa and never assume one', () => {
  const hz = sa => buildLesson('bansuri-srg-01', {saHz: sa}).targets.map(t => t.hz)
  assert.deepEqual(hz(261.63), [261.63, 293.67, 329.63, 293.67, 261.63])
  assert.equal(hz(440)[0], 440)
  for (const bad of [undefined, NaN, 0, 5000]) assert.throws(() => buildLesson('bansuri-sa-01', {saHz: bad}), RangeError)
})
test('v1 fixtures still name real lessons', () => {
  const x = JSON.parse(readFileSync(new URL('../../contracts/v1/examples.json', import.meta.url)))
  for (const a of [x.flute, x.guitar]) assert.ok(LESSONS.some(l => l.id === a.lessonId))
})
test('a tune says how every one of its notes is fingered, in every language', () => {
  for (const locale of locales) for (const {id, tune, notes} of LESSONS) {
    const {hints} = buildLesson(id, {locale, saHz: 440})
    if (!tune) { assert.equal(hints, null, id); continue }
    assert.deepEqual(Object.keys(hints).sort(), [...new Set(notes)].sort(), id)
    for (const line of Object.values(hints)) assert.ok(line && spokenLines(locale, id).includes(line), `${locale} ${id}`)
  }
  assert.match(buildLesson('guitar-tune-evening').hints.F4, /first finger.*first fret/)
  assert.match(buildLesson('guitar-tune-evening').hints.G4, /third finger.*third fret/)
})
