// What the guru can judge from one camera view. Pure functions, so the rules can be tested without a camera.
// Input is what prototype/vision.mjs measures: 21 joints per hand, the mouth, the eyes, and a flute line from lips to far end.
// These are estimates. They never say that a hole is airtight: only the sound can show that.
// Lip and finger limits were set from one experienced player's clip (151 frames, 26 Dec 2026), not from learners.
// There the line sat 0.13 face widths above the mouth point (middle 90%: 0.18 above to 0.01 above) and crossed
// the near index finger 0.8 joints from its tip. Widen or narrow them when labelled learner footage exists.
export const LIMITS = {rise: 14, drop: 38, roll: 14, lipAbove: -.24, lipBelow: .08, handsUp: .75}
const HANDS_MEET = .56 // between holes 3 and 4, as a share of the way from lips to far end
const degrees = (a, b) => Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0])) * 180 / Math.PI

// Where the flute crosses a finger: 0 at the tip, 1 at the first joint, 2 at the middle joint, 3 at the knuckle.
export function crossing(joints, [a, b]) {
  const side = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
  for (let i = 0; i < 3; i++) {
    const from = side(joints[i]), to = side(joints[i + 1])
    if (from === 0) return i
    if (from * to < 0) return i + from / (from - to)
  }
  return null
}
// Index and middle close their holes with the middle section, ring with the soft pad near the tip.
// The far hand is seen in few frames and its joints wander, so there only clear fingertip playing is corrected.
const PART = {near: {index: [.35, 2.6], middle: [.35, 2.6], ring: [0, 1.6]}, far: {index: [.35, 3], middle: [.35, 3], ring: [0, 3]}}
const JOINTS = {index: [8, 7, 6, 5], middle: [12, 11, 10, 9], ring: [16, 15, 14, 13]}
export function handOnFlute(hand, pair, place = 'near') {
  const limits = PART[place]
  const parts = {}, at = {}
  for (const [name, joints] of Object.entries(JOINTS)) {
    const x = at[name] = crossing(joints.map(j => hand[j]), pair)
    parts[name] = x === null ? null : x < limits[name][0] ? 'tips' : x > limits[name][1] ? (name === 'ring' ? 'ring' : 'deep') : true
  }
  const seen = Object.values(parts).filter(v => v !== null)
  // Two of three fingers must be readable before saying anything about a hand.
  return {parts, crossings: at, verdict: seen.length < 2 ? null : seen.find(v => v !== true) || true}
}

// A hand on the far end of the flute is often taken for a second, much weaker face, and with two faces nothing is measured.
// In a learner's recording (26 Dec 2026) the face scored 0.90 to 0.98 and the hand 0.35 to 0.63. A second person scores like the first and stays.
export function clearFaces(found) {
  const score = d => d.categories?.[0]?.score ?? 1, best = Math.max(...found.map(score))
  return found.filter(d => score(d) > best - .25)
}

