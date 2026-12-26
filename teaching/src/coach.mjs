import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {content, hasContent, noteName, tip} from '../lessons/index.mjs'
import {COACH_MODEL} from './sarvam.mjs'
import {VOICES, inScript, pickVoice} from './voices.mjs'

const PROMPT_VERSION = 1
const TOLERANCE_CENTS = 35
const NOTES = {bansuri: ['Sa', 'Re', 'Ga'], guitar: ['E4', 'F4', 'G4']}
const SEMITONE = {Sa: 0, Re: 2, Ga: 4, E4: 0, F4: 1, G4: 3}
const PREFERRED = {
  silence: ['replay', 'retry'], low: ['replay', 'retry'], high: ['replay', 'retry'],
  octave_high: ['replay', 'retry'], octave_low: ['replay', 'retry'],
  short: ['retry', 'slow_down'], unsteady: ['slow_down', 'retry'], correct: ['advance', 'retry']
}

// Everything the guru is allowed to know about an attempt. Camera estimates are left out on purpose:
// v1 forbids fingering claims while visionVerified is false, and we do not use them when it is true yet.
export function assess({instrument, target, observation, allowedActions}) {
  const base = {note: NOTES[instrument].includes(target.note) ? target.note : null, heard: null}
  if (observation.pitchHz === null) return {...base, verdict: 'silence'}
  const cents = 1200 * Math.log2(observation.pitchHz / target.hz)
  if (Math.abs(cents) > TOLERANCE_CENTS) {
    const up = cents > 0
    if (Math.abs(Math.abs(cents) - 1200) <= 60) return {...base, verdict: up ? 'octave_high' : 'octave_low'}
    const heard = base.note && NOTES[instrument].find(n => n !== base.note &&
      Math.abs((SEMITONE[n] - SEMITONE[base.note]) * 100 - cents) <= TOLERANCE_CENTS)
    return {...base, heard: heard || null, verdict: up ? 'high' : 'low'}
  }
  if (observation.holdMs < target.holdMs) return {...base, verdict: 'short'}
  return {...base, verdict: allowedActions.includes('advance') ? 'correct' : 'unsteady'}
}
const choose = (verdict, allowed) => PREFERRED[verdict].find(a => allowed.includes(a)) || allowed[0]

export function fallbackCue(attempt, facts = assess(attempt)) {
  const locale = hasContent(attempt.locale) ? attempt.locale : 'en-IN'
  const t = content(locale)
  const action = choose(facts.verdict, attempt.allowedActions)
  const note = facts.note ? noteName(facts.note, locale) : attempt.target.note
  return {action, text: t['cue.' + facts.verdict].replaceAll('{note}', note) + ' ' + t['action.' + action]}
}

// Word roots for fingers and holes, so a cue cannot slip into a fingering claim.
const BODY = new RegExp(['finger', '\\bholes?\\b', '\\bstrings?\\b', '\\bfrets?\\b', 'उँगल', 'उंगल', 'अँगुल', 'छेद', 'फ्रेट', 'आँगळ', 'बोट', 'छिद्र',
  'আঙুল', 'আঙ্গুল', 'ছিদ্র', 'ফুটো', 'விரல', 'துளை', 'వేలు', 'వేళ్', 'రంధ్ర', 'ಬೆರಳ', 'ರಂಧ್ರ', 'വിരല', 'വിരൽ', 'ദ്വാര', 'തുള',
  'આંગળ', 'છિદ્ર', 'ਉਂਗਲ', 'ਮੋਰੀ', 'ਛੇਕ', 'ଆଙ୍ଗୁଠି', 'ଆଙ୍ଗୁଳି', 'ଛିଦ୍ର'].join('|'), 'iu')

