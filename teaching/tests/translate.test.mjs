import assert from 'node:assert/strict'
import {test} from 'node:test'
import {content, hasContent, spokenLines} from '../lessons/index.mjs'
import {nativeNotes, problemWith, translateLessons} from '../src/translate.mjs'
import {VOICES, isBeta} from '../src/voices.mjs'

const en = content('en-IN')
test('every language has every line, with its slots and guitar notes, in its own script', () => {
  for (const l of Object.keys(VOICES)) {
    assert.ok(hasContent(l), l)
    const t = content(l)
    assert.deepEqual(Object.keys(t).sort(), Object.keys(en).sort(), l)
    assert.ok(spokenLines(l).every(Boolean), l)
    if (isBeta(l)) for (const k of Object.keys(en)) { const p = problemWith(k, en[k], t[k], l); assert.ok(!p || p === 'too long', `${l} ${k}: ${p}`) }
  }
})
test('a translation with a lost slot, a leaked word or a missing sentence is refused', () => {
  assert.equal(problemWith('cue.low', 'That sounded below {note}.', 'ते खाली वाटले.', 'mr-IN'), 'slot')
  assert.equal(problemWith('a', 'Pluck E twenty times.', 'वीस वेळा वाजवा.', 'mr-IN'), 'guitar note')
  assert.equal(problemWith('a', 'Lift all six fingers.', 'सर्वम, सहा बोटे उचला.', 'mr-IN'), 'stray word')
  assert.equal(problemWith('a', 'Turn the peg. Go slowly.', 'खुंटी हळूहळू फिरवा, घाई नको.', 'mr-IN'), 'sentence missing')
  assert.equal(problemWith('a', 'Breathe in.', 'Breathe in.', 'ta-IN'), 'stray word')
  assert.equal(nativeNotes('Sa, Re {note}', 'ta-IN'), 'ஸா, ரே {note}')
})
test('only the lines that failed are asked for again, and lines already bought are kept', async () => {
  const asked = [], source = {'x.a': 'Breathe in.', 'x.b': 'Breathe out.', 'x.c': 'Rest now.'}
  const sarvam = {translate: async () => '', chat: async (m, {schema}) => {
    asked.push(schema.required)
    return Object.fromEntries(schema.required.map(k => [k, k === 'x.b' && asked.length === 1 ? 'Breathe out.' : 'श्वास घ्या.']))
  }}
  const {out, bad} = await translateLessons(sarvam, 'mr-IN', source, {have: {'x.c': 'आता थांबा.'}})
  assert.deepEqual(asked, [['x.a', 'x.b'], ['x.b']]); assert.deepEqual(bad, []); assert.equal(out['x.c'], 'आता थांबा.')
})
