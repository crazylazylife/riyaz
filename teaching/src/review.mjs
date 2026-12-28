import {LESSONS, content} from '../lessons/index.mjs'
import {FACTORY_MODEL} from './sarvam.mjs'
import {VOICES, inScript, pickVoice} from './voices.mjs'

// Looks back at one day of practice with an open-weight model from Sarvam's Token Factory.
// The page sends counts and seconds only. Every word the model reads is written here, so nobody can put words in its prompt.
const NOTES = {bansuri: ['lowDha', 'Sa', 'Re', 'Ga'], guitar: ['C4', 'D4', 'E4', 'F4', 'G4']}
const COUNTS = ['right', 'low', 'high', 'octave', 'short', 'silent', 'missed']
const HOLD = {bansuri: ['raise', 'lower', 'head', 'tips', 'deep', 'ring', 'lipsDown', 'lipsUp', 'cover', 'lift', 'silence', 'air', 'unsteady', 'hard', 'moved'],
  guitar: ['apart', 'pluck', 'string', 'tuneLow', 'tuneHigh', 'moved']}
const ADVICE = {
  bansuri: {low: 'Check that no extra hole is covered, and listen to the note before playing it.', high: 'Check that every hole of this note is fully closed, and listen to the note before playing it.', octave: 'Blow more gently.', short: 'Take a fuller breath and let it out slowly.', silent: 'Blow a softer, narrower stream of air across the hole.', missed: 'Play it slowly on its own a few times.'},
  guitar: {low: 'Check the string and the fret, and that the string is in tune.', high: 'Check the string and the fret, and that the string is in tune.', octave: 'Check that it is the right string.', short: 'Pluck once and let the note ring until it fades.', silent: 'Pluck once, firmly.', missed: 'Play it slowly on its own a few times.'}
}
const MEANS = {low: 'came out too low', high: 'came out too high', octave: 'came out in the wrong octave', short: 'was right but stopped early or wavered', silent: 'did not sound', missed: 'was not right yet'}
const HAPPENED = {raise: 'the far end of the flute hung low', lower: 'the far end of the flute was too high', head: 'the head was bent', tips: 'the holes were closed with the fingertips', deep: 'the fingers lay too far across', ring: 'the ring finger lay too far across its hole',
  lipsDown: 'the flute sat too high on the lips', lipsUp: 'the flute sat too low on the lips', cover: 'a hole was left open', lift: 'a finger stayed down on a hole', silence: 'no sound came at first', air: 'there was air without a note', unsteady: 'the breath was uneven', hard: 'the breath was too strong', moved: 'the instrument moved while it had to be held still',
  apart: 'the hands were too close together', pluck: 'the string was not heard', string: 'another string was plucked', tuneLow: 'the string was tuned a little low', tuneHigh: 'the string was tuned a little high'}
const whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most
const entries = o => o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o) : null
const lessonsOf = instrument => LESSONS.filter(l => l.instrument === instrument)

// {instrument, notes: {Sa: {right, low, ..., seconds}}, parts: [{lesson, step, seconds}], hold: {raise: 2}} → the same, or null if anything else is in it
export function validDay(d) {
  const notes = entries(d?.notes), hold = entries(d?.hold)
  if (!Object.hasOwn(NOTES, d?.instrument) || !notes || !hold || !Array.isArray(d.parts) || d.parts.length > 60) return null
  if (!notes.every(([n, c]) => NOTES[d.instrument].includes(n) && entries(c)?.every(([k, v]) => k === 'seconds' ? whole(v, 86400) : COUNTS.includes(k) && whole(v, 5000)))) return null
  if (!hold.every(([k, v]) => HOLD[d.instrument].includes(k) && whole(v, 5000))) return null
  if (!d.parts.every(p => p && lessonsOf(d.instrument).find(l => l.id === p.lesson)?.steps[p.step] && whole(p.step, 60) && whole(p.seconds, 86400))) return null
  return notes.length || d.parts.length ? {instrument: d.instrument, notes: d.notes, hold: d.hold, parts: d.parts} : null
}
const STEP = {camera: 'opening the camera', hold: 'holding the flute', hands: 'holding the guitar', fingers: 'placing the fingers', lips: 'placing the lips', blow: 'the first sound', breaths: 'five steady breaths', tune: 'tuning the string', pluck: 'the first pluck', rings: 'five clean plucks'}
const KIND = {explain: 'listening to the introduction', show: 'watching how it is played', listen: 'listening to the note', sing: 'singing the note', play: 'playing the note', reflect: 'daily practice', tune: 'playing the tune', try: 'trying it'}

// What happened, most important first. Deciding this here keeps the model to the wording and the plan.
export function factsOf(day, locale = 'en-IN') {
  const {instrument} = day, en = content('en-IN'), titles = l => content(locale)[l + '.title'] // as the learner sees them
  const slips = Object.entries(day.notes).map(([note, c]) => {
    const wrong = COUNTS.slice(1).map(k => [k, c[k] || 0]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]), missed = wrong.reduce((n, [, x]) => n + x, 0)
    return {about: note, missed, right: c.right || 0, how: wrong[0]?.[0]}
  }).filter(s => s.missed).sort((a, b) => b.missed / (b.missed + b.right) * Math.sqrt(b.missed) - a.missed / (a.missed + a.right) * Math.sqrt(a.missed)).slice(0, 3)
  const hold = Object.entries(day.hold).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => ({about: 'hold:' + k}))
  const slow = day.parts.filter(p => p.seconds >= 20).sort((a, b) => b.seconds - a.seconds).slice(0, 2)
    .map(p => { const [kind, , , check] = LESSONS.find(l => l.id === p.lesson).steps[p.step]; return {lesson: titles(p.lesson), part: STEP[check] || KIND[kind]} })
  return {
    slips: [...slips.map(s => ({about: s.about, note: en['note.' + s.about], happened: MEANS[s.how], often: s.missed > s.right ? 'most of the time' : 'now and then', advice: ADVICE[instrument][s.how]})),
      ...hold.map(h => ({about: h.about, happened: HAPPENED[h.about.slice(5)], advice: en['check.' + h.about.slice(5)]}))],
    wentWell: Object.entries(day.notes).filter(([n, c]) => c.right >= 2 && c.right > 2 * (slips.find(s => s.about === n)?.missed || 0)).map(([n]) => en['note.' + n]).slice(0, 3),
    slowest: slow, practised: [...new Set(day.parts.map(p => titles(p.lesson)))]
  }
}