export function checkReply(reply, facts, attempt) {
  if (!reply || reply.verdict !== facts.verdict) return 'verdict'
  if (!attempt.allowedActions.includes(reply.action)) return 'action'
  if (typeof reply.text !== 'string' || !reply.text.trim() || reply.text.length > 240) return 'length'
  if (/[\p{Nd}{}<>*#_\n]|https?:/u.test(reply.text)) return 'format'
  if (BODY.test(reply.text)) return 'fingering'
  if (!inScript(reply.text, attempt.locale)) return 'script'
  return null
}

const schemaFor = actions => ({
  type: 'object', additionalProperties: false, required: ['verdict', 'action', 'text'],
  properties: {verdict: {type: 'string'}, action: {type: 'string', enum: actions}, text: {type: 'string'}}
})
function messages(attempt, facts) {
  const {language, script} = VOICES[attempt.locale]
  const name = n => n && (hasContent(attempt.locale) ? noteName(n, attempt.locale) : n)
  return [{role: 'system', content: `You are a warm, patient Indian music guru teaching an adult's very first ${attempt.instrument} lesson.
Reply in everyday spoken ${language}, written in ${script} script. Address the learner politely. Do not use gendered words for yourself or the learner.
Write one or two short sentences, under 160 characters. First say what was heard. Then give one thing to do that matches the action you choose.
Use only the facts given. If a suggestion is given you may include it as something to try. Never state why a mistake happened.
Never mention fingers, holes, strings, frets, posture, the camera, numbers or percentages. Never scold. Praise only when the verdict is "correct".
Return JSON with verdict (copied from the facts), action (one of the allowed actions) and text.
Verdicts: silence = no clear note was heard. low or high = the note was below or above the target. octave_high or octave_low = right note, wrong octave. short = right note, ended early. unsteady = right note, wavering. correct = right note, held steadily.`},
  {role: 'user', content: JSON.stringify({
    verdict: facts.verdict, targetNote: name(facts.note), noteHeard: name(facts.heard),
    suggestion: tip(attempt.lessonId, facts.verdict), allowedActions: attempt.allowedActions
  })}]
}

// Wording is bought once per situation. Two variants keep a repeated mistake from sounding like a recording.
export class Coach {
  constructor({sarvam, speech, file, rewrite = false, log = () => {}}) {
    // rewrite: let the chat model word corrections. Off by default: wording bought earlier is reused, and otherwise our own lines are spoken.
    Object.assign(this, {sarvam, speech, file, rewrite, log, pending: new Map()})
    try { this.cache = new Map(existsSync(file) ? Object.entries(JSON.parse(readFileSync(file, 'utf8'))) : []) } catch { this.cache = new Map() }
  }
  async cue(attempt, wantedVoice, sarvam) {
    const facts = assess(attempt)
    let reply = null
    if (facts.note) {
      try { reply = await this.sarvamReply(attempt, facts) } catch (e) { this.log('coach fallback: ' + e.message) }
    }
    const {action, text} = reply || fallbackCue(attempt, facts)
    const spoken = reply || hasContent(attempt.locale) ? attempt.locale : 'en-IN'
    return {
      version: 1, type: 'cue', attemptId: attempt.attemptId, action, text,
      speechUrl: this.speech.register(text, spoken, pickVoice(spoken, wantedVoice), sarvam, true), source: reply ? 'sarvam' : 'fallback'
    }
  }
  async sarvamReply(attempt, facts) {
    const variant = [...attempt.attemptId].reduce((n, c) => n + c.charCodeAt(0), 0) % 2
    const suggestion = tip(attempt.lessonId, facts.verdict)
    const key = JSON.stringify([PROMPT_VERSION, attempt.locale, attempt.instrument, facts.note, facts.heard, facts.verdict,
      suggestion, [...attempt.allowedActions].sort(), variant])
    if (this.cache.has(key)) return this.cache.get(key)
    if (!this.rewrite || !this.sarvam.ready()) return null
    if (!this.pending.has(key)) {
      this.pending.set(key, this.sarvam.chat(messages(attempt, facts), {
        model: COACH_MODEL, maxTokens: 300, temperature: 0.6, schema: schemaFor(attempt.allowedActions), kind: 'coach', timeout: 6000
      }).then(raw => {
        const problem = checkReply(raw, facts, attempt)
        if (problem) throw Error('reply rejected for ' + problem)
        const reply = {action: raw.action, text: raw.text.trim()}
        this.cache.set(key, reply)
        this.save()
        return reply
      }).finally(() => this.pending.delete(key)))
    }
    return this.pending.get(key)
  }
  save() {
    mkdirSync(dirname(this.file), {recursive: true})
    writeFileSync(`${this.file}.${process.pid}.tmp`, JSON.stringify(Object.fromEntries(this.cache), null, 1))
    renameSync(`${this.file}.${process.pid}.tmp`, this.file)
  }
}
