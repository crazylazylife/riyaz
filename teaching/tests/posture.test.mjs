import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CHECKS, Gate, Sight, onGuitar, clearFaces, closing, crossing, fingering, handOnFlute, posture} from '../web/posture.mjs'
import {Breaths, hear} from '../web/tone.mjs'

const flute = [[400, 210], [80, 260]] // lips, far end
const lineY = x => 210 + (400 - x) * 50 / 320
// Fingers hang vertically across the flute. at = where the flute crosses, counted from the tip.
function hand(x, {index = 1.5, middle = 1.5, ring = .4} = {}) {
  const h = Array.from({length: 21}, () => [x, 300])
  ;[[8, index], [12, middle], [16, ring]].forEach(([tip, at], f) => {
    const fx = x - f * 22
    for (let j = 0; j < 4; j++) h[tip - j] = [fx, lineY(fx) + (j - at) * 28]
  })
  return h
}
const good = {mouth: [400, 215], size: 140, eyes: [[370, 140], [430, 141]], hands: [hand(330), hand(230)]}
const all = v => [v.near, v.far]

test('the flute crossing is measured in finger joints from the tip', () => {
  const h = hand(300, {index: 1.5})
  assert.ok(Math.abs(crossing([8, 7, 6, 5].map(j => h[j]), flute) - 1.5) < .01)
  assert.equal(crossing([[0, 0], [0, 1], [0, 2], [0, 3]], flute), null)
})
test('a good hold passes every item, on either side', () => {
  const v = posture(good, flute)
  for (const item of [...CHECKS.hold, ...CHECKS.fingers, ...CHECKS.lips]) assert.equal(v[item], true, item)
  const flip = ([x, y]) => [800 - x, y]
  const w = posture({...good, mouth: flip(good.mouth), eyes: good.eyes.map(flip).reverse(), hands: good.hands.map(h => h.map(flip))}, flute.map(flip))
  for (const item of [...CHECKS.hold, ...CHECKS.fingers, ...CHECKS.lips]) assert.equal(w[item], true, item)
})
test('each fault gets its own correction', () => {
  assert.equal(handOnFlute(hand(330, {index: .2, middle: .2}), flute).verdict, 'tips')
  assert.equal(handOnFlute(hand(330, {index: 2.8}), flute).verdict, 'deep')
  assert.equal(handOnFlute(hand(330, {ring: 1.8}), flute).verdict, 'ring')
  assert.equal(handOnFlute(hand(230, {ring: 1.8}), flute, 'far').verdict, true)
  assert.deepEqual(all(posture({...good, hands: [hand(230), hand(330, {index: .2})]}, flute)), ['tips', true])
  assert.equal(posture(good, [[400, 210], [160, 420]]).level, 'raise')
  assert.equal(posture(good, [[400, 210], [80, 90]]).level, 'lower')
  assert.equal(posture({...good, eyes: [[370, 140], [430, 170]]}, flute).head, 'head')
  assert.equal(posture({...good, mouth: [400, 250]}, flute).lips, 'lipsDown')
  assert.equal(posture({...good, mouth: [400, 190]}, flute).lips, 'lipsUp')
})
test('what cannot be seen is unknown, never right or wrong', () => {
  const v = posture({hands: []}, null)
  for (const item of [...CHECKS.hold, ...CHECKS.fingers, ...CHECKS.lips]) assert.equal(v[item], null, item)
  const near = posture({...good, hands: [hand(300)]}, flute), far = posture({...good, hands: [hand(200)]}, flute)
  assert.deepEqual([near.nearSeen, near.farSeen, ...all(near)], [true, null, true, null])
  assert.deepEqual([far.nearSeen, far.farSeen, ...all(far)], [null, true, null, true])
})
test('the gate needs steady evidence, tolerates lost frames and names the main fault', () => {
  const g = new Gate(['a'])
  for (let t = 0; t < 1000; t += 120) assert.equal(g.push(t, {a: true}), false)
  assert.equal(g.advice(1000), null)
  const flicker = new Gate(['a'])
  let t = 0
  for (; t < 5000; t += 120) flicker.push(t, {a: t % 360 ? true : null})
  assert.equal(flicker.finished, true)
  const wrong = new Gate(['a', 'b'])
  for (t = 0; t < 5000; t += 120) wrong.push(t, {a: 'tips', b: true})
  assert.equal(wrong.finished, false)
  assert.deepEqual(wrong.advice(t), {item: 'a', key: 'tips', unseen: false})
  const unclear = new Gate(['a'])
  for (t = 0; t < 5000; t += 100) unclear.push(t, {a: t % 200 ? 'tips' : true})
  assert.equal(unclear.finished, false)
  assert.equal(unclear.advice(t), null)
  const blind = new Gate(['near'])
  for (t = 0; t < 5000; t += 120) blind.push(t, {near: null, face: true})
  assert.equal(blind.finished, false)
  assert.deepEqual(blind.advice(t), {item: 'near', key: 'flute', unseen: true})
})
test('only the far hand may be left unchecked, and it is never counted as right', () => {
  const g = new Gate(['near', 'far'])
  assert.equal(g.skip('near'), false)
  for (let t = 0; t < 3000; t += 120) g.push(t, {near: true, far: null})
  assert.equal(g.finished, false)
  assert.equal(g.skip('far'), true)
  assert.equal(g.finished, true)
  assert.equal(g.done.has('far'), false)
})
const wave = (hz, level = .2) => Float32Array.from({length: 4096}, (_, i) => level * Math.sin(2 * Math.PI * hz * i / 48000))
const noise = level => { let s = 7; return Float32Array.from({length: 4096}, () => ((s = s * 16807 % 2147483647) / 2147483647 - .5) * level) }
test('silence, hiss and tone are told apart', () => {
  assert.equal(hear(new Float32Array(4096), 48000).kind, 'silence')
  assert.equal(hear(noise(.2), 48000).kind, 'air')
  for (const hz of [330, 523.25, 740, 1046.5]) {
    const h = hear(wave(hz), 48000)
    assert.equal(h.kind, 'tone')
    assert.ok(Math.abs(1200 * Math.log2(h.hz / hz)) < 12, `${hz} ${h.hz}`)
  }
})
test('only separate, long, steady flute tones count as breaths', () => {
  const run = (b, from, to, sound) => { for (let t = from; t < to; t += 60) b.push(t, sound(t)); return b }
  const tone = hz => () => ({kind: 'tone', hz}), quiet = () => ({kind: 'silence', hz: null}), hiss = () => ({kind: 'air', hz: null})
  const b = new Breaths({count: 2, saHz: 523})
  run(b, 0, 5000, tone(740)); assert.equal(b.done, 1)
  run(b, 5000, 5600, quiet); run(b, 5600, 7000, tone(740)); assert.equal(b.finished, true)
  assert.equal(run(new Breaths({saHz: 523}), 0, 4000, tone(180)).done, 0)
  const wobble = run(new Breaths({saHz: 523}), 0, 4000, t => ({kind: 'tone', hz: t % 600 < 300 ? 740 : 830}))
  assert.equal(wobble.done, 0); assert.equal(wobble.advice(4000).key, 'unsteady')
  assert.equal(run(new Breaths({saHz: 523}), 0, 4000, hiss).advice(4000).key, 'air')
  assert.equal(run(new Breaths({saHz: 523}), 0, 4000, quiet).advice(4000).key, 'silence')
  const over = run(new Breaths({saHz: 523}), 0, 4000, tone(1480))
  assert.equal(over.done, 0); assert.equal(over.advice(4000).key, 'hard')
})