// Every item is true, the name of a correction, or null when it cannot be seen.
export function posture({hands = [], mouth, size, eyes}, pair) {
  // Losing sight of something does not mean the learner has it wrong. A flute across the mouth hides the face, and lifted
  // fingers hide the flute. So these say what was really seen: nobody there, or a face whose hands are not up at the mouth.
  const top = hand => Math.min(...[8, 12, 16].map(i => hand[i][1]))
  const out = {away: !mouth && !hands.length, down: mouth ? !hands.some(h => top(h) < mouth[1] + size * LIMITS.handsUp) : null, face: mouth ? true : null, nearSeen: null, farSeen: null, head: null, flute: null, level: null, lips: null, near: null, far: null, parts: []}
  if (eyes) out.head = Math.abs(degrees(...eyes)) <= LIMITS.roll ? true : 'head'
  if (mouth && hands.length === 2) out.nearSeen = out.farSeen = true
  if (!mouth || !pair) return out
  const [a, b] = pair, tilt = degrees(a, b)
  out.flute = true
  out.level = tilt > LIMITS.drop ? 'raise' : tilt < -LIMITS.rise ? 'lower' : true
  const below = (a[1] + (mouth[0] - a[0]) * (b[1] - a[1]) / (b[0] - a[0] || 1) - mouth[1]) / size
  out.below = below; out.tilt = tilt
  out.lips = below < LIMITS.lipAbove ? 'lipsDown' : below > LIMITS.lipBelow ? 'lipsUp' : true
  // Hands around a flute hide each other, so often only one is found. Each is judged alone, by its place along the tube.
  const reach = h => ([8, 12, 16].reduce((n, i) => n + h[i][0], 0) / 3 - a[0]) / (b[0] - a[0] || 1)
  const ordered = [...hands].sort((x, y) => reach(x) - reach(y)).map((h, i) => {
    const at = reach(h), place = hands.length === 2 ? ['near', 'far'][i] : at < HANDS_MEET ? 'near' : 'far'
    return {hand: h, at, place, ...handOnFlute(h, pair, place)}
  })
  for (const {place, verdict} of ordered) { out[place + 'Seen'] = true; out[place] = verdict }
  out.parts = ordered
  return out
}

// Compares what the camera makes of each hole with the note's pattern ('1' closed). True, 'cover', 'lift', or null when it cannot tell.
export function fingering({states, raised} = {}, holes) {
  return [...holes].map((want, i) => {
    const got = states?.[i] === '●' ? '1' : states?.[i] === '○' || raised?.[i] === true ? '0' : null
    return got === null ? null : got === want ? true : want === '1' ? 'cover' : 'lift'
  })
}
// How the near hand closes its holes, leaving out the fingers this note lifts.
// A finger that is up in the air is not badly placed: it is missing, and fingering() says so.
export function closing({parts}, holes, raised = []) {
  const near = parts.find(h => h.place === 'near'), used = ['index', 'middle', 'ring'].filter((_, i) => holes[i] === '1' && raised?.[i] !== true).map(n => near?.parts[n] ?? null).filter(v => v !== null)
  return used.length ? used.find(v => v !== true) || true : null
}

export const CHECKS = {
  hold: ['flute', 'nearSeen', 'farSeen', 'level', 'head'],
  fingers: ['near', 'far'],
  lips: ['lips', 'head'],
  hands: ['bothHands', 'apart']
}
// Guitar: only whether both hands can be seen, and lie apart along the neck. Which string or fret a finger is on cannot be told yet, so nothing is said about it.
export const onGuitar = ({hands, status, neck = null}) => ({
  face: true, flute: true, nearSeen: true, parts: [], // the learner's face may be out of the picture, and there is no flute to look for
  bothHands: status === 'ambiguous' ? null : hands.length === 2 || 'hands',
  inView: neck || hands.length === 2 ? true : status === 'ambiguous' ? null : 'hands', // enough to mark the place for a note
  apart: hands.length === 2 ? hands.some(h => h.role) || 'apart' : null
})
const OPTIONAL = new Set(['far', 'farSeen'])
const UNSEEN = {nearSeen: 'hands', farSeen: 'hands', near: 'hands', far: 'hands'}

