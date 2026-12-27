// Draws on the learner's own video: where the flute is, where it should be, and which way to move. The page mirrors this canvas, so words are flipped back.
const C = {line: '#fffaf0', good: '#eda41f', bad: '#d8412c', ink: '#1f1510'}
const PART = {index: [8, 7, 6], middle: [12, 11, 10], ring: [16, 15]}
const LEVEL = 12 * Math.PI / 180 // the far end a little lower than the lips
const add = ([x, y], [u, v], n = 1) => [x + u * n, y + v * n]

function path(view, points, width, colour, dash = []) {
  view.beginPath(); points.forEach((p, i) => i ? view.lineTo(...p) : view.moveTo(...p))
  view.setLineDash(dash); view.lineWidth = width; view.strokeStyle = colour; view.lineCap = view.lineJoin = 'round'; view.stroke(); view.setLineDash([])
}
const outlined = (view, points, width, colour, dash) => { path(view, points, width + 6, C.ink, dash); path(view, points, width, colour, dash) }
function arrow(view, points, colour = C.bad, width = 11) {
  const tip = points.at(-1), from = points.at(-2), a = Math.atan2(tip[1] - from[1], tip[0] - from[0]), wing = t => add(tip, [Math.cos(a + t), Math.sin(a + t)], 30)
  for (const [w, c] of [[width + 7, C.ink], [width, colour]]) { path(view, points, w, c); path(view, [wing(2.5), tip, wing(-2.5)], w, c) }
}
function words(view, text, x, y, size, colour = C.line) {
  view.save(); view.translate(x, y); view.scale(-1, 1)
  view.font = `600 ${size}px system-ui, "Noto Sans", sans-serif`; view.textAlign = 'center'; view.textBaseline = 'middle'; view.fillStyle = colour
  view.fillText(text, 0, 0); view.restore()
}
// The sides of the video may be cropped by the page, so the words stay in the middle.
function banner(view, text, good, {size = 42, y = view.canvas.height - 82} = {}) {
  const {width: w} = view.canvas, tall = size * 1.48
  view.font = `600 ${size}px system-ui, "Noto Sans", sans-serif`
  let wide = view.measureText(text).width
  if (wide > w * .74) { size *= w * .74 / wide; wide = w * .74 }
  view.fillStyle = good ? C.good : C.ink; view.fillRect((w - wide) / 2 - 24, y, wide + 48, tall)
  words(view, text, w / 2, y + tall / 2 + 1, size, good ? C.ink : C.line)
}

export function direct(view, {now, seen, pose, values, holes, saved, key, hole, text, words: say = {}, good}) {
  const {width: w, height: h} = view.canvas, {pair, r = 8} = pose, {mouth, size} = seen
  const beat = (Math.sin(now / 170) + 1) / 2 // arrows move the way the learner should
  if (pair) outlined(view, pair, 4, good || (values.level === true && !key) ? C.good : C.line)
  for (const {hand, place, parts} of values.parts) for (const [name, joints] of Object.entries(PART)) {
    if (holes && !(place === 'near' && holes[['index', 'middle', 'ring'].indexOf(name)] === '1')) continue // lifted fingers are shown by the markers
    outlined(view, (name === 'ring' ? joints : joints.slice(1)).map(j => hand[j]), 8, parts[name] === true || good ? C.good : parts[name] === null ? C.line : C.bad)
  }
  // Along the flute, and away from it on the upper side.
  let along, up, at
  if (pair) {
    const [a, b] = pair, long = Math.hypot(b[0] - a[0], b[1] - a[1])
    along = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    up = along[0] > 0 ? [along[1], -along[0]] : [-along[1], along[0]]
    at = i => add(pose.holes?.[i] || add(a, along, long * [.4, .47, .54, .66, .73, .8][i]), up, 0)
  }
  if (pair && (values.roll?.request || saved)) {
    const lifting = !saved && now % 7000 > 3500, c = [at(2), at(3)].reduce((m, p) => add(m, p, .5), [0, 0]), wide = Math.max(34, r * 3.4)
    if (lifting) for (let i = 0; i < 6; i++) arrow(view, [add(at(i), up, 26), add(at(i), up, 62 + beat * 22)], C.good, 7)
    else for (const side of [-2.4, 2.4]) { // over the top of the flute and down its front, or back again
      const m = add(c, along, side * wide), turn = Array.from({length: 13}, (_, i) => { const t = -1.9 + 3.4 * i / 12; return add(add(m, up, -Math.sin(t) * wide * 1.5), along, Math.cos(t) * wide * .8) })
      arrow(view, saved ? turn.reverse() : turn, C.good, 9)
    }
    return banner(view, saved ? say.rollBack : lifting ? say.rollLift : say.roll, saved)
  }
  const dot = pair && Math.max(11, Math.min(17, Math.hypot(at(1)[0] - at(0)[0], at(1)[1] - at(0)[1]) * .42))
  if (pair && holes) for (let i = 0; i < 6; i++) { // the note's pattern floats just above the fingers
    const p = add(at(i), up, 74), shut = holes[i] === '1', wrong = i === hole
    path(view, [add(at(i), up, r + 4), add(p, up, -20)], 3, C.line, [4, 8])
    view.beginPath(); view.arc(...p, wrong ? 20 + beat * 5 : dot, 0, 7); view.fillStyle = wrong ? C.bad : shut ? C.good : C.ink; view.fill()
    view.lineWidth = 5; view.strokeStyle = shut && !wrong ? C.ink : C.line; view.stroke()
    if (wrong) arrow(view, key === 'cover' ? [add(p, up, 92 - beat * 14), add(p, up, 40 - beat * 14)] : [add(p, up, 34 + beat * 14), add(p, up, 86 + beat * 14)])
  }
  if (key === 'raise' || key === 'lower') {
    const [a, b] = pair || [], long = pair && Math.hypot(b[0] - a[0], b[1] - a[1])
    if (pair) {
      const goal = add(a, [Math.sign(along[0]) * Math.cos(LEVEL), Math.sin(LEVEL)], long)
      path(view, [a, goal], 8, C.line, [18, 16])
      const s = .15 + beat * .15, mix = t => [b[0] + (goal[0] - b[0]) * t, b[1] + (goal[1] - b[1]) * t]
      arrow(view, [mix(s), mix(.95)])
    }
  } else if (key === 'flute' && mouth) { // a flute drawn where it should be. The learner's right is on the left of an unmirrored picture.
    const sign = mouth[0] > size * 2.4 ? -1 : 1, end = add(mouth, [sign * Math.cos(LEVEL), Math.sin(LEVEL)], Math.min(size * 2.6, sign < 0 ? mouth[0] - 40 : w - mouth[0] - 40))
    path(view, [mouth, end], 22, C.ink); path(view, [mouth, end], 14, C.good, [26, 22])
    const m = add(mouth, [end[0] - mouth[0], end[1] - mouth[1]], .55)
    arrow(view, [add(m, [0, 1], 120 + beat * 16), add(m, [0, 1], 46 + beat * 16)])
  } else if ((key === 'lipsUp' || key === 'lipsDown') && mouth) {
    const way = key === 'lipsUp' ? -1 : 1, x = mouth[0] + size * .42
    arrow(view, [[x, mouth[1] - way * (44 - beat * 14)], [x, mouth[1] + way * (30 + beat * 14)]])
  } else if (key === 'head' && seen.eyes) {
    const [l, g] = seen.eyes, m = [(l[0] + g[0]) / 2, (l[1] + g[1]) / 2 - size * .75], low = Math.sign(g[1] - l[1])
    arrow(view, Array.from({length: 9}, (_, i) => { const t = -low * (-.7 + 1.4 * i / 8) ; return [m[0] - Math.sin(t) * -size * .7, m[1] + size * .35 - Math.cos(t) * size * .35] }))
  } else if (['tips', 'deep', 'ring'].includes(key)) {
    for (const {hand, parts} of values.parts) for (const [name, joints] of Object.entries(PART)) if (parts[name] === key) {
      const tip = hand[joints[0]], base = hand[joints.at(-1)], n = Math.hypot(tip[0] - base[0], tip[1] - base[1]) || 1, u = [(tip[0] - base[0]) / n, (tip[1] - base[1]) / n]
      const p = add(tip, u, 24 + beat * 12)
      arrow(view, key === 'tips' ? [p, add(p, u, 52)] : [add(p, u, 52), p])
    }
  } else if (key === 'hands' || key === 'face') path(view, [[w * .16, h * .1], [w * .84, h * .1], [w * .84, h * .82], [w * .16, h * .82], [w * .16, h * .1]], 7, C.line, [22, 20])
  if (text) banner(view, text, good)
}

