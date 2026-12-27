import {existsSync, readFileSync} from 'node:fs'

const dir = new URL('./locales/', import.meta.url)
export const SOURCE_LOCALE = 'en-IN'
const RATIO = {Sa: 0, Re: 2, Ga: 4}
const HOLES = {Sa: '111000', Re: '110000', Ga: '100000'}
const GUITAR_HZ = {E4: 329.63, F4: 349.23, G4: 392}
const FRET = {E4: 0, F4: 1, G4: 3}

// Suggestions the coach model may pass on. Written by us, so it never has to invent technique.
const TIPS = {
  bansuri: {
    silence: 'Blow a softer, narrower stream of air, like cooling tea.',
    short: 'Take a fuller breath and let it out slowly.',
    unsteady: 'Keep the breath even from beginning to end.',
    octave_high: 'Blow more gently.'
  },
  guitar: {
    silence: 'Pluck once, firmly, and let the note ring.',
    short: 'Pluck once and let the note ring until it fades.',
    unsteady: 'Pluck once and leave the note alone while it rings.'
  }
}

// Guitar starts with both hands in view, one string in tune and one clean pluck. What the camera cannot tell yet is left to the ear.
const guitarHello = {
  id: 'guitar-hello-01', instrument: 'guitar', notes: [], holds: [], checks: true,
  steps: [['explain', 'welcome', null, 'camera'], ['show', 'parts', 'parts'], ['show', 'hold', null, 'hands'],
    ['try', 'tune', 'open', 'tune'], ['try', 'try', 'open', 'pluck'], ['reflect', 'riyaz', 'open', 'rings']]
}
// The first flute lesson is about the body, so each step names what the camera or microphone must confirm.
const flutePosture = {
  id: 'bansuri-hello-01', instrument: 'bansuri', notes: [], holds: [], checks: true,
  steps: [['explain', 'welcome', 'player', 'camera'], ['show', 'parts', 'parts'], ['show', 'hold', 'player', 'hold'],
    ['show', 'fingers', 'fingers', 'fingers'], ['show', 'lips', 'lips', 'lips'], ['try', 'try', 'blow', 'blow'], ['reflect', 'riyaz', 'blow', 'breaths']]
}
const TIP_KEYS = ['raise', 'lower', 'head', 'tips', 'deep', 'ring', 'lipsDown', 'lipsUp', 'cover', 'lift']
const GUITAR_LINES = ['hands', 'apart', 'pluck', 'string', 'tuneLow', 'tuneHigh'], SHARED_LINES = ['hands', 'good', 'steady', 'again']
export const checkLines = (locale, instrument = 'bansuri') => Object.fromEntries(Object.entries(content(locale)).filter(([k]) => k.startsWith('check.')).map(([k, v]) => [k.slice(6), v])
  .filter(([k]) => SHARED_LINES.includes(k) || GUITAR_LINES.includes(k) === (instrument === 'guitar')))
const taught = (id, instrument, notes, holds) => ({
  id, instrument, notes, holds, phrase: new Set(notes).size > 1,
  steps: [['explain', 'why'], ['show', 'how', 'note'], ['listen', 'common.listen', 'note'],
    ['sing', 'common.sing', 'note'], ['play', 'play', 'note'], ['reflect', 'riyaz']]
})
const ladder = [1000, 1000, 2000]
const phrase = Array(5).fill(600)
export const LESSONS = [
  flutePosture,
  taught('bansuri-sa-01', 'bansuri', ['Sa', 'Sa', 'Sa'], ladder),
  taught('bansuri-re-01', 'bansuri', ['Re', 'Re', 'Re'], ladder),
  taught('bansuri-ga-01', 'bansuri', ['Ga', 'Ga', 'Ga'], ladder),
  taught('bansuri-srg-01', 'bansuri', ['Sa', 'Re', 'Ga', 'Re', 'Sa'], phrase),
  guitarHello,
  taught('guitar-e-01', 'guitar', ['E4', 'E4', 'E4'], ladder),
  taught('guitar-f-01', 'guitar', ['F4', 'F4', 'F4'], ladder),
  taught('guitar-g-01', 'guitar', ['G4', 'G4', 'G4'], ladder),
  taught('guitar-efg-01', 'guitar', ['E4', 'F4', 'G4', 'F4', 'E4'], phrase)
]

