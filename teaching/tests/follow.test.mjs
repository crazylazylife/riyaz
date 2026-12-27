import assert from 'node:assert/strict'
import {test} from 'node:test'
import {LESSONS, buildLesson} from '../lessons/index.mjs'
import {pickVoice, voiceLike} from '../src/voices.mjs'
import {Follow} from '../web/follow.mjs'

const S = 554, R = 622, G = 698, notes = (...hz) => hz.map(hz => ({hz}))
const play = (f, ...parts) => { const out = []; f.t ??= 0; for (const [ms, hz, rms = .05] of parts) for (const end = f.t + ms; f.t < end; f.t += 40) { const r = f.push({timeMs: f.t, hz, rms: hz ? rms : 0}); if (r) out.push(r) } return out }
test('the tune waits for the right note and marks a wrong one once', () => {
  const f = new Follow(notes(G, R, S))
  assert.deepEqual(play(f, [300, null], [300, G], [300, R]), ['right', 'right'])
  assert.deepEqual(play(f, [600, 784], [300, S]), ['wrong', 'done'])
  assert.equal(f.clean, 2); assert.deepEqual([...f.missed], [2])
})
test('the last note ringing on is not a wrong note, nor is a slide between two', () => {
  const f = new Follow(notes(G, S))
  assert.deepEqual(play(f, [1000, G], [120, R], [300, S]), ['right', 'done']); assert.equal(f.clean, 2)
})
test('the same note twice needs a new start, and holding on for long does not get anyone stuck', () => {
  const f = new Follow(notes(S, S, S))
  assert.deepEqual(play(f, [800, S]), ['right'])
  assert.deepEqual(play(f, [80, S, .02], [300, S]), ['right'], 'a dip in the breath')
  assert.deepEqual(play(f, [2000, S]), ['done'])
})
test('every tune is cut into parts that cover it, with playable notes', () => {
  const tunes = LESSONS.filter(l => l.tune)
  for (const i of ['bansuri', 'guitar']) assert.ok(tunes.filter(l => l.instrument === i).length >= 3)
  for (const l of tunes) {
    const b = buildLesson(l.id, {saHz: 554.37}), parts = b.steps.filter(s => s.span && !s.whole)
    assert.equal(parts.at(-1).span[1], b.targets.length); assert.ok(parts.every((p, i) => p.span[0] === (parts[i - 1]?.span[1] || 0)))
    assert.equal(b.beats.length, b.targets.length); assert.ok(b.targets.every(t => t.hz > 0 && b.noteNames[t.note]), l.id)
    if (l.instrument === 'bansuri') assert.ok(b.targets.every(t => /^[01]{6}$/.test(t.holes)))
  }
})
test('one voice can be kept in every language, and an unknown one is refused', () => {
  assert.equal(pickVoice('bn-IN', 'aparna_en_edtech'), 'aparna_en_edtech')
  assert.equal(pickVoice('bn-IN', 'someone_else'), 'aparna_en_edtech')
  assert.equal(voiceLike('hi-IN', 'aparna_en_edtech', 'bn-IN'), 'aparna_en_edtech')
})
test('the place for a guitar note is on its string, just behind its fret, and needs a neck in view', async () => {
  const {onGuitar, placeOnNeck} = await import('../web/posture.mjs')
  const wire = x => [[x, 100], [x, 200]], neck = {nut: wire(900), frets: [800, 706, 617, 533, 454].map(x => ({line: wire(x)}))}
  const f = placeOnNeck(neck, 1, 1), d = placeOnNeck(neck, 3, 2)
  assert.ok(f.spot[0] > 800 && f.spot[0] < 850 && f.spot[1] > 180, 'fret 1, thin string')
  assert.ok(d.spot[0] > 617 && d.spot[0] < 660 && d.spot[1] > 165 && d.spot[1] < 180, 'fret 3, second string')
  assert.equal(placeOnNeck(neck, 0, 1).spot, null, 'an open string needs no finger')
  assert.equal(placeOnNeck(null, 1), null); assert.equal(placeOnNeck(neck, null), null)
  assert.equal(onGuitar({hands: [{}], status: 'one', neck}).inView, true)
  assert.equal(onGuitar({hands: [{}], status: 'one'}).inView, 'hands')
})
test('flute tunes carry the finger tips the guru may say', () => {
  assert.ok(buildLesson('bansuri-tune-buns', {saHz: 554.37}).tips.lift)
})
