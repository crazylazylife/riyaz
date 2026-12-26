// Batch work that spends credits. Prints an estimate unless --spend is given.
import {copyFileSync, existsSync, mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {content, hasContent, spokenLines} from '../lessons/index.mjs'
import {loadEnv, services} from '../src/setup.mjs'
import {WRITER_MODEL, ttsCost} from '../src/sarvam.mjs'
import {VOICES, inScript, pickVoice} from '../src/voices.mjs'

const USAGE = `Usage: npm run prepare-content -- <command> [options]
  estimate                                   cost to speak every fixed line, per language
  audition  [locale ...] [--spend]           one greeting in every listed voice
  translate <locale ...> [--spend]           write lesson files with sarvam-105b, for human review
  render    <locale ...> [--lesson id] [--voice id] [--spend]   buy speech ahead of a demo
  bundle                                     copy bought lesson lines into voices/, to ship with the app`
const args = process.argv.slice(2)
const spend = args.includes('--spend')
const option = name => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1] }
const lesson = option('--lesson'), voiceArg = option('--voice')
const [command, ...locales] = args.filter(a => a !== '--spend')
for (const l of locales) if (!VOICES[l]) { console.error('Unknown language ' + l); process.exit(1) }
loadEnv()
const {speech, sarvam, budget} = services()
const credits = n => n.toFixed(2) + ' credits'

async function buy(lines) {
  const missing = lines.filter(x => !speech.cached(x.text, x.locale, x.voice))
  const cost = missing.reduce((n, x) => n + ttsCost(x.text), 0)
  console.log(`${lines.length} lines, ${missing.length} not yet bought, ${credits(cost)}`)
  if (!spend) return console.log('Nothing spent. Add --spend to go ahead.')
  if (!sarvam.ready(cost)) throw Error('No key, or not enough credit left under the limits')
  for (const x of missing) {
    speech.register(x.text, x.locale, x.voice)
    await speech.get(speech.id(x.text, x.locale, x.voice))
    console.log('  ' + x.voice + ' → ' + speech.file(speech.id(x.text, x.locale, x.voice)))
  }
  console.log('Spent so far: ' + credits(budget.read().total))
}

const GREETING = {
  'en-IN': 'Namaste. Breathe in, and give me one steady Sa.', 'hi-IN': 'नमस्ते। साँस लीजिए, और एक स्थिर सा सुनाइए।',
  'bn-IN': 'নমস্কার। শ্বাস নিন, আর একটা স্থির সা শোনান।'
}
const slots = s => (s.match(/\{\w+\}/g) || []).sort().join()
export function translationProblems(source, result, locale) {
  return Object.keys(source).filter(k => typeof result[k] !== 'string' || !result[k].trim() ||
    slots(result[k]) !== slots(source[k]) || !(inScript(result[k], locale) || !/\p{L}{2}/u.test(source[k].replace(/\{\w+\}/g, ''))))
}
async function translate(locale) {
  const source = content('en-IN'), keys = Object.keys(source), out = {}
  for (let i = 0; i < keys.length; i += 16) {
    const part = Object.fromEntries(keys.slice(i, i + 16).map(k => [k, source[k]]))
    const {language, script} = VOICES[locale]
    Object.assign(out, await sarvam.chat([
      {role: 'system', content: `Translate the values of this JSON into warm, simple spoken ${language} in ${script} script, as a kind music guru would say them to an adult beginner. Keep keys and {note} unchanged. Write Sa, Re, Ga in ${script} script. Keep the guitar notes E, F, G as Latin letters. Avoid gendered words for the speaker or learner. Values under ui. are short button labels. Write numbers as words. Return JSON only.`},
      {role: 'user', content: JSON.stringify(part)}
    ], {model: WRITER_MODEL, maxTokens: 8000, temperature: 0.3, kind: 'translate', timeout: 120000,
      schema: {type: 'object', additionalProperties: false, required: Object.keys(part), properties: Object.fromEntries(Object.keys(part).map(k => [k, {type: 'string'}]))}}))
  }
  const bad = translationProblems(source, out, locale)
  if (bad.length) throw Error(`${locale} not saved. Check: ${bad.join(', ')}`)
  const file = new URL(`../lessons/locales/${locale}.json`, import.meta.url)
  writeFileSync(file, JSON.stringify(Object.fromEntries(keys.map(k => [k, out[k]])), null, 2) + '\n')
  console.log(`${locale} written. Ask a speaker to review it before offering it to learners.`)
}

try {
  if (command === 'estimate') {
    for (const l of Object.keys(VOICES).filter(hasContent)) {
      const cost = spokenLines(l).reduce((n, t) => n + ttsCost(t), 0)
      console.log(`${l}  ${spokenLines(l).length} lines  ${credits(cost)} per voice`)
    }
    console.log(`Spent so far: ${credits(budget.read().total)}`)
  } else if (command === 'audition') {
    const list = locales.length ? locales : Object.keys(VOICES)
    await buy(list.flatMap(l => {
      const text = GREETING[l] || (hasContent(l) && content(l)['bansuri-sa-01.play'])
      return text ? VOICES[l].voices.map(voice => ({text, locale: l, voice})) : []
    }))
  } else if (command === 'translate' && locales.length) {
    const todo = locales.filter(l => !hasContent(l))
    console.log(`${todo.length} languages, about ${credits(todo.length * 0.6)}. Existing files are kept.`)
    if (!spend) console.log('Nothing spent. Add --spend to go ahead.')
    else for (const l of todo) await translate(l)
  } else if (command === 'render' && locales.length) {
    await buy(locales.flatMap(l => spokenLines(l, lesson).map(text => ({text, locale: l, voice: pickVoice(l, voiceArg)}))))
  } else if (command === 'bundle') {
    // Only our own fixed lesson lines. Answers to what someone asked stay out.
    mkdirSync(speech.bundled, {recursive: true})
    for (const l of Object.keys(VOICES).filter(hasContent)) for (const voice of VOICES[l].voices) {
      const lines = spokenLines(l), ids = lines.map(t => speech.id(t, l, voice)).filter(id => speech.find(id))
      for (const id of ids) if (existsSync(speech.file(id))) copyFileSync(speech.file(id), join(speech.bundled, id + '.mp3'))
      if (ids.length) console.log(`${voice}: ${ids.length} of ${lines.length} lines in voices/`)
    }
  } else console.log(USAGE)
} catch (e) { console.error(e.message); process.exitCode = 1 }