test('hole directions follow the note, and an unknown hole is never corrected', () => {
  const pose = {states: ['●', '?', '?', '●', '○', '?'], raised: [false, null, true, false, null, true]}
  assert.deepEqual(fingering(pose, '111000'), [true, null, 'cover', 'lift', true, true])
  assert.deepEqual(fingering({}, '111000'), Array(6).fill(null))
})
test('a lifted finger is missing, not badly placed', () => {
  const values = {parts: [{place: 'near', parts: {index: true, middle: 'tips', ring: 'ring'}}]}
  assert.equal(closing(values, '111000', []), 'tips'); assert.equal(closing(values, '100000', []), true)
  assert.equal(closing(values, '111000', [null, true, true]), true); assert.equal(closing({parts: []}, '111000'), null)
})
test('a hand taken for a face is dropped, and a second person is not', () => {
  const at = (...scores) => clearFaces(scores.map(score => ({categories: [{score}]}))).length
  assert.deepEqual([at(.94, .54), at(.63, .98), at(.92, .85), at(.4), at()], [1, 1, 2, 1, 0])
})
test('losing sight is told apart from hands that are down or nobody there', () => {
  const hand = y => Array.from({length: 21}, () => [500, y]), seen = {mouth: [400, 300], size: 100}
  assert.deepEqual([posture({...seen, hands: [hand(310)]}).down, posture({...seen, hands: [hand(480)]}).down, posture({...seen, hands: []}).down], [false, true, true])
  assert.deepEqual([posture({hands: [hand(300)]}).away, posture({hands: []}).away, posture({hands: []}).down], [false, true, null])
})
test('a direction needs most of the last moments, stays until put right, and is not nagged', () => {
  const s = new Sight(), v = holes => ({face: true, flute: true, nearSeen: true, level: true, holes}), wrong = [true, true, 'cover', null, null, null], right = [true, true, true, null, null, null]
  let t = 0
  const run = (values, n) => { let f; for (let i = 0; i < n; i++) { t += 100; s.push(t, values(i)); f = s.fault(t, ['level', 'holes']) } return f }
  assert.equal(run(i => v(i % 3 ? right : wrong), 40), null, 'one bad frame in three is noise')
  const f = run(() => v(wrong), 20)
  assert.deepEqual([f.key, f.hole], ['cover', 2])
  assert.equal(run(i => v(i % 2 ? right : wrong), 20).key, 'cover', 'no flicker')
  run(() => v(wrong), 30)
  assert.equal(s.toSay(t), 'cover'); assert.equal(s.toSay(t + 3000), null); assert.equal(s.toSay(t + 13000), 'cover'); assert.equal(s.toSay(t + 60000), null)
  assert.equal(run(() => v(right), 30), null)
  assert.equal(run(() => ({face: true, flute: null, down: false}), 30), null, 'the line was lost while the hands are at the mouth: not the learner\'s fault')
  assert.equal(run(() => ({face: true, flute: null, down: true}), 30).key, 'flute')
  assert.equal(run(() => ({face: null, flute: null, down: null, away: false}), 30), null, 'the flute hides the face')
  assert.equal(run(() => ({face: null, flute: null, down: null, away: true}), 30).key, 'face')
  assert.equal(s.fault(t, []), null, 'nothing is corrected while only listening')
})
test('on guitar only two hands, apart along the neck, are checked', () => {
  const see = (status, ...roles) => { const {bothHands, apart} = onGuitar({status, hands: roles.map(role => ({role}))}); return [bothHands, apart] }
  assert.deepEqual(see('two', 'picking', 'fretting'), [true, true]); assert.deepEqual(see('two', null, null), [true, 'apart'])
  assert.deepEqual(see('one', null), ['hands', null]); assert.deepEqual(see('ambiguous'), [null, null])
  const gate = new Gate(CHECKS.hands)
  let done; for (let t = 0; t < 3000; t += 120) done = gate.push(t, onGuitar({status: 'two', hands: [{role: 'picking'}, {role: 'fretting'}]}))
  assert.equal(done, true)
  const lost = new Gate(CHECKS.hands); for (let t = 0; t < 5000; t += 120) lost.push(t, onGuitar({status: 'one', hands: [{role: null}]}))
  assert.equal(lost.advice(5000).key, 'hands')
})