const TEXT = 260
export function checkReview(r, facts, instrument, locale) {
  const ids = facts.slips.map(s => s.about), known = lessonsOf(instrument).map(l => l.id)
  if (!r || !Array.isArray(r.slips) || !Array.isArray(r.plan)) return 'shape'
  if (r.slips.length !== ids.length || new Set(r.slips.map(s => s.about)).size !== ids.length || !r.slips.every(s => ids.includes(s.about))) return 'slips'
  if (r.plan.length !== 3 || new Set(r.plan.map(p => p.lesson)).size !== 3 || !r.plan.every(p => known.includes(p.lesson) && Number.isInteger(p.minutes) && p.minutes >= 2 && p.minutes <= 10)) return 'plan'
  if (!!facts.slowest.length !== !!r.slow) return 'slow'
  for (const t of [r.opening, ...r.slips.map(s => s.text), ...r.plan.map(p => p.text), ...(r.slow ? [r.slow] : [])]) {
    if (typeof t !== 'string' || !t.trim() || t.length > TEXT) return 'length'
    if (/[{}<>*#_\n]|https?:/u.test(t) || /\p{Nd}/u.test(t)) return 'format'
    if (!inScript(t.replace(/\b[CDEFG]\b/g, ''), locale) || (locale !== 'en-IN' && /[A-Za-z]{2}/.test(t))) return 'script'
  }
  return null
}
const schemaFor = (facts, instrument) => {
  const text = {type: 'string'}, object = properties => ({type: 'object', additionalProperties: false, required: Object.keys(properties), properties}), ids = facts.slips.map(s => s.about)
  return object({opening: text, slips: {type: 'array', items: object({about: ids.length ? {type: 'string', enum: ids} : text, text})}, slow: text,
    plan: {type: 'array', items: object({lesson: {type: 'string', enum: lessonsOf(instrument).map(l => l.id)}, minutes: {type: 'integer'}, text})}})
}
export function reviewMessages(day, facts, locale) {
  const {language, script} = VOICES[locale], t = content(locale), en = content('en-IN')
  const names = Object.fromEntries(NOTES[day.instrument].map(n => [en['note.' + n], t['note.' + n]]))
  return [{role: 'system', content: `You are a warm, patient Indian music guru. An adult beginner has finished today's ${day.instrument} practice. Look back at it with them and plan tomorrow.
Write everyday spoken ${language}, in ${script} script, the way a native speaker talks to a learner they respect. Avoid gendered words for yourself and the learner. Short sentences, simple words, never scolding.
Use only the facts given. Never guess a reason, and never mention anything that is not in the facts. Say how something went in words. Write no digits, counts or scores anywhere in the texts.
Return JSON:
opening: one or two sentences. Praise the notes in wentWell by name, or name what was practised if it is empty. No advice here.
slips: exactly one entry for each item in slips, with the same about, in the same order. One sentence on what happened and how often, and one that gives its advice, in your own ${language}. Empty list if there are none.
slow: one or two sentences on where most of the time went, from slowest, and that taking time there is fine. Name the part and the lesson. Empty text if slowest is empty.
plan: exactly three different lessons for tomorrow, in the order to play them, with whole minutes from 2 to 10, about fifteen in all. Start with an easy one to warm up, then what slipped most or took longest, and end with something enjoyable that the learner is ready for. text is one sentence saying what to do in it and what to listen for. The title is shown above it, so do not repeat the title or name of the lesson. Choose only from lessons, and do not jump far ahead of what was practised.
Write the notes like this: ${JSON.stringify(names)}. Use no other Latin letters.`},
  {role: 'user', content: JSON.stringify({...facts, lessons: lessonsOf(day.instrument).map(l => ({id: l.id, title: en[l.id + '.title'], notes: [...new Set(l.notes)].map(n => en['note.' + n]).join(' ')}))})}]
}

export class Review {
  constructor({speech, log = () => {}}) { Object.assign(this, {speech, log}) }
  async write(day, {locale, voice, sarvam}) {
    const facts = factsOf(day, locale), messages = reviewMessages(day, facts, locale)
    for (let round = 0; round < 2; round++) { // one more try if a check fails, then the page shows the notes alone
      const raw = await sarvam.chat(messages, {model: FACTORY_MODEL, maxTokens: 1600, temperature: .4, schema: schemaFor(facts, day.instrument), kind: 'review', timeout: 40000})
      const problem = checkReview(raw, facts, day.instrument, locale)
      if (problem) { this.log('review rejected for ' + problem); continue }
      // Aloud, the main points: a minute of speech costs more than the review itself.
      const {opening, slips, slow, plan} = raw, said = [opening, ...slips.slice(0, 2).map(s => s.text), slow].filter(Boolean).join(' ')
      return {opening, slips, slow, plan: plan.map(p => ({...p, title: content(locale)[p.lesson + '.title']})), speechUrl: this.speech.register(said, locale, pickVoice(locale, voice), sarvam, true), model: FACTORY_MODEL}
    }
    throw Error('no usable review')
  }
}
