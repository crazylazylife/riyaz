import {existsSync, readFileSync} from 'node:fs'

const dir = new URL('./locales/', import.meta.url)
export const SOURCE_LOCALE = 'en-IN'
const RATIO = {lowDha: -3, Sa: 0, Re: 2, Ga: 4}
const HOLES = {lowDha: '111110', Sa: '111000', Re: '110000', Ga: '100000'}
const GUITAR_HZ = {C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392}
const FRET = {C4: 1, D4: 3, E4: 0, F4: 1, G4: 3}
const STRING = {C4: 2, D4: 2} // the others are on the thinnest, string 1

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
// A tune in short parts, then whole. Each part is written as note:beats. All of them are traditional, out of copyright or our own.
const tune = (id, parts, before = []) => {
  const notes = parts.map(p => p.split(' ').map(n => { const [note, beats = 1] = n.split(':'); return {note, beats: Number(beats)} })), all = notes.flat()
  let from = 0
  const spans = notes.map(p => [from, from += p.length])
  return {id, instrument: id.split('-')[0], section: 'music', notes: all.map(n => n.note), beats: all.map(n => n.beats), holds: all.map(() => 100), phrase: true, tune: true,
    steps: [['explain', 'why'], ...before, ...spans.map(s => ['tune', 'common.part', null, null, {span: s}]), ['tune', 'common.whole', null, null, {span: [0, all.length], whole: true}]]}
}
// How each note is fingered, said while a tune is learnt. These are the lines of the first lessons, so they are bought only once.
const FINGERING = {lowDha: 'bansuri-tune-bhupali.how', Sa: 'bansuri-sa-01.how', Re: 'bansuri-re-01.how', Ga: 'bansuri-ga-01.how',
  E4: 'guitar-e-01.how', F4: 'guitar-f-01.how', G4: 'guitar-g-01.how', C4: 'common.second', D4: 'common.second'}
const hintsFor = (lesson, t) => lesson.tune ? Object.fromEntries([...new Set(lesson.notes)].map(n => [n, t[FINGERING[n]]])) : null
const SECOND = [['show', 'common.tuneSecond', null, null, {note: 'E4'}], ['show', 'common.second', null, null, {note: 'D4'}]]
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
  taught('guitar-efg-01', 'guitar', ['E4', 'F4', 'G4', 'F4', 'E4'], phrase),
  tune('bansuri-tune-buns', ['Ga Re Sa:2 Ga Re Sa:2', 'Sa:.5 Sa:.5 Sa:.5 Sa:.5 Re:.5 Re:.5 Re:.5 Re:.5', 'Ga Re Sa:2']),
  tune('bansuri-tune-mary', ['Ga Re Sa Re Ga Ga Ga:2', 'Re Re Re:2 Ga Ga Ga:2', 'Ga Re Sa Re Ga Ga Ga', 'Ga Re Re Ga Re Sa:3']),
  tune('bansuri-tune-bhupali', ['Sa Re Ga:2 Re Sa:2', 'Ga Re Sa lowDha:2', 'lowDha Sa Re Ga:2 Re Sa:3'], [['show', 'how', null, null, {note: 'lowDha'}]]),
  tune('guitar-tune-evening', ['E4 F4 G4:2 F4 E4:2', 'G4 G4 F4:2 E4 F4:2', 'E4 F4 G4 F4 E4:3']),
  tune('guitar-tune-ode', ['E4 E4 F4 G4 G4 F4 E4 D4', 'C4 C4 D4 E4 E4:1.5 D4:.5 D4:2', 'E4 E4 F4 G4 G4 F4 E4 D4', 'C4 C4 D4 E4 D4:1.5 C4:.5 C4:2'], SECOND),
  tune('guitar-tune-mary', ['E4 D4 C4 D4 E4 E4 E4:2', 'D4 D4 D4:2 E4 G4 G4:2', 'E4 D4 C4 D4 E4 E4 E4', 'E4 D4 D4 E4 D4 C4:3'], SECOND)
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

// What each step is called on the page.
const stepNames = (steps, t) => { let part = 0; return steps.map(([kind, , , check, more]) => more?.whole ? t['ui.whole'] : more?.span ? t['ui.part'].replace('{n}', ++part) : t['ui.' + check] || t['ui.' + kind]) }
export function catalog(instrument, locale) {
  const t = content(locale)
  return LESSONS.filter(l => l.instrument === instrument)
    .map(l => ({lessonId: l.id, instrument, title: t[l.id + '.title'], section: l.section || 'basics', steps: stepNames(l.steps, t), notes: l.phrase && !l.tune ? l.notes : [...new Set(l.notes)],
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
    lessonId: id, instrument: lesson.instrument, locale, title: t[id + '.title'], phrase: !!lesson.phrase, tune: !!lesson.tune, targets, beats: lesson.beats || null,
    noteNames: Object.fromEntries(lesson.notes.map(n => [n, t['note.' + n]])),
    frets: flute ? null : Object.fromEntries(lesson.notes.map(n => [n, FRET[n]])),
    strings: flute ? null : STRING,
    openHz: flute ? null : GUITAR_HZ.E4,
    checks: lesson.checks ? checkLines(locale, lesson.instrument) : null,
    tuned: id === 'bansuri-sa-01' ? t['common.tuned'] : null,
    hints: hintsFor(lesson, t),
    // What the guru may say about the hold while a note is practised, when the video shows a lasting reason.
    tips: flute && !lesson.checks ? Object.fromEntries(TIP_KEYS.map(k => [k, t['check.' + k]])) : null,
    steps: lesson.steps.map(([kind, key, diagram = null, check = null, more = {}]) =>
      ({kind, diagram, check, ...more, text: t[key.includes('.') ? key : id + '.' + key]}))
  }
}

// Every fixed line the guru can speak in one language. Used for cost estimates and pre-rendering.
export function spokenLines(locale, lessonId) {
  const t = content(locale)
  const ids = LESSONS.filter(l => !lessonId || l.id === lessonId)
  const lines = ids.flatMap(l => l.steps.map(([, key]) => t[key.includes('.') ? key : l.id + '.' + key]))
  for (const l of ids) lines.push(...Object.values(hintsFor(l, t) || {}))
  for (const l of ids) if (l.checks) lines.push(...Object.values(checkLines(locale, l.instrument)))
  if (ids.some(l => l.id === 'bansuri-sa-01')) lines.push(t['common.tuned'])
  if (ids.some(l => l.tune)) lines.push(t['common.tuneGood'], t['common.tuneAgain'])
  if (ids.some(l => !l.checks && !l.tune)) lines.push(t['common.easier'], t['common.rest']) // said only when a note is practised
  return [...new Set(lines)]
}
