import {COACH_MODEL} from './sarvam.mjs'
import {VOICES, inScript} from './voices.mjs'

const slots = s => (s.match(/\{\w+\}/g) || []).sort().join()
const bare = s => s.replace(/\{\w+\}/g, ' ')
// Guitar notes stay as Latin letters, because that is how the screen and the coach name them. "Sarvam" and "Sarvam key" stay too.
const latin = s => [...new Set(bare(s).match(/[A-Za-z]+/g) || [])]
const letters = s => latin(s).filter(w => /^[CDEFG]$/.test(w)).sort().join()
const sentences = s => s.split(/[.!?।]+/).filter(x => /\p{L}/u.test(x)).length
const COMPANY = /सर्वम|সর্বম|சர்வம்|సర్వం|ಸರ್ವಂ|സർവം|સર્વમ|ਸਰਵਮ|ସର୍ବମ/u
export function problemWith(key, source, result, locale) {
  if (typeof result !== 'string' || !result.trim()) return 'empty'
  if (slots(result) !== slots(source)) return 'slot'
  if (letters(result) !== letters(source)) return 'guitar note'
  if (latin(result).some(w => !/^([CDEFG]|Sarvam|key)$/.test(w)) || latin(result).includes('Sarvam') !== source.includes('Sarvam') || COMPANY.test(result)) return 'stray word'
  if (result.length > source.length * (key.startsWith('ui.') ? 1.6 : 1.8) + 14) return 'too long'
  if (result.length < source.length * .4 && !key.startsWith('note.')) return 'too short'
  if (sentences(result) < sentences(source)) return 'sentence missing'
  return !inScript(bare(result).replace(/\b([CDEFG]|Sarvam|key)\b/g, ''), locale) && /\p{L}{2}/u.test(bare(source)) ? 'script' : null
}
// Sa, Re, Ga and Dha in each script. The model often leaves them in Latin letters, so they are put right here instead of paying for another try.
export const NOTES = {'mr-IN': ['सा', 'रे', 'ग', 'ध'], 'ta-IN': ['ஸா', 'ரே', 'கா', 'தா'], 'te-IN': ['సా', 'రే', 'గా', 'ధా'], 'kn-IN': ['ಸಾ', 'ರೇ', 'ಗಾ', 'ಧಾ'],
  'ml-IN': ['സാ', 'രേ', 'ഗാ', 'ധാ'], 'gu-IN': ['સા', 'રે', 'ગ', 'ધ'], 'pa-IN': ['ਸਾ', 'ਰੇ', 'ਗਾ', 'ਧਾ'], 'od-IN': ['ସା', 'ରେ', 'ଗା', 'ଧା']}
export const nativeNotes = (text, locale) => text.replace(/(?<![A-Za-z{])(Sa|Re|Ga|Dha)(?![A-Za-z}])/g, n => NOTES[locale][['Sa', 'Re', 'Ga', 'Dha'].indexOf(n)])
// Words that mean several things in English.
const PEG = 'the string sounds too LOW or HIGH in pitch. The peg is the tuning key of the guitar'
const HINTS = {
  'common.part': 'part means a short section of a tune', 'common.whole': 'tune means melody', 'common.tuneAgain': 'some musical notes went wrong', 'common.tuneSecond': PEG + '. Agree means sound the same', 'common.second': 'the string next to the thinnest one on a guitar',
  'bansuri-tune-bhupali.how': 'low means low in pitch', 'bansuri-tune-bhupali.why': 'Bhupali is the name of a raag. Low means low in pitch', 'ui.part': 'part 1, part 2 of a tune', 'ui.whole': 'the complete melody', 'ui.basics': 'heading: beginner lessons', 'ui.music': 'heading: tunes to play', 'ui.hearTune': 'button: listen to the melody', 'ui.hearSlow': 'button: listen to the melody slowly', 'ui.follow': 'the guru waits for the learner',
  'ui.review': 'heading: the music practice done today', 'ui.reviewAsk': 'button: review the music practice done today', 'ui.slips': 'heading: mistakes in the notes played today', 'ui.slow': 'heading: the parts of the lesson that took longer', 'ui.rightOf': '{n} tries were correct out of {m} tries in all. Not the right-hand side', 'ui.reviewHear': 'button: hear this read aloud', 'ui.planToday': 'heading: what to practise today', 'ui.plan': 'heading: what to practise tomorrow',
  'bansuri-hello-01.hold': 'the FLUTE points to the right of the player. No finger is pointing. The head stays upright', 'bansuri-hello-01.fingers': 'fingers lie flat across the holes. A crease is the line at a finger joint',
  'check.tuneLow': PEG, 'check.tuneHigh': PEG, 'guitar-hello-01.tune': 'the red ball and white band are on the screen. The peg is the tuning key of the guitar',
  'check.string': 'a guitar string', 'check.pluck': 'a guitar string', 'check.steady': 'keep the same position', 'check.good': 'praise for the position', 'common.tuned': 'key means the musical key, the pitch of Sa. The guru has tuned to the flute',
  'cue.low': 'the pitch was lower than the note', 'cue.high': 'the pitch was higher than the note', 'cue.short': 'the right note, but it stopped too soon', 'action.advance': 'go to the next part', 'action.reframe': 'sit so that the camera can see you',
  'guitar-e-01.title': 'the string is plucked with no fret pressed', 'ui.dir.fret0': 'the string is plucked with no fret pressed', 'ui.you': 'your own picture, mirrored', 'ui.unchecked': 'the camera could not check this',
  'ui.explain': 'name of a lesson step: understanding', 'ui.show': 'name of a lesson step: watching', 'ui.try': 'name of a lesson step: trying it', 'ui.listen': 'name of a lesson step: listening',
  'ui.sing': 'name of a lesson step: singing', 'ui.play': 'name of a lesson step: playing the instrument', 'ui.reflect': 'riyaz, daily music practice', 'ui.hold': 'name of a lesson step: how to hold the instrument', 'ui.hands': 'name of a lesson step: how to hold the instrument',
  'ui.fingers': 'name of a lesson step', 'ui.lips': 'name of a lesson step', 'ui.blow': 'name of a lesson step: blowing the flute', 'ui.tune': 'name of a lesson step: tuning a guitar string',
  'ui.breath': 'marks the hole one blows into', 'ui.closed': 'a covered finger hole', 'ui.open': 'an uncovered finger hole', 'ui.thick': 'the thickest guitar string', 'ui.thin': 'the thinnest guitar string', 'ui.air': 'the stream of breath',
  'ui.played': 'button: the note I played matched', 'ui.again': 'button: not right yet, I will try again', 'ui.edge': 'the edge of the breath hole away from the player', 'ui.softPad': 'the fleshy pad of a finger', 'ui.middlePart': 'the middle section of a finger',
  'ui.item.level': 'the flute slopes gently down', 'ui.thumbs': 'thumbs support the flute from below', 'ui.camOn': 'camera is on', 'ui.earOn': 'the guru is listening'
}