// Collects frames. An item is settled once it was right in most of the frames where it could be seen,
// so one lost or lucky frame neither fails nor passes anyone.
export class Gate {
  constructor(items, {windowMs = 6000, frames = 5, share = .7, spanMs = 1200, wrong = .6, patienceMs = 4000} = {}) {
    Object.assign(this, {items, windowMs, frames, share, spanMs, wrong, patienceMs, seen: [], done: new Set(), skipped: new Set(), start: null})
  }
  push(timeMs, values) {
    this.start ??= timeMs
    this.seen.push({timeMs, values})
    while (timeMs - this.seen[0].timeMs > this.windowMs) this.seen.shift()
    for (const item of this.items) {
      if (this.done.has(item)) continue
      const known = this.seen.filter(s => s.values[item] !== null && s.values[item] !== undefined)
      const right = known.filter(s => s.values[item] === true).length
      if (known.length >= this.frames && known.at(-1).timeMs - known[0].timeMs >= this.spanMs && right / known.length >= this.share) this.done.add(item)
    }
    return this.finished
  }
  get finished() { return this.items.every(i => this.done.has(i) || this.skipped.has(i)) }
  // The camera often loses the far hand behind the flute. After asking once, go on and say it was not checked.
  skip(item) { if (!OPTIONAL.has(item)) return false; this.skipped.add(item); return true }
  // The first unsettled item and what is mostly wrong with it. Between right and clearly wrong, the guru keeps looking. Nothing is said before the view has filled up.
  advice(timeMs) {
    if (this.start === null || timeMs - this.start < this.patienceMs) return null
    const item = this.items.find(i => !this.done.has(i) && !this.skipped.has(i))
    if (!item) return null
    const known = this.seen.map(s => s.values[item]).filter(v => v !== null && v !== undefined)
    if (known.length < this.frames) {
      const most = k => this.seen.filter(s => s.values[k] === true).length * 2 > this.seen.length
      return {item, key: !most('face') ? 'face' : !most('flute') ? 'flute' : UNSEEN[item] || 'flute', unseen: true}
    }
    const counts = {}
    for (const v of known) if (v !== true) counts[v] = (counts[v] || 0) + 1
    const [key, n] = Object.entries(counts).sort((x, y) => y[1] - x[1])[0] || []
    return n / known.length >= this.wrong ? {item, key, unseen: false} : null
  }
}

// After every item looked right once, the learner holds the whole position still. The count restarts when a fault, a lost view
// or a moved flute lasts, and the finished hold must be right in most frames. Single bad frames are camera noise.
export class Steady {
  constructor(items, {holdMs = 2000, share = .8, lapseMs = 600, tilt = 5, shift = .12} = {}) {
    Object.assign(this, {items, holdMs, share, lapseMs, tilt, shift, frames: [], why: {}, best: 0, restarts: 0})
  }
  fault(v) {
    const wrong = this.items.find(i => typeof v[i] === 'string')
    if (wrong) return v[wrong]
    // Fingers were read just before the hold. While that hand stays on the flute, an unreadable joint is not a fault.
    const lost = this.items.find(i => v[i] !== true && !OPTIONAL.has(i) && !(i === 'near' && v.nearSeen))
    if (lost || !v.flute) return v.face ? (v.flute ? UNSEEN[lost] : 'flute') || 'flute' : 'face'
    const middle = k => this.frames.map(f => f[k]).filter(Number.isFinite).sort((a, b) => a - b)
    const [tilts, belows] = [middle('tilt'), middle('below')]
    if (tilts.length >= 3 && (Math.abs(v.tilt - tilts[tilts.length >> 1]) > this.tilt || Math.abs(v.below - belows[belows.length >> 1]) > this.shift)) return 'moved'
    return null
  }
  push(timeMs, values) {
    if (this.finished) return true
    const fault = this.fault(values)
    if (!this.frames.length && fault) { this.blame(fault); return false } // the count starts on a good frame
    this.frames.push({timeMs, fault, tilt: fault ? NaN : values.tilt, below: fault ? NaN : values.below})
    const late = this.frames.filter(f => timeMs - f.timeMs <= this.lapseMs), bad = late.filter(f => f.fault)
    const over = timeMs - this.frames[0].timeMs >= this.holdMs, right = this.frames.filter(f => !f.fault).length / this.frames.length
    if ((bad.length >= 3 && bad.length * 2 > late.length) || (over && (right < this.share || this.frames.length < 8))) {
      this.frames.forEach(f => f.fault && this.blame(f.fault))
      this.frames = []; this.restarts++
    } else if (over && !fault) this.finished = true
    return !!this.finished
  }
  blame(key) { this.why[key] = (this.why[key] || 0) + 1 }
  held(timeMs) { return this.finished ? 1 : this.frames.length ? Math.min(1, (timeMs - this.frames[0].timeMs) / this.holdMs) : 0 }
  // What most often broke the hold since the last time this was asked.
  advice() {
    const [key] = Object.entries(this.why).sort((a, b) => b[1] - a[1])[0] || []
    this.why = {}
    return key ? {key} : null
  }
}