// Guitar: numbers on the fretting fingertips, and a ring on the one this note needs. Once the neck is found, the string and the place to press are marked on it.
const TIPS = ['index', 'middle', 'ring', 'little']
export function strings(view, {now, hands, finger, place = null, key, text, also, good}) {
  const {width: w, height: h} = view.canvas, beat = (Math.sin(now / 170) + 1) / 2
  const far = h => Math.hypot(h.tips.index[0] - place.spot[0], h.tips.index[1] - place.spot[1])
  // With one hand in the picture its role is unknown, but the hand at the marked fret is the fretting one.
  const near = place?.spot && !hands.some(h => h.role) ? hands.filter(h => h.tips.index && far(h) < place.gap * 4).sort((a, b) => far(a) - far(b))[0] : null
  if (place) {
    outlined(view, place.line, 5, C.good)
    if (place.spot) {
      const r = Math.max(13, Math.min(24, place.gap * .3)), tip = (near || hands.find(h => h.role === 'fretting'))?.tips[finger]
      if (tip && !good && Math.hypot(tip[0] - place.spot[0], tip[1] - place.spot[1]) > place.gap) path(view, [tip, place.spot], 5, C.line, [4, 14])
      view.beginPath(); view.arc(...place.spot, r + beat * 5, 0, 7); view.lineWidth = 12; view.strokeStyle = C.ink; view.stroke(); view.lineWidth = 6; view.strokeStyle = good ? C.good : C.line; view.stroke()
    } else { view.beginPath(); view.arc(...place.line[0], 12 + beat * 4, 0, 7); view.lineWidth = 5; view.strokeStyle = C.line; view.stroke() }
  }
  for (const h of hands) if (h.role === 'fretting' || h === near) TIPS.forEach((name, i) => {
    const p = h.tips[name], used = name === finger
    if (!p) return
    view.beginPath(); view.arc(...p, used ? 21 + beat * 4 : 12, 0, 7); view.fillStyle = used ? C.good : C.ink; view.fill()
    view.lineWidth = 4; view.strokeStyle = used ? C.ink : C.line; view.stroke()
    words(view, String(i + 1), p[0], p[1] + 1, used ? 25 : 15, used ? C.ink : C.line)
  })
  if (key) path(view, [[w * .06, h * .1], [w * .94, h * .1], [w * .94, h * .82], [w * .06, h * .82], [w * .06, h * .1]], 7, C.line, [22, 20])
  if (text) banner(view, text, good)
  if (also) banner(view, also, false, {size: 28, y: h * .1 - 20}) // on the dashed frame, away from the finger advice
}
