// Batch work that spends credits. Prints an estimate unless --spend is given.
import {copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {content, hasContent, spokenLines} from '../lessons/index.mjs'
import {loadEnv, services} from '../src/setup.mjs'
import {ttsCost} from '../src/sarvam.mjs'
import {translateLessons} from '../src/translate.mjs'
import {VOICES, pickVoice} from '../src/voices.mjs'

const USAGE = `Usage: npm run prepare-content -- <command> [options]
  estimate                                   cost to speak every fixed line, per language
  audition  [locale ...] [--spend]           one greeting in every listed voice
  translate <locale ...> [--spend]           write lesson files with sarvam-105b and Sarvam Translate, as beta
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
  const queue = [...missing], begun = Date.now() // four at a time, and under Sarvam's 60 requests a minute.
  let sent = 0 // What is bought is kept, so a stopped run can be started again.
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let x; (x = queue.shift());) {
      await new Promise(r => setTimeout(r, Math.max(0, begun + sent++ * 1100 - Date.now())))
      speech.register(x.text, x.locale, x.voice)
      try { await speech.get(speech.id(x.text, x.locale, x.voice)) } catch (e) { queue.length = 0; throw e }
      console.log('  ' + x.voice + ' → ' + speech.file(speech.id(x.text, x.locale, x.voice)))
    }
  }))
  console.log('Spent so far: ' + credits(budget.read().total))
}

const GREETING = {
  'en-IN': 'Namaste. Breathe in, and give me one steady Sa.', 'hi-IN': 'नमस्ते। साँस लीजिए, और एक स्थिर सा सुनाइए।',
  'bn-IN': 'নমস্কার। শ্বাস নিন, আর একটা স্থির সা শোনান।'
}
async function translate(locale) {
  const source = content('en-IN'), done = new URL(`../lessons/locales/${locale}.json`, import.meta.url), draft = new URL(done + '.draft')
  const {out, bad} = await translateLessons(sarvam, locale, source, {have: existsSync(draft) ? JSON.parse(readFileSync(draft, 'utf8')) : {}})
  const file = bad.length ? draft : done
  writeFileSync(file, JSON.stringify(Object.fromEntries(Object.keys(source).map(k => [k, out[k]])), null, 2) + '\n')
  if (!bad.length) rmSync(draft, {force: true})
  console.log(bad.length ? `${locale} saved as a draft only. Check: ${bad.join(', ')}` : `${locale} written. It stays marked as beta until a speaker has reviewed it.`)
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
    console.log(`${todo.length} languages, about ${credits(todo.length * 0.9)}. Existing files are kept.`)
    if (!spend) console.log('Nothing spent. Add --spend to go ahead.')
    else for (const l of todo) await translate(l).catch(e => console.error(`${l}: ${e.message}`))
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