// Writes one language with sarvam-105b-conversations, which was more natural and more complete than sarvam-105b in a trial (27 Dec 2026). Lines that fail a check are asked for again, twice at most.
// Lesson titles then come from Sarvam Translate, when its version passes too.
export async function translateLessons(sarvam, locale, source, {size = 10, model = COACH_MODEL, only = null, have = {}} = {}) {
  const {language, script} = VOICES[locale], [sa, re, ga, dha] = NOTES[locale], out = {'note.lowDha': dha, 'note.Sa': sa, 'note.Re': re, 'note.Ga': ga, 'note.C4': 'C', 'note.D4': 'D', 'note.E4': 'E', 'note.F4': 'F', 'note.G4': 'G'}, all = only || Object.keys(source)
  for (const [k, v] of Object.entries(have)) if (v && !k.startsWith('note.')) out[k] = nativeNotes(v, locale) // good lines already bought are kept
  const bad = () => all.filter(k => problemWith(k, source[k], out[k], locale))
  for (let round = 0; round < 2 && bad().length; round++) {
    const todo = bad(), label = k => k.startsWith('ui.')
    const batches = [todo.filter(k => !label(k)), todo.filter(label)].flatMap(l => Array.from({length: Math.ceil(l.length / size)}, (_, i) => l.slice(i * size, i * size + size)))
    await Promise.all(batches.map(async (keys, n) => {
      await new Promise(r => setTimeout(r, n * 1100)) // Sarvam allows 60 requests a minute
      try {
        const reply = await sarvam.chat([
          {role: 'system', content: `You translate a beginner's music course from English to ${language}. ${label(keys[0]) ? 'These are short labels, buttons and notices on a screen. Keep each as short as the English. A few words stay a few words, not a sentence.' : 'A kind Indian guru says these lines aloud to an adult beginner.'}
Write simple everyday spoken ${language}, in ${script} script, the way a native speaker talks. Use the respectful form of address. Use only ${language} words, never a Hindi word where ${language} has its own.
Say everything the English line says and add nothing. Be exact about left and right, up and down, higher and lower, open and closed, numbers, and which finger, hole, string or fret.
Keep anything in braces, such as {note} or {n}, unchanged, and add no other braces. Write Sa, Re, Ga, Dha as ${sa}, ${re}, ${ga}, ${dha}. Keep C, D, E, F, G${label(keys[0]) ? ', Sarvam and key' : ''} in Latin letters and use no other Latin letters. The flute is a bansuri. Write numbers as words. Avoid gendered words for the speaker and the learner. The notes explain some of the lines. Never translate or repeat a note. Return JSON with the same keys and only the translations as values.`},
          {role: 'user', content: `Lines to translate:\n${JSON.stringify(Object.fromEntries(keys.map(k => [k, source[k]])))}\n\nNotes, for you only:\n${keys.filter(k => HINTS[k]).map(k => `${k}: ${HINTS[k]}`).join('\n') || 'none'}`}
        ], {model, maxTokens: 6000, temperature: 0.2 + round * .1, kind: 'translate', timeout: 90000,
          schema: {type: 'object', additionalProperties: false, required: keys, properties: Object.fromEntries(keys.map(k => [k, {type: 'string'}]))}})
        for (const k of keys) if (typeof reply[k] === 'string') { const line = nativeNotes(reply[k].trim(), locale); out[k] = /[.!?।]$/.test(source[k]) ? line : line.replace(/[.।]$/, '') }
      } catch (e) {
        if (sarvam.stopped || e.constructor.name === 'BudgetError') throw e
        console.warn(`${locale}: ${e.message}, will ask again`)
      }
    }))
  }
  for (const k of all.filter(k => k.endsWith('.title') && !have[k])) {
    const title = await sarvam.translate(source[k], locale).catch(e => { console.warn(`${locale} ${k}: ${e.message}`) })
    if (title && !problemWith(k, source[k], title, locale)) out[k] = title.replace(/[.।]$/, '')
  }
  return {out, bad: all.filter(k => problemWith(k, source[k], out[k], locale)).map(k => `${k} (${problemWith(k, source[k], out[k], locale)})`)}
}