const texts = new Map()
export function hasContent(locale) {
  return /^[a-z]{2}-IN$/.test(locale) && existsSync(new URL(locale + '.json', dir))
}
export function content(locale) {
  if (!texts.has(locale)) {
    if (!hasContent(locale)) throw new RangeError('No lesson content for ' + locale)
    texts.set(locale, JSON.parse(readFileSync(new URL(locale + '.json', dir), 'utf8')))
  }
  return texts.get(locale)
}
export const noteName = (note, locale) => content(locale)['note.' + note]
export const tip = (lessonId, verdict) => {
  const lesson = LESSONS.find(l => l.id === lessonId)
  return (lesson && TIPS[lesson.instrument][verdict]) || null
}

export function target(instrument, note, holdMs, saHz) {
  if (instrument === 'guitar') return {note, hz: GUITAR_HZ[note], holdMs, holes: null}
  return {note, hz: Number((saHz * 2 ** (RATIO[note] / 12)).toFixed(2)), holdMs, holes: HOLES[note]}
}

export function catalog(instrument, locale) {
  const t = content(locale)
  return LESSONS.filter(l => l.instrument === instrument)
    .map(l => ({lessonId: l.id, instrument, title: t[l.id + '.title'], notes: l.phrase ? l.notes : [...new Set(l.notes)],
      noteNames: Object.fromEntries(l.notes.map(n => [n, t['note.' + n]]))}))
}

// saHz is the learner's own Sa. It has no default so a graded flute lesson cannot assume C.
export function buildLesson(id, {locale = SOURCE_LOCALE, saHz} = {}) {
  const lesson = LESSONS.find(l => l.id === id)
  if (!lesson) return null
  const flute = lesson.instrument === 'bansuri'
  if (flute && lesson.notes.length && !(saHz >= 150 && saHz <= 1000)) throw new RangeError('saHz must be between 150 and 1000')
  const t = content(locale)
  const targets = lesson.notes.map((n, i) => target(lesson.instrument, n, lesson.holds[i], saHz))
  return {
    lessonId: id, instrument: lesson.instrument, locale, title: t[id + '.title'], phrase: !!lesson.phrase, targets,
    noteNames: Object.fromEntries(lesson.notes.map(n => [n, t['note.' + n]])),
    frets: flute ? null : Object.fromEntries(lesson.notes.map(n => [n, FRET[n]])),
    openHz: flute ? null : GUITAR_HZ.E4,
    checks: lesson.checks ? checkLines(locale, lesson.instrument) : null,
    tuned: id === 'bansuri-sa-01' ? t['common.tuned'] : null,
    // What the guru may say about the hold while a note is practised, when the video shows a lasting reason.
    tips: flute && !lesson.checks ? Object.fromEntries(TIP_KEYS.map(k => [k, t['check.' + k]])) : null,
    steps: lesson.steps.map(([kind, key, diagram = null, check = null]) =>
      ({kind, diagram, check, text: t[key.includes('.') ? key : id + '.' + key]}))
  }
}

// Every fixed line the guru can speak in one language. Used for cost estimates and pre-rendering.
export function spokenLines(locale, lessonId) {
  const t = content(locale)
  const ids = LESSONS.filter(l => !lessonId || l.id === lessonId)
  const lines = ids.flatMap(l => l.steps.map(([, key]) => t[key.includes('.') ? key : l.id + '.' + key]))
  for (const l of ids) if (l.checks) lines.push(...Object.values(checkLines(locale, l.instrument)))
  if (ids.some(l => l.id === 'bansuri-sa-01')) lines.push(t['common.tuned'])
  if (ids.some(l => !l.checks)) lines.push(t['common.easier'], t['common.rest']) // said only when a note is practised
  return [...new Set(lines)]
}