// Watches all the time and picks the one thing to show on the video. It needs most of the last moments to agree,
// and keeps a direction up until it is clearly put right, so arrows do not flicker.
export class Sight {
  constructor({windowMs = 1800, frames = 5, start = .65, stay = .35, sayMs = 4000, gapMs = 12000, times = 2} = {}) {
    Object.assign(this, {windowMs, frames, start, stay, sayMs, gapMs, times, seen: [], now: null, said: {}, saidAt: -Infinity})
  }
  clear() { this.seen = []; this.now = null }
  push(timeMs, values) {
    this.seen.push({timeMs, values})
    while (timeMs - this.seen[0].timeMs > this.windowMs) this.seen.shift()
  }
  // items: what matters in this step, most important first. 'holes' looks at each hole of the note.
  fault(timeMs, items) {
    const found = this.find(items)
    this.now = found && {...found, since: this.now?.key === found.key && this.now.hole === found.hole ? this.now.since : timeMs}
    return this.now
  }
  find(items) {
    if (!items.length || this.seen.length < this.frames) return null
    const same = (key, hole) => this.now?.key === key && this.now.hole === hole
    const share = k => this.seen.filter(s => s.values[k] === true).length / this.seen.length
    // Told only with proof: nobody in view, or hands that are clearly not at the mouth. Otherwise the camera has lost sight, and that is not the learner's fault.
    for (const [k, key, proof] of [['face', 'face', 'away'], ['flute', 'flute', 'down'], ['nearSeen', 'hands']]) if (share(k) < (same(key) ? .5 : .25)) return !proof || share(proof) >= (same(key) ? .35 : .6) ? {key, unseen: true} : null
    for (const item of items) for (const hole of item === 'holes' ? [0, 1, 2, 3, 4, 5] : [undefined]) {
      const known = this.seen.map(s => hole === undefined ? s.values[item] : s.values.holes?.[hole]).filter(v => v !== null && v !== undefined)
      if (known.length < this.frames) continue
      const counts = {}
      for (const v of known) if (v !== true) counts[v] = (counts[v] || 0) + 1
      const [key, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || []
      if (key && n / known.length >= (same(key, hole) ? this.stay : this.start)) return {key, hole}
    }
    return null
  }
  // The arrow is always there. The voice helps only when it was not enough, and does not nag.
  toSay(timeMs, {waited = this.sayMs} = {}) {
    const f = this.now
    if (!f || timeMs - f.since < waited || timeMs - this.saidAt < this.gapMs || (this.said[f.key] || 0) >= this.times) return null
    this.said[f.key] = (this.said[f.key] || 0) + 1; this.saidAt = timeMs
    return f.key
  }
}
// Where a note lies on the learner's own neck, from the nut and the fret wires that prototype/neck.mjs found (each line runs from the thick
// string's side to the thin one's). It is a mark to aim for. The camera cannot see whether a finger presses there, so nothing is judged from it.
export function placeOnNeck(neck, fret, string = 1) {
  if (!neck || fret === null || fret === undefined || neck.frets.length < 5) return null
  const share = .92 - (string - 1) * .84 / 5, at = ([a, b]) => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]
  const wires = [neck.nut, ...neck.frets.map(f => f.line)].map(at), [p, q] = [wires[Math.max(0, fret - 1)], wires[Math.max(1, fret)]]
  // A finger presses just behind the wire, not on it.
  return {spot: fret ? [p[0] + (q[0] - p[0]) * .68, p[1] + (q[1] - p[1]) * .68] : null, line: [wires[0], wires[5]], gap: Math.hypot(q[0] - p[0], q[1] - p[1])}
}
